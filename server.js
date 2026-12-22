const path = require('path');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const app = express();
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const CLASS_LIST = ['vanguard', 'mage', 'archer', 'cleric'];
const rooms = new Map(); // code -> RoomState
let nextClientId = 1;

function randomClass() {
  return CLASS_LIST[Math.floor(Math.random() * CLASS_LIST.length)];
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room) {
  return {
    code: room.code,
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
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.clients.delete(client.id);
  room.slots = room.slots.filter(s => s.clientId !== client.id);

  if (room.clients.size === 0) {
    rooms.delete(room.code);
    return;
  }

  // Host migration if host left
  if (room.hostId === client.id) {
    const nextHost = room.clients.values().next().value;
    room.hostId = nextHost.id;
  }
  broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
}

wss.on('connection', (ws) => {
  const client = {
    id: `P${nextClientId++}`,
    name: 'Chiến Binh',
    roomCode: null,
    ws,
  };

  ws.send(JSON.stringify({ type: 'welcome', clientId: client.id }));

  ws.on('message', (buf) => {
    let msg;
    try { msg = JSON.parse(buf.toString()); } catch { return; }

    if (msg.type === 'create_room') {
      leaveCurrentRoom(client);
      client.name = String(msg.name || 'Chủ Phòng').trim().slice(0, 20) || 'Chủ Phòng';
      const code = generateRoomCode();
      const room = {
        code,
        hostId: client.id,
        mapId: 'village_day',
        durationMin: 10,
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
      ws.send(JSON.stringify({ type: 'room_joined', room: serializeRoom(room), youId: client.id }));
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      const room = rooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'error', message: `Không tìm thấy phòng "${code}"!` }));
        return;
      }
      if (room.status === 'playing') {
        ws.send(JSON.stringify({ type: 'error', message: 'Phòng này đang trong trận đấu!' }));
        return;
      }
      // If room is full of bots, replace one bot to let a real player in!
      let team = findFreeTeam(room);
      if (!team) {
        const botIdx = room.slots.findIndex(s => s.isBot);
        if (botIdx >= 0) {
          team = room.slots[botIdx].team;
          room.slots.splice(botIdx, 1);
        } else {
          ws.send(JSON.stringify({ type: 'error', message: 'Phòng đã đủ 6 người chơi (3v3)!' }));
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
      ws.send(JSON.stringify({ type: 'room_joined', room: serializeRoom(room), youId: client.id }));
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
        ws.send(JSON.stringify({ type: 'error', message: 'Đội này đã đủ 3 người!' }));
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
        if (msg.mapId) room.mapId = String(msg.mapId);
        if ([3, 5, 10, 15].includes(Number(msg.durationMin))) room.durationMin = Number(msg.durationMin);
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
        return;
      }
      if (msg.type === 'start_match') {
        if (room.slots.filter(s => s.team === 'blue').length === 0) {
          room.slots.push({ slotId: `BOT_B_${Date.now()}`, team: 'blue', isBot: true, clientId: null, name: 'BOT Xanh #1', cls: randomClass() });
        }
        if (room.slots.filter(s => s.team === 'red').length === 0) {
          room.slots.push({ slotId: `BOT_R_${Date.now()}`, team: 'red', isBot: true, clientId: null, name: 'BOT Đỏ #1', cls: randomClass() });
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

    // Real-time gameplay relay:
    // - Non-host clients send their input/action snapshots to the room Host
    // - Host simulates authoritative match physics/bots & broadcasts compact world snapshots at ~25-30Hz!
    if (msg.type === 'player_input' && room.status === 'playing') {
      const host = room.clients.get(room.hostId);
      if (host && host.ws.readyState === 1 && host.id !== client.id) {
        host.ws.send(JSON.stringify({ type: 'player_input', fromId: client.id, input: msg.input }));
      }
      return;
    }

    if (msg.type === 'world_snapshot' && room.hostId === client.id && room.status === 'playing') {
      broadcastRoom(room, { type: 'world_snapshot', snap: msg.snap }, ws);
      return;
    }
  });

  ws.on('close', () => leaveCurrentRoom(client));
});

server.listen(PORT, () => {
  console.log(`Strike Force Fantasy 3v3 Server listening on http://localhost:${PORT}`);
});
