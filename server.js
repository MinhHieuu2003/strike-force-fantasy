const path = require('path');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const app = express();

// Cache high-res painted map artworks aggressively (7 days) so page refreshes load instantly without hogging Render bandwidth!
app.use('/assets', express.static(path.join(__dirname, 'public/assets'), {
  etag: true,
  maxAge: '7d',
  immutable: true,
}));

app.use(express.static(path.join(__dirname, 'public'), {
  etag: true,
  maxAge: 0,
}));

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size, endedRooms: endedRooms.size });
});

const server = http.createServer(app);
// Disable perMessageDeflate for lower real-time latency on 30Hz game ticks
const wss = new WebSocketServer({ server, perMessageDeflate: false });

const CLASS_LIST = ['vanguard', 'mage', 'archer', 'cleric', 'assassin', 'summoner'];
const VALID_MAPS = ['village', 'liurnia', 'erdtree', 'altus', 'mountaintop', 'farum'];

const rooms = new Map();      // code -> RoomState
const endedRooms = new Map(); // code -> timestamp (ms)
let nextClientId = 1;

function randomClass() {
  return CLASS_LIST[Math.floor(Math.random() * CLASS_LIST.length)];
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return (rooms.has(code) || endedRooms.has(code)) ? generateRoomCode() : code;
}

function markRoomEnded(code) {
  if (!code) return;
  rooms.delete(code);
  endedRooms.set(code, Date.now());
  // Keep ended room codes for 60 minutes so late joiners get a clear "ended" notice
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const [k, ts] of endedRooms.entries()) {
    if (ts < cutoff) endedRooms.delete(k);
  }
}

function serializeRoom(room) {
  return {
    code: room.code,
    mode: room.mode || '3v3', // '3v3' | 'practice'
    hostId: room.hostId,
    mapId: room.mapId,
    durationMin: room.durationMin,
    status: room.status, // 'lobby' | 'playing'
    slots: room.slots.map(s => ({
      slotId: s.slotId,
      team: s.team,
      isBot: s.isBot,
      clientId: s.clientId,
      name: s.name,
      cls: s.cls,
    })),
  };
}

function sendJSON(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, payload, excludeWs = null) {
  const raw = JSON.stringify(payload);
  for (const member of room.clients.values()) {
    if (member.ws !== excludeWs && member.ws.readyState === 1) {
      member.ws.send(raw);
    }
  }
}

function findFreeTeam(room) {
  const blueCount = room.slots.filter(s => s.team === 'blue').length;
  const redCount = room.slots.filter(s => s.team === 'red').length;
  if (blueCount < 3 && blueCount <= redCount) return 'blue';
  if (redCount < 3) return 'red';
  if (blueCount < 3) return 'blue';
  return null;
}

function leaveCurrentRoom(client) {
  if (!client.roomCode) return;
  const code = client.roomCode;
  const room = rooms.get(code);
  client.roomCode = null;
  if (!room) return;

  room.clients.delete(client.id);
  room.slots = room.slots.filter(s => s.clientId !== client.id);

  // Check if any real human players remain in the room
  const humanSlots = room.slots.filter(s => !s.isBot);
  if (room.clients.size === 0 || humanSlots.length === 0) {
    // Cancel room code and record it as ended!
    broadcastRoom(room, {
      type: 'room_ended',
      code,
      message: `Phòng ${code} không còn người chơi — mã phòng đã bị hủy và trận đấu đã kết thúc.`,
    });
    markRoomEnded(code);
    return;
  }

  // Host migration if host left
  if (room.hostId === client.id) {
    const nextHost = room.clients.values().next().value;
    room.hostId = nextHost.id;
    // If match was playing and host left, return remaining players cleanly to lobby so new host takes over
    if (room.status === 'playing') {
      room.status = 'lobby';
      broadcastRoom(room, {
        type: 'return_lobby',
        room: serializeRoom(room),
        notice: 'Chủ phòng cũ đã rời trận — quyền Chủ phòng đã chuyển giao!',
      });
      return;
    }
  }
  broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
}

// Keep connections alive through Render's reverse proxy
const heartbeatInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 25000);

wss.on('close', () => clearInterval(heartbeatInterval));

wss.on('connection', (ws, req) => {
  // Disable Nagle's algorithm for lowest real-time latency across all rooms!
  if (req && req.socket && typeof req.socket.setNoDelay === 'function') {
    req.socket.setNoDelay(true);
  }
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  const client = {
    id: `P${nextClientId++}`,
    name: 'Chiến Binh',
    roomCode: null,
    ws,
  };

  sendJSON(ws, { type: 'welcome', clientId: client.id });

  ws.on('message', (buf) => {
    const raw = typeof buf === 'string' ? buf : buf.toString('utf8');

    // FAST-PATH ZERO-PARSE RELAY for 25Hz world_snapshot:
    // Forward raw string directly to room peers with backpressure guard (cuts Render server CPU by ~90% across multi-room traffic!)
    if (raw.charCodeAt(0) === 123 && raw.startsWith('{"type":"world_snapshot"')) {
      const room = client.roomCode ? rooms.get(client.roomCode) : null;
      if (room && room.hostId === client.id && room.status === 'playing') {
        for (const member of room.clients.values()) {
          if (member.ws !== ws && member.ws.readyState === 1 && member.ws.bufferedAmount < 65536) {
            member.ws.send(raw);
          }
        }
      }
      return;
    }

    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'ping_rtt') {
      sendJSON(ws, { type: 'pong_rtt', t: msg.t });
      return;
    }

    if (msg.type === 'create_room') {
      leaveCurrentRoom(client);
      client.name = String(msg.name || 'Chủ Phòng').trim().slice(0, 20) || 'Chủ Phòng';
      const code = generateRoomCode();
      const mode = msg.mode === 'practice' ? 'practice' : '3v3';
      const room = {
        code,
        mode,
        hostId: client.id,
        mapId: VALID_MAPS.includes(msg.mapId) ? msg.mapId : 'village',
        durationMin: mode === 'practice' ? 99 : 10,
        status: 'lobby',
        clients: new Map([[client.id, client]]),
        slots: [
          {
            slotId: `S_${client.id}`,
            team: 'blue',
            isBot: false,
            clientId: client.id,
            name: client.name,
            cls: CLASS_LIST.includes(msg.cls) ? msg.cls : 'vanguard',
          }
        ],
      };
      rooms.set(code, room);
      client.roomCode = code;
      sendJSON(ws, { type: 'room_joined', room: serializeRoom(room), youId: client.id });
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (endedRooms.has(code)) {
        sendJSON(ws, {
          type: 'error',
          code: 'ROOM_ENDED',
          message: `Phòng "${code}" đã kết thúc và mã phòng đã bị hủy!`,
        });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        sendJSON(ws, {
          type: 'error',
          code: 'ROOM_NOT_FOUND',
          message: `Mã phòng "${code}" không tồn tại hoặc đã kết thúc!`,
        });
        return;
      }
      if (room.status === 'playing') {
        sendJSON(ws, { type: 'error', message: `Phòng "${code}" đang trong trận đấu!` });
        return;
      }

      let team = findFreeTeam(room);
      if (!team) {
        const botIdx = room.slots.findIndex(s => s.isBot);
        if (botIdx >= 0) {
          team = room.slots[botIdx].team;
          room.slots.splice(botIdx, 1);
        } else {
          sendJSON(ws, { type: 'error', message: 'Phòng đã đủ 6 người chơi (3v3)!' });
          return;
        }
      }

      leaveCurrentRoom(client);
      client.name = String(msg.name || 'Chiến Binh').trim().slice(0, 20) || 'Chiến Binh';
      client.roomCode = code;
      room.clients.set(client.id, client);
      room.slots.push({
        slotId: `S_${client.id}`,
        team,
        isBot: false,
        clientId: client.id,
        name: client.name,
        cls: CLASS_LIST.includes(msg.cls) ? msg.cls : randomClass(),
      });
      sendJSON(ws, { type: 'room_joined', room: serializeRoom(room), youId: client.id });
      broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) }, ws);
      return;
    }

    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) return;

    if (msg.type === 'leave_room') {
      leaveCurrentRoom(client);
      return;
    }

    if (msg.type === 'switch_team') {
      const slot = room.slots.find(s => s.clientId === client.id);
      if (!slot) return;
      const targetTeam = msg.team === 'red' ? 'red' : 'blue';
      if (slot.team === targetTeam) return;
      if (room.slots.filter(s => s.team === targetTeam).length >= 3) {
        sendJSON(ws, { type: 'error', message: 'Đội này đã đủ 3 người!' });
        return;
      }
      slot.team = targetTeam;
      broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'select_class') {
      const slot = room.slots.find(s => s.clientId === client.id);
      if (slot && CLASS_LIST.includes(msg.cls)) {
        slot.cls = msg.cls;
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
      }
      return;
    }

    // Host-only lobby controls
    if (room.hostId === client.id) {
      if (msg.type === 'add_bot') {
        const team = msg.team === 'red' ? 'red' : 'blue';
        if (room.slots.filter(s => s.team === team).length >= 3) return;
        const cls = CLASS_LIST.includes(msg.cls) ? msg.cls : randomClass();
        const botNum = room.slots.filter(s => s.isBot).length + 1;
        room.slots.push({
          slotId: `BOT_${Date.now()}_${Math.floor(Math.random() * 999)}`,
          team,
          isBot: true,
          clientId: null,
          name: `BOT ${team === 'blue' ? 'Xanh' : 'Đỏ'} #${botNum}`,
          cls,
        });
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
        return;
      }
      if (msg.type === 'remove_bot') {
        room.slots = room.slots.filter(s => !(s.isBot && s.slotId === msg.slotId));
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
        return;
      }
      if (msg.type === 'cycle_bot_class') {
        const b = room.slots.find(s => s.isBot && s.slotId === msg.slotId);
        if (b) {
          b.cls = CLASS_LIST[(CLASS_LIST.indexOf(b.cls) + 1) % CLASS_LIST.length];
          broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
        }
        return;
      }
      if (msg.type === 'set_config') {
        if (msg.mapId && VALID_MAPS.includes(String(msg.mapId))) room.mapId = String(msg.mapId);
        if ([3, 5, 10, 15].includes(Number(msg.durationMin))) room.durationMin = Number(msg.durationMin);
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
        return;
      }
      if (msg.type === 'start_match') {
        if (room.mode !== 'practice') {
          if (room.slots.filter(s => s.team === 'blue').length === 0) {
            room.slots.push({ slotId: `BOT_B_${Date.now()}`, team: 'blue', isBot: true, clientId: null, name: 'BOT Xanh #1', cls: randomClass() });
          }
          if (room.slots.filter(s => s.team === 'red').length === 0) {
            room.slots.push({ slotId: `BOT_R_${Date.now()}`, team: 'red', isBot: true, clientId: null, name: 'BOT Đỏ #1', cls: randomClass() });
          }
        }
        room.status = 'playing';
        broadcastRoom(room, { type: 'match_started', room: serializeRoom(room) });
        return;
      }
      if (msg.type === 'return_lobby') {
        room.status = 'lobby';
        broadcastRoom(room, { type: 'return_lobby', room: serializeRoom(room) });
        return;
      }
    }

    // Real-time gameplay relay with backpressure guard (prevents lagging peers from backing up room queues!)
    if (msg.type === 'player_input' && room.status === 'playing') {
      const host = room.clients.get(room.hostId);
      if (host && host.ws.readyState === 1 && host.id !== client.id && host.ws.bufferedAmount < 65536) {
        sendJSON(host.ws, { type: 'player_input', fromId: client.id, input: msg.input });
      }
      return;
    }

    if (msg.type === 'world_snapshot' && room.hostId === client.id && room.status === 'playing') {
      const out = JSON.stringify({ type: 'world_snapshot', snap: msg.snap });
      for (const member of room.clients.values()) {
        if (member.ws !== ws && member.ws.readyState === 1 && member.ws.bufferedAmount < 65536) {
          member.ws.send(out);
        }
      }
      return;
    }
  });

  ws.on('close', () => leaveCurrentRoom(client));
});

server.listen(PORT, () => {
  console.log(`Strike Force: Realmbreakers 3v3 Server listening on http://localhost:${PORT}`);
});
