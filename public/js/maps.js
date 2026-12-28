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
    tag: 'Tháp vòm Gothic 3 tầng • Mái đá leo, thang sắt, cột gió & Vực chết',
    img: './assets/maps/liurnia.jpg?v=17',
    previewGrad: 'linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #38bdf8 100%)',
  },
  {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    icon: '🌳',
    tag: 'Đại thụ Hoàng Kim • Rễ cây leo 2 tầng, cổ thụ lá vàng rơi & Mái đền cẩm thạch',
    img: './assets/maps/erdtree.jpg?v=19',
    previewGrad: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)',
  },
  {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    icon: '🌋',
    tag: 'Pháo đài hoàng hôn • Chòi canh gỗ, xích sắt leo & Hố dung nham',
    img: './assets/maps/altus.jpg?v=17',
    previewGrad: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)',
  },
  {
    id: 'mountaintop',
    name: 'Đỉnh Băng Cự Nhân',
    icon: '❄️',
    tag: 'Cầu cổ vực băng • Mái tháp chuông, bão tuyết & Vực chết',
    img: './assets/maps/mountaintop.jpg?v=17',
    previewGrad: 'linear-gradient(135deg, #0f172a 0%, #3b556b 50%, #bae6fd 100%)',
  },
  {
    id: 'farum',
    name: 'Đảo Thiên Không',
    icon: '🌪️',
    tag: 'Đảo đá & Tháp đền cổ • Cột gió trời, cưỡi 2 Rồng Gió Xanh & Sấm sét',
    img: './assets/maps/farum.jpg?v=17',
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
  // MAP 2: Học Viện Sương Mù (liurnia.jpg — 1:1 Solid 3-Tier Gothic Viaducts + Belfry Roofs + Mist Wind Columns!)
  // =========================================================================
  liurnia: {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    biome: 'liurnia',
    img: './assets/maps/liurnia.jpg?v=17',
    bounds: { minX: 48, maxX: 2352 },
    groundY: 1315, // Lethal moonlit abyss mist!
    hasBottomVoid: true,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 150,  xMax: 440,  y: 1020 },
    spawnRed:  { xMin: 1960, xMax: 2250, y: 1020 },
    platforms: [
      // TIER 1: Three 100% SOLID Floating Gothic Stone Arch Islands over Abyss (exact walkable floor y=1020!)
      { x1: 80,   y1: 1020, x2: 794,  y2: 1020, thickness: 36 },
      { x1: 906,  y1: 1020, x2: 1494, y2: 1020, thickness: 36 },
      { x1: 1606, y1: 1020, x2: 2320, y2: 1020, thickness: 36 },

      // TIER 2: Three 100% SOLID Mid Floating Gothic Stone Galleries (climb via Iron Ladders or Wind Columns!)
      { x1: 175,  y1: 684,  x2: 814,  y2: 684,  thickness: 32 },
      { x1: 950,  y1: 684,  x2: 1450, y2: 684,  thickness: 32 },
      { x1: 1586, y1: 684,  x2: 2225, y2: 684,  thickness: 32 },

      // TIER 3: 100% SOLID High Gothic Star-Observatory Arch Bridge (climb via Center Iron Ladder or Star Drafts!)
      { x1: 708,  y1: 344,  x2: 1692, y2: 344,  thickness: 34 },

      // 100% SOLID Peaked Gothic Belfry Library Tower Roofs (Cannot jump straight up through roofs; walkable & blocks bullets!)
      { x1: 248,  y1: 412,  x2: 366,  y2: 224,  thickness: 22, ceilY: 432, roof: true },
      { x1: 366,  y1: 224,  x2: 380,  y2: 224,  thickness: 22, ceilY: 432, roof: true },
      { x1: 380,  y1: 224,  x2: 492,  y2: 412,  thickness: 22, ceilY: 432, roof: true },

      { x1: 1908, y1: 412,  x2: 2020, y2: 224,  thickness: 22, ceilY: 432, roof: true },
      { x1: 2020, y1: 224,  x2: 2034, y2: 224,  thickness: 22, ceilY: 432, roof: true },
      { x1: 2034, y1: 224,  x2: 2152, y2: 412,  thickness: 22, ceilY: 432, roof: true },
    ],
    // 3 Exact Painted Dark-Iron Vertical Ladders (Left, Center, Right!)
    ladders: [
      { x: 560,  w: 52, topY: 684, botY: 1020, style: 'painted' },
      { x: 1200, w: 54, topY: 344, botY: 684,  style: 'painted' },
      { x: 1840, w: 52, topY: 684, botY: 1020, style: 'painted' },
    ],
    // 4 Exact Painted Waist-High Carved Stone Parapets
    covers: [
      { x: 1020, y: 976, w: 112, h: 44 },
      { x: 1268, y: 976, w: 112, h: 44 },
      { x: 932,  y: 300, w: 110, h: 44 },
      { x: 1358, y: 300, w: 110, h: 44 },
    ],
    // Arcane Abyss Mist Wind Columns in 100% open sky shafts (act like natural ladders!) + alternating upper drafts!
    windCurrents: [
      { x: 862,  w: 86, topY: 615, botY: 1210, liftVel: -610, color: '#67e8f9' },
      { x: 1538, w: 86, topY: 615, botY: 1210, liftVel: -610, color: '#67e8f9' },
      { x: 642,  w: 82, topY: 295, botY: 680,  liftVel: -620, color: '#7dd3fc', cyclePeriod: 18, cycleOn: 11, cyclePhase: 0 },
      { x: 1758, w: 82, topY: 295, botY: 680,  liftVel: -620, color: '#7dd3fc', cyclePeriod: 18, cycleOn: 11, cyclePhase: 9 },
    ],
    jumpPads: [],
    lights: [
      { x: 758,  y: 242, color: '#38bdf8', r: 125, kind: 'brazier' },
      { x: 1642, y: 242, color: '#38bdf8', r: 125, kind: 'brazier' },
      { x: 372,  y: 520, color: '#67e8f9', r: 86,  kind: 'lantern' },
      { x: 2028, y: 520, color: '#67e8f9', r: 86,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 420, y: 648 }, { x: 350, y: 984 }, { x: 1120, y: 984 }, { x: 1080, y: 308 }],
    pickupRight: [{ x: 1980, y: 648 }, { x: 2050, y: 984 }, { x: 1280, y: 984 }, { x: 1320, y: 308 }],
  },

  // =========================================================================
  // MAP 3: Thánh Địa Cây Thần (erdtree.jpg — 1:1 3-Tier Marble Sanctuary + 2 Corner Golden Ancient Trees + 4 Climbing Tree Roots + 3 Ladders + Pavilion Roofs!)
  // =========================================================================
  erdtree: {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    biome: 'erdtree',
    img: './assets/maps/erdtree.jpg?v=19',
    bounds: { minX: 68, maxX: 2332 },
    groundY: 1234, // Exact continuous sunlit golden-marble flagstone courtyard!
    hasBottomVoid: false,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 240,  xMax: 580,  y: 1234 },
    spawnRed:  { xMin: 1820, xMax: 2160, y: 1234 },
    platforms: [
      // TIER 1: Three Marble Garden Terraces (y=948! Outer tips above climbing roots pass hero cleanly up; inner slabs 100% solid; ALL block bullets!)
      { x1: 152,  y1: 948,  x2: 368,  y2: 948,  thickness: 32, oneWay: true },
      { x1: 368,  y1: 948,  x2: 724,  y2: 948,  thickness: 32 },
      { x1: 892,  y1: 948,  x2: 1508, y2: 948,  thickness: 32 },
      { x1: 1676, y1: 948,  x2: 2032, y2: 948,  thickness: 32 },
      { x1: 2032, y1: 948,  x2: 2248, y2: 948,  thickness: 32, oneWay: true },

      // TIER 2: Twin 100% SOLID Pillared Marble Sanctuary Balconies (exact inner edges x=924 & x=1476 flush with mid tree roots!)
      { x1: 390,  y1: 668,  x2: 924,  y2: 668,  thickness: 32 },
      { x1: 1476, y1: 668,  x2: 2010, y2: 668,  thickness: 32 },

      // TIER 3: 100% SOLID Grand Twin-Brazier Golden Erdtree Altar Bridge (exact walkable top y=396!)
      { x1: 738,  y1: 396,  x2: 1662, y2: 396,  thickness: 34 },

      // 2 Outer Ancient Golden Tree-Root Ramps (Ground <-> Left & Right Tier-1 — replaces the 2 removed side ladders; bullets 100% blocked!)
      { x1: 138,  y1: 1234, x2: 248,  y2: 1086, thickness: 24, oneWay: true },
      { x1: 248,  y1: 1086, x2: 368,  y2: 948,  thickness: 24, oneWay: true },
      { x1: 2032, y1: 948,  x2: 2152, y2: 1086, thickness: 24, oneWay: true },
      { x1: 2152, y1: 1086, x2: 2262, y2: 1234, thickness: 24, oneWay: true },

      // 2 Open-Sky Middle Golden Tree-Root Bridges (Center Tier-1 <-> Tier-2 inner edges: ZERO overhang trap, bullets 100% blocked!)
      { x1: 924,  y1: 668,  x2: 1022, y2: 782,  thickness: 24, oneWay: true },
      { x1: 1022, y1: 782,  x2: 1116, y2: 948,  thickness: 24, oneWay: true },
      { x1: 1284, y1: 948,  x2: 1378, y2: 782,  thickness: 24, oneWay: true },
      { x1: 1378, y1: 782,  x2: 1476, y2: 668,  thickness: 24, oneWay: true },

      // 100% SOLID Mossy Marble Sanctuary Pavilion Roofs (Cannot jump up through roofs; walkable on top & blocks bullets!)
      { x1: 426,  y1: 442,  x2: 676,  y2: 442,  thickness: 30, ceilY: 486, roof: true },
      { x1: 1724, y1: 442,  x2: 1974, y2: 442,  thickness: 30, ceilY: 486, roof: true },
    ],
    // 3 Exact Painted Vertical Wooden Ladders (Center Ground -> Tier 1 + 2 Upper Tier 2 -> Tier 3; side bottom ladders replaced by outer tree roots!)
    ladders: [
      { x: 1200, w: 54, topY: 948, botY: 1234, style: 'painted' },
      { x: 882,  w: 54, topY: 396, botY: 668,  style: 'painted' },
      { x: 1518, w: 54, topY: 396, botY: 668,  style: 'painted' },
    ],
    // Exact Painted Waist-High Marble Barricades & Central Golden Altar Stone
    covers: [
      { x: 680,  y: 1188, w: 252, h: 46 },
      { x: 1468, y: 1188, w: 252, h: 46 },
      { x: 1102, y: 350,  w: 196, h: 46 },
    ],
    jumpPads: [],
    lights: [
      { x: 806,  y: 306, color: '#fbbf24', r: 130, kind: 'brazier' },
      { x: 1594, y: 306, color: '#fbbf24', r: 130, kind: 'brazier' },
      { x: 552,  y: 526, color: '#fde68a', r: 88,  kind: 'lantern' },
      { x: 1848, y: 526, color: '#fde68a', r: 88,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 420, y: 912 }, { x: 650, y: 632 }, { x: 800, y: 1198 }, { x: 1020, y: 360 }],
    pickupRight: [{ x: 1980, y: 912 }, { x: 1750, y: 632 }, { x: 1600, y: 1198 }, { x: 1380, y: 360 }],
  },

  // =========================================================================
  // MAP 4: Cao Nguyên Hoàng Kim (altus.jpg — 1:1 Solid 3-Tier Fortress + Wooden Watchtower Roofs + Walkable Solid Iron Chains!)
  // =========================================================================
  altus: {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    biome: 'altus',
    img: './assets/maps/altus.jpg?v=17',
    bounds: { minX: 48, maxX: 2352 },
    groundY: 1118, // Exact flat basalt stone shores flanking the molten lava pit!
    hasBottomVoid: false,
    lavaPit: { x1: 850, x2: 1550, deathY: 1245 }, // Falling into lava chasm = INSTANT DEATH!
    spawnWalls: [],
    spawnBlue: { xMin: 110,  xMax: 410,  y: 1118 },
    spawnRed:  { xMin: 1990, xMax: 2290, y: 1118 },
    platforms: [
      // Central Obsidian Stepping Island safely floating in the middle of the Molten Lava Pit!
      { x1: 1002, y1: 1122, x2: 1398, y2: 1122, thickness: 48 },

      // TIER 1: 100% SOLID Wooden Battlement Decks & Split Lava-Crossing Bridges (center gap 1124..1276!)
      { x1: 175,  y1: 842,  x2: 1124, y2: 842,  thickness: 30 },
      { x1: 1276, y1: 842,  x2: 2225, y2: 842,  thickness: 30 },

      // TIER 2: 100% SOLID Twin Golden Citadel Watch-Balconies (exact floor y=572!)
      { x1: 416,  y1: 572,  x2: 930,  y2: 572,  thickness: 30 },
      { x1: 1470, y1: 572,  x2: 1984, y2: 572,  thickness: 30 },

      // TIER 3: 100% SOLID High Golden Citadel Twin-Brazier Crown Bridge (exact floor y=294!)
      { x1: 770,  y1: 294,  x2: 1630, y2: 294,  thickness: 34 },

      // 100% SOLID Walkable Heavy Diagonal Iron Chains (Tier 2 <-> Tier 3! Cannot jump through & blocks bullets!)
      { x1: 600,  y1: 568,  x2: 706,  y2: 462,  thickness: 22 },
      { x1: 706,  y1: 462,  x2: 804,  y2: 342,  thickness: 22 },
      { x1: 1596, y1: 342,  x2: 1694, y2: 462,  thickness: 22 },
      { x1: 1694, y1: 462,  x2: 1800, y2: 568,  thickness: 22 },

      // 100% SOLID Medieval Wooden-Shingle Watchtower Roofs (Cannot jump straight up through roofs; walkable & blocks bullets!)
      { x1: 166,  y1: 692,  x2: 276,  y2: 608,  thickness: 20, ceilY: 698, roof: true },
      { x1: 276,  y1: 608,  x2: 326,  y2: 608,  thickness: 20, ceilY: 698, roof: true },
      { x1: 326,  y1: 608,  x2: 436,  y2: 692,  thickness: 20, ceilY: 698, roof: true },

      { x1: 1964, y1: 692,  x2: 2074, y2: 608,  thickness: 20, ceilY: 698, roof: true },
      { x1: 2074, y1: 608,  x2: 2124, y2: 608,  thickness: 20, ceilY: 698, roof: true },
      { x1: 2124, y1: 608,  x2: 2234, y2: 692,  thickness: 20, ceilY: 698, roof: true },
    ],
    // 2 Exact Painted Vertical Wooden Ladders connecting Basalt Shores -> Tier 1!
    ladders: [
      { x: 506,  w: 54, topY: 842, botY: 1118, style: 'painted' },
      { x: 1894, w: 54, topY: 842, botY: 1118, style: 'painted' },
    ],
    // 6 Exact Painted Waist-High Carved Stone Cover Crates (Obsidian Island & Basalt Shores)
    covers: [
      { x: 292,  y: 1074, w: 68, h: 44 },
      { x: 608,  y: 1072, w: 72, h: 46 },
      { x: 1068, y: 1078, w: 68, h: 44 },
      { x: 1264, y: 1078, w: 68, h: 44 },
      { x: 1720, y: 1072, w: 72, h: 46 },
      { x: 2040, y: 1074, w: 68, h: 44 },
    ],
    // 2 Open-Sky Thermal Volcanic Updraft Pads (positioned cleanly OUTSIDE Tier-2 eaves -> launch smoothly up onto Tier-2, then climb the Iron Chains to Tier-3!)
    jumpPads: [
      { x: 985,  y: 842, vy: -935 },
      { x: 1415, y: 842, vy: -935 },
    ],
    lights: [
      { x: 816,  y: 176, color: '#fb923c', r: 132, kind: 'brazier' },
      { x: 1584, y: 176, color: '#fb923c', r: 132, kind: 'brazier' },
      { x: 300,  y: 734, color: '#fde68a', r: 82,  kind: 'lantern' },
      { x: 2100, y: 734, color: '#fde68a', r: 82,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 660, y: 536 }, { x: 800, y: 806 }, { x: 380, y: 1082 }, { x: 1080, y: 258 }],
    pickupRight: [{ x: 1740, y: 536 }, { x: 1600, y: 806 }, { x: 2020, y: 1082 }, { x: 1320, y: 258 }],
  },

  // =========================================================================
  // MAP 5: Đỉnh Băng Cự Nhân (mountaintop.jpg — Blender 3D->2D Ortho 1:1 Exact Sync + Solid Ice Belfry Roofs!)
  // =========================================================================
  mountaintop: {
    id: 'mountaintop',
    name: 'Đỉnh Băng Cự Nhân',
    biome: 'mountaintop',
    img: './assets/maps/mountaintop.jpg?v=17',
    bounds: { minX: 45, maxX: 2355 },
    groundY: 1295, // Lethal frozen chasm abyss floor!
    hasBottomVoid: true,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 110,  xMax: 290,  y: 1095 },
    spawnRed:  { xMin: 2110, xMax: 2290, y: 1095 },
    platforms: [
      // TIER 1: Lower Broken Ancient Snow Causeway over Glacial Abyss (2 symmetrical 110px jump gaps: 615..725 & 1675..1785)
      { x1: 20,   y1: 1095, x2: 615,  y2: 1095, thickness: 38 },
      { x1: 725,  y1: 1095, x2: 890,  y2: 1035, thickness: 34 },
      { x1: 890,  y1: 1035, x2: 1510, y2: 1035, thickness: 38 },
      { x1: 1510, y1: 1035, x2: 1675, y2: 1095, thickness: 34 },
      { x1: 1785, y1: 1095, x2: 2380, y2: 1095, thickness: 38 },

      // Carved Snow Outcrop Steps on Outer Cliffs (solid against bullets!)
      { x1: 335,  y1: 955,  x2: 465,  y2: 955,  thickness: 22, oneWay: true },
      { x1: 1935, y1: 955,  x2: 2065, y2: 955,  thickness: 22, oneWay: true },

      // TIER 2: Mid-Level Snow-Draped Ruined Galleries & Center Frozen Keystone Arch (open air shafts 865..1015 & 1385..1535!)
      { x1: 20,   y1: 815,  x2: 310,  y2: 815,  thickness: 30 },
      { x1: 310,  y1: 815,  x2: 495,  y2: 755,  thickness: 30 },
      { x1: 495,  y1: 755,  x2: 865,  y2: 755,  thickness: 32 },
      { x1: 1015, y1: 760,  x2: 1385, y2: 760,  thickness: 32 },
      { x1: 1535, y1: 755,  x2: 1905, y2: 755,  thickness: 32 },
      { x1: 1905, y1: 755,  x2: 2090, y2: 815,  thickness: 30 },
      { x1: 2090, y1: 815,  x2: 2380, y2: 815,  thickness: 30 },

      // TIER 3: High Giant's Summit Crown Viaduct & Flanking Gothic Belfry Watch-Decks
      { x1: 560,  y1: 525,  x2: 790,  y2: 525,  thickness: 30 },
      { x1: 790,  y1: 525,  x2: 965,  y2: 468,  thickness: 30 },
      { x1: 965,  y1: 468,  x2: 1435, y2: 468,  thickness: 34 },
      { x1: 1435, y1: 468,  x2: 1610, y2: 525,  thickness: 30 },
      { x1: 1610, y1: 525,  x2: 1840, y2: 525,  thickness: 30 },

      // 100% SOLID Peaked Ice-Stone Gothic Belfry Roofs (Cannot jump straight up through roofs; walkable & blocks bullets!)
      { x1: 562,  y1: 318,  x2: 668,  y2: 236,  thickness: 20, ceilY: 325, roof: true },
      { x1: 668,  y1: 236,  x2: 682,  y2: 236,  thickness: 20, ceilY: 325, roof: true },
      { x1: 682,  y1: 236,  x2: 788,  y2: 318,  thickness: 20, ceilY: 325, roof: true },

      { x1: 1612, y1: 318,  x2: 1718, y2: 236,  thickness: 20, ceilY: 325, roof: true },
      { x1: 1718, y1: 236,  x2: 1732, y2: 236,  thickness: 20, ceilY: 325, roof: true },
      { x1: 1732, y1: 236,  x2: 1838, y2: 318,  thickness: 20, ceilY: 325, roof: true },
    ],
    // 5 Exact 1:1 Modeled Iron-Bound Frost-Timber Ladders
    ladders: [
      { x: 240,  w: 50, topY: 815, botY: 1095, style: 'painted' },
      { x: 680,  w: 50, topY: 525, botY: 755,  style: 'painted' },
      { x: 1200, w: 52, topY: 760, botY: 1035, style: 'painted' },
      { x: 1720, w: 50, topY: 525, botY: 755,  style: 'painted' },
      { x: 2160, w: 50, topY: 815, botY: 1095, style: 'painted' },
    ],
    // 5 Exact 1:1 Waist-High Snow-Capped Carved Stone Parapets
    covers: [
      { x: 995,  y: 997, w: 100, h: 38 },
      { x: 1305, y: 997, w: 100, h: 38 },
      { x: 755,  y: 717, w: 88,  h: 38 },
      { x: 1557, y: 717, w: 88,  h: 38 },
      { x: 1138, y: 430, w: 124, h: 38 },
    ],
    // 2 Glacial Wind-Rune Updraft Jump Pads aligned directly under the open mid-air shafts!
    jumpPads: [
      { x: 938,  y: 1035, vy: -930 },
      { x: 1462, y: 1035, vy: -930 },
    ],
    // 4 Sculpted Braziers (Warm Golden Summit Fire + Icy Center Frostflame) & 6 Grounded Gothic Lanterns
    lights: [
      { x: 1008, y: 412,  color: '#fbbf24', r: 112, kind: 'brazier' },
      { x: 1392, y: 412,  color: '#fbbf24', r: 112, kind: 'brazier' },
      { x: 1048, y: 706,  color: '#38bdf8', r: 96,  kind: 'brazier' },
      { x: 1352, y: 706,  color: '#38bdf8', r: 96,  kind: 'brazier' },
      { x: 155,  y: 1015, color: '#7dd3fc', r: 82,  kind: 'lantern' },
      { x: 540,  y: 675,  color: '#fde68a', r: 78,  kind: 'lantern' },
      { x: 1860, y: 675,  color: '#fde68a', r: 78,  kind: 'lantern' },
      { x: 2245, y: 1015, color: '#7dd3fc', r: 82,  kind: 'lantern' },
      { x: 615,  y: 462,  color: '#7dd3fc', r: 74,  kind: 'lantern' },
      { x: 1785, y: 462,  color: '#7dd3fc', r: 74,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 400, y: 922 }, { x: 600, y: 720 }, { x: 1090, y: 1000 }, { x: 1085, y: 434 }],
    pickupRight: [{ x: 2000, y: 922 }, { x: 1800, y: 720 }, { x: 1310, y: 1000 }, { x: 1315, y: 434 }],
  },

  // =========================================================================
  // MAP 6: Đảo Thiên Không (farum.jpg — 1:1 Solid Floating Islands + Sky Pavilions + Open-Sky Wind Columns + 2 Rideable Blue Wind Dragons!)
  // =========================================================================
  farum: {
    id: 'farum',
    name: 'Đảo Thiên Không',
    biome: 'farum',
    img: './assets/maps/farum.jpg?v=17',
    bounds: { minX: 48, maxX: 2352 },
    groundY: 1315, // Open bottomless sky storm abyss — falling off ANY floating island = INSTANT DEATH!
    hasBottomVoid: true,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 210,  xMax: 520,  y: 1002 },
    spawnRed:  { xMin: 1880, xMax: 2190, y: 1002 },
    platforms: [
      // TIER 1: Three 100% SOLID Floating Crumbled Temple Islands (exact walkable top y=1002!)
      { x1: 162,  y1: 1002, x2: 762,  y2: 1002, thickness: 38 },
      { x1: 912,  y1: 1002, x2: 1488, y2: 1002, thickness: 38 },
      { x1: 1638, y1: 1002, x2: 2238, y2: 1002, thickness: 38 },

      // Outer 100% SOLID Floating Stone Stepping Slabs (exact top y=806 — hop right onto Sky Pavilion Roofs!)
      { x1: 158,  y1: 806,  x2: 356,  y2: 806,  thickness: 26 },
      { x1: 2044, y1: 806,  x2: 2242, y2: 806,  thickness: 26 },

      // TIER 2: Twin 100% SOLID Mid Floating Carved Marble Bridges (exact top y=702!)
      { x1: 464,  y1: 702,  x2: 906,  y2: 702,  thickness: 32 },
      { x1: 1494, y1: 702,  x2: 1936, y2: 702,  thickness: 32 },

      // TIER 3: 100% SOLID High Floating Ancient Dragon Shrine Bridge (exact top y=420!)
      { x1: 808,  y1: 420,  x2: 1592, y2: 420,  thickness: 34 },

      // 100% SOLID Ancient Sky-Temple Hanging Pavilion Roofs (Cannot jump straight up through roofs; walkable & blocks bullets!)
      { x1: 326,  y1: 892,  x2: 382,  y2: 840,  thickness: 20, ceilY: 904, roof: true },
      { x1: 382,  y1: 840,  x2: 510,  y2: 840,  thickness: 20, ceilY: 904, roof: true },
      { x1: 510,  y1: 840,  x2: 568,  y2: 892,  thickness: 20, ceilY: 904, roof: true },

      { x1: 1832, y1: 892,  x2: 1890, y2: 840,  thickness: 20, ceilY: 904, roof: true },
      { x1: 1890, y1: 840,  x2: 2018, y2: 840,  thickness: 20, ceilY: 904, roof: true },
      { x1: 2018, y1: 840,  x2: 2074, y2: 892,  thickness: 20, ceilY: 904, roof: true },
    ],
    ladders: [],
    // Exact Painted Waist-High Carved Stone Parapets on Center Floating Altar
    covers: [
      { x: 948,  y: 958, w: 186, h: 44 },
      { x: 1266, y: 958, w: 186, h: 44 },
    ],
    // Open-Sky Golden Storm Wind Columns acting like natural sky ladders (100% unobstructed by solid decks!)
    windCurrents: [
      { x: 942,  w: 84, topY: 645, botY: 1185, liftVel: -620, color: '#fde047' },
      { x: 1458, w: 84, topY: 645, botY: 1185, liftVel: -620, color: '#fde047' },
      { x: 750,  w: 84, topY: 368, botY: 696,  liftVel: -650, color: '#fbbf24' },
      { x: 1650, w: 84, topY: 368, botY: 696,  liftVel: -650, color: '#fbbf24' },
      { x: 398,  w: 76, topY: 645, botY: 838,  liftVel: -610, color: '#fde68a', cyclePeriod: 16, cycleOn: 10, cyclePhase: 0 },
      { x: 2002, w: 76, topY: 645, botY: 838,  liftVel: -610, color: '#fde68a', cyclePeriod: 16, cycleOn: 10, cyclePhase: 8 },
    ],
    // 2 Rideable Blue Wind Dragons (Wind Dragon the blue) gliding 100% in open sky between Mid Islands & High Shrine edges!
    rideDragons: [
      { id: 'sky_drg_west', x1: 350,  y1: 605, x2: 750,  y2: 438, period: 10.5, phase: 0.0,  arcY: 24, halfW: 78 },
      { id: 'sky_drg_east', x1: 2050, y1: 605, x2: 1650, y2: 438, period: 10.5, phase: 3.14, arcY: 24, halfW: 78 },
    ],
    jumpPads: [],
    // 2 Blazing Ancient Dragon Storm Braziers + 4 Sky Pavilion Lanterns pinned 1:1 to painting!
    lights: [
      { x: 885,  y: 342, color: '#fb923c', r: 125, kind: 'brazier' },
      { x: 1515, y: 342, color: '#fb923c', r: 125, kind: 'brazier' },
      { x: 380,  y: 942, color: '#fde68a', r: 74,  kind: 'lantern' },
      { x: 564,  y: 924, color: '#fde68a', r: 74,  kind: 'lantern' },
      { x: 1836, y: 924, color: '#fde68a', r: 74,  kind: 'lantern' },
      { x: 2020, y: 942, color: '#fde68a', r: 74,  kind: 'lantern' },
    ],
    pickupLeft:  [{ x: 680, y: 666 }, { x: 460, y: 966 }, { x: 1090, y: 966 }, { x: 1105, y: 384 }],
    pickupRight: [{ x: 1720, y: 666 }, { x: 1940, y: 966 }, { x: 1310, y: 966 }, { x: 1295, y: 384 }],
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
