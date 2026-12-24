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
  const sy = opts.flying ? clamp(y, 130, map.groundY - 120) : findSupportYBelow(sx, y - 16, state.activeMapId);

  const presets = {
    golem:       { hp: 185, life: 16, speed: 122, halfW: 23, height: 68, scale: 1.05, isUlt: false, flying: false, attackCd: 1.15 },
    skel_melee:  { hp: 80,  life: 14, speed: 265, halfW: 14, height: 54, scale: 1.0,  isUlt: false, flying: false, attackCd: 0.82 },
    skel_archer: { hp: 80,  life: 14, speed: 220, halfW: 14, height: 54, scale: 1.0,  isUlt: false, flying: false, attackCd: 1.25 },
    drake:       { hp: 190, life: 8.5, speed: 275, halfW: 34, height: 56, scale: 1.55, isUlt: true, flying: true,  attackCd: 2.00 },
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
    isCommandFlying: false, // v10: Flies straight THROUGH walls/floors/roofs when chasing a Command-Marked enemy!
    halfW: cfg.halfW,
    height: cfg.height,
    speed: cfg.speed,
    life,
    maxLife: life,
    onGround: !cfg.flying,
    attackCd: 0.42,
    baseAttackCd: cfg.attackCd,
    attackAnim: 0,
    hitFlash: 0,
    runPhase: Math.random() * 6,
    frenzyTimer: 0,
    breathCount: 0,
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
      // Giant Mythic Dragon finale arcane blast upon expiring naturally!
      if (s.kind === 'drake' && s.hp > 0 && owner && !owner.downed) {
        const col = s.team === 'blue' ? '#38bdf8' : '#f97316';
        api.playSfx('drake_breath');
        api.addShockwave({ x: s.x, y: s.y - 24, r: 16, maxR: 155, color: col, life: 0.38, maxLife: 0.38 });
        api.spawnParticles(s.x, s.y - 24, 24, col, 210, 4.8, 60);
        state.heroes.forEach(en => {
          if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - s.x, (en.y - 34) - (s.y - 24)) <= 160) {
            const mult = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
            api.applyDamage(en, owner, Math.round(38 * mult), { color: col });
          }
        });
      }
      state.summons.splice(i, 1);
      continue;
    }

    // Target priority: ALWAYS focus enemy carrying owner's Ấn Chỉ Huy (4.0s), else nearest visible enemy!
    const enemies = state.heroes.filter(e =>
      e.team !== s.team && !e.downed && e.spawnPrepTimer <= 0 &&
      !(e.cls === 'archer' && e.stealthMode === 'invisible' && e.marked <= 0) &&
      !(e.inSmokeInvis && e.marked <= 0)
    );
    let target = enemies.find(e => e.commandMark > 0 && e.commandMarkOwnerId === s.ownerId) || null;
    const isMarkedTarget = !!target;
    if (!target && enemies.length > 0) {
      if (s.kind === 'drake') {
        const inR = enemies.filter(e => Math.hypot(e.x - s.x, e.y - s.y) <= 500);
        target = (inR.length > 0 ? inR : enemies).sort((a, b) => a.hp - b.hp)[0];
      } else {
        target = enemies.sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
      }
    }

    const spdMult = s.frenzyTimer > 0 ? 1.2 : 1.0;
    const dmgMult = isMarkedTarget ? 1.15 : 1.0;

    // --- GIANT MYTHIC DRAGON FLYING AI ---
    if (s.kind === 'drake') {
      s.isCommandFlying = isMarkedTarget;
      const desiredX = target ? target.x + Math.sin(state.time * 2.1 + s.id) * 95 : s.hoverX + Math.sin(state.time * 1.6) * 75;
      const desiredY = target ? Math.max(155, target.y - 160) : s.hoverY;
      const maxSpd = (isMarkedTarget ? 390 : s.speed) * spdMult;
      s.vx = clamp((desiredX - s.x) * 2.8, -maxSpd, maxSpd);
      s.vy = clamp((desiredY - s.y) * 2.8, -260, 260);
      if (target) s.facing = target.x >= s.x ? 1 : -1;
      s.runPhase += dt * 8.5;

      if (target && s.attackCd <= 0 && s.breathCount < 3 && Math.hypot(target.x - s.x, (target.y - 34) - s.y) <= 490) {
        s.breathCount += 1;
        s.attackCd = s.baseAttackCd / spdMult;
        s.attackAnim = 0.40;
        const ang = Math.atan2((target.y - 36) - (s.y - 26), target.x - s.x);
        const col = s.team === 'blue' ? '#38bdf8' : '#f97316';
        api.playSfx('drake_breath');
        state.projectiles.push({
          kind: 'drake_fire', team: s.team, owner, ownerId: s.ownerId,
          x: s.x + s.facing * 36, y: s.y - 26,
          vx: Math.cos(ang) * 820, vy: Math.sin(ang) * 820,
          r: 13, dmg: Math.round(34 * dmgMult), color: col, life: 1.5, blocksOnTerrain: !isMarkedTarget,
        });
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
  // 2. ANATOMICAL INKED SKELETON WARRIORS (Kiếm Xương & Cung Xương!)
  // -------------------------------------------------------------------------
  else if (s.kind === 'skel_melee' || s.kind === 'skel_archer') {
    const stride = Math.sin(s.runPhase || 0) * 9;
    const eyeCol = isBlue ? '#38bdf8' : '#c084fc';
    const boneCol = '#f5f5f0';
    const armorCol = isBlue ? '#64748b' : '#57534e';

    // Tattered flowing cape behind Cung Xương
    if (s.kind === 'skel_archer') {
      ctx.fillStyle = isBlue ? '#1e293b' : '#311338'; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-4, -38); ctx.quadraticCurveTo(-18, -26, -21, -7);
      ctx.lineTo(-12, -10); ctx.lineTo(-8, -5); ctx.lineTo(-2, -18); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Articulated Bone Legs + knee joints + iron boots!
    ctx.strokeStyle = INK; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -19); ctx.lineTo(-5 - stride, -5); ctx.moveTo(4, -19); ctx.lineTo(5 + stride, -5); ctx.stroke();
    ctx.strokeStyle = boneCol; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(-4, -19); ctx.lineTo(-5 - stride, -5); ctx.moveTo(4, -19); ctx.lineTo(5 + stride, -5); ctx.stroke();
    // Greaves/feet
    ctx.fillStyle = armorCol; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-8 - stride, -7, 9, 7, 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(1 + stride, -7, 9, 7, 2); ctx.fill(); ctx.stroke();

    // Ribcage + Spine + Rusted Iron Chestplate / Belt + Tattered Loincloth!
    ctx.fillStyle = s.kind === 'skel_melee' ? armorCol : '#27272a';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(-9, -37, 18, 18, 4); ctx.fill(); ctx.stroke();
    // Crisp white ribs peeking out!
    ctx.strokeStyle = boneCol; ctx.lineWidth = 1.8;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath(); ctx.moveTo(-5, -33 + r * 4); ctx.lineTo(6, -33 + r * 4); ctx.stroke();
    }
    // Belt + ragged waist cloth
    ctx.fillStyle = isBlue ? '#1d4ed8' : '#7f1d1d'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillRect(-9, -22, 18, 4);
    ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(6, -18); ctx.lineTo(4, -10); ctx.lineTo(-4, -12); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Rusted Shoulder Pauldron
    ctx.fillStyle = armorCol; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-6, -35, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Detailed Jawed Skull + Teeth + Glowing Recessed Eyes!
    ctx.fillStyle = boneCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -46, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Lower jaw & teeth notch
    ctx.beginPath(); ctx.roundRect(-3, -40, 10, 5.5, 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, -37); ctx.lineTo(6, -37); ctx.stroke();
    if (s.kind === 'skel_archer') {
      // Tattered pointed ranger hood over skull!
      ctx.fillStyle = isBlue ? '#1e293b' : '#3b0764'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-2, -56); ctx.quadraticCurveTo(-16, -54, -14, -40); ctx.lineTo(-4, -42);
      ctx.quadraticCurveTo(2, -52, 10, -48); ctx.quadraticCurveTo(6, -58, -2, -56);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Glowing necrotic eye sockets
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(3.5, -46, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8.2, -46, 2.0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeCol;
    ctx.beginPath(); ctx.arc(3.8, -46, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8.4, -46, 1.2, 0, Math.PI * 2); ctx.fill();

    // Weapons: Notched Scimitar (Kiếm Xương) vs Carved Bone Bow + Glowing Arrow (Cung Xương)!
    if (s.kind === 'skel_melee') {
      ctx.save(); ctx.translate(6, -32); ctx.rotate(-0.65 + swing * 2.1);
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, 0); ctx.stroke();
      ctx.strokeStyle = boneCol; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, 0); ctx.stroke();
      // Broad curved iron scimitar
      ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(9, -3); ctx.quadraticCurveTo(22, -8, 32, -2); ctx.lineTo(28, 3); ctx.quadraticCurveTo(18, 2, 9, 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      // Carved Bone Recurve Bow + Glowing Spectral Arrow!
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(10, -45); ctx.quadraticCurveTo(22, -31, 10, -17); ctx.stroke();
      ctx.strokeStyle = '#e7dec8'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(10, -45); ctx.quadraticCurveTo(22, -31, 10, -17); ctx.stroke();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(10, -45); ctx.lineTo(4, -31); ctx.lineTo(10, -17); ctx.stroke();
      ctx.strokeStyle = eyeCol; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(4, -31); ctx.lineTo(27, -31); ctx.stroke();
    }
  }
  // -------------------------------------------------------------------------
  // 3. MASSIVE EPIC MYTHIC DRAGON (Bigger, Fiercer, Multi-Jointed Rune Wings!)
  // -------------------------------------------------------------------------
  else if (s.kind === 'drake') {
    const flap = Math.sin(time * 11 + s.id) * 20;
    const bodyBob = Math.cos(time * 11 + s.id) * 4;
    const dScale  = isBlue ? '#0369a1' : '#b91c1c';
    const dHi     = isBlue ? '#38bdf8' : '#ea580c';
    const dBelly  = isBlue ? '#bae6fd' : '#fde68a';
    const dWing   = isBlue ? '#0284c7' : '#d97706';
    const dGlow   = isBlue ? '#7dd3fc' : '#fef08a';

    // Grand draconic radiant aura
    if (glowSpr) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.65;
      ctx.drawImage(glowSpr, -56, -64 + bodyBob, 112, 92); ctx.restore();
    }

    // Back Sweeping Wing (darker depth pass)
    ctx.fillStyle = isBlue ? '#0c4a6e' : '#7c2d12'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(2, -26 + bodyBob);
    ctx.lineTo(-14, -56 + flap * 0.85 + bodyBob);
    ctx.lineTo(-34, -44 + flap * 0.65 + bodyBob);
    ctx.quadraticCurveTo(-18, -32 + bodyBob, -10, -18 + bodyBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Long Whipping Spiked Dragon Tail w/ Blazing Flame Plume!
    const tailWave = Math.sin(time * 9 + s.id) * 7;
    ctx.strokeStyle = INK; ctx.lineWidth = 8.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -16 + bodyBob);
    ctx.bezierCurveTo(-28, -8 + bodyBob, -36, -28 + tailWave, -50, -22 + tailWave);
    ctx.stroke();
    ctx.strokeStyle = dScale; ctx.lineWidth = 5.0;
    ctx.beginPath();
    ctx.moveTo(-12, -16 + bodyBob);
    ctx.bezierCurveTo(-28, -8 + bodyBob, -36, -28 + tailWave, -50, -22 + tailWave);
    ctx.stroke();
    // Blazing tail flame tip
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = dHi; ctx.beginPath(); ctx.arc(-52, -22 + tailWave, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dGlow; ctx.beginPath(); ctx.arc(-51, -22 + tailWave, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Muscular Dragon Body + Armored Scales + Segmented Underbelly!
    ctx.fillStyle = dScale; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-18, -14 + bodyBob);
    ctx.quadraticCurveTo(0, -32 + bodyBob, 16, -24 + bodyBob);
    ctx.quadraticCurveTo(18, -10 + bodyBob, 2, -9 + bodyBob);
    ctx.quadraticCurveTo(-12, -8 + bodyBob, -18, -14 + bodyBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Armored golden/ice belly plates
    ctx.fillStyle = dBelly;
    ctx.beginPath(); ctx.ellipse(2, -13 + bodyBob, 11, 4.2, -0.15, 0, Math.PI * 2); ctx.fill();

    // Razor Talons tucked underneath
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-4, -10 + bodyBob); ctx.lineTo(-8, -2 + bodyBob);
    ctx.moveTo(8, -10 + bodyBob); ctx.lineTo(12, -2 + bodyBob);
    ctx.stroke();

    // Snaking Neck + Fierce Horned Dragon Skull + Roaring Jaw!
    ctx.fillStyle = dScale; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(10, -24 + bodyBob); ctx.quadraticCurveTo(22, -32 + bodyBob, 24, -36 + bodyBob);
    ctx.lineTo(38, -28 + bodyBob); ctx.lineTo(35, -22 + bodyBob);
    ctx.lineTo(25, -23 + bodyBob); ctx.lineTo(14, -15 + bodyBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Roaring lower jaw opening on breath attack!
    ctx.fillStyle = dHi;
    ctx.beginPath();
    ctx.moveTo(22, -23 + bodyBob); ctx.lineTo(35, -20 + swing * 7 + bodyBob); ctx.lineTo(29, -17 + swing * 5 + bodyBob); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Swept-back twin golden/frost Dragon Horns!
    ctx.fillStyle = dBelly;
    ctx.beginPath(); ctx.moveTo(21, -35 + bodyBob); ctx.lineTo(10, -48 + bodyBob); ctx.lineTo(18, -32 + bodyBob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(25, -35 + bodyBob); ctx.lineTo(17, -46 + bodyBob); ctx.lineTo(24, -31 + bodyBob); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Fierce glowing draconic eye + breath charge glow
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(28, -30 + bodyBob, 2.5, 0, Math.PI * 2); ctx.fill();
    if (swing > 0.1) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = dGlow; ctx.beginPath(); ctx.arc(37, -23 + bodyBob, 7 * swing, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // MASSIVE Front Multi-Segment Wing w/ Glowing Etched Arcane Runes!
    const wTipY = -58 - flap + bodyBob;
    ctx.fillStyle = dWing; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(4, -22 + bodyBob);
    ctx.lineTo(-10, wTipY);
    ctx.lineTo(-36, -42 - flap * 0.65 + bodyBob);
    ctx.quadraticCurveTo(-24, -30 - flap * 0.35 + bodyBob, -28, -22 - flap * 0.2 + bodyBob);
    ctx.quadraticCurveTo(-14, -20 + bodyBob, -6, -15 + bodyBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Wing bone spines
    ctx.strokeStyle = dBelly; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, -22 + bodyBob); ctx.lineTo(-10, wTipY);
    ctx.moveTo(-10, wTipY); ctx.lineTo(-34, -41 - flap * 0.65 + bodyBob);
    ctx.stroke();
    // Glowing arcane wing membrane swirls!
    ctx.strokeStyle = dGlow; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-14, -34 - flap * 0.42 + bodyBob, 5.5, 0, Math.PI * 1.6);
    ctx.stroke();
  }

  // Hit flash overlay
  if (s.hitFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -28, 24, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}
