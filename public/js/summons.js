// v10 Summoner Creatures Module — Full Visual Redesign (Sculpted Runic Golem, Crisp Undead Skeletons, Massive Epic Mythic Dragon!)
// - Spirit Wolf removed (replaced by Trượng Q Dove/Raven Flock!)
// - Command Mark (4.0s): ALL summons enter Spectral Flight & fly straight THROUGH walls/floors/roofs directly to the marked enemy!
// - Enforces Summoner balance rules: Max 1 primary Q summon family (+25% Mana refund on swap), finite lifespan + visible HP bar,
//   killer +15 TL/+20 MP reward (0 Kill score), owner death dissolves minions in 0.5s, smart abyss/lava avoidance when patrolling.

import { WORLD_W, GRAVITY, INK, CLASSES } from './constants.js';
import { getMap, getPlatformYAt } from './maps.js';
import { state } from './state.js';
import { clamp, getPlatformBottomY, hitTerrainSegment, findSupportYBelow } from './physics.js';

let nextSummonId = 1;

export function getSummonBox(s) {
  const sc = s.scale || 1;
  const hw = (s.halfW || 16) * sc;
  const hh = (s.height || 52) * sc;
  return { x: s.x - hw, y: s.y - hh, w: hw * 2, h: hh };
}

function hasSolidFloorAhead(x, y, mapId) {
  const map = getMap(mapId);
  for (const p of map.platforms) {
    if (x >= p.x1 && x <= p.x2) {
      const sy = getPlatformYAt(p, x);
      if (Math.abs(sy - y) < 80) return true;
    }
  }
  if (!map.hasBottomVoid) {
    if (map.lavaPit && x > map.lavaPit.x1 && x < map.lavaPit.x2) return false;
    if (Math.abs(map.groundY - y) < 55) return true;
  }
  return false;
}

// Rule 1: Only 1 primary Q summon family active per Summoner at a time (+25% mana refund ONLY when swapping weapon family!)
export function dissolveOwnerPrimarySummons(owner, api, refundManaCost = 0, keepFamilyKinds = []) {
  let swappedOtherFamily = false;
  for (let i = state.summons.length - 1; i >= 0; i--) {
    const s = state.summons[i];
    if (s.ownerId === owner.id && !s.isUlt) {
      if (keepFamilyKinds.length > 0 && !keepFamilyKinds.includes(s.kind)) swappedOtherFamily = true;
      if (api?.spawnParticles) api.spawnParticles(s.x, s.y - 26, 8, s.team === 'blue' ? '#38bdf8' : '#f43f5e', 110, 3.2, -50);
      state.summons.splice(i, 1);
    }
  }
  if (swappedOtherFamily && refundManaCost > 0) {
    const refund = Math.round(refundManaCost * 0.25);
    owner.res = Math.min(owner.maxRes, owner.res + refund);
  }
}

// Rule 3: Owner death -> all summons dissolve within 0.5s!
export function dissolveOwnerAllSummons(ownerId) {
  for (const s of state.summons) {
    if (s.ownerId === ownerId) {
      s.life = Math.min(s.life, 0.5);
    }
  }
}

export function spawnSummon(owner, kind, x, y, opts = {}) {
  const map = getMap(state.activeMapId);
  const minX = map.bounds ? map.bounds.minX + 16 : 60;
  const maxX = map.bounds ? map.bounds.maxX - 16 : WORLD_W - 60;
  const sx = clamp(x, minX, maxX);
  const sy = opts.descending ? -110 : (opts.flying ? clamp(y, 130, map.groundY - 120) : findSupportYBelow(sx, y - 16, state.activeMapId));

  const presets = {
    golem:       { hp: 185, life: 16,   speed: 122, halfW: 23, height: 68, scale: 1.05, isUlt: false, flying: false, attackCd: 1.15 },
    skel_melee:  { hp: 80,  life: 14,   speed: 265, halfW: 15, height: 56, scale: 1.0,  isUlt: false, flying: false, attackCd: 0.82 },
    skel_archer: { hp: 80,  life: 14,   speed: 220, halfW: 15, height: 56, scale: 1.0,  isUlt: false, flying: false, attackCd: 1.25 },
    drake:       { hp: 190, life: 12.0, speed: 275, halfW: 36, height: 64, scale: 1.28, isUlt: true,  flying: true,  attackCd: 1.40 },
  };
  const cfg = presets[kind] || presets.golem;
  const isColossus = !!opts.isColossus;
  const maxHp = isColossus ? 275 : cfg.hp;
  const life = isColossus ? 8.0 : (opts.life || cfg.life);

  const s = {
    id: nextSummonId++,
    kind,
    ownerId: owner.id,
    team: owner.team,
    x: sx,
    y: sy,
    vx: 0,
    vy: 0,
    facing: owner.facing || 1,
    hp: maxHp,
    maxHp,
    shield: 0,
    shieldTimer: 0,
    scale: isColossus ? 1.42 : cfg.scale,
    isColossus,
    isUlt: isColossus ? true : cfg.isUlt,
    flying: cfg.flying,
    isCommandFlying: false, // Flies straight THROUGH walls/floors/roofs when chasing a Command-Marked enemy!
    halfW: cfg.halfW,
    height: cfg.height,
    speed: cfg.speed,
    life,
    maxLife: life,
    onGround: !cfg.flying,
    attackCd: kind === 'drake' ? (opts.descending ? 0.22 : 0.55) : 0.42,
    baseAttackCd: cfg.attackCd,
    attackAnim: 0,
    hitFlash: 0,
    runPhase: Math.random() * 6,
    frenzyTimer: 0,
    breathCount: 0,
    lastElement: 0,
    iceBreathTimer: 0,
    iceBreathElapsed: 0,
    iceBreathTick: 0,
    iceBreathAngle: 0,
    iceBreathFrozenIds: null,
    descending: !!opts.descending,
    descendTargetY: opts.hoverY || 360,
    ascending: false,
    ascendTimer: 0,
    hoverX: opts.hoverX || sx,
    hoverY: opts.hoverY || sy,
  };
  state.summons.push(s);
  return s;
}

// Damage a summon (with Golem shield soak + Killer +15 TL / +20 MP counterplay reward, 0 match Kill score!)
export function damageSummon(s, attacker, rawDmg, api, knockX = 0, knockY = 0) {
  if (!s || s.hp <= 0) return 0;
  let dmg = Math.max(1, Math.round(rawDmg));

  if (s.shield > 0) {
    const soaked = Math.min(s.shield, dmg);
    s.shield -= soaked;
    dmg -= soaked;
  }
  s.hp = Math.max(0, s.hp - dmg);
  s.hitFlash = 0.16;

  if (knockX) s.vx += knockX * (s.kind === 'golem' ? 0.55 : 1.0);
  if (knockY && !s.flying && !s.isCommandFlying) { s.vy = Math.min(s.vy, knockY * 0.85); s.onGround = false; }

  if (api?.addText) api.addText(s.x, s.y - (s.height * (s.scale || 1)) - 12, `-${Math.round(rawDmg)}`, '#e2e8f0', 11.5);
  if (api?.spawnParticles) api.spawnParticles(s.x, s.y - 26, 6, s.team === 'blue' ? '#7dd3fc' : '#fb7185', 110, 3.2, 160);

  if (s.hp <= 0) {
    if (attacker && attacker.team !== s.team && !attacker.downed) {
      const def = CLASSES[attacker.cls];
      const bonus = def && def.resType === 'mana' ? 20 : 15;
      attacker.res = Math.min(attacker.maxRes, attacker.res + bonus);
      if (api?.spawnParticles) api.spawnParticles(attacker.x, attacker.y - 36, 7, '#fde047', 95, 3, -60);
    }
    if (api?.spawnParticles) {
      api.spawnParticles(s.x, s.y - 28, 14, s.team === 'blue' ? '#38bdf8' : '#f43f5e', 160, 4.0, 120);
    }
  }
  return rawDmg;
}

// Solid ground/platform physics (or terrain-piercing Spectral Flight when `s.flying || s.isCommandFlying`!)
function stepSummonPhysics(s, dt, mapId, api) {
  const map = getMap(mapId);
  const minX = map.bounds ? map.bounds.minX + 12 : 55;
  const maxX = map.bounds ? map.bounds.maxX - 12 : WORLD_W - 55;
  const hH = (s.height || 50) * (s.scale || 1);
  const hW = (s.halfW || 14) * (s.scale || 1);

  if (s.ascending || s.descending) {
    s.x = clamp(s.x + s.vx * dt, minX, maxX);
    s.y += s.vy * dt;
    s.onGround = false;
    return;
  }

  if (s.flying || s.isCommandFlying) {
    s.x = clamp(s.x + s.vx * dt, minX, maxX);
    s.y = clamp(s.y + s.vy * dt, 105, map.groundY - (s.flying ? 75 : 4));
    s.onGround = false;
    return;
  }

  const prevX = s.x, prevY = s.y;
  const nextX = clamp(s.x + s.vx * dt, minX, maxX);
  let blockedX = false;
  for (const p of map.platforms) {
    if (p.oneWay) continue;
    if (nextX + hW <= p.x1 || nextX - hW >= p.x2) continue;
    const surfY = getPlatformYAt(p, clamp(nextX, p.x1, p.x2));
    const botY = getPlatformBottomY(p, surfY);
    if (s.y > surfY + 26 && (s.y - hH) < botY - 4) { blockedX = true; break; }
  }
  if (!blockedX && map.walls) {
    for (const w of map.walls) {
      if (nextX + hW > w.x && nextX - hW < w.x + w.w && s.y > w.y + 6 && (s.y - hH) < w.y + w.h) {
        blockedX = true;
        break;
      }
    }
  }
  if (!blockedX) s.x = nextX;
  else s.vx = 0;

  s.vy += GRAVITY * dt;
  s.y += s.vy * dt;
  s.onGround = false;

  if (s.vy < 0) {
    const prevHead = prevY - hH, nextHead = s.y - hH;
    for (const p of map.platforms) {
      if (p.oneWay) continue;
      if (s.x + hW * 0.65 < p.x1 || s.x - hW * 0.65 > p.x2) continue;
      const surfY = getPlatformYAt(p, clamp(s.x, p.x1, p.x2));
      const botY = getPlatformBottomY(p, surfY);
      if (prevY > surfY + 18 && prevHead >= surfY - 6 && nextHead <= botY) {
        s.y = botY + hH + 1; s.vy = 0; break;
      }
    }
  } else {
    let bestY = Infinity;
    for (const p of map.platforms) {
      if (s.x + hW * 0.55 < p.x1 || s.x - hW * 0.55 > p.x2) continue;
      const prevSurf = getPlatformYAt(p, clamp(prevX, p.x1, p.x2));
      const nextSurf = getPlatformYAt(p, clamp(s.x, p.x1, p.x2));
      if (prevY <= prevSurf + 26 && s.y >= nextSurf - 2 && nextSurf < bestY) bestY = nextSurf;
    }
    if (bestY < Infinity) { s.y = bestY; s.vy = 0; s.onGround = true; }
  }

  // Environmental Abyss / Lava Death (if knocked off by enemy!)
  if (map.hasBottomVoid && s.y >= map.groundY) {
    s.hp = 0;
    api.spawnParticles(s.x, map.groundY - 12, 12, '#6366f1', 150, 3.8, -80);
    return;
  }
  if (map.lavaPit && s.x > map.lavaPit.x1 + 8 && s.x < map.lavaPit.x2 - 8 && s.y >= map.lavaPit.deathY) {
    s.hp = 0;
    api.spawnParticles(s.x, map.lavaPit.deathY - 12, 14, '#f97316', 170, 4.0, -120);
    return;
  }
  if (!map.hasBottomVoid && s.y >= map.groundY) {
    s.y = map.groundY; s.vy = 0; s.onGround = true;
  }
}

export function updateSummons(dt, api) {
  const mapId = state.activeMapId;

  // 1. Summoner Passive: Hộ Mệnh Cộng Sinh (-12% dmg taken if any living summon within 300px!)
  for (const h of state.heroes) {
    if (h.cls === 'summoner' && !h.downed) {
      h.summonTetherActive = state.summons.some(s => s.ownerId === h.id && s.hp > 0 && Math.hypot(s.x - h.x, s.y - h.y) <= 300);
    } else {
      h.summonTetherActive = false;
    }
  }

  // 2. Pending Golem R Drops (0.55s Ground Warning Telegraph -> Colossus Crash!)
  for (let i = state.golemDrops.length - 1; i >= 0; i--) {
    const gd = state.golemDrops[i];
    gd.delay -= dt;
    if (gd.delay <= 0) {
      const owner = state.heroes.find(h => h.id === gd.ownerId);
      if (owner && !owner.downed) {
        dissolveOwnerPrimarySummons(owner, api, 0);
        const colossus = spawnSummon(owner, 'golem', gd.x, gd.y, { isColossus: true });
        triggerColossusSlam(colossus, owner, api);
      }
      state.golemDrops.splice(i, 1);
    }
  }

  // 3. Tick Every Living Summon!
  for (let i = state.summons.length - 1; i >= 0; i--) {
    const s = state.summons[i];
    s.life -= dt;
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
    if (s.attackAnim > 0) s.attackAnim = Math.max(0, s.attackAnim - dt);
    if (s.attackCd > 0) s.attackCd = Math.max(0, s.attackCd - dt);
    if (s.frenzyTimer > 0) s.frenzyTimer = Math.max(0, s.frenzyTimer - dt);
    if (s.shieldTimer > 0) {
      s.shieldTimer = Math.max(0, s.shieldTimer - dt);
      if (s.shieldTimer <= 0) s.shield = 0;
    }

    const owner = state.heroes.find(h => h.id === s.ownerId) || null;
    if (!owner || owner.downed) s.life = Math.min(s.life, 0.5);

    if (s.life <= 0 || s.hp <= 0) {
      state.summons.splice(i, 1);
      continue;
    }

    // Target priority: ALWAYS focus enemy carrying owner's Ấn Chỉ Huy (3.0s), else NEAREST visible enemy!
    const enemies = state.heroes.filter(e =>
      e.team !== s.team && !e.downed && e.spawnPrepTimer <= 0 &&
      !(e.cls === 'archer' && e.stealthMode === 'invisible' && e.marked <= 0) &&
      !(e.inSmokeInvis && e.marked <= 0)
    );
    let target = enemies.find(e => e.commandMark > 0 && e.commandMarkOwnerId === s.ownerId) || null;
    const isMarkedTarget = !!target;
    if (!target && enemies.length > 0) {
      target = enemies.sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    }

    const spdMult = s.frenzyTimer > 0 ? 1.2 : 1.0;
    const dmgMult = isMarkedTarget ? 1.15 : 1.0;

    // --- v13 ELEMENTAL WINGED DRAGON 3-PHASE WALL-PIERCING AI ---
    // 0. Rapid Sky Dive straight down onto Marked / Nearest enemy!
    // 1. Wall-Piercing Fire Meteor (100% Burn) -> 2. 2.0s Wall-Piercing Escalating Ice Breath (100% Freeze) -> 3. Ascend to Sky leaving Half-Width Wall-Piercing Thundercloud!
    if (s.kind === 'drake') {
      const dSc = s.scale || 1.28;

      // Phase 0: Swoop rapidly down from the sky to engage target!
      if (s.descending) {
        const diveDir = target ? (target.x >= s.x ? 1 : -1) : s.facing;
        s.facing = diveDir;
        const goalX = target ? (target.x - diveDir * 125) : s.hoverX;
        const goalY = target ? clamp(target.y - 145, 145, getMap(mapId).groundY - 145) : clamp(s.descendTargetY || 360, 150, getMap(mapId).groundY - 150);
        s.vx = clamp((goalX - s.x) * 3.8, -460, 460);
        s.vy = clamp((goalY - s.y) * 5.2, 460, 920);
        s.runPhase += dt * 16;
        if (Math.random() < 0.7) {
          api.spawnParticles(s.x, s.y - 26, 1, s.team === 'blue' ? '#7dd3fc' : '#fb923c', 130, 3.8, -60);
        }
        stepSummonPhysics(s, dt, mapId, api);
        if (s.y >= goalY - 18) {
          s.y = goalY;
          s.vx *= 0.25;
          s.vy = 0;
          s.descending = false;
          s.attackCd = 0.16;
          api.playSfx('drake_breath');
          api.addShockwave({ x: s.x, y: s.y - 24, r: 16, maxR: 120, color: s.team === 'blue' ? '#38bdf8' : '#f97316', life: 0.34, maxLife: 0.34 });
          api.spawnParticles(s.x, s.y - 24, 16, s.team === 'blue' ? '#7dd3fc' : '#fde047', 180, 4.2, 30);
        }
        continue;
      }
      // If lifespan nearly over while still alive, gracefully ascend into the sky!
      if (!s.ascending && s.iceBreathTimer <= 0 && s.life <= 0.95) {
        s.ascending = true;
        s.ascendTimer = 0;
        api.playSfx('drake_breath');
      }

      // Phase 3 Finale: Soar up into the sky after spawning the Thundercloud!
      if (s.ascending) {
        s.ascendTimer = (s.ascendTimer || 0) + dt;
        s.iceBreathTimer = 0;
        s.vx = s.facing * 95;
        s.vy = -560;
        s.runPhase += dt * 16;
        if (Math.random() < 0.5) {
          api.spawnParticles(s.x, s.y - 24, 1, '#c084fc', 110, 3.6, 50);
        }
        stepSummonPhysics(s, dt, mapId, api);
        if (s.y < -85 || s.ascendTimer >= 1.15) {
          state.summons.splice(i, 1);
        }
        continue;
      }

      s.isCommandFlying = isMarkedTarget;
      const mouthX = s.x + s.facing * 46 * dSc;
      const mouthY = s.y - 42 * dSc;

      // Active Phase 2: Continuous 2.0s Escalating Wall-Piercing Ice Breath pouring straight from the Dragon's mouth!
      if (s.iceBreathTimer > 0) {
        s.iceBreathTimer = Math.max(0, s.iceBreathTimer - dt);
        s.iceBreathElapsed = (s.iceBreathElapsed || 0) + dt;
        s.attackAnim = 0.28;
        s.runPhase += dt * 7.5;

        // Position smoothly within comfortable cone distance of target
        const holdX = target ? (target.x - Math.sign(target.x - s.x || s.facing) * 140) : s.x;
        const holdY = target ? Math.max(145, target.y - 120) : s.hoverY;
        s.vx = clamp((holdX - s.x) * 2.4, -220, 220);
        s.vy = clamp((holdY - s.y) * 2.4, -190, 190);
        if (target) {
          if (Math.abs(target.x - s.x) > 22) s.facing = target.x >= s.x ? 1 : -1;
          const curMX = s.x + s.facing * 46 * dSc;
          const curMY = s.y - 42 * dSc;
          const desiredAng = Math.atan2((target.y - 34) - curMY, target.x - curMX);
          let diff = desiredAng - s.iceBreathAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          s.iceBreathAngle += diff * Math.min(1, dt * 14);
        }

        // Stream frosty blizzard sparks out of mouth along cone!
        if (Math.random() < 0.72) {
          const spread = (Math.random() - 0.5) * 0.62;
          const bAng = s.iceBreathAngle + spread;
          const spd = 310 + Math.random() * 260;
          if (state.particles.length < 140) {
            state.particles.push({
              x: mouthX, y: mouthY,
              vx: Math.cos(bAng) * spd, vy: Math.sin(bAng) * spd,
              size: 3.4 + Math.random() * 2.4,
              color: Math.random() < 0.5 ? '#e0f2fe' : '#38bdf8',
              gravity: 30, life: 0.42, maxLife: 0.42,
            });
          }
        }

        s.iceBreathTick -= dt;
        if (s.iceBreathTick <= 0) {
          s.iceBreathTick = 0.33; // 6 crisp escalating damage ticks over 2.0s!
          if (!s.iceBreathFrozenIds) s.iceBreathFrozenIds = new Set();
          const curMouthX = s.x + s.facing * 46 * dSc;
          const curMouthY = s.y - 42 * dSc;
          const coneLen = 510;  // Longer than trigger distance so targets NEVER sit just outside the breath!
          const coneHalf = 0.56; // Generous ~32-deg half-angle matching visual mist cone!
          const prog = clamp((s.iceBreathElapsed || 0) / 2.0, 0, 1);
          const tickDmg = Math.round((8 + prog * 15) * dmgMult); // Escalates 8 -> 23 dmg/tick!

          // Pierce straight through ALL terrain, walls & roofs!
          state.heroes.forEach(en => {
            if (en.team === s.team || en.downed || en.spawnPrepTimer > 0) return;
            const dxE = en.x - curMouthX, dyE = (en.y - 34) - curMouthY;
            const distE = Math.hypot(dxE, dyE);
            if (distE > coneLen) return;
            const closeBubble = Math.hypot(en.x - s.x, (en.y - 34) - (s.y - 24)) <= 105;
            if (!closeBubble) {
              let aDiff = Math.atan2(dyE, dxE) - s.iceBreathAngle;
              while (aDiff > Math.PI) aDiff -= Math.PI * 2;
              while (aDiff < -Math.PI) aDiff += Math.PI * 2;
              if (Math.abs(aDiff) > coneHalf) return;
            }
            if (api.isRollingDodging(en)) { api.applyDamage(en, owner, tickDmg); return; }
            en.slow = Math.max(en.slow, 2.2);
            const firstHit = !s.iceBreathFrozenIds.has(en.id);
            if (firstHit) {
              s.iceBreathFrozenIds.add(en.id);
              en.freeze = Math.max(en.freeze, 1.35); // 100% Guaranteed Freeze!
              api.playSfx('freeze');
              api.spawnParticles(en.x, en.y - 34, 14, '#bae6fd', 140, 4.0, 50);
            }
            api.applyDamage(en, owner, tickDmg, {
              pierceShield: true,
              statusTag: firstHit ? 'ĐÓNG BĂNG' : '',
              color: prog > 0.55 ? '#38bdf8' : '#7dd3fc',
            });
          });
          // Also chill enemy summons inside the wall-piercing frost cone
          state.summons.forEach(sm => {
            if (sm.team === s.team || sm.hp <= 0) return;
            const dxS = sm.x - curMouthX, dyS = (sm.y - 26) - curMouthY;
            if (Math.hypot(dxS, dyS) > coneLen) return;
            let aDiff = Math.atan2(dyS, dxS) - s.iceBreathAngle;
            while (aDiff > Math.PI) aDiff -= Math.PI * 2;
            while (aDiff < -Math.PI) aDiff += Math.PI * 2;
            if (Math.abs(aDiff) <= coneHalf) damageSummon(sm, owner, tickDmg + 4, api);
          });
        }

        if (s.iceBreathTimer <= 0) {
          s.attackCd = 0.65;
        }
        stepSummonPhysics(s, dt, mapId, api);
        continue;
      }

      // Standard Dragon flight hover between elemental phases
      const desiredX = target ? target.x + Math.sin(state.time * 2.1 + s.id) * 110 : s.hoverX + Math.sin(state.time * 1.6) * 75;
      const desiredY = target ? Math.max(150, target.y - 145) : s.hoverY;
      const maxSpd = (isMarkedTarget ? 390 : s.speed) * spdMult;
      s.vx = clamp((desiredX - s.x) * 2.8, -maxSpd, maxSpd);
      s.vy = clamp((desiredY - s.y) * 2.8, -260, 260);
      if (target) s.facing = target.x >= s.x ? 1 : -1;
      s.runPhase += dt * 9.0;

      const curMouthX = s.x + s.facing * 46 * dSc;
      const curMouthY = s.y - 42 * dSc;

      if (s.breathCount === 2 && s.attackCd <= 0) {
        // PHASE 3: Dragon Ascends into the Sky leaving a HALF-WIDTH Thunderstorm Cloud (260px span, 3 wall-piercing bolts)!
        s.breathCount = 3;
        s.lastElement = 3;
        s.ascending = true;
        s.ascendTimer = 0;
        const stormCenter = clamp(target ? target.x : s.x, 180, WORLD_W - 180);
        const stormSpan = 260; // Exactly HALF of Mage's 520px Sấm Sét!
        const halfSpan = stormSpan * 0.5;
        const cloudY = clamp((target ? target.y - 310 : s.y - 60), 115, 290);
        const gid = Date.now() + s.id * 17;
        const boltCount = 3;
        api.playSfx('lightning');
        api.playSfx('drake_breath');
        api.spawnParticles(s.x, s.y - 24, 16, '#c084fc', 170, 4.2, -90);
        for (let b = 0; b < boltCount; b++) {
          const bx = stormCenter - halfSpan + (b + 0.5) * (stormSpan / boltCount) + (Math.random() - 0.5) * 18;
          state.thunderStrikes.push({
            team: s.team,
            owner,
            x: clamp(bx, 110, WORLD_W - 110),
            cloudY,
            cloudW: 290, // Visually HALF the width of Mage's 560px supercell thunderhead!
            groupId: gid,
            delay: 0.18 + b * 0.17,
            warnDuration: 0.20,
            flashLife: 0,
            struck: false,
            dmg: Math.round(48 * dmgMult),
            chainDmg: Math.round(24 * dmgMult),
            hitRadius: 68,
          });
        }
      } else if (target && s.attackCd <= 0) {
        const distToTgt = Math.hypot(target.x - curMouthX, (target.y - 34) - curMouthY);
        if (s.breathCount === 0 && distToTgt <= 580) {
          // SHOT 1: Wall-Piercing Blazing Fire Meteor -> Explodes w/ 100% Guaranteed Burn!
          s.breathCount = 1;
          s.lastElement = 1;
          s.attackCd = 1.45 / spdMult;
          s.attackAnim = 0.44;
          const ang = Math.atan2((target.y - 36) - curMouthY, target.x - curMouthX);
          api.playSfx('fireball');
          api.playSfx('drake_breath');
          api.spawnParticles(curMouthX, curMouthY, 12, '#fde047', 140, 3.8, -20);
          state.projectiles.push({
            kind: 'drake_meteor', team: s.team, owner, ownerId: s.ownerId,
            x: curMouthX, y: curMouthY,
            startX: curMouthX, startY: curMouthY, maxDist: 780,
            vx: Math.cos(ang) * 800, vy: Math.sin(ang) * 800,
            r: 16, dmg: Math.round(40 * dmgMult), color: '#f97316',
            life: 2.0, blocksOnTerrain: false, // Xuyên địa hình hoàn toàn!
          });
        } else if (s.breathCount === 1 && distToTgt <= 470) {
          // SHOT 2: Continuous 2.0s Wall-Piercing Escalating Ice Breath Cone -> 100% Guaranteed Freeze!
          s.breathCount = 2;
          s.lastElement = 2;
          s.iceBreathTimer = 2.0;
          s.iceBreathElapsed = 0;
          s.iceBreathTick = 0.04;
          s.iceBreathFrozenIds = new Set();
          s.iceBreathAngle = Math.atan2((target.y - 34) - curMouthY, target.x - curMouthX);
          api.playSfx('blizzard');
          api.spawnParticles(curMouthX, curMouthY, 14, '#bae6fd', 155, 4.0, 0);
        }
      }
      stepSummonPhysics(s, dt, mapId, api);
      continue;
    }

    // --- v10 COMMAND-MARK SPECTRAL FLIGHT (ANY Summon flies straight THROUGH terrain to marked enemy!) ---
    const dx = target ? target.x - s.x : (owner ? owner.x - s.x : 0);
    const dy = target ? target.y - s.y : 0;
    const dist = target ? Math.hypot(dx, dy) : 9999;

    const desiredStandDist = s.kind === 'skel_archer' ? 195 : (s.kind === 'golem' ? 52 * s.scale : 42);
    if (isMarkedTarget && target && (dist > desiredStandDist + 16 || Math.abs(dy) > 38)) {
      s.isCommandFlying = true;
      s.facing = dx >= 0 ? 1 : -1;
      const goalX = s.kind === 'skel_archer'
        ? (target.x - Math.sign(dx || 1) * 185)
        : (target.x - Math.sign(dx || 1) * (s.kind === 'golem' ? 46 : 36));
      const goalY = target.y;
      const gdx = goalX - s.x, gdy = goalY - s.y;
      const gd = Math.hypot(gdx, gdy) || 1;
      const flySpd = Math.max(s.speed * 1.75, 365) * spdMult;
      s.vx = (gdx / gd) * Math.min(flySpd, gd * 8);
      s.vy = (gdy / gd) * Math.min(flySpd, gd * 8);
      s.runPhase += dt * 11;
      if (Math.random() < 0.45) {
        api.spawnParticles(s.x, s.y - 28, 1, s.team === 'blue' ? '#38bdf8' : '#f43f5e', 55, 3.0, 0);
      }
      stepSummonPhysics(s, dt, mapId, api);
    } else {
      s.isCommandFlying = false;
      let desiredDir = 0;
      if (s.kind === 'skel_archer') {
        if (target) {
          s.facing = dx >= 0 ? 1 : -1;
          if (dist > 310) desiredDir = Math.sign(dx);
          else if (dist < 175) desiredDir = -Math.sign(dx);
        }
      } else if (target) {
        s.facing = dx >= 0 ? 1 : -1;
        if (Math.abs(dx) > (s.kind === 'golem' ? 46 : 32)) desiredDir = Math.sign(dx);
      } else if (owner && Math.abs(owner.x - s.x) > 85) {
        desiredDir = Math.sign(owner.x - s.x);
        s.facing = desiredDir;
      }

      if (s.onGround && desiredDir !== 0) {
        const probeX = s.x + desiredDir * 38;
        if (!hasSolidFloorAhead(probeX, s.y, mapId)) desiredDir = 0;
      }

      const moveV = desiredDir * s.speed * spdMult;
      s.vx += (moveV - s.vx) * Math.min(1, dt * 11);
      if (Math.abs(s.vx) > 20 && s.onGround) s.runPhase += dt * (Math.abs(s.vx) * 0.05);

      stepSummonPhysics(s, dt, mapId, api);
    }

    if (s.hp <= 0) { state.summons.splice(i, 1); continue; }
    if (!target || s.attackCd > 0) continue;

    // --- SUMMON ATTACKS ---
    if (s.kind === 'golem' && dist <= 82 * s.scale) {
      s.attackCd = s.baseAttackCd;
      s.attackAnim = 0.38;
      const slamX = s.x + s.facing * 28 * s.scale;
      api.playSfx('hammer');
      api.addShockwave({ x: slamX, y: s.y - 8, r: 10, maxR: 76 * s.scale, color: s.team === 'blue' ? '#38bdf8' : '#f97316', life: 0.24, maxLife: 0.24 });
      state.heroes.forEach(en => {
        if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - slamX, en.y - s.y) <= 84 * s.scale) {
          const m = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
          api.applyDamage(en, owner, Math.round((s.isColossus ? 34 : 24) * m), {
            knockX: (en.x >= s.x ? 1 : -1) * 145,
            color: s.team === 'blue' ? '#7dd3fc' : '#fb923c',
          });
        }
      });
    } else if (s.kind === 'skel_melee' && dist <= 64) {
      s.attackCd = s.baseAttackCd;
      s.attackAnim = 0.26;
      api.playSfx('sword');
      api.applyDamage(target, owner, Math.round(18 * dmgMult), { knockX: s.facing * 65, color: '#cbd5e1' });
    } else if (s.kind === 'skel_archer' && dist <= 450 && (isMarkedTarget || !hitTerrainSegment(s.x, s.y - 34, target.x, target.y - 36, mapId, true))) {
      s.attackCd = s.baseAttackCd;
      s.attackAnim = 0.26;
      const ang = Math.atan2((target.y - 36) - (s.y - 34), target.x - s.x);
      api.playSfx('arrow');
      state.projectiles.push({
        kind: 'bone_arrow', team: s.team, owner, ownerId: s.ownerId,
        x: s.x + s.facing * 16, y: s.y - 34,
        vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700,
        gravity: 45, r: 5, dmg: Math.round(15 * dmgMult),
        color: s.team === 'blue' ? '#7dd3fc' : '#c084fc', life: 1.5, blocksOnTerrain: !isMarkedTarget,
      });
    }
  }
}

export function triggerColossusSlam(golem, owner, api) {
  const col = golem.team === 'blue' ? '#38bdf8' : '#f97316';
  api.playSfx('golem_slam');
  if (state.myHero && Math.abs(state.myHero.x - golem.x) < 650) state.screenShake = Math.max(state.screenShake, 12);
  api.addShockwave({ x: golem.x, y: golem.y - 6, r: 16, maxR: 260, color: col, life: 0.44, maxLife: 0.44 });
  api.spawnParticles(golem.x, golem.y - 10, 26, col, 240, 5.2, 310);

  state.heroes.forEach(en => {
    if (en.team !== golem.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - golem.x, en.y - golem.y) <= 260) {
      if (api.isRollingDodging(en)) { api.applyDamage(en, owner, 60); return; }
      const m = (en.commandMark > 0 && en.commandMarkOwnerId === golem.ownerId) ? 1.15 : 1.0;
      en.stun = Math.max(en.stun, 1.0);
      en.onGround = false;
      api.applyDamage(en, owner, Math.round(60 * m), {
        knockY: -475,
        statusTag: 'HẤT TUNG',
        color: col,
      });
    }
  });
}

// =========================================================================
// v10 FULL ART REDESIGN — HAND-INKED 2D CEL-SHADED GOLEM, SKELETONS & GIANT DRAGON!
// =========================================================================
export function drawSummon2D(ctx, s, time, glows) {
  const isBlue = s.team === 'blue';
  const runeCol = isBlue ? '#38bdf8' : '#f97316';
  const runeHot = isBlue ? '#e0f2fe' : '#fef08a';
  const glowSpr = isBlue ? glows.cyan : glows.orange;
  const sc = s.scale || 1;
  const swing = s.attackAnim > 0 ? Math.sin((s.attackAnim / 0.36) * Math.PI) : 0;
  const fade = Math.min(1, s.life * 2.2);

  ctx.save();
  ctx.globalAlpha = fade;

  // Spectral Command-Mark Flight Aura when flying through walls to a marked target!
  if (s.isCommandFlying && glowSpr) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.65 * fade;
    ctx.drawImage(glowSpr, s.x - 42 * sc, s.y - 44 * sc, 84 * sc, 74 * sc);
    ctx.strokeStyle = runeCol; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(s.x, s.y - 26 * sc, 28 * sc, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Ground contact shadow
  if (!s.flying && !s.isCommandFlying) {
    ctx.fillStyle = 'rgba(9,13,22,0.46)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 1, (s.halfW || 16) * sc * 1.2, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(s.x, s.y);
  ctx.scale(s.facing * sc, sc);

  // -------------------------------------------------------------------------
  // 1. SCULPTED RUNIC STONE GOLEM (Matches summoner_weapons_summons_sheet!)
  // -------------------------------------------------------------------------
  if (s.kind === 'golem') {
    const bob = Math.abs(Math.sin(s.runPhase || 0)) * 3.5;
    const rockHi   = isBlue ? '#cbd5e1' : '#57534e';
    const rockMain = isBlue ? '#8b9cb2' : '#3f3b38';
    const rockDark = isBlue ? '#526277' : '#262321';

    // Ambient runic core halo
    if (glowSpr) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.42;
      ctx.drawImage(glowSpr, -38, -68 - bob, 76, 72); ctx.restore();
    }

    // 3 Orbiting Carved Floating Boulder Shards around shoulders!
    for (let k = 0; k < 3; k++) {
      const a = time * 2.8 + k * (Math.PI * 2 / 3);
      const ox = Math.cos(a) * 32;
      const oy = -52 + Math.sin(a) * 9 - bob;
      ctx.fillStyle = k === 0 ? rockHi : rockMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ox - 5, oy - 3); ctx.lineTo(ox + 1, oy - 6); ctx.lineTo(ox + 6, oy - 1);
      ctx.lineTo(ox + 3, oy + 5); ctx.lineTo(ox - 4, oy + 4); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Back massive stone arm
    ctx.fillStyle = rockDark; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-24, -44 - bob, 14, 28, 5); ctx.fill(); ctx.stroke();

    // Heavy faceted stone legs + knee stones
    const stride = Math.sin(s.runPhase || 0) * 5;
    ctx.fillStyle = rockDark;
    ctx.beginPath(); ctx.roundRect(-16 - stride * 0.4, -20, 13, 20, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = rockMain;
    ctx.beginPath(); ctx.roundRect(4 + stride * 0.4, -20, 14, 20, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = rockHi;
    ctx.fillRect(7 + stride * 0.4, -15, 7, 5);

    // Broad sculpted hexagonal stone chest & mossy/magma waist plates
    ctx.fillStyle = rockMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-22, -48 - bob); ctx.lineTo(-14, -56 - bob); ctx.lineTo(14, -56 - bob);
    ctx.lineTo(22, -46 - bob); ctx.lineTo(16, -20 - bob); ctx.lineTo(-16, -20 - bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Cel-shaded stone bevel highlight
    ctx.fillStyle = rockHi;
    ctx.beginPath(); ctx.moveTo(-12, -54 - bob); ctx.lineTo(12, -54 - bob); ctx.lineTo(17, -45 - bob); ctx.lineTo(-6, -45 - bob); ctx.closePath(); ctx.fill();

    // Glowing carved Arcane Chest Rune Cracks!
    ctx.strokeStyle = runeCol; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -46 - bob); ctx.lineTo(4, -39 - bob); ctx.lineTo(-4, -30 - bob); ctx.lineTo(6, -25 - bob);
    ctx.moveTo(4, -39 - bob); ctx.lineTo(12, -43 - bob);
    ctx.stroke();
    ctx.strokeStyle = runeHot; ctx.lineWidth = 1.2; ctx.stroke();

    // Sculpted Shoulder Boulders w/ diamond rune!
    ctx.fillStyle = rockHi; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-24, -56 - bob, 14, 15, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(11, -56 - bob, 15, 15, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = runeCol; ctx.lineWidth = 1.8;
    ctx.strokeRect(15, -52 - bob, 6, 6);

    // Heavy Angular Stone Head w/ furrowed brow & fierce recessed glowing eyes!
    ctx.fillStyle = rockMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -54 - bob); ctx.lineTo(-12, -65 - bob); ctx.lineTo(-5, -70 - bob);
    ctx.lineTo(7, -70 - bob); ctx.lineTo(12, -64 - bob); ctx.lineTo(10, -54 - bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, -64 - bob, 10, 4.5);
    ctx.fillStyle = runeHot; ctx.fillRect(1.5, -63 - bob, 3.5, 2.5); ctx.fillRect(6.5, -63 - bob, 2.5, 2.5);

    // Massive Articulated Punching Forearm & Knuckle Fist!
    ctx.save();
    ctx.translate(15, -42 - bob);
    ctx.rotate(-0.2 + swing * 1.35);
    ctx.fillStyle = rockMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-5, -4, 16, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = rockHi;
    ctx.beginPath(); ctx.roundRect(-4, 10, 19, 17, 5); ctx.fill(); ctx.stroke();
    // Glowing rune veins on giant fist!
    ctx.strokeStyle = runeCol; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(2, 14); ctx.lineTo(9, 18); ctx.lineTo(4, 24); ctx.stroke();
    ctx.restore();

    // Q2 Recast Golden Runic Stone Shield Dome!
    if (s.shield > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, -36, 37, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(253,224,71,0.12)';
      ctx.beginPath(); ctx.arc(0, -36, 37, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // -------------------------------------------------------------------------
  // 2. v11 HAND-INKED CEL-SHADED CHIBI SKELETON (Faithful to Reference Image 3!)
  //    Oversized ivory skull w/ cracks & freckles, huge dark hollow sockets,
  //    3 plump rib pairs, 3-toed feet, spiked steel shoulder/wrist/knee armor & beveled broadsword!
  // -------------------------------------------------------------------------
  else if (s.kind === 'skel_melee' || s.kind === 'skel_archer') {
    const stride = Math.sin(s.runPhase || 0) * 6.5;
    const bob = Math.abs(Math.cos(s.runPhase || 0)) * 1.8;
    const boneInk  = '#3b2b20';
    const boneMain = '#f8f1e7';
    const boneShad = '#e2ccb8';
    const steelDk  = '#475569';
    const steelMid = '#7b8896';
    const steelHi  = '#cbd5e1';
    const teamGlint = isBlue ? '#38bdf8' : '#f43f5e';

    // Back hanging bone arm + chunky clenched 3-fingered bone fist!
    const armSwing = -stride * 0.4;
    ctx.strokeStyle = boneInk; ctx.lineWidth = 2.0; ctx.lineJoin = 'round';
    ctx.fillStyle = boneMain;
    ctx.beginPath(); ctx.roundRect(-14 + armSwing * 0.3, -24 - bob, 5.2, 11, 2.5); ctx.fill(); ctx.stroke();
    // Chunky clenched skeletal fist
    ctx.beginPath(); ctx.roundRect(-16 + armSwing * 0.4, -15 - bob, 9.5, 7.5, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = boneInk; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13 + armSwing * 0.4, -14.5 - bob); ctx.lineTo(-13 + armSwing * 0.4, -8 - bob);
    ctx.moveTo(-10 + armSwing * 0.4, -14.5 - bob); ctx.lineTo(-10 + armSwing * 0.4, -8 - bob);
    ctx.stroke();

    // Short sturdy bone legs + chunky 3-toed skeletal feet!
    const lx1 = -5 - stride * 0.55;
    const lx2 = 4 + stride * 0.55;
    ctx.strokeStyle = boneInk; ctx.lineWidth = 2.0;
    // Back leg + 3-toed foot
    ctx.fillStyle = boneShad;
    ctx.beginPath(); ctx.roundRect(lx1 - 2.2, -15, 4.6, 12.5, 2.2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = boneMain;
    ctx.beginPath(); ctx.roundRect(lx1 - 3.5, -4.2, 10.5, 4.2, 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = boneInk; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(lx1 + 2.5, -3.5); ctx.lineTo(lx1 + 2.5, -0.3); ctx.moveTo(lx1 + 5.0, -3.5); ctx.lineTo(lx1 + 5.0, -0.3); ctx.stroke();
    // Front leg + 3-toed foot
    ctx.strokeStyle = boneInk; ctx.lineWidth = 2.0;
    ctx.fillStyle = boneMain;
    ctx.beginPath(); ctx.roundRect(lx2 - 2.2, -15, 4.6, 12.5, 2.2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(lx2 - 3.0, -4.2, 10.5, 4.2, 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = boneInk; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(lx2 + 3.0, -3.5); ctx.lineTo(lx2 + 3.0, -0.3); ctx.moveTo(lx2 + 5.4, -3.5); ctx.lineTo(lx2 + 5.4, -0.3); ctx.stroke();

    // Spiked Steel Knee Band on front leg (exact detail from Image 3!)
    ctx.fillStyle = steelMid; ctx.strokeStyle = boneInk; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.roundRect(lx2 - 3.6, -12.5, 7.6, 4.0, 1.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = steelHi;
    ctx.beginPath(); ctx.moveTo(lx2 + 3.4, -12.0); ctx.lineTo(lx2 + 7.2, -10.5); ctx.lineTo(lx2 + 3.4, -9.0); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Compact Chibi Pelvis + Neck Vertebra + 3 Plump Rounded Rib Pairs!
    ctx.fillStyle = boneShad; ctx.strokeStyle = boneInk; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.roundRect(-2.5, -33 - bob, 5.5, 6, 2); ctx.fill(); ctx.stroke();
    // Pelvic rounded bone bowl
    ctx.fillStyle = boneMain;
    ctx.beginPath(); ctx.moveTo(-7.5, -18 - bob); ctx.lineTo(7.5, -18 - bob); ctx.quadraticCurveTo(6.5, -12 - bob, 0, -12.5 - bob); ctx.quadraticCurveTo(-6.5, -12 - bob, -7.5, -18 - bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 3 Neat Pairs of Rounded Ribs (left & right with warm cel shading!)
    for (let r = 0; r < 3; r++) {
      const ry = -28.5 + r * 3.8 - bob;
      ctx.fillStyle = boneShad;
      ctx.beginPath(); ctx.roundRect(-8.0, ry, 7.5, 3.8, 1.9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = boneMain;
      ctx.beginPath(); ctx.roundRect(0.4, ry, 7.8, 3.8, 1.9); ctx.fill(); ctx.stroke();
    }

    // Spiked Metallic Grey Layered Shoulder Pauldron on Back Shoulder (exact Image 3 silhouette!)
    ctx.save();
    ctx.translate(-9.5, -26 - bob);
    ctx.fillStyle = steelDk; ctx.strokeStyle = boneInk; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-2, -6.5); ctx.quadraticCurveTo(5.5, -5.5, 7, 1.5);
    ctx.lineTo(2.5, 7.5); ctx.lineTo(-7.5, 4.5); ctx.quadraticCurveTo(-6, -2.5, -2, -6.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Upper steel bevel plate + team accent trim
    ctx.fillStyle = steelMid;
    ctx.beginPath();
    ctx.moveTo(-1.5, -5.5); ctx.quadraticCurveTo(4.2, -4.5, 5.2, 0.5);
    ctx.lineTo(1.5, 3.8); ctx.lineTo(-5.5, 1.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = teamGlint; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-5.5, 3.8); ctx.lineTo(2.0, 6.2); ctx.stroke();
    // Bold sharp steel shoulder spike jutting out!
    ctx.fillStyle = steelHi; ctx.strokeStyle = boneInk; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-3.2, -2.2); ctx.lineTo(-10.5, -4.2); ctx.lineTo(-4.0, 1.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // HUGE ICONIC OVERSIZED CHIBI IVORY SKULL (~50% of total height!)
    ctx.save();
    ctx.translate(0.5, -45.5 - bob);
    ctx.fillStyle = boneMain; ctx.strokeStyle = boneInk; ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-13.5, -2);
    ctx.bezierCurveTo(-14.5, -14.5, -6, -18.5, 3.5, -17.5);
    ctx.bezierCurveTo(13, -16.5, 16.5, -8, 15.2, 3.5);
    // Cheekbone dip into classic square jaw!
    ctx.quadraticCurveTo(14.5, 8.5, 11.8, 9.2);
    ctx.lineTo(11.2, 13.8);
    ctx.quadraticCurveTo(6.5, 15.5, 2.0, 13.6);
    ctx.lineTo(0.2, 10.5);
    ctx.quadraticCurveTo(-5.5, 13.2, -10.5, 8.8);
    ctx.bezierCurveTo(-13.5, 6.0, -13.2, 1.5, -13.5, -2);
    ctx.closePath(); ctx.fill();

    // Warm cel-shaded beige crescent on back-left cranium (clipped cleanly inside skull!)
    ctx.save(); ctx.clip();
    ctx.fillStyle = boneShad;
    ctx.beginPath(); ctx.ellipse(-11.5, -2, 10.5, 18.5, -0.15, 0, Math.PI * 2); ctx.fill();
    // 4 Tiny warm-tan bone freckles on lower-left cheek (Image 3 signature detail!)
    ctx.fillStyle = '#c8a789';
    ctx.beginPath();
    ctx.arc(-8.2, 5.2, 1.1, 0, Math.PI * 2);
    ctx.arc(-5.6, 7.6, 0.9, 0, Math.PI * 2);
    ctx.arc(-9.8, 2.2, 0.8, 0, Math.PI * 2);
    ctx.arc(-3.5, 9.2, 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Crisp bold skull outer outline + chin teeth ticks + hairline forehead cracks!
    ctx.strokeStyle = boneInk; ctx.lineWidth = 2.3; ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    // Forehead & brow hairline cracks
    ctx.moveTo(4.5, -14.2); ctx.lineTo(6.5, -10.8);
    ctx.moveTo(-7.2, -6.2); ctx.lineTo(-4.0, -7.2); ctx.lineTo(-2.5, -5.8);
    // Square jaw teeth dividers
    ctx.moveTo(5.2, 11.2); ctx.lineTo(5.2, 14.3);
    ctx.moveTo(8.4, 11.2); ctx.lineTo(8.4, 14.0);
    ctx.stroke();

    // Subtle ranger bandana accent ONLY on skel_archer so Melee vs Archer reads instantly!
    if (s.kind === 'skel_archer') {
      ctx.fillStyle = isBlue ? '#1e3a8a' : '#7f1d1d'; ctx.strokeStyle = boneInk; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13.5, -8.5); ctx.quadraticCurveTo(2, -12.5, 14.2, -7.8);
      ctx.lineTo(13.5, -4.2); ctx.quadraticCurveTo(2, -8.2, -13.2, -4.8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Fluttering bandana tails behind skull
      ctx.beginPath(); ctx.moveTo(-13.2, -6.8); ctx.lineTo(-21, -9.5); ctx.lineTo(-19, -5.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Two HUGE Rounded-Trapezoid Dark Hollow Eye Sockets!
    ctx.fillStyle = '#241a12'; ctx.strokeStyle = boneInk; ctx.lineWidth = 1.6;
    // Near (left) large eye socket
    ctx.beginPath();
    ctx.moveTo(-4.8, -4.8); ctx.quadraticCurveTo(0.8, -6.2, 4.8, -3.5);
    ctx.quadraticCurveTo(5.2, 2.2, 2.8, 4.5); ctx.quadraticCurveTo(-2.2, 4.8, -5.2, 2.2);
    ctx.quadraticCurveTo(-5.8, -1.8, -4.8, -4.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Far (right) slightly narrower eye socket
    ctx.beginPath();
    ctx.moveTo(8.2, -4.2); ctx.quadraticCurveTo(12.2, -6.2, 14.2, -3.5);
    ctx.quadraticCurveTo(14.8, 1.5, 13.2, 3.8); ctx.quadraticCurveTo(9.8, 4.4, 8.0, 2.6);
    ctx.quadraticCurveTo(7.4, -1.2, 8.2, -4.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Subtle small faction gleam inside dark hollow sockets for instant Blue/Red team readability
    ctx.fillStyle = teamGlint;
    ctx.beginPath(); ctx.arc(0.5, -0.5, 1.5, 0, Math.PI * 2); ctx.arc(11.4, -0.5, 1.25, 0, Math.PI * 2); ctx.fill();

    // Distinct Dark Upside-Down Tear / Triangle Nasal Cavity!
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.moveTo(6.8, 3.5); ctx.lineTo(9.6, 8.4); ctx.quadraticCurveTo(6.8, 10.2, 4.2, 8.4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // FRONT WEAPON ARM + SPIKED STEEL WRIST BRACER + CHUNKY BEVELED BROADSWORD (or BONE BOW)!
    if (s.kind === 'skel_melee') {
      ctx.save();
      ctx.translate(8.5, -24 - bob);
      ctx.rotate(-0.18 + swing * 1.85);
      // Front upper bone arm
      ctx.fillStyle = boneMain; ctx.strokeStyle = boneInk; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.roundRect(-2.2, -2.5, 11, 5.2, 2.5); ctx.fill(); ctx.stroke();
      // Spiked steel wrist bracer (3 little sharp metallic spikes!)
      ctx.fillStyle = steelMid;
      ctx.beginPath(); ctx.roundRect(5.2, -4.5, 5.8, 9.0, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = steelHi; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(6.2, -4.5); ctx.lineTo(4.0, -8.5); ctx.lineTo(9.2, -4.5);
      ctx.moveTo(6.2, 4.5); ctx.lineTo(4.0, 8.5); ctx.lineTo(9.2, 4.5);
      ctx.fill(); ctx.stroke();

      // Chunky Beveled Silver Broadsword held upright-forward (exact Image 3 sword!)
      ctx.save();
      ctx.translate(12.5, -1.0);
      ctx.rotate(0.42);
      // Dark brown hilt grip + rounded pommel
      ctx.fillStyle = '#5c3416'; ctx.strokeStyle = boneInk; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.roundRect(-2.4, -1, 4.8, 11.5, 2.2); ctx.fill(); ctx.stroke();
      // Wide beveled silver-grey blade w/ dark outer bevel + bright silver ridge + edge nicks!
      ctx.fillStyle = steelDk; ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-4.8, -5); ctx.lineTo(-4.2, -29); ctx.lineTo(0, -35); ctx.lineTo(4.2, -29); ctx.lineTo(4.8, -5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bright silver inner beveled facets
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.moveTo(-3.0, -5.5); ctx.lineTo(-2.6, -28.2); ctx.lineTo(0, -32.6); ctx.lineTo(0, -5.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath(); ctx.moveTo(0, -5.5); ctx.lineTo(0, -32.6); ctx.lineTo(2.6, -28.2); ctx.lineTo(3.0, -5.5); ctx.closePath(); ctx.fill();
      // Battle notch chips on sword edge
      ctx.strokeStyle = boneInk; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-4.3, -22); ctx.lineTo(-2.1, -21); ctx.moveTo(-4.5, -16); ctx.lineTo(-2.6, -15.5); ctx.stroke();
      // Chunky rectangular warm-brown/bronze crossguard w/ white highlight gleam!
      ctx.fillStyle = '#b45309'; ctx.strokeStyle = boneInk; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.roundRect(-9.2, -6.8, 18.4, 5.2, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.ellipse(0, -4.2, 2.6, 0.9, 0, 0, Math.PI * 2); ctx.fill();
      // Chunky clenched 4-knuckle bone hand gripping hilt!
      ctx.fillStyle = boneMain; ctx.strokeStyle = boneInk; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(-3.8, -1.2, 7.6, 8.2, 2.8); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = boneInk; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-3.4, 1.5); ctx.lineTo(3.4, 1.5); ctx.moveTo(-3.4, 4.2); ctx.lineTo(3.4, 4.2); ctx.stroke();
      ctx.restore();
      ctx.restore();
    } else {
      // Skel Archer: Front arm + spiked steel bracer + Chunky Hand-Inked Ivory Bone Recurve Bow!
      ctx.fillStyle = boneMain; ctx.strokeStyle = boneInk; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.roundRect(7, -26 - bob, 10, 4.8, 2.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = steelMid;
      ctx.beginPath(); ctx.roundRect(12, -28 - bob, 5, 8.5, 1.8); ctx.fill(); ctx.stroke();
      // Carved Bone Recurve Bow
      ctx.strokeStyle = boneInk; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(15, -40 - bob); ctx.quadraticCurveTo(27, -24 - bob, 15, -8 - bob); ctx.stroke();
      ctx.strokeStyle = boneMain; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(15, -40 - bob); ctx.quadraticCurveTo(27, -24 - bob, 15, -8 - bob); ctx.stroke();
      // Taut string + glowing faction arrow!
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(15, -40 - bob); ctx.lineTo(9, -24 - bob); ctx.lineTo(15, -8 - bob); ctx.stroke();
      ctx.strokeStyle = teamGlint; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(9, -24 - bob); ctx.lineTo(30, -24 - bob); ctx.stroke();
    }
  }
  // -------------------------------------------------------------------------
  // 3. v11 HAND-INKED CEL-SHADED WESTERN WINGED DRAGON (Faithful to Reference Image 2!)
  //    Huge twin 5-ribbed bat wings w/ thumb-claws & comic ink hatch lines,
  //    S-curved neck w/ dorsal spines & segmented belly scutes, multi-horned roaring head w/ fangs,
  //    4 muscular clawed legs, long S-loop spiked whip tail & 2s Volumetric Ice Breath Cone!
  // -------------------------------------------------------------------------
  else if (s.kind === 'drake') {
    const flapSpeed = (s.ascending || s.descending) ? 17 : 10.5;
    const flap = Math.sin(time * flapSpeed + s.id) * 16;
    const bodyBob = Math.cos(time * flapSpeed + s.id) * 3.5;
    const tailWave = Math.sin(time * 8 + s.id) * 5;
    const mouthOpen = (s.iceBreathTimer > 0) ? 1.0 : (0.35 + swing * 0.65);

    // Exact Image 2 Crimson-Gold palette (Red) & matching Frost-Sapphire palette (Blue)
    const dDark   = isBlue ? '#0c4a6e' : '#7f1d1d';
    const dScale  = isBlue ? '#0284c7' : '#c8261d';
    const dHi     = isBlue ? '#38bdf8' : '#f59e0b';
    const dHead   = isBlue ? '#7dd3fc' : '#f5a623';
    const dBelly  = isBlue ? '#e0f2fe' : '#fde68a';
    const dBellyS = isBlue ? '#7dd3fc' : '#eab308';
    const dWing1  = isBlue ? '#0369a1' : '#dc2626';
    const dWing2  = isBlue ? '#38bdf8' : '#f97316';
    const dHorn   = isBlue ? '#bae6fd' : '#d97706';

    ctx.save();
    if (s.ascending) ctx.rotate(-0.42);
    else if (s.descending) ctx.rotate(0.42);
    ctx.translate(0, bodyBob);

    // Subtle radiant draconic aura behind wings
    if (glowSpr) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.42;
      ctx.drawImage(glowSpr, -66, -78, 132, 108); ctx.restore();
    }

    // 1. BACK / FAR SWEEPING BAT WING (rising forward-up behind S-neck, just like Image 2!)
    const bwTipX = 50, bwTipY = -74 + flap * 0.55;
    const bwElbX = 24, bwElbY = -56 + flap * 0.35;
    ctx.save();
    const bwGrad = ctx.createLinearGradient(8, -32, bwTipX, bwTipY);
    bwGrad.addColorStop(0, dDark); bwGrad.addColorStop(0.55, dWing1); bwGrad.addColorStop(1, dWing2);
    ctx.fillStyle = bwGrad; ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -32);
    ctx.lineTo(bwElbX, bwElbY);
    ctx.lineTo(bwTipX, bwTipY);
    ctx.quadraticCurveTo(38, -60 + flap * 0.3, 39, -52 + flap * 0.25);
    ctx.quadraticCurveTo(29, -46 + flap * 0.15, 22, -40);
    ctx.quadraticCurveTo(14, -36, 10, -28);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Back wing thumb-claw spur + 3 radiating ribs
    ctx.fillStyle = dHorn;
    ctx.beginPath(); ctx.moveTo(bwElbX - 1, bwElbY); ctx.lineTo(bwElbX + 7, bwElbY + 3); ctx.lineTo(bwElbX + 1, bwElbY + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bwElbX, bwElbY); ctx.lineTo(39, -52 + flap * 0.25);
    ctx.moveTo(bwElbX, bwElbY); ctx.lineTo(22, -40);
    ctx.moveTo(bwElbX, bwElbY); ctx.lineTo(bwTipX, bwTipY);
    ctx.stroke();
    ctx.restore();

    // 2. LONG GRACEFUL S-LOOP SPIKED WHIP TAIL (curving down-left & looping under, exact Image 2!)
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Tapered muscular tail silhouette
    ctx.fillStyle = dScale; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-12, -20);
    ctx.bezierCurveTo(-32, -10, -48, -1, -44, 10);
    ctx.bezierCurveTo(-41, 18, -26, 15, -28, 22);
    ctx.bezierCurveTo(-30, 27, -42, 27 + tailWave * 0.5, -52, 24 + tailWave);
    ctx.bezierCurveTo(-40, 30 + tailWave * 0.6, -24, 29, -23, 20);
    ctx.bezierCurveTo(-22, 12, -36, 12, -37, 6);
    ctx.bezierCurveTo(-38, -2, -24, -6, -8, -12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Fine sharp dorsal tail spines along the sweeping curve!
    ctx.fillStyle = dDark; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
    const tailSpines = [
      [-18, -17, -22, -22], [-25, -13, -30, -17], [-32, -8, -38, -11],
      [-39, -2, -45, -3], [-44, 6, -49, 8], [-39, 14, -43, 19],
      [-28, 19, -23, 21], [-34, 25, -32, 30], [-42, 26 + tailWave * 0.4, -42, 31 + tailWave * 0.4],
    ];
    tailSpines.forEach(([sx0, sy0, sx1, sy1]) => {
      ctx.beginPath(); ctx.moveTo(sx0 - 1.5, sy0 - 1); ctx.lineTo(sx1, sy1); ctx.lineTo(sx0 + 1.5, sy0 + 1.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    ctx.restore();

    // 3. FAR HIND LEG & FAR FRONT LEG (darker shaded depth pass, 3-clawed paws!)
    ctx.fillStyle = dDark; ctx.strokeStyle = INK; ctx.lineWidth = 2.0; ctx.lineJoin = 'round';
    // Far hind leg
    ctx.beginPath();
    ctx.moveTo(-4, -14); ctx.lineTo(-10, -3); ctx.lineTo(-14, 4); ctx.lineTo(-9, 6); ctx.lineTo(-4, -1); ctx.lineTo(0, -12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Far front arm reaching forward-down
    ctx.fillStyle = dScale;
    ctx.beginPath();
    ctx.moveTo(14, -22); ctx.lineTo(22, -13); ctx.lineTo(20, -4); ctx.lineTo(15, -5); ctx.lineTo(17, -12); ctx.lineTo(10, -19);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // 4. MUSCULAR TORSO + S-CURVED MAJESTIC NECK + SEGMENTED BELLY PLATES + DORSAL SPINES!
    const bodyGrad = ctx.createLinearGradient(-14, -14, 30, -42);
    bodyGrad.addColorStop(0, dScale); bodyGrad.addColorStop(0.55, dHi); bodyGrad.addColorStop(1, dHead);
    ctx.fillStyle = bodyGrad; ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -18);
    ctx.quadraticCurveTo(-4, -28, 10, -31);
    // Graceful S-curved neck back crest
    ctx.bezierCurveTo(18, -33, 24, -46, 33, -47);
    ctx.lineTo(34, -39);
    // Curved throat & puffed dragon chest
    ctx.bezierCurveTo(27, -38, 25, -24, 15, -16);
    ctx.quadraticCurveTo(2, -9, -12, -12);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Sharp jagged dorsal neck & back spines!
    ctx.fillStyle = dDark; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    const neckSpines = [[13, -31, 10, -37], [18, -35, 16, -42], [23, -41, 21, -48], [28, -45, 27, -51]];
    neckSpines.forEach(([x0, y0, x1, y1]) => {
      ctx.beginPath(); ctx.moveTo(x0 - 2, y0 + 1); ctx.lineTo(x1, y1); ctx.lineTo(x0 + 2.5, y0 - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
    });

    // Iconic Segmented Pale-Gold / Pale-Ice Curved Belly & Throat Armor Scutes!
    ctx.fillStyle = dBelly; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(33, -40);
    ctx.bezierCurveTo(27, -38, 25, -24, 15, -16);
    ctx.quadraticCurveTo(5, -10, -4, -12);
    ctx.quadraticCurveTo(5, -16, 13, -21);
    ctx.bezierCurveTo(20, -27, 23, -39, 31, -42);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Crisp horizontal ink plate dividers across segmented belly scutes!
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    const scutes = [
      [29, -39, 32, -38], [25, -35, 29, -34], [22, -31, 27, -30],
      [19, -26, 25, -25], [15, -22, 22, -20], [10, -18, 17, -16], [4, -15, 11, -13],
    ];
    ctx.beginPath();
    scutes.forEach(([x1, y1, x2, y2]) => { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); });
    ctx.stroke();

    // 5. NEAR HIND LEG & NEAR MUSCULAR FRONT LEG (prominently dangling w/ curved talons!)
    ctx.fillStyle = dScale; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    // Near muscular hind thigh, knee & 3-clawed foot
    ctx.beginPath();
    ctx.moveTo(-13, -18); ctx.quadraticCurveTo(-20, -10, -14, -3);
    ctx.lineTo(-22, 3); ctx.lineTo(-27, 6); ctx.lineTo(-21, 8); ctx.lineTo(-16, 4);
    ctx.lineTo(-10, -2); ctx.quadraticCurveTo(-5, -8, -7, -17);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Near front shoulder, elbow spur & grasping 3-clawed paw
    ctx.fillStyle = dHi;
    ctx.beginPath();
    ctx.moveTo(6, -24); ctx.quadraticCurveTo(2, -16, 7, -9);
    ctx.lineTo(12, -2); ctx.lineTo(8, 3); ctx.lineTo(12, 4); ctx.lineTo(16, 1);
    ctx.lineTo(14, -7); ctx.quadraticCurveTo(14, -14, 12, -22);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // White-gold talons on front paw
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(6, 5); ctx.moveTo(11, 3); ctx.lineTo(10, 6); ctx.moveTo(14, 2); ctx.lineTo(14, 5); ctx.stroke();

    // 6. FIERCE MULTI-HORNED ROARING DRAGON HEAD (with open jaws & crisp white fangs!)
    ctx.save();
    ctx.translate(33, -44);
    // Swept-back twin main horns + cheek frill spikes!
    ctx.fillStyle = dHorn; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-13, -13); ctx.lineTo(-3, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, -5); ctx.lineTo(-6, -14); ctx.lineTo(4, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Cheek frill spikes
    ctx.fillStyle = dBellyS;
    ctx.beginPath(); ctx.moveTo(-1, 2); ctx.lineTo(-7, 5); ctx.lineTo(-1, 5); ctx.lineTo(-5, 8); ctx.lineTo(2, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Dark crimson interior roaring mouth cavity
    const jawDrop = 3.5 + mouthOpen * 5.2;
    ctx.fillStyle = '#450a0a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(5, 1); ctx.lineTo(17, 1); ctx.lineTo(14, 4 + jawDrop); ctx.lineTo(3, 4 + jawDrop * 0.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Upper snout & sculpted cranial ridge + tiny nose horn!
    ctx.fillStyle = dHead; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-2, -4); ctx.lineTo(6, -5.5); ctx.lineTo(14, -2.5); ctx.lineTo(17.5, -4.5); // nose horn
    ctx.lineTo(18.5, 0.5); ctx.lineTo(16.5, 2.5); ctx.lineTo(5, 1.5); ctx.lineTo(-2, 2.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Sharp white upper fangs!
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(15.5, 2.0); ctx.lineTo(14.8, 5.2); ctx.lineTo(13.4, 2.0);
    ctx.moveTo(12.2, 1.8); ctx.lineTo(11.4, 4.4); ctx.lineTo(10.2, 1.8);
    ctx.moveTo(9.0, 1.6); ctx.lineTo(8.4, 3.8); ctx.lineTo(7.4, 1.6);
    ctx.fill(); ctx.stroke();
    // Lower roaring jaw + barbed chin spike + lower fangs!
    ctx.fillStyle = dBellyS; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(2, 3.5); ctx.lineTo(14.5, 4.5 + jawDrop); ctx.lineTo(12.5, 7.5 + jawDrop);
    ctx.lineTo(7.5, 8.2 + jawDrop * 0.85); ctx.lineTo(0, 5.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(13.2, 4.8 + jawDrop); ctx.lineTo(12.4, 2.2 + jawDrop); ctx.lineTo(11.2, 4.6 + jawDrop);
    ctx.moveTo(10.0, 4.6 + jawDrop * 0.85); ctx.lineTo(9.4, 2.4 + jawDrop * 0.85); ctx.lineTo(8.2, 4.4 + jawDrop * 0.85);
    ctx.fill(); ctx.stroke();
    // Fierce narrow predatory eye under dark furrowed brow!
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(7.5, -2.0, 3.2, 1.7, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.ellipse(7.8, -2.0, 1.7, 0.9, -0.15, 0, Math.PI * 2); ctx.fill();

    // Elemental Mouth Charge Glow (Fire Gold / Ice Cyan / Lightning Violet)!
    if (s.iceBreathTimer > 0 || swing > 0.08) {
      const mCol = s.iceBreathTimer > 0 ? '#e0f2fe' : (s.lastElement === 3 ? '#e879f9' : '#fde047');
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = mCol;
      ctx.beginPath(); ctx.arc(13, 3 + jawDrop * 0.4, s.iceBreathTimer > 0 ? 7.5 : 7 * swing, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 7. MASSIVE FRONT 5-RIBBED BAT WING (Exact iconic silhouette of Image 2!)
    const wElbX = -10, wElbY = -42 + flap * 0.25;
    const wWriX = 2,   wWriY = -66 + flap * 0.65;
    const ribTips = [
      [-64, -76 + flap * 1.15],
      [-66, -54 + flap * 0.92],
      [-55, -36 + flap * 0.62],
      [-37, -24 + flap * 0.36],
      [-18, -19 + flap * 0.14],
    ];
    ctx.save();
    // Rich gradient wing membrane
    const fwGrad = ctx.createLinearGradient(wWriX, wWriY, ribTips[1][0], ribTips[3][1]);
    fwGrad.addColorStop(0, dDark); fwGrad.addColorStop(0.35, dWing1); fwGrad.addColorStop(0.85, dWing2); fwGrad.addColorStop(1, dWing1);
    ctx.fillStyle = fwGrad; ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -28); // shoulder root
    ctx.lineTo(wElbX, wElbY);
    ctx.lineTo(wWriX, wWriY);
    // Upper leading edge arching to outer wingtip!
    ctx.quadraticCurveTo(-30, -78 + flap * 0.98, ribTips[0][0], ribTips[0][1]);
    // Scalloped bat-membrane trailing edges between all 5 finger ribs!
    ctx.quadraticCurveTo(-53, -63 + flap * 0.98, ribTips[1][0], ribTips[1][1]);
    ctx.quadraticCurveTo(-52, -45 + flap * 0.72, ribTips[2][0], ribTips[2][1]);
    ctx.quadraticCurveTo(-42, -31 + flap * 0.46, ribTips[3][0], ribTips[3][1]);
    ctx.quadraticCurveTo(-25, -24 + flap * 0.22, ribTips[4][0], ribTips[4][1]);
    ctx.quadraticCurveTo(-6, -24, 5, -24);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Wing arm muscular ridge highlight (golden-orange / sky-blue)
    ctx.strokeStyle = dHi; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, -28); ctx.lineTo(wElbX, wElbY); ctx.lineTo(wWriX, wWriY); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(8, -28); ctx.lineTo(wElbX, wElbY); ctx.lineTo(wWriX, wWriY); ctx.stroke();

    // Double Hooked Wing Wrist Thumb-Claws (signature detail of Image 2!)
    ctx.fillStyle = dHorn; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.moveTo(wWriX - 2, wWriY + 1); ctx.quadraticCurveTo(wWriX - 1, wWriY - 12, wWriX - 9, wWriY - 11); ctx.quadraticCurveTo(wWriX - 5, wWriY - 4, wWriX + 1, wWriY - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wWriX + 1, wWriY); ctx.quadraticCurveTo(wWriX + 8, wWriY - 3, wWriX + 9, wWriY + 4); ctx.quadraticCurveTo(wWriX + 4, wWriY + 2, wWriX, wWriY + 3); ctx.closePath(); ctx.fill(); ctx.stroke();

    // 5 Crisp Curved Wing-Finger Bone Ribs + Subtle Comic Ink Membrane Hatch Lines!
    ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ribTips.forEach(([tx, ty], idx) => {
      ctx.beginPath();
      ctx.moveTo(wWriX, wWriY);
      const midX = (wWriX + tx) * 0.5 + (idx === 0 ? 4 : -2);
      const midY = (wWriY + ty) * 0.5 - 4;
      ctx.quadraticCurveTo(midX, midY, tx, ty);
      ctx.stroke();
      // Comic-ink hatching marks along membrane folds!
      if (idx < 4) {
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(midX - 4, midY + 5); ctx.lineTo(midX - 9, midY + 10);
        ctx.moveTo(midX - 10, midY + 4); ctx.lineTo(midX - 14, midY + 8);
        ctx.stroke();
        ctx.lineWidth = 2.1;
      }
    });
    ctx.restore();
    ctx.restore();
  }

  // Hit flash overlay
  if (s.hitFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -28, 24, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();

  // -------------------------------------------------------------------------
  // v11 DRAGON PHASE 2: VOLUMETRIC 2.0s ICE BREATH CONE POURING FROM MOUTH!
  // (Rendered in world space straight out of the open fanged mouth along s.iceBreathAngle!)
  // -------------------------------------------------------------------------
  if (s.kind === 'drake' && s.iceBreathTimer > 0 && !s.ascending) {
    const dSc = s.scale || 1.28;
    const bodyBob = Math.cos(time * 10.5 + s.id) * 3.5;
    const mx = s.x + s.facing * 46 * dSc;
    const my = s.y + (-42 + bodyBob) * dSc;
    const coneLen = 495;
    const halfSpread = 185;
    const breathAlpha = Math.min(1, s.iceBreathTimer * 2.2) * fade;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(s.iceBreathAngle || 0);
    ctx.globalCompositeOperation = 'lighter';

    // Outer swirling arctic cyan frost mist cone
    const outerGrad = ctx.createLinearGradient(0, 0, coneLen, 0);
    outerGrad.addColorStop(0, `rgba(224, 242, 254, ${0.88 * breathAlpha})`);
    outerGrad.addColorStop(0.32, `rgba(125, 211, 252, ${0.58 * breathAlpha})`);
    outerGrad.addColorStop(0.75, `rgba(56, 189, 248, ${0.30 * breathAlpha})`);
    outerGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(coneLen * 0.45, -halfSpread * 0.48, coneLen, -halfSpread);
    ctx.quadraticCurveTo(coneLen + 22, 0, coneLen, halfSpread);
    ctx.quadraticCurveTo(coneLen * 0.45, halfSpread * 0.48, 0, 8);
    ctx.closePath();
    ctx.fill();

    // Bright freezing white-blue core stream jetting out of the jaws!
    const coreGrad = ctx.createLinearGradient(0, 0, coneLen * 0.72, 0);
    coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * breathAlpha})`);
    coreGrad.addColorStop(0.45, `rgba(186, 230, 253, ${0.55 * breathAlpha})`);
    coreGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(coneLen * 0.72, -halfSpread * 0.36);
    ctx.lineTo(coneLen * 0.72, halfSpread * 0.36);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();

    // Animated billowing cold vapor streams & spinning 6-point snowflakes blasting outward!
    for (let k = 0; k < 14; k++) {
      const prog = ((time * 2.1 + k * 0.071) % 1.0);
      const px = 14 + prog * (coneLen - 20);
      const sway = Math.sin(k * 2.3 + time * 7) * (10 + prog * halfSpread * 0.72);
      const a = Math.sin(prog * Math.PI) * breathAlpha;
      // Soft icy glow puff (using pre-baked glow sprite, zero shadowBlur!)
      if (glows?.cyan && k % 2 === 0) {
        const gs = 26 + prog * 48;
        ctx.globalAlpha = a * 0.55;
        ctx.drawImage(glows.cyan, px - gs * 0.5, sway - gs * 0.5, gs, gs);
      }
      // Crisp spinning 6-point snowflake!
      ctx.save();
      ctx.translate(px, sway);
      ctx.rotate(time * 6 + k);
      ctx.globalAlpha = a * 0.92;
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 1.7;
      const r = 3.5 + prog * 4.5;
      for (let arm = 0; arm < 3; arm++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
      }
      ctx.restore();
    }

    // Intense freezing muzzle burst right at the Dragon's roaring fangs
    if (glows?.cyan) {
      ctx.globalAlpha = 0.85 * breathAlpha;
      ctx.drawImage(glows.cyan, -28, -28, 56, 56);
    }
    ctx.restore();
  }
}
