// 4 Redesigned Spacious Sloped Maps (3400 x 1200) — Smooth Flexible Vertical Paths & Environmental Hazards!
// Max Hero Jump = ~172px (JUMP_VEL -690, GRAVITY 1380).
// Every vertical step between adjacent tiers is 95–125px so jumping UP and moving DOWN is super fluid (NO Sx2 needed!).
// - village : Làng Cổ Thần Rừng (Safe ground + Lagoon + Sloped timber bridges & stilt huts)
// - liurnia : Học Viện Sương Mù (ENTIRE BOTTOM IS DEADLY ABYSS VOID — connected multi-tier stone viaducts!)
// - erdtree : Thánh Địa Cây Thần (Safe mossy floor + Colossal golden Erdtree + stepped marble sanctuary!)
// - altus   : Cao Nguyên Hoàng Kim (CENTER BOTTOM [1140..2260] IS DEADLY VOLCANIC LAVA PIT — bridged fortress ramps!)

import { GROUND_Y } from './constants.js';

export const MAP_LIST = [
  {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    icon: '🌿',
    tag: 'Cầu gỗ dốc linh hoạt • Đầm phá 3D',
    previewGrad: 'linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)',
  },
  {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    icon: '🏰',
    tag: 'Vực sâu rơi là chết • Cầu đá Gothic',
    previewGrad: 'linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #f59e0b 100%)',
  },
  {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    icon: '🌳',
    tag: 'Đại thụ Hoàng Kim • Đền cổ bậc thang',
    previewGrad: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)',
  },
  {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    icon: '🌋',
    tag: 'Núi nham thạch giữa map • Rơi là chết',
    previewGrad: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)',
  },
];

export const MAPS = {
  // =========================================================================
  // MAP 1: Làng Cổ Thần Rừng (Flexible 110px stepped sloped timber village)
  // =========================================================================
  village: {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    biome: 'village',
    groundY: GROUND_Y,
    hasBottomVoid: false,
    lavaPit: null,
    spawnBlue: { xMin: 120, xMax: 340, y: 845 },
    spawnRed:  { xMin: 3060, xMax: 3280, y: 845 },
    platforms: [
      // Left Spawn Deck (y=855 -> easy 115px step from/to ground 1080 via lower ramp 965!)
      { x1: 60,   y1: 855, x2: 430,  y2: 855, thickness: 22, kind: 'spawn' },
      // Gentle slope down to ground floor on left side
      { x1: 430,  y1: 855, x2: 680,  y2: 965, thickness: 20, kind: 'log', railing: true },
      // Mid-left Village Hut Deck (y=745 — only 110px above spawn deck!)
      { x1: 610,  y1: 745, x2: 1120, y2: 745, thickness: 22, kind: 'log', railing: true },
      // Sloped bridge up from Hut Deck (745) -> Upper Mid Perch (630)
      { x1: 1120, y1: 745, x2: 1380, y2: 630, thickness: 22, kind: 'log', railing: true },

      // Lower mid-lagoon cross walkway (y=960 — only 120px above ground!)
      { x1: 890,  y1: 960, x2: 1360, y2: 905, thickness: 20, kind: 'log' },
      { x1: 1480, y1: 840, x2: 1920, y2: 840, thickness: 20, kind: 'log', railing: true },
      { x1: 2040, y1: 905, x2: 2510, y2: 960, thickness: 20, kind: 'log' },

      // Central Watchtower (y=520 — only 110px above 630 ramps!)
      { x1: 1470, y1: 520, x2: 1930, y2: 520, thickness: 24, kind: 'tower', railing: true },

      // Right Mirrored Sloped Bridges & Hut Deck
      { x1: 2020, y1: 630, x2: 2280, y2: 745, thickness: 22, kind: 'log', railing: true },
      { x1: 2280, y1: 745, x2: 2790, y2: 745, thickness: 22, kind: 'log', railing: true },
      { x1: 2720, y1: 965, x2: 2970, y2: 855, thickness: 20, kind: 'log', railing: true },
      { x1: 2970, y1: 855, x2: 3340, y2: 855, thickness: 22, kind: 'spawn' },
    ],
    spawnWalls: [
      { x: 392,  y: 743, w: 30, h: 112, side: 'blue' },
      { x: 2978, y: 743, w: 30, h: 112, side: 'red' },
    ],
    huts: [
      { x: 690,  y: 745, w: 355, h: 240, side: 'blue' },
      { x: 2355, y: 745, w: 355, h: 240, side: 'red' },
    ],
    jumpPads: [
      { x: 740,  y: GROUND_Y, vy: -960 },
      { x: 1420, y: GROUND_Y, vy: -990 },
      { x: 1980, y: GROUND_Y, vy: -990 },
      { x: 2660, y: GROUND_Y, vy: -960 },
    ],
    pickupLeft:  [{ x: 870, y: 705 }, { x: 1120, y: 895 }, { x: 1270, y: 635 }, { x: 1020, y: GROUND_Y - 32 }, { x: 1620, y: 800 }],
    pickupRight: [{ x: 2530, y: 705 }, { x: 2280, y: 895 }, { x: 2130, y: 635 }, { x: 2380, y: GROUND_Y - 32 }, { x: 1780, y: 800 }],
  },

  // =========================================================================
  // MAP 2: Học Viện Sương Mù — FULL BOTTOM ABYSS VOID (Fall = Instant Death!)
  // Interconnected multi-tier gothic stone bridges & aqueducts with fair jumpable gaps!
  // =========================================================================
  liurnia: {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    biome: 'liurnia',
    groundY: GROUND_Y,
    hasBottomVoid: true, // ENTIRE BOTTOM IS DEADLY CHASM!
    lavaPit: null,
    spawnBlue: { xMin: 120, xMax: 340, y: 820 },
    spawnRed:  { xMin: 3060, xMax: 3280, y: 820 },
    platforms: [
      // === LOWER MAIN STONE AQUEDUCT LINE (Primary safety deck above the abyss!) ===
      // Left Spawn Bastion (y=830) -> Sloped Viaduct down to Lower Courtyard (y=925)
      { x1: 60,   y1: 830, x2: 450,  y2: 830, thickness: 26, kind: 'stone_spawn' },
      { x1: 450,  y1: 830, x2: 680,  y2: 925, thickness: 24, kind: 'stone', railing: true },
      { x1: 680,  y1: 925, x2: 1180, y2: 925, thickness: 26, kind: 'stone' },
      // Tactical Chasm Gap #1 (1180 -> 1330 = 150px, easy jump! Max horiz jump is 320px!)
      // Central Grand Academy Bridge Plaza over the Abyss (y=915)
      { x1: 1330, y1: 915, x2: 2070, y2: 915, thickness: 28, kind: 'stone', railing: true },
      // Tactical Chasm Gap #2 (2070 -> 2220 = 150px, easy jump!)
      { x1: 2220, y1: 925, x2: 2720, y2: 925, thickness: 26, kind: 'stone' },
      { x1: 2720, y1: 925, x2: 2950, y2: 830, thickness: 24, kind: 'stone', railing: true },
      { x1: 2950, y1: 830, x2: 3340, y2: 830, thickness: 26, kind: 'stone_spawn' },

      // === MID TIER GOTHIC BRIDGES (y=800 -> y=700, smooth 105-115px jumps!) ===
      { x1: 580,  y1: 725, x2: 960,  y2: 725, thickness: 22, kind: 'stone', railing: true },
      { x1: 960,  y1: 725, x2: 1220, y2: 805, thickness: 22, kind: 'stone' },
      // Central Mid Balcony (y=790 — 125px above 915 plaza, open sides for easy drop!)
      { x1: 1460, y1: 790, x2: 1940, y2: 790, thickness: 22, kind: 'stone' },
      { x1: 2180, y1: 805, x2: 2440, y2: 725, thickness: 22, kind: 'stone' },
      { x1: 2440, y1: 725, x2: 2820, y2: 725, thickness: 22, kind: 'stone', railing: true },

      // === UPPER ACADEMY SPIRE BALCONY (y=605 -> y=515, smooth 105px steps!) ===
      { x1: 1120, y1: 665, x2: 1430, y2: 575, thickness: 22, kind: 'stone', railing: true },
      { x1: 1480, y1: 545, x2: 1920, y2: 545, thickness: 24, kind: 'stone', railing: true },
      { x1: 1970, y1: 575, x2: 2280, y2: 665, thickness: 22, kind: 'stone', railing: true },
    ],
    spawnWalls: [
      { x: 405,  y: 718, w: 30, h: 112, side: 'blue' },
      { x: 2965, y: 718, w: 30, h: 112, side: 'red' },
    ],
    huts: [],
    // Jump pads seated ON the solid stone decks (never floating in the void!)
    jumpPads: [
      { x: 820,  y: 925, vy: -860 },
      { x: 1410, y: 915, vy: -900 },
      { x: 1990, y: 915, vy: -900 },
      { x: 2580, y: 925, vy: -860 },
    ],
    pickupLeft:  [{ x: 770, y: 685 }, { x: 960, y: 885 }, { x: 1270, y: 580 }, { x: 1550, y: 750 }, { x: 1540, y: 875 }],
    pickupRight: [{ x: 2630, y: 685 }, { x: 2440, y: 885 }, { x: 2130, y: 580 }, { x: 1850, y: 750 }, { x: 1860, y: 875 }],
  },

  // =========================================================================
  // MAP 3: Thánh Địa Cây Thần (Stepped Mossy Sanctuary — Smooth 110px Tiers!)
  // =========================================================================
  erdtree: {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    biome: 'erdtree',
    groundY: GROUND_Y,
    hasBottomVoid: false,
    lavaPit: null,
    spawnBlue: { xMin: 120, xMax: 340, y: 850 },
    spawnRed:  { xMin: 3060, xMax: 3280, y: 850 },
    platforms: [
      // Left Spawn Terrace (y=860) + gentle descent ramp to mossy ground
      { x1: 60,   y1: 860, x2: 430,  y2: 860, thickness: 24, kind: 'marble_spawn' },
      { x1: 430,  y1: 860, x2: 690,  y2: 965, thickness: 22, kind: 'marble' },
      // Mid-left Temple Colonade Terrace (y=750 — 110px above spawn!)
      { x1: 610,  y1: 750, x2: 1090, y2: 750, thickness: 24, kind: 'marble', railing: true },
      // Sloped mossy stone stair ascending to Upper Erdtree Root Deck (y=635)
      { x1: 1090, y1: 750, x2: 1380, y2: 635, thickness: 22, kind: 'marble' },

      // Lower Sanctuary Root Steps (y=960 -> y=855 -> y=960)
      { x1: 880,  y1: 965, x2: 1280, y2: 890, thickness: 22, kind: 'rock' },
      { x1: 1410, y1: 845, x2: 1990, y2: 845, thickness: 24, kind: 'marble', railing: true },
      { x1: 2120, y1: 890, x2: 2520, y2: 965, thickness: 22, kind: 'rock' },

      // High Sacred Altar Bridge before the Golden Erdtree (y=530 — 105px above 635!)
      { x1: 1460, y1: 530, x2: 1940, y2: 530, thickness: 24, kind: 'marble', railing: true },

      // Right Mirrored Temple Stairs
      { x1: 2020, y1: 635, x2: 2310, y2: 750, thickness: 22, kind: 'marble' },
      { x1: 2310, y1: 750, x2: 2790, y2: 750, thickness: 24, kind: 'marble', railing: true },
      { x1: 2710, y1: 965, x2: 2970, y2: 860, thickness: 22, kind: 'marble' },
      { x1: 2970, y1: 860, x2: 3340, y2: 860, thickness: 24, kind: 'marble_spawn' },
    ],
    spawnWalls: [
      { x: 392,  y: 748, w: 30, h: 112, side: 'blue' },
      { x: 2978, y: 748, w: 30, h: 112, side: 'red' },
    ],
    huts: [],
    jumpPads: [
      { x: 750,  y: GROUND_Y, vy: -950 },
      { x: 1360, y: GROUND_Y, vy: -990 },
      { x: 2040, y: GROUND_Y, vy: -990 },
      { x: 2650, y: GROUND_Y, vy: -950 },
    ],
    pickupLeft:  [{ x: 850, y: 710 }, { x: 1090, y: 880 }, { x: 1540, y: 490 }, { x: 960, y: GROUND_Y - 32 }, { x: 1550, y: 805 }],
    pickupRight: [{ x: 2550, y: 710 }, { x: 2310, y: 880 }, { x: 1860, y: 490 }, { x: 2440, y: GROUND_Y - 32 }, { x: 1850, y: 805 }],
  },

  // =========================================================================
  // MAP 4: Cao Nguyên Hoàng Kim — CENTRAL VOLCANIC LAVA CALDERA [1140..2260]!
  // Falling into the molten lava volcano in the center bottom = Instant Death!
  // Safe solid ground on left [0..1140] & right [2260..3400] + logical lava-crossing bridges!
  // =========================================================================
  altus: {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    biome: 'altus',
    groundY: GROUND_Y,
    hasBottomVoid: false,
    lavaPit: { x1: 1140, x2: 2260 }, // CENTRAL VOLCANIC LAVA PIT — FALLING IN = INSTANT DEATH!
    spawnBlue: { xMin: 120, xMax: 340, y: 840 },
    spawnRed:  { xMin: 3060, xMax: 3280, y: 840 },
    platforms: [
      // Left Highland Spawn & Sloped Ridge descending to safe basalt shore (x=0..1140)
      { x1: 60,   y1: 850, x2: 430,  y2: 850, thickness: 24, kind: 'gold_spawn' },
      { x1: 430,  y1: 850, x2: 720,  y2: 965, thickness: 24, kind: 'ridge' },

      // Left Volcanic Rim Bastion (y=740) -> Sloped Stone Arch Crossing into Lava Zone
      { x1: 580,  y1: 740, x2: 1050, y2: 740, thickness: 22, kind: 'fortress', railing: true },
      // Lower Volcanic Basalt Stepping Bridge across the Lava Pit! (y=935 -> Central Obsidian Island y=910 -> y=935)
      { x1: 990,  y1: 955, x2: 1380, y2: 925, thickness: 24, kind: 'rock' },
      // Tactical lava vent gap (1380 -> 1510 = 130px easy jump!)
      { x1: 1510, y1: 910, x2: 1890, y2: 910, thickness: 26, kind: 'rock', railing: true },
      // Tactical lava vent gap (1890 -> 2020 = 130px easy jump!)
      { x1: 2020, y1: 925, x2: 2410, y2: 955, thickness: 24, kind: 'rock' },

      // Mid-Height Lava Viaduct Span (y=765 — safely spans over the molten caldera!)
      { x1: 1180, y1: 785, x2: 1530, y2: 745, thickness: 22, kind: 'fortress', railing: true },
      { x1: 1870, y1: 745, x2: 2220, y2: 785, thickness: 22, kind: 'fortress', railing: true },

      // Upper Golden Citadel Bridge over the Volcano (y=615 — 125px above 740!)
      { x1: 1380, y1: 615, x2: 2020, y2: 615, thickness: 24, kind: 'fortress', railing: true },

      // Right Mirrored Highland Fortress & Basalt Shore (x=2260..3400)
      { x1: 2350, y1: 740, x2: 2820, y2: 740, thickness: 22, kind: 'fortress', railing: true },
      { x1: 2680, y1: 965, x2: 2970, y2: 850, thickness: 24, kind: 'ridge' },
      { x1: 2970, y1: 850, x2: 3340, y2: 850, thickness: 24, kind: 'gold_spawn' },
    ],
    spawnWalls: [
      { x: 392,  y: 738, w: 30, h: 112, side: 'blue' },
      { x: 2978, y: 738, w: 30, h: 112, side: 'red' },
    ],
    huts: [],
    // Jump pads placed safely on solid shores & central obsidian island!
    jumpPads: [
      { x: 840,  y: GROUND_Y, vy: -950 },
      { x: 1090, y: GROUND_Y, vy: -920 },
      { x: 1700, y: 910,      vy: -900 },
      { x: 2310, y: GROUND_Y, vy: -920 },
      { x: 2560, y: GROUND_Y, vy: -950 },
    ],
    pickupLeft:  [{ x: 820, y: 700 }, { x: 1190, y: 895 }, { x: 1360, y: 720 }, { x: 1520, y: 575 }, { x: 960, y: GROUND_Y - 32 }],
    pickupRight: [{ x: 2580, y: 700 }, { x: 2210, y: 895 }, { x: 2040, y: 720 }, { x: 1880, y: 575 }, { x: 2440, y: GROUND_Y - 32 }],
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
