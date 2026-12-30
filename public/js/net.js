// Smooth Low-Latency WebSocket Multiplayer Sync (v8 — Syncs Ladders, Dropped Hammers, Cleric Permanent HP & Flat Shockwaves!)

import { HERO_SHOULDER_STAND, HERO_SHOULDER_CROUCH } from './constants.js';
import { getMap } from './maps.js';
import { state, isRoomHost, createHero } from './state.js';
import { audio } from './audio.js';
import { perf } from './perf.js';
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
        inp.dropTap = inp.dropTap || prev.dropTap;
        state.remoteInputs.set(msg.fromId, inp);
      } else if (msg.type === 'world_snapshot' && !isRoomHost() && state.screen === 'game') {
        applyWorldSnapshot(msg.snap);
      }
    };
  } catch {
    setNetBadge(false, 'Offline (Chơi BOT)');
  }
}

// v12 Compact Delta-Stripped Snapshot: omits zero/false fields & empty arrays (~60% smaller packets for lag-free multi-room play!)
export function buildWorldSnapshot() {
  const events = state.outgoingNetEvents;
  state.outgoingNetEvents = [];
  const isPrac = state.playMode === 'practice';

  const snap = {
    clock: Math.round(state.time * 1000),
    sb: state.scoreBlue,
    sr: state.scoreRed,
    mt: Math.round(state.matchTimeLeft * 10) / 10,
    h: state.heroes.map(h => {
      const o = {
        s: h.slotId, w: h.weaponIdx,
        x: Math.round(h.x), y: Math.round(h.y),
        vx: Math.round(h.vx), vy: Math.round(h.vy),
        f: h.facing, a: +(h.aimAngle.toFixed(2)),
        hp: Math.round(h.hp), mhp: Math.round(h.maxHp), rs: Math.round(h.res),
        k: h.kills, d: h.deaths, as: h.assists,
      };
      if (h.onGround) o.g = 1;
      if (h.onLadder) o.ld = 1;
      if (h.crouching) o.cr = 1;
      if (h.blocking) o.bl = 1;
      if (h.weaponLocked) o.wl = 1;
      if (h.spawnPrepTimer > 0) o.sp = +(h.spawnPrepTimer.toFixed(1));
      if (h.bonusMaxHp) o.bhp = h.bonusMaxHp;
      if (h.cdQ > 0) o.cq = +(h.cdQ.toFixed(1));
      if (h.cdR > 0) o.cr2 = +(h.cdR.toFixed(1));
      if (h.cdStealth > 0) o.cs = +(h.cdStealth.toFixed(1));
      if (h.attackAnim > 0) { o.aa = +(h.attackAnim.toFixed(2)); o.aam = h.attackAnimMax; }
      if (h.qEmpowerTimer > 0) o.qe = +(h.qEmpowerTimer.toFixed(1));
      if (h.swordDashTimer > 0) o.sd = +(h.swordDashTimer.toFixed(2));
      if (h.swordSpinTimer > 0) o.ss = +(h.swordSpinTimer.toFixed(2));
      if (h.spearUltAiming) { o.sua = 1; o.suc = +(h.spearUltCharge.toFixed(2)); }
      if (h.spearThrowAnim > 0) o.sta = +(h.spearThrowAnim.toFixed(2));
      if (h.hammerAway) o.ha = 1;
      if (h.hammerThrowAnim > 0) o.hta = +(h.hammerThrowAnim.toFixed(2));
      if (h.leapActive) o.lp = 1;
      if (h.ultFloatTimer > 0) o.uf = +(h.ultFloatTimer.toFixed(2));
      if (h.mageUltCastTimer > 0) { o.mu = +(h.mageUltCastTimer.toFixed(2)); o.mw = h.mageUltCastWeapon === 'staff_ice' ? 1 : (h.mageUltCastWeapon === 'staff_lightning' ? 2 : 0); }
      if (h.clericUltVfxTimer > 0) o.cuv = +(h.clericUltVfxTimer.toFixed(2));
      if (h.bookSnapAnim > 0) o.bs = +(h.bookSnapAnim.toFixed(2));
      if (h.summonGlowAnim > 0) o.sg = +(h.summonGlowAnim.toFixed(2));
      if (h.katanaCounterStrikeAnim > 0) o.kcs = +(h.katanaCounterStrikeAnim.toFixed(2));
      if (h.shurikenUltAnim > 0) o.shua = +(h.shurikenUltAnim.toFixed(2));
      if (h.chargingBow) { o.cb = 1; o.bc = +(h.bowCharge.toFixed(2)); }
      if (h.cls === 'archer') {
        o.la = h.longAmmo; if (h.longReload > 0) o.lr = +(h.longReload.toFixed(1));
        o.xa = h.xbowAmmo; if (h.xbowReload > 0) o.xr = +(h.xbowReload.toFixed(1));
        o.sa = h.shortAmmo; if (h.shortReload > 0) o.sr2 = +(h.shortReload.toFixed(1));
        if (h.stealthMode !== 'none') { o.sm = h.stealthMode; o.sl = +(h.stealthLevel.toFixed(2)); }
        if (h.crouchStillTimer > 0) o.cst = +(h.crouchStillTimer.toFixed(2));
      }
      if (h.rollTimer > 0) { o.rt = +(h.rollTimer.toFixed(2)); o.rd = h.rollDir; }
      if (h.inSmokeInvis) o.si = 1;
      if (h.smokeBlinded) o.sb2 = 1;
      if (h.katanaCounterTimer > 0) o.kc = +(h.katanaCounterTimer.toFixed(2));
      if (h.katanaUltWindup > 0) { o.kw = +(h.katanaUltWindup.toFixed(2)); o.ka = +(h.katanaUltAngle.toFixed(2)); }
      if (h.shurikenRecallReady) o.srr = 1;
      if (h.commandMark > 0) o.cm = +(h.commandMark.toFixed(1));
      if (h.summonTetherActive) o.stt = 1;
      if (h.summonRecastCd > 0) o.srcd = +(h.summonRecastCd.toFixed(1));
      if (h.soulCurseTimer > 0) { o.sct = +(h.soulCurseTimer.toFixed(1)); o.stm = h.soulCurseTeam || ''; }
      if (h.isUndeadClone || isPrac) o.cls = h.cls;
      if (h.isUndeadClone) { o.uc = 1; o.ul = +(h.undeadLife.toFixed(1)); o.tm = h.team; o.nm = h.name; }
      if (h.stun > 0) o.st = +(h.stun.toFixed(1));
      if (h.freeze > 0) o.fr = +(h.freeze.toFixed(1));
      if (h.slow > 0) o.slw = +(h.slow.toFixed(1));
      if (h.burn > 0) o.bn = +(h.burn.toFixed(1));
      if (h.marked > 0) o.mk = +(h.marked.toFixed(1));
      if (h.antiHeal > 0) o.ah = +(h.antiHeal.toFixed(1));
      if (h.downed) { o.dn = 1; o.dt = +(h.downedTimer.toFixed(1)); if (h.hazardDead) o.hd = 1; }
      if (h.hitFlash > 0) o.hf = +(h.hitFlash.toFixed(2));
      return o;
    }),
    pk: state.healthPickups.map(p => ({ side: p.side, x: p.x, y: p.y, active: p.active })),
  };

  if (state.matchOver) snap.mo = 1;
  if (state.projectiles.length > 0) {
    snap.pr = state.projectiles.map(p => {
      const o = { k: p.kind, x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), r: p.r, c: p.color, t: p.team };
      if (p.gravity) o.g = p.gravity;
      if (p.stuck) o.sk = 1;
      if (p.recalling) { o.rc = 1; if (p.owner) { o.ox = Math.round(p.owner.x); o.oy = Math.round(p.owner.y - 34); } }
      return o;
    });
  }
  if (state.droppedHammers?.length) snap.dh = state.droppedHammers.map(d => ({ o: d.ownerId, x: Math.round(d.x), y: Math.round(d.y), a: +(d.angle || 0.35).toFixed(2), l: +(d.life.toFixed(1)) }));
  if (state.mageClones?.length) snap.mc = state.mageClones.map(c => ({ t: c.team, x: Math.round(c.x), y: Math.round(c.y), f: c.facing, l: +(c.life.toFixed(2)), ml: c.maxLife }));
  if (state.smokeZones?.length) snap.sz = state.smokeZones.map(z => ({ t: z.team, x: Math.round(z.x), y: Math.round(z.y), r: z.r, l: +(z.life.toFixed(2)), ml: z.maxLife }));
  if (state.katanaRifts?.length) snap.kr = state.katanaRifts.map(r => ({ t: r.team, x1: Math.round(r.x1), y1: Math.round(r.y1), x2: Math.round(r.x2), y2: Math.round(r.y2), d: +(r.delay.toFixed(2)), bl: +(r.burstLife.toFixed(2)), dt: r.detonated ? 1 : 0 }));
  if (state.summons?.length) {
    snap.su = state.summons.map(s => {
      const o = {
        id: s.id, k: s.kind, t: s.team, o: s.ownerId,
        x: Math.round(s.x), y: Math.round(s.y), f: s.facing,
        hp: Math.round(s.hp), mhp: Math.round(s.maxHp),
        sc: +(s.scale || 1).toFixed(2), l: +(s.life.toFixed(1)), ml: s.maxLife,
        rp: +(s.runPhase || 0).toFixed(2),
      };
      if (s.shield) o.sh = Math.round(s.shield);
      if (s.isColossus) o.ic = 1;
      if (s.animState && s.animState !== 'idle') o.as = s.animState;
      if (s.animTime) o.at = +(s.animTime.toFixed(2));
      if (s.dying) { o.dy = 1; o.dt = +(s.deathTimer || 0).toFixed(2); }
      if (s.attackAnim > 0) o.aa = +(s.attackAnim.toFixed(2));
      if (s.hitFlash > 0) o.hf = +(s.hitFlash.toFixed(2));
      if (s.frenzyTimer > 0) o.frz = +(s.frenzyTimer.toFixed(1));
      if (s.isCommandFlying) o.cf = 1;
      if (s.iceBreathTimer > 0) { o.ibt = +(s.iceBreathTimer.toFixed(2)); o.iba = +(s.iceBreathAngle || 0).toFixed(2); }
      if (s.lastElement) o.le = s.lastElement;
      if (s.descending) o.dsc = 1;
      if (s.ascending) o.asc = 1;
      return o;
    });
  }
  if (state.skyDragons?.length) {
    snap.sd = state.skyDragons.map(d => ({
      id: d.id, sp: d.species, dr: d.dir,
      x: Math.round(d.x), y: Math.round(d.topY), vx: Math.round(d.vx),
      hw: d.halfW, ag: +(d.age || 0).toFixed(2), ph: +(d.phase || 0).toFixed(2),
    }));
  }
  if (state.golemDrops?.length) snap.gd = state.golemDrops.map(g => ({ t: g.team, x: Math.round(g.x), y: Math.round(g.y), d: +(g.delay.toFixed(2)), md: g.maxDelay }));
  if (state.healCircles.length) snap.hc = state.healCircles.map(c => ({ team: c.team, x: Math.round(c.x), y: Math.round(c.y), r: c.r, life: +(c.life.toFixed(1)) }));
  if (state.blizzardZones.length) snap.bz = state.blizzardZones.map(b => ({ team: b.team, x: Math.round(b.x), halfW: b.halfW, cloudY: b.cloudY || 220, life: +(b.life.toFixed(2)) }));
  if (state.eruption) {
    const { x, y, start } = state.eruption;
    snap.eruption = { x, y, start };
  }
  if (state.thunderStrikes.length) snap.ts = state.thunderStrikes.map(t => ({ x: Math.round(t.x), cloudY: t.cloudY || 180, cloudW: t.cloudW || 560, groupId: t.groupId || 0, delay: +(t.delay.toFixed(2)), struck: t.struck, flashLife: +(t.flashLife.toFixed(2)), endY: t.endY, env: t.isEnvHazard ? 1 : 0 }));
  if (events.length) snap.ev = events;

  return snap;
}

export function applyWorldSnapshot(snap) {
  if (Number.isFinite(snap.clock)) state.time = snap.clock / 1000;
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
    local.netAge = 0;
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
    local.spawnPrepTimer = sh.sp || 0;
    local.onGround = !!sh.g;
    local.onLadder = !!sh.ld;
    local.crouching = !!sh.cr;
    local.blocking = !!sh.bl;
    local.hp = sh.hp;
    if (sh.mhp) local.maxHp = sh.mhp;
    local.bonusMaxHp = sh.bhp || 0;
    local.res = sh.rs;
    local.kills = sh.k; local.deaths = sh.d; local.assists = sh.as;
    local.cdQ = sh.cq || 0; local.cdR = sh.cr2 || 0; local.cdStealth = sh.cs || 0;
    local.attackAnim = sh.aa || 0; local.attackAnimMax = sh.aam || 0.35;
    local.qEmpowerTimer = sh.qe || 0;
    local.swordDashTimer = sh.sd || 0;
    local.swordSpinTimer = sh.ss || 0;
    local.spearUltAiming = !!sh.sua;
    local.spearUltCharge = sh.suc || 0;
    local.spearThrowAnim = sh.sta || 0;
    local.hammerAway = !!sh.ha;
    local.hammerThrowAnim = sh.hta || 0;
    local.leapActive = !!sh.lp;
    local.ultFloatTimer = sh.uf || 0;
    local.mageUltCastTimer = sh.mu || 0;
    local.mageUltCastWeapon = sh.mu > 0 ? (['staff_fire', 'staff_ice', 'staff_lightning'][sh.mw || 0]) : '';
    local.clericUltVfxTimer = sh.cuv || 0;
    local.bookSnapAnim = sh.bs || 0;
    local.summonGlowAnim = sh.sg || 0;
    local.katanaCounterStrikeAnim = sh.kcs || 0;
    local.shurikenUltAnim = sh.shua || 0;
    local.chargingBow = !!sh.cb; local.bowCharge = sh.bc || 0;
    if (sh.la !== undefined) local.longAmmo = sh.la;
    local.longReload = sh.lr || 0;
    if (sh.xa !== undefined) local.xbowAmmo = sh.xa;
    local.xbowReload = sh.xr || 0;
    if (sh.sa !== undefined) local.shortAmmo = sh.sa;
    local.shortReload = sh.sr2 || 0;
    local.rollTimer = sh.rt || 0; local.rollDir = sh.rd || 1;
    local.stealthMode = sh.sm || 'none'; local.stealthLevel = sh.sl || 0; local.crouchStillTimer = sh.cst || 0;
    local.inSmokeInvis = !!sh.si; local.smokeBlinded = !!sh.sb2;
    local.katanaCounterTimer = sh.kc || 0; local.katanaUltWindup = sh.kw || 0; local.katanaUltAngle = sh.ka || 0;
    local.shurikenRecallReady = !!sh.srr;
    local.commandMark = sh.cm || 0; local.summonTetherActive = !!sh.stt; local.summonRecastCd = sh.srcd || 0;
    local.soulCurseTimer = sh.sct || 0; local.soulCurseTeam = sh.stm || null;
    local.isUndeadClone = !!sh.uc; local.undeadLife = sh.ul || 0;
    if (sh.cls && local.cls !== sh.cls) { local.cls = sh.cls; if (isMe) hudNeedsRebuild = true; }
    local.stun = sh.st || 0; local.freeze = sh.fr || 0; local.slow = sh.slw || 0;
    local.burn = sh.bn || 0; local.marked = sh.mk || 0; local.antiHeal = sh.ah || 0;
    local.downed = !!sh.dn; local.hazardDead = !!sh.hd; local.downedTimer = sh.dt || 0;
    local.hitFlash = sh.hf || 0;

    if (isMe && (prevPrep !== (local.spawnPrepTimer > 0) || prevLocked !== local.weaponLocked || prevWeapon !== local.weaponIdx)) {
      hudNeedsRebuild = true;
    }
  });

  state.projectiles = (snap.pr || []).map(p => ({
    kind: p.k, x: p.x, y: p.y, vx: p.vx, vy: p.vy, gravity: p.g || 0, r: p.r, color: p.c, team: p.t,
    stuck: !!p.sk, recalling: !!p.rc, ownerX: p.ox || 0, ownerY: p.oy || 0,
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
  // Preserve existing summon positions so summons glide smoothly at 60/144fps instead of snapping at 25Hz!
  const prevSumMap = new Map((state.summons || []).map(s => [s.id, s]));
  state.summons = (snap.su || []).map(s => {
    const prev = prevSumMap.get(s.id);
    const curX = prev && Math.hypot(s.x - prev.x, s.y - prev.y) < 220 ? prev.x : s.x;
    const curY = prev && Math.hypot(s.x - prev.x, s.y - prev.y) < 220 ? prev.y : s.y;
    return {
      id: s.id, kind: s.k, team: s.t, ownerId: s.o,
      x: curX, y: curY, netTargetX: s.x, netTargetY: s.y,
      facing: s.f, hp: s.hp, maxHp: s.mhp, shield: s.sh || 0,
      isColossus: !!s.ic, animState: s.as || 'idle', animTime: s.at || 0,
      dying: !!s.dy, deathTimer: s.dt || 0,
      scale: s.sc, life: s.l, maxLife: s.ml, attackAnim: s.aa || 0, hitFlash: s.hf || 0,
      frenzyTimer: s.frz || 0, runPhase: s.rp || 0, isCommandFlying: !!s.cf,
      iceBreathTimer: s.ibt || 0, iceBreathAngle: s.iba || 0,
      lastElement: s.le || 0, descending: !!s.dsc, ascending: !!s.asc,
    };
  });
  const prevSkyMap = new Map((state.skyDragons || []).map(d => [d.id, d]));
  state.skyDragons = (snap.sd || []).map(d => {
    const prev = prevSkyMap.get(d.id);
    const curX = prev && Math.abs(d.x - prev.x) < 260 ? prev.x : d.x;
    const curY = prev && Math.abs(d.y - prev.topY) < 120 ? prev.topY : d.y;
    return {
      id: d.id, species: d.sp, dir: d.dr,
      x: curX, prevX: curX, y: curY, topY: curY, prevTopY: curY,
      netTargetX: d.x, netTargetY: d.y, vx: d.vx,
      halfW: d.hw || 78, age: d.ag || 0, phase: d.ph || 0,
    };
  });
  state.golemDrops = (snap.gd || []).map(g => ({
    team: g.t, x: g.x, y: g.y, delay: g.d, maxDelay: g.md || 0.55,
  }));
  state.necroPortals = [];
  state.healCircles = snap.hc || [];
  state.eruption = snap.eruption || null;
  state.thunderStrikes = (snap.ts || []).map(t => ({ ...t, isEnvHazard: !!t.env }));
  state.healthPickups = snap.pk || state.healthPickups;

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
      audio.play(ev.n, ev, state.myHero);
    } else if (ev.t === 'txt') {
      state.floatingTexts.push({ x: ev.x, y: ev.y, vy: -46, text: ev.s, color: ev.c, size: ev.sz, life: 1.05, maxLife: 1.05 });
    } else if (ev.t === 'pt') {
      const avail = perf.getMaxParticles() - state.particles.length;
      const toAdd = Math.min(perf.isSmooth() ? Math.ceil(ev.n * 0.5) : ev.n, Math.max(0, avail));
      for (let i = 0; i < toAdd; i++) {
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
        color: ev.c, coreColor: ev.cc, width: ev.w, style: ev.st || 'arc', seed: Math.floor(Math.random() * 1000), life: 0.32, maxLife: 0.32,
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

// v12 Anti-Lag Smooth Interpolation + Clamped Dead-Reckoning + Responsive Client-Side Movement for Remote Players!
export function stepClientInterpolation(dt) {
  const remoteBlend = 1 - Math.exp(-13 * dt);
  const localBlend = 1 - Math.exp(-16 * dt);
  const map = getMap(state.activeMapId);

  state.heroes.forEach(h => {
    const isMe = h === state.myHero;
    h.netAge = (h.netAge || 0) + dt;
    // Clamp velocity dead-reckoning to <= 55ms so packet spikes NEVER rubber-band characters through walls!
    if (h.netAge <= 0.055) {
      h.netTargetX += h.vx * dt * 0.65;
      h.netTargetY += h.vy * dt * 0.55;
    }

    // Gentle instant client-side horizontal feel for non-host player while reconciling smoothly to Host authority!
    if (isMe && !h.downed && h.stun <= 0 && h.freeze <= 0 && h.spawnPrepTimer <= 0) {
      const dir = (state.keys['KeyD'] || state.keys['ArrowRight'] ? 1 : 0) - (state.keys['KeyA'] || state.keys['ArrowLeft'] ? 1 : 0);
      if (dir !== 0 && Math.abs(h.netTargetX - h.x) < 75) {
        h.x += dir * (h.crouching ? 85 : 195) * dt;
      }
    }

    const blend = isMe ? localBlend : remoteBlend;
    h.x += (h.netTargetX - h.x) * blend;
    h.y += (h.netTargetY - h.y) * blend;

    if (isMe && !h.downed) {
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
      h.climbPhase = (h.climbPhase || 0) + (h.vy < 0 ? 1 : -1) * dt * 10.5;
    } else if (Math.abs(h.vx) > 22 && h.onGround && h.rollTimer <= 0 && h.spawnPrepTimer <= 0 && h.swordDashTimer <= 0) {
      h.runPhase += dt * (Math.abs(h.vx) * 0.056);
    }
    if (h.spawnPrepTimer > 0) h.spawnPrepTimer = Math.max(0, h.spawnPrepTimer - dt);
    if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
    if (h.healFlash > 0) h.healFlash = Math.max(0, h.healFlash - dt);
    if (h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - dt);
    if (h.swordSpinTimer > 0) h.swordSpinTimer = Math.max(0, h.swordSpinTimer - dt);
    if (h.spearThrowAnim > 0) h.spearThrowAnim = Math.max(0, h.spearThrowAnim - dt);
    if (h.hammerThrowAnim > 0) h.hammerThrowAnim = Math.max(0, h.hammerThrowAnim - dt);
    if (h.ultFloatTimer > 0) h.ultFloatTimer = Math.max(0, h.ultFloatTimer - dt);
    if (h.mageUltCastTimer > 0) h.mageUltCastTimer = Math.max(0, h.mageUltCastTimer - dt);
    if (h.clericUltVfxTimer > 0) h.clericUltVfxTimer = Math.max(0, h.clericUltVfxTimer - dt);
    if (h.bookSnapAnim > 0) h.bookSnapAnim = Math.max(0, h.bookSnapAnim - dt);
    if (h.summonGlowAnim > 0) h.summonGlowAnim = Math.max(0, h.summonGlowAnim - dt);
    if (h.katanaCounterTimer > 0) h.katanaCounterTimer = Math.max(0, h.katanaCounterTimer - dt);
    if (h.katanaCounterStrikeAnim > 0) h.katanaCounterStrikeAnim = Math.max(0, h.katanaCounterStrikeAnim - dt);
    if (h.shurikenUltAnim > 0) h.shurikenUltAnim = Math.max(0, h.shurikenUltAnim - dt);
    if (h.katanaUltWindup > 0) h.katanaUltWindup = Math.max(0, h.katanaUltWindup - dt);
  });

  // Smooth exponential summon interpolation (prevents 25Hz stepping on Dragon/Golem/Skeletons!)
  (state.summons || []).forEach(s => {
    if (typeof s.netTargetX === 'number') {
      s.x += (s.netTargetX - s.x) * remoteBlend;
      s.y += (s.netTargetY - s.y) * remoteBlend;
    }
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
    if (s.attackAnim > 0) s.attackAnim = Math.max(0, s.attackAnim - dt);
    if (s.iceBreathTimer > 0) s.iceBreathTimer = Math.max(0, s.iceBreathTimer - dt);
    if (s.dying && s.deathTimer > 0) s.deathTimer = Math.max(0, s.deathTimer - dt);
    s.animTime = (s.animTime || 0) + dt;
    s.runPhase = (s.runPhase || 0) + dt * (s.ascending ? 16 : 6);
  });
  (state.skyDragons || []).forEach(d => {
    d.prevX = d.x;
    d.prevTopY = d.topY;
    if (typeof d.netTargetX === 'number') {
      d.netTargetX += (d.vx || 0) * dt;
      d.x += (d.netTargetX - d.x) * remoteBlend;
      d.topY += (d.netTargetY - d.topY) * remoteBlend;
      d.y = d.topY;
    }
    d.age = (d.age || 0) + dt;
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
