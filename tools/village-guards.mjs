import assert from 'node:assert/strict';
import { state, resetMatchWorld } from '../public/js/state.js';
import { CREATURE_SHEET_DEFAULTS } from '../public/js/assets2d.js';
import { audio } from '../public/js/audio.js';
import { triggerSkillQ, updateCombatSystems } from '../public/js/combat.js';
import { ART_SCALE as K, MAPS } from '../public/js/maps.js';
import { SPIKE_UP, SPIKE_PERIOD, updateMapTraps } from '../public/js/mapTraps.js';

audio.play = audio.playAnnouncer = () => {};
const map = MAPS.village;
for (const p of map.spikes) {
  const h = { x: p.x + p.w / 2, y: p.y + p.h };
  const hits = [];
  const step = time => updateMapTraps(map, time - p.phase, [h], (_, __, damage) => hits.push(damage));
  step(SPIKE_UP - .01);
  assert.equal(hits.length, 0);
  step(SPIKE_UP + .01);
  step(SPIKE_PERIOD - .01);
  step(SPIKE_PERIOD + .01);
  assert.deepEqual(hits, [18]);
  step(SPIKE_PERIOD + SPIKE_UP + .01);
  assert.deepEqual(hits, [18, 18]);
}

for (const fps of [30, 60, 120, 144]) {
  const dt = 1 / fps;
  for (const direction of [1, -1]) {
    for (const kind of ['skel_melee', 'skel_archer']) {
      const archer = kind === 'skel_archer';
      const blue = direction === 1;
      resetMatchWorld([
        { cls: 'summoner', team: blue ? 'blue' : 'red', slotId: 1, name: 'owner' },
        { cls: 'vanguard', team: blue ? 'red' : 'blue', slotId: 2, name: 'target' },
      ], '3v3', 'erdtree', 10);
      const [owner, target] = state.heroes;
      Object.assign(owner, { x: 1500, y: 324*K, facing: direction, spawnPrepTimer: 0, weaponIdx: 1 });
      Object.assign(target, { x: 1500 + (archer ? 165 : 92)*direction, y: owner.y, spawnPrepTimer: 0 });
      triggerSkillQ(owner);
      assert.equal(state.summons.length, 2);
      const guard = state.summons.find(s => s.kind === kind);
      state.summons = [guard];
      const { impactIdx, fps: clipFps } = CREATURE_SHEET_DEFAULTS[kind].clips.attack;
      const before = target.hp;
      let contact;
      for (let i = 0; i < fps*3 && before === target.hp; i++) {
        state.time += dt;
        const pending = guard.attackPending;
        updateCombatSystems(dt);
        if (pending && !guard.attackPending) {
          contact = guard.animTime;
          if (archer) assert.ok(state.projectiles.some(p => p.kind === 'bone_arrow' && p.vx*direction > 0));
        }
      }
      assert.ok(Math.abs(contact - impactIdx / clipFps) <= dt + 1e-6, kind + ' impact at ' + fps);
      assert.equal(before - target.hp, archer ? 15 : 18);
      guard.life = 0;
      updateCombatSystems(dt);
      assert.equal(guard.animState, 'death');
      for (let i = 0; i < fps*2; i++) updateCombatSystems(dt);
      assert.ok(!state.summons.includes(guard));
    }
  }
}
console.log('PASS: both spike cycles and 16 guard attack, damage and death cases');
