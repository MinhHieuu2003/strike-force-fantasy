// Run from the repository root with Node 22.7+ using node tools/map-regression.mjs
import assert from 'node:assert/strict';
import { MAPS, ART_SCALE as K, getPlatformYAt } from '../public/js/maps.js';
import { state, createHero } from '../public/js/state.js';
import { audio } from '../public/js/audio.js';
import { GRAVITY, profile } from '../public/js/constants.js';
import { getBodyBox, hitTerrainSegment, stepHeroPhysics } from '../public/js/physics.js';
import { triggerAttack, updateHero, updateCombatSystems } from '../public/js/combat.js';

audio.play = () => {};
state.playMode = '3v3';
const sampleStep = process.argv.includes('--dense') ? 1 : 12;
let dt;
let hero;
let drops = 0;
let spawns = 0;
let climbs = 0;

function start(id, x, y, options = {}) {
  state.activeMapId = id;
  state.time = 2;
  state.particles = [];
  state.healthPickups = [];
  state.pendingActions = {};
  hero = Object.assign(createHero({ team: 'blue', cls: 'vanguard' }, id), { x, y, onGround: true }, options);
  state.heroes = [hero];
  state.myHero = hero;
}

function move(keys, seconds = dt) {
  state.keys = { Space: keys.includes('j'), KeyA: keys.includes('a'), KeyD: keys.includes('d'), KeyW: keys.includes('w'), KeyS: keys.includes('s') };
  // The keyboard handler converts the second press to a single-frame edge.
  state.pendingActions.dropTap = keys.includes('!');
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    state.time += dt;
    updateHero(hero, dt);
  }
}

function check(ok, action) {
  assert.ok(ok, `${1 / dt} FPS ${state.activeMapId} ${action} at (${hero.x}, ${hero.y})`);
}

for (const fps of [30, 60, 120, 144]) {
  dt = 1 / fps;
  function on(id, num, x) {
    const p = MAPS[id].platforms.find(p => p.num === num && x*K >= p.x1 && x*K <= p.x2);
    assert.ok(p, id + ' floor ' + num);
    start(id, x*K, getPlatformYAt(p, x*K));
    return p;
  }
  function landed(id, num) {
    return hero.onGround && MAPS[id].platforms.some(p => p.num === num &&
      hero.x >= p.x1 && hero.x <= p.x2 && hero.y === getPlatformYAt(p, hero.x));
  }
  function jumpTo(x, floor) {
    move('j');
    for (let j = 0; j < fps * 2 && !hero.onGround; j++) {
      const dx = x - hero.x / K;
      move(Math.abs(dx) < 2 ? '' : dx > 0 ? 'd' : 'a');
    }
    check(landed('altus', floor), 'jump to floor ' + floor);
  }
  for (const [floor, x, key, end] of [[27,265,'d',30], [30,488,'a',27]]) {
    on('village', floor, x);
    for (let j = 0; j < fps * 3; j++) {
      const prev = hero.x;
      move(key);
      check(hero.onGround && hero.x !== prev, 'walk under thatched eave ' + key);
      if (hero.x / K > 488 || hero.x / K < 265) break;
    }
    check(landed('village', end), 'cross village bridge ' + key);
  }
  for (const [startX, key, dir] of [[558,'d',1],[675,'a',-1]]) {
    on('village', 10, startX);
    for (let j = 0; j < fps * 2 && (hero.x / K - startX) * dir < 115; j++) {
      const before = hero.x;
      move(key);
      check(hero.onGround && (hero.x - before) * dir > 0, 'walk across east boulder');
      check(hero.y >= 291*K && hero.y <= 317*K, 'feet follow rock silhouette');
    }
    check(landed('village', 10) && (hero.x/K - startX)*dir >= 115, 'back on dirt');
  }
  check(!hitTerrainSegment(560*K,289*K,670*K,289*K,'village'), 'shot clears boulder');
  check(hitTerrainSegment(620*K,289*K,620*K,292*K,'village')?.num === 25, 'shot hits rock crest');
  on('altus', 1, 207);
  jumpTo(181, 25);
  jumpTo(178, 5);
  on('altus', 19, 828);
  jumpTo(870, 29);
  jumpTo(922, 27);
  jumpTo(872, 26);
  move('d', .84);
  check(landed('altus', 27), 'walk off left tower');
  move('d', 1);
  check(landed('altus', 27), 'stop at right tower lip');
  jumpTo(1040, 28);
  move('a', 1.7);
  check(landed('altus', 27), 'stop at left tower lip');
  jumpTo(875, 26);
  for (const p of MAPS.altus.platforms.filter(p => p.num >= 26)) {
    const x = (p.x1 + p.x2) / 2;
    check(hitTerrainSegment(x, p.y1 - 5, x, p.y1 + 5, 'altus') === p, 'gate hit ' + p.num);
  }
  for (const [num, x, dir, dest] of [
    [21, 189, 'd', [22]], [22, 282, 'a', [21]], [9, 353, 'd', [20]], [20, 454, 'a', [9,10]],
  ]) {
    on('liurnia', num, x);
    move('j'+dir);
    for (let j=0; j<fps*2 && !hero.onGround; j++) move(dir);
    check(hero.onGround && MAPS.liurnia.platforms.some(p => dest.includes(p.num) &&
      hero.x>=p.x1 && hero.x<=p.x2 && hero.y===getPlatformYAt(p,hero.x)), 'jump '+num+' to '+dest);
  }
  start('liurnia', 225*K, 279*K, {onGround:false});
  move('', 1.1);
  check(hero.hazardDead, 'abyss');
  for (let n of [10,15,16,17,18,19,20,21,22,23,24,25,26]) {
    for (const p of MAPS.village.platforms.filter(p=>p.num===n)) {
      const x=(p.x1+p.x2)/2;
      start('village', x, getPlatformYAt(p,x));
      move('s!');
      check(hero.onGround && !hero.dropThroughTimer, 'bottom '+n);
    }
  }
  for (const [x,key,dir] of [[517,'d',1],[573,'a',-1]]) {
    on('village',36,x);
    move(key,.45); move('j'+key); move(key,1.35);
    check((hero.x/K-545)*dir<0,'blocked by post');
    move('s'+key,1.25);
    check((hero.x/K-545)*dir>13,'crawl under post');
  }
  for (const [n,x,key,to] of [[12,378,'d',13],[14,684,'a',13],[13,436,'a',11],[13,620,'d',15]]) {
    on('altus',n,x);
    move(key,.96);
    const p=MAPS.altus.platforms.find(p=>p.num===to);
    check(hero.onGround && hero.x>=p.x1 && hero.x<=p.x2 && hero.y===p.y1, 'chain '+n+' to '+to);
  }
  for (const p of MAPS.altus.platforms.filter(p => p.steps)) {
    const x=(p.x1+p.x2)/2, y=getPlatformYAt(p,x);
    check(hitTerrainSegment(x,y-1,x,y+1,'altus')===p,'chain surface');
    check(!hitTerrainSegment(x,y+p.thickness+2,x,y+p.thickness+4,'altus'),'clear under chain');
  }
  on('altus',25,180);move('s!'); move('',.7);
  check(hero.y===296*K,'drop off stacked crates');
  on('erdtree',1,45);move('d',10);
  check(hero.onGround && hero.x>990*K && hero.y===215*K,'cross the bridge');
  on('erdtree',11,532);move('w',2.45);move('',.2);
  check(hero.onLadder && hero.y===145*K,'grip top');
  move('s',.71);move('d',.25);
  check(hero.onGround && hero.y===220*K,'middle exit');
  on('liurnia',1,69);
  const hp = hero.hp;
  state.time=1.3;
  for(let j=0;j<fps*3;j++){state.time+=dt;updateCombatSystems(dt)}
  check(hero.hp===hp-30,'single rolling stone hit');
  on('village',37,540);
  const beforeSpike=hero.hp;
  for (let j=0;j<fps;j++){state.time+=dt;updateCombatSystems(dt)}
  check(hero.hp===beforeSpike-18,'single spike hit');

  for (const map of Object.values(MAPS)) {
    for (const ladder of map.ladders) {
      start(map.id, ladder.x, ladder.botY);
      // Keep the east academy updraft active while exiting the ladder.
      state.time = 11;
      for (let i = 0; i < fps * 3 && hero.y > ladder.topY; i++) move('w');
      move('', .25);
      check(hero.y === ladder.topY && (ladder.gripTop ? hero.onLadder : hero.onGround), 'ladder top');
      move('s', 2.4);
      check(hero.y === ladder.botY && hero.onGround && !hero.onLadder, 'ladder base');
      climbs++;
    }
    for (const pad of map.jumpPads) {
      const edge = (pad.halfW ?? 36) - 1;
      const key = pad.x < 1200 ? 'a' : 'd';
      for (const offset of [-edge, 0, edge]) {
        start(map.id, pad.x + offset, pad.y);
        move('');
        check(hero.padLaunch, 'pad activation ' + pad.x);
        let apex = hero.y;
        for (let i = 0; i < fps * 2 && !hero.onGround; i++) {
          move(key);
          apex = Math.min(apex, hero.y);
        }
        const height = pad.vy ** 2 / (2 * GRAVITY);
        check(pad.y - apex >= height - 30 && hero.y < pad.y - 40 && !hero.downed, 'pad clearance ' + pad.x);
      }
    }
    for (const wc of map.windCurrents ?? []) {
      for (const offset of [-.55, 0, .55]) {
        start(map.id, wc.x + offset * wc.w, wc.botY, { onGround: false });
        state.time += (wc.cyclePeriod ?? 0) - (wc.cyclePhase ?? 0);
        for (let i = 0; i < fps * 2 && hero.y > wc.topY; i++) move('');
        check(hero.y <= wc.topY, 'updraft ' + wc.x);
      }
    }
    for (const zone of [map.spawnBlue, map.spawnRed]) {
      for (let i = 0; i <= 20; i++) {
        start(map.id, zone.xMin + (zone.xMax - zone.xMin) * i / 20, zone.y,
          { onGround: false, spawnPrepTimer: 5 });
        move('', .45);
        check(hero.onGround && !hero.downed, 'spawn');
        spawns++;
      }
    }
    for (const p of map.platforms) {
      for (let x = p.x1; x <= p.x2; x += sampleStep) {
        start(map.id, x, getPlatformYAt(p, x));
        move('s!');
        if (!hero.dropThroughTimer) continue;
        drops++;
        move('', 1.34);
        check(!hero.hazardDead, 'unsafe drop from ' + x);
        check(hero.onGround, 'airborne after drop from ' + x);
        const before = hero.x;
        move('a', .13);
        if (hero.x === before) move('d', .13);
        check(hero.x !== before, 'wedged after drop from ' + x);
      }
    }
  }
}
console.log(`PASS: 6 maps at 30/60/120/144 FPS, ${spawns} spawns, ${drops} accepted drops, ${climbs} ladder round trips`);

const { academyStone } = await import('../public/js/mapTraps.js');
const { buildWorldSnapshot, applyWorldSnapshot } = await import('../public/js/net.js');
const { findNearestSafePlatformSpot } = await import('../public/js/physics.js');
const { resetMatchWorld } = await import('../public/js/state.js');
const { updateBotAI } = await import('../public/js/ai.js');
const { stepVisualFX } = await import('../public/js/combat.js');

const academy = MAPS.liurnia;
const bank = n => academy.platforms.find(p => p.num === n);
let cleared = 0;
for (let t = 0; t < 7.2; t += 1/240) {
  const b = academyStone(academy, t);
  if (!b || b.y + b.r < bank(21).y1 || b.y - b.r > bank(22).y1) continue;
  assert.ok(b.x - b.r > bank(21).x2 && b.x + b.r < bank(22).x1, 'whole stone clears the lip');
  cleared++;
}
assert.ok(cleared > 0);
for (let x of [449, 509, 552, 618, 628]) {
  const spot = findNearestSafePlatformSpot(x*K, 1260, 'altus');
  assert.ok(MAPS.altus.platforms.some(p => p.x1 <= spot.x && p.x2 >= spot.x &&
    getPlatformYAt(p,spot.x) === spot.y), 'rescue onto actual terrain');
}

audio.playAnnouncer = () => {};
const slots = ['vanguard','mage','archer','assassin','cleric','summoner'].map((cls,i) =>
  ({ name: cls, cls, team: i < 3 ? 'blue' : 'red', slotId: i+1, isBot: true }));
let seed = 626;
const random = Math.random;
Math.random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
for (const m of Object.values(MAPS)) {
  resetMatchWorld(slots, '3v3', m.id, 10);
  state.keys = {};
  state.myHero = null; // Exercise all six bots, including the first slot.
  state.mapHazardTimer = state.skyDragonTimer = 0;
  let near = false;
  for (let i = 0; i < 2400; i++) {
    const dt = 1/60;
    state.time += dt;
    for (const h of state.heroes) {
      updateHero(h,dt,updateBotAI);
      assert.ok(Number.isFinite(h.x+h.y));
      if (!h.downed && state.heroes.some(e => e.team !== h.team && !e.downed &&
        Math.hypot(h.x-e.x,h.y-e.y)<520)) near = true;
    }
    updateCombatSystems(dt);
    stepVisualFX(dt);
    if (i === 0) {
      if (m.id === 'mountaintop') assert.ok(state.blizzardZones.some(z=>z.noDamage));
      if (m.id === 'farum') assert.ok(state.skyDragons.length && state.thunderStrikes.some(s=>s.isEnvHazard));
    }
  }
  assert.ok(near, m.id+' teams can meet');
  const snapshot = JSON.parse(JSON.stringify(buildWorldSnapshot()));
  state.time = 0;
  applyWorldSnapshot(snapshot);
  assert.equal(state.time, 40);
}
Math.random = random;
console.log('PASS: rolling stone, rescue, weather, dragons, six 3v3 simulations and snapshot clocks');

// Check both sides of the actual damage boundary, facing either direction.
for (const [cls, weaponIdx, reach, damage] of [
  ['vanguard',0,110,38], ['vanguard',1,175,31], ['vanguard',2,184,56],
  ['assassin',0,90,20], ['assassin',2,98,34],
]) {
  for (const offset of [-1,1]) for (const facing of [-1,1]) {
    resetMatchWorld([{ ...slots[0], cls }, slots[3]], 'practice', 'erdtree', 10);
    const [h, enemy] = state.heroes;
    Object.assign(h, { x: 1300, y: 324*K, aimAngle: facing === 1 ? 0 : Math.PI,
      weaponIdx, facing, onGround: true });
    Object.assign(enemy, { x: h.x + facing * (reach * profile.reach + offset),
      y: h.y, facing: -facing, onGround: true });
    assert.equal(getBodyBox(h).w, 36);
    assert.equal(getBodyBox(h).h, 80);
    const before = enemy.hp;
    triggerAttack(h);
    assert.equal(before - enemy.hp, offset < 0 ? damage : 0, cls + ' weapon ' + weaponIdx);
  }
}
resetMatchWorld([slots[0]], 'practice', 'farum', 10);
state.skyDragonTimer = 0;
updateCombatSystems(1/120);
const dragon = state.skyDragons[0];
assert.equal(dragon.halfW, (dragon.species === 'sky' ? 92 : 68) * profile.pet);
Object.assign(dragon, { x: 900, prevX: 898, prevTopY: 290, topY: 290 });
Object.assign(state.myHero, { x: 898, y: 290, vx: 0, vy: 0, onGround: true,
  ridingDragonId: 'sky_' + dragon.id });
stepHeroPhysics(state.myHero, 1/120, 'farum', state.heroes);
assert.equal(state.myHero.x, dragon.x);
assert.equal(state.myHero.y, dragon.topY);
console.log('PASS: hero proportions, 20 melee boundaries and dragon ride');
