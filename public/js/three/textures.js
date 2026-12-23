// Procedural Reusable PBR CanvasTextures (Cached Once) & Safe WebGL Resource Disposal

import * as THREE from 'three';

const cache = {};
export const sharedAssets = new Set();

function makeCanvasTex(drawFn, size = 256, repX = 2, repY = 2, isColor = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  drawFn(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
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
      ctx.fillStyle = r % 2 === 0 ? '#96673b' : '#7f542d';
      ctx.fillRect(0, y, s, rh - 2);
      ctx.fillStyle = '#3d2410';
      ctx.fillRect(0, y + rh - 3, s, 3);
      // Wood grain streaks
      ctx.strokeStyle = 'rgba(48,26,10,0.28)';
      ctx.lineWidth = 2;
      for (let g = 0; g < 9; g++) {
        const gy = y + 6 + g * 6;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(s * 0.33, gy + (g % 2 ? 3 : -3), s * 0.66, gy - 2, s, gy);
        ctx.stroke();
      }
      // Plank seam + bolts
      const seam = ((r * 97 + 45) % (s - 40)) + 20;
      ctx.fillStyle = '#2d1a0c';
      ctx.fillRect(seam, y, 3, rh);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(seam - 7, y + rh * 0.3, 2.5, 0, Math.PI * 2);
      ctx.arc(seam + 10, y + rh * 0.7, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 256, 3, 1, true);

  cache.woodBump = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 4; r++) {
      const y = r * (s / 4);
      ctx.fillStyle = '#222222';
      ctx.fillRect(0, y + s / 4 - 3, s, 3);
      ctx.strokeStyle = 'rgba(220,220,220,0.25)';
      for (let g = 0; g < 8; g++) {
        ctx.beginPath(); ctx.moveTo(0, y + g * 7); ctx.lineTo(s, y + g * 7 + 2); ctx.stroke();
      }
    }
  }, 256, 3, 1, false);

  // 2. Woven Golden Thatched Straw Roof
  cache.thatchAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#c49642';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      const x = (i * 47) % s;
      const y = (i * 29) % s;
      ctx.strokeStyle = i % 3 === 0 ? '#e3bd64' : (i % 3 === 1 ? '#946b24' : '#6f4e18');
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ((i % 5) - 2) * 3, y + 22); ctx.stroke();
    }
    // Subtle moss flecks
    ctx.fillStyle = 'rgba(74, 124, 58, 0.35)';
    for (let m = 0; m < 16; m++) {
      ctx.beginPath(); ctx.arc((m * 73) % s, (m * 59) % s, 10 + (m % 8), 0, Math.PI * 2); ctx.fill();
    }
  }, 256, 2, 2, true);

  // 3. Carved Gothic Slate Stone (Liurnia Citadel)
  cache.slateAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#47556b';
    ctx.fillRect(0, 0, s, s);
    const bh = 32;
    for (let r = 0; r < s / bh; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + off;
        const y = r * bh;
        const shade = 68 + ((r * 13 + c * 29) % 24);
        ctx.fillStyle = `rgb(${shade}, ${shade + 12}, ${shade + 28})`;
        ctx.fillRect(x + 2, y + 2, 60, bh - 4);
        ctx.fillStyle = 'rgba(203, 213, 225, 0.16)';
        ctx.fillRect(x + 3, y + 3, 58, 4);
      }
    }
  }, 256, 4, 2, true);

  cache.stoneBump = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#b0b0b0';
    ctx.fillRect(0, 0, s, s);
    const bh = 32;
    for (let r = 0; r < s / bh; r++) {
      const off = (r % 2) * 32;
      ctx.fillStyle = '#262626';
      ctx.fillRect(0, r * bh, s, 3);
      for (let c = -1; c < 5; c++) {
        ctx.fillRect(c * 64 + off, r * bh, 3, bh);
      }
    }
  }, 256, 4, 2, false);

  // 4. Mossy Ancient Sanctuary Marble (Erdtree Sanctuary)
  cache.marbleAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#89a396';
    ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + off, y = r * 32;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#9ab5a7' : '#7d998b';
        ctx.fillRect(x + 2, y + 2, 60, 28);
        ctx.fillStyle = 'rgba(254, 249, 195, 0.18)';
        ctx.fillRect(x + 3, y + 3, 58, 3);
      }
    }
    ctx.fillStyle = 'rgba(52, 128, 86, 0.28)';
    for (let m = 0; m < 18; m++) {
      ctx.beginPath(); ctx.arc((m * 61) % s, (m * 43) % s, 8 + (m % 10), 0, Math.PI * 2); ctx.fill();
    }
  }, 256, 4, 2, true);

  // 5. Golden Ochre Fortress Stone & Autumn Ridge (Altus Plateau)
  cache.altusAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#997542';
    ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + off, y = r * 32;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ab844d' : '#8a6635';
        ctx.fillRect(x + 2, y + 2, 60, 28);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
        ctx.fillRect(x + 3, y + 3, 58, 3);
      }
    }
  }, 256, 4, 2, true);

  // 6. Ground Turf/Earth Texture
  cache.groundAlbedo = makeCanvasTex((ctx, s) => {
    ctx.fillStyle = '#536e42';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect((i * 53) % s, (i * 37) % s, 14 + (i % 14), 6 + (i % 8));
    }
  }, 256, 16, 4, true);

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
