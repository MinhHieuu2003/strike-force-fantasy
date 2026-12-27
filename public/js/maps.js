// AUTO-GENERATED 1:1 FROM tools/PaintedMapBuilder4800.cs (v15 — 4800x1350 Hand-Inked Asymmetric Maps!)
// - Exact pixel parity between seamless 3-strip RGBA foreground renders (tile_0..tile_2.png) & physics hitboxes!
// - Strict wind rule: ONLY altus, mountaintop, farum have windCurrents; village, liurnia, erdtree have ZERO wind!

export const MAP_LIST = [
  {
    "id": "village",
    "name": "Làng Cổ Thần Rừng",
    "icon": "🌿",
    "tag": "4800px • Nhà sàn mái tranh bất đối xứng, rễ cây leo, cầu gỗ dốc & cột chui S",
    "img": "./assets/maps/village/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)"
  },
  {
    "id": "liurnia",
    "name": "Học Viện Sương Mù",
    "icon": "🏰",
    "tag": "4800px • Thánh đường Gothic bất đối xứng, cầu vòm, 4 thang sắt & vực sương chết",
    "img": "./assets/maps/liurnia/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #38bdf8 100%)"
  },
  {
    "id": "erdtree",
    "name": "Thánh Địa Cây Thần",
    "icon": "🌳",
    "tag": "4800px • Đền cẩm thạch vàng, rễ đại thụ leo, 4 thang gỗ & đại lộ 4800px",
    "img": "./assets/maps/erdtree/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)"
  },
  {
    "id": "altus",
    "name": "Cao Nguyên Hoàng Kim",
    "icon": "🌋",
    "tag": "4800px • Pháo đài hoàng hôn bất đối xứng, 2 hố dung nham & 2 cột gió nhiệt",
    "img": "./assets/maps/altus/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)"
  },
  {
    "id": "mountaintop",
    "name": "Đỉnh Băng Cự Nhân",
    "icon": "❄️",
    "tag": "4800px • Thành thép băng & bậc đá tuyết leo tầng, 3 cột gió băng & bão tuyết",
    "img": "./assets/maps/mountaintop/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #0f172a 0%, #3b556b 50%, #bae6fd 100%)"
  },
  {
    "id": "farum",
    "name": "Đảo Thiên Không",
    "icon": "🌪️",
    "tag": "4800px • Đảo đá lơ lửng, bậc đá, 3 cột gió, cưỡi 3 Rồng Gió Xanh & Sấm sét",
    "img": "./assets/maps/farum/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #451a03 0%, #b45309 50%, #fde68a 100%)"
  }
];

export const MAPS = {
  "village": {
    "id": "village",
    "name": "Làng Cổ Thần Rừng",
    "biome": "village",
    "img": "./assets/maps/village/preview.jpg",
    "bgImg": "./assets/maps/village/bg.jpg",
    "tiles": ["./assets/maps/village/tile_0.png", "./assets/maps/village/tile_1.png", "./assets/maps/village/tile_2.png"],
    "bounds": { "minX": 50, "maxX": 4750 },
    "groundY": 1265,
    "hasBottomVoid": false,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": { "xMin": 140, "xMax": 430, "y": 920 },
    "spawnRed": { "xMin": 4370, "xMax": 4660, "y": 900 },
    "platforms": [
      { "x1": 70, "y1": 920, "x2": 520, "y2": 920, "thickness": 32, "style": "timber" },
      { "x1": 520, "y1": 920, "x2": 880, "y2": 825, "thickness": 30, "oneWay": true, "style": "log_bridge" },
      { "x1": 880, "y1": 825, "x2": 1280, "y2": 825, "thickness": 32, "style": "timber" },
      { "x1": 290, "y1": 1265, "x2": 630, "y2": 1085, "thickness": 26, "oneWay": true, "style": "root" },
      { "x1": 630, "y1": 1085, "x2": 920, "y2": 965, "thickness": 26, "oneWay": true, "style": "root" },
      { "x1": 1280, "y1": 825, "x2": 1620, "y2": 960, "thickness": 30, "oneWay": true, "style": "log_bridge" },
      { "x1": 1620, "y1": 960, "x2": 2020, "y2": 960, "thickness": 32, "style": "timber" },
      { "x1": 2020, "y1": 960, "x2": 2240, "y2": 975, "thickness": 30, "oneWay": true, "style": "log_bridge" },
      { "x1": 2240, "y1": 975, "x2": 2720, "y2": 975, "thickness": 34, "style": "log_bridge" },
      { "x1": 2200, "y1": 610, "x2": 2660, "y2": 610, "thickness": 30, "oneWay": true, "style": "timber" },
      { "x1": 1290, "y1": 665, "x2": 1660, "y2": 725, "thickness": 26, "oneWay": true, "style": "root" },
      { "x1": 1660, "y1": 725, "x2": 1980, "y2": 645, "thickness": 26, "oneWay": true, "style": "log_bridge" },
      { "x1": 1980, "y1": 645, "x2": 2200, "y2": 610, "thickness": 26, "oneWay": true, "style": "timber" },
      { "x1": 2660, "y1": 610, "x2": 3040, "y2": 735, "thickness": 28, "oneWay": true, "style": "log_bridge" },
      { "x1": 2720, "y1": 975, "x2": 3140, "y2": 1085, "thickness": 30, "oneWay": true, "style": "root" },
      { "x1": 3140, "y1": 1085, "x2": 3530, "y2": 875, "thickness": 30, "oneWay": true, "style": "log_bridge" },
      { "x1": 3530, "y1": 875, "x2": 3960, "y2": 875, "thickness": 32, "style": "timber" },
      { "x1": 3040, "y1": 735, "x2": 3410, "y2": 735, "thickness": 28, "oneWay": true, "style": "timber" },
      { "x1": 3960, "y1": 875, "x2": 4300, "y2": 900, "thickness": 30, "oneWay": true, "style": "log_bridge" },
      { "x1": 4300, "y1": 900, "x2": 4730, "y2": 900, "thickness": 32, "style": "timber" },
      { "x1": 3980, "y1": 1265, "x2": 4290, "y2": 1090, "thickness": 26, "oneWay": true, "style": "root" },
      { "x1": 4290, "y1": 1090, "x2": 4590, "y2": 900, "thickness": 26, "oneWay": true, "style": "root" },
      { "x1": 1220, "y1": 1115, "x2": 1460, "y2": 1115, "thickness": 24, "oneWay": true, "style": "timber" },
      { "x1": 2360, "y1": 1125, "x2": 2610, "y2": 1125, "thickness": 24, "oneWay": true, "style": "timber" },
      { "x1": 3460, "y1": 1120, "x2": 3710, "y2": 1120, "thickness": 24, "oneWay": true, "style": "timber" },
      { "x1": 895, "y1": 635, "x2": 1080, "y2": 505, "thickness": 22, "ceilY": 635, "roof": true, "style": "thatch" },
      { "x1": 1080, "y1": 505, "x2": 1265, "y2": 635, "thickness": 22, "ceilY": 635, "roof": true, "style": "thatch" },
      { "x1": 1655, "y1": 765, "x2": 1820, "y2": 645, "thickness": 22, "ceilY": 765, "roof": true, "style": "thatch" },
      { "x1": 1820, "y1": 645, "x2": 1985, "y2": 765, "thickness": 22, "ceilY": 765, "roof": true, "style": "thatch" },
      { "x1": 2225, "y1": 405, "x2": 2415, "y2": 290, "thickness": 22, "ceilY": 405, "roof": true, "style": "thatch" },
      { "x1": 2415, "y1": 290, "x2": 2605, "y2": 405, "thickness": 22, "ceilY": 405, "roof": true, "style": "thatch" },
      { "x1": 3555, "y1": 675, "x2": 3735, "y2": 550, "thickness": 22, "ceilY": 675, "roof": true, "style": "thatch" },
      { "x1": 3735, "y1": 550, "x2": 3915, "y2": 675, "thickness": 22, "ceilY": 675, "roof": true, "style": "thatch" }
    ],
    "ladders": [
      { "x": 1080, "topY": 825, "botY": 1265, "style": "rope" },
      { "x": 2565, "topY": 610, "botY": 975, "style": "rope" },
      { "x": 3735, "topY": 875, "botY": 1265, "style": "rope" }
    ],
    "walls": [
      { "x": 2435, "y": 612, "w": 72, "h": 308, "style": "timber_pillar" }
    ],
    "covers": [
      { "x": 1900, "y": 920, "w": 92, "h": 40, "style": "wood_fence" },
      { "x": 2830, "y": 1223, "w": 110, "h": 42, "style": "wood_fence" },
      { "x": 3610, "y": 835, "w": 92, "h": 40, "style": "wood_fence" },
      { "x": 1150, "y": 785, "w": 84, "h": 40, "style": "wood_fence" }
    ],
    "windCurrents": [
    ],
    "jumpPads": [],
    "rideDragons": [
    ],
    "lights": [
      { "x": 460, "y": 860, "color": "#7dd3fc", "r": 95, "kind": "lantern" },
      { "x": 1080, "y": 745, "color": "#fde047", "r": 105, "kind": "lantern" },
      { "x": 1820, "y": 880, "color": "#7dd3fc", "r": 92, "kind": "lantern" },
      { "x": 2310, "y": 520, "color": "#fde047", "r": 115, "kind": "lantern" },
      { "x": 2580, "y": 520, "color": "#fde047", "r": 115, "kind": "lantern" },
      { "x": 3220, "y": 680, "color": "#7dd3fc", "r": 95, "kind": "lantern" },
      { "x": 3735, "y": 795, "color": "#fde047", "r": 105, "kind": "lantern" },
      { "x": 4380, "y": 840, "color": "#7dd3fc", "r": 95, "kind": "lantern" }
    ],
    "pickupLeft": [{ "x": 630, "y": 1050 }, { "x": 1080, "y": 790 }, { "x": 1340, "y": 1080 }, { "x": 1820, "y": 925 }, { "x": 2280, "y": 575 }],
    "pickupRight": [{ "x": 2500, "y": 1090 }, { "x": 3220, "y": 700 }, { "x": 3580, "y": 1085 }, { "x": 3740, "y": 840 }, { "x": 4290, "y": 1055 }],
    "practicePresets": { "blue": [{ "x": 1850, "y": 960 }, { "x": 2280, "y": 975 }, { "x": 1080, "y": 825 }], "red": [{ "x": 2620, "y": 975 }, { "x": 3650, "y": 875 }, { "x": 3220, "y": 735 }] }
  },
  "liurnia": {
    "id": "liurnia",
    "name": "Học Viện Sương Mù",
    "biome": "liurnia",
    "img": "./assets/maps/liurnia/preview.jpg",
    "bgImg": "./assets/maps/liurnia/bg.jpg",
    "tiles": ["./assets/maps/liurnia/tile_0.png", "./assets/maps/liurnia/tile_1.png", "./assets/maps/liurnia/tile_2.png"],
    "bounds": { "minX": 50, "maxX": 4750 },
    "groundY": 1295,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": { "xMin": 150, "xMax": 470, "y": 935 },
    "spawnRed": { "xMin": 4330, "xMax": 4650, "y": 910 },
    "platforms": [
      { "x1": 60, "y1": 935, "x2": 560, "y2": 935, "thickness": 40, "style": "gothic_stone" },
      { "x1": 560, "y1": 935, "x2": 880, "y2": 820, "thickness": 32, "oneWay": true, "style": "gothic_bridge" },
      { "x1": 880, "y1": 820, "x2": 1180, "y2": 820, "thickness": 36, "style": "gothic_stone" },
      { "x1": 1070, "y1": 1015, "x2": 1520, "y2": 1015, "thickness": 40, "style": "gothic_stone" },
      { "x1": 1520, "y1": 1015, "x2": 1890, "y2": 905, "thickness": 30, "oneWay": true, "style": "gothic_bridge" },
      { "x1": 1890, "y1": 965, "x2": 2940, "y2": 965, "thickness": 42, "style": "gothic_stone" },
      { "x1": 1560, "y1": 680, "x2": 2040, "y2": 680, "thickness": 34, "oneWay": true, "style": "gothic_stone" },
      { "x1": 2040, "y1": 680, "x2": 2320, "y2": 595, "thickness": 30, "oneWay": true, "style": "gothic_bridge" },
      { "x1": 2320, "y1": 595, "x2": 2780, "y2": 595, "thickness": 36, "oneWay": true, "style": "gothic_stone" },
      { "x1": 2780, "y1": 595, "x2": 3090, "y2": 745, "thickness": 30, "oneWay": true, "style": "gothic_bridge" },
      { "x1": 3090, "y1": 745, "x2": 3390, "y2": 745, "thickness": 32, "oneWay": true, "style": "gothic_stone" },
      { "x1": 3000, "y1": 1045, "x2": 3320, "y2": 1045, "thickness": 38, "style": "gothic_stone" },
      { "x1": 3320, "y1": 1045, "x2": 3440, "y2": 995, "thickness": 34, "oneWay": true, "style": "gothic_bridge" },
      { "x1": 3440, "y1": 995, "x2": 3880, "y2": 995, "thickness": 40, "style": "gothic_stone" },
      { "x1": 3880, "y1": 995, "x2": 4230, "y2": 910, "thickness": 32, "oneWay": true, "style": "gothic_bridge" },
      { "x1": 4230, "y1": 910, "x2": 4740, "y2": 910, "thickness": 40, "style": "gothic_stone" },
      { "x1": 660, "y1": 1090, "x2": 980, "y2": 1090, "thickness": 34, "style": "gothic_stone" },
      { "x1": 3860, "y1": 745, "x2": 4160, "y2": 745, "thickness": 30, "oneWay": true, "style": "gothic_stone" },
      { "x1": 95, "y1": 685, "x2": 280, "y2": 505, "thickness": 22, "ceilY": 685, "roof": true, "style": "slate_roof" },
      { "x1": 280, "y1": 505, "x2": 465, "y2": 685, "thickness": 22, "ceilY": 685, "roof": true, "style": "slate_roof" },
      { "x1": 1115, "y1": 765, "x2": 1295, "y2": 600, "thickness": 22, "ceilY": 765, "roof": true, "style": "slate_roof" },
      { "x1": 1295, "y1": 600, "x2": 1475, "y2": 765, "thickness": 22, "ceilY": 765, "roof": true, "style": "slate_roof" },
      { "x1": 2155, "y1": 705, "x2": 2365, "y2": 520, "thickness": 22, "ceilY": 705, "roof": true, "style": "slate_roof" },
      { "x1": 2365, "y1": 520, "x2": 2575, "y2": 705, "thickness": 22, "ceilY": 705, "roof": true, "style": "slate_roof" },
      { "x1": 3415, "y1": 735, "x2": 3600, "y2": 565, "thickness": 22, "ceilY": 735, "roof": true, "style": "slate_roof" },
      { "x1": 3600, "y1": 565, "x2": 3785, "y2": 735, "thickness": 22, "ceilY": 735, "roof": true, "style": "slate_roof" },
      { "x1": 4285, "y1": 650, "x2": 4475, "y2": 475, "thickness": 22, "ceilY": 650, "roof": true, "style": "slate_roof" },
      { "x1": 4475, "y1": 475, "x2": 4665, "y2": 650, "thickness": 22, "ceilY": 650, "roof": true, "style": "slate_roof" }
    ],
    "ladders": [
      { "x": 1030, "topY": 820, "botY": 1090, "style": "iron" },
      { "x": 1760, "topY": 680, "botY": 965, "style": "iron" },
      { "x": 2640, "topY": 595, "botY": 965, "style": "iron" },
      { "x": 3260, "topY": 745, "botY": 1045, "style": "iron" }
    ],
    "walls": [
    ],
    "covers": [
      { "x": 2020, "y": 923, "w": 104, "h": 42, "style": "gothic_parapet" },
      { "x": 2740, "y": 923, "w": 104, "h": 42, "style": "gothic_parapet" },
      { "x": 2480, "y": 555, "w": 98, "h": 40, "style": "gothic_parapet" },
      { "x": 3620, "y": 955, "w": 98, "h": 40, "style": "gothic_parapet" }
    ],
    "windCurrents": [
    ],
    "jumpPads": [],
    "rideDragons": [
    ],
    "lights": [
      { "x": 1960, "y": 615, "color": "#38bdf8", "r": 130, "kind": "brazier" },
      { "x": 2710, "y": 530, "color": "#38bdf8", "r": 130, "kind": "brazier" },
      { "x": 1020, "y": 755, "color": "#38bdf8", "r": 110, "kind": "brazier" },
      { "x": 3980, "y": 680, "color": "#38bdf8", "r": 110, "kind": "brazier" },
      { "x": 280, "y": 820, "color": "#67e8f9", "r": 95, "kind": "lantern" },
      { "x": 2365, "y": 845, "color": "#67e8f9", "r": 105, "kind": "lantern" },
      { "x": 4475, "y": 795, "color": "#67e8f9", "r": 95, "kind": "lantern" }
    ],
    "pickupLeft": [{ "x": 820, "y": 1055 }, { "x": 1030, "y": 785 }, { "x": 1320, "y": 980 }, { "x": 1790, "y": 645 }, { "x": 2250, "y": 930 }],
    "pickupRight": [{ "x": 2550, "y": 560 }, { "x": 2760, "y": 930 }, { "x": 3160, "y": 1010 }, { "x": 3240, "y": 710 }, { "x": 3990, "y": 710 }],
    "practicePresets": { "blue": [{ "x": 2050, "y": 965 }, { "x": 1780, "y": 680 }, { "x": 1280, "y": 1015 }], "red": [{ "x": 2680, "y": 965 }, { "x": 2520, "y": 595 }, { "x": 3620, "y": 995 }] }
  },
  "erdtree": {
    "id": "erdtree",
    "name": "Thánh Địa Cây Thần",
    "biome": "erdtree",
    "img": "./assets/maps/erdtree/preview.jpg",
    "bgImg": "./assets/maps/erdtree/bg.jpg",
    "tiles": ["./assets/maps/erdtree/tile_0.png", "./assets/maps/erdtree/tile_1.png", "./assets/maps/erdtree/tile_2.png"],
    "bounds": { "minX": 50, "maxX": 4750 },
    "groundY": 1245,
    "hasBottomVoid": false,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": { "xMin": 150, "xMax": 440, "y": 1245 },
    "spawnRed": { "xMin": 4360, "xMax": 4650, "y": 1245 },
    "platforms": [
      { "x1": 210, "y1": 1245, "x2": 590, "y2": 975, "thickness": 28, "oneWay": true, "style": "root" },
      { "x1": 590, "y1": 975, "x2": 1080, "y2": 975, "thickness": 36, "style": "marble" },
      { "x1": 1080, "y1": 975, "x2": 1420, "y2": 1085, "thickness": 28, "oneWay": true, "style": "root" },
      { "x1": 1420, "y1": 1085, "x2": 1720, "y2": 880, "thickness": 28, "oneWay": true, "style": "marble" },
      { "x1": 1720, "y1": 880, "x2": 2560, "y2": 880, "thickness": 38, "style": "marble" },
      { "x1": 1080, "y1": 715, "x2": 1460, "y2": 715, "thickness": 30, "oneWay": true, "style": "marble" },
      { "x1": 1460, "y1": 715, "x2": 1780, "y2": 615, "thickness": 28, "oneWay": true, "style": "root" },
      { "x1": 1780, "y1": 615, "x2": 2480, "y2": 615, "thickness": 34, "oneWay": true, "style": "marble" },
      { "x1": 2480, "y1": 615, "x2": 2860, "y2": 745, "thickness": 28, "oneWay": true, "style": "root" },
      { "x1": 2860, "y1": 745, "x2": 3260, "y2": 745, "thickness": 32, "oneWay": true, "style": "marble" },
      { "x1": 2560, "y1": 880, "x2": 2940, "y2": 1040, "thickness": 30, "oneWay": true, "style": "marble" },
      { "x1": 2940, "y1": 1040, "x2": 3410, "y2": 955, "thickness": 28, "oneWay": true, "style": "marble" },
      { "x1": 3410, "y1": 955, "x2": 3890, "y2": 955, "thickness": 36, "style": "marble" },
      { "x1": 3890, "y1": 955, "x2": 4240, "y2": 1080, "thickness": 28, "oneWay": true, "style": "root" },
      { "x1": 4240, "y1": 1080, "x2": 4560, "y2": 1245, "thickness": 28, "oneWay": true, "style": "root" },
      { "x1": 595, "y1": 715, "x2": 1065, "y2": 715, "thickness": 26, "ceilY": 715, "roof": true, "style": "marble" },
      { "x1": 1955, "y1": 615, "x2": 2445, "y2": 615, "thickness": 26, "ceilY": 615, "roof": true, "style": "marble" },
      { "x1": 3415, "y1": 700, "x2": 3875, "y2": 700, "thickness": 26, "ceilY": 700, "roof": true, "style": "marble" },
      { "x1": 1300, "y1": 1110, "x2": 1520, "y2": 1110, "thickness": 26, "oneWay": true, "style": "marble" },
      { "x1": 2220, "y1": 1090, "x2": 2460, "y2": 1090, "thickness": 26, "oneWay": true, "style": "marble" },
      { "x1": 3080, "y1": 1110, "x2": 3300, "y2": 1110, "thickness": 26, "oneWay": true, "style": "marble" }
    ],
    "ladders": [
      { "x": 940, "topY": 975, "botY": 1245, "style": "wood" },
      { "x": 1880, "topY": 880, "botY": 1245, "style": "wood" },
      { "x": 2360, "topY": 615, "botY": 880, "style": "wood" },
      { "x": 3580, "topY": 955, "botY": 1245, "style": "wood" }
    ],
    "walls": [
    ],
    "covers": [
      { "x": 1420, "y": 1203, "w": 98, "h": 42, "style": "marble_cover" },
      { "x": 2140, "y": 838, "w": 110, "h": 42, "style": "marble_cover" },
      { "x": 2760, "y": 1203, "w": 116, "h": 42, "style": "marble_cover" },
      { "x": 3690, "y": 913, "w": 98, "h": 42, "style": "marble_cover" }
    ],
    "windCurrents": [
    ],
    "jumpPads": [],
    "rideDragons": [
    ],
    "lights": [
      { "x": 830, "y": 835, "color": "#fde047", "r": 115, "kind": "lantern" },
      { "x": 2200, "y": 740, "color": "#fde047", "r": 135, "kind": "lantern" },
      { "x": 3645, "y": 815, "color": "#fde047", "r": 115, "kind": "lantern" },
      { "x": 1260, "y": 665, "color": "#fef08a", "r": 95, "kind": "brazier" },
      { "x": 3060, "y": 695, "color": "#fef08a", "r": 95, "kind": "brazier" }
    ],
    "pickupLeft": [{ "x": 830, "y": 940 }, { "x": 1260, "y": 680 }, { "x": 1410, "y": 1075 }, { "x": 1980, "y": 845 }, { "x": 2130, "y": 580 }],
    "pickupRight": [{ "x": 2340, "y": 1055 }, { "x": 2680, "y": 1205 }, { "x": 3060, "y": 710 }, { "x": 3190, "y": 1075 }, { "x": 3650, "y": 920 }],
    "practicePresets": { "blue": [{ "x": 1950, "y": 880 }, { "x": 2150, "y": 615 }, { "x": 1350, "y": 1245 }], "red": [{ "x": 2500, "y": 880 }, { "x": 3100, "y": 745 }, { "x": 3500, "y": 1245 }] }
  },
  "altus": {
    "id": "altus",
    "name": "Cao Nguyên Hoàng Kim",
    "biome": "altus",
    "img": "./assets/maps/altus/preview.jpg",
    "bgImg": "./assets/maps/altus/bg.jpg",
    "tiles": ["./assets/maps/altus/tile_0.png", "./assets/maps/altus/tile_1.png", "./assets/maps/altus/tile_2.png"],
    "bounds": { "minX": 50, "maxX": 4750 },
    "groundY": 1205,
    "hasBottomVoid": false,
    "lavaPit": { "x1": 1480, "x2": 2880 },
    "lavaPits": [{ "x1": 1480, "x2": 2880 }, { "x1": 3540, "x2": 4080 }],
    "spawnWalls": [],
    "spawnBlue": { "xMin": 150, "xMax": 450, "y": 1205 },
    "spawnRed": { "xMin": 4350, "xMax": 4650, "y": 1205 },
    "platforms": [
      { "x1": 550, "y1": 905, "x2": 1180, "y2": 905, "thickness": 38, "style": "sandstone" },
      { "x1": 1180, "y1": 905, "x2": 1490, "y2": 795, "thickness": 30, "oneWay": true, "style": "siege_wood" },
      { "x1": 1490, "y1": 795, "x2": 1890, "y2": 795, "thickness": 34, "oneWay": true, "style": "sandstone" },
      { "x1": 1890, "y1": 795, "x2": 2190, "y2": 625, "thickness": 30, "oneWay": true, "style": "siege_wood" },
      { "x1": 2190, "y1": 625, "x2": 2760, "y2": 625, "thickness": 36, "oneWay": true, "style": "sandstone" },
      { "x1": 2760, "y1": 625, "x2": 2940, "y2": 915, "thickness": 30, "oneWay": true, "style": "siege_wood" },
      { "x1": 1660, "y1": 1020, "x2": 2030, "y2": 1020, "thickness": 44, "style": "basalt" },
      { "x1": 2210, "y1": 955, "x2": 2660, "y2": 955, "thickness": 48, "style": "basalt" },
      { "x1": 2880, "y1": 915, "x2": 3420, "y2": 915, "thickness": 38, "style": "sandstone" },
      { "x1": 3420, "y1": 915, "x2": 3660, "y2": 780, "thickness": 30, "oneWay": true, "style": "siege_wood" },
      { "x1": 3660, "y1": 780, "x2": 4050, "y2": 780, "thickness": 34, "oneWay": true, "style": "sandstone" },
      { "x1": 4050, "y1": 780, "x2": 4340, "y2": 930, "thickness": 30, "oneWay": true, "style": "siege_wood" },
      { "x1": 4340, "y1": 930, "x2": 4680, "y2": 930, "thickness": 34, "style": "sandstone" },
      { "x1": 3690, "y1": 1045, "x2": 3940, "y2": 1045, "thickness": 40, "style": "basalt" },
      { "x1": 680, "y1": 680, "x2": 860, "y2": 520, "thickness": 22, "ceilY": 680, "roof": true, "style": "altus_tile" },
      { "x1": 860, "y1": 520, "x2": 1040, "y2": 680, "thickness": 22, "ceilY": 680, "roof": true, "style": "altus_tile" },
      { "x1": 3010, "y1": 695, "x2": 3180, "y2": 540, "thickness": 22, "ceilY": 695, "roof": true, "style": "altus_tile" },
      { "x1": 3180, "y1": 540, "x2": 3350, "y2": 695, "thickness": 22, "ceilY": 695, "roof": true, "style": "altus_tile" }
    ],
    "ladders": [
      { "x": 660, "topY": 905, "botY": 1205, "style": "wood" },
      { "x": 2440, "topY": 625, "botY": 955, "style": "wood" },
      { "x": 4490, "topY": 930, "botY": 1205, "style": "wood" }
    ],
    "walls": [
    ],
    "covers": [
      { "x": 1760, "y": 978, "w": 92, "h": 42, "style": "rune_crate" },
      { "x": 2380, "y": 913, "w": 106, "h": 42, "style": "stone_parapet" },
      { "x": 3050, "y": 1163, "w": 98, "h": 42, "style": "rune_crate" },
      { "x": 4210, "y": 1163, "w": 98, "h": 42, "style": "rune_crate" }
    ],
    "windCurrents": [
      { "x": 1570, "w": 92, "topY": 620, "botY": 1180, "liftVel": -640, "color": "#fb923c" },
      { "x": 3810, "w": 92, "topY": 600, "botY": 1030, "liftVel": -630, "color": "#fb923c" }
    ],
    "jumpPads": [],
    "rideDragons": [
    ],
    "lights": [
      { "x": 690, "y": 825, "color": "#fbbf24", "r": 115, "kind": "lantern" },
      { "x": 2475, "y": 555, "color": "#fb923c", "r": 135, "kind": "brazier" },
      { "x": 3030, "y": 835, "color": "#fbbf24", "r": 115, "kind": "lantern" },
      { "x": 3850, "y": 710, "color": "#fb923c", "r": 125, "kind": "brazier" }
    ],
    "pickupLeft": [{ "x": 860, "y": 870 }, { "x": 1140, "y": 1165 }, { "x": 1680, "y": 760 }, { "x": 1850, "y": 985 }, { "x": 2280, "y": 590 }],
    "pickupRight": [{ "x": 2540, "y": 920 }, { "x": 3180, "y": 880 }, { "x": 3320, "y": 1165 }, { "x": 3820, "y": 745 }, { "x": 4460, "y": 895 }],
    "practicePresets": { "blue": [{ "x": 1860, "y": 1020 }, { "x": 2320, "y": 955 }, { "x": 860, "y": 905 }], "red": [{ "x": 2580, "y": 955 }, { "x": 3180, "y": 915 }, { "x": 3840, "y": 780 }] }
  },
  "mountaintop": {
    "id": "mountaintop",
    "name": "Đỉnh Băng Cự Nhân",
    "biome": "mountaintop",
    "img": "./assets/maps/mountaintop/preview.jpg",
    "bgImg": "./assets/maps/mountaintop/bg.jpg",
    "tiles": ["./assets/maps/mountaintop/tile_0.png", "./assets/maps/mountaintop/tile_1.png", "./assets/maps/mountaintop/tile_2.png"],
    "bounds": { "minX": 50, "maxX": 4750 },
    "groundY": 1300,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": { "xMin": 150, "xMax": 470, "y": 960 },
    "spawnRed": { "xMin": 4330, "xMax": 4650, "y": 900 },
    "platforms": [
      { "x1": 60, "y1": 960, "x2": 560, "y2": 960, "thickness": 42, "style": "ice_steel" },
      { "x1": 660, "y1": 1020, "x2": 1040, "y2": 1020, "thickness": 38, "style": "ice_steel" },
      { "x1": 1120, "y1": 900, "x2": 1340, "y2": 900, "thickness": 34, "style": "ice_step" },
      { "x1": 1390, "y1": 765, "x2": 1620, "y2": 765, "thickness": 34, "style": "ice_step" },
      { "x1": 1680, "y1": 645, "x2": 1930, "y2": 645, "thickness": 34, "style": "ice_step" },
      { "x1": 1640, "y1": 960, "x2": 2660, "y2": 960, "thickness": 46, "style": "ice_steel" },
      { "x1": 1930, "y1": 645, "x2": 2460, "y2": 645, "thickness": 36, "oneWay": true, "style": "ice_steel" },
      { "x1": 2660, "y1": 960, "x2": 2980, "y2": 945, "thickness": 28, "oneWay": true, "style": "chain_bridge" },
      { "x1": 2980, "y1": 945, "x2": 3840, "y2": 945, "thickness": 44, "style": "ice_steel" },
      { "x1": 3080, "y1": 635, "x2": 3660, "y2": 635, "thickness": 36, "oneWay": true, "style": "ice_steel" },
      { "x1": 3710, "y1": 765, "x2": 3940, "y2": 765, "thickness": 34, "style": "ice_step" },
      { "x1": 3990, "y1": 900, "x2": 4220, "y2": 900, "thickness": 34, "style": "ice_step" },
      { "x1": 4240, "y1": 900, "x2": 4740, "y2": 900, "thickness": 42, "style": "ice_steel" },
      { "x1": 2460, "y1": 645, "x2": 2760, "y2": 560, "thickness": 30, "oneWay": true, "style": "chain_bridge" },
      { "x1": 2760, "y1": 560, "x2": 3080, "y2": 635, "thickness": 30, "oneWay": true, "style": "chain_bridge" }
    ],
    "ladders": [
      { "x": 1830, "topY": 645, "botY": 960, "style": "iron" },
      { "x": 2360, "topY": 645, "botY": 960, "style": "iron" },
      { "x": 3220, "topY": 635, "botY": 945, "style": "iron" }
    ],
    "walls": [
    ],
    "covers": [
      { "x": 2020, "y": 918, "w": 108, "h": 42, "style": "ice_parapet" },
      { "x": 2440, "y": 918, "w": 108, "h": 42, "style": "ice_parapet" },
      { "x": 3440, "y": 903, "w": 108, "h": 42, "style": "ice_parapet" }
    ],
    "windCurrents": [
      { "x": 1080, "w": 94, "topY": 590, "botY": 1210, "liftVel": -640, "color": "#7dd3fc" },
      { "x": 2830, "w": 94, "topY": 520, "botY": 1210, "liftVel": -650, "color": "#7dd3fc" },
      { "x": 3950, "w": 94, "topY": 580, "botY": 1210, "liftVel": -640, "color": "#7dd3fc" }
    ],
    "jumpPads": [],
    "rideDragons": [
    ],
    "lights": [
      { "x": 360, "y": 880, "color": "#fbbf24", "r": 110, "kind": "lantern" },
      { "x": 1960, "y": 570, "color": "#fbbf24", "r": 120, "kind": "lantern" },
      { "x": 2200, "y": 865, "color": "#7dd3fc", "r": 120, "kind": "brazier" },
      { "x": 3350, "y": 560, "color": "#fbbf24", "r": 120, "kind": "lantern" },
      { "x": 4480, "y": 820, "color": "#fbbf24", "r": 110, "kind": "lantern" }
    ],
    "pickupLeft": [{ "x": 840, "y": 985 }, { "x": 1230, "y": 865 }, { "x": 1505, "y": 730 }, { "x": 2120, "y": 925 }, { "x": 2180, "y": 610 }],
    "pickupRight": [{ "x": 2780, "y": 525 }, { "x": 3260, "y": 910 }, { "x": 3420, "y": 600 }, { "x": 3825, "y": 730 }, { "x": 4380, "y": 865 }],
    "practicePresets": { "blue": [{ "x": 1900, "y": 960 }, { "x": 2150, "y": 645 }, { "x": 1230, "y": 900 }], "red": [{ "x": 2500, "y": 960 }, { "x": 3350, "y": 635 }, { "x": 3825, "y": 765 }] }
  },
  "farum": {
    "id": "farum",
    "name": "Đảo Thiên Không",
    "biome": "farum",
    "img": "./assets/maps/farum/preview.jpg",
    "bgImg": "./assets/maps/farum/bg.jpg",
    "tiles": ["./assets/maps/farum/tile_0.png", "./assets/maps/farum/tile_1.png", "./assets/maps/farum/tile_2.png"],
    "bounds": { "minX": 50, "maxX": 4750 },
    "groundY": 1315,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": { "xMin": 150, "xMax": 450, "y": 930 },
    "spawnRed": { "xMin": 4350, "xMax": 4650, "y": 900 },
    "platforms": [
      { "x1": 60, "y1": 930, "x2": 560, "y2": 930, "thickness": 48, "style": "sky_island" },
      { "x1": 740, "y1": 695, "x2": 1060, "y2": 695, "thickness": 42, "style": "sky_island" },
      { "x1": 1220, "y1": 1035, "x2": 1540, "y2": 1035, "thickness": 44, "style": "sky_island" },
      { "x1": 590, "y1": 825, "x2": 730, "y2": 825, "thickness": 36, "style": "stone_step" },
      { "x1": 1480, "y1": 885, "x2": 1650, "y2": 885, "thickness": 36, "style": "stone_step" },
      { "x1": 1630, "y1": 735, "x2": 1800, "y2": 735, "thickness": 36, "style": "stone_step" },
      { "x1": 1890, "y1": 985, "x2": 2740, "y2": 985, "thickness": 52, "style": "sky_island" },
      { "x1": 1710, "y1": 545, "x2": 2500, "y2": 545, "thickness": 44, "style": "sky_island" },
      { "x1": 2860, "y1": 455, "x2": 3600, "y2": 455, "thickness": 46, "style": "sky_island" },
      { "x1": 2850, "y1": 765, "x2": 3190, "y2": 765, "thickness": 44, "style": "sky_island" },
      { "x1": 3300, "y1": 1045, "x2": 3660, "y2": 1045, "thickness": 46, "style": "sky_island" },
      { "x1": 3650, "y1": 895, "x2": 3830, "y2": 895, "thickness": 36, "style": "stone_step" },
      { "x1": 3900, "y1": 735, "x2": 4190, "y2": 735, "thickness": 42, "style": "sky_island" },
      { "x1": 4240, "y1": 900, "x2": 4740, "y2": 900, "thickness": 48, "style": "sky_island" }
    ],
    "ladders": [
      { "x": 2160, "topY": 545, "botY": 985, "style": "bronze" },
      { "x": 3050, "topY": 455, "botY": 765, "style": "bronze" }
    ],
    "walls": [
    ],
    "covers": [
      { "x": 2040, "y": 943, "w": 130, "h": 42, "style": "sky_parapet" },
      { "x": 2430, "y": 943, "w": 130, "h": 42, "style": "sky_parapet" },
      { "x": 1960, "y": 505, "w": 124, "h": 40, "style": "sky_parapet" },
      { "x": 3160, "y": 415, "w": 124, "h": 40, "style": "sky_parapet" }
    ],
    "windCurrents": [
      { "x": 1150, "w": 96, "topY": 540, "botY": 1210, "liftVel": -650, "color": "#fde047" },
      { "x": 2680, "w": 96, "topY": 430, "botY": 1120, "liftVel": -660, "color": "#fde047" },
      { "x": 3780, "w": 96, "topY": 510, "botY": 1190, "liftVel": -650, "color": "#fde047" }
    ],
    "jumpPads": [],
    "rideDragons": [
      { "id": "sky_drg_west", "x1": 920, "y1": 920, "x2": 1660, "y2": 610, "period": 11, "phase": 0, "arcY": 42, "halfW": 94 },
      { "id": "sky_drg_mid", "x1": 2200, "y1": 835, "x2": 2940, "y2": 555, "period": 12.2, "phase": 2.1, "arcY": 46, "halfW": 98 },
      { "id": "sky_drg_east", "x1": 3360, "y1": 625, "x2": 4040, "y2": 885, "period": 11.4, "phase": 4.2, "arcY": 40, "halfW": 94 }
    ],
    "lights": [
      { "x": 1770, "y": 475, "color": "#fb923c", "r": 135, "kind": "brazier" },
      { "x": 2420, "y": 475, "color": "#fb923c", "r": 135, "kind": "brazier" },
      { "x": 2930, "y": 385, "color": "#fb923c", "r": 135, "kind": "brazier" },
      { "x": 3520, "y": 385, "color": "#fb923c", "r": 135, "kind": "brazier" },
      { "x": 900, "y": 620, "color": "#fde68a", "r": 95, "kind": "lantern" },
      { "x": 4040, "y": 650, "color": "#fde68a", "r": 95, "kind": "lantern" }
    ],
    "pickupLeft": [{ "x": 900, "y": 660 }, { "x": 1380, "y": 1000 }, { "x": 2060, "y": 510 }, { "x": 2280, "y": 950 }, { "x": 420, "y": 895 }],
    "pickupRight": [{ "x": 3020, "y": 730 }, { "x": 3240, "y": 420 }, { "x": 3480, "y": 1010 }, { "x": 4040, "y": 700 }, { "x": 4420, "y": 865 }],
    "practicePresets": { "blue": [{ "x": 2080, "y": 985 }, { "x": 1980, "y": 545 }, { "x": 1380, "y": 1035 }], "red": [{ "x": 2540, "y": 985 }, { "x": 3000, "y": 765 }, { "x": 3200, "y": 455 }] }
  }
};

export function getMap(mapId) {
  return MAPS[mapId] || MAPS.village;
}

export function getPlatformYAt(p, x) {
  if (p.y1 === p.y2) return p.y1;
  const t = Math.max(0, Math.min(1, (x - p.x1) / (p.x2 - p.x1)));
  return p.y1 + (p.y2 - p.y1) * t;
}

export function getLavaPitAtX(map, x, pad = 0) {
  if (!map) return null;
  if (map.lavaPits && map.lavaPits.length > 0) {
    for (const lp of map.lavaPits) {
      if (x > lp.x1 + pad && x < lp.x2 - pad) return lp;
    }
    return null;
  }
  if (map.lavaPit && x > map.lavaPit.x1 + pad && x < map.lavaPit.x2 - pad) return map.lavaPit;
  return null;
}

export function getRideDragonState(d, time) {
  const period = d.period || 11.5;
  const phase = d.phase || 0;
  const omega = (Math.PI * 2) / period;
  const u = 0.5 - 0.5 * Math.cos(time * omega + phase);
  const duDt = 0.5 * omega * Math.sin(time * omega + phase);
  const x = d.x1 + (d.x2 - d.x1) * u;
  const arc = Math.sin(u * Math.PI) * (d.arcY || 36);
  const y = d.y1 + (d.y2 - d.y1) * u - arc;
  const vx = (d.x2 - d.x1) * duDt;
  const dArcDt = Math.cos(u * Math.PI) * Math.PI * (d.arcY || 36) * duDt;
  const vy = (d.y2 - d.y1) * duDt - dArcDt;
  const facing = Math.abs(vx) > 4 ? (vx >= 0 ? 1 : -1) : ((d.x2 >= d.x1) ? 1 : -1);
  return { x, y, vx, vy, facing, halfW: d.halfW || 92, topY: y - 16 };
}
