// Sloped Platform & Spawn-Wall Physics + Double-Tap S Drop-Through + Exact Line-Segment Collision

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

// Smooth slope-aware physics + restored Double-Tap S drop-through!
export function stepHeroPhysics(h, dt, mapId, heroes, onVanguardSlam, onJumpPad) {
  const map = getMap(mapId);
  const wasOnGround = h.onGround;
  const prevX = h.x;
  const prevY = h.y;

  // 1. Horizontal step + Spawn Wall collision
  const nextX = clamp(h.x + h.vx * dt, 70, WORLD_W - 70);
  let blockedX = false;
  const heroH = h.crouching ? HERO_CROUCH_H : HERO_STAND_H;
  for (const w of map.spawnWalls) {
    const heroTop = h.y - heroH;
    if (h.y > w.y + 8 && heroTop < w.y + w.h && nextX + HERO_HALF_W > w.x && nextX - HERO_HALF_W < w.x + w.w) {
      blockedX = true;
      break;
    }
  }
  if (!blockedX) h.x = nextX;
  else {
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
    h.vy = 0; // Straight sword dash glides level!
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
      h.vx += clamp(dxT * 2.5 - h.vx, -740, 740) * Math.min(1, dt * 4.5);
      if (h.vy > -70 && Math.hypot(h.x - tgt.x, h.y - tgt.y) < 56) {
        h.y = tgt.y;
        h.vy = 0;
        h.onGround = true;
        onVanguardSlam(h);
        return;
      }
    }
  }

  // 4. Landing & smooth walking on sloped platforms (skipped during double-tap S dropTimer!)
  if (h.vy >= 0 && h.dropTimer <= 0) {
    let bestPlat = null;
    let bestSurfY = Infinity;

    for (const p of map.platforms) {
      if (h.x < p.x1 - 5 || h.x > p.x2 + 5) continue;

      const prevSurfY = getPlatformYAt(p, clamp(prevX, p.x1, p.x2));
      const nextSurfY = getPlatformYAt(p, clamp(h.x, p.x1, p.x2));

      if (h.leapActive && h.leapTargetId) {
        const tgt = heroes.find(t => t.id === h.leapTargetId);
        if (tgt && tgt.y > nextSurfY + 46) continue;
      }

      const crossedDown = prevY <= prevSurfY + 14 && h.y >= nextSurfY - 2;
      const slopeGlue = wasOnGround && h.vy < 190 && Math.abs(prevY - prevSurfY) <= 12 && Math.abs(nextSurfY - prevY) <= 26;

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

  // 5. Standing on top of Spawn Walls
  if (h.vy >= 0 && !h.onGround) {
    for (const w of map.spawnWalls) {
      if (h.x + 12 >= w.x && h.x - 12 <= w.x + w.w && prevY <= w.y + 12 && h.y >= w.y) {
        h.y = w.y;
        h.vy = 0;
        h.onGround = true;
        break;
      }
    }
  }

  // 6. Ground Floor (never dropped through!)
  if (h.y >= GROUND_Y) {
    h.y = GROUND_Y;
    h.vy = 0;
    h.onGround = true;
  }

  if (h.onGround && h.leapActive) {
    onVanguardSlam(h);
  }

  // 7. Wind-Rune Jump Pads
  if (h.onGround && h.y >= GROUND_Y - 2 && h.spawnPrepTimer <= 0) {
    for (const jp of map.jumpPads) {
      if (Math.abs(h.x - jp.x) < 34) {
        h.vy = jp.vy;
        h.onGround = false;
        if (onJumpPad) onJumpPad(jp, h);
        break;
      }
    }
  }
}
