// node tools/map-effects.mjs
import assert from 'node:assert/strict';
import { audio } from '../public/js/audio.js';
import { state, resetMatchWorld } from '../public/js/state.js';
import { buildWorldSnapshot, applyWorldSnapshot } from '../public/js/net.js';
import { getMap, ART_SCALE as K } from '../public/js/maps.js';
import { libraryStone, updateMapTraps } from '../public/js/mapTraps.js';
import { VENT, startEruption, FLIGHT, FIRE_TIME, FIRE_RADIUS, meteorAt, skyStrike } from '../public/js/mapHazards.js';
import { updateCombatSystems, updateHero } from '../public/js/combat.js';

audio.play = audio.playAnnouncer = () => {};
function reset(map) {
  resetMatchWorld(['blue','red'].map((team,slotId)=>({team,slotId,cls:'vanguard'})), '3v3', map, 10);
  for (const h of state.heroes) h.spawnPrepTimer=0;
  return state.heroes;
}

const academy = getMap('liurnia');
const floor = key => academy.platforms.find(p=>p.key===key);
assert.equal(academy.spawnBlue.y, floor('ground').y1);
assert.equal(libraryStone(academy,0),null);
for(const hz of [30,60,120,144]) {
  const [blue,red]=reset('liurnia');
  Object.assign(red,{x:900*K,y:floor('balcony').y1});
  let contacts=0, abyss=false, lower=false;
  for(let i=0;i<15*hz;i++){
    const time=i/hz;
    const stone=libraryStone(academy,time);
    if(stone && stone.x < floor('c').x1 && stone.y > floor('c').y1) {
      assert(stone.x+stone.r<floor('c').x1 && stone.x-stone.r>floor('b').x2);
      abyss=true;
    }
    if(stone && stone.y+stone.r===floor('c').y1) lower=true;
    updateMapTraps(academy,time,[blue,red],hero=>{
      assert.equal(hero,red);
      contacts++;
    });
  }
  assert(abyss && lower);
  assert.equal(contacts,2);
}
const [patient]=reset('erdtree');
function distinct() {
  assert.equal(state.healthPickups.length,6);
  assert.equal(new Set(state.healthPickups.filter(p=>p.active).map(p=>p.x+','+p.y)).size,6);
}
for(let i=0;i<48;i++){
  distinct();
  const p=state.healthPickups[i%6];
  Object.assign(patient,{x:p.x,y:p.y+36,hp:patient.maxHp-1});
  updateCombatSystems(.01);
  assert(!p.active && p.respawnTimer===4.5);
  updateCombatSystems(4.49); assert(!p.active);
  updateCombatSystems(.02); assert(p.active);
}
distinct();
const altus=getMap('altus');
for(const left of [true,false]) {
  const [h,late]=reset('altus');
  assert.equal(state.healthPickups.length,2);
  const e=state.eruption=startEruption(altus,0,()=>left ? .1 : .9);
  assert.equal(e.x<VENT.x,left);
  const deck=altus.platforms.find(p=>p.key===(left?'a':'d'));
  assert(e.x-FIRE_RADIUS>=deck.x1 && e.x+FIRE_RADIUS<=deck.x2 && e.y===deck.y1);
  assert.equal(meteorAt(e,FLIGHT).x,e.x);
  Object.assign(h,{x:e.x,y:e.y});
  Object.assign(late,{x:e.x+FIRE_RADIUS+60,y:e.y});
  state.time=FLIGHT+.001;
  updateCombatSystems(.01);
  assert.equal(h.maxHp-h.hp,32);
  assert(h.burn>0 && !late.burn);
  late.x=e.x;
  state.time=FLIGHT+2.99;
  updateCombatSystems(.01);
  assert.equal(late.hp,late.maxHp);
  assert(late.burn>0);
  assert.equal(h.maxHp-h.hp,32);
  const snapshot=JSON.parse(JSON.stringify(buildWorldSnapshot()));
  state.time=FLIGHT+FIRE_TIME+.01;
  updateCombatSystems(.01);
  assert.equal(state.eruption,null);
  // A late entrant should take the regular damage ticks after the fire fades.
  for (let i=0; i<60; i++) updateHero(late,1/120,()=>{});
  assert.equal(late.maxHp-late.hp,10);
  for (let i=0; i<180; i++) updateHero(late,1/120,()=>{});
  assert.equal(late.maxHp-late.hp,30);
  assert.equal(late.burn,0);
  applyWorldSnapshot(snapshot);
  assert.equal(state.eruption.x,e.x);
  assert.equal(state.eruption.start,e.start);
}
// Exercise actual timed launches through a complete cycle and a second launch.
reset('altus');
let launches=0;
for(let frame=1;frame<=17*60;frame++){
  state.time=frame/60;
  const before=state.eruption;
  updateCombatSystems(1/60);
  if (!before && state.eruption) launches++;
}
assert.equal(launches,2);
const [p,q]=reset('farum');
assert.equal(state.eruption,null);
const storm=skyStrike(getMap('farum'));
assert(storm.endY>storm.cloudY);
storm.delay=0;
state.thunderStrikes=[storm];
p.x=q.x=storm.x;
updateCombatSystems(.01);
assert(storm.struck && !state.lightningArcs.length);
assert.equal(p.hp,p.maxHp); assert.equal(q.hp,q.maxHp);
const snap=JSON.parse(JSON.stringify(buildWorldSnapshot()));
applyWorldSnapshot(snap);
assert.equal(state.thunderStrikes[0].endY,storm.endY);
state.thunderStrikes=[{team:p.team,owner:p,x:p.x,delay:0,dmg:64,hitRadius:78}];
updateCombatSystems(.01);
assert.equal(q.hp,q.maxHp-64);
console.log('PASS: two stone cycles at 4 frame rates, six distinct heals, volcanic blast and lingering burn on both sides, snapshots, harmless weather and damaging spell lightning');

