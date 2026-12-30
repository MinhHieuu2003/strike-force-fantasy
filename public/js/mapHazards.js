import { ART_SCALE as K, getPlatformYAt } from './maps.js';
import { HERO_HALF_W, HERO_STAND_H, HERO_CROUCH_H } from './constants.js';

export const FLIGHT = 1.45;
export const FIRE_TIME = 3;
export const FIRE_RADIUS = 68;
export const VENT = { x: 538 * K, y: 287 * K };

// Clear the two bridge lips on the ascent. Land on a real walkable deck
// with room for the whole pool of fire, away from both spawn zones.
export function startEruption(map, time, random = Math.random) {
  const left = random() < .5;
  const deck = map.platforms.find(p => p.key === (left ? 'a' : 'd'));
  const x = (left ? 462 - 117 * random() : 616 + 118 * random()) * K;
  return { x, y: getPlatformYAt(deck, x), start: time, hit: new Set(), landed: false };
}

export function meteorAt(e, time) {
  const t = Math.max(0, Math.min(1, (time - e.start) / FLIGHT));
  const dx = e.x - VENT.x, dy = e.y - VENT.y;
  const lift = 303 * K;
  return {
    x: VENT.x + dx * t, y: VENT.y + dy * t - lift * t * (1 - t),
    angle: Math.atan2(dy - lift * (1 - 2*t), dx),
  };
}

// The flight and the blast share a single direct hit per hero. Walking
// into the embers later refreshes burning without resetting the tick clock.
export function eruptionContact(h, e, ball, impact) {
  const x = ball ? ball.x : e.x, y = ball ? ball.y : e.y;
  const height = h.crouching ? HERO_CROUCH_H : HERO_STAND_H;
  const dx = Math.max(0, Math.abs(h.x - x) - HERO_HALF_W);
  const dy = Math.max(0, y - h.y, h.y - height - y);
  const radius = ball ? 19 : FIRE_RADIUS;
  if ((ball || impact) && dx*dx + dy*dy <= radius*radius && !e.hit.has(h.id)) {
    e.hit.add(h.id);
    return 'hit';
  }
  return !ball && dx < FIRE_RADIUS && h.y >= y - 35 && h.y - height < y + 3 ? 'burn' : null;
}

// A single cosmetic strike terminates at the first painted surface or rod.
export function skyStrike(map) {
  const rod = Math.random() < .25 ? map.lightningRod : null;
  const floors = map.platforms.filter(p => p.x2 - p.x1 > 120);
  const pick = floors[Math.floor(Math.random() * floors.length)];
  const x = rod ? rod.x : pick.x1 + 42 + Math.random() * (pick.x2 - pick.x1 - 84);
  const endY = rod ? rod.y : Math.min(...map.platforms.filter(p => x >= p.x1 && x <= p.x2)
    .map(p => getPlatformYAt(p, x)));
  return { x, endY, cloudY: Math.max(102, endY - 530), cloudW: 242,
    groupId: Math.floor(Math.random()*65536), delay: .95, flashLife: 0, struck: false, isEnvHazard: true };
}
