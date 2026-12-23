// Tactical 4-Class Bot AI (v6 — Supports Vanguard Q Empower & All 3 Vanguard Weapon Ults + 3400x1200 Arena)

import { CLASSES, JUMP_VEL } from './constants.js';
import { getMap } from './maps.js';
import { state } from './state.js';
import { hitTerrainSegment } from './physics.js';
import { triggerAttack, triggerSkillQ, triggerUltR, launchVanguardSpearUlt } from './combat.js';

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
  const allies = state.heroes.filter(o => o.team === h.team && o !== h);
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

  // Handle Vanguard bot currently charging Spear Ult
  if (h.cls === 'vanguard' && h.spearUltAiming) {
    h.vx *= 0.7;
    h.spearUltCharge = Math.min(1, h.spearUltCharge + dt * 0.9);
    const needCharge = Math.min(1, Math.max(0.2, (distFoe - 260) / 740));
    if (h.spearUltCharge >= needCharge) {
      launchVanguardSpearUlt(h);
    }
    return;
  }

  const prefDist = wantOrb ? 0 : (h.cls === 'vanguard' ? 58 : (h.cls === 'cleric' ? 270 : (h.cls === 'mage' ? 350 : 450)));
  h.blocking = false;
  h.crouching = false;

  if (h.rollTimer <= 0 && !h.leapActive && h.swordDashTimer <= 0) {
    let moveDir = 0;
    const dCheck = wantOrb ? Math.abs(dxMove) : distFoe;
    if (dCheck > prefDist + 55) moveDir = Math.sign(dxMove);
    else if (!wantOrb && dCheck < prefDist - 70) moveDir = -Math.sign(dxFoe);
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

    if (h.cls === 'vanguard' && h.res > 15 && state.projectiles.some(p => p.team !== h.team && Math.hypot(p.x - h.x, p.y - (h.y - 36)) < 160)) {
      h.blocking = true;
    }
    h.vx = moveDir * (h.crouching ? 95 : (h.blocking ? 120 : 275)) * (h.slow > 0 ? 0.58 : 1.0);

    if (h.onGround && h.aiJumpCd <= 0) {
      const wallAhead = map.spawnWalls.find(w =>
        Math.abs((w.x + w.w * 0.5) - (h.x + Math.sign(moveDir || h.facing) * 38)) < 42 &&
        Math.abs(h.y - (w.y + w.h)) < 48
      );
      if (wallAhead || (dyMove < -90 && Math.random() < 0.08) || Math.random() < 0.01) {
        h.vy = JUMP_VEL;
        h.onGround = false;
        h.aiJumpCd = 0.95;
      }
    }
  }

  if (!nearestFoe) return;
  const clearLOS = !hitTerrainSegment(h.x, h.y - 36, nearestFoe.x, nearestFoe.y - 36, state.activeMapId);

  if (h.cls === 'vanguard') {
    const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;
    // Use Q Empower right before engaging!
    if (h.cdQ <= 0 && distFoe < 180) triggerSkillQ(h);

    if (wId === 'sword') {
      if (h.rComboWindow > 0 && distFoe < 160) triggerUltR(h, nearestFoe.x, nearestFoe.y);
      else if (h.cdR <= 0 && distFoe > 110 && distFoe < 340 && Math.abs(nearestFoe.y - h.y) < 70 && Math.random() < 0.04) {
        triggerUltR(h, nearestFoe.x, nearestFoe.y);
      }
    } else if (wId === 'spear') {
      const lowFoe = foes.find(f => (f.hp / f.maxHp) < 0.25 && Math.hypot(f.x - h.x, f.y - h.y) < 900);
      const spearTgt = lowFoe || nearestFoe;
      if (h.cdR <= 0 && clearLOS && distFoe > 220 && distFoe < 860 && Math.random() < 0.025) {
        h.aimAngle = Math.atan2((spearTgt.y - 36) - (h.y - 36), spearTgt.x - h.x);
        triggerUltR(h, spearTgt.x, spearTgt.y);
      }
    } else if (wId === 'hammer') {
      if (h.cdR <= 0 && distFoe > 120 && distFoe <= CLASSES.vanguard.ultRange && Math.random() < 0.028) {
        triggerUltR(h, nearestFoe.x, nearestFoe.y);
      }
    }
    if (distFoe < (wId === 'spear' ? 124 : 84) && h.res >= 10) triggerAttack(h);
  } else if (h.cls === 'mage') {
    if (h.cdQ <= 0 && distFoe < 130 && h.res >= 30) { h.facing = -Math.sign(dxFoe) || 1; triggerSkillQ(h); }
    if (h.cdR <= 0 && h.res >= 60 && distFoe < 720 && Math.random() < 0.015) triggerUltR(h, nearestFoe.x, nearestFoe.y);
    if (distFoe < 680 && clearLOS && h.res >= 8 && Math.random() < 0.13) triggerAttack(h);
  } else if (h.cls === 'archer') {
    if (h.cdQ <= 0 && distFoe < 130) triggerSkillQ(h);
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
