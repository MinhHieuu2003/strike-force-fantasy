// Main Bootstrap, Input Handling (NO Double-Tap S, Hold Tab for KDA) & 60/144fps Game Loop

import { WORLD_W, WORLD_H } from './constants.js';
import { state, isRoomHost } from './state.js';
import { audio } from './audio.js';
import { clamp } from './physics.js';
import { updateHero, updateCombatSystems, stepVisualFX, buildLocalInput, finishMatch } from './combat.js';
import { updateBotAI } from './ai.js';
import { renderGame } from './render.js';
import { connectWebSocket, sendWS, buildWorldSnapshot, stepClientInterpolation } from './net.js';
import {
  bindClientUI, setResizeCallback, showScreen, renderLobby,
  begin3v3MatchFromRoom, updatePlayerHUD, updateScoreAndClock,
  requestWeaponSelect, renderKdaOverlay,
} from './ui.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  const r = canvas.getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.VW = Math.max(560, Math.floor(r.width));
  state.VH = Math.max(400, Math.floor(r.height));
  canvas.width = Math.floor(state.VW * dpr);
  canvas.height = Math.floor(state.VH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resizeCanvas);
setResizeCallback(resizeCanvas);

function updateCameraAndHUD(dt) {
  const { myHero, cam, mouse, VW, VH } = state;
  if (!myHero) return;

  // Wider sniper zoom when Archer is in Vô Hình or Tàng Hình!
  cam.targetZoom = (myHero.cls === 'archer' && myHero.stealthMode !== 'none') ? 0.78 : 1.0;
  cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, dt * 5);
  cam.x += (myHero.x + (mouse.sx - VW * 0.5) * 0.18 - cam.x) * Math.min(1, dt * 7);
  cam.y += (myHero.y - 68 + (mouse.sy - VH * 0.5) * 0.13 - cam.y) * Math.min(1, dt * 7);

  const halfW = (VW * 0.5) / cam.zoom;
  const halfH = (VH * 0.5) / cam.zoom;
  cam.x = clamp(cam.x, halfW, Math.max(halfW, WORLD_W - halfW));
  cam.y = clamp(cam.y, halfH, Math.max(halfH, WORLD_H - halfH));

  mouse.wx = cam.x + (mouse.sx - VW * 0.5) / cam.zoom;
  mouse.wy = cam.y + (mouse.sy - VH * 0.5) / cam.zoom;
  updatePlayerHUD();
}

function updateWorld(dt) {
  // Periodic RTT ping measurement every 3 seconds when online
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

  // Non-Host Online Client: stream inputs at 30Hz + interpolate smoothly at 60/144fps!
  if (state.onlineConnected && state.playMode === '3v3' && !isRoomHost()) {
    state.netSyncTimer += dt;
    if (state.netSyncTimer >= 0.033 && state.myHero) {
      state.netSyncTimer = 0;
      sendWS({ type: 'player_input', input: buildLocalInput(state.myHero) });
      state.pendingActions = { q: false, r: false, f: false, tapAttack: false, bowRelease: false };
    }
    stepClientInterpolation(dt);
    stepVisualFX(dt);
    updateCameraAndHUD(dt);
    return;
  }

  // Host / Local Match Timer (3v3)
  if (state.playMode === '3v3' && !state.matchOver) {
    state.matchTimeLeft = Math.max(0, state.matchTimeLeft - dt);
    updateScoreAndClock();
    if (state.matchTimeLeft <= 0) {
      finishMatch(state.scoreBlue > state.scoreRed ? 'blue' : (state.scoreRed > state.scoreBlue ? 'red' : 'draw'));
    }
  }

  // Authoritative simulation on Host / Local
  state.heroes.forEach(h => updateHero(h, dt, updateBotAI));
  updateCombatSystems(dt);
  stepVisualFX(dt);

  // Host broadcasts compact world snapshot + reliable FX/SFX event queue at 30Hz!
  if (state.onlineConnected && state.playMode === '3v3' && isRoomHost()) {
    state.netSyncTimer += dt;
    if (state.netSyncTimer >= 0.033) {
      state.netSyncTimer = 0;
      sendWS({ type: 'world_snapshot', snap: buildWorldSnapshot() });
    }
  }

  updateCameraAndHUD(dt);
}

// --- KEYBOARD & MOUSE INPUTS (NO double-tap S drop-through! Hold Tab = KDA!) ---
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
  const r = canvas.getBoundingClientRect();
  if (r.width < 10) return;
  state.mouse.sx = (e.clientX - r.left) * (state.VW / r.width);
  state.mouse.sy = (e.clientY - r.top) * (state.VH / r.height);
  state.mouse.wx = state.cam.x + (state.mouse.sx - state.VW * 0.5) / state.cam.zoom;
  state.mouse.wy = state.cam.y + (state.mouse.sy - state.VH * 0.5) / state.cam.zoom;
}

canvas.addEventListener('mousemove', updateMouse);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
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
  }
});

// --- BOOTSTRAP ---
bindClientUI();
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
  renderGame(ctx);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
