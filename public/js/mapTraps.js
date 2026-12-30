import { ART_SCALE as K, getPlatformYAt } from './maps.js';
import { HERO_HALF_W, HERO_CROUCH_H, HERO_STAND_H } from './constants.js';

const DROP_START = 1.35;
const DROP_TIME = .5;
export const STONE_PERIOD = 7.2;
export const SPIKE_PERIOD = 4.8;
export const SPIKE_UP = 3.55;
export const PORTAL = { x: 69 * K, y: 143 * K };

// Sample the same path for rendering and host collision. The stone falls inside
// the arch, accelerates along the deck, and keeps its momentum past the lip.
export function academyStone(map, time) {
  const elapsed = time % STONE_PERIOD - DROP_START;
  if (elapsed < 0 || elapsed > 4) return null;
  const [deck, ramp] = map.platforms;
  const r = 10 * K;
  const roll = elapsed - DROP_TIME;
  if (roll < 0) {
    const y = PORTAL.y + (deck.y1 - r - PORTAL.y) * (elapsed / DROP_TIME) ** 2;
    return { x: PORTAL.x, y, r, spin: 0 };
  }
  const run = ramp.x2 - PORTAL.x;
  const duration = 2.25;
  const x = PORTAL.x + run * (roll / duration) ** 2;
  let y;
  if (roll <= duration) {
    y = getPlatformYAt(x < ramp.x1 ? deck : ramp, x) - r;
  } else {
    const t = roll - duration;
    const speed = 2 * run / duration;
    const slope = (ramp.y2 - ramp.y1) / (ramp.x2 - ramp.x1);
    y = ramp.y2 - r + speed * slope * t + 690 * t * t;
    if (y - r > map.groundY) return null;
  }
  const cx = roll <= duration ? x : ramp.x2 + 2 * run / duration * (roll - duration);
  return { x: cx, y, r, spin: (cx - PORTAL.x) / r };
}

export const EAST_PORTAL = { x: 1035 * K, y: 161 * K };
export const EAST_OFFSET = STONE_PERIOD / 2;

// Roll west off the library balcony, land on the lower arcade and fall
// between floors 11 and 13. Both rendering and damage sample this path.
export function libraryStone(map, time) {
  if (time < STONE_PERIOD - EAST_OFFSET) return null;
  const t = (time + EAST_OFFSET) % STONE_PERIOD - DROP_START;
  if (t < 0) return null;
  const upper = map.platforms.find(p => p.key === 'balcony');
  const lower = map.platforms.find(p => p.key === 'c');
  const r = 10 * K;
  const y0 = upper.y1 - r, y1 = lower.y1 - r;
  const run = EAST_PORTAL.x - upper.x1;
  const roll = t - DROP_TIME;
  const duration = 2.15;
  let x = EAST_PORTAL.x, y;
  if (roll < 0) {
    y = EAST_PORTAL.y + (y0 - EAST_PORTAL.y) * (t / DROP_TIME) ** 2;
  } else if (roll < duration) {
    x -= run * (roll / duration) ** 2;
    y = y0;
  } else {
    const speed = 2 * run / duration;
    const air = roll - duration;
    const fall = air - (upper.x1 - lower.x1) / speed;
    if (fall > 0) {
      // Carry momentum over the lip, then keep the entire stone inside the chasm.
      x = lower.x1 - 35 * K * (1 - Math.exp(-speed * fall / (35 * K)));
      y = y1 + 920 * fall * fall;
      if (y - r > map.groundY) return null;
    } else {
      x = upper.x1 - speed * air;
      y = Math.min(y1, y0 + 920 * air * air);
    }
  }
  return { x, y, r, spin: (x - EAST_PORTAL.x) / r };
}

// Emit once at the actual transition, even if a frame skips over it.
export function playTrapCues(map, time, dt, play) {
  if (map.id !== 'liurnia' && !map.spikes.length) return;
  // Align both sides of frame boundaries despite floating-point roundoff.
  const crossed = (offset, period) =>
    Math.floor((time + offset + 1e-8) / period) > Math.floor((time - dt + offset + 1e-8) / period);
  if (map.id === 'liurnia' && crossed(-DROP_START - DROP_TIME, STONE_PERIOD)) {
    play('rolling_stone', PORTAL);
  }
  if (map.id === 'liurnia' && crossed(EAST_OFFSET - DROP_START - DROP_TIME, STONE_PERIOD)) {
    play('rolling_stone', EAST_PORTAL);
  }
  for (const p of map.spikes) {
    if (crossed(p.phase - SPIKE_UP, SPIKE_PERIOD)) play('spikes', p);
  }
}

export function updateMapTraps(map, time, heroes, damage) {
  const stone = map.id === 'liurnia' && academyStone(map, time);
  const east = map.id === 'liurnia' && libraryStone(map, time);
  if (!stone && !east && !map.spikes.length) return;
  for (const h of heroes) {
    if (h.downed || h.spawnPrepTimer > 0) continue;
    const head = h.y - (h.crouching ? HERO_CROUCH_H : HERO_STAND_H);
    for (const ball of [stone, east]) {
      if (!ball) continue;
      const key = ball === east ? 'lastLibraryStone' : 'lastStone';
      const cycle = Math.floor((time + (ball === east ? EAST_OFFSET : 0)) / STONE_PERIOD);
      const dx = Math.max(0, Math.abs(h.x - ball.x) - HERO_HALF_W);
      const dy = Math.max(0, ball.y - h.y, head - ball.y);
      if (dx * dx + dy * dy <= ball.r ** 2 && h[key] !== cycle) {
        h[key] = cycle;
        damage(h, null, 30, { noBackstab: true, color: '#7dd3fc' });
      }
    }
    for (const p of map.spikes) {
      const t = time + p.phase;
      if (t % SPIKE_PERIOD < SPIKE_UP || h.x + HERO_HALF_W <= p.x ||
          h.x - HERO_HALF_W >= p.x + p.w || h.y <= p.y || head >= p.y + p.h) continue;
      const last = h.spikeHits ??= new Map();
      const cycle = Math.floor(t / SPIKE_PERIOD);
      if (last.get(p) !== cycle) {
        last.set(p, cycle);
        damage(h, null, 18, { noBackstab: true, color: '#ffb268' });
      }
    }
  }
}
