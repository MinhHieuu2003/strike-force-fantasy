// Smooth Low-Latency WebSocket Multiplayer Sync:
// - 30Hz compact world snapshots + reliable combat FX/SFX/Announcer event queue
// - Smooth 60/144fps client-side entity interpolation & projectile dead-reckoning
// - Local aim/weapon responsiveness & RTT ping readout
// - Clean room cancellation notification ("đã kết thúc")

import { GROUND_Y } from './constants.js';
import { state, isRoomHost } from './state.js';
import { audio } from './audio.js';
import { finishMatch } from './combat.js';

export function sendWS(payload) {
  if (state.onlineConnected && state.ws && state.ws.readyState === 1) {
    state.ws.send(JSON.stringify(payload));
  }
}

export function setNetBadge(connected, label) {
  state.onlineConnected = connected;
  const dot = document.getElementById('netDot');
  const txt = document.getElementById('netStatusText');
  if (dot) dot.className = `w-2 h-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`;
  if (txt) txt.textContent = label;
}

export function connectWebSocket(onMatchStart, onReturnLobby) {
  if (!location.protocol.startsWith('http')) {
    setNetBadge(false, 'Offline (Chơi BOT)');
    return;
  }
  try {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${location.host}`);
    state.ws = ws;

    ws.onopen = () => {
      setNetBadge(true, 'Online Sẵn Sàng');
      sendWS({ type: 'ping_rtt', t: performance.now() });
    };
    ws.onclose = () => {
      setNetBadge(false, state.onlineConnected ? 'Mất kết nối' : 'Offline (Chơi BOT)');
    };
    ws.onerror = () => setNetBadge(false, 'Offline (Chơi BOT)');

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }

      if (msg.type === 'pong_rtt') {
        state.rttMs = Math.max(1, Math.round(performance.now() - msg.t));
        if (state.onlineConnected) setNetBadge(true, `Online • ${state.rttMs}ms`);
        return;
      }

      if (msg.type === 'welcome') {
        state.myClientId = msg.clientId;
      } else if (msg.type === 'error') {
        if (state.uiHooks.onError) state.uiHooks.onError(msg.message);
      } else if (msg.type === 'room_ended') {
        state.currentRoom = null;
        if (state.uiHooks.onNotice) state.uiHooks.onNotice(msg.message || 'Phòng đã kết thúc và mã phòng đã bị hủy.');
        if (onReturnLobby) onReturnLobby(true); // force back home
      } else if (msg.type === 'room_joined' || msg.type === 'room_update') {
        if (msg.youId) state.myClientId = msg.youId;
        state.currentRoom = msg.room;
        if (state.uiHooks.onRoomUpdate) state.uiHooks.onRoomUpdate();
      } else if (msg.type === 'match_started') {
        state.currentRoom = msg.room;
        if (onMatchStart) onMatchStart(msg.room);
      } else if (msg.type === 'return_lobby') {
        state.currentRoom = msg.room;
        if (msg.notice && state.uiHooks.onNotice) state.uiHooks.onNotice(msg.notice);
        if (onReturnLobby) onReturnLobby(false);
      } else if (msg.type === 'player_input' && isRoomHost() && state.screen === 'game') {
        const prev = state.remoteInputs.get(msg.fromId) || {};
        const inp = msg.input;
        inp.q = inp.q || prev.q;
        inp.r = inp.r || prev.r;
        inp.f = inp.f || prev.f;
        inp.tapAttack = inp.tapAttack || prev.tapAttack;
        inp.bowRelease = inp.bowRelease || prev.bowRelease;
        state.remoteInputs.set(msg.fromId, inp);
      } else if (msg.type === 'world_snapshot' && !isRoomHost() && state.screen === 'game') {
        applyWorldSnapshot(msg.snap);
      }
    };
  } catch {
    setNetBadge(false, 'Offline (Chơi BOT)');
  }
}

// Host builds compact snapshot + drains outgoing FX/SFX/Announcer events
export function buildWorldSnapshot() {
  const events = state.outgoingNetEvents;
  state.outgoingNetEvents = [];

  return {
    sb: state.scoreBlue,
    sr: state.scoreRed,
    mt: Math.round(state.matchTimeLeft * 10) / 10,
    mo: state.matchOver ? 1 : 0,
    h: state.heroes.map(h => ({
      s: h.slotId,
      w: h.weaponIdx,
      wl: h.weaponLocked ? 1 : 0,
      sp: +(h.spawnPrepTimer.toFixed(1)),
      x: Math.round(h.x),
      y: Math.round(h.y),
      vx: Math.round(h.vx),
      vy: Math.round(h.vy),
      f: h.facing,
      a: +(h.aimAngle.toFixed(2)),
      g: h.onGround ? 1 : 0,
      cr: h.crouching ? 1 : 0,
      bl: h.blocking ? 1 : 0,
      hp: Math.round(h.hp),
      rs: Math.round(h.res),
      k: h.kills,
      d: h.deaths,
      as: h.assists,
      cq: +(h.cdQ.toFixed(1)),
      cr2: +(h.cdR.toFixed(1)),
      cs: +(h.cdStealth.toFixed(1)),
      aa: +(h.attackAnim.toFixed(2)),
      aam: h.attackAnimMax,
      cb: h.chargingBow ? 1 : 0,
      bc: +(h.bowCharge.toFixed(2)),
      la: h.longAmmo, lr: +(h.longReload.toFixed(1)),
      xa: h.xbowAmmo, xr: +(h.xbowReload.toFixed(1)),
      sa: h.shortAmmo, sr2: +(h.shortReload.toFixed(1)),
      rt: +(h.rollTimer.toFixed(2)), rd: h.rollDir,
      sm: h.stealthMode, sl: +(h.stealthLevel.toFixed(2)), cst: +(h.crouchStillTimer.toFixed(2)),
      st: +(h.stun.toFixed(1)), fr: +(h.freeze.toFixed(1)), slw: +(h.slow.toFixed(1)),
      bn: +(h.burn.toFixed(1)), mk: +(h.marked.toFixed(1)), ah: +(h.antiHeal.toFixed(1)),
      dn: h.downed ? 1 : 0, dt: +(h.downedTimer.toFixed(1)),
      hf: +(h.hitFlash.toFixed(2)),
    })),
    pr: state.projectiles.map(p => ({
      k: p.kind, x: Math.round(p.x), y: Math.round(p.y),
      vx: Math.round(p.vx), vy: Math.round(p.vy),
      g: p.gravity || 0, r: p.r, c: p.color,
    })),
    sw: state.shieldWalls.map(w => ({ team: w.team, x: Math.round(w.x), y: Math.round(w.y), h: w.h, life: +(w.life.toFixed(1)), facing: w.facing })),
    hc: state.healCircles.map(c => ({ team: c.team, x: Math.round(c.x), y: Math.round(c.y), r: c.r, life: +(c.life.toFixed(1)) })),
    bz: state.blizzardZones.map(b => ({ team: b.team, x: Math.round(b.x), halfW: b.halfW, life: +(b.life.toFixed(2)) })),
    ts: state.thunderStrikes.map(t => ({ x: Math.round(t.x), delay: +(t.delay.toFixed(2)), struck: t.struck, flashLife: +(t.flashLife.toFixed(2)) })),
    pk: state.healthPickups.map(p => ({ side: p.side, x: p.x, y: p.y, active: p.active })),
    ev: events,
  };
}

// Non-host client applies compact snapshot smoothly (NO teleport stuttering!)
export function applyWorldSnapshot(snap) {
  state.scoreBlue = snap.sb;
  state.scoreRed = snap.sr;
  state.matchTimeLeft = snap.mt;
  if (snap.mo && !state.matchOver) {
    finishMatch(state.scoreBlue > state.scoreRed ? 'blue' : (state.scoreRed > state.scoreBlue ? 'red' : 'draw'));
  }

  let hudNeedsRebuild = false;

  snap.h.forEach(sh => {
    const local = state.heroes.find(h => h.slotId === sh.s);
    if (!local) return;

    const isMe = local === state.myHero;
    const prevPrep = local.spawnPrepTimer > 0;
    const prevLocked = local.weaponLocked;
    const prevWeapon = local.weaponIdx;

    // Store target positions for smooth 60/144fps interpolation instead of snapping!
    local.netTargetX = sh.x;
    local.netTargetY = sh.y;
    local.vx = sh.vx;
    local.vy = sh.vy;

    // Snap immediately only on huge teleports / respawns (> 210px)
    if (Math.hypot(sh.x - local.x, sh.y - local.y) > 210) {
      local.x = sh.x;
      local.y = sh.y;
    }

    if (!isMe) {
      local.facing = sh.f;
      local.netAimAngle = sh.a;
    }

    // Preserve local player's weapon choice while sending during spawn prep (no flicker!)
    if (isMe && state.desiredWeaponIdx !== null) {
      if (sh.w === state.desiredWeaponIdx || sh.wl) {
        local.weaponIdx = sh.w;
        state.desiredWeaponIdx = null;
      }
    } else {
      local.weaponIdx = sh.w;
    }

    local.weaponLocked = !!sh.wl;
    local.spawnPrepTimer = sh.sp;
    local.onGround = !!sh.g;
    local.crouching = !!sh.cr;
    local.blocking = !!sh.bl;
    local.hp = sh.hp;
    local.res = sh.rs;
    local.kills = sh.k;
    local.deaths = sh.d;
    local.assists = sh.as;
    local.cdQ = sh.cq;
    local.cdR = sh.cr2;
    local.cdStealth = sh.cs;
    local.attackAnim = sh.aa;
    local.attackAnimMax = sh.aam;
    local.chargingBow = !!sh.cb;
    local.bowCharge = sh.bc;
    local.longAmmo = sh.la; local.longReload = sh.lr;
    local.xbowAmmo = sh.xa; local.xbowReload = sh.xr;
    local.shortAmmo = sh.sa; local.shortReload = sh.sr2;
    local.rollTimer = sh.rt; local.rollDir = sh.rd;
    local.stealthMode = sh.sm; local.stealthLevel = sh.sl; local.crouchStillTimer = sh.cst;
    local.stun = sh.st; local.freeze = sh.fr; local.slow = sh.slw;
    local.burn = sh.bn; local.marked = sh.mk; local.antiHeal = sh.ah;
    local.downed = !!sh.dn; local.downedTimer = sh.dt;
    local.hitFlash = sh.hf;

    if (isMe && (prevPrep !== (local.spawnPrepTimer > 0) || prevLocked !== local.weaponLocked || prevWeapon !== local.weaponIdx)) {
      hudNeedsRebuild = true;
    }
  });

  state.projectiles = (snap.pr || []).map(p => ({
    kind: p.k, x: p.x, y: p.y, vx: p.vx, vy: p.vy, gravity: p.g, r: p.r, color: p.c,
  }));
  state.shieldWalls = snap.sw || [];
  state.healCircles = snap.hc || [];
  state.thunderStrikes = snap.ts || [];
  state.healthPickups = snap.pk || [];

  // Preserve visual snowflake arrays for active Blizzard zones smoothly!
  const incomingBliz = snap.bz || [];
  state.blizzardZones = incomingBliz.map((b, idx) => {
    const existing = state.blizzardZones[idx];
    const flakes = existing && existing.flakes ? existing.flakes : Array.from({ length: 40 }, () => ({
      ox: (Math.random() - 0.5) * b.halfW * 2,
      y: Math.random() * GROUND_Y,
      sp: 260 + Math.random() * 240,
      sz: 2.5 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
    }));
    return { ...b, flakes };
  });

  // Replay reliable one-shot FX, SFX, Floating Texts, Killfeed & Announcer events!
  (snap.ev || []).forEach(ev => {
    if (ev.t === 'sfx') {
      audio.play(ev.n);
    } else if (ev.t === 'txt') {
      state.floatingTexts.push({ x: ev.x, y: ev.y, vy: -44, text: ev.s, color: ev.c, size: ev.sz, life: 1.05, maxLife: 1.05 });
    } else if (ev.t === 'pt') {
      for (let i = 0; i < ev.n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (0.3 + Math.random() * 0.7) * ev.sp;
        state.particles.push({
          x: ev.x, y: ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
          size: ev.sz * (0.6 + Math.random() * 0.8), color: ev.c, gravity: ev.g,
          life: 0.26 + Math.random() * 0.34, maxLife: 0.62,
        });
      }
    } else if (ev.t === 'sw') {
      state.shockwaves.push({ x: ev.x, y: ev.y, r: ev.r, maxR: ev.maxR, color: ev.color, life: ev.life, maxLife: ev.maxLife, arc: ev.arc, dir: ev.dir });
    } else if (ev.t === 'arc') {
      state.lightningArcs.push({
        pts: ev.pts.map(([x, y]) => ({ x, y })),
        color: ev.c, coreColor: ev.cc, width: ev.w, life: 0.28, maxLife: 0.28,
      });
    } else if (ev.t === 'rev') {
      state.reviveBeams.push({ x: ev.x, y: ev.y, life: 1.4, maxLife: 1.4 });
    } else if (ev.t === 'kf') {
      state.killfeedItems.unshift({ text: ev.text, blue: ev.blue, life: 5.5 });
      if (state.killfeedItems.length > 5) state.killfeedItems.pop();
      if (state.uiHooks.onKillfeed) state.uiHooks.onKillfeed();
    } else if (ev.t === 'ann') {
      const cfg = ev.kind === 'clean'
        ? { title: '👑 CLEAN!', sub: `${ev.team === 'blue' ? 'ĐỘI XANH' : 'ĐỘI ĐỎ'} QUÉT SẠCH ĐỐI PHƯƠNG!`, color: '#fbbf24' }
        : (ev.kind === 'triple'
          ? { title: '🔥 TRIPLE KILL!', sub: `${ev.name} lập cú Triple Kill!`, color: '#f97316' }
          : { title: '⚡ DOUBLE KILL!', sub: `${ev.name} lập cú Double Kill!`, color: '#38bdf8' });
      state.announcerBanner = { ...cfg, kind: ev.kind, life: 3.1, maxLife: 3.1 };
      audio.playAnnouncer(ev.kind);
    }
  });

  if (state.uiHooks.onScoreClock) state.uiHooks.onScoreClock();
  if (hudNeedsRebuild && state.uiHooks.onRebuildHud) state.uiHooks.onRebuildHud();
}

// Smooth per-frame interpolation & dead-reckoning on Non-Host Clients (eliminates 25Hz stutter!)
export function stepClientInterpolation(dt) {
  const blend = Math.min(1, dt * 18);

  state.heroes.forEach(h => {
    // Advance target gently using last known velocity between 30Hz packets
    h.netTargetX += h.vx * dt * 0.45;
    h.netTargetY += h.vy * dt * 0.45;

    // Exponential smooth lerp toward authoritative target
    h.x += (h.netTargetX - h.x) * blend;
    h.y += (h.netTargetY - h.y) * blend;

    if (h === state.myHero && !h.downed) {
      // Zero-latency local mouse aim for own hero
      const sy = h.y - (h.crouching ? 25 : 36);
      h.aimAngle = Math.atan2(state.mouse.wy - sy, state.mouse.wx - h.x);
      if (h.rollTimer <= 0 && h.spawnPrepTimer <= 0) {
        h.facing = Math.cos(h.aimAngle) >= 0 ? 1 : -1;
      }
    } else if (typeof h.netAimAngle === 'number') {
      let diff = h.netAimAngle - h.aimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      h.aimAngle += diff * Math.min(1, dt * 16);
    }

    if (Math.abs(h.vx) > 22 && h.onGround && h.rollTimer <= 0 && h.spawnPrepTimer <= 0) {
      h.runPhase += dt * (Math.abs(h.vx) * 0.062);
    }
    if (h.spawnPrepTimer > 0) h.spawnPrepTimer = Math.max(0, h.spawnPrepTimer - dt);
    if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
    if (h.healFlash > 0) h.healFlash = Math.max(0, h.healFlash - dt);
    if (h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - dt);
  });

  // Smooth projectile motion between packets
  state.projectiles.forEach(p => {
    if (p.gravity) p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  });

  // Smooth Blizzard snowflakes
  state.blizzardZones.forEach(bz => {
    (bz.flakes || []).forEach(fl => {
      fl.y += fl.sp * dt;
      fl.ox -= 75 * dt;
      fl.rot += dt * 3.5;
      if (fl.y > GROUND_Y) fl.y = -10;
      if (fl.ox < -bz.halfW) fl.ox = bz.halfW;
    });
  });
}
