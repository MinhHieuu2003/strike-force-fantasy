// Tactical 4-Class Bot AI (Slope-Aware, Spawn-Prep Loadout Picker, Invisibility-Respecting)

import { CLASSES, JUMP_VEL } from './constants.js';
import { getMap } from './maps.js';
import { state } from './state.js';
import { hitTerrainSegment } from './physics.js';
import { triggerAttack, triggerSkillQ, triggerUltR } from './combat.js';

export function updateBotAI(h, dt) {
  if (h.downed || h.stun > 0 || h.freeze > 0 || state.matchOver) return;

  // During 5s Base Spawn Prep: freeze at base & choose one weapon for this life!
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
    ? state.healthPickups.find(pk => pk.active && Math.hypot(pk.x - h.x, pk.y - h.y) < 420)
    : null;

  // Enemies in 'invisible' (Vô Hình) without mark cannot be targeted by AI!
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

  // Cleric prioritizes R (Ước Nguyện) for downed or low-HP allies
  if (h.cls === 'cleric') {
    const downedAlly = allies.find(a => a.downed);
    const lowAlly = allies.find(a => !a.downed && a.hp < a.maxHp * 0.55);
    if (h.cdR <= 0 && h.hp > h.maxHp * 0.42 && (downedAlly || lowAlly)) {
      const t = downedAlly || lowAlly;
      triggerUltR(h, t.x, t.y - 32);
    }
  }

  const moveTargetX = wantOrb ? wantOrb.x : nearestFoe.x;
  const moveTargetY = wantOrb ? wantOrb.y : nearestFoe.y;
  const dxMove = moveTargetX - h.x;
  const dyMove = moveTargetY - h.y;
  const dxFoe = nearestFoe ? nearestFoe.x - h.x : dxMove;
  const distFoe = nearestFoe ? Math.hypot(dxFoe, (nearestFoe.y - 34) - (h.y - 34)) : 999;

  if (nearestFoe) {
    const aimOff = h.cls === 'archer' && Math.random() < 0.30 ? -50 : -34;
    h.aimAngle = Math.atan2((nearestFoe.y + aimOff) - (h.y - 34), nearestFoe.x - h.x);
    h.facing = Math.cos(h.aimAngle) >= 0 ? 1 : -1;
  }

  const prefDist = wantOrb ? 0 : (h.cls === 'vanguard' ? 54 : (h.cls === 'cleric' ? 235 : (h.cls === 'mage' ? 305 : 390)));
  h.blocking = false;
  h.crouching = false;

  if (h.rollTimer <= 0 && !h.leapActive) {
    let moveDir = 0;
    const dCheck = wantOrb ? Math.abs(dxMove) : distFoe;
    if (dCheck > prefDist + 50) moveDir = Math.sign(dxMove);
    else if (!wantOrb && dCheck < prefDist - 65) moveDir = -Math.sign(dxFoe);
    else if (!wantOrb && h.cls === 'archer' && h.cdStealth <= 0 && distFoe > 250) {
      moveDir = 0;
      h.crouching = true;
    } else {
      if (h.aiThink <= 0) {
        h.aiStrafeDir = Math.random() < 0.5 ? -1 : 1;
        h.aiThink = 0.8 + Math.random() * 1.1;
      }
      moveDir = h.aiStrafeDir * 0.55;
    }

    if (h.cls === 'vanguard' && h.res > 15 && state.projectiles.some(p => p.team !== h.team && Math.hypot(p.x - h.x, p.y - (h.y - 34)) < 140)) {
      h.blocking = true;
    }
    h.vx = moveDir * (h.crouching ? 80 : (h.blocking ? 105 : 230)) * (h.slow > 0 ? 0.58 : 1.0);

    if (h.onGround && h.aiJumpCd <= 0) {
      const wallAhead = map.spawnWalls.find(w =>
        Math.abs((w.x + w.w * 0.5) - (h.x + Math.sign(moveDir || h.facing) * 32)) < 36 &&
        Math.abs(h.y - (w.y + w.h)) < 45
      );
      if (wallAhead || (dyMove < -75 && Math.random() < 0.08) || Math.random() < 0.01) {
        h.vy = JUMP_VEL;
        h.onGround = false;
        h.aiJumpCd = 0.95;
      }
    }
  }

  if (!nearestFoe) return;
  const clearLOS = !hitTerrainSegment(h.x, h.y - 34, nearestFoe.x, nearestFoe.y - 34, state.activeMapId);

  if (h.cls === 'vanguard') {
    if (h.cdQ <= 0 && distFoe < 340 && distFoe > 105 && Math.random() < 0.028) triggerSkillQ(h);
    if (h.cdR <= 0 && distFoe > 110 && distFoe <= CLASSES.vanguard.ultRange && Math.random() < 0.024) triggerUltR(h, nearestFoe.x, nearestFoe.y);
    if (distFoe < (h.weaponIdx === 1 ? 115 : 78) && h.res >= 10) triggerAttack(h);
  } else if (h.cls === 'mage') {
    if (h.cdQ <= 0 && distFoe < 115 && h.res >= 30) { h.facing = -Math.sign(dxFoe) || 1; triggerSkillQ(h); }
    if (h.cdR <= 0 && h.res >= 60 && distFoe < 620 && Math.random() < 0.015) triggerUltR(h, nearestFoe.x, nearestFoe.y);
    if (distFoe < 580 && clearLOS && h.res >= 8 && Math.random() < 0.13) triggerAttack(h);
  } else if (h.cls === 'archer') {
    if (h.cdQ <= 0 && distFoe < 115) triggerSkillQ(h);
    if (h.cdR <= 0 && distFoe < 900 && Math.random() < 0.022) triggerUltR(h, nearestFoe.x, nearestFoe.y);
    if (distFoe < 680 && clearLOS && h.res >= 12 && Math.random() < 0.12) {
      if (h.weaponIdx === 0) triggerAttack(h, 0.78 + Math.random() * 0.22);
      else triggerAttack(h);
    }
  } else if (h.cls === 'cleric') {
    if (h.cdQ <= 0 && h.res >= 30 && distFoe < 240) triggerSkillQ(h);
    if (distFoe < 480 && clearLOS && h.res >= 12 && Math.random() < 0.1) triggerAttack(h);
  }
}
