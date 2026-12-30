import { startEruption, meteorAt, eruptionContact, skyStrike, VENT, FIRE_RADIUS, FIRE_TIME, FLIGHT } from './mapHazards.js';
import { playTrapCues, updateMapTraps } from './mapTraps.js';
// v8 Combat Engine:
// - Vanguard:
//     * Sword : Q short lunge thrust | R 3.0s COMPACT HORIZONTAL whirlwind (|dx|<=116, |dy|<=46, escalating DoT!)
//     * Spear : Longest basic reach (175px) + 25% lifesteal | Q 2.0s weapon glow + SPEED BOOST (+38%) | Hold R range matched to Hammer (240..540px) homing hit + <10% execute!
//     * Hammer: Passive AoE smash + 25% Stun (1s) | Q THROW HAMMER short line (dmg + slow) -> stays on ground to pick up for -50% Q CD! | R Xung Phong (blocked by terrain/walls!)
//     * Stun  : 1.0s complete freeze standing motionless (vx=0, no actions!)
// - Archer: Crouch 1.0s -> Vô Hình (+range); Q compact forward somersault roll dodges ALL attacks & ALL skills; R larger/wider 3 arrows
// - Mage  : Ice Ult (Bão Tuyết) continuous smooth DoT + slow + 25% freeze
// - Cleric: Permanent +20 maxHp per kill; Tia Sáng ultra-fast (1180px/s); Ném Thuốc purple potion explodes in AoE splash on hit OR landing!
// - STRICT FLOATING TEXT FILTER: ONLY damage numbers, heal numbers, Chí Mạng, Đóng Băng, Làm Chậm, Thiêu Đốt, Giảm Hồi Máu, Hất Tung, Choáng, Đẩy Lùi, Hồi Sinh!

import {
  profile, WORLD_W, WIN_KILLS, CLASSES, SPAWN_PREP_TIME, PICKUP_HEAL_AMOUNT,
  HERO_STAND_H, HERO_CROUCH_H, HERO_SHOULDER_STAND, HERO_SHOULDER_CROUCH, JUMP_VEL,
} from './constants.js';
import { getMap } from './maps.js';
import { audio } from './audio.js';
import { perf } from './perf.js';
import { state, pushNetEvent, spawnPickupOnSide, createHero } from './state.js';
import {
  clamp, rectHitPoint, getHeadPos, getBodyBox, canDropThrough,
  hitTerrainSegment, hasLowCeilingAbove, findTouchingLadder, findBranchStairToEnter, findSupportYBelow,
  resolveSolidBlinkPos, findNearestSafePlatformSpot, ejectFromSolidSlabs, stepHeroPhysics,
} from './physics.js';
import {
  getSummonBox, dissolveOwnerPrimarySummons, dissolveOwnerAllSummons,
  spawnSummon, damageSummon, updateSummons, triggerColossusSlam,
} from './summons.js';

let nextSkyDragonId = 1;

function getSummonApi() {
  return { applyDamage, applyHeal, playSfx, spawnParticles, addShockwave, addLightningArc, addText, isRollingDodging };
}

function hitSummonsInRadius(team, owner, cx, cy, rad, dmg, knockX = 0, knockY = 0) {
  const api = getSummonApi();
  for (let i = state.summons.length - 1; i >= 0; i--) {
    const s = state.summons[i];
    if (s.team === team || s.hp <= 0) continue;
    if (Math.hypot(s.x - cx, (s.y - 26) - cy) <= rad) {
      damageSummon(s, owner, dmg, api, knockX, knockY);
    }
  }
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-4) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isBackstab(attacker, target) {
  return !!(attacker && attacker.cls === 'assassin' && target && ((attacker.x - target.x) * target.facing < 0));
}

export function findAssassinShadowTarget(a, aimWx, aimWy) {
  const maxR = CLASSES.assassin.ultRange;
  const valid = state.heroes.filter(en =>
    en.team !== a.team && !en.downed && en.spawnPrepTimer <= 0 &&
    !(en.cls === 'archer' && en.stealthMode === 'invisible' && en.marked <= 0) &&
    !(en.inSmokeInvis && en.marked <= 0) &&
    Math.hypot(en.x - a.x, en.y - a.y) <= maxR
  );
  if (valid.length === 0) return null;
  return valid.reduce((best, cur) =>
    Math.hypot(cur.x - aimWx, (cur.y - 36 * profile.scale) - aimWy) < Math.hypot(best.x - aimWx, (best.y - 36 * profile.scale) - aimWy) ? cur : best
  , valid[0]);
}

export function findSummonerSoulTarget(s, aimWx, aimWy) {
  const maxR = CLASSES.summoner.ultRange || 500;
  const valid = state.heroes.filter(en =>
    en.team !== s.team && !en.downed && !en.isUndeadClone && en.spawnPrepTimer <= 0 &&
    !(en.cls === 'archer' && en.stealthMode === 'invisible' && en.marked <= 0) &&
    !(en.inSmokeInvis && en.marked <= 0) &&
    Math.hypot(en.x - s.x, en.y - s.y) <= maxR
  );
  if (valid.length === 0) return null;
  return valid.reduce((best, cur) =>
    Math.hypot(cur.x - aimWx, (cur.y - 36 * profile.scale) - aimWy) < Math.hypot(best.x - aimWx, (best.y - 36 * profile.scale) - aimWy) ? cur : best
  , valid[0]);
}

// Spawn a 5.0s Resurrected Undead AI Bot Ally when an enemy dies under Summoner's Necronomicon R Soul Curse!
function spawnUndeadHeroClone(victim, curseOwnerId, curseTeam) {
  const safe = findNearestSafePlatformSpot(victim.x, victim.y, state.activeMapId);
  const clone = createHero({
    slotId: `UNDEAD_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    team: curseTeam,
    isBot: true,
    clientId: null,
    name: `💀 ${victim.name}`,
    cls: victim.cls,
  }, state.activeMapId, false);
  clone.weaponIdx = victim.weaponIdx;
  clone.x = safe.x;
  clone.y = safe.y;
  clone.netTargetX = safe.x;
  clone.netTargetY = safe.y;
  clone.maxHp = Math.max(85, Math.round(victim.maxHp * 0.65));
  clone.hp = clone.maxHp;
  clone.isUndeadClone = true;
  clone.undeadLife = 5.0;
  clone.undeadMaxLife = 5.0;
  clone.undeadOwnerId = curseOwnerId;
  clone.aiPickedSpawnWeapon = true;
  state.heroes.push(clone);
  playSfx('undead_rise');
  addReviveBeam(clone.x, clone.y);
  addShockwave({ x: clone.x, y: clone.y - 26, r: 14, maxR: 110, color: curseTeam === 'blue' ? '#38bdf8' : '#c084fc', life: 0.4, maxLife: 0.4 });
  spawnParticles(clone.x, clone.y - 32, 22, curseTeam === 'blue' ? '#7dd3fc' : '#c084fc', 180, 4.4, -70);
  addText(clone.x, clone.y - 88, 'HỒI SINH', '#c084fc', 14);
}

export function isPracticeInfiniteRes(h) {
  return state.playMode === 'practice' && state.practiceOpts.infRes && !h.isBot;
}
export function isPracticeNoCd(h) {
  return state.playMode === 'practice' && state.practiceOpts.noCd && !h.isBot;
}
export function isPracticeGod(h) {
  return state.playMode === 'practice' && state.practiceOpts.godMode && !h.isBot;
}
export function isRollingDodging(h) {
  return !!(h && h.cls === 'archer' && h.rollTimer > 0);
}

export function playSfx(name, actor, cast) {
  const event = { t: 'sfx', n: name };
  if (actor) {
    event.x = Math.round(actor.x);
    event.actor = actor.slotId;
  }
  if (cast) Object.assign(event, cast);
  audio.play(name, event, state.myHero);
  pushNetEvent(event);
}

// Only called at the point of commitment, after target and cost checks.
function playCast(h, slot) {
  playSfx('cast', h, {
    weapon: CLASSES[h.cls].weapons[h.weaponIdx].id,
    slot, voice: h.cls + slot, red: h.team === 'red',
  });
}

// STRICT ALLOWED FLOATING TEXTS ONLY (Numbers, Chí Mạng, Đóng Băng, Làm Chậm, Thiêu Đốt, Giảm Hồi Máu, Hất Tung, Choáng, Đẩy Lùi, Hồi Sinh)
export function addText(x, y, text, color = '#ffffff', size = 13) {
  if (!text) return;
  state.floatingTexts.push({ x, y, vy: -46, text, color, size, life: 1.05, maxLife: 1.05 });
  pushNetEvent({ t: 'txt', x: Math.round(x), y: Math.round(y), s: text, c: color, sz: size });
}

export function spawnParticles(x, y, count, color, speed = 140, size = 3.8, gravity = 280) {
  const maxP = perf.getMaxParticles();
  const scaledCount = perf.isSmooth() ? Math.max(1, Math.ceil(count * 0.55)) : count;
  const avail = maxP - state.particles.length;
  const toSpawn = Math.min(scaledCount, Math.max(0, avail));
  for (let i = 0; i < toSpawn; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (0.3 + Math.random() * 0.7) * speed;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      size: size * (0.6 + Math.random() * 0.8), color, gravity,
      life: 0.28 + Math.random() * 0.34, maxLife: 0.64,
    });
  }
  pushNetEvent({ t: 'pt', x: Math.round(x), y: Math.round(y), n: Math.min(count, 12), c: color, sp: speed, sz: size, g: gravity });
}

export function addShockwave(sw) {
  state.shockwaves.push(sw);
  pushNetEvent({ t: 'sw', ...sw, x: Math.round(sw.x), y: Math.round(sw.y) });
}

export function addLightningArc(pts, color = '#38bdf8', coreColor = '#ffffff', width = 9, style = 'arc') {
  const arc = { pts, color, coreColor, width, style, seed: Math.floor(Math.random() * 1000), life: 0.32, maxLife: 0.32 };
  state.lightningArcs.push(arc);
  pushNetEvent({
    t: 'arc',
    pts: pts.map(p => [Math.round(p.x), Math.round(p.y)]),
    c: color, cc: coreColor, w: width, st: style,
  });
}

export function addReviveBeam(x, y) {
  state.reviveBeams.push({ x, y, life: 1.4, maxLife: 1.4 });
  pushNetEvent({ t: 'rev', x: Math.round(x), y: Math.round(y) });
}

export function triggerAnnouncer(kind, killerName, team) {
  const cfg = kind === 'clean'
    ? { title: '👑 CLEAN!', sub: `${team === 'blue' ? 'ĐỘI XANH' : 'ĐỘI ĐỎ'} QUÉT SẠCH ĐỐI PHƯƠNG!`, color: '#fbbf24' }
    : (kind === 'triple'
      ? { title: '🔥 TRIPLE KILL!', sub: `${killerName} lập cú Triple Kill!`, color: '#f97316' }
      : { title: '⚡ DOUBLE KILL!', sub: `${killerName} lập cú Double Kill!`, color: '#38bdf8' });

  state.announcerBanner = { ...cfg, kind, life: 3.1, maxLife: 3.1 };
  audio.playAnnouncer(kind);
  pushNetEvent({ t: 'ann', kind, name: killerName, team });
}

export function pushKillfeed(killer, victim, note = '') {
  const item = {
    text: killer ? `${killer.name} ⚔️ ${victim.name}${note ? ' ' + note : ''}` : `${victim.name} ${note}`,
    blue: killer ? killer.team === 'blue' : victim.team === 'red',
    life: 5.5,
  };
  state.killfeedItems.unshift(item);
  if (state.killfeedItems.length > 5) state.killfeedItems.pop();
  if (state.uiHooks.onKillfeed) state.uiHooks.onKillfeed();
  pushNetEvent({ t: 'kf', text: item.text, blue: item.blue });
}

export function applyHeal(target, rawAmount, healer = null) {
  if (!target || target.downed) return;
  let amt = rawAmount;
  const debuffed = target.antiHeal > 0 || target.burn > 0;
  if (debuffed) amt = Math.round(rawAmount * 0.7);
  target.hp = Math.min(target.maxHp, target.hp + amt);
  target.healFlash = 0.28;
  if (healer && healer !== target && healer.team === target.team) {
    target.lastHealedBy = { id: healer.id, t: state.time };
  }
  addText(target.x, target.y - 76, `+${amt}`, debuffed ? '#fbbf24' : '#34d399', 13);
  spawnParticles(target.x, target.y - 36 * profile.scale, 5, '#34d399', 78, 3.2, -70);
}

export function breakArcherStealth(h) {
  if (h.cls !== 'archer') return;
  if (h.stealthMode !== 'none' || h.stealthLevel > 0.25) {
    h.stealthMode = 'none';
    h.stealthLevel = 0;
    h.crouchStillTimer = 0;
    if (!isPracticeNoCd(h)) h.cdStealth = CLASSES.archer.cdStealth;
  }
}

export function finishMatch(winnerTeam) {
  state.matchOver = true;
  if (state.uiHooks.onMatchOver) state.uiHooks.onMatchOver(winnerTeam);
}

// Helper: Credit kill rewards (incl. v8 Cleric Permanent +20 Max HP Passive!)
function grantKillRewards(attacker, target, note = '') {
  if (!attacker || attacker.team === target.team) return;
  attacker.kills += 1;

  // v8 CLERIC PERMANENT PASSIVE: Killing an enemy permanently adds +20 to Cleric's maxHp!
  if (attacker.cls === 'cleric') {
    attacker.bonusMaxHp = (attacker.bonusMaxHp || 0) + 20;
    attacker.maxHp = CLASSES.cleric.maxHp + attacker.bonusMaxHp;
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + 20);
    addText(attacker.x, attacker.y - 84, '+20', '#34d399', 13.5);
    spawnParticles(attacker.x, attacker.y - 36 * profile.scale, 12, '#34d399', 135, 3.8, -90);
  }

  // v10 MAGE PASSIVE: Killing an enemy restores +30 MP AND cuts BOTH Q & R cooldowns by 25%!
  if (attacker.cls === 'mage') {
    attacker.res = Math.min(attacker.maxRes, attacker.res + 30);
    attacker.cdQ = attacker.cdQ * 0.75;
    attacker.cdR = attacker.cdR * 0.75;
    spawnParticles(attacker.x, attacker.y - 36 * profile.scale, 14, '#a855f7', 145, 3.8, -70);
  }

  // v9 SUMMONER NECRONOMICON PASSIVE: Killing an enemy restores +25 MP!
  if (attacker.cls === 'summoner' && attacker.weaponIdx === 1) {
    attacker.res = Math.min(attacker.maxRes, attacker.res + 25);
    spawnParticles(attacker.x, attacker.y - 36 * profile.scale, 10, '#c084fc', 120, 3.4, -70);
  }

  const assistedIds = new Set();
  for (const [aidStr, ts] of Object.entries(target.damageLog)) {
    const aid = Number(aidStr);
    if (aid !== attacker.id && state.time - ts <= 8.0) assistedIds.add(aid);
  }
  if (attacker.lastHealedBy && attacker.lastHealedBy.id !== attacker.id && state.time - attacker.lastHealedBy.t <= 6.0) {
    assistedIds.add(attacker.lastHealedBy.id);
  }
  assistedIds.forEach(aid => {
    const helper = state.heroes.find(x => x.id === aid && x.team === attacker.team && !x.isUndeadClone);
    if (helper) helper.assists += 1;
  });
  target.damageLog = {};

  if (attacker.cls === 'vanguard' || attacker.cls === 'archer') {
    attacker.killBoostTimer = 5.0;
  } else if (attacker.cls === 'summoner') {
    attacker.res = Math.min(attacker.maxRes, attacker.res + 5);
  }

  attacker.multiKillCount = attacker.multiKillTimer > 0 ? attacker.multiKillCount + 1 : 1;
  attacker.multiKillTimer = 7.5;

  const enemyTeamHeroes = state.heroes.filter(x => x.team === target.team && !x.isUndeadClone);
  const isTeamWipe = state.playMode === '3v3' && enemyTeamHeroes.length >= 2 && enemyTeamHeroes.every(x => x.downed);

  if (isTeamWipe) triggerAnnouncer('clean', attacker.name, attacker.team);
  else if (attacker.multiKillCount >= 3) triggerAnnouncer('triple', attacker.name, attacker.team);
  else if (attacker.multiKillCount === 2) triggerAnnouncer('double', attacker.name, attacker.team);

  if (state.playMode === '3v3') {
    if (attacker.team === 'blue') state.scoreBlue++;
    else state.scoreRed++;
    if (state.uiHooks.onScoreClock) state.uiHooks.onScoreClock();
    pushKillfeed(attacker, target, note);
    if (state.scoreBlue >= WIN_KILLS || state.scoreRed >= WIN_KILLS) {
      finishMatch(state.scoreBlue >= WIN_KILLS ? 'blue' : 'red');
    }
  } else {
    pushKillfeed(attacker, target, note);
  }
}

// Instant-Death Environmental Hazards (Altus Lava Pit & Liurnia Bottom Abyss!)
export function triggerHazardDeath(h, kind) {
  if (!h || h.downed || state.matchOver) return;
  const isLava = kind === 'lava';
  const map = getMap(state.activeMapId);

  if (isPracticeGod(h)) {
    const sp = h.team === 'blue' ? map.spawnBlue : map.spawnRed;
    h.x = (sp.xMin + sp.xMax) * 0.5;
    h.y = sp.y;
    h.vx = 0; h.vy = 0; h.onLadder = false;
    return;
  }

  playSfx(isLava ? 'explode' : 'execute');
  const effY = Math.min(map.groundY, h.y);
  spawnParticles(h.x, effY - 10, 26, isLava ? '#f97316' : '#6366f1', 260, 5.2, isLava ? -180 : -90);
  addShockwave({ x: h.x, y: effY, r: 16, maxR: 130, color: isLava ? '#fb923c' : '#818cf8', life: 0.4, maxLife: 0.4 });

  let killer = null;
  if (h.lastDamagedBy && state.time - h.lastDamagedBy.t <= 6.5) {
    killer = state.heroes.find(x => x.id === h.lastDamagedBy.id && x.team !== h.team) || null;
  }

  h.hp = 0;
  h.downed = true;
  h.hazardDead = true;
  h.downedTimer = h.isUndeadClone ? 0.1 : 4.2; // v10: 4.2s window so Cleric R can rescue allies from Abyss/Lava onto nearest safe ledge!
  if (!h.isUndeadClone) h.deaths += 1;
  h.onLadder = false;
  h.blocking = false; h.chargingBow = false; h.spearUltAiming = false;
  h.swordSpinTimer = 0; h.swordDashTimer = 0; h.qEmpowerTimer = 0;
  h.stealthMode = 'none'; h.stealthLevel = 0;
  h.inSmokeInvis = false; h.smokeBlinded = false; h.katanaCounterTimer = 0; h.katanaUltWindup = 0; h.daggerHit2Timer = 0;
  h.commandMark = 0; h.bleed = 0;
  const wasCursed = h.soulCurseTimer > 0 && !h.isUndeadClone;
  const curseOwn = h.soulCurseOwnerId;
  const curseTm = h.soulCurseTeam;
  h.soulCurseTimer = 0;
  if (h.cls === 'summoner') dissolveOwnerAllSummons(h.id);
  if (wasCursed && curseTm) spawnUndeadHeroClone(h, curseOwn, curseTm);

  if (h.isUndeadClone) return;
  if (killer) {
    grantKillRewards(killer, h, isLava ? '🌋' : '🌌');
  } else {
    pushKillfeed(null, h, isLava ? '🌋 rơi xuống dung nham' : '🌌 rơi xuống vực sâu');
  }
}

export function applyDamage(target, attacker, rawDmg, opts = {}) {
  if (!target || target.downed || state.matchOver) return 0;
  if (target.spawnPrepTimer > 0) return 0;

  // Archer Q (Lộn né): Full i-frames dodging ALL basic attacks AND ALL skills of ALL classes!
  if (isRollingDodging(target)) {
    spawnParticles(target.x, target.y - 34 * profile.scale, 6, '#5eead4', 95, 3, 20);
    return 0;
  }

  // v9 Assassin Katana Q (Phản Đòn — Iaido Counter): Blocks 100% dmg, flashes through attacker + Stun 0.8s + cuts Q CD by 50%!
  if (target.cls === 'assassin' && target.katanaCounterTimer > 0 && attacker && attacker.team !== target.team && rawDmg > 0 && !opts.isCounter) {
    target.katanaCounterTimer = 0;
    target.katanaCounterStrikeAnim = 0.42;
    target.cdQ = target.cdQ * 0.5;
    target.smokeRevealTimer = 0.75;
    const cCol = target.team === 'blue' ? '#38bdf8' : '#fb7185';
    playSfx('katana_parry');
    addShockwave({ x: target.x, y: target.y - 34 * profile.scale, r: 12, maxR: 86, color: cCol, life: 0.24, maxLife: 0.24 });
    spawnParticles(target.x, target.y - 34 * profile.scale, 18, '#fef08a', 210, 4.2, 60);
    target.afterimages.push({ x: target.x, y: target.y, color: cCol, life: 0.34, maxLife: 0.34 });

    const dist = Math.hypot(attacker.x - target.x, attacker.y - target.y);
    const map = getMap(state.activeMapId);
    const minX = map.bounds ? map.bounds.minX + 12 : 60;
    const maxX = map.bounds ? map.bounds.maxX - 12 : WORLD_W - 60;
    const heroH = target.crouching ? HERO_CROUCH_H : HERO_STAND_H;

    if (!attacker.downed && dist <= 400) {
      // v10 Katana Q Counter: Close enemy (<=400px) -> flash straight behind attacker dealing 56 dmg + 0.8s STUN!
      const dir = attacker.x >= target.x ? 1 : -1;
      const wantX = clamp(attacker.x + dir * 52, minX, maxX);
      const safe = resolveSolidBlinkPos(target.x, target.y, wantX, attacker.y, heroH, state.activeMapId);
      target.x = safe.x; target.y = safe.y;
      target.facing = -dir;
      target.attackAnim = 0.32; target.attackAnimMax = 0.32;
      addLightningArc([{ x: target.afterimages[target.afterimages.length - 1].x, y: target.y - 34 * profile.scale }, { x: target.x, y: target.y - 34 * profile.scale }], cCol, '#ffffff', 9);
      attacker.stun = Math.max(attacker.stun, 0.8);
      attacker.vx = 0;
      applyDamage(attacker, target, 56, { isCounter: true, noBackstab: true, statusTag: 'CHOÁNG', color: '#fde047' });
    } else if (!attacker.downed) {
      // Distant attacker (>400px) -> fire fast counter sword wave dealing 46 dmg + 0.8s STUN!
      const dir = attacker.x >= target.x ? 1 : -1;
      const safe = resolveSolidBlinkPos(target.x, target.y, clamp(target.x + dir * 115, minX, maxX), target.y, heroH, state.activeMapId);
      target.x = safe.x; target.y = safe.y; target.facing = dir;
      const ang = Math.atan2((attacker.y - 36 * profile.scale) - (target.y - 36 * profile.scale), attacker.x - target.x);
      state.projectiles.push({
        kind: 'katana_wave', team: target.team, owner: target,
        x: target.x + dir * 24, y: target.y - 36 * profile.scale, startX: target.x, startY: target.y - 36 * profile.scale, maxDist: 650,
        vx: Math.cos(ang) * 1240, vy: Math.sin(ang) * 1240, r: 13, dmg: 46, stunDur: 0.8,
        color: '#fde047', life: 1.0, blocksOnTerrain: true, pierceLeft: 1, hitIds: new Set(), isCounter: true,
      });
    }
    return 0;
  }

  const {
    knockX = 0,
    knockY = 0,
    pierceShield = false,
    isHeadshot = false,
    isExecute = false,
    noBackstab = false,
    statusTag = '', // STRICT: ONLY allowed status tags!
    color = '#fef08a',
  } = opts;

  let dmg = rawDmg;
  let finalColor = color;
  let backstabbed = false;

  if (!isExecute && target.marked > 0 && attacker && target.markedByTeam === attacker.team && dmg > 0) {
    dmg = Math.round(dmg * 1.45);
    target.marked = 0;
    finalColor = '#fb7185';
  }

  if (!isExecute && isHeadshot) {
    dmg = Math.round(dmg * 1.75);
    finalColor = '#fbbf24';
    playSfx('crit');
  } else if (!isExecute && !noBackstab && dmg > 0 && isBackstab(attacker, target)) {
    // v9 Assassin Passive: Backstab +25% Chí Mạng!
    dmg = Math.round(dmg * 1.25);
    finalColor = '#fbbf24';
    backstabbed = true;
    playSfx('crit');
  }

  // v9 Summoner Passive (Hộ Mệnh Cộng Sinh): -12% damage taken while within 300px of a living summon!
  if (!isExecute && target.cls === 'summoner' && target.summonTetherActive && dmg > 0) {
    dmg = Math.max(1, Math.round(dmg * 0.88));
  }

  // v11 Vanguard Sword R (Bão Kiếm Xoay): -50% damage reduction while spinning!
  if (!isExecute && target.cls === 'vanguard' && target.swordSpinTimer > 0 && dmg > 0) {
    dmg = Math.max(1, Math.round(dmg * 0.5));
  }

  let blocked = false;
  const incomingFromFront = attacker ? ((attacker.x - target.x) * target.facing >= -8) : true;
  if (!isExecute && target.cls === 'vanguard' && target.blocking && incomingFromFront && !pierceShield && dmg > 0) {
    if (target.res >= 5 || isPracticeInfiniteRes(target)) {
      if (!isPracticeInfiniteRes(target)) target.res -= 5;
      dmg = Math.max(1, Math.round(dmg * 0.4));
      blocked = true;
      playSfx('block', target);
      spawnParticles(target.x + target.facing * 18, target.y - 38, 8, '#60a5fa', 125, 3.4, 100);
    }
  }

  if (!blocked && !isExecute && dmg >= 10 && target.hitFlash <= 0) playSfx('impact', target);

  if (isPracticeGod(target)) {
    const shown = isExecute ? target.hp : dmg;
    if (shown > 0) addText(target.x, target.y - 70 * profile.scale, `-${shown}`, finalColor, (isHeadshot || backstabbed) ? 15 : 13);
    if (isHeadshot || backstabbed) addText(target.x, target.y - 88 * profile.scale, 'CHÍ MẠNG', '#fbbf24', 13.5);
    else if (statusTag) addText(target.x, target.y - 88 * profile.scale, statusTag, finalColor, 12);
    target.hitFlash = 0.14;
    return dmg;
  }

  if (attacker && attacker.team !== target.team && dmg > 0) {
    target.damageLog[attacker.id] = state.time;
    target.lastDamagedBy = { id: attacker.id, t: state.time };
  }

  const realLost = isExecute ? Math.ceil(target.hp) : dmg;
  target.hp = isExecute ? 0 : Math.max(0, target.hp - dmg);
  target.hitFlash = 0.16;
  // Stunned targets stand motionless (only apply knockback if not newly stunned standing still, except explicit knockup/push!)
  if (knockX && target.stun <= 0) target.vx += knockX;
  if (knockY) {
    target.vy = Math.min(target.vy, knockY);
    target.onLadder = false;
  }

  if (realLost > 0) {
    addText(target.x, target.y - 70 * profile.scale, `-${realLost}`, finalColor, (isHeadshot || backstabbed || isExecute) ? 15 : 13);
    spawnParticles(target.x, target.y - 38, (isHeadshot || backstabbed || isExecute) ? 16 : 6, finalColor, 150, 3.8);
  }
  if (isHeadshot || backstabbed) {
    addText(target.x, target.y - 88 * profile.scale, 'CHÍ MẠNG', '#fbbf24', 13.5);
  } else if (statusTag) {
    addText(target.x, target.y - 88 * profile.scale, statusTag, finalColor, 12);
  }

  if (target.hp <= 0 && !target.downed) {
    // Undead Clone killed early -> vanishes immediately with 0 match kill score, rewarding killer +15 TL / +20 MP!
    if (target.isUndeadClone) {
      target.downed = true;
      target.undeadLife = 0;
      playSfx('skel_boom');
      spawnParticles(target.x, target.y - 34 * profile.scale, 16, '#c084fc', 165, 4, -50);
      if (attacker && attacker.team !== target.team && !attacker.downed) {
        const aDef = CLASSES[attacker.cls];
        attacker.res = Math.min(attacker.maxRes, attacker.res + (aDef && aDef.resType === 'mana' ? 20 : 15));
      }
      return dmg;
    }

    const wasCursed = target.soulCurseTimer > 0;
    const curseOwn = target.soulCurseOwnerId;
    const curseTm = target.soulCurseTeam;

    target.downed = true;
    target.hazardDead = false;
    target.downedTimer = 5.0;
    target.deaths += 1;
    target.onLadder = false;
    target.blocking = false;
    target.chargingBow = false; target.bowCharge = 0;
    target.spearUltAiming = false; target.spearUltCharge = 0;
    target.swordSpinTimer = 0; target.swordDashTimer = 0; target.qEmpowerTimer = 0;
    target.stealthMode = 'none'; target.stealthLevel = 0; target.crouchStillTimer = 0;
    target.inSmokeInvis = false; target.smokeBlinded = false; target.katanaCounterTimer = 0; target.katanaUltWindup = 0; target.daggerHit2Timer = 0;
    target.commandMark = 0; target.bleed = 0; target.soulCurseTimer = 0;
    if (target.cls === 'summoner') dissolveOwnerAllSummons(target.id);
    playSfx('kill');

    if (wasCursed && curseTm) spawnUndeadHeroClone(target, curseOwn, curseTm);

    const creditAttacker = (attacker && attacker.isUndeadClone)
      ? (state.heroes.find(x => x.id === attacker.undeadOwnerId) || attacker)
      : attacker;
    if (creditAttacker && creditAttacker.team !== target.team) {
      grantKillRewards(creditAttacker, target, isExecute ? '💀' : (isHeadshot ? '🎯' : ''));
    }
  }
  return dmg;
}

// Helper: Drop Vanguard's thrown Q Hammer cleanly onto the floor below for pickup (-50% CD!)
function dropHammerOnGround(owner, x, y, vx) {
  const floorY = findSupportYBelow(x, y - 6, state.activeMapId);
  const map = getMap(state.activeMapId);
  // If dropped directly over Abyss or Lava, auto-recall immediately so player doesn't lose hammer forever!
  if (map.hasBottomVoid && floorY >= map.groundY) {
    if (owner) owner.hammerAway = false;
    return;
  }
  if (map.lavaPit && x > map.lavaPit.x1 && x < map.lavaPit.x2 && floorY >= map.lavaPit.deathY) {
    if (owner) owner.hammerAway = false;
    return;
  }
  // Remove any previous dropped hammer owned by this Vanguard
  state.droppedHammers = state.droppedHammers.filter(dh => dh.ownerId !== owner.id);
  state.droppedHammers.push({
    ownerId: owner.id,
    team: owner.team,
    x: clamp(x, 60, WORLD_W - 60),
    y: floorY,
    angle: vx >= 0 ? 0.35 : -0.35,
    life: 6.5,
  });
  spawnParticles(x, floorY - 6, 10, '#fbbf24', 125, 3.6, 220);
}

// Helper: Mage Fireball AoE Explosion (used on enemy impact, terrain impact, AND reaching max travel distance!)
function explodeFireball(p) {
  playSfx('explode');
  addShockwave({ x: p.x, y: p.y, r: 8, maxR: 92, color: '#f97316', life: 0.3, maxLife: 0.3 });
  spawnParticles(p.x, p.y, 18, '#f97316', 190, 4.6, 140);
  state.heroes.forEach(o => {
    if (o.team !== p.team && !o.downed && Math.hypot(o.x - p.x, (o.y - 36 * profile.scale) - p.y) < 98 && !hitTerrainSegment(p.x, p.y, o.x, o.y - 36 * profile.scale, state.activeMapId)) {
      if (isRollingDodging(o)) { applyDamage(o, p.owner, 32); return; }
      let burned = false;
      if (Math.random() < 0.25) {
        o.burn = 3.0; o.burnTick = 0.45; o.burnSource = p.owner;
        burned = true;
      }
      applyDamage(o, p.owner, 32, {
        knockX: Math.sign(o.x - p.x || 1) * 70,
        statusTag: burned ? 'THIÊU ĐỐT' : '',
        color: '#fb923c',
      });
    }
  });
  hitSummonsInRadius(p.team, p.owner, p.x, p.y, 98, 36, Math.sign(p.vx || 1) * 70);
}

// Helper: Cleric Purple Potion Bottle AoE Splash (triggered on enemy/ally impact OR landing on terrain!)
function explodeClericPotion(p) {
  playSfx('holy_wave');
  const SPLASH_R = 96;
  addShockwave({ x: p.x, y: p.y, r: 10, maxR: SPLASH_R, color: '#c084fc', life: 0.32, maxLife: 0.32 });
  spawnParticles(p.x, p.y, 18, '#a855f7', 175, 4.2, 160);
  spawnParticles(p.x, p.y, 10, '#34d399', 135, 3.4, 120);

  state.heroes.forEach(other => {
    if (other.downed || other.spawnPrepTimer > 0) return;
    if (Math.hypot(other.x - p.x, (other.y - 34 * profile.scale) - p.y) > SPLASH_R) return;
    if (other.team === p.team) {
      if (other !== p.owner || other.hp < other.maxHp) {
        applyHeal(other, other === p.owner ? 18 : 30, p.owner);
      }
    } else {
      if (isRollingDodging(other)) { applyDamage(other, p.owner, 18); return; }
      other.poison = 4.0;
      other.poisonTick = 0.25;
      other.poisonSource = p.owner;
      applyDamage(other, p.owner, 20, { color: '#c084fc' });
    }
  });
  hitSummonsInRadius(p.team, p.owner, p.x, p.y, SPLASH_R, 24);
}

export function findVanguardUltTarget(v, aimWx, aimWy, customMaxRange = null) {
  const maxR = customMaxRange ?? CLASSES.vanguard.ultRange;
  const valid = state.heroes.filter(en =>
    en.team !== v.team &&
    !en.downed &&
    en.spawnPrepTimer <= 0 &&
    !(en.cls === 'archer' && en.stealthMode === 'invisible' && en.marked <= 0) &&
    Math.hypot(en.x - v.x, en.y - v.y) <= maxR
  );
  if (valid.length === 0) return null;
  return valid.reduce((best, cur) =>
    Math.hypot(cur.x - aimWx, (cur.y - 36 * profile.scale) - aimWy) < Math.hypot(best.x - aimWx, (best.y - 36 * profile.scale) - aimWy) ? cur : best
  , valid[0]);
}

export function findClericCursorTarget(cleric, tx, ty) {
  // v10: Includes allies downed inside Abyss / Lava so Cleric R can rescue & lift them onto the nearest safe platform!
  const allies = state.heroes.filter(a => a.team === cleric.team && a !== cleric && !a.isUndeadClone);
  if (allies.length === 0) return null;
  return allies.reduce((best, cur) =>
    Math.hypot(cur.x - tx, (cur.y - 36 * profile.scale) - ty) < Math.hypot(best.x - tx, (best.y - 36 * profile.scale) - ty) ? cur : best
  , allies[0]);
}

// Launch Vanguard's Hold-R Charged Spear Ultimate (Range matched to Hammer 240..540px!)
export function launchVanguardSpearUlt(h, aimWx = state.mouse.wx, aimWy = state.mouse.wy) {
  if (!h.spearUltAiming) return;
  const charge = clamp(h.spearUltCharge, 0, 1);
  h.spearUltAiming = false;
  h.spearUltCharge = 0;

  if (!isPracticeNoCd(h)) h.cdR = CLASSES.vanguard.cdR;

  const minR = CLASSES.vanguard.spearMinRange;
  const maxR = CLASSES.vanguard.spearMaxRange;
  const travelRange = minR + charge * (maxR - minR);
  const lockedEnemy = findVanguardUltTarget(h, aimWx, aimWy, travelRange);

  const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
  const ang = lockedEnemy
    ? Math.atan2((lockedEnemy.y - 36 * profile.scale) - shoulderY, lockedEnemy.x - h.x)
    : h.aimAngle;
  h.facing = Math.cos(ang) >= 0 ? 1 : -1;

  const sx = h.x + Math.cos(ang) * 30 * profile.scale;
  const sy = shoulderY + Math.sin(ang) * 20 * profile.scale;
  const speed = 1320 + charge * 360;
  const dmg = Math.round(68 + charge * 42);

  h.spearThrowAnim = 0.42;
  h.attackAnim = 0.42;
  h.attackAnimMax = 0.42;
  playCast(h, 'R');
  spawnParticles(sx, sy, 16, '#fbbf24', 180, 4.4, 40);

  state.projectiles.push({
    kind: 'spear_ult',
    team: h.team,
    owner: h,
    x: sx, y: sy,
    startX: sx, startY: sy,
    maxDist: travelRange + 90,
    targetId: lockedEnemy ? lockedEnemy.id : null,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    speed,
    gravity: 0,
    r: 13,
    dmg,
    color: '#fb7185',
    life: 2.0,
    blocksOnTerrain: !lockedEnemy,
    pierceShield: true,
    hitIds: new Set(),
  });
}

// Single-target Dragon Meteor impact helper (prioritizes marked/locked target, hits AT MOST 1 hero!)
function hitSingleDrakeMeteor(p) {
  playSfx('explode');
  addShockwave({ x: p.x, y: p.y, r: 10, maxR: 96, color: '#f97316', life: 0.34, maxLife: 0.34 });
  spawnParticles(p.x, p.y, 18, '#f97316', 210, 4.6, 220);
  const inRange = state.heroes.filter(o =>
    o.team !== p.team && !o.downed && o.spawnPrepTimer <= 0 &&
    Math.hypot(o.x - p.x, (o.y - 34 * profile.scale) - p.y) <= 108
  );
  const victim = inRange.find(o => o.commandMark > 0 && o.commandMarkOwnerId === p.ownerId)
    || inRange.find(o => p.targetId && o.id === p.targetId)
    || inRange.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (!victim) return;
  if (isRollingDodging(victim)) { applyDamage(victim, p.owner, p.dmg); return; }
  victim.burn = 3.2; victim.burnTick = 0.45; victim.burnSource = p.owner;
  applyDamage(victim, p.owner, p.dmg, { knockX: (victim.x >= p.x ? 1 : -1) * 90, pierceShield: true, statusTag: 'THIÊU ĐỐT', color: '#fb923c' });
}

// --- BASIC ATTACKS ---
export function triggerAttack(h, forcedBowPower = null) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver) return;
  if (h.cls === 'mage' && h.mageUltCastTimer > 0) return;
  const def = CLASSES[h.cls];
  const wId = def.weapons[h.weaponIdx].id;
  const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
  const muzzleX = h.x + Math.cos(h.aimAngle) * 26 * profile.scale;
  const muzzleY = shoulderY + Math.sin(h.aimAngle) * 18 * profile.scale;
  const infRes = isPracticeInfiniteRes(h);

  // 1. VANGUARD
  if (h.cls === 'vanguard') {
    if (h.spearUltAiming || h.swordSpinTimer > 0) return;
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) return;
    if (!infRes) h.res -= 5;

    if (wId === 'sword') {
      h.attackCd = 0.34; h.attackAnim = 0.28; h.attackAnimMax = 0.28;
      playSfx('sword', h);
      addShockwave({ x: h.x + h.facing * 40 * profile.reach, y: shoulderY, r: 10, maxR: 54, color: '#93c5fd', life: 0.18, maxLife: 0.18 });
      let hitAny = false;
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.abs(en.x - (h.x + h.facing * 42 * profile.reach)) < 68 * profile.reach && Math.abs(en.y - h.y) < 68 * profile.reach) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36 * profile.scale, state.activeMapId)) {
            const dealt = applyDamage(en, h, 38, { knockX: h.facing * 120 });
            if (dealt > 0) hitAny = true;
          }
        }
      });
      hitSummonsInRadius(h.team, h, h.x + h.facing * 42 * profile.reach, shoulderY, 72 * profile.reach, 40, h.facing * 120);
      if (hitAny && Math.random() < 0.25 && (h.cdQ > 0 || h.cdR > 0)) {
        h.cdQ = Math.max(0, h.cdQ - CLASSES.vanguard.cdQ * 0.25);
        h.cdR = Math.max(0, h.cdR - CLASSES.vanguard.cdR * 0.25);
      }
    } else if (wId === 'spear') {
      const empowered = h.qEmpowerTimer > 0;
      const bonusDmg = empowered ? 42 : 0;
      h.attackCd = 0.38; h.attackAnim = 0.32; h.attackAnimMax = 0.32;
      playSfx(empowered ? 'empower' : 'spear', h);
      const tipX = h.x + Math.cos(h.aimAngle) * 145 * profile.reach;
      const tipY = shoulderY + Math.sin(h.aimAngle) * 90 * profile.reach;
      spawnParticles(tipX, tipY, empowered ? 14 : 7, empowered ? '#fde047' : '#e2e8f0', 120, 3.4, 40);
      if (empowered) {
        addShockwave({ x: tipX, y: tipY, r: 10, maxR: 58, color: '#fde047', life: 0.22, maxLife: 0.22 });
        h.qEmpowerTimer = 0;
      }
      state.heroes.forEach(en => {
        const dx = en.x - h.x;
        if (en.team !== h.team && !en.downed && dx * h.facing > -12 && Math.abs(dx) < 175 * profile.reach && Math.abs(en.y - h.y) < 72 * profile.reach) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36 * profile.scale, state.activeMapId)) {
            const dealt = applyDamage(en, h, 31 + bonusDmg, {
              knockX: h.facing * 245,
              color: empowered ? '#fde047' : '#38bdf8',
            });
            if (dealt > 0 && Math.random() < 0.25) {
              applyHeal(h, Math.max(15, Math.round(dealt * 0.6)));
            }
          }
        }
      });
      hitSummonsInRadius(h.team, h, h.x + h.facing * 85 * profile.reach, shoulderY, 92 * profile.reach, 34 + bonusDmg, h.facing * 220);
    } else if (wId === 'hammer') {
      // Passive kept: AoE surrounding smash + 25% 1.0s standing-still STUN!
      h.attackCd = 0.78; h.attackAnim = 0.48; h.attackAnimMax = 0.48;
      playSfx('hammer', h);
      if (h === state.myHero) state.screenShake = Math.max(state.screenShake, 7);
      const slamX = h.x + h.facing * 36 * profile.reach;
      addShockwave({ x: slamX, y: h.y - 10, r: 14, maxR: 145 * profile.reach, color: '#fbbf24', life: 0.34, maxLife: 0.34 });
      spawnParticles(slamX, h.y - 12, 18, '#fbbf24', 200, 4.5, 300);
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.hypot(en.x - slamX, en.y - h.y) < 148 * profile.reach) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36 * profile.scale, state.activeMapId)) {
            if (isRollingDodging(en)) { applyDamage(en, h, 56); return; }
            const pushDir = en.x >= slamX ? 1 : -1;
            const didStun = Math.random() < 0.25;
            if (didStun) {
              en.stun = Math.max(en.stun, 1.0); // 1.0s standing motionless stun!
              en.vx = 0;
            }
            applyDamage(en, h, 56, {
              knockX: didStun ? 0 : pushDir * 320,
              knockY: didStun ? 0 : -195,
              statusTag: didStun ? 'CHOÁNG' : '',
              color: '#fbbf24',
            });
          }
        }
      });
      hitSummonsInRadius(h.team, h, slamX, h.y - 24, 148 * profile.reach, 62, h.facing * 290, -180);
    }
    return;
  }

  // 2. MAGE
  if (h.cls === 'mage') {
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) return;
    if (!infRes) h.res -= 5;
    h.attackCd = wId === 'staff_ice' ? 0.34 : 0.44;
    h.attackAnim = 0.25; h.attackAnimMax = 0.25;

    if (wId === 'staff_fire') {
      playSfx('fireball', h);
      state.projectiles.push({
        kind: 'fireball', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        startX: muzzleX, startY: muzzleY, maxDist: 560,
        vx: Math.cos(h.aimAngle) * 650, vy: Math.sin(h.aimAngle) * 650,
        r: 11.5, color: '#f97316', life: 2.0, blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
      });
    } else if (wId === 'staff_ice') {
      playSfx('ice', h);
      state.projectiles.push({
        kind: 'icebolt', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        startX: muzzleX, startY: muzzleY, maxDist: 560,
        vx: Math.cos(h.aimAngle) * 710, vy: Math.sin(h.aimAngle) * 710,
        r: 9.5, color: '#38bdf8', life: 2.0, blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
      });
    } else if (wId === 'staff_lightning') {
      playSfx('lightning', h);
      const angDiff = (ang) => Math.abs(Math.atan2(Math.sin(ang - h.aimAngle), Math.cos(ang - h.aimAngle)));
      const firstTargets = state.heroes.filter(en =>
        en.team !== h.team && !en.downed && en.spawnPrepTimer <= 0 &&
        !(en.cls === 'archer' && en.stealthMode === 'invisible' && en.marked <= 0) &&
        Math.hypot(en.x - h.x, (en.y - 36 * profile.scale) - shoulderY) < 470 &&
        !hitTerrainSegment(muzzleX, muzzleY, en.x, en.y - 36 * profile.scale, state.activeMapId, true, h)
      ).sort((a, b) =>
        angDiff(Math.atan2((a.y - 36 * profile.scale) - shoulderY, a.x - h.x)) -
        angDiff(Math.atan2((b.y - 36 * profile.scale) - shoulderY, b.x - h.x))
      );

      const pts = [{ x: muzzleX, y: muzzleY }];
      const hitSet = new Set();
      let curX = muzzleX, curY = muzzleY;
      let currentTarget = firstTargets[0] || null;
      let hops = 0;

      while (currentTarget && hops < 3) {
        hitSet.add(currentTarget.id);
        pts.push({ x: currentTarget.x, y: currentTarget.y - 38 });
        applyDamage(currentTarget, h, Math.round(30 * Math.pow(0.84, hops)), {
          knockX: Math.sign(currentTarget.x - curX) * 35,
          color: '#fde047',
        });
        curX = currentTarget.x; curY = currentTarget.y - 38; hops++;
        currentTarget = state.heroes.filter(en =>
          en.team !== h.team && !en.downed && !hitSet.has(en.id) &&
          Math.hypot(en.x - curX, (en.y - 36 * profile.scale) - curY) <= 290 &&
          !hitTerrainSegment(curX, curY, en.x, en.y - 36 * profile.scale, state.activeMapId)
        ).sort((a, b) => Math.hypot(a.x - curX, a.y - curY) - Math.hypot(b.x - curX, b.y - curY))[0] || null;
      }

      if (pts.length === 1) {
        const ex = muzzleX + Math.cos(h.aimAngle) * 320;
        const ey = muzzleY + Math.sin(h.aimAngle) * 320;
        const blk = hitTerrainSegment(muzzleX, muzzleY, ex, ey, state.activeMapId, true, h);
        pts.push(blk ? {
          x: clamp(ex, blk.x1 ?? blk.x, blk.x2 ?? (blk.x + blk.w)),
          y: clamp(ey, Math.min(blk.y1 ?? blk.y, blk.y2 ?? blk.y), Math.max(blk.y1 ?? blk.y, blk.y2 ?? (blk.y + blk.h))),
        } : { x: ex, y: ey });
      }
      // Chain lightning also fries nearby enemy summons cleanly!
      hitSummonsInRadius(h.team, h, pts[pts.length - 1].x, pts[pts.length - 1].y, 175, 32);
      addLightningArc(pts, '#38bdf8', '#ffffff', 9, 'bolt');
      spawnParticles(muzzleX, muzzleY, 9, '#7dd3fc', 135, 3.6, 40);
    }
    return;
  }

  // 3. CLERIC
  if (h.cls === 'cleric') {
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) return;
    if (!infRes) h.res -= 5;
    h.attackCd = wId === 'tome_light' ? 0.36 : 0.44;
    h.attackAnim = 0.28; h.attackAnimMax = 0.28;

    if (wId === 'tome_light') {
      // v8: Ultra-fast radiant golden Tia Sáng (1180 px/s!)
      playSfx('heal', h);
      state.projectiles.push({
        kind: 'holy_beam', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 1180, vy: Math.sin(h.aimAngle) * 1180,
        r: 8.5, color: '#fde047', life: 2.0, blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
      });
    } else if (wId === 'tome_wave') {
      playSfx('holy_wave', h);
      addShockwave({ x: h.x, y: shoulderY, r: 14, maxR: 165, color: '#34d399', life: 0.35, maxLife: 0.35 });
      spawnParticles(h.x, shoulderY, 12, '#34d399', 145, 3.8, -40);
      applyHeal(h, 16, h);
      state.heroes.forEach(other => {
        if (other === h || other.downed) return;
        if (Math.hypot(other.x - h.x, other.y - h.y) < 185 && !hitTerrainSegment(h.x, shoulderY, other.x, other.y - 36 * profile.scale, state.activeMapId)) {
          if (other.team === h.team) applyHeal(other, 22, h);
          else applyDamage(other, h, 20, { knockX: (other.x >= h.x ? 1 : -1) * 325, statusTag: 'ĐẨY LÙI', color: '#6ee7b7' });
        }
      });
      // Cleric Sóng Âm pushes back enemy Golems & Kamikaze Skeletons (even knocking them into Abyss/Lava!)
      state.summons.forEach(s => {
        if (s.team !== h.team && s.hp > 0 && Math.hypot(s.x - h.x, s.y - h.y) < 190) {
          damageSummon(s, h, 24, getSummonApi(), (s.x >= h.x ? 1 : -1) * 360, -140);
        }
      });
    } else if (wId === 'tome_orb') {
      // v8: Purple glass potion flask arcing cleanly -> splashes AoE on ground/wall OR hit!
      playSfx('orb', h);
      state.projectiles.push({
        kind: 'cleric_orb', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 560, vy: Math.sin(h.aimAngle) * 560 - 175,
        gravity: 620, r: 9.5, color: '#c084fc', life: 2.7, blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
      });
    }
    return;
  }

  // 4. ARCHER
  if (h.cls === 'archer') {
    const invisBoost = h.stealthMode === 'invisible';
    const spdMult = invisBoost ? 1.42 : 1.0;
    const gravMult = invisBoost ? 0.18 : 1.0;
    const lifeMult = invisBoost ? 1.45 : 1.0;

    const handleShotStealth = () => {
      if (h.stealthMode === 'stealth') breakArcherStealth(h);
    };

    if (wId === 'shortbow') {
      if (h.attackCd > 0 || h.shortReload > 0) return;
      if (h.shortAmmo <= 0) { h.shortReload = 3.0; return; }
      if (!infRes && h.res < 5) return;
      if (!infRes) h.res -= 5;
      h.shortAmmo -= 1;
      if (h.shortAmmo <= 0) h.shortReload = isPracticeNoCd(h) ? 0.1 : 3.0;
      h.attackCd = 0.23; h.attackAnim = 0.22; h.attackAnimMax = 0.22;
      handleShotStealth();
      playSfx('arrow', h);
      state.projectiles.push({
        kind: 'arrow', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 880 * spdMult, vy: Math.sin(h.aimAngle) * 880 * spdMult,
        gravity: 120 * gravMult, r: 5, dmg: 24, color: invisBoost ? '#5eead4' : '#fde68a',
        life: 2.5 * lifeMult, blocksOnTerrain: true, spawnX: h.x, spawnY: h.y,
      });
    } else if (wId === 'crossbow') {
      if (h.attackCd > 0 || h.xbowReload > 0) return;
      if (h.xbowAmmo <= 0) { h.xbowReload = 3.0; return; }
      if (!infRes && h.res < 5) return;
      if (!infRes) h.res -= 5;
      h.xbowAmmo -= 1;
      if (h.xbowAmmo <= 0) h.xbowReload = isPracticeNoCd(h) ? 0.1 : 3.0;
      h.attackCd = 0.34; h.attackAnim = 0.24; h.attackAnimMax = 0.24;
      handleShotStealth();
      playSfx('xbow', h);
      state.projectiles.push({
        kind: 'xbow_bolt', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 1020 * spdMult, vy: Math.sin(h.aimAngle) * 1020 * spdMult,
        gravity: 55 * gravMult, r: 6, dmg: 48, pierceShield: true, antiHeal: true,
        color: '#fb7185', life: 2.6 * lifeMult, blocksOnTerrain: true, spawnX: h.x, spawnY: h.y,
      });
    } else if (wId === 'longbow') {
      if (h.longReload > 0) return;
      if (h.longAmmo <= 0) { h.longReload = 1.0; return; }
      const power = forcedBowPower !== null ? forcedBowPower : clamp(h.bowCharge, 0.15, 1.0);
      if (forcedBowPower !== null && !infRes) {
        const need = Math.round(2 + power * 8);
        if (h.res < 2) return;
        h.res = Math.max(0, h.res - need);
      }
      h.longAmmo = 0;
      h.longReload = isPracticeNoCd(h) ? 0.1 : 1.0;
      const speed = (780 + power * 540) * spdMult;
      const dmg = Math.round(32 + power * 46);
      h.attackCd = 0.22; h.attackAnim = 0.28; h.attackAnimMax = 0.28;
      h.bowCharge = 0; h.chargingBow = false; h.bowStaminaSpent = 0;
      handleShotStealth();
      playSfx('short_arrow', h);
      state.projectiles.push({
        kind: 'arrow', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * speed, vy: Math.sin(h.aimAngle) * speed,
        gravity: (power > 0.75 ? 34 : 115) * gravMult, r: 6, dmg,
        color: invisBoost ? '#5eead4' : (power > 0.8 ? '#f59e0b' : '#fef08a'),
        life: 2.9 * lifeMult, blocksOnTerrain: true, spawnX: h.x, spawnY: h.y,
      });
    }
    return;
  }

  // 5. ASSASSIN (v9 — Daggers 2-Hit Combo, Ranged Shuriken, Katana 3-Hit w/ 300px Kiếm Khí!)
  if (h.cls === 'assassin') {
    if (h.attackCd > 0 || h.katanaCounterTimer > 0 || h.katanaUltWindup > 0) return;
    if (h.inSmokeInvis) h.smokeRevealTimer = 0.75; // Reveals briefly when attacking from Smoke Bomb!
    const col = h.team === 'blue' ? '#38bdf8' : '#fb7185';

    if (wId === 'daggers') {
      h.attackCd = 0.42; h.attackAnim = 0.24; h.attackAnimMax = 0.24;
      h.daggerHit2Timer = 0.13; // Automatic rapid 2nd dagger strike!
      playSfx('dagger', h);
      addShockwave({ x: h.x + h.facing * 32 * profile.reach, y: shoulderY, r: 8, maxR: 46, color: col, life: 0.14, maxLife: 0.14 });
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.abs(en.x - (h.x + h.facing * 34 * profile.reach)) < 56 * profile.reach && Math.abs(en.y - h.y) < 62 * profile.reach) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36 * profile.scale, state.activeMapId)) {
            applyDamage(en, h, 20, { knockX: h.facing * 55, color: col });
          }
        }
      });
      hitSummonsInRadius(h.team, h, h.x + h.facing * 34 * profile.reach, shoulderY, 60 * profile.reach, 22, h.facing * 55);
    } else if (wId === 'shuriken') {
      // Passive: Ranged Shuriken basic attack — crisp 1-hand forward flick!
      h.attackCd = 0.30; h.attackAnim = 0.24; h.attackAnimMax = 0.24;
      playSfx('shuriken', h);
      state.projectiles.push({
        kind: 'shuriken', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        startX: muzzleX, startY: muzzleY, maxDist: 520,
        vx: Math.cos(h.aimAngle) * 980, vy: Math.sin(h.aimAngle) * 980,
        r: 7.5, dmg: 22, color: col, life: 1.5, blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
      });
    } else if (wId === 'katana') {
      // Nhẫn Đao Tam Thức: Medium wide slash (~80% Vanguard reach), every 3rd hit fires 300px Kiếm Khí piercing 1 target!
      h.attackCd = 0.36; h.attackAnim = 0.26; h.attackAnimMax = 0.26;
      h.katanaCombo = (h.katanaCombo + 1) % 3;
      const isThird = h.katanaCombo === 0;
      playSfx('katana', h);
      addShockwave({ x: h.x + h.facing * 48 * profile.reach, y: shoulderY, r: 10, maxR: isThird ? 72 : 60, color: isThird ? '#fde047' : col, life: 0.18, maxLife: 0.18 });
      state.heroes.forEach(en => {
        const dx = en.x - h.x;
        if (en.team !== h.team && !en.downed && dx * h.facing > -10 && Math.abs(dx) < 98 * profile.reach && Math.abs(en.y - h.y) < 68 * profile.reach) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36 * profile.scale, state.activeMapId)) {
            applyDamage(en, h, 34, { knockX: h.facing * 95, color: isThird ? '#fde047' : col });
          }
        }
      });
      hitSummonsInRadius(h.team, h, h.x + h.facing * 52 * profile.reach, shoulderY, 72 * profile.reach, 36, h.facing * 95);

      if (isThird) {
        state.projectiles.push({
          kind: 'katana_wave', team: h.team, owner: h, x: muzzleX, y: muzzleY,
          startX: muzzleX, startY: muzzleY, maxDist: 300,
          vx: Math.cos(h.aimAngle) * 940, vy: Math.sin(h.aimAngle) * 940,
          r: 12, dmg: 30, color: col, life: 0.9, blocksOnTerrain: true,
          pierceLeft: 1, hitIds: new Set(), spawnX: h.x, spawnY: h.y,
        });
      }
    }
    return;
  }

  // 6. SUMMONER (v10 — Fast 0.50s Basic Attack Cadence & Faster Projectiles applying 4.0s Ấn Chỉ Huy!)
  if (h.cls === 'summoner') {
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) return;
    if (!infRes) h.res -= 5;
    h.attackCd = 0.50; // Crisp 0.5s reload cadence!
    h.attackAnim = 0.24; h.attackAnimMax = 0.24;
    const col = h.team === 'blue' ? '#38bdf8' : '#f43f5e';

    if (wId === 'runestone') {
      playSfx('rune', h);
      state.projectiles.push({
        kind: 'rune_stone', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        startX: muzzleX, startY: muzzleY, maxDist: 600,
        vx: Math.cos(h.aimAngle) * 980, vy: Math.sin(h.aimAngle) * 980,
        r: 9, dmg: 20, color: col, life: 1.4, blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
      });
    } else if (wId === 'necronomicon') {
      playSfx('bone_bolt', h);
      state.projectiles.push({
        kind: 'necro_bolt', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        startX: muzzleX, startY: muzzleY, maxDist: 650,
        vx: Math.cos(h.aimAngle) * 1180, vy: Math.sin(h.aimAngle) * 1180,
        r: 8.5, dmg: 22, color: h.team === 'blue' ? '#7dd3fc' : '#c084fc', life: 1.4, blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
      });
    } else if (wId === 'beast_staff') {
      playSfx('bird_flock', h);
      state.projectiles.push({
        kind: 'beast_claw', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        startX: muzzleX, startY: muzzleY, maxDist: 620,
        vx: Math.cos(h.aimAngle) * 1120, vy: Math.sin(h.aimAngle) * 1120,
        r: 9.5, dmg: 21, color: h.team === 'blue' ? '#5eead4' : '#fb923c', life: 1.4, blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
      });
    }
    return;
  }
}

// --- SKILL Q ---
export function triggerSkillQ(h, inputDirs = null, aimWx = state.mouse.wx, aimWy = state.mouse.wy) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver) return;
  const infRes = isPracticeInfiniteRes(h), noCd = isPracticeNoCd(h);
  const map = getMap(state.activeMapId);

  // Summoner Q2 Recasts (Golem +40 Armor / Spirit Wolf 250px Pounce) can fire while Q is on CD (4s internal recast CD)!
  if (h.cls === 'summoner') {
    const wId = CLASSES.summoner.weapons[h.weaponIdx].id;
    const api = getSummonApi();
    if (wId === 'runestone') {
      const myGolem = state.summons.find(s => s.ownerId === h.id && s.kind === 'golem' && s.hp > 0);
      if (myGolem && h.summonRecastCd <= 0) {
        if (!infRes && h.res < 15) return;
        if (!infRes) h.res -= 15;
        h.summonRecastCd = noCd ? 0.4 : 4.0;
        myGolem.shield = 40;
        myGolem.shieldTimer = 2.5;
        playSfx('shield_wall', h);
        addShockwave({ x: myGolem.x, y: myGolem.y - 34, r: 12, maxR: 58, color: '#fde047', life: 0.28, maxLife: 0.28 });
        return;
      }
      if (h.cdQ > 0) return;
      if (!infRes && h.res < 40) return;
      if (!infRes) h.res -= 40;
      if (!noCd) h.cdQ = 13;
      h.summonGlowAnim = 0.85;
      dissolveOwnerPrimarySummons(h, api, 35, ['golem']);
      const golem = spawnSummon(h, 'golem', h.x + h.facing * 58, h.y);
      playCast(h, 'Q');
      addShockwave({ x: golem.x, y: golem.y - 8, r: 10, maxR: 85, color: h.team === 'blue' ? '#38bdf8' : '#f97316', life: 0.3, maxLife: 0.3 });
      spawnParticles(golem.x, golem.y - 16, 16, h.team === 'blue' ? '#7dd3fc' : '#fb923c', 165, 4.0, 220);
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - golem.x, en.y - golem.y) <= 88) {
          applyDamage(en, h, 18, { knockX: Math.sign(en.x - golem.x || 1) * 95, color: '#fde047' });
        }
      });
      return;
    } else if (wId === 'necronomicon') {
      if (h.cdQ > 0) return;
      if (!infRes && h.res < 35) return;
      if (!infRes) h.res -= 35;
      if (!noCd) h.cdQ = 11;
      h.bookSnapAnim = 0.55;
      dissolveOwnerPrimarySummons(h, api, 35, ['skel_melee', 'skel_archer']);
      const s1 = spawnSummon(h, 'skel_melee', h.x + h.facing * 46, h.y);
      const s2 = spawnSummon(h, 'skel_archer', h.x - h.facing * 32, h.y);
      playCast(h, 'Q');
      const col = h.team === 'blue' ? '#38bdf8' : '#c084fc';
      spawnParticles(s1.x, s1.y - 24, 12, col, 130, 3.6, -50);
      spawnParticles(s2.x, s2.y - 24, 12, col, 130, 3.6, -50);
      return;
    } else if (wId === 'beast_staff') {
      // v10 Trượng Q: Flock of Doves (Blue) / Ravens (Red) flying straight THROUGH WALLS, AoE dmg + Slow + Command Mark 4s!
      if (h.cdQ > 0) return;
      if (!infRes && h.res < 30) return;
      if (!infRes) h.res -= 30;
      if (!noCd) h.cdQ = 10;
      const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const ang = Math.atan2(aimWy - shoulderY, aimWx - h.x);
      h.facing = Math.cos(ang) >= 0 ? 1 : -1;
      h.attackAnim = 0.34; h.attackAnimMax = 0.34;
      h.summonGlowAnim = 0.85;
      playCast(h, 'Q');
      const col = h.team === 'blue' ? '#e0f2fe' : '#f43f5e';
      spawnParticles(h.x + Math.cos(ang) * 24, shoulderY, 14, col, 155, 3.8, -40);
      state.projectiles.push({
        kind: 'bird_flock',
        team: h.team,
        owner: h,
        x: h.x + Math.cos(ang) * 28 * profile.scale,
        y: shoulderY + Math.sin(ang) * 20 * profile.scale,
        startX: h.x, startY: shoulderY,
        maxDist: 580,
        vx: Math.cos(ang) * 780,
        vy: Math.sin(ang) * 780,
        r: 52, // Sweeping flock AoE radius!
        dmg: 48,
        color: col,
        life: 1.2,
        blocksOnTerrain: false, // Flies straight THROUGH walls, floors & roofs!
        pierceAll: true,
        hitIds: new Set(),
      });
      return;
    }
  }

  if (h.cdQ > 0) return;

  // v9 ASSASSIN Q (Bom Khói for Daggers & Shuriken; Phản Đòn Iaido for Katana!)
  if (h.cls === 'assassin') {
    const wId = CLASSES.assassin.weapons[h.weaponIdx].id;
    if (wId === 'katana') {
      if (!noCd) h.cdQ = 9;
      h.katanaCounterTimer = 0.85;
      playCast(h, 'Q');
      addShockwave({ x: h.x, y: h.y - 34 * profile.scale, r: 10, maxR: 52, color: '#fde047', life: 0.24, maxLife: 0.24 });
      spawnParticles(h.x, h.y - 34 * profile.scale, 12, '#fde047', 125, 3.4, -40);
    } else {
      // Bom Khói (Daggers & Shuriken): 170px radius, 3.0s, +25 TL, speed boost, stealth inside smoke, enemy vision blur + 25% slow!
      if (!noCd) h.cdQ = 10;
      h.res = Math.min(h.maxRes, h.res + 25);
      h.smokeSpeedTimer = 2.5;
      h.smokeRevealTimer = 0;
      state.smokeZones.push({
        team: h.team, ownerId: h.id, x: h.x, y: h.y - 16, r: 170, life: 3.0, maxLife: 3.0,
      });
      playCast(h, 'Q');
      addShockwave({ x: h.x, y: h.y - 14, r: 18, maxR: 170, color: h.team === 'blue' ? '#38bdf8' : '#f43f5e', life: 0.36, maxLife: 0.36 });
      spawnParticles(h.x, h.y - 16, 24, '#64748b', 210, 5.4, -30);
    }
    return;
  }

  if (h.cls === 'vanguard') {
    const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;
    if (wId === 'sword') {
      if (!noCd) h.cdQ = CLASSES.vanguard.cdQ;
      h.onLadder = false;
      h.swordDashTimer = 0.20;
      h.swordDashDir = h.facing;
      h.swordDashHitIds = new Set();
      h.vx = h.facing * 1120;
      h.vy = 0;
      h.attackAnim = 0.26; h.attackAnimMax = 0.26;
      playCast(h, 'Q');
      h.afterimages.push({ x: h.x, y: h.y, color: '#38bdf8', life: 0.30, maxLife: 0.30 });
      spawnParticles(h.x, h.y - 36 * profile.scale, 12, '#7dd3fc', 150, 3.8, 30);
    } else if (wId === 'spear') {
      // v8 Spear Q: 2.0s weapon glow (+dmg next thrust) + +38% movement speed boost!
      if (!noCd) h.cdQ = CLASSES.vanguard.cdQ;
      h.qEmpowerTimer = 2.0;
      playCast(h, 'Q');
      addShockwave({ x: h.x, y: h.y - 36 * profile.scale, r: 10, maxR: 58, color: '#fde047', life: 0.26, maxLife: 0.26 });
      spawnParticles(h.x, h.y - 36 * profile.scale, 14, '#fde047', 135, 3.8, -50);
    } else if (wId === 'hammer') {
      // v8 Hammer Q: Throw War Hammer short straight line -> damages & slows -> drops visibly on floor for -50% CD pickup!
      if (!noCd) h.cdQ = CLASSES.vanguard.cdQ;
      const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const dirX = Math.cos(h.aimAngle);
      const dirY = Math.sin(h.aimAngle);
      const sx = h.x + dirX * 26 * profile.scale;
      const sy = shoulderY + dirY * 18 * profile.scale;
      h.facing = dirX >= 0 ? 1 : -1;
      h.hammerAway = true;
      h.hammerThrowAnim = 0.38;
      h.attackAnim = 0.36; h.attackAnimMax = 0.36;
      playCast(h, 'Q');
      spawnParticles(sx, sy, 10, '#fbbf24', 140, 3.6, 50);
      state.projectiles.push({
        kind: 'hammer_q',
        team: h.team,
        owner: h,
        x: sx, y: sy,
        startX: sx, startY: sy,
        maxDist: 335,
        vx: dirX * 840,
        vy: dirY * 840,
        gravity: 0,
        r: 14,
        dmg: 48,
        color: '#fbbf24',
        life: 1.0,
        blocksOnTerrain: true,
        spawnX: h.x, spawnY: h.y,
        hitIds: new Set(),
      });
    }
    return;
  }

  if (h.cls === 'mage') {
    if (!infRes && h.res < 25) return;
    if (!infRes) h.res -= 25;
    if (h.mageUltCastTimer > 0) return;
    if (!noCd) h.cdQ = CLASSES.mage.cdQ;
    h.onLadder = false;
    const origX = h.x, origY = h.y;
    h.afterimages.push({ x: origX, y: origY, color: '#a855f7', life: 0.42, maxLife: 0.42 });
    spawnParticles(origX, origY - 38, 14, '#a855f7', 155, 3.8, 0);
    // v10 Mage Q: Leave glowing Arcane Clone at original spot -> explodes after 1.0s!
    state.mageClones.push({
      team: h.team, ownerId: h.id, x: origX, y: origY, facing: h.facing, weaponIdx: h.weaponIdx,
      life: 1.0, maxLife: 1.0,
    });
    let dx = 0, dy = 0;
    if (inputDirs) { dx = inputDirs.dx; dy = inputDirs.dy; }
    else { dx = h.facing; dy = -0.25; }
    if (dx === 0 && dy === 0) { dx = Math.cos(h.aimAngle); dy = Math.sin(h.aimAngle); }
    const len = Math.hypot(dx, dy) || 1;
    const minX = map.bounds ? map.bounds.minX : 60;
    const maxX = map.bounds ? map.bounds.maxX : WORLD_W - 60;
    const wantX = clamp(h.x + (dx / len) * 210, minX, maxX);
    const wantY = clamp(h.y + (dy / len) * 210, 140, map.groundY - 12);
    // v13 Mage Q: Teleports straight THROUGH walls, floors, pillars & roofs (only ejecting final destination if inside a slab!)
    const safePos = ejectFromSolidSlabs(wantX, wantY, h.crouching ? HERO_CROUCH_H : HERO_STAND_H, state.activeMapId);
    h.x = safePos.x;
    h.y = safePos.y;
    h.vy = Math.min(h.vy, -80);
    playCast(h, 'Q');
    spawnParticles(h.x, h.y - 38, 16, '#38bdf8', 175, 3.8, 0);
  } else if (h.cls === 'archer') {
    if (!noCd) h.cdQ = CLASSES.archer.cdQ;
    breakArcherStealth(h);
    h.onLadder = false;
    h.rollTimer = 0.34;
    h.rollDir = h.facing;
    h.vx = h.rollDir * (128 / 0.34);
    h.afterimages.push({ x: h.x, y: h.y, color: '#2dd4bf', life: 0.28, maxLife: 0.28 });
    playCast(h, 'Q');
    spawnParticles(h.x, h.y - 4, 8, '#d1fae5', 110, 3.2, -30);
    spawnParticles(h.x, h.y - 16, 10, '#5eead4', 105, 3.4, 40);
  } else if (h.cls === 'cleric') {
    if (!infRes && h.res < 25) return;
    if (!infRes) h.res -= 25;
    if (!noCd) h.cdQ = CLASSES.cleric.cdQ;
    const cx = clamp(h.x + h.facing * 44, 95, WORLD_W - 95);
    // v10 Cleric Q: Expanded 220px radiant terrain-hugging sanctuary + Book close-open snap!
    state.healCircles.push({ team: h.team, owner: h, x: cx, y: h.y, r: 220, life: 6.0, maxLife: 6.0, tick: 0 });
    h.bookSnapAnim = 0.55;
    h.attackAnim = 0.36; h.attackAnimMax = 0.36;
    playCast(h, 'Q');
    spawnParticles(cx, h.y - 8, 18, '#34d399', 155, 4.0, -100);
  }
}

// --- ULTIMATE R ---
export function triggerUltR(h, aimWx = state.mouse.wx, aimWy = state.mouse.wy) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver || h.cdR > 0) return;
  const infRes = isPracticeInfiniteRes(h), noCd = isPracticeNoCd(h);
  const map = getMap(state.activeMapId);
  const minX = map.bounds ? map.bounds.minX + 16 : 60;
  const maxX = map.bounds ? map.bounds.maxX - 16 : WORLD_W - 60;

  // v10 ASSASSIN ULTIMATES (Unified <5% HP Execute -> -30% R CD across all 3 weapons!)
  if (h.cls === 'assassin') {
    const wId = CLASSES.assassin.weapons[h.weaponIdx].id;
    const col = h.team === 'blue' ? '#38bdf8' : '#fb7185';
    if (h.inSmokeInvis) h.smokeRevealTimer = 0.75;

    if (wId === 'daggers') {
      // Bước Nhảy Bóng Đêm (500px): Blink behind locked target + guaranteed Crit; if target <5% HP -> Execute & -30% R CD!
      const target = findAssassinShadowTarget(h, aimWx, aimWy);
      if (!target) return;
      if (!noCd) h.cdR = 15;
      h.onLadder = false;
      h.afterimages.push({ x: h.x, y: h.y, color: col, life: 0.42, maxLife: 0.42 });
      spawnParticles(h.x, h.y - 36 * profile.scale, 14, col, 160, 4, 20);

      const wantX = clamp(target.x - target.facing * 42, minX, maxX);
      const wantY = target.y;
      const safe = resolveSolidBlinkPos(target.x, target.y, wantX, wantY, h.crouching ? HERO_CROUCH_H : HERO_STAND_H, state.activeMapId);
      h.x = safe.x; h.y = safe.y;
      h.vx = 0; h.vy = 0;
      h.facing = target.x >= h.x ? 1 : -1;
      h.attackAnim = 0.34; h.attackAnimMax = 0.34;

      playCast(h, 'R');
      addShockwave({ x: target.x, y: target.y - 34 * profile.scale, r: 12, maxR: 88, color: col, life: 0.26, maxLife: 0.26 });
      addLightningArc([{ x: h.afterimages[h.afterimages.length - 1].x, y: h.afterimages[h.afterimages.length - 1].y - 34 }, { x: target.x, y: target.y - 34 * profile.scale }], col, '#ffffff', 8);

      const preBelow5 = (target.hp / target.maxHp) < 0.05;
      if (preBelow5 && !isRollingDodging(target)) {
        playSfx('execute');
        addReviveBeam(target.x, target.y);
        applyDamage(target, h, 9999, { isExecute: true, pierceShield: true, color: '#f43f5e' });
        if (!noCd) h.cdR = h.cdR * 0.70;
      } else {
        applyDamage(target, h, 58, { isHeadshot: true, noBackstab: true, color: '#fbbf24' });
        if (!target.downed && (target.hp / target.maxHp) < 0.05 && !isRollingDodging(target)) {
          playSfx('execute');
          addReviveBeam(target.x, target.y);
          applyDamage(target, h, 9999, { isExecute: true, pierceShield: true, color: '#f43f5e' });
          if (!noCd) h.cdR = h.cdR * 0.70;
        }
      }
      return;
    } else if (wId === 'shuriken') {
      // v10 Vũ Bão Phi Tiêu: Fan 10 shurikens -> if ANY hits an enemy, ALL 10 auto-home to LOWEST-HP enemy (<5% Execute -> -30% R CD)!
      if (!noCd) h.cdR = 16;
      h.onLadder = false;
      h.vy = -440;
      h.onGround = false;
      h.shurikenRecallReady = false;
      h.shurikenUltAnim = 0.42;
      h.attackAnim = 0.42; h.attackAnimMax = 0.42;
      playCast(h, 'R');

      const sy = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const sharedCast = { outHits: new Map(), hitEnemyIds: new Set(), execRefunded: false };
      const count = 10;
      for (let k = 0; k < count; k++) {
        const frac = (k / (count - 1)) - 0.5;
        const ang = h.aimAngle + frac * 1.88;
        state.projectiles.push({
          kind: 'shuriken_ult', team: h.team, owner: h,
          x: h.x + Math.cos(ang) * 20 * profile.scale, y: sy + Math.sin(ang) * 20 * profile.scale,
          startX: h.x, startY: sy, maxDist: 380,
          vx: Math.cos(ang) * 1040, vy: Math.sin(ang) * 1040,
          r: 9, color: col, life: 2.8,
          stuck: false, recalling: false, recallTimer: 0.60, homingTargetId: null,
          pierceLeft: 1, hitIds: new Set(), returnHitIds: new Set(), castTracker: sharedCast,
        });
      }
      addShockwave({ x: h.x, y: sy, r: 12, maxR: 72, color: col, life: 0.24, maxLife: 0.24 });
      return;
    } else if (wId === 'katana') {
      // v10 Nhất Kiếm Đoạn Không: 0.50s charge windup -> 460px WALL-PIERCING dash -> 0.45s 3 spatial rifts & <5% Execute (-30% R CD)!
      if (!noCd) h.cdR = 17;
      h.onLadder = false;
      h.katanaUltWindup = 0.50;
      h.katanaUltAngle = Math.atan2((aimWy) - (h.y - 36 * profile.scale), aimWx - h.x);
      h.facing = Math.cos(h.katanaUltAngle) >= 0 ? 1 : -1;
      h.vx *= 0.15;
      playCast(h, 'R');
      spawnParticles(h.x, h.y - 36 * profile.scale, 16, col, 155, 4.0, 0);
      return;
    }
  }

  // v10 SUMMONER ULTIMATES (Colossus Golem / Undeath Homing Soul Curse + 5s Bot Clone / Giant Mythic Dragon!)
  if (h.cls === 'summoner') {
    const wId = CLASSES.summoner.weapons[h.weaponIdx].id;
    if (!infRes && h.res < 55) return;
    const api = getSummonApi();
    const tx = clamp(aimWx, minX, maxX);

    if (wId === 'runestone') {
      if (!infRes) h.res -= 55;
      if (!noCd) h.cdR = 19;
      h.summonGlowAnim = 0.95;
      playCast(h, 'R');
      const myGolem = state.summons.find(s => s.ownerId === h.id && s.kind === 'golem' && s.hp > 0);
      if (myGolem) {
        myGolem.maxHp += 150;
        myGolem.hp += 150;
        myGolem.scale = 1.35;
        myGolem.isColossus = true;
        myGolem.isUlt = true;
        myGolem.life = 8.0;
        myGolem.maxLife = 8.0;
        triggerColossusSlam(myGolem, h, api);
      } else {
        const floorY = findSupportYBelow(tx, aimWy - 16, state.activeMapId);
        state.golemDrops.push({ ownerId: h.id, team: h.team, x: tx, y: floorY, delay: 0.55, maxDelay: 0.55 });
      }
      return;
    } else if (wId === 'necronomicon') {
      // v10 Sách Undeath R: Slow homing Soul Curse Orb locked onto cursor target within 500px -> guaranteed hit, escalating DoT, revives victim as 5s AI Bot Ally!
      const target = findSummonerSoulTarget(h, aimWx, aimWy);
      if (!target) return;
      if (!infRes) h.res -= 55;
      if (!noCd) h.cdR = 18;
      const sy = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const ang = Math.atan2((target.y - 36 * profile.scale) - sy, target.x - h.x);
      h.facing = Math.cos(ang) >= 0 ? 1 : -1;
      h.bookSnapAnim = 0.55;
      h.attackAnim = 0.36; h.attackAnimMax = 0.36;
      playCast(h, 'R');
      const col = h.team === 'blue' ? '#38bdf8' : '#c084fc';
      spawnParticles(h.x + h.facing * 20, sy, 16, col, 145, 4.0, -30);
      state.projectiles.push({
        kind: 'soul_curse',
        team: h.team,
        owner: h,
        targetId: target.id,
        x: h.x + Math.cos(ang) * 26 * profile.scale,
        y: sy + Math.sin(ang) * 18 * profile.scale,
        vx: Math.cos(ang) * 380,
        vy: Math.sin(ang) * 380,
        speed: 380, // Slightly slow ominous guaranteed-hit soul orb!
        r: 13,
        color: col,
        life: 6.5,
        blocksOnTerrain: false,
        pierceAll: true,
      });
      return;
    } else if (wId === 'beast_staff') {
      if (!infRes) h.res -= 55;
      if (!noCd) h.cdR = 20;
      h.summonGlowAnim = 0.95;
      // v13 Dragon R: Swoops rapidly down from the sky onto Marked enemy (priority) or NEAREST visible enemy!
      const visEnemies = state.heroes.filter(e =>
        e.team !== h.team && !e.downed && e.spawnPrepTimer <= 0 &&
        !(e.cls === 'archer' && e.stealthMode === 'invisible' && e.marked <= 0) &&
        !(e.inSmokeInvis && e.marked <= 0)
      );
      const markedTgt = visEnemies.find(e => e.commandMark > 0 && e.commandMarkOwnerId === h.id) || null;
      const nearTgt = markedTgt || visEnemies.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] || null;
      const anchorX = nearTgt ? nearTgt.x : tx;
      const anchorY = nearTgt ? clamp(nearTgt.y - 145, 145, map.groundY - 145) : clamp(aimWy - 145, 145, map.groundY - 145);
      const diveSide = nearTgt ? (nearTgt.x >= h.x ? -1 : 1) : -h.facing;
      const startX = clamp(anchorX + diveSide * 145, minX + 40, maxX - 40);
      const drake = spawnSummon(h, 'drake', startX, -110, { flying: true, descending: true, hoverX: anchorX, hoverY: anchorY });
      drake.facing = anchorX >= startX ? 1 : -1;
      playCast(h, 'R');
      spawnParticles(h.x, h.y - 46, 12, h.team === 'blue' ? '#38bdf8' : '#f97316', 140, 3.8, -140);
      return;
    }
  }

  if (h.cls === 'vanguard') {
    const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;

    if (wId === 'sword') {
      if (h.swordSpinTimer > 0) return;
      if (!noCd) h.cdR = CLASSES.vanguard.cdR;
      h.onLadder = false;
      h.swordSpinTimer = 3.0;
      h.swordSpinElapsed = 0;
      h.swordSpinTick = 0.05;
      playCast(h, 'R');
      return;
    }

    if (wId === 'spear') {
      if (!h.spearUltAiming) {
        h.spearUltAiming = true;
        h.spearUltCharge = 0;
        playSfx('empower', h);
      }
      return;
    }

    if (wId === 'hammer') {
      // v10 Vanguard Hammer R: Straight-line TERRAIN-PIERCING charge directly to cursor area (<=540px)!
      if (!noCd) h.cdR = CLASSES.vanguard.cdR;
      h.onLadder = false;
      const dx0 = aimWx - h.x;
      const dy0 = aimWy - (h.y - 32 * profile.scale);
      const d0 = Math.hypot(dx0, dy0) || 1;
      const maxR = CLASSES.vanguard.ultRange;
      const clampedD = Math.min(d0, maxR);
      h.leapActive = true;
      h.leapTargetId = null;
      h.leapTargetX = clamp(h.x + (dx0 / d0) * clampedD, minX, maxX);
      h.leapTargetY = clamp(h.y + (dy0 / d0) * clampedD, 140, map.groundY);
      h.leapTimer = 0.50;
      h.onGround = false;
      h.facing = dx0 >= 0 ? 1 : -1;
      playCast(h, 'R');
      h.afterimages.push({ x: h.x, y: h.y, color: '#fbbf24', life: 0.36, maxLife: 0.36 });
      spawnParticles(h.x, h.y - 24, 16, '#fbbf24', 180, 4.4, 120);
      return;
    }
  }

  if (h.cls === 'mage') {
    if (h.mageUltCastTimer > 0) return;
    if (!infRes && h.res < 50) return;
    if (!infRes) h.res -= 50;
    if (!noCd) h.cdR = CLASSES.mage.cdR;
    h.onLadder = false;
    h.ultFloatTimer = 1.15;
    h.mageUltCastTimer = 0.75;
    h.mageUltCastWeapon = CLASSES.mage.weapons[h.weaponIdx].id;
    h.mageUltCastX = clamp(aimWx, 240, WORLD_W - 240);
    h.mageUltCastY = aimWy;
    h.attackAnim = 0.75; h.attackAnimMax = 0.75;
    const chCol = h.mageUltCastWeapon === 'staff_ice' ? '#38bdf8' : (h.mageUltCastWeapon === 'staff_lightning' ? '#a78bfa' : '#f97316');
    spawnParticles(h.x, h.y - 72, 12, chCol, 95, 3.2, -110);
  } else if (h.cls === 'archer') {
    if (!noCd) h.cdR = CLASSES.archer.cdR;
    breakArcherStealth(h);
    const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
    h.attackAnim = 0.28; h.attackAnimMax = 0.28;
    playCast(h, 'R');
    [-0.14, 0, 0.14].forEach(off => {
      const ang = h.aimAngle + off;
      state.projectiles.push({
        kind: 'mark_arrow', team: h.team, owner: h,
        x: h.x + Math.cos(ang) * 32, y: shoulderY + Math.sin(ang) * 20 * profile.scale,
        vx: Math.cos(ang) * 1300, vy: Math.sin(ang) * 1300,
        gravity: 0, r: 14, dmg: 26, color: '#f43f5e',
        life: 3.1, blocksOnTerrain: false, pierceAll: true, pierceShield: true, hitIds: new Set(),
      });
    });
    spawnParticles(h.x + h.facing * 20, shoulderY, 14, '#f43f5e', 140, 4, 30);
  } else if (h.cls === 'cleric') {
    const target = findClericCursorTarget(h, aimWx, aimWy);
    if (!target) return;
    const hpCost = Math.round(h.maxHp * 0.25);
    if (!isPracticeGod(h) && h.hp <= 15) return;
    if (!isPracticeGod(h)) h.hp = Math.max(1, h.hp - hpCost);
    if (!noCd) h.cdR = CLASSES.cleric.cdR;
    h.bookSnapAnim = 0.55;
    h.clericUltVfxTimer = 1.45;
    h.attackAnim = 0.58; h.attackAnimMax = 0.58;
    playCast(h, 'R');
    addReviveBeam(target.x, target.y);
    spawnParticles(target.x, target.y - 38, 20, '#fde047', 165, 4.2, -90);
    if (target.downed) {
      // v10 Cleric R Rescue: If ally died in Abyss or Lava (or over hazard), lift them onto the NEAREST safe platform!
      const overLava = map.lavaPit && target.x > map.lavaPit.x1 - 12 && target.x < map.lavaPit.x2 + 12 && target.y >= map.lavaPit.deathY - 60;
      if (target.hazardDead || map.hasBottomVoid && target.y >= map.groundY - 40 || overLava) {
        const safe = findNearestSafePlatformSpot(target.x, target.y, state.activeMapId);
        target.x = safe.x;
        target.y = safe.y;
        target.vx = 0; target.vy = 0;
        target.netTargetX = safe.x; target.netTargetY = safe.y;
      }
      target.downed = false;
      target.hazardDead = false;
      target.downedTimer = 0;
      target.spawnPrepTimer = 0;
      target.hp = Math.max(1, Math.round(target.maxHp * 0.25));
      target.healFlash = 0.9;
      target.lastHealedBy = { id: h.id, t: state.time };
      addReviveBeam(target.x, target.y);
      addText(target.x, target.y - 88 * profile.scale, 'HỒI SINH', '#facc15', 14.5);
      addText(target.x, target.y - 70 * profile.scale, `+${target.hp}`, '#34d399', 13);
      pushKillfeed(h, target, '👼 Ước Nguyện!');
    } else {
      applyHeal(target, 95, h);
    }
  }
}

export function triggerVanguardSlam(h) {
  h.leapActive = false;
  h.leapTargetId = null;
  h.vx = 0;
  playSfx('vanguard_ult');
  if (h === state.myHero) state.screenShake = 15;

  const BLAST_R = 195;
  addShockwave({ x: h.x, y: h.y - 8, r: 16, maxR: BLAST_R, color: '#fbbf24', life: 0.42, maxLife: 0.42 });
  spawnParticles(h.x, h.y - 10, 28, '#fbbf24', 260, 5.2, 340);

  // v10: All enemies in crash area receive damage + Stun 1.0s + Knockup!
  state.heroes.forEach(en => {
    if (en.team === h.team || en.downed) return;
    if (Math.hypot(en.x - h.x, en.y - h.y) > BLAST_R) return;
    if (isRollingDodging(en)) { applyDamage(en, h, 68); return; }

    en.stun = Math.max(en.stun, 1.0);
    en.vx = 0;
    en.onGround = false;
    applyDamage(en, h, 68, { knockY: -475, statusTag: 'HẤT TUNG', color: '#fb923c' });
    addText(en.x, en.y - 104, 'CHOÁNG', '#facc15', 12);
  });
  hitSummonsInRadius(h.team, h, h.x, h.y - 24, BLAST_R, 74, 0, -420);
}

// Apply Player Input (Full Ladder Climbing + Double-Tap S Drop-Through + Hold R Spear + Standing-Still 1s Stun!)
export function applyPlayerControl(h, inp, dt) {
  const map = getMap(state.activeMapId);
  if (h.spawnPrepTimer > 0) {
    if (typeof inp.weaponIdx === 'number' && !h.weaponLocked) {
      h.weaponIdx = clamp(inp.weaponIdx, 0, CLASSES[h.cls].weapons.length - 1);
    }
    h.vx = 0; h.blocking = false; h.crouching = false; h.onLadder = false;
    h.chargingBow = false; h.bowCharge = 0; h.spearUltAiming = false; h.spearUltCharge = 0;
    h.aimAngle = inp.aimAngle;
    return;
  }

  // v8 Stun (1.0s) or Freeze: Completely immobilized standing still!
  if (h.stun > 0 || h.freeze > 0) {
    h.vx = 0; h.blocking = false; h.chargingBow = false; h.spearUltAiming = false; h.onLadder = false;
    return;
  }

  if (!h.weaponLocked && typeof inp.weaponIdx === 'number' && inp.weaponIdx !== h.weaponIdx) {
    h.weaponIdx = clamp(inp.weaponIdx, 0, CLASSES[h.cls].weapons.length - 1);
    h.chargingBow = false; h.bowCharge = 0; h.bowStaminaSpent = 0;
    h.spearUltAiming = false; h.spearUltCharge = 0; h.swordSpinTimer = 0; h.qEmpowerTimer = 0;
    h.hammerAway = false;
    h.katanaCounterTimer = 0; h.katanaUltWindup = 0; h.daggerHit2Timer = 0; h.katanaCombo = 0;
  }

  h.blocking = h.cls === 'vanguard' && !h.spearUltAiming && h.swordSpinTimer <= 0 && !h.onLadder && !!inp.block;
  h.aimAngle = inp.aimAngle;
  if (h.rollTimer <= 0 && !h.leapActive && h.swordDashTimer <= 0 && h.swordSpinTimer <= 0) {
    h.facing = Math.cos(h.aimAngle) >= 0 ? 1 : -1;
  }

  // Vanguard Spear Hold-R
  const wId = CLASSES[h.cls].weapons[h.weaponIdx].id;
  if (h.cls === 'vanguard' && wId === 'spear') {
    if (inp.rHeld && !h.spearUltAiming && h.cdR <= 0) {
      triggerUltR(h, inp.mouseWx, inp.mouseWy);
    }
    if (h.spearUltAiming) {
      if (inp.rHeld) h.spearUltCharge = Math.min(1.0, h.spearUltCharge + dt * 0.92);
      if (inp.rRelease || !inp.rHeld) launchVanguardSpearUlt(h, inp.mouseWx, inp.mouseWy);
    }
  }

  if (h.rollTimer <= 0 && !h.leapActive && h.swordDashTimer <= 0) {
    // --- VERTICAL LADDER ENGAGE / CLIMB ---
    const lad = findTouchingLadder(h, state.activeMapId);
    if (lad && h.swordSpinTimer <= 0 && !h.spearUltAiming && !(h.mageUltCastTimer > 0)) {
      if (inp.up && h.y > lad.topY + 4) {
        h.onLadder = true;
      } else if (inp.crouch && h.y < lad.botY - 6 && (Math.abs(h.y - lad.topY) <= 18 ||
        (h.y === lad.landingY && !inp.moveL && !inp.moveR) || h.onLadder || !h.onGround)) {
        h.onLadder = true;
      }
    } else if (!lad) {
      h.onLadder = false;
    }

    if (h.onLadder) {
      h.activeStair = null;
      h.wantStairUp = false;
      h.wantStairDown = false;
      h.crouching = false;
      h.vx = ((inp.moveR ? 1 : 0) - (inp.moveL ? 1 : 0)) * 185;
      h.vy = inp.up ? (lad.gripTop && h.y <= lad.topY ? 0 : -profile.climb) : (inp.crouch ? profile.climb + 20 : 0);
      if (inp.spaceJump) {
        h.onLadder = false;
        h.vy = JUMP_VEL * 0.86;
        playSfx('jump', h);
      }
    } else {
      h.wantStairUp = !!inp.up;
      h.wantStairDown = !!inp.crouch;

      // Branching Stair Engagement:
      // - Holding W at the foot of stairs engages climbing UP cleanly (without bouncing!)
      // - Holding S at the top entrance of stairs engages walking DOWN cleanly (so you don't stay stuck on the flat landing!)
      let enteredStairViaUp = false;
      if (h.onGround && !h.activeStair && h.swordSpinTimer <= 0 && !h.spearUltAiming) {
        if (inp.up) {
          const stUp = findBranchStairToEnter(h, state.activeMapId, 'up');
          if (stUp) {
            h.activeStair = stUp;
            // Nudge 8px up the stair direction so hero immediately steps smoothly onto the ramp!
            const upDir = stUp.y1 < stUp.y2 ? -1 : 1;
            h.x += upDir * 8;
            enteredStairViaUp = true;
          }
        } else if (inp.crouch) {
          const stDown = findBranchStairToEnter(h, state.activeMapId, 'down');
          if (stDown) {
            h.activeStair = stDown;
            const downDir = stDown.y1 < stDown.y2 ? 1 : -1;
            h.x += downDir * 10;
            h.y += 6;
          }
        }
      }

      // Double-tap S: Jump/Drop cleanly down through elevated platform/roof OR off a rideable dragon onto the tier below!
      if (inp.dropTap && h.onGround && !h.onLadder && h.katanaUltWindup <= 0 && canDropThrough(h, map)) {
        const wasRiding = !!h.ridingDragonId;
        h.dropIgnoreY = h.y + (wasRiding ? 12 : 42);
        h.fallPastWind = !wasRiding;
        h.dropThroughTimer = wasRiding ? 0.24 : 0.34;
        h.activeStair = null;
        h.ridingDragonId = null;
        h.crouching = false;
        if (!inp.moveL && !inp.moveR) h.vx = 0;
        h.y += wasRiding ? 6 : 10;
        h.vy = Math.max(h.vy, 175);
        h.onGround = false;
        playSfx('jump', h);
        spawnParticles(h.x, h.y - 6, 5, '#cbd5e1', 70, 2.8, 120);
      }

      const forcedCrouch = h.onGround && hasLowCeilingAbove(h, state.activeMapId);
      h.crouching = forcedCrouch || (!!inp.crouch && h.onGround && !h.activeStair && h.swordSpinTimer <= 0 && h.katanaUltWindup <= 0);
      const spearBoost = (h.cls === 'vanguard' && wId === 'spear' && h.qEmpowerTimer > 0) ? 1.38 : 1.0;
      const assBoost = (h.cls === 'assassin' ? ((h.assassinKillSpeedTimer > 0 ? 1.25 : 1.0) * (h.smokeSpeedTimer > 0 ? 1.28 : 1.0)) : 1.0);
      const classWalk = h.cls === 'assassin' ? profile.assassin : profile.walk;
      const stanceMult = h.katanaUltWindup > 0 ? 0.12 : (h.katanaCounterTimer > 0 ? 0.55 : 1.0);
      const baseSpd = (h.swordSpinTimer > 0 ? 295 : (h.crouching ? 112 : ((h.blocking || h.spearUltAiming) ? 132 : classWalk))) * spearBoost * assBoost * stanceMult;
      const slowMult = h.slow > 0 ? 0.58 : (h.smokeBlinded ? 0.75 : 1.0);
      const spd = baseSpd * slowMult;
      if (inp.moveL) h.vx = -spd;
      else if (inp.moveR) h.vx = spd;
      else if (h.activeStair && (inp.up || inp.crouch)) {
        // Pure W walks smoothly UP the stairs; pure S walks smoothly DOWN the stairs!
        const upDir = h.activeStair.y1 < h.activeStair.y2 ? -1 : 1;
        h.vx = (inp.up ? upDir : -upDir) * (spd * 0.86);
      } else h.vx *= Math.pow(0.0008, dt);

      if (h.onGround) h.airJumpsLeft = 1;

      if ((inp.spaceJump || (inp.up && !enteredStairViaUp && !h.activeStair)) && h.onGround && !forcedCrouch && h.katanaUltWindup <= 0) {
        h.activeStair = null;
        h.vy = JUMP_VEL;
        h.onGround = false;
        h.squashX = 0.86; h.squashY = 1.14;
        playSfx('jump', h);
        spawnParticles(h.x, h.y, 5, '#cbd5e1', 75, 3, 180);
      } else if (h.cls === 'assassin' && !h.onGround && !h.onLadder && inp.jumpTap && h.airJumpsLeft > 0 && h.katanaUltWindup <= 0) {
        // v9 ASSASSIN PASSIVE: Mid-Air Double Jump (costs 15 TL!)
        const infR = isPracticeInfiniteRes(h);
        if (infR || h.res >= 15) {
          if (!infR) h.res -= 15;
          h.airJumpsLeft = 0;
          h.vy = JUMP_VEL * 0.94;
          h.squashX = 0.84; h.squashY = 1.16;
          playSfx('double_jump', h);
          const dCol = h.team === 'blue' ? '#38bdf8' : '#fb7185';
          addShockwave({ x: h.x, y: h.y - 4, r: 8, maxR: 46, flat: true, color: dCol, life: 0.22, maxLife: 0.22 });
          spawnParticles(h.x, h.y, 10, dCol, 130, 3.4, 90);
        }
      }
    }

    // Weapons firing (allowed even while clinging on ladders!)
    if (h.cls === 'archer' && wId === 'longbow') {
      if (inp.attack && !h.chargingBow && h.longReload <= 0) {
        if (isPracticeInfiniteRes(h) || h.res >= 2) {
          if (!isPracticeInfiniteRes(h)) h.res -= 2;
          h.bowStaminaSpent = 2; h.bowCharge = 0; h.chargingBow = true;
        }
      }
      if (h.chargingBow) {
        const prevC = h.bowCharge;
        h.bowCharge = Math.min(1.0, h.bowCharge + dt * 1.08);
        if (!isPracticeInfiniteRes(h)) {
          const targetSpent = 2 + h.bowCharge * 8;
          const delta = targetSpent - h.bowStaminaSpent;
          if (delta > 0) {
            if (h.res >= delta) { h.res -= delta; h.bowStaminaSpent = targetSpent; }
            else h.bowCharge = prevC;
          }
        }
      }
      if (inp.bowRelease && h.chargingBow) triggerAttack(h);
    } else if (!h.spearUltAiming && h.swordSpinTimer <= 0) {
      if (inp.tapAttack || (inp.attack && h.cls === 'archer' && wId === 'shortbow')) triggerAttack(h);
    }
  }

  if (inp.q) {
    triggerSkillQ(h, {
      dx: (inp.moveR ? 1 : 0) - (inp.moveL ? 1 : 0),
      dy: (inp.crouch ? 1 : 0) - ((inp.up || inp.spaceJump) ? 1 : 0),
    }, inp.mouseWx, inp.mouseWy);
  }
  if (inp.r && !(h.cls === 'vanguard' && wId === 'spear')) {
    triggerUltR(h, inp.mouseWx, inp.mouseWy);
  }
  if (inp.f && h.cls === 'archer') {
    if (wId === 'crossbow' && h.xbowAmmo < 4 && h.xbowReload <= 0) h.xbowReload = 3.0;
    if (wId === 'shortbow' && h.shortAmmo < 8 && h.shortReload <= 0) h.shortReload = 3.0;
    if (wId === 'longbow' && h.longAmmo < 1 && h.longReload <= 0) h.longReload = 1.0;
  }
}

export function buildLocalInput(h) {
  const sy = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
  return {
    moveL: !!(state.keys['KeyA'] || state.keys['ArrowLeft']),
    moveR: !!(state.keys['KeyD'] || state.keys['ArrowRight']),
    up: !!(state.keys['KeyW'] || state.keys['ArrowUp']),
    spaceJump: !!state.keys['Space'],
    crouch: !!(state.keys['KeyS'] || state.keys['ArrowDown']),
    attack: state.mouse.down,
    tapAttack: state.pendingActions.tapAttack,
    bowRelease: state.pendingActions.bowRelease,
    block: state.mouse.rightDown,
    weaponIdx: state.desiredWeaponIdx !== null ? state.desiredWeaponIdx : h.weaponIdx,
    aimAngle: Math.atan2(state.mouse.wy - sy, state.mouse.wx - h.x),
    mouseWx: state.mouse.wx,
    mouseWy: state.mouse.wy,
    q: state.pendingActions.q,
    r: state.pendingActions.r,
    rHeld: !!state.keys['KeyR'],
    rRelease: state.pendingActions.rRelease,
    f: state.pendingActions.f,
    jumpTap: state.pendingActions.jumpTap,
    dropTap: state.pendingActions.dropTap,
  };
}

// Per-Hero Tick (on Host / Local)
export function updateHero(h, dt, updateBotAI) {
  const map = getMap(state.activeMapId);
  if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
  if (h.healFlash > 0) h.healFlash = Math.max(0, h.healFlash - dt);
  if (h.cdQ > 0) h.cdQ = Math.max(0, h.cdQ - dt);
  if (h.cdR > 0) h.cdR = Math.max(0, h.cdR - dt);
  if (h.cdStealth > 0) h.cdStealth = Math.max(0, h.cdStealth - dt);
  if (h.attackCd > 0) h.attackCd = Math.max(0, h.attackCd - dt);
  if (h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - dt);
  if (h.killBoostTimer > 0) h.killBoostTimer = Math.max(0, h.killBoostTimer - dt);
  if (h.ultFloatTimer > 0) h.ultFloatTimer = Math.max(0, h.ultFloatTimer - dt);
  if (h.clericUltVfxTimer > 0) h.clericUltVfxTimer = Math.max(0, h.clericUltVfxTimer - dt);
  if (h.mageUltCastTimer > 0) {
    if (h.downed || h.stun > 0 || h.freeze > 0) {
      h.mageUltCastTimer = 0; h.mageUltCastWeapon = ''; h.ultFloatTimer = 0;
    } else {
      h.mageUltCastTimer -= dt;
      if (Math.random() < 0.45) {
        const chCol = h.mageUltCastWeapon === 'staff_ice' ? '#7dd3fc' : (h.mageUltCastWeapon === 'staff_lightning' ? '#c4b5fd' : '#fb923c');
        spawnParticles(h.x + (Math.random() - 0.5) * 44, h.y - 44 - Math.random() * 24, 1, chCol, 55, 2.8, -110);
      }
      if (h.mageUltCastTimer <= 0) {
        h.mageUltCastTimer = 0;
        const wId = h.mageUltCastWeapon || CLASSES.mage.weapons[h.weaponIdx].id;
        const center = clamp(h.mageUltCastX || h.x, 240, WORLD_W - 240);
        const aimWy = h.mageUltCastY || h.y;
        const halfSpan = CLASSES.mage.ultWidth * 0.5;
        h.mageUltCastWeapon = '';
        playCast(h, 'R');
        if (wId === 'staff_fire') {
          for (let i = 0; i < 8; i++) {
            const delay = i * 0.14;
            const tx = center - halfSpan + (i + 0.5) * (CLASSES.mage.ultWidth / 8) + (Math.random() - 0.5) * 24;
            state.projectiles.push({
              kind: 'meteor', team: h.team, owner: h,
              x: tx - 110, y: -40 - delay * 480,
              vx: 120, vy: 760, r: 17, color: '#f97316',
              life: 4.0, blocksOnTerrain: false, fromAbove: true, hitIds: new Set(),
            });
          }
        } else if (wId === 'staff_ice') {
          const cloudY = Math.max(120, Math.min(aimWy - 310, 320));
          state.blizzardZones.push({
            team: h.team, owner: h, x: center, halfW: halfSpan,
            cloudY,
            life: 3.6, maxLife: 3.6, tick: 0.08,
            flakes: Array.from({ length: 72 }, () => ({
              ox: (Math.random() - 0.5) * CLASSES.mage.ultWidth,
              y: cloudY + Math.random() * (map.groundY - cloudY),
              sp: 310 + Math.random() * 240,
              sz: 4.0 + Math.random() * 4.5,
              rot: Math.random() * Math.PI * 2,
            })),
          });
        } else if (wId === 'staff_lightning') {
          const count = 5;
          const gid = Date.now() + h.id * 31;
          for (let i = 0; i < count; i++) {
            const bx = center - halfSpan + (i + 0.5) * (CLASSES.mage.ultWidth / count) + (Math.random() - 0.5) * 30;
            state.thunderStrikes.push({
              team: h.team, owner: h,
              x: clamp(bx, 110, WORLD_W - 110),
              cloudY: Math.max(110, Math.min(aimWy - 330, 290)),
              cloudW: 560,
              groupId: gid,
              delay: 0.14 + i * 0.13,
              warnDuration: 0.24,
              flashLife: 0,
              struck: false,
              dmg: 64,
              chainDmg: 34,
              hitRadius: 78,
            });
          }
        }
      }
    }
  }
  if (h.qEmpowerTimer > 0) h.qEmpowerTimer = Math.max(0, h.qEmpowerTimer - dt);
  if (h.spearThrowAnim > 0) h.spearThrowAnim = Math.max(0, h.spearThrowAnim - dt);
  if (h.hammerThrowAnim > 0) h.hammerThrowAnim = Math.max(0, h.hammerThrowAnim - dt);
  if (h.bookSnapAnim > 0) h.bookSnapAnim = Math.max(0, h.bookSnapAnim - dt);
  if (h.summonGlowAnim > 0) h.summonGlowAnim = Math.max(0, h.summonGlowAnim - dt);
  if (h.katanaCounterStrikeAnim > 0) h.katanaCounterStrikeAnim = Math.max(0, h.katanaCounterStrikeAnim - dt);
  if (h.shurikenUltAnim > 0) h.shurikenUltAnim = Math.max(0, h.shurikenUltAnim - dt);
  if (h.assassinKillSpeedTimer > 0) h.assassinKillSpeedTimer = Math.max(0, h.assassinKillSpeedTimer - dt);
  if (h.smokeSpeedTimer > 0) h.smokeSpeedTimer = Math.max(0, h.smokeSpeedTimer - dt);
  if (h.smokeRevealTimer > 0) h.smokeRevealTimer = Math.max(0, h.smokeRevealTimer - dt);
  if (h.katanaCounterTimer > 0) h.katanaCounterTimer = Math.max(0, h.katanaCounterTimer - dt);
  if (h.summonRecastCd > 0) h.summonRecastCd = Math.max(0, h.summonRecastCd - dt);
  if (h.commandMark > 0) h.commandMark = Math.max(0, h.commandMark - dt);
  if (h.dropThroughTimer > 0) h.dropThroughTimer = Math.max(0, h.dropThroughTimer - dt);
  if (h.onLadder) h.airJumpsLeft = 1;

  // v9 Assassin Dual Daggers: Automatic 2nd rapid strike!
  if (h.daggerHit2Timer > 0 && !h.downed) {
    h.daggerHit2Timer = Math.max(0, h.daggerHit2Timer - dt);
    if (h.daggerHit2Timer <= 0 && h.stun <= 0 && h.freeze <= 0) {
      const sy = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const col = h.team === 'blue' ? '#7dd3fc' : '#fca5a5';
      h.attackAnim = 0.22; h.attackAnimMax = 0.22;
      playSfx('dagger', h);
      addShockwave({ x: h.x + h.facing * 38 * profile.reach, y: sy, r: 8, maxR: 50, color: col, life: 0.14, maxLife: 0.14 });
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.abs(en.x - (h.x + h.facing * 36 * profile.reach)) < 58 * profile.reach && Math.abs(en.y - h.y) < 62 * profile.reach) {
          if (!hitTerrainSegment(h.x, sy, en.x, en.y - 36 * profile.scale, state.activeMapId)) {
            applyDamage(en, h, 22, { knockX: h.facing * 75, color: col });
          }
        }
      });
      hitSummonsInRadius(h.team, h, h.x + h.facing * 36 * profile.reach, sy, 62 * profile.reach, 24, h.facing * 75);
    }
  }

  // v10 Assassin Katana R Windup (0.50s) -> 460px WALL-PIERCING Flash Dash + 0.45s Delayed 3 Spatial Slashes (72 ST + <5% Execute -30% CD R)!
  if (h.katanaUltWindup > 0 && !h.downed) {
    h.katanaUltWindup = Math.max(0, h.katanaUltWindup - dt);
    if (h.katanaUltWindup <= 0 && h.stun <= 0 && h.freeze <= 0) {
      const startX = h.x, startY = h.y;
      const minX = map.bounds ? map.bounds.minX + 14 : 60;
      const maxX = map.bounds ? map.bounds.maxX - 14 : WORLD_W - 60;
      const wantX = clamp(startX + Math.cos(h.katanaUltAngle) * 460, minX, maxX);
      const wantY = clamp(startY + Math.sin(h.katanaUltAngle) * 460, 140, map.groundY - 4);
      const heroH = h.crouching ? HERO_CROUCH_H : HERO_STAND_H;
      // Pierces straight through walls, floors & roofs; ejects final resting point cleanly out of solid roof attics!
      const safeEnd = ejectFromSolidSlabs(wantX, wantY, heroH, state.activeMapId);

      // Leave razor-sharp shadow trail along the 460px dash
      const col = h.team === 'blue' ? '#38bdf8' : '#f43f5e';
      for (let k = 0; k < 4; k++) {
        const f = k / 4;
        h.afterimages.push({ x: startX + (safeEnd.x - startX) * f, y: startY + (safeEnd.y - startY) * f, color: col, life: 0.42, maxLife: 0.42 });
      }
      h.x = safeEnd.x; h.y = safeEnd.y;
      h.vx = Math.cos(h.katanaUltAngle) * 140;
      h.vy = Math.min(0, Math.sin(h.katanaUltAngle) * 120);
      h.attackAnim = 0.34; h.attackAnimMax = 0.34;
      playSfx('katana_ult', h);
      if (h === state.myHero) state.screenShake = Math.max(state.screenShake, 9);

      const y1 = startY - 34 * profile.scale, y2 = safeEnd.y - 34 * profile.scale;
      addLightningArc([{ x: startX, y: y1 }, { x: safeEnd.x, y: y2 }], col, '#ffffff', 11);

      // Pass-through dash damage (34 ST piercing shield!)
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && en.spawnPrepTimer <= 0 && pointToSegmentDist(en.x, en.y - 34 * profile.scale, startX, y1, safeEnd.x, y2) <= 58) {
          applyDamage(en, h, 34, { pierceShield: true, noBackstab: true, color: col });
        }
      });
      state.summons.forEach(s => {
        if (s.team !== h.team && s.hp > 0 && pointToSegmentDist(s.x, s.y - 24, startX, y1, safeEnd.x, y2) <= 62) {
          damageSummon(s, h, 38, getSummonApi());
        }
      });

      // Schedule 0.45s delayed 3-slash dimensional explosion along the exact dash vector!
      state.katanaRifts.push({
        team: h.team, ownerId: h.id, x1: startX, y1, x2: safeEnd.x, y2,
        delay: 0.45, burstLife: 0.42, detonated: false,
      });
    }
  }

  // Vanguard Hammer R golden comet trail while piercing through terrain!
  if (h.leapActive && Math.random() < 0.75) {
    h.afterimages.push({ x: h.x, y: h.y, color: '#fbbf24', life: 0.22, maxLife: 0.22 });
    spawnParticles(h.x, h.y - 30, 2, '#fde047', 120, 3.6, 20);
  }

  // Sword Q short thrust dash hit detection
  if (h.swordDashTimer > 0) {
    h.swordDashTimer = Math.max(0, h.swordDashTimer - dt);
    h.vx = h.swordDashDir * 1120;
    if (Math.random() < 0.7) spawnParticles(h.x, h.y - 34 * profile.scale, 2, '#7dd3fc', 95, 3.2, 20);
    state.heroes.forEach(en => {
      if (en.team !== h.team && !en.downed && h.swordDashHitIds && !h.swordDashHitIds.has(en.id)) {
        if (Math.abs(en.x - h.x) < 62 && Math.abs(en.y - h.y) < 64) {
          h.swordDashHitIds.add(en.id);
          applyDamage(en, h, 56, { knockX: h.swordDashDir * 175, color: '#7dd3fc' });
        }
      }
    });
    if (h.swordDashTimer <= 0) h.vx *= 0.25;
  }

  // v8 Vanguard Sword R: COMPACT HORIZONTAL WHIRLWIND (Only affects left & right sides cleanly — |dx|<=116, |dy|<=46!)
  if (h.swordSpinTimer > 0) {
    h.swordSpinTimer = Math.max(0, h.swordSpinTimer - dt);
    h.swordSpinElapsed += dt;
    h.swordSpinTick -= dt;
    if (h.swordSpinTick <= 0 && !h.downed) {
      h.swordSpinTick = 0.35;
      const prog = clamp(h.swordSpinElapsed / 3.0, 0, 1);
      const tickDmg = Math.round(18 + prog * 38);
      playSfx('sword', h);
      addShockwave({ x: h.x, y: h.y - 32 * profile.scale, r: 26, maxR: 116, flat: true, color: prog > 0.6 ? '#fde047' : '#38bdf8', life: 0.22, maxLife: 0.22 });
      spawnParticles(h.x, h.y - 32 * profile.scale, 8, prog > 0.6 ? '#fde047' : '#7dd3fc', 160, 3.5, 20);
      state.heroes.forEach(en => {
        // Horizontal-only side whirlwind hitbox (does NOT hit floors far above/below!)
        if (en.team !== h.team && !en.downed && Math.abs(en.x - h.x) <= 116 && Math.abs(en.y - h.y) <= 46) {
          const dir = en.x >= h.x ? 1 : -1;
          applyDamage(en, h, tickDmg, { knockX: dir * 55, color: prog > 0.6 ? '#fde047' : '#38bdf8' });
        }
      });
      hitSummonsInRadius(h.team, h, h.x, h.y - 32 * profile.scale, 118, tickDmg);
    }
  }

  if (h.multiKillTimer > 0) {
    h.multiKillTimer = Math.max(0, h.multiKillTimer - dt);
    if (h.multiKillTimer <= 0) h.multiKillCount = 0;
  }

  if (h.spawnPrepTimer > 0) {
    h.spawnPrepTimer = Math.max(0, h.spawnPrepTimer - dt);
    if (h.spawnPrepTimer <= 0 && state.playMode === '3v3') {
      h.weaponLocked = true;
      if (h === state.myHero && state.uiHooks.onRebuildHud) state.uiHooks.onRebuildHud();
    }
  }

  if (h.stun > 0) h.stun = Math.max(0, h.stun - dt);
  if (h.freeze > 0) h.freeze = Math.max(0, h.freeze - dt);
  if (h.slow > 0) h.slow = Math.max(0, h.slow - dt);
  if (h.marked > 0) h.marked = Math.max(0, h.marked - dt);
  if (h.antiHeal > 0) h.antiHeal = Math.max(0, h.antiHeal - dt);

  if (h.burn > 0) {
    h.burn = Math.max(0, h.burn - dt);
    h.burnTick -= dt;
    if (h.burnTick <= 0 && !h.downed) {
      h.burnTick = 0.6;
      applyDamage(h, h.burnSource, 10, { color: '#fb923c' });
      spawnParticles(h.x, h.y - 36 * profile.scale, 4, '#f97316', 50, 3, -70);
    }
  }
  if (h.poison > 0) {
    h.poison = Math.max(0, h.poison - dt);
    h.poisonTick -= dt;
    if (h.poisonTick <= 0 && !h.downed) {
      h.poisonTick = 0.65;
      applyDamage(h, h.poisonSource, 11, { color: '#c084fc', noBackstab: true });
      spawnParticles(h.x, h.y - 38, 3, '#a855f7', 42, 2.8, -55);
    }
  }
  if (h.bleed > 0) {
    h.bleed = Math.max(0, h.bleed - dt);
    h.bleedTick -= dt;
    if (h.bleedTick <= 0 && !h.downed) {
      h.bleedTick = 0.62;
      applyDamage(h, h.bleedSource, 7, { color: '#fb7185', noBackstab: true });
      spawnParticles(h.x, h.y - 34 * profile.scale, 3, '#f43f5e', 45, 2.8, 120);
    }
  }

  // v10 Summoner Necronomicon R: Escalating Soul Curse DoT (8 -> 24 dmg/tick over 5.5s -> revives victim as 5s AI Bot!)
  if (h.soulCurseTimer > 0 && !h.downed) {
    h.soulCurseTimer = Math.max(0, h.soulCurseTimer - dt);
    h.soulCurseElapsed = (h.soulCurseElapsed || 0) + dt;
    h.soulCurseTick -= dt;
    if (Math.random() < 0.35) {
      spawnParticles(h.x + (Math.random() - 0.5) * 20, h.y - 34 * profile.scale, 1, h.soulCurseTeam === 'blue' ? '#38bdf8' : '#c084fc', 38, 3.0, -75);
    }
    if (h.soulCurseTick <= 0) {
      h.soulCurseTick = 0.55;
      const prog = clamp(h.soulCurseElapsed / 5.5, 0, 1);
      const tickDmg = Math.round(8 + prog * 16);
      const src = state.heroes.find(x => x.id === h.soulCurseOwnerId) || null;
      applyDamage(h, src, tickDmg, { pierceShield: true, noBackstab: true, color: '#c084fc' });
    }
  }

  // v10 Resurrected Undead Clone AI Bot (5.0s lifespan -> dissolves into necrotic mist!)
  if (h.isUndeadClone) {
    h.undeadLife -= dt;
    if (h.undeadLife <= 0 || h.downed) {
      h.downed = true;
      h.undeadLife = 0;
      spawnParticles(h.x, h.y - 32 * profile.scale, 16, h.team === 'blue' ? '#38bdf8' : '#c084fc', 150, 4.0, -70);
      return;
    }
  }

  if (h.downed) {
    if (!h.hazardDead) {
      h.vx *= 0.85;
      h.vy += 1380 * dt;
      h.y = Math.min(map.groundY, h.y + h.vy * dt);
    }
    h.downedTimer -= dt;
    if (h.downedTimer <= 0 && !state.matchOver) {
      const def = CLASSES[h.cls];
      const sp = h.team === 'blue' ? map.spawnBlue : map.spawnRed;
      h.downed = false; h.hazardDead = false; h.onLadder = false; h.activeStair = null;
      // Preserve Cleric's permanent +20 maxHp per kill bonus across respawns!
      h.maxHp = def.maxHp + (h.cls === 'cleric' ? (h.bonusMaxHp || 0) : 0);
      h.hp = h.maxHp;
      h.maxRes = def.maxRes; h.res = def.maxRes;
      h.x = sp.xMin + Math.random() * (sp.xMax - sp.xMin);
      h.fallPastWind = false; h.dropThroughTimer = 0;
      h.y = sp.y; h.vx = 0; h.vy = 0;
      h.stun = 0; h.freeze = 0; h.slow = 0; h.burn = 0; h.poison = 0; h.bleed = 0; h.antiHeal = 0; h.marked = 0; h.commandMark = 0;
      h.qEmpowerTimer = 0; h.swordSpinTimer = 0; h.spearUltAiming = false; h.spearUltCharge = 0; h.hammerAway = false;
      h.mageUltCastTimer = 0; h.mageUltCastWeapon = ''; h.clericUltVfxTimer = 0;
      h.airJumpsLeft = 1; h.inSmokeInvis = false; h.smokeBlinded = false; h.smokeRevealTimer = 0; h.smokeSpeedTimer = 0;
      h.katanaCounterTimer = 0; h.katanaUltWindup = 0; h.daggerHit2Timer = 0; h.katanaCombo = 0; h.shurikenRecallReady = false; h.summonRecastCd = 0;
      h.longAmmo = 1; h.longReload = 0; h.xbowAmmo = 4; h.xbowReload = 0; h.shortAmmo = 8; h.shortReload = 0;
      h.damageLog = {}; h.lastDamagedBy = null;
      if (state.playMode === '3v3') {
        h.spawnPrepTimer = SPAWN_PREP_TIME;
        h.weaponLocked = false;
        h.aiPickedSpawnWeapon = false;
        if (h === state.myHero && state.uiHooks.onRebuildHud) state.uiHooks.onRebuildHud();
      }
      addText(h.x, h.y - 80, 'HỒI SINH', '#38bdf8', 13.5);
    }
    return;
  }

  if (h.cls === 'archer') {
    if (h.longReload > 0) { h.longReload = Math.max(0, h.longReload - dt); if (h.longReload <= 0) h.longAmmo = h.longMax; }
    if (h.xbowReload > 0) { h.xbowReload = Math.max(0, h.xbowReload - dt); if (h.xbowReload <= 0) h.xbowAmmo = h.xbowMax; }
    if (h.shortReload > 0) { h.shortReload = Math.max(0, h.shortReload - dt); if (h.shortReload <= 0) h.shortAmmo = h.shortMax; }
  }

  h.afterimages.forEach(a => a.life -= dt);
  h.afterimages = h.afterimages.filter(a => a.life > 0);
  h.squashX += (1 - h.squashX) * Math.min(1, dt * 12);
  h.squashY += (1 - h.squashY) * Math.min(1, dt * 12);

  if (h === state.myHero) {
    const localInp = buildLocalInput(h);
    applyPlayerControl(h, localInp, dt);
    state.pendingActions = { q: false, r: false, rRelease: false, f: false, tapAttack: false, bowRelease: false, jumpTap: false, dropTap: false };
  } else if (!h.isBot && h.clientId) {
    const rInp = state.remoteInputs.get(h.clientId);
    if (rInp) {
      applyPlayerControl(h, rInp, dt);
      rInp.q = false; rInp.r = false; rInp.rRelease = false; rInp.f = false;
      rInp.tapAttack = false; rInp.bowRelease = false; rInp.jumpTap = false; rInp.dropTap = false;
    }
  } else {
    updateBotAI(h, dt);
  }

  if (h.rollTimer > 0) {
    const prevRoll = h.rollTimer;
    h.rollTimer = Math.max(0, h.rollTimer - dt);
    if (Math.floor(prevRoll / 0.07) !== Math.floor(h.rollTimer / 0.07) && h.rollTimer > 0) {
      h.afterimages.push({ x: h.x, y: h.y, color: '#2dd4bf', life: 0.20, maxLife: 0.20 });
    }
    if (h.rollTimer <= 0 && h.onGround) {
      spawnParticles(h.x, h.y - 4, 7, '#d1fae5', 95, 2.8, -25);
    }
  }

  const def = CLASSES[h.cls];
  if (isPracticeInfiniteRes(h)) {
    h.res = h.maxRes;
  } else if (def.resType === 'stamina') {
    const isStill = Math.abs(h.vx) < 18 && h.onGround;
    const baseRate = (isStill || h.crouching || h.killBoostTimer > 0) ? 5 : 2;
    const rate = h.cls === 'assassin' ? baseRate * 1.25 : baseRate; // Assassin +25% faster Stamina regen!
    if (!h.chargingBow) h.res = Math.min(h.maxRes, h.res + rate * dt);
  } else {
    const mpRate = h.cls === 'summoner' ? 7.5 : (h.cls === 'mage' ? 6.5 : 7.0);
    h.res = Math.min(h.maxRes, h.res + mpRate * dt);
  }
  if (isPracticeNoCd(h)) { h.cdQ = 0; h.cdR = 0; h.cdStealth = 0; }

  // v8 Archer Passive: Crouch still 1.0s -> Vô Hình!
  if (h.cls === 'archer') {
    const waitSec = CLASSES.archer.stealthWaitSec;
    if (h.marked > 0 || h.cdStealth > 0 || !h.crouching || !h.onGround || h.spawnPrepTimer > 0) {
      h.crouchStillTimer = 0;
      h.stealthMode = 'none';
      h.stealthLevel = Math.max(0, h.stealthLevel - dt * 4);
    } else {
      const isMovingCrouch = Math.abs(h.vx) >= 18;
      if (!isMovingCrouch) {
        if (h.stealthMode !== 'invisible') {
          h.crouchStillTimer += dt;
          if (h.crouchStillTimer >= waitSec) {
            h.stealthMode = 'invisible';
            h.stealthLevel = 1.0;
          } else if (h.stealthMode === 'stealth') {
            h.stealthLevel = 0.72;
          }
        } else {
          h.stealthLevel = 1.0;
        }
      } else {
        if (h.stealthMode === 'invisible' || h.stealthMode === 'stealth') {
          h.stealthMode = 'stealth';
          h.stealthLevel = 0.72;
          h.crouchStillTimer = 0;
        } else {
          h.crouchStillTimer = 0;
          h.stealthLevel = Math.max(0, h.stealthLevel - dt * 4);
        }
      }
    }
  }

  stepHeroPhysics(
    h, dt, state.activeMapId, state.heroes,
    triggerVanguardSlam,
    (jp) => {
      playSfx('jumppad', h);
      spawnParticles(jp.x, jp.y - 6, 10, '#38bdf8', 145, 3.8, -120);
    },
    triggerHazardDeath
  );
}

// Update World Combat Systems
function updateEruption(map, dt) {
  state.mapHazardTimer -= dt;
  if (state.mapHazardTimer <= 0 && !state.eruption) {
    state.eruption = startEruption(map, state.time);
    state.mapHazardTimer = 7 + Math.random() * 4;
    playSfx('fireball', VENT);
    spawnParticles(VENT.x, VENT.y, 18, '#ff9326', 180, 4, -150);
  }
  const e = state.eruption;
  if (!e) return;
  const age = state.time - e.start - FLIGHT;
  if (age >= FIRE_TIME) {
    state.eruption = null;
    return;
  }
  const ball = age < 0 ? meteorAt(e, state.time) : null;
  const impact = !ball && !e.landed;
  if (impact) {
    e.landed = true;
    playSfx('explode', e);
    addShockwave({ x: e.x, y: e.y, r: 10, maxR: FIRE_RADIUS, color: '#ff8b29', life: .3, maxLife: .3 });
    spawnParticles(e.x, e.y - 12, 22, '#ffb436', 195, 4, -70);
  }
  for (const h of state.heroes) {
    if (h.downed || h.spawnPrepTimer > 0 || isRollingDodging(h)) continue;
    const contact = eruptionContact(h, e, ball, impact);
    if (!contact) continue;
    if (h.burn <= 0) h.burnTick = .45;
    if (h.burn < 1.8) {
      h.burn = 1.8;
      h.burnSource = null;
    }
    if (contact === 'hit') applyDamage(h, null, 32, { color: '#fb923c', statusTag: 'THIÊU ĐỐT' });
  }
}

export function updateCombatSystems(dt) {
  const map = getMap(state.activeMapId);

  if (!state.matchOver) {
    if (map.id === 'altus') updateEruption(map, dt);
    playTrapCues(map, state.time, dt, playSfx);
    updateMapTraps(map, state.time, state.heroes, applyDamage);
  }

  // Clean up expired or slain Resurrected Undead AI Clones
  state.heroes = state.heroes.filter(h => !h.isUndeadClone || (!h.downed && h.undeadLife > 0));

  // v10 MAGE Q: Arcane Blink Clones -> Detonate after 1.0s!
  for (let i = state.mageClones.length - 1; i >= 0; i--) {
    const mc = state.mageClones[i];
    mc.life -= dt;
    if (mc.life <= 0) {
      const owner = state.heroes.find(h => h.id === mc.ownerId) || null;
      const col = mc.team === 'blue' ? '#38bdf8' : '#c084fc';
      playSfx('explode');
      addShockwave({ x: mc.x, y: mc.y - 30, r: 14, maxR: 125, color: col, life: 0.34, maxLife: 0.34 });
      spawnParticles(mc.x, mc.y - 30, 22, col, 210, 4.6, 80);
      // v11 Mage Q Clone: Reduced balanced explosion damage (30 dmg heroes / 34 dmg summons!)
      state.heroes.forEach(en => {
        if (en.team !== mc.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - mc.x, (en.y - 34 * profile.scale) - (mc.y - 30)) <= 128) {
          applyDamage(en, owner, 30, { knockX: Math.sign(en.x - mc.x || 1) * 125, color: col });
        }
      });
      hitSummonsInRadius(mc.team, owner, mc.x, mc.y - 30, 128, 34, 0, -90);
      state.mageClones.splice(i, 1);
    }
  }

  // Health Pickups (+50 HP)
  state.healthPickups.forEach(pk => {
    if (!pk.active) {
      pk.respawnTimer -= dt;
      if (pk.respawnTimer <= 0) {
        const fresh = spawnPickupOnSide(pk.side, state.activeMapId, state.healthPickups);
        pk.x = fresh.x; pk.y = fresh.y; pk.active = true;
        spawnParticles(pk.x, pk.y, 10, '#34d399', 100, 3.6, -60);
      }
      return;
    }
    for (const h of state.heroes) {
      if (h.downed || h.spawnPrepTimer > 0 || h.hp >= h.maxHp) continue;
      if (Math.hypot(h.x - pk.x, (h.y - 34 * profile.scale) - pk.y) < 38) {
        pk.active = false;
        pk.respawnTimer = map.id === 'erdtree' ? 4.5 : 9;
        playSfx('pickup');
        applyHeal(h, PICKUP_HEAL_AMOUNT);
        spawnParticles(pk.x, pk.y, 14, '#fde047', 150, 4, -80);
        break;
      }
    }
  });

  // v8 Dropped Vanguard Q Hammers on Ground -> Pick up to Cut Q Cooldown in HALF!
  for (let i = state.droppedHammers.length - 1; i >= 0; i--) {
    const dh = state.droppedHammers[i];
    dh.life -= dt;
    const owner = state.heroes.find(h => h.id === dh.ownerId);
    if (!owner || owner.downed || dh.life <= 0) {
      if (owner) owner.hammerAway = false;
      state.droppedHammers.splice(i, 1);
      continue;
    }
    if (Math.hypot(owner.x - dh.x, owner.y - dh.y) <= 46) {
      owner.hammerAway = false;
      owner.cdQ = owner.cdQ * 0.5; // Cut remaining Q cooldown by 50%!
      playSfx('pickup');
      addShockwave({ x: dh.x, y: dh.y - 12, r: 10, maxR: 58, color: '#fde047', life: 0.24, maxLife: 0.24 });
      spawnParticles(dh.x, dh.y - 12, 14, '#fde047', 150, 3.8, -60);
      state.droppedHammers.splice(i, 1);
    }
  }

  // v9 ASSASSIN Q: SMOKE ZONES (170px radius, 3.0s — Friendly Assassin Invisible inside until attack; Enemy blurred vision + 25% slow!)
  state.heroes.forEach(h => {
    h.inSmokeInvis = false;
    h.smokeBlinded = false;
  });
  for (let i = state.smokeZones.length - 1; i >= 0; i--) {
    const sz = state.smokeZones[i];
    sz.life -= dt;
    if (sz.life <= 0) { state.smokeZones.splice(i, 1); continue; }
    state.heroes.forEach(h => {
      if (h.downed) return;
      if (Math.hypot(h.x - sz.x, (h.y - 32 * profile.scale) - sz.y) <= sz.r) {
        if (h.team === sz.team && h.cls === 'assassin' && h.smokeRevealTimer <= 0 && h.marked <= 0) {
          h.inSmokeInvis = true;
        } else if (h.team !== sz.team && h.spawnPrepTimer <= 0 && !isRollingDodging(h)) {
          // Enemies stepping into smoke have blurred vision & 25% slow (unless the Assassin was marked by Archer!)
          const ownerMarked = state.heroes.some(a => a.id === sz.ownerId && a.marked > 0);
          if (!ownerMarked) h.smokeBlinded = true;
        }
      }
    });
  }

  // v9 ASSASSIN KATANA R: DELAYED 0.45s 3-SLASH DIMENSIONAL RIFTS + <5% HP INSTANT EXECUTE!
  for (let i = state.katanaRifts.length - 1; i >= 0; i--) {
    const kr = state.katanaRifts[i];
    if (!kr.detonated) {
      kr.delay -= dt;
      if (kr.delay <= 0) {
        kr.detonated = true;
        const owner = state.heroes.find(h => h.id === kr.ownerId) || null;
        const col = kr.team === 'blue' ? '#38bdf8' : '#f43f5e';
        playSfx('katana_ult');
        if (state.myHero && Math.abs(state.myHero.x - (kr.x1 + kr.x2) * 0.5) < 750) state.screenShake = Math.max(state.screenShake, 10);
        // 3 blazing spatial slash bursts spaced along the dash path!
        for (let k = 0; k < 3; k++) {
          const t = (k + 0.5) / 3;
          const rx = kr.x1 + (kr.x2 - kr.x1) * t;
          const ry = kr.y1 + (kr.y2 - kr.y1) * t;
          addShockwave({ x: rx, y: ry, r: 10, maxR: 78, color: col, life: 0.28, maxLife: 0.28 });
          spawnParticles(rx, ry, 14, '#fef08a', 210, 4.4, 30);
        }
        let refundedThisRift = false;
        state.heroes.forEach(en => {
          if (en.team !== kr.team && !en.downed && en.spawnPrepTimer <= 0 && pointToSegmentDist(en.x, en.y - 34 * profile.scale, kr.x1, kr.y1, kr.x2, kr.y2) <= 68) {
            if (isRollingDodging(en)) { applyDamage(en, owner, 72); return; }
            const shouldExec = (en.hp / en.maxHp) < 0.05 || ((en.hp - 72) / en.maxHp) < 0.05;
            if (shouldExec) {
              playSfx('execute');
              addReviveBeam(en.x, en.y);
              applyDamage(en, owner, 9999, { isExecute: true, pierceShield: true, color: '#f43f5e' });
              if (owner && !refundedThisRift && !isPracticeNoCd(owner)) {
                refundedThisRift = true;
                owner.cdR = owner.cdR * 0.70; // Execute <5% HP cuts R CD by 30%!
              }
            } else {
              applyDamage(en, owner, 72, { pierceShield: true, noBackstab: true, color: col });
            }
          }
        });
        state.summons.forEach(s => {
          if (s.team !== kr.team && s.hp > 0 && pointToSegmentDist(s.x, s.y - 24, kr.x1, kr.y1, kr.x2, kr.y2) <= 72) {
            damageSummon(s, owner, 76, getSummonApi());
          }
        });
      }
    } else {
      kr.burstLife -= dt;
      if (kr.burstLife <= 0) state.katanaRifts.splice(i, 1);
    }
  }

  // v9 SUMMONER CREATURES UPDATE (Golem, Skeletons, Kamikaze, Spirit Wolf, Mythic Drake!)
  updateSummons(dt, getSummonApi());

  // Cleric Heal Circles (v10: 220px radiant terrain-hugging sanctuary!)
  state.healCircles.forEach(c => {
    c.life -= dt; c.tick -= dt;
    state.heroes.forEach(h => {
      if (!h.downed && h.team !== c.team && !isRollingDodging(h) && Math.hypot(h.x - c.x, h.y - c.y) <= c.r) {
        h.slow = Math.max(h.slow, 0.35);
      }
    });
    if (c.tick <= 0) {
      c.tick = 0.65;
      spawnParticles(c.x + (Math.random() - 0.5) * c.r * 1.4, c.y - 10, 5, '#34d399', 55, 3.2, -90);
      state.heroes.forEach(h => {
        if (h.downed) return;
        if (Math.hypot(h.x - c.x, h.y - c.y) <= c.r) {
          if (h.team === c.team) { if (h.hp < h.maxHp) applyHeal(h, 15, c.owner); }
          else {
            applyDamage(h, c.owner, 11, { color: '#c084fc' });
            spawnParticles(h.x, h.y - 36 * profile.scale, 4, '#a855f7', 50, 3, -65);
          }
        }
      });
    }
  });
  state.healCircles = state.healCircles.filter(c => c.life > 0);

  // v14 FARUM AZULA ("ĐẢO THIÊN KHÔNG"): 2 RANDOM CROSS-MAP RIDEABLE DRAGONS (DRAKE & SKY)!
  // Spawns periodically like Farum sky lightning, flying L->R or R->L across random playable tiers so players can jump on & drop off!
  if (!state.matchOver && map.id === 'farum') {
    if (!state.skyDragons) state.skyDragons = [];
    for (let i = state.skyDragons.length - 1; i >= 0; i--) {
      const d = state.skyDragons[i];
      d.prevX = d.x;
      d.prevTopY = d.topY;
      d.age = (d.age || 0) + dt;
      d.x += d.vx * dt;
      d.y = d.baseY + Math.sin(d.age * 1.45 + d.phase) * 10;
      d.topY = d.y;
      if ((d.dir > 0 && d.x > WORLD_W + 250) || (d.dir < 0 && d.x < -250)) {
        state.skyDragons.splice(i, 1);
      }
    }

    state.skyDragonTimer = (state.skyDragonTimer ?? 1.8) - dt;
    if (state.skyDragonTimer <= 0 && state.skyDragons.length < 2) {
      const hasDrake = state.skyDragons.some(d => d.species === 'drake');
      const hasSky = state.skyDragons.some(d => d.species === 'sky');
      const species = (!hasDrake && !hasSky)
        ? (Math.random() < 0.5 ? 'drake' : 'sky')
        : (!hasDrake ? 'drake' : 'sky');
      const lanes = (map.farumDragonLanes && map.farumDragonLanes.length > 0)
        ? map.farumDragonLanes
        : [{ tier: 3, yMin: 275, yMax: 342 }, { tier: 2, yMin: 535, yMax: 586 }, { tier: 1, yMin: 906, yMax: 938 }];
      const usedTiers = new Set(state.skyDragons.map(d => d.tier));
      const freeLanes = lanes.filter(l => !usedTiers.has(l.tier));
      const lane = (freeLanes.length > 0 ? freeLanes : lanes)[Math.floor(Math.random() * (freeLanes.length > 0 ? freeLanes.length : lanes.length))];
      const dir = Math.random() < 0.5 ? 1 : -1;
      const baseY = lane.yMin + Math.random() * (lane.yMax - lane.yMin);
      const speed = species === 'sky' ? (228 + Math.random() * 44) : (200 + Math.random() * 38);
      const startX = dir > 0 ? -195 : (WORLD_W + 195);
      const halfW = (species === 'sky' ? 92 : 68) * profile.pet;
      state.skyDragons.push({
        id: nextSkyDragonId++,
        species,
        dir,
        tier: lane.tier,
        x: startX,
        prevX: startX,
        y: baseY,
        baseY,
        topY: baseY,
        prevTopY: baseY,
        vx: dir * speed,
        halfW,
        age: 0,
        phase: Math.random() * Math.PI * 2,
      });
      playSfx('drake_breath');
      spawnParticles(dir > 0 ? 40 : (WORLD_W - 40), baseY, 10, species === 'sky' ? '#fda4af' : '#fbbf24', 150, 3.6, -20);
      state.skyDragonTimer = state.skyDragons.length < 2 ? (3.2 + Math.random() * 2.4) : (5.0 + Math.random() * 3.0);
    }
  } else if (state.skyDragons && state.skyDragons.length > 0) {
    state.skyDragons = [];
  }

  // v13 ENVIRONMENTAL MAP WEATHER & HAZARDS (Farum ambient lightning & Mountaintop Ice Bridge Random Snowstorm!)
  if (!state.matchOver && (map.id === 'farum' || map.id === 'mountaintop')) {
    state.mapHazardTimer = (state.mapHazardTimer ?? 4.5) - dt;
    if (state.mapHazardTimer <= 0) {
      if (map.id === 'farum') {
        state.mapHazardTimer = 4.6 + Math.random() * 3.0;
        state.thunderStrikes.push(skyStrike(map));
      } else if (map.id === 'mountaintop') {
        state.mapHazardTimer = 7.2 + Math.random() * 4.2;
        const bx = clamp(340 + Math.random() * (WORLD_W - 680), 260, WORLD_W - 260);
        const halfW = 215;
        const cloudY = 165;
        playSfx('blizzard');
        state.blizzardZones.push({
          team: 'env',
          owner: null,
          x: bx,
          halfW,
          cloudY,
          life: 3.5,
          maxLife: 3.5,
          tick: 0.22,
          noDamage: true, // Non-damaging environmental snowstorm: Slow + 25% Freeze only!
          flakes: Array.from({ length: 58 }, () => ({
            ox: (Math.random() - 0.5) * halfW * 2,
            y: cloudY + Math.random() * (map.groundY - cloudY),
            sp: 300 + Math.random() * 230,
            sz: 3.8 + Math.random() * 4.2,
            rot: Math.random() * Math.PI * 2,
          })),
        });
      }
    }
  }

  // v8.2 Mage Ice Ult (Bão Tuyết) + v13 Liurnia Environmental Snowstorm (noDamage: Slow + 25% Freeze!)
  state.blizzardZones.forEach(bz => {
    bz.life -= dt;
    bz.tick -= dt;
    const cloudY = bz.cloudY || 220;
    bz.flakes.forEach(fl => {
      fl.y += fl.sp * dt;
      fl.ox -= 75 * dt;
      fl.rot += dt * 3.5;
      if (fl.y > map.groundY) fl.y = cloudY + Math.random() * 28;
      if (fl.ox < -bz.halfW) fl.ox = bz.halfW;
    });
    if (bz.tick <= 0) {
      bz.tick = bz.noDamage ? 0.65 : 0.45;
      const prog = clamp(1 - bz.life / (bz.maxLife || 3.6), 0, 1);
      const tickDmg = bz.noDamage ? 0 : Math.round(7 + prog * 15);
      state.heroes.forEach(en => {
        if (en.team !== bz.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - bz.x) <= bz.halfW && en.y > cloudY) {
          if (isRollingDodging(en)) { if (!bz.noDamage) applyDamage(en, bz.owner, tickDmg); return; }
          const wasSlow = en.slow > 0.3;
          en.slow = Math.max(en.slow, 2.2);
          const didFreeze = Math.random() < 0.25;
          if (didFreeze) {
            en.freeze = Math.max(en.freeze, 1.0);
            playSfx('freeze');
            spawnParticles(en.x, en.y - 36 * profile.scale, 10, '#bae6fd', 120, 3.8, 50);
          }
          if (bz.noDamage) {
            // Non-damaging environmental Ice Bridge blizzard: Slow + 25% Freeze ONLY (0 ST)!
            if (didFreeze) addText(en.x, en.y - 88 * profile.scale, 'ĐÓNG BĂNG', '#38bdf8', 12);
            else if (!wasSlow) addText(en.x, en.y - 88 * profile.scale, 'LÀM CHẬM', '#7dd3fc', 12);
          } else {
            applyDamage(en, bz.owner, tickDmg, {
              pierceShield: true,
              statusTag: didFreeze ? 'ĐÓNG BĂNG' : (!wasSlow ? 'LÀM CHẬM' : ''),
              color: prog > 0.6 ? '#38bdf8' : '#7dd3fc',
            });
          }
        }
      });
      // Damaging Mage Blizzard also chills & clears enemy Summons!
      if (!bz.noDamage) {
        state.summons.forEach(s => {
          if (s.team !== bz.team && s.hp > 0 && Math.abs(s.x - bz.x) <= bz.halfW && s.y > cloudY) {
            damageSummon(s, bz.owner, tickDmg + 6, getSummonApi());
          }
        });
      }
    }
  });
  state.blizzardZones = state.blizzardZones.filter(bz => bz.life > 0);

  // Mage Lightning Ult (SẤM SÉT) + Dragon Sky Thundercloud + Farum Azula Ancient Dragon Sky Lightning!
  state.thunderStrikes.forEach(ts => {
    const cloudY = ts.cloudY || 180;
    if (!ts.struck) {
      ts.delay -= dt;
      if (ts.delay <= 0) {
        ts.struck = true;
        ts.flashLife = 0.42;
        if (ts.isEnvHazard) {
          playSfx('thunder', ts);
          return; // Scenery only. No spell hitbox, chain damage or screen shake.
        }
        const boltCol = '#60a5fa', boltCore = '#ffffff', chainCol = '#38bdf8';
        playSfx('thunder');
        if (state.myHero && Math.abs(state.myHero.x - ts.x) < 750) state.screenShake = Math.max(state.screenShake, 8);
        addShockwave({ x: ts.x, y: map.groundY - 8, r: 14, maxR: 110, color: boltCol, life: 0.34, maxLife: 0.34 });
        spawnParticles(ts.x, map.groundY - 14, 18, boltCore, 230, 4.6, 220);

        const boltPts = [];
        for (let y = cloudY; y <= map.groundY; y += 85) {
          boltPts.push({ x: ts.x + (y === cloudY || y >= map.groundY ? 0 : (Math.random() - 0.5) * 44), y });
        }
        boltPts.push({ x: ts.x, y: map.groundY });
        addLightningArc(boltPts, boltCol, boltCore, 13, 'ult_bolt');

        const boltDmg = ts.dmg || 64;
        const chainDmg = ts.chainDmg || 34;
        const hitRad = ts.hitRadius || 78;

        const directHits = [];
        if (ts.isDragonSingle) {
          // Dragon Ult Phase 3 strictly strikes AT MOST 1 hero (prioritizing marked/locked target) and never chains!
          const inRad = state.heroes.filter(en =>
            en.team !== ts.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - ts.x) <= hitRad
          );
          const pick = inRad.find(en => en.commandMark > 0 && en.commandMarkOwnerId === (ts.owner ? ts.owner.id : -1))
            || inRad.find(en => ts.singleTargetId && en.id === ts.singleTargetId)
            || inRad.sort((a, b) => Math.abs(a.x - ts.x) - Math.abs(b.x - ts.x))[0];
          if (pick) {
            directHits.push(pick);
            applyDamage(pick, ts.owner, boltDmg, { pierceShield: true, color: '#e879f9' });
          } else {
            const sm = state.summons.find(s => s.team !== ts.team && s.hp > 0 && Math.abs(s.x - ts.x) <= hitRad + 14);
            if (sm) damageSummon(sm, ts.owner, boltDmg + 4, getSummonApi());
          }
        } else {
          state.heroes.forEach(en => {
            if (en.team !== ts.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - ts.x) <= hitRad) {
              directHits.push(en);
              applyDamage(en, ts.owner, boltDmg, { pierceShield: true, color: '#e879f9' });
            }
          });
          state.summons.forEach(s => {
            if (s.team !== ts.team && s.hp > 0 && Math.abs(s.x - ts.x) <= hitRad + 14) {
              damageSummon(s, ts.owner, boltDmg + 4, getSummonApi());
            }
          });

          const chainedIds = new Set(directHits.map(e => e.id));
          directHits.forEach(src => {
            state.heroes.forEach(other => {
              if (other.team !== ts.team && !other.downed && other.spawnPrepTimer <= 0 && !chainedIds.has(other.id)) {
                if (Math.hypot(other.x - src.x, other.y - src.y) <= 300) {
                  chainedIds.add(other.id);
                  addLightningArc([{ x: src.x, y: src.y - 38 }, { x: other.x, y: other.y - 38 }], chainCol, '#ffffff', 8.5);
                  applyDamage(other, ts.owner, chainDmg, { pierceShield: true, color: '#7dd3fc' });
                }
              }
            });
          });
        }
      }
    } else {
      ts.flashLife -= dt;
    }
  });
  state.thunderStrikes = state.thunderStrikes.filter(ts => !ts.struck || ts.flashLife > 0);

  // Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.life -= dt;
    if (p.gravity) p.vy += p.gravity * dt;

    // Guaranteed Homing Tracking for Vanguard Spear Ult & Summoner Necro R Soul Curse!
    if ((p.kind === 'spear_ult' || p.kind === 'soul_curse') && p.targetId) {
      const tgt = state.heroes.find(h => h.id === p.targetId && !h.downed);
      if (tgt) {
        const dx = tgt.x - p.x;
        const dy = (tgt.y - 36 * profile.scale) - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = p.speed || (p.kind === 'soul_curse' ? 380 : 1420);
        p.vx = (dx / dist) * spd;
        p.vy = (dy / dist) * spd;
      } else if (p.kind === 'soul_curse') {
        state.projectiles.splice(i, 1);
        continue;
      }
    }

    // v11 Assassin Shuriken R (Vũ Bão Phi Tiêu): After 0.6s, ALL 10 shurikens auto-home (piercing walls, speed 1280) to the LOWEST-HP enemy among those hit by >=1 shuriken!
    if (p.kind === 'shuriken_ult') {
      if (!p.recalling) {
        p.recallTimer -= dt;
        if (p.recallTimer <= 0) {
          if (!p.castTracker || !p.castTracker.hitEnemyIds || p.castTracker.hitEnemyIds.size === 0) {
            spawnParticles(p.x, p.y, 4, p.color || '#38bdf8', 70, 2.5, 40);
            state.projectiles.splice(i, 1);
            continue;
          }
          // Pick the LOWEST-HP living enemy among those struck by at least 1 shuriken in Phase 1!
          const lowest = state.heroes
            .filter(en => en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 &&
              p.castTracker.hitEnemyIds.has(en.id) &&
              !(en.cls === 'archer' && en.stealthMode === 'invisible' && en.marked <= 0) &&
              !(en.inSmokeInvis && en.marked <= 0))
            .sort((a, b) => a.hp - b.hp)[0];
          if (!lowest) { state.projectiles.splice(i, 1); continue; }
          p.recalling = true;
          p.stuck = false;
          p.homingTargetId = lowest.id;
          p.life = 1.9;
        }
      }
      if (p.recalling) {
        let tgt = state.heroes.find(h => h.id === p.homingTargetId && !h.downed);
        if (!tgt && p.castTracker?.hitEnemyIds) {
          tgt = state.heroes
            .filter(en => en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && p.castTracker.hitEnemyIds.has(en.id))
            .sort((a, b) => a.hp - b.hp)[0];
          if (tgt) p.homingTargetId = tgt.id;
        }
        if (!tgt) { state.projectiles.splice(i, 1); continue; }
        const tx = tgt.x, ty = tgt.y - 34 * profile.scale;
        const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
        p.vx = (dx / d) * 1280;
        p.vy = (dy / d) * 1280;
      } else if (p.stuck) {
        p.vx = 0; p.vy = 0;
      }
    }

    // Flame / Ice / Holy / Potion / Drake Meteor trail particles
    if (p.kind === 'fireball' || p.kind === 'meteor' || p.kind === 'drake_meteor') {
      if (Math.random() < 0.85) {
        state.particles.push({
          x: p.x + (Math.random() - 0.5) * 10, y: p.y + (Math.random() - 0.5) * 10,
          vx: -p.vx * 0.14 + (Math.random() - 0.5) * 45, vy: -p.vy * 0.14 - 35,
          size: (p.kind === 'meteor' || p.kind === 'drake_meteor') ? 6.5 : 4.8,
          color: Math.random() < 0.45 ? '#fde047' : '#f97316',
          gravity: -60, life: 0.24, maxLife: 0.24,
        });
      }
    } else if (p.kind === 'icebolt' && Math.random() < 0.6) {
      state.particles.push({
        x: p.x, y: p.y, vx: (Math.random() - 0.5) * 35, vy: (Math.random() - 0.5) * 35,
        size: 3.4, color: '#bae6fd', gravity: 20, life: 0.22, maxLife: 0.22,
      });
    } else if (p.kind === 'holy_beam' && Math.random() < 0.65) {
      state.particles.push({
        x: p.x, y: p.y, vx: (Math.random() - 0.5) * 24, vy: -22,
        size: 3.2, color: '#fef08a', gravity: -20, life: 0.2, maxLife: 0.2,
      });
    } else if (p.kind === 'cleric_orb' && Math.random() < 0.55) {
      state.particles.push({
        x: p.x, y: p.y, vx: (Math.random() - 0.5) * 28, vy: -18,
        size: 3.2, color: '#c084fc', gravity: 40, life: 0.22, maxLife: 0.22,
      });
    }

    const prevX = p.x, prevY = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt;

    let remove = p.life <= 0 || p.x < 10 || p.x > WORLD_W - 10 || p.y > map.groundY + 25;

    // A throw leaving the arena never reaches the pickup code.
    if (remove && p.kind === 'hammer_q' && p.owner) p.owner.hammerAway = false;

    // Cleric Purple Potion Flask or Dragon Fire Meteor hitting ground floor -> Explosion!
    if (p.kind === 'cleric_orb' && p.y >= map.groundY - 4) {
      p.y = map.groundY - 4;
      explodeClericPotion(p);
      state.projectiles.splice(i, 1);
      continue;
    }
    if (p.kind === 'drake_meteor' && p.y >= map.groundY - 4) {
      p.y = map.groundY - 4;
      hitSingleDrakeMeteor(p);
      state.projectiles.splice(i, 1);
      continue;
    }

    // Vanguard Hammer Q reaching max short straight range -> drops visibly onto floor for pickup!
    if (!remove && p.kind === 'hammer_q' && Math.hypot(p.x - p.startX, p.y - p.startY) >= p.maxDist) {
      dropHammerOnGround(p.owner, p.x, p.y, p.vx);
      state.projectiles.splice(i, 1);
      continue;
    }

    if (!remove && p.kind === 'spear_ult' && !p.targetId && Math.hypot(p.x - p.startX, p.y - p.startY) >= p.maxDist) {
      remove = true;
      spawnParticles(p.x, p.y, 12, '#fb7185', 140, 3.8, 120);
    }

    // Mage Fireball & Icebolt & Assassin/Summoner fixed max travel distance!
    if (!remove && p.maxDist && !p.recalling && !p.stuck) {
      if (Math.hypot(p.x - p.startX, p.y - p.startY) >= p.maxDist) {
        if (p.kind === 'fireball') {
          explodeFireball(p);
          state.projectiles.splice(i, 1);
          continue;
        } else if (p.kind === 'drake_meteor') {
          hitSingleDrakeMeteor(p);
          state.projectiles.splice(i, 1);
          continue;
        } else if (p.kind === 'shuriken_ult') {
          p.stuck = true; p.vx = 0; p.vy = 0;
        } else if (p.kind === 'icebolt' || p.kind === 'shuriken' || p.kind === 'katana_wave' || p.kind === 'rune_stone' || p.kind === 'necro_bolt' || p.kind === 'beast_claw' || p.kind === 'bird_flock') {
          spawnParticles(p.x, p.y, 7, p.color || '#bae6fd', 78, 2.8, 30);
          state.projectiles.splice(i, 1);
          continue;
        }
      }
    }

    // Terrain & Waist-High Cover collision (Recalling R Shurikens rip back through everything!)
    const ignoreOrigin = p.spawnX ? { x: p.spawnX, y: p.spawnY } : null;
    if (!remove && !p.recalling && !p.stuck && (p.blocksOnTerrain || p.kind === 'shuriken_ult') && hitTerrainSegment(prevX, prevY, p.x, p.y, state.activeMapId, true, ignoreOrigin)) {
      if (p.kind === 'shuriken_ult') {
        p.x = prevX; p.y = prevY; p.stuck = true; p.vx = 0; p.vy = 0;
        spawnParticles(p.x, p.y, 5, p.color || '#38bdf8', 90, 2.6, 80);
      } else if (p.kind === 'cleric_orb') {
        explodeClericPotion(p);
        state.projectiles.splice(i, 1);
        continue;
      } else if (p.kind === 'hammer_q') {
        dropHammerOnGround(p.owner, prevX, prevY, p.vx);
        state.projectiles.splice(i, 1);
        continue;
      } else if (p.kind === 'fireball') {
        explodeFireball(p);
        state.projectiles.splice(i, 1);
        continue;
      } else if (p.kind === 'drake_meteor') {
        hitSingleDrakeMeteor(p);
        remove = true;
      } else {
        remove = true;
        spawnParticles(p.x, p.y, 7, '#cbd5e1', 110, 3.2, 200);
      }
    }

    if (p.kind === 'meteor') {
      for (const en of state.heroes) {
        if (en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && !p.hitIds.has(en.id) && Math.hypot(en.x - p.x, (en.y - 36 * profile.scale) - p.y) < 42) {
          p.hitIds.add(en.id);
          if (isRollingDodging(en)) { applyDamage(en, p.owner, 44); continue; }
          en.burn = 3.2; en.burnTick = 0.45; en.burnSource = p.owner;
          playSfx('explode');
          addShockwave({ x: p.x, y: p.y, r: 10, maxR: 86, color: '#f97316', life: 0.28, maxLife: 0.28 });
          applyDamage(en, p.owner, 44, { knockX: (en.x >= p.x ? 1 : -1) * 85, pierceShield: true, statusTag: 'THIÊU ĐỐT', color: '#fb923c' });
        }
      }
      if (p.y >= map.groundY - 4) {
        remove = true;
        playSfx('explode');
        state.screenShake = Math.max(state.screenShake, 5);
        addShockwave({ x: p.x, y: map.groundY - 6, r: 10, maxR: 98, color: '#f97316', life: 0.34, maxLife: 0.34 });
        spawnParticles(p.x, map.groundY - 8, 16, '#fb923c', 195, 4.6, 290);
        state.heroes.forEach(en => {
          if (en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && !p.hitIds.has(en.id) && Math.hypot(en.x - p.x, (en.y - 34 * profile.scale) - map.groundY) < 104) {
            if (isRollingDodging(en)) { applyDamage(en, p.owner, 42); return; }
            en.burn = 3.2; en.burnTick = 0.45; en.burnSource = p.owner;
            applyDamage(en, p.owner, 42, { knockX: (en.x >= p.x ? 1 : -1) * 85, pierceShield: true, statusTag: 'THIÊU ĐỐT', color: '#fb923c' });
          }
        });
      }
    }

    if (!remove && p.kind === 'bounce_heal' && p.target) {
      const tx = p.target.x, ty = p.target.y - 36 * profile.scale;
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
      p.vx += (dx / d * 680 - p.vx) * Math.min(1, dt * 8);
      p.vy += (dy / d * 680 - p.vy) * Math.min(1, dt * 8);
      if (d < 28) { applyHeal(p.target, 24, p.owner); remove = true; }
    }

    // Cleric Purple Potion Flask hitting an ally directly -> AoE Splash!
    if (!remove && p.kind === 'cleric_orb') {
      for (const a of state.heroes) {
        if (a.team === p.team && a !== p.owner && !a.downed && rectHitPoint(getBodyBox(a), p.x, p.y, 10)) {
          explodeClericPotion(p);
          remove = true;
          break;
        }
      }
    }

    // Enemy Projectiles hitting Summons (Golem blocks normal projectiles; Crossbow pierceShield & Archer R pierceAll pass through!)
    if (!remove && p.kind !== 'meteor' && p.kind !== 'bounce_heal' && p.kind !== 'soul_curse' && !p.stuck && state.summons.length > 0) {
      const api = getSummonApi();
      for (let si = state.summons.length - 1; si >= 0; si--) {
        const sm = state.summons[si];
        if (sm.team === p.team || sm.hp <= 0) continue;
        if (!rectHitPoint(getSummonBox(sm), p.x, p.y, p.r * 0.85)) continue;
        if (p.kind === 'bird_flock') {
          const key = `S_${sm.id}`;
          if (!p.hitIds.has(key)) {
            p.hitIds.add(key);
            damageSummon(sm, p.owner, p.dmg, api, Math.sign(p.vx || 1) * 70);
          }
          continue;
        }
        if (p.kind === 'fireball') {
          explodeFireball(p);
          remove = true;
          break;
        } else if (p.kind === 'drake_meteor') {
          playSfx('explode');
          addShockwave({ x: p.x, y: p.y, r: 10, maxR: 96, color: '#f97316', life: 0.34, maxLife: 0.34 });
          spawnParticles(p.x, p.y, 20, '#f97316', 210, 4.8, 220);
          damageSummon(sm, p.owner, p.dmg, api, Math.sign(p.vx || 1) * 90);
          state.heroes.forEach(o => {
            if (o.team !== p.team && !o.downed && o.spawnPrepTimer <= 0 && Math.hypot(o.x - p.x, (o.y - 34 * profile.scale) - p.y) <= 102) {
              if (isRollingDodging(o)) { applyDamage(o, p.owner, p.dmg); return; }
              o.burn = 3.2; o.burnTick = 0.45; o.burnSource = p.owner;
              applyDamage(o, p.owner, p.dmg, { knockX: (o.x >= p.x ? 1 : -1) * 90, pierceShield: true, statusTag: 'THIÊU ĐỐT', color: '#fb923c' });
            }
          });
          remove = true;
          break;
        } else if (p.kind === 'cleric_orb') {
          explodeClericPotion(p);
          remove = true;
          break;
        } else if (p.kind === 'hammer_q') {
          damageSummon(sm, p.owner, p.dmg, api, Math.sign(p.vx) * 140);
          dropHammerOnGround(p.owner, p.x, p.y, p.vx);
          remove = true;
          break;
        } else if (p.kind === 'shuriken_ult') {
          if (p.recalling) continue;
          const key = `S_${sm.id}`;
          if (!p.hitIds.has(key)) {
            p.hitIds.add(key);
            damageSummon(sm, p.owner, 14, api);
          }
          continue;
        } else {
          const sDmg = p.dmg || (p.kind === 'icebolt' ? 24 : (p.kind === 'holy_beam' ? 26 : 24));
          damageSummon(sm, p.owner, sDmg, api, Math.sign(p.vx || 1) * 55);
          // Crossbow (pierceShield) & Archer R (pierceAll) & Spear R pierce straight through Golem!
          if (!p.pierceShield && !p.pierceAll && p.kind !== 'katana_wave') {
            remove = true;
            break;
          }
        }
      }
    }

    if (!remove && p.kind !== 'meteor' && p.kind !== 'bounce_heal' && !p.stuck) {
      for (const en of state.heroes) {
        if (en.team === p.team || en.downed) continue;
        if ((p.kind === 'spear_ult' || p.kind === 'soul_curse') && p.targetId && en.id !== p.targetId) continue;
        if (p.kind === 'shuriken_ult' && p.recalling && p.homingTargetId && en.id !== p.homingTargetId) continue;

        const head = getHeadPos(en);
        const hitHead = Math.hypot(p.x - head.x, p.y - head.y) <= head.r + p.r;
        const hitBody = rectHitPoint(getBodyBox(en), p.x, p.y, p.r * 0.75);
        if (!hitHead && !hitBody) continue;

        if (p.kind === 'soul_curse') {
          // v10 Summoner Necronomicon R: Guaranteed Soul Curse hit -> Escalating DoT + Revives victim as 5s AI Bot if killed!
          if (!isRollingDodging(en)) {
            en.soulCurseTimer = 5.5;
            en.soulCurseElapsed = 0;
            en.soulCurseTick = 0.25;
            en.soulCurseOwnerId = p.owner ? p.owner.id : null;
            en.soulCurseTeam = p.team;
            en.commandMark = 3.0;
            if (p.owner) en.commandMarkOwnerId = p.owner.id;
            playSfx('soul_curse');
            addShockwave({ x: en.x, y: en.y - 34 * profile.scale, r: 10, maxR: 68, color: p.color, life: 0.28, maxLife: 0.28 });
            spawnParticles(en.x, en.y - 34 * profile.scale, 16, p.color, 150, 4.0, -40);
          } else {
            applyDamage(en, p.owner, 12);
          }
          remove = true;
        } else if (p.kind === 'bird_flock') {
          // v11 Summoner Trượng Q: Wall-piercing Dove/Raven Flock AoE + Slow + Command Mark 3s!
          if (!p.hitIds.has(en.id)) {
            p.hitIds.add(en.id);
            if (!isRollingDodging(en)) {
              en.slow = Math.max(en.slow, 2.2);
              en.commandMark = 3.0;
              if (p.owner) en.commandMarkOwnerId = p.owner.id;
            }
            applyDamage(en, p.owner, p.dmg, {
              knockX: Math.sign(p.vx) * 85,
              statusTag: 'LÀM CHẬM',
              color: p.color,
            });
          }
          continue;
        } else if (p.kind === 'shuriken') {
          applyDamage(en, p.owner, p.dmg, { knockX: Math.sign(p.vx) * 42, color: p.color });
          remove = true;
        } else if (p.kind === 'shuriken_ult') {
          if (p.recalling) {
            // Phase 2: ALL 10 homing shurikens count damage against lowest-HP phase-1-hit enemy (9 dmg pierceShield each = 90 dmg!) + <5% Execute -> -30% R CD!
            if (isRollingDodging(en)) {
              applyDamage(en, p.owner, 9);
            } else {
              const preLow = (en.hp / en.maxHp) < 0.05;
              if (preLow) {
                playSfx('execute');
                addReviveBeam(en.x, en.y);
                applyDamage(en, p.owner, 9999, { isExecute: true, pierceShield: true, color: '#f43f5e' });
                if (p.owner && p.castTracker && !p.castTracker.execRefunded && !isPracticeNoCd(p.owner)) {
                  p.castTracker.execRefunded = true;
                  p.owner.cdR = p.owner.cdR * 0.70;
                }
              } else {
                applyDamage(en, p.owner, 9, { pierceShield: true, noBackstab: true, color: '#fde047' });
                if (!en.downed && (en.hp / en.maxHp) < 0.05) {
                  playSfx('execute');
                  addReviveBeam(en.x, en.y);
                  applyDamage(en, p.owner, 9999, { isExecute: true, pierceShield: true, color: '#f43f5e' });
                  if (p.owner && p.castTracker && !p.castTracker.execRefunded && !isPracticeNoCd(p.owner)) {
                    p.castTracker.execRefunded = true;
                    p.owner.cdR = p.owner.cdR * 0.70;
                  }
                }
              }
            }
            remove = true;
          } else if (!p.hitIds.has(en.id)) {
            p.hitIds.add(en.id);
            if (p.castTracker?.hitEnemyIds) p.castTracker.hitEnemyIds.add(en.id);
            const cnt = (p.castTracker?.outHits.get(en.id) || 0) + 1;
            if (p.castTracker) p.castTracker.outHits.set(en.id, cnt);
            if (cnt <= 3) {
              applyDamage(en, p.owner, 14, { noBackstab: true, color: p.color });
            }
            if (p.pierceLeft > 0) p.pierceLeft -= 1;
            else { p.stuck = true; p.vx = 0; p.vy = 0; }
            continue;
          } else {
            continue;
          }
        } else if (p.kind === 'katana_wave') {
          if (!p.hitIds.has(en.id)) {
            p.hitIds.add(en.id);
            if (p.stunDur && !isRollingDodging(en)) { en.stun = Math.max(en.stun, p.stunDur); en.vx = 0; }
            applyDamage(en, p.owner, p.dmg, {
              knockX: Math.sign(p.vx) * 85,
              isCounter: !!p.isCounter,
              statusTag: p.stunDur ? 'CHOÁNG' : '',
              color: p.color,
            });
            if (p.pierceLeft > 0) { p.pierceLeft -= 1; continue; }
            remove = true;
          } else continue;
        } else if (p.kind === 'rune_stone' || p.kind === 'necro_bolt' || p.kind === 'beast_claw') {
          // v11 SUMMONER BASIC ATTACKS: Apply 3.0s Ấn Chỉ Huy (makes ALL summons fly through walls to attack!)
          if (!isRollingDodging(en) && p.owner) {
            en.commandMark = 3.0;
            en.commandMarkOwnerId = p.owner.id;
          }
          if (p.kind === 'rune_stone') {
            if (!isRollingDodging(en)) en.slow = Math.max(en.slow, 1.0);
            applyDamage(en, p.owner, p.dmg, { statusTag: 'LÀM CHẬM', color: p.color });
          } else if (p.kind === 'necro_bolt') {
            const dealt = applyDamage(en, p.owner, p.dmg, { color: p.color });
            if (dealt > 0 && p.owner && !p.owner.downed) applyHeal(p.owner, 3, p.owner);
          } else if (p.kind === 'beast_claw') {
            applyDamage(en, p.owner, p.dmg, { color: p.color });
            if (p.owner && Math.random() < 0.25) {
              state.summons.forEach(s => {
                if (s.ownerId === p.owner.id && s.kind === 'drake') {
                  s.frenzyTimer = Math.max(s.frenzyTimer, 2.0);
                }
              });
            }
          }
          remove = true;
        } else if (p.kind === 'bone_arrow') {
          applyDamage(en, p.owner, p.dmg, { knockX: Math.sign(p.vx) * 35, color: p.color });
          remove = true;
        } else if (p.kind === 'drake_meteor') {
          // Single-target Dragon Shot #1: Fiery Meteor hits AT MOST 1 hero (prioritizing marked/locked)!
          hitSingleDrakeMeteor(p);
          remove = true;
        } else if (p.kind === 'hammer_q') {
          if (!isRollingDodging(en)) {
            en.slow = Math.max(en.slow, 2.6);
            applyDamage(en, p.owner, p.dmg, { knockX: Math.sign(p.vx) * 140, statusTag: 'LÀM CHẬM', color: '#fbbf24' });
          } else {
            applyDamage(en, p.owner, p.dmg);
          }
          dropHammerOnGround(p.owner, p.x, p.y, p.vx);
          remove = true;
        } else if (p.kind === 'spear_ult') {
          if (isRollingDodging(en)) {
            applyDamage(en, p.owner, p.dmg);
            remove = true;
            break;
          }
          en.antiHeal = 6.0;
          const shouldExecute = (en.hp / en.maxHp) < 0.10 || ((en.hp - p.dmg) / en.maxHp) < 0.10;
          if (shouldExecute) {
            playSfx('execute');
            if (state.myHero === p.owner) state.screenShake = 10;
            addShockwave({ x: en.x, y: en.y - 36 * profile.scale, r: 12, maxR: 120, color: '#f43f5e', life: 0.4, maxLife: 0.4 });
            addReviveBeam(en.x, en.y);
            applyDamage(en, p.owner, 9999, { isExecute: true, pierceShield: true, color: '#f43f5e' });
          } else {
            applyDamage(en, p.owner, p.dmg, {
              knockX: Math.sign(p.vx) * 195, pierceShield: true,
              statusTag: 'GIẢM HỒI MÁU', color: '#fb7185',
            });
          }
          remove = true;
        } else if (p.kind === 'mark_arrow') {
          if (!p.hitIds.has(en.id)) {
            p.hitIds.add(en.id);
            if (isRollingDodging(en)) { applyDamage(en, p.owner, p.dmg); continue; }
            en.marked = 6.5;
            en.markedByTeam = p.team;
            breakArcherStealth(en);
            applyDamage(en, p.owner, p.dmg, { pierceShield: true, isHeadshot: hitHead, color: '#fb7185' });
            spawnParticles(en.x, en.y - 38, 10, '#f43f5e', 115, 3.4, 40);
          }
          continue;
        } else if (p.kind === 'fireball') {
          explodeFireball(p);
          remove = true;
        } else if (p.kind === 'icebolt') {
          if (isRollingDodging(en)) { applyDamage(en, p.owner, 24); remove = true; break; }
          en.slow = 2.8;
          const didFreeze = Math.random() < 0.25;
          if (didFreeze) {
            en.freeze = 1.0;
            playSfx('freeze');
            spawnParticles(en.x, en.y - 36 * profile.scale, 14, '#bae6fd', 145, 4, 60);
          }
          applyDamage(en, p.owner, 24, {
            knockX: Math.sign(p.vx) * 35,
            statusTag: didFreeze ? 'ĐÓNG BĂNG' : 'LÀM CHẬM',
            color: '#38bdf8',
          });
          remove = true;
        } else if (p.kind === 'holy_beam') {
          const dealt = applyDamage(en, p.owner, 26, { knockX: Math.sign(p.vx) * 28, color: '#fde047' });
          if (dealt > 0) {
            const wounded = state.heroes.filter(a => a.team === p.team && !a.downed && a !== p.owner).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
            if (wounded) {
              state.projectiles.push({ kind: 'bounce_heal', team: p.team, owner: p.owner, x: en.x, y: en.y - 38, vx: 0, vy: -120, target: wounded, r: 7, color: '#34d399', life: 2.5 });
            }
          }
          remove = true;
        } else if (p.kind === 'cleric_orb') {
          explodeClericPotion(p);
          remove = true;
        } else if (p.kind === 'arrow' || p.kind === 'xbow_bolt') {
          if (isRollingDodging(en)) { applyDamage(en, p.owner, p.dmg); remove = true; break; }
          if (p.antiHeal) en.antiHeal = 5.0;
          applyDamage(en, p.owner, p.dmg, {
            knockX: Math.sign(p.vx) * 75,
            pierceShield: !!p.pierceShield,
            isHeadshot: hitHead,
            statusTag: (!hitHead && p.antiHeal) ? 'GIẢM HỒI MÁU' : '',
            color: p.kind === 'xbow_bolt' ? '#fb7185' : '#fde68a',
          });
          remove = true;
        }
        break;
      }
    }
    if (remove) state.projectiles.splice(i, 1);
  }
}

// Zero-GC in-place compaction for all active visual FX arrays!
export function stepVisualFX(dt) {
  const pts = state.particles;
  for (let i = pts.length - 1; i >= 0; i--) {
    const pt = pts[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      pts[i] = pts[pts.length - 1];
      pts.pop();
    } else {
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  const fts = state.floatingTexts;
  for (let i = fts.length - 1; i >= 0; i--) {
    const ft = fts[i];
    ft.life -= dt;
    if (ft.life <= 0) fts.splice(i, 1);
    else { ft.y += ft.vy * dt; ft.vy *= 0.94; }
  }

  const arcs = state.lightningArcs;
  for (let i = arcs.length - 1; i >= 0; i--) {
    arcs[i].life -= dt;
    if (arcs[i].life <= 0) arcs.splice(i, 1);
  }

  const beams = state.reviveBeams;
  for (let i = beams.length - 1; i >= 0; i--) {
    beams[i].life -= dt;
    if (beams[i].life <= 0) beams.splice(i, 1);
  }

  const sws = state.shockwaves;
  const swLerp = Math.min(1, dt * 14);
  for (let i = sws.length - 1; i >= 0; i--) {
    const s = sws[i];
    s.life -= dt;
    if (s.life <= 0) sws.splice(i, 1);
    else s.r += (s.maxR - s.r) * swLerp;
  }

  const kfs = state.killfeedItems;
  let kfChanged = false;
  for (let i = kfs.length - 1; i >= 0; i--) {
    kfs[i].life -= dt;
    if (kfs[i].life <= 0) { kfs.splice(i, 1); kfChanged = true; }
  }
  if (kfChanged && state.uiHooks.onKillfeed) state.uiHooks.onKillfeed();

  if (state.announcerBanner) {
    state.announcerBanner.life -= dt;
    if (state.announcerBanner.life <= 0) state.announcerBanner = null;
  }
}
