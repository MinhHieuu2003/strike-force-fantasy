// Node 22.7+ — run with node tools/skill-cards.mjs
import assert from 'node:assert/strict';
import { CLASSES, getDynamicSkillMeta } from '../public/js/constants.js';
import { resetMatchWorld, state } from '../public/js/state.js';
import { triggerSkillQ, triggerUltR, updateCombatSystems } from '../public/js/combat.js';
import { audio } from '../public/js/audio.js';

for (const [cls, def] of Object.entries(CLASSES)) {
  assert.deepEqual(def.skills.map(s => s.slot), ['Q', 'R', 'P']);
  for (const [idx, w] of def.weapons.entries()) {
    for (const { slot } of def.skills) {
      const meta = getDynamicSkillMeta(cls, idx, slot);
      assert.equal(meta.id, w.id);
      assert.ok(meta.name && meta.description, cls + '/' + w.id + '/' + slot);
      assert.equal(!!meta.passive, slot === 'P');
      if (slot !== 'P') {
        assert.ok(meta.cost);
        assert.equal(meta.cd, slot === 'Q' ? w.qCd ?? def.cdQ : w.ultCd ?? def.cdR);
      }
    }
  }
}
assert.equal(getDynamicSkillMeta('summoner', 2, 'Q', 'red').name, 'Đàn quạ');
assert.equal(getDynamicSkillMeta('summoner', 2, 'Q', 'blue').name, 'Đàn bồ câu');

audio.play = audio.playAnnouncer = () => {};
function duel(cls, distance) {
  resetMatchWorld([
    { cls, team: 'blue', slotId: 1, name: cls },
    { cls: 'vanguard', team: 'red', slotId: 2, name: 'target' },
  ], '3v3', 'erdtree', 10);
  const [hero, target] = state.heroes;
  Object.assign(hero, { x: 1500, y: 1208, facing: 1, aimAngle: 0, spawnPrepTimer: 0 });
  Object.assign(target, { x: hero.x + distance, y: hero.y, facing: -1, spawnPrepTimer: 0 });
  return [hero, target];
}

function checkHit(cls, slot, distance, expected) {
  const [hero, target] = duel(cls, distance);
  const before = target.hp;
  if (slot === 'Q') triggerSkillQ(hero);
  else triggerUltR(hero, target.x, target.y);
  if (cls === 'archer') {
    // Isolate the center projectile and hit the body, not the head.
    assert.equal(state.projectiles.length, 3);
    const arrow = state.projectiles[1];
    arrow.y = hero.y - 28;
    state.projectiles = [arrow];
  }
  for (let i = 0; i < 150 && target.hp === before; i++) updateCombatSystems(1/120);
  assert.equal(before - target.hp, expected, cls + '/' + slot);
  assert.ok(getDynamicSkillMeta(cls, 0, slot).description.includes(String(expected)));
}

checkHit('archer', 'R', 300, 38);
checkHit('assassin', 'R', 120, 102);
checkHit('mage', 'Q', 50, 30);
checkHit('cleric', 'Q', 50, 11);
checkHit('summoner', 'Q', 58, 18);
console.log('PASS: all skill cards, team-specific names and five combat damage samples');
