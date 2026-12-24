// v9 Summoner Creatures Module (Golem, Colossus, Kiếm Xương, Cung Xương, Cốt Binh Cảm Tử, Linh Sói, Ấu Long)
// - Enforces all 4 Summoner Balance Rules: Max 1 primary Q summon family (+25% Mana refund on swap),
//   finite lifespan + visible HP bar + killer +15 TL/+20 MP reward (0 Kill score), owner death dissolves minions,
//   2D SFH map-smart edge avoidance (yet knockback-vulnerable into abyss/lava!) & flying Drake immunity.
// - Hand-inked 2D cel-shaded art matching summoner_weapons_summons_sheet!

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
    golem:         { hp: 180, life: 16, speed: 118, halfW: 21, height: 64, scale: 1.0,  isUlt: false, flying: false, attackCd: 1.15 },
    skel_melee:    { hp: 75,  life: 14, speed: 255, halfW: 13, height: 50, scale: 1.0,  isUlt: false, flying: false, attackCd: 0.85 },
    skel_archer:   { hp: 75,  life: 14, speed: 215, halfW: 13, height: 50, scale: 1.0,  isUlt: false, flying: false, attackCd: 1.35 },
    skel_kamikaze: { hp: 55,  life: 6,  speed: 315, halfW: 13, height: 48, scale: 1.0,  isUlt: true,  flying: false, attackCd: 0.40 },
    wolf:          { hp: 125, life: 15, speed: 310, halfW: 20, height: 38, scale: 1.0,  isUlt: false, flying: false, attackCd: 0.72 },
    drake:         { hp: 150, life: 8,  speed: 245, halfW: 24, height: 42, scale: 1.0,  isUlt: true,  flying: true,  attackCd: 2.10 },
  };
  const cfg = presets[kind] || presets.golem;
  const isColossus = !!opts.isColossus;
  const maxHp = isColossus ? 260 : cfg.hp;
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
    scale: isColossus ? 1.35 : cfg.scale,
    isColossus,
    isUlt: isColossus ? true : cfg.isUlt,
    flying: cfg.flying,
    halfW: cfg.halfW,
    height: cfg.height,
    speed: cfg.speed,
    life,
    maxLife: life,
    onGround: !cfg.flying,
    attackCd: 0.45,
    baseAttackCd: cfg.attackCd,
    attackAnim: 0,
    hitFlash: 0,
    runPhase: Math.random() * 6,
    biteCount: 0,
    frenzyTimer: 0,
    pounceTimer: 0,
    pounceVx: 0,
    pounceVy: 0,
    pounceHitIds: null,
    breathCount: 0,
    hoverX: opts.hoverX || sx,
    hoverY: opts.hoverY || sy,
    jumpCd: 0,
    exploded: false,
  };
  state.summons.push(s);
  return s;
}

// Damage a summon (with Golem shield soak + Kamikaze death blast + Killer +15 TL / +20 MP counterplay reward!)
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

  // Knockback still works (lets Cleric Wave / Vanguard Hammer push summons into Abyss or Lava!)
  if (knockX) s.vx += knockX * (s.kind === 'golem' ? 0.55 : 1.0);
  if (knockY && !s.flying) { s.vy = Math.min(s.vy, knockY * 0.85); s.onGround = false; }

  if (api?.addText) api.addText(s.x, s.y - (s.height * (s.scale || 1)) - 12, `-${Math.round(rawDmg)}`, '#e2e8f0', 11.5);
  if (api?.spawnParticles) api.spawnParticles(s.x, s.y - 26, 6, s.team === 'blue' ? '#7dd3fc' : '#fb7185', 110, 3.2, 160);

  if (s.hp <= 0) {
    // Rule 2: Killing a summon grants 0 match kill score, but rewards killer +15 TL or +20 MP!
    if (attacker && attacker.team !== s.team && !attacker.downed) {
      const def = CLASSES[attacker.cls];
      const bonus = def && def.resType === 'mana' ? 20 : 15;
      attacker.res = Math.min(attacker.maxRes, attacker.res + bonus);
      if (api?.spawnParticles) api.spawnParticles(attacker.x, attacker.y - 36, 7, '#fde047', 95, 3, -60);
    }
    if (s.kind === 'skel_kamikaze' && !s.exploded) {
      detonateKamikaze(s, api);
    } else if (api?.spawnParticles) {
      api.spawnParticles(s.x, s.y - 28, 12, s.team === 'blue' ? '#38bdf8' : '#f43f5e', 150, 3.8, 120);
    }
  }
  return rawDmg;
}

function detonateKamikaze(s, api) {
  s.exploded = true;
  s.hp = 0;
  const owner = state.heroes.find(h => h.id === s.ownerId) || null;
  const col = s.team === 'blue' ? '#38bdf8' : '#f43f5e';
  api.playSfx('skel_boom');
  api.addShockwave({ x: s.x, y: s.y - 24, r: 10, maxR: 95, color: col, life: 0.28, maxLife: 0.28 });
  api.spawnParticles(s.x, s.y - 24, 16, col, 185, 4.2, 120);

  state.heroes.forEach(en => {
    if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - s.x, (en.y - 34) - (s.y - 24)) <= 98) {
      if (api.isRollingDodging(en)) { api.applyDamage(en, owner, 26); return; }
      const markMult = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
      en.antiHeal = Math.max(en.antiHeal, 3.0);
      api.applyDamage(en, owner, Math.round(26 * markMult), {
        knockX: Math.sign(en.x - s.x || 1) * 110,
        statusTag: 'GIẢM HỒI MÁU',
        color: '#fb7185',
      });
    }
  });
}

// Solid ground/platform physics for walking summons (respects 100% solid ceilings/floors + abyss/lava!)
function stepSummonPhysics(s, dt, mapId, api) {
  const map = getMap(mapId);
  const minX = map.bounds ? map.bounds.minX + 12 : 55;
  const maxX = map.bounds ? map.bounds.maxX - 12 : WORLD_W - 55;
  const hH = (s.height || 50) * (s.scale || 1);
  const hW = (s.halfW || 14) * (s.scale || 1);

  if (s.flying) {
    s.x = clamp(s.x + s.vx * dt, minX, maxX);
    s.y = clamp(s.y + s.vy * dt, 110, map.groundY - 90);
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
  else {
    s.vx = 0;
    if (s.pounceTimer > 0) s.pounceTimer = 0;
  }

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

  // 1. Update Summoner Passive: Hộ Mệnh Cộng Sinh (+12% dmg reduction if any summon within 300px!)
  for (const h of state.heroes) {
    if (h.cls === 'summoner' && !h.downed) {
      h.summonTetherActive = state.summons.some(s => s.ownerId === h.id && s.hp > 0 && Math.hypot(s.x - h.x, s.y - h.y) <= 300);
    } else {
      h.summonTetherActive = false;
    }
  }

  // 2. Pending Golem R Drops (0.55s Ground Telegraph -> Colossus Crash!)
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

  // 3. Active Necromancer R Portals (Spawn 4 Kamikaze Skeletons staggered cleanly!)
  for (let i = state.necroPortals.length - 1; i >= 0; i--) {
    const np = state.necroPortals[i];
    np.life -= dt;
    np.spawnTick -= dt;
    if (np.remaining > 0 && np.spawnTick <= 0) {
      np.spawnTick = 0.24;
      np.remaining -= 1;
      const owner = state.heroes.find(h => h.id === np.ownerId);
      if (owner && !owner.downed) {
        const off = (np.remaining - 1.5) * 28;
        spawnSummon(owner, 'skel_kamikaze', np.x + off, np.y);
        api.spawnParticles(np.x + off, np.y - 24, 8, np.team === 'blue' ? '#38bdf8' : '#f43f5e', 110, 3.2, -50);
      }
    }
    if (np.life <= 0) state.necroPortals.splice(i, 1);
  }

  // 4. Tick Every Living Summon!
  for (let i = state.summons.length - 1; i >= 0; i--) {
    const s = state.summons[i];
    s.life -= dt;
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
    if (s.attackAnim > 0) s.attackAnim = Math.max(0, s.attackAnim - dt);
    if (s.attackCd > 0) s.attackCd = Math.max(0, s.attackCd - dt);
    if (s.frenzyTimer > 0) s.frenzyTimer = Math.max(0, s.frenzyTimer - dt);
    if (s.jumpCd > 0) s.jumpCd = Math.max(0, s.jumpCd - dt);
    if (s.shieldTimer > 0) {
      s.shieldTimer = Math.max(0, s.shieldTimer - dt);
      if (s.shieldTimer <= 0) s.shield = 0;
    }

    const owner = state.heroes.find(h => h.id === s.ownerId) || null;
    if (!owner || owner.downed) s.life = Math.min(s.life, 0.5);

    if (s.life <= 0 || s.hp <= 0) {
      // Mythic Drake finale arcane burst upon expiring naturally!
      if (s.kind === 'drake' && s.hp > 0 && owner && !owner.downed) {
        const col = s.team === 'blue' ? '#38bdf8' : '#f97316';
        api.playSfx('drake_breath');
        api.addShockwave({ x: s.x, y: s.y - 16, r: 12, maxR: 120, color: col, life: 0.34, maxLife: 0.34 });
        api.spawnParticles(s.x, s.y - 16, 18, col, 180, 4.2, 60);
        state.heroes.forEach(en => {
          if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - s.x, (en.y - 34) - (s.y - 16)) <= 125) {
            const mult = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
            api.applyDamage(en, owner, Math.round(34 * mult), { color: col });
          }
        });
      }
      state.summons.splice(i, 1);
      continue;
    }

    // Pick target: ALWAYS prioritize Command-Marked enemy of owner, else nearest visible enemy (or lowest HP for Drake)!
    const enemies = state.heroes.filter(e =>
      e.team !== s.team && !e.downed && e.spawnPrepTimer <= 0 &&
      !(e.cls === 'archer' && e.stealthMode === 'invisible' && e.marked <= 0) &&
      !(e.inSmokeInvis && e.marked <= 0)
    );
    let target = enemies.find(e => e.commandMark > 0 && e.commandMarkOwnerId === s.ownerId) || null;
    if (!target && enemies.length > 0) {
      if (s.kind === 'drake') {
        const inR = enemies.filter(e => Math.hypot(e.x - s.x, e.y - s.y) <= 460);
        target = (inR.length > 0 ? inR : enemies).sort((a, b) => a.hp - b.hp)[0];
      } else {
        target = enemies.sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
      }
    }

    const spdMult = s.frenzyTimer > 0 ? 1.2 : 1.0;
    const isMarkedTarget = !!(target && target.commandMark > 0 && target.commandMarkOwnerId === s.ownerId);
    const dmgMult = isMarkedTarget ? 1.15 : 1.0;

    // --- DRAKE FLYING AI ---
    if (s.kind === 'drake') {
      const desiredX = target ? target.x + Math.sin(state.time * 2.2 + s.id) * 90 : s.hoverX + Math.sin(state.time * 1.8) * 70;
      const desiredY = target ? Math.max(150, target.y - 165) : s.hoverY;
      s.vx = clamp((desiredX - s.x) * 2.4, -s.speed * spdMult, s.speed * spdMult);
      s.vy = clamp((desiredY - s.y) * 2.4, -190, 190);
      if (target) s.facing = target.x >= s.x ? 1 : -1;
      s.runPhase += dt * 9;

      if (target && s.attackCd <= 0 && s.breathCount < 3 && Math.hypot(target.x - s.x, (target.y - 34) - s.y) <= 440) {
        s.breathCount += 1;
        s.attackCd = s.baseAttackCd / spdMult;
        s.attackAnim = 0.35;
        const ang = Math.atan2((target.y - 36) - (s.y - 14), target.x - s.x);
        const col = s.team === 'blue' ? '#38bdf8' : '#f97316';
        api.playSfx('drake_breath');
        state.projectiles.push({
          kind: 'drake_fire', team: s.team, owner, ownerId: s.ownerId,
          x: s.x + s.facing * 20, y: s.y - 16,
          vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760,
          r: 10, dmg: Math.round(30 * dmgMult), color: col, life: 1.5, blocksOnTerrain: true,
        });
      }
      stepSummonPhysics(s, dt, mapId, api);
      continue;
    }

    // --- SPIRIT WOLF POUNCE (Q2 RECAST) ---
    if (s.kind === 'wolf' && s.pounceTimer > 0) {
      s.pounceTimer = Math.max(0, s.pounceTimer - dt);
      s.vx = s.pounceVx;
      if (s.pounceTimer > 0.14) s.vy = s.pounceVy;
      state.heroes.forEach(en => {
        if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0 && s.pounceHitIds && !s.pounceHitIds.has(en.id)) {
          if (Math.hypot(en.x - s.x, (en.y - 32) - (s.y - 20)) <= 50) {
            s.pounceHitIds.add(en.id);
            const m = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
            if (!api.isRollingDodging(en)) en.slow = Math.max(en.slow, 1.2);
            api.applyDamage(en, owner, Math.round(32 * m), {
              knockX: Math.sign(s.pounceVx || 1) * 145,
              statusTag: 'LÀM CHẬM',
              color: '#5eead4',
            });
          }
        }
      });
      stepSummonPhysics(s, dt, mapId, api);
      continue;
    }

    // --- WALKING SUMMON MOVEMENT & COMBAT ---
    let desiredDir = 0;
    const dist = target ? Math.hypot(target.x - s.x, target.y - s.y) : 9999;
    const dx = target ? target.x - s.x : (owner ? owner.x - s.x : 0);
    const dy = target ? target.y - s.y : 0;

    if (s.kind === 'skel_archer') {
      if (target) {
        s.facing = dx >= 0 ? 1 : -1;
        if (dist > 310) desiredDir = Math.sign(dx);
        else if (dist < 175) desiredDir = -Math.sign(dx);
      }
    } else if (target) {
      s.facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) > (s.kind === 'golem' ? 42 : 32)) desiredDir = Math.sign(dx);
    } else if (owner && Math.abs(owner.x - s.x) > 85) {
      desiredDir = Math.sign(owner.x - s.x);
      s.facing = desiredDir;
    }

    // Rule 4: Smart Edge Avoidance for walking summons (never walk off abyss/lava blindly!)
    if (s.onGround && desiredDir !== 0) {
      const probeX = s.x + desiredDir * 38;
      if (!hasSolidFloorAhead(probeX, s.y, mapId)) {
        if ((s.kind === 'wolf' || s.kind === 'skel_kamikaze') && target && Math.sign(dx) === desiredDir && s.jumpCd <= 0 && dist < 340) {
          s.vy = -640;
          s.onGround = false;
          s.jumpCd = 1.2;
        } else {
          desiredDir = 0;
        }
      }
    }

    // Agile Wolf hops onto higher platforms to chase!
    if (s.kind === 'wolf' && s.onGround && s.jumpCd <= 0 && target && dy < -70 && Math.abs(dx) < 230) {
      s.vy = -685;
      s.onGround = false;
      s.jumpCd = 1.3;
    }

    const moveV = desiredDir * s.speed * spdMult;
    s.vx += (moveV - s.vx) * Math.min(1, dt * 11);
    if (Math.abs(s.vx) > 20 && s.onGround) s.runPhase += dt * (Math.abs(s.vx) * 0.05);

    stepSummonPhysics(s, dt, mapId, api);
    if (s.hp <= 0) { state.summons.splice(i, 1); continue; }

    // --- SUMMON ATTACKS ---
    if (!target) continue;

    if (s.kind === 'skel_kamikaze') {
      if (Math.hypot(target.x - s.x, (target.y - 30) - (s.y - 24)) <= 46) {
        detonateKamikaze(s, api);
        state.summons.splice(i, 1);
      }
      continue;
    }

    if (s.attackCd > 0) continue;

    if (s.kind === 'golem' && dist <= 72 * s.scale) {
      s.attackCd = s.baseAttackCd;
      s.attackAnim = 0.36;
      const slamX = s.x + s.facing * 26 * s.scale;
      api.playSfx('hammer');
      api.addShockwave({ x: slamX, y: s.y - 8, r: 10, maxR: 72 * s.scale, color: s.team === 'blue' ? '#38bdf8' : '#f97316', life: 0.24, maxLife: 0.24 });
      state.heroes.forEach(en => {
        if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - slamX, en.y - s.y) <= 78 * s.scale) {
          const m = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
          api.applyDamage(en, owner, Math.round((s.isColossus ? 34 : 24) * m), {
            knockX: (en.x >= s.x ? 1 : -1) * 145,
            color: s.team === 'blue' ? '#7dd3fc' : '#fb923c',
          });
        }
      });
    } else if (s.kind === 'skel_melee' && dist <= 58) {
      s.attackCd = s.baseAttackCd;
      s.attackAnim = 0.26;
      api.playSfx('sword');
      api.applyDamage(target, owner, Math.round(18 * dmgMult), { knockX: s.facing * 65, color: '#cbd5e1' });
    } else if (s.kind === 'skel_archer' && dist <= 430 && !hitTerrainSegment(s.x, s.y - 34, target.x, target.y - 36, mapId, true)) {
      s.attackCd = s.baseAttackCd;
      s.attackAnim = 0.26;
      const ang = Math.atan2((target.y - 36) - (s.y - 34), target.x - s.x);
      api.playSfx('arrow');
      state.projectiles.push({
        kind: 'bone_arrow', team: s.team, owner, ownerId: s.ownerId,
        x: s.x + s.facing * 16, y: s.y - 34,
        vx: Math.cos(ang) * 640, vy: Math.sin(ang) * 640,
        gravity: 55, r: 5, dmg: Math.round(15 * dmgMult),
        color: s.team === 'blue' ? '#7dd3fc' : '#c084fc', life: 1.5, blocksOnTerrain: true,
      });
    } else if (s.kind === 'wolf' && dist <= 58) {
      s.attackCd = s.baseAttackCd / spdMult;
      s.attackAnim = 0.24;
      s.biteCount = (s.biteCount + 1) % 3;
      api.playSfx('wolf_bite');
      if (s.biteCount === 0 && !api.isRollingDodging(target)) {
        target.bleed = 2.0;
        target.bleedTick = 0.6;
        target.bleedSource = owner;
      }
      api.applyDamage(target, owner, Math.round(20 * dmgMult), {
        knockX: s.facing * 75,
        color: s.team === 'blue' ? '#5eead4' : '#fb7185',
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
// HAND-INKED 2D CEL-SHADED SUMMON RENDERER (Matches summoner_weapons_summons_sheet!)
// =========================================================================
export function drawSummon2D(ctx, s, time, glows) {
  const isBlue = s.team === 'blue';
  const runeCol = isBlue ? '#38bdf8' : '#f97316';
  const glowSpr = isBlue ? glows.cyan : glows.orange;
  const sc = s.scale || 1;
  const swing = s.attackAnim > 0 ? Math.sin((s.attackAnim / 0.35) * Math.PI) : 0;
  const fade = Math.min(1, s.life * 2.2);

  ctx.save();
  ctx.globalAlpha = fade;

  // Contact shadow (except flying Drake gets small faint ground shadow directly below)
  if (!s.flying) {
    ctx.fillStyle = 'rgba(9,13,22,0.44)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 1, (s.halfW || 16) * sc * 1.15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(s.x, s.y);
  ctx.scale(s.facing * sc, sc);

  if (s.kind === 'golem') {
    const bob = Math.abs(Math.sin(s.runPhase || 0)) * 3;
    const rockMain = isBlue ? '#94a3b8' : '#44403c';
    const rockDark = isBlue ? '#64748b' : '#292524';
    // Orbiting floating stones around shoulders!
    for (let k = 0; k < 2; k++) {
      const a = time * 3.5 + k * Math.PI;
      const ox = Math.cos(a) * 28, oy = -48 + Math.sin(a) * 7 - bob;
      ctx.fillStyle = rockMain; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(ox - 5, oy - 4, 10, 8, 2); ctx.fill(); ctx.stroke();
    }
    // Chunky stone legs
    ctx.fillStyle = rockDark; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-14, -18, 11, 18, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(4, -18, 11, 18, 3); ctx.fill(); ctx.stroke();
    // Broad stone torso + glowing chest rune!
    ctx.fillStyle = rockMain;
    ctx.beginPath(); ctx.roundRect(-19, -50 - bob, 38, 34, 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = runeCol; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-4, -42 - bob); ctx.lineTo(5, -35 - bob); ctx.lineTo(-2, -26 - bob); ctx.stroke();
    // Blocky stone head + glowing eyes
    ctx.fillStyle = rockMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-10, -64 - bob, 20, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = runeCol;
    ctx.fillRect(1, -58 - bob, 4, 2.8); ctx.fillRect(6.5, -58 - bob, 3, 2.8);
    // Heavy rune fist punching forward!
    ctx.save();
    ctx.translate(14, -38 - bob);
    ctx.rotate(swing * 1.1);
    ctx.fillStyle = rockMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-4, -4, 17, 22, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = runeCol; ctx.fillRect(2, 6, 7, 4);
    ctx.restore();
    // Q2 Recast Stone Armor Shield Dome!
    if (s.shield > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, -34, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  } else if (s.kind === 'skel_melee' || s.kind === 'skel_archer' || s.kind === 'skel_kamikaze') {
    const stride = Math.sin(s.runPhase || 0) * 8;
    const eyeCol = s.kind === 'skel_kamikaze' ? '#fde047' : (isBlue ? '#38bdf8' : '#f43f5e');
    // Unstable fiery aura for Kamikaze!
    if (s.kind === 'skel_kamikaze' && glowSpr) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.65;
      ctx.drawImage(glowSpr, -32, -56, 64, 64);
      ctx.restore();
    }
    // Bone legs
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3, -18); ctx.lineTo(-4 - stride, -2); ctx.moveTo(3, -18); ctx.lineTo(4 + stride, -2); ctx.stroke();
    ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-3, -18); ctx.lineTo(-4 - stride, -2); ctx.moveTo(3, -18); ctx.lineTo(4 + stride, -2); ctx.stroke();
    // Ribcage / rusted armor / ragged cloak
    ctx.fillStyle = s.kind === 'skel_archer' ? (isBlue ? '#334155' : '#3b1526') : '#57534e';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(-9, -36, 18, 20, 4); ctx.fill(); ctx.stroke();
    // Crisp Inked Skull
    ctx.fillStyle = '#f5f5f4'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -43, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (s.kind === 'skel_archer') {
      // Dark hood over skull
      ctx.fillStyle = isBlue ? '#1e293b' : '#4c1d95';
      ctx.beginPath(); ctx.arc(-2, -44, 10.5, Math.PI * 0.65, Math.PI * 1.9); ctx.fill(); ctx.stroke();
    }
    // Glowing eye sockets
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(3.5, -43, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeCol;
    ctx.beginPath(); ctx.arc(4, -43, 1.6, 0, Math.PI * 2); ctx.fill();

    if (s.kind === 'skel_melee') {
      ctx.save(); ctx.translate(6, -30); ctx.rotate(-0.5 + swing * 1.8);
      ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(24, -4); ctx.lineTo(28, 0); ctx.lineTo(20, 3); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (s.kind === 'skel_archer') {
      ctx.strokeStyle = '#e7dec8'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(10, -42); ctx.quadraticCurveTo(20, -30, 10, -18); ctx.stroke();
      ctx.strokeStyle = eyeCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(6, -30); ctx.lineTo(24, -30); ctx.stroke();
    }
  } else if (s.kind === 'wolf') {
    // Sleek Glowing Spectral Spirit Wolf!
    const gallop = Math.sin(s.runPhase || 0) * 10;
    const wMain = isBlue ? '#38bdf8' : '#fb7185';
    const wCore = isBlue ? '#e0f2fe' : '#fecdd3';
    if (glowSpr) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55;
      ctx.drawImage(glowSpr, -36, -48, 72, 58); ctx.restore();
    }
    // Flowing translucent spectral tail
    ctx.fillStyle = wMain; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-16, -20); ctx.quadraticCurveTo(-30, -28 + Math.sin(time * 12) * 4, -34, -14); ctx.quadraticCurveTo(-24, -10, -14, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Galloping paws
    ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-14 - gallop, -2); ctx.moveTo(10, -14); ctx.lineTo(14 + gallop, -2); ctx.stroke();
    ctx.strokeStyle = wMain; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-14 - gallop, -2); ctx.moveTo(10, -14); ctx.lineTo(14 + gallop, -2); ctx.stroke();
    // Lean wolf torso + fierce wolf head + pointed ears!
    ctx.fillStyle = wMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, -19, 18, 10, -0.06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = wCore; ctx.beginPath(); ctx.ellipse(3, -20, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Head + snout + ears
    ctx.fillStyle = wMain;
    ctx.beginPath();
    ctx.moveTo(10, -26); ctx.lineTo(13, -36); ctx.lineTo(19, -28);
    ctx.lineTo(29, -22 + swing * 4); ctx.lineTo(25, -16); ctx.lineTo(11, -15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(19, -24, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === 'drake') {
    // Winged Mythic Drake hovering in mid-air with flapping rune-etched wings!
    const flap = Math.sin(time * 14 + s.id) * 18;
    const dMain = isBlue ? '#0284c7' : '#ea580c';
    const dWing = isBlue ? '#7dd3fc' : '#fbbf24';
    if (glowSpr) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6;
      ctx.drawImage(glowSpr, -46, -54, 92, 82); ctx.restore();
    }
    // Back wing
    ctx.fillStyle = dWing; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-2, -22); ctx.lineTo(-24, -42 + flap); ctx.lineTo(-6, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Tail w/ glowing flame tip
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -14); ctx.quadraticCurveTo(-28, -6, -34, -18); ctx.stroke();
    ctx.strokeStyle = dMain; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-12, -14); ctx.quadraticCurveTo(-28, -6, -34, -18); ctx.stroke();
    ctx.fillStyle = dWing; ctx.beginPath(); ctx.arc(-35, -19, 4.5, 0, Math.PI * 2); ctx.fill();
    // Dragon body + horned head
    ctx.fillStyle = dMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, -18, 16, 10, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -24); ctx.lineTo(14, -34); ctx.lineTo(19, -26);
    ctx.lineTo(29, -20); ctx.lineTo(24, -14); ctx.lineTo(12, -14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(20, -22, 2.4, 0, Math.PI * 2); ctx.fill();
    // Front rune-etched wing!
    ctx.fillStyle = dWing; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(2, -20); ctx.lineTo(-18, -46 - flap); ctx.lineTo(-28, -28 - flap * 0.5); ctx.lineTo(-4, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Hit flash overlay
  if (s.hitFlash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -26, 20, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}
