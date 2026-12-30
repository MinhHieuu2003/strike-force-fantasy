// GPU ImageBitmap Loader for Blender-Rendered Cel-Shaded Weapons & 2D Cutout Rig Parts
// - Loads all 23 transparent Blender weapon/shield PNG cutouts with zero per-frame allocations
// - Supports drop-in multi-part 2D Cutout Rigs (public/assets/cutout_rig/parts/<cls>_<team>/manifest.json)
//   with articulated idle/run/jump/crouch/roll/downed poses and an independent Aiming Arm + Weapon Socket layer!
// - Automatically falls back cleanly to procedural characters2d.js whenever a hero's cutout rig parts aren't installed yet.

import { getVfx } from './assets2d.js';

const WEAPON_VER = '?v=12';
const RIG_VER = '?v=13';
const WEAPON_MANIFEST = {
  vanguard_sword: './assets/weapons/vanguard_sword.png' + WEAPON_VER,
  vanguard_spear: './assets/weapons/vanguard_spear.png' + WEAPON_VER,
  vanguard_hammer: './assets/weapons/vanguard_hammer.png' + WEAPON_VER,
  vanguard_shield_blue: './assets/weapons/vanguard_shield_blue.png' + WEAPON_VER,
  vanguard_shield_red: './assets/weapons/vanguard_shield_red.png' + WEAPON_VER,

  mage_staff_fire: './assets/weapons/mage_staff_fire.png' + WEAPON_VER,
  mage_staff_ice: './assets/weapons/mage_staff_ice.png' + WEAPON_VER,
  mage_staff_lightning: './assets/weapons/mage_staff_lightning.png' + WEAPON_VER,

  archer_longbow: './assets/weapons/archer_longbow.png' + WEAPON_VER,
  archer_shortbow: './assets/weapons/archer_shortbow.png' + WEAPON_VER,
  archer_crossbow: './assets/weapons/archer_crossbow.png' + WEAPON_VER,
  archer_arrow_gold: './assets/weapons/archer_arrow_gold.png' + WEAPON_VER,

  cleric_tome_light: './assets/weapons/cleric_tome_light.png' + WEAPON_VER,
  cleric_tome_wave: './assets/weapons/cleric_tome_wave.png' + WEAPON_VER,
  cleric_tome_orb: './assets/weapons/cleric_tome_orb.png' + WEAPON_VER,

  assassin_dagger_blue: './assets/weapons/assassin_dagger_blue.png' + WEAPON_VER,
  assassin_dagger_red: './assets/weapons/assassin_dagger_red.png' + WEAPON_VER,
  assassin_shuriken: './assets/weapons/assassin_shuriken.png' + WEAPON_VER,
  assassin_katana_blue: './assets/weapons/assassin_katana_blue.png' + WEAPON_VER,
  assassin_katana_red: './assets/weapons/assassin_katana_red.png' + WEAPON_VER,

  summoner_runestone: './assets/weapons/summoner_runestone.png' + WEAPON_VER,
  summoner_necronomicon: './assets/weapons/summoner_necronomicon.png' + WEAPON_VER,
  summoner_beast_staff: './assets/weapons/summoner_beast_staff.png' + WEAPON_VER,
};

const weaponImgs = new Map();
const weaponBmps = new Map();
let weaponsStarted = false;

export function preloadWeaponAssets() {
  if (weaponsStarted) return;
  weaponsStarted = true;
  for (const [key, url] of Object.entries(WEAPON_MANIFEST)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      weaponImgs.set(key, img);
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(img).then(bmp => weaponBmps.set(key, bmp)).catch(() => {});
      }
    };
    img.onerror = () => {};
    img.src = url;
  }
}

export function getWeaponSprite(key) {
  if (!weaponsStarted) preloadWeaponAssets();
  const bmp = weaponBmps.get(key);
  if (bmp) return bmp;
  const img = weaponImgs.get(key);
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

// Same silhouette and scale in the hand, in flight and on the pickup ring.
// Pivots on the horizontal artwork: grip wrap, blue gem and handle cap.
export function drawWarHammer(ctx, anchor = 'grip', offset = 0) {
  const pivot = anchor === 'head' ? .817 : anchor === 'cap' ? .075 : .33;
  if (drawWeaponSprite(ctx, 'vanguard_hammer', 64, 39, pivot, .5, offset)) return;
  // Keep the hammer visible during image loading.
  ctx.save();
  ctx.translate(offset - 64 * pivot, 0);
  ctx.strokeStyle = '#111520';
  ctx.lineWidth = 1.7;
  ctx.fillStyle = '#734724';
  ctx.fillRect(4, -1.8, 48, 3.6);
  ctx.strokeRect(4, -1.8, 48, 3.6);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(43, -14, 18, 28);
  ctx.strokeRect(43, -14, 18, 28);
  ctx.fillStyle = '#f5b324';
  for (const y of [-16, 12]) {
    ctx.fillRect(41, y, 22, 4);
    ctx.strokeRect(41, y, 22, 4);
  }
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(52, -6); ctx.lineTo(56, 0); ctx.lineTo(52, 6); ctx.lineTo(48, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// Helper: Draw a weapon sprite anchored cleanly around its grip pivot (px, py in 0..1 normalized sprite space)
export function drawWeaponSprite(ctx, key, drawW, drawH, pivotX = 0.25, pivotY = 0.5, offX = 0, offY = 0) {
  const spr = getWeaponSprite(key);
  if (!spr) return false;
  ctx.drawImage(spr, offX - drawW * pivotX, offY - drawH * pivotY, drawW, drawH);
  return true;
}

// =========================================================================
// STEP 1 HIGH-RES TRANSPARENT PNG SPRITE LOADER (public/assets/cutout_rig/step1_clean/)
// Renders finished Step 1 PNG heroes immediately in-game with lively squash/stretch,
// run bounce/lean, crouch squash, class halos, and a separate Aiming Weapon Layer!
// Automatically yields to full multi-part Step 2 Cutout Rig once parts/<hero>/manifest.json exists.
// =========================================================================
const step1Cache = new Map(); // key "<cls>_<team>" -> { status: 'loading'|'ready'|'missing', bmp }
let step1IndexPromise = null;
let step1AvailableSet = null;

function ensureStep1Index() {
  if (step1IndexPromise) return step1IndexPromise;
  step1IndexPromise = fetch('./assets/cutout_rig/step1_clean/index.json' + RIG_VER, { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : { available: [] }))
    .then(data => {
      step1AvailableSet = new Set(Array.isArray(data?.available) ? data.available : []);
      for (const key of step1AvailableSet) requestStep1SpriteByKey(key);
      return step1AvailableSet;
    })
    .catch(() => {
      step1AvailableSet = new Set();
      return step1AvailableSet;
    });
  return step1IndexPromise;
}

function requestStep1SpriteByKey(key) {
  const existing = step1Cache.get(key);
  if (existing) return existing;
  const entry = { status: 'loading', key, bmp: null };
  step1Cache.set(key, entry);
  loadImageBitmap(`./assets/cutout_rig/step1_clean/${key}.png${RIG_VER}`).then(bmp => {
    if (bmp) {
      entry.bmp = bmp;
      entry.status = 'ready';
    } else {
      entry.status = 'missing';
    }
  });
  return entry;
}

export function preloadStep1BaseSprites() {
  ensureStep1Index();
}

export function getStep1Sprite(cls, team) {
  ensureStep1Index();
  const key = `${cls}_${team === 'red' ? 'red' : 'blue'}`;
  const entry = step1Cache.get(key);
  if (entry && entry.status === 'ready') return entry.bmp;
  if (step1AvailableSet && step1AvailableSet.has(key)) {
    requestStep1SpriteByKey(key);
  }
  return null;
}

/**
 * Renders the crisp high-res transparent Step 1 PNG sprite for heroes that have one ready
 * (currently archer_blue, assassin_blue, summoner_blue — auto-enables all 12 as soon as dropped in!).
 * Feet are anchored cleanly at (0, 0) with lively idle/run/jump/crouch motion + separate Aiming Weapon Layer!
 */
export function tryDrawStep1Sprite2D(ctx, h, time, anim, drawWeaponLayerFn, glowSprites) {
  const bmp = getStep1Sprite(h.cls, h.team);
  if (!bmp) return false;

  const { isMoving, torsoLean, swing } = anim;
  const isBlue = h.team === 'blue';
  const isCrouch = !!h.crouching;
  const inAir = !h.onGround && !h.onLadder;

  // Target world height matched cleanly to SFH arena scale (feet at y = 0, top clears HP bar at -90!)
  const baseH = (h.cls === 'summoner' || h.cls === 'assassin') ? 82 : 78;
  const aspect = bmp.width / Math.max(1, bmp.height);
  const drawW = baseH * aspect;
  const drawH = baseH;

  // Lively 2D sprite animation: breathing idle, bouncy running gait, air stretch, crouch squash & attack kick!
  const breath = Math.sin(time * 4.2 + h.id);
  const runWave = isMoving ? Math.sin(h.runPhase) : 0;
  const runHop = isMoving ? Math.abs(Math.sin(h.runPhase)) * 5.2 : 0;
  const floatOff = (h.cls === 'mage' && h.ultFloatTimer > 0) ? (12 + Math.sin(time * 8) * 3.5) : 0;

  let sx = 1.0, sy = 1.0, tilt = torsoLean * 0.55;
  let climbShiftX = 0, climbShiftY = 0;
  if (h.onLadder && !h.downed) {
    const cp = h.climbPhase || 0;
    const cs = Math.sin(cp);
    const up = (h.vy || 0) < -10;
    const dn = (h.vy || 0) > 10;
    climbShiftX = (up || dn) ? cs * 2.4 : 0;
    climbShiftY = up ? -Math.abs(cs) * 3.2 : (dn ? Math.abs(cs) * 2.4 : breath * 0.6);
    tilt = up ? (0.09 + cs * 0.05) : (dn ? (-0.04 + cs * 0.04) : 0.04);
    sx = 1.0 - (up ? 0.03 : 0);
    sy = 1.0 + (up ? 0.035 : (dn ? -0.025 : 0));
  } else if (isCrouch) {
    sx = 1.12;
    sy = 0.74;
    tilt += 0.08;
  } else if (inAir) {
    const vyStretch = Math.max(-0.08, Math.min(0.09, -(h.vy || 0) * 0.00012));
    sx = 1.0 - vyStretch * 0.6;
    sy = 1.0 + vyStretch;
    tilt += Math.max(-0.14, Math.min(0.14, (h.vx || 0) * 0.00035 * h.facing));
  } else if (isMoving) {
    const stepSquash = Math.cos(h.runPhase * 2) * 0.045;
    sx = 1.0 + stepSquash;
    sy = 1.0 - stepSquash;
    tilt += 0.08 + runWave * 0.065;
  } else {
    sx = 1.0 - breath * 0.014;
    sy = 1.0 + breath * 0.022;
  }
  tilt += swing * 0.08;

  ctx.save();
  ctx.translate(climbShiftX, -runHop - floatOff + climbShiftY);
  ctx.rotate(tilt);
  ctx.scale(sx, sy);

  // Back class aura behind sprite (Summoner rotating arcane halo + Cleric golden ult wings!)
  if (h.cls === 'summoner') {
    const haloTex = getVfx(isBlue ? 'summoner_halo_blue' : 'summoner_halo_red');
    ctx.save();
    ctx.translate(-2, -drawH * 0.77);
    ctx.globalCompositeOperation = 'lighter';
    if (glowSprites) {
      ctx.globalAlpha = 0.42;
      ctx.drawImage(isBlue ? glowSprites.cyan : glowSprites.crimson, -34, -34, 68, 68);
    }
    ctx.rotate(time * 0.75);
    if (haloTex) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(haloTex, -29, -29, 58, 58);
    }
    ctx.restore();
  } else if (h.cls === 'cleric' && h.attackAnimMax >= 0.5 && h.attackAnim > 0 && !h.downed) {
    const wingsTex = getVfx('angel_wings');
    if (wingsTex) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85;
      ctx.drawImage(wingsTex, -52, -drawH * 0.92, 86, 58);
      ctx.restore();
    }
  }

  // Draw crisp high-res Step 1 transparent PNG character (feet flush at y = 0!)
  // Slight horizontal bias so character torso center aligns dead-center on hitbox x = 0
  ctx.drawImage(bmp, -drawW * 0.48, -drawH + 2, drawW, drawH);

  // Separate Aiming Weapon Layer cleanly anchored at shoulder/hand height!
  if (typeof drawWeaponLayerFn === 'function') {
    drawWeaponLayerFn();
  }

  ctx.restore();
  return true;
}

// =========================================================================
// BLENDER 3D-RIGGED MULTI-FRAME SPRITE SHEET LOADER (Cách 3 — public/assets/blender_rigs/)
// Real 18-frame animations rendered directly from Blender 5.3.1 (idle, run, jump, crouch, roll)
// + live aiming Blender Weapon & Shield overlay!
// =========================================================================
const blenderCache = new Map();
let blenderIndexPromise = null;
let blenderAvailableSet = null;

function ensureBlenderIndex() {
  if (blenderIndexPromise) return blenderIndexPromise;
  blenderIndexPromise = fetch('./assets/blender_rigs/index.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : { available: [] }))
    .then(data => {
      blenderAvailableSet = new Set(Array.isArray(data?.available) ? data.available : []);
      for (const key of blenderAvailableSet) requestBlenderSheetByKey(key);
      return blenderAvailableSet;
    })
    .catch(() => {
      blenderAvailableSet = new Set();
      return blenderAvailableSet;
    });
  return blenderIndexPromise;
}

function requestBlenderSheetByKey(key) {
  const existing = blenderCache.get(key);
  if (existing) return existing;
  const entry = { status: 'loading', key, bmp: null, meta: null };
  blenderCache.set(key, entry);
  Promise.all([
    fetch(`./assets/blender_rigs/${key}_sheet.json?v=2`, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)),
    loadImageBitmap(`./assets/blender_rigs/${key}_sheet.png?v=2`),
  ]).then(([meta, bmp]) => {
    if (meta && bmp) {
      entry.meta = meta;
      entry.bmp = bmp;
      entry.status = 'ready';
    } else {
      entry.status = 'missing';
    }
  }).catch(() => { entry.status = 'missing'; });
  return entry;
}

export function preloadBlenderRigs() {
  ensureBlenderIndex();
}

export function tryDrawBlenderSheet2D(ctx, h, time, anim, drawWeaponLayerFn) {
  ensureBlenderIndex();
  const key = `${h.cls}_${h.team === 'red' ? 'red' : 'blue'}`;
  const entry = blenderCache.get(key);
  if (!entry || entry.status !== 'ready') {
    if (blenderAvailableSet && blenderAvailableSet.has(key)) requestBlenderSheetByKey(key);
    return false;
  }

  const { bmp, meta } = entry;
  const { isMoving } = anim;
  let clipName = 'idle';
  let frameIdx = 0;

  if (h.onLadder && !h.downed) {
    const up = (h.vy || 0) < -10;
    const dn = (h.vy || 0) > 10;
    clipName = (up || dn) ? 'run' : 'idle';
    frameIdx = Math.abs(Math.floor(((h.climbPhase || 0) / (Math.PI * 2)) * 6)) % 6;
  } else if (h.rollTimer > 0) {
    clipName = 'roll';
    const p = 1 - Math.max(0, Math.min(1, h.rollTimer / 0.34));
    frameIdx = Math.min(3, Math.floor(p * 4));
  } else if (h.crouching) {
    clipName = 'crouch';
    frameIdx = Math.floor(time * 3) % 2;
  } else if (!h.onGround && !h.onLadder) {
    clipName = 'jump';
    frameIdx = (h.vy || 0) < 0 ? 0 : 1;
  } else if (isMoving) {
    clipName = 'run';
    frameIdx = Math.abs(Math.floor((h.runPhase / (Math.PI * 2)) * 6)) % 6;
  } else {
    clipName = 'idle';
    frameIdx = Math.floor((time * 4.5 + h.id) % 4);
  }

  const clip = meta.clips[clipName] || meta.clips.idle;
  const atlasIdx = clip[frameIdx % clip.length];
  const col = atlasIdx % meta.cols;
  const row = Math.floor(atlasIdx / meta.cols);
  const fw = meta.frameW, fh = meta.frameH;
  const drawH = meta.drawHeight || 88;
  const drawW = drawH * (fw / fh);
  const footOffY = drawH * (meta.footYNorm || 0.905);

  ctx.save();
  // Draw back-side Blender weapon behind shield if applicable, then body, then front weapon/shield
  ctx.drawImage(bmp, col * fw, row * fh, fw, fh, -drawW * 0.5, -footOffY, drawW, drawH);

  // Separate live Aiming Weapon & Shield layer rotating smoothly toward mouse!
  if (typeof drawWeaponLayerFn === 'function') {
    const crouchDrop = h.crouching ? 11 : 0;
    ctx.save();
    ctx.translate(0, crouchDrop);
    drawWeaponLayerFn();
    ctx.restore();
  }
  ctx.restore();
  return true;
}

export function getActiveRigMode(cls, team) {
  const key = `${cls}_${team === 'red' ? 'red' : 'blue'}`;
  const cut = rigCache.get(key);
  if (cut && cut.status === 'ready') return 'cutout';
  const bl = blenderCache.get(key);
  if (bl && bl.status === 'ready') return 'blender';
  const s1 = step1Cache.get(key);
  if (s1 && s1.status === 'ready') return 'step1';
  return 'procedural';
}

// =========================================================================
// DROP-IN 2D CUTOUT RIG LOADER (Multi-Part PNG Layers — Cách 1 & Cách 2!)
// Supports sfh_cutout_rig_v2 exact anatomical pivots/attachments (head, torso, cape_cloth,
// arm_f, arm_b, leg_f, leg_b) with REAL articulated run/jump/crouch/roll & 360° Aiming Arm!
// =========================================================================
const rigCache = new Map();
let rigIndexPromise = null;
let rigAvailableSet = null;

function ensureRigIndex() {
  if (rigIndexPromise) return rigIndexPromise;
  rigIndexPromise = fetch('./assets/cutout_rig/parts/index.json' + RIG_VER, { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : { available: [] }))
    .then(data => {
      rigAvailableSet = new Set(Array.isArray(data?.available) ? data.available : []);
      for (const key of rigAvailableSet) requestCutoutRigByKey(key);
      return rigAvailableSet;
    })
    .catch(() => {
      rigIndexPromise = null;
      rigAvailableSet = new Set();
      return rigAvailableSet;
    });
  return rigIndexPromise;
}

function loadImageBitmap(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(img).then(resolve).catch(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function requestCutoutRigByKey(key) {
  const existing = rigCache.get(key);
  if (existing) {
    if (existing.status === 'missing' && (existing.retries || 0) < 3 && performance.now() >= (existing.retryAt || 0)) {
      rigCache.delete(key);
    } else {
      return existing;
    }
  }

  const prevRetries = existing ? (existing.retries || 0) : 0;
  const entry = { status: 'loading', key, slots: new Map(), splitLegs: new Map(), scale: 0.086, meta: null, retries: prevRetries, retryAt: 0 };
  rigCache.set(key, entry);

  const markTransientFail = () => {
    entry.status = 'missing';
    entry.retries = prevRetries + 1;
    entry.retryAt = performance.now() + 1200;
  };

  const baseDir = `./assets/cutout_rig/parts/${key}/`;
  fetch(`${baseDir}manifest.json${RIG_VER}`, { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : null))
    .then(async manifest => {
      if (!manifest || !manifest.slots) {
        markTransientFail();
        return;
      }
      entry.meta = manifest;
      if (typeof manifest.renderScale === 'number') entry.scale = manifest.renderScale;

      const entries = Object.entries(manifest.slots).filter(([, fname]) => typeof fname === 'string' && fname.length > 0);
      if (entries.length < 4) {
        markTransientFail();
        return;
      }

      const loaded = await Promise.all(
        entries.map(async ([slot, fname]) => {
          const bmp = await loadImageBitmap(`${baseDir}${fname}${RIG_VER}`);
          return [slot, bmp];
        })
      );
      for (const [slot, bmp] of loaded) {
        if (bmp) entry.slots.set(slot, bmp);
      }
      if (entry.slots.has('torso') && entry.slots.has('head')) {
        if (!manifest.isDress && manifest.rig) {
          for (const legKey of ['leg_f', 'leg_b']) {
            const lbmp = entry.slots.get(legKey);
            const lmeta = manifest.rig[legKey];
            if (lbmp && lmeta) {
              const split = buildTwoBoneLegParts(lbmp, lmeta.pivotX, lmeta.pivotY, entry.scale);
              if (split) entry.splitLegs.set(legKey, split);
            }
          }
        }
        entry.status = 'ready';
      } else {
        markTransientFail();
      }
    })
    .catch(() => {
      markTransientFail();
    });

  return entry;
}

export function preloadCutoutRigs() {
  ensureRigIndex();
}

export function requestCutoutRig(cls, team) {
  ensureRigIndex();
  const key = `${cls}_${team === 'red' ? 'red' : 'blue'}`;
  const existing = rigCache.get(key);
  if (existing && !(existing.status === 'missing' && (existing.retries || 0) < 3 && performance.now() >= (existing.retryAt || 0))) {
    return existing;
  }
  if (!rigAvailableSet || rigAvailableSet.has(key)) {
    return requestCutoutRigByKey(key);
  }
  return null;
}

function drawRigPart(ctx, bmp, x, y, rot, scale, pivotX = 0.5, pivotY = 0.5, sx = 1, sy = 1) {
  if (!bmp) return;
  const w = bmp.width * scale;
  const h = bmp.height * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.drawImage(bmp, -w * pivotX, -h * pivotY, w, h);
  ctx.restore();
}

// Pre-splits a full upright leg bitmap ONCE on load into overlapping 2-bone Thigh + Knee-Cap + Shin/Boot
// so Run, Jump, Crouch (SFH one-knee kneel), and Ladder climbs bend naturally at the knee with ZERO gap!
function buildTwoBoneLegParts(bmp, pivotX, pivotY, scale) {
  if (typeof document === 'undefined' || !bmp || !bmp.width || !bmp.height) return null;
  const w = bmp.width;
  const h = bmp.height;
  const hipPx = w * pivotX;
  const hipPy = h * pivotY;
  const kneePx = w * (pivotX * 0.52 + 0.50 * 0.48);
  const kneePy = Math.round(h * 0.48);
  const rKnee = Math.max(14, Math.round(w * 0.30));

  // Upper bone: Hip + Thigh + rounded semicircular knee cap underneath
  const thighH = Math.min(h, kneePy + rKnee);
  const thighC = document.createElement('canvas');
  thighC.width = w;
  thighC.height = thighH;
  const tg = thighC.getContext('2d');
  tg.save();
  tg.beginPath();
  tg.rect(0, 0, w, kneePy);
  tg.arc(kneePx, kneePy, rKnee, 0, Math.PI * 2);
  tg.clip();
  tg.drawImage(bmp, 0, 0);
  tg.restore();

  // Lower bone: Rounded overlapping knee pad + Shin/Greave + Boot
  const shinTop = Math.max(0, kneePy - rKnee);
  const shinH = Math.max(1, h - shinTop);
  const shinC = document.createElement('canvas');
  shinC.width = w;
  shinC.height = shinH;
  const sg = shinC.getContext('2d');
  sg.save();
  sg.beginPath();
  sg.rect(0, kneePy - shinTop, w, shinH - (kneePy - shinTop));
  sg.arc(kneePx, kneePy - shinTop, rKnee, 0, Math.PI * 2);
  sg.clip();
  sg.drawImage(bmp, 0, -shinTop);
  sg.restore();

  return {
    thigh: thighC,
    shin: shinC,
    thighPivotX: pivotX,
    thighPivotY: hipPy / thighH,
    shinPivotX: kneePx / w,
    shinPivotY: (kneePy - shinTop) / shinH,
    kneeDx: (kneePx - hipPx) * scale,
    kneeDy: (kneePy - hipPy) * scale,
  };
}

function drawArticulatedLeg(ctx, partDef, legBmp, splitLeg, x, y, thighAng, kneeBend, scale) {
  if (!splitLeg) {
    drawRigPart(ctx, legBmp, x, y, thighAng, scale, partDef.pivotX, partDef.pivotY);
    return;
  }
  const cosT = Math.cos(thighAng);
  const sinT = Math.sin(thighAng);
  const kx = x + splitLeg.kneeDx * cosT - splitLeg.kneeDy * sinT;
  const ky = y + splitLeg.kneeDx * sinT + splitLeg.kneeDy * cosT;
  drawRigPart(ctx, splitLeg.thigh, x, y, thighAng, scale, splitLeg.thighPivotX, splitLeg.thighPivotY);
  drawRigPart(ctx, splitLeg.shin, kx, ky, thighAng + kneeBend, scale, splitLeg.shinPivotX, splitLeg.shinPivotY);
}

// Analytic 2-bone elbow IK solver in torso space (returns elbow joint bending in bendSign direction!)
function solveElbow2Bone(sx, sy, tx, ty, L1, L2, bendSign = 1) {
  const dx = tx - sx, dy = ty - sy;
  const maxR = Math.max(2, L1 + L2 - 0.15);
  const minR = Math.max(1, Math.abs(L1 - L2) + 0.15);
  const d = Math.max(minR, Math.min(maxR, Math.hypot(dx, dy) || 0.001));
  const baseAng = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const ang = baseAng + bendSign * Math.acos(cosA);
  const ex = sx + Math.cos(ang) * L1;
  const ey = sy + Math.sin(ang) * L1;
  // Re-clamp actual hand to exact reach d along shoulder->target so elbow never stretches detached!
  const hx = sx + (dx / (Math.hypot(dx, dy) || 1)) * d;
  const hy = sy + (dy / (Math.hypot(dx, dy) || 1)) * d;
  return { ex, ey, hx, hy, upperAng: Math.atan2(ey - sy, ex - sx), lowerAng: Math.atan2(hy - ey, hx - ex) };
}

// Crisp hand-inked gripping finger wrap drawn ON TOP of weapon handles so hands physically clutch every weapon!
function drawGripFingers(ctx, x, y, rot, fillCol = '#cbd5e1', scale = 1.0, inkCol = '#111520') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const s = scale * 0.74;
  ctx.scale(s, s);
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = inkCol;
  ctx.lineWidth = 1.35;
  ctx.lineJoin = 'round';
  // Sleek wrapped finger cluster clutching handle cleanly
  ctx.beginPath();
  ctx.roundRect(-3.4, -2.2, 6.8, 4.6, 2.0);
  ctx.fill();
  ctx.stroke();
  // Subtle knuckle crease ticks
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-1.1, -1.9); ctx.lineTo(-1.1, 2.1);
  ctx.moveTo(1.1, -1.9); ctx.lineTo(1.1, 2.1);
  ctx.stroke();
  ctx.restore();
}

// Lightweight additive arcane levitation glow + rising light motes beneath Summoner's floating bare feet (zero shadowBlur!)
function drawSummonerLevitationGlow(ctx, time, h, isBlue, hoverY, isMoving, glowSprites) {
  const pulse = 0.78 + Math.sin(time * 4.5 + h.id) * 0.22;
  const colCore = isBlue ? '#e0f2fe' : '#f5d0fe';
  const colRing = isBlue ? '#38bdf8' : '#c084fc';
  const colEdge = isBlue ? '#7dd3fc' : '#fb7185';
  const trailShift = isMoving ? -3.5 : 0;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft radial light bloom beneath her hovering feet
  if (glowSprites) {
    ctx.globalAlpha = 0.34 * pulse;
    const spr = isBlue ? glowSprites.cyan : glowSprites.crimson;
    ctx.drawImage(spr, trailShift - 26, -12, 52, 22);
  }

  // Concentric ethereal levitation mist & rune rings just above the ground ring
  ctx.globalAlpha = 0.28 * pulse;
  ctx.fillStyle = colRing;
  ctx.beginPath();
  ctx.ellipse(trailShift, -1.5, 16.5 + (isMoving ? 3 : 0), 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.62 * pulse;
  ctx.strokeStyle = colCore;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.ellipse(trailShift, -2.5 - hoverY * 0.22, 12.5 + Math.sin(time * 3.8 + h.id) * 1.4, 2.7, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Soft glide wake shimmer when gliding forward
  if (isMoving) {
    ctx.globalAlpha = 0.42 * pulse;
    ctx.strokeStyle = colEdge;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, -3.5);
    ctx.quadraticCurveTo(-18, -2.5, -27 - Math.sin(time * 9) * 3, -4.5);
    ctx.moveTo(-4, -1.5);
    ctx.quadraticCurveTo(-14, -0.5, -21 - Math.cos(time * 8) * 2, -2.0);
    ctx.stroke();
  }

  // 4 delicate rising arcane light motes drifting softly from ground up toward her ankles
  for (let i = 0; i < 4; i++) {
    const p = ((time * 0.95 + i * 0.25 + (h.id % 5) * 0.13) % 1);
    const mx = trailShift + Math.sin(time * 3.2 + i * 2.1 + h.id) * (8.5 + i * 1.6) - (isMoving ? p * 8.0 : 0);
    const my = -1.5 - p * (hoverY + 11);
    const mr = (1.55 - p * 0.85) * (i % 2 === 0 ? 1.05 : 0.85);
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.78;
    ctx.fillStyle = i % 2 === 0 ? colCore : colEdge;
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(0.5, mr), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders a REAL articulated 9-part 2D Cutout Rig (head, torso, cape_cloth, arm_b, leg_f, leg_b,
 * arm_f_upper, arm_f_lower + layered gripping fingers!) with analytic 2-bone elbow IK,
 * exact Vanguard/Assassin/Summoner/Archer/Cleric/Mage weapon grips, and ZERO back holes!
 */
export function tryDrawCutoutRig2D(ctx, h, time, anim, drawWeaponLayerFn, glowSprites) {
  const rig = requestCutoutRig(h.cls, h.team);
  if (!rig || rig.status !== 'ready' || !rig.meta?.rig) return false;

  const { slots, splitLegs, scale, meta } = rig;
  const rm = meta.rig;
  const ik = meta.armIK || {
    upperLen: 10.5, lowerLen: 10.8, upperNeutralAng: 1.85, lowerNeutralAng: 1.48,
    backLen: 19.5, backNeutralAng: 1.32, gripColor: '#cbd5e1', backGripColor: '#cbd5e1',
  };
  const { localAim, isMoving, torsoLean } = anim;
  const isBlue = h.team === 'blue';
  const isKatanaCrouch = h.cls === 'assassin' && h.katanaUltWindup > 0 && !h.downed;
  const isKatanaCounter = h.cls === 'assassin' && h.weaponIdx === 2 && h.katanaCounterTimer > 0 && !h.downed;
  const isCrouch = (!!h.crouching || isKatanaCrouch) && !h.onLadder;
  const inAir = !h.onGround && !h.onLadder;
  const isDress = !!meta.isDress;
  const legsBehindTorso = isDress || !!meta.legsBehindTorso;
  const has2BoneArm = slots.has('arm_f_upper') && slots.has('arm_f_lower') && rm.arm_f_upper && rm.arm_f_lower;

  // Full-body articulated tucked somersault roll (all limbs + cape + head + torso!)
  if (h.rollTimer > 0 && !h.downed) {
    const p = 1 - Math.max(0, Math.min(1, h.rollTimer / 0.34));
    // Smooth 3-phase roll: dive-tuck (0..0.18) -> full 360 spin (0.18..0.82) -> springy landing (0.82..1.0)
    const tuck = p < 0.18 ? (p / 0.18) : (p > 0.82 ? Math.max(0, 1 - (p - 0.82) / 0.18) : 1);
    const spinP = Math.max(0, Math.min(1, (p - 0.10) / 0.78));
    const spinAng = spinP * Math.PI * 2;
    const arcLift = Math.sin(p * Math.PI) * 14;
    const pivotY = -24 - arcLift;

    ctx.save();
    ctx.translate(0, pivotY);
    ctx.rotate(spinAng);
    ctx.translate(0, 29); // center torso/hips cleanly around spin axis
    ctx.scale(0.92 + (1 - tuck) * 0.08, 0.92 + (1 - tuck) * 0.08);

    // 1. Cape trailing snugly behind spin
    if (rm.cape_cloth) {
      const cp = rm.cape_cloth;
      drawRigPart(ctx, slots.get('cape_cloth'), cp.attachX, cp.attachY, -0.55 * tuck, scale, cp.pivotX, cp.pivotY);
    }
    // 2. Back leg tucked tightly toward chest with bent knee!
    if (rm.leg_b) {
      const lp = rm.leg_b;
      drawArticulatedLeg(ctx, lp, slots.get('leg_b'), splitLegs?.get('leg_b'), lp.attachX + 1 * tuck, lp.attachY - 3 * tuck, -0.95 * tuck, 1.85 * tuck, scale);
    }
    // 3. Back arm tucked across chest
    if (rm.arm_b) {
      const ab = rm.arm_b;
      drawRigPart(ctx, slots.get('arm_b'), ab.attachX, ab.attachY, -0.65 * tuck, scale, ab.pivotX, ab.pivotY);
    }
    // 4. Torso curled forward
    if (rm.torso) {
      const tp = rm.torso;
      drawRigPart(ctx, slots.get('torso'), tp.attachX, tp.attachY + 2 * tuck, 0.25 * tuck, scale, tp.pivotX, tp.pivotY);
    }
    // 5. Front leg tucked tightly with knee drawn up!
    if (rm.leg_f) {
      const lp = rm.leg_f;
      drawArticulatedLeg(ctx, lp, slots.get('leg_f'), splitLegs?.get('leg_f'), lp.attachX + 2 * tuck, lp.attachY - 4 * tuck, -1.15 * tuck, 2.05 * tuck, scale);
    }
    // 6. Head tucked chin-in
    if (rm.head) {
      const hp = rm.head;
      drawRigPart(ctx, slots.get('head'), hp.attachX + 2 * tuck, hp.attachY + 3 * tuck, 0.48 * tuck, scale, hp.pivotX, hp.pivotY);
    }
    // 7. Front arm tucked cleanly alongside torso
    if (has2BoneArm) {
      const up = rm.arm_f_upper, lw = rm.arm_f_lower;
      const uRot = -0.85 * tuck;
      const lRot = -1.65 * tuck;
      drawRigPart(ctx, slots.get('arm_f_upper'), up.attachX + 2 * tuck, up.attachY + 2 * tuck, uRot, scale, up.pivotX, up.pivotY);
      const uLen = (meta.armIK?.upperLen || 9.2);
      const elX = up.attachX + 2 * tuck - Math.sin(uRot) * uLen * 0.72;
      const elY = up.attachY + 2 * tuck + Math.cos(uRot) * uLen * 0.72;
      drawRigPart(ctx, slots.get('arm_f_lower'), elX, elY, lRot, scale, lw.pivotX, lw.pivotY);
    } else if (rm.arm_f) {
      const af = rm.arm_f;
      drawRigPart(ctx, slots.get('arm_f'), af.attachX, af.attachY, -0.75 * tuck, scale, af.pivotX, af.pivotY);
    }
    ctx.restore();
    return true;
  }

  // Distinct Attack Skeletal Choreography (windup -> cleave / thrust / bow recoil / spell cast)!
  const atkMax = Math.max(0.12, h.attackAnimMax || 0.3);
  const atkProg = (h.attackAnim > 0 && !h.downed) ? Math.max(0, Math.min(1, 1 - h.attackAnim / atkMax)) : -1;
  let atkSweep = 0, atkExtend = 0, atkLungeX = 0, atkTorsoAdd = 0;

  if (atkProg >= 0) {
    const isMeleeSlash =
      (h.cls === 'vanguard' && (h.weaponIdx === 0 || h.weaponIdx === 2)) ||
      (h.cls === 'assassin' && (h.weaponIdx === 0 || h.weaponIdx === 2));
    const isSpearThrust = (h.cls === 'vanguard' && h.weaponIdx === 1);

    if (isMeleeSlash) {
      if (atkProg < 0.24) {
        const wp = atkProg / 0.24;
        atkSweep = -0.95 * wp;
        atkLungeX = -1.6 * wp;
        atkTorsoAdd = -0.09 * wp;
      } else {
        const cp = (atkProg - 0.24) / 0.76;
        const ease = 1 - Math.pow(1 - cp, 2.3);
        atkSweep = (-0.95 + ease * 1.98) * (1 - cp * 0.20);
        atkLungeX = Math.sin(cp * Math.PI) * 4.2;
        atkTorsoAdd = Math.sin(cp * Math.PI) * 0.17;
      }
    } else if (isSpearThrust) {
      const th = Math.sin(atkProg * Math.PI);
      atkExtend = th * 8.2;
      atkLungeX = th * 3.8;
      atkTorsoAdd = th * 0.14;
    } else if (h.cls === 'archer') {
      const kick = Math.sin(atkProg * Math.PI);
      atkSweep = -kick * 0.18;
      atkExtend = -kick * 3.4;
    } else {
      if (atkProg < 0.22) {
        atkSweep = -0.40 * (atkProg / 0.22);
      } else {
        const cp = (atkProg - 0.22) / 0.78;
        atkSweep = -0.40 + Math.sin(cp * Math.PI * 0.85) * 0.78;
        atkExtend = Math.sin(cp * Math.PI) * 4.6;
        atkTorsoAdd = Math.sin(cp * Math.PI) * 0.11;
      }
    }
  }

  // Real articulated gait & joint angles (idle breathing, bouncy run stride, grounded knee-bend crouch, Ladder Climb UP/DOWN, Summoner hover!)
  const isOnLadder = !!h.onLadder && !h.downed;
  const isClimbUp = isOnLadder && (h.vy || 0) < -10;
  const isClimbDown = isOnLadder && (h.vy || 0) > 10;
  const climbCycle = h.climbPhase || 0;
  const climbSin = Math.sin(climbCycle);
  const isClimbingHands = isOnLadder && atkProg < 0 && !h.chargingBow;

  const isSummonerFloat = h.cls === 'summoner' && !h.downed && !h.onLadder;
  const breath = Math.sin(time * 3.9 + h.id);
  const runSin = isMoving ? Math.sin(h.runPhase) : 0;
  const runCos = isMoving ? Math.cos(h.runPhase) : 0;
  const runHop = (isMoving && !isSummonerFloat && !isOnLadder) ? (Math.abs(runSin) * (isCrouch ? 1.4 : 3.4)) : 0;
  const climbBob = isClimbUp
    ? Math.abs(climbSin) * 3.0
    : (isClimbDown ? -Math.abs(climbSin) * 2.2 : 0);
  const climbSwayX = isClimbUp
    ? (climbSin * 2.2)
    : (isClimbDown ? (climbSin * 1.8) : 0);
  // Subtle chest-only idle bob (keeps waist/knees locked!)
  const idleBob = (!isMoving && !isCrouch && !inAir && !isSummonerFloat && !isOnLadder) ? (breath * 0.35) : (isOnLadder && !isClimbUp && !isClimbDown ? breath * 0.45 : 0);
  const summonerHover = isSummonerFloat
    ? (isCrouch
      ? (2.5 + Math.sin(time * 3.0 + h.id) * 0.7)
      : (isMoving
        ? (8.0 + Math.sin(time * 5.0 + h.id) * 1.4)
        : (7.4 + Math.sin(time * 3.2 + h.id) * 2.1)))
    : 0;
  const floatOff = summonerHover + ((h.cls === 'mage' && h.ultFloatTimer > 0) ? (12 + Math.sin(time * 8) * 3.5) : 0);

  const hipCrouchDrop = isKatanaCounter ? 4.8 : (isCrouch ? (isDress ? 2.6 : 10.6) : 0);
  const upperCrouchDrop = isKatanaCounter ? 8.6 : (isCrouch ? (isDress ? 7.8 : (isMoving ? 13.0 : 13.8)) : 0);

  const bodyLean = isOnLadder
    ? ((isClimbUp ? (0.11 + climbSin * 0.04) : (isClimbDown ? (-0.05 + climbSin * 0.035) : 0.04)) + atkTorsoAdd)
    : (isKatanaCounter
      ? 0.34
      : ((isCrouch
        ? (isMoving ? 0.28 : 0.22)
        : (isMoving
          ? (isSummonerFloat ? 0.21 : 0.14) + torsoLean * 0.35
          : torsoLean * 0.40)) + atkTorsoAdd));
  // Smoothly clamped headTilt (±0.26 rad on ladder so Climb UP looks up and Climb DOWN looks down!)
  const headTilt = isOnLadder
    ? (isClimbUp
      ? (-0.25 + climbSin * 0.03)
      : (isClimbDown
        ? (0.27 + climbSin * 0.03)
        : Math.max(-0.20, Math.min(0.20, localAim * 0.22))))
    : (isKatanaCounter
      ? -0.14
      : (Math.max(-0.20, Math.min(0.20, localAim * 0.25)) - bodyLean * 0.35 + (!isMoving ? breath * 0.018 : 0)));
  const rawCapeSway = isOnLadder
    ? (isClimbDown
      ? (0.36 + Math.sin(time * 9.5 + h.id) * 0.09)
      : (isClimbUp ? (0.06 + Math.sin(climbCycle * 2) * 0.05) : (0.05 + Math.sin(time * 4.2 + h.id) * 0.04)))
    : ((isMoving ? (isSummonerFloat ? 0.44 : 0.34) : (isSummonerFloat ? 0.12 : (h.cls === 'vanguard' ? 0.14 : 0.05)))
      + Math.sin(time * 6.5 + h.id) * 0.09 + (inAir ? 0.26 : 0) + (atkProg >= 0 ? 0.14 : 0));
  // Keep Cleric's leather backpack snug against her back (minimal sway!)
  const capeSway = h.cls === 'cleric' ? (rawCapeSway * 0.15) : rawCapeSway;

  // Real 2-Bone Knee-Bending Leg Kinematics (Strike Force Heroes Run / Tucked Jump / One-Knee Crouch / Ladder Climb!)
  // NOTE: In all 5 legged cutout rigs, `leg_b` attaches on the FORWARD hip (+X) and `leg_f` on the REAR hip (-X)!
  let legFAng = 0, legBAng = 0, legFKnee = 0, legBKnee = 0;
  let legFXOff = 0, legBXOff = 0, legFYOff = hipCrouchDrop, legBYOff = hipCrouchDrop;
  if (isOnLadder) {
    const legLiftScale = isDress ? 0.56 : 1.0;
    const legAngScale = isDress ? 0.58 : 1.0;
    if (isClimbUp) {
      const liftF = Math.max(0, -climbSin);
      const liftB = Math.max(0, climbSin);
      legFAng = (-0.22 - liftF * 0.62) * legAngScale;
      legBAng = (-0.16 - liftB * 0.62) * legAngScale;
      legFKnee = (0.28 + liftF * 0.72) * legAngScale;
      legBKnee = (0.24 + liftB * 0.72) * legAngScale;
      legFXOff = 1.0 + liftF * 1.8 * legLiftScale;
      legBXOff = -1.0 + liftB * 1.8 * legLiftScale;
      legFYOff = -liftF * 6.2 * legLiftScale;
      legBYOff = -liftB * 6.2 * legLiftScale;
    } else if (isClimbDown) {
      const stepF = Math.max(0, climbSin);
      const stepB = Math.max(0, -climbSin);
      legFAng = (-0.34 + stepF * 0.42) * legAngScale;
      legBAng = (-0.28 + stepB * 0.42) * legAngScale;
      legFKnee = (0.58 - stepF * 0.34) * legAngScale;
      legBKnee = (0.54 - stepB * 0.34) * legAngScale;
      legFXOff = 0.6 + (1 - stepF) * 1.2 * legLiftScale;
      legBXOff = -0.8 + (1 - stepB) * 1.2 * legLiftScale;
      legFYOff = (stepF * 4.4 - 2.2) * legLiftScale;
      legBYOff = (stepB * 4.4 - 2.2) * legLiftScale;
    } else {
      legFAng = -0.34 * legAngScale;
      legBAng = -0.14 * legAngScale;
      legFKnee = 0.48 * legAngScale;
      legBKnee = 0.22 * legAngScale;
      legFXOff = 1.4 * legLiftScale;
      legBXOff = -1.0 * legLiftScale;
      legFYOff = -2.6 * legLiftScale;
      legBYOff = 0.6 * legLiftScale;
    }
  } else if (isKatanaCounter) {
    // Low wide Iaido counter lunge: forward hip (`leg_b`) planted deep forward, rear hip (`leg_f`) braced back!
    legBAng = -0.78; legBKnee = 0.76; legBXOff = 2.6; legBYOff = 4.6;
    legFAng = 0.50;  legFKnee = 0.30; legFXOff = -2.6; legFYOff = 5.4;
  } else if (isSummonerFloat) {
    if (isCrouch) {
      legFAng = 0.26; legBAng = 0.38;
      legFXOff = -1.5; legBXOff = -2.2;
      legFYOff = hipCrouchDrop - 1.0; legBYOff = hipCrouchDrop - 0.5;
    } else if (isMoving || inAir) {
      const glideWave = Math.sin(time * 4.8 + h.id) * 0.06;
      legFAng = 0.22 + glideWave;
      legBAng = 0.36 - glideWave;
      legFXOff = -2.2; legBXOff = -3.6;
      legFYOff = -1.0; legBYOff = -0.4;
    } else {
      const hoverWave = Math.sin(time * 3.2 + h.id) * 0.035;
      legFAng = 0.07 + hoverWave;
      legBAng = 0.16 - hoverWave;
      legFXOff = -0.6; legBXOff = -1.2;
    }
  } else if (isCrouch) {
    if (isMoving) {
      // Authentic Strike Force Heroes Low Crouch-Walk (duck-walk stepping with deeply bent knees!)
      const sF = runSin, cF = runCos;
      const sB = -runSin, cB = -runCos;
      legFAng = -0.84 - sF * 0.44;
      legBAng = -0.84 - sB * 0.44;
      legFKnee = 1.20 + Math.max(0, -sF) * 0.46 + Math.max(0, cF) * 0.24;
      legBKnee = 1.20 + Math.max(0, -sB) * 0.46 + Math.max(0, cB) * 0.24;
      legFXOff = 1.6 + sF * 1.8;
      legBXOff = -1.2 + sB * 1.8;
      legFYOff = 9.4 + Math.min(0, -cF * 1.6);
      legBYOff = 9.4 + Math.min(0, -cB * 1.6);
    } else {
      // Authentic Strike Force Heroes Deep One-Knee Tactical Kneel:
      // - Pelvis & torso drop low (~14px);
      // - Forward hip (`leg_b`): thigh drives horizontal/slightly-up forward, knee raised high, vertical shin with boot flat on ground;
      // - Rear hip (`leg_f`): thigh drops straight down so BACK KNEE rests RIGHT ON THE GROUND (`y = 0`), rear shin & boot folded FLAT HORIZONTALLY behind!
      legBAng = -1.86; legBKnee = 1.84; legBXOff = -1.6; legBYOff = 9.8;
      legFAng = 0.10;  legFKnee = 1.48; legFXOff = 2.8;  legFYOff = 11.8;
    }
  } else if (inAir) {
    // Authentic Strike Force Heroes Mid-Air Tucked Jump:
    // - Rising/Apex: both knees tucked forward-bent neatly underneath body!
    // - Falling fast: front leg extends smoothly to brace for landing!
    const fallBlend = Math.max(0, Math.min(1, ((h.vy || 0) - 90) / 260));
    legBAng = -0.70 + fallBlend * 0.24;
    legBKnee = 1.06 - fallBlend * 0.66;
    legFAng = -0.20 + fallBlend * 0.44;
    legFKnee = 0.96 - fallBlend * 0.22;
    legBXOff = 1.2; legFXOff = -1.0;
    legBYOff = -2.6 + fallBlend * 1.4;
    legFYOff = -1.4 + fallBlend * 1.6;
  } else if (isMoving) {
    // Authentic Strike Force Heroes Sprint Cycle (driving forward knee + sharp rear heel kick-up behind!)
    const sF = runSin, cF = runCos;
    const sB = -runSin, cB = -runCos;
    legFAng = -sF * 0.66 - 0.06;
    legBAng = -sB * 0.66 - 0.06;
    legFKnee = 0.14 + Math.max(0, -sF) * 0.74 + Math.max(0, cF) * 0.44;
    legBKnee = 0.14 + Math.max(0, -sB) * 0.74 + Math.max(0, cB) * 0.44;
    legFXOff = sF * 1.4;
    legBXOff = sB * 1.4;
    legFYOff = Math.min(0, -cF * 2.2) + Math.max(0, Math.abs(sF) - 0.2) * 1.6;
    legBYOff = Math.min(0, -cB * 2.2) + Math.max(0, Math.abs(sB) - 0.2) * 1.6;
  } else {
    // Grounded SFH combat idle stance (subtle knee flex so boots sit solid & athletic!)
    legBAng = -0.13; legBKnee = 0.15; legBXOff = 0.4; legBYOff = 0.3;
    legFAng = 0.11;  legFKnee = 0.08; legFXOff = -0.4; legFYOff = 0.2;
  }

  // Exact upper-body aim direction (compensates for bodyLean so steep top/bottom floor aiming never stalls even while running/crouching!)
  const worldAimClamped = Math.max(-1.55, Math.min(1.55, localAim));
  const aimInTorso = Math.max(-1.72, Math.min(1.62, worldAimClamped - bodyLean));
  const cosA = Math.cos(aimInTorso), sinA = Math.sin(aimInTorso);

  const shP = rm.arm_f_upper || rm.arm_f || { attachX: -9, attachY: -44 };
  const backP = rm.arm_b || { attachX: 9, attachY: -42 };
  const L1 = ik.upperLen || 10.5;
  const L2 = ik.lowerLen || 10.8;
  const maxReach = L1 + L2 - 0.5;

  // =========================================================================
  // PER-CLASS, PER-WEAPON 2-BONE HAND TARGETS (100% locked to painted grips!)
  // =========================================================================
  let tgtHandX = shP.attachX + cosA * (maxReach * 0.78);
  let tgtHandY = shP.attachY + sinA * (maxReach * 0.78);
  let elbowBend = 1; // +1 = bend elbow downward/back naturally
  let gripRot = aimInTorso;
  let drawMainGrip = true;
  let drawBackGrip = false;
  let backTargetX = null, backTargetY = null;
  let backArmRot = (isMoving ? (runSin * 0.58 - 0.16) : (-0.14 + breath * 0.05));
  let bladeAng = aimInTorso + atkSweep;
  let bowGripX = 0, bowGripY = 0, nockX = 0, nockY = 0, bowPull = 0;
  let stoneX = 0, stoneY = 0;
  let frontWeaponBehindHand = true;

  if (h.cls === 'vanguard') {
    const wIdx = h.weaponIdx;
    // Sword/Hammer hold forward-right with athletic bent elbow; Spear aims cleanly straight ahead!
    if (wIdx === 0) {
      // Sword — Heroic ~45° upward guard in idle/run (Image 1!), cleaving cleanly forward on attack / Q dash!
      const sw = (h.swordDashTimer > 0) ? (-1.05 + (1 - Math.min(1, h.swordDashTimer / 0.20)) * 2.2) : (h.swordSpinTimer > 0 ? 0 : atkSweep);
      const isSwinging = atkProg >= 0 || h.swordDashTimer > 0 || h.swordSpinTimer > 0;
      const r = maxReach * (isSwinging ? 0.90 : 0.76);
      const hAng = aimInTorso + (isSwinging ? (sw * 0.42) : (-0.18 + (isMoving ? runSin * 0.07 : breath * 0.02)));
      tgtHandX = shP.attachX + Math.cos(hAng) * r;
      tgtHandY = shP.attachY + Math.sin(hAng) * r + (isSwinging ? 1.5 : -0.5);
      bladeAng = isSwinging ? (aimInTorso + sw - 0.16) : (aimInTorso - 0.76);
      gripRot = bladeAng;
    } else if (wIdx === 1) {
      // Spear — firm horizontal-forward thrust or deep javelin pull-back on R windup!
      const thrust = h.spearUltAiming ? (-6.5 - (h.spearUltCharge || 0) * 5.0) : (h.spearThrowAnim > 0 ? 7.5 : atkExtend * 0.72);
      const r = Math.min(maxReach, maxReach * 0.72 + thrust);
      tgtHandX = shP.attachX + cosA * r;
      tgtHandY = shP.attachY + sinA * r + (h.spearUltAiming ? -5.0 : 1.0);
      bladeAng = aimInTorso + (h.spearUltAiming ? -0.14 : (atkProg >= 0 ? 0.03 : -0.06));
      gripRot = bladeAng;
    } else {
      // War Hammer — heavy grounded forward grip, whipping overhead during attack / Q throw!
      const sw = atkSweep * 0.48;
      const r = maxReach * (0.74 + (atkProg >= 0 ? 0.16 : 0));
      tgtHandX = shP.attachX + Math.cos(aimInTorso + sw) * r;
      tgtHandY = shP.attachY + Math.sin(aimInTorso + sw) * r + 2.0;
      bladeAng = aimInTorso + atkSweep - 0.24;
      gripRot = bladeAng;
    }
    // Off-hand shield braces forward on arm_b!
    backArmRot = (h.blocking ? -1.18 : -0.58) + aimInTorso * 0.25;
  } else if (h.cls === 'assassin') {
    const wIdx = h.weaponIdx;
    if (wIdx === 2) {
      // KATANA: TRUE 2-HANDED HILT GRIP (Image 4!) + LOW COILED IAIDO Q PARRY STANCE (Image 5!)
      const counterFlash = h.katanaCounterStrikeAnim > 0;
      if (isKatanaCounter) {
        // Image 5 Iaido Counter Stance: Katana low across hip pointing BACKWARD-UP behind hip,
        // front hand clutching forward hilt, back hand gripping behind guard along waist!
        bladeAng = Math.PI - 0.26;
        tgtHandX = 6.0;
        tgtHandY = -27.5;
        backTargetX = -4.2;
        backTargetY = -25.2;
        elbowBend = -1;
        gripRot = bladeAng;
        drawMainGrip = true;
        drawBackGrip = true;
      } else {
        // Image 4 Kendo 2-Handed Stance: blade angled upward ~40° in guard/run, raising high overhead on windup & slicing down!
        const isSwinging = atkProg >= 0 || counterFlash;
        bladeAng = counterFlash
          ? (aimInTorso + 0.95 - (h.katanaCounterStrikeAnim / 0.42) * 1.85)
          : (isKatanaCrouch
            ? (aimInTorso - 0.12)
            : (isSwinging ? (aimInTorso + atkSweep - 0.28) : (aimInTorso - 0.68)));
        const baseDist = isKatanaCrouch ? 12.5 : (maxReach * (isSwinging ? 0.84 : 0.76));
        const handAng = isKatanaCrouch
          ? 0.22
          : (isSwinging ? (aimInTorso + atkSweep * 0.48 - 0.14) : (aimInTorso - 0.14));
        tgtHandX = shP.attachX + Math.cos(handAng) * baseDist + 5.5;
        tgtHandY = shP.attachY + Math.sin(handAng) * baseDist + (isKatanaCrouch ? 5.2 : 0.5);
        gripRot = bladeAng;

        // Back hand locks cleanly onto the lower hilt (pommel end) 6.4px behind upper hand along blade axis!
        const lowerOff = 6.4;
        backTargetX = tgtHandX - Math.cos(bladeAng) * lowerOff;
        backTargetY = tgtHandY - Math.sin(bladeAng) * lowerOff;
        drawMainGrip = true;
        drawBackGrip = true;
      }
    } else if (wIdx === 0) {
      // Dual Daggers — agile bent-elbow fighting stance
      bladeAng = aimInTorso + atkSweep;
      tgtHandX = shP.attachX + Math.cos(aimInTorso + atkSweep * 0.4) * (maxReach * 0.78) + 2;
      tgtHandY = shP.attachY + Math.sin(aimInTorso + atkSweep * 0.4) * (maxReach * 0.78) + 1;
      gripRot = bladeAng;
      backArmRot = (aimInTorso - 0.65 - atkSweep * 0.35) - ik.backNeutralAng;
    } else {
      // Shuriken — authentic 2-hand pressed ready stance, 1-hand flick throw, & 2-hand Ultimate R volley!
      const isShurikenUlt = (h.shurikenUltAnim || 0) > 0 && !h.downed;
      elbowBend = 1;
      drawMainGrip = true;
      drawBackGrip = true;
      gripRot = aimInTorso;
      if (isShurikenUlt) {
        // Ultimate R (Vũ Bão Phi Tiêu): Coil briefly -> BOTH hands thrust forward simultaneously in a wide dual-hand fan volley!
        const uProg = Math.max(0, Math.min(1, 1 - h.shurikenUltAnim / 0.42));
        let thrustAmt = 0;
        let spread = 0;
        if (uProg < 0.20) {
          const w = uProg / 0.20;
          thrustAmt = -0.34 * w;
          spread = 0.04 * w;
        } else if (uProg < 0.72) {
          const f = (uProg - 0.20) / 0.52;
          const ease = Math.sin(Math.min(1, f * 1.15) * Math.PI * 0.5);
          thrustAmt = -0.34 + ease * 1.30;
          spread = ease * 0.24;
        } else {
          const r = (uProg - 0.72) / 0.28;
          thrustAmt = 0.96 * (1 - r);
          spread = 0.24 * (1 - r);
        }
        const bLen = ik.backLen || 19.5;
        const fReach = Math.max(maxReach * 0.46, maxReach * Math.min(0.98, 0.58 + thrustAmt * 0.40));
        const bReach = Math.max(bLen * 0.46, bLen * Math.min(0.98, 0.58 + thrustAmt * 0.40));
        tgtHandX = shP.attachX + Math.cos(aimInTorso - spread) * fReach;
        tgtHandY = shP.attachY + Math.sin(aimInTorso - spread) * fReach;
        backTargetX = backP.attachX + Math.cos(aimInTorso + spread) * bReach;
        backTargetY = backP.attachY + Math.sin(aimInTorso + spread) * bReach;
      } else if (atkProg >= 0) {
        // Normal Attack: Support hand stays steady at chest; front throwing hand snaps sharply forward & returns!
        const holdX = 7.5 + cosA * 5.0;
        const holdY = -36.5 + sinA * 4.5;
        backTargetX = holdX;
        backTargetY = holdY;
        if (atkProg < 0.18) {
          const c = atkProg / 0.18;
          const r = maxReach * (0.58 - 0.06 * c);
          tgtHandX = shP.attachX + Math.cos(aimInTorso - 0.12 * c) * r;
          tgtHandY = shP.attachY + Math.sin(aimInTorso - 0.12 * c) * r;
        } else if (atkProg < 0.66) {
          const snap = Math.sin(((atkProg - 0.18) / 0.48) * Math.PI * 0.65);
          const r = maxReach * (0.54 + snap * 0.44);
          tgtHandX = shP.attachX + cosA * r;
          tgtHandY = shP.attachY + sinA * r;
        } else {
          const rec = (atkProg - 0.66) / 0.34;
          const endR = maxReach * 0.90;
          const ex = shP.attachX + cosA * endR;
          const ey = shP.attachY + sinA * endR;
          tgtHandX = ex + (holdX - cosA * 1.4 - ex) * rec;
          tgtHandY = ey + (holdY - sinA * 1.4 - ey) * rec;
        }
      } else {
        // Idle / Run / Crouch: BOTH hands pressed closely together in front of chest clamping the shuriken!
        const pressDist = 11.5 + (isMoving ? Math.sin(h.runPhase * 2) * 0.7 : breath * 0.4);
        const cxP = 3.5 + cosA * pressDist;
        const cyP = -37.0 + sinA * pressDist;
        tgtHandX = cxP - cosA * 1.0;
        tgtHandY = cyP - sinA * 1.0 + 0.8;
        backTargetX = cxP + cosA * 1.4;
        backTargetY = cyP + sinA * 1.4 - 0.8;
      }
    }
  } else if (h.cls === 'summoner') {
    const wIdx = h.weaponIdx;
    if (wIdx === 0) {
      // GOLEM RUNESTONE: TRUE 2-HANDED CRADLING POSE (both hands hold left & right clasps of the floating stone!)
      const push = (atkProg >= 0 ? Math.sin(atkProg * Math.PI) * 4.5 : 0) + (h.summonGlowAnim > 0 ? 2.5 : 0);
      stoneX = 11.5 + cosA * (4.5 + push);
      stoneY = -36.5 + sinA * (4.5 + push) + Math.sin(time * 4.2 + h.id) * 1.4;
      // Front hand cradles LEFT-LOWER side of the Golem Runestone; Back hand cradles RIGHT-LOWER side!
      tgtHandX = stoneX - 5.8;
      tgtHandY = stoneY + 2.2;
      backTargetX = stoneX + 5.8;
      backTargetY = stoneY + 2.0;
      elbowBend = 1;
      gripRot = -0.35;
      drawMainGrip = true;
      drawBackGrip = true;
      frontWeaponBehindHand = true;
    } else if (wIdx === 1) {
      // Necronomicon — arm_b cradles open gothic grimoire cleanly underneath (NO oval blob covering book spine!); arm_f channels dark magic!
      backTargetX = 14.5 + cosA * 3.0;
      backTargetY = -39.5 + sinA * 2.5 + Math.sin(time * 3.8 + h.id) * 1.2;
      tgtHandX = shP.attachX + Math.cos(aimInTorso + atkSweep * 0.35) * (maxReach * 0.72) + 2.5;
      tgtHandY = shP.attachY + Math.sin(aimInTorso + atkSweep * 0.35) * (maxReach * 0.72) - 4.5;
      drawMainGrip = false;
      drawBackGrip = false;
    } else {
      // Beast Staff — both hands grip staff smoothly aiming forward!
      tgtHandX = shP.attachX + cosA * (maxReach * 0.72 + atkExtend * 0.35) + 3.0;
      tgtHandY = shP.attachY + sinA * (maxReach * 0.72 + atkExtend * 0.35) + 1.0;
      bladeAng = aimInTorso + atkSweep * 0.32;
      gripRot = bladeAng;
      backTargetX = tgtHandX + Math.cos(bladeAng) * 9.0;
      backTargetY = tgtHandY + Math.sin(bladeAng) * 9.0;
      drawMainGrip = true;
      drawBackGrip = true;
    }
  } else if (h.cls === 'archer') {
    const wIdx = h.weaponIdx;
    if (wIdx === 1) {
      // Crossbow (weapons[1] = 'crossbow'!) — front hand on sculpted pistol grip; back hand supports forend under prod!
      tgtHandX = shP.attachX + cosA * (maxReach * 0.72) + 1.5;
      tgtHandY = shP.attachY + sinA * (maxReach * 0.72) + 1.0;
      gripRot = aimInTorso;
      backTargetX = tgtHandX + Math.cos(aimInTorso) * 11.0;
      backTargetY = tgtHandY + Math.sin(aimInTorso) * 11.0 + 1.5;
      drawBackGrip = true;
    } else {
      // Longbow (weapons[0]) / Shortbow (weapons[2]) — TRUE 2-HAND ARCHERY! arm_b extends holding bow grip; arm_f pulls bowstring nock!
      const isLong = wIdx === 0;
      const bowDist = isLong ? 18.0 : 14.5;
      bowGripX = backP.attachX + cosA * bowDist;
      bowGripY = backP.attachY + sinA * bowDist;
      backTargetX = bowGripX;
      backTargetY = bowGripY;
      drawBackGrip = true;

      if (isLong) {
        bowPull = h.chargingBow ? (0.28 + h.bowCharge * 0.72) : (h.attackAnim > 0.12 ? 0.08 : 0.22);
      } else {
        bowPull = h.attackAnim > 0 ? Math.max(0.06, (h.attackAnim / (h.attackAnimMax || 0.22)) * 0.78) : 0.28;
      }
      // Exact nock offset matching painted longbow nock collars (-34 * 0.4766 = -16.2px) & shortbow (-7.5px)!
      const stringOff = (isLong ? 16.2 : 7.5) + bowPull * (isLong ? 11.5 : 9.0);
      nockX = bowGripX - cosA * stringOff;
      nockY = bowGripY - sinA * stringOff;
      tgtHandX = nockX;
      tgtHandY = nockY;
      elbowBend = -1; // archery draw elbow raises back-up cleanly!
      gripRot = aimInTorso;
    }
  } else if (h.cls === 'cleric') {
    // Back arm cradles newly redesigned ornate Holy Tome; front arm weaves light / waves / purple potion!
    backTargetX = 14.5 + cosA * 3.0;
    backTargetY = -36.0 + sinA * 2.5 + Math.sin(time * 4.2 + h.id) * 1.3;
    const isPotion = h.weaponIdx === 2;
    const castR = maxReach * (isPotion ? 0.78 : 0.74);
    const castAng = aimInTorso + (isPotion ? (-0.25 + atkSweep * 0.85) : (atkSweep * 0.45 - 0.15));
    tgtHandX = shP.attachX + Math.cos(castAng) * castR;
    tgtHandY = shP.attachY + Math.sin(castAng) * castR;
    drawMainGrip = false;
    drawBackGrip = false;
  } else {
    // Mage — Upright staff stance (~65° upward, Image 2!) when idle/moving; levels & thrusts straight forward ONLY when casting!
    if (h.ultFloatTimer > 0) {
      bladeAng = -Math.PI * 0.5 + Math.sin(time * 10) * 0.08;
      tgtHandX = shP.attachX + 4;
      tgtHandY = shP.attachY - 14;
      backTargetX = tgtHandX + 1.5;
      backTargetY = tgtHandY - 5.5;
      drawBackGrip = true;
    } else if (atkProg >= 0) {
      // Snap staff straight forward toward target immediately on cast, hold level while firing, then smoothly return upright!
      const castAmt = atkProg < 0.14
        ? (atkProg / 0.14)
        : (atkProg < 0.68 ? 1.0 : Math.max(0, 1 - (atkProg - 0.68) / 0.32));
      const restAng = -1.22 + aimInTorso * 0.16;
      const fireAng = aimInTorso;
      bladeAng = restAng + (fireAng - restAng) * castAmt;
      const restX = shP.attachX + 12.5, restY = shP.attachY + 2.0;
      const fireX = shP.attachX + cosA * (maxReach * 0.88 + atkExtend * 0.45);
      const fireY = shP.attachY + sinA * (maxReach * 0.88 + atkExtend * 0.45);
      tgtHandX = restX + (fireX - restX) * castAmt;
      tgtHandY = restY + (fireY - restY) * castAmt;
    } else {
      // Iconic upright wizard staff pose (Image 2!)
      bladeAng = -1.22 + aimInTorso * 0.16 + (isMoving ? Math.sin(h.runPhase) * 0.05 : breath * 0.02);
      tgtHandX = shP.attachX + 12.5 + (isMoving ? Math.sin(h.runPhase) * 1.4 : 0);
      tgtHandY = shP.attachY + 2.0 + breath * 0.5;
    }
    gripRot = bladeAng;
  }

  // Override arm targets for Ladder Climb UP / Climb DOWN / Cling!
  // Real in-game ladders are centered at x = 0 (rails at ~[-11, +11] in local torso space), scaled to each class's reach!
  if (isClimbingHands) {
    const fReach = Math.min(maxReach * 0.88, 19.5);
    const bLen = ik.backLen || 19.5;
    const railLeftX = Math.max(shP.attachX + 2.5, -8.5);
    drawMainGrip = true;
    drawBackGrip = true;
    gripRot = 0;
    if (isClimbUp) {
      // Hand-over-hand OVERHEAD climb UP: both arms reach UP along the left & right ladder rails (zero sideways splay!)
      const reachF = 0.5 + 0.5 * climbSin;
      const reachB = 0.5 - 0.5 * climbSin;
      elbowBend = -1; // Front elbow bends outward-left as forearm reaches high onto upper rail
      tgtHandX = railLeftX + reachF * 1.4;
      tgtHandY = shP.attachY - (4.5 + reachF * (fReach * 0.72));
      // 1-bone back arm stays locked cleanly along the right ladder rail (strictly upward angle -1.48..-1.12 rad!)
      const bUpAng = -1.12 - reachB * 0.36;
      backTargetX = backP.attachX + Math.cos(bUpAng) * bLen;
      backTargetY = backP.attachY + Math.sin(bUpAng) * bLen;
    } else if (isClimbDown) {
      // Braced hand-under-hand climb DOWN: head looks down, hands brace lower rungs cleanly on the rails!
      const lowF = 0.5 - 0.5 * climbSin;
      const lowB = 0.5 + 0.5 * climbSin;
      elbowBend = 1; // Downward braced elbow bend
      tgtHandX = railLeftX + (1 - lowF) * 1.6;
      tgtHandY = shP.attachY - 3.5 + lowF * (fReach * 0.68);
      // 1-bone back arm braces downward along the right ladder rail (strictly downward angle +1.02..+1.40 rad!)
      const bDnAng = 1.02 + lowB * 0.38;
      backTargetX = backP.attachX + Math.cos(bDnAng) * bLen;
      backTargetY = backP.attachY + Math.sin(bDnAng) * bLen;
    } else {
      // Braced idle cling on ladder: front hand grips upper left rail, back hand steadies right rail!
      elbowBend = -1;
      tgtHandX = railLeftX + 1.0;
      tgtHandY = shP.attachY - fReach * 0.56;
      backTargetX = backP.attachX + Math.cos(-1.26) * bLen;
      backTargetY = backP.attachY + Math.sin(-1.26) * bLen;
    }
  } else if (isOnLadder) {
    // Attacking/shooting while clinging to ladder: back hand holds the upper right ladder rail firmly!
    const bLen = ik.backLen || 19.5;
    backTargetX = backP.attachX + Math.cos(-1.30) * bLen;
    backTargetY = backP.attachY + Math.sin(-1.30) * bLen;
    drawBackGrip = true;
  }

  // Solve 2-bone elbow IK for arm_f!
  const ikSol = solveElbow2Bone(shP.attachX, shP.attachY, tgtHandX, tgtHandY, L1, L2, elbowBend);
  const handX = ikSol.hx;
  const handY = ikSol.hy;

  // Solve back arm rotation to physically touch backTargetX, backTargetY!
  let backHandX = backP.attachX + Math.cos(backArmRot + ik.backNeutralAng) * ik.backLen;
  let backHandY = backP.attachY + Math.sin(backArmRot + ik.backNeutralAng) * ik.backLen;
  if (backTargetX !== null && backTargetY !== null) {
    const bAng = Math.atan2(backTargetY - backP.attachY, backTargetX - backP.attachX);
    backArmRot = bAng - ik.backNeutralAng;
    const bReach = Math.min(ik.backLen, Math.hypot(backTargetX - backP.attachX, backTargetY - backP.attachY));
    backHandX = backP.attachX + Math.cos(bAng) * bReach;
    backHandY = backP.attachY + Math.sin(bAng) * bReach;
  }

  const rootY = -runHop - floatOff - climbBob;
  const socket = {
    isCutoutSocket: true,
    shoulderX: shP.attachX,
    shoulderY: shP.attachY,
    handX,
    handY,
    backHandX,
    backHandY,
    aimInTorso,
    bladeAng,
    atkSweep,
    atkExtend,
    atkProg,
    bowGripX,
    bowGripY,
    nockX,
    nockY,
    bowPull,
    stoneX,
    stoneY,
    layer: 'front',
  };

  // Soft arcane levitation glow & rising light motes beneath Summoner's floating bare feet!
  if (isSummonerFloat) {
    drawSummonerLevitationGlow(ctx, time, h, isBlue, summonerHover, isMoving, glowSprites);
  }

  ctx.save();
  ctx.translate(climbSwayX + atkLungeX, rootY);

  // Upper body pivot anchored directly at the hip joint line so melee torso lean NEVER detaches from legs!
  const hipPivotY = rm.leg_f ? rm.leg_f.attachY : (rm.torso ? rm.torso.attachY + 11 : -23);
  const breathSy = (!isMoving && !isCrouch) ? (1 + breath * 0.014) : (isCrouch ? 0.95 : 1);

  // 0. BACK-MOST LAYER (Auras + Cape / Scarf / Veil / Quiver / Backpack) DRAWN BEHIND BOTH LEGS!
  //    Guarantees Vanguard's cape (and all capes/cloaks) NEVER cross or clip over legs/knees!
  ctx.save();
  ctx.translate(0, upperCrouchDrop - idleBob);
  ctx.translate(0, hipPivotY);
  ctx.rotate(bodyLean);
  ctx.translate(0, -hipPivotY);

  if (h.cls === 'summoner' && rm.head) {
    const haloTex = getVfx(isBlue ? 'summoner_halo_blue' : 'summoner_halo_red');
    const hp = rm.head;
    ctx.save();
    ctx.translate(hp.attachX - 2, hp.attachY - 6);
    ctx.globalCompositeOperation = 'lighter';
    if (glowSprites) {
      ctx.globalAlpha = 0.42;
      ctx.drawImage(isBlue ? glowSprites.cyan : glowSprites.crimson, -34, -34, 68, 68);
    }
    ctx.rotate(time * 0.75);
    if (haloTex) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(haloTex, -29, -29, 58, 58);
    }
    ctx.restore();
  } else if (h.cls === 'cleric' && (h.clericUltVfxTimer > 0 || (h.attackAnimMax >= 0.5 && h.attackAnim > 0)) && !h.downed && rm.torso) {
    const wingTex = getVfx('angel_wings');
    if (wingTex) {
      const maxT = 1.45;
      const t = h.clericUltVfxTimer > 0 ? h.clericUltVfxTimer : h.attackAnim;
      const elapsed = Math.max(0, maxT - t);
      const unfurl = h.clericUltVfxTimer > 0 ? Math.min(1, elapsed / 0.20) : 1;
      const fade = h.clericUltVfxTimer > 0 ? Math.min(1, t / 0.38) : Math.min(1, t / 0.25);
      const flapY = 1 + Math.sin(time * 7.5) * 0.06;
      const sx = 0.35 + 0.65 * unfurl;
      const wW = 128, wH = wW * (wingTex.height / Math.max(1, wingTex.width));
      ctx.save();
      ctx.translate(rm.torso.attachX - 1, rm.torso.attachY - 12);
      if (glowSprites?.amber) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.34 * fade;
        ctx.drawImage(glowSprites.amber, -62, -46, 124, 92);
        ctx.restore();
      }
      ctx.scale(sx, flapY * (0.86 + 0.14 * unfurl));
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.96 * fade;
      ctx.drawImage(wingTex, -wW * 0.5, -wH * 0.52, wW, wH);
      ctx.restore();
    }
  }

  if (rm.cape_cloth) {
    const p = rm.cape_cloth;
    drawRigPart(ctx, slots.get('cape_cloth'), p.attachX, p.attachY, capeSway, scale, p.pivotX, p.pivotY);
  }
  ctx.restore();

  // 1. Back Leg (cleanly IN FRONT of cape! 2-Bone Knee-Articulated!)
  if (rm.leg_b) {
    const p = rm.leg_b;
    drawArticulatedLeg(ctx, p, slots.get('leg_b'), splitLegs?.get('leg_b'), p.attachX + legBXOff, p.attachY + legBYOff, legBAng, legBKnee, scale);
  }

  // 2. Front Leg tucked under tunic/dress (cleanly IN FRONT of cape! 2-Bone Knee-Articulated!)
  if (legsBehindTorso && rm.leg_f) {
    const p = rm.leg_f;
    drawArticulatedLeg(ctx, p, slots.get('leg_f'), splitLegs?.get('leg_f'), p.attachX + legFXOff, p.attachY + legFYOff, legFAng, legFKnee, scale);
  }

  // Upper body pivot group anchored at the WAIST/HIPS so breathing & melee lunges NEVER detach torso from thighs!
  ctx.save();
  ctx.translate(0, upperCrouchDrop - idleBob);
  ctx.translate(0, hipPivotY);
  ctx.rotate(bodyLean);
  ctx.translate(0, -hipPivotY);

  // 5. Back Arm (`arm_b`)
  if (rm.arm_b) {
    const p = rm.arm_b;
    drawRigPart(ctx, slots.get('arm_b'), p.attachX, p.attachY, backArmRot, scale, p.pivotX, p.pivotY);
  }

  // Back-pass off-hand weapon (Shield, Off-hand Dagger, Bow Riser, Tome — tucked away while actively climbing with both hands!)
  if (typeof drawWeaponLayerFn === 'function' && !isClimbingHands) {
    drawWeaponLayerFn({ ...socket, layer: 'back' });
  }

  // 6. Torso (breathing anchored cleanly at the WAIST/HIPS so coat hem stays 100% glued to legs!)
  if (rm.torso) {
    const p = rm.torso;
    const dressSway = isDress
      ? (isSummonerFloat
        ? (isMoving ? (0.08 + Math.sin(time * 5.0 + h.id) * 0.025) : Math.sin(time * 3.2 + h.id) * 0.02)
        : (isMoving ? runSin * 0.05 : 0))
      : 0;
    ctx.save();
    ctx.translate(0, hipPivotY);
    ctx.scale(1, breathSy);
    ctx.translate(0, -hipPivotY);
    drawRigPart(ctx, slots.get('torso'), p.attachX, p.attachY, dressSway, scale, p.pivotX, p.pivotY);
    ctx.restore();
  }

  if (!legsBehindTorso && rm.leg_f) {
    const p = rm.leg_f;
    drawArticulatedLeg(ctx, p, slots.get('leg_f'), splitLegs?.get('leg_f'), p.attachX + legFXOff, p.attachY + legFYOff, legFAng, legFKnee, scale);
  }

  // 7. Head (with intact collar overlap beneath -> ZERO neck gaps!)
  if (rm.head) {
    const p = rm.head;
    drawRigPart(ctx, slots.get('head'), p.attachX, p.attachY, headTilt, scale, p.pivotX, p.pivotY);
  }

  // 8. Front 2-Bone Articulated Arm (`arm_f_upper` + `arm_f_lower`) with rounded overlapping elbow!
  if (has2BoneArm) {
    const up = rm.arm_f_upper;
    const lo = rm.arm_f_lower;
    drawRigPart(ctx, slots.get('arm_f_upper'), shP.attachX, shP.attachY, ikSol.upperAng - ik.upperNeutralAng, scale, up.pivotX, up.pivotY);
    drawRigPart(ctx, slots.get('arm_f_lower'), ikSol.ex, ikSol.ey, ikSol.lowerAng - ik.lowerNeutralAng, scale, lo.pivotX, lo.pivotY);
  } else if (rm.arm_f) {
    const p = rm.arm_f;
    drawRigPart(ctx, slots.get('arm_f'), p.attachX, p.attachY, ikSol.upperAng - ik.upperNeutralAng, scale, p.pivotX, p.pivotY);
  }

  // 9. Main-hand Weapon sandwiched right at exact `(handX, handY)`! (Tucked cleanly while both hands grip ladder rungs!)
  if (typeof drawWeaponLayerFn === 'function' && frontWeaponBehindHand && !isClimbingHands) {
    drawWeaponLayerFn({ ...socket, layer: 'front' });
  }

  // 10. Sleek Layered Gripping Finger Wraps ON TOP of handles
  const gripScale = h.cls === 'vanguard' ? 1.05 : (h.cls === 'summoner' ? 0.82 : 0.92);
  const gripInk = h.cls === 'summoner' ? '#2c2238' : '#111520';
  if (drawMainGrip) {
    drawGripFingers(ctx, handX, handY, gripRot, ik.gripColor || '#cbd5e1', gripScale, gripInk);
  }
  if (drawBackGrip) {
    drawGripFingers(ctx, backHandX, backHandY, gripRot, ik.backGripColor || ik.gripColor || '#cbd5e1', gripScale * 0.92, gripInk);
  }

  ctx.restore(); // end upper body lean
  ctx.restore(); // end rootY
  return true;
}
