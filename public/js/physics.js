// Solid Sloped Platform Physics (NO clipping through walkways! NO Double-Tap S!)
// Handles:
// - Smooth slope ascent & descent + gentle step-up at ramp junctions
// - Solid ceiling underside collision (cannot jump UP through solid beams!)
// - Solid side-face collision (cannot walk horizontally through solid beams!)
// - Instant-death Hazard detection for Liurnia Bottom Abyss & Altus Central Lava Pit!

import {
  WORLD_W, GROUND_Y, GRAVITY, HERO_HALF_W, HERO_STAND_H, HERO_CROUCH_H,
  HERO_HEAD_STAND, HERO_HEAD_CROUCH, HERO_HEAD_R,
} from './constants.js';
import { getMap, getPlatformYAt } from './maps.js';

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function rectHitPoint(r, x, y, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

export function getHeadPos(h) {
  return {
    x: h.x + h.facing * 2,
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
  const th = p.thickness || 22;
  const minX = Math.min(p.x1, p.x2) - 4, maxX = Math.max(p.x1, p.x2) + 4;
  const minY = Math.min(p.y1, p.y2) - 4, maxY = Math.max(p.y1, p.y2) + th + 4;
  if (Math.max(x1, x2) < minX || Math.min(x1, x2) > maxX || Math.max(y1, y2) < minY || Math.min(y1, y2) > maxY) {
    return false;
  }
  if (Math.abs(dy) < 0.5) {
    return segmentIntersectsRect(x1, y1, x2, y2, { x: p.x1, y: p.y1, w: dx, h: th });
  }
  const cos = dx / len;
  const sin = dy / len;
  const lx1 = (x1 - p.x1) * cos + (y1 - p.y1) * sin;
  const ly1 = -(x1 - p.x1) * sin + (y1 - p.y1) * cos;
  const lx2 = (x2 - p.x1) * cos + (y2 - p.y1) * sin;
  const ly2 = -(x2 - p.x1) * sin + (y2 - p.y1) * cos;
  return segmentIntersectsRect(lx1, ly1, lx2, ly2, { x: 0, y: 0, w: len, h: th });
}

export function hitTerrainSegment(x1, y1, x2, y2, mapId) {
  const map = getMap(mapId);
  for (const w of map.spawnWalls) {
    if (segmentIntersectsRect(x1, y1, x2, y2, w)) return w;
  }
  for (const p of map.platforms) {
    if (segmentIntersectsSlopedPlatform(x1, y1, x2, y2, p)) return p;
  }
  return null;
}

// Solid sloped-walkway physics (heroes NEVER pass through beams, ceilings, or walls!)
export function stepHeroPhysics(h, dt, mapId, heroes, onVanguardSlam, onJumpPad, onHazardDeath) {
  const map = getMap(mapId);
  const wasOnGround = h.onGround;
  const prevX = h.x;
  const prevY = h.y;
  const heroH = h.crouching ? HERO_CROUCH_H : HERO_STAND_H;

  // 1. Horizontal step + Solid Spawn Wall & Platform Side-Face Collision
  const nextX = clamp(h.x + h.vx * dt, 70, WORLD_W - 70);
  let blockedX = false;

  // Spawn walls
  for (const w of map.spawnWalls) {
    const heroTop = h.y - heroH;
    if (h.y > w.y + 8 && heroTop < w.y + w.h && nextX + HERO_HALF_W > w.x && nextX - HERO_HALF_W < w.x + w.w) {
      blockedX = true;
      break;
    }
  }

  // Solid platform side faces (allow seamless stepping up onto slopes <= 24px above feet, block running straight into the side of a thick beam!)
  if (!blockedX) {
    for (const p of map.platforms) {
      if (nextX + HERO_HALF_W <= p.x1 || nextX - HERO_HALF_W >= p.x2) continue;
      const clampedX = clamp(nextX, p.x1, p.x2);
      const surfY = getPlatformYAt(p, clampedX);
      const botY = surfY + (p.thickness || 22);
      const heroTop = h.y - heroH;
      // Only block horizontally if hero's body genuinely overlaps the slab's thickness AND feet are well below top (> 24px)
      if (h.y > surfY + 24 && heroTop < botY - 4) {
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
  }

  if (Math.abs(h.vx) > 22 && h.onGround && h.rollTimer <= 0 && h.spawnPrepTimer <= 0 && h.swordDashTimer <= 0) {
    h.runPhase += dt * (Math.abs(h.vx) * 0.056);
  }

  // 2. Vertical gravity & movement
  if (h.ultFloatTimer > 0) {
    h.vy = ((prevY - 12) - h.y) * 2;
    h.onGround = false;
  } else if (h.swordDashTimer > 0) {
    h.vy = 0;
  } else {
    h.vy += GRAVITY * dt;
  }
  h.y += h.vy * dt;
  h.onGround = false;

  // 3. Vanguard Hammer R (Xung phong) mid-air homing & contact trigger
  if (h.leapActive && h.leapTargetId) {
    const tgt = heroes.find(t => t.id === h.leapTargetId);
    if (tgt && !tgt.downed) {
      const dxT = tgt.x - h.x;
      h.vx += clamp(dxT * 2.6 - h.vx, -760, 760) * Math.min(1, dt * 4.5);
      if (h.vy > -70 && Math.hypot(h.x - tgt.x, h.y - tgt.y) < 58) {
        h.y = tgt.y;
        h.vy = 0;
        h.onGround = true;
        onVanguardSlam(h);
        return;
      }
    }
  }

  // 4. SOLID UNDERSIDE / CEILING COLLISION when moving UP (prevents jumping through beams!)
  if (h.vy < 0 && !h.leapActive) {
    const prevHead = prevY - heroH;
    const nextHead = h.y - heroH;
    for (const p of map.platforms) {
      if (h.x + HERO_HALF_W * 0.75 < p.x1 || h.x - HERO_HALF_W * 0.75 > p.x2) continue;
      const surfY = getPlatformYAt(p, clamp(h.x, p.x1, p.x2));
      const botY = surfY + (p.thickness || 22);
      if (prevHead >= botY - 8 && nextHead <= botY) {
        h.y = botY + heroH + 1;
        h.vy = 0;
        break;
      }
    }
  }

  // 5. SOLID TOP SURFACE LANDING & SMOOTH SLOPE WALKING (NO drop-through!)
  if (h.vy >= 0) {
    let bestPlat = null;
    let bestSurfY = Infinity;

    for (const p of map.platforms) {
      if (h.x + HERO_HALF_W * 0.6 < p.x1 || h.x - HERO_HALF_W * 0.6 > p.x2) continue;

      const prevSurfY = getPlatformYAt(p, clamp(prevX, p.x1, p.x2));
      const nextSurfY = getPlatformYAt(p, clamp(h.x, p.x1, p.x2));

      // Skip upper bridge ONLY if Vanguard Hammer Ult is leaping down onto a lower enemy
      if (h.leapActive && h.leapTargetId) {
        const tgt = heroes.find(t => t.id === h.leapTargetId);
        if (tgt && tgt.y > nextSurfY + 48) continue;
      }

      const crossedDown = prevY <= prevSurfY + 24 && h.y >= nextSurfY - 2;
      const slopeGlue = wasOnGround && h.vy < 210 && Math.abs(prevY - prevSurfY) <= 14 && Math.abs(nextSurfY - prevY) <= 28;

      if ((crossedDown || slopeGlue) && nextSurfY < bestSurfY) {
        bestSurfY = nextSurfY;
        bestPlat = p;
      }
    }

    if (bestPlat) {
      h.y = bestSurfY;
      h.vy = 0;
      h.onGround = true;
    }
  }

  // 6. Standing on top of Spawn Walls
  if (h.vy >= 0 && !h.onGround) {
    for (const w of map.spawnWalls) {
      if (h.x + 12 >= w.x && h.x - 12 <= w.x + w.w && prevY <= w.y + 14 && h.y >= w.y) {
        h.y = w.y;
        h.vy = 0;
        h.onGround = true;
        break;
      }
    }
  }

  // 7. BOTTOM FLOOR vs ENVIRONMENTAL INSTANT-DEATH HAZARDS!
  if (map.hasBottomVoid) {
    // Liurnia: ENTIRE bottom is a lethal misty abyss!
    if (h.y >= GROUND_Y + 45) {
      if (onHazardDeath) onHazardDeath(h, 'abyss');
      return;
    }
  } else if (map.lavaPit && h.x > map.lavaPit.x1 + 8 && h.x < map.lavaPit.x2 - 8) {
    // Altus: Center bottom is an active volcanic lava pit!
    if (h.y >= GROUND_Y - 6) {
      if (onHazardDeath) onHazardDeath(h, 'lava');
      return;
    }
  } else if (h.y >= GROUND_Y) {
    // Normal safe solid ground
    h.y = GROUND_Y;
    h.vy = 0;
    h.onGround = true;
  }

  if (h.onGround && h.leapActive) {
    onVanguardSlam(h);
  }

  // 8. Wind-Rune Jump Pads (works on ground OR elevated stone decks like Liurnia & Altus!)
  if (h.onGround && h.spawnPrepTimer <= 0) {
    for (const jp of map.jumpPads) {
      if (Math.abs(h.x - jp.x) < 36 && Math.abs(h.y - jp.y) < 12) {
        h.vy = jp.vy;
        h.onGround = false;
        if (onJumpPad) onJumpPad(jp, h);
        break;
      }
    }
  }
}
