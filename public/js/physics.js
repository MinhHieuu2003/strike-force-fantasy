// v8 Solid 2D SFH Cross-Section Physics Engine:
// - 1:1 pixel-accurate platforms, sloped ramps, vertical climbable ladders (with floor-hatch passthrough ONLY while climbing!)
// - Waist-high tactical covers (block projectiles at crouch-height, fire cleanly over when standing!)
// - Vanguard Hammer R (Xung Phong) CANNOT pass through floors, ceilings, or solid beams!
// - Instant-death Environmental Hazards (Liurnia Abyss Void & Altus Volcanic Lava Caldera!)

import {
  profile, WORLD_W, GRAVITY, HERO_HALF_W, HERO_STAND_H, HERO_CROUCH_H,
  HERO_HEAD_STAND, HERO_HEAD_CROUCH, HERO_HEAD_R,
} from './constants.js';
import { getMap, getPlatformYAt, getRideDragonState, isWindCurrentActive } from './maps.js';
import { state } from './state.js';

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

// Solid underside Y of any platform or roof (respects flat/vaulted roof soffit `ceilY` so heads never poke into roof attics!)
export function getPlatformBottomY(p, surfY) {
  const minBot = surfY + (p.thickness || 24);
  return p.ceilY !== undefined ? Math.max(minBot, p.ceilY) : minBot;
}

export function rectHitPoint(r, x, y, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

export function getHeadPos(h) {
  return {
    x: h.x + h.facing * 2 * profile.scale,
    y: h.y - (h.crouching ? HERO_HEAD_CROUCH : HERO_HEAD_STAND),
    r: HERO_HEAD_R,
  };
}

export function getBodyBox(h) {
  const height = h.crouching ? HERO_CROUCH_H : HERO_STAND_H;
  return { x: h.x - HERO_HALF_W, y: h.y - height, w: HERO_HALF_W * 2, h: height };
}

export function segmentIntersectsRect(x1, y1, x2, y2, r) {
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  const checks = [
    [-dx, x1 - r.x],
    [dx, r.x + r.w - x1],
    [-dy, y1 - r.y],
    [dy, r.y + r.h - y1],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
      else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
  }
  return t0 <= t1;
}

export function segmentIntersectsSlopedPlatform(x1, y1, x2, y2, p) {
  const dx = p.x2 - p.x1;
  const dy = p.y2 - p.y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return false;
  const th = p.thickness || 24;
  const minX = Math.min(p.x1, p.x2) - 4, maxX = Math.max(p.x1, p.x2) + 4;
  const minY = Math.min(p.y1, p.y2) - 4, maxY = Math.max(p.y1, p.y2) + th + 4;
  if (Math.max(x1, x2) < minX || Math.min(x1, x2) > maxX || Math.max(y1, y2) < minY || Math.min(y1, y2) > maxY) {
    return false;
  }
  if (Math.abs(dy) < 0.5) {
    return segmentIntersectsRect(x1, y1, x2, y2, { x: p.x1, y: p.y1, w: dx, h: th });
  }
  // Continuous decks share vertical end faces. Flatten the slope without
  // rotating the ends away from the adjoining slabs or changing their depth.
  if (p.continuous) {
    const slope = dy / dx;
    return segmentIntersectsRect(
      x1, y1 - (x1 - p.x1) * slope, x2, y2 - (x2 - p.x1) * slope,
      { x: p.x1, y: p.y1, w: dx, h: th },
    );
  }
  const cos = dx / len;
  const sin = dy / len;
  const lx1 = (x1 - p.x1) * cos + (y1 - p.y1) * sin;
  const ly1 = -(x1 - p.x1) * sin + (y1 - p.y1) * cos;
  const lx2 = (x2 - p.x1) * cos + (y2 - p.y1) * sin;
  const ly2 = -(x2 - p.x1) * sin + (y2 - p.y1) * cos;
  return segmentIntersectsRect(lx1, ly1, lx2, ly2, { x: 0, y: 0, w: len, h: th });
}

// Check ALL solid terrain walkways, ramps, roots, chains, walls/pillars, roof shells & optional waist-high covers (bullets NEVER pierce terrain!)
export function hitTerrainSegment(x1, y1, x2, y2, mapId, checkCovers = false, ignoreCoverNear = null) {
  const map = getMap(mapId);
  for (const p of map.platforms) {
    if (segmentIntersectsSlopedPlatform(x1, y1, x2, y2, p)) return p;
  }
  if (map.walls) {
    for (const w of map.walls) {
      if (segmentIntersectsRect(x1, y1, x2, y2, w)) return w;
    }
  }
  if (checkCovers && map.covers) {
    for (const c of map.covers) {
      if (ignoreCoverNear && Math.hypot(ignoreCoverNear.x - (c.x + c.w * 0.5), ignoreCoverNear.y - (c.y + c.h)) < 68) {
        continue; // Owner standing right behind cover can fire cleanly over/out!
      }
      if (segmentIntersectsRect(x1, y1, x2, y2, c)) return c;
    }
  }
  return null;
}

// Returns true if standing upright (HERO_STAND_H) at (h.x, h.y) would clip into an overhead solid wall / hanging pillar!
export function hasLowCeilingAbove(h, mapId) {
  const map = getMap(mapId);
  if (!map.walls || map.walls.length === 0) return false;
  const standTop = h.y - HERO_STAND_H;
  for (const w of map.walls) {
    if (h.x + HERO_HALF_W - 2 > w.x && h.x - HERO_HALF_W + 2 < w.x + w.w) {
      if (h.y > w.y + 8 && standTop < w.y + w.h) return true;
    }
  }
  return false;
}

// Find vertical ladder hero is currently touching (generous grab width so ladders feel crisp & responsive!)
export function findTouchingLadder(h, mapId) {
  const map = getMap(mapId);
  if (!map.ladders) return null;
  for (const lad of map.ladders) {
    if (Math.abs(h.x - lad.x) <= lad.w * 0.82 && h.y >= lad.topY - 18 && h.y <= lad.botY + 18) {
      return lad;
    }
  }
  return null;
}

// Find a branching stair (`branchStair: true`) when player stands near its bottom foot (to climb UP with W) or top mouth (to descend DOWN with S)!
export function findBranchStairToEnter(h, mapId, mode) {
  const map = getMap(mapId);
  for (const p of map.platforms) {
    if (!p.branchStair) continue;
    const topX = p.y1 < p.y2 ? p.x1 : p.x2;
    const topY = Math.min(p.y1, p.y2);
    const botX = p.y1 < p.y2 ? p.x2 : p.x1;
    const botY = Math.max(p.y1, p.y2);
    if (mode === 'up') {
      // Standing at bottom floor near the foot of the stairs -> W climbs straight up!
      if (Math.abs(h.x - botX) <= 58 && Math.abs(h.y - botY) <= 24) return p;
    } else if (mode === 'down') {
      // Standing on top landing near the top entrance of the stairs -> S walks straight down!
      if (Math.abs(h.x - topX) <= 68 && Math.abs(h.y - topY) <= 20) return p;
    }
  }
  return null;
}

// Safe blink destination solver (prevents Mage Blink Q from teleporting straight UP through solid roofs/ceilings or getting stuck inside attics!)
export function resolveSolidBlinkPos(startX, startY, endX, endY, heroH, mapId) {
  const map = getMap(mapId);
  const steps = 16;
  let lastX = startX;
  let lastY = startY;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const cx = startX + (endX - startX) * t;
    const cy = startY + (endY - startY) * t;
    const cTop = cy - heroH;
    let blocked = false;
    for (const p of map.platforms) {
      if (p.oneWay) continue;
      const padX = HERO_HALF_W * (p.roof ? 0.65 : 0.72);
      if (cx + padX < p.x1 || cx - padX > p.x2) continue;
      const surfY = getPlatformYAt(p, clamp(cx, p.x1, p.x2));
      const botY = getPlatformBottomY(p, surfY);
      if (cy > surfY + 18 && cTop < botY - 2) {
        blocked = true;
        break;
      }
    }
    if (!blocked && map.walls) {
      for (const w of map.walls) {
        if (cx + HERO_HALF_W > w.x && cx - HERO_HALF_W < w.x + w.w && cy > w.y + 6 && cTop < w.y + w.h) {
          blocked = true;
          break;
        }
      }
    }
    if (blocked) break;
    lastX = cx;
    lastY = cy;
  }
  return { x: lastX, y: lastY };
}

// Find the nearest safe solid standing platform/ground point to rescue heroes downed inside Abyss/Lava or nudge out of solid slabs!
export function findNearestSafePlatformSpot(x, y, mapId) {
  const map = getMap(mapId);
  const minX = map.bounds ? map.bounds.minX + 24 : 70;
  const maxX = map.bounds ? map.bounds.maxX - 24 : WORLD_W - 70;
  let bestX = clamp(x, minX, maxX);
  let bestY = map.groundY;
  let bestDist = Infinity;

  // 1. Check safe non-void, non-lava ground floor segments
  if (!map.hasBottomVoid) {
    if (!map.lavaPit) {
      bestDist = Math.hypot(bestX - x, map.groundY - y);
    } else {
      const leftX = clamp(x, minX, map.lavaPit.x1 - 28);
      const rightX = clamp(x, map.lavaPit.x2 + 28, maxX);
      for (const gx of [leftX, rightX]) {
        const d = Math.hypot(gx - x, map.groundY - y);
        if (d < bestDist) { bestDist = d; bestX = gx; bestY = map.groundY; }
      }
    }
  }

  // 2. Check every walkable platform (prefer non-roof platforms!)
  for (const p of map.platforms) {
    if (p.roof) continue;
    const cx = clamp(x, p.x1 + 22, p.x2 - 22);
    if (cx < p.x1 || cx > p.x2) continue;
    const sy = getPlatformYAt(p, cx);
    const d = Math.hypot(cx - x, sy - y);
    if (d < bestDist) {
      bestDist = d;
      bestX = cx;
      bestY = sy;
    }
  }
  return { x: clamp(bestX, minX, maxX), y: bestY };
}

// Push a piercing-dash endpoint (Vanguard Hammer R / Assassin Katana R) cleanly outside any solid slab interior so hero never gets stuck inside a roof attic!
export function ejectFromSolidSlabs(x, y, heroH, mapId) {
  const map = getMap(mapId);
  const minX = map.bounds ? map.bounds.minX + 14 : 60;
  const maxX = map.bounds ? map.bounds.maxX - 14 : WORLD_W - 60;
  let rx = clamp(x, minX, maxX);
  let ry = clamp(y, 120, map.groundY);
  for (let pass = 0; pass < 3; pass++) {
    let pushed = false;
    for (const p of map.platforms) {
      if (p.oneWay) continue;
      if (rx + HERO_HALF_W * 0.65 < p.x1 || rx - HERO_HALF_W * 0.65 > p.x2) continue;
      const surfY = getPlatformYAt(p, clamp(rx, p.x1, p.x2));
      const botY = getPlatformBottomY(p, surfY);
      if (ry > surfY + 12 && (ry - heroH) < botY - 2) {
        // Snap onto top surface if closer to top, else below ceiling underside!
        const distTop = Math.abs(ry - surfY);
        const distBot = Math.abs((ry - heroH) - botY);
        ry = distTop <= distBot ? surfY : (botY + heroH + 2);
        pushed = true;
      }
    }
    if (map.walls) {
      for (const w of map.walls) {
        if (rx + HERO_HALF_W > w.x && rx - HERO_HALF_W < w.x + w.w && ry > w.y + 6 && (ry - heroH) < w.y + w.h) {
          const leftDist = Math.abs(rx - (w.x - HERO_HALF_W - 2));
          const rightDist = Math.abs(rx - (w.x + w.w + HERO_HALF_W + 2));
          rx = leftDist <= rightDist ? (w.x - HERO_HALF_W - 2) : (w.x + w.w + HERO_HALF_W + 2);
          pushed = true;
        }
      }
    }
    if (!pushed) break;
  }
  return { x: rx, y: clamp(ry, 120, map.groundY) };
}

const landingReach = p => p.continuous ? 0 : HERO_HALF_W * 0.6;

// A straight drop needs real support under the feet, even when riding a dragon.
// A ledge off to one side, the bottom of a pit and a low wedge are not landings.
export function canDropThrough(h, map) {
  const { x, y } = h;
  const onDragon = !!h.ridingDragonId;
  const minClear = onDragon ? 6 : 42;
  const pit = map.lavaPit;
  const ground = !map.hasBottomVoid && (!pit || x <= pit.x1 || x >= pit.x2);
  let landing = ground ? map.groundY : Infinity;
  let ceiling = -Infinity;
  for (const p of map.platforms) {
    const reach = landingReach(p);
    if (x + reach < p.x1 || x - reach > p.x2) continue;
    const surface = getPlatformYAt(p, clamp(x, p.x1, p.x2));
    if (p.bottom && Math.abs(surface - y) < 1) return false;
    if (surface > y + minClear) landing = Math.min(landing, surface);
    else if (!p.oneWay && !onDragon) ceiling = Math.max(ceiling, getPlatformBottomY(p, surface));
  }
  // When riding a dragon on Đảo Thiên Không, also allow dropping onto another lower dragon or active wind column!
  if (onDragon && map.id === 'farum') {
    for (const d of (state.skyDragons || [])) {
      if (`sky_${d.id}` !== h.ridingDragonId && Math.abs(x - d.x) <= (d.halfW || 78) + 12 && d.topY > y + 18) {
        landing = Math.min(landing, d.topY);
      }
    }
    if (!Number.isFinite(landing) && map.windCurrents) {
      for (const wc of map.windCurrents) {
        if (isWindCurrentActive(wc, state.time) >= 0.4 && Math.abs(x - wc.x) <= wc.w * 0.56 && y >= wc.topY - 60 && y <= wc.botY) {
          return true;
        }
      }
    }
  }
  if (!Number.isFinite(landing) || landing <= y + minClear || landing - ceiling < HERO_STAND_H) return false;
  return !map.walls?.some(w => x + HERO_HALF_W > w.x && x - HERO_HALF_W < w.x + w.w
    && y <= w.y && landing > w.y);
}

// Find exact floor Y directly underneath a point (used for dropped Hammer & pickups!)
export function findSupportYBelow(x, y, mapId) {
  const map = getMap(mapId);
  let best = map.hasBottomVoid ? 1400 : map.groundY;
  if (map.lavaPit && x > map.lavaPit.x1 && x < map.lavaPit.x2) best = map.lavaPit.deathY + 40;
  for (const p of map.platforms) {
    if (x >= p.x1 && x <= p.x2) {
      const sy = getPlatformYAt(p, x);
      if (sy >= y - 10 && sy < best) best = sy;
    }
  }
  return best;
}

// Solid sloped-walkway + vertical-ladder + hazard physics (ZERO clipping through floors or walls!)
export function stepHeroPhysics(h, dt, mapId, heroes, onVanguardSlam, onJumpPad, onHazardDeath) {
  const map = getMap(mapId);
  const minX = map.bounds ? map.bounds.minX : 55;
  const maxX = map.bounds ? map.bounds.maxX : WORLD_W - 55;

  if (h.onGround || h.onLadder) h.fallPastWind = false;
  const wasOnGround = h.onGround;
  const prevX = h.x;
  const prevY = h.y;
  const heroH = h.crouching ? HERO_CROUCH_H : HERO_STAND_H;
  if (h.vy >= 0 || h.onLadder || h.leapActive || h.downed || h.swordDashTimer > 0) h.padLaunch = false;

  // --- RIDEABLE DRAGONS CARRY (Both Farum Sky Dragons AND Summoner Dragons on Đảo Thiên Không!) ---
  let carriedDragon = null;
  if (h.ridingDragonId) {
    if (h.vy < -20 || h.dropThroughTimer > 0 || h.downed || h.leapActive || h.onLadder) {
      h.ridingDragonId = null;
    } else if (typeof h.ridingDragonId === 'string' && h.ridingDragonId.startsWith('sky_')) {
      const skyId = Number(h.ridingDragonId.slice(4));
      const d = (state.skyDragons || []).find(dr => dr.id === skyId);
      if (d && mapId === 'farum') {
        const prevXDrg = d.prevX !== undefined ? d.prevX : d.x;
        const prevTopY = d.prevTopY !== undefined ? d.prevTopY : d.topY;
        const halfW = d.halfW || 78;
        if (Math.abs(h.x - prevXDrg) <= halfW + 18 && Math.abs(h.y - prevTopY) <= 34) {
          h.x = clamp(h.x + (d.x - prevXDrg), minX, maxX);
          h.y = d.topY;
          carriedDragon = { kind: 'sky', id: h.ridingDragonId, d };
        } else {
          h.ridingDragonId = null;
        }
      } else {
        h.ridingDragonId = null;
      }
    } else if (typeof h.ridingDragonId === 'string' && h.ridingDragonId.startsWith('summon_')) {
      const sid = Number(h.ridingDragonId.slice(7));
      const sd = (state.summons || []).find(s => s.id === sid && s.kind === 'drake' && s.hp > 0 && !s.dying && !s.descending && !s.ascending);
      if (sd && mapId === 'farum') {
        const sc = sd.scale || 1.16;
        const prevTopY = (sd.prevY !== undefined ? sd.prevY : sd.y) - 58 * sc;
        const curTopY  = sd.y - 58 * sc;
        const prevXDrg = sd.prevX !== undefined ? sd.prevX : sd.x;
        const halfW    = (sd.team === 'blue' ? 66 : 54) * sc;
        if (Math.abs(h.x - prevXDrg) <= halfW + 18 && Math.abs(h.y - prevTopY) <= 34) {
          h.x = clamp(h.x + (sd.x - prevXDrg), minX, maxX);
          h.y = curTopY;
          carriedDragon = { kind: 'summon', id: h.ridingDragonId, topY: curTopY, halfW };
        } else {
          h.ridingDragonId = null;
        }
      } else {
        h.ridingDragonId = null;
      }
    } else if (map.rideDragons && map.rideDragons.length > 0) {
      const drg = map.rideDragons.find(d => d.id === h.ridingDragonId);
      if (drg) {
        const prevDs = getRideDragonState(drg, Math.max(0, state.time - dt));
        const curDs  = getRideDragonState(drg, state.time);
        if (Math.abs(h.x - prevDs.x) <= prevDs.halfW + 16 && Math.abs(h.y - prevDs.topY) <= 32) {
          h.x = clamp(h.x + (curDs.x - prevDs.x), minX, maxX);
          h.y = curDs.topY;
          carriedDragon = { kind: 'map', drg, curDs };
        } else {
          h.ridingDragonId = null;
        }
      } else {
        h.ridingDragonId = null;
      }
    } else {
      h.ridingDragonId = null;
    }
  }

  // --- LADDER CLIMBING MODE ---
  if (h.onLadder) {
    const lad = findTouchingLadder(h, mapId);
    if (!lad || h.stun > 0 || h.freeze > 0 || h.downed || h.leapActive || h.swordDashTimer > 0) {
      h.onLadder = false;
    } else {
      h.x = clamp(h.x + h.vx * dt, minX, maxX);
      h.y += h.vy * dt;
      h.onGround = false;
      // Smoothly pull toward ladder rail when actively climbing vertically (signed climbPhase: + up, - down!)
      if (Math.abs(h.vy) > 10) {
        h.x += (lad.x - h.x) * Math.min(1, dt * 10);
        h.climbPhase = (h.climbPhase || 0) + (h.vy < 0 ? 1 : -1) * dt * 10.5;
      }
      // Reached top hatch -> step neatly onto top floor!
      if (lad.landingY !== undefined && !h.vy && h.vx && Math.abs(h.y - lad.landingY) <= 24) {
        h.y = lad.landingY;
        h.onGround = true;
        h.onLadder = false;
      } else if (h.y <= lad.topY + 2 && h.vy < 0) {
        h.y = lad.topY;
        h.vy = 0;
        // A ladder ending in open air has a last rung, not an invisible floor.
        h.onGround = !lad.gripTop;
        h.onLadder = !!lad.gripTop;
      } else if (h.y >= lad.botY && h.vy > 0) {
        h.y = lad.botY;
        h.vy = 0;
        h.onGround = true;
        h.onLadder = false;
      } else if (Math.abs(h.x - lad.x) > lad.w * 0.72) {
        h.onLadder = false;
      }
      return;
    }
  }

  // --- VANGUARD HAMMER R (v10: STRAIGHT-LINE TERRAIN-PIERCING CHARGE TO TARGET AREA!) ---
  if (h.leapActive) {
    h.onLadder = false;
    h.leapTimer = Math.max(0, (h.leapTimer || 0.5) - dt);
    const tx = h.leapTargetX ?? h.x;
    const ty = h.leapTargetY ?? h.y;
    const dx = tx - h.x;
    const dy = ty - h.y;
    const dist = Math.hypot(dx, dy);
    const stepDist = 1420 * dt;
    if (dist <= stepDist + 14 || h.leapTimer <= 0) {
      const safe = ejectFromSolidSlabs(tx, ty, heroH, mapId);
      h.x = safe.x;
      h.y = safe.y;
      h.vx = 0;
      h.vy = 0;
      h.onGround = true;
      onVanguardSlam(h);
      return;
    }
    h.vx = (dx / dist) * 1420;
    h.vy = (dy / dist) * 1420;
    h.x = clamp(h.x + h.vx * dt, minX, maxX);
    h.y = clamp(h.y + h.vy * dt, 100, map.groundY);
    h.onGround = false;
    return;
  }

  // 1. Horizontal step + 100% Solid Platform & Roof Body Side-Face Collision
  const nextX = clamp(h.x + h.vx * dt, minX, maxX);
  let blockedX = false;

  for (const p of map.platforms) {
    // Raised battlements support jumps from below but stop a walk into the tower face.
    if (p.oneWay && !(p.solidLip && wasOnGround)) continue;
    // Allow seamless drop-through (double-tap S) without snagging horizontally on the floor being dropped from!
    if (h.dropThroughTimer > 0 && Math.min(p.y1, p.y2) <= h.dropIgnoreY) continue;
    // Allow seamless ascent/descent onto & off Erdtree branching stairs without snagging on the landing edge
    if (h.activeStair && Math.abs(Math.min(p.y1, p.y2) - Math.min(h.activeStair.y1, h.activeStair.y2)) < 18) {
      continue;
    }
    if (nextX + HERO_HALF_W <= p.x1 || nextX - HERO_HALF_W >= p.x2) continue;
    const clampedX = clamp(nextX, p.x1, p.x2);
    const surfY = getPlatformYAt(p, clampedX);
    const botY = getPlatformBottomY(p, surfY);
    const heroTop = h.y - heroH;

    // A landing at a cliff may overlap a shoulder. Always allow moving away.
    if ((prevX >= p.x2 && nextX > prevX) || (prevX <= p.x1 && nextX < prevX)) continue;

    // Hold diagonal input against the outside of a jump shaft until the feet clear the tiles.
    if (p.shaftEdge && h.vy < 0 && h.y > surfY && (p.shaftEdge === 'right'
      ? prevX >= p.x2 && nextX < prevX : prevX <= p.x1 && nextX > prevX)) {
      blockedX = true;
      break;
    }
    // Slide up the outside of a ledge when steering early during a pad launch.
    if (h.padLaunch && h.y > surfY && (prevX + HERO_HALF_W <= p.x1 || prevX - HERO_HALF_W >= p.x2)) {
      blockedX = true;
      break;
    }

    // Never snag on a sloped ramp, chain, tree root, or steep roof that the hero is ALREADY walking on!
    const isSloped = Math.abs(p.y2 - p.y1) > 2;
    if (wasOnGround && prevX + HERO_HALF_W >= p.x1 - 8 && prevX - HERO_HALF_W <= p.x2 + 8) {
      const prevSurf = getPlatformYAt(p, clamp(prevX, p.x1, p.x2));
      if (Math.abs(prevY - prevSurf) <= ((p.roof || isSloped) ? 34 : 22)) continue;
    }

    if (p.roof) {
      // Never snag horizontally on a background pavilion roof eave while riding a dragon past it!
      if (carriedDragon) continue;
      // Roof side-face / cornice:
      // - Jumping from OUTSIDE a roof corner high enough so head clears above eave (heroTop < surfY - 6) arcs smoothly onto the roof!
      // - Slamming too low directly into the roof cornice/attic stops cleanly!
      if (h.y > surfY + 30 && heroTop >= surfY - 6 && heroTop < botY - 4) {
        blockedX = true;
        break;
      }
    } else {
      // On steep steps the leading shoulder reaches the bridge before the feet.
      // Only bypass that exact shared lip when already supported by its steps.
      if (wasOnGround && !isSloped && prevY > surfY + 28 && heroTop < botY - 4 && map.platforms.some(r =>
        r.steps && prevX >= r.x1 && prevX <= r.x2 && Math.abs(prevY - getPlatformYAt(r, prevX)) < 1 &&
        ((r.x2 === p.x1 && r.y2 === p.y1) || (r.x1 === p.x2 && r.y1 === p.y2)))) continue;
      // Always allow backing out of a narrowing space below a staircase.
      if (p.steps && prevX >= p.x1 && prevX <= p.x2 && surfY < getPlatformYAt(p, prevX)
        && prevY > getPlatformYAt(p, prevX) + 36) continue;
      // Solid floors, bridges, chains, tree roots & stone arches:
      // Allow seamless step-up onto sloped ramps/chains/roots (<= 34px), block walking/leaping straight into a thick solid slab face!
      if (h.y > surfY + (isSloped ? 36 : 28) && heroTop < botY - 4) {
        blockedX = true;
        break;
      }
    }
  }

  // Solid vertical hanging walls / pillars (e.g. Village Watchtower central column — blocks standing heroes; crouch S fits underneath!)
  if (!blockedX && map.walls) {
    const heroTop = h.y - heroH;
    for (const w of map.walls) {
      if (nextX + HERO_HALF_W > w.x && nextX - HERO_HALF_W < w.x + w.w && h.y > w.y + 6 && heroTop < w.y + w.h) {
        blockedX = true;
        break;
      }
    }
  }

  if (!blockedX) {
    h.x = nextX;
  } else {
    h.vx = 0;
    if (h.swordDashTimer > 0) h.swordDashTimer = 0;
    if (h.leapActive) {
      // Blocked cleanly by wall/beam/roof face — cannot phase through!
      h.leapActive = false;
      h.leapTargetId = null;
    }
  }

  if (Math.abs(h.vx) > 22 && h.onGround && h.rollTimer <= 0 && h.spawnPrepTimer <= 0 && h.swordDashTimer <= 0) {
    h.runPhase += dt * (Math.abs(h.vx) * 0.056);
  }

  // 2. Vertical gravity, Swirling Wind Updraft Columns (natural wind-ladders!) & movement
  let inWindUpdraft = false;
  if (!carriedDragon && !h.downed && !h.leapActive && !h.crouching && h.dropThroughTimer <= 0 && h.ultFloatTimer <= 0 && h.swordDashTimer <= 0 && !h.fallPastWind && map.windCurrents) {
    for (const wc of map.windCurrents) {
      const str = isWindCurrentActive(wc, state.time);
      if (str < 0.35) continue;
      if (Math.abs(h.x - wc.x) <= wc.w * 0.56 && h.y >= wc.topY && h.y <= wc.botY) {
        const targetVy = (wc.liftVel || -610) * Math.min(1, str + 0.15);
        h.vy += (targetVy - h.vy) * Math.min(1, dt * 8.5);
        h.onGround = false;
        h.ridingDragonId = null;
        h.airJumpsLeft = 1;
        inWindUpdraft = true;
        break;
      }
    }
  }

  if (h.ultFloatTimer > 0) {
    h.vy = ((prevY - 12) - h.y) * 2;
    h.onGround = false;
  } else if (h.swordDashTimer > 0) {
    h.vy = 0;
  } else if (!inWindUpdraft) {
    h.vy += GRAVITY * dt;
  }
  h.y += h.vy * dt;
  h.onGround = false;

  // 3. Vanguard Hammer R (Xung Phong) mid-air homing — RESPECTS 100% SOLID FLOORS, ARCHES & ROOFS!
  if (h.leapActive && h.leapTargetId) {
    const tgt = heroes.find(t => t.id === h.leapTargetId);
    if (tgt && !tgt.downed) {
      const dxT = tgt.x - h.x;
      h.vx += clamp(dxT * 2.5 - h.vx, -720, 720) * Math.min(1, dt * 4.5);
      // Only trigger mid-air direct slam if clear line-of-sight (no floor/wall/roof between!)
      if (h.vy > -70 && Math.hypot(h.x - tgt.x, h.y - tgt.y) < 58 && !hitTerrainSegment(h.x, h.y - 32, tgt.x, tgt.y - 32, mapId)) {
        h.y = tgt.y;
        h.vy = 0;
        h.onGround = true;
        onVanguardSlam(h);
        return;
      }
    }
  }

  // 4. 100% SOLID UNDERSIDE / CEILING & ROOF SOFFIT COLLISION when moving UP
  //    NO jumping straight up through roofs, stone arches, or solid upper floors!
  //    To climb onto a roof, player MUST jump up outside the 2 outer side corners/edges and arc inward!
  if (h.vy < 0) {
    const prevHead = prevY - heroH;
    const nextHead = h.y - heroH;
    let bestBotY = -Infinity;
    for (const p of map.platforms) {
      if (p.oneWay) continue;
      const padX = HERO_HALF_W * (p.roof ? 0.65 : 0.72);
      if (h.x + padX < p.x1 || h.x - padX > p.x2) continue;
      const surfY = getPlatformYAt(p, clamp(h.x, p.x1, p.x2));
      const botY = getPlatformBottomY(p, surfY);
      // Full slab sweep from below (zero upward tunneling at any framerate!),
      // while heroes jumping off the top (prevY <= surfY + 18) or clearing OVER an outer roof corner (prevHead < surfY - 6) pass cleanly!
      if (prevY > surfY + 18 && prevHead >= surfY - 6 && nextHead <= botY) {
        if (botY > bestBotY) bestBotY = botY;
      }
    }
    if (map.walls) {
      for (const w of map.walls) {
        if (h.x + HERO_HALF_W - 2 <= w.x || h.x - HERO_HALF_W + 2 >= w.x + w.w) continue;
        const wBot = w.y + w.h;
        if (prevY > wBot - 8 && prevHead >= w.y && nextHead <= wBot) {
          if (wBot > bestBotY) bestBotY = wBot;
        }
      }
    }
    if (bestBotY > -Infinity) {
      h.y = bestBotY + heroH + 1;
      h.vy = 0;
      if (h.leapActive) h.vx *= 0.35;
    }
  }

  // 5. SOLID TOP SURFACE LANDING & SMOOTH SLOPE / BRANCHING STAIR WALKING!
  if (h.vy >= 0) {
    let bestPlat = null;
    let bestSurfY = Infinity;

    // A. If currently walking UP or DOWN a branching stair (`h.activeStair`), stay cleanly locked to it until stepping off top/bottom!
    if (h.activeStair) {
      const st = h.activeStair;
      const topY = Math.min(st.y1, st.y2);
      const botY = Math.max(st.y1, st.y2);
      if (h.x >= st.x1 - 16 && h.x <= st.x2 + 16) {
        const stY = getPlatformYAt(st, clamp(h.x, st.x1, st.x2));
        if (Math.abs(h.y - stY) <= 44 || (prevY <= stY + 26 && h.y >= stY - 2)) {
          bestPlat = st;
          bestSurfY = stY;
          // Auto-release stair lock seamlessly upon reaching the flat top landing or flat bottom floor!
          if ((stY <= topY + 2 && !h.wantStairDown) || (stY >= botY - 2 && !h.wantStairUp)) {
            h.activeStair = null;
          }
        } else {
          h.activeStair = null;
        }
      } else {
        h.activeStair = null;
      }
    }

    // B. Normal platforms & ramps (skip `branchStair` when walking horizontally past its base so A/D NEVER gets sucked up accidentally!)
    if (!bestPlat) {
      for (const p of map.platforms) {
        // Sample a joined ramp at the feet, without extending the higher
        // neighbouring slab over it by half a foot at each seam.
        const reach = landingReach(p);
        if (h.x + reach < p.x1 || h.x - reach > p.x2) continue;

        const prevSurfY = getPlatformYAt(p, clamp(prevX, p.x1, p.x2));
        const nextSurfY = getPlatformYAt(p, clamp(h.x, p.x1, p.x2));

        // Double-tap S drop-through: pass cleanly through the current tier while still catching any LOWER tier below!
        if (!p.bottom && h.dropThroughTimer > 0 && nextSurfY <= h.dropIgnoreY) continue;

        if (p.branchStair) {
          const topY = Math.min(p.y1, p.y2);
          const botY = Math.max(p.y1, p.y2);
          // Only catch a branching stair if:
          // - Player explicitly presses W near foot or S near top, OR
          // - Player lands onto the middle of the stairs from mid-air (falling > 18px above bottom & > 18px below top)!
          const midAirLand = !wasOnGround && prevY <= prevSurfY + 18 && h.y >= nextSurfY - 2 && nextSurfY > topY + 18 && nextSurfY < botY - 18;
          if (!h.wantStairUp && !h.wantStairDown && !midAirLand) continue;
        }

        const isSloped = Math.abs(p.y2 - p.y1) > 2;
        const crossedDown = prevY <= prevSurfY + ((p.roof || isSloped) ? 34 : 28) && h.y >= nextSurfY - 2;
        const slopeGlue = wasOnGround && h.vy < 260 && Math.abs(prevY - prevSurfY) <= ((p.roof || isSloped) ? 30 : 18) && Math.abs(nextSurfY - prevY) <= ((p.roof || isSloped) ? 56 : 38);

        if ((crossedDown || slopeGlue) && nextSurfY < bestSurfY) {
          bestSurfY = nextSurfY;
          bestPlat = p;
        }
      }
      if (bestPlat && bestPlat.branchStair) {
        h.activeStair = bestPlat;
      }
    }

    if (bestPlat) {
      h.y = bestSurfY;
      h.vy = 0;
      h.onGround = true;
      h.ridingDragonId = null;
    }

    // C. RIDEABLE CROSS-MAP FARUM DRAGONS (DRAKE & SKY) + SUMMONER DRAGONS ON ĐẢO THIÊN KHÔNG!
    if (!bestPlat && mapId === 'farum' && state.skyDragons && state.skyDragons.length > 0 && h.vy >= 0) {
      for (const d of state.skyDragons) {
        if (h.dropThroughTimer > 0 && d.topY <= h.dropIgnoreY) continue;
        const halfW = d.halfW || 78;
        if (Math.abs(h.x - d.x) <= halfW + 8) {
          const tag = `sky_${d.id}`;
          const ridingThis = carriedDragon && carriedDragon.kind === 'sky' && carriedDragon.id === tag;
          const landedOnBack = prevY <= d.topY + 28 && h.y >= d.topY - 6;
          if (ridingThis || landedOnBack) {
            h.y = d.topY;
            h.vy = 0;
            h.onGround = true;
            h.ridingDragonId = tag;
            break;
          }
        }
      }
    }
    if (!bestPlat && !h.onGround && map.rideDragons && map.rideDragons.length > 0 && h.vy >= 0) {
      for (const drg of map.rideDragons) {
        const ds = getRideDragonState(drg, state.time);
        if (h.dropThroughTimer > 0 && ds.topY <= h.dropIgnoreY) continue;
        if (Math.abs(h.x - ds.x) <= ds.halfW + 6) {
          const ridingThis = carriedDragon && carriedDragon.kind === 'map' && carriedDragon.drg === drg;
          const landedOnBack = prevY <= ds.topY + 26 && h.y >= ds.topY - 6;
          if (ridingThis || landedOnBack) {
            h.y = ds.topY;
            h.vy = 0;
            h.onGround = true;
            h.ridingDragonId = drg.id;
            break;
          }
        }
      }
    }
    if (!bestPlat && !h.onGround && mapId === 'farum' && state.summons && state.summons.length > 0 && h.vy >= 0) {
      for (const sd of state.summons) {
        if (sd.kind !== 'drake' || sd.hp <= 0 || sd.dying || sd.descending || sd.ascending) continue;
        const sc = sd.scale || 1.16;
        const topY = sd.y - 58 * sc;
        const halfW = (sd.team === 'blue' ? 66 : 54) * sc;
        if (h.dropThroughTimer > 0 && topY <= h.dropIgnoreY) continue;
        if (Math.abs(h.x - sd.x) <= halfW + 8) {
          const tag = `summon_${sd.id}`;
          const ridingThis = carriedDragon && carriedDragon.kind === 'summon' && carriedDragon.id === tag;
          const landedOnBack = prevY <= topY + 28 && h.y >= topY - 6;
          if (ridingThis || landedOnBack) {
            h.y = topY;
            h.vy = 0;
            h.onGround = true;
            h.ridingDragonId = tag;
            break;
          }
        }
      }
    }
  } else {
    // Jumping upward detaches cleanly from branching stair & wind dragon
    h.activeStair = null;
    h.ridingDragonId = null;
  }

  // 6. BOTTOM FLOOR vs ENVIRONMENTAL INSTANT-DEATH HAZARDS (Liurnia Abyss & Altus Lava Caldera!)
  // Test lava first. The old invisible fallback floor is below the two
  // painted ledges and must never be used as a landing or revival spot.
  if (map.lavaPit && h.x > map.lavaPit.x1 && h.x < map.lavaPit.x2 && h.y >= map.lavaPit.deathY) {
    if (onHazardDeath) onHazardDeath(h, 'lava');
    return;
  }
  if (map.hasBottomVoid && h.y >= map.groundY) {
    if (onHazardDeath) onHazardDeath(h, 'abyss');
    return;
  }
  if (!map.hasBottomVoid && h.y >= map.groundY) {
    h.y = map.groundY;
    h.vy = 0;
    h.onGround = true;
  }

  if (h.onGround && h.leapActive) {
    onVanguardSlam(h);
  }

  // 7. Wind-Rune Jump Pads (Village)
  if (h.onGround && h.spawnPrepTimer <= 0 && map.jumpPads) {
    for (const jp of map.jumpPads) {
      if (Math.abs(h.x - jp.x) < (jp.halfW ?? 36) && Math.abs(h.y - jp.y) < 14) {
        h.padLaunch = true;
        h.vx = 0;
        h.vy = jp.vy;
        h.onGround = false;
        if (onJumpPad) onJumpPad(jp, h);
        break;
      }
    }
  }
}
