// v8 HiDPI 2D Painted Map, Living Atmosphere & Additive Combat VFX Renderer
// - Renders exact 1:1 high-res painted SFH maps from public/assets/maps/*.jpg onto 4050x1350 world space
// - Pre-baked radial glow sprites (ZERO shadowBlur lag, locked 60/144 FPS!)
// - Living environmental overlays: flickering torches/lanterns, fireflies, sunbeams, abyss mist, glowing lava & rising embers
// - Rich 2D combat VFX: blazing fireballs w/ flame tails, spinning ice crystal orbs, blizzard clouds & snow,
//   dark thunder clouds & thick jagged lightning, purple potion bottles w/ AoE splash, spinning thrown hammer & ground hammer pickup!

import { profile, WORLD_W, WORLD_H, INK } from './constants.js';
import { getMap, getPlatformYAt, getRideDragonState, isWindCurrentActive } from './maps.js';
import { bakeMapScenery, drawMapScenery, drawMapTraps, drawChimneySmoke, drawRodStrike } from './mapScenery.js';
import { state } from './state.js';
import { clamp } from './physics.js';
import { perf } from './perf.js';
import { preloadVfxAssets, getVfx, getCreatureSheet, drawSheetFrame } from './assets2d.js';
import { drawWarHammer, preloadWeaponAssets, preloadStep1BaseSprites, preloadCutoutRigs, preloadBlenderRigs } from './rigAssets2d.js';
import { drawHero2D } from './characters2d.js';
import { drawSummon2D } from './summons.js';

function createGlowSprite(inner, mid, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// Pre-bake soft painterly volumetric cloud puff sprite (zero flat cartoon outlines!)
function createCloudPuffSprite(topCol, midCol, botCol, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const blobs = [
    [0.50, 0.52, 0.36, midCol, 0.85],
    [0.32, 0.58, 0.28, botCol, 0.78],
    [0.68, 0.58, 0.28, botCol, 0.78],
    [0.44, 0.40, 0.26, topCol, 0.72],
    [0.60, 0.42, 0.24, topCol, 0.68],
  ];
  for (const [fx, fy, fr, col, alpha] of blobs) {
    const cx = fx * size, cy = fy * size, rad = fr * size;
    const grad = g.createRadialGradient(cx, cy - rad * 0.15, rad * 0.08, cx, cy, rad);
    grad.addColorStop(0, col);
    grad.addColorStop(0.58, col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// Pre-bake hand-inked cel-shaded golden leaf sprites for Erdtree falling-leaf VFX (zero per-frame path/shadow overhead!)
function createLeafSprite(fillCol, shadeCol, size = 28) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const cx = size * 0.5, cy = size * 0.5;
  g.save();
  g.translate(cx, cy);
  // Pointed oval golden leaf silhouette
  g.beginPath();
  g.moveTo(-10, 0);
  g.quadraticCurveTo(-3, -7.2, 9.5, 0);
  g.quadraticCurveTo(-3, 7.2, -10, 0);
  g.closePath();
  g.fillStyle = fillCol;
  g.fill();
  // Lower cel-shade half
  g.beginPath();
  g.moveTo(-10, 0);
  g.lineTo(9.5, 0);
  g.quadraticCurveTo(-3, 7.2, -10, 0);
  g.closePath();
  g.fillStyle = shadeCol;
  g.fill();
  // Hand-inked border + central vein + tiny stem
  g.strokeStyle = '#3f260c';
  g.lineWidth = 1.4;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-10, 0);
  g.quadraticCurveTo(-3, -7.2, 9.5, 0);
  g.quadraticCurveTo(-3, 7.2, -10, 0);
  g.closePath();
  g.stroke();
  g.lineWidth = 1.0;
  g.beginPath();
  g.moveTo(-12.5, 0.5);
  g.quadraticCurveTo(-2, -0.5, 7, 0);
  g.stroke();
  g.restore();
  return c;
}

// One-time pre-baked map toning presets (SFH figure-ground separation, zero per-frame FPS cost!)
const MAP_TONE_PRESETS = {
  village:     { filter: 'saturate(0.76) contrast(0.90) brightness(1.02)', haze: 'rgba(218, 236, 228, 0.09)' },
  liurnia:     { filter: 'saturate(0.80) contrast(0.91) brightness(1.03)', haze: 'rgba(196, 210, 238, 0.08)' },
  erdtree:     { filter: 'saturate(0.77) contrast(0.90) brightness(1.01)', haze: 'rgba(244, 236, 206, 0.08)' },
  altus:       { filter: 'saturate(0.74) contrast(0.89) brightness(0.98)', haze: 'rgba(236, 214, 194, 0.09)' },
  mountaintop: { filter: 'saturate(0.78) contrast(0.90) brightness(0.98)', haze: 'rgba(210, 228, 242, 0.08)' },
  farum:       { filter: 'saturate(0.75) contrast(0.89) brightness(0.96)', haze: 'rgba(228, 214, 192, 0.09)' },
};

function bakeTonedMapSurface(img, mapId) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  const preset = MAP_TONE_PRESETS[mapId] || MAP_TONE_PRESETS.village;
  try { g.filter = preset.filter; } catch (_) {}
  g.drawImage(img, 0, 0, c.width, c.height);
  try { g.filter = 'none'; } catch (_) {}
  g.fillStyle = preset.haze;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

export class Arena2DEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    this.dpr = 1;
    this.mapImages = new Map();
    this.mapScenery = new Map();
    this.bakedMaps = new Map(); // Pre-decoded GPU-ready offscreen surfaces for cropped viewport blitting!
    this.activeMapId = 'village';
    preloadVfxAssets();
    preloadWeaponAssets();
    preloadCutoutRigs();
    preloadBlenderRigs();
    preloadStep1BaseSprites();

    // Camera state & viewport frustum culling bounds (updated once per frame)
    this.camX = WORLD_W * 0.5;
    this.camY = WORLD_H * 0.55;
    this.zoom = 1.0;
    this._vMinX = 0; this._vMaxX = WORLD_W;
    this._vMinY = 0; this._vMaxY = WORLD_H;
    this._drawables = []; // Reusable zero-GC render sort list
    this._biomeGrads = {}; // Cached biome linear gradients (zero per-frame allocations!)

    // Pre-baked radial glow sprites (zero per-frame shadowBlur!)
    this.glows = {
      amber: createGlowSprite('rgba(255,250,210,0.95)', 'rgba(245,158,11,0.45)'),
      orange: createGlowSprite('rgba(255,235,170,0.95)', 'rgba(249,115,22,0.48)'),
      cyan: createGlowSprite('rgba(224,242,254,0.95)', 'rgba(56,189,248,0.46)'),
      emerald: createGlowSprite('rgba(209,250,229,0.95)', 'rgba(16,185,129,0.45)'),
      violet: createGlowSprite('rgba(245,208,254,0.95)', 'rgba(168,85,247,0.50)'),
      crimson: createGlowSprite('rgba(254,205,211,0.95)', 'rgba(244,63,94,0.48)'),
      white: createGlowSprite('rgba(255,255,255,0.95)', 'rgba(226,232,240,0.35)'),
    };

    // Pre-baked painterly volumetric storm cloud puff textures (Blizzard winter cumulus & Supercell thunderhead!)
    this.clouds = {
      snowTop: createCloudPuffSprite('rgba(240,249,255,0.96)', 'rgba(186,230,253,0.88)', 'rgba(125,211,252,0.72)'),
      snowMid: createCloudPuffSprite('rgba(186,230,253,0.90)', 'rgba(100,116,139,0.85)', 'rgba(51,65,85,0.82)'),
      snowBot: createCloudPuffSprite('rgba(100,116,139,0.86)', 'rgba(51,65,85,0.88)', 'rgba(30,41,59,0.85)'),
      stormTop: createCloudPuffSprite('rgba(99,102,241,0.78)', 'rgba(49,46,129,0.88)', 'rgba(23,23,54,0.92)'),
      stormDark: createCloudPuffSprite('rgba(55,48,107,0.90)', 'rgba(30,27,75,0.94)', 'rgba(15,15,38,0.96)'),
      stormFlash: createCloudPuffSprite('rgba(250,245,255,0.95)', 'rgba(192,132,252,0.82)', 'rgba(99,102,241,0.45)'),
      smokeDark: createCloudPuffSprite('rgba(51,65,85,0.88)', 'rgba(30,41,59,0.92)', 'rgba(15,23,42,0.94)'),
      smokeMid: createCloudPuffSprite('rgba(100,116,139,0.72)', 'rgba(51,65,85,0.80)', 'rgba(30,41,59,0.82)'),
    };

    // Pre-baked hand-inked golden leaf sprites (Erdtree ancient canopy falling leaves!)
    this.greenLeaves = [
      createLeafSprite('#b8e866', '#448d38'),
      createLeafSprite('#81cf4f', '#216333'),
    ];
    this.goldenLeaves = [
      createLeafSprite('#fef08a', '#facc15'),
      createLeafSprite('#fde047', '#eab308'),
      createLeafSprite('#fbbf24', '#d97706'),
    ];

    // Deterministic ambient particle seeds per biome (zero per-frame allocations!)
    this.ambientSeeds = Array.from({ length: 72 }, (_, i) => ({
      x: ((i * 197 + 73) % WORLD_W),
      y: ((i * 131 + 91) % WORLD_H),
      phase: i * 0.77,
      spd: 0.45 + (i % 5) * 0.16,
      sz: 2.2 + (i % 4) * 1.1,
    }));

    // Preload all 6 high-resolution SFH map artworks immediately!
    ['village', 'liurnia', 'erdtree', 'altus', 'mountaintop', 'farum'].forEach(id => this.preloadMapImage(id));
  }

  preloadMapImage(id) {
    if (this.mapImages.has(id)) return;
    const map = getMap(id);
    this.mapScenery.set(id, bakeMapScenery(map));
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      // Pre-bake softened SFH color grading once on load (zero per-frame filter cost!)
      const tonedCanvas = bakeTonedMapSurface(img, id);
      this.bakedMaps.set(id, tonedCanvas);
      // Asynchronously promote to a GPU-ready ImageBitmap for fast cropped viewport blitting
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(tonedCanvas).then(bmp => this.bakedMaps.set(id, bmp)).catch(() => {});
      }
    };
    img.src = map.img;
    this.mapImages.set(id, img);
  }

  isInView(x, y, pad = 90) {
    return x + pad >= this._vMinX && x - pad <= this._vMaxX && y + pad >= this._vMinY && y - pad <= this._vMaxY;
  }

  loadMap(mapId) {
    this.activeMapId = mapId || 'village';
    this.preloadMapImage(this.activeMapId);
    if (state.myHero) {
      this.camX = state.myHero.x;
      this.camY = state.myHero.y - 60;
    } else {
      this.camX = WORLD_W * 0.5;
      this.camY = WORLD_H * 0.55;
    }
  }

  resize(width, height) {
    if (width < 10 || height < 10) return;
    this.dpr = perf.getWorldDpr();
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  // Smooth exponential camera follow + gentle SFH zoom + Archer Vô Hình wide FOV!
  updateCamera(dt) {
    const { myHero, mouse, VW, VH } = state;
    const coverScale = Math.max(VW / WORLD_W, VH / WORLD_H);
    const isArcherStealth = myHero && myHero.cls === 'archer' && myHero.stealthMode !== 'none';
    // Keep the character scale stable and zoom out while the archer is hidden.
    const targetZoom = coverScale * (isArcherStealth ? 1.02 * profile.zoom / 1.24 : profile.zoom);
    const damp = 1 - Math.exp(-6.5 * dt);
    this.zoom += (targetZoom - this.zoom) * damp;

    if (myHero) {
      const lookOffX = ((mouse.sx / Math.max(1, VW)) - 0.5) * 210;
      const lookOffY = ((mouse.sy / Math.max(1, VH)) - 0.5) * 115;
      const tx = myHero.x + lookOffX;
      const ty = myHero.y - 52 * profile.scale + lookOffY;
      const follow = 1 - Math.exp(-8.5 * dt);
      this.camX += (tx - this.camX) * follow;
      this.camY += (ty - this.camY) * follow;
    }

    // Clamp cleanly inside [0..WORLD_W, 0..WORLD_H] so map edges NEVER leak black void!
    const halfVisW = (VW * 0.5) / this.zoom;
    const halfVisH = (VH * 0.5) / this.zoom;
    if (halfVisW >= WORLD_W * 0.5) this.camX = WORLD_W * 0.5;
    else this.camX = clamp(this.camX, halfVisW, WORLD_W - halfVisW);

    if (halfVisH >= WORLD_H * 0.5) this.camY = WORLD_H * 0.5;
    else this.camY = clamp(this.camY, halfVisH, WORLD_H - halfVisH);

    state.cam.x = this.camX;
    state.cam.y = this.camY;
    state.cam.zoom = this.zoom;
  }

  screenToWorld2D(sx, sy) {
    const { VW, VH } = state;
    return {
      wx: (sx - VW * 0.5) / this.zoom + this.camX,
      wy: (sy - VH * 0.5) / this.zoom + this.camY,
    };
  }

  world2DToScreen(wx, wy) {
    const { VW, VH } = state;
    return {
      x: (wx - this.camX) * this.zoom + VW * 0.5,
      y: (wy - this.camY) * this.zoom + VH * 0.5,
      visible: true,
    };
  }

  pickGlow(colorHex) {
    if (!colorHex) return this.glows.amber;
    const c = colorHex.toLowerCase();
    if (c.includes('38bd') || c.includes('7dd3') || c.includes('67e8') || c.includes('5eea')) return this.glows.cyan;
    if (c.includes('fb92') || c.includes('f973') || c.includes('ea58')) return this.glows.orange;
    if (c.includes('34d3') || c.includes('10b9')) return this.glows.emerald;
    if (c.includes('c084') || c.includes('a855') || c.includes('7c3a')) return this.glows.violet;
    if (c.includes('f43f') || c.includes('fb71')) return this.glows.crimson;
    return this.glows.amber;
  }

  render(time) {
    const ctx = this.ctx;
    const { VW, VH } = state;
    const map = getMap(this.activeMapId);

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, VW, VH);

    // Apply Camera + Damped Trauma Screen Shake
    const shakeX = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 1.45 : 0;
    const shakeY = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 1.45 : 0;
    ctx.translate(VW * 0.5 + shakeX, VH * 0.5 + shakeY);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    // Compute exact world-space visible frustum for cropped map blit & entity culling!
    const halfVisW = (VW * 0.5) / this.zoom + 32;
    const halfVisH = (VH * 0.5) / this.zoom + 32;
    this._vMinX = Math.max(0, this.camX - halfVisW);
    this._vMaxX = Math.min(WORLD_W, this.camX + halfVisW);
    this._vMinY = Math.max(0, this.camY - halfVisH);
    this._vMaxY = Math.min(WORLD_H, this.camY + halfVisH);

    // =========================================================================
    // LAYER 1: CROPPED VIEWPORT BLIT OF HIGH-RES PAINTED MAP (Exact 4050x1350 1:1!)
    // =========================================================================
    const bmp = this.bakedMaps.get(map.id);
    const img = bmp || this.mapImages.get(map.id);
    const imgW = bmp ? bmp.width : (img && img.complete ? img.naturalWidth : 0);
    const imgH = bmp ? bmp.height : (img && img.complete ? img.naturalHeight : 0);
    if (img && imgW > 0 && imgH > 0) {
      const sx = (this._vMinX / WORLD_W) * imgW;
      const sy = (this._vMinY / WORLD_H) * imgH;
      const sw = ((this._vMaxX - this._vMinX) / WORLD_W) * imgW;
      const sh = ((this._vMaxY - this._vMinY) / WORLD_H) * imgH;
      ctx.drawImage(img, sx, sy, sw, sh, this._vMinX, this._vMinY, this._vMaxX - this._vMinX, this._vMaxY - this._vMinY);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(this._vMinX, this._vMinY, this._vMaxX - this._vMinX, this._vMaxY - this._vMinY);
    }

    drawMapScenery(ctx, this.mapScenery.get(map.id));
    // Swirling Wind Updraft Columns (natural wind-ladders), Rideable Blue Wind Dragons & Jump Pads!
    this.drawWindCurrents(ctx, map, time);
    this.drawRideDragons(ctx, map, time);
    this.drawMapInteractiveProps(ctx, map, time);
    drawMapTraps(ctx, map, time);

    // =========================================================================
    // LAYER 2: LIVING ENVIRONMENTAL ATMOSPHERE OVERLAYS (Lights, Mist, Lava, Sunbeams!)
    // =========================================================================
    this.drawLivingAtmosphere(ctx, map, time);

    // =========================================================================
    // LAYER 3: GROUND DECALS (Heal Sanctuaries, Mage Clones, Golem Drops, Pickups, Hammers!)
    // =========================================================================
    this.drawHealCircles(ctx, time);
    this.drawMageClones(ctx, time);
    this.drawGolemDrops(ctx, time);
    this.drawHealthPickups(ctx, time);
    this.drawDroppedHammers(ctx, time);

    // =========================================================================
    // LAYER 4: 2D INK CEL-SHADED HEROES & SUMMONS (Zero-GC Y-sorted!)
    // =========================================================================
    const drawables = this._drawables;
    let dCount = 0;
    for (let i = 0; i < state.heroes.length; i++) {
      const h = state.heroes[i];
      if (!this.isInView(h.x, h.y - 34, 150)) continue;
      if (dCount < drawables.length) {
        drawables[dCount].y = h.y; drawables[dCount].kind = 0; drawables[dCount].obj = h;
      } else {
        drawables.push({ y: h.y, kind: 0, obj: h });
      }
      dCount++;
    }
    const sums = state.summons || [];
    for (let i = 0; i < sums.length; i++) {
      const s = sums[i];
      if (!this.isInView(s.x, s.y - 30, s.kind === 'drake' ? 560 : 140)) continue;
      // Sort drakes behind their dorsal saddle so heroes riding on a Summoner Dragon render cleanly ON TOP!
      const sortY = s.kind === 'drake' ? (s.y - 82 * (s.scale || 1.28)) : s.y;
      if (dCount < drawables.length) {
        drawables[dCount].y = sortY; drawables[dCount].kind = 1; drawables[dCount].obj = s;
      } else {
        drawables.push({ y: sortY, kind: 1, obj: s });
      }
      dCount++;
    }
    drawables.length = dCount;
    if (dCount > 1) drawables.sort((a, b) => a.y - b.y);
    for (let i = 0; i < dCount; i++) {
      const d = drawables[i];
      if (d.kind === 0) drawHero2D(ctx, d.obj, time, this.glows);
      else drawSummon2D(ctx, d.obj, time, this.glows);
    }

    // =========================================================================
    // LAYER 5: ADDITIVE COMBAT VFX (Smoke Clouds, Katana Rifts, Projectiles, Storms, Sparks!)
    // =========================================================================
    this.drawSmokeZones(ctx, time);
    this.drawBlizzards(ctx, time);
    this.drawThunderstorms(ctx, time);
    this.drawProjectiles(ctx, time);
    this.drawKatanaRifts(ctx, time);
    this.drawLightningArcs(ctx, time);
    this.drawReviveBeams(ctx);
    this.drawShockwaves(ctx);
    this.drawParticles(ctx);

    ctx.restore();
  }

  // Animated Airy Swirling Wind Updraft Columns (Natural vertical wind-ladders on Học Viện & Đảo Thiên Không!)
  drawWindCurrents(ctx, map, time) {
    if (!map.windCurrents || map.windCurrents.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const wc of map.windCurrents) {
      const str = isWindCurrentActive(wc, time);
      if (str <= 0.02) continue;
      const h = wc.botY - wc.topY;
      if (!this.isInView(wc.x, wc.topY + h * 0.5, Math.max(wc.w, h * 0.55) + 40)) continue;
      const col = wc.color || '#67e8f9';

      ctx.save();
      ctx.beginPath();
      ctx.rect(wc.x - wc.w * 0.6, wc.topY - 12, wc.w * 1.2, h + 24);
      ctx.clip();

      // 1. Soft vertical ethereal draft column (feathered fade at top & bottom)
      const glow = map.id === 'farum' ? this.glows?.amber : this.glows?.cyan;
      if (glow) {
        ctx.globalAlpha = 0.22 * str;
        ctx.drawImage(glow, wc.x - wc.w * 0.65, wc.topY, wc.w * 1.3, h);
      }

      // 2. Flowing translucent upward breeze streaks (natural hand-drawn anime wind ribbons!)
      ctx.lineCap = 'round';
      for (let s = 0; s < 4; s++) {
        const prog = ((time * (0.62 + (s % 2) * 0.16) + s * 0.25) % 1.0);
        const yBot = wc.botY - prog * (h - 30);
        const segLen = 78 + (s % 3) * 26;
        const yTop = yBot - segLen;
        const env = Math.sin(prog * Math.PI);
        const sway = Math.sin(time * 3.8 + s * 1.7 + wc.x * 0.02) * (wc.w * 0.22);
        const xOff = ((s - 1.5) / 1.8) * (wc.w * 0.26);
        ctx.globalAlpha = env * 0.52 * str;
        ctx.strokeStyle = col;
        ctx.lineWidth = s % 2 === 0 ? 2.6 : 1.7;
        ctx.beginPath();
        ctx.moveTo(wc.x + xOff + sway * 0.4, yBot);
        ctx.bezierCurveTo(
          wc.x + xOff - sway, yBot - segLen * 0.35,
          wc.x + xOff + sway, yBot - segLen * 0.70,
          wc.x + xOff - sway * 0.3, yTop
        );
        ctx.stroke();
      }

      // 3. Subtle rising directional wind chevrons (clear ladder-up cue without visual clutter!)
      for (let k = 0; k < 4; k++) {
        const prog = ((time * 0.68 + k * 0.25) % 1.0);
        const yy = wc.botY - prog * h;
        const a = Math.sin(prog * Math.PI) * 0.58 * str;
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(wc.x - wc.w * 0.22, yy + 9);
        ctx.lineTo(wc.x, yy - 2);
        ctx.lineTo(wc.x + wc.w * 0.22, yy + 9);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Authentic Multi-Frame Flapping Cross-Map Rideable Dragons (Drake 9f + Sky Dragon 20f) on Đảo Thiên Không!
  drawRideDragons(ctx, map, time) {
    const dynList = (map.id === 'farum' && state.skyDragons && state.skyDragons.length > 0) ? state.skyDragons : [];
    const legacyList = (map.rideDragons && map.rideDragons.length > 0) ? map.rideDragons : [];
    if (dynList.length === 0 && legacyList.length === 0) return;

    for (const d of dynList) {
      const isSky = d.species === 'sky';
      const family = isSky ? 'sky_dragon' : 'drake';
      const sheetKey = isSky ? 'sky_dragon_red_sheet' : 'drake_orig_sheet';
      const sheet = getCreatureSheet(family, sheetKey);
      const auraGlow = isSky ? this.glows?.orange : this.glows?.amber;
      const wispCol = isSky ? 'rgba(253, 186, 116, 0.56)' : 'rgba(254, 240, 138, 0.52)';

      // Subtle storm-wind entry cue at map border right as a dragon swoops in!
      if ((d.dir > 0 && d.x < 120) || (d.dir < 0 && d.x > WORLD_W - 120)) {
        const edgeX = d.dir > 0 ? 52 : (WORLD_W - 52);
        if (this.isInView(edgeX, d.topY, 160)) {
          const pulse = 0.45 + 0.35 * Math.sin(time * 12);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = pulse;
          if (auraGlow) ctx.drawImage(auraGlow, edgeX - 54, d.topY - 36, 108, 72);
          ctx.strokeStyle = isSky ? '#fda4af' : '#fde047';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          for (let k = -1; k <= 1; k++) {
            const wy = d.topY + k * 14;
            ctx.beginPath();
            ctx.moveTo(edgeX - d.dir * 26, wy);
            ctx.lineTo(edgeX + d.dir * 26, wy);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      if (!this.isInView(d.x, d.topY, 280)) continue;

      ctx.save();
      ctx.translate(d.x, d.topY);

      if (auraGlow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22 + 0.05 * Math.sin(time * 7 + (d.phase || 0));
        ctx.drawImage(auraGlow, -130, -34, 260, 128);
        ctx.restore();
      }

      ctx.save();
      ctx.scale(d.dir || 1, 1);
      if (sheet) {
        const { bmp, meta } = sheet;
        const fps = isSky ? 13 : 11;
        const fIdx = Math.floor((d.age || time) * fps) % meta.frameCount;
        const drawW = (isSky ? 256 : 196) * profile.pet;
        const drawH = drawW * (meta.frameH / Math.max(1, meta.frameW));
        const dx = -drawW * (meta.anchorXNorm || 0.5);
        const spineY = isSky ? (meta.spineNormY || 0.454) : Math.max(meta.spineNormY || 0.431, 0.455);
        const dy = -drawH * spineY;
        drawSheetFrame(ctx, bmp, meta, fIdx, dx, dy, drawW, drawH, false);
      } else {
        const fallbackTex = getVfx(isSky ? 'sky_dragon_red_0' : 'drake_orig_0');
        if (fallbackTex) {
          const drawW = (isSky ? 256 : 196) * profile.pet;
          const drawH = drawW * (fallbackTex.height / Math.max(1, fallbackTex.width));
          ctx.drawImage(fallbackTex, -drawW * 0.5, -drawH * 0.44, drawW, drawH);
        } else {
          ctx.fillStyle = isSky ? '#b91c1c' : '#334155'; ctx.strokeStyle = '#060e24'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.roundRect(-(d.halfW || 78), 0, (d.halfW || 78) * 2, 22, 8); ctx.fill(); ctx.stroke();
        }
      }

      // Animated wind slipstream wisps trailing cleanly behind the wings
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = wispCol;
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      for (let w = 0; w < 3; w++) {
        const prog = ((time * 1.9 + w * 0.33 + (d.phase || 0)) % 1.0);
        const wx = 24 - prog * 142;
        const wy = 4 + w * 11 + Math.sin(time * 10 + w) * 2.2;
        ctx.globalAlpha = (1 - prog) * 0.62;
        ctx.beginPath();
        ctx.moveTo(wx + 20, wy);
        ctx.quadraticCurveTo(wx + 5, wy - 2.2, wx - 14, wy + 1);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    for (const drg of legacyList) {
      const ds = getRideDragonState(drg, time);
      if (!this.isInView(ds.x, ds.y, 240)) continue;
      const isRed = drg.color === 'red';
      const sheet = getCreatureSheet('sky_dragon', isRed ? 'sky_dragon_red_sheet' : 'sky_dragon_blue_sheet');
      ctx.save();
      ctx.translate(ds.x, ds.topY);
      ctx.scale(ds.facing, 1);
      if (sheet) {
        const { bmp, meta } = sheet;
        const fIdx = Math.floor(time * 13) % meta.frameCount;
        const drawW = 248;
        const drawH = drawW * (meta.frameH / Math.max(1, meta.frameW));
        drawSheetFrame(ctx, bmp, meta, fIdx, -drawW * meta.anchorXNorm, -drawH * meta.spineNormY, drawW, drawH, false);
      }
      ctx.restore();
    }
  }

  drawLeaves(ctx, time, sprites, count, ambScale) {
    ctx.globalCompositeOperation = 'source-over';
    const totalLeaves = Math.round(count * ambScale);
    for (let i = 0; i < totalLeaves; i++) {
      const s = this.ambientSeeds[i % this.ambientSeeds.length];
      const tier = i % 3;
      // Spawn directly inside/under the thick full-width upper canopy (y=120..360 across x=0..4050) and drift smoothly down to the courtyard!
      const spawnY = 120 + ((i * 47 + Math.round(s.phase * 29)) % 220);
      const fallSpeed = 0.038 + s.spd * 0.028 + tier * 0.009;
      const fallProg = ((time * fallSpeed + s.phase * 0.23 + i * 0.071) % 1.0);
      const breezeX = Math.sin(time * (0.8 + s.spd * 0.45) + s.phase + i * 0.4) * (24 + fallProg * 22);
      const windDrift = ((i % 2 === 0 ? 1 : -0.45) * fallProg * 145);
      const baseX = ((s.x + i * 97) % (WORLD_W - 60)) + 30;
      const lx = ((baseX + windDrift + breezeX) % (WORLD_W + 80) + (WORLD_W + 80)) % (WORLD_W + 80) - 40;
      const ly = spawnY + fallProg * (1245 - spawnY);
      if (!this.isInView(lx, ly, 26)) continue;
      const topFade = fallProg < 0.08 ? clamp(fallProg / 0.08, 0, 1) : 1;
      const groundFade = ly > 1165 ? clamp((1242 - ly) / 77, 0, 1) : 1;
      const alpha = (0.84 - tier * 0.14) * topFade * groundFade;
      if (alpha <= 0.04) continue;
      const scale = 1.08 - tier * 0.24;
      const flutterY = 0.28 + 0.72 * Math.abs(Math.cos(time * (2.5 + s.spd * 1.5) + s.phase * 1.8));
      const rot = Math.sin(time * 1.8 + s.phase + i) * 0.85 + 0.32 * Math.cos(time * 1.2 + s.phase);
      const spr = sprites[i % sprites.length];
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.scale(scale, scale * flutterY);
      ctx.globalAlpha = alpha;
      ctx.drawImage(spr, -14, -14, 28, 28);
      ctx.restore();
    }
  }

  drawMapInteractiveProps(ctx, map, time) {
    // Draw subtle woven vine-rope rungs on Village's 3 natural vine-climb posts
    if (map.ladders) {
      for (const lad of map.ladders) {
        if (lad.style !== 'vine') continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(214, 178, 108, 0.85)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        for (let y = lad.topY + 26; y < lad.botY - 12; y += 30) {
          ctx.beginPath();
          ctx.moveTo(lad.x - 13, y);
          ctx.lineTo(lad.x + 13, y + 3);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Glowing Wind-Rune & Golden Sanctuary Jump Pads (Village, Altus & Erdtree)
    if (map.jumpPads && map.jumpPads.length > 0) {
      for (const jp of map.jumpPads) {
        const isGold = jp.color && (jp.color.startsWith('#f') || jp.color.startsWith('#e'));
        const padBase = isGold ? '#57401d' : '#1e293b';
        const padCore = jp.color || '#38bdf8';
        const chevCol = isGold ? '#fef08a' : '#7dd3fc';
        ctx.save();
        ctx.fillStyle = padBase; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        const half = jp.halfW ?? 28;
        ctx.beginPath(); ctx.roundRect(jp.x - half, jp.y - 9, half * 2, 11, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = padCore;
        ctx.beginPath(); ctx.roundRect(jp.x - half + 6, jp.y - 7, half * 2 - 12, 5, 3); ctx.fill();
        // Rising light/wind chevrons
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 2; k++) {
          const cyc = ((time * 1.9 + k * 0.5) % 1.0);
          ctx.globalAlpha = (1 - cyc) * 0.72;
          ctx.strokeStyle = chevCol; ctx.lineWidth = 2.6;
          const yy = jp.y - 12 - cyc * 34;
          ctx.beginPath();
          ctx.moveTo(jp.x - 14, yy + 6); ctx.lineTo(jp.x, yy); ctx.lineTo(jp.x + 14, yy + 6);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  drawLivingAtmosphere(ctx, map, time) {
    const ambScale = perf.getAmbientScale();
    const { chimney, lightningRod } = map;
    if (chimney && this.isInView(chimney.x, chimney.y - 120, 205)) {
      drawChimneySmoke(ctx, chimney, time, map.id === 'mountaintop');
    }
    if (lightningRod && this.isInView(lightningRod.x, lightningRod.y - 360, 540)) {
      drawRodStrike(ctx, lightningRod, time, this.glows.amber);
    }
    // 1. Flickering Braziers & Lantern Halos pinned 1:1 to painting lights (Frustum-culled!)
    if (map.lights) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < map.lights.length; i++) {
        const l = map.lights[i];
        if (!this.isInView(l.x, l.y, l.r + 30)) continue;
        const flick = l.kind === 'canopy' ? 1 + 0.07 * Math.sin(time * 0.9)
          : 0.86 + 0.14 * Math.sin(time * 9.5 + i * 2.1) + 0.08 * Math.cos(time * 16.3 + i);
        const rad = l.r * flick;
        const spr = this.pickGlow(l.color);
        ctx.globalAlpha = l.kind === 'canopy' ? 0.20 : l.kind === 'brazier' ? 0.65 : 0.48;
        ctx.drawImage(spr, l.x - rad, l.y - rad, rad * 2, rad * 2);

        if (l.kind === 'brazier') {
          const h1 = 22 + Math.sin(time * 14 + i) * 7;
          const sway = Math.cos(time * 11 + i) * 4;
          ctx.globalAlpha = 0.88;
          ctx.fillStyle = l.color;
          ctx.beginPath();
          ctx.moveTo(l.x - 12, l.y + 8);
          ctx.quadraticCurveTo(l.x - 6, l.y - h1 * 0.6, l.x + sway, l.y - h1);
          ctx.quadraticCurveTo(l.x + 8, l.y - h1 * 0.5, l.x + 12, l.y + 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.arc(l.x + sway * 0.3, l.y - 2, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2. Biome-Specific Living Effects (Pre-cached gradients + frustum culling!)
    if (map.id === 'village') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (!this._biomeGrads.villageSun) {
        const sg = ctx.createLinearGradient(750, 0, 1450, 820);
        sg.addColorStop(0, '#fef9c3');
        sg.addColorStop(1, 'rgba(254,249,195,0)');
        this._biomeGrads.villageSun = sg;
      }
      ctx.globalAlpha = 0.07 + Math.sin(time * 0.8) * 0.025;
      ctx.fillStyle = this._biomeGrads.villageSun;
      ctx.beginPath();
      ctx.moveTo(640, 0); ctx.lineTo(1060, 0); ctx.lineTo(1560, 820); ctx.lineTo(1080, 820);
      ctx.closePath();
      ctx.fill();

      const flyCount = Math.round(48 * ambScale);
      for (let i = 0; i < flyCount; i++) {
        const s = this.ambientSeeds[i];
        const fx = (s.x + Math.sin(time * s.spd + s.phase) * 48 + WORLD_W) % WORLD_W;
        const fy = 260 + ((s.y * 0.7 + Math.cos(time * s.spd * 0.9 + s.phase) * 35) % 950);
        if (!this.isInView(fx, fy, 24)) continue;
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.4 + s.phase));
        ctx.globalAlpha = pulse * 0.75;
        ctx.drawImage(this.glows.amber, fx - 12, fy - 12, 24, 24);
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath(); ctx.arc(fx, fy, s.sz * 0.7, 0, Math.PI * 2); ctx.fill();
      }
      this.drawLeaves(ctx, time, this.greenLeaves, 40, ambScale);
      ctx.restore();
    } else if (map.id === 'liurnia') {
      ctx.save();
      if (!this._biomeGrads.liurniaFog) {
        this._biomeGrads.liurniaFog = [0, 1, 2].map(b => {
          const yBase = 1235 + b * 35;
          const g = ctx.createLinearGradient(0, yBase - 85, 0, WORLD_H);
          g.addColorStop(0, 'rgba(147, 197, 253, 0)');
          g.addColorStop(0.55, `rgba(147, 197, 253, ${0.14 + b * 0.04})`);
          g.addColorStop(1, 'rgba(30, 41, 78, 0.42)');
          return g;
        });
      }
      if (this._vMaxY >= 1120) {
        const bandCount = perf.isSmooth() ? 2 : 3;
        for (let b = 0; b < bandCount; b++) {
          const scroll = ((time * (28 + b * 14) + b * 420) % WORLD_W);
          const yBase = 1235 + b * 35;
          ctx.fillStyle = this._biomeGrads.liurniaFog[b];
          ctx.beginPath();
          ctx.moveTo(this._vMinX, WORLD_H);
          for (let x = Math.floor(this._vMinX / 120) * 120; x <= this._vMaxX + 120; x += 120) {
            const wave = Math.sin((x + scroll) * 0.008 + b) * 18;
            ctx.lineTo(x, yBase + wave);
          }
          ctx.lineTo(this._vMaxX + 120, WORLD_H);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      const moteCount = Math.round(26 * ambScale);
      for (let i = 0; i < moteCount; i++) {
        const s = this.ambientSeeds[i];
        const mx = (s.x + time * 16 * s.spd) % WORLD_W;
        const my = 320 + ((s.y + Math.sin(time + s.phase) * 24) % 860);
        if (!this.isInView(mx, my, 12)) continue;
        ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(time * 2 + s.phase));
        ctx.fillStyle = '#93c5fd';
        ctx.beginPath(); ctx.arc(mx, my, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (map.id === 'erdtree') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // Soft shafts beside the trunk, fading out before the fighting lanes.
      for (let i = 0; i < (perf.isSmooth() ? 2 : 4); i++) {
        const side = i % 2 ? 1 : -1;
        ctx.save();
        ctx.translate(WORLD_W / 2 + side * (i < 2 ? 340 : 740), 468);
        ctx.rotate(side * 0.38 + Math.sin(time * 0.32 + i) * 0.04);
        ctx.globalAlpha = 0.16 + Math.sin(time * 0.66 + i) * 0.035;
        ctx.drawImage(this.glows.amber, -116, -460, 232, 980);
        ctx.restore();
      }
      // Layer 1: Sunlit golden pollen motes drifting softly in the Erdtree beams
      const moteCount = Math.round(18 * ambScale);
      for (let i = 0; i < moteCount; i++) {
        const s = this.ambientSeeds[i];
        const mx = (s.x + time * 14 * s.spd + Math.sin(time * 0.9 + s.phase) * 28) % WORLD_W;
        const my = 120 + ((s.y + time * 12 * s.spd) % 1080);
        if (!this.isInView(mx, my, 18)) continue;
        const tw = 0.25 + 0.45 * Math.abs(Math.sin(time * 2.2 + s.phase));
        ctx.globalAlpha = tw;
        ctx.drawImage(this.glows.amber, mx - 8, my - 8, 16, 16);
      }

      this.drawLeaves(ctx, time, this.goldenLeaves, 60, ambScale);
      ctx.restore();
    } else if (map.id === 'altus' && map.lavaPit) {
      const { x1, x2 } = map.lavaPit;
      if (this._vMaxX >= x1 - 50 && this._vMinX <= x2 + 50 && this._vMaxY >= 950) {
        const cx = (x1 + x2) * 0.5;
        const pulse = 0.72 + Math.sin(time * 4.2) * 0.22;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (!this._biomeGrads.altusLava) {
          const lg = ctx.createLinearGradient(cx, 1350, cx, 1080);
          lg.addColorStop(0, 'rgba(251, 146, 60, 0.52)');
          lg.addColorStop(0.45, 'rgba(234, 88, 12, 0.24)');
          lg.addColorStop(1, 'rgba(234, 88, 12, 0)');
          this._biomeGrads.altusLava = lg;
        }
        ctx.globalAlpha = pulse;
        ctx.fillStyle = this._biomeGrads.altusLava;
        ctx.fillRect(x1 - 40, 1080, (x2 - x1) + 80, 270);

        const emberCount = Math.round(36 * ambScale);
        for (let i = 0; i < emberCount; i++) {
          const s = this.ambientSeeds[i];
          const prog = ((time * (0.28 + s.spd * 0.2) + s.phase) % 1.0);
          const ex = x1 + 36 + ((s.x * 0.67) % (x2 - x1 - 72)) + (prog - 0.5) * Math.sin(s.phase) * 92;
          const ey = 1315 - 4 * prog * (1 - prog) * (130 + s.spd * 122);
          if (!this.isInView(ex, ey, 20)) continue;
          const a = Math.sin(prog * Math.PI);
          ctx.globalAlpha = a * 0.9;
          ctx.drawImage(this.glows.orange, ex - 10, ey - 10, 20, 20);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(ex, ey, 2.4 * a + 0.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    } else if (map.id === 'mountaintop') {
      ctx.save();
      // 1. Billowing glacial chasm snow-mist waves at bottom abyss (pre-cached gradients!)
      if (!this._biomeGrads.mountMist) {
        this._biomeGrads.mountMist = [0, 1, 2].map(b => {
          const yBase = 1225 + b * 36;
          const g = ctx.createLinearGradient(0, yBase - 95, 0, WORLD_H);
          g.addColorStop(0, 'rgba(186, 230, 253, 0)');
          g.addColorStop(0.50, `rgba(186, 230, 253, ${0.15 + b * 0.045})`);
          g.addColorStop(1, 'rgba(20, 42, 62, 0.48)');
          return g;
        });
      }
      if (this._vMaxY >= 1110) {
        const bandCount = perf.isSmooth() ? 2 : 3;
        for (let b = 0; b < bandCount; b++) {
          const scroll = ((time * (44 + b * 18) + b * 380) % WORLD_W);
          const yBase = 1225 + b * 36;
          ctx.fillStyle = this._biomeGrads.mountMist[b];
          ctx.beginPath();
          ctx.moveTo(this._vMinX, WORLD_H);
          for (let x = Math.floor(this._vMinX / 120) * 120; x <= this._vMaxX + 120; x += 120) {
            const wave = Math.sin((x - scroll) * 0.0075 + b * 1.4) * 20;
            ctx.lineTo(x, yBase + wave);
          }
          ctx.lineTo(this._vMaxX + 120, WORLD_H);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 2. Subtle breathing diagonal alpine blizzard moonbeam glow
      if (!this._biomeGrads.mountRay) {
        const mg = ctx.createLinearGradient(520, 0, 1650, 960);
        mg.addColorStop(0, '#e0f2fe');
        mg.addColorStop(1, 'rgba(224, 242, 254, 0)');
        this._biomeGrads.mountRay = mg;
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.055 + Math.sin(time * 0.9) * 0.02;
      ctx.fillStyle = this._biomeGrads.mountRay;
      ctx.beginPath();
      ctx.moveTo(420, 0); ctx.lineTo(940, 0); ctx.lineTo(1760, 980); ctx.lineTo(1160, 980);
      ctx.closePath();
      ctx.fill();

      // 3. Howling multi-depth angled Mountaintops snowfall & icy wind-gust streaks!
      ctx.globalCompositeOperation = 'source-over';
      const flakeCount = Math.min(this.ambientSeeds.length, Math.round(48 * ambScale));
      for (let i = 0; i < flakeCount; i++) {
        const s = this.ambientSeeds[i];
        const depth = (i % 3); // 0=far mist grain, 1=mid crisp flake, 2=near fast wind-flake
        const windX = 105 + depth * 65;
        const fallY = 85 + depth * 48;
        const fx = ((s.x + time * windX * s.spd + Math.sin(time * 2.1 + s.phase) * 24) % WORLD_W + WORLD_W) % WORLD_W;
        const fy = (s.y + time * fallY * s.spd) % WORLD_H;
        if (!this.isInView(fx, fy, 26)) continue;
        if (depth === 2 && !perf.isSmooth()) {
          // Crisp angled wind-blown snow streak
          ctx.globalAlpha = 0.42 + 0.28 * Math.abs(Math.sin(time * 3 + s.phase));
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx - 11, fy - 7);
          ctx.stroke();
        } else {
          ctx.globalAlpha = depth === 1 ? 0.72 : 0.44;
          ctx.fillStyle = depth === 1 ? '#f0f9ff' : '#bae6fd';
          ctx.beginPath();
          ctx.arc(fx, fy, depth === 1 ? (s.sz * 0.85) : (s.sz * 0.52), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (map.id === 'farum') {
      // Farum Azula: Swirling Golden Eternal Tempest Wind-Streaks + Floating Storm Sparks + Bottom Sky Abyss Glow!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (!this._biomeGrads.farumVoid) {
        const fg = ctx.createLinearGradient(0, WORLD_H - 180, 0, WORLD_H);
        fg.addColorStop(0, 'rgba(251, 191, 36, 0)');
        fg.addColorStop(0.6, 'rgba(234, 88, 12, 0.14)');
        fg.addColorStop(1, 'rgba(124, 45, 18, 0.36)');
        this._biomeGrads.farumVoid = fg;
      }
      if (this._vMaxY >= WORLD_H - 220) {
        ctx.fillStyle = this._biomeGrads.farumVoid;
        ctx.fillRect(this._vMinX, WORLD_H - 180, this._vMaxX - this._vMinX, 180);
      }
      const streakN = Math.round(14 * ambScale);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.22)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      for (let i = 0; i < streakN; i++) {
        const s = this.ambientSeeds[i];
        const gx = ((s.x + time * (170 + s.spd * 90)) % (WORLD_W + 240)) - 120;
        const gy = 160 + ((s.y * 0.8 + Math.sin(time * 1.4 + s.phase) * 45) % 1020);
        if (!this.isInView(gx, gy, 110)) continue;
        ctx.globalAlpha = 0.18 + 0.22 * Math.abs(Math.sin(time * 2.1 + s.phase));
        ctx.beginPath();
        ctx.moveTo(gx - 55, gy + 12);
        ctx.quadraticCurveTo(gx, gy - 8, gx + 65, gy - 16);
        ctx.stroke();
      }
      const moteN = Math.round(28 * ambScale);
      for (let i = 0; i < moteN; i++) {
        const s = this.ambientSeeds[i];
        const mx = (s.x + time * 42 * s.spd) % WORLD_W;
        const my = 180 + ((s.y - time * 18 * s.spd + WORLD_H * 4) % 1040);
        if (!this.isInView(mx, my, 18)) continue;
        ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(time * 3.1 + s.phase));
        ctx.fillStyle = i % 3 === 0 ? '#fca5a5' : '#fde68a';
        ctx.beginPath(); ctx.arc(mx, my, s.sz * 0.72, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  // v11 Cleric Q (220px): Soft low-opacity sanctuary circle + crisp floating '+ HP' crosses drifting upward inside!
  drawHealCircles(ctx, time) {
    for (const c of state.healCircles) {
      const fade = Math.min(1, c.life * 1.4);
      const pulse = 0.96 + Math.sin(time * 4.8) * 0.04;
      const rad = c.r * pulse;
      const cy = c.y - 10;
      ctx.save();

      // 1. Gentle low-opacity sanctuary dome (reduced opacity so arena stays crisp & readable!)
      ctx.globalCompositeOperation = 'lighter';
      const dome = ctx.createRadialGradient(c.x, cy, 18, c.x, cy, rad);
      dome.addColorStop(0, `rgba(110, 231, 183, ${0.10 * fade})`);
      dome.addColorStop(0.65, `rgba(52, 211, 153, ${0.06 * fade})`);
      dome.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = dome;
      ctx.beginPath(); ctx.arc(c.x, cy, rad, 0, Math.PI * 2); ctx.fill();

      // Subtle low-opacity outer dashed range ring + Blender Holy Seal ground disc!
      const runeTex = getVfx('cleric_rune_circle');
      if (runeTex) {
        ctx.save();
        ctx.translate(c.x, c.y - 2);
        ctx.scale(1, 0.24);
        ctx.rotate(time * 0.45);
        ctx.globalAlpha = 0.28 * fade;
        ctx.drawImage(runeTex, -rad, -rad, rad * 2, rad * 2);
        ctx.restore();
      }
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.24 * fade})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([12, 9]);
      ctx.beginPath(); ctx.arc(c.x, cy, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      // 2. Crisp Animated Floating '+' HP Crosses rising softly inside the Q zone!
      ctx.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 14; k++) {
        const seedA = (k * 2.39996) + (c.x * 0.01); // Golden-angle even spread across circle!
        const fracR = 0.16 + ((k * 0.37) % 0.74);
        const prog = (time * (0.34 + (k % 3) * 0.08) + k * 0.19) % 1.0;
        const px = c.x + Math.cos(seedA) * rad * fracR + Math.sin(time * 2.1 + k) * 6;
        const baseY = cy + Math.sin(seedA) * rad * fracR * 0.65;
        const py = baseY + 26 - prog * 68;
        if (Math.hypot(px - c.x, py - cy) > rad * 0.94) continue;
        const alpha = Math.sin(prog * Math.PI) * 0.85 * fade;
        const sz = 5.5 + (k % 3) * 1.6;
        const th = sz * 0.38;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(px, py);
        // Crisp dark ink outline + bright emerald/white medical '+' cross
        ctx.fillStyle = INK;
        ctx.fillRect(-th - 1, -sz - 1, (th + 1) * 2, (sz + 1) * 2);
        ctx.fillRect(-sz - 1, -th - 1, (sz + 1) * 2, (th + 1) * 2);
        ctx.fillStyle = k % 3 === 0 ? '#ecfdf5' : '#34d399';
        ctx.fillRect(-th, -sz, th * 2, sz * 2);
        ctx.fillRect(-sz, -th, sz * 2, th * 2);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // v10 Mage Q: Glowing Arcane Blink Clone pulsing for 1.0s before exploding!
  drawMageClones(ctx, time) {
    for (const mc of (state.mageClones || [])) {
      const prog = 1 - clamp(mc.life / (mc.maxLife || 1.0), 0, 1);
      const col = mc.team === 'blue' ? '#38bdf8' : '#c084fc';
      const glow = mc.team === 'blue' ? this.glows.cyan : this.glows.violet;
      ctx.save();
      // Pulsing danger blast radius ring (125px)
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(mc.x, mc.y - 30, 125, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // Expanding inner charge wave + Blender Arcane Blink Rune at feet!
      const blinkTex = getVfx('blink_rune');
      if (blinkTex) {
        ctx.save();
        ctx.translate(mc.x, mc.y - 2);
        ctx.scale(1, 0.34);
        ctx.rotate(time * 2.6);
        const br = 44 + prog * 18;
        ctx.globalAlpha = 0.85;
        ctx.drawImage(blinkTex, -br, -br, br * 2, br * 2);
        ctx.restore();
      }
      ctx.fillStyle = mc.team === 'blue' ? 'rgba(56,189,248,0.16)' : 'rgba(168,85,247,0.16)';
      ctx.beginPath(); ctx.arc(mc.x, mc.y - 30, 125 * prog, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(glow, mc.x - 46, mc.y - 76, 92, 92);

      // Glowing Arcane Mage Phantom Silhouette (crooked wizard hat + cape!)
      ctx.translate(mc.x, mc.y);
      ctx.scale(mc.facing * (1 + prog * 0.14), 1 + prog * 0.14);
      ctx.globalAlpha = 0.65 + Math.sin(time * 28) * 0.25;
      ctx.fillStyle = prog > 0.72 ? '#fef08a' : col;
      // Robe body
      ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-10, -42); ctx.lineTo(10, -42); ctx.lineTo(14, -4); ctx.closePath(); ctx.fill();
      // Head + iconic crooked wizard hat!
      ctx.beginPath(); ctx.arc(0, -52, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -60, 22, 5.5, -0.06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-12, -61); ctx.quadraticCurveTo(-8, -80, -19, -83); ctx.quadraticCurveTo(2, -83, 11, -61); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // v9 Summoner Runestone R: 0.55s Colossus Golem Drop Warning Telegraph + Falling Meteor Silhouette!
  drawGolemDrops(ctx, time) {
    for (const gd of (state.golemDrops || [])) {
      const prog = 1 - clamp(gd.delay / (gd.maxDelay || 0.55), 0, 1);
      const col = gd.team === 'blue' ? '#38bdf8' : '#f97316';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = col; ctx.lineWidth = 3.2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.ellipse(gd.x, gd.y - 4, 245, 34, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = gd.team === 'blue' ? 'rgba(56,189,248,0.18)' : 'rgba(249,115,22,0.18)';
      ctx.beginPath(); ctx.ellipse(gd.x, gd.y - 4, 245 * prog, 34 * prog, 0, 0, Math.PI * 2); ctx.fill();
      // Falling Colossus Golem (REAL `golem_colossus` GIF overhead-smash pose descending cleanly into ground slam!)
      const dropY = gd.y - (1 - prog) * 440;
      ctx.drawImage(gd.team === 'blue' ? this.glows.cyan : this.glows.orange, gd.x - 68, dropY - 96, 136, 128);
      ctx.globalCompositeOperation = 'source-over';
      const colSheet = getCreatureSheet('golem_colossus', gd.team === 'blue' ? 'golem_colossus_blue_sheet' : 'golem_colossus_red_sheet');
      if (colSheet) {
        const { bmp, meta } = colSheet;
        const sc = 1.32;
        const targetBodyH = 84 * sc;
        const drawH = targetBodyH / Math.max(0.2, meta.bodyHNorm || 0.888);
        const drawW = drawH * (meta.frameW / Math.max(1, meta.frameH));
        const fIdx = prog > 0.72 ? 38 : 36; // Overhead windup -> smash frame right on touchdown!
        drawSheetFrame(ctx, bmp, meta, fIdx, gd.x - drawW * (meta.anchorXNorm || 0.308), dropY - drawH * (meta.footYNorm || 1.0) + 2, drawW, drawH, true);
      } else {
        ctx.fillStyle = gd.team === 'blue' ? '#94a3b8' : '#44403c'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.roundRect(gd.x - 24, dropY - 52, 48, 48, 10); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // v9 Assassin Q: Volumetric Ninja Smoke Bomb Clouds (r=170px, 3.0s)
  drawSmokeZones(ctx, time) {
    for (const sz of (state.smokeZones || [])) {
      const fade = Math.min(1, sz.life * 1.6);
      const isFriendly = state.myHero && state.myHero.team === sz.team;
      const rimCol = sz.team === 'blue' ? '#38bdf8' : '#f43f5e';
      ctx.save();
      // Subtle faction rune perimeter ring on the floor
      ctx.strokeStyle = rimCol; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.55 * fade;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(sz.x, sz.y, sz.r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // Swirling dense volumetric ninja smoke puffs (translucent for allies, thicker ominous shroud for enemies!)
      const baseAlpha = (isFriendly ? 0.52 : 0.86) * fade;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + time * (i % 2 === 0 ? 0.45 : -0.35);
        const dist = (i === 0 ? 0 : sz.r * (0.36 + (i % 3) * 0.16));
        const px = sz.x + Math.cos(a) * dist;
        const py = sz.y + Math.sin(a) * dist * 0.72;
        const rad = sz.r * (i === 0 ? 1.15 : 0.78);
        ctx.globalAlpha = baseAlpha * (i === 0 ? 0.92 : 0.78);
        ctx.drawImage(i % 2 === 0 ? this.clouds.smokeDark : this.clouds.smokeMid, px - rad, py - rad, rad * 2, rad * 2);
      }
      ctx.restore();
    }
  }

  // v9 Assassin Katana R: Delayed Spatial Crack Line -> 3 Blazing Dimensional Cross-Slash Rifts!
  drawKatanaRifts(ctx, time) {
    for (const kr of (state.katanaRifts || [])) {
      const col = kr.team === 'blue' ? '#38bdf8' : '#f43f5e';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      if (!kr.detonated) {
        // Pulsing taut spatial tension wire along the 460px dash corridor
        const pulse = 0.65 + Math.sin(time * 36) * 0.35;
        ctx.strokeStyle = col; ctx.lineWidth = 7 * pulse; ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.moveTo(kr.x1, kr.y1); ctx.lineTo(kr.x2, kr.y2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.moveTo(kr.x1, kr.y1); ctx.lineTo(kr.x2, kr.y2); ctx.stroke();
      } else {
        // 3 Dramatic Intersecting Anime Dimensional Slashes bursting simultaneously!
        const a = clamp(kr.burstLife / 0.42, 0, 1);
        const baseAng = Math.atan2(kr.y2 - kr.y1, kr.x2 - kr.x1);
        for (let k = 0; k < 3; k++) {
          const frac = (k + 0.5) / 3;
          const cx = kr.x1 + (kr.x2 - kr.x1) * frac;
          const cy = kr.y1 + (kr.y2 - kr.y1) * frac;
          const sAng = baseAng + (k - 1) * 0.85 + 0.42;
          const halfLen = 95 * (1.2 - a * 0.25);
          ctx.globalAlpha = a * 0.88;
          ctx.strokeStyle = col; ctx.lineWidth = 18 * a;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(sAng) * halfLen, cy - Math.sin(sAng) * halfLen);
          ctx.lineTo(cx + Math.cos(sAng) * halfLen, cy + Math.sin(sAng) * halfLen);
          ctx.stroke();
          ctx.globalAlpha = a;
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6.5 * a;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(sAng) * halfLen, cy - Math.sin(sAng) * halfLen);
          ctx.lineTo(cx + Math.cos(sAng) * halfLen, cy + Math.sin(sAng) * halfLen);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  drawHealthPickups(ctx, time) {
    for (const pk of state.healthPickups) {
      if (!pk.active) continue;
      const bob = Math.sin(time * 4.5 + pk.x) * 5;
      const py = pk.y + bob;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.glows.emerald, pk.x - 32, py - 32, 64, 64);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#10b981'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(pk.x, py, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Crisp white medical cross (NO text label!)
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(pk.x - 3.2, py - 8.5, 6.4, 17);
      ctx.fillRect(pk.x - 8.5, py - 3.2, 17, 6.4);
      ctx.restore();
    }
  }

  // v8 Vanguard Hammer Q Ground Pickup Visual (Retains full inked Hammer artwork + golden pickup beacon!)
  drawDroppedHammers(ctx, time) {
    if (!state.droppedHammers || state.droppedHammers.length === 0) return;
    for (const dh of state.droppedHammers) {
      ctx.save();
      const pulse = 0.8 + Math.sin(time * 9) * 0.2;
      // Glowing golden pickup aura ring on the ground
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.glows.amber, dh.x - 34, dh.y - 34, 68, 68);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = pulse * 0.85;
      ctx.beginPath();
      ctx.ellipse(dh.x, dh.y - 2, 24 * pulse, 7, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.translate(dh.x, dh.y - 3);
      ctx.rotate((dh.angle ?? -.35) - Math.PI / 2);
      ctx.scale(profile.scale, profile.scale);
      drawWarHammer(ctx, 'cap');
      ctx.restore();
    }
  }

  // Blizzard: Realistic Painterly Multi-Layered Volumetric Winter Storm Clouds + Dense Snowfall!
  drawBlizzards(ctx, time) {
    for (const bz of state.blizzardZones) {
      const cloudY = bz.cloudY || 220;
      const map = getMap(this.activeMapId);
      const botY = map.groundY;
      const fade = Math.min(1, bz.life * 1.4);
      const spanW = bz.halfW * 2.15;

      ctx.save();
      // Soft atmospheric snow-curtain haze falling beneath the cloud belly
      const vg = ctx.createLinearGradient(bz.x, cloudY - 10, bz.x, botY);
      vg.addColorStop(0, `rgba(203, 226, 245, ${0.32 * fade})`);
      vg.addColorStop(0.28, `rgba(147, 197, 253, ${0.14 * fade})`);
      vg.addColorStop(0.85, `rgba(125, 211, 252, ${0.12 * fade})`);
      vg.addColorStop(1, `rgba(186, 230, 253, ${0.26 * fade})`);
      ctx.fillStyle = vg;
      ctx.fillRect(bz.x - bz.halfW, cloudY - 10, bz.halfW * 2, botY - cloudY + 10);

      // Dense crystalline 6-point snowflakes & soft snow pellets pouring out of clouds!
      ctx.globalCompositeOperation = 'lighter';
      for (const fl of (bz.flakes || [])) {
        const fy = Math.max(cloudY + 4, fl.y);
        const fx = bz.x + fl.ox;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(fl.rot);
        ctx.globalAlpha = 0.88 * fade;
        ctx.strokeStyle = '#f0f9ff';
        ctx.lineWidth = 1.8;
        const r = fl.sz;
        for (let a = 0; a < 3; a++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
        }
        ctx.restore();
      }

      // VOLUMETRIC MULTI-LAYERED WINTER CUMULUS STORM CLOUD BANK (3 depth passes!)
      ctx.globalCompositeOperation = 'source-over';
      // Pass 1: Heavy cold slate-blue cloud underbelly (where snow condenses!)
      for (let i = 0; i < 11; i++) {
        const frac = (i / 10) - 0.5;
        const arch = 1 - Math.abs(frac) * 1.15;
        const drift = Math.sin(time * 0.9 + i * 1.3) * 14;
        const px = bz.x + frac * spanW + drift;
        const py = cloudY + 12 - arch * 12;
        const w = (135 + arch * 75);
        const h = (76 + arch * 36);
        ctx.globalAlpha = (0.76 + arch * 0.2) * fade;
        ctx.drawImage(this.clouds.snowBot, px - w * 0.5, py - h * 0.5, w, h);
      }
      // Pass 2: Billowing mid-body silver-blue snow clouds
      for (let i = 0; i < 13; i++) {
        const frac = (i / 12) - 0.5;
        const arch = 1 - Math.abs(frac) * 1.25;
        const drift = Math.cos(time * 1.15 + i * 1.7) * 16;
        const px = bz.x + frac * (spanW * 0.94) + drift;
        const py = cloudY - 12 - arch * 30 + (i % 2) * 10;
        const w = (120 + arch * 82);
        const h = (78 + arch * 46);
        ctx.globalAlpha = (0.82 + arch * 0.16) * fade;
        ctx.drawImage(this.clouds.snowMid, px - w * 0.5, py - h * 0.5, w, h);
      }
      // Pass 3: Bright sunlit frosted cumulus tops & glowing icy rim!
      for (let i = 0; i < 9; i++) {
        const frac = (i / 8) - 0.5;
        const arch = 1 - Math.abs(frac) * 1.4;
        const drift = Math.sin(time * 0.75 + i * 2.1) * 12;
        const px = bz.x + frac * (spanW * 0.78) + drift;
        const py = cloudY - 32 - arch * 34;
        const w = (115 + arch * 70);
        const h = (72 + arch * 38);
        ctx.globalAlpha = (0.78 + arch * 0.18) * fade;
        ctx.drawImage(this.clouds.snowTop, px - w * 0.5, py - h * 0.5, w, h);
      }
      // Subtle icy-cyan mist sheen under cloud belly
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.24 * fade;
      ctx.drawImage(this.glows.cyan, bz.x - bz.halfW, cloudY - 36, bz.halfW * 2, 92);
      ctx.restore();
    }
  }

  // Thunderstorm: Supports Multiple Separate Storm Clouds (Full 560px Mage Sấm Sét & Half-Width 290px Dragon Sky Thundercloud!)
  drawThunderstorms(ctx, time) {
    if (state.thunderStrikes.length === 0) return;
    const map = getMap(this.activeMapId);
    const groups = new Map();
    for (const ts of state.thunderStrikes) {
      const gid = ts.groupId || 0;
      if (!groups.has(gid)) groups.set(gid, []);
      groups.get(gid).push(ts);
    }

    for (const strikes of groups.values()) {
      let sumX = 0, minCloudY = 9999, anyFlash = false, flashX = 0, spanW = 560;
      for (const ts of strikes) {
        sumX += ts.x;
        minCloudY = Math.min(minCloudY, ts.cloudY || 180);
        if (ts.cloudW) spanW = ts.cloudW;
        if (ts.struck && ts.flashLife > 0.06) { anyFlash = true; flashX = ts.x; }
      }
      const avgX = sumX / strikes.length;
      const scaleW = clamp(spanW / 560, 0.45, 1.1);

      ctx.save();
      // Subtle dark atmospheric rain-shadow under thunderhead + telegraph warning beams
      const shadowG = ctx.createLinearGradient(avgX, minCloudY, avgX, map.groundY);
      shadowG.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
      shadowG.addColorStop(0.5, 'rgba(30, 27, 75, 0.10)');
      shadowG.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = shadowG;
      ctx.fillRect(avgX - spanW * 0.48, minCloudY, spanW * 0.96, map.groundY - minCloudY);

      for (const ts of strikes) {
        if (!ts.struck) {
          const isEnv = !!ts.isEnvHazard;
          const warnDur = ts.warnDuration || (isEnv ? 0.95 : 0.35);
          const prog = 1 - clamp(ts.delay / warnDur, 0, 1);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = isEnv
            ? `rgba(239,68,68,${0.14 + prog * 0.30})`
            : `rgba(216,180,254,${0.12 + prog * 0.22})`;
          ctx.fillRect(ts.x - (isEnv ? 22 : 16), ts.cloudY || 180, isEnv ? 44 : 32, map.groundY - (ts.cloudY || 180));
          ctx.strokeStyle = isEnv ? '#fde047' : '#e879f9'; ctx.lineWidth = isEnv ? 3.0 : 2.4;
          ctx.beginPath(); ctx.ellipse(ts.x, map.groundY - 4, (isEnv ? 56 : 36) * (1 - prog * 0.35), 11, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      // VOLUMETRIC DARK SUPERCELL THUNDERHEAD (Proportional puff count to spanW!)
      const topN = Math.max(5, Math.round(10 * scaleW));
      const botN = Math.max(6, Math.round(12 * scaleW));
      for (let i = 0; i < topN; i++) {
        const frac = (i / Math.max(1, topN - 1)) - 0.5;
        const arch = 1 - Math.abs(frac) * 1.2;
        const drift = Math.sin(time * 0.8 + i * 1.5) * 10;
        const px = avgX + frac * spanW + drift;
        const py = minCloudY - 30 - arch * 36 * scaleW;
        const w = (115 + arch * 72) * Math.max(0.72, scaleW);
        const h = (74 + arch * 44) * Math.max(0.72, scaleW);
        ctx.globalAlpha = 0.82 + arch * 0.14;
        ctx.drawImage(this.clouds.stormTop, px - w * 0.5, py - h * 0.5, w, h);
      }
      for (let i = 0; i < botN; i++) {
        const frac = (i / Math.max(1, botN - 1)) - 0.5;
        const arch = 1 - Math.abs(frac) * 1.15;
        const drift = Math.cos(time * 1.1 + i * 1.8) * 12;
        const px = avgX + frac * (spanW * 0.96) + drift;
        const py = minCloudY + 4 - arch * 16 + (i % 2) * 10;
        const w = (122 + arch * 68) * Math.max(0.72, scaleW);
        const h = (74 + arch * 32) * Math.max(0.72, scaleW);
        ctx.globalAlpha = 0.90 + arch * 0.08;
        ctx.drawImage(this.clouds.stormDark, px - w * 0.5, py - h * 0.5, w, h);
      }

      // Dynamic Internal Sheet-Lightning Illumination + Intra-Cloud Electric Arcs!
      ctx.globalCompositeOperation = 'lighter';
      const ambientFlicker = 0.25 + 0.22 * Math.abs(Math.sin(time * 13)) + (anyFlash ? 0.55 : 0);
      const illumX = anyFlash ? flashX : avgX + Math.sin(time * 4) * (spanW * 0.18);
      ctx.globalAlpha = clamp(ambientFlicker, 0.18, 0.95);
      ctx.drawImage(this.clouds.stormFlash, illumX - 130 * scaleW, minCloudY - 52, 260 * scaleW, 114);
      ctx.drawImage(this.glows.violet, illumX - 155 * scaleW, minCloudY - 62, 310 * scaleW, 134);

      if (anyFlash || Math.sin(time * 19) > 0.55) {
        ctx.strokeStyle = anyFlash ? '#ffffff' : '#d8b4fe';
        ctx.lineWidth = anyFlash ? 2.8 : 1.6;
        ctx.globalAlpha = anyFlash ? 0.9 : 0.55;
        ctx.beginPath();
        const halfArc = 90 * scaleW;
        const bx0 = illumX - halfArc;
        ctx.moveTo(bx0, minCloudY - 8);
        for (let s = 1; s <= 5; s++) {
          ctx.lineTo(bx0 + (s / 5) * (halfArc * 2), minCloudY - 8 + Math.sin(s * 9.3 + Math.floor(time * 30)) * 13);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Rich 2D Projectiles (Fireball w/ flame tail, Crystal Ice Orb, Golden Holy Beam, Purple Potion Flask, Spinning Hammer, Oversized R Arrows!)
  drawProjectiles(ctx, time) {
    for (const p of state.projectiles) {
      if (!this.isInView(p.x, p.y, 110)) continue;
      const ang = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(p.x, p.y);

      if (p.kind === 'fireball' || p.kind === 'meteor' || p.kind === 'drake_meteor') {
        const isUltMet = p.kind === 'meteor' || p.kind === 'drake_meteor';
        const ultMetTex = isUltMet ? getVfx('fire_meteor_ult') : null;
        if (ultMetTex) {
          ctx.rotate(ang);
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(this.glows.orange, -46, -46, 92, 92);
          const drawW = p.kind === 'meteor' ? 148 : 132;
          const drawH = drawW * (ultMetTex.height / ultMetTex.width);
          const dx = -drawW * 0.7829; // measured headU from extract_vfx_sprites.ps1
          const dy = -drawH * 0.5;
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(ultMetTex, dx, dy, drawW, drawH);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.35;
          ctx.drawImage(ultMetTex, dx, dy, drawW, drawH);
        } else {
        const sc = p.kind === 'meteor' ? 1.85 : (p.kind === 'drake_meteor' ? 1.65 : 1.05);
        ctx.rotate(ang);
        ctx.scale(sc, sc);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.orange, -30, -30, 60, 60);
        const metTex = getVfx('fire_meteor');
        if (metTex) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(metTex, -30, -24, 52, 48);
        } else {
          const tailLen = 36 + Math.sin(time * 32 + p.x) * 8;
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.moveTo(4, -10); ctx.quadraticCurveTo(-tailLen * 0.5, -13, -tailLen, 0);
          ctx.quadraticCurveTo(-tailLen * 0.5, 13, 4, 10); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(4, -6); ctx.quadraticCurveTo(-tailLen * 0.35, -7, -tailLen * 0.65, 0);
          ctx.quadraticCurveTo(-tailLen * 0.35, 7, 4, 6); ctx.closePath(); ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = (p.kind === 'meteor' || p.kind === 'drake_meteor') ? '#7c2d12' : '#fb923c';
          ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fef9c3';
          ctx.beginPath(); ctx.arc(2, -1, 5.5, 0, Math.PI * 2); ctx.fill();
        }
        }
      } else if (p.kind === 'icebolt') {
        // FACETED SPINNING ICE CRYSTAL ORB (Uses Blender ice_crystal.png if loaded!)
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.cyan, -26, -26, 52, 52);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 9 + p.x * 0.05);
        const iceTex = getVfx('ice_crystal');
        if (iceTex) {
          ctx.drawImage(iceTex, -16, -16, 32, 32);
        } else {
          ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const r = k % 2 === 0 ? 12 : 7;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.arc(0, 0, 4.8, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.kind === 'holy_beam') {
        // Classic Fast Radiant Golden Capsule Beam!
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.amber, -26, -20, 52, 40);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.roundRect(-22, -6, 44, 12, 6); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.roundRect(-16, -3, 32, 6, 3); ctx.fill();
      } else if (p.kind === 'cleric_orb') {
        // v14 PURPLE GLASS POTION FLASK (Uses Blender potion_purple.png!)
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.violet, -24, -24, 48, 48);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 10 + p.x * 0.04);
        const potTex = getVfx('potion_purple');
        if (potTex) {
          ctx.drawImage(potTex, -15, -16, 30, 32);
        } else {
          ctx.fillStyle = '#a855f7'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(0, 3, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#e9d5ff';
          ctx.beginPath(); ctx.arc(-3, 0, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(-3.5, -10, 7, 5); ctx.strokeRect(-3.5, -10, 7, 5);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(-3, -14, 6, 4.5); ctx.strokeRect(-3, -14, 6, 4.5);
        }
      } else if (p.kind === 'hammer_q') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.amber, -32, -32, 64, 64);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 22 * Math.sign(p.vx || 1));
        ctx.scale(profile.scale, profile.scale);
        drawWarHammer(ctx, 'head');
      } else if (p.kind === 'spear_ult') {
        // Vanguard Hurled Blazing War Spear!
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.crimson, -44, -24, 96, 48);
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(28, 0); ctx.stroke();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(28, 0); ctx.stroke();
        ctx.fillStyle = '#fb7185'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(46, 0); ctx.lineTo(24, -9); ctx.lineTo(24, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'mark_arrow') {
        // Archer R (Xạ Tiễn) — LARGER & WIDER CRIMSON-GOLD PIERCING ARROW!
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.crimson, -38, -22, 80, 44);
        ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.globalAlpha = 0.65;
        ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(26, 0); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.strokeStyle = INK; ctx.lineWidth = 6.5;
        ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(24, 0); ctx.stroke();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(24, 0); ctx.stroke();
        // Broad crimson arrowhead & wide energy fletching fins!
        ctx.fillStyle = '#f43f5e'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(20, -9.5); ctx.lineTo(20, 9.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-42, -10); ctx.lineTo(-24, -4); ctx.moveTo(-34, 0); ctx.lineTo(-42, 10); ctx.lineTo(-24, 4); ctx.fill();
      } else if (p.kind === 'arrow' || p.kind === 'xbow_bolt' || p.kind === 'bone_arrow') {
        ctx.rotate(ang);
        const len = p.kind === 'xbow_bolt' ? 22 : (p.kind === 'bone_arrow' ? 18 : 20);
        ctx.strokeStyle = INK; ctx.lineWidth = 4.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len * 0.7, 0); ctx.stroke();
        ctx.strokeStyle = p.color || '#fde68a'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len * 0.7, 0); ctx.stroke();
        ctx.fillStyle = p.color || '#fde047';
        ctx.beginPath(); ctx.moveTo(len * 0.7 + 7, 0); ctx.lineTo(len * 0.7 - 2, -4); ctx.lineTo(len * 0.7 - 2, 4); ctx.closePath(); ctx.fill();
      } else if (p.kind === 'shuriken' || p.kind === 'shuriken_ult') {
        // Spinning 4-Blade Crescent Shuriken (+ Glowing Recall Tether Beam during R recall!)
        if (p.kind === 'shuriken_ult' && p.recalling) {
          const ox = p.owner ? p.owner.x : p.ownerX;
          const oy = p.owner ? (p.owner.y - 34) : p.ownerY;
          if (ox) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = p.color || '#38bdf8'; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.52;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ox - p.x, oy - p.y); ctx.stroke();
            ctx.restore();
          }
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.pickGlow(p.color), -20, -20, 40, 40);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(p.stuck ? 0.5 : (time * 26 + p.x * 0.08));
        const rad = p.kind === 'shuriken_ult' ? 12 : 9.5;
        ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          ctx.lineTo(Math.cos(a + 0.45) * (rad * 0.38), Math.sin(a + 0.45) * (rad * 0.38));
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = p.recalling ? '#fde047' : (p.color || '#38bdf8');
        ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'katana_wave') {
        // Sleek Anime Kiếm Khí Crescent Blade Wave!
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.pickGlow(p.color), -28, -28, 56, 56);
        ctx.strokeStyle = p.color || '#38bdf8'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-10, 0, 22, -Math.PI * 0.38, Math.PI * 0.38); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(-8, 0, 22, -Math.PI * 0.32, Math.PI * 0.32); ctx.stroke();
      } else if (p.kind === 'rune_stone') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.pickGlow(p.color), -22, -22, 44, 44);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 8);
        ctx.fillStyle = p.color || '#38bdf8'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 10); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'necro_bolt') {
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.pickGlow(p.color), -24, -18, 48, 36);
        ctx.fillStyle = p.color || '#c084fc';
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(4, 0, 3.8, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'beast_claw') {
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.pickGlow(p.color), -24, -24, 48, 48);
        ctx.strokeStyle = p.color || '#5eead4'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath(); ctx.moveTo(-12, k * 6); ctx.quadraticCurveTo(2, k * 8, 14, k * 4); ctx.stroke();
        }
      } else if (p.kind === 'bird_flock') {
        // v10 Summoner Trượng Q: Sweeping V-Formation Flock of 7 Flapping Doves (Blue) or Ravens (Red) piercing walls!
        const isBlue = p.team === 'blue';
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(isBlue ? this.glows.cyan : this.glows.crimson, -62, -52, 124, 104);
        ctx.globalCompositeOperation = 'source-over';
        const offsets = [
          [22, 0], [4, -22], [4, 22], [-14, -38], [-14, 38], [-22, -14], [-22, 14],
        ];
        offsets.forEach(([bx, by], idx) => {
          const flap = Math.sin(time * 24 + idx * 1.3) * 8;
          ctx.save();
          ctx.translate(bx, by);
          // Bird body
          ctx.fillStyle = isBlue ? '#f8fafc' : '#18181b';
          ctx.strokeStyle = isBlue ? '#0284c7' : '#dc2626';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          // Sweeping upper & lower flapping wings!
          ctx.fillStyle = isBlue ? '#e0f2fe' : '#27272a';
          ctx.beginPath();
          ctx.moveTo(2, -1); ctx.quadraticCurveTo(-5, -14 + flap, -13, -8 + flap); ctx.lineTo(-3, 1); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(2, 1); ctx.quadraticCurveTo(-5, 14 - flap, -13, 8 - flap); ctx.lineTo(-3, -1); ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Glowing eye & beak!
          ctx.fillStyle = isBlue ? '#38bdf8' : '#f43f5e';
          ctx.beginPath(); ctx.arc(6.5, -1, 1.8, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        });
      } else if (p.kind === 'soul_curse') {
        // v10 Summoner Necronomicon R: Haunting Slow Homing Soul Skull Orb!
        const isBlue = p.team === 'blue';
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(isBlue ? this.glows.cyan : this.glows.violet, -36, -36, 72, 72);
        // Trailing ghostly aura ring
        ctx.strokeStyle = isBlue ? '#38bdf8' : '#c084fc'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, 16 + Math.sin(time * 14) * 2.5, 0, Math.PI * 2); ctx.stroke();
        // Crisp inked floating phantom skull core!
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = isBlue ? '#e0f2fe' : '#f3e8ff'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, -1, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(-3.5, -2, 2.5, 0, Math.PI * 2); ctx.arc(3.5, -2, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = isBlue ? '#0284c7' : '#a855f7';
        ctx.beginPath(); ctx.arc(-3.5, -2, 1.4, 0, Math.PI * 2); ctx.arc(3.5, -2, 1.4, 0, Math.PI * 2); ctx.fill();
      } else {
        // Bounce heal orb
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.emerald, -18, -18, 36, 36);
        ctx.fillStyle = p.color || '#34d399';
        ctx.beginPath(); ctx.arc(0, 0, p.r || 7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  // Image-2 Style Single Fractal Electric-Blue & White-Core Lightning Bolt (Basic Attack) + Sky Strikes & Dash Flashes!
  drawLightningArcs(ctx, time) {
    if (state.lightningArcs.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const boltTex = getVfx('lightning_bolt');

    for (const arc of state.lightningArcs) {
      if (!arc.pts || arc.pts.length < 2) continue;
      const a = clamp(arc.life / arc.maxLife, 0, 1);

      // Mage Basic Attack Lightning ('bolt'): Crisp SINGLE Image-2 fractal electric-blue + white-core bolt per hop!
      if (arc.style === 'bolt' && boltTex) {
        const uStart = 112 / 1024;
        const uSpan = (948 - 112) / 1024;
        for (let k = 0; k < arc.pts.length - 1; k++) {
          const p1 = arc.pts[k], p2 = arc.pts[k + 1];
          const bLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          if (bLen < 6) continue;
          const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
          const drawW = bLen / uSpan;
          const drawH = clamp(bLen * 0.44, 72, 160);
          const flipY = ((Math.floor(time * 24) + k + (arc.seed || 0)) % 2 === 0) ? 1 : -1;

          ctx.save();
          ctx.translate(p1.x, p1.y);
          ctx.rotate(ang);
          ctx.scale(1, flipY);
          const pulse = 0.88 + 0.12 * Math.sin(time * 65 + k * 4.1);
          const boltAlpha = Math.min(1, a * 1.18 * pulse);
          // Pass 1 (source-over): rich cobalt/electric-blue corona & dendritic forks pop clearly even on bright daylight maps!
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = boltAlpha;
          ctx.drawImage(boltTex, -drawW * uStart, -drawH * 0.5, drawW, drawH);
          // Pass 2 (lighter): luminous plasma bloom on core for crisp electric intensity on dark & night maps!
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = boltAlpha * 0.48;
          ctx.drawImage(boltTex, -drawW * uStart, -drawH * 0.5, drawW, drawH);
          ctx.restore();

          // Luminous electric origin/impact glow nodes
          if (this.glows?.cyan) {
            const gR = k === 0 ? 34 : 26;
            ctx.globalAlpha = a * 0.72;
            ctx.drawImage(this.glows.cyan, p1.x - gR, p1.y - gR, gR * 2, gR * 2);
            ctx.drawImage(this.glows.cyan, p2.x - 28, p2.y - 28, 56, 56);
          }
        }
        continue;
      }

      // Sky Lightning Strikes: Mage Lightning Ult & Dragon Ascend ('ult_bolt') + Farum Sky Bolt ('sky_bolt')
      if ((arc.style === 'ult_bolt' || arc.style === 'sky_bolt') && arc.pts.length >= 2) {
        const isSky = arc.style === 'sky_bolt';
        const skyTex = getVfx(isSky ? 'farum_sky_bolt' : 'thunder_ult_bolt');
        if (skyTex) {
          const pTop = arc.pts[0], pBot = arc.pts[arc.pts.length - 1];
          const boltH = Math.max(120, pBot.y - pTop.y + 18);
          const aspect = skyTex.width / Math.max(1, skyTex.height);
          const drawW = isSky ? clamp(boltH * aspect * 0.92, 260, 520) : clamp(boltH * aspect, 140, 320);
          const anchorU = isSky ? 0.72 : 0.5;
          const flipX = ((arc.seed || 0) % 2 === 0) ? 1 : -1;
          const pulse = 0.86 + 0.14 * Math.sin(time * 68 + (arc.seed || 0));
          const boltAlpha = Math.min(1, a * 1.22 * pulse);

          ctx.save();
          ctx.translate(pTop.x, pTop.y - 10);
          ctx.scale(flipX, 1);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = boltAlpha;
          ctx.drawImage(skyTex, -drawW * anchorU, 0, drawW, boltH);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = boltAlpha * 0.55;
          ctx.drawImage(skyTex, -drawW * anchorU, 0, drawW, boltH);
          ctx.restore();

          const gTex = isSky ? this.glows?.violet : this.glows?.cyan;
          if (gTex) {
            ctx.globalAlpha = a * 0.78;
            ctx.drawImage(gTex, pBot.x - 56, pBot.y - 64, 112, 112);
          }
          continue;
        }
      }

      // Procedural jagged lightning for Sấm Sét (purple), Farum Sky Bolts (red-gold), Dash Flashes & fallback
      const pts = [];
      for (let k = 0; k < arc.pts.length - 1; k++) {
        const p1 = arc.pts[k], p2 = arc.pts[k + 1];
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        const sub = Math.max(3, Math.min(7, Math.floor(dist / 55)));
        const nx = -(p2.y - p1.y) / dist, ny = (p2.x - p1.x) / dist;
        if (k === 0) pts.push({ x: p1.x, y: p1.y });
        for (let s = 1; s <= sub; s++) {
          const t = s / sub;
          const off = s === sub ? 0 : Math.sin(s * 14.3 + k * 6.7 + Math.floor(time * 32)) * 22;
          pts.push({ x: p1.x + (p2.x - p1.x) * t + nx * off, y: p1.y + (p2.y - p1.y) * t + ny * off });
        }
      }
      // Outer electric glow stroke
      ctx.globalAlpha = a * 0.65;
      ctx.strokeStyle = arc.color || '#38bdf8';
      ctx.lineWidth = (arc.width || 9) * 1.9;
      ctx.beginPath();
      pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      // Mid vibrant stroke
      ctx.globalAlpha = a * 0.88;
      ctx.strokeStyle = arc.color || '#7dd3fc';
      ctx.lineWidth = (arc.width || 9) * 0.9;
      ctx.stroke();
      // Blinding white core
      ctx.globalAlpha = a;
      ctx.strokeStyle = arc.coreColor || '#ffffff';
      ctx.lineWidth = Math.max(2.6, (arc.width || 9) * 0.36);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawReviveBeams(ctx) {
    for (const b of state.reviveBeams) {
      const a = clamp(b.life / b.maxLife, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * 0.72;
      const g = ctx.createLinearGradient(b.x - 42, 0, b.x + 42, 0);
      g.addColorStop(0, 'rgba(254,240,138,0)');
      g.addColorStop(0.5, 'rgba(254,240,138,0.95)');
      g.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = g;
      ctx.fillRect(b.x - 42, 0, 84, b.y + 10);
      ctx.restore();
    }
  }

  drawShockwaves(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const goldWave = getVfx('shockwave_gold');
    for (const s of state.shockwaves) {
      const a = clamp(s.life / s.maxLife, 0, 1);
      ctx.globalAlpha = a * 0.82;
      if (goldWave && (s.flat || (s.color && s.color.toLowerCase().includes('fbbf')))) {
        const rx = Math.max(8, s.r);
        const ry = s.flat ? rx * 0.36 : rx * 0.52;
        ctx.drawImage(goldWave, s.x - rx, s.y - ry, rx * 2, ry * 2);
      }
      ctx.strokeStyle = s.color || '#ffffff';
      ctx.lineWidth = 4.5 * a + 1.5;
      ctx.beginPath();
      if (s.flat) {
        ctx.ellipse(s.x, s.y, s.r, s.r * 0.28, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(s.x, s.y, Math.max(4, s.r), 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    if (state.particles.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < state.particles.length; i++) {
      const pt = state.particles[i];
      if (!this.isInView(pt.x, pt.y, 18)) continue;
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color || '#ffffff';
      const r = Math.max(1, pt.size * a);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
