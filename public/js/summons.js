// v14 Summoner Creatures Module — Authentic Multi-Frame GIF Animations & Frame-Synced Skill VFX!
// - Regular Q Golem (golem Q.png), Colossus R Golem (58-frame Golem .gif w/ smash arc & erupting stone wave)
// - Articulated bone guards share their attack timing with the damage simulation.
// - Team-Specific Summoner R Dragons: Blue Team -> 20-frame Sky Dragon (Blue), Red Team -> 9-frame Drake (Red)!
// - Command Mark (4.0s): ALL summons enter Spectral Flight & fly straight THROUGH walls/floors/roofs directly to the marked enemy!

import { profile, WORLD_W, GRAVITY, INK, CLASSES } from './constants.js';
import { getMap, getPlatformYAt } from './maps.js';
import { state } from './state.js';
import { clamp, getPlatformBottomY, hitTerrainSegment, findSupportYBelow } from './physics.js';
import { getVfx, getCreatureSheet, drawSheetFrame, CREATURE_SHEET_DEFAULTS } from './assets2d.js';
import { BOW_X, BOW_Y, drawBoneGuard } from './boneGuard.js';

let nextSummonId = 1;

function getClipMeta(family, clipName) {
  const def = CREATURE_SHEET_DEFAULTS[family];
  if (!def || !def.clips) return null;
  return def.clips[clipName] || def.clips.idle || def.clips.fly || null;
}

// Exact dorsal-spine riding platform of Summoner's Winged Dragon (1:1 synced with Blue sky_dragon & Red drake_red!)
export function getSummonDragonRideDeck(s) {
  if (!s || s.kind !== 'drake' || s.hp <= 0 || s.dying || s.descending || s.ascending) return null;
  const sc = s.scale || 1.16;
  const halfW = s.team === 'blue' ? 66 * sc : 54 * sc;
  return {
    id: `summon_${s.id}`,
    x: s.x,
    prevX: s.prevX !== undefined ? s.prevX : s.x,
    topY: s.y - 58 * sc,
    prevTopY: (s.prevY !== undefined ? s.prevY : s.y) - 58 * sc,
    halfW,
  };
}

// Shared pixel-calibrated roaring-mouth local coordinates (1:1 synced with HD 246x310 sky_dragon_blue_sheet & drake_red_sheet!)
function getSummonDragonMouthLocal(isBlue) {
  return isBlue ? { x: 94, y: -40.5 } : { x: 66, y: -23.5 };
}

// Exact roaring-mouth world position synced 1:1 with Blue sky_dragon_blue_sheet & Red drake_red_sheet!
export function getSummonDragonMouth(s, time = state.time) {
  const sc = s.scale || 1.16;
  const isBlue = s.team === 'blue';
  const flapSpeed = (s.ascending || s.descending) ? 14.0 : 10.5;
  const bob = Math.cos(time * flapSpeed + s.id) * 2.0;
  const m = getSummonDragonMouthLocal(isBlue);
  return {
    x: s.x + s.facing * m.x * sc,
    y: s.y + (m.y + bob) * sc,
  };
}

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
    if (s.ownerId === owner.id && !s.isUlt && !s.dying) {
      if (keepFamilyKinds.length > 0 && !keepFamilyKinds.includes(s.kind)) swappedOtherFamily = true;
      if (beginSummonDeath(s, api, true)) continue;
      if (api?.spawnParticles) api.spawnParticles(s.x, s.y - 26, 8, s.team === 'blue' ? '#38bdf8' : '#f43f5e', 110, 3.2, -50);
      state.summons.splice(i, 1);
    }
  }
  if (swappedOtherFamily && refundManaCost > 0) {
    const refund = Math.round(refundManaCost * 0.25);
    owner.res = Math.min(owner.maxRes, owner.res + refund);
  }
}

// Rule 3: Owner death -> all summons dissolve within 0.5s (triggering GIF death collapse!)
export function dissolveOwnerAllSummons(ownerId) {
  for (const s of state.summons) {
    if (s.ownerId === ownerId && !s.dying) {
      s.life = Math.min(s.life, 0.35);
    }
  }
}

function beginSummonDeath(s, api = null, isExpiry = false) {
  if (s.dying) return true;
  if (s.kind === 'golem' && !s.isColossus) {
    s.dying = true;
    s.hp = 0;
    s.shield = 0;
    s.vx *= 0.25;
    s.isCommandFlying = false;
    s.attackPending = false;
    s.animState = 'death';
    s.animTime = 0;
    s.deathTimer = 0.88;
    if (api?.spawnParticles) {
      api.spawnParticles(s.x, s.y - 24, 12, s.team === 'blue' ? '#93c5fd' : '#fca5a5', 130, 3.4, 160);
    }
    return true;
  }
  const family = s.kind === 'skel_melee' ? 'skel_melee'
    : (s.kind === 'skel_archer' ? 'skel_archer'
    : (s.kind === 'golem' ? 'golem_colossus' : null));
  if (!family) return false;
  const clip = getClipMeta(family, 'death');
  const fps = clip ? (clip.fps || 12) : 12;
  // On duration expiry for Golem, skip frame 0 white hit-flash so it crumbles directly into stones!
  const skipFlash = (isExpiry && family === 'golem_colossus') ? (1 / fps) : 0;
  s.dying = true;
  s.hp = 0;
  s.shield = 0;
  s.vx *= 0.25;
  s.isCommandFlying = false;
  s.attackPending = false;
  s.animState = 'death';
  s.animTime = skipFlash;
  const remainDur = clip ? Math.max(0.35, clip.count / fps - skipFlash) : 0.72;
  s.deathTimer = remainDur + 0.26;
  if (api?.spawnParticles) {
    const pCol = s.kind === 'golem'
      ? (s.team === 'blue' ? '#93c5fd' : '#fca5a5')
      : (s.team === 'blue' ? '#cbd5e1' : '#fecdd3');
    api.spawnParticles(s.x, s.y - 26, s.kind === 'golem' ? 14 : 10, pCol, 135, 3.6, 150);
  }
  return true;
}

export function spawnSummon(owner, kind, x, y, opts = {}) {
  const map = getMap(state.activeMapId);
  const minX = map.bounds ? map.bounds.minX + 16 : 60;
  const maxX = map.bounds ? map.bounds.maxX - 16 : WORLD_W - 60;
  const sx = clamp(x, minX, maxX);
  const sy = opts.descending ? -110 : (opts.flying ? clamp(y, 130, map.groundY - 120) : findSupportYBelow(sx, y - 16, state.activeMapId));

  const isBlue = owner.team === 'blue';
  const presets = {
    golem:       { hp: 185, life: 16,   speed: 122, halfW: 22, height: 56, scale: 0.86, isUlt: false, flying: false, attackCd: 1.25 },
    skel_melee:  { hp: 80,  life: 14,   speed: 265, halfW: 16, height: 64, scale: 1.0,  isUlt: false, flying: false, attackCd: 1.05 },
    skel_archer: { hp: 80,  life: 14,   speed: 220, halfW: 16, height: 64, scale: 1.0,  isUlt: false, flying: false, attackCd: 1.45 },
    drake:       { hp: 190, life: 12.0, speed: 275, halfW: isBlue ? 56 : 48, height: 74, scale: isBlue ? 1.15 : 1.18, isUlt: true, flying: true, attackCd: 1.40 },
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
    scale: (isColossus ? 1.32 : cfg.scale) * profile.pet,
    isColossus,
    isUlt: isColossus ? true : cfg.isUlt,
    flying: cfg.flying,
    isCommandFlying: false,
    halfW: cfg.halfW,
    height: cfg.height,
    speed: cfg.speed,
    life,
    maxLife: life,
    onGround: !cfg.flying,
    attackCd: kind === 'drake' ? (opts.descending ? 0.22 : 0.55) : 0.42,
    baseAttackCd: cfg.attackCd,
    attackAnim: 0,
    attackDuration: 0.45,
    attackPending: false,
    attackTargetId: null,
    attackDmgMult: 1.0,
    attackMarked: false,
    animState: cfg.flying ? 'fly' : 'idle',
    animTime: Math.random() * 0.6,
    dying: false,
    deathTimer: 0,
    hitFlash: 0,
    hitAnimTimer: 0,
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
  if (!s || s.hp <= 0 || s.dying) return 0;
  let dmg = Math.max(1, Math.round(rawDmg));

  if (s.shield > 0) {
    const soaked = Math.min(s.shield, dmg);
    s.shield -= soaked;
    dmg -= soaked;
  }
  s.hp = Math.max(0, s.hp - dmg);
  s.hitFlash = 0.16;
  if (s.animState !== 'attack' && !s.flying) {
    s.hitAnimTimer = 0.32;
    s.animState = 'hit';
    s.animTime = 0;
  }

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
      api.spawnParticles(s.x, s.y - 28, 12, s.team === 'blue' ? '#38bdf8' : '#f43f5e', 150, 3.8, 120);
    }
    beginSummonDeath(s, api, false);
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
      const reach = p.continuous ? 0 : hW * 0.55;
      if (s.x + reach < p.x1 || s.x - reach > p.x2) continue;
      const prevSurf = getPlatformYAt(p, clamp(prevX, p.x1, p.x2));
      const nextSurf = getPlatformYAt(p, clamp(s.x, p.x1, p.x2));
      const followDeck = p.continuous && Math.abs(prevY - prevSurf) < 1 && s.vy < 260;
      if (prevY <= prevSurf + 26 && (s.y >= nextSurf - 2 || followDeck) && nextSurf < bestY) bestY = nextSurf;
    }
    if (bestY < Infinity) { s.y = bestY; s.vy = 0; s.onGround = true; }
  }

  // Environmental Abyss / Lava Death (if knocked off by enemy!)
  if (map.hasBottomVoid && s.y >= map.groundY) {
    s.hp = 0; s.dying = false;
    api.spawnParticles(s.x, map.groundY - 12, 12, '#6366f1', 150, 3.8, -80);
    return;
  }
  if (map.lavaPit && s.x > map.lavaPit.x1 + 8 && s.x < map.lavaPit.x2 - 8 && s.y >= map.lavaPit.deathY) {
    s.hp = 0; s.dying = false;
    api.spawnParticles(s.x, map.lavaPit.deathY - 12, 14, '#f97316', 170, 4.0, -120);
    return;
  }
  if (!map.hasBottomVoid && s.y >= map.groundY) {
    s.y = map.groundY; s.vy = 0; s.onGround = true;
  }
}

// Execute frame-exact attack impact synced to each creature's GIF impact frame!
function fireSummonAttackImpact(s, owner, target, api) {
  const dmgMult = s.attackDmgMult || 1.0;
  const col = s.team === 'blue' ? '#38bdf8' : '#f97316';

  if (s.kind === 'golem') {
    const sc = s.scale || 1.05;
    if (s.isColossus) {
      // Syncs directly to Golem .gif F66 smash arc -> F67..F72 erupting stone spike wave ahead!
      api.playSfx('golem_slam');
      if (state.myHero && Math.abs(state.myHero.x - s.x) < 520) state.screenShake = Math.max(state.screenShake, 5);
      api.addShockwave({ x: s.x + s.facing * 60 * sc, y: s.y - 6, r: 12, maxR: 118 * sc, flat: true, color: col, life: 0.28, maxLife: 0.28 });
      api.spawnParticles(s.x + s.facing * 64 * sc, s.y - 10, 12, col, 165, 3.8, 220);
      state.heroes.forEach(en => {
        if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0) {
          const dxFront = (en.x - s.x) * s.facing;
          if (dxFront >= -24 && dxFront <= 158 * sc && Math.abs(en.y - s.y) <= 78 * sc) {
            const m = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
            api.applyDamage(en, owner, Math.round(34 * m), {
              knockX: s.facing * 165,
              knockY: -120,
              color: s.team === 'blue' ? '#7dd3fc' : '#fb923c',
            });
          }
        }
      });
    } else {
      const slamX = s.x + s.facing * 30 * sc;
      api.playSfx('hammer');
      api.addShockwave({ x: slamX, y: s.y - 8, r: 10, maxR: 78 * sc, flat: true, color: col, life: 0.24, maxLife: 0.24 });
      api.spawnParticles(slamX, s.y - 10, 8, col, 125, 3.4, 200);
      state.heroes.forEach(en => {
        if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - slamX, en.y - s.y) <= 84 * sc) {
          const m = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
          api.applyDamage(en, owner, Math.round(24 * m), {
            knockX: (en.x >= s.x ? 1 : -1) * 145,
            color: s.team === 'blue' ? '#7dd3fc' : '#fb923c',
          });
        }
      });
    }
  } else if (s.kind === 'skel_melee') {
    const slashX = s.x + s.facing * 36;
    api.playSfx('sword');
    api.spawnParticles(slashX, s.y - 32, 7, s.team === 'blue' ? '#7dd3fc' : '#fb7185', 135, 3.0, 40);
    let hitAny = false;
    state.heroes.forEach(en => {
      if (en.team !== s.team && !en.downed && en.spawnPrepTimer <= 0 && Math.hypot(en.x - slashX, (en.y - 30) - (s.y - 30)) <= 62) {
        hitAny = true;
        const m = (en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId) ? 1.15 : 1.0;
        api.applyDamage(en, owner, Math.round(18 * m), { knockX: s.facing * 75, color: '#cbd5e1' });
      }
    });
    if (!hitAny && target && !target.downed && Math.hypot(target.x - s.x, target.y - s.y) <= 88) {
      api.applyDamage(target, owner, Math.round(18 * dmgMult), { knockX: s.facing * 75, color: '#cbd5e1' });
    }
  } else if (s.kind === 'skel_archer') {
    const bowX = s.x + s.facing * BOW_X;
    const bowY = s.y - BOW_Y;
    const tgt = (target && !target.downed) ? target : null;
    const ang = tgt
      ? Math.atan2((tgt.y - 36 * profile.scale) - bowY, tgt.x - bowX)
      : (s.facing > 0 ? 0 : Math.PI);
    api.playSfx('arrow');
    api.spawnParticles(bowX, bowY, 4, s.team === 'blue' ? '#7dd3fc' : '#fb7185', 90, 2.4, 10);
    state.projectiles.push({
      kind: 'bone_arrow', team: s.team, owner, ownerId: s.ownerId,
      x: bowX, y: bowY,
      vx: Math.cos(ang) * 720, vy: Math.sin(ang) * 720,
      gravity: 42, r: 5, dmg: Math.round(15 * dmgMult),
      color: s.team === 'blue' ? '#7dd3fc' : '#fb7185', life: 1.5, blocksOnTerrain: !s.attackMarked,
    });
  }
}

export function updateSummons(dt, api) {
  const mapId = state.activeMapId;

  // 1. Summoner Passive: Hộ Mệnh Cộng Sinh (-12% dmg taken if any living summon within 300px!)
  for (const h of state.heroes) {
    if (h.cls === 'summoner' && !h.downed) {
      h.summonTetherActive = state.summons.some(s => s.ownerId === h.id && s.hp > 0 && !s.dying && Math.hypot(s.x - h.x, s.y - h.y) <= 300);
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

  // 3. Tick Every Living (or Playing-Death-Animation) Summon!
  for (let i = state.summons.length - 1; i >= 0; i--) {
    const s = state.summons[i];
    s.prevX = s.x;
    s.prevY = s.y;

    // Handle real GIF death collapse animation (Golem crumble / Skeleton bone scatter!)
    if (s.dying) {
      s.deathTimer -= dt;
      s.animTime += dt;
      s.vx *= 0.84;
      stepSummonPhysics(s, dt, mapId, api);
      if (s.deathTimer <= 0) state.summons.splice(i, 1);
      continue;
    }

    s.life -= dt;
    s.animTime = (s.animTime || 0) + dt;
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
    if (s.hitAnimTimer > 0) s.hitAnimTimer = Math.max(0, s.hitAnimTimer - dt);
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
      const isExpiry = s.hp > 0 && s.life <= 0;
      if (beginSummonDeath(s, api, isExpiry)) {
        continue;
      }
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

    // --- v14 TEAM-SPECIFIC ELEMENTAL WINGED DRAGON (Blue: 20f Sky Dragon Blue, Red: 9f Drake Red!) ---
    if (s.kind === 'drake') {
      // Lock strictly onto ONE target (prioritize owner's Ấn Chỉ Huy, else keep locked target if alive, else nearest)
      if (!isMarkedTarget) {
        const locked = s.dragonTargetId ? enemies.find(e => e.id === s.dragonTargetId) : null;
        if (locked) target = locked;
      }
      if (target) s.dragonTargetId = target.id;
      s.animState = 'fly';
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
      const mouth = getSummonDragonMouth(s, state.time);

      // Active Phase 2: Continuous 2.0s Escalating Wall-Piercing Ice Breath pouring straight from the Dragon's mouth!
      if (s.iceBreathTimer > 0) {
        s.iceBreathTimer = Math.max(0, s.iceBreathTimer - dt);
        s.iceBreathElapsed = (s.iceBreathElapsed || 0) + dt;
        s.attackAnim = 0.28;
        s.runPhase += dt * 7.5;

        const holdX = target ? (target.x - Math.sign(target.x - s.x || s.facing) * 145) : s.x;
        const holdY = target ? Math.max(145, target.y - 120) : s.hoverY;
        s.vx = clamp((holdX - s.x) * 2.4, -220, 220);
        s.vy = clamp((holdY - s.y) * 2.4, -190, 190);
        if (target) {
          const prevFacing = s.facing;
          if (Math.abs(target.x - s.x) > 26) s.facing = target.x >= s.x ? 1 : -1;
          const curMouth = getSummonDragonMouth(s, state.time);
          const rawAng = Math.atan2((target.y - 34 * profile.scale) - curMouth.y, target.x - curMouth.x);
          // Clamp aim cleanly inside the dragon's forward hemisphere (±1.12 rad of facing) so breath NEVER sweeps backward through its own neck!
          const fwdAng = s.facing > 0 ? 0 : Math.PI;
          let rel = rawAng - fwdAng;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          const clampedAng = fwdAng + clamp(rel, -1.12, 1.12);
          if (s.facing !== prevFacing) {
            s.iceBreathAngle = clampedAng;
          } else {
            let diff = clampedAng - s.iceBreathAngle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            s.iceBreathAngle += diff * Math.min(1, dt * 14);
          }
        }

        if (Math.random() < 0.85) {
          const spread = (Math.random() - 0.5) * 0.54;
          const bAng = s.iceBreathAngle + spread;
          const spd = 340 + Math.random() * 300;
          if (state.particles.length < 155) {
            const rnd = Math.random();
            state.particles.push({
              x: mouth.x + Math.cos(s.iceBreathAngle) * (10 + Math.random() * 28),
              y: mouth.y + Math.sin(s.iceBreathAngle) * (10 + Math.random() * 28),
              vx: Math.cos(bAng) * spd, vy: Math.sin(bAng) * spd,
              size: 2.6 + Math.random() * 3.4,
              color: rnd < 0.34 ? '#e0fcff' : (rnd < 0.72 ? '#22d3ee' : '#2563eb'),
              gravity: -18, life: 0.36 + Math.random() * 0.16, maxLife: 0.52,
            });
          }
        }

        s.iceBreathTick -= dt;
        if (s.iceBreathTick <= 0) {
          s.iceBreathTick = 0.33;
          if (!s.iceBreathFrozenIds) s.iceBreathFrozenIds = new Set();
          const curMouth = getSummonDragonMouth(s, state.time);
          const coneLen = 510;
          const coneHalf = 0.56;
          const prog = clamp((s.iceBreathElapsed || 0) / 2.0, 0, 1);
          const tickDmg = Math.round((8 + prog * 15) * dmgMult);

          // Strictly single-target Ice Breath: prioritize marked/locked enemy in cone, else single closest enemy!
          const inCone = state.heroes.filter(en => {
            if (en.team === s.team || en.downed || en.spawnPrepTimer > 0) return false;
            const dxE = en.x - curMouth.x, dyE = (en.y - 34 * profile.scale) - curMouth.y;
            if (Math.hypot(dxE, dyE) > coneLen) return false;
            const closeBubble = Math.hypot(en.x - s.x, (en.y - 34 * profile.scale) - (s.y - 24)) <= 105;
            if (!closeBubble) {
              let aDiff = Math.atan2(dyE, dxE) - s.iceBreathAngle;
              while (aDiff > Math.PI) aDiff -= Math.PI * 2;
              while (aDiff < -Math.PI) aDiff += Math.PI * 2;
              if (Math.abs(aDiff) > coneHalf) return false;
            }
            return true;
          });
          const breathTarget = inCone.find(en => en.commandMark > 0 && en.commandMarkOwnerId === s.ownerId)
            || inCone.find(en => s.dragonTargetId && en.id === s.dragonTargetId)
            || inCone.sort((a, b) => Math.hypot(a.x - curMouth.x, a.y - curMouth.y) - Math.hypot(b.x - curMouth.x, b.y - curMouth.y))[0];
          if (breathTarget) {
            if (api.isRollingDodging(breathTarget)) {
              api.applyDamage(breathTarget, owner, tickDmg);
            } else {
              breathTarget.slow = Math.max(breathTarget.slow, 2.2);
              const firstHit = !s.iceBreathFrozenIds.has(breathTarget.id);
              if (firstHit) {
                s.iceBreathFrozenIds.add(breathTarget.id);
                breathTarget.freeze = Math.max(breathTarget.freeze, 1.35);
                api.playSfx('freeze');
                api.spawnParticles(breathTarget.x, breathTarget.y - 34 * profile.scale, 14, '#bae6fd', 140, 4.0, 50);
              }
              api.applyDamage(breathTarget, owner, tickDmg, {
                pierceShield: true,
                statusTag: firstHit ? 'ĐÓNG BĂNG' : '',
                color: prog > 0.55 ? '#38bdf8' : '#7dd3fc',
              });
            }
          } else {
            // Only hit at most 1 enemy summon when no enemy hero is inside the breath cone
            const sm = state.summons.find(sm2 => {
              if (sm2.team === s.team || sm2.hp <= 0 || sm2.dying) return false;
              const dxS = sm2.x - curMouth.x, dyS = (sm2.y - 26) - curMouth.y;
              if (Math.hypot(dxS, dyS) > coneLen) return false;
              let aDiff = Math.atan2(dyS, dxS) - s.iceBreathAngle;
              while (aDiff > Math.PI) aDiff -= Math.PI * 2;
              while (aDiff < -Math.PI) aDiff += Math.PI * 2;
              return Math.abs(aDiff) <= coneHalf;
            });
            if (sm) damageSummon(sm, owner, tickDmg + 4, api);
          }
        }

        if (s.iceBreathTimer <= 0) s.attackCd = 0.65;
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

      const curMouth = getSummonDragonMouth(s, state.time);

      if (s.breathCount === 2 && s.attackCd <= 0) {
        s.breathCount = 3;
        s.lastElement = 3;
        s.ascending = true;
        s.ascendTimer = 0;
        const stormCenter = clamp(target ? target.x : s.x, 180, WORLD_W - 180);
        const stormSpan = 260;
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
            cloudW: 290,
            groupId: gid,
            delay: 0.18 + b * 0.17,
            warnDuration: 0.20,
            flashLife: 0,
            struck: false,
            dmg: Math.round(48 * dmgMult),
            chainDmg: Math.round(24 * dmgMult),
            hitRadius: 68,
            isDragonSingle: true,
            singleTargetId: target ? target.id : null,
          });
        }
      } else if (target && s.attackCd <= 0) {
        const distToTgt = Math.hypot(target.x - curMouth.x, (target.y - 34 * profile.scale) - curMouth.y);
        if (s.breathCount === 0 && distToTgt <= 580) {
          s.breathCount = 1;
          s.lastElement = 1;
          s.attackCd = 1.45 / spdMult;
          s.attackAnim = 0.44;
          const ang = Math.atan2((target.y - 36 * profile.scale) - curMouth.y, target.x - curMouth.x);
          api.playSfx('fireball');
          api.playSfx('drake_breath');
          api.spawnParticles(curMouth.x, curMouth.y, 12, '#fde047', 140, 3.8, -20);
          state.projectiles.push({
            kind: 'drake_meteor', team: s.team, owner, ownerId: s.ownerId,
            targetId: target.id,
            x: curMouth.x, y: curMouth.y,
            startX: curMouth.x, startY: curMouth.y, maxDist: 780,
            vx: Math.cos(ang) * 800, vy: Math.sin(ang) * 800,
            r: 16, dmg: Math.round(40 * dmgMult), color: '#f97316',
            life: 2.0, blocksOnTerrain: false,
          });
        } else if (s.breathCount === 1 && distToTgt <= 470) {
          s.breathCount = 2;
          s.lastElement = 2;
          s.iceBreathTimer = 2.0;
          s.iceBreathElapsed = 0;
          s.iceBreathTick = 0.04;
          s.iceBreathFrozenIds = new Set();
          s.iceBreathAngle = Math.atan2((target.y - 34 * profile.scale) - curMouth.y, target.x - curMouth.x);
          api.playSfx('blizzard');
          api.spawnParticles(curMouth.x, curMouth.y, 14, '#bae6fd', 155, 4.0, 0);
        }
      }
      stepSummonPhysics(s, dt, mapId, api);
      continue;
    }

    // --- GROUND & SPECTRAL-FLIGHT SUMMONS (Golem, Colossus, Skeleton Melee, Skeleton Archer) ---
    const dx = target ? target.x - s.x : (owner ? owner.x - s.x : 0);
    const dy = target ? target.y - s.y : 0;
    const dist = target ? Math.hypot(dx, dy) : 9999;
    const isAttacking = s.attackAnim > 0;

    // Apply damage on the clip's contact frame.
    if (isAttacking && s.attackPending) {
      const elapsed = Math.max(0, (s.attackDuration || 0.45) - s.attackAnim);
      const family = s.kind === 'skel_melee' ? 'skel_melee'
        : (s.kind === 'skel_archer' ? 'skel_archer'
        : (s.kind === 'golem' && s.isColossus ? 'golem_colossus' : null));
      const clip = family ? getClipMeta(family, 'attack') : null;
      const impactTime = clip ? ((clip.impactIdx || 0) / clip.fps) : (s.kind === 'golem' && !s.isColossus ? 0.30 : 0.16);
      if (elapsed >= impactTime) {
        s.attackPending = false;
        const lockedTarget = state.heroes.find(e => e.id === s.attackTargetId && !e.downed) || target;
        fireSummonAttackImpact(s, owner, lockedTarget, api);
      }
    }

    const desiredStandDist = s.kind === 'skel_archer' ? 195 : (s.kind === 'golem' ? (s.isColossus ? 84 * s.scale : 54 * s.scale) : 44);
    if (isMarkedTarget && target && !isAttacking && (dist > desiredStandDist + 16 || Math.abs(dy) > 38)) {
      s.isCommandFlying = true;
      s.facing = dx >= 0 ? 1 : -1;
      const goalX = s.kind === 'skel_archer'
        ? (target.x - Math.sign(dx || 1) * 185)
        : (target.x - Math.sign(dx || 1) * (s.kind === 'golem' ? 54 : 38));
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
      if (isAttacking) {
        // Plant feet firmly during windup/slash/draw-bow so GIF footwork & arcs stay grounded and crisp!
        desiredDir = 0;
        if (target && s.attackPending && Math.abs(dx) > 12) s.facing = dx >= 0 ? 1 : -1;
      } else if (s.kind === 'skel_archer') {
        if (target) {
          s.facing = dx >= 0 ? 1 : -1;
          if (dist > 310) desiredDir = Math.sign(dx);
          else if (dist < 175) desiredDir = -Math.sign(dx);
        }
      } else if (target) {
        s.facing = dx >= 0 ? 1 : -1;
        if (Math.abs(dx) > (s.kind === 'golem' ? (s.isColossus ? 72 : 46) : 36)) desiredDir = Math.sign(dx);
      } else if (owner && Math.abs(owner.x - s.x) > 85) {
        desiredDir = Math.sign(owner.x - s.x);
        s.facing = desiredDir;
      }

      if (s.onGround && desiredDir !== 0) {
        const probeX = s.x + desiredDir * 38;
        if (!hasSolidFloorAhead(probeX, s.y, mapId)) desiredDir = 0;
      }

      const moveV = desiredDir * s.speed * spdMult;
      s.vx += (moveV - s.vx) * Math.min(1, dt * (isAttacking ? 16 : 11));
      if (Math.abs(s.vx) > 20 && s.onGround) s.runPhase += dt * (Math.abs(s.vx) * 0.05);

      stepSummonPhysics(s, dt, mapId, api);
    }

    if (s.hp <= 0) {
      if (s.kind === 'skel_melee' || s.kind === 'skel_archer' || s.kind === 'golem') {
        beginSummonDeath(s, api, false);
      } else {
        state.summons.splice(i, 1);
      }
      continue;
    }

    // Update ground summon animation state cleanly!
    if (s.attackAnim > 0) {
      if (s.animState !== 'attack') { s.animState = 'attack'; s.animTime = 0; }
    } else if (s.hitAnimTimer > 0) {
      if (s.animState !== 'hit') { s.animState = 'hit'; s.animTime = 0; }
    } else if (!s.onGround && !s.isCommandFlying && (s.kind === 'skel_melee' || s.kind === 'skel_archer')) {
      if (s.animState !== 'jump') { s.animState = 'jump'; s.animTime = 0; }
    } else if (Math.abs(s.vx) > 18 || s.isCommandFlying) {
      if (s.animState !== 'walk') { s.animState = 'walk'; s.animTime = 0; }
    } else {
      if (s.animState !== 'idle') { s.animState = 'idle'; s.animTime = 0; }
    }

    if (!target || s.attackCd > 0 || s.attackAnim > 0) continue;

    // --- START FRAME-SYNCED SUMMON ATTACKS ---
    if (s.kind === 'golem' && dist <= (s.isColossus ? 128 * s.scale : 84 * s.scale) && Math.abs(dy) <= 84 * s.scale) {
      s.facing = dx >= 0 ? 1 : -1;
      const clip = s.isColossus ? getClipMeta('golem_colossus', 'attack') : null;
      const dur = clip ? (clip.count / clip.fps) : 0.52;
      s.attackDuration = dur;
      s.attackAnim = dur;
      s.attackCd = Math.max(dur + 0.25, s.baseAttackCd / spdMult);
      s.attackPending = true;
      s.attackTargetId = target.id;
      s.attackDmgMult = dmgMult;
      s.attackMarked = isMarkedTarget;
      s.animState = 'attack';
      s.animTime = 0;
    } else if (s.kind === 'skel_melee' && dist <= 76 && Math.abs(dy) <= 68) {
      s.facing = dx >= 0 ? 1 : -1;
      const clip = getClipMeta('skel_melee', 'attack');
      const dur = clip ? (clip.count / clip.fps) : 0.83;
      s.attackDuration = dur;
      s.attackAnim = dur;
      s.attackCd = Math.max(dur + 0.14, s.baseAttackCd / spdMult);
      s.attackPending = true;
      s.attackTargetId = target.id;
      s.attackDmgMult = dmgMult;
      s.attackMarked = isMarkedTarget;
      s.animState = 'attack';
      s.animTime = 0;
    } else if (s.kind === 'skel_archer' && dist <= 460 && (isMarkedTarget || !hitTerrainSegment(s.x, s.y - 38, target.x, target.y - 36 * profile.scale, mapId, true))) {
      s.facing = dx >= 0 ? 1 : -1;
      const clip = getClipMeta('skel_archer', 'attack');
      const dur = clip ? (clip.count / clip.fps) : 1.18;
      s.attackDuration = dur;
      s.attackAnim = dur;
      s.attackCd = Math.max(dur + 0.20, s.baseAttackCd / spdMult);
      s.attackPending = true;
      s.attackTargetId = target.id;
      s.attackDmgMult = dmgMult;
      s.attackMarked = isMarkedTarget;
      s.animState = 'attack';
      s.animTime = 0;
    }
  }
}

export function triggerColossusSlam(golem, owner, api) {
  const col = golem.team === 'blue' ? '#38bdf8' : '#f97316';
  api.playSfx('golem_slam');
  if (state.myHero && Math.abs(state.myHero.x - golem.x) < 650) state.screenShake = Math.max(state.screenShake, 12);
  api.addShockwave({ x: golem.x, y: golem.y - 6, r: 16, maxR: 260, flat: true, color: col, life: 0.44, maxLife: 0.44 });
  api.spawnParticles(golem.x, golem.y - 10, 26, col, 240, 5.2, 310);

  // Start Colossus immediately on frame 9 (F66 smash impact -> erupting boulder wave!)
  const clip = getClipMeta('golem_colossus', 'attack');
  if (clip) {
    const impactSec = (clip.impactIdx || 9) / clip.fps;
    const totalSec = clip.count / clip.fps;
    golem.animState = 'attack';
    golem.animTime = impactSec;
    golem.attackDuration = totalSec;
    golem.attackAnim = Math.max(0.1, totalSec - impactSec);
    golem.attackPending = false;
  }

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

function resolveClipFrame(meta, clipName, animTime, timeFallback) {
  const clip = (meta.clips && (meta.clips[clipName] || meta.clips.idle || meta.clips.fly)) || { start: 0, count: meta.frameCount, fps: 10, loop: true };
  const t = typeof animTime === 'number' ? Math.max(0, animTime) : timeFallback;
  const rawIdx = Math.floor(t * (clip.fps || 10));
  const localIdx = clip.loop
    ? (rawIdx % Math.max(1, clip.count))
    : Math.min(clip.count - 1, rawIdx);
  return clip.start + localIdx;
}

// =========================================================================
// v14 AUTHENTIC MULTI-FRAME GIF RENDERER — GOLEM, COLOSSUS, SKELETONS & TEAM DRAGONS!
// =========================================================================
export function drawSummon2D(ctx, s, time, glows) {
  const isBlue = s.team === 'blue';
  const runeCol = isBlue ? '#38bdf8' : '#f97316';
  const glowSpr = isBlue ? glows.cyan : glows.orange;
  const sc = s.scale || 1;
  const isGuard = s.kind === 'skel_melee' || s.kind === 'skel_archer';
  const hasDeathClip = s.kind === 'golem' || isGuard;
  const fade = s.dying
    ? Math.min(1, (s.deathTimer || 0) * 3.4)
    : (hasDeathClip ? 1.0 : Math.min(1, s.life * 2.2));

  ctx.save();
  ctx.globalAlpha = fade;

  // Spectral Command-Mark Flight Aura when flying through walls to a marked target!
  if (s.isCommandFlying && !s.dying && glowSpr) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (isGuard ? 0.36 : 0.65) * fade;
    ctx.drawImage(glowSpr, s.x - 42 * sc, s.y - 44 * sc, 84 * sc, 74 * sc);
    if (!isGuard) {
      ctx.strokeStyle = runeCol; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(s.x, s.y - 26 * sc, 28 * sc, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // Ground contact shadow
  if (!s.flying && !s.isCommandFlying) {
    ctx.fillStyle = 'rgba(9,13,22,0.44)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 1, (s.halfW || 16) * sc * 1.25, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(s.x, s.y);
  ctx.scale(s.facing * sc, sc);

  // -------------------------------------------------------------------------
  // 1A. COLOSSUS GOLEM R — AUTHENTIC 58-FRAME `Golem .gif` SPRITE SHEET!
  //     Idle, heavy stomping walk, hit flash, overhead smash + erupting boulder wave, rock collapse death!
  // -------------------------------------------------------------------------
  if (s.kind === 'golem' && s.isColossus) {
    const sheet = getCreatureSheet('golem_colossus', isBlue ? 'golem_colossus_blue_sheet' : 'golem_colossus_red_sheet');
    if (glowSpr && !s.dying) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.36;
      ctx.drawImage(glowSpr, -46, -86, 92, 82); ctx.restore();
    }
    if (sheet) {
      const { bmp, meta } = sheet;
      const clipName = s.dying ? 'death' : (s.animState || 'idle');
      const fIdx = resolveClipFrame(meta, clipName, s.animTime, time + s.id);
      const targetBodyH = 84;
      const drawH = targetBodyH / Math.max(0.2, meta.bodyHNorm || 0.888);
      const drawW = drawH * (meta.frameW / Math.max(1, meta.frameH));
      const dx = -drawW * (meta.anchorXNorm || 0.308);
      const dy = -drawH * (meta.footYNorm || 1.0) + 2;
      drawSheetFrame(ctx, bmp, meta, fIdx, dx, dy, drawW, drawH, true);
    } else {
      const gTex = getVfx(isBlue ? 'golem_colossus_blue' : 'golem_colossus_red');
      if (gTex) {
        const drawH = 84, drawW = drawH * (gTex.width / Math.max(1, gTex.height));
        ctx.drawImage(gTex, -drawW * 0.5, -drawH + 2, drawW, drawH);
      }
    }
    if (s.shield > 0 && !s.dying) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, -40, 44, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(253,224,71,0.12)';
      ctx.beginPath(); ctx.arc(0, -40, 44, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // -------------------------------------------------------------------------
  // 1B. REGULAR GOLEM Q — CRISP PIXEL-ART `golem Q.png` w/ WINDUP->PUNCH IMPACT
  //     + Authentic GIF Stone-Crumble Collapse when dying or expiring!
  // -------------------------------------------------------------------------
  else if (s.kind === 'golem') {
    const partsSheet = getVfx(isBlue ? 'golem_q_blue_parts' : 'golem_q_red_parts');
    const gTex = getVfx(isBlue ? 'golem_blue' : 'golem_red');
    const cw = 260, ch = 256, drawH = 58, k = drawH / ch, drawW = cw * k;
    const ox = -drawW * 0.5, oy = -drawH + 2;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (s.dying) {
      // Model-exact Q Golem 5-part stone-crumble disintegration (NO Colossus morph!)
      const p = clamp((s.animTime || 0) / 0.88, 0, 1);
      const stoneFill = isBlue ? '#566278' : '#764e3a';
      const stoneHi = isBlue ? '#7b8aa5' : '#9c6a50';
      const crackCol = isBlue ? '#7dd3fc' : '#fb923c';
      const fade = p < 0.74 ? 1 : clamp(1 - (p - 0.74) / 0.26, 0, 1);

      if (p < 0.20) {
        // Phase 1: Fracture shudder + glowing rune cracks across Q Golem chest
        const sh = Math.sin(p * 110) * 2.4;
        ctx.save();
        ctx.translate(sh, 0);
        if (gTex) ctx.drawImage(gTex, ox, oy, drawW, drawH);
        else if (partsSheet) {
          for (const ci of [3, 1, 0, 4, 2]) ctx.drawImage(partsSheet, ci * cw, 0, cw, ch, ox, oy, drawW, drawH);
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = crackCol; ctx.lineWidth = 1.9; ctx.globalAlpha = 0.7 + p * 1.5;
        ctx.beginPath();
        ctx.moveTo(-6, -34); ctx.lineTo(1, -26); ctx.lineTo(-4, -18);
        ctx.moveTo(1, -26); ctx.lineTo(9, -22);
        ctx.stroke();
        ctx.restore();
      } else {
        // Phase 2 & 3: 5 real stone parts break apart, drop with gravity bounce & dissolve into rubble!
        const t = clamp((p - 0.20) / 0.54, 0, 1);
        const dropEase = (tt) => tt < 0.55
          ? (tt / 0.55) * (tt / 0.55)
          : 1 - Math.sin(((tt - 0.55) / 0.45) * Math.PI) * 0.20 * (1 - tt);
        const parts = [
          { idx: 3, px: 88,  py: 196, dx: -16, dy: 8,  rot: -1.15 }, // leg_b
          { idx: 4, px: 162, py: 196, dx: 18,  dy: 8,  rot: 1.25  }, // leg_f
          { idx: 1, px: 82,  py: 104, dx: -26, dy: 28, rot: -1.65 }, // arm_b
          { idx: 2, px: 190, py: 130, dx: 28,  dy: 22, rot: 1.75  }, // arm_f
          { idx: 0, px: 130, py: 180, dx: -2,  dy: 14, rot: 0.24  }, // body/head
        ];
        ctx.save();
        ctx.globalAlpha = fade;
        if (partsSheet) {
          for (const pt of parts) {
            const jx = ox + pt.px * k;
            const jy = oy + pt.py * k;
            const et = dropEase(t);
            ctx.save();
            ctx.translate(jx + pt.dx * t, jy + pt.dy * et);
            ctx.rotate(pt.rot * Math.min(1, t * 1.15));
            ctx.drawImage(partsSheet, pt.idx * cw, 0, cw, ch, -pt.px * k, -pt.py * k, drawW, drawH);
            ctx.restore();
          }
        } else if (gTex) {
          ctx.translate(0, 12 * dropEase(t));
          ctx.scale(1 + 0.14 * t, Math.max(0.25, 1 - 0.68 * t));
          ctx.drawImage(gTex, ox, oy, drawW, drawH);
        }
        // 8 deterministic inked stone rubble chunks bouncing outward along the floor
        for (let i = 0; i < 8; i++) {
          const dir = (i % 2 === 0 ? 1 : -1);
          const sp = 14 + (i % 4) * 11;
          const rx = dir * sp * Math.min(1, t * 1.25) + ((s.id * 7 + i * 13) % 7 - 3);
          const jump = Math.abs(Math.sin(Math.min(1, t * 1.55) * Math.PI * 1.6 + i * 0.4)) * (16 - i * 1.1) * (1 - t);
          const sz = 4.2 + (i % 3) * 2.1;
          ctx.save();
          ctx.translate(rx, -sz * 0.5 - jump);
          ctx.rotate(dir * (t * 4.5 + i));
          ctx.fillStyle = i % 2 === 0 ? stoneFill : stoneHi;
          ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
          ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz * 0.85);
          ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz * 0.85);
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.imageSmoothingEnabled = prevSmooth;
    } else {
    const isMov = Math.abs(s.vx || 0) > 16;
    const stridePhase = s.runPhase || 0;
    const bob = isMov ? Math.abs(Math.sin(stridePhase)) * 3.8 : Math.sin(time * 3.4 + s.id) * 1.1;

    // 2-Leg Alternating Heavy Stone Stride + 2-Arm Overhead Slam Choreography!
    let legBAng = 0, legFAng = 0, legBLift = 0, legFLift = 0;
    let armBAng = 0, armFAng = 0, bodyTilt = 0, bodyX = 0, bodyLift = 0, sqX = 1, sqY = 1;

    if (isMov && s.attackAnim <= 0) {
      const sw = Math.sin(stridePhase);
      legBAng = -sw * 0.42;
      legFAng = sw * 0.42;
      legBLift = Math.max(0, -Math.cos(stridePhase)) * 5.0;
      legFLift = Math.max(0, Math.cos(stridePhase)) * 5.0;
      armBAng = sw * 0.24;
      armFAng = -sw * 0.24;
      bodyTilt = 0.06 + Math.sin(stridePhase) * 0.045;
    }

    if (s.attackAnim > 0) {
      const p = 1 - clamp(s.attackAnim / Math.max(0.1, s.attackDuration || 0.52), 0, 1);
      if (p < 0.46) {
        const w = p / 0.46;
        const ease = w * w * (3 - 2 * w);
        armBAng = -1.95 * ease;
        armFAng = -1.95 * ease;
        bodyTilt = -0.15 * ease;
        bodyX = -4 * ease;
        bodyLift = 4.5 * ease;
        sqX = 1 - 0.05 * ease;
        sqY = 1 + 0.07 * ease;
      } else if (p < 0.66) {
        const f = (p - 0.46) / 0.20;
        armBAng = -1.95 + f * 2.50;
        armFAng = -1.95 + f * 2.50;
        bodyTilt = -0.15 + f * 0.36;
        bodyX = -4 + f * 12;
        bodyLift = 4.5 - f * 6.5;
        sqX = 1 + 0.10 * f;
        sqY = 1 - 0.08 * f;
      } else {
        const r = (p - 0.66) / 0.34;
        const kk = 1 - r;
        armBAng = 0.55 * kk;
        armFAng = 0.55 * kk;
        bodyTilt = 0.21 * kk;
        bodyX = 8 * kk;
        bodyLift = -2 * kk;
        sqX = 1 + 0.10 * kk;
        sqY = 1 - 0.08 * kk;
      }
    }

    if (glowSpr) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.26;
      ctx.drawImage(glowSpr, -34, -60 - bob, 68, 60); ctx.restore();
    }

    if (partsSheet) {
      const drawPart = (cellIdx, px, py, ang, liftY = 0) => {
        ctx.save();
        ctx.translate(ox + px * k, oy + py * k - liftY);
        ctx.rotate(ang);
        ctx.drawImage(partsSheet, cellIdx * cw, 0, cw, ch, -px * k, -py * k, drawW, drawH);
        ctx.restore();
      };

      ctx.save();
      ctx.translate(bodyX, -bob - bodyLift);
      ctx.scale(sqX, sqY);
      // 1. Back leg (hip pivot 88, 196)
      drawPart(3, 88, 196, legBAng, legBLift);
      // 2. Front leg (hip pivot 162, 196)
      drawPart(4, 162, 196, legFAng, legFLift);
      // 3. Welded upper-body group (arm_b -> body -> arm_f share the EXACT waist pivot 130, 186 so shoulders NEVER split!)
      const waistX = ox + 130 * k;
      const waistY = oy + 186 * k;
      ctx.save();
      ctx.translate(waistX, waistY);
      ctx.rotate(bodyTilt);
      ctx.translate(-waistX, -waistY);
      drawPart(1, 82, 104, armBAng, 0);
      drawPart(0, 130, 180, 0, 0);
      drawPart(2, 190, 130, armFAng, 0);
      ctx.restore();
      ctx.restore();
    } else if (gTex) {
      ctx.save();
      ctx.translate(bodyX, -bob);
      ctx.rotate(bodyTilt);
      ctx.scale(sqX, sqY);
      ctx.drawImage(gTex, ox, oy, drawW, drawH);
      ctx.restore();
    } else {
      ctx.fillStyle = isBlue ? '#64748b' : '#57534e'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(-20, -54 - bob, 40, 54, 8); ctx.fill(); ctx.stroke();
    }
    ctx.imageSmoothingEnabled = prevSmooth;

    if (s.shield > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, -32, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(253,224,71,0.12)';
      ctx.beginPath(); ctx.arc(0, -32, 34, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    }
  }
  // -------------------------------------------------------------------------
  // 2. Skeleton guard and archer, using the original simulation clip timings.
  // -------------------------------------------------------------------------
  else if (isGuard) {
    const family = s.kind;
    const atlas = getVfx('bone_guard');
    if (atlas) {
      const clipName = s.dying ? 'death' : (s.animState || 'idle');
      drawBoneGuard(ctx, atlas, s, getClipMeta(family, clipName));
    } else {
      const skTex = getVfx(`${family}_${isBlue ? 'blue' : 'red'}`);
      if (skTex) {
        const drawH = 66, drawW = drawH * (skTex.width / Math.max(1, skTex.height));
        ctx.drawImage(skTex, -drawW * 0.46, -drawH + 2, drawW, drawH);
      }
    }
  }
  // -------------------------------------------------------------------------
  // 3. TEAM-SPECIFIC SUMMONER R DRAGONS (REQ #3)!
  //    - BLUE TEAM SUMMONER -> 20-frame REAL GIF `sky_dragon_blue_sheet` (`Dragon.gif` recolored Blue!)
  //    - RED TEAM SUMMONER  ->  9-frame REAL GIF `drake_red_sheet` (`Dragon in Map thiên Không.gif` recolored Red!)
  //    Dorsal spine locked 1:1 at local y = -58 so heroes on Đảo Thiên Không can RIDE on its back!
  // -------------------------------------------------------------------------
  else if (s.kind === 'drake') {
    const family = isBlue ? 'sky_dragon' : 'drake';
    const sheetKey = isBlue ? 'sky_dragon_blue_sheet' : 'drake_red_sheet';
    const sheet = getCreatureSheet(family, sheetKey);
    const flapFps = isBlue
      ? ((s.ascending || s.descending) ? 18 : 13)
      : ((s.ascending || s.descending) ? 15 : 11);
    const bodyBob = Math.cos(time * ((s.ascending || s.descending) ? 14.0 : 10.5) + s.id) * 2.0;

    ctx.save();
    if (s.ascending) ctx.rotate(-0.34);
    else if (s.descending) ctx.rotate(0.34);
    ctx.translate(0, bodyBob);

    if (glowSpr) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.34;
      ctx.drawImage(glowSpr, -88, -94, 176, 128); ctx.restore();
    }

    if (sheet) {
      const { bmp, meta } = sheet;
      const fIdx = Math.floor(time * flapFps + s.id * 3) % meta.frameCount;
      const drawW = isBlue ? 202 : 148;
      const drawH = drawW * (meta.frameH / Math.max(1, meta.frameW));
      const dx = -drawW * (meta.anchorXNorm || 0.5);
      const spineY = isBlue ? (meta.spineNormY || 0.454) : Math.max(meta.spineNormY || 0.431, 0.455);
      const dy = -58 - drawH * spineY;
      drawSheetFrame(ctx, bmp, meta, fIdx, dx, dy, drawW, drawH, false);

      // Subtle dorsal wind-rune aura over rideable saddle on Đảo Thiên Không!
      if (state.activeMapId === 'farum' && !s.descending && !s.ascending && glowSpr) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22;
        ctx.drawImage(glowSpr, -32, -68, 64, 18);
        ctx.restore();
      }
    } else {
      const fallbackTex = getVfx(isBlue ? 'sky_dragon_0' : 'drake_red_0');
      if (fallbackTex) {
        const drawW = isBlue ? 202 : 148;
        const drawH = drawW * (fallbackTex.height / Math.max(1, fallbackTex.width));
        ctx.drawImage(fallbackTex, -drawW * 0.5, -58 - drawH * 0.44, drawW, drawH);
      }
    }

    // Elemental Mouth Charge Glow right at the exact roaring snout (shared 1:1 with getSummonDragonMouth!)
    const mouthLoc = getSummonDragonMouthLocal(isBlue);
    const mouthLocalX = mouthLoc.x;
    const mouthLocalY = mouthLoc.y;
    const atkPulse = s.attackAnim > 0 ? Math.sin((s.attackAnim / 0.44) * Math.PI) : 0;
    if (s.iceBreathTimer > 0 || atkPulse > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (s.iceBreathTimer > 0) {
        const fl = getIceFlameSprites();
        const pulse = 0.88 + Math.sin(time * 28 + s.id) * 0.12;
        if (fl) {
          ctx.globalAlpha = 0.72 * pulse;
          ctx.drawImage(fl.cobaltCloud, mouthLocalX - 38, mouthLocalY - 34, 72, 68);
          ctx.globalAlpha = 0.92 * pulse;
          ctx.drawImage(fl.whiteCore, mouthLocalX - 20, mouthLocalY - 18, 40, 36);
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(mouthLocalX, mouthLocalY, 9.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const mCol = s.lastElement === 3 ? '#e879f9' : '#fde047';
        ctx.fillStyle = mCol;
        ctx.beginPath();
        ctx.arc(mouthLocalX, mouthLocalY, 7.5 * atkPulse, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Hit flash overlay (only for non-GIF sprites that lack built-in white flash frames)
  if (s.hitFlash > 0 && !s.dying && (s.kind === 'drake' || (s.kind === 'golem' && !s.isColossus))) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -34, 26, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();

  // -------------------------------------------------------------------------
  // DRAGON PHASE 2: ROARING BLUE ICE-FLAME TORRENT POURING FROM EXACT JAWS!
  //   Pressurized white-hot glacial core jet erupting into turbulent electric
  //   cyan & deep sapphire-cobalt dragonfire billows (zero shadowBlur, 60 FPS!)
  // -------------------------------------------------------------------------
  if (s.kind === 'drake' && s.iceBreathTimer > 0 && !s.ascending && !s.dying) {
    const mouth = getSummonDragonMouth(s, time);
    const breathAlpha = Math.min(1, s.iceBreathTimer * 2.4) * Math.min(1, ((s.iceBreathElapsed || 0.2) + 0.08) * 6.0) * fade;
    drawDragonIceFlameBreath(ctx, mouth.x, mouth.y, s.iceBreathAngle || 0, time, breathAlpha, s.id || 1);
  }
}

let iceFlameSprites = null;
function getIceFlameSprites() {
  if (iceFlameSprites || typeof document === 'undefined') return iceFlameSprites;

  // High-turbulence multi-lobed organic fire-cloud generator (creates dense rolling dragonfire texture, ZERO geometric circles!)
  const makeOrganicCloud = (size, lobes, stops) => {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    const half = size * 0.5;
    for (const [ox, oy, radFrac, alphaMul] of lobes) {
      const cx = half + ox * half;
      const cy = half + oy * half;
      const r = half * radFrac;
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      for (const [pos, rgba] of stops) {
        grad.addColorStop(pos, rgba(alphaMul));
      }
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  };

  const billowA = [
    [0.00, 0.00, 0.62, 1.00],
    [-0.24, -0.15, 0.46, 0.84],
    [0.24, -0.14, 0.44, 0.80],
    [-0.20, 0.18, 0.46, 0.82],
    [0.22, 0.16, 0.42, 0.78],
    [-0.40, 0.02, 0.34, 0.60],
    [0.38, -0.02, 0.34, 0.62],
    [0.02, -0.34, 0.36, 0.66],
    [-0.04, 0.34, 0.35, 0.62],
  ];
  const billowB = [
    [0.00, 0.00, 0.58, 1.00],
    [-0.28, 0.10, 0.44, 0.84],
    [0.25, -0.16, 0.45, 0.82],
    [0.14, 0.24, 0.42, 0.78],
    [-0.14, -0.25, 0.40, 0.76],
    [0.40, 0.05, 0.32, 0.58],
    [-0.36, -0.12, 0.30, 0.56],
  ];
  const curlLobes = [
    [-0.38, 0.06, 0.38, 0.94],
    [-0.14, -0.02, 0.44, 0.90],
    [0.12, -0.08, 0.38, 0.78],
    [0.36, -0.14, 0.28, 0.60],
    [0.54, -0.22, 0.20, 0.42],
  ];

  iceFlameSprites = {
    // Rich deep-royal-blue atmospheric fire shroud (source-over -> keeps fiery blue silhouette vivid on bright Farum skies!)
    deepSmoke: makeOrganicCloud(144, billowA, [
      [0.00, a => `rgba(8, 76, 224, ${(0.76 * a).toFixed(3)})`],
      [0.38, a => `rgba(5, 48, 176, ${(0.52 * a).toFixed(3)})`],
      [0.72, a => `rgba(3, 24, 108, ${(0.20 * a).toFixed(3)})`],
      [1.00, () => 'rgba(2, 12, 56, 0)'],
    ]),
    // Electric royal-cobalt & sky-blue mid-fire billows
    cobaltCloud: makeOrganicCloud(144, billowB, [
      [0.00, a => `rgba(64, 206, 255, ${(0.72 * a).toFixed(3)})`],
      [0.36, a => `rgba(16, 134, 255, ${(0.52 * a).toFixed(3)})`],
      [0.70, a => `rgba(6, 62, 224, ${(0.20 * a).toFixed(3)})`],
      [1.00, () => 'rgba(4, 24, 118, 0)'],
    ]),
    // Luminous glacial-cyan roaring flame body
    cyanFlame: makeOrganicCloud(144, billowA, [
      [0.00, a => `rgba(228, 252, 255, ${(0.82 * a).toFixed(3)})`],
      [0.32, a => `rgba(82, 232, 255, ${(0.62 * a).toFixed(3)})`],
      [0.65, a => `rgba(16, 148, 255, ${(0.26 * a).toFixed(3)})`],
      [1.00, () => 'rgba(6, 54, 198, 0)'],
    ]),
    // Blinding incandescent white-hot ice-fire core
    whiteCore: makeOrganicCloud(112, billowB, [
      [0.00, a => `rgba(255, 255, 255, ${(0.96 * a).toFixed(3)})`],
      [0.38, a => `rgba(218, 252, 255, ${(0.76 * a).toFixed(3)})`],
      [0.72, a => `rgba(86, 224, 255, ${(0.24 * a).toFixed(3)})`],
      [1.00, () => 'rgba(20, 140, 255, 0)'],
    ]),
    // Swept curling flame wisp hugging the roaring plume border
    wispTongue: makeOrganicCloud(128, curlLobes, [
      [0.00, a => `rgba(156, 244, 255, ${(0.74 * a).toFixed(3)})`],
      [0.42, a => `rgba(34, 182, 255, ${(0.48 * a).toFixed(3)})`],
      [0.78, a => `rgba(10, 86, 236, ${(0.16 * a).toFixed(3)})`],
      [1.00, () => 'rgba(4, 30, 130, 0)'],
    ]),
  };
  return iceFlameSprites;
}

function drawDragonIceFlameBreath(ctx, mx, my, angle, time, alpha, seed) {
  if (alpha <= 0.01) return;
  const fl = getIceFlameSprites();
  const coneLen = 505;
  const t = time;

  // Authentic Viserion Blue Ice-Flame silhouette profile (matches reference 1:1):
  // Focused pressurized throat jet (0..28%), rapidly erupting into a massive cohesive billowing inferno (28..100%)!
  const plumeR = (u) => {
    const base = 15 + u * 44;
    const swell = u > 0.18 ? Math.pow((u - 0.18) / 0.82, 1.24) * 86 : 0;
    const tipTaper = u > 0.86 ? (1 - ((u - 0.86) / 0.14) * 0.22) : 1;
    return (base + swell) * tipTaper;
  };
  const coreR = (u) => {
    const base = 9 + u * 20;
    const swell = u > 0.22 ? Math.pow((u - 0.22) / 0.78, 1.18) * 44 : 0;
    const tipFade = u > 0.74 ? Math.max(0.18, 1 - (u - 0.74) / 0.26) : 1;
    return (base + swell) * tipFade;
  };

  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(angle);

  // 1. FEATHERY SOURCE-OVER DEEP ROYAL-BLUE BILLOWING FIRE SHROUD (100% cloudy organic outer edges, ZERO sharp vector boundary!)
  //    Provides rich royal-cobalt fire contrast on BOTH dark arenas AND bright golden Farum skies (ZERO wash-out, ZERO gaps!)
  ctx.globalCompositeOperation = 'source-over';
  if (fl) {
    // Tightly overlapping feathered royal-cobalt outer billows along the ENTIRE spine + shoulders (no hard edges, no dark gaps!)
    for (let k = 0; k < 30; k++) {
      const u = ((t * 1.75 + k / 30 + seed * 0.07) % 1.0);
      const px = 4 + u * (coneLen - 10);
      const lane = (((k * 37) % 11) / 10 - 0.5) * 0.92;
      const py = lane * plumeR(u) * (u < 0.24 ? 0.24 : 0.54) + Math.sin(u * 11 - t * 17 + k * 1.9) * (2 + u * 9);
      const env = Math.min(1, u * 10.0) * Math.pow(1 - u, 0.36);
      const w = (58 + u * 178) * (1.30 + (k % 3) * 0.12);
      const h = (38 + u * 124) * (0.96 + ((k * 7) % 3) * 0.10);
      ctx.globalAlpha = env * 0.78 * alpha;
      ctx.drawImage(fl.deepSmoke, px - w * 0.5, py - h * 0.5, w, h);
    }
  }

  // 2. ADDITIVE ROARING ELECTRIC-BLUE & GLACIAL-CYAN TURBULENT FIRE BILLOWS!
  ctx.globalCompositeOperation = 'lighter';

  if (fl) {
    // 2A. Dense cohesive surging cyan & cobalt flame clouds (continuous roaring torrent, ZERO forked splits!)
    for (let k = 0; k < 28; k++) {
      const u = ((t * 2.35 + k / 28 + seed * 0.11) % 1.0);
      const px = 4 + u * (coneLen - 8);
      const lane = (((k * 61) % 13) / 12 - 0.5) * 1.25;
      const spreadLim = u < 0.24 ? (4 + u * 22) : (plumeR(u) * 0.54);
      const turb = Math.sin(u * 14 - t * 24 + k * 1.6) * (2 + u * 12);
      const py = lane * spreadLim + turb;
      const env = Math.min(1, u * 10.0) * Math.pow(1 - u, 0.42);
      const w = (48 + u * 164) * (1.34 + (k % 3) * 0.14);
      const h = (32 + u * 110) * (0.92 + ((k * 11) % 4) * 0.08);
      const useCyan = Math.abs(lane) < 0.42;
      ctx.globalAlpha = env * (useCyan ? 0.66 : 0.56) * alpha;
      ctx.drawImage(useCyan ? fl.cyanFlame : fl.cobaltCloud, px - w * 0.5, py - h * 0.5, w, h);
    }

    // 2B. Organic licking flame-wisp curls hugging upper & lower edges of the roaring torrent!
    for (let l = 0; l < 16; l++) {
      const u = ((t * 2.05 + l / 16 + seed * 0.17) % 1.0);
      if (u < 0.08 || u > 0.94) continue;
      const side = (l % 2 === 0 ? -1 : 1);
      const px = u * coneLen;
      const py = side * (plumeR(u) * (0.52 + ((l * 19) % 5) * 0.045)) + Math.sin(t * 18 + l * 2.3) * 5;
      const rot = side * (0.14 + u * 0.16 + Math.sin(t * 16 + l) * 0.08);
      const w = 60 + u * 114;
      const h = 30 + u * 56;
      const env = Math.sin(((u - 0.08) / 0.86) * Math.PI);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = env * 0.58 * alpha;
      ctx.drawImage(fl.wispTongue, -w * 0.42, -h * 0.5, w, h);
      ctx.restore();
    }
  }

  // 3. BLINDING WHITE-HOT / PALE ICE-CYAN BILLOWING PLASMA CORE (100% feathered organic fire billows, ZERO hard tube edge!)
  if (fl) {
    // Pressurized incandescent throat jet (0..38%) flaring seamlessly into billowing white-cyan fire clouds (25..88%)!
    for (let k = 0; k < 28; k++) {
      const u = ((t * 2.85 + k / 28 + seed * 0.23) % 1.0) * 0.86;
      const px = 2 + u * coneLen;
      const lane = (((k * 29) % 9) / 8 - 0.5) * 0.72;
      const py = lane * coreR(u) * (u < 0.26 ? 0.18 : 0.58) + Math.sin(u * 15 - t * 26 + k * 2.1) * (1.2 + u * 9);
      const env = Math.min(1, u * 18.0 + 0.35) * Math.pow(1 - u / 0.88, 0.44);
      const w = (36 + u * 144) * 1.42;
      const h = (18 + u * 84) * (0.88 + (k % 3) * 0.12);
      ctx.globalAlpha = env * 0.84 * alpha;
      ctx.drawImage(fl.whiteCore, px - w * 0.5, py - h * 0.5, w, h);
    }
  }

  // 4. FINE GLACIAL EMBERS & ELECTRIC SPARKS PEELING OFF THE ROARING STREAM
  for (let k = 0; k < 16; k++) {
    const u = ((t * (2.6 + (k % 4) * 0.32) + k / 16 + seed * 0.13) % 1.0);
    const px = 18 + u * (coneLen - 14);
    const spread = (((k * 43) % 17) / 16 - 0.5) * 1.85;
    const py = spread * (10 + plumeR(u) * 0.78) + Math.sin(t * 20 + k) * 5;
    const aS = Math.sin(u * Math.PI) * 0.84 * alpha;
    const rad = (k % 3 === 0) ? 2.3 : 1.5;
    ctx.fillStyle = (k % 3 === 0) ? `rgba(255, 255, 255, ${aS.toFixed(3)})` : `rgba(128, 240, 255, ${aS.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(px, py, rad * 2.5, rad * 0.82, spread * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. BLAZING VISERION JAWS / THROAT IGNITION RADIANCE RIGHT AT (0, 0)
  if (fl) {
    const mp = 0.90 + Math.sin(t * 32 + seed) * 0.10;
    ctx.globalAlpha = 0.90 * alpha * mp;
    ctx.drawImage(fl.cobaltCloud, -44, -40, 108, 80);
    ctx.globalAlpha = 1.0 * alpha * mp;
    ctx.drawImage(fl.whiteCore, -22, -22, 68, 44);
  }

  ctx.restore();
}
