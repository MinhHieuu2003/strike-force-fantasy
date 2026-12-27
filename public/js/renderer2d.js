// v8 HiDPI 2D Painted Map, Living Atmosphere & Additive Combat VFX Renderer
// - Renders exact 1:1 high-res painted SFH maps from public/assets/maps/*.jpg onto 2400x1350 world space
// - Pre-baked radial glow sprites (ZERO shadowBlur lag, locked 60/144 FPS!)
// - Living environmental overlays: flickering torches/lanterns, fireflies, sunbeams, abyss mist, glowing lava & rising embers
// - Rich 2D combat VFX: blazing fireballs w/ flame tails, spinning ice crystal orbs, blizzard clouds & snow,
//   dark thunder clouds & thick jagged lightning, purple potion bottles w/ AoE splash, spinning thrown hammer & ground hammer pickup!

import { WORLD_W, WORLD_H, INK } from './constants.js';
import { getMap, getPlatformYAt, getRideDragonState } from './maps.js';
import { state } from './state.js';
import { clamp } from './physics.js';
import { perf } from './perf.js';
import { preloadVfxAssets, getVfx } from './assets2d.js';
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
    this.bakedMaps = new Map(); // Fallback preview bitmaps
    this.bgImages = new Map();
    this.bakedBgs = new Map();
    this.tileImages = new Map();  // mapId -> [img0, img1, img2]
    this.bakedTiles = new Map();  // mapId -> [bmp0, bmp1, bmp2]
    this.activeMapId = 'village';
    preloadVfxAssets();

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

    // Deterministic ambient particle seeds scaled evenly across 4800 x 1350 (zero per-frame allocations!)
    this.ambientSeeds = Array.from({ length: 76 }, (_, i) => ({
      x: ((i * 257 + 73) % WORLD_W),
      y: ((i * 131 + 91) % WORLD_H),
      phase: i * 0.77,
      spd: 0.45 + (i % 5) * 0.16,
      sz: 2.2 + (i % 4) * 1.1,
    }));

    // Preload all 6 high-resolution 4800x1350 parallax backdrops & 3-strip foreground tiles!
    ['village', 'liurnia', 'erdtree', 'altus', 'mountaintop', 'farum'].forEach(id => this.preloadMapImage(id));
  }

  preloadMapImage(id) {
    if (this.mapImages.has(id)) return;
    const map = getMap(id);

    // 1. Preview fallback image
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(img).then(bmp => this.bakedMaps.set(id, bmp)).catch(() => {});
      }
    };
    img.src = map.img;
    this.mapImages.set(id, img);

    // 2. Panoramic Scenic Parallax Backdrop (bg.jpg)
    if (map.bgImg) {
      const bg = new Image();
      bg.decoding = 'async';
      bg.onload = () => {
        if (typeof createImageBitmap === 'function') {
          createImageBitmap(bg).then(bmp => this.bakedBgs.set(id, bmp)).catch(() => {});
        }
      };
      bg.src = map.bgImg;
      this.bgImages.set(id, bg);
    }

    // 3. 3 GPU-Safe 1600x1350 Transparent Foreground Strips (tile_0..tile_2.png)
    if (map.tiles && map.tiles.length > 0) {
      const arr = new Array(map.tiles.length).fill(null);
      const bmpArr = new Array(map.tiles.length).fill(null);
      this.tileImages.set(id, arr);
      this.bakedTiles.set(id, bmpArr);
      map.tiles.forEach((url, idx) => {
        const ti = new Image();
        ti.decoding = 'async';
        ti.onload = () => {
          arr[idx] = ti;
          if (typeof createImageBitmap === 'function') {
            createImageBitmap(ti).then(bmp => { bmpArr[idx] = bmp; }).catch(() => {});
          }
        };
        ti.src = url;
      });
    }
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

  // Smooth exponential camera follow + crisp SFH scale + Archer Vô Hình & Crouch Extended Forward Sightline!
  updateCamera(dt) {
    const { myHero, mouse, VW, VH } = state;
    // Scale relative to classic 2400x1350 framing so heroes stay crisp & readable on the double-length 4800x1350 arena!
    const baseScale = Math.max(VH / WORLD_H, VW / 2400);
    const isArcherInvis = myHero && myHero.cls === 'archer' && myHero.stealthMode === 'invisible';
    const isArcherCrouchStealth = myHero && myHero.cls === 'archer' && (myHero.stealthMode !== 'none' || (myHero.crouching && myHero.crouchStillTimer > 0.35));
    const targetZoom = baseScale * (isArcherInvis ? 0.96 : (isArcherCrouchStealth ? 1.04 : 1.18));
    const damp = 1 - Math.exp(-6.5 * dt);
    this.zoom += (targetZoom - this.zoom) * damp;

    if (myHero) {
      const lookOffX = ((mouse.sx / Math.max(1, VW)) - 0.5) * (isArcherCrouchStealth ? 290 : 210);
      const lookOffY = ((mouse.sy / Math.max(1, VH)) - 0.5) * 115;
      // Extended forward sniper sightline ahead of Archer when Vô Hình / Crouched!
      const archerForwardPan = isArcherInvis
        ? Math.cos(myHero.aimAngle) * 350
        : (isArcherCrouchStealth ? Math.cos(myHero.aimAngle) * 210 : 0);
      const tx = myHero.x + lookOffX + archerForwardPan;
      const ty = myHero.y - 52 + lookOffY;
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
    // =========================================================================
    // LAYER 0: SCENIC PARALLAX PANORAMIC BACKDROP (Glides smoothly behind 4800px world!)
    // =========================================================================
    const bgBmp = this.bakedBgs.get(map.id);
    const bgImg = bgBmp || this.bgImages.get(map.id);
    const bgW = bgBmp ? bgBmp.width : (bgImg && bgImg.complete ? bgImg.naturalWidth : 0);
    const bgH = bgBmp ? bgBmp.height : (bgImg && bgImg.complete ? bgImg.naturalHeight : 0);
    if (bgImg && bgW > 0 && bgH > 0) {
      // Scale backdrop so its height comfortably covers screen + gentle vertical parallax while panning horizontally!
      const drawH = Math.max(VH * 1.06, (VH / WORLD_H) * WORLD_H * 1.05);
      const drawW = Math.max(VW * 1.38, drawH * (bgW / bgH));
      const panFracX = clamp(this.camX / WORLD_W, 0, 1);
      const panFracY = clamp(this.camY / WORLD_H, 0, 1);
      const bx = -(drawW - VW) * panFracX + shakeX * 0.25;
      const by = -(drawH - VH) * panFracY + shakeY * 0.25;
      ctx.drawImage(bgImg, bx, by, drawW, drawH);
    }

    ctx.translate(VW * 0.5 + shakeX, VH * 0.5 + shakeY);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    // Compute exact world-space visible frustum for frustum-culled 3-tile blit & entity culling!
    const halfVisW = (VW * 0.5) / this.zoom + 36;
    const halfVisH = (VH * 0.5) / this.zoom + 36;
    this._vMinX = Math.max(0, this.camX - halfVisW);
    this._vMaxX = Math.min(WORLD_W, this.camX + halfVisW);
    this._vMinY = Math.max(0, this.camY - halfVisH);
    this._vMaxY = Math.min(WORLD_H, this.camY + halfVisH);

    // =========================================================================
    // LAYER 1: FRUSTUM-CULLED 3-TILE BLENDER FOREGROUND (3 x 1600x1350 RGBA -> 4800x1350 1:1!)
    // =========================================================================
    const tileBmps = this.bakedTiles.get(map.id);
    const tileImgs = this.tileImages.get(map.id);
    let drewAnyTile = false;
    if (tileImgs && tileImgs.length > 0) {
      const stripW = WORLD_W / tileImgs.length; // 1600px exact!
      for (let k = 0; k < tileImgs.length; k++) {
        const tx0 = k * stripW;
        const tx1 = tx0 + stripW;
        if (tx1 < this._vMinX || tx0 > this._vMaxX) continue; // Frustum culled!
        const src = (tileBmps && tileBmps[k]) || tileImgs[k];
        if (!src) continue;
        const sw = src.width || src.naturalWidth || 0;
        const sh = src.height || src.naturalHeight || 0;
        if (sw > 0 && sh > 0) {
          ctx.drawImage(src, tx0, 0, stripW, WORLD_H);
          drewAnyTile = true;
        }
      }
    }
    if (!drewAnyTile) {
      const bmp = this.bakedMaps.get(map.id);
      const img = bmp || this.mapImages.get(map.id);
      const imgW = bmp ? bmp.width : (img && img.complete ? img.naturalWidth : 0);
      const imgH = bmp ? bmp.height : (img && img.complete ? img.naturalHeight : 0);
      if (img && imgW > 0 && imgH > 0) {
        ctx.drawImage(img, 0, 0, WORLD_W, WORLD_H);
      }
    }

    // Wind Updraft Columns, Rideable Sky Dragons & Interactive Props!
    this.drawWindCurrents(ctx, map, time);
    this.drawRideDragons(ctx, map, time);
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

    // Optional F3 1:1 Hitbox Verification Overlay
    if (state.showHitboxDebug) this.drawHitboxDebug(ctx, map, time);

    ctx.restore();
  }

  // Animated Swirling Wind Updraft Columns (Natural non-ladder vertical traversal!)
  drawWindCurrents(ctx, map, time) {
    if (!map.windCurrents || map.windCurrents.length === 0) return;
    const windTex = getVfx('wind_stream');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const wc of map.windCurrents) {
      const h = wc.botY - wc.topY;
      if (!this.isInView(wc.x, wc.topY + h * 0.5, Math.max(wc.w, h * 0.55) + 40)) continue;
      const col = wc.color || '#5eead4';

      // Soft translucent vertical breeze column
      ctx.save();
      ctx.beginPath();
      ctx.rect(wc.x - wc.w * 0.55, wc.topY - 12, wc.w * 1.1, h + 24);
      ctx.clip();

      if (windTex) {
        const segH = 260;
        const scroll = (time * 320) % segH;
        ctx.globalAlpha = 0.56;
        for (let y = wc.botY - scroll + segH; y > wc.topY - segH; y -= segH) {
          ctx.drawImage(windTex, wc.x - wc.w * 0.55, y - segH, wc.w * 1.1, segH);
        }
      }
      // Rising directional wind chevrons & sparkling updraft motes
      for (let k = 0; k < 5; k++) {
        const prog = ((time * 0.72 + k * 0.2) % 1.0);
        const yy = wc.botY - prog * h;
        const a = Math.sin(prog * Math.PI) * 0.75;
        ctx.globalAlpha = a;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wc.x - wc.w * 0.28, yy + 10);
        ctx.lineTo(wc.x, yy - 3);
        ctx.lineTo(wc.x + wc.w * 0.28, yy + 10);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Animated 4-Frame Flapping Rideable Wind Dragon (the blue) on Đảo Thiên Không!
  drawRideDragons(ctx, map, time) {
    if (!map.rideDragons || map.rideDragons.length === 0) return;
    const frameIdx = Math.floor(time * 6.5) % 4;
    const drgTex = getVfx(`sky_dragon_${frameIdx}`) || getVfx('sky_dragon_0');

    for (const drg of map.rideDragons) {
      const ds = getRideDragonState(drg, time);
      if (!this.isInView(ds.x, ds.y, 240)) continue;

      ctx.save();
      ctx.translate(ds.x, ds.topY);

      // Luminous ice-cyan wind slipstream aura beneath & around the blue Wind Dragon
      if (this.glows?.cyan) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 + 0.06 * Math.sin(time * 7 + (drg.phase || 0));
        ctx.drawImage(this.glows.cyan, -145, -52, 290, 124);
        ctx.restore();
      }

      // Draw crisp 4-frame Wind Dragon (the blue) aligned so dorsal spine (Y=172/320 = 53.75%) = y = 0 (exact ds.topY!)
      ctx.save();
      ctx.scale(ds.facing, 1);
      if (drgTex) {
        const drawW = 336;
        const drawH = 168;
        ctx.drawImage(drgTex, -drawW * 0.5, -drawH * 0.5375, drawW, drawH);
      } else {
        // Fallback crisp inked royal-blue silhouette while loading
        ctx.fillStyle = '#1358d8'; ctx.strokeStyle = '#060e24'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.roundRect(-ds.halfW, 0, ds.halfW * 2, 26, 8); ctx.fill(); ctx.stroke();
      }

      // Animated ice-blue wind slipstream wisps trailing off back & wingtips
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      for (let w = 0; w < 3; w++) {
        const prog = ((time * 1.9 + w * 0.33 + (drg.phase || 0)) % 1.0);
        const wx = 30 - prog * 155;
        const wy = -6 + w * 11 + Math.sin(time * 10 + w) * 2.5;
        ctx.globalAlpha = (1 - prog) * 0.65;
        ctx.beginPath();
        ctx.moveTo(wx + 24, wy);
        ctx.quadraticCurveTo(wx + 6, wy - 2.5, wx - 16, wy + 1);
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();
    }
  }

  // F3 Live 1:1 Hitbox Inspection Overlay (platforms, roofs, walls, covers, ladders, wind currents, sky dragons, lava!)
  drawHitboxDebug(ctx, map, time) {
    ctx.save();
    // Platforms & roofs
    for (const p of map.platforms) {
      ctx.strokeStyle = p.roof ? '#fde047' : (p.oneWay ? '#38bdf8' : '#22c55e');
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2); ctx.stroke();
    }
    // Walls & covers
    if (map.walls) {
      ctx.strokeStyle = '#ef4444'; ctx.fillStyle = 'rgba(239,68,68,0.22)'; ctx.lineWidth = 2.5;
      map.walls.forEach(w => { ctx.fillRect(w.x, w.y, w.w, w.h); ctx.strokeRect(w.x, w.y, w.w, w.h); });
    }
    if (map.covers) {
      ctx.strokeStyle = '#fb923c'; ctx.fillStyle = 'rgba(251,146,60,0.20)'; ctx.lineWidth = 2;
      map.covers.forEach(c => { ctx.fillRect(c.x, c.y, c.w, c.h); ctx.strokeRect(c.x, c.y, c.w, c.h); });
    }
    if (map.windCurrents) {
      ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      map.windCurrents.forEach(wc => ctx.strokeRect(wc.x - wc.w * 0.5, wc.topY, wc.w, wc.botY - wc.topY));
      ctx.setLineDash([]);
    }
    if (map.rideDragons) {
      ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 4;
      map.rideDragons.forEach(d => {
        const ds = getRideDragonState(d, time);
        ctx.beginPath(); ctx.moveTo(ds.x - ds.halfW, ds.topY); ctx.lineTo(ds.x + ds.halfW, ds.topY); ctx.stroke();
      });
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

      const flyCount = Math.round(32 * ambScale);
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
      if (!this._biomeGrads.erdtreeRay) {
        const rg = ctx.createLinearGradient(1200, 120, 1200, 1180);
        rg.addColorStop(0, '#fef9c3');
        rg.addColorStop(1, 'rgba(254,249,195,0)');
        this._biomeGrads.erdtreeRay = rg;
      }
      ctx.fillStyle = this._biomeGrads.erdtreeRay;
      ctx.globalAlpha = 0.065 + Math.sin(time * 1.4) * 0.025;
      const stepR = perf.isSmooth() ? 2 : 1;
      for (let r = -3; r <= 3; r += stepR) {
        const rx = 1200 + r * 140;
        ctx.beginPath();
        ctx.moveTo(1160 + r * 32, 120);
        ctx.lineTo(1240 + r * 32, 120);
        ctx.lineTo(rx + r * 220 + 90, 1180);
        ctx.lineTo(rx + r * 220 - 50, 1180);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      const leafCount = Math.round(34 * ambScale);
      for (let i = 0; i < leafCount; i++) {
        const s = this.ambientSeeds[i];
        const lx = (s.x + time * 24 * s.spd + Math.sin(time * 1.8 + s.phase) * 32) % WORLD_W;
        const ly = (s.y + time * 42 * s.spd) % (WORLD_H - 90);
        if (!this.isInView(lx, ly, 16)) continue;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(time * 2.2 + s.phase);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fbbf24';
        ctx.globalAlpha = 0.82;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.2, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (map.id === 'altus' && ((map.lavaPits && map.lavaPits.length > 0) || map.lavaPit)) {
      const pits = (map.lavaPits && map.lavaPits.length > 0) ? map.lavaPits : [map.lavaPit];
      const pulse = 0.72 + Math.sin(time * 4.2) * 0.22;
      if (!this._biomeGrads.altusLava) {
        const lg = ctx.createLinearGradient(0, 1350, 0, 1080);
        lg.addColorStop(0, 'rgba(251, 146, 60, 0.52)');
        lg.addColorStop(0.45, 'rgba(234, 88, 12, 0.24)');
        lg.addColorStop(1, 'rgba(234, 88, 12, 0)');
        this._biomeGrads.altusLava = lg;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const lp of pits) {
        const { x1, x2 } = lp;
        if (this._vMaxX < x1 - 50 || this._vMinX > x2 + 50 || this._vMaxY < 950) continue;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = this._biomeGrads.altusLava;
        ctx.fillRect(x1 - 40, 1080, (x2 - x1) + 80, 270);

        const emberCount = Math.round(24 * ambScale);
        for (let i = 0; i < emberCount; i++) {
          const s = this.ambientSeeds[i];
          const prog = ((time * (0.28 + s.spd * 0.2) + s.phase) % 1.0);
          const ex = x1 + 20 + ((s.x * 0.67) % Math.max(40, x2 - x1 - 40)) + Math.sin(time * 3 + s.phase) * 24;
          const ey = 1335 - prog * 350;
          if (!this.isInView(ex, ey, 20)) continue;
          const a = Math.sin(prog * Math.PI);
          ctx.globalAlpha = a * 0.9;
          ctx.drawImage(this.glows.orange, ex - 10, ey - 10, 20, 20);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(ex, ey, 2.4 * a + 0.8, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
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

      // Exact Inked Steel-and-Gold War Hammer embedded upright at an angle on the ground!
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;
      ctx.translate(dh.x, dh.y - 12);
      ctx.rotate(dh.angle || -0.35);
      // Shaft
      ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -24); ctx.stroke();
      ctx.strokeStyle = '#6b3e1f'; ctx.lineWidth = 3.8;
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -24); ctx.stroke();
      // Massive hammer head
      ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-14, -30, 28, 17, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f5b324';
      ctx.fillRect(-3, -30, 6, 17); ctx.strokeRect(-3, -30, 6, 17);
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
        // v8 VANGUARD THROWN SPINNING WAR HAMMER!
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.amber, -32, -32, 64, 64);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 22 * Math.sign(p.vx || 1));
        ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -18); ctx.stroke();
        ctx.strokeStyle = '#6b3e1f'; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -18); ctx.stroke();
        ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(-14, -25, 28, 16, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f5b324';
        ctx.fillRect(-3, -25, 6, 16); ctx.strokeRect(-3, -25, 6, 16);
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
    for (const s of state.shockwaves) {
      const a = clamp(s.life / s.maxLife, 0, 1);
      ctx.globalAlpha = a * 0.82;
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
