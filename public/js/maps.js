// 4 Grand Spacious Sloped Maps (3400 x 1200) — Strike Force Heroes Proportions!
// Single Source of Truth shared 1:1 between 2D Physics Collision & Three.js 3D Map Builder!

import { GROUND_Y } from './constants.js';

export const MAP_LIST = [
  {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    icon: '🌿',
    tag: 'Cầu gỗ dốc rộng • Đầm phá 3D',
    previewGrad: 'linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)',
  },
  {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    icon: '🏰',
    tag: 'Cầu đá cổ • Tháp Gothic 3D',
    previewGrad: 'linear-gradient(135deg, #312e81 0%, #475569 58%, #f59e0b 100%)',
  },
  {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    icon: '🌳',
    tag: 'Cây Thần Hoàng Kim • Bậc thang 3D',
    previewGrad: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)',
  },
  {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    icon: '⛰️',
    tag: 'Đỉnh núi đen • Đồi thu & cờ thần 3D',
    previewGrad: 'linear-gradient(135deg, #78350f 0%, #d97706 52%, #fef08a 100%)',
  },
];

// All maps share 3400 x 1200 world dimensions (GROUND_Y = 1080)
// Generous vertical tier separation (~140-170px, >2x hero height) & wide sightlines like SFH!
export const MAPS = {
  // =========================================================================
  // MAP 1: Làng Cổ Thần Rừng (SFH Lagoon Stilt Village — 3400x1200)
  // =========================================================================
  village: {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    biome: 'village',
    groundY: GROUND_Y,
    spawnBlue: { xMin: 120, xMax: 350, y: 760 },
    spawnRed:  { xMin: 3050, xMax: 3280, y: 760 },
    platforms: [
      // Left Spawn Deck -> Sloped Bridge up to Stilt Village Hut Deck -> Sloped Ascent to Central Watchtower
      { x1: 60,   y1: 768, x2: 450,  y2: 768, thickness: 22, kind: 'spawn' },
      { x1: 450,  y1: 768, x2: 720,  y2: 655, thickness: 22, kind: 'log', railing: true },
      { x1: 720,  y1: 655, x2: 1180, y2: 655, thickness: 22, kind: 'log', railing: true },
      { x1: 1180, y1: 655, x2: 1470, y2: 495, thickness: 22, kind: 'log', railing: true },

      // Lower Left Lagoon Sloped Walkways
      { x1: 540,  y1: 935, x2: 960,  y2: 835, thickness: 20, kind: 'log', railing: true },
      { x1: 960,  y1: 835, x2: 1380, y2: 890, thickness: 20, kind: 'log' },

      // Center Multi-Tier Bridges + High Central Sniper Watchtower
      { x1: 1410, y1: 745, x2: 1990, y2: 745, thickness: 20, kind: 'log', railing: true },
      { x1: 1460, y1: 410, x2: 1940, y2: 410, thickness: 24, kind: 'tower', railing: true },

      // Right Mirrored Sloped Bridges & Hut Deck
      { x1: 1930, y1: 495, x2: 2220, y2: 655, thickness: 22, kind: 'log', railing: true },
      { x1: 2220, y1: 655, x2: 2680, y2: 655, thickness: 22, kind: 'log', railing: true },
      { x1: 2680, y1: 655, x2: 2950, y2: 768, thickness: 22, kind: 'log', railing: true },

      // Lower Right Lagoon Walkways
      { x1: 2020, y1: 890, x2: 2440, y2: 835, thickness: 20, kind: 'log' },
      { x1: 2440, y1: 835, x2: 2860, y2: 935, thickness: 20, kind: 'log', railing: true },

      // Right Spawn Deck
      { x1: 2950, y1: 768, x2: 3340, y2: 768, thickness: 22, kind: 'spawn' },
    ],
    spawnWalls: [
      { x: 410,  y: 652, w: 32, h: 116, side: 'blue' },
      { x: 2958, y: 652, w: 32, h: 116, side: 'red' },
    ],
    // Grand SFH-proportioned huts (doorways ~100px tall = 1.55x hero height!)
    huts: [
      { x: 760,  y: 655, w: 360, h: 245, side: 'blue' },
      { x: 2280, y: 655, w: 360, h: 245, side: 'red' },
    ],
    jumpPads: [
      { x: 490,  y: GROUND_Y, vy: -920 },
      { x: 1320, y: GROUND_Y, vy: -970 },
      { x: 2080, y: GROUND_Y, vy: -970 },
      { x: 2910, y: GROUND_Y, vy: -920 },
    ],
    pickupLeft:  [{ x: 940, y: 615 }, { x: 960, y: 795 }, { x: 1330, y: 530 }, { x: 820, y: GROUND_Y - 32 }, { x: 1540, y: 705 }],
    pickupRight: [{ x: 2460, y: 615 }, { x: 2440, y: 795 }, { x: 2070, y: 530 }, { x: 2580, y: GROUND_Y - 32 }, { x: 1860, y: 705 }],
  },

  // =========================================================================
  // MAP 2: Học Viện Sương Mù (Liurnia Gothic Citadel — 3400x1200)
  // =========================================================================
  liurnia: {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    biome: 'liurnia',
    groundY: GROUND_Y,
    spawnBlue: { xMin: 120, xMax: 350, y: 745 },
    spawnRed:  { xMin: 3050, xMax: 3280, y: 745 },
    platforms: [
      { x1: 60,   y1: 752, x2: 450,  y2: 752, thickness: 24, kind: 'stone_spawn' },
      { x1: 450,  y1: 752, x2: 860,  y2: 615, thickness: 24, kind: 'stone', railing: true },
      { x1: 860,  y1: 615, x2: 1260, y2: 615, thickness: 24, kind: 'stone' },
      { x1: 1200, y1: 615, x2: 1460, y2: 455, thickness: 22, kind: 'stone' },

      // Lower misty cliff shelves
      { x1: 540,  y1: 925, x2: 1180, y2: 870, thickness: 22, kind: 'rock' },

      // Central Academy Balcony (2 Grand Tiers)
      { x1: 1340, y1: 740, x2: 2060, y2: 740, thickness: 24, kind: 'stone', railing: true },
      { x1: 1450, y1: 455, x2: 1950, y2: 455, thickness: 24, kind: 'stone', railing: true },

      // Right Mirrored Academy Viaduct
      { x1: 1940, y1: 455, x2: 2200, y2: 615, thickness: 22, kind: 'stone' },
      { x1: 2140, y1: 615, x2: 2540, y2: 615, thickness: 24, kind: 'stone' },
      { x1: 2540, y1: 615, x2: 2950, y2: 752, thickness: 24, kind: 'stone', railing: true },
      { x1: 2220, y1: 870, x2: 2860, y2: 925, thickness: 22, kind: 'rock' },
      { x1: 2950, y1: 752, x2: 3340, y2: 752, thickness: 24, kind: 'stone_spawn' },
    ],
    spawnWalls: [
      { x: 410,  y: 636, w: 32, h: 116, side: 'blue' },
      { x: 2958, y: 636, w: 32, h: 116, side: 'red' },
    ],
    huts: [],
    jumpPads: [
      { x: 490,  y: GROUND_Y, vy: -920 },
      { x: 1300, y: GROUND_Y, vy: -980 },
      { x: 2100, y: GROUND_Y, vy: -980 },
      { x: 2910, y: GROUND_Y, vy: -920 },
    ],
    pickupLeft:  [{ x: 1050, y: 575 }, { x: 880, y: 845 }, { x: 1550, y: 415 }, { x: 740, y: GROUND_Y - 32 }, { x: 1500, y: 700 }],
    pickupRight: [{ x: 2350, y: 575 }, { x: 2520, y: 845 }, { x: 1850, y: 415 }, { x: 2660, y: GROUND_Y - 32 }, { x: 1900, y: 700 }],
  },

  // =========================================================================
  // MAP 3: Thánh Địa Cây Thần (Erdtree Sanctuary — 3400x1200)
  // =========================================================================
  erdtree: {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    biome: 'erdtree',
    groundY: GROUND_Y,
    spawnBlue: { xMin: 120, xMax: 350, y: 775 },
    spawnRed:  { xMin: 3050, xMax: 3280, y: 775 },
    platforms: [
      { x1: 60,   y1: 782, x2: 450,  y2: 782, thickness: 24, kind: 'marble_spawn' },
      { x1: 450,  y1: 782, x2: 830,  y2: 640, thickness: 24, kind: 'marble' },
      { x1: 830,  y1: 640, x2: 1240, y2: 640, thickness: 24, kind: 'marble', railing: true },

      // Sacred high root-canopy sanctuary bridge
      { x1: 1020, y1: 495, x2: 1460, y2: 415, thickness: 22, kind: 'marble' },
      { x1: 1460, y1: 415, x2: 1940, y2: 415, thickness: 24, kind: 'marble', railing: true },
      { x1: 1940, y1: 415, x2: 2380, y2: 495, thickness: 22, kind: 'marble' },

      // Central altar & mossy root slopes
      { x1: 1280, y1: 810, x2: 2120, y2: 810, thickness: 24, kind: 'marble', railing: true },
      { x1: 600,  y1: 955, x2: 1140, y2: 855, thickness: 22, kind: 'rock' },
      { x1: 2260, y1: 855, x2: 2800, y2: 955, thickness: 22, kind: 'rock' },

      // Right mirrored temple steps
      { x1: 2160, y1: 640, x2: 2570, y2: 640, thickness: 24, kind: 'marble', railing: true },
      { x1: 2570, y1: 640, x2: 2950, y2: 782, thickness: 24, kind: 'marble' },
      { x1: 2950, y1: 782, x2: 3340, y2: 782, thickness: 24, kind: 'marble_spawn' },
    ],
    spawnWalls: [
      { x: 410,  y: 666, w: 32, h: 116, side: 'blue' },
      { x: 2958, y: 666, w: 32, h: 116, side: 'red' },
    ],
    huts: [],
    jumpPads: [
      { x: 500,  y: GROUND_Y, vy: -930 },
      { x: 1220, y: GROUND_Y, vy: -975 },
      { x: 2180, y: GROUND_Y, vy: -975 },
      { x: 2900, y: GROUND_Y, vy: -930 },
    ],
    pickupLeft:  [{ x: 1030, y: 600 }, { x: 880, y: 860 }, { x: 1550, y: 375 }, { x: 740, y: GROUND_Y - 32 }, { x: 1460, y: 770 }],
    pickupRight: [{ x: 2370, y: 600 }, { x: 2520, y: 860 }, { x: 1850, y: 375 }, { x: 2660, y: GROUND_Y - 32 }, { x: 1940, y: 770 }],
  },

  // =========================================================================
  // MAP 4: Cao Nguyên Hoàng Kim (Altus Plateau — 3400x1200)
  // =========================================================================
  altus: {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    biome: 'altus',
    groundY: GROUND_Y,
    spawnBlue: { xMin: 120, xMax: 350, y: 730 },
    spawnRed:  { xMin: 3050, xMax: 3280, y: 730 },
    platforms: [
      { x1: 60,   y1: 738, x2: 450,  y2: 738, thickness: 24, kind: 'gold_spawn' },
      // Sweeping autumn ridge trails dipping into central golden valley
      { x1: 450,  y1: 738, x2: 1040, y2: 885, thickness: 24, kind: 'ridge' },
      { x1: 1040, y1: 885, x2: 1560, y2: 795, thickness: 24, kind: 'ridge' },

      // High fortress ramparts & central citadel arch
      { x1: 660,  y1: 580, x2: 1220, y2: 535, thickness: 22, kind: 'fortress', railing: true },
      { x1: 1430, y1: 440, x2: 1970, y2: 440, thickness: 24, kind: 'fortress', railing: true },
      { x1: 2180, y1: 535, x2: 2740, y2: 580, thickness: 22, kind: 'fortress', railing: true },
      { x1: 1400, y1: 675, x2: 2000, y2: 675, thickness: 22, kind: 'fortress' },

      // Right sweeping autumn trail
      { x1: 1840, y1: 795, x2: 2360, y2: 885, thickness: 24, kind: 'ridge' },
      { x1: 2360, y1: 885, x2: 2950, y2: 738, thickness: 24, kind: 'ridge' },
      { x1: 2950, y1: 738, x2: 3340, y2: 738, thickness: 24, kind: 'gold_spawn' },
    ],
    spawnWalls: [
      { x: 410,  y: 622, w: 32, h: 116, side: 'blue' },
      { x: 2958, y: 622, w: 32, h: 116, side: 'red' },
    ],
    huts: [],
    jumpPads: [
      { x: 560,  y: GROUND_Y, vy: -950 },
      { x: 1340, y: GROUND_Y, vy: -985 },
      { x: 2060, y: GROUND_Y, vy: -985 },
      { x: 2840, y: GROUND_Y, vy: -950 },
    ],
    pickupLeft:  [{ x: 940, y: 515 }, { x: 1050, y: 845 }, { x: 1540, y: 400 }, { x: 820, y: GROUND_Y - 32 }, { x: 1500, y: 635 }],
    pickupRight: [{ x: 2460, y: 515 }, { x: 2350, y: 845 }, { x: 1860, y: 400 }, { x: 2580, y: GROUND_Y - 32 }, { x: 1900, y: 635 }],
  },
};

export function getMap(mapId) {
  return MAPS[mapId] || MAPS.village;
}

export function getPlatformYAt(p, x) {
  if (p.y1 === p.y2) return p.y1;
  const t = Math.max(0, Math.min(1, (x - p.x1) / (p.x2 - p.x1)));
  return p.y1 + (p.y2 - p.y1) * t;
}
