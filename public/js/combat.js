// v7 Combat Engine:
// - Vanguard (400 HP, 100 TL):
//     * Sword:  Q short lunge thrust | R 3.0s mobile horizontal spinning slash (escalating DoT dmg!)
//     * Spear:  Longest basic reach (175px) + 25% lifesteal | Q 2.0s glowing empower (+dmg) | Hold R charge -> release R homing guaranteed-hit War Spear (-30% anti-heal & EXECUTES <10% HP!)
//     * Hammer: Q PASSIVE (always-on AoE basic smash + 25% stun) | R targeted leap (2s stun locked, knock-up + 1.5s stun surrounding)
// - Archer (150 HP, 100 TL):
//     * Crouch 1.5s -> Vô Hình (+42% faster/farther basic shots & extended aim line!)
//     * Q Forward Roll dodges ALL basic attacks AND ALL skills of all 4 classes (full i-frames!)
//     * R Xạ Tiễn: larger/wider 3 piercing arrows, marks & strips invisibility/stealth!
// - Mage (200 HP, 200 MP): Blizzard 25% freeze & lighter damage; Fireball / Ice Crystal / Lightning / Thunder VFX upgraded
// - Cleric (250 HP, 100 MP): Balanced
// - Environmental instant-death Lava (Altus center) & Abyss (Liurnia bottom)!

import {
  WORLD_W, GROUND_Y, WIN_KILLS, CLASSES, SPAWN_PREP_TIME, PICKUP_HEAL_AMOUNT,
  HERO_SHOULDER_STAND, HERO_SHOULDER_CROUCH, JUMP_VEL,
} from './constants.js';
import { getMap } from './maps.js';
import { audio } from './audio.js';
import { state, pushNetEvent, spawnPickupOnSide } from './state.js';
import {
  clamp, rectHitPoint, getHeadPos, getBodyBox,
  hitTerrainSegment, stepHeroPhysics,
} from './physics.js';

export function isPracticeInfiniteRes(h) {
  return state.playMode === 'practice' && state.practiceOpts.infRes && h === state.myHero;
}
export function isPracticeNoCd(h) {
  return state.playMode === 'practice' && state.practiceOpts.noCd && h === state.myHero;
}
export function isPracticeGod(h) {
  return state.playMode === 'practice' && state.practiceOpts.godMode && h === state.myHero;
}
export function isRollingDodging(h) {
  return !!(h && h.cls === 'archer' && h.rollTimer > 0);
}

export function playSfx(name) {
  audio.play(name);
  pushNetEvent({ t: 'sfx', n: name });
}

export function addText(x, y, text, color = '#ffffff', size = 13) {
  state.floatingTexts.push({ x, y, vy: -46, text, color, size, life: 1.08, maxLife: 1.08 });
  pushNetEvent({ t: 'txt', x: Math.round(x), y: Math.round(y), s: text, c: color, sz: size });
}

export function spawnParticles(x, y, count, color, speed = 140, size = 3.8, gravity = 280) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (0.3 + Math.random() * 0.7) * speed;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      size: size * (0.6 + Math.random() * 0.8), color, gravity,
      life: 0.28 + Math.random() * 0.34, maxLife: 0.64,
    });
  }
  pushNetEvent({ t: 'pt', x: Math.round(x), y: Math.round(y), n: Math.min(count, 16), c: color, sp: speed, sz: size, g: gravity });
}

export function addShockwave(sw) {
  state.shockwaves.push(sw);
  pushNetEvent({ t: 'sw', ...sw, x: Math.round(sw.x), y: Math.round(sw.y) });
}

export function addLightningArc(pts, color = '#38bdf8', coreColor = '#ffffff', width = 8) {
  const arc = { pts, color, coreColor, width, life: 0.32, maxLife: 0.32 };
  state.lightningArcs.push(arc);
  pushNetEvent({
    t: 'arc',
    pts: pts.map(p => [Math.round(p.x), Math.round(p.y)]),
    c: color, cc: coreColor, w: width,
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

export function applyHeal(target, rawAmount, label = '', healer = null) {
  if (!target || target.downed) return;
  let amt = rawAmount;
  const debuffed = target.antiHeal > 0 || target.burn > 0;
  if (debuffed) amt = Math.round(rawAmount * 0.7);
  target.hp = Math.min(target.maxHp, target.hp + amt);
  target.healFlash = 0.28;
  if (healer && healer !== target && healer.team === target.team) {
    target.lastHealedBy = { id: healer.id, t: state.time };
  }
  addText(target.x, target.y - 78, `+${amt}${debuffed ? ' (-30%)' : ''}${label ? ' ' + label : ''}`, debuffed ? '#fbbf24' : '#34d399', 12.5);
  spawnParticles(target.x, target.y - 36, 5, '#34d399', 78, 3.2, -70);
}

export function breakArcherStealth(h, label = '') {
  if (h.cls !== 'archer') return;
  if (h.stealthMode !== 'none' || h.stealthLevel > 0.25) {
    h.stealthMode = 'none';
    h.stealthLevel = 0;
    h.crouchStillTimer = 0;
    if (!isPracticeNoCd(h)) h.cdStealth = CLASSES.archer.cdStealth;
    if (label) addText(h.x, h.y - 82, label, '#fb7185', 13);
  }
}

export function finishMatch(winnerTeam) {
  state.matchOver = true;
  if (state.uiHooks.onMatchOver) state.uiHooks.onMatchOver(winnerTeam);
}

// Instant-Death Environmental Hazards (Altus Lava Pit & Liurnia Bottom Abyss!)
export function triggerHazardDeath(h, kind) {
  if (!h || h.downed || state.matchOver) return;
  const isLava = kind === 'lava';
  const map = getMap(state.activeMapId);

  // In Practice Mode with God Mode ON, bounce player safely back to spawn instead of dying
  if (isPracticeGod(h)) {
    const sp = h.team === 'blue' ? map.spawnBlue : map.spawnRed;
    h.x = (sp.xMin + sp.xMax) * 0.5;
    h.y = sp.y;
    h.vx = 0; h.vy = 0;
    addText(h.x, h.y - 80, isLava ? '🌋 BẤT TỬ — THOÁT NHAM THẠCH!' : '🌌 BẤT TỬ — THOÁT VỰC SÂU!', '#34d399', 13);
    return;
  }

  playSfx(isLava ? 'explode' : 'execute');
  spawnParticles(h.x, Math.min(GROUND_Y, h.y) - 10, 26, isLava ? '#f97316' : '#6366f1', 260, 5.2, isLava ? -180 : -90);
  addShockwave({ x: h.x, y: Math.min(GROUND_Y, h.y), r: 16, maxR: 130, color: isLava ? '#fb923c' : '#818cf8', life: 0.4, maxLife: 0.4 });
  addText(h.x, Math.min(GROUND_Y - 40, h.y - 40), isLava ? '🌋 RƠI XUỐNG NHAM THẠCH!' : '🌌 RƠI XUỐNG VỰC SÂU!', isLava ? '#fb923c' : '#a5b4fc', 15);

  // Credit environmental kill to last enemy who hit them within 6 seconds!
  let killer = null;
  if (h.lastDamagedBy && state.time - h.lastDamagedBy.t <= 6.5) {
    killer = state.heroes.find(x => x.id === h.lastDamagedBy.id && x.team !== h.team) || null;
  }

  h.hp = 0;
  h.downed = true;
  h.hazardDead = true;
  h.downedTimer = 2.4; // Respawn quickly at base (cannot be revived inside lava/abyss!)
  h.deaths += 1;
  h.blocking = false; h.chargingBow = false; h.spearUltAiming = false;
  h.swordSpinTimer = 0; h.swordDashTimer = 0; h.qEmpowerTimer = 0;
  h.stealthMode = 'none'; h.stealthLevel = 0;

  if (killer) {
    killer.kills += 1;
    if (state.playMode === '3v3') {
      if (killer.team === 'blue') state.scoreBlue++;
      else state.scoreRed++;
      if (state.uiHooks.onScoreClock) state.uiHooks.onScoreClock();
      if (state.scoreBlue >= WIN_KILLS || state.scoreRed >= WIN_KILLS) {
        finishMatch(state.scoreBlue >= WIN_KILLS ? 'blue' : 'red');
      }
    }
    pushKillfeed(killer, h, isLava ? '🌋 Đẩy xuống Nham Thạch!' : '🌌 Đẩy xuống Vực Sâu!');
  } else {
    pushKillfeed(null, h, isLava ? '🌋 rơi xuống Nham Thạch!' : '🌌 rơi xuống Vực Sâu!');
  }
}

export function applyDamage(target, attacker, rawDmg, opts = {}) {
  if (!target || target.downed || state.matchOver) return 0;

  if (target.spawnPrepTimer > 0) {
    addText(target.x, target.y - 74, '🛡️ BẤT TỬ CỨ ĐIỂM', '#fde047', 11);
    return 0;
  }

  // v7 Archer Q (Lộn né): Full i-frames dodging ALL basic attacks AND ALL skills of ALL 4 classes!
  if (target.cls === 'archer' && target.rollTimer > 0) {
    addText(target.x, target.y - 76, '✨ NÉ TRÁNH!', '#2dd4bf', 13);
    spawnParticles(target.x, target.y - 34, 6, '#5eead4', 95, 3, 20);
    return 0;
  }

  const {
    knockX = 0,
    knockY = 0,
    pierceShield = false,
    isHeadshot = false,
    isExecute = false,
    tag = '',
    color = '#fef08a',
  } = opts;

  let dmg = rawDmg;
  let finalTag = tag;
  let finalColor = color;

  if (!isExecute && target.marked > 0 && attacker && target.markedByTeam === attacker.team && dmg > 0) {
    dmg = Math.round(dmg * 1.45);
    target.marked = 0;
    finalTag = finalTag ? `${finalTag} +DẤU` : 'DẤU +45%!';
    finalColor = '#fb7185';
  }

  if (!isExecute && isHeadshot) {
    dmg = Math.round(dmg * 1.75);
    finalTag = '💥 CHÍ MẠNG!';
    finalColor = '#fbbf24';
    playSfx('crit');
  }

  const incomingFromFront = attacker ? ((attacker.x - target.x) * target.facing >= -8) : true;
  if (!isExecute && target.cls === 'vanguard' && target.blocking && incomingFromFront && !pierceShield && dmg > 0) {
    if (target.res >= 5 || isPracticeInfiniteRes(target)) {
      if (!isPracticeInfiniteRes(target)) target.res -= 5;
      dmg = Math.max(1, Math.round(dmg * 0.4));
      playSfx('block');
      spawnParticles(target.x + target.facing * 18, target.y - 38, 8, '#60a5fa', 125, 3.4, 100);
      addText(target.x + target.facing * 12, target.y - 82, 'ĐỠ KHIÊN -60%', '#60a5fa', 11.5);
    } else {
      addText(target.x, target.y - 82, 'HẾT THỂ LỰC!', '#f87171', 11.5);
    }
  } else if (!isExecute && target.cls === 'vanguard' && target.blocking && pierceShield) {
    addText(target.x, target.y - 86, 'XUYÊN KHIÊN!', '#f43f5e', 12);
  }

  if (isPracticeGod(target)) {
    addText(target.x, target.y - 70, `♾️ BẤT TỬ (${isExecute ? 'KẾT LIỄU' : dmg})`, '#34d399', 11.5);
    target.hitFlash = 0.14;
    return dmg;
  }

  if (attacker && attacker.team !== target.team && dmg > 0) {
    target.damageLog[attacker.id] = state.time;
    target.lastDamagedBy = { id: attacker.id, t: state.time };
  }

  target.hp = isExecute ? 0 : Math.max(0, target.hp - dmg);
  target.hitFlash = 0.16;
  target.vx += knockX;
  if (knockY) target.vy = Math.min(target.vy, knockY);

  if (dmg > 0 || isExecute) {
    const label = isExecute ? (finalTag || '💀 KẾT LIỄU!') : `-${dmg}${finalTag ? ' ' + finalTag : ''}`;
    addText(target.x, target.y - 70, label, finalColor, (isHeadshot || isExecute) ? 15 : 12.5);
    spawnParticles(target.x, target.y - 38, (isHeadshot || isExecute) ? 16 : 6, finalColor, 150, 3.8);
  }

  if (target.hp <= 0 && !target.downed) {
    target.downed = true;
    target.hazardDead = false;
    target.downedTimer = 5.0;
    target.deaths += 1;
    target.blocking = false;
    target.chargingBow = false; target.bowCharge = 0;
    target.spearUltAiming = false; target.spearUltCharge = 0;
    target.swordSpinTimer = 0; target.swordDashTimer = 0; target.qEmpowerTimer = 0;
    target.stealthMode = 'none'; target.stealthLevel = 0; target.crouchStillTimer = 0;
    addText(target.x, target.y - 82, 'GỤC NGÃ!', '#f43f5e', 14);
    playSfx('kill');

    if (attacker && attacker.team !== target.team) {
      attacker.kills += 1;

      const assistedIds = new Set();
      for (const [aidStr, ts] of Object.entries(target.damageLog)) {
        const aid = Number(aidStr);
        if (aid !== attacker.id && state.time - ts <= 8.0) assistedIds.add(aid);
      }
      if (attacker.lastHealedBy && attacker.lastHealedBy.id !== attacker.id && state.time - attacker.lastHealedBy.t <= 6.0) {
        assistedIds.add(attacker.lastHealedBy.id);
      }
      assistedIds.forEach(aid => {
        const helper = state.heroes.find(x => x.id === aid && x.team === attacker.team);
        if (helper) helper.assists += 1;
      });
      target.damageLog = {};

      if (attacker.cls === 'vanguard' || attacker.cls === 'archer') {
        attacker.killBoostTimer = 5.0;
        addText(attacker.x, attacker.y - 86, 'HỒI TL +5/s!', '#fbbf24', 11.5);
      } else if (attacker.cls === 'mage') {
        attacker.res = Math.min(attacker.maxRes, attacker.res + 5);
        addText(attacker.x, attacker.y - 86, '+5 MANA', '#a78bfa', 12);
      }

      attacker.multiKillCount = attacker.multiKillTimer > 0 ? attacker.multiKillCount + 1 : 1;
      attacker.multiKillTimer = 7.5;

      const enemyTeamHeroes = state.heroes.filter(x => x.team === target.team);
      const isTeamWipe = state.playMode === '3v3' && enemyTeamHeroes.length >= 2 && enemyTeamHeroes.every(x => x.downed);

      if (isTeamWipe) triggerAnnouncer('clean', attacker.name, attacker.team);
      else if (attacker.multiKillCount >= 3) triggerAnnouncer('triple', attacker.name, attacker.team);
      else if (attacker.multiKillCount === 2) triggerAnnouncer('double', attacker.name, attacker.team);

      if (state.playMode === '3v3') {
        if (attacker.team === 'blue') state.scoreBlue++;
        else state.scoreRed++;
        if (state.uiHooks.onScoreClock) state.uiHooks.onScoreClock();
        pushKillfeed(attacker, target, isExecute ? '💀' : (isHeadshot ? '🎯' : ''));
        if (state.scoreBlue >= WIN_KILLS || state.scoreRed >= WIN_KILLS) {
          finishMatch(state.scoreBlue >= WIN_KILLS ? 'blue' : 'red');
        }
      } else {
        pushKillfeed(attacker, target, isExecute ? '💀' : (isHeadshot ? '🎯' : ''));
      }
    }
  }
  return dmg;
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
    Math.hypot(cur.x - aimWx, (cur.y - 36) - aimWy) < Math.hypot(best.x - aimWx, (best.y - 36) - aimWy) ? cur : best
  , valid[0]);
}

export function findClericCursorTarget(cleric, tx, ty) {
  const allies = state.heroes.filter(a => a.team === cleric.team && a !== cleric && !a.hazardDead);
  if (allies.length === 0) return null;
  return allies.reduce((best, cur) =>
    Math.hypot(cur.x - tx, (cur.y - 36) - ty) < Math.hypot(best.x - tx, (best.y - 36) - ty) ? cur : best
  , allies[0]);
}

// Launch Vanguard's Hold-R Charged Spear Ultimate (Guaranteed Homing Hit on Cursor-Locked Enemy!)
export function launchVanguardSpearUlt(h, aimWx = state.mouse.wx, aimWy = state.mouse.wy) {
  if (!h.spearUltAiming) return;
  const charge = clamp(h.spearUltCharge, 0, 1);
  h.spearUltAiming = false;
  h.spearUltCharge = 0;

  const noCd = isPracticeNoCd(h);
  if (!noCd) h.cdR = CLASSES.vanguard.cdR;

  const minR = CLASSES.vanguard.spearMinRange;
  const maxR = CLASSES.vanguard.spearMaxRange;
  const travelRange = minR + charge * (maxR - minR);
  const lockedEnemy = findVanguardUltTarget(h, aimWx, aimWy, travelRange);

  const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
  const ang = lockedEnemy
    ? Math.atan2((lockedEnemy.y - 36) - shoulderY, lockedEnemy.x - h.x)
    : h.aimAngle;
  h.facing = Math.cos(ang) >= 0 ? 1 : -1;

  const sx = h.x + Math.cos(ang) * 30;
  const sy = shoulderY + Math.sin(ang) * 20;
  const speed = 1320 + charge * 420;
  const dmg = Math.round(68 + charge * 46);

  h.spearThrowAnim = 0.42; // Dramatic spear throw follow-through animation!
  h.attackAnim = 0.42;
  h.attackAnimMax = 0.42;
  playSfx('spear_throw');
  addText(h.x, h.y - 88, lockedEnemy ? `🔱 PHÓNG THƯƠNG → ${lockedEnemy.name}!` : '🔱 PHÓNG THẦN THƯƠNG!', '#fb7185', 14);
  spawnParticles(sx, sy, 16, '#fbbf24', 180, 4.4, 40);

  state.projectiles.push({
    kind: 'spear_ult',
    team: h.team,
    owner: h,
    x: sx,
    y: sy,
    startX: sx,
    startY: sy,
    maxDist: travelRange + 140,
    targetId: lockedEnemy ? lockedEnemy.id : null, // Guaranteed homing lock onto cursor target!
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    speed,
    gravity: 0,
    r: 13,
    dmg,
    color: '#fb7185',
    life: 2.4,
    blocksOnTerrain: !lockedEnemy, // Pierces terrain cleanly when locked onto cursor target so it's 100% guaranteed!
    pierceShield: true,
    hitIds: new Set(),
  });
}

// --- BASIC ATTACKS ---
export function triggerAttack(h, forcedBowPower = null) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver) return;
  const def = CLASSES[h.cls];
  const wId = def.weapons[h.weaponIdx].id;
  const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
  const muzzleX = h.x + Math.cos(h.aimAngle) * 26;
  const muzzleY = shoulderY + Math.sin(h.aimAngle) * 18;
  const infRes = isPracticeInfiniteRes(h);

  // 1. VANGUARD
  if (h.cls === 'vanguard') {
    if (h.spearUltAiming || h.swordSpinTimer > 0) return;
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) {
      if (h === state.myHero) addText(h.x, h.y - 82, 'Thiếu Thể lực (5)', '#fbbf24', 11.5);
      return;
    }
    if (!infRes) h.res -= 5;

    if (wId === 'sword') {
      h.attackCd = 0.34; h.attackAnim = 0.28; h.attackAnimMax = 0.28;
      playSfx('sword');
      addShockwave({ x: h.x + h.facing * 40, y: shoulderY, r: 10, maxR: 58, color: '#93c5fd', life: 0.18, maxLife: 0.18, arc: true, dir: h.facing });
      let hitAny = false;
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.abs(en.x - (h.x + h.facing * 42)) < 68 && Math.abs(en.y - h.y) < 68) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36, state.activeMapId)) {
            const dealt = applyDamage(en, h, 38, { knockX: h.facing * 125, isMeleeOrArrow: true });
            if (dealt > 0) hitAny = true;
          }
        }
      });
      if (hitAny && Math.random() < 0.25 && (h.cdQ > 0 || h.cdR > 0)) {
        h.cdQ = Math.max(0, h.cdQ - CLASSES.vanguard.cdQ * 0.25);
        h.cdR = Math.max(0, h.cdR - CLASSES.vanguard.cdR * 0.25);
        addText(h.x, h.y - 90, '⏱️ -25% HỒI CHIÊU!', '#38bdf8', 12.5);
      }
    } else if (wId === 'spear') {
      // Longest basic melee reach (175px!) + Q 2s glowing empower bonus dmg (+42)!
      const empowered = h.qEmpowerTimer > 0;
      const bonusDmg = empowered ? 42 : 0;
      h.attackCd = 0.38; h.attackAnim = 0.32; h.attackAnimMax = 0.32;
      playSfx(empowered ? 'empower' : 'spear');
      const tipX = h.x + Math.cos(h.aimAngle) * 145;
      const tipY = shoulderY + Math.sin(h.aimAngle) * 90;
      spawnParticles(tipX, tipY, empowered ? 14 : 7, empowered ? '#fde047' : '#e2e8f0', 120, 3.4, 40);
      if (empowered) {
        addShockwave({ x: tipX, y: tipY, r: 10, maxR: 62, color: '#fde047', life: 0.22, maxLife: 0.22 });
        h.qEmpowerTimer = 0; // Consumed on next basic attack!
      }
      state.heroes.forEach(en => {
        const dx = en.x - h.x;
        if (en.team !== h.team && !en.downed && dx * h.facing > -12 && Math.abs(dx) < 175 && Math.abs(en.y - h.y) < 72) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36, state.activeMapId)) {
            const dealt = applyDamage(en, h, 31 + bonusDmg, {
              knockX: h.facing * 265, isMeleeOrArrow: true,
              tag: empowered ? '✨ THƯƠNG CƯỜNG HÓA!' : 'ĐÂM XA!',
              color: empowered ? '#fde047' : '#38bdf8',
            });
            if (dealt > 0 && Math.random() < 0.25) {
              applyHeal(h, Math.max(15, Math.round(dealt * 0.6)), '🩸 HÚT MÁU!');
            }
          }
        }
      });
    } else if (wId === 'hammer') {
      // Q is ALWAYS-ON PASSIVE: AoE surrounding smash + 25% Stun!
      h.attackCd = 0.78; h.attackAnim = 0.48; h.attackAnimMax = 0.48;
      playSfx('hammer');
      if (h === state.myHero) state.screenShake = Math.max(state.screenShake, 8);
      const slamX = h.x + h.facing * 36;
      addShockwave({ x: slamX, y: h.y - 10, r: 14, maxR: 150, color: '#fbbf24', life: 0.34, maxLife: 0.34 });
      spawnParticles(slamX, h.y - 12, 18, '#fbbf24', 200, 4.5, 300);
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.hypot(en.x - slamX, en.y - h.y) < 152) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36, state.activeMapId)) {
            if (isRollingDodging(en)) { applyDamage(en, h, 56); return; }
            const pushDir = en.x >= slamX ? 1 : -1;
            const didStun = Math.random() < 0.25;
            if (didStun) en.stun = Math.max(en.stun, 1.35);
            applyDamage(en, h, 56, {
              knockX: pushDir * 390, knockY: -225, isMeleeOrArrow: true,
              tag: didStun ? '⚡ CHOÁNG (NỘI TẠI)!' : '💥 ĐÁNH LAN!',
              color: '#fbbf24',
            });
          }
        }
      });
    }
    return;
  }

  // 2. MAGE
  if (h.cls === 'mage') {
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) {
      if (h === state.myHero) addText(h.x, h.y - 82, 'Cần 5 Mana!', '#a78bfa', 11.5);
      return;
    }
    if (!infRes) h.res -= 5;
    h.attackCd = wId === 'staff_ice' ? 0.34 : 0.44;
    h.attackAnim = 0.25; h.attackAnimMax = 0.25;

    if (wId === 'staff_fire') {
      playSfx('fireball');
      state.projectiles.push({
        kind: 'fireball', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 630, vy: Math.sin(h.aimAngle) * 630,
        r: 11.5, color: '#f97316', life: 2.5, blocksOnTerrain: true,
      });
    } else if (wId === 'staff_ice') {
      playSfx('ice');
      state.projectiles.push({
        kind: 'icebolt', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 690, vy: Math.sin(h.aimAngle) * 690,
        r: 9.5, color: '#38bdf8', life: 2.4, blocksOnTerrain: true,
      });
    } else if (wId === 'staff_lightning') {
      playSfx('lightning');
      const firstTargets = state.heroes.filter(en =>
        en.team !== h.team && !en.downed && en.spawnPrepTimer <= 0 &&
        !(en.cls === 'archer' && en.stealthMode === 'invisible' && en.marked <= 0) &&
        Math.hypot(en.x - h.x, (en.y - 36) - shoulderY) < 470 &&
        !hitTerrainSegment(muzzleX, muzzleY, en.x, en.y - 36, state.activeMapId)
      ).sort((a, b) =>
        Math.abs(Math.atan2((a.y - 36) - shoulderY, a.x - h.x) - h.aimAngle) -
        Math.abs(Math.atan2((b.y - 36) - shoulderY, b.x - h.x) - h.aimAngle)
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
          knockX: Math.sign(currentTarget.x - curX) * 40,
          tag: hops > 0 ? '⚡ GIẬT LAN!' : '⚡ SÉT!',
          color: '#fde047',
        });
        curX = currentTarget.x; curY = currentTarget.y - 38; hops++;
        currentTarget = state.heroes.filter(en =>
          en.team !== h.team && !en.downed && !hitSet.has(en.id) &&
          Math.hypot(en.x - curX, (en.y - 36) - curY) <= 290 &&
          !hitTerrainSegment(curX, curY, en.x, en.y - 36, state.activeMapId)
        ).sort((a, b) => Math.hypot(a.x - curX, a.y - curY) - Math.hypot(b.x - curX, b.y - curY))[0] || null;
      }

      if (pts.length === 1) {
        const ex = muzzleX + Math.cos(h.aimAngle) * 320;
        const ey = muzzleY + Math.sin(h.aimAngle) * 320;
        const blk = hitTerrainSegment(muzzleX, muzzleY, ex, ey, state.activeMapId);
        pts.push(blk ? {
          x: clamp(ex, blk.x1 ?? blk.x, blk.x2 ?? (blk.x + blk.w)),
          y: clamp(ey, Math.min(blk.y1 ?? blk.y, blk.y2 ?? blk.y), Math.max(blk.y1 ?? blk.y, blk.y2 ?? (blk.y + blk.h))),
        } : { x: ex, y: ey });
      }
      addLightningArc(pts, '#38bdf8', '#ffffff', 9);
      spawnParticles(muzzleX, muzzleY, 9, '#7dd3fc', 135, 3.6, 40);
    }
    return;
  }

  // 3. CLERIC
  if (h.cls === 'cleric') {
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) {
      if (h === state.myHero) addText(h.x, h.y - 82, 'Cần 5 Mana!', '#34d399', 11.5);
      return;
    }
    if (!infRes) h.res -= 5;
    h.attackCd = 0.42; h.attackAnim = 0.30; h.attackAnimMax = 0.30;

    if (wId === 'tome_light') {
      playSfx('heal');
      state.projectiles.push({
        kind: 'holy_beam', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 760, vy: Math.sin(h.aimAngle) * 760,
        r: 8.5, color: '#fde047', life: 2.3, blocksOnTerrain: true,
      });
    } else if (wId === 'tome_wave') {
      playSfx('holy_wave');
      addShockwave({ x: h.x, y: shoulderY, r: 14, maxR: 165, color: '#34d399', life: 0.35, maxLife: 0.35 });
      spawnParticles(h.x, shoulderY, 12, '#34d399', 145, 3.8, -40);
      applyHeal(h, 16, 'Sóng Âm', h);
      state.heroes.forEach(other => {
        if (other === h || other.downed) return;
        if (Math.hypot(other.x - h.x, other.y - h.y) < 185 && !hitTerrainSegment(h.x, shoulderY, other.x, other.y - 36, state.activeMapId)) {
          if (other.team === h.team) applyHeal(other, 22, '', h);
          else applyDamage(other, h, 20, { knockX: (other.x >= h.x ? 1 : -1) * 325, tag: 'ĐẨY LÙI!', color: '#6ee7b7' });
        }
      });
    } else if (wId === 'tome_orb') {
      playSfx('heal');
      state.projectiles.push({
        kind: 'cleric_orb', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 520, vy: Math.sin(h.aimAngle) * 520 - 170,
        gravity: 560, r: 9, color: '#c084fc', life: 2.7, blocksOnTerrain: true,
      });
    }
    return;
  }

  // 4. ARCHER — v7: When in 'invisible' (Vô Hình), basic shots gain +42% speed, near-zero drop & +45% range!
  if (h.cls === 'archer') {
    const invisBoost = h.stealthMode === 'invisible';
    const spdMult = invisBoost ? 1.42 : 1.0;
    const gravMult = invisBoost ? 0.18 : 1.0;
    const lifeMult = invisBoost ? 1.45 : 1.0;

    const handleShotStealth = () => {
      if (h.stealthMode === 'stealth') breakArcherStealth(h, 'HIỆN HÌNH!');
    };

    if (wId === 'shortbow') {
      if (h.attackCd > 0) return;
      if (h.shortReload > 0) { if (h === state.myHero) addText(h.x, h.y - 82, `Nạp Cung Ngắn (${h.shortReload.toFixed(1)}s)`, '#f59e0b', 11.5); return; }
      if (h.shortAmmo <= 0) { h.shortReload = 3.0; return; }
      if (!infRes && h.res < 5) { if (h === state.myHero) addText(h.x, h.y - 82, 'Thiếu Thể lực (5)', '#fbbf24', 11.5); return; }
      if (!infRes) h.res -= 5;
      h.shortAmmo -= 1;
      if (h.shortAmmo <= 0) h.shortReload = isPracticeNoCd(h) ? 0.1 : 3.0;
      h.attackCd = 0.23; h.attackAnim = 0.22; h.attackAnimMax = 0.22;
      handleShotStealth();
      playSfx('arrow');
      state.projectiles.push({
        kind: 'arrow', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 880 * spdMult, vy: Math.sin(h.aimAngle) * 880 * spdMult,
        gravity: 120 * gravMult, r: 5, dmg: 24, color: invisBoost ? '#5eead4' : '#fde68a',
        life: 2.5 * lifeMult, blocksOnTerrain: true,
      });
    } else if (wId === 'crossbow') {
      if (h.attackCd > 0) return;
      if (h.xbowReload > 0) { if (h === state.myHero) addText(h.x, h.y - 82, `Nạp Nỏ (${h.xbowReload.toFixed(1)}s)`, '#f59e0b', 11.5); return; }
      if (h.xbowAmmo <= 0) { h.xbowReload = 3.0; return; }
      if (!infRes && h.res < 5) { if (h === state.myHero) addText(h.x, h.y - 82, 'Thiếu Thể lực (5)', '#fbbf24', 11.5); return; }
      if (!infRes) h.res -= 5;
      h.xbowAmmo -= 1;
      if (h.xbowAmmo <= 0) h.xbowReload = isPracticeNoCd(h) ? 0.1 : 3.0;
      h.attackCd = 0.34; h.attackAnim = 0.24; h.attackAnimMax = 0.24;
      handleShotStealth();
      playSfx('xbow');
      state.projectiles.push({
        kind: 'xbow_bolt', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 1020 * spdMult, vy: Math.sin(h.aimAngle) * 1020 * spdMult,
        gravity: 55 * gravMult, r: 6, dmg: 48, pierceShield: true, antiHeal: true,
        color: '#fb7185', life: 2.6 * lifeMult, blocksOnTerrain: true,
      });
    } else if (wId === 'longbow') {
      if (h.longReload > 0) { if (h === state.myHero) addText(h.x, h.y - 82, `Nạp Cung Dài (${h.longReload.toFixed(1)}s)`, '#f59e0b', 11.5); return; }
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
      playSfx('arrow');
      state.projectiles.push({
        kind: 'arrow', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * speed, vy: Math.sin(h.aimAngle) * speed,
        gravity: (power > 0.75 ? 34 : 115) * gravMult, r: 6, dmg,
        color: invisBoost ? '#5eead4' : (power > 0.8 ? '#f59e0b' : '#fef08a'),
        life: 2.9 * lifeMult, blocksOnTerrain: true,
      });
    }
  }
}

// --- SKILL Q ---
export function triggerSkillQ(h, inputDirs = null) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver) return;
  const infRes = isPracticeInfiniteRes(h), noCd = isPracticeNoCd(h);
  const map = getMap(state.activeMapId);

  if (h.cls === 'vanguard') {
    const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;
    // Hammer Q is ALWAYS-ON PASSIVE — no active cast needed!
    if (wId === 'hammer') {
      if (h === state.myHero) addText(h.x, h.y - 82, '🔨 Q là Nội Tại — Luôn bật trên đòn Búa!', '#fbbf24', 11.5);
      return;
    }
    if (h.cdQ > 0) return;

    if (wId === 'sword') {
      // Sword Q: Short forward lunge sword thrust!
      if (!noCd) h.cdQ = CLASSES.vanguard.cdQ;
      h.swordDashTimer = 0.20;
      h.swordDashDir = h.facing;
      h.swordDashHitIds = new Set();
      h.vx = h.facing * 1140;
      h.vy = 0;
      h.attackAnim = 0.26; h.attackAnimMax = 0.26;
      playSfx('sword_dash');
      h.afterimages.push({ x: h.x, y: h.y, facing: h.facing, life: 0.32, maxLife: 0.32 });
      spawnParticles(h.x, h.y - 36, 12, '#7dd3fc', 150, 3.8, 30);
      addText(h.x, h.y - 84, '⚔️ ĐỘT KÍCH KIẾM!', '#7dd3fc', 13);
    } else if (wId === 'spear') {
      // Spear Q: Glows spear for 2.0s, empowering next basic attack with bonus damage!
      if (!noCd) h.cdQ = CLASSES.vanguard.cdQ;
      h.qEmpowerTimer = 2.0;
      playSfx('empower');
      addShockwave({ x: h.x, y: h.y - 36, r: 10, maxR: 62, color: '#fde047', life: 0.26, maxLife: 0.26 });
      spawnParticles(h.x, h.y - 36, 14, '#fde047', 135, 3.8, -50);
      addText(h.x, h.y - 84, '✨ CƯỜNG HÓA THƯƠNG (2s)!', '#fde047', 13);
    }
    return;
  }

  if (h.cdQ > 0) return;

  if (h.cls === 'mage') {
    if (!infRes && h.res < 25) { if (h === state.myHero) addText(h.x, h.y - 82, 'Cần 25 Mana!', '#a78bfa', 11.5); return; }
    if (!infRes) h.res -= 25;
    if (!noCd) h.cdQ = CLASSES.mage.cdQ;
    h.afterimages.push({ x: h.x, y: h.y, facing: h.facing, life: 0.45, maxLife: 0.45 });
    spawnParticles(h.x, h.y - 38, 14, '#a855f7', 155, 3.8, 0);
    let dx = 0, dy = 0;
    if (inputDirs) { dx = inputDirs.dx; dy = inputDirs.dy; }
    else { dx = h.facing; dy = -0.25; }
    if (dx === 0 && dy === 0) { dx = Math.cos(h.aimAngle); dy = Math.sin(h.aimAngle); }
    const len = Math.hypot(dx, dy) || 1;
    h.x = clamp(h.x + (dx / len) * 210, 80, WORLD_W - 80);
    h.y = clamp(h.y + (dy / len) * 210, 140, GROUND_Y - 12);
    for (const sw of map.spawnWalls) {
      if (h.x > sw.x - 16 && h.x < sw.x + sw.w + 16 && h.y > sw.y && h.y - 64 < sw.y + sw.h) {
        h.x = dx >= 0 ? sw.x + sw.w + 22 : sw.x - 22;
      }
    }
    h.vy = Math.min(h.vy, -80);
    playSfx('blink');
    spawnParticles(h.x, h.y - 38, 16, '#38bdf8', 175, 3.8, 0);
    addText(h.x, h.y - 82, '🌀 DỊCH CHUYỂN TỨC THỜI!', '#c084fc', 12);
  } else if (h.cls === 'archer') {
    // v7 Archer Q: Forward roll dodges ALL attacks & ALL skills of all 4 classes!
    if (!noCd) h.cdQ = CLASSES.archer.cdQ;
    breakArcherStealth(h);
    h.rollTimer = 0.34;
    h.rollDir = h.facing; // Rolls FORWARD cleanly!
    h.vx = h.rollDir * (118 / 0.34);
    playSfx('roll');
    addText(h.x, h.y - 78, '✨ LỘN NÉ!', '#2dd4bf', 12.5);
    spawnParticles(h.x, h.y - 14, 10, '#5eead4', 105, 3.4, 40);
  } else if (h.cls === 'cleric') {
    if (!infRes && h.res < 25) { if (h === state.myHero) addText(h.x, h.y - 82, 'Cần 25 Mana!', '#34d399', 11.5); return; }
    if (!infRes) h.res -= 25;
    if (!noCd) h.cdQ = CLASSES.cleric.cdQ;
    const cx = clamp(h.x + h.facing * 48, 95, WORLD_W - 95);
    state.healCircles.push({ team: h.team, owner: h, x: cx, y: h.y, r: 125, life: 6.0, maxLife: 6.0, tick: 0 });
    h.attackAnim = 0.32; h.attackAnimMax = 0.32;
    playSfx('holy_wave');
    addText(cx, h.y - 80, 'VÙNG ĐẤT THẦN THÁNH!', '#34d399', 13);
    spawnParticles(cx, h.y - 8, 14, '#34d399', 120, 3.8, -100);
  }
}

// --- ULTIMATE R ---
export function triggerUltR(h, aimWx = state.mouse.wx, aimWy = state.mouse.wy) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver || h.cdR > 0) return;
  const infRes = isPracticeInfiniteRes(h), noCd = isPracticeNoCd(h);

  // 1. VANGUARD — 3 Weapon-Specific Ultimates!
  if (h.cls === 'vanguard') {
    const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;

    if (wId === 'sword') {
      // Sword R: 3.0s mobile horizontal whirlwind spin with escalating damage over time!
      if (h.swordSpinTimer > 0) return;
      if (!noCd) h.cdR = CLASSES.vanguard.cdR;
      h.swordSpinTimer = 3.0;
      h.swordSpinElapsed = 0;
      h.swordSpinTick = 0.05;
      playSfx('sword_spin');
      addText(h.x, h.y - 90, '🌀 BÃO KIẾM XOAY (3s)!', '#38bdf8', 14.5);
      return;
    }

    if (wId === 'spear') {
      // Spear R: Begin holding R to raise spear & charge range -> release R to hurl guaranteed homing hit!
      if (!h.spearUltAiming) {
        h.spearUltAiming = true;
        h.spearUltCharge = 0;
        playSfx('empower');
        if (h === state.myHero) addText(h.x, h.y - 88, '🔱 GIỮ PHÍM R VẬN SỨC → THẢ ĐỂ PHÓNG!', '#fb7185', 13);
      }
      return;
    }

    if (wId === 'hammer') {
      const target = findVanguardUltTarget(h, aimWx, aimWy);
      if (!target) {
        if (h === state.myHero) addText(h.x, h.y - 84, 'Không có địch trong tầm Xung Phong!', '#fbbf24', 11.5);
        return;
      }
      if (!noCd) h.cdR = CLASSES.vanguard.cdR;
      h.leapActive = true;
      h.leapTargetId = target.id;
      h.onGround = false;
      const dx = target.x - h.x, dy = target.y - h.y;
      h.vy = clamp(-610 + Math.min(0, dy * 0.9), -850, -470);
      h.vx = dx * 1.7;
      h.facing = dx >= 0 ? 1 : -1;
      playSfx('jump');
      addText(h.x, h.y - 88, `💥 XUNG PHONG → ${target.name}!`, '#fbbf24', 13.5);
      spawnParticles(h.x, h.y - 8, 12, '#93c5fd', 150, 4, 200);
      return;
    }
  }

  // 2. MAGE
  if (h.cls === 'mage') {
    if (!infRes && h.res < 50) { if (h === state.myHero) addText(h.x, h.y - 82, 'Cần 50 Mana!', '#a78bfa', 12); return; }
    if (!infRes) h.res -= 50;
    if (!noCd) h.cdR = CLASSES.mage.cdR;
    h.ultFloatTimer = 1.35;

    const wId = CLASSES.mage.weapons[h.weaponIdx].id;
    const center = clamp(aimWx, 260, WORLD_W - 260);
    const halfSpan = CLASSES.mage.ultWidth * 0.5;

    if (wId === 'staff_fire') {
      playSfx('fireball');
      addText(h.x, h.y - 88, '☄️ MƯA THIÊN THẠCH!', '#fb923c', 14.5);
      for (let i = 0; i < 8; i++) {
        const delay = i * 0.14;
        const tx = center - halfSpan + (i + 0.5) * (CLASSES.mage.ultWidth / 8) + (Math.random() - 0.5) * 26;
        state.projectiles.push({
          kind: 'meteor', team: h.team, owner: h,
          x: tx - 110, y: -40 - delay * 480,
          vx: 120, vy: 760, r: 17, color: '#f97316',
          life: 4.0, blocksOnTerrain: false, fromAbove: true, hitIds: new Set(),
        });
      }
    } else if (wId === 'staff_ice') {
      playSfx('blizzard');
      addText(h.x, h.y - 88, '❄️ BÃO TUYẾT!', '#7dd3fc', 14.5);
      state.blizzardZones.push({
        team: h.team, owner: h, x: center, halfW: halfSpan,
        cloudY: Math.max(120, Math.min(aimWy - 320, 320)),
        life: 3.2, maxLife: 3.2, tick: 0.08,
        flakes: Array.from({ length: 68 }, () => ({
          ox: (Math.random() - 0.5) * CLASSES.mage.ultWidth,
          y: 160 + Math.random() * (GROUND_Y - 160),
          sp: 310 + Math.random() * 240,
          sz: 3.5 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
        })),
      });
    } else if (wId === 'staff_lightning') {
      playSfx('lightning');
      addText(h.x, h.y - 88, '⚡ SẤM SÉT!', '#c084fc', 14.5);
      const count = 5;
      for (let i = 0; i < count; i++) {
        const bx = center - halfSpan + (i + 0.5) * (CLASSES.mage.ultWidth / count) + (Math.random() - 0.5) * 34;
        state.thunderStrikes.push({
          team: h.team, owner: h,
          x: clamp(bx, 110, WORLD_W - 110),
          cloudY: Math.max(110, Math.min(aimWy - 340, 290)),
          delay: 0.14 + i * 0.13,
          warnDuration: 0.20,
          flashLife: 0,
          struck: false,
        });
      }
    }
  } else if (h.cls === 'archer') {
    // v7 Archer R (Xạ Tiễn): Bigger & wider 3 piercing arrows!
    if (!noCd) h.cdR = CLASSES.archer.cdR;
    breakArcherStealth(h);
    const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
    h.attackAnim = 0.28; h.attackAnimMax = 0.28;
    playSfx('mark_ult');
    [-0.14, 0, 0.14].forEach(off => {
      const ang = h.aimAngle + off;
      state.projectiles.push({
        kind: 'mark_arrow', team: h.team, owner: h,
        x: h.x + Math.cos(ang) * 32, y: shoulderY + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 1300, vy: Math.sin(ang) * 1300,
        gravity: 0, r: 13, dmg: 26, color: '#f43f5e', // Larger hitbox + larger 3D arrow visual!
        life: 3.1, blocksOnTerrain: false, pierceAll: true, pierceShield: true, hitIds: new Set(),
      });
    });
    addText(h.x, h.y - 82, '👁️ XẠ TIỄN!', '#fb7185', 14);
    spawnParticles(h.x + h.facing * 20, shoulderY, 14, '#f43f5e', 140, 4, 30);
  } else if (h.cls === 'cleric') {
    const target = findClericCursorTarget(h, aimWx, aimWy);
    if (!target) { if (h === state.myHero) addText(h.x, h.y - 82, 'Không có đồng minh!', '#facc15', 11.5); return; }
    const hpCost = Math.round(h.maxHp * 0.25);
    if (!isPracticeGod(h) && h.hp <= 15) { if (h === state.myHero) addText(h.x, h.y - 82, 'HP quá thấp!', '#f87171', 11.5); return; }
    if (!isPracticeGod(h)) h.hp = Math.max(1, h.hp - hpCost);
    if (!noCd) h.cdR = CLASSES.cleric.cdR;
    h.attackAnim = 0.55; h.attackAnimMax = 0.55;
    playSfx('revive');
    if (!isPracticeGod(h)) addText(h.x, h.y - 82, `-${hpCost} HP (Ước Nguyện)`, '#fb7185', 12);
    addReviveBeam(target.x, target.y);
    spawnParticles(target.x, target.y - 38, 20, '#fde047', 165, 4.2, -90);
    if (target.downed) {
      target.downed = false;
      target.downedTimer = 0;
      target.spawnPrepTimer = 0;
      target.hp = Math.max(1, Math.round(target.maxHp * 0.25));
      target.healFlash = 0.9;
      target.lastHealedBy = { id: h.id, t: state.time };
      addText(target.x, target.y - 98, `👼 ƯỚC NGUYỆN HỒI SINH (+${target.hp} HP)!`, '#facc15', 14);
      pushKillfeed(h, target, '👼 Ước Nguyện!');
    } else {
      applyHeal(target, 95, 'ƯỚC NGUYỆN!', h);
    }
  }
}

export function triggerVanguardSlam(h) {
  const primaryId = h.leapTargetId;
  h.leapActive = false;
  h.leapTargetId = null;
  h.vx = 0;
  playSfx('vanguard_ult');
  if (h === state.myHero) state.screenShake = 12;

  const BLAST_R = 210;
  addShockwave({ x: h.x, y: h.y - 8, r: 16, maxR: BLAST_R, color: '#fbbf24', life: 0.44, maxLife: 0.44 });
  spawnParticles(h.x, h.y - 10, 26, '#fbbf24', 250, 5, 360);

  let primaryEnemy = state.heroes.find(en => en.id === primaryId && en.team !== h.team && !en.downed && Math.hypot(en.x - h.x, en.y - h.y) < 120);
  if (!primaryEnemy) {
    primaryEnemy = state.heroes
      .filter(en => en.team !== h.team && !en.downed && Math.hypot(en.x - h.x, en.y - h.y) < 85)
      .sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] || null;
  }

  state.heroes.forEach(en => {
    if (en.team === h.team || en.downed) return;
    const dist = Math.hypot(en.x - h.x, en.y - h.y);
    if (dist > BLAST_R) return;
    if (isRollingDodging(en)) { applyDamage(en, h, 48); return; }

    if (primaryEnemy && en.id === primaryEnemy.id) {
      en.stun = Math.max(en.stun, 2.0);
      applyDamage(en, h, 78, { knockX: 0, knockY: -120, tag: '⚡ CHOÁNG 2s!', color: '#facc15' });
    } else {
      const dir = en.x >= h.x ? 1 : -1;
      en.stun = Math.max(en.stun, 1.5);
      en.onGround = false;
      applyDamage(en, h, 48, { knockX: dir * 95, knockY: -540, tag: '🌪️ HẤT TUNG + CHOÁNG 1.5s!', color: '#fb923c' });
    }
  });
}

// Apply Player Input (NO Double-Tap S! Hold R for Vanguard Spear Ultimate!)
export function applyPlayerControl(h, inp, dt) {
  if (h.spawnPrepTimer > 0) {
    if (typeof inp.weaponIdx === 'number' && !h.weaponLocked) {
      h.weaponIdx = clamp(inp.weaponIdx, 0, CLASSES[h.cls].weapons.length - 1);
    }
    h.vx = 0; h.blocking = false; h.crouching = false;
    h.chargingBow = false; h.bowCharge = 0; h.spearUltAiming = false; h.spearUltCharge = 0;
    h.aimAngle = inp.aimAngle;
    return;
  }

  if (h.freeze > 0) {
    h.vx *= 0.6; h.blocking = false; h.chargingBow = false;
    return;
  }

  if (!h.weaponLocked && typeof inp.weaponIdx === 'number' && inp.weaponIdx !== h.weaponIdx) {
    h.weaponIdx = clamp(inp.weaponIdx, 0, CLASSES[h.cls].weapons.length - 1);
    h.chargingBow = false; h.bowCharge = 0; h.bowStaminaSpent = 0;
    h.spearUltAiming = false; h.spearUltCharge = 0; h.swordSpinTimer = 0; h.qEmpowerTimer = 0;
  }

  h.blocking = h.cls === 'vanguard' && !h.spearUltAiming && h.swordSpinTimer <= 0 && !!inp.block;
  h.aimAngle = inp.aimAngle;
  if (h.rollTimer <= 0 && !h.leapActive && h.swordDashTimer <= 0 && h.swordSpinTimer <= 0) {
    h.facing = Math.cos(h.aimAngle) >= 0 ? 1 : -1;
  }

  // v7 Vanguard Spear R: Hold R to charge range (280 -> 1180px), release R to hurl guaranteed homing spear!
  const wId = CLASSES[h.cls].weapons[h.weaponIdx].id;
  if (h.cls === 'vanguard' && wId === 'spear') {
    if (inp.rHeld && !h.spearUltAiming && h.cdR <= 0 && h.stun <= 0) {
      triggerUltR(h, inp.mouseWx, inp.mouseWy);
    }
    if (h.spearUltAiming) {
      if (inp.rHeld) {
        h.spearUltCharge = Math.min(1.0, h.spearUltCharge + dt * 0.82);
      }
      if (inp.rRelease || !inp.rHeld) {
        launchVanguardSpearUlt(h, inp.mouseWx, inp.mouseWy);
      }
    }
  }

  if (h.stun <= 0 && h.rollTimer <= 0 && !h.leapActive && h.swordDashTimer <= 0) {
    h.crouching = !!inp.crouch && h.onGround && h.swordSpinTimer <= 0;
    const baseSpd = h.swordSpinTimer > 0 ? 290 : (h.crouching ? 108 : ((h.blocking || h.spearUltAiming) ? 128 : 320));
    const spd = baseSpd * (h.slow > 0 ? 0.58 : 1.0);
    if (inp.moveL) h.vx = -spd;
    else if (inp.moveR) h.vx = spd;
    else h.vx *= Math.pow(0.0008, dt);

    if (inp.jump && h.onGround) {
      h.vy = JUMP_VEL;
      h.onGround = false;
      h.squashX = 0.86; h.squashY = 1.15;
      playSfx('jump');
      spawnParticles(h.x, h.y, 5, '#cbd5e1', 75, 3, 180);
    }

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
      dy: (inp.crouch ? 1 : 0) - (inp.jump ? 1 : 0),
    });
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
    jump: !!(state.keys['KeyW'] || state.keys['Space'] || state.keys['ArrowUp']),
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
  };
}

// Per-Hero Tick (on Host / Local)
export function updateHero(h, dt, updateBotAI) {
  if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
  if (h.healFlash > 0) h.healFlash = Math.max(0, h.healFlash - dt);
  if (h.cdQ > 0) h.cdQ = Math.max(0, h.cdQ - dt);
  if (h.cdR > 0) h.cdR = Math.max(0, h.cdR - dt);
  if (h.cdStealth > 0) h.cdStealth = Math.max(0, h.cdStealth - dt);
  if (h.attackCd > 0) h.attackCd = Math.max(0, h.attackCd - dt);
  if (h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - dt);
  if (h.killBoostTimer > 0) h.killBoostTimer = Math.max(0, h.killBoostTimer - dt);
  if (h.ultFloatTimer > 0) h.ultFloatTimer = Math.max(0, h.ultFloatTimer - dt);
  if (h.qEmpowerTimer > 0) h.qEmpowerTimer = Math.max(0, h.qEmpowerTimer - dt);
  if (h.spearThrowAnim > 0) h.spearThrowAnim = Math.max(0, h.spearThrowAnim - dt);

  // Sword Q short thrust dash hit detection
  if (h.swordDashTimer > 0) {
    h.swordDashTimer = Math.max(0, h.swordDashTimer - dt);
    h.vx = h.swordDashDir * 1140;
    if (Math.random() < 0.7) spawnParticles(h.x, h.y - 34, 2, '#7dd3fc', 95, 3.2, 20);
    state.heroes.forEach(en => {
      if (en.team !== h.team && !en.downed && h.swordDashHitIds && !h.swordDashHitIds.has(en.id)) {
        if (Math.abs(en.x - h.x) < 62 && Math.abs(en.y - h.y) < 64) {
          h.swordDashHitIds.add(en.id);
          applyDamage(en, h, 56, { knockX: h.swordDashDir * 185, tag: '⚔️ ĐỘT KÍCH!', color: '#7dd3fc' });
        }
      }
    });
    if (h.swordDashTimer <= 0) h.vx *= 0.25;
  }

  // v7 Vanguard Sword R: 3.0s Mobile Horizontal Whirlwind Spin (Escalating Damage Over Time!)
  if (h.swordSpinTimer > 0) {
    h.swordSpinTimer = Math.max(0, h.swordSpinTimer - dt);
    h.swordSpinElapsed += dt;
    h.swordSpinTick -= dt;
    if (h.swordSpinTick <= 0 && !h.downed) {
      h.swordSpinTick = 0.35;
      // Escalating damage from 18 up to 58 over the 3.0s duration!
      const prog = clamp(h.swordSpinElapsed / 3.0, 0, 1);
      const tickDmg = Math.round(18 + prog * 40);
      playSfx('sword');
      addShockwave({ x: h.x, y: h.y - 34, r: 24, maxR: 148, color: prog > 0.6 ? '#fde047' : '#38bdf8', life: 0.24, maxLife: 0.24 });
      spawnParticles(h.x, h.y - 34, 10, prog > 0.6 ? '#fde047' : '#7dd3fc', 180, 3.8, 30);
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.hypot(en.x - h.x, en.y - h.y) <= 152) {
          const dir = en.x >= h.x ? 1 : -1;
          applyDamage(en, h, tickDmg, { knockX: dir * 65, tag: `🌀 XOAY (${tickDmg})`, color: prog > 0.6 ? '#fde047' : '#38bdf8' });
        }
      });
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
      applyDamage(h, h.burnSource, 10, { tag: '🔥 CHÁY', color: '#fb923c' });
      spawnParticles(h.x, h.y - 36, 4, '#f97316', 50, 3, -70);
    }
  }
  if (h.poison > 0) {
    h.poison = Math.max(0, h.poison - dt);
    h.poisonTick -= dt;
    if (h.poisonTick <= 0 && !h.downed) {
      h.poisonTick = 0.65;
      applyDamage(h, h.poisonSource, 11, { tag: 'ĐỘC', color: '#c084fc' });
      spawnParticles(h.x, h.y - 38, 3, '#a855f7', 42, 2.8, -55);
    }
  }

  if (h.downed) {
    if (!h.hazardDead) {
      h.vx *= 0.85;
      h.vy += 1380 * dt;
      h.y = Math.min(GROUND_Y, h.y + h.vy * dt);
    }
    h.downedTimer -= dt;
    if (h.downedTimer <= 0 && !state.matchOver) {
      const def = CLASSES[h.cls];
      const map = getMap(state.activeMapId);
      const sp = h.team === 'blue' ? map.spawnBlue : map.spawnRed;
      h.downed = false; h.hazardDead = false;
      h.maxHp = def.maxHp; h.hp = def.maxHp;
      h.maxRes = def.maxRes; h.res = def.maxRes;
      h.x = sp.xMin + Math.random() * (sp.xMax - sp.xMin);
      h.y = sp.y; h.vx = 0; h.vy = 0;
      h.stun = 0; h.freeze = 0; h.slow = 0; h.burn = 0; h.poison = 0; h.antiHeal = 0; h.marked = 0;
      h.qEmpowerTimer = 0; h.swordSpinTimer = 0; h.spearUltAiming = false; h.spearUltCharge = 0;
      h.longAmmo = 1; h.longReload = 0; h.xbowAmmo = 4; h.xbowReload = 0; h.shortAmmo = 8; h.shortReload = 0;
      h.damageLog = {}; h.lastDamagedBy = null;
      if (state.playMode === '3v3') {
        h.spawnPrepTimer = SPAWN_PREP_TIME;
        h.weaponLocked = false;
        h.aiPickedSpawnWeapon = false;
        if (h === state.myHero && state.uiHooks.onRebuildHud) state.uiHooks.onRebuildHud();
        addText(h.x, h.y - 80, '🛡️ CHỌN VŨ KHÍ (5s)', '#fde047', 13);
      } else {
        addText(h.x, h.y - 78, 'HỒI SINH!', '#38bdf8', 13);
      }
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
    state.pendingActions = { q: false, r: false, rRelease: false, f: false, tapAttack: false, bowRelease: false };
  } else if (!h.isBot && h.clientId) {
    const rInp = state.remoteInputs.get(h.clientId);
    if (rInp) {
      applyPlayerControl(h, rInp, dt);
      rInp.q = false; rInp.r = false; rInp.rRelease = false; rInp.f = false;
      rInp.tapAttack = false; rInp.bowRelease = false;
    }
  } else {
    updateBotAI(h, dt);
  }

  if (h.rollTimer > 0) h.rollTimer = Math.max(0, h.rollTimer - dt);

  const def = CLASSES[h.cls];
  if (isPracticeInfiniteRes(h)) {
    h.res = h.maxRes;
  } else if (def.resType === 'stamina') {
    const isStill = Math.abs(h.vx) < 18 && h.onGround;
    const rate = (isStill || h.crouching || h.killBoostTimer > 0) ? 5 : 2;
    if (!h.chargingBow) h.res = Math.min(h.maxRes, h.res + rate * dt);
  } else {
    h.res = Math.min(h.maxRes, h.res + (h.cls === 'mage' ? 6.5 : 7.0) * dt);
  }
  if (isPracticeNoCd(h)) { h.cdQ = 0; h.cdR = 0; h.cdStealth = 0; }

  // Archer Passive: Crouch still 1.5s -> Vô Hình!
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
            if (h === state.myHero) addText(h.x, h.y - 80, '👻 VÔ HÌNH (+TẦM BẮN)!', '#2dd4bf', 13);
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
      playSfx('jumppad');
      spawnParticles(jp.x, jp.y - 6, 10, '#38bdf8', 145, 3.8, -120);
    },
    triggerHazardDeath
  );
}

// Update World Combat Systems
export function updateCombatSystems(dt) {
  state.healthPickups.forEach(pk => {
    if (!pk.active) {
      pk.respawnTimer -= dt;
      if (pk.respawnTimer <= 0) {
        const fresh = spawnPickupOnSide(pk.side, state.activeMapId);
        pk.x = fresh.x; pk.y = fresh.y; pk.active = true;
        spawnParticles(pk.x, pk.y, 10, '#34d399', 100, 3.6, -60);
      }
      return;
    }
    for (const h of state.heroes) {
      if (h.downed || h.spawnPrepTimer > 0 || h.hp >= h.maxHp) continue;
      if (Math.hypot(h.x - pk.x, (h.y - 34) - pk.y) < 38) {
        pk.active = false;
        pk.respawnTimer = 9.0;
        playSfx('pickup');
        applyHeal(h, PICKUP_HEAL_AMOUNT);
        spawnParticles(pk.x, pk.y, 14, '#fde047', 150, 4, -80);
        break;
      }
    }
  });

  state.healCircles.forEach(c => {
    c.life -= dt; c.tick -= dt;
    state.heroes.forEach(h => {
      if (!h.downed && h.team !== c.team && !isRollingDodging(h) && Math.abs(h.x - c.x) < c.r && Math.abs(h.y - c.y) < 76) {
        h.slow = Math.max(h.slow, 0.35);
      }
    });
    if (c.tick <= 0) {
      c.tick = 0.65;
      spawnParticles(c.x + (Math.random() - 0.5) * c.r * 1.5, c.y - 6, 4, '#34d399', 45, 3, -80);
      state.heroes.forEach(h => {
        if (h.downed) return;
        if (Math.abs(h.x - c.x) < c.r && Math.abs(h.y - c.y) < 76) {
          if (h.team === c.team) { if (h.hp < h.maxHp) applyHeal(h, 15, '', c.owner); }
          else {
            applyDamage(h, c.owner, 11, { tag: 'ĐỘC', color: '#c084fc' });
            spawnParticles(h.x, h.y - 36, 4, '#a855f7', 50, 3, -65);
          }
        }
      });
    }
  });
  state.healCircles = state.healCircles.filter(c => c.life > 0);

  // Mage Ice Ult — BÃO TUYẾT (Snow falls from clouds above! 25% freeze, 13 dmg/tick)
  state.blizzardZones.forEach(bz => {
    bz.life -= dt;
    bz.tick -= dt;
    const cloudY = bz.cloudY || 220;
    bz.flakes.forEach(fl => {
      fl.y += fl.sp * dt;
      fl.ox -= 75 * dt;
      fl.rot += dt * 3.5;
      if (fl.y > GROUND_Y) fl.y = cloudY + Math.random() * 28;
      if (fl.ox < -bz.halfW) fl.ox = bz.halfW;
    });
    if (bz.tick <= 0) {
      bz.tick = 0.6;
      state.heroes.forEach(en => {
        if (en.team !== bz.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - bz.x) <= bz.halfW && en.y > cloudY) {
          if (isRollingDodging(en)) { applyDamage(en, bz.owner, 13); return; }
          en.slow = Math.max(en.slow, 2.5);
          const didFreeze = Math.random() < 0.25;
          if (didFreeze) {
            en.freeze = Math.max(en.freeze, 1.2);
            playSfx('freeze');
            spawnParticles(en.x, en.y - 36, 10, '#bae6fd', 120, 3.8, 50);
          }
          applyDamage(en, bz.owner, 13, {
            pierceShield: true,
            tag: didFreeze ? '❄️ ĐÓNG BĂNG!' : '❄️ BÃO TUYẾT',
            color: '#7dd3fc',
          });
        }
      });
    }
  });
  state.blizzardZones = state.blizzardZones.filter(bz => bz.life > 0);

  // Mage Lightning Ult — SẤM SÉT (Strikes down from storm clouds with bright jagged 3D lightning!)
  state.thunderStrikes.forEach(ts => {
    const cloudY = ts.cloudY || 180;
    if (!ts.struck) {
      ts.delay -= dt;
      if (ts.delay <= 0) {
        ts.struck = true;
        ts.flashLife = 0.42;
        playSfx('thunder');
        if (state.myHero && Math.abs(state.myHero.x - ts.x) < 750) state.screenShake = Math.max(state.screenShake, 9);
        addShockwave({ x: ts.x, y: GROUND_Y - 8, r: 14, maxR: 115, color: '#c084fc', life: 0.34, maxLife: 0.34 });
        spawnParticles(ts.x, GROUND_Y - 14, 18, '#e0f2fe', 230, 4.6, 220);

        const boltPts = [];
        for (let y = cloudY; y <= GROUND_Y; y += 85) {
          boltPts.push({ x: ts.x + (y === cloudY || y >= GROUND_Y ? 0 : (Math.random() - 0.5) * 44), y });
        }
        boltPts.push({ x: ts.x, y: GROUND_Y });
        addLightningArc(boltPts, '#a855f7', '#ffffff', 13);

        const directHits = [];
        state.heroes.forEach(en => {
          if (en.team !== ts.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - ts.x) <= 78) {
            directHits.push(en);
            applyDamage(en, ts.owner, 64, { pierceShield: true, tag: '⚡ SẤM SÉT!', color: '#e879f9' });
          }
        });

        const chainedIds = new Set(directHits.map(e => e.id));
        directHits.forEach(src => {
          state.heroes.forEach(other => {
            if (other.team !== ts.team && !other.downed && other.spawnPrepTimer <= 0 && !chainedIds.has(other.id)) {
              if (Math.hypot(other.x - src.x, other.y - src.y) <= 300) {
                chainedIds.add(other.id);
                addLightningArc([{ x: src.x, y: src.y - 38 }, { x: other.x, y: other.y - 38 }], '#38bdf8', '#ffffff', 8.5);
                applyDamage(other, ts.owner, 34, { pierceShield: true, tag: '⚡ GIẬT LAN!', color: '#7dd3fc' });
              }
            }
          });
        });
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

    // Guaranteed Homing Tracking for Vanguard's Locked Spear Ult!
    if (p.kind === 'spear_ult' && p.targetId) {
      const tgt = state.heroes.find(h => h.id === p.targetId && !h.downed);
      if (tgt) {
        const dx = tgt.x - p.x;
        const dy = (tgt.y - 36) - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = p.speed || 1450;
        p.vx = (dx / dist) * spd;
        p.vy = (dy / dist) * spd;
      }
    }

    // Continuous flame / frost / light trail particles for Mage Fireball, Ice Crystal, Meteor & Cleric Holy Beam!
    if (p.kind === 'fireball' || p.kind === 'meteor') {
      if (Math.random() < 0.85) {
        state.particles.push({
          x: p.x + (Math.random() - 0.5) * 10, y: p.y + (Math.random() - 0.5) * 10,
          vx: -p.vx * 0.14 + (Math.random() - 0.5) * 45, vy: -p.vy * 0.14 - 35,
          size: p.kind === 'meteor' ? 6.5 : 4.8,
          color: Math.random() < 0.45 ? '#fde047' : '#f97316',
          gravity: -60, life: 0.24, maxLife: 0.24,
        });
      }
    } else if (p.kind === 'icebolt' && Math.random() < 0.65) {
      state.particles.push({
        x: p.x, y: p.y, vx: (Math.random() - 0.5) * 35, vy: (Math.random() - 0.5) * 35,
        size: 3.4, color: '#bae6fd', gravity: 20, life: 0.22, maxLife: 0.22,
      });
    } else if (p.kind === 'holy_beam' && Math.random() < 0.65) {
      state.particles.push({
        x: p.x, y: p.y, vx: (Math.random() - 0.5) * 28, vy: -25,
        size: 3.4, color: '#fef08a', gravity: -20, life: 0.22, maxLife: 0.22,
      });
    }

    const prevX = p.x, prevY = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt;

    let remove = p.life <= 0 || p.x < 10 || p.x > WORLD_W - 10 || p.y > GROUND_Y + 40;

    if (!remove && p.kind === 'spear_ult' && !p.targetId && Math.hypot(p.x - p.startX, p.y - p.startY) >= p.maxDist) {
      remove = true;
      spawnParticles(p.x, p.y, 12, '#fb7185', 140, 3.8, 120);
    }

    if (!remove && p.blocksOnTerrain && hitTerrainSegment(prevX, prevY, p.x, p.y, state.activeMapId)) {
      remove = true;
      spawnParticles(p.x, p.y, 7, '#cbd5e1', 110, 3.2, 200);
      if (p.kind === 'fireball') {
        playSfx('explode');
        addShockwave({ x: p.x, y: p.y, r: 8, maxR: 84, color: '#f97316', life: 0.25, maxLife: 0.25 });
      }
    }

    if (p.kind === 'meteor') {
      for (const en of state.heroes) {
        if (en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && !p.hitIds.has(en.id) && Math.hypot(en.x - p.x, (en.y - 36) - p.y) < 42) {
          p.hitIds.add(en.id);
          if (isRollingDodging(en)) { applyDamage(en, p.owner, 44); continue; }
          en.burn = 3.2; en.burnTick = 0.45; en.burnSource = p.owner;
          playSfx('explode');
          addShockwave({ x: p.x, y: p.y, r: 10, maxR: 86, color: '#f97316', life: 0.28, maxLife: 0.28 });
          applyDamage(en, p.owner, 44, { knockX: (en.x >= p.x ? 1 : -1) * 90, pierceShield: true, tag: '☄️ THIÊU ĐỐT!', color: '#fb923c' });
        }
      }
      if (p.y >= GROUND_Y - 4) {
        remove = true;
        playSfx('explode');
        state.screenShake = Math.max(state.screenShake, 6);
        addShockwave({ x: p.x, y: GROUND_Y - 6, r: 10, maxR: 98, color: '#f97316', life: 0.34, maxLife: 0.34 });
        spawnParticles(p.x, GROUND_Y - 8, 16, '#fb923c', 195, 4.6, 290);
        state.heroes.forEach(en => {
          if (en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && !p.hitIds.has(en.id) && Math.hypot(en.x - p.x, (en.y - 34) - GROUND_Y) < 104) {
            if (isRollingDodging(en)) { applyDamage(en, p.owner, 42); return; }
            en.burn = 3.2; en.burnTick = 0.45; en.burnSource = p.owner;
            applyDamage(en, p.owner, 42, { knockX: (en.x >= p.x ? 1 : -1) * 90, pierceShield: true, tag: '☄️ THIÊU ĐỐT!', color: '#fb923c' });
          }
        });
      }
    }

    if (!remove && p.kind === 'bounce_heal' && p.target) {
      const tx = p.target.x, ty = p.target.y - 36;
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
      p.vx += (dx / d * 620 - p.vx) * Math.min(1, dt * 8);
      p.vy += (dy / d * 620 - p.vy) * Math.min(1, dt * 8);
      if (d < 28) { applyHeal(p.target, 24, '', p.owner); remove = true; }
    }

    if (!remove && p.kind === 'cleric_orb') {
      for (const a of state.heroes) {
        if (a.team === p.team && a !== p.owner && !a.downed && rectHitPoint(getBodyBox(a), p.x, p.y, 9)) {
          applyHeal(a, 32, '', p.owner); remove = true; break;
        }
      }
    }

    if (!remove && p.kind !== 'meteor' && p.kind !== 'bounce_heal') {
      for (const en of state.heroes) {
        if (en.team === p.team || en.downed) continue;
        // If homing spear ult is locked onto a target, prioritize hitting that locked target cleanly!
        if (p.kind === 'spear_ult' && p.targetId && en.id !== p.targetId) continue;

        const head = getHeadPos(en);
        const hitHead = Math.hypot(p.x - head.x, p.y - head.y) <= head.r + p.r;
        const hitBody = rectHitPoint(getBodyBox(en), p.x, p.y, p.r * 0.75);
        if (!hitHead && !hitBody) continue;

        if (p.kind === 'spear_ult') {
          if (isRollingDodging(en)) {
            applyDamage(en, p.owner, p.dmg);
            remove = true;
            break;
          }
          en.antiHeal = 6.0;
          const shouldExecute = (en.hp / en.maxHp) < 0.10 || ((en.hp - p.dmg) / en.maxHp) < 0.10;
          if (shouldExecute) {
            playSfx('execute');
            if (state.myHero === p.owner) state.screenShake = 11;
            addShockwave({ x: en.x, y: en.y - 36, r: 12, maxR: 130, color: '#f43f5e', life: 0.4, maxLife: 0.4 });
            addReviveBeam(en.x, en.y);
            applyDamage(en, p.owner, 9999, { isExecute: true, pierceShield: true, tag: '💀 KẾT LIỄU (<10% HP)!', color: '#f43f5e' });
          } else {
            applyDamage(en, p.owner, p.dmg, {
              knockX: Math.sign(p.vx) * 210, pierceShield: true,
              tag: '🔱 THẦN THƯƠNG (-30% HỒI MÁU)!', color: '#fb7185',
            });
          }
          remove = true;
        } else if (p.kind === 'mark_arrow') {
          if (!p.hitIds.has(en.id)) {
            p.hitIds.add(en.id);
            if (isRollingDodging(en)) { applyDamage(en, p.owner, p.dmg); continue; }
            en.marked = 6.5;
            en.markedByTeam = p.team;
            const wasHidden = en.cls === 'archer' && (en.stealthMode !== 'none' || en.stealthLevel > 0.25);
            if (wasHidden) breakArcherStealth(en, '👁️ LỘ DIỆN!');
            applyDamage(en, p.owner, p.dmg, {
              pierceShield: true, isHeadshot: hitHead,
              tag: wasHidden ? '👁️ PHÁ ẨN THÂN!' : '👁️ ĐÁNH DẤU!',
              color: '#fb7185',
            });
            spawnParticles(en.x, en.y - 38, 10, '#f43f5e', 115, 3.4, 40);
          }
          continue;
        } else if (p.kind === 'fireball') {
          playSfx('explode');
          addShockwave({ x: p.x, y: p.y, r: 8, maxR: 92, color: '#f97316', life: 0.3, maxLife: 0.3 });
          spawnParticles(p.x, p.y, 18, '#f97316', 190, 4.6, 140);
          state.heroes.forEach(o => {
            if (o.team !== p.team && !o.downed && Math.hypot(o.x - p.x, (o.y - 36) - p.y) < 98 && !hitTerrainSegment(p.x, p.y, o.x, o.y - 36, state.activeMapId)) {
              if (isRollingDodging(o)) { applyDamage(o, p.owner, 32); return; }
              if (Math.random() < 0.25) {
                o.burn = 3.0; o.burnTick = 0.45; o.burnSource = p.owner;
                addText(o.x, o.y - 88, '🔥 THIÊU ĐỐT (-30% HỒI MÁU)!', '#fb923c', 11.5);
              }
              applyDamage(o, p.owner, 32, { knockX: Math.sign(o.x - p.x || 1) * 70, tag: 'NỔ LAN', color: '#fb923c' });
            }
          });
          remove = true;
        } else if (p.kind === 'icebolt') {
          if (isRollingDodging(en)) { applyDamage(en, p.owner, 24); remove = true; break; }
          en.slow = 2.8;
          const didFreeze = Math.random() < 0.25;
          if (didFreeze) {
            en.freeze = 1.0;
            playSfx('freeze');
            addText(en.x, en.y - 88, '🧊 ĐÓNG BĂNG 1s!', '#7dd3fc', 13);
            spawnParticles(en.x, en.y - 36, 14, '#bae6fd', 145, 4, 60);
          }
          applyDamage(en, p.owner, 24, { knockX: Math.sign(p.vx) * 35, tag: didFreeze ? 'ĐÓNG BĂNG!' : 'LÀM CHẬM', color: '#38bdf8' });
          remove = true;
        } else if (p.kind === 'holy_beam') {
          const dealt = applyDamage(en, p.owner, 26, { knockX: Math.sign(p.vx) * 30, tag: 'TIA SÁNG', color: '#fde047' });
          if (dealt > 0) {
            const wounded = state.heroes.filter(a => a.team === p.team && !a.downed && a !== p.owner).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
            if (wounded) {
              state.projectiles.push({ kind: 'bounce_heal', team: p.team, owner: p.owner, x: en.x, y: en.y - 38, vx: 0, vy: -120, target: wounded, r: 7, color: '#34d399', life: 2.5 });
            }
          }
          remove = true;
        } else if (p.kind === 'cleric_orb') {
          if (isRollingDodging(en)) { applyDamage(en, p.owner, 18); remove = true; break; }
          en.poison = 4.0; en.poisonTick = 0.2; en.poisonSource = p.owner;
          applyDamage(en, p.owner, 18, { tag: 'TRÚNG ĐỘC!', color: '#c084fc' });
          remove = true;
        } else if (p.kind === 'arrow' || p.kind === 'xbow_bolt') {
          if (isRollingDodging(en)) { applyDamage(en, p.owner, p.dmg); remove = true; break; }
          if (p.antiHeal) {
            en.antiHeal = 5.0;
            addText(en.x, en.y - 88, '💔 -30% HỒI MÁU!', '#fb7185', 11.5);
          }
          applyDamage(en, p.owner, p.dmg, {
            knockX: Math.sign(p.vx) * 75,
            pierceShield: !!p.pierceShield,
            isHeadshot: hitHead,
            isMeleeOrArrow: true,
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

export function stepVisualFX(dt) {
  state.particles.forEach(pt => { pt.life -= dt; pt.vy += pt.gravity * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; });
  state.particles = state.particles.filter(pt => pt.life > 0);
  state.floatingTexts.forEach(ft => { ft.life -= dt; ft.y += ft.vy * dt; ft.vy *= 0.94; });
  state.floatingTexts = state.floatingTexts.filter(ft => ft.life > 0);
  state.lightningArcs.forEach(a => a.life -= dt);
  state.lightningArcs = state.lightningArcs.filter(a => a.life > 0);
  state.reviveBeams.forEach(b => b.life -= dt);
  state.reviveBeams = state.reviveBeams.filter(b => b.life > 0);
  state.shockwaves.forEach(s => { s.life -= dt; s.r += (s.maxR - s.r) * Math.min(1, dt * 14); });
  state.shockwaves = state.shockwaves.filter(s => s.life > 0);
  state.killfeedItems.forEach(k => k.life -= dt);
  if (state.killfeedItems.some(k => k.life <= 0)) {
    state.killfeedItems = state.killfeedItems.filter(k => k.life > 0);
    if (state.uiHooks.onKillfeed) state.uiHooks.onKillfeed();
  }
  if (state.announcerBanner) {
    state.announcerBanner.life -= dt;
    if (state.announcerBanner.life <= 0) state.announcerBanner = null;
  }
}
