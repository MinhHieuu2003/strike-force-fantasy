// v5 Combat Engine:
// - Vanguard (400 HP, NO Bloodlust, Sword 25% -> -25% CD all skills, Spear 25% Lifesteal, Hammer 25% Stun AoE, Q Tường chắn, R Xung phong 2s lock stun + surrounding blast knockback)
// - Archer (150 HP, Crouch 2s -> Vô Hình 100% [shoot keeps invis, skill reveals]; Crouch-walk -> Tàng Hình [shoot/skill reveals]; R Xạ Tiễn reveals & marks; "CHÍ MẠNG!")
// - Mage (200 HP, 200 MP, Q Dịch chuyển tức thời, R 3 Elemental Ults: Mưa Thiên Thạch 100% Burn / Bão Tuyết 100% Freeze / Sấm Sét fast high-dmg chain)
// - Cleric (250 HP, 100 MP, Q Vùng đất thần thánh, R Ước Nguyện 25% HP cost remote heal/revive)
// - +50 HP Pickups, 5s Base Spawn Invulnerable Prep & Weapon Lock, KDA + Double/Triple/CLEAN Announcer!

import {
  WORLD_W, GROUND_Y, WIN_KILLS, CLASSES, SPAWN_PREP_TIME, PICKUP_HEAL_AMOUNT,
  HERO_SHOULDER_STAND, HERO_SHOULDER_CROUCH, JUMP_VEL,
} from './constants.js';
import { getMap } from './maps.js';
import { audio } from './audio.js';
import { state, pushNetEvent, spawnPickupOnSide } from './state.js';
import { clamp, rectHitPoint, getHeadPos, getBodyBox, segmentIntersectsRect, hitTerrainSegment, stepHeroPhysics } from './physics.js';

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
  state.floatingTexts.push({ x, y, vy: -44, text, color, size, life: 1.05, maxLife: 1.05 });
  pushNetEvent({ t: 'txt', x: Math.round(x), y: Math.round(y), s: text, c: color, sz: size });
}

export function spawnParticles(x, y, count, color, speed = 130, size = 3.6, gravity = 280) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (0.3 + Math.random() * 0.7) * speed;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      size: size * (0.6 + Math.random() * 0.8), color, gravity,
      life: 0.26 + Math.random() * 0.34, maxLife: 0.62,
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
    c: color,
    cc: coreColor,
    w: width,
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

// Unified Healing (-30% from ALL sources if Crossbow antiHeal OR Mage Fire Burn!)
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
  addText(target.x, target.y - 72, `+${amt}${debuffed ? ' (-30%)' : ''}${label ? ' ' + label : ''}`, debuffed ? '#fbbf24' : '#34d399', 12.5);
  spawnParticles(target.x, target.y - 34, 5, '#34d399', 75, 3.2, -70);
}

// Break Archer invisibility or stealth with cooldown
export function breakArcherStealth(h, label = '') {
  if (h.cls !== 'archer') return;
  if (h.stealthMode !== 'none' || h.stealthLevel > 0.25) {
    h.stealthMode = 'none';
    h.stealthLevel = 0;
    h.crouchStillTimer = 0;
    if (!isPracticeNoCd(h)) h.cdStealth = CLASSES.archer.cdStealth;
    if (label) addText(h.x, h.y - 78, label, '#fb7185', 13);
  }
}

export function isMeleeBlockedByShieldWall(attacker, victim) {
  for (const sw of state.shieldWalls) {
    if (sw.team !== victim.team) continue;
    const between = (attacker.x - sw.x) * (victim.x - sw.x) <= 0;
    const fromFront = (attacker.x - sw.x) * sw.facing > 0;
    const sameHeight = Math.abs(attacker.y - sw.y) < 62;
    if (between && fromFront && sameHeight) {
      sw.hp -= 28;
      playSfx('block');
      spawnParticles(sw.x, sw.y - 36, 9, '#38bdf8', 120, 3.5, 90);
      addText(sw.x, sw.y - sw.h - 6, 'TƯỜNG CHẮN!', '#38bdf8', 11.5);
      return true;
    }
  }
  return false;
}

export function finishMatch(winnerTeam) {
  state.matchOver = true;
  if (state.uiHooks.onMatchOver) state.uiHooks.onMatchOver(winnerTeam);
}

export function applyDamage(target, attacker, rawDmg, opts = {}) {
  if (!target || target.downed || state.matchOver) return 0;

  // 5-second base spawn invulnerability!
  if (target.spawnPrepTimer > 0) {
    addText(target.x, target.y - 68, '🛡️ BẤT TỬ CỨ ĐIỂM', '#fde047', 11);
    return 0;
  }

  const {
    knockX = 0,
    knockY = 0,
    pierceShield = false,
    isHeadshot = false,
    isMeleeOrArrow = false,
    tag = '',
    color = '#fef08a',
  } = opts;

  // Archer Q (Lộn né) evades basic melee & arrows
  if (target.cls === 'archer' && target.rollTimer > 0 && isMeleeOrArrow) {
    addText(target.x, target.y - 70, 'NÉ ĐÒN!', '#2dd4bf', 12.5);
    return 0;
  }

  let dmg = rawDmg;
  let finalTag = tag;
  let finalColor = color;

  // Mark bonus damage (+45%)
  if (target.marked > 0 && attacker && target.markedByTeam === attacker.team && dmg > 0) {
    dmg = Math.round(dmg * 1.45);
    target.marked = 0;
    finalTag = finalTag ? `${finalTag} +DẤU` : 'DẤU +45%!';
    finalColor = '#fb7185';
  }

  // Headshot Critical Hit -> Renamed to "CHÍ MẠNG!"
  if (isHeadshot) {
    dmg = Math.round(dmg * 1.75);
    finalTag = '💥 CHÍ MẠNG!';
    finalColor = '#fbbf24';
    playSfx('crit');
  }

  // Vanguard right-click shield block (-60% frontal dmg, 5 stamina)
  const incomingFromFront = attacker ? ((attacker.x - target.x) * target.facing >= -8) : true;
  if (target.cls === 'vanguard' && target.blocking && incomingFromFront && !pierceShield && dmg > 0) {
    if (target.res >= 5 || isPracticeInfiniteRes(target)) {
      if (!isPracticeInfiniteRes(target)) target.res -= 5;
      dmg = Math.max(1, Math.round(dmg * 0.4));
      playSfx('block');
      spawnParticles(target.x + target.facing * 16, target.y - 36, 8, '#60a5fa', 120, 3.2, 100);
      addText(target.x + target.facing * 12, target.y - 78, 'ĐỠ KHIÊN -60%', '#60a5fa', 11.5);
    } else {
      addText(target.x, target.y - 78, 'HẾT THỂ LỰC!', '#f87171', 11.5);
    }
  } else if (target.cls === 'vanguard' && target.blocking && pierceShield) {
    addText(target.x, target.y - 82, 'XUYÊN KHIÊN!', '#f43f5e', 12);
  }

  if (isPracticeGod(target)) {
    addText(target.x, target.y - 66, `♾️ BẤT TỬ (${dmg})`, '#34d399', 11.5);
    target.hitFlash = 0.12;
    return dmg;
  }

  // Log damage for KDA Assists (within 8 seconds)
  if (attacker && attacker.team !== target.team && dmg > 0) {
    target.damageLog[attacker.id] = state.time;
  }

  target.hp = Math.max(0, target.hp - dmg);
  target.hitFlash = 0.16;
  target.vx += knockX;
  if (knockY) target.vy = Math.min(target.vy, knockY);

  if (dmg > 0) {
    addText(target.x, target.y - 66, `-${dmg}${finalTag ? ' ' + finalTag : ''}`, finalColor, isHeadshot ? 14.5 : 12.5);
    spawnParticles(target.x, target.y - 36, isHeadshot ? 11 : 6, finalColor, 130, 3.4);
  }

  // Downed / Elimination Handling
  if (target.hp <= 0 && !target.downed) {
    target.downed = true;
    target.downedTimer = 5.0;
    target.deaths += 1;
    target.blocking = false;
    target.chargingBow = false;
    target.bowCharge = 0;
    target.stealthMode = 'none';
    target.stealthLevel = 0;
    target.crouchStillTimer = 0;
    addText(target.x, target.y - 76, 'GỤC NGÃ!', '#f43f5e', 14);
    playSfx('kill');

    if (attacker && attacker.team !== target.team) {
      attacker.kills += 1;

      // Award Assists to teammates who damaged target in last 8s OR healed attacker in last 6s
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

      // On-kill resource rewards (NOTE: Vanguard Bloodlust +25 HP is REMOVED per v5!)
      if (attacker.cls === 'vanguard' || attacker.cls === 'archer') {
        attacker.killBoostTimer = 5.0;
        addText(attacker.x, attacker.y - 82, 'HỒI TL +5/s!', '#fbbf24', 11.5);
      } else if (attacker.cls === 'mage') {
        attacker.res = Math.min(attacker.maxRes, attacker.res + 5);
        addText(attacker.x, attacker.y - 82, '+5 MANA', '#a78bfa', 12);
      }

      // Multi-kill & Team Wipe CLEAN detection!
      attacker.multiKillCount = attacker.multiKillTimer > 0 ? attacker.multiKillCount + 1 : 1;
      attacker.multiKillTimer = 7.5;

      const enemyTeamHeroes = state.heroes.filter(x => x.team === target.team);
      const isTeamWipe = state.playMode === '3v3' && enemyTeamHeroes.length >= 2 && enemyTeamHeroes.every(x => x.downed);

      if (isTeamWipe) {
        triggerAnnouncer('clean', attacker.name, attacker.team);
      } else if (attacker.multiKillCount >= 3) {
        triggerAnnouncer('triple', attacker.name, attacker.team);
      } else if (attacker.multiKillCount === 2) {
        triggerAnnouncer('double', attacker.name, attacker.team);
      }

      if (state.playMode === '3v3') {
        if (attacker.team === 'blue') state.scoreBlue++;
        else state.scoreRed++;
        if (state.uiHooks.onScoreClock) state.uiHooks.onScoreClock();
        pushKillfeed(attacker, target, isHeadshot ? '🎯' : '');
        if (state.scoreBlue >= WIN_KILLS || state.scoreRed >= WIN_KILLS) {
          finishMatch(state.scoreBlue >= WIN_KILLS ? 'blue' : 'red');
        }
      } else {
        pushKillfeed(attacker, target, isHeadshot ? '🎯' : '');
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
    Math.hypot(cur.x - aimWx, (cur.y - 32) - aimWy) < Math.hypot(best.x - aimWx, (best.y - 32) - aimWy) ? cur : best
  , valid[0]);
}

export function findClericCursorTarget(cleric, tx, ty) {
  const allies = state.heroes.filter(a => a.team === cleric.team && a !== cleric);
  if (allies.length === 0) return null;
  return allies.reduce((best, cur) =>
    Math.hypot(cur.x - tx, (cur.y - 32) - ty) < Math.hypot(best.x - tx, (best.y - 32) - ty) ? cur : best
  , allies[0]);
}

// --- BASIC ATTACKS ---
export function triggerAttack(h, forcedBowPower = null) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver) return;
  const def = CLASSES[h.cls];
  const wId = def.weapons[h.weaponIdx].id;
  const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
  const muzzleX = h.x + Math.cos(h.aimAngle) * 24;
  const muzzleY = shoulderY + Math.sin(h.aimAngle) * 16;
  const infRes = isPracticeInfiniteRes(h);

  // 1. VANGUARD: Sword (25% -> -25% all skill CD), Spear (25% Lifesteal), Hammer (AoE Knockback + 25% Stun)
  if (h.cls === 'vanguard') {
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) {
      if (h === state.myHero) addText(h.x, h.y - 78, 'Thiếu Thể lực (5)', '#fbbf24', 11.5);
      return;
    }
    if (!infRes) h.res -= 5;

    if (wId === 'sword') {
      h.attackCd = 0.34; h.attackAnim = 0.28; h.attackAnimMax = 0.28;
      playSfx('sword');
      addShockwave({ x: h.x + h.facing * 34, y: shoulderY, r: 8, maxR: 50, color: '#93c5fd', life: 0.18, maxLife: 0.18, arc: true, dir: h.facing });
      let hitAny = false;
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.abs(en.x - (h.x + h.facing * 38)) < 58 && Math.abs(en.y - h.y) < 62) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 34, state.activeMapId) && !isMeleeBlockedByShieldWall(h, en)) {
            const dealt = applyDamage(en, h, 38, { knockX: h.facing * 115, isMeleeOrArrow: true });
            if (dealt > 0) hitAny = true;
          }
        }
      });
      // v5: Sword hit -> 25% chance to reduce ALL skill cooldowns (Q & R) by 25%!
      if (hitAny && Math.random() < 0.25 && (h.cdQ > 0 || h.cdR > 0)) {
        h.cdQ = Math.max(0, h.cdQ - CLASSES.vanguard.cdQ * 0.25);
        h.cdR = Math.max(0, h.cdR - CLASSES.vanguard.cdR * 0.25);
        addText(h.x, h.y - 84, '⏱️ -25% HỒI CHIÊU!', '#38bdf8', 12.5);
      }
    } else if (wId === 'spear') {
      h.attackCd = 0.38; h.attackAnim = 0.30; h.attackAnimMax = 0.30;
      playSfx('spear');
      spawnParticles(h.x + Math.cos(h.aimAngle) * 86, shoulderY + Math.sin(h.aimAngle) * 52, 6, '#e2e8f0', 90, 2.8, 40);
      state.heroes.forEach(en => {
        const dx = en.x - h.x;
        if (en.team !== h.team && !en.downed && dx * h.facing > -10 && Math.abs(dx) < 112 && Math.abs(en.y - h.y) < 62) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 34, state.activeMapId) && !isMeleeBlockedByShieldWall(h, en)) {
            const dealt = applyDamage(en, h, 29, { knockX: h.facing * 245, isMeleeOrArrow: true, tag: 'CHẶN!', color: '#38bdf8' });
            // v5: Spear hit -> 25% chance to Lifesteal!
            if (dealt > 0 && Math.random() < 0.25) {
              applyHeal(h, Math.max(14, Math.round(dealt * 0.65)), '🩸 HÚT MÁU!');
            }
          }
        }
      });
    } else if (wId === 'hammer') {
      h.attackCd = 0.78; h.attackAnim = 0.48; h.attackAnimMax = 0.48;
      playSfx('hammer');
      if (h === state.myHero) state.screenShake = Math.max(state.screenShake, 7);
      const slamX = h.x + h.facing * 30;
      addShockwave({ x: slamX, y: h.y - 10, r: 12, maxR: 122, color: '#fbbf24', life: 0.32, maxLife: 0.32 });
      spawnParticles(slamX, h.y - 12, 14, '#fbbf24', 180, 4.2, 300);
      state.heroes.forEach(en => {
        if (en.team !== h.team && !en.downed && Math.hypot(en.x - slamX, en.y - h.y) < 126) {
          if (!hitTerrainSegment(h.x, shoulderY, en.x, en.y - 34, state.activeMapId) && !isMeleeBlockedByShieldWall(h, en)) {
            const pushDir = en.x >= slamX ? 1 : -1;
            const didStun = Math.random() < 0.25;
            if (didStun) en.stun = Math.max(en.stun, 1.35);
            applyDamage(en, h, 52, {
              knockX: pushDir * 390, knockY: -210, isMeleeOrArrow: true,
              tag: didStun ? '⚡ CHOÁNG!' : 'ĐÁNH VĂNG!', color: '#fbbf24',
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
      if (h === state.myHero) addText(h.x, h.y - 78, 'Cần 5 Mana!', '#a78bfa', 11.5);
      return;
    }
    if (!infRes) h.res -= 5;
    h.attackCd = wId === 'staff_ice' ? 0.34 : 0.44;
    h.attackAnim = 0.25; h.attackAnimMax = 0.25;

    if (wId === 'staff_fire') {
      playSfx('fireball');
      state.projectiles.push({
        kind: 'fireball', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 560, vy: Math.sin(h.aimAngle) * 560,
        r: 9, color: '#f97316', life: 2.2, blocksOnTerrain: true,
      });
    } else if (wId === 'staff_ice') {
      playSfx('ice');
      state.projectiles.push({
        kind: 'icebolt', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 650, vy: Math.sin(h.aimAngle) * 650,
        r: 7.5, color: '#38bdf8', life: 2.1, blocksOnTerrain: true,
      });
    } else if (wId === 'staff_lightning') {
      playSfx('lightning');
      const firstTargets = state.heroes.filter(en =>
        en.team !== h.team && !en.downed && en.spawnPrepTimer <= 0 &&
        !(en.cls === 'archer' && en.stealthMode === 'invisible' && en.marked <= 0) &&
        Math.hypot(en.x - h.x, (en.y - 34) - shoulderY) < 390 &&
        !hitTerrainSegment(muzzleX, muzzleY, en.x, en.y - 34, state.activeMapId)
      ).sort((a, b) =>
        Math.abs(Math.atan2((a.y - 34) - shoulderY, a.x - h.x) - h.aimAngle) -
        Math.abs(Math.atan2((b.y - 34) - shoulderY, b.x - h.x) - h.aimAngle)
      );

      const pts = [{ x: muzzleX, y: muzzleY }];
      const hitSet = new Set();
      let curX = muzzleX, curY = muzzleY;
      let currentTarget = firstTargets[0] || null;
      let hops = 0;

      while (currentTarget && hops < 3) {
        let blockedSw = false;
        for (const sw of state.shieldWalls) {
          if (sw.team !== h.team && segmentIntersectsRect(curX, curY, currentTarget.x, currentTarget.y - 34, { x: sw.x - 10, y: sw.y - sw.h, w: 20, h: sw.h })) {
            if ((currentTarget.x - curX) * sw.facing < 0) {
              sw.hp -= 24;
              pts.push({ x: sw.x, y: sw.y - sw.h * 0.5 });
              playSfx('block');
              addText(sw.x, sw.y - sw.h - 8, 'TƯỜNG CHẮN!', '#38bdf8', 11);
              blockedSw = true;
              break;
            }
          }
        }
        if (blockedSw) break;

        hitSet.add(currentTarget.id);
        pts.push({ x: currentTarget.x, y: currentTarget.y - 36 });
        applyDamage(currentTarget, h, Math.round(30 * Math.pow(0.84, hops)), {
          knockX: Math.sign(currentTarget.x - curX) * 40,
          tag: hops > 0 ? '⚡ GIẬT LAN!' : '⚡ SÉT!',
          color: '#fde047',
        });
        curX = currentTarget.x; curY = currentTarget.y - 36; hops++;
        currentTarget = state.heroes.filter(en =>
          en.team !== h.team && !en.downed && !hitSet.has(en.id) &&
          Math.hypot(en.x - curX, (en.y - 34) - curY) <= 240 &&
          !hitTerrainSegment(curX, curY, en.x, en.y - 34, state.activeMapId)
        ).sort((a, b) => Math.hypot(a.x - curX, a.y - curY) - Math.hypot(b.x - curX, b.y - curY))[0] || null;
      }

      if (pts.length === 1) {
        const ex = muzzleX + Math.cos(h.aimAngle) * 260;
        const ey = muzzleY + Math.sin(h.aimAngle) * 260;
        const blk = hitTerrainSegment(muzzleX, muzzleY, ex, ey, state.activeMapId);
        pts.push(blk ? { x: clamp(ex, blk.x1 ?? blk.x, blk.x2 ?? (blk.x + blk.w)), y: clamp(ey, Math.min(blk.y1 ?? blk.y, blk.y2 ?? blk.y), Math.max(blk.y1 ?? blk.y, blk.y2 ?? (blk.y + blk.h))) } : { x: ex, y: ey });
      }
      addLightningArc(pts, '#38bdf8', '#fef08a', 6);
      spawnParticles(muzzleX, muzzleY, 6, '#38bdf8', 110, 2.8, 40);
    }
    return;
  }

  // 3. CLERIC
  if (h.cls === 'cleric') {
    if (h.attackCd > 0) return;
    if (!infRes && h.res < 5) {
      if (h === state.myHero) addText(h.x, h.y - 78, 'Cần 5 Mana!', '#34d399', 11.5);
      return;
    }
    if (!infRes) h.res -= 5;
    h.attackCd = 0.42; h.attackAnim = 0.30; h.attackAnimMax = 0.30;

    if (wId === 'tome_light') {
      playSfx('heal');
      state.projectiles.push({
        kind: 'holy_beam', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 700, vy: Math.sin(h.aimAngle) * 700,
        r: 6.5, color: '#facc15', life: 1.9, blocksOnTerrain: true,
      });
    } else if (wId === 'tome_wave') {
      playSfx('holy_wave');
      addShockwave({ x: h.x, y: shoulderY, r: 14, maxR: 145, color: '#34d399', life: 0.35, maxLife: 0.35 });
      spawnParticles(h.x, shoulderY, 12, '#34d399', 140, 3.6, -40);
      applyHeal(h, 16, 'Sóng Âm', h);
      state.heroes.forEach(other => {
        if (other === h || other.downed) return;
        if (Math.hypot(other.x - h.x, other.y - h.y) < 165 && !hitTerrainSegment(h.x, shoulderY, other.x, other.y - 34, state.activeMapId)) {
          if (other.team === h.team) applyHeal(other, 22, '', h);
          else applyDamage(other, h, 20, { knockX: (other.x >= h.x ? 1 : -1) * 300, tag: 'ĐẨY LÙI!', color: '#6ee7b7' });
        }
      });
    } else if (wId === 'tome_orb') {
      playSfx('heal');
      state.projectiles.push({
        kind: 'cleric_orb', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 455, vy: Math.sin(h.aimAngle) * 455 - 155,
        gravity: 540, r: 8.5, color: '#c084fc', life: 2.5, blocksOnTerrain: true,
      });
    }
    return;
  }

  // 4. ARCHER — v5 2-tier Invis/Stealth firing rule!
  // Shooting while in 'invisible' KEEPS invisibility; shooting while in 'stealth' REVEALS!
  if (h.cls === 'archer') {
    const handleShotStealth = () => {
      if (h.stealthMode === 'stealth') {
        breakArcherStealth(h, 'HIỆN HÌNH!');
      }
      // If h.stealthMode === 'invisible', firing arrows keeps Vô Hình!
    };

    if (wId === 'shortbow') {
      if (h.attackCd > 0) return;
      if (h.shortReload > 0) { if (h === state.myHero) addText(h.x, h.y - 78, `Nạp Cung Ngắn (${h.shortReload.toFixed(1)}s)`, '#f59e0b', 11.5); return; }
      if (h.shortAmmo <= 0) { h.shortReload = 3.0; return; }
      if (!infRes && h.res < 5) { if (h === state.myHero) addText(h.x, h.y - 78, 'Thiếu Thể lực (5)', '#fbbf24', 11.5); return; }
      if (!infRes) h.res -= 5;
      h.shortAmmo -= 1;
      if (h.shortAmmo <= 0) h.shortReload = isPracticeNoCd(h) ? 0.1 : 3.0;
      h.attackCd = 0.23; h.attackAnim = 0.18; h.attackAnimMax = 0.18;
      handleShotStealth();
      playSfx('arrow');
      state.projectiles.push({
        kind: 'arrow', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 780, vy: Math.sin(h.aimAngle) * 780,
        gravity: 125, r: 4.5, dmg: 24, color: '#fde68a', life: 2.2, blocksOnTerrain: true,
      });
    } else if (wId === 'crossbow') {
      if (h.attackCd > 0) return;
      if (h.xbowReload > 0) { if (h === state.myHero) addText(h.x, h.y - 78, `Nạp Nỏ (${h.xbowReload.toFixed(1)}s)`, '#f59e0b', 11.5); return; }
      if (h.xbowAmmo <= 0) { h.xbowReload = 3.0; return; }
      if (!infRes && h.res < 5) { if (h === state.myHero) addText(h.x, h.y - 78, 'Thiếu Thể lực (5)', '#fbbf24', 11.5); return; }
      if (!infRes) h.res -= 5;
      h.xbowAmmo -= 1;
      if (h.xbowAmmo <= 0) h.xbowReload = isPracticeNoCd(h) ? 0.1 : 3.0;
      h.attackCd = 0.34; h.attackAnim = 0.24; h.attackAnimMax = 0.24;
      handleShotStealth();
      playSfx('xbow');
      state.projectiles.push({
        kind: 'xbow_bolt', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * 940, vy: Math.sin(h.aimAngle) * 940,
        gravity: 58, r: 5.5, dmg: 48, pierceShield: true, antiHeal: true,
        color: '#fb7185', life: 2.3, blocksOnTerrain: true,
      });
    } else if (wId === 'longbow') {
      if (h.longReload > 0) { if (h === state.myHero) addText(h.x, h.y - 78, `Nạp Cung Dài (${h.longReload.toFixed(1)}s)`, '#f59e0b', 11.5); return; }
      if (h.longAmmo <= 0) { h.longReload = 1.0; return; }
      const power = forcedBowPower !== null ? forcedBowPower : clamp(h.bowCharge, 0.15, 1.0);
      if (forcedBowPower !== null && !infRes) {
        const need = Math.round(2 + power * 8);
        if (h.res < 2) return;
        h.res = Math.max(0, h.res - need);
      }
      h.longAmmo = 0;
      h.longReload = isPracticeNoCd(h) ? 0.1 : 1.0;
      const speed = 670 + power * 490;
      const dmg = Math.round(32 + power * 46);
      h.attackCd = 0.22; h.attackAnim = 0.26; h.attackAnimMax = 0.26;
      h.bowCharge = 0; h.chargingBow = false; h.bowStaminaSpent = 0;
      handleShotStealth();
      playSfx('arrow');
      state.projectiles.push({
        kind: 'arrow', team: h.team, owner: h, x: muzzleX, y: muzzleY,
        vx: Math.cos(h.aimAngle) * speed, vy: Math.sin(h.aimAngle) * speed,
        gravity: power > 0.75 ? 36 : 120, r: 5.5, dmg,
        color: power > 0.8 ? '#f59e0b' : '#fef08a', life: 2.6, blocksOnTerrain: true,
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
    // Tường chắn
    if (!noCd) h.cdQ = CLASSES.vanguard.cdQ;
    const wallX = clamp(h.x + h.facing * 44, 70, WORLD_W - 70);
    state.shieldWalls.push({ team: h.team, owner: h, x: wallX, y: h.y, h: 86, hp: 220, maxHp: 220, life: 5.5, maxLife: 5.5, facing: h.facing });
    h.attackAnim = 0.3; h.attackAnimMax = 0.3;
    playSfx('shield_wall');
    addText(wallX, h.y - 96, 'TƯỜNG CHẮN!', '#38bdf8', 13);
    spawnParticles(wallX, h.y - 44, 12, '#38bdf8', 120, 3.6, 40);
  } else if (h.cls === 'mage') {
    // Dịch chuyển tức thời (pierces walkways & spawn walls)
    if (!infRes && h.res < 25) { if (h === state.myHero) addText(h.x, h.y - 78, 'Cần 25 Mana!', '#a78bfa', 11.5); return; }
    if (!infRes) h.res -= 25;
    if (!noCd) h.cdQ = CLASSES.mage.cdQ;
    h.afterimages.push({ x: h.x, y: h.y, facing: h.facing, life: 0.45, maxLife: 0.45 });
    spawnParticles(h.x, h.y - 36, 12, '#a855f7', 150, 3.6, 0);
    let dx = 0, dy = 0;
    if (inputDirs) { dx = inputDirs.dx; dy = inputDirs.dy; }
    else { dx = h.facing; dy = -0.25; }
    if (dx === 0 && dy === 0) { dx = Math.cos(h.aimAngle); dy = Math.sin(h.aimAngle); }
    const len = Math.hypot(dx, dy) || 1;
    h.x = clamp(h.x + (dx / len) * 165, 75, WORLD_W - 75);
    h.y = clamp(h.y + (dy / len) * 165, 120, GROUND_Y);
    for (const sw of map.spawnWalls) {
      if (h.x > sw.x - 14 && h.x < sw.x + sw.w + 14 && h.y > sw.y && h.y - 60 < sw.y + sw.h) {
        h.x = dx >= 0 ? sw.x + sw.w + 20 : sw.x - 20;
      }
    }
    h.vy = Math.min(h.vy, -75);
    playSfx('blink');
    spawnParticles(h.x, h.y - 36, 14, '#38bdf8', 165, 3.6, 0);
    addText(h.x, h.y - 78, '🌀 DỊCH CHUYỂN TỨC THỜI!', '#c084fc', 12);
  } else if (h.cls === 'archer') {
    // Lộn né (casting skill breaks BOTH Vô Hình and Tàng Hình!)
    if (!noCd) h.cdQ = CLASSES.archer.cdQ;
    breakArcherStealth(h);
    h.rollTimer = 0.32;
    h.rollDir = inputDirs ? (inputDirs.dx || h.facing) : (h.aiStrafeDir || -h.facing);
    h.vx = h.rollDir * (82 / 0.32);
    playSfx('roll');
    addText(h.x, h.y - 72, 'LỘN NÉ!', '#2dd4bf', 12.5);
    spawnParticles(h.x, h.y - 14, 8, '#e2e8f0', 90, 3.2, 40);
  } else if (h.cls === 'cleric') {
    // Vùng đất thần thánh
    if (!infRes && h.res < 25) { if (h === state.myHero) addText(h.x, h.y - 78, 'Cần 25 Mana!', '#34d399', 11.5); return; }
    if (!infRes) h.res -= 25;
    if (!noCd) h.cdQ = CLASSES.cleric.cdQ;
    const cx = clamp(h.x + h.facing * 42, 95, WORLD_W - 95);
    state.healCircles.push({ team: h.team, owner: h, x: cx, y: h.y, r: 112, life: 6.0, maxLife: 6.0, tick: 0 });
    h.attackAnim = 0.32; h.attackAnimMax = 0.32;
    playSfx('holy_wave');
    addText(cx, h.y - 76, 'VÙNG ĐẤT THẦN THÁNH!', '#34d399', 13);
    spawnParticles(cx, h.y - 8, 14, '#34d399', 115, 3.6, -100);
  }
}

// --- ULTIMATE R ---
export function triggerUltR(h, aimWx = state.mouse.wx, aimWy = state.mouse.wy) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || h.spawnPrepTimer > 0 || state.matchOver || h.cdR > 0) return;
  const infRes = isPracticeInfiniteRes(h), noCd = isPracticeNoCd(h);

  if (h.cls === 'vanguard') {
    // Xung phong: Lock cursor enemy -> 2s stun on locked enemy + push surrounding enemies across explosion radius!
    const target = findVanguardUltTarget(h, aimWx, aimWy);
    if (!target) {
      if (h === state.myHero) addText(h.x, h.y - 82, 'Không có địch trong tầm Xung phong!', '#fbbf24', 11.5);
      return;
    }
    if (!noCd) h.cdR = CLASSES.vanguard.cdR;
    h.leapActive = true;
    h.leapTargetId = target.id;
    h.onGround = false;
    const dx = target.x - h.x, dy = target.y - h.y;
    h.vy = clamp(-520 + Math.min(0, dy * 0.88), -760, -400);
    h.vx = dx * 1.7;
    h.facing = dx >= 0 ? 1 : -1;
    playSfx('jump');
    addText(h.x, h.y - 84, `💥 XUNG PHONG → ${target.name}!`, '#fbbf24', 13);
    spawnParticles(h.x, h.y - 8, 12, '#93c5fd', 140, 4, 200);
  } else if (h.cls === 'mage') {
    // 3 Staff-Dependent Elemental Ultimates (same 440px zone width, 50 MP, CD 18s, pierces terrain!)
    if (!infRes && h.res < 50) { if (h === state.myHero) addText(h.x, h.y - 80, 'Cần 50 Mana!', '#a78bfa', 12); return; }
    if (!infRes) h.res -= 50;
    if (!noCd) h.cdR = CLASSES.mage.cdR;
    h.ultFloatTimer = 1.35;

    const wId = CLASSES.mage.weapons[h.weaponIdx].id;
    const center = clamp(aimWx, 180, WORLD_W - 180);
    const halfSpan = CLASSES.mage.ultWidth * 0.5; // 220px each side (total 440px)

    if (wId === 'staff_fire') {
      // 1. MƯA THIÊN THẠCH — 100% guaranteed Burn!
      playSfx('fireball');
      addText(h.x, h.y - 84, '☄️ MƯA THIÊN THẠCH!', '#fb923c', 14);
      for (let i = 0; i < 8; i++) {
        const delay = i * 0.14;
        const tx = center - halfSpan + (i + 0.5) * (CLASSES.mage.ultWidth / 8) + (Math.random() - 0.5) * 22;
        state.projectiles.push({
          kind: 'meteor', team: h.team, owner: h,
          x: tx - 95, y: -30 - delay * 420,
          vx: 115, vy: 650, r: 15, color: '#f97316',
          life: 3.6, blocksOnTerrain: false, fromAbove: true, hitIds: new Set(),
        });
      }
    } else if (wId === 'staff_ice') {
      // 2. BÃO TUYẾT — Gorgeous swirling frost storm covering 440px, 100% guaranteed Freeze!
      playSfx('blizzard');
      addText(h.x, h.y - 84, '❄️ BÃO TUYẾT!', '#7dd3fc', 14.5);
      state.blizzardZones.push({
        team: h.team, owner: h, x: center, halfW: halfSpan,
        life: 3.0, maxLife: 3.0, tick: 0.05,
        flakes: Array.from({ length: 42 }, () => ({
          ox: (Math.random() - 0.5) * CLASSES.mage.ultWidth,
          y: Math.random() * GROUND_Y,
          sp: 260 + Math.random() * 240,
          sz: 2.5 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
        })),
      });
    } else if (wId === 'staff_lightning') {
      // 3. SẤM SÉT — Faster sky-to-ground thunderbolts across 440px, higher dmg + chain lightning!
      playSfx('lightning');
      addText(h.x, h.y - 84, '⚡ SẤM SÉT!', '#c084fc', 14.5);
      const count = 5;
      for (let i = 0; i < count; i++) {
        const bx = center - halfSpan + (i + 0.5) * (CLASSES.mage.ultWidth / count) + (Math.random() - 0.5) * 28;
        state.thunderStrikes.push({
          team: h.team, owner: h,
          x: clamp(bx, 90, WORLD_W - 90),
          delay: 0.12 + i * 0.13, // drops MUCH faster than meteors!
          warnDuration: 0.18,
          flashLife: 0,
          struck: false,
        });
      }
    }
  } else if (h.cls === 'archer') {
    // Xạ Tiễn: 3 diverging piercing arrows, marks enemies AND strips Vô Hình & Tàng Hình! (Casting reveals Archer)
    if (!noCd) h.cdR = CLASSES.archer.cdR;
    breakArcherStealth(h);
    const shoulderY = h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
    h.attackAnim = 0.28; h.attackAnimMax = 0.28;
    playSfx('mark_ult');
    [-0.14, 0, 0.14].forEach(off => {
      const ang = h.aimAngle + off;
      state.projectiles.push({
        kind: 'mark_arrow', team: h.team, owner: h,
        x: h.x + Math.cos(ang) * 26, y: shoulderY + Math.sin(ang) * 18,
        vx: Math.cos(ang) * 1140, vy: Math.sin(ang) * 1140,
        gravity: 0, r: 7, dmg: 24, color: '#f43f5e',
        life: 2.6, blocksOnTerrain: false, pierceAll: true, pierceShield: true, hitIds: new Set(),
      });
    });
    addText(h.x, h.y - 78, '👁️ XẠ TIỄN!', '#fb7185', 13.5);
    spawnParticles(h.x + h.facing * 18, shoulderY, 12, '#f43f5e', 130, 3.6, 30);
  } else if (h.cls === 'cleric') {
    // Ước Nguyện: 0 MP, costs 25% own HP, remote heal or spot-revive (25% HP, keeps weapon locked, NO 5s base prep!)
    const target = findClericCursorTarget(h, aimWx, aimWy);
    if (!target) { if (h === state.myHero) addText(h.x, h.y - 78, 'Không có đồng minh!', '#facc15', 11.5); return; }
    const hpCost = Math.round(h.maxHp * 0.25);
    if (!isPracticeGod(h) && h.hp <= 15) { if (h === state.myHero) addText(h.x, h.y - 78, 'HP quá thấp!', '#f87171', 11.5); return; }
    if (!isPracticeGod(h)) h.hp = Math.max(1, h.hp - hpCost);
    if (!noCd) h.cdR = CLASSES.cleric.cdR;
    h.attackAnim = 0.55; h.attackAnimMax = 0.55;
    playSfx('revive');
    if (!isPracticeGod(h)) addText(h.x, h.y - 78, `-${hpCost} HP (Ước Nguyện)`, '#fb7185', 12);
    addReviveBeam(target.x, target.y);
    spawnParticles(target.x, target.y - 36, 20, '#fde047', 165, 4.2, -90);
    if (target.downed) {
      target.downed = false;
      target.downedTimer = 0;
      target.spawnPrepTimer = 0; // Explicitly NOT a base respawn! Keeps weaponLocked as-is!
      target.hp = Math.max(1, Math.round(target.maxHp * 0.25));
      target.healFlash = 0.9;
      target.lastHealedBy = { id: h.id, t: state.time };
      addText(target.x, target.y - 94, `👼 ƯỚC NGUYỆN HỒI SINH (+${target.hp} HP)!`, '#facc15', 14);
      pushKillfeed(h, target, '👼 Ước Nguyện!');
    } else {
      applyHeal(target, 95, 'ƯỚC NGUYỆN!', h);
    }
  }
}

// Vanguard R (Xung phong) Landing Impact:
// - Primary locked enemy: Stunned for 2.0s!
// - Surrounding enemies within BLAST_R: Knocked back cleanly across the explosion distance!
export function triggerVanguardSlam(h) {
  const primaryId = h.leapTargetId;
  h.leapActive = false;
  h.leapTargetId = null;
  h.vx = 0;
  playSfx('vanguard_ult');
  if (h === state.myHero) state.screenShake = 12;

  const BLAST_R = 188;
  addShockwave({ x: h.x, y: h.y - 8, r: 16, maxR: BLAST_R, color: '#fbbf24', life: 0.44, maxLife: 0.44 });
  spawnParticles(h.x, h.y - 10, 24, '#fbbf24', 240, 4.8, 360);

  let primaryEnemy = state.heroes.find(en => en.id === primaryId && en.team !== h.team && !en.downed && Math.hypot(en.x - h.x, en.y - h.y) < 115);
  if (!primaryEnemy) {
    primaryEnemy = state.heroes
      .filter(en => en.team !== h.team && !en.downed && Math.hypot(en.x - h.x, en.y - h.y) < 75)
      .sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] || null;
  }

  state.heroes.forEach(en => {
    if (en.team === h.team || en.downed) return;
    const dist = Math.hypot(en.x - h.x, en.y - h.y);
    if (dist > BLAST_R) return;

    if (primaryEnemy && en.id === primaryEnemy.id) {
      // Locked target -> 2.0s STUN!
      en.stun = Math.max(en.stun, 2.0);
      applyDamage(en, h, 78, { knockX: 0, knockY: -90, tag: '⚡ CHOÁNG 2s!', color: '#facc15' });
    } else {
      // Surrounding enemies -> Pushed outward proportional to explosion range!
      const dir = en.x >= h.x ? 1 : -1;
      const pushDist = Math.max(80, BLAST_R - dist + 65);
      const knockX = dir * clamp(pushDist * 3.1, 350, 620);
      applyDamage(en, h, 48, { knockX, knockY: -225, tag: '💥 ĐẨY LÙI!', color: '#fb923c' });
    }
  });
}

// Apply Local or Remote Player Input to a Hero
export function applyPlayerControl(h, inp, dt) {
  // During 5-second Base Spawn Prep: CAN pick weapons (1/2/3), CANNOT move/attack/cast!
  if (h.spawnPrepTimer > 0) {
    if (typeof inp.weaponIdx === 'number' && !h.weaponLocked) {
      h.weaponIdx = clamp(inp.weaponIdx, 0, CLASSES[h.cls].weapons.length - 1);
    }
    h.vx = 0;
    h.blocking = false;
    h.crouching = false;
    h.chargingBow = false;
    h.bowCharge = 0;
    h.aimAngle = inp.aimAngle;
    return;
  }

  if (h.freeze > 0) {
    h.vx *= 0.6; h.blocking = false; h.chargingBow = false;
    return;
  }

  // Weapon swap only allowed if NOT weaponLocked (e.g., Practice mode or during Spawn Prep)
  if (!h.weaponLocked && typeof inp.weaponIdx === 'number' && inp.weaponIdx !== h.weaponIdx) {
    h.weaponIdx = clamp(inp.weaponIdx, 0, CLASSES[h.cls].weapons.length - 1);
    h.chargingBow = false; h.bowCharge = 0; h.bowStaminaSpent = 0;
  }

  h.blocking = h.cls === 'vanguard' && !!inp.block;
  h.aimAngle = inp.aimAngle;
  if (h.rollTimer <= 0 && !h.leapActive) h.facing = Math.cos(h.aimAngle) >= 0 ? 1 : -1;

  if (h.stun <= 0 && h.rollTimer <= 0 && !h.leapActive) {
    h.crouching = !!inp.crouch && h.onGround;
    const spd = (h.crouching ? 96 : (h.blocking ? 112 : 272)) * (h.slow > 0 ? 0.58 : 1.0);
    if (inp.moveL) h.vx = -spd;
    else if (inp.moveR) h.vx = spd;
    else h.vx *= Math.pow(0.0008, dt);

    // NO double-tap S drop-through! Only W/Space/Up jumps cleanly.
    if (inp.jump && h.onGround) {
      h.vy = JUMP_VEL;
      h.onGround = false;
      h.squashX = 0.86;
      h.squashY = 1.15;
      playSfx('jump');
      spawnParticles(h.x, h.y, 5, '#cbd5e1', 70, 2.8, 180);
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
    } else {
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
  if (h.multiKillTimer > 0) {
    h.multiKillTimer = Math.max(0, h.multiKillTimer - dt);
    if (h.multiKillTimer <= 0) h.multiKillCount = 0;
  }

  // 5-second Base Spawn Prep countdown -> Lock weapon when finished!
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

  // Downed state -> Base Respawn after 5s WITH 5s Spawn Prep!
  if (h.downed) {
    h.vx *= 0.85;
    h.vy += 1280 * dt;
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
      h.longAmmo = 1; h.longReload = 0; h.xbowAmmo = 4; h.xbowReload = 0; h.shortAmmo = 8; h.shortReload = 0;
      h.damageLog = {};
      if (state.playMode === '3v3') {
        h.spawnPrepTimer = SPAWN_PREP_TIME;
        h.weaponLocked = false;
        h.aiPickedSpawnWeapon = false;
        if (h === state.myHero && state.uiHooks.onRebuildHud) state.uiHooks.onRebuildHud();
        addText(h.x, h.y - 76, '🛡️ CHỌN VŨ KHÍ (5s)', '#fde047', 13);
      } else {
        addText(h.x, h.y - 74, 'HỒI SINH!', '#38bdf8', 13);
      }
    }
    return;
  }

  // Archer reloads
  if (h.cls === 'archer') {
    if (h.longReload > 0) { h.longReload = Math.max(0, h.longReload - dt); if (h.longReload <= 0) h.longAmmo = h.longMax; }
    if (h.xbowReload > 0) { h.xbowReload = Math.max(0, h.xbowReload - dt); if (h.xbowReload <= 0) h.xbowAmmo = h.xbowMax; }
    if (h.shortReload > 0) { h.shortReload = Math.max(0, h.shortReload - dt); if (h.shortReload <= 0) h.shortAmmo = h.shortMax; }
  }

  h.afterimages.forEach(a => a.life -= dt);
  h.afterimages = h.afterimages.filter(a => a.life > 0);
  h.squashX += (1 - h.squashX) * Math.min(1, dt * 12);
  h.squashY += (1 - h.squashY) * Math.min(1, dt * 12);

  // Control dispatch
  if (h === state.myHero) {
    const localInp = buildLocalInput(h);
    applyPlayerControl(h, localInp, dt);
    state.pendingActions = { q: false, r: false, f: false, tapAttack: false, bowRelease: false };
  } else if (!h.isBot && h.clientId) {
    const rInp = state.remoteInputs.get(h.clientId);
    if (rInp) {
      applyPlayerControl(h, rInp, dt);
      rInp.q = false; rInp.r = false; rInp.f = false; rInp.tapAttack = false; rInp.bowRelease = false;
    }
  } else {
    updateBotAI(h, dt);
  }

  if (h.rollTimer > 0) h.rollTimer = Math.max(0, h.rollTimer - dt);

  // Resource Regen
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

  // v5 Archer 2-Tier Passive:
  // 1) Crouch still for 2.0s -> 'invisible' (100% invisible on enemy screen, shooting keeps invis!)
  // 2) Move while still holding crouch -> transitions to 'stealth' (semi-transparent, shooting breaks stealth!)
  // 3) Stand up / airborne / marked -> 'none'
  if (h.cls === 'archer') {
    if (h.marked > 0 || h.cdStealth > 0 || !h.crouching || !h.onGround || h.spawnPrepTimer > 0) {
      h.crouchStillTimer = 0;
      h.stealthMode = 'none';
      h.stealthLevel = Math.max(0, h.stealthLevel - dt * 4);
    } else {
      const isMovingCrouch = Math.abs(h.vx) >= 18;
      if (!isMovingCrouch) {
        // Crouching still: charge up to 2.0s for full Vô Hình!
        if (h.stealthMode !== 'invisible') {
          h.crouchStillTimer += dt;
          if (h.crouchStillTimer >= 2.0) {
            h.stealthMode = 'invisible';
            h.stealthLevel = 1.0;
            if (h === state.myHero) addText(h.x, h.y - 76, '👻 VÔ HÌNH!', '#2dd4bf', 13);
          } else if (h.stealthMode === 'stealth') {
            h.stealthLevel = 0.72;
          }
        } else {
          h.stealthLevel = 1.0;
        }
      } else {
        // Crouch-walking: if already achieved Vô Hình or Tàng Hình, maintain Tàng Hình!
        if (h.stealthMode === 'invisible' || h.stealthMode === 'stealth') {
          h.stealthMode = 'stealth';
          h.stealthLevel = 0.72;
          h.crouchStillTimer = 0;
        } else {
          // Moving before reaching 2s resets the charge
          h.crouchStillTimer = 0;
          h.stealthLevel = Math.max(0, h.stealthLevel - dt * 4);
        }
      }
    }
  }

  // Sloped physics step
  stepHeroPhysics(
    h, dt, state.activeMapId, state.heroes,
    triggerVanguardSlam,
    (jp) => {
      playSfx('jumppad');
      spawnParticles(jp.x, GROUND_Y - 4, 10, '#38bdf8', 130, 3.6, -120);
    }
  );
}

// Update World Systems (Pickups, Zones, Blizzard, Thunder, Projectiles, FX)
export function updateCombatSystems(dt) {
  // 1. Glowing +50 HP Pickups (no text label on orb!)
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
      if (Math.hypot(h.x - pk.x, (h.y - 32) - pk.y) < 34) {
        pk.active = false;
        pk.respawnTimer = 9.0;
        playSfx('pickup');
        applyHeal(h, PICKUP_HEAL_AMOUNT);
        spawnParticles(pk.x, pk.y, 14, '#fde047', 145, 3.8, -80);
        break;
      }
    }
  });

  // 2. Shield Walls
  state.shieldWalls.forEach(sw => sw.life -= dt);
  state.shieldWalls = state.shieldWalls.filter(sw => sw.life > 0 && sw.hp > 0);

  // 3. Cleric Q (Vùng đất thần thánh)
  state.healCircles.forEach(c => {
    c.life -= dt; c.tick -= dt;
    state.heroes.forEach(h => {
      if (!h.downed && h.team !== c.team && Math.abs(h.x - c.x) < c.r && Math.abs(h.y - c.y) < 68) {
        h.slow = Math.max(h.slow, 0.35);
      }
    });
    if (c.tick <= 0) {
      c.tick = 0.65;
      spawnParticles(c.x + (Math.random() - 0.5) * c.r * 1.5, c.y - 6, 4, '#34d399', 45, 3, -80);
      state.heroes.forEach(h => {
        if (h.downed) return;
        if (Math.abs(h.x - c.x) < c.r && Math.abs(h.y - c.y) < 68) {
          if (h.team === c.team) { if (h.hp < h.maxHp) applyHeal(h, 15, '', c.owner); }
          else {
            applyDamage(h, c.owner, 11, { tag: 'ĐỘC', color: '#c084fc' });
            spawnParticles(h.x, h.y - 34, 4, '#a855f7', 50, 3, -65);
          }
        }
      });
    }
  });
  state.healCircles = state.healCircles.filter(c => c.life > 0);

  // 4. Mage Ice Ult — BÃO TUYẾT (100% guaranteed Freeze!)
  state.blizzardZones.forEach(bz => {
    bz.life -= dt;
    bz.tick -= dt;
    bz.flakes.forEach(fl => {
      fl.y += fl.sp * dt;
      fl.ox -= 75 * dt;
      fl.rot += dt * 3.5;
      if (fl.y > GROUND_Y) fl.y = -10;
      if (fl.ox < -bz.halfW) fl.ox = bz.halfW;
    });
    if (bz.tick <= 0) {
      bz.tick = 0.55;
      state.heroes.forEach(en => {
        if (en.team !== bz.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - bz.x) <= bz.halfW) {
          en.freeze = Math.max(en.freeze, 1.35); // 100% guaranteed Freeze!
          en.slow = Math.max(en.slow, 2.8);
          playSfx('freeze');
          spawnParticles(en.x, en.y - 36, 10, '#bae6fd', 120, 3.8, 50);
          applyDamage(en, bz.owner, 22, { pierceShield: true, tag: '❄️ ĐÓNG BĂNG!', color: '#7dd3fc' });
        }
      });
    }
  });
  state.blizzardZones = state.blizzardZones.filter(bz => bz.life > 0);

  // 5. Mage Lightning Ult — SẤM SÉT (faster bolts, higher dmg + chain to nearby enemies!)
  state.thunderStrikes.forEach(ts => {
    if (!ts.struck) {
      ts.delay -= dt;
      if (ts.delay <= 0) {
        ts.struck = true;
        ts.flashLife = 0.36;
        playSfx('thunder');
        if (state.myHero && Math.abs(state.myHero.x - ts.x) < 600) state.screenShake = Math.max(state.screenShake, 8);
        addShockwave({ x: ts.x, y: GROUND_Y - 8, r: 12, maxR: 95, color: '#c084fc', life: 0.32, maxLife: 0.32 });
        spawnParticles(ts.x, GROUND_Y - 14, 16, '#e0f2fe', 210, 4.2, 220);

        // Sky-to-ground vertical lightning arc
        const boltPts = [];
        for (let y = 0; y <= GROUND_Y; y += 85) {
          boltPts.push({ x: ts.x + (y === 0 || y >= GROUND_Y ? 0 : (Math.random() - 0.5) * 34), y });
        }
        addLightningArc(boltPts, '#a855f7', '#ffffff', 9);

        // Direct strike hits ALL enemies in column (pierces platforms & walls!)
        const directHits = [];
        state.heroes.forEach(en => {
          if (en.team !== ts.team && !en.downed && en.spawnPrepTimer <= 0 && Math.abs(en.x - ts.x) <= 68) {
            directHits.push(en);
            applyDamage(en, ts.owner, 64, { pierceShield: true, tag: '⚡ SẤM SÉT!', color: '#e879f9' });
          }
        });

        // Chain lightning from each struck enemy to surrounding enemies within 260px!
        const chainedIds = new Set(directHits.map(e => e.id));
        directHits.forEach(src => {
          state.heroes.forEach(other => {
            if (other.team !== ts.team && !other.downed && other.spawnPrepTimer <= 0 && !chainedIds.has(other.id)) {
              if (Math.hypot(other.x - src.x, other.y - src.y) <= 265) {
                chainedIds.add(other.id);
                addLightningArc([{ x: src.x, y: src.y - 36 }, { x: other.x, y: other.y - 36 }], '#38bdf8', '#f5d0fe', 5.5);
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

  // 6. Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.life -= dt;
    if (p.gravity) p.vy += p.gravity * dt;
    const prevX = p.x, prevY = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt;

    let remove = p.life <= 0 || p.x < 10 || p.x > WORLD_W - 10 || p.y > GROUND_Y + 12;

    if (!remove && p.blocksOnTerrain && hitTerrainSegment(prevX, prevY, p.x, p.y, state.activeMapId)) {
      remove = true;
      spawnParticles(p.x, p.y, 6, '#cbd5e1', 100, 3, 200);
      if (p.kind === 'fireball') {
        playSfx('explode');
        addShockwave({ x: p.x, y: p.y, r: 8, maxR: 72, color: '#f97316', life: 0.25, maxLife: 0.25 });
      }
    }

    // Fire Mage Ult — Meteor (pierces platforms/walls + 100% GUARANTEED BURN!)
    if (p.kind === 'meteor') {
      for (const en of state.heroes) {
        if (en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && !p.hitIds.has(en.id) && Math.hypot(en.x - p.x, (en.y - 34) - p.y) < 38) {
          p.hitIds.add(en.id);
          en.burn = 3.2; en.burnTick = 0.45; en.burnSource = p.owner;
          playSfx('explode');
          addShockwave({ x: p.x, y: p.y, r: 10, maxR: 76, color: '#f97316', life: 0.28, maxLife: 0.28 });
          applyDamage(en, p.owner, 44, { knockX: (en.x >= p.x ? 1 : -1) * 85, pierceShield: true, tag: '☄️ THIÊU ĐỐT!', color: '#fb923c' });
        }
      }
      if (p.y >= GROUND_Y - 4) {
        remove = true;
        playSfx('explode');
        state.screenShake = Math.max(state.screenShake, 6);
        addShockwave({ x: p.x, y: GROUND_Y - 6, r: 10, maxR: 90, color: '#f97316', life: 0.34, maxLife: 0.34 });
        spawnParticles(p.x, GROUND_Y - 8, 14, '#fb923c', 185, 4.4, 290);
        state.heroes.forEach(en => {
          if (en.team !== p.team && !en.downed && en.spawnPrepTimer <= 0 && !p.hitIds.has(en.id) && Math.hypot(en.x - p.x, (en.y - 32) - GROUND_Y) < 96) {
            en.burn = 3.2; en.burnTick = 0.45; en.burnSource = p.owner; // 100% guaranteed Burn!
            applyDamage(en, p.owner, 42, { knockX: (en.x >= p.x ? 1 : -1) * 85, pierceShield: true, tag: '☄️ THIÊU ĐỐT!', color: '#fb923c' });
          }
        });
      }
    }

    // Shield Wall Interception (front only, open above & behind)
    if (!remove && !p.pierceShield && !p.pierceAll && !p.fromAbove && p.kind !== 'bounce_heal') {
      for (const sw of state.shieldWalls) {
        if (sw.team === p.team) continue;
        if (segmentIntersectsRect(prevX, prevY, p.x, p.y, { x: sw.x - 10, y: sw.y - sw.h, w: 20, h: sw.h })) {
          const fromFront = (p.vx * sw.facing) < 0;
          const steepTop = Math.abs(p.vy) > Math.abs(p.vx) * 1.15 && p.vy > 0;
          if (fromFront && !steepTop) {
            sw.hp -= 20; remove = true;
            playSfx('block');
            spawnParticles(p.x, p.y, 9, '#38bdf8', 140, 3.5, 90);
            addText(sw.x, p.y - 12, 'TƯỜNG CHẮN!', '#38bdf8', 11.5);
            break;
          }
        }
      }
    }

    // Cleric homing bounce heal
    if (!remove && p.kind === 'bounce_heal' && p.target) {
      const tx = p.target.x, ty = p.target.y - 34;
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
      p.vx += (dx / d * 580 - p.vx) * Math.min(1, dt * 8);
      p.vy += (dy / d * 580 - p.vy) * Math.min(1, dt * 8);
      if (d < 26) { applyHeal(p.target, 24, '', p.owner); remove = true; }
    }

    // Cleric Orb ally heal
    if (!remove && p.kind === 'cleric_orb') {
      for (const a of state.heroes) {
        if (a.team === p.team && a !== p.owner && !a.downed && rectHitPoint(getBodyBox(a), p.x, p.y, 8)) {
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
        const hitBody = rectHitPoint(getBodyBox(en), p.x, p.y, p.r * 0.6);
        if (!hitHead && !hitBody) continue;

        if (p.kind === 'mark_arrow') {
          if (!p.hitIds.has(en.id)) {
            p.hitIds.add(en.id);
            en.marked = 6.5;
            en.markedByTeam = p.team;
            // v5: Xạ Tiễn strips BOTH Vô Hình & Tàng Hình!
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
        }
        if (p.kind === 'fireball') {
          playSfx('explode');
          addShockwave({ x: p.x, y: p.y, r: 8, maxR: 82, color: '#f97316', life: 0.28, maxLife: 0.28 });
          spawnParticles(p.x, p.y, 14, '#f97316', 175, 4, 140);
          state.heroes.forEach(o => {
            if (o.team !== p.team && !o.downed && Math.hypot(o.x - p.x, (o.y - 34) - p.y) < 92 && !hitTerrainSegment(p.x, p.y, o.x, o.y - 34, state.activeMapId)) {
              if (Math.random() < 0.25) {
                o.burn = 3.0; o.burnTick = 0.45; o.burnSource = p.owner;
                addText(o.x, o.y - 84, '🔥 THIÊU ĐỐT (-30% HỒI MÁU)!', '#fb923c', 11.5);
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
            addText(en.x, en.y - 84, '🧊 ĐÓNG BĂNG 1s!', '#7dd3fc', 13);
            spawnParticles(en.x, en.y - 36, 12, '#bae6fd', 135, 3.8, 60);
          }
          applyDamage(en, p.owner, 24, { knockX: Math.sign(p.vx) * 35, tag: didFreeze ? 'ĐÓNG BĂNG!' : 'LÀM CHẬM', color: '#38bdf8' });
          remove = true;
        } else if (p.kind === 'holy_beam') {
          applyDamage(en, p.owner, 26, { knockX: Math.sign(p.vx) * 30, tag: 'TIA SÁNG', color: '#fde047' });
          const wounded = state.heroes.filter(a => a.team === p.team && !a.downed && a !== p.owner).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
          if (wounded) {
            state.projectiles.push({ kind: 'bounce_heal', team: p.team, owner: p.owner, x: en.x, y: en.y - 38, vx: 0, vy: -120, target: wounded, r: 6.5, color: '#34d399', life: 2.5 });
          }
          remove = true;
        } else if (p.kind === 'cleric_orb') {
          en.poison = 4.0; en.poisonTick = 0.2; en.poisonSource = p.owner;
          applyDamage(en, p.owner, 18, { tag: 'TRÚNG ĐỘC!', color: '#c084fc' });
          remove = true;
        } else if (p.kind === 'arrow' || p.kind === 'xbow_bolt') {
          if (p.antiHeal) {
            en.antiHeal = 5.0;
            addText(en.x, en.y - 84, '💔 -30% HỒI MÁU!', '#fb7185', 11.5);
          }
          applyDamage(en, p.owner, p.dmg, {
            knockX: Math.sign(p.vx) * 70,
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
