// v6 Combat Engine:
// - Vanguard (400 HP, 100 TL):
//     Q (CD 10s): Empowers next basic attack of Sword / Spear / Hammer (+bonus dmg & self-heal + weapon aura!)
//     R (CD 16s):
//       * Sword -> 2-stage R (3s window): #1 Straight Sword Dash -> #2 360° Circular AoE Whirlwind Slash!
//       * Spear -> Hold Mouse to charge range (280 -> 1020px), release to hurl War Spear toward cursor (-30% ALL heals, EXECUTES <10% HP!)
//       * Hammer -> Cursor-lock leap: primary stunned 2.0s, surrounding enemies KNOCKED UP + STUNNED 1.5s!
// - Archer (150 HP, 100 TL): Crouch 1.5s -> Vô Hình; Crouch-walk -> Tàng Hình; R Xạ Tiễn reveals & marks; "CHÍ MẠNG!"
// - Mage (200 HP, 200 MP): Ice Ult Bão Tuyết -> 25% freeze chance & lighter damage than Fire Meteor & Lightning Thunder!
// - Cleric (250 HP, 100 MP): Balanced (Q Vùng đất thần thánh, R Ước Nguyện)
// - Double-tap S drop-through restored!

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

// --- FX & AUDIO EVENT HELPERS (Syncs to Peers Automatically!) ---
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

export function addLightningArc(pts, color = '#38bdf8', coreColor = '#fef08a', width = 6.5) {
  const arc = { pts, color, coreColor, width, life: 0.28, maxLife: 0.28 };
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
    text: `${killer.name} ⚔️ ${victim.name}${note ? ' ' + note : ''}`,
    blue: killer.team === 'blue',
    life: 5.5,
  };
  state.killfeedItems.unshift(item);
  if (state.killfeedItems.length > 5) state.killfeedItems.pop();
  if (state.uiHooks.onKillfeed) state.uiHooks.onKillfeed();
  pushNetEvent({ t: 'kf', text: item.text, blue: item.blue });
}

// Unified Healing (-30% from ALL sources if Crossbow/Spear Ult antiHeal OR Mage Fire Burn!)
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

export function applyDamage(target, attacker, rawDmg, opts = {}) {
  if (!target || target.downed || state.matchOver) return 0;

  if (target.spawnPrepTimer > 0) {
    addText(target.x, target.y - 74, '🛡️ BẤT TỬ CỨ ĐIỂM', '#fde047', 11);
    return 0;
  }

  const {
    knockX = 0,
    knockY = 0,
    pierceShield = false,
    isHeadshot = false,
    isMeleeOrArrow = false,
    isExecute = false,
    tag = '',
    color = '#fef08a',
  } = opts;

  if (!isExecute && target.cls === 'archer' && target.rollTimer > 0 && isMeleeOrArrow) {
    addText(target.x, target.y - 74, 'NÉ ĐÒN!', '#2dd4bf', 12.5);
    return 0;
  }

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

  // Vanguard right-click shield block (-60% frontal dmg, 5 stamina)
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
    target.downedTimer = 5.0;
    target.deaths += 1;
    target.blocking = false;
    target.chargingBow = false;
    target.bowCharge = 0;
    target.spearUltAiming = false;
    target.spearUltCharge = 0;
    target.rComboWindow = 0;
    target.qEmpowerTimer = 0;
    target.stealthMode = 'none';
    target.stealthLevel = 0;
    target.crouchStillTimer = 0;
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

export function findVanguardUltTarget(v, aimWx, aimWy) {
  const maxR = CLASSES.vanguard.ultRange;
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
  const allies = state.heroes.filter(a => a.team === cleric.team && a !== cleric);
  if (allies.length === 0) return null;
  return allies.reduce((best, cur) =>
    Math.hypot(cur.x - tx, (cur.y - 36) - ty) < Math.hypot(best.x - tx, (best.y - 36) - ty) ? cur : best
  , allies[0]);
}

// Launch Vanguard's Charged Spear Ultimate toward cursor!
export function launchVanguardSpearUlt(h) {
  if (!h.spearUltAiming) return;
  const charge = clamp(h.spearUltCharge, 0, 1);
  h.spearUltAiming = false;
  h.spearUltCharge = 0;

  const noCd = isPracticeNoCd(h);
  if (!noCd) h.cdR = CLASSES.vanguard.cdR;

  const minR = CLASSES.vanguard.spearMinRange;
  const maxR = CLASSES.vanguard.spearMaxRange;
  const travelRange = minR + charge * (maxR - minR);
  const speed = 1080 + charge * 460;
  const dmg = Math.round(56 + charge * 46);
  const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
  const sx = h.x + Math.cos(h.aimAngle) * 28;
  const sy = shoulderY + Math.sin(h.aimAngle) * 20;

  h.attackAnim = 0.36;
  h.attackAnimMax = 0.36;
  playSfx('spear_throw');
  addText(h.x, h.y - 84, `🔱 PHÓNG THẦN THƯƠNG (${Math.round(travelRange / 36)}m)!`, '#fb7185', 13.5);
  spawnParticles(sx, sy, 14, '#fbbf24', 170, 4.2, 40);

  state.projectiles.push({
    kind: 'spear_ult',
    team: h.team,
    owner: h,
    x: sx,
    y: sy,
    startX: sx,
    startY: sy,
    maxDist: travelRange,
    vx: Math.cos(h.aimAngle) * speed,
    vy: Math.sin(h.aimAngle) * speed,
    gravity: 0,
    r: 11,
    dmg,
    color: '#fb7185',
    life: 2.2,
    blocksOnTerrain: true,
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

  // 1. VANGUARD (with v6 Q Empower bonus dmg + self-heal across ALL 3 weapons!)
  if (h.cls === 'vanguard') {
    if (h.spearUltAiming) return; // LMB is charging Spear Ult!
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) {
      if (h === state.myHero) addText(h.x, h.y - 82, 'Thiếu Thể lực (5)', '#fbbf24', 11.5);
      return;
    }
    if (!infRes) h.res -= 5;

    const empowered = h.qEmpowerTimer > 0;
    const bonusDmg = empowered ? 32 : 0;
    const empTag = empowered ? '✨ CƯỜNG HÓA!' : '';
    let hitAny = false;

    if (wId === 'sword') {
      h.attackCd = 0.34; h.attackAnim = 0.28; h.attackAnimMax = 0.28;
      playSfx(empowered ? 'empower' : 'sword');
      addShockwave({
        x: h.x + h.facing * 38, y: shoulderY, r: 10, maxR: empowered ? 72 : 56,
        color: empowered ? '#fde047' : '#93c5fd', life: 0.2, maxLife: 0.2, arc: true, dir: h.facing,
      });
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.abs(en.x - (h.x + h.facing * 42)) < 68 && Math.abs(en.y - h.y) < 68) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36, state.activeMapId)) {
            const dealt = applyDamage(en, h, 38 + bonusDmg, {
              knockX: h.facing * 125, isMeleeOrArrow: true,
              tag: empTag, color: empowered ? '#fde047' : '#fef08a',
            });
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
      h.attackCd = 0.38; h.attackAnim = 0.30; h.attackAnimMax = 0.30;
      playSfx(empowered ? 'empower' : 'spear');
      spawnParticles(h.x + Math.cos(h.aimAngle) * 96, shoulderY + Math.sin(h.aimAngle) * 58, empowered ? 12 : 6, empowered ? '#fde047' : '#e2e8f0', 110, 3.2, 40);
      state.heroes.forEach(en => {
        const dx = en.x - h.x;
        if (en.team !== h.team && !en.downed && dx * h.facing > -10 && Math.abs(dx) < 126 && Math.abs(en.y - h.y) < 68) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36, state.activeMapId)) {
            const dealt = applyDamage(en, h, 29 + bonusDmg, {
              knockX: h.facing * 260, isMeleeOrArrow: true,
              tag: empTag || 'CHẶN!', color: empowered ? '#fde047' : '#38bdf8',
            });
            if (dealt > 0) {
              hitAny = true;
              if (Math.random() < 0.25) applyHeal(h, Math.max(14, Math.round(dealt * 0.6)), '🩸 HÚT MÁU!');
            }
          }
        }
      });
    } else if (wId === 'hammer') {
      h.attackCd = 0.78; h.attackAnim = 0.48; h.attackAnimMax = 0.48;
      playSfx('hammer');
      if (h === state.myHero) state.screenShake = Math.max(state.screenShake, empowered ? 10 : 7);
      const slamX = h.x + h.facing * 34;
      addShockwave({ x: slamX, y: h.y - 10, r: 14, maxR: empowered ? 152 : 132, color: empowered ? '#38bdf8' : '#fbbf24', life: 0.34, maxLife: 0.34 });
      spawnParticles(slamX, h.y - 12, empowered ? 22 : 14, empowered ? '#fde047' : '#fbbf24', 195, 4.4, 300);
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.hypot(en.x - slamX, en.y - h.y) < (empowered ? 152 : 134)) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 36, state.activeMapId)) {
            const pushDir = en.x >= slamX ? 1 : -1;
            const didStun = Math.random() < 0.25;
            if (didStun) en.stun = Math.max(en.stun, 1.35);
            const dealt = applyDamage(en, h, 52 + bonusDmg, {
              knockX: pushDir * 400, knockY: -220, isMeleeOrArrow: true,
              tag: didStun ? '⚡ CHOÁNG!' : (empTag || 'ĐÁNH VĂNG!'), color: '#fbbf24',
            });
            if (dealt > 0) hitAny = true;
          }
        }
      });
    }

    // Consume Q Empower on strike -> always heals Vanguard when Q strike triggers!
    if (empowered) {
      h.qEmpowerTimer = 0;
      applyHeal(h, hitAny ? 55 : 30, '✨ CHIẾN KHÍ Q!');
      spawnParticles(h.x, h.y - 36, 14, '#fde047', 135, 3.8, -60);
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
        vx: Math.cos(h.aimAngle) * 620, vy: Math.sin(h.aimAngle) * 620,
        r: 9.5, color: '#f97316', life: 2.5, blocksOnTerrain: true,
      });
    } else if (wId === 'staff_ice') {
      playSfx('ice');
      state.projectiles.push({
        kind: 'icebolt', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 700, vy: Math.sin(h.aimAngle) * 700,
        r: 8, color: '#38bdf8', life: 2.4, blocksOnTerrain: true,
      });
    } else if (wId === 'staff_lightning') {
      playSfx('lightning');
      const firstTargets = state.heroes.filter(en =>
        en.team !== h.team && !en.downed && en.spawnPrepTimer <= 0 &&
        !(en.cls === 'archer' && en.stealthMode === 'invisible' && en.marked <= 0) &&
        Math.hypot(en.x - h.x, (en.y - 36) - shoulderY) < 460 &&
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
          Math.hypot(en.x - curX, (en.y - 36) - curY) <= 280 &&
          !hitTerrainSegment(curX, curY, en.x, en.y - 36, state.activeMapId)
        ).sort((a, b) => Math.hypot(a.x - curX, a.y - curY) - Math.hypot(b.x - curX, b.y - curY))[0] || null;
      }

      if (pts.length === 1) {
        const ex = muzzleX + Math.cos(h.aimAngle) * 300;
        const ey = muzzleY + Math.sin(h.aimAngle) * 300;
        const blk = hitTerrainSegment(muzzleX, muzzleY, ex, ey, state.activeMapId);
        pts.push(blk ? {
          x: clamp(ex, blk.x1 ?? blk.x, blk.x2 ?? (blk.x + blk.w)),
          y: clamp(ey, Math.min(blk.y1 ?? blk.y, blk.y2 ?? blk.y), Math.max(blk.y1 ?? blk.y, blk.y2 ?? (blk.y + blk.h))),
        } : { x: ex, y: ey });
      }
      addLightningArc(pts, '#38bdf8', '#fef08a', 6);
      spawnParticles(muzzleX, muzzleY, 6, '#38bdf8', 110, 3, 40);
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
        vx: Math.cos(h.aimAngle) * 750, vy: Math.sin(h.aimAngle) * 750,
        r: 7, color: '#facc15', life: 2.2, blocksOnTerrain: true,
      });
    } else if (wId === 'tome_wave') {
      playSfx('holy_wave');
      addShockwave({ x: h.x, y: shoulderY, r: 14, maxR: 160, color: '#34d399', life: 0.35, maxLife: 0.35 });
      spawnParticles(h.x, shoulderY, 12, '#34d399', 145, 3.8, -40);
      applyHeal(h, 16, 'Sóng Âm', h);
      state.heroes.forEach(other => {
        if (other === h || other.downed) return;
        if (Math.hypot(other.x - h.x, other.y - h.y) < 180 && !hitTerrainSegment(h.x, shoulderY, other.x, other.y - 36, state.activeMapId)) {
          if (other.team === h.team) applyHeal(other, 22, '', h);
          else applyDamage(other, h, 20, { knockX: (other.x >= h.x ? 1 : -1) * 320, tag: 'ĐẨY LÙI!', color: '#6ee7b7' });
        }
      });
    } else if (wId === 'tome_orb') {
      playSfx('heal');
      state.projectiles.push({
        kind: 'cleric_orb', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 510, vy: Math.sin(h.aimAngle) * 510 - 170,
        gravity: 560, r: 9, color: '#c084fc', life: 2.7, blocksOnTerrain: true,
      });
    }
    return;
  }

  // 4. ARCHER
  if (h.cls === 'archer') {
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
      h.attackCd = 0.23; h.attackAnim = 0.18; h.attackAnimMax = 0.18;
      handleShotStealth();
      playSfx('arrow');
      state.projectiles.push({
        kind: 'arrow', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 860, vy: Math.sin(h.aimAngle) * 860,
        gravity: 120, r: 5, dmg: 24, color: '#fde68a', life: 2.5, blocksOnTerrain: true,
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
        vx: Math.cos(h.aimAngle) * 1020, vy: Math.sin(h.aimAngle) * 1020,
        gravity: 55, r: 6, dmg: 48, pierceShield: true, antiHeal: true,
        color: '#fb7185', life: 2.6, blocksOnTerrain: true,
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
      const speed = 760 + power * 540;
      const dmg = Math.round(32 + power * 46);
      h.attackCd = 0.22; h.attackAnim = 0.26; h.attackAnimMax = 0.26;
      h.bowCharge = 0; h.chargingBow = false; h.bowStaminaSpent = 0;
      handleShotStealth();
      playSfx('arrow');
      state.projectiles.push({
        kind: 'arrow', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * speed, vy: Math.sin(h.aimAngle) * speed,
        gravity: power > 0.75 ? 34 : 115, r: 6, dmg,
        color: power > 0.8 ? '#f59e0b' : '#fef08a', life: 2.9, blocksOnTerrain: true,
      });
    }
  }
}

// --- SKILL Q ---
export function triggerSkillQ(h, inputDirs = null) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver || h.cdQ > 0) return;
  const infRes = isPracticeInfiniteRes(h), noCd = isPracticeNoCd(h);
  const map = getMap(state.activeMapId);

  if (h.cls === 'vanguard') {
    // v6: Q empowers next basic attack of Sword / Spear / Hammer (+bonus dmg + self-heal + weapon aura!)
    if (!noCd) h.cdQ = CLASSES.vanguard.cdQ;
    h.qEmpowerTimer = 6.5;
    playSfx('empower');
    addShockwave({ x: h.x, y: h.y - 36, r: 10, maxR: 70, color: '#fde047', life: 0.3, maxLife: 0.3 });
    spawnParticles(h.x, h.y - 36, 16, '#fde047', 140, 4, -50);
    addText(h.x, h.y - 86, '✨ CƯỜNG HÓA ĐÒN ĐÁNH!', '#fde047', 13.5);
  } else if (h.cls === 'mage') {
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
    h.y = clamp(h.y + (dy / len) * 210, 140, GROUND_Y);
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
    if (!noCd) h.cdQ = CLASSES.archer.cdQ;
    breakArcherStealth(h);
    h.rollTimer = 0.32;
    h.rollDir = inputDirs ? (inputDirs.dx || h.facing) : (h.aiStrafeDir || -h.facing);
    h.vx = h.rollDir * (105 / 0.32); // ½ of Mage 210px Blink!
    playSfx('roll');
    addText(h.x, h.y - 76, 'LỘN NÉ!', '#2dd4bf', 12.5);
    spawnParticles(h.x, h.y - 14, 8, '#e2e8f0', 95, 3.2, 40);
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
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver) return;
  const infRes = isPracticeInfiniteRes(h), noCd = isPracticeNoCd(h);

  // 1. VANGUARD — 3 Weapon-Specific Ultimates (CD 16s)!
  if (h.cls === 'vanguard') {
    const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;

    if (wId === 'sword') {
      // STAGE 2: Press R within 3.0s -> 360° Circular Whirlwind AoE Slash!
      if (h.rComboWindow > 0) {
        h.rComboWindow = 0;
        if (!noCd) h.cdR = CLASSES.vanguard.cdR;
        h.swordSpinTimer = 0.38;
        h.attackAnim = 0.38; h.attackAnimMax = 0.38;
        playSfx('sword_spin');
        if (h === state.myHero) state.screenShake = Math.max(state.screenShake, 9);
        const SPIN_R = 168;
        addShockwave({ x: h.x, y: h.y - 34, r: 22, maxR: SPIN_R, color: '#38bdf8', life: 0.36, maxLife: 0.36 });
        addShockwave({ x: h.x, y: h.y - 34, r: 14, maxR: SPIN_R * 0.78, color: '#fde047', life: 0.28, maxLife: 0.28 });
        spawnParticles(h.x, h.y - 34, 24, '#38bdf8', 220, 4.4, 80);
        addText(h.x, h.y - 88, '🌀 XOAY KIẾM DIỆN RỘNG!', '#38bdf8', 14.5);

        state.heroes.forEach(en => {
          if (en.team !== h.team && !en.downed && Math.hypot(en.x - h.x, en.y - h.y) <= SPIN_R) {
            const dir = en.x >= h.x ? 1 : -1;
            applyDamage(en, h, 78, { knockX: dir * 210, knockY: -160, tag: '🌀 KIẾM VŨ AOE!', color: '#38bdf8' });
          }
        });
        return;
      }

      // STAGE 1: Hold sword straight & dash rapidly forward! Opens 3.0s window for Stage 2!
      if (h.cdR > 0) return;
      h.swordDashTimer = 0.24;
      h.swordDashDir = h.facing;
      h.swordDashHitIds = new Set();
      h.vx = h.facing * 1340;
      h.vy = 0;
      h.rComboWindow = 3.0; // 3 seconds to cast Stage 2!
      h.attackAnim = 0.28; h.attackAnimMax = 0.28;
      playSfx('sword_dash');
      h.afterimages.push({ x: h.x, y: h.y, facing: h.facing, life: 0.35, maxLife: 0.35 });
      spawnParticles(h.x, h.y - 36, 14, '#7dd3fc', 160, 4, 40);
      addText(h.x, h.y - 86, '⚔️ LƯỚT KIẾM (R lần 2: 3s)!', '#7dd3fc', 13.5);
      return;
    }

    if (wId === 'spear') {
      // Spear R: Enter Aim-Charge mode (hold LMB to extend range 280->1020px, release LMB or press R again to hurl!)
      if (h.spearUltAiming) {
        launchVanguardSpearUlt(h);
        return;
      }
      if (h.cdR > 0) return;
      h.spearUltAiming = true;
      h.spearUltCharge = 0;
      playSfx('empower');
      if (h === state.myHero) {
        addText(h.x, h.y - 88, '🔱 GIỮ CHUỘT TRÁI ĐỂ TĂNG TẦM PHÓNG THƯƠNG!', '#fb7185', 13);
      }
      return;
    }

    if (wId === 'hammer') {
      // Hammer R: Lock cursor enemy -> primary stunned 2.0s, surrounding enemies KNOCKED UP + STUNNED 1.5s!
      if (h.cdR > 0) return;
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
      h.vy = clamp(-580 + Math.min(0, dy * 0.9), -820, -450);
      h.vx = dx * 1.7;
      h.facing = dx >= 0 ? 1 : -1;
      playSfx('jump');
      addText(h.x, h.y - 88, `💥 XUNG PHONG → ${target.name}!`, '#fbbf24', 13.5);
      spawnParticles(h.x, h.y - 8, 12, '#93c5fd', 150, 4, 200);
      return;
    }
  }

  if (h.cdR > 0) return;

  // 2. MAGE — 3 Elemental Ultimates (Ice Bão Tuyết: 25% freeze + lower dmg!)
  if (h.cls === 'mage') {
    if (!infRes && h.res < 50) { if (h === state.myHero) addText(h.x, h.y - 82, 'Cần 50 Mana!', '#a78bfa', 12); return; }
    if (!infRes) h.res -= 50;
    if (!noCd) h.cdR = CLASSES.mage.cdR;
    h.ultFloatTimer = 1.35;

    const wId = CLASSES.mage.weapons[h.weaponIdx].id;
    const center = clamp(aimWx, 240, WORLD_W - 240);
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
          vx: 120, vy: 760, r: 16, color: '#f97316',
          life: 4.0, blocksOnTerrain: false, fromAbove: true, hitIds: new Set(),
        });
      }
    } else if (wId === 'staff_ice') {
      playSfx('blizzard');
      addText(h.x, h.y - 88, '❄️ BÃO TUYẾT!', '#7dd3fc', 14.5);
      state.blizzardZones.push({
        team: h.team, owner: h, x: center, halfW: halfSpan,
        life: 3.0, maxLife: 3.0, tick: 0.08,
        flakes: Array.from({ length: 48 }, () => ({
          ox: (Math.random() - 0.5) * CLASSES.mage.ultWidth,
          y: Math.random() * GROUND_Y,
          sp: 290 + Math.random() * 250,
          sz: 3 + Math.random() * 4.5,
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
          delay: 0.12 + i * 0.13,
          warnDuration: 0.18,
          flashLife: 0,
          struck: false,
        });
      }
    }
  } else if (h.cls === 'archer') {
    if (!noCd) h.cdR = CLASSES.archer.cdR;
    breakArcherStealth(h);
    const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
    h.attackAnim = 0.28; h.attackAnimMax = 0.28;
    playSfx('mark_ult');
    [-0.14, 0, 0.14].forEach(off => {
      const ang = h.aimAngle + off;
      state.projectiles.push({
        kind: 'mark_arrow', team: h.team, owner: h,
        x: h.x + Math.cos(ang) * 28, y: shoulderY + Math.sin(ang) * 18,
        vx: Math.cos(ang) * 1280, vy: Math.sin(ang) * 1280,
        gravity: 0, r: 7.5, dmg: 24, color: '#f43f5e',
        life: 3.0, blocksOnTerrain: false, pierceAll: true, pierceShield: true, hitIds: new Set(),
      });
    });
    addText(h.x, h.y - 82, '👁️ XẠ TIỄN!', '#fb7185', 13.5);
    spawnParticles(h.x + h.facing * 18, shoulderY, 12, '#f43f5e', 130, 3.6, 30);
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

// Vanguard Hammer R (Xung phong) Landing Impact:
// - Primary locked enemy: Stunned 2.0s + 78 dmg
// - Surrounding enemies within 210px: KNOCKED UP (Hất tung!) + STUNNED 1.5s!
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

    if (primaryEnemy && en.id === primaryEnemy.id) {
      en.stun = Math.max(en.stun, 2.0);
      applyDamage(en, h, 78, { knockX: 0, knockY: -120, tag: '⚡ CHOÁNG 2s!', color: '#facc15' });
    } else {
      // v6: KNOCK UP straight upward + STUN 1.5s!
      const dir = en.x >= h.x ? 1 : -1;
      en.stun = Math.max(en.stun, 1.5);
      en.onGround = false;
      applyDamage(en, h, 48, { knockX: dir * 95, knockY: -540, tag: '🌪️ HẤT TUNG + CHOÁNG 1.5s!', color: '#fb923c' });
    }
  });
}

// Apply Player Input (Restored Double-Tap S Drop-Through + Spear Ult Mouse Hold!)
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
    h.spearUltAiming = false; h.spearUltCharge = 0; h.rComboWindow = 0;
  }

  h.blocking = h.cls === 'vanguard' && !h.spearUltAiming && !!inp.block;
  h.aimAngle = inp.aimAngle;
  if (h.rollTimer <= 0 && !h.leapActive && h.swordDashTimer <= 0) {
    h.facing = Math.cos(h.aimAngle) >= 0 ? 1 : -1;
  }

  // Handle Vanguard Spear Ultimate Charging (hold LMB to grow range -> release to throw!)
  if (h.cls === 'vanguard' && h.spearUltAiming) {
    if (inp.attack) {
      h.spearUltCharge = Math.min(1.0, h.spearUltCharge + dt * 0.85);
    }
    if (inp.spearRelease) {
      launchVanguardSpearUlt(h);
    }
  }

  if (h.stun <= 0 && h.rollTimer <= 0 && !h.leapActive && h.swordDashTimer <= 0) {
    h.crouching = !!inp.crouch && h.onGround;
    const spd = (h.crouching ? 108 : ((h.blocking || h.spearUltAiming) ? 128 : 315)) * (h.slow > 0 ? 0.58 : 1.0);
    if (inp.moveL) h.vx = -spd;
    else if (inp.moveR) h.vx = spd;
    else h.vx *= Math.pow(0.0008, dt);

    // Restored Double-Tap S drops down through platforms!
    if (inp.dropTap && h.onGround && h.y < GROUND_Y - 12) {
      h.dropTimer = 0.32;
      h.onGround = false;
      h.y += 12;
      addText(h.x, h.y - 54, '↓', '#cbd5e1', 12);
    } else if (inp.jump && h.onGround) {
      h.vy = JUMP_VEL;
      h.onGround = false;
      h.squashX = 0.86; h.squashY = 1.15;
      playSfx('jump');
      spawnParticles(h.x, h.y, 5, '#cbd5e1', 75, 3, 180);
    }

    const wId = CLASSES[h.cls].weapons[h.weaponIdx].id;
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
    } else if (!h.spearUltAiming) {
      if (inp.tapAttack || (inp.attack && h.cls === 'archer' && wId === 'shortbow')) triggerAttack(h);
    }
  }

  if (inp.q) {
    triggerSkillQ(h, {
      dx: (inp.moveR ? 1 : 0) - (inp.moveL ? 1 : 0),
      dy: (inp.crouch ? 1 : 0) - (inp.jump ? 1 : 0),
    });
  }
  if (inp.r) triggerUltR(h, inp.mouseWx, inp.mouseWy);
  if (inp.f && h.cls === 'archer') {
    const wId = CLASSES.archer.weapons[h.weaponIdx].id;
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
    dropTap: state.pendingActions.dropTap,
    attack: state.mouse.down,
    tapAttack: state.pendingActions.tapAttack,
    bowRelease: state.pendingActions.bowRelease,
    spearRelease: state.pendingActions.spearRelease,
    block: state.mouse.rightDown,
    weaponIdx: state.desiredWeaponIdx !== null ? state.desiredWeaponIdx : h.weaponIdx,
    aimAngle: Math.atan2(state.mouse.wy - sy, state.mouse.wx - h.x),
    mouseWx: state.mouse.wx,
    mouseWy: state.mouse.wy,
    q: state.pendingActions.q,
    r: state.pendingActions.r,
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
  if (h.dropTimer > 0) h.dropTimer = Math.max(0, h.dropTimer - dt);
  if (h.ultFloatTimer > 0) h.ultFloatTimer = Math.max(0, h.ultFloatTimer - dt);
  if (h.qEmpowerTimer > 0) h.qEmpowerTimer = Math.max(0, h.qEmpowerTimer - dt);
  if (h.swordSpinTimer > 0) h.swordSpinTimer = Math.max(0, h.swordSpinTimer - dt);

  // Sword R 2nd-cast 3.0s window expiration -> start full 16s CD if unused
  if (h.rComboWindow > 0) {
    h.rComboWindow = Math.max(0, h.rComboWindow - dt);
    if (h.rComboWindow <= 0 && !isPracticeNoCd(h) && h.cdR <= 0) {
      h.cdR = CLASSES.vanguard.cdR;
    }
  }

  // Sword R Stage 1 Straight Dash hit detection!
  if (h.swordDashTimer > 0) {
    h.swordDashTimer = Math.max(0, h.swordDashTimer - dt);
    h.vx = h.swordDashDir * 1340;
    if (Math.random() < 0.65) spawnParticles(h.x, h.y - 34, 2, '#7dd3fc', 90, 3.2, 20);
    state.heroes.forEach(en => {
      if (en.team !== h.team && !en.downed && h.swordDashHitIds && !h.swordDashHitIds.has(en.id)) {
        if (Math.abs(en.x - h.x) < 58 && Math.abs(en.y - h.y) < 64) {
          h.swordDashHitIds.add(en.id);
          applyDamage(en, h, 58, { knockX: h.swordDashDir * 170, tag: '⚔️ LƯỚT KIẾM!', color: '#7dd3fc' });
        }
      }
    });
    if (h.swordDashTimer <= 0) h.vx *= 0.25;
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
    h.vx *= 0.85;
    h.vy += 1380 * dt;
    h.y = Math.min(GROUND_Y, h.y + h.vy * dt);
    h.downedTimer -= dt;
    if (h.downedTimer <= 0 && !state.matchOver) {
      const def = CLASSES[h.cls];
      const map = getMap(state.activeMapId);
      const sp = h.team === 'blue' ? map.spawnBlue : map.spawnRed;
      h.downed = false;
      h.maxHp = def.maxHp; h.hp = def.maxHp;
      h.maxRes = def.maxRes; h.res = def.maxRes;
      h.x = sp.xMin + Math.random() * (sp.xMax - sp.xMin);
      h.y = sp.y; h.vx = 0; h.vy = 0;
      h.stun = 0; h.freeze = 0; h.slow = 0; h.burn = 0; h.poison = 0; h.antiHeal = 0; h.marked = 0;
      h.qEmpowerTimer = 0; h.rComboWindow = 0; h.spearUltAiming = false; h.spearUltCharge = 0;
      h.longAmmo = 1; h.longReload = 0; h.xbowAmmo = 4; h.xbowReload = 0; h.shortAmmo = 8; h.shortReload = 0;
      h.damageLog = {};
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
    state.pendingActions = { q: false, r: false, f: false, tapAttack: false, bowRelease: false, dropTap: false, spearRelease: false };
  } else if (!h.isBot && h.clientId) {
    const rInp = state.remoteInputs.get(h.clientId);
    if (rInp) {
      applyPlayerControl(h, rInp, dt);
      rInp.q = false; rInp.r = false; rInp.f = false;
      rInp.tapAttack = false; rInp.bowRelease = false; rInp.dropTap = false; rInp.spearRelease = false;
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

  // v6 Archer Passive: Crouch still 1.5s -> Vô Hình! Crouch-walk -> Tàng Hình!
  if (h.cls === 'archer') {
    const waitSec = CLASSES.archer.stealthWaitSec; // 1.5s!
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
            if (h === state.myHero) addText(h.x, h.y - 80, '👻 VÔ HÌNH!', '#2dd4bf', 13);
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
      spawnParticles(jp.x, GROUND_Y - 4, 10, '#38bdf8', 140, 3.8, -120);
    }
  );
}

// Update World Combat Systems
export function updateCombatSystems(dt) {
  // 1. +50 HP Glowing Pickups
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

  // 2. Cleric Q (Vùng đất thần thánh)
  state.healCircles.forEach(c => {
    c.life -= dt; c.tick -= dt;
    state.heroes.forEach(h => {
      if (!h.downed && h.team !== c.team && Math.abs(h.x - c.x) < c.r && Math.abs(h.y - c.y) < 76) {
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

  // 3. v6 Mage Ice Ult — BÃO TUYẾT (25% freeze chance & lighter damage = 13/tick!)
  state.blizzardZones.forEach(bz => {
    bz.life -= dt;
    bz.tick -= dt;
    bz.flakes.forEach(fl => {
      fl.y += fl.sp * dt;
      fl.ox -= 82 * dt;
      fl.rot += dt * 3.5;
      if (fl.y > GROUND_Y) fl.y = -10;
      if (fl.ox < -bz.halfW) fl.ox = bz.halfW;
    });
    if (bz.tick <= 0) {
      bz.tick = 0.6;
      state.heroes.forEach(en => {
        if (en.team !== bz.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - bz.x) <= bz.halfW) {
          en.slow = Math.max(en.slow, 2.5);
          const didFreeze = Math.random() < 0.25; // v6: 25% Freeze chance!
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

  // 4. Mage Lightning Ult — SẤM SÉT
  state.thunderStrikes.forEach(ts => {
    if (!ts.struck) {
      ts.delay -= dt;
      if (ts.delay <= 0) {
        ts.struck = true;
        ts.flashLife = 0.36;
        playSfx('thunder');
        if (state.myHero && Math.abs(state.myHero.x - ts.x) < 700) state.screenShake = Math.max(state.screenShake, 8);
        addShockwave({ x: ts.x, y: GROUND_Y - 8, r: 12, maxR: 105, color: '#c084fc', life: 0.32, maxLife: 0.32 });
        spawnParticles(ts.x, GROUND_Y - 14, 16, '#e0f2fe', 210, 4.4, 220);

        const boltPts = [];
        for (let y = 0; y <= GROUND_Y; y += 95) {
          boltPts.push({ x: ts.x + (y === 0 || y >= GROUND_Y ? 0 : (Math.random() - 0.5) * 38), y });
        }
        addLightningArc(boltPts, '#a855f7', '#ffffff', 9);

        const directHits = [];
        state.heroes.forEach(en => {
          if (en.team !== ts.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - ts.x) <= 74) {
            directHits.push(en);
            applyDamage(en, ts.owner, 64, { pierceShield: true, tag: '⚡ SẤM SÉT!', color: '#e879f9' });
          }
        });

        const chainedIds = new Set(directHits.map(e => e.id));
        directHits.forEach(src => {
          state.heroes.forEach(other => {
            if (other.team !== ts.team && !other.downed && other.spawnPrepTimer <= 0 && !chainedIds.has(other.id)) {
              if (Math.hypot(other.x - src.x, other.y - src.y) <= 290) {
                chainedIds.add(other.id);
                addLightningArc([{ x: src.x, y: src.y - 38 }, { x: other.x, y: other.y - 38 }], '#38bdf8', '#f5d0fe', 5.5);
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

  // 5. Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.life -= dt;
    if (p.gravity) p.vy += p.gravity * dt;
    const prevX = p.x, prevY = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt;

    let remove = p.life <= 0 || p.x < 10 || p.x > WORLD_W - 10 || p.y > GROUND_Y + 14;

    // Max range cap for Vanguard's Spear Ultimate!
    if (!remove && p.kind === 'spear_ult' && Math.hypot(p.x - p.startX, p.y - p.startY) >= p.maxDist) {
      remove = true;
      spawnParticles(p.x, p.y, 12, '#fb7185', 140, 3.8, 120);
    }

    if (!remove && p.blocksOnTerrain && hitTerrainSegment(prevX, prevY, p.x, p.y, state.activeMapId)) {
      remove = true;
      spawnParticles(p.x, p.y, 7, '#cbd5e1', 110, 3.2, 200);
      if (p.kind === 'fireball') {
        playSfx('explode');
        addShockwave({ x: p.x, y: p.y, r: 8, maxR: 78, color: '#f97316', life: 0.25, maxLife: 0.25 });
      }
    }

    // Fire Mage Meteor
    if (p.kind === 'meteor') {
      for (const en of state.heroes) {
        if (en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && !p.hitIds.has(en.id) && Math.hypot(en.x - p.x, (en.y - 36) - p.y) < 42) {
          p.hitIds.add(en.id);
          en.burn = 3.2; en.burnTick = 0.45; en.burnSource = p.owner;
          playSfx('explode');
          addShockwave({ x: p.x, y: p.y, r: 10, maxR: 84, color: '#f97316', life: 0.28, maxLife: 0.28 });
          applyDamage(en, p.owner, 44, { knockX: (en.x >= p.x ? 1 : -1) * 90, pierceShield: true, tag: '☄️ THIÊU ĐỐT!', color: '#fb923c' });
        }
      }
      if (p.y >= GROUND_Y - 4) {
        remove = true;
        playSfx('explode');
        state.screenShake = Math.max(state.screenShake, 6);
        addShockwave({ x: p.x, y: GROUND_Y - 6, r: 10, maxR: 98, color: '#f97316', life: 0.34, maxLife: 0.34 });
        spawnParticles(p.x, GROUND_Y - 8, 14, '#fb923c', 190, 4.4, 290);
        state.heroes.forEach(en => {
          if (en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && !p.hitIds.has(en.id) && Math.hypot(en.x - p.x, (en.y - 34) - GROUND_Y) < 104) {
            en.burn = 3.2; en.burnTick = 0.45; en.burnSource = p.owner;
            applyDamage(en, p.owner, 42, { knockX: (en.x >= p.x ? 1 : -1) * 90, pierceShield: true, tag: '☄️ THIÊU ĐỐT!', color: '#fb923c' });
          }
        });
      }
    }

    // Cleric homing bounce heal
    if (!remove && p.kind === 'bounce_heal' && p.target) {
      const tx = p.target.x, ty = p.target.y - 36;
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
      p.vx += (dx / d * 620 - p.vx) * Math.min(1, dt * 8);
      p.vy += (dy / d * 620 - p.vy) * Math.min(1, dt * 8);
      if (d < 28) { applyHeal(p.target, 24, '', p.owner); remove = true; }
    }

    // Cleric Orb ally heal
    if (!remove && p.kind === 'cleric_orb') {
      for (const a of state.heroes) {
        if (a.team === p.team && a !== p.owner && !a.downed && rectHitPoint(getBodyBox(a), p.x, p.y, 9)) {
          applyHeal(a, 32, '', p.owner); remove = true; break;
        }
      }
    }

    // Enemy hit checks
    if (!remove && p.kind !== 'meteor' && p.kind !== 'bounce_heal') {
      for (const en of state.heroes) {
        if (en.team === p.team || en.downed) continue;
        const head = getHeadPos(en);
        const hitHead = Math.hypot(p.x - head.x, p.y - head.y) <= head.r + p.r;
        const hitBody = rectHitPoint(getBodyBox(en), p.x, p.y, p.r * 0.65);
        if (!hitHead && !hitBody) continue;

        if (p.kind === 'spear_ult') {
          // v6 Vanguard Spear Ultimate: Damage + Anti-Heal ALL sources + EXECUTE if HP < 10%!
          en.antiHeal = 6.0;
          const shouldExecuteBefore = (en.hp / en.maxHp) < 0.10;
          const postHpRatio = (en.hp - p.dmg) / en.maxHp;
          if (shouldExecuteBefore || postHpRatio < 0.10) {
            playSfx('execute');
            if (state.myHero === p.owner) state.screenShake = 11;
            addShockwave({ x: en.x, y: en.y - 36, r: 12, maxR: 120, color: '#f43f5e', life: 0.4, maxLife: 0.4 });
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
            en.marked = 6.5;
            en.markedByTeam = p.team;
            const wasHidden = en.cls === 'archer' && (en.stealthMode !== 'none' || en.stealthLevel > 0.25);
            if (wasHidden) breakArcherStealth(en, '👁️ LỘ DIỆN!');
            applyDamage(en, p.owner, p.dmg, {
              pierceShield: true, isHeadshot: hitHead,
              tag: wasHidden ? '👁️ PHÁ ẨN THÂN!' : '👁️ ĐÁNH DẤU!',
              color: '#fb7185',
            });
            spawnParticles(en.x, en.y - 38, 10, '#f43f5e', 110, 3.2, 40);
          }
          continue;
        } else if (p.kind === 'fireball') {
          playSfx('explode');
          addShockwave({ x: p.x, y: p.y, r: 8, maxR: 88, color: '#f97316', life: 0.28, maxLife: 0.28 });
          spawnParticles(p.x, p.y, 14, '#f97316', 180, 4.2, 140);
          state.heroes.forEach(o => {
            if (o.team !== p.team && !o.downed && Math.hypot(o.x - p.x, (o.y - 36) - p.y) < 96 && !hitTerrainSegment(p.x, p.y, o.x, o.y - 36, state.activeMapId)) {
              if (Math.random() < 0.25) {
                o.burn = 3.0; o.burnTick = 0.45; o.burnSource = p.owner;
                addText(o.x, o.y - 88, '🔥 THIÊU ĐỐT (-30% HỒI MÁU)!', '#fb923c', 11.5);
              }
              applyDamage(o, p.owner, 32, { knockX: Math.sign(o.x - p.x || 1) * 70, tag: 'NỔ LAN', color: '#fb923c' });
            }
          });
          remove = true;
        } else if (p.kind === 'icebolt') {
          en.slow = 2.8;
          const didFreeze = Math.random() < 0.25;
          if (didFreeze) {
            en.freeze = 1.0;
            playSfx('freeze');
            addText(en.x, en.y - 88, '🧊 ĐÓNG BĂNG 1s!', '#7dd3fc', 13);
            spawnParticles(en.x, en.y - 36, 12, '#bae6fd', 135, 3.8, 60);
          }
          applyDamage(en, p.owner, 24, { knockX: Math.sign(p.vx) * 35, tag: didFreeze ? 'ĐÓNG BĂNG!' : 'LÀM CHẬM', color: '#38bdf8' });
          remove = true;
        } else if (p.kind === 'holy_beam') {
          applyDamage(en, p.owner, 26, { knockX: Math.sign(p.vx) * 30, tag: 'TIA SÁNG', color: '#fde047' });
          const wounded = state.heroes.filter(a => a.team === p.team && !a.downed && a !== p.owner).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
          if (wounded) {
            state.projectiles.push({ kind: 'bounce_heal', team: p.team, owner: p.owner, x: en.x, y: en.y - 38, vx: 0, vy: -120, target: wounded, r: 7, color: '#34d399', life: 2.5 });
          }
          remove = true;
        } else if (p.kind === 'cleric_orb') {
          en.poison = 4.0; en.poisonTick = 0.2; en.poisonSource = p.owner;
          applyDamage(en, p.owner, 18, { tag: 'TRÚNG ĐỘC!', color: '#c084fc' });
          remove = true;
        } else if (p.kind === 'arrow' || p.kind === 'xbow_bolt') {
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
