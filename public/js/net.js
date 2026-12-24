// Smooth Low-Latency WebSocket Multiplayer Sync (v8 — Syncs Ladders, Dropped Hammers, Cleric Permanent HP & Flat Shockwaves!)

import { HERO_SHOULDER_STAND, HERO_SHOULDER_CROUCH } from './constants.js';
import { getMap } from './maps.js';
import { state, isRoomHost, createHero } from './state.js';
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
    ws.onclose = () => setNetBadge(false, state.onlineConnected ? 'Mất kết nối' : 'Offline (Chơi BOT)');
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
        if (onReturnLobby) onReturnLobby(true);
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
        inp.rRelease = inp.rRelease || prev.rRelease;
        inp.f = inp.f || prev.f;
        inp.tapAttack = inp.tapAttack || prev.tapAttack;
        inp.bowRelease = inp.bowRelease || prev.bowRelease;
        inp.jumpTap = inp.jumpTap || prev.jumpTap;
        state.remoteInputs.set(msg.fromId, inp);
      } else if (msg.type === 'world_snapshot' && !isRoomHost() && state.screen === 'game') {
        applyWorldSnapshot(msg.snap);
      }
    };
  } catch {
    setNetBadge(false, 'Offline (Chơi BOT)');
  }
}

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
      ld: h.onLadder ? 1 : 0,
      cr: h.crouching ? 1 : 0,
      bl: h.blocking ? 1 : 0,
      hp: Math.round(h.hp),
      mhp: Math.round(h.maxHp),
      bhp: h.bonusMaxHp || 0,
      rs: Math.round(h.res),
      k: h.kills, d: h.deaths, as: h.assists,
      cq: +(h.cdQ.toFixed(1)), cr2: +(h.cdR.toFixed(1)), cs: +(h.cdStealth.toFixed(1)),
      aa: +(h.attackAnim.toFixed(2)), aam: h.attackAnimMax,
      qe: +(h.qEmpowerTimer.toFixed(1)),
      sd: +(h.swordDashTimer.toFixed(2)),
      ss: +(h.swordSpinTimer.toFixed(2)),
      sua: h.spearUltAiming ? 1 : 0,
      suc: +(h.spearUltCharge.toFixed(2)),
      sta: +(h.spearThrowAnim.toFixed(2)),
      ha: h.hammerAway ? 1 : 0,
      cb: h.chargingBow ? 1 : 0, bc: +(h.bowCharge.toFixed(2)),
      la: h.longAmmo, lr: +(h.longReload.toFixed(1)),
      xa: h.xbowAmmo, xr: +(h.xbowReload.toFixed(1)),
      sa: h.shortAmmo, sr2: +(h.shortReload.toFixed(1)),
      rt: +(h.rollTimer.toFixed(2)), rd: h.rollDir,
      sm: h.stealthMode, sl: +(h.stealthLevel.toFixed(2)), cst: +(h.crouchStillTimer.toFixed(2)),
      si: h.inSmokeInvis ? 1 : 0, sb2: h.smokeBlinded ? 1 : 0,
      kc: +(h.katanaCounterTimer.toFixed(2)), kw: +(h.katanaUltWindup.toFixed(2)), ka: +(h.katanaUltAngle.toFixed(2)),
      srr: h.shurikenRecallReady ? 1 : 0,
      cm: +(h.commandMark.toFixed(1)), stt: h.summonTetherActive ? 1 : 0, srcd: +(h.summonRecastCd.toFixed(1)),
      sct: +(h.soulCurseTimer || 0).toFixed(1), stm: h.soulCurseTeam || '',
      uc: h.isUndeadClone ? 1 : 0, ul: +(h.undeadLife || 0).toFixed(1),
      cls: (h.isUndeadClone || state.playMode === 'practice') ? h.cls : undefined, tm: h.isUndeadClone ? h.team : undefined, nm: h.isUndeadClone ? h.name : undefined,
      st: +(h.stun.toFixed(1)), fr: +(h.freeze.toFixed(1)), slw: +(h.slow.toFixed(1)),
      bn: +(h.burn.toFixed(1)), mk: +(h.marked.toFixed(1)), ah: +(h.antiHeal.toFixed(1)),
      dn: h.downed ? 1 : 0, hd: h.hazardDead ? 1 : 0, dt: +(h.downedTimer.toFixed(1)),
      hf: +(h.hitFlash.toFixed(2)),
    })),
    pr: state.projectiles.map(p => ({
      k: p.kind, x: Math.round(p.x), y: Math.round(p.y),
      vx: Math.round(p.vx), vy: Math.round(p.vy),
      g: p.gravity || 0, r: p.r, c: p.color, t: p.team,
      sk: p.stuck ? 1 : 0, rc: p.recalling ? 1 : 0,
      ox: p.owner ? Math.round(p.owner.x) : 0, oy: p.owner ? Math.round(p.owner.y - 34) : 0,
    })),
    dh: (state.droppedHammers || []).map(d => ({ o: d.ownerId, x: Math.round(d.x), y: Math.round(d.y), a: +(d.angle || 0.35).toFixed(2), l: +(d.life.toFixed(1)) })),
    mc: (state.mageClones || []).map(c => ({ t: c.team, x: Math.round(c.x), y: Math.round(c.y), f: c.facing, l: +(c.life.toFixed(2)), ml: c.maxLife })),
    sz: (state.smokeZones || []).map(z => ({ t: z.team, x: Math.round(z.x), y: Math.round(z.y), r: z.r, l: +(z.life.toFixed(2)), ml: z.maxLife })),
    kr: (state.katanaRifts || []).map(r => ({ t: r.team, x1: Math.round(r.x1), y1: Math.round(r.y1), x2: Math.round(r.x2), y2: Math.round(r.y2), d: +(r.delay.toFixed(2)), bl: +(r.burstLife.toFixed(2)), dt: r.detonated ? 1 : 0 })),
    su: (state.summons || []).map(s => ({
      id: s.id, k: s.kind, t: s.team, o: s.ownerId,
      x: Math.round(s.x), y: Math.round(s.y), f: s.facing,
      hp: Math.round(s.hp), mhp: Math.round(s.maxHp), sh: Math.round(s.shield || 0),
      sc: +(s.scale || 1).toFixed(2), l: +(s.life.toFixed(1)), ml: s.maxLife,
      aa: +(s.attackAnim || 0).toFixed(2), hf: +(s.hitFlash || 0).toFixed(2),
      frz: +(s.frenzyTimer || 0).toFixed(1), rp: +(s.runPhase || 0).toFixed(2),
      cf: s.isCommandFlying ? 1 : 0,
      ibt: +(s.iceBreathTimer || 0).toFixed(2), iba: +(s.iceBreathAngle || 0).toFixed(2),
      le: s.lastElement || 0, asc: s.ascending ? 1 : 0,
    })),
    gd: (state.golemDrops || []).map(g => ({ t: g.team, x: Math.round(g.x), y: Math.round(g.y), d: +(g.delay.toFixed(2)), md: g.maxDelay })),
    np: (state.necroPortals || []).map(n => ({ t: n.team, x: Math.round(n.x), y: Math.round(n.y), l: +(n.life.toFixed(2)) })),
    hc: state.healCircles.map(c => ({ team: c.team, x: Math.round(c.x), y: Math.round(c.y), r: c.r, life: +(c.life.toFixed(1)) })),
    bz: state.blizzardZones.map(b => ({ team: b.team, x: Math.round(b.x), halfW: b.halfW, cloudY: b.cloudY || 220, life: +(b.life.toFixed(2)) })),
    ts: state.thunderStrikes.map(t => ({ x: Math.round(t.x), cloudY: t.cloudY || 180, delay: +(t.delay.toFixed(2)), struck: t.struck, flashLife: +(t.flashLife.toFixed(2)) })),
    pk: state.healthPickups.map(p => ({ side: p.side, x: p.x, y: p.y, active: p.active })),
    ev: events,
  };
}

export function applyWorldSnapshot(snap) {
  state.scoreBlue = snap.sb;
  state.scoreRed = snap.sr;
  state.matchTimeLeft = snap.mt;
  if (snap.mo && !state.matchOver) {
    finishMatch(state.scoreBlue > state.scoreRed ? 'blue' : (state.scoreRed > state.scoreBlue ? 'red' : 'draw'));
  }

  const map = getMap(state.activeMapId);
  let hudNeedsRebuild = false;

  // Dynamically remove expired Undead Clones no longer present on Host
  const incomingSlots = new Set(snap.h.map(sh => sh.s));
  state.heroes = state.heroes.filter(h => !h.isUndeadClone || incomingSlots.has(h.slotId));

  snap.h.forEach(sh => {
    let local = state.heroes.find(h => h.slotId === sh.s);
    if (!local && sh.uc && sh.cls && sh.tm) {
      local = createHero({ slotId: sh.s, team: sh.tm, isBot: true, clientId: null, name: sh.nm || '💀 Undead', cls: sh.cls }, state.activeMapId, false);
      local.isUndeadClone = true;
      local.x = sh.x; local.y = sh.y;
      state.heroes.push(local);
    }
    if (!local) return;

    const isMe = local === state.myHero;
    const prevPrep = local.spawnPrepTimer > 0;
    const prevLocked = local.weaponLocked;
    const prevWeapon = local.weaponIdx;

    local.netTargetX = sh.x;
    local.netTargetY = sh.y;
    local.vx = sh.vx;
    local.vy = sh.vy;

    if (Math.hypot(sh.x - local.x, sh.y - local.y) > 260) {
      local.x = sh.x;
      local.y = sh.y;
    }

    if (!isMe) {
      local.facing = sh.f;
      local.netAimAngle = sh.a;
    }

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
    local.onLadder = !!sh.ld;
    local.crouching = !!sh.cr;
    local.blocking = !!sh.bl;
    local.hp = sh.hp;
    if (sh.mhp) local.maxHp = sh.mhp;
    local.bonusMaxHp = sh.bhp || 0;
    local.res = sh.rs;
    local.kills = sh.k; local.deaths = sh.d; local.assists = sh.as;
    local.cdQ = sh.cq; local.cdR = sh.cr2; local.cdStealth = sh.cs;
    local.attackAnim = sh.aa; local.attackAnimMax = sh.aam;
    local.qEmpowerTimer = sh.qe || 0;
    local.swordDashTimer = sh.sd || 0;
    local.swordSpinTimer = sh.ss || 0;
    local.spearUltAiming = !!sh.sua;
    local.spearUltCharge = sh.suc || 0;
    local.spearThrowAnim = sh.sta || 0;
    local.hammerAway = !!sh.ha;
    local.chargingBow = !!sh.cb; local.bowCharge = sh.bc;
    local.longAmmo = sh.la; local.longReload = sh.lr;
    local.xbowAmmo = sh.xa; local.xbowReload = sh.xr;
    local.shortAmmo = sh.sa; local.shortReload = sh.sr2;
    local.rollTimer = sh.rt; local.rollDir = sh.rd;
    local.stealthMode = sh.sm; local.stealthLevel = sh.sl; local.crouchStillTimer = sh.cst;
    local.inSmokeInvis = !!sh.si; local.smokeBlinded = !!sh.sb2;
    local.katanaCounterTimer = sh.kc || 0; local.katanaUltWindup = sh.kw || 0; local.katanaUltAngle = sh.ka || 0;
    local.shurikenRecallReady = !!sh.srr;
    local.commandMark = sh.cm || 0; local.summonTetherActive = !!sh.stt; local.summonRecastCd = sh.srcd || 0;
    local.soulCurseTimer = sh.sct || 0; local.soulCurseTeam = sh.stm || null;
    local.isUndeadClone = !!sh.uc; local.undeadLife = sh.ul || 0;
    if (sh.cls && local.cls !== sh.cls) local.cls = sh.cls;
    local.stun = sh.st; local.freeze = sh.fr; local.slow = sh.slw;
    local.burn = sh.bn; local.marked = sh.mk; local.antiHeal = sh.ah;
    local.downed = !!sh.dn; local.hazardDead = !!sh.hd; local.downedTimer = sh.dt;
    local.hitFlash = sh.hf;

    if (isMe && (prevPrep !== (local.spawnPrepTimer > 0) || prevLocked !== local.weaponLocked || prevWeapon !== local.weaponIdx)) {
      hudNeedsRebuild = true;
    }
  });

  state.projectiles = (snap.pr || []).map(p => ({
    kind: p.k, x: p.x, y: p.y, vx: p.vx, vy: p.vy, gravity: p.g, r: p.r, color: p.c, team: p.t,
    stuck: !!p.sk, recalling: !!p.rc, ownerX: p.ox, ownerY: p.oy,
  }));
  state.droppedHammers = (snap.dh || []).map(d => ({
    ownerId: d.o, x: d.x, y: d.y, angle: d.a, life: d.l,
  }));
  state.mageClones = (snap.mc || []).map(c => ({
    team: c.t, x: c.x, y: c.y, facing: c.f, life: c.l, maxLife: c.ml || 1.0,
  }));
  state.smokeZones = (snap.sz || []).map(z => ({
    team: z.t, x: z.x, y: z.y, r: z.r, life: z.l, maxLife: z.ml || 3.0,
  }));
  state.katanaRifts = (snap.kr || []).map(r => ({
    team: r.t, x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2, delay: r.d, burstLife: r.bl, detonated: !!r.dt,
  }));
  state.summons = (snap.su || []).map(s => ({
    id: s.id, kind: s.k, team: s.t, ownerId: s.o,
    x: s.x, y: s.y, facing: s.f, hp: s.hp, maxHp: s.mhp, shield: s.sh,
    scale: s.sc, life: s.l, maxLife: s.ml, attackAnim: s.aa, hitFlash: s.hf,
    frenzyTimer: s.frz, runPhase: s.rp, isCommandFlying: !!s.cf,
    iceBreathTimer: s.ibt || 0, iceBreathAngle: s.iba || 0,
    lastElement: s.le || 0, ascending: !!s.asc,
  }));
  state.golemDrops = (snap.gd || []).map(g => ({
    team: g.t, x: g.x, y: g.y, delay: g.d, maxDelay: g.md || 0.55,
  }));
  state.necroPortals = (snap.np || []).map(n => ({
    team: n.t, x: n.x, y: n.y, life: n.l,
  }));
  state.healCircles = snap.hc || [];
  state.thunderStrikes = snap.ts || [];
  state.healthPickups = snap.pk || [];

  const incomingBliz = snap.bz || [];
  state.blizzardZones = incomingBliz.map((b, idx) => {
    const existing = state.blizzardZones[idx];
    const cloudY = b.cloudY || 220;
    const flakes = existing && existing.flakes ? existing.flakes : Array.from({ length: 68 }, () => ({
      ox: (Math.random() - 0.5) * b.halfW * 2,
      y: cloudY + Math.random() * (map.groundY - cloudY),
      sp: 310 + Math.random() * 240,
      sz: 4.0 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
    }));
    return { ...b, cloudY, flakes };
  });

  (snap.ev || []).forEach(ev => {
    if (ev.t === 'sfx') {
      audio.play(ev.n);
    } else if (ev.t === 'txt') {
      state.floatingTexts.push({ x: ev.x, y: ev.y, vy: -46, text: ev.s, color: ev.c, size: ev.sz, life: 1.05, maxLife: 1.05 });
    } else if (ev.t === 'pt') {
      for (let i = 0; i < ev.n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (0.3 + Math.random() * 0.7) * ev.sp;
        state.particles.push({
          x: ev.x, y: ev.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
          size: ev.sz * (0.6 + Math.random() * 0.8), color: ev.c, gravity: ev.g,
          life: 0.28 + Math.random() * 0.34, maxLife: 0.64,
        });
      }
    } else if (ev.t === 'sw') {
      state.shockwaves.push({ x: ev.x, y: ev.y, r: ev.r, maxR: ev.maxR, flat: !!ev.flat, color: ev.color, life: ev.life, maxLife: ev.maxLife });
    } else if (ev.t === 'arc') {
      state.lightningArcs.push({
        pts: ev.pts.map(([x, y]) => ({ x, y })),
        color: ev.c, coreColor: ev.cc, width: ev.w, life: 0.32, maxLife: 0.32,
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

export function stepClientInterpolation(dt) {
  const blend = Math.min(1, dt * 18);
  const map = getMap(state.activeMapId);

  state.heroes.forEach(h => {
    h.netTargetX += h.vx * dt * 0.45;
    h.netTargetY += h.vy * dt * 0.45;
    h.x += (h.netTargetX - h.x) * blend;
    h.y += (h.netTargetY - h.y) * blend;

    if (h === state.myHero && !h.downed) {
      const sy = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      h.aimAngle = Math.atan2(state.mouse.wy - sy, state.mouse.wx - h.x);
      if (h.rollTimer <= 0 && h.spawnPrepTimer <= 0 && h.swordDashTimer <= 0 && h.swordSpinTimer <= 0) {
        h.facing = Math.cos(h.aimAngle) >= 0 ? 1 : -1;
      }
    } else if (typeof h.netAimAngle === 'number') {
      let diff = h.netAimAngle - h.aimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      h.aimAngle += diff * Math.min(1, dt * 16);
    }

    if (h.onLadder && Math.abs(h.vy) > 10) {
      h.climbPhase = (h.climbPhase || 0) + dt * 9;
    } else if (Math.abs(h.vx) > 22 && h.onGround && h.rollTimer <= 0 && h.spawnPrepTimer <= 0 && h.swordDashTimer <= 0) {
      h.runPhase += dt * (Math.abs(h.vx) * 0.056);
    }
    if (h.spawnPrepTimer > 0) h.spawnPrepTimer = Math.max(0, h.spawnPrepTimer - dt);
    if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
    if (h.healFlash > 0) h.healFlash = Math.max(0, h.healFlash - dt);
    if (h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - dt);
    if (h.swordSpinTimer > 0) h.swordSpinTimer = Math.max(0, h.swordSpinTimer - dt);
    if (h.spearThrowAnim > 0) h.spearThrowAnim = Math.max(0, h.spearThrowAnim - dt);
    if (h.katanaCounterTimer > 0) h.katanaCounterTimer = Math.max(0, h.katanaCounterTimer - dt);
    if (h.katanaUltWindup > 0) h.katanaUltWindup = Math.max(0, h.katanaUltWindup - dt);
  });

  (state.summons || []).forEach(s => {
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
    if (s.attackAnim > 0) s.attackAnim = Math.max(0, s.attackAnim - dt);
    if (s.iceBreathTimer > 0) s.iceBreathTimer = Math.max(0, s.iceBreathTimer - dt);
    s.runPhase = (s.runPhase || 0) + dt * (s.ascending ? 16 : 6);
  });
  (state.mageClones || []).forEach(c => {
    c.life = Math.max(0, c.life - dt);
  });

  state.projectiles.forEach(p => {
    if (p.gravity) p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  });

  state.blizzardZones.forEach(bz => {
    const cloudY = bz.cloudY || 220;
    (bz.flakes || []).forEach(fl => {
      fl.y += fl.sp * dt;
      fl.ox -= 75 * dt;
      fl.rot += dt * 3.5;
      if (fl.y > map.groundY) fl.y = cloudY + Math.random() * 28;
      if (fl.ox < -bz.halfW) fl.ox = bz.halfW;
    });
  });
}
