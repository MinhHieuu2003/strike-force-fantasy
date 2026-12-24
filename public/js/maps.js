// 4 Hand-Inked 2D SFH Cross-Section Maps (2400 x 1350 — Exact 16:9 1:1 Pixel Sync with public/assets/maps/*.jpg!)
// - NO Spawn Walls (removed per v8 request; spawn invulnerability + weapon picker kept!)
// - Exact platforms, sloped ramps, vertical climbable ladders, waist-high tactical covers, abyss/lava hazards & living light points!

export const MAP_LIST = [
  {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    icon: '🌿',
    tag: 'Nhà sàn cổ thụ • Cầu gỗ dốc & Đom đóm',
    img: './assets/maps/village.jpg',
    previewGrad: 'linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)',
  },
  {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    icon: '🏰',
    tag: 'Thánh đường Gothic • Thang leo & Vực sương chết',
    img: './assets/maps/liurnia.jpg',
    previewGrad: 'linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #f59e0b 100%)',
  },
  {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    icon: '🌳',
    tag: 'Đại thụ Hoàng Kim • Đền cổ 3 tầng & Thang gỗ',
    img: './assets/maps/erdtree.jpg',
    previewGrad: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)',
  },
  {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    icon: '🌋',
    tag: 'Pháo đài dung nham • Boong-ke & Hố lửa chết',
    img: './assets/maps/altus.jpg',
    previewGrad: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)',
  },
];

export const MAPS = {
  // =========================================================================
  // MAP 1: Làng Cổ Thần Rừng (village.jpg — 1344x756 -> 2400x1350 1:1 exact!)
  // =========================================================================
  village: {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    biome: 'village',
    img: './assets/maps/village.jpg',
    bounds: { minX: 42, maxX: 2358 },
    groundY: 1278,
    hasBottomVoid: false,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 140, xMax: 300, y: 856 },
    spawnRed:  { xMin: 2100, xMax: 2260, y: 856 },
    platforms: [
      // Left Stilt-Hut Sloped Timber Deck (continuous smooth curve!)
      { x1: 88,   y1: 862,  x2: 350,  y2: 855,  thickness: 26 },
      { x1: 350,  y1: 855,  x2: 650,  y2: 790,  thickness: 26 },
      { x1: 650,  y1: 790,  x2: 895,  y2: 725,  thickness: 26 },
      { x1: 895,  y1: 725,  x2: 1015, y2: 785,  thickness: 26 },

      // Lower Center Arch Timber Bridge (above wooden fence)
      { x1: 655,  y1: 1020, x2: 970,  y2: 938,  thickness: 26 },
      { x1: 970,  y1: 938,  x2: 1445, y2: 995,  thickness: 26 },

      // Central Watchtower Top Deck & Descending Ramp to Right Huts
      { x1: 1075, y1: 585,  x2: 1390, y2: 585,  thickness: 28 },
      { x1: 1390, y1: 585,  x2: 1615, y2: 718,  thickness: 26 },
      { x1: 1615, y1: 718,  x2: 1815, y2: 718,  thickness: 26 },

      // Lower Right Curved Timber Suspension Bridge
      { x1: 1595, y1: 965,  x2: 1810, y2: 1035, thickness: 26 },
      { x1: 1810, y1: 1035, x2: 2015, y2: 1020, thickness: 26 },

      // Far-Right Elevated Stilt Deck
      { x1: 1895, y1: 865,  x2: 2025, y2: 822,  thickness: 26 },
      { x1: 2025, y1: 822,  x2: 2312, y2: 868,  thickness: 26 },

      // Walkable Giant Ancient Tree Roots (Left & Right — smooth climbable oneWay slopes straight up toward decks!)
      { x1: 42,   y1: 985,  x2: 180,  y2: 1038, thickness: 22, oneWay: true },
      { x1: 180,  y1: 1038, x2: 395,  y2: 1278, thickness: 22, oneWay: true },
      { x1: 1935, y1: 1278, x2: 2205, y2: 1035, thickness: 22, oneWay: true },
      { x1: 2205, y1: 1035, x2: 2358, y2: 982,  thickness: 22, oneWay: true },

      // Walkable Ancient Carved Stone Boulders (Left & Right — climb/stand/jump straight up to timber bridges!)
      { x1: 350,  y1: 1278, x2: 470,  y2: 1138, thickness: 20, oneWay: true },
      { x1: 470,  y1: 1138, x2: 590,  y2: 1138, thickness: 20, oneWay: true },
      { x1: 590,  y1: 1138, x2: 725,  y2: 1278, thickness: 20, oneWay: true },

      { x1: 1320, y1: 1278, x2: 1460, y2: 1165, thickness: 20, oneWay: true },
      { x1: 1460, y1: 1165, x2: 1585, y2: 1165, thickness: 20, oneWay: true },
      { x1: 1585, y1: 1165, x2: 1695, y2: 1278, thickness: 20, oneWay: true },

      // Walkable Thatched Stilt-Hut Roofs (4 pitched straw roofs!)
      // Left Hut #1
      { x1: 295,  y1: 706,  x2: 445,  y2: 515,  thickness: 16, oneWay: true, roof: true },
      { x1: 445,  y1: 515,  x2: 472,  y2: 515,  thickness: 16, oneWay: true, roof: true },
      { x1: 472,  y1: 515,  x2: 575,  y2: 625,  thickness: 16, oneWay: true, roof: true },
      // Left Hut #2
      { x1: 555,  y1: 635,  x2: 705,  y2: 505,  thickness: 16, oneWay: true, roof: true },
      { x1: 705,  y1: 505,  x2: 735,  y2: 505,  thickness: 16, oneWay: true, roof: true },
      { x1: 735,  y1: 505,  x2: 855,  y2: 615,  thickness: 16, oneWay: true, roof: true },
      // Right Hut #3
      { x1: 1525, y1: 562,  x2: 1680, y2: 418,  thickness: 16, oneWay: true, roof: true },
      { x1: 1680, y1: 418,  x2: 1712, y2: 418,  thickness: 16, oneWay: true, roof: true },
      { x1: 1712, y1: 418,  x2: 1835, y2: 540,  thickness: 16, oneWay: true, roof: true },
      // Right Hut #4
      { x1: 1810, y1: 555,  x2: 1945, y2: 482,  thickness: 16, oneWay: true, roof: true },
      { x1: 1945, y1: 482,  x2: 1972, y2: 482,  thickness: 16, oneWay: true, roof: true },
      { x1: 1972, y1: 482,  x2: 2095, y2: 702,  thickness: 16, oneWay: true, roof: true },
    ],
    // NO ladders on Village — traverse naturally via tree roots, stone boulders, sloped bridges & jump pads!
    ladders: [],
    covers: [],
    jumpPads: [
      { x: 325,  y: 1278, vy: -920 },
      { x: 1180, y: 1278, vy: -880 },
      { x: 2075, y: 1278, vy: -920 },
    ],
    lights: [
      { x: 322,  y: 768, color: '#7dd3fc', r: 78, kind: 'lantern' },
      { x: 832,  y: 668, color: '#7dd3fc', r: 78, kind: 'lantern' },
      { x: 1088, y: 415, color: '#fde047', r: 85, kind: 'lantern' },
      { x: 1390, y: 415, color: '#fde047', r: 85, kind: 'lantern' },
      { x: 1555, y: 618, color: '#7dd3fc', r: 74, kind: 'lantern' },
      { x: 2080, y: 745, color: '#7dd3fc', r: 78, kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 520, y: 782 }, { x: 880, y: 922 }, { x: 820, y: 1244 }, { x: 1180, y: 552 }],
    pickupRight: [{ x: 1715, y: 684 }, { x: 1810, y: 1002 }, { x: 1760, y: 1244 }, { x: 1290, y: 552 }],
  },

  // =========================================================================
  // MAP 2: Học Viện Sương Mù (liurnia.jpg — FULL BOTTOM ABYSS VOID!)
  // =========================================================================
  liurnia: {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    biome: 'liurnia',
    img: './assets/maps/liurnia.jpg',
    bounds: { minX: 40, maxX: 2360 },
    groundY: 1275, // Death line in the twilight abyss mist!
    hasBottomVoid: true,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 80,   xMax: 240,  y: 1122 },
    spawnRed:  { xMin: 2160, xMax: 2320, y: 1122 },
    platforms: [
      // TIER 1: Bottom Stone Viaducts over Bottomless Abyss (2 symmetrical chasm gaps: 858..942 & 1458..1542)
      { x1: 20,   y1: 1122, x2: 858,  y2: 1122, thickness: 32 },
      { x1: 942,  y1: 1122, x2: 1458, y2: 1122, thickness: 32 },
      { x1: 1542, y1: 1122, x2: 2380, y2: 1122, thickness: 32 },

      // Balanced Archway Column Stepping Ledges (Tier 1 1122 -> 968 -> Tier 2 815 = 154px easy hops alongside ladders!)
      { x1: 220,  y1: 968,  x2: 365,  y2: 968,  thickness: 16, oneWay: true },
      { x1: 2035, y1: 968,  x2: 2180, y2: 968,  thickness: 16, oneWay: true },
      // Mid-Inner Pillar Stepping Ledges (Tier 1 1122 -> 968 -> Center Span 815!)
      { x1: 985,  y1: 968,  x2: 1095, y2: 968,  thickness: 16, oneWay: true },
      { x1: 1305, y1: 968,  x2: 1415, y2: 968,  thickness: 16, oneWay: true },

      // TIER 2: Outer Balconies, Sloped Ramps, Gothic Library Halls & Center Crossing
      { x1: 20,   y1: 716,  x2: 225,  y2: 716,  thickness: 26 },
      { x1: 225,  y1: 716,  x2: 435,  y2: 815,  thickness: 26 },
      { x1: 435,  y1: 815,  x2: 1136, y2: 815,  thickness: 26 },
      { x1: 1136, y1: 815,  x2: 1264, y2: 815,  thickness: 20, oneWay: true },
      { x1: 1264, y1: 815,  x2: 1965, y2: 815,  thickness: 26 },
      { x1: 1965, y1: 815,  x2: 2175, y2: 716,  thickness: 26 },
      { x1: 2175, y1: 716,  x2: 2380, y2: 716,  thickness: 26 },

      // TIER 3: High Gothic Observatory & Flanking Arched Ramps (easy 195px hop from Tier 2 OR center ladder!)
      { x1: 765,  y1: 625,  x2: 985,  y2: 515,  thickness: 26, oneWay: true },
      { x1: 985,  y1: 515,  x2: 1415, y2: 515,  thickness: 28 },
      { x1: 1415, y1: 515,  x2: 1635, y2: 625,  thickness: 26, oneWay: true },

      // Walkable Gothic Peaked Cathedral Hall Roofs (Left & Right!)
      { x1: 472,  y1: 598,  x2: 616,  y2: 392,  thickness: 18, oneWay: true, roof: true },
      { x1: 616,  y1: 392,  x2: 636,  y2: 392,  thickness: 18, oneWay: true, roof: true },
      { x1: 636,  y1: 392,  x2: 795,  y2: 598,  thickness: 18, oneWay: true, roof: true },

      { x1: 1605, y1: 598,  x2: 1764, y2: 392,  thickness: 18, oneWay: true, roof: true },
      { x1: 1764, y1: 392,  x2: 1784, y2: 392,  thickness: 18, oneWay: true, roof: true },
      { x1: 1784, y1: 392,  x2: 1928, y2: 598,  thickness: 18, oneWay: true, roof: true },
    ],
    // Exact Painted Vertical Ladders (Left Library, Center Hanging, Right Library!)
    ladders: [
      { x: 583,  w: 50, topY: 815, botY: 1122, style: 'painted' },
      { x: 1200, w: 52, topY: 515, botY: 815,  style: 'painted' },
      { x: 1817, w: 50, topY: 815, botY: 1122, style: 'painted' },
    ],
    // Exact Painted Waist-High Stone Parapets on Tier 1 Center & Tier 3 Observatory
    covers: [
      { x: 1054, y: 1084, w: 98,  h: 38 },
      { x: 1248, y: 1084, w: 98,  h: 38 },
      { x: 1044, y: 477,  w: 104, h: 38 },
      { x: 1252, y: 477,  w: 104, h: 38 },
    ],
    jumpPads: [],
    lights: [
      { x: 1006, y: 444, color: '#38bdf8', r: 105, kind: 'brazier' },
      { x: 1394, y: 444, color: '#38bdf8', r: 105, kind: 'brazier' },
      { x: 166,  y: 922, color: '#67e8f9', r: 78,  kind: 'lantern' },
      { x: 484,  y: 962, color: '#67e8f9', r: 70,  kind: 'lantern' },
      { x: 706,  y: 962, color: '#fde68a', r: 70,  kind: 'lantern' },
      { x: 634,  y: 610, color: '#67e8f9', r: 76,  kind: 'lantern' },
      { x: 1766, y: 610, color: '#67e8f9', r: 76,  kind: 'lantern' },
      { x: 1694, y: 962, color: '#fde68a', r: 70,  kind: 'lantern' },
      { x: 1916, y: 962, color: '#67e8f9', r: 70,  kind: 'lantern' },
      { x: 2234, y: 922, color: '#67e8f9', r: 78,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 660, y: 782 }, { x: 460, y: 1088 }, { x: 1080, y: 1088 }, { x: 1120, y: 482 }],
    pickupRight: [{ x: 1740, y: 782 }, { x: 1940, y: 1088 }, { x: 1320, y: 1088 }, { x: 1280, y: 482 }],
  },

  // =========================================================================
  // MAP 3: Thánh Địa Cây Thần (erdtree.jpg — Tightened Bottom Cobblestone Lane + Branching Stairs!)
  // =========================================================================
  erdtree: {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    biome: 'erdtree',
    img: './assets/maps/erdtree.jpg',
    bounds: { minX: 115, maxX: 2285 },
    groundY: 1238, // Exact center of bottom cobblestone path flush with archways, ladder & stair feet!
    hasBottomVoid: false,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 135,  xMax: 295,  y: 1238 },
    spawnRed:  { xMin: 2105, xMax: 2265, y: 1238 },
    platforms: [
      // Outer Vault Roofs (left & right corners)
      { x1: 110,  y1: 898,  x2: 496,  y2: 898,  thickness: 28 },
      { x1: 1904, y1: 898,  x2: 2290, y2: 898,  thickness: 28 },

      // Low Landings & Branching Stone Stairs (A/D passes straight past bottom; W+A/D climbs UP; S+A/D descends DOWN!)
      { x1: 495,  y1: 1062, x2: 710,  y2: 1062, thickness: 24, oneWay: true },
      { x1: 540,  y1: 1062, x2: 795,  y2: 1238, thickness: 22, oneWay: true, branchStair: true },
      { x1: 1690, y1: 1062, x2: 1905, y2: 1062, thickness: 24, oneWay: true },
      { x1: 1605, y1: 1238, x2: 1860, y2: 1062, thickness: 22, oneWay: true, branchStair: true },

      // TIER 1: Central Platform & Sloped Tree-Root Bridges
      { x1: 685,  y1: 1062, x2: 910,  y2: 955,  thickness: 22, oneWay: true },
      { x1: 910,  y1: 955,  x2: 1490, y2: 955,  thickness: 26 },
      { x1: 1490, y1: 955,  x2: 1715, y2: 1062, thickness: 22, oneWay: true },

      // Mid-Pillar Stone Stepping Ledges (Tier 1 955 -> 795 -> Tier 3 Altar 632)
      { x1: 1020, y1: 795,  x2: 1135, y2: 795,  thickness: 16, oneWay: true },
      { x1: 1265, y1: 795,  x2: 1380, y2: 795,  thickness: 16, oneWay: true },

      // TIER 2: Flanking Marble Temples & Vault-to-Temple Stairs
      { x1: 315,  y1: 898,  x2: 495,  y2: 740,  thickness: 22, oneWay: true },
      { x1: 475,  y1: 740,  x2: 810,  y2: 740,  thickness: 26 },
      { x1: 1590, y1: 740,  x2: 1925, y2: 740,  thickness: 26 },
      { x1: 1905, y1: 740,  x2: 2085, y2: 898,  thickness: 22, oneWay: true },

      // TIER 3: Central Sacred Golden Altar & Upper Root Bridges
      { x1: 810,  y1: 740,  x2: 990,  y2: 632,  thickness: 22, oneWay: true },
      { x1: 990,  y1: 632,  x2: 1410, y2: 632,  thickness: 28 },
      { x1: 1410, y1: 632,  x2: 1590, y2: 740,  thickness: 22, oneWay: true },

      // Walkable Flat Mossy Marble Temple Roofs (Left & Right — reachable cleanly from Altar / Root Bridges!)
      { x1: 356,  y1: 466,  x2: 418,  y2: 424,  thickness: 20, oneWay: true, roof: true },
      { x1: 418,  y1: 424,  x2: 682,  y2: 424,  thickness: 20, oneWay: true, roof: true },
      { x1: 682,  y1: 424,  x2: 744,  y2: 466,  thickness: 20, oneWay: true, roof: true },

      { x1: 1656, y1: 466,  x2: 1718, y2: 424,  thickness: 20, oneWay: true, roof: true },
      { x1: 1718, y1: 424,  x2: 1982, y2: 424,  thickness: 20, oneWay: true, roof: true },
      { x1: 1982, y1: 424,  x2: 2044, y2: 466,  thickness: 20, oneWay: true, roof: true },
    ],
    // Exact Painted Wooden Ladders!
    ladders: [
      { x: 1200, w: 50, topY: 955, botY: 1238, style: 'painted' },
      { x: 640,  w: 50, topY: 740, botY: 1062, style: 'painted' },
      { x: 1760, w: 50, topY: 740, botY: 1062, style: 'painted' },
      { x: 1322, w: 50, topY: 632, botY: 955,  style: 'painted' },
    ],
    // Exact Painted Waist-High Wood Barricades & Central Altar Stone
    covers: [
      { x: 825,  y: 1200, w: 140, h: 38 },
      { x: 1435, y: 1200, w: 140, h: 38 },
      { x: 1138, y: 594,  w: 124, h: 38 },
    ],
    jumpPads: [],
    lights: [
      { x: 1088, y: 575,  color: '#fbbf24', r: 108, kind: 'brazier' },
      { x: 1312, y: 575,  color: '#fbbf24', r: 108, kind: 'brazier' },
      { x: 266,  y: 1022, color: '#fde68a', r: 80,  kind: 'lantern' },
      { x: 568,  y: 560,  color: '#fde68a', r: 82,  kind: 'lantern' },
      { x: 1832, y: 560,  color: '#fde68a', r: 82,  kind: 'lantern' },
      { x: 2134, y: 1022, color: '#fde68a', r: 80,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 640, y: 706 }, { x: 1050, y: 922 }, { x: 680, y: 1204 }, { x: 1090, y: 598 }],
    pickupRight: [{ x: 1760, y: 706 }, { x: 1350, y: 922 }, { x: 1720, y: 1204 }, { x: 1310, y: 598 }],
  },

  // =========================================================================
  // MAP 4: Cao Nguyên Hoàng Kim (altus.jpg — Tightened Castle Courtyard Bounds & Bunker Floor!)
  // =========================================================================
  altus: {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    biome: 'altus',
    img: './assets/maps/altus.jpg',
    bounds: { minX: 220, maxX: 2180 }, // Bounded tightly inside the stone castle fortress walls!
    groundY: 1198, // Exact level of bunker doorway floors & basalt shore walkways!
    hasBottomVoid: false,
    lavaPit: { x1: 815, x2: 1585, deathY: 1265 }, // Falling into lava gap = INSTANT DEATH!
    spawnWalls: [],
    spawnBlue: { xMin: 240,  xMax: 390,  y: 1198 },
    spawnRed:  { xMin: 2010, xMax: 2160, y: 1198 },
    platforms: [
      // Central Obsidian Stepping Island safely sitting in the middle of the Lava Pit!
      { x1: 1055, y1: 1210, x2: 1345, y2: 1210, thickness: 48 },

      // Left & Right Stone Bunker Roofs + Walkable Wooden Crate Steps alongside Bunkers (1198 -> 1110 -> 1005!)
      { x1: 220,  y1: 1110, x2: 310,  y2: 1110, thickness: 18, oneWay: true },
      { x1: 2090, y1: 1110, x2: 2180, y2: 1110, thickness: 18, oneWay: true },
      { x1: 295,  y1: 1005, x2: 635,  y2: 1005, thickness: 28 },
      { x1: 1765, y1: 1005, x2: 2105, y2: 1005, thickness: 28 },

      // Watchtower Cross-Brace Jump Steps (Bunker Roof 1005 -> 862 -> Watchtower 720)
      { x1: 390,  y1: 862,  x2: 655,  y2: 862,  thickness: 16, oneWay: true },
      { x1: 1745, y1: 862,  x2: 2010, y2: 862,  thickness: 16, oneWay: true },

      // TIER 1: Wooden Siege Ramps & Split Lava-Crossing Bridge (center drop gap 1142..1258!)
      { x1: 625,  y1: 1005, x2: 842,  y2: 895,  thickness: 22, oneWay: true },
      { x1: 842,  y1: 895,  x2: 1142, y2: 895,  thickness: 28 },
      { x1: 1258, y1: 895,  x2: 1558, y2: 895,  thickness: 28 },
      { x1: 1558, y1: 895,  x2: 1775, y2: 1005, thickness: 22, oneWay: true },

      // TIER 2: Twin Timber Watchtower Platforms
      { x1: 365,  y1: 720,  x2: 685,  y2: 720,  thickness: 26 },
      { x1: 1715, y1: 720,  x2: 2035, y2: 720,  thickness: 26 },

      // TIER 3: High Golden Citadel Arch Bridge & Chained Side Arches
      { x1: 685,  y1: 720,  x2: 922,  y2: 595,  thickness: 26, oneWay: true },
      { x1: 922,  y1: 595,  x2: 1478, y2: 595,  thickness: 30 },
      { x1: 1478, y1: 595,  x2: 1715, y2: 720,  thickness: 26, oneWay: true },

      // Walkable Wooden Shingle Watchtower Pyramidal Roofs (Left & Right!)
      { x1: 356,  y1: 568,  x2: 505,  y2: 452,  thickness: 16, oneWay: true, roof: true },
      { x1: 505,  y1: 452,  x2: 528,  y2: 452,  thickness: 16, oneWay: true, roof: true },
      { x1: 528,  y1: 452,  x2: 676,  y2: 568,  thickness: 16, oneWay: true, roof: true },

      { x1: 1724, y1: 568,  x2: 1872, y2: 452,  thickness: 16, oneWay: true, roof: true },
      { x1: 1872, y1: 452,  x2: 1895, y2: 452,  thickness: 16, oneWay: true, roof: true },
      { x1: 1895, y1: 452,  x2: 2044, y2: 568,  thickness: 16, oneWay: true, roof: true },
    ],
    // Exact Painted Vertical Wooden Ladders (5 ladders!)
    ladders: [
      { x: 524,  w: 50, topY: 1005, botY: 1198, style: 'painted' },
      { x: 482,  w: 50, topY: 720,  botY: 1005, style: 'painted' },
      { x: 1428, w: 50, topY: 595,  botY: 895,  style: 'painted' },
      { x: 1876, w: 50, topY: 1005, botY: 1198, style: 'painted' },
      { x: 1918, w: 50, topY: 720,  botY: 1005, style: 'painted' },
    ],
    // Exact Painted Waist-High Covers (Obsidian Island, Bridge Crates, Citadel Battlements!)
    covers: [
      { x: 1085, y: 1172, w: 92,  h: 38 },
      { x: 1223, y: 1172, w: 92,  h: 38 },
      { x: 1030, y: 857,  w: 86,  h: 38 },
      { x: 1284, y: 857,  w: 86,  h: 38 },
      { x: 1045, y: 557,  w: 125, h: 38 },
      { x: 1230, y: 557,  w: 125, h: 38 },
    ],
    jumpPads: [],
    lights: [
      { x: 980,  y: 556,  color: '#fb923c', r: 115, kind: 'brazier' },
      { x: 1422, y: 556,  color: '#fb923c', r: 115, kind: 'brazier' },
      { x: 454,  y: 1085, color: '#fde68a', r: 78,  kind: 'lantern' },
      { x: 662,  y: 616,  color: '#fde68a', r: 72,  kind: 'lantern' },
      { x: 1738, y: 616,  color: '#fde68a', r: 72,  kind: 'lantern' },
      { x: 1946, y: 1085, color: '#fde68a', r: 78,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 520, y: 686 }, { x: 970, y: 862 }, { x: 460, y: 972 }, { x: 1120, y: 562 }],
    pickupRight: [{ x: 1880, y: 686 }, { x: 1430, y: 862 }, { x: 1940, y: 972 }, { x: 1280, y: 562 }],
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
