// v8 HiDPI 2D Painted Map, Living Atmosphere & Additive Combat VFX Renderer
// - Renders exact 1:1 high-res painted SFH maps from public/assets/maps/*.jpg onto 2400x1350 world space
// - Pre-baked radial glow sprites (ZERO shadowBlur lag, locked 60/144 FPS!)
// - Living environmental overlays: flickering torches/lanterns, fireflies, sunbeams, abyss mist, glowing lava & rising embers
// - Rich 2D combat VFX: blazing fireballs w/ flame tails, spinning ice crystal orbs, blizzard clouds & snow,
//   dark thunder clouds & thick jagged lightning, purple potion bottles w/ AoE splash, spinning thrown hammer & ground hammer pickup!

import { WORLD_W, WORLD_H, INK } from './constants.js';
import { getMap, getPlatformYAt } from './maps.js';
import { state } from './state.js';
import { clamp } from './physics.js';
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
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.mapImages = new Map();
    this.activeMapId = 'village';

    // Camera state (world coordinates & smooth zoom)
    this.camX = WORLD_W * 0.5;
    this.camY = WORLD_H * 0.55;
    this.zoom = 1.0;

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

    // Preload all 4 high-resolution SFH map artworks immediately!
    ['village', 'liurnia', 'erdtree', 'altus'].forEach(id => this.preloadMapImage(id));
  }

  preloadMapImage(id) {
    if (this.mapImages.has(id)) return;
    const map = getMap(id);
    const img = new Image();
    img.src = map.img;
    this.mapImages.set(id, img);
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
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  // Smooth exponential camera follow + gentle SFH zoom + Archer Vô Hình wide FOV!
  updateCamera(dt) {
    const { myHero, mouse, VW, VH } = state;
    const coverScale = Math.max(VW / WORLD_W, VH / WORLD_H);
    const isArcherStealth = myHero && myHero.cls === 'archer' && myHero.stealthMode !== 'none';
    // Normal zoom shows ~72% of arena width for crisp character scale; Archer stealth zooms out to full wide view!
    const targetZoom = coverScale * (isArcherStealth ? 1.02 : 1.24);
    const damp = 1 - Math.exp(-6.5 * dt);
    this.zoom += (targetZoom - this.zoom) * damp;

    if (myHero) {
      const lookOffX = ((mouse.sx / Math.max(1, VW)) - 0.5) * 210;
      const lookOffY = ((mouse.sy / Math.max(1, VH)) - 0.5) * 115;
      const tx = myHero.x + lookOffX;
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
    ctx.translate(VW * 0.5 + shakeX, VH * 0.5 + shakeY);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    // =========================================================================
    // LAYER 1: HIGH-RES HAND-INKED PAINTED MAP ARTWORK (Exact 2400x1350 1:1!)
    // =========================================================================
    const img = this.mapImages.get(map.id);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, 0, 0, WORLD_W, WORLD_H);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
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
    // LAYER 4: 2D INK CEL-SHADED HEROES & SUMMONS (Y-sorted cleanly!)
    // =========================================================================
    const drawables = [
      ...state.heroes.map(h => ({ y: h.y, kind: 'hero', obj: h })),
      ...(state.summons || []).map(s => ({ y: s.y, kind: 'summon', obj: s })),
    ].sort((a, b) => a.y - b.y);
    for (const d of drawables) {
      if (d.kind === 'hero') drawHero2D(ctx, d.obj, time, this.glows);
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
    // 1. Flickering Braziers & Lantern Halos pinned 1:1 to painting lights!
    if (map.lights) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < map.lights.length; i++) {
        const l = map.lights[i];
        const flick = 0.86 + 0.14 * Math.sin(time * 9.5 + i * 2.1) + 0.08 * Math.cos(time * 16.3 + i);
        const rad = l.r * flick;
        const spr = this.pickGlow(l.color);
        ctx.globalAlpha = l.kind === 'brazier' ? 0.65 : 0.48;
        ctx.drawImage(spr, l.x - rad, l.y - rad, rad * 2, rad * 2);

        if (l.kind === 'brazier') {
          // Animated live flame tongue licking upward from brazier bowl!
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

    // 2. Biome-Specific Living Effects!
    if (map.id === 'village') {
      // Soft diagonal tropical sunbeams + drifting fireflies!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.07 + Math.sin(time * 0.8) * 0.025;
      const sunGrad = ctx.createLinearGradient(750, 0, 1450, 820);
      sunGrad.addColorStop(0, '#fef9c3');
      sunGrad.addColorStop(1, 'rgba(254,249,195,0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.moveTo(640, 0); ctx.lineTo(1060, 0); ctx.lineTo(1560, 820); ctx.lineTo(1080, 820);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 34; i++) {
        const s = this.ambientSeeds[i];
        const fx = (s.x + Math.sin(time * s.spd + s.phase) * 48 + WORLD_W) % WORLD_W;
        const fy = 260 + ((s.y * 0.7 + Math.cos(time * s.spd * 0.9 + s.phase) * 35) % 950);
        const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.4 + s.phase));
        ctx.globalAlpha = pulse * 0.75;
        ctx.drawImage(this.glows.amber, fx - 12, fy - 12, 24, 24);
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath(); ctx.arc(fx, fy, s.sz * 0.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (map.id === 'liurnia') {
      // Swirling Twilight Abyss Fog Bands rolling along the deadly bottom chasm!
      ctx.save();
      for (let b = 0; b < 3; b++) {
        const scroll = ((time * (28 + b * 14) + b * 420) % WORLD_W);
        const yBase = 1235 + b * 35;
        const g = ctx.createLinearGradient(0, yBase - 85, 0, WORLD_H);
        g.addColorStop(0, 'rgba(147, 197, 253, 0)');
        g.addColorStop(0.55, `rgba(147, 197, 253, ${0.14 + b * 0.04})`);
        g.addColorStop(1, 'rgba(30, 41, 78, 0.42)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, WORLD_H);
        for (let x = 0; x <= WORLD_W; x += 120) {
          const wave = Math.sin((x + scroll) * 0.008 + b) * 18;
          ctx.lineTo(x, yBase + wave);
        }
        ctx.lineTo(WORLD_W, WORLD_H);
        ctx.closePath();
        ctx.fill();
      }
      // Faint drifting cyan academy dust motes
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) {
        const s = this.ambientSeeds[i];
        const mx = (s.x + time * 16 * s.spd) % WORLD_W;
        const my = 320 + ((s.y + Math.sin(time + s.phase) * 24) % 860);
        ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(time * 2 + s.phase));
        ctx.fillStyle = '#93c5fd';
        ctx.beginPath(); ctx.arc(mx, my, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (map.id === 'erdtree') {
      // Shimmering Golden God-Rays + Drifting Golden Erdtree Petals!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rayPulse = 0.065 + Math.sin(time * 1.4) * 0.025;
      for (let r = -3; r <= 3; r++) {
        ctx.globalAlpha = rayPulse;
        const rx = 1200 + r * 140;
        const rg = ctx.createLinearGradient(1200, 120, rx + r * 180, 1180);
        rg.addColorStop(0, '#fef9c3');
        rg.addColorStop(1, 'rgba(254,249,195,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(1160 + r * 32, 120);
        ctx.lineTo(1240 + r * 32, 120);
        ctx.lineTo(rx + r * 220 + 90, 1180);
        ctx.lineTo(rx + r * 220 - 50, 1180);
        ctx.closePath();
        ctx.fill();
      }
      // Drifting golden leaves
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 36; i++) {
        const s = this.ambientSeeds[i];
        const lx = (s.x + time * 24 * s.spd + Math.sin(time * 1.8 + s.phase) * 32) % WORLD_W;
        const ly = (s.y + time * 42 * s.spd) % (WORLD_H - 90);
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
    } else if (map.id === 'altus' && map.lavaPit) {
      // Pulsing Molten Magma Up-Glow + Rising Volcanic Ember Sparks over Lava Caldera!
      const { x1, x2 } = map.lavaPit;
      const cx = (x1 + x2) * 0.5;
      const pulse = 0.24 + Math.sin(time * 4.2) * 0.08;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lavaGrad = ctx.createLinearGradient(cx, 1350, cx, 1080);
      lavaGrad.addColorStop(0, `rgba(251, 146, 60, ${pulse + 0.18})`);
      lavaGrad.addColorStop(0.45, `rgba(234, 88, 12, ${pulse * 0.7})`);
      lavaGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(x1 - 40, 1080, (x2 - x1) + 80, 270);

      // Rising glowing embers from molten caldera!
      for (let i = 0; i < 32; i++) {
        const s = this.ambientSeeds[i];
        const prog = ((time * (0.28 + s.spd * 0.2) + s.phase) % 1.0);
        const ex = x1 + 20 + ((s.x * 0.67) % (x2 - x1 - 40)) + Math.sin(time * 3 + s.phase) * 26;
        const ey = 1335 - prog * 360;
        const a = Math.sin(prog * Math.PI);
        ctx.globalAlpha = a * 0.9;
        ctx.drawImage(this.glows.orange, ex - 10, ey - 10, 20, 20);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(ex, ey, 2.4 * a + 0.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  // v10 Cleric Q (220px): Radiant Holy Sanctuary projecting glowing golden-emerald light onto ALL nearby floors, ramps & roofs!
  drawHealCircles(ctx, time) {
    const map = getMap(this.activeMapId);
    for (const c of state.healCircles) {
      const fade = Math.min(1, c.life * 1.4);
      const pulse = 0.94 + Math.sin(time * 6) * 0.06;
      const rad = c.r * pulse;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 1. Soft radiant holy sanctuary dome atmosphere
      const dome = ctx.createRadialGradient(c.x, c.y - 10, 14, c.x, c.y - 10, rad);
      dome.addColorStop(0, `rgba(254, 240, 138, ${0.24 * fade})`);
      dome.addColorStop(0.55, `rgba(52, 211, 153, ${0.18 * fade})`);
      dome.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = dome;
      ctx.beginPath(); ctx.arc(c.x, c.y - 10, rad, 0, Math.PI * 2); ctx.fill();

      // Subtle outer golden perimeter ring
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.42 * fade})`;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(c.x, c.y - 10, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      // 2. PROJECT LUMINOUS HOLY SHEEN DIRECTLY ONTO EVERY PLATFORM, RAMP & ROOF SURFACE INSIDE 220px!
      const drawSurfaceGlow = (x1, y1, x2, y2) => {
        const dx = x2 - x1, dy = y2 - y1;
        const segLen = Math.hypot(dx, dy);
        if (segLen < 2) return;
        const steps = Math.max(4, Math.ceil(segLen / 18));
        let inSeg = false;
        let sx = 0, sy = 0, ex = 0, ey = 0;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const px = x1 + dx * t, py = y1 + dy * t;
          const inside = Math.hypot(px - c.x, py - (c.y - 10)) <= rad;
          if (inside) {
            if (!inSeg) { inSeg = true; sx = px; sy = py; }
            ex = px; ey = py;
          } else if (inSeg) {
            break;
          }
        }
        if (!inSeg || Math.hypot(ex - sx, ey - sy) < 4) return;
        ctx.lineCap = 'round';
        // Wide emerald-gold surface bloom
        ctx.strokeStyle = `rgba(52, 211, 153, ${0.58 * fade})`;
        ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        // Crisp golden surface light band glued onto terrain/roof!
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.90 * fade})`;
        ctx.lineWidth = 6.5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        // Specular white glossy highlight line!
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.88 * fade})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(sx, sy - 1); ctx.lineTo(ex, ey - 1); ctx.stroke();
      };

      for (const p of map.platforms) {
        if (p.x2 < c.x - rad || p.x1 > c.x + rad) continue;
        drawSurfaceGlow(p.x1, p.y1, p.x2, p.y2);
      }
      if (!map.hasBottomVoid && Math.abs(map.groundY - (c.y - 10)) <= rad) {
        const halfChord = Math.sqrt(Math.max(0, rad * rad - Math.pow(map.groundY - (c.y - 10), 2)));
        const gx1 = Math.max(map.bounds ? map.bounds.minX : 40, c.x - halfChord);
        const gx2 = Math.min(map.bounds ? map.bounds.maxX : WORLD_W - 40, c.x + halfChord);
        if (map.lavaPit) {
          if (gx1 < map.lavaPit.x1) drawSurfaceGlow(gx1, map.groundY, Math.min(gx2, map.lavaPit.x1), map.groundY);
          if (gx2 > map.lavaPit.x2) drawSurfaceGlow(Math.max(gx1, map.lavaPit.x2), map.groundY, gx2, map.groundY);
        } else {
          drawSurfaceGlow(gx1, map.groundY, gx2, map.groundY);
        }
      }

      // 3. Rising golden holy sparkles inside sanctuary!
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + time * 0.7;
        const dist = (0.28 + ((k * 37) % 60) / 100) * rad;
        const sx = c.x + Math.cos(ang) * dist;
        const sy = (c.y - 10) + Math.sin(ang) * dist * 0.55 - ((time * 38 + k * 17) % 44);
        ctx.fillStyle = k % 2 === 0 ? '#fef08a' : '#6ee7b7';
        ctx.globalAlpha = 0.75 * fade;
        ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, Math.PI * 2); ctx.fill();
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

  // Thunderstorm: Towering Realistic Dark Supercell Thunderhead w/ Internal Sheet-Lightning Flash & Micro-Arcs!
  drawThunderstorms(ctx, time) {
    if (state.thunderStrikes.length === 0) return;
    let sumX = 0, minCloudY = 9999, anyFlash = false, flashX = 0;
    for (const ts of state.thunderStrikes) {
      sumX += ts.x;
      minCloudY = Math.min(minCloudY, ts.cloudY || 180);
      if (ts.struck && ts.flashLife > 0.06) { anyFlash = true; flashX = ts.x; }
    }
    const avgX = sumX / state.thunderStrikes.length;
    const map = getMap(this.activeMapId);
    const spanW = 560;

    ctx.save();
    // Subtle dark atmospheric rain-shadow under thunderhead + telegraph warning beams
    const shadowG = ctx.createLinearGradient(avgX, minCloudY, avgX, map.groundY);
    shadowG.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    shadowG.addColorStop(0.5, 'rgba(30, 27, 75, 0.10)');
    shadowG.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = shadowG;
    ctx.fillRect(avgX - spanW * 0.48, minCloudY, spanW * 0.96, map.groundY - minCloudY);

    for (const ts of state.thunderStrikes) {
      if (!ts.struck) {
        const prog = 1 - clamp(ts.delay / 0.35, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const wg = ctx.createLinearGradient(ts.x - 20, 0, ts.x + 20, 0);
        wg.addColorStop(0, 'rgba(192,132,252,0)');
        wg.addColorStop(0.5, `rgba(216,180,254,${0.16 + prog * 0.28})`);
        wg.addColorStop(1, 'rgba(192,132,252,0)');
        ctx.fillStyle = wg;
        ctx.fillRect(ts.x - 20, ts.cloudY || 180, 40, map.groundY - (ts.cloudY || 180));
        ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(ts.x, map.groundY - 4, 40 * (1 - prog * 0.4), 10, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // VOLUMETRIC DARK SUPERCELL THUNDERHEAD (3 realistic rolling passes!)
    // Pass 1: Towering outer indigo-slate anvil cloud crown
    for (let i = 0; i < 11; i++) {
      const frac = (i / 10) - 0.5;
      const arch = 1 - Math.abs(frac) * 1.2;
      const drift = Math.sin(time * 0.8 + i * 1.5) * 14;
      const px = avgX + frac * spanW + drift;
      const py = minCloudY - 34 - arch * 42;
      const w = 138 + arch * 85;
      const h = 84 + arch * 52;
      ctx.globalAlpha = 0.82 + arch * 0.14;
      ctx.drawImage(this.clouds.stormTop, px - w * 0.5, py - h * 0.5, w, h);
    }
    // Pass 2: Heavy dark brooding storm belly!
    for (let i = 0; i < 14; i++) {
      const frac = (i / 13) - 0.5;
      const arch = 1 - Math.abs(frac) * 1.15;
      const drift = Math.cos(time * 1.1 + i * 1.8) * 16;
      const px = avgX + frac * (spanW * 0.98) + drift;
      const py = minCloudY + 4 - arch * 18 + (i % 2) * 12;
      const w = 148 + arch * 78;
      const h = 82 + arch * 38;
      ctx.globalAlpha = 0.90 + arch * 0.08;
      ctx.drawImage(this.clouds.stormDark, px - w * 0.5, py - h * 0.5, w, h);
    }

    // Pass 3: Dynamic Internal Sheet-Lightning Illumination + Intra-Cloud Electric Arcs!
    ctx.globalCompositeOperation = 'lighter';
    const ambientFlicker = 0.25 + 0.22 * Math.abs(Math.sin(time * 13)) + (anyFlash ? 0.55 : 0);
    const illumX = anyFlash ? flashX : avgX + Math.sin(time * 4) * 90;
    ctx.globalAlpha = clamp(ambientFlicker, 0.18, 0.95);
    ctx.drawImage(this.clouds.stormFlash, illumX - 140, minCloudY - 58, 280, 124);
    ctx.drawImage(this.glows.violet, illumX - 170, minCloudY - 68, 340, 145);

    // Subtle crackling horizontal spider-lightning dancing inside the thundercloud belly!
    if (anyFlash || Math.sin(time * 19) > 0.55) {
      ctx.strokeStyle = anyFlash ? '#ffffff' : '#d8b4fe';
      ctx.lineWidth = anyFlash ? 2.8 : 1.6;
      ctx.globalAlpha = anyFlash ? 0.9 : 0.55;
      ctx.beginPath();
      const bx0 = illumX - 95;
      ctx.moveTo(bx0, minCloudY - 8);
      for (let s = 1; s <= 6; s++) {
        ctx.lineTo(bx0 + s * 32, minCloudY - 8 + Math.sin(s * 9.3 + Math.floor(time * 30)) * 14);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rich 2D Projectiles (Fireball w/ flame tail, Crystal Ice Orb, Golden Holy Beam, Purple Potion Flask, Spinning Hammer, Oversized R Arrows!)
  drawProjectiles(ctx, time) {
    for (const p of state.projectiles) {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(p.x, p.y);

      if (p.kind === 'fireball' || p.kind === 'meteor') {
        const sc = p.kind === 'meteor' ? 1.85 : 1.05;
        ctx.rotate(ang);
        ctx.scale(sc, sc);
        // Blazing additive aura
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.orange, -30, -30, 60, 60);
        // Waving fiery outer & inner flame tail cones!
        const tailLen = 36 + Math.sin(time * 32 + p.x) * 8;
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(4, -10); ctx.quadraticCurveTo(-tailLen * 0.5, -13, -tailLen, 0);
        ctx.quadraticCurveTo(-tailLen * 0.5, 13, 4, 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(4, -6); ctx.quadraticCurveTo(-tailLen * 0.35, -7, -tailLen * 0.65, 0);
        ctx.quadraticCurveTo(-tailLen * 0.35, 7, 4, 6); ctx.closePath(); ctx.fill();
        // Hot molten core
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = p.kind === 'meteor' ? '#7c2d12' : '#fb923c';
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath(); ctx.arc(2, -1, 5.5, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'icebolt') {
        // FACETED SPINNING ICE CRYSTAL ORB (NOT an arrow!)
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.cyan, -26, -26, 52, 52);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 9 + p.x * 0.05);
        // Faceted 6-point crystal diamond cluster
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
        // v8 PURPLE GLASS POTION BOTTLE (rotates cleanly in flight, splashes on impact!)
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.glows.violet, -24, -24, 48, 48);
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(time * 10 + p.x * 0.04);
        // Round glass potion bulb filled with glowing purple elixir!
        ctx.fillStyle = '#a855f7'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 3, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Bright purple liquid highlight
        ctx.fillStyle = '#e9d5ff';
        ctx.beginPath(); ctx.arc(-3, 0, 3.2, 0, Math.PI * 2); ctx.fill();
        // Bottle neck & cork stopper
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-3.5, -10, 7, 5); ctx.strokeRect(-3.5, -10, 7, 5);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-3, -14, 6, 4.5); ctx.strokeRect(-3, -14, 6, 4.5);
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
      } else if (p.kind === 'drake_fire') {
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.pickGlow(p.color), -30, -30, 60, 60);
        ctx.fillStyle = p.color || '#f97316';
        ctx.beginPath(); ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath(); ctx.arc(4, 0, 5, 0, Math.PI * 2); ctx.fill();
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
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const pt of state.particles) {
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color || '#ffffff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1, pt.size * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
