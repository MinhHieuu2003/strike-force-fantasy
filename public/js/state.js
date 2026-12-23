// Centralized Client, Network, Match, Entity & FX State (v6 Three.js 3400x1200 Edition)

import { CLASSES, SPAWN_PREP_TIME } from './constants.js';
import { getMap } from './maps.js';

let nextHeroId = 1;

export const state = {
  // Viewport dimensions
  VW: 1280,
  VH: 720,

  // Client navigation & network state
  screen: 'home', // 'home' | 'lobby' | 'game'
  playMode: '3v3', // '3v3' | 'practice'
  ws: null,
  onlineConnected: false,
  myClientId: 'LOCAL_HOST',
  currentRoom: null,
  remoteInputs: new Map(),
  netSyncTimer: 0,
  rttMs: 0,
  pingTimer: 0,

  // Non-host local desired weapon index during spawn prep
  desiredWeaponIdx: null,

  // Practice Sandbox options
  practiceOpts: {
    godMode: true,
    infRes: true,
    noCd: true,
    botFight: false,
  },

  // Active Match state
  activeMapId: 'village',
  heroes: [],
  myHero: null,
  scoreBlue: 0,
  scoreRed: 0,
  matchTimeLeft: 600,
  matchOver: false,
  time: 0,
  screenShake: 0,
  cam: { x: 600, y: 700, zoom: 1.0, targetZoom: 1.0 },

  // Live world entities & VFX
  projectiles: [],
  shieldWalls: [],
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

  // Epic Announcer banner state
  announcerBanner: null,

  // Reliable one-shot events queued by Host & flushed to peers on 30Hz snapshots
  outgoingNetEvents: [],

  // Input state (double-tap S drop-through restored!)
  keys: {},
  tabHeld: false,
  mouse: { sx: 640, sy: 360, wx: 640, wy: 700, down: false, rightDown: false },
  pendingActions: {
    q: false, r: false, f: false,
    tapAttack: false, bowRelease: false,
    dropTap: false, spearRelease: false,
  },

  // Callbacks wired by UI & Three.js scene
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
  if (state.onlineConnected && state.playMode === '3v3' && isRoomHost()) {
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
    crouching: false,
    dropTimer: 0, // Restored double-tap S drop-through timer!
    blocking: false,

    // 5s Base Spawn Prep & Weapon Lock
    spawnPrepTimer: withSpawnPrep ? SPAWN_PREP_TIME : 0,
    weaponLocked: false,

    // Vitals & Resources
    hp: def.maxHp,
    maxHp: def.maxHp,
    res: def.maxRes,
    maxRes: def.maxRes,
    killBoostTimer: 0,

    // KDA & Multi-Kill tracking
    kills: 0,
    deaths: 0,
    assists: 0,
    damageLog: {},
    lastHealedBy: null,
    multiKillCount: 0,
    multiKillTimer: 0,

    // Cooldowns & Attack animation
    cdQ: 0,
    cdR: 0,
    cdStealth: 0,
    attackCd: 0,
    attackAnim: 0,
    attackAnimMax: 0.35,

    // v6 Vanguard Empower & 3 Weapon Ultimates
    qEmpowerTimer: 0,      // Q empowers next basic attack of Sword / Spear / Hammer (+dmg & self-heal!)
    rComboWindow: 0,       // 3.0s window for Sword R stage 2 circular AoE spin!
    swordDashTimer: 0,     // Sword R stage 1 straight thrust dash
    swordDashDir: 1,
    swordDashHitIds: null,
    swordSpinTimer: 0,     // Sword R stage 2 360° circular AoE spin visual
    spearUltAiming: false, // Spear R hold-mouse range charging mode
    spearUltCharge: 0,     // 0..1 charge (280px -> 1020px)

    // Archer ammo & 2-tier stealth ('none' | 'stealth' | 'invisible')
    chargingBow: false,
    bowCharge: 0,
    bowStaminaSpent: 0,
    longAmmo: 1, longMax: 1, longReload: 0,
    xbowAmmo: 4, xbowMax: 4, xbowReload: 0,
    shortAmmo: 8, shortMax: 8, shortReload: 0,
    crouchStillTimer: 0,
    stealthMode: 'none',
    stealthLevel: 0,

    // Movement / Skill states
    rollTimer: 0,
    rollDir: 1,
    leapActive: false,
    leapTargetId: null,
    ultFloatTimer: 0,

    // Status Effects
    stun: 0,
    freeze: 0,
    slow: 0,
    burn: 0, burnTick: 0, burnSource: null,
    poison: 0, poisonTick: 0, poisonSource: null,
    marked: 0, markedByTeam: null,
    antiHeal: 0,

    // Downed & Visual polish
    downed: false,
    downedTimer: 0,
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
  state.shieldWalls = [];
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
  state.remoteInputs.clear();
  state.healthPickups = [
    spawnPickupOnSide('left', state.activeMapId),
    spawnPickupOnSide('right', state.activeMapId),
  ];

  const useSpawnPrep = mode === '3v3';
  state.heroes = slots.map(s => createHero(s, state.activeMapId, useSpawnPrep));
  state.myHero = state.heroes.find(h => h.clientId === state.myClientId) || state.heroes[0];

  if (mode === 'practice') {
    state.heroes[0].x = 920; state.heroes[0].y = 635;
    if (state.heroes[1]) { state.heroes[1].x = 760; state.heroes[1].y = 635; }
    if (state.heroes[2]) { state.heroes[2].x = 1620; state.heroes[2].y = 720; }
    if (state.heroes[3]) { state.heroes[3].x = 1840; state.heroes[3].y = 720; }
    state.heroes.forEach(h => { h.netTargetX = h.x; h.netTargetY = h.y; });
  }

  state.cam.x = state.myHero.x;
  state.cam.y = state.myHero.y - 70;

  if (state.uiHooks.onMapLoaded) state.uiHooks.onMapLoaded(state.activeMapId);
}
