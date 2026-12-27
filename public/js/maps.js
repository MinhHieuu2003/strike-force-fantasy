// 6 Hand-Inked 2D SFH Cross-Section Maps (2400 x 1350 — Exact 16:9 1:1 Pixel Sync with public/assets/maps/*.jpg!)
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
  {
    id: 'mountaintop',
    name: 'Đỉnh Băng Cự Nhân',
    icon: '❄️',
    tag: 'Cầu cổ vực băng • Bão tuyết ngẫu nhiên & Vực chết',
    img: './assets/maps/mountaintop.jpg',
    previewGrad: 'linear-gradient(135deg, #0f172a 0%, #3b556b 50%, #bae6fd 100%)',
  },
  {
    id: 'farum',
    name: 'Đảo Thiên Không',
    icon: '🌪️',
    tag: 'Đảo đá lơ lửng giữa trời • Vực không trung & Sấm sét cổ long',
    img: './assets/maps/farum.jpg',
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
    img: './assets/maps/village.jpg',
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

      // TIER 2: 100% SOLID Outer Balconies, Sloped Ramps & Gothic Viaduct (use painted Ladders to climb between tiers!)
      { x1: 20,   y1: 716,  x2: 225,  y2: 716,  thickness: 28 },
      { x1: 225,  y1: 716,  x2: 435,  y2: 815,  thickness: 28 },
      { x1: 435,  y1: 815,  x2: 1965, y2: 815,  thickness: 28 },
      { x1: 1965, y1: 815,  x2: 2175, y2: 716,  thickness: 28 },
      { x1: 2175, y1: 716,  x2: 2380, y2: 716,  thickness: 28 },

      // TIER 3: 100% SOLID High Gothic Observatory & Flanking Stone Arches (NO jumping up from underneath!)
      { x1: 790,  y1: 615,  x2: 985,  y2: 515,  thickness: 34 },
      { x1: 985,  y1: 515,  x2: 1415, y2: 515,  thickness: 32 },
      { x1: 1415, y1: 515,  x2: 1610, y2: 615,  thickness: 34 },

      // 100% SOLID Gothic Peaked Cathedral Hall Roofs (Jump in from Outer Ramp corner OR Tier 3 Stone Arch corner!)
      { x1: 452,  y1: 606,  x2: 472,  y2: 598,  thickness: 20, ceilY: 606, roof: true },
      { x1: 472,  y1: 598,  x2: 616,  y2: 392,  thickness: 22, ceilY: 598, roof: true },
      { x1: 616,  y1: 392,  x2: 636,  y2: 392,  thickness: 22, ceilY: 598, roof: true },
      { x1: 636,  y1: 392,  x2: 788,  y2: 598,  thickness: 22, ceilY: 598, roof: true },

      { x1: 1612, y1: 598,  x2: 1764, y2: 392,  thickness: 22, ceilY: 598, roof: true },
      { x1: 1764, y1: 392,  x2: 1784, y2: 392,  thickness: 22, ceilY: 598, roof: true },
      { x1: 1784, y1: 392,  x2: 1928, y2: 598,  thickness: 22, ceilY: 598, roof: true },
      { x1: 1928, y1: 598,  x2: 1948, y2: 606,  thickness: 20, ceilY: 606, roof: true },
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
      // Outer Vault Roofs (100% SOLID — cleanly meet Vault-to-Temple stairs at x=315 & x=2085 with zero wedge overlap!)
      { x1: 110,  y1: 898,  x2: 320,  y2: 898,  thickness: 30 },
      { x1: 2080, y1: 898,  x2: 2290, y2: 898,  thickness: 30 },

      // 100% SOLID Low Landings + Branching Stone Stairs (A/D passes ground floor; W climbs UP; S descends DOWN!)
      { x1: 495,  y1: 1062, x2: 700,  y2: 1062, thickness: 26 },
      { x1: 540,  y1: 1062, x2: 795,  y2: 1238, thickness: 22, oneWay: true, branchStair: true },
      { x1: 1700, y1: 1062, x2: 1905, y2: 1062, thickness: 26 },
      { x1: 1605, y1: 1238, x2: 1860, y2: 1062, thickness: 22, oneWay: true, branchStair: true },

      // TIER 1: 100% SOLID Central Platform & Sloped Tree-Root Bridges
      { x1: 700,  y1: 1062, x2: 910,  y2: 955,  thickness: 28 },
      { x1: 910,  y1: 955,  x2: 1490, y2: 955,  thickness: 28 },
      { x1: 1490, y1: 955,  x2: 1700, y2: 1062, thickness: 28 },

      // TIER 2: 100% SOLID Flanking Marble Temples & Vault-to-Temple Stairs
      { x1: 315,  y1: 898,  x2: 495,  y2: 740,  thickness: 26 },
      { x1: 495,  y1: 740,  x2: 810,  y2: 740,  thickness: 28 },
      { x1: 1590, y1: 740,  x2: 1905, y2: 740,  thickness: 28 },
      { x1: 1905, y1: 740,  x2: 2085, y2: 898,  thickness: 26 },

      // TIER 3: 100% SOLID Central Sacred Golden Altar & Upper Root Bridges
      { x1: 810,  y1: 740,  x2: 990,  y2: 632,  thickness: 28 },
      { x1: 990,  y1: 632,  x2: 1410, y2: 632,  thickness: 30 },
      { x1: 1410, y1: 632,  x2: 1590, y2: 740,  thickness: 28 },

      // 100% SOLID Mossy Marble Temple Roofs (Solid entablature underside ceilY=502 — jump in from Upper Root Bridge / Altar!)
      { x1: 345,  y1: 472,  x2: 418,  y2: 424,  thickness: 32, ceilY: 502, roof: true },
      { x1: 418,  y1: 424,  x2: 682,  y2: 424,  thickness: 32, ceilY: 502, roof: true },
      { x1: 682,  y1: 424,  x2: 755,  y2: 472,  thickness: 32, ceilY: 502, roof: true },

      { x1: 1645, y1: 472,  x2: 1718, y2: 424,  thickness: 32, ceilY: 502, roof: true },
      { x1: 1718, y1: 424,  x2: 1982, y2: 424,  thickness: 32, ceilY: 502, roof: true },
      { x1: 1982, y1: 424,  x2: 2055, y2: 472,  thickness: 32, ceilY: 502, roof: true },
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
    spawnBlue: { xMin: 315,  xMax: 445,  y: 1198 },
    spawnRed:  { xMin: 1955, xMax: 2085, y: 1198 },
    platforms: [
      // Central Obsidian Stepping Island safely sitting in the middle of the Lava Pit!
      { x1: 1055, y1: 1210, x2: 1345, y2: 1210, thickness: 48 },

      // Ground-Level Outer Wooden Crate Steps (outside bunker wall: 1198 -> 1110 -> outer corner of Bunker Roof 1005!)
      { x1: 220,  y1: 1110, x2: 295,  y2: 1110, thickness: 18, oneWay: true },
      { x1: 2105, y1: 1110, x2: 2180, y2: 1110, thickness: 18, oneWay: true },

      // 100% SOLID Left & Right Stone Bunker Roofs (climb via painted Ladders OR jump from outer crates!)
      { x1: 295,  y1: 1005, x2: 635,  y2: 1005, thickness: 30 },
      { x1: 1765, y1: 1005, x2: 2105, y2: 1005, thickness: 30 },

      // TIER 1: 100% SOLID Wooden Siege Ramps & Split Lava-Crossing Bridge (center drop gap 1142..1258!)
      { x1: 635,  y1: 1005, x2: 842,  y2: 895,  thickness: 26 },
      { x1: 842,  y1: 895,  x2: 1142, y2: 895,  thickness: 30 },
      { x1: 1258, y1: 895,  x2: 1558, y2: 895,  thickness: 30 },
      { x1: 1558, y1: 895,  x2: 1765, y2: 1005, thickness: 26 },

      // TIER 2: 100% SOLID Twin Timber Watchtower Platforms (climb via painted Ladders!)
      { x1: 365,  y1: 720,  x2: 685,  y2: 720,  thickness: 28 },
      { x1: 1715, y1: 720,  x2: 2035, y2: 720,  thickness: 28 },

      // TIER 3: 100% SOLID High Golden Citadel Arch Bridge & Chained Side Arches
      { x1: 685,  y1: 720,  x2: 922,  y2: 595,  thickness: 30 },
      { x1: 922,  y1: 595,  x2: 1478, y2: 595,  thickness: 32 },
      { x1: 1478, y1: 595,  x2: 1715, y2: 720,  thickness: 30 },

      // 100% SOLID Wooden Shingle Watchtower Roofs (Solid beam underside ceilY=584 — jump in from Chained Arch or outer corner!)
      { x1: 356,  y1: 568,  x2: 505,  y2: 452,  thickness: 20, ceilY: 584, roof: true },
      { x1: 505,  y1: 452,  x2: 528,  y2: 452,  thickness: 20, ceilY: 584, roof: true },
      { x1: 528,  y1: 452,  x2: 676,  y2: 568,  thickness: 20, ceilY: 584, roof: true },

      { x1: 1724, y1: 568,  x2: 1872, y2: 452,  thickness: 20, ceilY: 584, roof: true },
      { x1: 1872, y1: 452,  x2: 1895, y2: 452,  thickness: 20, ceilY: 584, roof: true },
      { x1: 1895, y1: 452,  x2: 2044, y2: 568,  thickness: 20, ceilY: 584, roof: true },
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

  // =========================================================================
  // MAP 5: Đỉnh Băng Cự Nhân (mountaintop.jpg — Blender 3D->2D Ortho 1:1 Exact Sync!)
  // =========================================================================
  mountaintop: {
    id: 'mountaintop',
    name: 'Đỉnh Băng Cự Nhân',
    biome: 'mountaintop',
    img: './assets/maps/mountaintop.jpg',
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

      // One-Way Carved Snow Outcrop Steps on Outer Cliffs (fluid parkour bypass alongside outer ladders!)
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
  // MAP 6: Đảo Thiên Không (farum.jpg — Floating Sky Islands over Eternal Storm Abyss + Random Dragon Lightning!)
  // =========================================================================
  farum: {
    id: 'farum',
    name: 'Đảo Thiên Không',
    biome: 'farum',
    img: './assets/maps/farum.jpg',
    bounds: { minX: 48, maxX: 2352 },
    groundY: 1315, // Open bottomless sky storm abyss — falling off ANY floating island = INSTANT DEATH!
    hasBottomVoid: true,
    lavaPit: null,
    spawnWalls: [],
    spawnBlue: { xMin: 230,  xMax: 520,  y: 1000 },
    spawnRed:  { xMin: 1880, xMax: 2170, y: 1000 },
    platforms: [
      // TIER 1: Three Symmetrical Floating Crumbled Temple Islands (150px jump chasms between islands!)
      { x1: 162,  y1: 1000, x2: 762,  y2: 1000, thickness: 38 },
      { x1: 912,  y1: 1000, x2: 1488, y2: 1000, thickness: 38 },
      { x1: 1638, y1: 1000, x2: 2238, y2: 1000, thickness: 38 },

      // Outer Floating Stone Stepping Slabs (effortless 196px vertical hop from Lower Islands -> Mid Slabs!)
      { x1: 158,  y1: 804,  x2: 356,  y2: 804,  thickness: 26, oneWay: true },
      { x1: 2044, y1: 804,  x2: 2242, y2: 804,  thickness: 26, oneWay: true },

      // TIER 2: Symmetrical Floating Carved Marble Bridges hovering above the sky chasms (jump up OR double-tap S down!)
      { x1: 464,  y1: 698,  x2: 906,  y2: 698,  thickness: 32, oneWay: true },
      { x1: 1494, y1: 698,  x2: 1936, y2: 698,  thickness: 32, oneWay: true },

      // TIER 3: High Floating Ancient Dragon Shrine Bridge floating in the center of the Eternal Tornado!
      { x1: 808,  y1: 418,  x2: 1592, y2: 418,  thickness: 34, oneWay: true },
    ],
    ladders: [],
    // Exact Painted Waist-High Carved Stone Parapets on Center Floating Altar
    covers: [
      { x: 948,  y: 958, w: 186, h: 42 },
      { x: 1266, y: 958, w: 186, h: 42 },
    ],
    // 2 Swirling Golden Storm-Wind Updraft Pads launching heroes up from Mid Floating Slabs onto the Upper Dragon Shrine!
    jumpPads: [
      { x: 848,  y: 698, vy: -960 },
      { x: 1552, y: 698, vy: -960 },
    ],
    // 2 Blazing Ancient Dragon Storm Braziers pinned 1:1 to painting!
    lights: [
      { x: 885,  y: 342, color: '#fb923c', r: 122, kind: 'brazier' },
      { x: 1515, y: 342, color: '#fb923c', r: 122, kind: 'brazier' },
    ],
    pickupLeft:  [{ x: 680, y: 662 }, { x: 460, y: 964 }, { x: 1090, y: 964 }, { x: 1105, y: 382 }],
    pickupRight: [{ x: 1720, y: 662 }, { x: 1940, y: 964 }, { x: 1310, y: 964 }, { x: 1295, y: 382 }],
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
