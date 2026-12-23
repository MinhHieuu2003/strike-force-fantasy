// Procedural Reusable PBR CanvasTextures & Painterly Biome Vista Panoramas (Cached Once) + Safe GPU Disposal

import * as THREE from 'three';

const cache = {};
export const sharedAssets = new Set();

function makeCanvasTex(drawFn, width = 256, height = 256, repX = 2, repY = 2, isColor = true, clampEdge = false) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  drawFn(c.getContext('2d'), width, height);
  const tex = new THREE.CanvasTexture(c);
  if (clampEdge) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
  }
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  sharedAssets.add(tex);
  return tex;
}

export function getTextures() {
  if (cache.ready) return cache;

  // 1. Timber Log Planks (Albedo + Bump) — Village Bridges & Stilt Huts
  cache.woodAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#8b5e34';
    ctx.fillRect(0, 0, s, s);
    const rows = 4;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      ctx.fillStyle = r % 2 === 0 ? '#9c6c3e' : '#80552e';
      ctx.fillRect(0, y, s, rh - 2);
      ctx.fillStyle = '#3d2410';
      ctx.fillRect(0, y + rh - 3, s, 3);
      ctx.strokeStyle = 'rgba(48,26,10,0.32)';
      ctx.lineWidth = 2;
      for (let g = 0; g < 9; g++) {
        const gy = y + 6 + g * 6;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(s * 0.33, gy + (g % 2 ? 3 : -3), s * 0.66, gy - 2, s, gy);
        ctx.stroke();
      }
      const seam = ((r * 97 + 45) % (s - 40)) + 20;
      ctx.fillStyle = '#2d1a0c';
      ctx.fillRect(seam, y, 3, rh);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(seam - 7, y + rh * 0.3, 2.5, 0, Math.PI * 2);
      ctx.arc(seam + 10, y + rh * 0.7, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 256, 256, 3, 1, true);

  cache.woodBump = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 4; r++) {
      const y = r * (s / 4);
      ctx.fillStyle = '#222222';
      ctx.fillRect(0, y + s / 4 - 3, s, 3);
      ctx.strokeStyle = 'rgba(220,220,220,0.28)';
      for (let g = 0; g < 8; g++) {
        ctx.beginPath(); ctx.moveTo(0, y + g * 7); ctx.lineTo(s, y + g * 7 + 2); ctx.stroke();
      }
    }
  }, 256, 256, 3, 1, false);

  // 2. Woven Golden Thatched Straw Roof
  cache.thatchAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#c49642';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 460; i++) {
      const x = (i * 47) % s;
      const y = (i * 29) % s;
      ctx.strokeStyle = i % 3 === 0 ? '#e7c36a' : (i % 3 === 1 ? '#946b24' : '#6f4e18');
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ((i % 5) - 2) * 3, y + 22); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(74, 124, 58, 0.32)';
    for (let m = 0; m < 16; m++) {
      ctx.beginPath(); ctx.arc((m * 73) % s, (m * 59) % s, 10 + (m % 8), 0, Math.PI * 2); ctx.fill();
    }
  }, 256, 256, 2, 2, true);

  // 3. Carved Gothic Slate Stone (Liurnia Citadel & Bridges)
  cache.slateAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#3f4d66';
    ctx.fillRect(0, 0, s, s);
    const bh = 32;
    for (let r = 0; r < s / bh; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + off;
        const y = r * bh;
        const shade = 60 + ((r * 13 + c * 29) % 24);
        ctx.fillStyle = `rgb(${shade}, ${shade + 12}, ${shade + 32})`;
        ctx.fillRect(x + 2, y + 2, 60, bh - 4);
        ctx.fillStyle = 'rgba(186, 210, 245, 0.16)';
        ctx.fillRect(x + 3, y + 3, 58, 4);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.fillRect(x + 3, y + bh - 6, 58, 3);
      }
    }
  }, 256, 256, 4, 2, true);

  cache.stoneBump = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#b0b0b0';
    ctx.fillRect(0, 0, s, s);
    const bh = 32;
    for (let r = 0; r < s / bh; r++) {
      const off = (r % 2) * 32;
      ctx.fillStyle = '#242424';
      ctx.fillRect(0, r * bh, s, 3);
      for (let c = -1; c < 5; c++) {
        ctx.fillRect(c * 64 + off, r * bh, 3, bh);
      }
    }
  }, 256, 256, 4, 2, false);

  // 4. Mossy Ancient Sanctuary Marble (Erdtree Sanctuary)
  cache.marbleAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#89a396';
    ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + off, y = r * 32;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#9ab7a8' : '#7a9889';
        ctx.fillRect(x + 2, y + 2, 60, 28);
        ctx.fillStyle = 'rgba(254, 249, 195, 0.22)';
        ctx.fillRect(x + 3, y + 3, 58, 3);
      }
    }
    ctx.fillStyle = 'rgba(42, 118, 76, 0.34)';
    for (let m = 0; m < 22; m++) {
      ctx.beginPath(); ctx.arc((m * 61) % s, (m * 43) % s, 8 + (m % 11), 0, Math.PI * 2); ctx.fill();
    }
  }, 256, 256, 4, 2, true);

  // 5. Golden Ochre Fortress Stone (Altus Plateau)
  cache.altusAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#997542';
    ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + off, y = r * 32;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ad864e' : '#896534';
        ctx.fillRect(x + 2, y + 2, 60, 28);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
        ctx.fillRect(x + 3, y + 3, 58, 3);
      }
    }
  }, 256, 256, 4, 2, true);

  // 6. Charred Volcanic Basalt & Magma-Seamed Obsidian (Altus Caldera Shores & Bridges)
  cache.basaltAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#2d2624';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      const x = (i * 59) % s, y = (i * 41) % s;
      ctx.fillStyle = i % 3 === 0 ? '#3f3530' : (i % 3 === 1 ? '#1e1917' : '#4a3d35');
      ctx.fillRect(x, y, 24 + (i % 24), 14 + (i % 16));
    }
    // Glowing volcanic ember veins
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
    ctx.lineWidth = 2;
    for (let v = 0; v < 6; v++) {
      ctx.beginPath();
      ctx.moveTo((v * 47) % s, 0);
      ctx.lineTo((v * 47 + 22) % s, s * 0.45);
      ctx.lineTo((v * 47 - 12 + s) % s, s);
      ctx.stroke();
    }
  }, 256, 256, 4, 2, true);

  // 7. Ground Turf/Earth Texture
  cache.groundAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#536e42';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect((i * 53) % s, (i * 37) % s, 14 + (i % 14), 6 + (i % 8));
    }
  }, 256, 256, 16, 4, true);

  // =========================================================================
  // PAINTERLY 1024x512 SCENIC VISTA PANORAMAS (Matching Reference Artworks!)
  // =========================================================================

  // A. VILLAGE — Tropical Lagoon Sky, Warm Sunburst & Fluffy Cumulus Clouds
  cache.vistaVillage = makeCanvasTex((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0284c7');
    g.addColorStop(0.45, '#38bdf8');
    g.addColorStop(0.78, '#a5f3fc');
    g.addColorStop(1, '#5eead4');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Warm tropical sun glow
    const sun = ctx.createRadialGradient(w * 0.62, h * 0.28, 12, w * 0.62, h * 0.28, 220);
    sun.addColorStop(0, 'rgba(255,253,230,0.92)');
    sun.addColorStop(0.3, 'rgba(254,240,138,0.45)');
    sun.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Painted cumulus cloud banks
    const drawCloud = (cx, cy, sc) => {
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * 28 * sc, cy + Math.abs(i) * 5 * sc, (34 - Math.abs(i) * 5) * sc, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(186,230,253,0.45)';
      ctx.fillRect(cx - 64 * sc, cy + 16 * sc, 128 * sc, 14 * sc);
    };
    drawCloud(180, 115, 1.15);
    drawCloud(520, 82, 0.9);
    drawCloud(830, 128, 1.25);

    // Distant hazy tropical mountains on horizon
    ctx.fillStyle = 'rgba(20, 140, 148, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 40) {
      const mh = 345 - Math.sin(x * 0.009) * 38 - Math.cos(x * 0.021) * 22;
      ctx.lineTo(x, mh);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }, 1024, 512, 1, 1, true, true);

  // B. LIURNIA — Elden-Ring-01.jpg Twilight Indigo Storm Clouds, Silvery Mist Valley & Twin Golden Halos!
  cache.vistaLiurnia = makeCanvasTex((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#141936');
    g.addColorStop(0.28, '#28335c');
    g.addColorStop(0.56, '#596b96');
    g.addColorStop(0.76, '#9cb0d1');
    g.addColorStop(1, '#314063');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Swirling twilight storm clouds
    for (let i = 0; i < 38; i++) {
      const cx = (i * 89) % w;
      const cy = 24 + (i * 37) % 190;
      const rx = 95 + (i % 5) * 32;
      const ry = 22 + (i % 4) * 12;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      cg.addColorStop(0, i % 2 === 0 ? 'rgba(186,204,238,0.22)' : 'rgba(22,28,58,0.42)');
      cg.addColorStop(1, 'rgba(30,41,72,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twin warm glowing Minor Erdtree atmospheric halos on left & right ridges!
    [w * 0.17, w * 0.83].forEach((gx, idx) => {
      const gy = h * (idx === 0 ? 0.36 : 0.31);
      const halo = ctx.createRadialGradient(gx, gy, 10, gx, gy, 145);
      halo.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      halo.addColorStop(0.35, 'rgba(245, 158, 11, 0.28)');
      halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(gx - 150, gy - 150, 300, 300);
    });

    // Far craggy mountain silhouettes behind Academy
    ctx.fillStyle = 'rgba(42, 54, 88, 0.58)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    const pts = [[0, 310], [110, 260], [210, 305], [330, 340], [490, 330], [650, 315], [760, 210], [860, 165], [960, 225], [1024, 250]];
    pts.forEach(([px, py]) => ctx.lineTo(px, py));
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Rolling luminous silvery-blue valley fog band!
    const fog = ctx.createLinearGradient(0, h * 0.54, 0, h);
    fog.addColorStop(0, 'rgba(186, 206, 236, 0)');
    fog.addColorStop(0.45, 'rgba(198, 217, 242, 0.58)');
    fog.addColorStop(0.75, 'rgba(148, 174, 214, 0.42)');
    fog.addColorStop(1, 'rgba(30, 42, 74, 0.85)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, h * 0.54, w, h * 0.46);
  }, 1024, 512, 1, 1, true, true);

  // C. ERDTREE — images.jpg Emerald-Jade Valley Mist & Radiant Golden World Tree Core Glow!
  cache.vistaErdtree = makeCanvasTex((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a221d');
    g.addColorStop(0.35, '#19493e');
    g.addColorStop(0.68, '#3f7f6b');
    g.addColorStop(1, '#12312a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Intense blinding golden-white radiance centered behind the Great Erdtree crown!
    const core = ctx.createRadialGradient(w * 0.5, h * 0.30, 16, w * 0.5, h * 0.30, 360);
    core.addColorStop(0, 'rgba(255, 253, 224, 0.96)');
    core.addColorStop(0.28, 'rgba(253, 224, 71, 0.62)');
    core.addColorStop(0.58, 'rgba(110, 231, 183, 0.24)');
    core.addColorStop(1, 'rgba(16, 68, 56, 0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);

    // Subtle painted filigree golden rays fanning into the emerald fog
    ctx.save();
    ctx.translate(w * 0.5, h * 0.28);
    for (let i = -8; i <= 8; i++) {
      ctx.rotate(0);
      const ang = i * 0.12 + Math.PI * 0.5;
      const rg = ctx.createLinearGradient(0, 0, Math.cos(ang) * 440, Math.sin(ang) * 440);
      rg.addColorStop(0, 'rgba(254, 249, 195, 0.22)');
      rg.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 10 + (Math.abs(i) % 3) * 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * 440, Math.sin(ang) * 440);
      ctx.stroke();
    }
    ctx.restore();

    // Misty distant temple-lined ridges
    ctx.fillStyle = 'rgba(16, 52, 46, 0.65)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 320);
    ctx.lineTo(180, 285);
    ctx.lineTo(340, 355);
    ctx.lineTo(680, 355);
    ctx.lineTo(840, 280);
    ctx.lineTo(w, 315);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }, 1024, 512, 1, 1, true, true);

  // D. ALTUS — x7camhijnxp81.jpg Swirling Golden-Ochre Storm Sky, Soft Rainbow Arc & Volcanic Heat Haze!
  cache.vistaAltus = makeCanvasTex((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3a2204');
    g.addColorStop(0.28, '#7a4d09');
    g.addColorStop(0.58, '#c78c1a');
    g.addColorStop(0.80, '#e3b854');
    g.addColorStop(1, '#5c280b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Dramatic swirling golden & dark-ochre storm clouds
    for (let i = 0; i < 44; i++) {
      const cx = (i * 83) % w;
      const cy = 20 + (i * 43) % 270;
      const rx = 110 + (i % 5) * 35;
      const ry = 36 + (i % 4) * 16;
      const bright = i % 3 === 0;
      const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, rx);
      cg.addColorStop(0, bright ? 'rgba(254, 240, 138, 0.42)' : 'rgba(58, 32, 5, 0.48)');
      cg.addColorStop(1, 'rgba(120, 74, 12, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iconic faint shimmering golden-spectral rainbow arc on the right sky (x7camhijnxp81.jpg!)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rbBands = ['rgba(254,240,138,0.22)', 'rgba(251,146,60,0.16)', 'rgba(125,211,252,0.14)'];
    rbBands.forEach((col, idx) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(w * 0.92, h * 0.85, 360 - idx * 9, Math.PI * 1.06, Math.PI * 1.48);
      ctx.stroke();
    });
    ctx.restore();

    // Warm orange-red volcanic caldera glow rising from bottom center!
    const lavaGlow = ctx.createRadialGradient(w * 0.5, h * 0.98, 20, w * 0.5, h * 0.98, 260);
    lavaGlow.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
    lavaGlow.addColorStop(0.5, 'rgba(234, 88, 12, 0.28)');
    lavaGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = lavaGlow;
    ctx.fillRect(0, 0, w, h);
  }, 1024, 512, 1, 1, true, true);

  cache.ready = true;
  return cache;
}

// Safe recursive GPU teardown (skips shared textures/geometries!)
export function disposeObject3D(root, skipSet = sharedAssets) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry && !skipSet.has(obj.geometry)) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (skipSet.has(m)) continue;
        for (const val of Object.values(m)) {
          if (val && val.isTexture && !skipSet.has(val)) {
            val.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}
