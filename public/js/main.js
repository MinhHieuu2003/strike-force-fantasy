// Main Bootstrap — HiDPI 2D Painted SFH Map Engine + Crisp 2D HUD Overlay + Ladders + Hold-R Spear + 60/144fps Loop

import { state, isRoomHost } from './state.js';
import { audio } from './audio.js';
import { perf, setTextIfChanged } from './perf.js';
import { updateHero, updateCombatSystems, stepVisualFX, buildLocalInput, finishMatch } from './combat.js';
import { updateBotAI } from './ai.js';
import { connectWebSocket, sendWS, buildWorldSnapshot, stepClientInterpolation } from './net.js';
import { Arena2DEngine } from './renderer2d.js';
import { renderHudOverlay } from './hudOverlay.js';
import {
  bindClientUI, setResizeCallback, showScreen, renderLobby,
  begin3v3MatchFromRoom, updatePlayerHUD, updateScoreAndClock,
  requestWeaponSelect, renderKdaOverlay,
} from './ui.js';

const worldCanvas = document.getElementById('worldCanvas');
const hudCanvas = document.getElementById('hudCanvas');
const hudCtx = hudCanvas.getContext('2d');

const engine = new Arena2DEngine(worldCanvas);

function resizeCanvases() {
  const w = Math.max(560, window.innerWidth);
  const h = Math.max(400, window.innerHeight);
  const hudDpr = perf.getHudDpr();
  state.VW = w;
  state.VH = h;

  hudCanvas.width = Math.floor(w * hudDpr);
  hudCanvas.height = Math.floor(h * hudDpr);
  hudCtx.setTransform(hudDpr, 0, 0, hudDpr, 0, 0);

  engine.resize(w, h);
}

window.addEventListener('resize', resizeCanvases);
setResizeCallback(resizeCanvases);

state.uiHooks.onMapLoaded = (mapId) => {
  engine.loadMap(mapId);
};

function syncMouseWorld() {
  const pt = engine.screenToWorld2D(state.mouse.sx, state.mouse.sy);
  state.mouse.wx = pt.wx;
  state.mouse.wy = pt.wy;
}

let hudRefreshTimer = 0;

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

  syncMouseWorld();
  hudRefreshTimer += dt;
  const doHudTick = hudRefreshTimer >= 0.066; // Throttle DOM HUD to 15Hz (stops 60-144Hz browser reflow thrashing!)
  if (doHudTick) hudRefreshTimer = 0;

  // Non-Host Online Client: Immediate edge-triggered skill/attack send + 25Hz movement stream + smooth 60/144fps interpolation!
  if (state.onlineConnected && state.currentRoom && !isRoomHost()) {
    state.netSyncTimer += dt;
    const pa = state.pendingActions;
    const hasInstantAction = pa.q || pa.r || pa.rRelease || pa.f || pa.tapAttack || pa.bowRelease || pa.jumpTap || pa.dropTap;
    if ((hasInstantAction || state.netSyncTimer >= 0.04) && state.myHero) {
      state.netSyncTimer = 0;
      sendWS({ type: 'player_input', input: buildLocalInput(state.myHero) });
      state.pendingActions = { q: false, r: false, rRelease: false, f: false, tapAttack: false, bowRelease: false, jumpTap: false, dropTap: false };
    }
    stepClientInterpolation(dt);
    stepVisualFX(dt);
    engine.updateCamera(dt);
    if (doHudTick) updatePlayerHUD();
    return;
  }

  if (state.playMode === '3v3' && !state.matchOver) {
    state.matchTimeLeft = Math.max(0, state.matchTimeLeft - dt);
    if (doHudTick) updateScoreAndClock();
    if (state.matchTimeLeft <= 0) {
      finishMatch(state.scoreBlue > state.scoreRed ? 'blue' : (state.scoreRed > state.scoreBlue ? 'red' : 'draw'));
    }
  }

  state.heroes.forEach(h => updateHero(h, dt, updateBotAI));
  updateCombatSystems(dt);
  stepVisualFX(dt);

  // Host sends compact 25Hz world snapshots (zero-parse relayed on Render!)
  if (state.onlineConnected && state.currentRoom && isRoomHost()) {
    state.netSyncTimer += dt;
    if (state.netSyncTimer >= 0.04) {
      state.netSyncTimer = 0;
      sendWS({ type: 'world_snapshot', snap: buildWorldSnapshot() });
    }
  }

  engine.updateCamera(dt);
  if (doHudTick) updatePlayerHUD();
}

// --- KEYBOARD & MOUSE INPUTS ---
let lastDownTapTs = -Infinity;
let lastDownHero = null;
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

  state.keys[e.code] = true;
  if (!state.myHero || state.myHero.downed) return;

  if (e.code === 'Digit1') requestWeaponSelect(0);
  if (e.code === 'Digit2') requestWeaponSelect(1);
  if (e.code === 'Digit3') requestWeaponSelect(2);
  if (e.code === 'KeyQ' && !e.repeat) state.pendingActions.q = true;
  if (e.code === 'KeyR' && !e.repeat) state.pendingActions.r = true;
  if (e.code === 'KeyF' && !e.repeat) state.pendingActions.f = true;
  if ((e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') && !e.repeat) {
    state.pendingActions.jumpTap = true;
  }
  if ((e.code === 'KeyS' || e.code === 'ArrowDown') && !e.repeat) {
    const now = performance.now();
    if (lastDownHero === state.myHero && now - lastDownTapTs <= 320) {
      state.pendingActions.dropTap = true;
      lastDownTapTs = -Infinity;
    } else {
      lastDownHero = state.myHero;
      lastDownTapTs = now;
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab') {
    e.preventDefault();
    state.tabHeld = false;
    renderKdaOverlay();
    return;
  }
  if (e.code === 'KeyR' && state.keys['KeyR']) {
    state.pendingActions.rRelease = true;
  }
  state.keys[e.code] = false;
});

window.addEventListener('blur', () => {
  lastDownTapTs = -Infinity;
  state.pendingActions.dropTap = false;
  if (state.keys['KeyR']) state.pendingActions.rRelease = true;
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

// Listen on window so aiming NEVER stalls/blocks when dragging cursor over HUD bars, corners, top/bottom floors!
window.addEventListener('mousemove', (e) => {
  if (state.screen !== 'game') return;
  updateMouse(e);
});

window.addEventListener('contextmenu', (e) => {
  if (state.screen === 'game') e.preventDefault();
});

window.addEventListener('mousedown', (e) => {
  if (state.screen !== 'game') return;
  // Let actual interactive HUD controls (top buttons, practice toolbar, spawn picker) handle left-click normally
  if (e.button === 0 && e.target && typeof e.target.closest === 'function') {
    const interactive = e.target.closest('button, select, input, a, #spawnPrepOverlay, #centerBanner');
    if (interactive) return;
  }
  e.preventDefault();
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
  const rawDt = Math.max(0.001, (ts - lastTs) / 1000);
  const dt = Math.min(0.05, rawDt);
  lastTs = ts;

  try {
    updateWorld(dt);

    if (state.screen === 'game') {
      if (!state.matchOver) audio.movement(state.myHero);
      engine.render(state.time);
      renderHudOverlay(hudCtx, engine);
      if (perf.tickFrame(rawDt, resizeCanvases)) {
        const badge = document.getElementById('hudPerfBadge');
        const pingStr = state.onlineConnected ? ` • ${state.rttMs || 0}ms` : '';
        setTextIfChanged(badge, `${perf.fps} FPS${pingStr}`);
        const gBtn = document.getElementById('btnGamePerf');
        setTextIfChanged(gBtn, perf.getShortLabel());
      }
    }
  } catch (err) {
    console.error('[GameLoop Error]', err);
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
