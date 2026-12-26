// v8 HiDPI 2D Painted Map, Living Atmosphere & Additive Combat VFX Renderer
// - Renders exact 1:1 high-res painted SFH maps from public/assets/maps/*.jpg onto 2400x1350 world space
// - Pre-baked radial glow sprites (ZERO shadowBlur lag, locked 60/144 FPS!)
// - Living environmental overlays: flickering torches/lanterns, fireflies, sunbeams, abyss mist, glowing lava & rising embers
// - Rich 2D combat VFX: blazing fireballs w/ flame tails, spinning ice crystal orbs, blizzard clouds & snow,
//   dark thunder clouds & thick jagged lightning, purple potion bottles w/ AoE splash, spinning thrown hammer & ground hammer pickup!

import { WORLD_W, WORLD_H, INK } from './constants.js';
import { getMap, getPlatformYAt } from './maps.js';
import { state } from './state.js';
import { clamp, getMapLavaPits } from './physics.js';
import { perf } from './perf.js';
import { assets2d } from './assets2d.js';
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

export class Arena2DEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    this.dpr = 1;
    this.mapImages = new Map();
    this.bakedMaps = new Map(); // Pre-decoded GPU-ready fallback preview surfaces
    this.mapLayers = new Map(); // v14 2-Layer Parallax BG + 2x2 Frustum-Culled Foreground RGBA Tiles!
    this.activeMapId = 'village';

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

    // Deterministic ambient particle seeds per biome (zero per-frame allocations!)
    this.ambientSeeds = Array.from({ length: 48 }, (_, i) => ({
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
    if (this.mapLayers.has(id)) return;
    const map = getMap(id);
    const layer = { bg: null, bgBmp: null, tiles: [null, null, null, null], tileBmps: [null, null, null, null] };
    this.mapLayers.set(id, layer);

    const loadSurface = (src, onImg, onBmp) => {
      if (!src) return;
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        if (typeof createImageBitmap === 'function') {
          createImageBitmap(im).then(bmp => onBmp(bmp)).catch(() => {});
        }
      };
      im.src = src;
      onImg(im);
    };

    if (map.bgImg) {
      loadSurface(map.bgImg, im => { layer.bg = im; }, bmp => { layer.bgBmp = bmp; });
    }
    if (Array.isArray(map.tiles)) {
      map.tiles.forEach((tSrc, idx) => {
        loadSurface(tSrc, im => { layer.tiles[idx] = im; }, bmp => { layer.tileBmps[idx] = bmp; });
      });
    }
    // Lightweight preview fallback while 4 tiles finish decoding
    loadSurface(map.img, im => { this.mapImages.set(id, im); }, bmp => { this.bakedMaps.set(id, bmp); });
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

  // Smooth exponential camera follow for 4800x2700 arena + crisp SFH hero scale + Archer Vô Hình wide FOV!
  updateCamera(dt) {
    const { myHero, mouse, VW, VH } = state;
    const coverScale = Math.max(VW / WORLD_W, VH / WORLD_H);
    const isArcherStealth = myHero && myHero.cls === 'archer' && myHero.stealthMode !== 'none';
    // Maintain crisp SFH hero visibility (~1620px normal view width across 4800x2700; Archer stealth widens to ~2020px!)
    const desiredZoom = isArcherStealth
      ? Math.max(VW / 2020, VH / 1136)
      : Math.max(VW / 1620, VH / 912);
    const targetZoom = Math.max(coverScale, desiredZoom);
    const damp = 1 - Math.exp(-6.5 * dt);
    this.zoom += (targetZoom - this.zoom) * damp;

    if (myHero) {
      const lookOffX = ((mouse.sx / Math.max(1, VW)) - 0.5) * 260;
      const lookOffY = ((mouse.sy / Math.max(1, VH)) - 0.5) * 145;
      const tx = myHero.x + lookOffX;
      const ty = myHero.y - 68 + lookOffY;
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
    // LAYER 1A: PARALLAX BACKGROUND (bg.jpg scrolling smoothly at 0.35x -> cinematic depth, ZERO black edges!)
    // LAYER 1B: 2x2 FRUSTUM-CULLED FOREGROUND TERRAIN TILES (4 x 1600x900 RGBA -> 4800x2700 1:1 exact, GPU-safe!)
    // =========================================================================
    const layer = this.mapLayers.get(map.id);
    const bgSurf = layer ? (layer.bgBmp || (layer.bg && layer.bg.complete && layer.bg.naturalWidth > 0 ? layer.bg : null)) : null;
    let drewTiles = false;

    if (bgSurf) {
      // Smooth 0.35x parallax offset while guaranteeing full coverage of [vMinX..vMaxX, vMinY..vMaxY]!
      const visW = this._vMaxX - this._vMinX;
      const visH = this._vMaxY - this._vMinY;
      const parW = Math.max(visW * 1.45, WORLD_W * 0.62);
      const parH = parW * (WORLD_H / WORLD_W);
      const normX = clamp((this.camX - WORLD_W * 0.5) / (WORLD_W * 0.5), -1, 1);
      const normY = clamp((this.camY - WORLD_H * 0.5) / (WORLD_H * 0.5), -1, 1);
      const bgX = this.camX - parW * 0.5 - normX * (parW - visW) * 0.32;
      const bgY = this.camY - parH * 0.5 - normY * (parH - visH) * 0.25;
      ctx.drawImage(bgSurf, bgX, bgY, parW, parH);
    }

    if (layer && layer.tiles) {
      const halfW = WORLD_W * 0.5; // 2400
      const halfH = WORLD_H * 0.5; // 1350
      const tileBoxes = [
        [0, 0, halfW, halfH],
        [halfW, 0, halfW, halfH],
        [0, halfH, halfW, halfH],
        [halfW, halfH, halfW, halfH],
      ];
      let readyCount = 0;
      for (let i = 0; i < 4; i++) {
        const ts = layer.tileBmps[i] || (layer.tiles[i] && layer.tiles[i].complete && layer.tiles[i].naturalWidth > 0 ? layer.tiles[i] : null);
        if (!ts) continue;
        readyCount++;
        const [tx, ty, tw, th] = tileBoxes[i];
        // Frustum cull: skip offscreen quadrants completely!
        if (tx + tw < this._vMinX || tx > this._vMaxX || ty + th < this._vMinY || ty > this._vMaxY) continue;
        ctx.drawImage(ts, tx, ty, tw, th);
      }
      drewTiles = readyCount === 4;
    }

    if (!drewTiles && !bgSurf) {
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
    }

    // Subtle vine-rope rungs for Village climbable posts + Jump pads
    this.drawMapInteractiveProps(ctx, map, time);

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
      if (dCount < drawables.length) {
        drawables[dCount].y = s.y; drawables[dCount].kind = 1; drawables[dCount].obj = s;
      } else {
        drawables.push({ y: s.y, kind: 1, obj: s });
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

    // =========================================================================
    // LAYER 6 (DEBUG F3): 1:1 EXACT HITBOX PARITY OVERLAY!
    // =========================================================================
    if (state.showHitboxDebug) {
      this.drawHitboxDebugOverlay(ctx, map);
    }

    ctx.restore();
  }

  drawHitboxDebugOverlay(ctx, map) {
    ctx.save();
    ctx.lineWidth = 3.5;
    // Ground / Abyss Void line
    ctx.strokeStyle = map.hasBottomVoid ? 'rgba(239, 68, 68, 0.92)' : 'rgba(34, 197, 94, 0.92)';
    ctx.setLineDash([14, 8]);
    ctx.beginPath(); ctx.moveTo(0, map.groundY); ctx.lineTo(WORLD_W, map.groundY); ctx.stroke();
    ctx.setLineDash([]);

    // Lava Pits
    const pits = getMapLavaPits(map);
    for (const pit of pits) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.strokeStyle = '#ef4444';
      ctx.fillRect(pit.x1, pit.deathY - 90, pit.x2 - pit.x1, WORLD_H - (pit.deathY - 90));
      ctx.beginPath(); ctx.moveTo(pit.x1, pit.deathY); ctx.lineTo(pit.x2, pit.deathY); ctx.stroke();
    }

    // Platforms
    for (const p of map.platforms) {
      ctx.strokeStyle = p.oneWay ? '#38bdf8' : '#4ade80';
      ctx.fillStyle = p.oneWay ? 'rgba(56, 189, 248, 0.16)' : 'rgba(74, 222, 128, 0.18)';
      const th = p.thickness || 36;
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2);
      ctx.lineTo(p.x2, p.y2 + th); ctx.lineTo(p.x1, p.y1 + th);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Solid Hanging Walls
    if (map.walls) {
      ctx.fillStyle = 'rgba(217, 119, 6, 0.34)'; ctx.strokeStyle = '#f59e0b';
      for (const w of map.walls) { ctx.fillRect(w.x, w.y, w.w, w.h); ctx.strokeRect(w.x, w.y, w.w, w.h); }
    }

    // Ladders
    if (map.ladders) {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.24)'; ctx.strokeStyle = '#60a5fa';
      for (const l of map.ladders) {
        ctx.fillRect(l.x - l.w * 0.5, l.topY, l.w, l.botY - l.topY);
        ctx.strokeRect(l.x - l.w * 0.5, l.topY, l.w, l.botY - l.topY);
      }
    }

    // Covers
    if (map.covers) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.30)'; ctx.strokeStyle = '#fb923c';
      for (const c of map.covers) { ctx.fillRect(c.x, c.y, c.w, c.h); ctx.strokeRect(c.x, c.y, c.w, c.h); }
    }

    // Jump Pads
    if (map.jumpPads) {
      ctx.strokeStyle = '#e879f9';
      for (const jp of map.jumpPads) {
        ctx.beginPath(); ctx.ellipse(jp.x, jp.y, 32, 10, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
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

    // Glowing Wind-Rune Jump Pads (Village)
    if (map.jumpPads && map.jumpPads.length > 0) {
      for (const jp of map.jumpPads) {
        ctx.save();
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(jp.x - 28, jp.y - 9, 56, 11, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.roundRect(jp.x - 20, jp.y - 7, 40, 5, 3); ctx.fill();
        // Rising wind chevrons
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 2; k++) {
          const cyc = ((time * 1.9 + k * 0.5) % 1.0);
          ctx.globalAlpha = (1 - cyc) * 0.72;
          ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.6;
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
    // 1. Flickering Braziers & Lantern Halos pinned 1:1 to painting lights (Frustum-culled!)
    if (map.lights) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < map.lights.length; i++) {
        const l = map.lights[i];
        if (!this.isInView(l.x, l.y, l.r + 30)) continue;
        const flick = 0.86 + 0.14 * Math.sin(time * 9.5 + i * 2.1) + 0.08 * Math.cos(time * 16.3 + i);
        const rad = l.r * flick;
        const spr = this.pickGlow(l.color);
        ctx.globalAlpha = l.kind === 'brazier' ? 0.65 : 0.48;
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

    // 2. Biome-Specific Living Effects scaled to 4800x2700 (Pre-cached gradients + frustum culling!)
    if (map.id === 'village') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const flyCount = Math.round(44 * ambScale);
      for (let i = 0; i < flyCount; i++) {
        const s = this.ambientSeeds[i % this.ambientSeeds.length];
        const fx = (s.x + (i * 101) + Math.sin(time * s.spd + s.phase) * 58 + WORLD_W) % WORLD_W;
        const fy = 450 + ((s.y * 0.85 + Math.cos(time * s.spd * 0.9 + s.phase) * 45) % (WORLD_H - 650));
        if (!this.isInView(fx, fy, 26)) continue;
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.4 + s.phase));
        ctx.globalAlpha = pulse * 0.78;
        ctx.drawImage(this.glows.amber, fx - 12, fy - 12, 24, 24);
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath(); ctx.arc(fx, fy, s.sz * 0.72, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (map.id === 'liurnia') {
      ctx.save();
      if (!this._biomeGrads.liurniaFog) {
        this._biomeGrads.liurniaFog = [0, 1, 2].map(b => {
          const yBase = WORLD_H - 220 + b * 62;
          const g = ctx.createLinearGradient(0, yBase - 140, 0, WORLD_H);
          g.addColorStop(0, 'rgba(147, 197, 253, 0)');
          g.addColorStop(0.55, `rgba(147, 197, 253, ${0.15 + b * 0.045})`);
          g.addColorStop(1, 'rgba(30, 41, 78, 0.45)');
          return g;
        });
      }
      if (this._vMaxY >= WORLD_H - 390) {
        const bandCount = perf.isSmooth() ? 2 : 3;
        for (let b = 0; b < bandCount; b++) {
          const scroll = ((time * (28 + b * 14) + b * 420) % WORLD_W);
          const yBase = WORLD_H - 220 + b * 62;
          ctx.fillStyle = this._biomeGrads.liurniaFog[b];
          ctx.beginPath();
          ctx.moveTo(this._vMinX, WORLD_H);
          for (let x = Math.floor(this._vMinX / 140) * 140; x <= this._vMaxX + 140; x += 140) {
            const wave = Math.sin((x + scroll) * 0.006 + b) * 24;
            ctx.lineTo(x, yBase + wave);
          }
          ctx.lineTo(this._vMaxX + 140, WORLD_H);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      const moteCount = Math.round(38 * ambScale);
      for (let i = 0; i < moteCount; i++) {
        const s = this.ambientSeeds[i % this.ambientSeeds.length];
        const mx = (s.x + i * 97 + time * 18 * s.spd) % WORLD_W;
        const my = 480 + ((s.y + Math.sin(time + s.phase) * 32) % (WORLD_H - 680));
        if (!this.isInView(mx, my, 14)) continue;
        ctx.globalAlpha = 0.28 + 0.36 * Math.abs(Math.sin(time * 2 + s.phase));
        ctx.fillStyle = '#93c5fd';
        ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (map.id === 'erdtree') {
      ctx.save();
      const leafCount = Math.round(48 * ambScale);
      for (let i = 0; i < leafCount; i++) {
        const s = this.ambientSeeds[i % this.ambientSeeds.length];
        const lx = (s.x + i * 103 + time * 28 * s.spd + Math.sin(time * 1.8 + s.phase) * 38) % WORLD_W;
        const ly = (s.y + i * 57 + time * 48 * s.spd) % (WORLD_H - 180);
        if (!this.isInView(lx, ly, 18)) continue;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(time * 2.2 + s.phase);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fbbf24';
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (map.id === 'altus') {
      const pits = getMapLavaPits(map);
      if (pits.length > 0 && this._vMaxY >= WORLD_H - 650) {
        const pulse = 0.72 + Math.sin(time * 4.2) * 0.22;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (!this._biomeGrads.altusLava) {
          const lg = ctx.createLinearGradient(0, WORLD_H, 0, WORLD_H - 420);
          lg.addColorStop(0, 'rgba(251, 146, 60, 0.54)');
          lg.addColorStop(0.45, 'rgba(234, 88, 12, 0.26)');
          lg.addColorStop(1, 'rgba(234, 88, 12, 0)');
          this._biomeGrads.altusLava = lg;
        }
        for (const pit of pits) {
          if (this._vMaxX < pit.x1 - 60 || this._vMinX > pit.x2 + 60) continue;
          ctx.globalAlpha = pulse;
          ctx.fillStyle = this._biomeGrads.altusLava;
          ctx.fillRect(pit.x1 - 40, WORLD_H - 420, (pit.x2 - pit.x1) + 80, 420);
          const emberCount = Math.max(8, Math.round(28 * ambScale * ((pit.x2 - pit.x1) / 1400)));
          for (let i = 0; i < emberCount; i++) {
            const s = this.ambientSeeds[i % this.ambientSeeds.length];
            const prog = ((time * (0.28 + s.spd * 0.2) + s.phase) % 1.0);
            const ex = pit.x1 + 20 + ((s.x * 0.67 + i * 47) % Math.max(40, pit.x2 - pit.x1 - 40)) + Math.sin(time * 3 + s.phase) * 28;
            const ey = (WORLD_H - 30) - prog * 520;
            if (!this.isInView(ex, ey, 22)) continue;
            const a = Math.sin(prog * Math.PI);
            ctx.globalAlpha = a * 0.9;
            ctx.drawImage(this.glows.orange, ex - 10, ey - 10, 20, 20);
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(ex, ey, 2.5 * a + 0.9, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }
    } else if (map.id === 'mountaintop') {
      ctx.save();
      if (!this._biomeGrads.mountMist) {
        this._biomeGrads.mountMist = [0, 1, 2].map(b => {
          const yBase = WORLD_H - 220 + b * 62;
          const g = ctx.createLinearGradient(0, yBase - 140, 0, WORLD_H);
          g.addColorStop(0, 'rgba(186, 230, 253, 0)');
          g.addColorStop(0.50, `rgba(186, 230, 253, ${0.15 + b * 0.045})`);
          g.addColorStop(1, 'rgba(20, 42, 62, 0.48)');
          return g;
        });
      }
      if (this._vMaxY >= WORLD_H - 400) {
        const bandCount = perf.isSmooth() ? 2 : 3;
        for (let b = 0; b < bandCount; b++) {
          const scroll = ((time * (44 + b * 18) + b * 380) % WORLD_W);
          const yBase = WORLD_H - 220 + b * 62;
          ctx.fillStyle = this._biomeGrads.mountMist[b];
          ctx.beginPath();
          ctx.moveTo(this._vMinX, WORLD_H);
          for (let x = Math.floor(this._vMinX / 140) * 140; x <= this._vMaxX + 140; x += 140) {
            const wave = Math.sin((x - scroll) * 0.006 + b * 1.4) * 26;
            ctx.lineTo(x, yBase + wave);
          }
          ctx.lineTo(this._vMaxX + 140, WORLD_H);
          ctx.closePath();
          ctx.fill();
        }
      }
      const flakeCount = Math.round(64 * ambScale);
      for (let i = 0; i < flakeCount; i++) {
        const s = this.ambientSeeds[i % this.ambientSeeds.length];
        const depth = (i % 3);
        const windX = 110 + depth * 65;
        const fallY = 90 + depth * 50;
        const fx = ((s.x + i * 83 + time * windX * s.spd + Math.sin(time * 2.1 + s.phase) * 26) % WORLD_W + WORLD_W) % WORLD_W;
        const fy = (s.y + i * 47 + time * fallY * s.spd) % WORLD_H;
        if (!this.isInView(fx, fy, 26)) continue;
        if (depth === 2 && !perf.isSmooth()) {
          ctx.globalAlpha = 0.44 + 0.28 * Math.abs(Math.sin(time * 3 + s.phase));
          ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx - 12, fy - 7); ctx.stroke();
        } else {
          ctx.globalAlpha = depth === 1 ? 0.74 : 0.45;
          ctx.fillStyle = depth === 1 ? '#f0f9ff' : '#bae6fd';
          ctx.beginPath(); ctx.arc(fx, fy, depth === 1 ? (s.sz * 0.85) : (s.sz * 0.55), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    } else if (map.id === 'farum') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const streakN = Math.round(22 * ambScale);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.24)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (let i = 0; i < streakN; i++) {
        const s = this.ambientSeeds[i % this.ambientSeeds.length];
        const gx = ((s.x + i * 193 + time * (190 + s.spd * 90)) % (WORLD_W + 240)) - 120;
        const gy = 260 + ((s.y + i * 71 + Math.sin(time * 1.4 + s.phase) * 55) % (WORLD_H - 520));
        if (!this.isInView(gx, gy, 110)) continue;
        ctx.globalAlpha = 0.18 + 0.24 * Math.abs(Math.sin(time * 2.1 + s.phase));
        ctx.beginPath();
        ctx.moveTo(gx - 64, gy + 14);
        ctx.quadraticCurveTo(gx, gy - 10, gx + 76, gy - 18);
        ctx.stroke();
      }
      const moteN = Math.round(40 * ambScale);
      for (let i = 0; i < moteN; i++) {
        const s = this.ambientSeeds[i % this.ambientSeeds.length];
        const mx = (s.x + i * 113 + time * 46 * s.spd) % WORLD_W;
        const my = 220 + ((s.y + i * 61 - time * 20 * s.spd + WORLD_H * 4) % (WORLD_H - 420));
        if (!this.isInView(mx, my, 18)) continue;
        ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(time * 3.1 + s.phase));
        ctx.fillStyle = i % 3 === 0 ? '#fca5a5' : '#fde68a';
        ctx.beginPath(); ctx.arc(mx, my, s.sz * 0.75, 0, Math.PI * 2); ctx.fill();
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

      // 1. Gentle low-opacity Blender Sacred Rune Circle + sanctuary dome!
      ctx.globalCompositeOperation = 'lighter';
      const runeImg = assets2d.getVfx('cleric_rune_circle');
      if (runeImg) {
        ctx.save();
        ctx.translate(c.x, cy);
        ctx.rotate(time * 0.35);
        ctx.globalAlpha = 0.34 * fade;
        ctx.drawImage(runeImg, -rad, -rad, rad * 2, rad * 2);
        ctx.restore();
      }
      const dome = ctx.createRadialGradient(c.x, cy, 18, c.x, cy, rad);
      dome.addColorStop(0, `rgba(110, 231, 183, ${0.10 * fade})`);
      dome.addColorStop(0.65, `rgba(52, 211, 153, ${0.06 * fade})`);
      dome.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = dome;
      ctx.beginPath(); ctx.arc(c.x, cy, rad, 0, Math.PI * 2); ctx.fill();

      // Subtle low-opacity outer dashed range ring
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
      // Expanding inner charge wave!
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
      // Falling glowing meteor-golem descending cleanly into target!
      const dropY = gd.y - (1 - prog) * 460 - 28;
      ctx.drawImage(gd.team === 'blue' ? this.glows.cyan : this.glows.orange, gd.x - 58, dropY - 58, 116, 116);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = gd.team === 'blue' ? '#94a3b8' : '#44403c'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.roundRect(gd.x - 24, dropY - 24, 48, 48, 10); ctx.fill(); ctx.stroke();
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
      // Swirling dense volumetric ninja smoke puffs (Blender stylized smoke_cloud + soft clouds!)
      const baseAlpha = (isFriendly ? 0.52 : 0.86) * fade;
      const bSmoke = assets2d.getVfx('smoke_cloud');
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + time * (i % 2 === 0 ? 0.45 : -0.35);
        const dist = (i === 0 ? 0 : sz.r * (0.36 + (i % 3) * 0.16));
        const px = sz.x + Math.cos(a) * dist;
        const py = sz.y + Math.sin(a) * dist * 0.72;
        const rad = sz.r * (i === 0 ? 1.12 : 0.74);
        ctx.globalAlpha = baseAlpha * (i === 0 ? 0.92 : 0.78);
        const spr = (bSmoke && i % 3 === 0) ? bSmoke : (i % 2 === 0 ? this.clouds.smokeDark : this.clouds.smokeMid);
        ctx.drawImage(spr, px - rad, py - rad, rad * 2, rad * 2);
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

      // Exact Blender War Hammer embedded upright at an angle on the ground!
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;
      ctx.translate(dh.x, dh.y - 16);
      ctx.rotate((dh.angle || -0.35) - Math.PI * 0.5);
      const hmImg = assets2d.getWeapon('vg_hammer');
      if (hmImg) {
        ctx.drawImage(hmImg, -28, -18, 56, 36);
      } else {
        ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(22, 0); ctx.stroke();
        ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(14, -14, 17, 28, 3); ctx.fill(); ctx.stroke();
      }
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
        const sc = p.kind === 'meteor' ? 1.85 : (p.kind === 'drake_meteor' ? 1.65 : 1.05);
        ctx.rotate(ang);
        ctx.scale(sc, sc);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.orange, -30, -30, 60, 60);
        const fmImg = assets2d.getVfx('fire_meteor');
        if (fmImg) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(fmImg, -40, -20, 56, 38);
        } else {
          ctx.fillStyle = '#ea580c';
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.kind === 'icebolt') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.cyan, -26, -26, 52, 52);
        const iceImg = assets2d.getVfx('ice_shards');
        ctx.globalCompositeOperation = 'source-over';
        if (iceImg) {
          ctx.rotate(ang);
          ctx.drawImage(iceImg, -22, -16, 44, 32);
        } else {
          ctx.rotate(time * 9 + p.x * 0.05);
          ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      } else if (p.kind === 'holy_beam') {
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.amber, -26, -20, 52, 40);
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.roundRect(-22, -6, 44, 12, 6); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.roundRect(-16, -3, 32, 6, 3); ctx.fill();
      } else if (p.kind === 'cleric_orb') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.violet, -24, -24, 48, 48);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 10 + p.x * 0.04);
        const potImg = assets2d.getVfx('potion_purple');
        if (potImg) {
          ctx.drawImage(potImg, -15, -18, 30, 36);
        } else {
          ctx.fillStyle = '#a855f7'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(0, 3, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      } else if (p.kind === 'hammer_q') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.amber, -32, -32, 64, 64);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 22 * Math.sign(p.vx || 1));
        const hmImg = assets2d.getWeapon('vg_hammer');
        if (hmImg) {
          ctx.drawImage(hmImg, -26, -16, 52, 32);
        } else {
          ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.roundRect(-14, -12, 28, 16, 3); ctx.fill(); ctx.stroke();
        }
      } else if (p.kind === 'spear_ult') {
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.crimson, -44, -24, 96, 48);
        ctx.globalCompositeOperation = 'source-over';
        const spImg = assets2d.getWeapon('vg_spear');
        if (spImg) {
          ctx.drawImage(spImg, -52, -16, 104, 32);
        } else {
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(36, 0); ctx.stroke();
        }
      } else if (p.kind === 'mark_arrow') {
        // Archer R (Xạ Tiễn) — Crimson-Gold Arrow + Blender Target Eye Icon!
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
        ctx.fillStyle = '#f43f5e'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(20, -9.5); ctx.lineTo(20, 9.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        const eyeImg = assets2d.getVfx(p.team === 'blue' ? 'mark_eye_blue' : 'mark_eye_red');
        if (eyeImg) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(eyeImg, -36, -15, 30, 30);
        }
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
        const shImg = assets2d.getWeapon(p.team === 'blue' ? 'as_shuriken_blue' : 'as_shuriken_red');
        const sz = p.kind === 'shuriken_ult' ? 28 : 22;
        if (shImg) {
          ctx.drawImage(shImg, -sz * 0.5, -sz * 0.5, sz, sz);
        } else {
          ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, sz * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      } else if (p.kind === 'katana_wave') {
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.pickGlow(p.color), -28, -28, 56, 56);
        const slImg = assets2d.getVfx(p.team === 'blue' ? 'slash_arc_cyan' : 'slash_arc_red');
        if (slImg) {
          ctx.drawImage(slImg, -26, -32, 56, 64);
        } else {
          ctx.strokeStyle = p.color || '#38bdf8'; ctx.lineWidth = 8; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(-10, 0, 22, -Math.PI * 0.38, Math.PI * 0.38); ctx.stroke();
        }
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

  // Thick, Blinding Multi-Layer Jagged Lightning Bolts (Mage Lightning Staff & Sấm Sét!)
  drawLightningArcs(ctx, time) {
    if (state.lightningArcs.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const arc of state.lightningArcs) {
      if (!arc.pts || arc.pts.length < 2) continue;
      const a = clamp(arc.life / arc.maxLife, 0, 1);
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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2.6, (arc.width || 9) * 0.36);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawReviveBeams(ctx) {
    const featherImg = assets2d.getVfx('holy_feather');
    for (const b of state.reviveBeams) {
      const a = clamp(b.life / b.maxLife, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * 0.72;
      const g = ctx.createLinearGradient(b.x - 46, 0, b.x + 46, 0);
      g.addColorStop(0, 'rgba(254,240,138,0)');
      g.addColorStop(0.5, 'rgba(254,240,138,0.95)');
      g.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = g;
      ctx.fillRect(b.x - 46, 0, 92, b.y + 10);
      if (featherImg) {
        for (let f = 0; f < 4; f++) {
          const fy = b.y - 30 - ((1 - a) * 180 + f * 52);
          const fx = b.x + Math.sin(a * 9 + f * 1.9) * 32;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(Math.sin(a * 6 + f) * 0.6);
          ctx.globalAlpha = a * 0.85;
          ctx.drawImage(featherImg, -14, -9, 28, 18);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  drawShockwaves(ctx) {
    const ringImg = assets2d.getVfx('shockwave_ring');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of state.shockwaves) {
      const a = clamp(s.life / s.maxLife, 0, 1);
      ctx.globalAlpha = a * 0.82;
      if (ringImg && !s.flat && s.r > 12) {
        ctx.drawImage(ringImg, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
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
