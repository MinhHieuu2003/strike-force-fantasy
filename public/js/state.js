// Centralized Client, Network, Match, Entity & FX State (v8 — 2D Painted Maps, Ladders, Dropped Hammers, Permanent Cleric HP)

import { CLASSES, SPAWN_PREP_TIME } from './constants.js';
import { getMap } from './maps.js';

let nextHeroId = 1;

export const state = {
  VW: 1280,
  VH: 720,

  screen: 'home', // 'home' | 'lobby' | 'game'
  playMode: '3v3',
  ws: null,
  onlineConnected: false,
  myClientId: 'LOCAL_HOST',
  currentRoom: null,
  remoteInputs: new Map(),
  netSyncTimer: 0,
  rttMs: 0,
  pingTimer: 0,
  desiredWeaponIdx: null,

  practiceOpts: {
    godMode: true,
    infRes: true,
    noCd: true,
    botFight: false,
  },

  activeMapId: 'village',
  heroes: [],
  myHero: null,
  scoreBlue: 0,
  scoreRed: 0,
  matchTimeLeft: 600,
  matchOver: false,
  time: 0,
  screenShake: 0,
  cam: { x: 1200, y: 740, zoom: 1.0, targetZoom: 1.0 },

  projectiles: [],
  droppedHammers: [], // v8: Thrown Vanguard Q Hammers lying on ground waiting to be picked up for -50% CD!
  mageClones: [],     // v10 Mage Q: Arcane blink clone left at origin that explodes after 1.0s!
  smokeZones: [],     // v9 Assassin Q: Smoke Bomb clouds (r=170, 3.0s, stealth + enemy blur + 25% slow!)
  katanaRifts: [],    // v9 Assassin Katana R: Delayed 0.45s 3-slash dimensional rifts along dash line!
  summons: [],        // v10 Summoner: Active Golem, Skeletons, Giant Mythic Dragon!
  golemDrops: [],     // v9 Summoner Runestone R: 0.55s warning telegraph before Colossus Golem crashes down!
  necroPortals: [],   // (kept empty for net backwards-compat)
  healCircles: [],
  blizzardZones: [],
  thunderStrikes: [],
  lightningArcs: [],
  reviveBeams: [],
  shockwaves: [],
  particles: [],
  floatingTexts: [],
  killfeedItems: [],
  healthPickups: [],

  announcerBanner: null,
  outgoingNetEvents: [],
  mapHazardTimer: 4.5,

  keys: {},
  tabHeld: false,
  mouse: { sx: 640, sy: 360, wx: 1200, wy: 740, down: false, rightDown: false },
  pendingActions: {
    q: false, r: false, rRelease: false, f: false,
    tapAttack: false, bowRelease: false, jumpTap: false, dropTap: false,
  },

  uiHooks: {
    onScoreClock: null,
    onKillfeed: null,
    onMatchOver: null,
    onRebuildHud: null,
    onRoomUpdate: null,
    onError: null,
    onNotice: null,
    onMapLoaded: null,
  },
};

export function isRoomHost() {
  return !state.currentRoom || state.currentRoom.hostId === state.myClientId;
}

export function pushNetEvent(ev) {
  if (state.onlineConnected && state.currentRoom && isRoomHost()) {
    state.outgoingNetEvents.push(ev);
  }
}

export function spawnPickupOnSide(side, mapId = state.activeMapId) {
  const map = getMap(mapId);
  const pool = side === 'left' ? map.pickupLeft : map.pickupRight;
  const spot = pool[Math.floor(Math.random() * pool.length)];
  return { side, x: spot.x, y: spot.y, active: true, respawnTimer: 0 };
}

export function createHero(slot, mapId = state.activeMapId, withSpawnPrep = false) {
  const def = CLASSES[slot.cls] || CLASSES.vanguard;
  const map = getMap(mapId);
  const sp = slot.team === 'blue' ? map.spawnBlue : map.spawnRed;
  const spawnX = sp.xMin + Math.random() * (sp.xMax - sp.xMin);

  return {
    id: nextHeroId++,
    slotId: slot.slotId,
    clientId: slot.clientId || null,
    isBot: !!slot.isBot,
    cls: slot.cls,
    team: slot.team,
    name: slot.name,
    weaponIdx: 0,
    x: spawnX,
    y: sp.y,
    vx: 0,
    vy: 0,
    netTargetX: spawnX,
    netTargetY: sp.y,
    netAimAngle: slot.team === 'blue' ? 0 : Math.PI,
    facing: slot.team === 'blue' ? 1 : -1,
    aimAngle: slot.team === 'blue' ? 0 : Math.PI,
    onGround: false,
    onLadder: false,
    ridingDragonId: null,
    activeStair: null,
    wantStairUp: false,
    wantStairDown: false,
    climbPhase: 0,
    crouching: false,
    dropThroughTimer: 0,
    dropIgnoreY: 0,
    blocking: false,

    spawnPrepTimer: withSpawnPrep ? SPAWN_PREP_TIME : 0,
    weaponLocked: false,

    hp: def.maxHp,
    maxHp: def.maxHp,
    bonusMaxHp: 0, // v8 Cleric permanent +20 maxHp per kill!
    res: def.maxRes,
    maxRes: def.maxRes,
    killBoostTimer: 0,

    kills: 0,
    deaths: 0,
    assists: 0,
    damageLog: {},
    lastDamagedBy: null,
    lastHealedBy: null,
    multiKillCount: 0,
    multiKillTimer: 0,

    cdQ: 0,
    cdR: 0,
    cdStealth: 0,
    attackCd: 0,
    attackAnim: 0,
    attackAnimMax: 0.35,

    // v8 Vanguard Weapon States
    qEmpowerTimer: 0,      // Spear Q: 2.0s weapon glow + speed boost!
    swordDashTimer: 0,     // Sword Q: short thrust dash
    swordDashDir: 1,
    swordDashHitIds: null,
    swordSpinTimer: 0,     // Sword R: 3.0s compact horizontal blade whirlwind!
    swordSpinElapsed: 0,
    swordSpinTick: 0,
    spearUltAiming: false, // Spear R: Hold R charge (240..540px) -> Release R guaranteed homing hit!
    spearUltCharge: 0,
    spearThrowAnim: 0,
    hammerAway: false,     // Hammer Q: true while thrown Hammer is flying or sitting on the ground!
    hammerThrowAnim: 0,    // Hammer Q: crisp overhead arm throwing motion!
    bookSnapAnim: 0,       // Cleric Q/R & Summoner Necronomicon Q/R: book snaps CLOSED then immediately OPEN!
    summonGlowAnim: 0,     // Summoner Runestone / Beast Staff Q/R: weapon blazes brightly while summoning!

    // Archer ammo & stealth
    chargingBow: false,
    bowCharge: 0,
    bowStaminaSpent: 0,
    longAmmo: 1, longMax: 1, longReload: 0,
    xbowAmmo: 4, xbowMax: 4, xbowReload: 0,
    shortAmmo: 8, shortMax: 8, shortReload: 0,
    crouchStillTimer: 0,
    stealthMode: 'none',
    stealthLevel: 0,

    // v9 Assassin Mechanics
    airJumpsLeft: 1,            // Double jump mid-air (15 TL)!
    assassinKillSpeedTimer: 0,  // +25% move speed for 2.0s after Kill
    smokeSpeedTimer: 0,         // +28% move speed after Smoke Bomb Q
    inSmokeInvis: false,        // True while Assassin stands hidden inside friendly smoke cloud
    smokeRevealTimer: 0,        // Brief reveal when attacking inside smoke
    smokeBlinded: false,        // True for enemies currently inside enemy smoke cloud (blurred vision!)
    daggerHit2Timer: 0,         // 2nd rapid dagger strike timer
    shurikenRecallReady: false, // True when R Shurikens are out and can be recalled early with 2nd R!
    katanaCombo: 0,             // 0, 1, 2 -> 3rd hit fires 300px Kiếm Khí!
    katanaCounterTimer: 0,      // Q Iaido Counter stance (0.85s — sheathed!)
    katanaCounterStrikeAnim: 0, // Q Counter flash unsheathe draw-slash animation!
    katanaUltWindup: 0,         // R 0.50s crouch windup before 460px flash dash!
    katanaUltAngle: 0,

    // v9/v10 Summoner Mechanics
    summonRecastCd: 0,          // Internal 4s CD for Golem Q2 armor
    commandMark: 0,             // Applied ON enemies hit by Summoner basic attack (4.0s)
    commandMarkOwnerId: null,
    summonTetherActive: false,  // True when Summoner has an active summon within 300px (-12% dmg taken!)
    bleed: 0, bleedTick: 0, bleedSource: null,
    soulCurseTimer: 0,          // v10 Necronomicon R escalating DoT curse -> revives victim as Undead AI Bot for 5s!
    soulCurseElapsed: 0,
    soulCurseTick: 0,
    soulCurseOwnerId: null,
    soulCurseTeam: null,
    isUndeadClone: false,       // True for resurrected 5s Undead AI Bot Ally!
    undeadLife: 0,
    undeadMaxLife: 5.0,
    undeadOwnerId: null,

    // Movement / Skill states
    rollTimer: 0,
    rollDir: 1,
    leapActive: false,
    leapTargetId: null,
    leapTargetX: 0,
    leapTargetY: 0,
    leapTimer: 0,
    ultFloatTimer: 0,

    // Status Effects
    stun: 0,
    freeze: 0,
    slow: 0,
    burn: 0, burnTick: 0, burnSource: null,
    poison: 0, poisonTick: 0, poisonSource: null,
    marked: 0, markedByTeam: null,
    antiHeal: 0,

    // Downed & Hazard state
    downed: false,
    downedTimer: 0,
    hazardDead: false,
    runPhase: 0,
    hitFlash: 0,
    healFlash: 0,
    squashX: 1,
    squashY: 1,
    afterimages: [],

    // Bot AI state
    aiThink: Math.random() * 0.4,
    aiJumpCd: 0,
    aiStrafeDir: Math.random() < 0.5 ? -1 : 1,
    aiPickedSpawnWeapon: false,
  };
}

export function resetMatchWorld(slots, mode, mapId, durationMin) {
  state.playMode = mode;
  state.activeMapId = mapId || 'village';
  state.matchTimeLeft = (durationMin || 10) * 60;
  state.matchOver = false;
  state.scoreBlue = 0;
  state.scoreRed = 0;
  state.desiredWeaponIdx = null;
  state.projectiles = [];
  state.droppedHammers = [];
  state.mageClones = [];
  state.smokeZones = [];
  state.katanaRifts = [];
  state.summons = [];
  state.golemDrops = [];
  state.necroPortals = [];
  state.healCircles = [];
  state.blizzardZones = [];
  state.thunderStrikes = [];
  state.lightningArcs = [];
  state.reviveBeams = [];
  state.shockwaves = [];
  state.particles = [];
  state.floatingTexts = [];
  state.killfeedItems = [];
  state.announcerBanner = null;
  state.outgoingNetEvents = [];
  state.mapHazardTimer = mapId === 'farum' ? 3.8 : 5.0;
  state.remoteInputs.clear();
  state.healthPickups = [
    spawnPickupOnSide('left', state.activeMapId),
    spawnPickupOnSide('right', state.activeMapId),
  ];

  const useSpawnPrep = mode === '3v3';
  state.heroes = slots.map(s => createHero(s, state.activeMapId, useSpawnPrep));
  state.myHero = state.heroes.find(h => h.clientId === state.myClientId) || state.heroes[0];

  if (mode === 'practice') {
    const map = getMap(state.activeMapId);
    // Clean, 100% solid floor Practice positions per team (supports any 0..3 Blue & 0..3 Red custom Practice lobby setup!)
    const presets = {
      liurnia: {
        blue: [{ x: 460, y: 1020 }, { x: 320, y: 1020 }, { x: 600, y: 1020 }],
        red:  [{ x: 1120, y: 1020 }, { x: 1260, y: 1020 }, { x: 1380, y: 1020 }],
      },
      altus: {
        blue: [{ x: 420, y: 1118 }, { x: 300, y: 1118 }, { x: 540, y: 1118 }],
        red:  [{ x: 1140, y: 1122 }, { x: 1220, y: 1122 }, { x: 1300, y: 1122 }],
      },
      erdtree: {
        blue: [{ x: 440, y: 948 }, { x: 320, y: 948 }, { x: 580, y: 948 }],
        red:  [{ x: 1148, y: 948 }, { x: 1200, y: 948 }, { x: 1252, y: 948 }],
      },
      village: {
        blue: [{ x: 480, y: 826 }, { x: 340, y: 855 }, { x: 640, y: 792 }],
        red:  [{ x: 1080, y: 951 }, { x: 1350, y: 983 }, { x: 1690, y: 718 }],
      },
      mountaintop: {
        blue: [{ x: 650, y: 755 }, { x: 540, y: 755 }, { x: 760, y: 755 }],
        red:  [{ x: 1120, y: 1035 }, { x: 1200, y: 1035 }, { x: 1280, y: 1035 }],
      },
      farum: {
        blue: [{ x: 420, y: 1002 }, { x: 300, y: 1002 }, { x: 580, y: 1002 }],
        red:  [{ x: 1140, y: 1002 }, { x: 1260, y: 1002 }, { x: 1850, y: 1002 }],
      },
    };
    const spots = presets[map.id] || presets.village;
    let bi = 0, ri = 0;
    state.heroes.forEach(h => {
      const pool = h.team === 'blue' ? spots.blue : spots.red;
      const idx = h.team === 'blue' ? bi++ : ri++;
      const pt = pool[idx % pool.length];
      h.x = pt.x;
      h.y = pt.y;
      h.netTargetX = h.x;
      h.netTargetY = h.y;
    });
  }

  state.cam.x = state.myHero.x;
  state.cam.y = state.myHero.y - 60;

  if (state.uiHooks.onMapLoaded) state.uiHooks.onMapLoaded(state.activeMapId);
}
