// node tools/audio-regression.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLASSES } from '../public/js/constants.js';
import { playTrapCues, SPIKE_PERIOD, STONE_PERIOD } from '../public/js/mapTraps.js';
import { MAP_LIST, getMap } from '../public/js/maps.js';
import { resetMatchWorld, state } from '../public/js/state.js';
import { triggerAnnouncer, updateCombatSystems, updateHero, triggerAttack, triggerSkillQ, triggerUltR, launchVanguardSpearUlt } from '../public/js/combat.js';
import { buildWorldSnapshot, applyWorldSnapshot } from '../public/js/net.js';
import { audio } from '../public/js/audio.js';
import { CASTS, EFFECTS } from '../public/js/audioPalette.js';
import { SOUNDS } from '../public/js/mapSources.js';
import { CUES } from '../public/js/audioCues.js';

const src = name => readFileSync(new URL('../public/js/' + name + '.js', import.meta.url), 'utf8');
for (const mod of ['combat', 'summons', 'ui', 'audio']) {
  for (const [, key] of src(mod).matchAll(/(?:playSfx|audio\.play)\('([^']+)'/g)) {
    assert(key === 'cast' || EFFECTS[key], mod + '/' + key);
  }
}
const files = [...MAP_LIST.map(m => m.id), 'lobby', 'cues'].map(name =>
  readFileSync(new URL('../public/assets/audio/' + name + '.mp3', import.meta.url)));
assert(files.every(f => f.length > 0 && files.filter(a => a.equals(f)).length === 1));
const recipes = Object.values(CASTS).flatMap(pair => [pair.Q, pair.R]);
assert.equal(new Set(recipes.map(r => JSON.stringify(r))).size, 36);
for (const layers of [...recipes, ...Object.values(EFFECTS)]) {
  for (const [key, speed, gain] of layers) assert(CUES[key] && speed > 0 && gain > 0, key);
}

for (const { id } of MAP_LIST) assert(CUES[id], 'ambience ' + id);
for (const {key,points} of Object.values(SOUNDS)) {
  assert(CUES[key] && CUES[key][1]>0);
  assert(points.every(([x,y,gain])=>x>0 && y>0 && gain>0 && gain<=1));
}
for (const fps of [30, 60, 144]) {
  for (const [id, period] of [['village', SPIKE_PERIOD], ['liurnia', STONE_PERIOD]]) {
    const map = getMap(id);
    const traps = [];
    for (let tick = 1; tick <= Math.round(2 * period * fps); tick++) {
      playTrapCues(map, tick / fps, 1 / fps, key => traps.push(key));
    }
    assert.equal(traps.length, id === 'village' ? map.spikes.length * 2 : 4, id + ' at ' + fps);
    assert(traps.every(k => EFFECTS[k]));
  }
}

const heard = [];
audio.play = (name, event) => heard.push({ name, event });
function setup(cls, index) {
  state.myClientId = 'host';
  state.currentRoom = { hostId: 'host' };
  state.onlineConnected = true;
  resetMatchWorld([
    { cls, team: 'blue', clientId: 'host', slotId: 1 },
    { cls: 'vanguard', team: 'red', clientId: 'other', slotId: 2 },
    { cls: 'archer', team: 'blue', slotId: 3 },
  ], '3v3', 'village', 10);
  state.heroes.forEach((h, i) => Object.assign(h, {
    x: 1500 + 105*i, y: 900, facing: 1, aimAngle: 0, spawnPrepTimer: 0,
  }));
  heard.length = 0;
  state.outgoingNetEvents = [];
  const hero = state.heroes[0];
  hero.weaponIdx = index;
  return hero;
}

// Only the dragon summon may play the arrival sting and roar.
for (const key of ['dragonFanfare', 'dragonRoar']) {
  assert.equal(CASTS.beast_staff.R.filter(([sample]) => sample === key).length, 1);
  assert.equal([...recipes, ...Object.values(EFFECTS)].flat().filter(([sample]) => sample === key).length, 1);
}
const roarDelay = CASTS.beast_staff.R.find(([key]) => key === 'dragonRoar')[3];
assert(roarDelay > 0 && roarDelay < CUES.summonerR[1]);

const voices = new Set();
const weapons = new Set();
for (const [cls, def] of Object.entries(CLASSES)) {
  for (const [index, weapon] of def.weapons.entries()) {
    const user = setup(cls, index);
    triggerAttack(user, 1);
    assert(heard.length && EFFECTS[heard[0].name], weapon.id);
    weapons.add(heard[0].name);
    for (const slot of ['Q', 'R']) {
      const h = setup(cls, index);
      const fire = () => slot === 'Q' ? triggerSkillQ(h, null, 1605, 875) : triggerUltR(h, 1605, 875);
      h.stun = 1;
      fire();
      assert.equal(heard.length, 0);
      h.stun = 0;
      fire();
      if (weapon.id === 'spear' && slot === 'R') {
        assert(!heard.some(e => e.event.voice));
        launchVanguardSpearUlt(h, 1605, 875);
      }
      if (cls === 'mage' && slot === 'R') {
        assert(h.mageUltCastTimer > 0 && !heard.some(e => e.name === 'cast'));
        for (let i = 0; i < 95 && h.mageUltCastTimer > 0; i++) updateHero(h, 1/120, () => {});
      }
      const casts = heard.filter(e => e.name === 'cast');
      assert.equal(casts.length, 1, weapon.id + slot);
      const cue = casts[0].event;
      assert.equal(cue.weapon, weapon.id);
      assert.equal(cue.voice, cls + slot);
      assert(CUES[cue.voice] && CASTS[cue.weapon][cue.slot]);
      voices.add(cue.voice);
      const snapshot = JSON.parse(JSON.stringify(buildWorldSnapshot()));
      assert(!buildWorldSnapshot().ev);
      heard.length = 0;
      state.myClientId = 'other';
      state.myHero = state.heroes[1];
      applyWorldSnapshot(snapshot);
      assert.deepEqual(heard.filter(e => e.name === 'cast'), casts);
      assert.equal(state.outgoingNetEvents.length, 0);
    }
  }
}
assert.equal(voices.size, 12);
assert.equal(weapons.size, 18);
// A hammer that exits the arena has no pickup to restore the hand sprite.
const thrower = setup('vanguard', 2);
thrower.x = 38;
thrower.aimAngle = Math.PI;
triggerSkillQ(thrower, null, 0, thrower.y);
assert(thrower.hammerAway);
updateCombatSystems(1/60);
assert(!thrower.hammerAway && !state.droppedHammers.length);

const mage = setup('mage', 0);
mage.res = 0;
triggerUltR(mage);
triggerSkillQ(mage);
assert.equal(heard.length, 0);
const rogue = setup('assassin', 0);
state.heroes[1].downed = true;
triggerUltR(rogue, 1605, 875);
assert.equal(heard.length, 0);
// A local banner must produce one matching announcer event on each peer.
const calls = [];
audio.playAnnouncer = kind => calls.push([state.myClientId, kind]);
for (const kind of ['double', 'triple', 'clean']) {
  assert(CUES[kind]?.[1] > 0);
  const h = setup('vanguard', 0);
  triggerAnnouncer(kind, h.name, h.team);
  const snapshot = JSON.parse(JSON.stringify(buildWorldSnapshot()));
  assert(!buildWorldSnapshot().ev);
  state.myClientId = 'other';
  state.myHero = state.heroes[1];
  applyWorldSnapshot(snapshot);
  assert.deepEqual(calls.splice(0), [['host', kind], ['other', kind]]);
}
console.log('PASS: double, triple and clean announcements on host and client');
console.log('PASS: 6 map themes, lobby, 18 weapons, 12 voice cues, 36 cast events on host and client, rejected casts and spear release');

