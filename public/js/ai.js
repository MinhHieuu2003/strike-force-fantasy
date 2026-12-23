// Tactical 4-Class Bot AI (v7 — Abyss/Lava Hazard-Aware + New Vanguard 3-Weapon Q/R Kits!)

import { CLASSES, JUMP_VEL } from './constants.js';
import { getMap } from './maps.js';
import { state } from './state.js';
import { hitTerrainSegment } from './physics.js';
import { triggerAttack, triggerSkillQ, triggerUltR, launchVanguardSpearUlt } from './combat.js';

// Check if stepping ahead leads into a chasm gap / abyss / lava pit!
function hasSolidAhead(h, dir, map) {
  const probeX = h.x + dir * 56;
  for (const p of map.platforms) {
    if (probeX >= p.x1 && probeX <= p.x2 && p.y1 >= h.y - 60) return true;
  }
  if (!map.hasBottomVoid) {
    if (!map.lavaPit) return true;
    if (probeX <= map.lavaPit.x1 - 20 || probeX >= map.lavaPit.x2 + 20) return true;
  }
  return false;
}

export function updateBotAI(h, dt) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || state.matchOver) return;

  if (h.spawnPrepTimer > 0) {
    h.vx = 0;
    if (!h.aiPickedSpawnWeapon && h.spawnPrepTimer < 3.6) {
      h.aiPickedSpawnWeapon = true;
      h.weaponIdx = Math.floor(Math.random() * CLASSES[h.cls].weapons.length);
    }
    return;
  }

  if (state.playMode === 'practice' && !state.practiceOpts.botFight) {
    h.vx *= 0.8;
    return;
  }

  const map = getMap(state.activeMapId);
  h.aiThink -= dt;
  h.aiJumpCd = Math.max(0, h.aiJumpCd - dt);

  const wantOrb = h.hp < h.maxHp * 0.65
    ? state.healthPickups.find(pk => pk.active && Math.hypot(pk.x - h.x, pk.y - h.y) < 520)
    : null;

  const foes = state.heroes.filter(o =>
    o.team !== h.team &&
    !o.downed &&
    o.spawnPrepTimer <= 0 &&
    !(o.cls === 'archer' && o.stealthMode === 'invisible' && o.marked <= 0)
  );
  const allies = state.heroes.filter(o => o.team === h.team && o !== h && !o.hazardDead);
  const nearestFoe = foes.reduce((b, c) =>
    !b || Math.hypot(c.x - h.x, c.y - h.y) < Math.hypot(b.x - h.x, b.y - h.y) ? c : b
  , null);

  if (!nearestFoe && !wantOrb) {
    h.vx *= 0.85;
    return;
  }

  if (h.cls === 'cleric') {
    const downedAlly = allies.find(a => a.downed);
    const lowAlly = allies.find(a => !a.downed && a.hp < a.maxHp * 0.55);
    if (h.cdR <= 0 && h.hp > h.maxHp * 0.42 && (downedAlly || lowAlly)) {
      const t = downedAlly || lowAlly;
      triggerUltR(h, t.x, t.y - 36);
    }
  }

  const moveTargetX = wantOrb ? wantOrb.x : nearestFoe.x;
  const moveTargetY = wantOrb ? wantOrb.y : nearestFoe.y;
  const dxMove = moveTargetX - h.x;
  const dyMove = moveTargetY - h.y;
  const dxFoe = nearestFoe ? nearestFoe.x - h.x : dxMove;
  const distFoe = nearestFoe ? Math.hypot(dxFoe, (nearestFoe.y - 36) - (h.y - 36)) : 999;

  if (nearestFoe) {
    const aimOff = h.cls === 'archer' && Math.random() < 0.30 ? -52 : -36;
    h.aimAngle = Math.atan2((nearestFoe.y + aimOff) - (h.y - 36), nearestFoe.x - h.x);
    h.facing = Math.cos(h.aimAngle) >= 0 ? 1 : -1;
  }

  // Handle Vanguard bot charging Hold-R Spear Ult
  if (h.cls === 'vanguard' && h.spearUltAiming) {
    h.vx *= 0.7;
    h.spearUltCharge = Math.min(1, h.spearUltCharge + dt * 0.85);
    const needCharge = Math.min(1, Math.max(0.25, (distFoe - 240) / 860));
    if (h.spearUltCharge >= needCharge && nearestFoe) {
      launchVanguardSpearUlt(h, nearestFoe.x, nearestFoe.y - 36);
    }
    return;
  }

  const prefDist = wantOrb ? 0 : (h.cls === 'vanguard' ? (h.weaponIdx === 1 ? 130 : 62) : (h.cls === 'cleric' ? 270 : (h.cls === 'mage' ? 350 : 450)));
  h.blocking = false;
  h.crouching = false;

  if (h.rollTimer <= 0 && !h.leapActive && h.swordDashTimer <= 0) {
    let moveDir = 0;
    const dCheck = wantOrb ? Math.abs(dxMove) : distFoe;
    if (dCheck > prefDist + 55) moveDir = Math.sign(dxMove);
    else if (!wantOrb && dCheck < prefDist - 70 && h.swordSpinTimer <= 0) moveDir = -Math.sign(dxFoe);
    else if (!wantOrb && h.cls === 'archer' && h.cdStealth <= 0 && distFoe > 280) {
      moveDir = 0;
      h.crouching = true;
    } else {
      if (h.aiThink <= 0) {
        h.aiStrafeDir = Math.random() < 0.5 ? -1 : 1;
        h.aiThink = 0.8 + Math.random() * 1.1;
      }
      moveDir = h.aiStrafeDir * 0.55;
    }

    if (h.cls === 'vanguard' && h.swordSpinTimer <= 0 && h.res > 15 && state.projectiles.some(p => p.team !== h.team && Math.hypot(p.x - h.x, p.y - (h.y - 36)) < 160)) {
      h.blocking = true;
    }

    // Hazard-aware jumping over Liurnia Abyss gaps & Altus Lava Pit!
    const stepDir = Math.sign(moveDir || h.facing);
    const dangerAhead = moveDir !== 0 && !hasSolidAhead(h, stepDir, map);

    h.vx = moveDir * (h.crouching ? 95 : (h.blocking ? 120 : 280)) * (h.slow > 0 ? 0.58 : 1.0);

    if (h.onGround && h.aiJumpCd <= 0) {
      const wallAhead = map.spawnWalls.find(w =>
        Math.abs((w.x + w.w * 0.5) - (h.x + stepDir * 40)) < 44 &&
        Math.abs(h.y - (w.y + w.h)) < 48
      );
      if (dangerAhead || wallAhead || (dyMove < -80 && Math.random() < 0.09) || Math.random() < 0.01) {
        h.vy = JUMP_VEL;
        h.onGround = false;
        h.aiJumpCd = dangerAhead ? 0.45 : 0.9;
      }
    }
  }

  if (!nearestFoe) return;
  const clearLOS = !hitTerrainSegment(h.x, h.y - 36, nearestFoe.x, nearestFoe.y - 36, state.activeMapId);

  if (h.cls === 'vanguard') {
    const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;
    if (wId === 'sword') {
      if (h.cdQ <= 0 && distFoe > 90 && distFoe < 240 && Math.abs(nearestFoe.y - h.y) < 60 && hasSolidAhead(h, h.facing, map)) {
        triggerSkillQ(h);
      }
      if (h.cdR <= 0 && distFoe < 155 && Math.random() < 0.04) triggerUltR(h, nearestFoe.x, nearestFoe.y);
      if (distFoe < 84 && h.res >= 10) triggerAttack(h);
    } else if (wId === 'spear') {
      if (h.cdQ <= 0 && distFoe < 200) triggerSkillQ(h);
      const lowFoe = foes.find(f => (f.hp / f.maxHp) < 0.22 && Math.hypot(f.x - h.x, f.y - h.y) < 1000);
      const spearTgt = lowFoe || nearestFoe;
      if (h.cdR <= 0 && distFoe > 220 && distFoe < 920 && Math.random() < 0.028) {
        h.aimAngle = Math.atan2((spearTgt.y - 36) - (h.y - 36), spearTgt.x - h.x);
        triggerUltR(h, spearTgt.x, spearTgt.y);
      }
      if (distFoe < 168 && h.res >= 10) triggerAttack(h);
    } else if (wId === 'hammer') {
      if (h.cdR <= 0 && distFoe > 120 && distFoe <= CLASSES.vanguard.ultRange && Math.random() < 0.028) {
        triggerUltR(h, nearestFoe.x, nearestFoe.y);
      }
      if (distFoe < 120 && h.res >= 10) triggerAttack(h);
    }
  } else if (h.cls === 'mage') {
    if (h.cdQ <= 0 && distFoe < 130 && h.res >= 30) { h.facing = -Math.sign(dxFoe) || 1; triggerSkillQ(h); }
    if (h.cdR <= 0 && h.res >= 60 && distFoe < 720 && Math.random() < 0.015) triggerUltR(h, nearestFoe.x, nearestFoe.y);
    if (distFoe < 680 && clearLOS && h.res >= 8 && Math.random() < 0.13) triggerAttack(h);
  } else if (h.cls === 'archer') {
    if (h.cdQ <= 0 && distFoe < 135 && hasSolidAhead(h, h.facing, map)) triggerSkillQ(h);
    if (h.cdR <= 0 && distFoe < 1100 && Math.random() < 0.022) triggerUltR(h, nearestFoe.x, nearestFoe.y);
    if (distFoe < 780 && clearLOS && h.res >= 12 && Math.random() < 0.12) {
      if (h.weaponIdx === 0) triggerAttack(h, 0.78 + Math.random() * 0.22);
      else triggerAttack(h);
    }
  } else if (h.cls === 'cleric') {
    if (h.cdQ <= 0 && h.res >= 30 && distFoe < 260) triggerSkillQ(h);
    if (distFoe < 540 && clearLOS && h.res >= 12 && Math.random() < 0.1) triggerAttack(h);
  }
}
