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

// Emit once at the actual transition, even if a frame skips over it.
export function playTrapCues(map, time, dt, play) {
  if (map.id !== 'liurnia' && !map.spikes.length) return;
  // Align both sides of frame boundaries despite floating-point roundoff.
  const crossed = (offset, period) =>
    Math.floor((time + offset + 1e-8) / period) > Math.floor((time - dt + offset + 1e-8) / period);
  if (map.id === 'liurnia' && crossed(-DROP_START - DROP_TIME, STONE_PERIOD)) {
    play('rolling_stone', PORTAL);
  }
  for (const p of map.spikes) {
    if (crossed(p.phase - SPIKE_UP, SPIKE_PERIOD)) play('spikes', p);
  }
}

export function updateMapTraps(map, time, heroes, damage) {
  const stone = map.id === 'liurnia' && academyStone(map, time);
  if (!stone && !map.spikes.length) return;
  for (const h of heroes) {
    if (h.downed || h.spawnPrepTimer > 0) continue;
    const head = h.y - (h.crouching ? HERO_CROUCH_H : HERO_STAND_H);
    if (stone) {
      const cycle = Math.floor(time / STONE_PERIOD);
      const dx = Math.max(0, Math.abs(h.x - stone.x) - HERO_HALF_W);
      const dy = Math.max(0, stone.y - h.y, head - stone.y);
      if (dx * dx + dy * dy <= stone.r ** 2 && h.lastStone !== cycle) {
        h.lastStone = cycle;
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
