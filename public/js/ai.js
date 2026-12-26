// Autonomous Bot AI (v8 — Ladder Climbing, Hazard Gap Jumping & Updated v8 Vanguard/Mage/Archer/Cleric Skills!)

import { CLASSES, HERO_SHOULDER_STAND, HERO_STAND_H, HERO_CROUCH_H, HERO_HALF_W, JUMP_VEL } from './constants.js';
import { getMap, getPlatformYAt, getLavaPitAtX, getRideDragonState } from './maps.js';
import { state } from './state.js';
import { clamp, hasLowCeilingAbove, findTouchingLadder, findBranchStairToEnter } from './physics.js';
import {
  triggerAttack, triggerSkillQ, triggerUltR,
  launchVanguardSpearUlt, findVanguardUltTarget, findAssassinShadowTarget, findSummonerSoulTarget,
} from './combat.js';

function hasSolidAhead(x, y, mapId) {
  const map = getMap(mapId);
  for (const p of map.platforms) {
    if (x >= p.x1 && x <= p.x2) {
      const sy = getPlatformYAt(p, x);
      if (Math.abs(sy - y) < 85) return true;
    }
  }
  if (map.rideDragons) {
    for (const d of map.rideDragons) {
      const ds = getRideDragonState(d, state.time);
      if (Math.abs(x - ds.x) <= ds.halfW + 14 && Math.abs(ds.topY - y) < 80) return true;
    }
  }
  if (!map.hasBottomVoid) {
    if (getLavaPitAtX(map, x, 0)) return false;
    if (Math.abs(map.groundY - y) < 60) return true;
  }
  return false;
}

export function updateBotAI(h, dt) {
  if (h.spawnPrepTimer > 0) {
    if (!h.aiPickedSpawnWeapon) {
      h.weaponIdx = Math.floor(Math.random() * CLASSES[h.cls].weapons.length);
      h.aiPickedSpawnWeapon = true;
    }
    h.vx = 0; h.blocking = false; h.crouching = false;
    return;
  }

  if (h.downed || h.stun > 0 || h.freeze > 0 || h.rollTimer > 0 || h.leapActive || h.swordDashTimer > 0 || state.matchOver) {
    if (h.stun > 0) h.vx = 0;
    return;
  }
  if (state.playMode === 'practice' && !state.practiceOpts.botFight) {
    h.vx *= 0.85;
    h.blocking = false;
    h.crouching = false;
    h.onLadder = false;
    return;
  }

  h.aiThink -= dt;
  h.aiJumpCd = Math.max(0, h.aiJumpCd - dt);

  const enemies = state.heroes.filter(e =>
    e.team !== h.team && !e.downed && e.spawnPrepTimer <= 0 &&
    !(e.cls === 'archer' && e.stealthMode === 'invisible' && e.marked <= 0) &&
    !(e.cls === 'assassin' && e.inSmokeInvis && e.marked <= 0)
  );
  const allies = state.heroes.filter(a => a.team === h.team && a !== h && !a.isUndeadClone);
  const nearestEnemy = enemies.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];

  if (!nearestEnemy) { h.vx *= 0.85; h.onLadder = false; return; }

  const dx = nearestEnemy.x - h.x;
  const dy = nearestEnemy.y - h.y;
  const dist = Math.hypot(dx, dy);
  const shoulderY = h.y - HERO_SHOULDER_STAND;
  h.aimAngle = Math.atan2((nearestEnemy.y - 36) - shoulderY, nearestEnemy.x - h.x);
  if (h.swordSpinTimer <= 0) h.facing = dx >= 0 ? 1 : -1;

  // Pick up dropped Hammer if Vanguard has one lying nearby!
  let moveTargetX = nearestEnemy.x;
  if (h.cls === 'vanguard' && state.droppedHammers && state.droppedHammers.length > 0) {
    const myHam = state.droppedHammers.find(dh => dh.ownerId === h.id);
    if (myHam && Math.hypot(myHam.x - h.x, myHam.y - h.y) < 380) {
      moveTargetX = myHam.x;
    }
  }

  // Low HP bots prioritize health pickup across 4800px arena!
  if (h.hp < h.maxHp * 0.55) {
    const activePks = state.healthPickups.filter(pk => pk.active).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
    if (activePks[0] && Math.hypot(activePks[0].x - h.x, activePks[0].y - h.y) < 920) {
      moveTargetX = activePks[0].x;
    }
  }

  // Smart Vertical Navigation on 4800px Asymmetric Maps: seek Wind Updrafts, Sky Dragons, or Ladders!
  const map = getMap(state.activeMapId);
  if (Math.abs(dy) > 125 && Math.abs(moveTargetX - nearestEnemy.x) <= 40) {
    if (dy < -125) {
      // Going UP: prefer Wind Updraft Column or Rideable Sky Dragon or Ladder!
      let bestNavX = null, bestNavDist = 920;
      if (map.windCurrents) {
        for (const wc of map.windCurrents) {
          if (h.y >= wc.topY + 40 && h.y <= wc.botY + 50) {
            const d = Math.abs(wc.x - h.x);
            if (d < bestNavDist) { bestNavDist = d; bestNavX = wc.x; }
          }
        }
      }
      if (map.rideDragons) {
        for (const drg of map.rideDragons) {
          const ds = getRideDragonState(drg, state.time);
          if (Math.abs(ds.topY - h.y) < 155) {
            const d = Math.abs(ds.x - h.x);
            if (d < bestNavDist) { bestNavDist = d; bestNavX = ds.x; }
          }
        }
      }
      if (map.ladders) {
        for (const l of map.ladders) {
          if (Math.abs(h.y - l.botY) < 95) {
            const d = Math.abs(l.x - h.x);
            if (d < bestNavDist) { bestNavDist = d; bestNavX = l.x; }
          }
        }
      }
      if (bestNavX !== null) moveTargetX = bestNavX;
    } else if (dy > 135 && h.onGround && !h.onLadder && h.aiJumpCd <= 0) {
      // Going DOWN: use smart double-tap S drop-through if safe floor/platform exists directly underneath!
      const hasLower = map.platforms.some(p => h.x >= p.x1 + 20 && h.x <= p.x2 - 20 && getPlatformYAt(p, h.x) > h.y + 52);
      const safeGround = !map.hasBottomVoid && !getLavaPitAtX(map, h.x, -30) && h.y < map.groundY - 24;
      if (hasLower || safeGround) {
        h.dropIgnoreY = h.y + 42;
        h.dropThroughTimer = 0.34;
        h.ridingDragonId = null;
        h.y += 10;
        h.vy = 175;
        h.onGround = false;
        h.aiJumpCd = 0.9;
      } else if (map.ladders && map.ladders.length > 0) {
        const usableLad = map.ladders.filter(l => Math.abs(h.y - l.topY) < 95).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
        if (usableLad) moveTargetX = usableLad.x;
      }
    }
  }

  // Handle Vanguard Spear Hold-R Charging
  if (h.cls === 'vanguard' && h.spearUltAiming) {
    h.spearUltCharge = Math.min(1.0, h.spearUltCharge + dt * 0.9);
    const reqCharge = clamp((dist - CLASSES.vanguard.spearMinRange) / (CLASSES.vanguard.spearMaxRange - CLASSES.vanguard.spearMinRange), 0.15, 0.9);
    if (h.spearUltCharge >= reqCharge || h.spearUltCharge >= 0.95) {
      launchVanguardSpearUlt(h, nearestEnemy.x, nearestEnemy.y - 36);
    }
    return;
  }

  // Smart Branching Stair navigation for Bots on Erdtree!
  h.wantStairUp = dy < -60;
  h.wantStairDown = dy > 70;
  if (h.onGround && !h.activeStair) {
    if (h.wantStairUp) {
      const stUp = findBranchStairToEnter(h, state.activeMapId, 'up');
      if (stUp) h.activeStair = stUp;
    } else if (h.wantStairDown) {
      const stDown = findBranchStairToEnter(h, state.activeMapId, 'down');
      if (stDown) {
        h.activeStair = stDown;
        h.y += 6;
      }
    }
  }

  // Smart Vertical Ladder Climbing when target is on a higher/lower floor!
  const lad = findTouchingLadder(h, state.activeMapId);
  if (lad && Math.abs(dy) > 95) {
    if (dy < -85 && h.y > lad.topY + 6) {
      h.onLadder = true;
      h.vx = 0;
      h.vy = -250;
      return;
    } else if (dy > 95 && h.y < lad.botY - 6) {
      h.onLadder = true;
      h.vx = 0;
      h.vy = 260;
      return;
    }
  } else if (h.onLadder) {
    h.onLadder = false;
  }

  if (h.aiThink <= 0) {
    h.aiThink = 0.35 + Math.random() * 0.35;
    if (Math.random() < 0.25) h.aiStrafeDir *= -1;
  }

  const desiredDist = h.cls === 'vanguard' ? (h.weaponIdx === 1 ? 125 : 68)
    : (h.cls === 'assassin' ? (h.weaponIdx === 1 ? 280 : (h.weaponIdx === 2 ? 88 : 58))
    : (h.cls === 'summoner' ? 320
    : (h.cls === 'archer' ? 370 : (h.cls === 'cleric' ? 250 : 320))));
  const baseBotSpd = h.cls === 'assassin' ? 305 : 260;
  const moveSpd = (h.cls === 'vanguard' && h.qEmpowerTimer > 0) ? 380
    : (h.swordSpinTimer > 0 ? 275
    : (h.katanaCounterTimer > 0 ? 150
    : (h.slow > 0 ? 170 : (h.smokeBlinded ? baseBotSpd * 0.75 : baseBotSpd))));
  const toTarget = moveTargetX - h.x;
  let desiredDir = 0;
  if (Math.abs(moveTargetX - nearestEnemy.x) > 40) {
    desiredDir = Math.sign(toTarget);
  } else if (dist > desiredDist + 45) {
    desiredDir = Math.sign(dx);
  } else if (dist < desiredDist - 55) {
    desiredDir = -Math.sign(dx);
  } else {
    desiredDir = h.aiStrafeDir * 0.5;
  }

  // Hazard gap check for Liurnia abyss & Altus lava pit!
  if (h.onGround && Math.abs(desiredDir) > 0.1) {
    const probeX = h.x + Math.sign(desiredDir) * 58;
    if (!hasSolidAhead(probeX, h.y, state.activeMapId)) {
      if (h.aiJumpCd <= 0) {
        h.vy = JUMP_VEL;
        h.onGround = false;
        h.aiJumpCd = 1.1;
      } else {
        desiredDir = -Math.sign(desiredDir);
      }
    }
  }

  // Smart crouch-crawl under hanging low pillars (e.g. Village Watchtower central column!)
  let needCrawl = h.onGround && hasLowCeilingAbove(h, state.activeMapId);
  if (!needCrawl && h.onGround && Math.abs(desiredDir) > 0.1 && map.walls) {
    const checkX = h.x + Math.sign(desiredDir) * (HERO_HALF_W + 18);
    for (const w of map.walls) {
      if (checkX >= w.x && checkX <= w.x + w.w && h.y > w.y + 8 && (h.y - HERO_STAND_H) < w.y + w.h && (h.y - HERO_CROUCH_H) >= w.y + w.h) {
        needCrawl = true;
        break;
      }
    }
  }

  h.crouching = needCrawl;
  h.vx = desiredDir * (needCrawl ? 112 : moveSpd);

  if (h.onGround) h.airJumpsLeft = 1;
  if (h.onGround && !needCrawl && h.aiJumpCd <= 0 && ((dy < -75 && Math.random() < 0.16) || Math.random() < 0.015)) {
    h.vy = JUMP_VEL; h.onGround = false; h.aiJumpCd = 1.25;
  } else if (h.cls === 'assassin' && !h.onGround && !h.onLadder && h.airJumpsLeft > 0 && h.res >= 15 && dy < -110 && h.vy > -80) {
    h.res -= 15; h.airJumpsLeft = 0; h.vy = JUMP_VEL * 0.94;
  }

  if (h.cls === 'vanguard') {
    const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;
    h.blocking = dist < 240 && dist > 110 && h.res > 25 && h.swordSpinTimer <= 0 && Math.random() < 0.35;
    if (h.cdQ <= 0) {
      if (wId === 'sword' && dist < 210 && dist > 65) triggerSkillQ(h);
      else if (wId === 'spear' && dist < 280) triggerSkillQ(h);
      else if (wId === 'hammer' && dist < 310 && dist > 95) triggerSkillQ(h);
    }
    if (h.cdR <= 0) {
      if (wId === 'sword' && dist < 130) {
        triggerUltR(h, nearestEnemy.x, nearestEnemy.y - 36);
      } else if (wId === 'spear' && dist < CLASSES.vanguard.spearMaxRange && dist > 120) {
        triggerUltR(h, nearestEnemy.x, nearestEnemy.y - 36);
      } else if (wId === 'hammer' && dist < CLASSES.vanguard.ultRange && dist > 110) {
        triggerUltR(h, nearestEnemy.x, nearestEnemy.y - 30);
      }
    }
    if (dist < (wId === 'spear' ? 168 : 115) && Math.abs(dy) < 75 && !h.blocking && h.swordSpinTimer <= 0) triggerAttack(h);
  } else if (h.cls === 'mage') {
    if (dist < 130 && h.cdQ <= 0 && h.res >= 25) triggerSkillQ(h, { dx: -Math.sign(dx), dy: -0.4 });
    if (dist < 490 && h.cdR <= 0 && h.res >= 50 && Math.random() < 0.04) triggerUltR(h, nearestEnemy.x, nearestEnemy.y - 30);
    if (dist < 510 && h.res >= 5) triggerAttack(h);
  } else if (h.cls === 'archer') {
    if (dist < 145 && h.cdQ <= 0) triggerSkillQ(h);
    if (dist < 580 && h.cdR <= 0 && Math.random() < 0.03) triggerUltR(h);
    if (dist < 620) {
      if (h.weaponIdx === 0 && h.longAmmo > 0 && h.longReload <= 0 && h.attackCd <= 0) {
        triggerAttack(h, 0.55 + Math.random() * 0.4);
      } else {
        triggerAttack(h);
      }
    }
  } else if (h.cls === 'cleric') {
    const downedAlly = allies.find(a => a.downed);
    const critAlly = allies.find(a => !a.downed && a.hp < a.maxHp * 0.42);
    if ((downedAlly || critAlly) && h.cdR <= 0 && h.hp > 65) {
      const target = downedAlly || critAlly;
      triggerUltR(h, target.x, target.y - 36);
    }
    const hurtNear = allies.find(a => !a.downed && a.hp < a.maxHp * 0.72 && Math.hypot(a.x - h.x, a.y - h.y) < 180);
    if ((hurtNear || h.hp < h.maxHp * 0.65) && h.cdQ <= 0 && h.res >= 25) triggerSkillQ(h);
    if (dist < 460 && h.res >= 5) triggerAttack(h);
  } else if (h.cls === 'assassin') {
    const wId = CLASSES.assassin.weapons[h.weaponIdx].id;
    if (h.cdQ <= 0) {
      if (wId === 'katana' && dist < 175 && Math.random() < 0.08) triggerSkillQ(h);
      else if (wId !== 'katana' && (dist < 220 || h.hp < h.maxHp * 0.65) && Math.random() < 0.06) triggerSkillQ(h);
    }
    if (h.cdR <= 0) {
      if (wId === 'daggers' && dist < CLASSES.assassin.ultRange && findAssassinShadowTarget(h, nearestEnemy.x, nearestEnemy.y - 34)) {
        triggerUltR(h, nearestEnemy.x, nearestEnemy.y - 34);
      } else if (wId === 'shuriken' && dist < 350 && Math.random() < 0.05) {
        triggerUltR(h, nearestEnemy.x, nearestEnemy.y - 34);
      } else if (wId === 'katana' && dist < 430 && Math.abs(dy) < 95 && Math.random() < 0.05) {
        triggerUltR(h, nearestEnemy.x, nearestEnemy.y - 34);
      }
    }
    if (wId === 'shuriken' && dist < 490) triggerAttack(h);
    else if (wId === 'katana' && dist < 110 && Math.abs(dy) < 70) triggerAttack(h);
    else if (wId === 'daggers' && dist < 76 && Math.abs(dy) < 64) triggerAttack(h);
  } else if (h.cls === 'summoner') {
    const wId = CLASSES.summoner.weapons[h.weaponIdx].id;
    if (dist < 520 && h.res >= 30 && (h.cdQ <= 0 || h.summonRecastCd <= 0) && Math.random() < 0.08) {
      triggerSkillQ(h, null, nearestEnemy.x, nearestEnemy.y - 24);
    }
    if (dist < 500 && h.cdR <= 0 && h.res >= 55 && Math.random() < 0.05) {
      if (wId !== 'necronomicon' || findSummonerSoulTarget(h, nearestEnemy.x, nearestEnemy.y - 34)) {
        triggerUltR(h, nearestEnemy.x, nearestEnemy.y - 24);
      }
    }
    if (dist < 560 && h.res >= 5) triggerAttack(h);
  }
}
