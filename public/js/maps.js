// 6 Hand-Inked 2D SFH Cross-Section Maps (2400 x 1350 — Exact 16:9 1:1 Pixel Sync with public/assets/maps/*.jpg!)
// - NO Spawn Walls (removed per v8 request; spawn invulnerability + weapon picker kept!)
// - Exact platforms, sloped ramps, vertical climbable ladders, waist-high tactical covers, abyss/lava hazards & living light points!

export const MAP_LIST = [
  {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    icon: '🌿',
    tag: 'Nhà sàn cổ thụ • Mái tranh, cầu gỗ dốc & Đom đóm',
    img: './assets/maps/village.jpg?v=17',
    previewGrad: 'linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)',
  },
  {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    icon: '🏰',
    tag: 'Tháp vòm Gothic lệch tầng tự nhiên • Mái đá leo, thang sắt, cột gió & Vực chết',
    img: './assets/maps/liurnia.jpg?v=22',
    previewGrad: 'linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #38bdf8 100%)',
  },
  {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    icon: '🌳',
    tag: 'Đại Cổ Thụ Hoàng Kim tán phủ tầng trên • 2 cánh lệch tầng, 1 thang thân cây & Lá vàng rơi',
    img: './assets/maps/erdtree.jpg?v=22',
    previewGrad: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)',
  },
  {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    icon: '🌋',
    tag: 'Pháo đài lệch tầng bất đối xứng • Chòi gỗ, xích sắt leo, 2 đảo đá & Hố dung nham',
    img: './assets/maps/altus.jpg?v=22',
    previewGrad: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)',
  },
  {
    id: 'mountaintop',
    name: 'Đỉnh Băng Cự Nhân',
    icon: '❄️',
    tag: 'Cầu cổ vực băng bất đối xứng • Tháp băng phủ tuyết, bánh răng cổ, bão tuyết & Vực chết',
    img: './assets/maps/mountaintop.jpg?v=22',
    previewGrad: 'linear-gradient(135deg, #0f172a 0%, #3b556b 50%, #bae6fd 100%)',
  },
  {
    id: 'farum',
    name: 'Đảo Thiên Không',
    icon: '🌪️',
    tag: 'Quần đảo bay lệch tầng tự nhiên • Cột gió trời, cưỡi 2 Rồng Gió Xanh & Sấm sét',
    img: './assets/maps/farum.jpg?v=22',
    previewGrad: 'linear-gradient(135deg, #451a03 0%, #b45309 50%, #fde68a 100%)',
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
    img: './assets/maps/village.jpg?v=17',
    bounds: { minX: 42, maxX: 2358 },
    groundY: 1278,
    hasBottomVoid: false,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 140, xMax: 300, y: 856 },
    spawnRed:  { xMin: 2100, xMax: 2260, y: 856 },
    platforms: [
      // Left Stilt-Hut Sloped Timber Deck (100% SOLID — starts at x=110 so left tree root clears corner cleanly!)
      { x1: 110,  y1: 862,  x2: 350,  y2: 855,  thickness: 28 },
      { x1: 350,  y1: 855,  x2: 650,  y2: 790,  thickness: 28 },
      { x1: 650,  y1: 790,  x2: 895,  y2: 725,  thickness: 28 },
      { x1: 895,  y1: 725,  x2: 1015, y2: 785,  thickness: 28 },

      // Lower Center Arch Timber Bridge (100% SOLID above wooden fence!)
      { x1: 655,  y1: 1020, x2: 970,  y2: 938,  thickness: 28 },
      { x1: 970,  y1: 938,  x2: 1445, y2: 995,  thickness: 28 },

      // Central Watchtower Top Deck & Descending Ramp to Right Huts (100% SOLID!)
      { x1: 1075, y1: 585,  x2: 1390, y2: 585,  thickness: 30 },
      { x1: 1390, y1: 585,  x2: 1615, y2: 718,  thickness: 28 },
      { x1: 1615, y1: 718,  x2: 1815, y2: 718,  thickness: 28 },

      // Lower Right Curved Timber Suspension Bridge (100% SOLID!)
      { x1: 1595, y1: 965,  x2: 1810, y2: 1035, thickness: 28 },
      { x1: 1810, y1: 1035, x2: 2015, y2: 1020, thickness: 28 },

      // Far-Right Elevated Stilt Deck (100% SOLID — ends at x=2290 so right tree root clears corner cleanly!)
      { x1: 1895, y1: 865,  x2: 2025, y2: 822,  thickness: 28 },
      { x1: 2025, y1: 822,  x2: 2290, y2: 868,  thickness: 28 },

      // Walkable Ground-Level Ancient Tree Roots (Left & Right — resting on ground, NOT overhead ceilings!)
      { x1: 42,   y1: 985,  x2: 180,  y2: 1038, thickness: 22, oneWay: true },
      { x1: 180,  y1: 1038, x2: 395,  y2: 1278, thickness: 22, oneWay: true },
      { x1: 1935, y1: 1278, x2: 2205, y2: 1035, thickness: 22, oneWay: true },
      { x1: 2205, y1: 1035, x2: 2358, y2: 982,  thickness: 22, oneWay: true },

      // Walkable Ground-Level Carved Stone Boulders (Left & Right — hop cleanly into open gaps!)
      { x1: 350,  y1: 1278, x2: 470,  y2: 1138, thickness: 20, oneWay: true },
      { x1: 470,  y1: 1138, x2: 590,  y2: 1138, thickness: 20, oneWay: true },
      { x1: 590,  y1: 1138, x2: 725,  y2: 1278, thickness: 20, oneWay: true },

      { x1: 1320, y1: 1278, x2: 1460, y2: 1152, thickness: 20, oneWay: true },
      { x1: 1460, y1: 1152, x2: 1585, y2: 1152, thickness: 20, oneWay: true },
      { x1: 1585, y1: 1152, x2: 1695, y2: 1278, thickness: 20, oneWay: true },

      // 100% SOLID Thatched Stilt-Hut Roofs (NO jumping straight up through roofs — jump in from outer left/right corners!)
      // Left Hut #1 (Jump in from open left deck x<295 -> left eave 295,706)
      { x1: 295,  y1: 706,  x2: 445,  y2: 515,  thickness: 20, ceilY: 706, roof: true },
      { x1: 445,  y1: 515,  x2: 472,  y2: 515,  thickness: 20, ceilY: 688, roof: true },
      { x1: 472,  y1: 515,  x2: 575,  y2: 625,  thickness: 20, ceilY: 676, roof: true },
      // Left Hut #2 (Jump in from open bridge crest x>855 -> right eave 855,615)
      { x1: 555,  y1: 635,  x2: 705,  y2: 505,  thickness: 20, ceilY: 646, roof: true },
      { x1: 705,  y1: 505,  x2: 735,  y2: 505,  thickness: 20, ceilY: 636, roof: true },
      { x1: 735,  y1: 505,  x2: 855,  y2: 615,  thickness: 20, ceilY: 624, roof: true },
      // Right Hut #3 (Jump in from Center Watchtower / ramp x<1525 -> left eave 1525,562)
      { x1: 1525, y1: 562,  x2: 1680, y2: 418,  thickness: 20, ceilY: 574, roof: true },
      { x1: 1680, y1: 418,  x2: 1712, y2: 418,  thickness: 20, ceilY: 566, roof: true },
      { x1: 1712, y1: 418,  x2: 1835, y2: 540,  thickness: 20, ceilY: 566, roof: true },
      // Right Hut #4 (Walk over from Hut #3 OR jump in from open right deck x>2095 -> right eave 2095,692)
      { x1: 1810, y1: 555,  x2: 1945, y2: 486,  thickness: 20, ceilY: 620, roof: true },
      { x1: 1945, y1: 486,  x2: 1972, y2: 486,  thickness: 20, ceilY: 642, roof: true },
      { x1: 1972, y1: 486,  x2: 2095, y2: 692,  thickness: 22, ceilY: 692, roof: true },
    ],
    // NO ladders on Village — traverse naturally via tree roots, stone boulders, sloped bridges & open-shaft jump pads!
    ladders: [],
    // Solid hanging central wooden pillar beneath Watchtower (y=612..916 -> blocks standing heroes & projectiles; hold S to crouch-crawl cleanly underneath!)
    walls: [
      { x: 1196, y: 612, w: 70, h: 304 },
    ],
    covers: [],
    jumpPads: [
      { x: 1048, y: 948,  vy: -900 }, // Open center shaft up toward Center Watchtower & Left Deck!
      { x: 1522, y: 1152, vy: -920 }, // Open center-right shaft atop boulder up toward Mid Bridges!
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
  // MAP 2: Học Viện Sương Mù (liurnia.jpg — Asymmetric Natural Staggered Gothic Tiers + Belfry Roofs + Mist Wind Columns!)
  // =========================================================================
  liurnia: {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    biome: 'liurnia',
    img: './assets/maps/liurnia.jpg?v=22',
    bounds: { minX: 48, maxX: 2352 },
    groundY: 1315, // Lethal moonlit abyss mist!
    hasBottomVoid: true,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 140,  xMax: 420,  y: 1054 },
    spawnRed:  { xMin: 1960, xMax: 2250, y: 984 },
    platforms: [
      // TIER 1: Asymmetric Staggered Floating Gothic Arch Islands (Left LOW 1054, Center-Left MID 962, Right HIGH 984!)
      { x1: 88,   y1: 1054, x2: 752,  y2: 1054, thickness: 36 },
      { x1: 818,  y1: 962,  x2: 1396, y2: 962,  thickness: 36 },
      { x1: 1628, y1: 984,  x2: 2338, y2: 984,  thickness: 36 },

      // TIER 2: Non-Parallel Floating Gothic Galleries (Left 690, Center-Right 624, Right High 618!)
      { x1: 152,  y1: 690,  x2: 780,  y2: 690,  thickness: 32 },
      { x1: 1094, y1: 624,  x2: 1582, y2: 624,  thickness: 32 },
      { x1: 1622, y1: 618,  x2: 2240, y2: 618,  thickness: 32 },

      // TIER 3: Off-Center High Gothic Observatory Arch Bridge (shifted RIGHT, y=362!)
      { x1: 874,  y1: 362,  x2: 1814, y2: 362,  thickness: 34 },

      // 100% SOLID Peaked Gothic Belfry Library Tower Roofs (Asymmetric heights: Left lower, Right higher!)
      { x1: 222,  y1: 426,  x2: 334,  y2: 240,  thickness: 22, ceilY: 446, roof: true },
      { x1: 334,  y1: 240,  x2: 348,  y2: 240,  thickness: 22, ceilY: 446, roof: true },
      { x1: 348,  y1: 240,  x2: 460,  y2: 426,  thickness: 22, ceilY: 446, roof: true },

      { x1: 1928, y1: 362,  x2: 2040, y2: 176,  thickness: 22, ceilY: 382, roof: true },
      { x1: 2040, y1: 176,  x2: 2054, y2: 176,  thickness: 22, ceilY: 382, roof: true },
      { x1: 2054, y1: 176,  x2: 2166, y2: 362,  thickness: 22, ceilY: 382, roof: true },
    ],
    // 3 Exact Painted Dark-Iron Vertical Ladders aligned dead-center in balustrade gaps!
    ladders: [
      { x: 528,  w: 52, topY: 690, botY: 1054, style: 'painted' },
      { x: 1339, w: 54, topY: 362, botY: 624,  style: 'painted' },
      { x: 1866, w: 52, topY: 618, botY: 984,  style: 'painted' },
    ],
    // 4 Exact Painted Waist-High Carved Stone Parapets
    covers: [
      { x: 924,  y: 918, w: 108, h: 44 },
      { x: 1172, y: 918, w: 108, h: 44 },
      { x: 1086, y: 318, w: 106, h: 44 },
      { x: 1492, y: 318, w: 106, h: 44 },
    ],
    // Arcane Abyss Mist Wind Columns positioned in 100% open sky shafts between the asymmetric islands!
    windCurrents: [
      { x: 960,  w: 84, topY: 575, botY: 1210, liftVel: -615, color: '#67e8f9' },
      { x: 1602, w: 72, topY: 575, botY: 1210, liftVel: -615, color: '#67e8f9' },
      { x: 826,  w: 82, topY: 315, botY: 686,  liftVel: -620, color: '#7dd3fc', cyclePeriod: 18, cycleOn: 11, cyclePhase: 0 },
      { x: 1858, w: 80, topY: 315, botY: 614,  liftVel: -620, color: '#7dd3fc', cyclePeriod: 18, cycleOn: 11, cyclePhase: 9 },
    ],
    jumpPads: [],
    lights: [
      { x: 922,  y: 266, color: '#38bdf8', r: 125, kind: 'brazier' },
      { x: 1762, y: 266, color: '#38bdf8', r: 125, kind: 'brazier' },
      { x: 342,  y: 534, color: '#67e8f9', r: 86,  kind: 'lantern' },
      { x: 2046, y: 468, color: '#67e8f9', r: 86,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 420, y: 654 }, { x: 340, y: 1018 }, { x: 1060, y: 926 }, { x: 1230, y: 326 }],
    pickupRight: [{ x: 1960, y: 582 }, { x: 2040, y: 948 }, { x: 1340, y: 588 }, { x: 1440, y: 326 }],
  },

  // =========================================================================
  // MAP 3: Thánh Địa Cây Thần (erdtree.jpg — Full Golden Canopy + 1 Center Tree + 1 Center Ladder + Asymmetric Marble Sanctuary Wings!)
  // =========================================================================
  erdtree: {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    biome: 'erdtree',
    img: './assets/maps/erdtree.jpg?v=22',
    bounds: { minX: 48, maxX: 2352 },
    groundY: 1236, // Exact continuous sunlit golden-marble flagstone courtyard!
    hasBottomVoid: false,
    lavaPit: null,
    spawnWalls: [],
    // NO walls on the central Golden Erdtree trunk -> all bullets, arrows & spells shoot cleanly RIGHT THROUGH the trunk!
    spawnBlue: { xMin: 150,  xMax: 490,  y: 1236 },
    spawnRed:  { xMin: 1910, xMax: 2250, y: 1236 },
    platforms: [
      // LEFT WING (HIGHER Outer Terrace 902 + Connecting Viaduct 894 + LOWER Inward Pavilion Balcony 698!)
      { x1: 126,  y1: 902,  x2: 700,  y2: 902,  thickness: 32 },
      { x1: 682,  y1: 894,  x2: 960,  y2: 894,  thickness: 28 },
      { x1: 432,  y1: 698,  x2: 966,  y2: 698,  thickness: 32 },

      // CENTER ERDTREE TRUNK RING PLATFORM (y=870, wraps around the ONE central Golden Erdtree trunk!)
      { x1: 950,  y1: 870,  x2: 1450, y2: 870,  thickness: 32 },

      // RIGHT WING (LOWER Outer Terrace 986 + Stepped Mid Viaduct 954 + HIGHER Outward Pavilion Balcony 634!)
      { x1: 1438, y1: 954,  x2: 1708, y2: 954,  thickness: 28 },
      { x1: 1696, y1: 986,  x2: 2268, y2: 986,  thickness: 32 },
      { x1: 1498, y1: 634,  x2: 2056, y2: 634,  thickness: 32 },

      // 100% SOLID Asymmetric Mossy Marble Sanctuary Pavilion Roofs (Left lower 452, Right higher 374!)
      { x1: 462,  y1: 452,  x2: 706,  y2: 452,  thickness: 28, ceilY: 492, roof: true },
      { x1: 1768, y1: 374,  x2: 2022, y2: 374,  thickness: 28, ceilY: 414, roof: true },
    ],
    // ONE AND ONLY LADDER IN THE ENTIRE MAP — hung dead-center down the single Golden Erdtree trunk!
    ladders: [
      { x: 1200, w: 58, topY: 562, botY: 1236, style: 'painted' },
    ],
    covers: [
      { x: 678,  y: 1188, w: 256, h: 48 },
      { x: 1466, y: 1188, w: 256, h: 48 },
    ],
    // Open-Sky Golden Erdtree Light-Rune Launch Pads on outer asymmetric corners!
    jumpPads: [
      { x: 86,   y: 1236, vy: -990, color: '#fbbf24' },
      { x: 2314, y: 1236, vy: -925, color: '#fbbf24' },
      { x: 256,  y: 902,  vy: -885, color: '#fbbf24' },
      { x: 2158, y: 986,  vy: -1025, color: '#fbbf24' },
      { x: 444,  y: 698,  vy: -885, color: '#fbbf24' },
      { x: 2042, y: 634,  vy: -895, color: '#fbbf24' },
    ],
    lights: [
      { x: 1200, y: 190,  color: '#fef08a', r: 220, kind: 'lantern' },
      { x: 584,  y: 540,  color: '#fde68a', r: 86,  kind: 'lantern' },
      { x: 1894, y: 468,  color: '#fde68a', r: 86,  kind: 'lantern' },
      { x: 350,  y: 1004, color: '#fde68a', r: 82,  kind: 'lantern' },
      { x: 2048, y: 1088, color: '#fde68a', r: 82,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 520, y: 866 }, { x: 830, y: 662 }, { x: 806, y: 1198 }, { x: 584, y: 416 }],
    pickupRight: [{ x: 1880, y: 950 }, { x: 1620, y: 598 }, { x: 1594, y: 1198 }, { x: 1894, y: 338 }],
  },

  // =========================================================================
  // MAP 4: Cao Nguyên Hoàng Kim (altus.jpg — Asymmetric Ruined Fortress + 2 Staggered Obsidian Lava Islands + Solid Iron Chains!)
  // =========================================================================
  altus: {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    biome: 'altus',
    img: './assets/maps/altus.jpg?v=22',
    bounds: { minX: 48, maxX: 2352 },
    groundY: 1118, // Exact flat basalt stone shores flanking the molten lava pit!
    hasBottomVoid: false,
    lavaPit: { x1: 850, x2: 1550, deathY: 1245 }, // Falling into lava chasm = INSTANT DEATH!
    spawnWalls: [],
    spawnBlue: { xMin: 110,  xMax: 410,  y: 1118 },
    spawnRed:  { xMin: 1990, xMax: 2290, y: 1118 },
    platforms: [
      // TWO STAGGERED OBSIDIAN VOLCANIC ISLANDS in the Molten Lava Pit (asymmetric stepping crags!)
      { x1: 912,  y1: 1126, x2: 1216, y2: 1126, thickness: 44 },
      { x1: 1258, y1: 1036, x2: 1502, y2: 1036, thickness: 40 },

      // TIER 1: Asymmetric Wooden Battlement Decks (Left LOWER 856, Right HIGHER 790!)
      { x1: 138,  y1: 856,  x2: 1082, y2: 856,  thickness: 30 },
      { x1: 1322, y1: 790,  x2: 2266, y2: 790,  thickness: 30 },

      // TIER 2: Asymmetric Citadel Balconies (Left HIGHER 582, Right LOWER 600!)
      { x1: 396,  y1: 582,  x2: 912,  y2: 582,  thickness: 30 },
      { x1: 1494, y1: 600,  x2: 2008, y2: 600,  thickness: 30 },

      // TIER 3: Left-Shifted High Golden Citadel Twin-Brazier Crown Bridge (y=318!)
      { x1: 714,  y1: 318,  x2: 1574, y2: 318,  thickness: 34 },

      // 100% SOLID Walkable Heavy Diagonal Iron Chains (Steep Left Chain + Long Sweeping Right Chain — blocks bullets!)
      { x1: 593,  y1: 579,  x2: 761,  y2: 354,  thickness: 22 },
      { x1: 1529, y1: 354,  x2: 1779, y2: 600,  thickness: 22 },

      // 100% SOLID Asymmetric Medieval Wooden-Shingle Watchtower Roofs (Left lower 622..706, Right higher 554..638!)
      { x1: 128,  y1: 706,  x2: 238,  y2: 622,  thickness: 20, ceilY: 712, roof: true },
      { x1: 238,  y1: 622,  x2: 288,  y2: 622,  thickness: 20, ceilY: 712, roof: true },
      { x1: 288,  y1: 622,  x2: 398,  y2: 706,  thickness: 20, ceilY: 712, roof: true },

      { x1: 2002, y1: 638,  x2: 2112, y2: 554,  thickness: 20, ceilY: 644, roof: true },
      { x1: 2112, y1: 554,  x2: 2162, y2: 554,  thickness: 20, ceilY: 644, roof: true },
      { x1: 2162, y1: 554,  x2: 2272, y2: 638,  thickness: 20, ceilY: 644, roof: true },
    ],
    ladders: [
      { x: 466,  w: 54, topY: 856, botY: 1118, style: 'painted' },
      { x: 1939, w: 54, topY: 790, botY: 1118, style: 'painted' },
    ],
    covers: [
      { x: 254,  y: 1074, w: 68, h: 44 },
      { x: 570,  y: 1072, w: 72, h: 46 },
      { x: 1018, y: 1084, w: 62, h: 42 },
      { x: 1304, y: 996,  w: 58, h: 40 },
    ],
    jumpPads: [
      { x: 966,  y: 856, vy: -945 },
      { x: 1396, y: 790, vy: -905 },
    ],
    lights: [
      { x: 758,  y: 200, color: '#fb923c', r: 132, kind: 'brazier' },
      { x: 1524, y: 200, color: '#fb923c', r: 132, kind: 'brazier' },
      { x: 262,  y: 748, color: '#fde68a', r: 82,  kind: 'lantern' },
      { x: 2138, y: 680, color: '#fde68a', r: 82,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 640, y: 546 }, { x: 760, y: 820 }, { x: 350, y: 1082 }, { x: 1020, y: 282 }],
    pickupRight: [{ x: 1760, y: 564 }, { x: 1620, y: 754 }, { x: 2040, y: 1082 }, { x: 1280, y: 282 }],
  },

  // =========================================================================
  // MAP 5: Đỉnh Băng Cự Nhân (mountaintop.jpg — Hand-Inked Asymmetric Glacial Bridges, Belfry Roofs & Clockwork Abyss Arch!)
  // =========================================================================
  mountaintop: {
    id: 'mountaintop',
    name: 'Đỉnh Băng Cự Nhân',
    biome: 'mountaintop',
    img: './assets/maps/mountaintop.jpg?v=22',
    bounds: { minX: 45, maxX: 2355 },
    groundY: 1300, // Lethal frozen chasm abyss floor!
    hasBottomVoid: true,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 115,  xMax: 395,  y: 980 },
    spawnRed:  { xMin: 2010, xMax: 2290, y: 1077 },
    platforms: [
      // TIER 1: Asymmetric Snow-Capped Glacial Causeways (Left HIGH 980, Center-Right Clockwork LOW 1052, Right LOWEST 1077!)
      { x1: 58,   y1: 980,  x2: 726,  y2: 980,  thickness: 36 },
      { x1: 908,  y1: 1052, x2: 1590, y2: 1052, thickness: 38 },
      { x1: 1676, y1: 1077, x2: 2338, y2: 1077, thickness: 36 },

      // TIER 2: Non-Parallel Ice Galleries (Left HIGH Belfry 625, Center-Left Frost Span 720, Right LOWER Belfry 750!)
      { x1: 130,  y1: 625,  x2: 748,  y2: 625,  thickness: 32 },
      { x1: 830,  y1: 720,  x2: 1334, y2: 720,  thickness: 32 },
      { x1: 1650, y1: 750,  x2: 2278, y2: 750,  thickness: 32 },

      // TIER 3: Left-Shifted High Twin-Frost Summit Arch (y=400!)
      { x1: 636,  y1: 400,  x2: 1528, y2: 400,  thickness: 34 },

      // 100% SOLID Asymmetric Peaked Snow-Capped Gothic Belfry Roofs (Left towering 172..360, Right lower 294..482!)
      { x1: 206,  y1: 360,  x2: 316,  y2: 172,  thickness: 22, ceilY: 378, roof: true },
      { x1: 316,  y1: 172,  x2: 330,  y2: 172,  thickness: 22, ceilY: 378, roof: true },
      { x1: 330,  y1: 172,  x2: 440,  y2: 360,  thickness: 22, ceilY: 378, roof: true },

      { x1: 1960, y1: 482,  x2: 2070, y2: 294,  thickness: 22, ceilY: 500, roof: true },
      { x1: 2070, y1: 294,  x2: 2084, y2: 294,  thickness: 22, ceilY: 500, roof: true },
      { x1: 2084, y1: 294,  x2: 2194, y2: 482,  thickness: 22, ceilY: 500, roof: true },
    ],
    // 4 Exact Painted Ice-Iron Vertical Ladders aligned dead-center in balustrade openings!
    ladders: [
      { x: 504,  w: 52, topY: 625, botY: 980,  style: 'painted' },
      { x: 1082, w: 54, topY: 400, botY: 720,  style: 'painted' },
      { x: 1246, w: 54, topY: 720, botY: 1052, style: 'painted' },
      { x: 1898, w: 52, topY: 750, botY: 1077, style: 'painted' },
    ],
    covers: [
      { x: 1014, y: 1008, w: 114, h: 44 },
      { x: 1326, y: 1008, w: 114, h: 44 },
      { x: 842,  y: 356,  w: 102, h: 44 },
      { x: 1228, y: 356,  w: 102, h: 44 },
    ],
    // 2 Open-Sky Glacial Wind-Rune Updraft Pads flanking the Clockwork Bridge!
    jumpPads: [
      { x: 954,  y: 1052, vy: -960 },
      { x: 1546, y: 1052, vy: -960 },
    ],
    lights: [
      { x: 682,  y: 304, color: '#38bdf8', r: 122, kind: 'brazier' },
      { x: 1478, y: 304, color: '#38bdf8', r: 122, kind: 'brazier' },
      { x: 322,  y: 468, color: '#7dd3fc', r: 84,  kind: 'lantern' },
      { x: 2076, y: 590, color: '#7dd3fc', r: 84,  kind: 'lantern' },
      { x: 1250, y: 1212, color: '#bae6fd', r: 115, kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 600, y: 589 }, { x: 340, y: 944 }, { x: 1150, y: 1016 }, { x: 980, y: 364 }],
    pickupRight: [{ x: 1780, y: 714 }, { x: 2080, y: 1041 }, { x: 1140, y: 684 }, { x: 1200, y: 364 }],
  },

  // =========================================================================
  // MAP 6: Đảo Thiên Không (farum.jpg — Asymmetric Swirling Floating Archipelago + Sky Pavilions + Wind Columns + 2 Rideable Blue Wind Dragons!)
  // =========================================================================
  farum: {
    id: 'farum',
    name: 'Đảo Thiên Không',
    biome: 'farum',
    img: './assets/maps/farum.jpg?v=22',
    bounds: { minX: 48, maxX: 2352 },
    groundY: 1315, // Open bottomless sky storm abyss — falling off ANY floating island = INSTANT DEATH!
    hasBottomVoid: true,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 165,  xMax: 465,  y: 1032 },
    spawnRed:  { xMin: 1935, xMax: 2235, y: 972 },
    platforms: [
      // TIER 1: Asymmetric Floating Temple Islands (Left LOW 1032, Center-Right MID 954, Right HIGH 972!)
      { x1: 112,  y1: 1032, x2: 702,  y2: 1032, thickness: 38 },
      { x1: 944,  y1: 954,  x2: 1516, y2: 954,  thickness: 38 },
      { x1: 1712, y1: 972,  x2: 2306, y2: 972,  thickness: 38 },

      // Asymmetric Floating Stepping Slabs (Far-Left Mid 726 vs Upper-Right High Sniper Rock 472!)
      { x1: 76,   y1: 726,  x2: 292,  y2: 726,  thickness: 26 },
      { x1: 1902, y1: 472,  x2: 2192, y2: 472,  thickness: 28 },

      // TIER 2: Non-Parallel Floating Ruin Slabs (Mid-Left HIGH 616 vs Mid-Right LOWER 688!)
      { x1: 466,  y1: 616,  x2: 910,  y2: 616,  thickness: 32 },
      { x1: 1462, y1: 688,  x2: 1906, y2: 688,  thickness: 32 },

      // TIER 3: Left-Shifted High Floating Ancient Dragon Shrine Bridge (y=382!)
      { x1: 676,  y1: 382,  x2: 1464, y2: 382,  thickness: 34 },

      // 100% SOLID Asymmetric Ancient Sky-Temple Pavilion Roofs (Left lower 872..924, Right higher 812..864!)
      { x1: 276,  y1: 924,  x2: 332,  y2: 872,  thickness: 20, ceilY: 936, roof: true },
      { x1: 332,  y1: 872,  x2: 458,  y2: 872,  thickness: 20, ceilY: 936, roof: true },
      { x1: 458,  y1: 872,  x2: 514,  y2: 924,  thickness: 20, ceilY: 936, roof: true },

      { x1: 1904, y1: 864,  x2: 1960, y2: 812,  thickness: 20, ceilY: 876, roof: true },
      { x1: 1960, y1: 812,  x2: 2086, y2: 812,  thickness: 20, ceilY: 876, roof: true },
      { x1: 2086, y1: 812,  x2: 2142, y2: 864,  thickness: 20, ceilY: 876, roof: true },
    ],
    ladders: [],
    covers: [
      { x: 978,  y: 910, w: 182, h: 44 },
      { x: 1294, y: 910, w: 182, h: 44 },
    ],
    // Open-Sky Golden Storm Wind Columns positioned 100% clear of all solid island undersides!
    windCurrents: [
      { x: 960,  w: 80, topY: 565, botY: 1185, liftVel: -620, color: '#fde047' },
      { x: 1405, w: 80, topY: 620, botY: 1185, liftVel: -620, color: '#fde047' },
      { x: 598,  w: 84, topY: 330, botY: 612,  liftVel: -650, color: '#fbbf24' },
      { x: 1546, w: 84, topY: 330, botY: 682,  liftVel: -650, color: '#fbbf24' },
      { x: 356,  w: 76, topY: 615, botY: 868,  liftVel: -610, color: '#fde68a', cyclePeriod: 16, cycleOn: 10, cyclePhase: 0 },
      { x: 1852, w: 74, topY: 425, botY: 790,  liftVel: -620, color: '#fde68a', cyclePeriod: 16, cycleOn: 10, cyclePhase: 8 },
    ],
    // 2 Rideable Blue Wind Dragons gliding 100% in open sky across the asymmetric sky ruins!
    rideDragons: [
      { id: 'sky_drg_west', x1: 310,  y1: 545, x2: 635,  y2: 402, period: 10.5, phase: 0.0,  arcY: 22, halfW: 78 },
      { id: 'sky_drg_east', x1: 1860, y1: 525, x2: 1525, y2: 398, period: 10.5, phase: 3.14, arcY: 22, halfW: 78 },
    ],
    jumpPads: [],
    lights: [
      { x: 754,  y: 304, color: '#fb923c', r: 125, kind: 'brazier' },
      { x: 1384, y: 304, color: '#fb923c', r: 125, kind: 'brazier' },
      { x: 326,  y: 966, color: '#fde68a', r: 74,  kind: 'lantern' },
      { x: 2096, y: 908, color: '#fde68a', r: 74,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 680, y: 580 }, { x: 400, y: 996 }, { x: 1120, y: 918 }, { x: 960, y: 346 }],
    pickupRight: [{ x: 1690, y: 652 }, { x: 2020, y: 936 }, { x: 1340, y: 918 }, { x: 2046, y: 436 }],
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

// Deterministic active-strength helper for Wind Updraft Columns (supports permanent & dynamically cycling gusts synced 100% Host & Clients!)
export function isWindCurrentActive(wc, time) {
  if (!wc.cyclePeriod) return 1.0;
  const p = wc.cyclePeriod;
  const onDur = wc.cycleOn || p * 0.6;
  const t = (((time || 0) + (wc.cyclePhase || 0)) % p + p) % p;
  if (t >= onDur) return 0;
  const fade = 1.1;
  if (t < fade) return t / fade;
  if (t > onDur - fade) return (onDur - t) / fade;
  return 1.0;
}

// Deterministic moving position for Rideable Blue Wind Dragons on Đảo Thiên Không (100% synced Host & Clients!)
export function getRideDragonState(d, time) {
  const period = d.period || 10.5;
  const phase = d.phase || 0;
  const omega = (Math.PI * 2) / period;
  const u = 0.5 - 0.5 * Math.cos(time * omega + phase);
  const duDt = 0.5 * omega * Math.sin(time * omega + phase);
  const x = d.x1 + (d.x2 - d.x1) * u;
  const arc = Math.sin(u * Math.PI) * (d.arcY || 26);
  const y = d.y1 + (d.y2 - d.y1) * u - arc;
  const vx = (d.x2 - d.x1) * duDt;
  const dArcDt = Math.cos(u * Math.PI) * Math.PI * (d.arcY || 26) * duDt;
  const vy = (d.y2 - d.y1) * duDt - dArcDt;
  const facing = Math.abs(vx) > 4 ? (vx >= 0 ? 1 : -1) : ((d.x2 >= d.x1) ? 1 : -1);
  return { x, y, vx, vy, facing, halfW: d.halfW || 78, topY: y - 14 };
}
