// Centralized Client, Network, Match, Entity & FX State (v7 — Solid Maps, Hazards & Refined Skills)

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
  cam: { x: 600, y: 740, zoom: 1.0, targetZoom: 1.0 },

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

  announcerBanner: null,
  outgoingNetEvents: [],

  // Input state (NO double-tap S! Added rHeld & rRelease for Vanguard Spear Hold-R Ultimate!)
  keys: {},
  tabHeld: false,
  mouse: { sx: 640, sy: 360, wx: 640, wy: 740, down: false, rightDown: false },
  pendingActions: {
    q: false, r: false, rRelease: false, f: false,
    tapAttack: false, bowRelease: false,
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
    blocking: false,

    spawnPrepTimer: withSpawnPrep ? SPAWN_PREP_TIME : 0,
    weaponLocked: false,

    hp: def.maxHp,
    maxHp: def.maxHp,
    res: def.maxRes,
    maxRes: def.maxRes,
    killBoostTimer: 0,

    kills: 0,
    deaths: 0,
    assists: 0,
    damageLog: {},
    lastDamagedBy: null, // { id, t } for environmental Lava/Abyss kill credit!
    lastHealedBy: null,
    multiKillCount: 0,
    multiKillTimer: 0,

    cdQ: 0,
    cdR: 0,
    cdStealth: 0,
    attackCd: 0,
    attackAnim: 0,
    attackAnimMax: 0.35,

    // v7 Vanguard Weapon-Specific Q & R states:
    qEmpowerTimer: 0,      // Spear Q: 2.0s weapon glow empowering next basic thrust
    swordDashTimer: 0,     // Sword Q: short thrust dash
    swordDashDir: 1,
    swordDashHitIds: null,
    swordSpinTimer: 0,     // Sword R: 3.0s mobile horizontal sword spin!
    swordSpinElapsed: 0,
    swordSpinTick: 0,
    spearUltAiming: false, // Spear R: hold R to raise spear & grow lock range -> release R to hurl guaranteed hit!
    spearUltCharge: 0,
    spearThrowAnim: 0,     // Post-release spear throwing follow-through pose!

    // Archer ammo & stealth ('none' | 'stealth' | 'invisible')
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

    // Downed & Hazard death state
    downed: false,
    downedTimer: 0,
    hazardDead: false, // If killed by Lava/Abyss, cannot be revived inside hazard!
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
    const map = getMap(state.activeMapId);
    // Safe elevated practice coordinates that work cleanly on ALL 4 maps (even Liurnia abyss & Altus lava!)
    if (map.id === 'liurnia') {
      state.heroes[0].x = 880; state.heroes[0].y = 900;
      if (state.heroes[1]) { state.heroes[1].x = 740; state.heroes[1].y = 900; }
      if (state.heroes[2]) { state.heroes[2].x = 1580; state.heroes[2].y = 890; }
      if (state.heroes[3]) { state.heroes[3].x = 1820; state.heroes[3].y = 890; }
    } else if (map.id === 'altus') {
      state.heroes[0].x = 840; state.heroes[0].y = 720;
      if (state.heroes[1]) { state.heroes[1].x = 690; state.heroes[1].y = 720; }
      if (state.heroes[2]) { state.heroes[2].x = 1640; state.heroes[2].y = 890; }
      if (state.heroes[3]) { state.heroes[3].x = 1800; state.heroes[3].y = 890; }
    } else {
      state.heroes[0].x = 880; state.heroes[0].y = 720;
      if (state.heroes[1]) { state.heroes[1].x = 730; state.heroes[1].y = 720; }
      if (state.heroes[2]) { state.heroes[2].x = 1600; state.heroes[2].y = 820; }
      if (state.heroes[3]) { state.heroes[3].x = 1810; state.heroes[3].y = 820; }
    }
    state.heroes.forEach(h => { h.netTargetX = h.x; h.netTargetY = h.y; });
  }

  state.cam.x = state.myHero.x;
  state.cam.y = state.myHero.y - 75;

  if (state.uiHooks.onMapLoaded) state.uiHooks.onMapLoaded(state.activeMapId);
}
