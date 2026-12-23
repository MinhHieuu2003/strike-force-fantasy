// 4 Detailed Sloped 2D Fantasy Maps:
// 1. village  — Làng Cổ Thần Rừng (SFH Remastered lagoon stilt-village with sloped log bridges, huts, hanging boulders)
// 2. liurnia  — Học Viện Sương Mù (Elden Ring Liurnia misty gothic academy, arched viaduct ramps, distant golden trees)
// 3. erdtree  — Thánh Địa Cây Thần (Colossal golden Erdtree with diagonal god-rays & stepped ancient stone ruins)
// 4. altus    — Cao Nguyên Hoàng Kim (Golden storm sky, jagged peaks, autumn slopes & spectral banner obelisks)

import { WORLD_W, WORLD_H, GROUND_Y, INK } from './constants.js';

export const MAP_LIST = [
  {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    icon: '🌿',
    tag: 'Cầu gỗ có độ dốc • Đầm phá xanh',
    previewGrad: 'linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)',
  },
  {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    icon: '🏰',
    tag: 'Cầu đá cổ • Tháp Gothic trong sương',
    previewGrad: 'linear-gradient(135deg, #312e81 0%, #475569 58%, #f59e0b 100%)',
  },
  {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    icon: '🌳',
    tag: 'Cây Thần Hoàng Kim • Phế tích bậc thang',
    previewGrad: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)',
  },
  {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    icon: '⛰️',
    tag: 'Đỉnh núi đen • Đồi lá thu & cờ thần',
    previewGrad: 'linear-gradient(135deg, #78350f 0%, #d97706 52%, #fef08a 100%)',
  },
];

// Unified platform segment: { x1, y1, x2, y2, thickness, kind, railing }
// Flat platforms have y1 === y2; sloped ramps have y1 !== y2 (always x1 < x2)
export const MAPS = {
  // =========================================================================
  // MAP 1: Làng Cổ Thần Rừng (SFH Remastered Stilt Village with Sloped Bridges)
  // =========================================================================
  village: {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    groundY: GROUND_Y,
    groundColorTop: '#537a43',
    groundColorDeep: '#453322',
    spawnBlue: { xMin: 115, xMax: 295, y: 548 },
    spawnRed:  { xMin: 2105, xMax: 2285, y: 548 },
    platforms: [
      // Left spawn deck + hut deck + sloped log bridge up to central peak!
      { x1: 70,   y1: 552, x2: 375,  y2: 552, thickness: 18, kind: 'spawn' },
      { x1: 375,  y1: 552, x2: 525,  y2: 492, thickness: 18, kind: 'log', railing: true },
      { x1: 525,  y1: 492, x2: 830,  y2: 492, thickness: 18, kind: 'log', railing: true },
      // Sloped timber bridge climbing from left hut deck up to center watchtower!
      { x1: 830,  y1: 492, x2: 1030, y2: 375, thickness: 18, kind: 'log', railing: true },
      // Lower left sloped walkway leading toward mid-water bridge
      { x1: 430,  y1: 685, x2: 720,  y2: 618, thickness: 16, kind: 'log', railing: true },
      { x1: 720,  y1: 618, x2: 1030, y2: 650, thickness: 16, kind: 'log' },
      // Center lower cross-bridge & upper sniper watchtower
      { x1: 1020, y1: 565, x2: 1380, y2: 565, thickness: 16, kind: 'log', railing: true },
      { x1: 1030, y1: 318, x2: 1370, y2: 318, thickness: 20, kind: 'tower', railing: true },
      // Right mirrored sloped timber bridge down from center to right huts!
      { x1: 1370, y1: 375, x2: 1570, y2: 492, thickness: 18, kind: 'log', railing: true },
      { x1: 1570, y1: 492, x2: 1875, y2: 492, thickness: 18, kind: 'log', railing: true },
      { x1: 1875, y1: 492, x2: 2025, y2: 552, thickness: 18, kind: 'log', railing: true },
      // Lower right sloped walkway
      { x1: 1370, y1: 650, x2: 1680, y2: 618, thickness: 16, kind: 'log' },
      { x1: 1680, y1: 618, x2: 1970, y2: 685, thickness: 16, kind: 'log', railing: true },
      // Right spawn deck
      { x1: 2025, y1: 552, x2: 2330, y2: 552, thickness: 18, kind: 'spawn' },
    ],
    spawnWalls: [
      { x: 342,  y: 446, w: 28, h: 106, side: 'blue' },
      { x: 2030, y: 446, w: 28, h: 106, side: 'red' },
    ],
    // Proportioned stilt huts (doorways ~52x76 so 62px heroes fit naturally inside!)
    huts: [
      { x: 540,  y: 492, w: 255, h: 168, side: 'blue' },
      { x: 1605, y: 492, w: 255, h: 168, side: 'red' },
    ],
    jumpPads: [
      { x: 385,  y: GROUND_Y, vy: -780 },
      { x: 965,  y: GROUND_Y, vy: -820 },
      { x: 1435, y: GROUND_Y, vy: -820 },
      { x: 2015, y: GROUND_Y, vy: -780 },
    ],
    pickupLeft:  [{ x: 660, y: 462 }, { x: 750, y: 588 }, { x: 930, y: 405 }, { x: 610, y: GROUND_Y - 26 }, { x: 1110, y: 535 }],
    pickupRight: [{ x: 1740, y: 462 }, { x: 1650, y: 588 }, { x: 1470, y: 405 }, { x: 1790, y: GROUND_Y - 26 }, { x: 1290, y: 535 }],
  },

  // =========================================================================
  // MAP 2: Học Viện Sương Mù (Elden Ring Liurnia Citadel)
  // =========================================================================
  liurnia: {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    groundY: GROUND_Y,
    groundColorTop: '#4c5f78',
    groundColorDeep: '#1e293b',
    spawnBlue: { xMin: 115, xMax: 295, y: 540 },
    spawnRed:  { xMin: 2105, xMax: 2285, y: 540 },
    platforms: [
      { x1: 70,   y1: 544, x2: 375,  y2: 544, thickness: 20, kind: 'stone_spawn' },
      // Sloped stone viaduct ascending toward misty gothic academy courtyard
      { x1: 375,  y1: 544, x2: 640,  y2: 455, thickness: 20, kind: 'stone', railing: true },
      { x1: 640,  y1: 455, x2: 920,  y2: 455, thickness: 20, kind: 'stone' },
      // Lower jagged rock ledge over misty lake
      { x1: 420,  y1: 655, x2: 860,  y2: 625, thickness: 18, kind: 'rock' },
      // Central Academy Spire Balcony (two tiers!)
      { x1: 950,  y1: 540, x2: 1450, y2: 540, thickness: 20, kind: 'stone', railing: true },
      { x1: 1020, y1: 350, x2: 1380, y2: 350, thickness: 20, kind: 'stone', railing: true },
      // Sloped gothic buttress stairs flanking center tower
      { x1: 860,  y1: 455, x2: 1020, y2: 350, thickness: 18, kind: 'stone' },
      { x1: 1380, y1: 350, x2: 1540, y2: 455, thickness: 18, kind: 'stone' },
      // Right mirrored aqueduct & lower cliff ledge
      { x1: 1480, y1: 455, x2: 1760, y2: 455, thickness: 20, kind: 'stone' },
      { x1: 1760, y1: 455, x2: 2025, y2: 544, thickness: 20, kind: 'stone', railing: true },
      { x1: 1540, y1: 625, x2: 1980, y2: 655, thickness: 18, kind: 'rock' },
      { x1: 2025, y1: 544, x2: 2330, y2: 544, thickness: 20, kind: 'stone_spawn' },
    ],
    spawnWalls: [
      { x: 342,  y: 438, w: 28, h: 106, side: 'blue' },
      { x: 2030, y: 438, w: 28, h: 106, side: 'red' },
    ],
    huts: [],
    jumpPads: [
      { x: 390,  y: GROUND_Y, vy: -780 },
      { x: 930,  y: GROUND_Y, vy: -840 },
      { x: 1470, y: GROUND_Y, vy: -840 },
      { x: 2010, y: GROUND_Y, vy: -780 },
    ],
    pickupLeft:  [{ x: 760, y: 425 }, { x: 650, y: 610 }, { x: 1090, y: 320 }, { x: 520, y: GROUND_Y - 26 }, { x: 1050, y: 510 }],
    pickupRight: [{ x: 1640, y: 425 }, { x: 1750, y: 610 }, { x: 1310, y: 320 }, { x: 1880, y: GROUND_Y - 26 }, { x: 1350, y: 510 }],
  },

  // =========================================================================
  // MAP 3: Thánh Địa Cây Thần (Erdtree Sanctuary)
  // =========================================================================
  erdtree: {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    groundY: GROUND_Y,
    groundColorTop: '#2f6a52',
    groundColorDeep: '#1a2f2a',
    spawnBlue: { xMin: 115, xMax: 295, y: 560 },
    spawnRed:  { xMin: 2105, xMax: 2285, y: 560 },
    platforms: [
      { x1: 70,   y1: 564, x2: 375,  y2: 564, thickness: 20, kind: 'marble_spawn' },
      // Rising mossy temple steps toward Erdtree roots
      { x1: 375,  y1: 564, x2: 615,  y2: 472, thickness: 20, kind: 'marble' },
      { x1: 615,  y1: 472, x2: 885,  y2: 472, thickness: 20, kind: 'marble', railing: true },
      // High sacred root-arch canopy ledges
      { x1: 730,  y1: 365, x2: 1040, y2: 315, thickness: 18, kind: 'marble' },
      { x1: 1040, y1: 315, x2: 1360, y2: 315, thickness: 20, kind: 'marble', railing: true },
      { x1: 1360, y1: 315, x2: 1670, y2: 365, thickness: 18, kind: 'marble' },
      // Mid sanctuary altar bridge in front of the golden trunk
      { x1: 910,  y1: 585, x2: 1490, y2: 585, thickness: 20, kind: 'marble', railing: true },
      // Sloped root-rock ramps connecting ground & altar
      { x1: 460,  y1: 690, x2: 810,  y2: 615, thickness: 18, kind: 'rock' },
      { x1: 1590, y1: 615, x2: 1940, y2: 690, thickness: 18, kind: 'rock' },
      // Right mirrored temple steps
      { x1: 1515, y1: 472, x2: 1785, y2: 472, thickness: 20, kind: 'marble', railing: true },
      { x1: 1785, y1: 472, x2: 2025, y2: 564, thickness: 20, kind: 'marble' },
      { x1: 2025, y1: 564, x2: 2330, y2: 564, thickness: 20, kind: 'marble_spawn' },
    ],
    spawnWalls: [
      { x: 342,  y: 458, w: 28, h: 106, side: 'blue' },
      { x: 2030, y: 458, w: 28, h: 106, side: 'red' },
    ],
    huts: [],
    jumpPads: [
      { x: 390,  y: GROUND_Y, vy: -780 },
      { x: 865,  y: GROUND_Y, vy: -820 },
      { x: 1535, y: GROUND_Y, vy: -820 },
      { x: 2010, y: GROUND_Y, vy: -780 },
    ],
    pickupLeft:  [{ x: 740, y: 442 }, { x: 640, y: 625 }, { x: 1080, y: 285 }, { x: 520, y: GROUND_Y - 26 }, { x: 1040, y: 555 }],
    pickupRight: [{ x: 1660, y: 442 }, { x: 1760, y: 625 }, { x: 1320, y: 285 }, { x: 1880, y: GROUND_Y - 26 }, { x: 1360, y: 555 }],
  },

  // =========================================================================
  // MAP 4: Cao Nguyên Hoàng Kim (Altus Plateau)
  // =========================================================================
  altus: {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    groundY: GROUND_Y,
    groundColorTop: '#8f6224',
    groundColorDeep: '#3d2814',
    spawnBlue: { xMin: 115, xMax: 295, y: 530 },
    spawnRed:  { xMin: 2105, xMax: 2285, y: 530 },
    platforms: [
      { x1: 70,   y1: 534, x2: 375,  y2: 534, thickness: 20, kind: 'gold_spawn' },
      // Long sweeping sloped autumn hillside trails descending into the central battle basin!
      { x1: 375,  y1: 534, x2: 770,  y2: 635, thickness: 20, kind: 'ridge' },
      { x1: 770,  y1: 635, x2: 1120, y2: 575, thickness: 20, kind: 'ridge' },
      // Elevated fortress rampart overlooks on both flanks
      { x1: 500,  y1: 425, x2: 880,  y2: 400, thickness: 18, kind: 'fortress', railing: true },
      { x1: 1010, y1: 335, x2: 1390, y2: 335, thickness: 20, kind: 'fortress', railing: true },
      { x1: 1520, y1: 400, x2: 1900, y2: 425, thickness: 18, kind: 'fortress', railing: true },
      // Mid-right sloped trail ascending back to fortress side
      { x1: 1280, y1: 575, x2: 1630, y2: 635, thickness: 20, kind: 'ridge' },
      { x1: 1630, y1: 635, x2: 2025, y2: 534, thickness: 20, kind: 'ridge' },
      // Central stone arch bridge
      { x1: 990,  y1: 495, x2: 1410, y2: 495, thickness: 18, kind: 'fortress' },
      { x1: 2025, y1: 534, x2: 2330, y2: 534, thickness: 20, kind: 'gold_spawn' },
    ],
    spawnWalls: [
      { x: 342,  y: 428, w: 28, h: 106, side: 'blue' },
      { x: 2030, y: 428, w: 28, h: 106, side: 'red' },
    ],
    huts: [],
    jumpPads: [
      { x: 430,  y: GROUND_Y, vy: -810 },
      { x: 960,  y: GROUND_Y, vy: -830 },
      { x: 1440, y: GROUND_Y, vy: -830 },
      { x: 1970, y: GROUND_Y, vy: -810 },
    ],
    pickupLeft:  [{ x: 690, y: 380 }, { x: 760, y: 605 }, { x: 1090, y: 305 }, { x: 600, y: GROUND_Y - 26 }, { x: 1060, y: 465 }],
    pickupRight: [{ x: 1710, y: 380 }, { x: 1640, y: 605 }, { x: 1310, y: 305 }, { x: 1800, y: GROUND_Y - 26 }, { x: 1340, y: 465 }],
  },
};

export function getMap(mapId) {
  return MAPS[mapId] || MAPS.village;
}

// Compute exact Y on platform segment at world X
export function getPlatformYAt(p, x) {
  if (p.y1 === p.y2) return p.y1;
  const t = Math.max(0, Math.min(1, (x - p.x1) / (p.x2 - p.x1)));
  return p.y1 + (p.y2 - p.y1) * t;
}

// ============================================================================
// SCENIC MAP RENDERERS (SFH 2023 Bold-Outline Cel-Shaded Vector Aesthetic)
// ============================================================================

function drawRoundRect(ctx, x, y, w, h, r, fill, lw = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
}

function drawCircle(ctx, x, y, r, fill, lw = 3) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
}

function drawSlopedPlatform(ctx, p, theme) {
  const dx = p.x2 - p.x1;
  const dy = p.y2 - p.y1;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const th = p.thickness || 18;

  // 1. Structural supports beneath platform
  const isLog = p.kind === 'log' || p.kind === 'tower' || p.kind === 'spawn';
  const posts = Math.max(2, Math.floor(len / 145) + 1);
  for (let i = 0; i < posts; i++) {
    const frac = posts === 1 ? 0.5 : i / (posts - 1);
    const sx = p.x1 + 22 + frac * (dx - 44);
    const sy = getPlatformYAt(p, sx) + th * 0.5;
    if (isLog) {
      // Lashed tilted timber stilt posts (SFH Remastered Village style!)
      const leanX = (i % 2 === 0 ? -10 : 10);
      ctx.lineWidth = 12; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + leanX, GROUND_Y + 4); ctx.stroke();
      ctx.lineWidth = 7.5; ctx.strokeStyle = '#5b3f28';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + leanX, GROUND_Y + 4); ctx.stroke();
      // Rope knot binding near top of stilt
      ctx.lineWidth = 3; ctx.strokeStyle = '#d9b578';
      ctx.beginPath(); ctx.moveTo(sx - 6, sy + 10); ctx.lineTo(sx + 6, sy + 14); ctx.moveTo(sx - 6, sy + 15); ctx.lineTo(sx + 6, sy + 19); ctx.stroke();
      // Diagonal X cross-brace between adjacent posts
      if (i < posts - 1 && sy < 610) {
        const nx = p.x1 + 22 + ((i + 1) / (posts - 1)) * (dx - 44);
        const ny = getPlatformYAt(p, nx) + th * 0.5;
        ctx.lineWidth = 7; ctx.strokeStyle = INK;
        ctx.beginPath(); ctx.moveTo(sx, sy + 24); ctx.lineTo(nx, Math.min(GROUND_Y - 10, ny + 130)); ctx.stroke();
        ctx.lineWidth = 4; ctx.strokeStyle = '#47301e';
        ctx.beginPath(); ctx.moveTo(sx, sy + 24); ctx.lineTo(nx, Math.min(GROUND_Y - 10, ny + 130)); ctx.stroke();
      }
    } else {
      // Stone / marble / fortress arch pillars
      const pillarCol = theme === 'erdtree' ? '#4f6b5f' : (theme === 'altus' ? '#6d5536' : '#3e4c63');
      const hiCol = theme === 'erdtree' ? '#7b9c8d' : (theme === 'altus' ? '#9e7d4f' : '#64748b');
      ctx.fillStyle = pillarCol;
      ctx.fillRect(sx - 9, sy, 18, GROUND_Y - sy);
      ctx.fillStyle = hiCol;
      ctx.fillRect(sx - 6, sy, 5, GROUND_Y - sy);
      ctx.lineWidth = 2.6; ctx.strokeStyle = INK;
      ctx.strokeRect(sx - 9, sy, 18, GROUND_Y - sy);
    }
  }

  // 2. Background wooden/stone fence railing along sloped walkway (pure visual depth!)
  if (p.railing) {
    ctx.save();
    ctx.translate(p.x1, p.y1);
    ctx.rotate(ang);
    const railH = isLog ? 28 : 24;
    const step = isLog ? 34 : 44;
    // Top horizontal rail
    ctx.strokeStyle = INK; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(8, -railH); ctx.lineTo(len - 8, -railH); ctx.stroke();
    ctx.strokeStyle = isLog ? '#8c6239' : (theme === 'erdtree' ? '#94b3a3' : '#64748b');
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(8, -railH); ctx.lineTo(len - 8, -railH); ctx.stroke();
    // Vertical balusters + rope lashings
    for (let rx = 14; rx < len - 12; rx += step) {
      ctx.strokeStyle = INK; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx, -railH - 4); ctx.stroke();
      ctx.strokeStyle = isLog ? '#734d2c' : '#475569'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx, -railH - 4); ctx.stroke();
      if (isLog) {
        ctx.fillStyle = '#e5c185';
        ctx.fillRect(rx - 3, -railH - 2, 6, 4);
      }
    }
    ctx.restore();
  }

  // 3. Main Sloped Deck Surface (Log beams / Stone slabs / Mossy Marble / Autumn Ridge)
  ctx.save();
  ctx.translate(p.x1, p.y1);
  ctx.rotate(ang);

  let baseFill = '#8c6239', topHi = '#c29258', trimCol = '#4a311c';
  if (p.kind === 'spawn' || p.kind === 'stone_spawn' || p.kind === 'marble_spawn' || p.kind === 'gold_spawn') {
    baseFill = '#5c6b7e'; topHi = '#94a3b8'; trimCol = '#334155';
  } else if (p.kind === 'stone') {
    baseFill = '#4b5a73'; topHi = '#8294b0'; trimCol = '#2a3548';
  } else if (p.kind === 'marble') {
    baseFill = '#6b8577'; topHi = '#a8c7b6'; trimCol = '#3a4f45';
  } else if (p.kind === 'rock') {
    baseFill = '#4b5563'; topHi = '#6b7c6e'; trimCol = '#272f38';
  } else if (p.kind === 'ridge') {
    baseFill = '#855324'; topHi = '#d99b38'; trimCol = '#472a11';
  } else if (p.kind === 'fortress') {
    baseFill = '#786244'; topHi = '#c2a470'; trimCol = '#423421';
  } else if (p.kind === 'tower') {
    baseFill = '#7a5230'; topHi = '#b88551'; trimCol = '#3f2814';
  }

  // Main beam body
  drawRoundRect(ctx, 0, 0, len, th, 5, baseFill, 3.4);
  // Top highlight strip
  ctx.fillStyle = topHi;
  ctx.fillRect(4, 2.5, Math.max(0, len - 8), 5.5);
  // Bottom shadow strip
  ctx.fillStyle = trimCol;
  ctx.fillRect(4, th - 5, Math.max(0, len - 8), 3);

  // Texture details along deck
  if (isLog) {
    // Log end-grain & horizontal wood grain lines + rope ties
    ctx.strokeStyle = 'rgba(20,14,10,0.38)'; ctx.lineWidth = 1.6;
    for (let x = 22; x < len - 18; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 4); ctx.lineTo(x + 18, 4); ctx.moveTo(x + 6, th - 6); ctx.lineTo(x + 24, th - 6); ctx.stroke();
    }
    // Rope bands wrapping the log beam
    ctx.fillStyle = '#d9b578';
    for (let x = 36; x < len - 30; x += 95) {
      ctx.fillRect(x, 1, 5, th - 2);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(x, 1, 5, th - 2);
    }
  } else {
    // Carved stone block seams & mossy/golden tufts
    ctx.strokeStyle = 'rgba(15,23,42,0.45)'; ctx.lineWidth = 2;
    for (let x = 32; x < len - 16; x += 38) {
      ctx.beginPath(); ctx.moveTo(x, 1); ctx.lineTo(x, th - 1); ctx.stroke();
    }
  }

  ctx.restore();

  // Hanging vines on Village & Erdtree platforms
  if (theme === 'village' || theme === 'erdtree') {
    ctx.strokeStyle = theme === 'erdtree' ? '#4ade80' : '#3d7036';
    ctx.lineWidth = 2.4;
    for (let vx = p.x1 + 38; vx < p.x2 - 28; vx += 88) {
      const vy = getPlatformYAt(p, vx) + th;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.quadraticCurveTo(vx + 6, vy + 18, vx - 3, vy + 32);
      ctx.stroke();
    }
  }
}

function drawVillageBackdrop(ctx, map, cam, time) {
  // 1. Bright Tropical Lagoon Sky (matching uploaded SFH Remastered screenshot!)
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#38bdf8');
  sky.addColorStop(0.38, '#7dd3fc');
  sky.addColorStop(0.68, '#a5f3fc');
  sky.addColorStop(1, '#5eead4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Soft sunlit sky clouds (parallax)
  const px = cam.x * 0.18;
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 380 - px * 0.4) % (WORLD_W + 400) + WORLD_W + 400) % (WORLD_W + 400) - 200;
    const cy = 95 + (i % 3) * 58;
    ctx.beginPath();
    ctx.arc(cx, cy, 55, 0, Math.PI * 2);
    ctx.arc(cx + 46, cy - 10, 44, 0, Math.PI * 2);
    ctx.arc(cx + 88, cy + 4, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Distant Misty Tropical Islands & Jungle Silhouettes across the Lagoon
  ctx.fillStyle = '#7ec4b6';
  for (let x = -120; x < WORLD_W + 300; x += 340) {
    const bx = x - px * 0.25;
    ctx.beginPath();
    ctx.moveTo(bx - 130, 560);
    ctx.quadraticCurveTo(bx - 40, 415, bx + 20, 455);
    ctx.quadraticCurveTo(bx + 90, 395, bx + 160, 560);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Shimmering Turquoise Lagoon Water & Sandy Coves (just like SFH screenshot!)
  const waterTop = 540;
  const waterGrad = ctx.createLinearGradient(0, waterTop, 0, GROUND_Y);
  waterGrad.addColorStop(0, '#67e8f9');
  waterGrad.addColorStop(0.45, '#2dd4bf');
  waterGrad.addColorStop(1, '#0f766e');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterTop, WORLD_W, GROUND_Y - waterTop);

  // Sandy beach banks peeking out of lagoon
  ctx.fillStyle = '#e7d5a8';
  [180, 760, 1340, 2060].forEach(sx => {
    ctx.beginPath();
    ctx.ellipse(sx - px * 0.15, 650, 145, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Animated bright water surface ripples
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2.4;
  for (let r = 0; r < 24; r++) {
    const ry = waterTop + 18 + (r % 8) * 26;
    const rx = ((r * 195 + Math.sin(time * 1.4 + r) * 24) % WORLD_W);
    const rw = 42 + (r % 4) * 26;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + rw, ry); ctx.stroke();
  }

  // 4. Framing Ancient World-Tree Trunks & Leafy Overhangs on Far Left & Right
  [0, WORLD_W].forEach((edgeX, idx) => {
    const s = idx === 0 ? 1 : -1;
    ctx.fillStyle = '#4b3624';
    ctx.beginPath();
    ctx.moveTo(edgeX, 0); ctx.lineTo(edgeX + s * 62, 0);
    ctx.quadraticCurveTo(edgeX + s * 54, 520, edgeX + s * 135, GROUND_Y + 18);
    ctx.lineTo(edgeX, GROUND_Y + 18); ctx.closePath();
    ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    // Leaf clusters
    ctx.fillStyle = '#2d5a34';
    ctx.beginPath(); ctx.arc(edgeX + s * 78, 48, 135, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4d8242';
    ctx.beginPath(); ctx.arc(edgeX + s * 115, 115, 62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });

  // 5. Suspended Rock Counterweight Bundle hanging below the Central Watchtower (iconic SFH detail!)
  const rockX = 1200, rockTop = 338, rockY = 475 + Math.sin(time * 1.6) * 5;
  ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(rockX, rockTop); ctx.lineTo(rockX, rockY - 22); ctx.stroke();
  ctx.strokeStyle = '#d4a359'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(rockX, rockTop); ctx.lineTo(rockX, rockY - 22); ctx.stroke();
  // Boulder cluster tied in rope net
  ctx.fillStyle = '#5c4d3e';
  ctx.beginPath();
  ctx.moveTo(rockX - 32, rockY); ctx.lineTo(rockX - 20, rockY - 28); ctx.lineTo(rockX + 18, rockY - 30);
  ctx.lineTo(rockX + 34, rockY - 4); ctx.lineTo(rockX + 20, rockY + 26); ctx.lineTo(rockX - 22, rockY + 24);
  ctx.closePath(); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  // Rope straps over rocks
  ctx.strokeStyle = '#c89b54'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(rockX - 24, rockY - 12); ctx.lineTo(rockX + 24, rockY + 12);
  ctx.moveTo(rockX + 22, rockY - 16); ctx.lineTo(rockX - 20, rockY + 18);
  ctx.moveTo(rockX - 28, rockY); ctx.lineTo(rockX + 30, rockY);
  ctx.stroke();

  // 6. Proportioned SFH Thatched Stilt Huts (doors ~54x78 matching hero size!)
  map.huts.forEach(hut => {
    const wallTop = hut.y - hut.h * 0.62;
    const wallH = hut.h * 0.62;
    // Wooden slat walls
    drawRoundRect(ctx, hut.x + 16, wallTop, hut.w - 32, wallH, 5, '#593d28', 3.4);
    ctx.strokeStyle = 'rgba(18,21,28,0.45)'; ctx.lineWidth = 2;
    for (let sx = hut.x + 30; sx < hut.x + hut.w - 24; sx += 16) {
      ctx.beginPath(); ctx.moveTo(sx, wallTop + 2); ctx.lineTo(sx, hut.y - 2); ctx.stroke();
    }
    // Tall proportioned doorway with dark interior & wooden frame (fits 62px heroes cleanly!)
    const doorW = 54, doorH = 78;
    const doorX = hut.x + hut.w * 0.5 - doorW * 0.5;
    drawRoundRect(ctx, doorX, hut.y - doorH, doorW, doorH, 4, '#1b130d', 3);
    // Wooden light slits inside hut (like SFH Remastered screenshot!)
    ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
    ctx.fillRect(doorX + 10, hut.y - doorH + 14, 6, 48);
    ctx.fillRect(doorX + 36, hut.y - doorH + 14, 6, 48);
    // Patched metal/wood reinforcement plate near eaves
    drawRoundRect(ctx, hut.x + hut.w * 0.5 - 24, wallTop - 14, 48, 28, 3, '#a17c4e', 2.6);

    // Thick Golden-Straw Thatched Roof with jagged straw overhangs!
    ctx.beginPath();
    ctx.moveTo(hut.x - 16, wallTop + 14);
    ctx.quadraticCurveTo(hut.x + hut.w * 0.25, hut.y - hut.h * 0.96, hut.x + hut.w * 0.5, hut.y - hut.h);
    ctx.quadraticCurveTo(hut.x + hut.w * 0.75, hut.y - hut.h * 0.96, hut.x + hut.w + 16, wallTop + 14);
    // Jagged straw fringe bottom
    for (let fx = hut.x + hut.w + 10; fx >= hut.x - 10; fx -= 18) {
      ctx.lineTo(fx - 6, wallTop + 22);
      ctx.lineTo(fx - 12, wallTop + 12);
    }
    ctx.closePath();
    const roofGrad = ctx.createLinearGradient(0, hut.y - hut.h, 0, wallTop + 18);
    roofGrad.addColorStop(0, '#e0b860');
    roofGrad.addColorStop(0.55, '#b8893c');
    roofGrad.addColorStop(1, '#785725');
    ctx.fillStyle = roofGrad;
    ctx.fill(); ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();

    // Straw texture lines + green moss patch
    ctx.strokeStyle = 'rgba(72,49,18,0.45)'; ctx.lineWidth = 1.8;
    for (let tx = hut.x + 12; tx < hut.x + hut.w - 10; tx += 14) {
      ctx.beginPath(); ctx.moveTo(tx, wallTop + 12); ctx.lineTo(tx + (tx < hut.x + hut.w * 0.5 ? 6 : -6), hut.y - hut.h * 0.78); ctx.stroke();
    }
    ctx.fillStyle = '#4e7c3d';
    ctx.beginPath();
    ctx.moveTo(hut.x + 26, wallTop + 4); ctx.lineTo(hut.x + hut.w * 0.42, hut.y - hut.h * 0.88);
    ctx.lineTo(hut.x + hut.w * 0.52, wallTop + 6); ctx.closePath(); ctx.fill();

    // Hanging Arcane Lantern & Team Banner
    const lx = hut.x + hut.w - 30, ly = wallTop + 30;
    ctx.fillStyle = 'rgba(56,189,248,0.32)'; ctx.beginPath(); ctx.arc(lx, ly, 16, 0, Math.PI * 2); ctx.fill();
    drawCircle(ctx, lx, ly, 5.5, '#7dd3fc', 2.2);
    drawRoundRect(ctx, hut.x + 24, wallTop + 16, 16, 40, 2, hut.side === 'blue' ? '#2563eb' : '#dc2626', 2.4);
  });

  // Ambient floating golden jungle fireflies
  for (let f = 0; f < 22; f++) {
    const fx = ((f * 157 + time * 14 * (f % 2 === 0 ? 1 : -1)) % WORLD_W + WORLD_W) % WORLD_W;
    const fy = 175 + (f * 53) % 520 + Math.sin(time * 2.2 + f) * 14;
    const fa = 0.3 + 0.45 * Math.sin(time * 3.4 + f * 1.7);
    ctx.fillStyle = `rgba(254, 240, 138, ${fa.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(fx, fy, 2.8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLiurniaBackdrop(ctx, _map, cam, time) {
  // Inspired by Elden-Ring-01.jpg — Misty Twilight Indigo Valley, Gothic Academy & Distant Golden Minor Erdtrees
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#1e2645');
  sky.addColorStop(0.36, '#435278');
  sky.addColorStop(0.70, '#8ba0bf');
  sky.addColorStop(1, '#c7d5e8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  const px = cam.x * 0.2;

  // Two glowing golden Minor Erdtrees on distant left & right ridges (exact detail from Elden-Ring-01.jpg!)
  [440, 1980].forEach((tx, idx) => {
    const rx = tx - px * 0.22;
    const ty = idx === 0 ? 275 : 235;
    const g = ctx.createRadialGradient(rx, ty, 12, rx, ty, 125);
    g.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
    g.addColorStop(0.45, 'rgba(250, 204, 21, 0.42)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(rx, ty, 125, 0, Math.PI * 2); ctx.fill();
    // Glowing canopy silhouette
    ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.beginPath();
    ctx.arc(rx, ty, 44, 0, Math.PI * 2);
    ctx.arc(rx - 32, ty + 14, 30, 0, Math.PI * 2);
    ctx.arc(rx + 34, ty + 12, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(217, 119, 6, 0.55)';
    ctx.fillRect(rx - 7, ty + 25, 14, 75);
  });

  // Distant Gothic Raya Lucaria-style Academy Cathedral Citadel rising dead-center in the fog!
  const cx = 1200 - px * 0.25;
  ctx.fillStyle = '#536485';
  ctx.beginPath();
  ctx.moveTo(cx - 190, 680); ctx.lineTo(cx - 155, 360); ctx.lineTo(cx - 125, 385);
  ctx.lineTo(cx - 110, 250); ctx.lineTo(cx - 95, 360); ctx.lineTo(cx - 55, 290);
  ctx.lineTo(cx - 25, 160); ctx.lineTo(cx, 115); ctx.lineTo(cx + 25, 160);
  ctx.lineTo(cx + 55, 290); ctx.lineTo(cx + 95, 235); ctx.lineTo(cx + 115, 360);
  ctx.lineTo(cx + 165, 345); ctx.lineTo(cx + 195, 680);
  ctx.closePath();
  ctx.fill();
  // Glowing blue glintstone cathedral windows
  ctx.fillStyle = 'rgba(125, 211, 252, 0.6)';
  [-70, -24, 0, 24, 70].forEach(ox => {
    ctx.fillRect(cx + ox - 3, 285 + Math.abs(ox) * 0.8, 6, 22);
  });

  // Distant arched stone aqueduct silhouette on the right
  const aqX = 1860 - px * 0.3;
  ctx.fillStyle = '#475572';
  ctx.fillRect(aqX, 340, 360, 260);
  ctx.fillStyle = '#8aa0c2';
  for (let a = 0; a < 4; a++) {
    ctx.beginPath();
    ctx.arc(aqX + 46 + a * 88, 480, 28, Math.PI, 0);
    ctx.lineTo(aqX + 74 + a * 88, 600);
    ctx.lineTo(aqX + 18 + a * 88, 600);
    ctx.closePath();
    ctx.fill();
  }

  // Jagged Liurnia Slate Cliff Crags on left & right foreground silhouettes
  ctx.fillStyle = '#2d3952';
  [[0, 340, 280], [2120, 340, 280], [320, 480, 180], [1890, 480, 180]].forEach(([rx, topY, w]) => {
    ctx.beginPath();
    ctx.moveTo(rx, GROUND_Y); ctx.lineTo(rx + w * 0.2, topY + 60);
    ctx.lineTo(rx + w * 0.5, topY); ctx.lineTo(rx + w * 0.85, topY + 75);
    ctx.lineTo(rx + w, GROUND_Y); ctx.closePath();
    ctx.fill();
  });

  // Rolling Misty Lake Fog Band drifting gently across the valley floor
  const mist = ctx.createLinearGradient(0, 520, 0, GROUND_Y);
  mist.addColorStop(0, 'rgba(199, 213, 232, 0)');
  mist.addColorStop(0.55, 'rgba(199, 213, 232, 0.52)');
  mist.addColorStop(1, 'rgba(148, 174, 206, 0.82)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 520, WORLD_W, GROUND_Y - 520);

  // Autumn golden-amber shrubs perched along cliff edges (matching Elden-Ring-01.jpg!)
  [140, 510, 910, 1490, 1890, 2240].forEach(bx => {
    drawCircle(ctx, bx, GROUND_Y - 12, 18, '#d97706', 2.4);
    drawCircle(ctx, bx + 14, GROUND_Y - 8, 13, '#f59e0b', 2.2);
  });

  // Drifting blue glintstone motes
  for (let i = 0; i < 24; i++) {
    const mx = ((i * 139 + time * 10) % WORLD_W);
    const my = 180 + (i * 61) % 520 + Math.sin(time * 1.8 + i) * 16;
    ctx.fillStyle = `rgba(186, 230, 253, ${(0.28 + 0.35 * Math.sin(time * 2.5 + i)).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawErdtreeBackdrop(ctx, _map, cam, time) {
  // Inspired by images.jpg — Colossal Golden World Tree (Erdtree) pouring diagonal sunbeams through emerald mist!
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#13312b');
  sky.addColorStop(0.45, '#265c50');
  sky.addColorStop(0.78, '#4e8c77');
  sky.addColorStop(1, '#204239');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  const cx = 1200 - cam.x * 0.14 + 168;

  // Radiant golden-white core halo behind the Erdtree
  const halo = ctx.createRadialGradient(cx, 250, 30, cx, 250, 580);
  halo.addColorStop(0, 'rgba(255, 251, 214, 0.96)');
  halo.addColorStop(0.32, 'rgba(253, 224, 71, 0.56)');
  halo.addColorStop(0.68, 'rgba(134, 239, 172, 0.18)');
  halo.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Iconic Diagonal God-Rays piercing down from the Erdtree crown!
  ctx.save();
  for (let i = -6; i <= 6; i++) {
    const pulse = 0.08 + 0.05 * Math.sin(time * 1.3 + i * 0.9);
    ctx.fillStyle = `rgba(254, 249, 195, ${pulse.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(cx + i * 28, 170);
    ctx.lineTo(cx + i * 28 + 26, 170);
    ctx.lineTo(cx + i * 165 + 75, GROUND_Y);
    ctx.lineTo(cx + i * 165 - 15, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Colossal Erdtree Trunk & Sweeping Golden Canopy
  ctx.fillStyle = '#385e52';
  ctx.beginPath();
  ctx.moveTo(cx - 210, GROUND_Y);
  ctx.quadraticCurveTo(cx - 95, 520, cx - 72, 240);
  ctx.lineTo(cx + 72, 240);
  ctx.quadraticCurveTo(cx + 95, 520, cx + 210, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  // Illuminated trunk core
  const trunkGlow = ctx.createLinearGradient(cx - 65, 240, cx + 65, 240);
  trunkGlow.addColorStop(0, 'rgba(253,224,71,0.12)');
  trunkGlow.addColorStop(0.5, 'rgba(254,249,195,0.65)');
  trunkGlow.addColorStop(1, 'rgba(253,224,71,0.12)');
  ctx.fillStyle = trunkGlow;
  ctx.fillRect(cx - 65, 240, 130, GROUND_Y - 240);

  // Massive Golden Leaf Crown arching across the upper sky
  const crownNodes = [
    [-340, 110, 175], [-170, 55, 200], [0, 35, 225], [170, 55, 200], [340, 110, 175],
    [-480, 155, 130], [480, 155, 130]
  ];
  crownNodes.forEach(([ox, oy, r]) => {
    ctx.fillStyle = 'rgba(217, 169, 44, 0.45)';
    ctx.beginPath(); ctx.arc(cx + ox, oy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.36)';
    ctx.beginPath(); ctx.arc(cx + ox * 0.75, oy + 20, r * 0.72, 0, Math.PI * 2); ctx.fill();
  });

  // Crumbling Ancient Stone Temple Ruins on Left & Right Distant Cliffs
  [230, 2170].forEach((tx, idx) => {
    const dir = idx === 0 ? 1 : -1;
    ctx.fillStyle = '#24453d';
    ctx.fillRect(tx - 95, 420, 190, 350);
    for (let c = 0; c < 4; c++) {
      const colX = tx - 75 + c * 42;
      const colH = 95 + ((c * 19) % 45);
      ctx.fillStyle = '#335c51';
      ctx.fillRect(colX, 420 - colH, 20, colH);
    }
    ctx.fillStyle = '#1b362f';
    ctx.beginPath();
    ctx.moveTo(tx - 150, GROUND_Y); ctx.lineTo(tx + dir * 160, GROUND_Y);
    ctx.lineTo(tx + dir * 60, 560); ctx.lineTo(tx - 150, 520);
    ctx.closePath(); ctx.fill();
  });

  // Falling golden Erdtree leaves
  for (let i = 0; i < 30; i++) {
    const lx = ((i * 113 + time * 18) % WORLD_W);
    const ly = ((i * 67 + time * 32) % (GROUND_Y - 40));
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(time * 2 + i);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
    ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawAltusBackdrop(ctx, _map, cam, time) {
  // Inspired by x7camhijnxp81.jpg — Swirling Golden-Ochre Sky, Jagged Black-Slate Peaks, Spectral Banner Obelisks!
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#6e470b');
  sky.addColorStop(0.35, '#b87d14');
  sky.addColorStop(0.70, '#e5ba54');
  sky.addColorStop(1, '#a66b28');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  const px = cam.x * 0.18;

  // Swirling amber storm clouds
  ctx.fillStyle = 'rgba(92, 54, 12, 0.34)';
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 340 - px * 0.3) % (WORLD_W + 400) + WORLD_W + 400) % (WORLD_W + 400) - 200;
    const cy = 85 + (i % 3) * 65;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 175, 48, -0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint golden rainbow arc on right sky (exact detail from x7camhijnxp81.jpg!)
  ctx.save();
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.25)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(1980 - px * 0.2, 560, 440, Math.PI * 1.12, Math.PI * 1.72);
  ctx.stroke();
  ctx.restore();

  // Jagged leaning black-slate volcanic mountain crags on the left-center (exact silhouette from x7camhijnxp81.jpg!)
  ctx.fillStyle = '#3c382c';
  const peaks = [
    [160, 145, 290], [360, 210, 260], [560, 285, 230], [790, 390, 210], [1030, 445, 190]
  ];
  peaks.forEach(([mx, topY, w]) => {
    const rx = mx - px * 0.28;
    ctx.beginPath();
    ctx.moveTo(rx - w * 0.5, GROUND_Y);
    ctx.lineTo(rx - w * 0.15, topY + 70);
    ctx.lineTo(rx + w * 0.22, topY); // leaning sharply right!
    ctx.lineTo(rx + w * 0.52, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Lit ochre edge highlight
    ctx.fillStyle = '#6b5c3e';
    ctx.beginPath();
    ctx.moveTo(rx + w * 0.22, topY);
    ctx.lineTo(rx + w * 0.30, topY + 130);
    ctx.lineTo(rx + w * 0.08, topY + 120);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3c382c';
  });

  // Distant Fortified Golden Citadel Walls on the far right ridge
  const fortX = 1860 - px * 0.25;
  ctx.fillStyle = '#4f422b';
  ctx.fillRect(fortX, 340, 460, 430);
  for (let b = 0; b < 9; b++) {
    ctx.fillRect(fortX + b * 50, 315, 30, 28);
  }
  ctx.fillRect(fortX + 120, 250, 95, 95);
  ctx.fillRect(fortX + 275, 270, 75, 75);

  // Ethereal Glowing Golden Spectral Banner Pillars rising vertically into the sky!
  [1480, 1810, 2140].forEach((bx, idx) => {
    const rx = bx - px * 0.22;
    const h = 340 - idx * 25;
    const topY = 580 - h;
    const alpha = 0.24 + 0.08 * Math.sin(time * 2.2 + idx);
    const bg = ctx.createLinearGradient(rx, topY, rx, 620);
    bg.addColorStop(0, `rgba(255, 251, 214, ${(alpha * 1.6).toFixed(2)})`);
    bg.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(rx - 18, topY, 36, h + 40);
    ctx.strokeStyle = `rgba(254, 249, 195, ${(alpha * 2.1).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(rx, topY - 22); ctx.lineTo(rx + 18, topY + 4);
    ctx.lineTo(rx, topY + 26); ctx.lineTo(rx - 18, topY + 4); ctx.closePath();
    ctx.stroke();
  });

  // Autumn golden cypress/pine trees lining the rolling ridges
  for (let tx = 110; tx < WORLD_W; tx += 155) {
    const h = 58 + (tx % 3) * 20;
    ctx.fillStyle = tx % 2 === 0 ? '#b45309' : '#d97706';
    ctx.beginPath();
    ctx.moveTo(tx, GROUND_Y - h);
    ctx.lineTo(tx - 18, GROUND_Y);
    ctx.lineTo(tx + 18, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  // Floating golden wind embers / autumn leaves
  for (let i = 0; i < 24; i++) {
    const fx = ((i * 127 + time * 42) % WORLD_W);
    const fy = 150 + (i * 59) % 540 + Math.sin(time * 3 + i) * 18;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
    ctx.beginPath(); ctx.ellipse(fx, fy, 4, 2, -0.3, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawCurrentMap(ctx, mapId, cam, time) {
  const map = getMap(mapId);

  if (map.id === 'liurnia') drawLiurniaBackdrop(ctx, map, cam, time);
  else if (map.id === 'erdtree') drawErdtreeBackdrop(ctx, map, cam, time);
  else if (map.id === 'altus') drawAltusBackdrop(ctx, map, cam, time);
  else drawVillageBackdrop(ctx, map, cam, time);

  // Draw all sloped & flat platforms
  for (const p of map.platforms) {
    drawSlopedPlatform(ctx, p, map.id);
  }

  // Draw the 2 Spawn Protection Walls (only vertical walls on the map!)
  for (const w of map.spawnWalls) {
    const accent = w.side === 'blue' ? '#38bdf8' : '#fb7185';
    drawRoundRect(ctx, w.x, w.y, w.w, w.h, 5, '#475569', 3.4);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(w.x + 4, w.y + 4, 6, w.h - 8);
    ctx.fillStyle = accent; ctx.fillRect(w.x + w.w * 0.5 - 3, w.y + 14, 6, w.h - 28);
    ctx.font = 'bold 9.5px sans-serif'; ctx.textAlign = 'center';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    const lbl = w.side === 'blue' ? 'CỨ ĐIỂM XANH' : 'CỨ ĐIỂM ĐỎ';
    ctx.strokeText(lbl, w.x + w.w * 0.5, w.y - 8);
    ctx.fillStyle = accent;
    ctx.fillText(lbl, w.x + w.w * 0.5, w.y - 8);
  }

  // Draw Wind-Rune Jump Pads
  for (const jp of map.jumpPads) {
    drawRoundRect(ctx, jp.x - 24, jp.y - 10, 48, 10, 4, '#0ea5e9', 2.8);
    const lift = (time * 40) % 24;
    ctx.strokeStyle = 'rgba(125,211,252,0.88)'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(jp.x - 10, jp.y - 12 - lift);
    ctx.lineTo(jp.x, jp.y - 20 - lift);
    ctx.lineTo(jp.x + 10, jp.y - 12 - lift);
    ctx.stroke();
  }

  // Draw Ground Floor & Thematic Stone Boulders
  ctx.fillStyle = map.groundColorTop;
  ctx.fillRect(0, GROUND_Y, WORLD_W, 18);
  ctx.fillStyle = map.groundColorDeep;
  ctx.fillRect(0, GROUND_Y + 14, WORLD_W, WORLD_H - GROUND_Y);
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(WORLD_W, GROUND_Y); ctx.stroke();

  // Carved rune boulders along ground
  const runeCol = map.id === 'altus' ? '#fbbf24' : (map.id === 'erdtree' ? '#86efac' : '#7dd3fc');
  [300, 1200, 2100].forEach(rx => {
    ctx.fillStyle = map.id === 'liurnia' ? '#475569' : '#64746c';
    ctx.beginPath();
    ctx.moveTo(rx - 32, GROUND_Y); ctx.lineTo(rx - 20, GROUND_Y - 34);
    ctx.lineTo(rx + 8, GROUND_Y - 40); ctx.lineTo(rx + 34, GROUND_Y);
    ctx.closePath();
    ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeStyle = runeCol; ctx.lineWidth = 2;
    ctx.strokeRect(rx - 9, GROUND_Y - 24, 11, 13);
  });
}
