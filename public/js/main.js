// Main Bootstrap — Three.js 3D Engine + Crisp 2D HUD Overlay + Double-Tap S + 60/144fps Loop

import { state, isRoomHost } from './state.js';
import { audio } from './audio.js';
import { updateHero, updateCombatSystems, stepVisualFX, buildLocalInput, finishMatch } from './combat.js';
import { updateBotAI } from './ai.js';
import { connectWebSocket, sendWS, buildWorldSnapshot, stepClientInterpolation } from './net.js';
import { ThreeGameEngine } from './three/scene.js';
import { Map3DBuilder } from './three/mapBuilder.js';
import { Character3DManager } from './three/characters.js';
import { Vfx3DManager } from './three/vfx.js';
import { renderHudOverlay } from './hudOverlay.js';
import {
  bindClientUI, setResizeCallback, showScreen, renderLobby,
  begin3v3MatchFromRoom, updatePlayerHUD, updateScoreAndClock,
  requestWeaponSelect, renderKdaOverlay,
} from './ui.js';

const webglCanvas = document.getElementById('webglCanvas');
const hudCanvas = document.getElementById('hudCanvas');
const hudCtx = hudCanvas.getContext('2d');

// Initialize Three.js 3D Rendering Subsystems
const engine = new ThreeGameEngine(webglCanvas);
const mapBuilder = new Map3DBuilder(engine.scene);
const charManager = new Character3DManager(engine.scene);
const vfxManager = new Vfx3DManager(engine.scene);

let lastSTapMs = 0; // Double-tap S detector restored!

function resizeCanvases() {
  const w = Math.max(560, window.innerWidth);
  const h = Math.max(400, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.VW = w;
  state.VH = h;

  hudCanvas.width = Math.floor(w * dpr);
  hudCanvas.height = Math.floor(h * dpr);
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  engine.resize(w, h);
}

window.addEventListener('resize', resizeCanvases);
setResizeCallback(resizeCanvases);

// Wire Three.js Map Rebuilder whenever match/practice loads a map!
state.uiHooks.onMapLoaded = (mapId) => {
  engine.applyBiomeLighting(mapId);
  mapBuilder.build(mapId);
  charManager.clearAll();
};

function syncMouseWorld() {
  const pt = engine.screenToWorld2D(state.mouse.sx, state.mouse.sy);
  state.mouse.wx = pt.wx;
  state.mouse.wy = pt.wy;
}

function updateWorld(dt) {
  if (state.onlineConnected) {
    state.pingTimer += dt;
    if (state.pingTimer >= 3.0) {
      state.pingTimer = 0;
      sendWS({ type: 'ping_rtt', t: performance.now() });
    }
  }

  if (state.screen !== 'game') return;
  state.time += dt;
  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 28);

  // Keep world mouse accurate as camera smoothly tracks
  syncMouseWorld();

  // Non-Host Online Client: 30Hz input stream + smooth 60/144fps interpolation!
  if (state.onlineConnected && state.playMode === '3v3' && !isRoomHost()) {
    state.netSyncTimer += dt;
    if (state.netSyncTimer >= 0.033 && state.myHero) {
      state.netSyncTimer = 0;
      sendWS({ type: 'player_input', input: buildLocalInput(state.myHero) });
      state.pendingActions = { q: false, r: false, f: false, tapAttack: false, bowRelease: false, dropTap: false, spearRelease: false };
    }
    stepClientInterpolation(dt);
    stepVisualFX(dt);
    engine.updateCamera(dt);
    updatePlayerHUD();
    return;
  }

  if (state.playMode === '3v3' && !state.matchOver) {
    state.matchTimeLeft = Math.max(0, state.matchTimeLeft - dt);
    updateScoreAndClock();
    if (state.matchTimeLeft <= 0) {
      finishMatch(state.scoreBlue > state.scoreRed ? 'blue' : (state.scoreRed > state.scoreBlue ? 'red' : 'draw'));
    }
  }

  state.heroes.forEach(h => updateHero(h, dt, updateBotAI));
  updateCombatSystems(dt);
  stepVisualFX(dt);

  if (state.onlineConnected && state.playMode === '3v3' && isRoomHost()) {
    state.netSyncTimer += dt;
    if (state.netSyncTimer >= 0.033) {
      state.netSyncTimer = 0;
      sendWS({ type: 'world_snapshot', snap: buildWorldSnapshot() });
    }
  }

  engine.updateCamera(dt);
  updatePlayerHUD();
}

// --- KEYBOARD & MOUSE INPUTS (Double-Tap S Restored! Hold Tab = KDA!) ---
window.addEventListener('keydown', (e) => {
  if (state.screen !== 'game') return;

  if (e.code === 'Tab') {
    e.preventDefault();
    if (!state.tabHeld) {
      state.tabHeld = true;
      renderKdaOverlay();
    }
    return;
  }

  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }

  // Double-Tap S (or ArrowDown) within 330ms drops down through platform!
  if ((e.code === 'KeyS' || e.code === 'ArrowDown') && !e.repeat) {
    const now = performance.now();
    if (now - lastSTapMs < 330) {
      state.pendingActions.dropTap = true;
      lastSTapMs = 0;
    } else {
      lastSTapMs = now;
    }
  }

  state.keys[e.code] = true;
  if (!state.myHero || state.myHero.downed) return;

  if (e.code === 'Digit1') requestWeaponSelect(0);
  if (e.code === 'Digit2') requestWeaponSelect(1);
  if (e.code === 'Digit3') requestWeaponSelect(2);
  if (e.code === 'KeyQ') state.pendingActions.q = true;
  if (e.code === 'KeyR') state.pendingActions.r = true;
  if (e.code === 'KeyF') state.pendingActions.f = true;
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab') {
    e.preventDefault();
    state.tabHeld = false;
    renderKdaOverlay();
    return;
  }
  state.keys[e.code] = false;
});

window.addEventListener('blur', () => {
  Object.keys(state.keys).forEach(k => state.keys[k] = false);
  state.mouse.down = false;
  state.mouse.rightDown = false;
  state.tabHeld = false;
  renderKdaOverlay();
});

function updateMouse(e) {
  const r = hudCanvas.getBoundingClientRect();
  if (r.width < 10) return;
  state.mouse.sx = (e.clientX - r.left) * (state.VW / r.width);
  state.mouse.sy = (e.clientY - r.top) * (state.VH / r.height);
  syncMouseWorld();
}

hudCanvas.addEventListener('mousemove', updateMouse);
hudCanvas.addEventListener('contextmenu', e => e.preventDefault());
hudCanvas.addEventListener('mousedown', (e) => {
  if (state.screen !== 'game') return;
  audio.unlock();
  updateMouse(e);
  if (e.button === 2) state.mouse.rightDown = true;
  else if (e.button === 0) {
    state.mouse.down = true;
    state.pendingActions.tapAttack = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (state.screen !== 'game') return;
  if (e.button === 2) state.mouse.rightDown = false;
  if (e.button === 0) {
    state.mouse.down = false;
    state.pendingActions.bowRelease = true;
    state.pendingActions.spearRelease = true;
  }
});

// --- BOOTSTRAP ---
bindClientUI();
resizeCanvases();
connectWebSocket(
  (room) => begin3v3MatchFromRoom(room),
  (forceHome) => {
    if (forceHome || !state.currentRoom) showScreen('home');
    else { showScreen('lobby'); renderLobby(); }
  }
);

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;

  updateWorld(dt);

  if (state.screen === 'game') {
    mapBuilder.update(state.time);
    charManager.syncHeroes(dt, state.time);
    vfxManager.update(state.time);
    engine.render();
    renderHudOverlay(hudCtx, engine);
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
