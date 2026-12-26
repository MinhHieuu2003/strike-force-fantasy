// AUTO-GENERATED 1:1 FROM blender_src/map_layouts_4800x1350.py (4800 x 1350 Double-Length Asymmetric SFH Maps!)
// - Exact pixel parity between Blender 3-strip RGBA foreground renders (tile_0..tile_2.png) & physics hitboxes!
// - Supports multi-pit lava, swirling Wind Updraft Columns (windCurrents), and deterministic Rideable Sky Dragons (rideDragons)!

export const MAP_LIST = [
  {
    "id": "village",
    "name": "Làng Cổ Thần Rừng",
    "icon": "🌿",
    "tag": "4800px • Nhà sàn lệch tầng, cầu gỗ dốc, cột chui S & luồng gió rừng",
    "img": "./assets/maps/village/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)"
  },
  {
    "id": "liurnia",
    "name": "Học Viện Sương Mù",
    "icon": "🏰",
    "tag": "4800px • Thánh đường Gothic bất đối xứng, luồng gió ma thuật & vực sương chết",
    "img": "./assets/maps/liurnia/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #38bdf8 100%)"
  },
  {
    "id": "erdtree",
    "name": "Thánh Địa Cây Thần",
    "icon": "🌳",
    "tag": "4800px • Đền cẩm thạch & rễ đại thụ bất đối xứng, bậc đá tự nhiên & gió thần",
    "img": "./assets/maps/erdtree/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)"
  },
  {
    "id": "altus",
    "name": "Cao Nguyên Hoàng Kim",
    "icon": "🌋",
    "tag": "4800px • Pháo đài hoàng hôn bất đối xứng, 2 hố dung nham & cầu xích cổ",
    "img": "./assets/maps/altus/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)"
  },
  {
    "id": "mountaintop",
    "name": "Đỉnh Băng Cự Nhân",
    "icon": "❄️",
    "tag": "4800px • Sườn tuyết thông & thành băng bất đối xứng, bão tuyết & luồng gió băng",
    "img": "./assets/maps/mountaintop/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #0f172a 0%, #3b556b 50%, #bae6fd 100%)"
  },
  {
    "id": "farum",
    "name": "Đảo Thiên Không",
    "icon": "🌪️",
    "tag": "4800px • Đảo đá lơ lửng bất đối xứng • Cưỡi 3 Cổ Long bay qua vực & Sấm sét",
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
    "tiles": [
      "./assets/maps/village/tile_0.png",
      "./assets/maps/village/tile_1.png",
      "./assets/maps/village/tile_2.png"
    ],
    "bounds": {
      "minX": 50,
      "maxX": 4750
    },
    "groundY": 1265,
    "hasBottomVoid": false,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 150,
      "xMax": 430,
      "y": 910
    },
    "spawnRed": {
      "xMin": 4370,
      "xMax": 4650,
      "y": 890
    },
    "platforms": [
      {
        "x1": 90,
        "y1": 910,
        "x2": 520,
        "y2": 910,
        "thickness": 28,
        "style": "timber"
      },
      {
        "x1": 520,
        "y1": 910,
        "x2": 840,
        "y2": 825,
        "thickness": 26,
        "style": "timber"
      },
      {
        "x1": 840,
        "y1": 825,
        "x2": 1240,
        "y2": 825,
        "thickness": 28,
        "style": "timber"
      },
      {
        "x1": 1240,
        "y1": 825,
        "x2": 1460,
        "y2": 925,
        "thickness": 26,
        "style": "timber"
      },
      {
        "x1": 240,
        "y1": 1265,
        "x2": 480,
        "y2": 1110,
        "thickness": 22,
        "oneWay": true,
        "style": "root"
      },
      {
        "x1": 560,
        "y1": 1095,
        "x2": 780,
        "y2": 1095,
        "thickness": 22,
        "oneWay": true,
        "style": "stone"
      },
      {
        "x1": 980,
        "y1": 1045,
        "x2": 1540,
        "y2": 975,
        "thickness": 26,
        "style": "timber"
      },
      {
        "x1": 1560,
        "y1": 670,
        "x2": 1980,
        "y2": 670,
        "thickness": 28,
        "style": "timber"
      },
      {
        "x1": 1980,
        "y1": 670,
        "x2": 2260,
        "y2": 780,
        "thickness": 26,
        "style": "timber"
      },
      {
        "x1": 1820,
        "y1": 975,
        "x2": 2580,
        "y2": 975,
        "thickness": 28,
        "style": "timber"
      },
      {
        "x1": 2260,
        "y1": 580,
        "x2": 2680,
        "y2": 580,
        "thickness": 30,
        "oneWay": true,
        "style": "timber"
      },
      {
        "x1": 2680,
        "y1": 580,
        "x2": 3020,
        "y2": 720,
        "thickness": 26,
        "style": "timber"
      },
      {
        "x1": 3020,
        "y1": 720,
        "x2": 3440,
        "y2": 720,
        "thickness": 28,
        "style": "timber"
      },
      {
        "x1": 2740,
        "y1": 1030,
        "x2": 3240,
        "y2": 945,
        "thickness": 26,
        "style": "timber"
      },
      {
        "x1": 3240,
        "y1": 945,
        "x2": 3660,
        "y2": 1020,
        "thickness": 26,
        "style": "timber"
      },
      {
        "x1": 2080,
        "y1": 1140,
        "x2": 2340,
        "y2": 1140,
        "thickness": 22,
        "oneWay": true,
        "style": "stone"
      },
      {
        "x1": 3040,
        "y1": 1135,
        "x2": 3260,
        "y2": 1135,
        "thickness": 22,
        "oneWay": true,
        "style": "stone"
      },
      {
        "x1": 3560,
        "y1": 815,
        "x2": 3920,
        "y2": 765,
        "thickness": 28,
        "style": "timber"
      },
      {
        "x1": 3920,
        "y1": 765,
        "x2": 4240,
        "y2": 890,
        "thickness": 26,
        "style": "timber"
      },
      {
        "x1": 4240,
        "y1": 890,
        "x2": 4710,
        "y2": 890,
        "thickness": 28,
        "style": "timber"
      },
      {
        "x1": 3900,
        "y1": 1110,
        "x2": 4140,
        "y2": 1110,
        "thickness": 22,
        "oneWay": true,
        "style": "stone"
      },
      {
        "x1": 4300,
        "y1": 1110,
        "x2": 4560,
        "y2": 1265,
        "thickness": 22,
        "oneWay": true,
        "style": "root"
      },
      {
        "x1": 890,
        "y1": 655,
        "x2": 1040,
        "y2": 530,
        "thickness": 20,
        "ceilY": 655,
        "roof": true,
        "style": "thatch"
      },
      {
        "x1": 1040,
        "y1": 530,
        "x2": 1190,
        "y2": 655,
        "thickness": 20,
        "ceilY": 655,
        "roof": true,
        "style": "thatch"
      },
      {
        "x1": 3080,
        "y1": 555,
        "x2": 3240,
        "y2": 430,
        "thickness": 20,
        "ceilY": 555,
        "roof": true,
        "style": "thatch"
      },
      {
        "x1": 3240,
        "y1": 430,
        "x2": 3400,
        "y2": 555,
        "thickness": 20,
        "ceilY": 555,
        "roof": true,
        "style": "thatch"
      }
    ],
    "ladders": [],
    "walls": [
      {
        "x": 2435,
        "y": 610,
        "w": 72,
        "h": 310,
        "style": "timber_pillar"
      }
    ],
    "covers": [
      {
        "x": 1950,
        "y": 935,
        "w": 110,
        "h": 40,
        "style": "wood_fence"
      },
      {
        "x": 2860,
        "y": 1225,
        "w": 120,
        "h": 40,
        "style": "wood_fence"
      },
      {
        "x": 3680,
        "y": 775,
        "w": 100,
        "h": 40,
        "style": "wood_fence"
      }
    ],
    "windCurrents": [
      {
        "x": 1500,
        "w": 92,
        "topY": 620,
        "botY": 1260,
        "liftVel": -610,
        "color": "#5eead4"
      },
      {
        "x": 2635,
        "w": 92,
        "topY": 540,
        "botY": 1260,
        "liftVel": -620,
        "color": "#5eead4"
      },
      {
        "x": 3500,
        "w": 92,
        "topY": 670,
        "botY": 1260,
        "liftVel": -600,
        "color": "#5eead4"
      }
    ],
    "jumpPads": [],
    "rideDragons": [],
    "lights": [
      {
        "x": 450,
        "y": 830,
        "color": "#7dd3fc",
        "r": 90,
        "kind": "lantern"
      },
      {
        "x": 1040,
        "y": 730,
        "color": "#fde047",
        "r": 95,
        "kind": "lantern"
      },
      {
        "x": 1770,
        "y": 595,
        "color": "#7dd3fc",
        "r": 88,
        "kind": "lantern"
      },
      {
        "x": 2310,
        "y": 500,
        "color": "#fde047",
        "r": 105,
        "kind": "lantern"
      },
      {
        "x": 2630,
        "y": 500,
        "color": "#fde047",
        "r": 105,
        "kind": "lantern"
      },
      {
        "x": 3240,
        "y": 625,
        "color": "#7dd3fc",
        "r": 92,
        "kind": "lantern"
      },
      {
        "x": 4380,
        "y": 815,
        "color": "#7dd3fc",
        "r": 90,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 1040,
        "y": 790
      },
      {
        "x": 1770,
        "y": 635
      },
      {
        "x": 1320,
        "y": 1230
      },
      {
        "x": 2120,
        "y": 940
      },
      {
        "x": 670,
        "y": 1060
      }
    ],
    "pickupRight": [
      {
        "x": 2470,
        "y": 545
      },
      {
        "x": 3240,
        "y": 685
      },
      {
        "x": 3440,
        "y": 965
      },
      {
        "x": 3820,
        "y": 745
      },
      {
        "x": 3980,
        "y": 1230
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 1880,
          "y": 975
        },
        {
          "x": 1680,
          "y": 670
        },
        {
          "x": 2050,
          "y": 975
        }
      ],
      "red": [
        {
          "x": 2450,
          "y": 975
        },
        {
          "x": 2580,
          "y": 580
        },
        {
          "x": 2920,
          "y": 975
        }
      ]
    }
  },
  "liurnia": {
    "id": "liurnia",
    "name": "Học Viện Sương Mù",
    "biome": "liurnia",
    "img": "./assets/maps/liurnia/preview.jpg",
    "bgImg": "./assets/maps/liurnia/bg.jpg",
    "tiles": [
      "./assets/maps/liurnia/tile_0.png",
      "./assets/maps/liurnia/tile_1.png",
      "./assets/maps/liurnia/tile_2.png"
    ],
    "bounds": {
      "minX": 48,
      "maxX": 4752
    },
    "groundY": 1295,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 110,
      "xMax": 420,
      "y": 1060
    },
    "spawnRed": {
      "xMin": 4380,
      "xMax": 4690,
      "y": 1020
    },
    "platforms": [
      {
        "x1": 40,
        "y1": 1060,
        "x2": 820,
        "y2": 1060,
        "thickness": 34,
        "style": "gothic"
      },
      {
        "x1": 940,
        "y1": 1090,
        "x2": 1520,
        "y2": 1090,
        "thickness": 32,
        "style": "gothic"
      },
      {
        "x1": 420,
        "y1": 890,
        "x2": 620,
        "y2": 890,
        "thickness": 22,
        "oneWay": true,
        "style": "gothic_step"
      },
      {
        "x1": 160,
        "y1": 740,
        "x2": 860,
        "y2": 740,
        "thickness": 30,
        "style": "gothic"
      },
      {
        "x1": 860,
        "y1": 740,
        "x2": 1180,
        "y2": 825,
        "thickness": 28,
        "oneWay": true,
        "style": "gothic"
      },
      {
        "x1": 1180,
        "y1": 825,
        "x2": 1760,
        "y2": 825,
        "thickness": 30,
        "style": "gothic"
      },
      {
        "x1": 620,
        "y1": 575,
        "x2": 1160,
        "y2": 575,
        "thickness": 28,
        "oneWay": true,
        "style": "gothic"
      },
      {
        "x1": 1660,
        "y1": 1040,
        "x2": 2440,
        "y2": 1040,
        "thickness": 34,
        "style": "gothic"
      },
      {
        "x1": 2580,
        "y1": 1085,
        "x2": 3180,
        "y2": 1085,
        "thickness": 32,
        "style": "gothic"
      },
      {
        "x1": 1940,
        "y1": 745,
        "x2": 2920,
        "y2": 745,
        "thickness": 32,
        "style": "gothic"
      },
      {
        "x1": 1520,
        "y1": 510,
        "x2": 2360,
        "y2": 510,
        "thickness": 32,
        "oneWay": true,
        "style": "gothic"
      },
      {
        "x1": 2360,
        "y1": 510,
        "x2": 2680,
        "y2": 605,
        "thickness": 28,
        "oneWay": true,
        "style": "gothic"
      },
      {
        "x1": 3320,
        "y1": 1020,
        "x2": 3880,
        "y2": 1020,
        "thickness": 32,
        "style": "gothic"
      },
      {
        "x1": 4020,
        "y1": 1020,
        "x2": 4760,
        "y2": 1020,
        "thickness": 34,
        "style": "gothic"
      },
      {
        "x1": 3080,
        "y1": 830,
        "x2": 3960,
        "y2": 780,
        "thickness": 30,
        "style": "gothic"
      },
      {
        "x1": 4140,
        "y1": 850,
        "x2": 4340,
        "y2": 850,
        "thickness": 22,
        "oneWay": true,
        "style": "gothic_step"
      },
      {
        "x1": 4160,
        "y1": 690,
        "x2": 4680,
        "y2": 690,
        "thickness": 28,
        "style": "gothic"
      },
      {
        "x1": 2880,
        "y1": 545,
        "x2": 3660,
        "y2": 545,
        "thickness": 30,
        "oneWay": true,
        "style": "gothic"
      },
      {
        "x1": 3660,
        "y1": 545,
        "x2": 3980,
        "y2": 655,
        "thickness": 28,
        "oneWay": true,
        "style": "gothic"
      }
    ],
    "ladders": [
      {
        "x": 2240,
        "w": 52,
        "topY": 745,
        "botY": 1040,
        "style": "iron"
      }
    ],
    "walls": [],
    "covers": [
      {
        "x": 1140,
        "y": 1052,
        "w": 110,
        "h": 38,
        "style": "gothic_parapet"
      },
      {
        "x": 1960,
        "y": 1002,
        "w": 115,
        "h": 38,
        "style": "gothic_parapet"
      },
      {
        "x": 2440,
        "y": 707,
        "w": 120,
        "h": 38,
        "style": "gothic_parapet"
      },
      {
        "x": 1820,
        "y": 472,
        "w": 110,
        "h": 38,
        "style": "gothic_parapet"
      },
      {
        "x": 3480,
        "y": 756,
        "w": 110,
        "h": 38,
        "style": "gothic_parapet"
      },
      {
        "x": 3180,
        "y": 507,
        "w": 115,
        "h": 38,
        "style": "gothic_parapet"
      }
    ],
    "windCurrents": [
      {
        "x": 880,
        "w": 96,
        "topY": 540,
        "botY": 1240,
        "liftVel": -640,
        "color": "#38bdf8"
      },
      {
        "x": 1840,
        "w": 96,
        "topY": 480,
        "botY": 1180,
        "liftVel": -640,
        "color": "#38bdf8"
      },
      {
        "x": 3000,
        "w": 96,
        "topY": 510,
        "botY": 1180,
        "liftVel": -640,
        "color": "#38bdf8"
      },
      {
        "x": 4050,
        "w": 96,
        "topY": 640,
        "botY": 1240,
        "liftVel": -630,
        "color": "#38bdf8"
      }
    ],
    "jumpPads": [],
    "rideDragons": [],
    "lights": [
      {
        "x": 320,
        "y": 980,
        "color": "#67e8f9",
        "r": 95,
        "kind": "lantern"
      },
      {
        "x": 1570,
        "y": 445,
        "color": "#38bdf8",
        "r": 125,
        "kind": "brazier"
      },
      {
        "x": 2310,
        "y": 445,
        "color": "#38bdf8",
        "r": 125,
        "kind": "brazier"
      },
      {
        "x": 2930,
        "y": 480,
        "color": "#38bdf8",
        "r": 115,
        "kind": "brazier"
      },
      {
        "x": 3610,
        "y": 480,
        "color": "#38bdf8",
        "r": 115,
        "kind": "brazier"
      },
      {
        "x": 1340,
        "y": 750,
        "color": "#67e8f9",
        "r": 90,
        "kind": "lantern"
      },
      {
        "x": 3520,
        "y": 945,
        "color": "#fde68a",
        "r": 90,
        "kind": "lantern"
      },
      {
        "x": 4460,
        "y": 945,
        "color": "#67e8f9",
        "r": 95,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 740,
        "y": 705
      },
      {
        "x": 1220,
        "y": 1055
      },
      {
        "x": 1940,
        "y": 475
      },
      {
        "x": 2120,
        "y": 1005
      },
      {
        "x": 1450,
        "y": 790
      }
    ],
    "pickupRight": [
      {
        "x": 2650,
        "y": 710
      },
      {
        "x": 2880,
        "y": 1050
      },
      {
        "x": 3300,
        "y": 510
      },
      {
        "x": 3620,
        "y": 985
      },
      {
        "x": 4380,
        "y": 655
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 1980,
          "y": 745
        },
        {
          "x": 1840,
          "y": 1040
        },
        {
          "x": 2150,
          "y": 745
        }
      ],
      "red": [
        {
          "x": 2680,
          "y": 745
        },
        {
          "x": 2740,
          "y": 1085
        },
        {
          "x": 2980,
          "y": 545
        }
      ]
    }
  },
  "erdtree": {
    "id": "erdtree",
    "name": "Thánh Địa Cây Thần",
    "biome": "erdtree",
    "img": "./assets/maps/erdtree/preview.jpg",
    "bgImg": "./assets/maps/erdtree/bg.jpg",
    "tiles": [
      "./assets/maps/erdtree/tile_0.png",
      "./assets/maps/erdtree/tile_1.png",
      "./assets/maps/erdtree/tile_2.png"
    ],
    "bounds": {
      "minX": 60,
      "maxX": 4740
    },
    "groundY": 1245,
    "hasBottomVoid": false,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 120,
      "xMax": 420,
      "y": 1245
    },
    "spawnRed": {
      "xMin": 4380,
      "xMax": 4680,
      "y": 1245
    },
    "platforms": [
      {
        "x1": 240,
        "y1": 1095,
        "x2": 520,
        "y2": 1095,
        "thickness": 24,
        "oneWay": true,
        "style": "marble_step"
      },
      {
        "x1": 520,
        "y1": 1095,
        "x2": 820,
        "y2": 965,
        "thickness": 28,
        "style": "marble"
      },
      {
        "x1": 820,
        "y1": 965,
        "x2": 1460,
        "y2": 965,
        "thickness": 30,
        "style": "marble"
      },
      {
        "x1": 1460,
        "y1": 965,
        "x2": 1760,
        "y2": 1095,
        "thickness": 28,
        "style": "marble"
      },
      {
        "x1": 960,
        "y1": 785,
        "x2": 1520,
        "y2": 725,
        "thickness": 28,
        "oneWay": true,
        "style": "marble"
      },
      {
        "x1": 1920,
        "y1": 995,
        "x2": 2680,
        "y2": 995,
        "thickness": 32,
        "style": "marble"
      },
      {
        "x1": 1740,
        "y1": 655,
        "x2": 2580,
        "y2": 655,
        "thickness": 34,
        "oneWay": true,
        "style": "marble"
      },
      {
        "x1": 2580,
        "y1": 655,
        "x2": 2920,
        "y2": 795,
        "thickness": 28,
        "oneWay": true,
        "style": "marble"
      },
      {
        "x1": 2880,
        "y1": 1085,
        "x2": 3240,
        "y2": 1085,
        "thickness": 26,
        "oneWay": true,
        "style": "marble_step"
      },
      {
        "x1": 3180,
        "y1": 925,
        "x2": 3880,
        "y2": 925,
        "thickness": 30,
        "style": "marble"
      },
      {
        "x1": 3880,
        "y1": 925,
        "x2": 4200,
        "y2": 1065,
        "thickness": 28,
        "style": "marble"
      },
      {
        "x1": 4280,
        "y1": 1095,
        "x2": 4560,
        "y2": 1095,
        "thickness": 24,
        "oneWay": true,
        "style": "marble_step"
      },
      {
        "x1": 2980,
        "y1": 745,
        "x2": 3740,
        "y2": 745,
        "thickness": 30,
        "oneWay": true,
        "style": "marble"
      },
      {
        "x1": 3560,
        "y1": 565,
        "x2": 4240,
        "y2": 565,
        "thickness": 30,
        "oneWay": true,
        "style": "marble"
      }
    ],
    "ladders": [
      {
        "x": 2300,
        "w": 52,
        "topY": 995,
        "botY": 1245,
        "style": "wood"
      }
    ],
    "walls": [],
    "covers": [
      {
        "x": 1060,
        "y": 1205,
        "w": 135,
        "h": 40,
        "style": "marble_parapet"
      },
      {
        "x": 2080,
        "y": 615,
        "w": 130,
        "h": 40,
        "style": "marble_parapet"
      },
      {
        "x": 2740,
        "y": 1205,
        "w": 135,
        "h": 40,
        "style": "marble_parapet"
      },
      {
        "x": 3440,
        "y": 885,
        "w": 125,
        "h": 40,
        "style": "marble_parapet"
      },
      {
        "x": 3840,
        "y": 525,
        "w": 120,
        "h": 40,
        "style": "marble_parapet"
      }
    ],
    "windCurrents": [
      {
        "x": 1835,
        "w": 92,
        "topY": 610,
        "botY": 1240,
        "liftVel": -620,
        "color": "#fde047"
      },
      {
        "x": 2840,
        "w": 92,
        "topY": 700,
        "botY": 1240,
        "liftVel": -610,
        "color": "#fde047"
      },
      {
        "x": 4255,
        "w": 92,
        "topY": 530,
        "botY": 1240,
        "liftVel": -610,
        "color": "#fde047"
      }
    ],
    "jumpPads": [],
    "rideDragons": [],
    "lights": [
      {
        "x": 1820,
        "y": 585,
        "color": "#fbbf24",
        "r": 130,
        "kind": "brazier"
      },
      {
        "x": 2500,
        "y": 585,
        "color": "#fbbf24",
        "r": 130,
        "kind": "brazier"
      },
      {
        "x": 3620,
        "y": 495,
        "color": "#fbbf24",
        "r": 120,
        "kind": "brazier"
      },
      {
        "x": 4180,
        "y": 495,
        "color": "#fbbf24",
        "r": 120,
        "kind": "brazier"
      },
      {
        "x": 860,
        "y": 890,
        "color": "#fde68a",
        "r": 90,
        "kind": "lantern"
      },
      {
        "x": 3240,
        "y": 850,
        "color": "#fde68a",
        "r": 90,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 1140,
        "y": 930
      },
      {
        "x": 1260,
        "y": 725
      },
      {
        "x": 1520,
        "y": 1210
      },
      {
        "x": 2160,
        "y": 620
      },
      {
        "x": 2200,
        "y": 960
      }
    ],
    "pickupRight": [
      {
        "x": 3040,
        "y": 1210
      },
      {
        "x": 3360,
        "y": 710
      },
      {
        "x": 3560,
        "y": 890
      },
      {
        "x": 3920,
        "y": 530
      },
      {
        "x": 4120,
        "y": 1210
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 2050,
          "y": 995
        },
        {
          "x": 1920,
          "y": 655
        },
        {
          "x": 1820,
          "y": 1245
        }
      ],
      "red": [
        {
          "x": 2550,
          "y": 995
        },
        {
          "x": 2440,
          "y": 655
        },
        {
          "x": 2860,
          "y": 1245
        }
      ]
    }
  },
  "altus": {
    "id": "altus",
    "name": "Cao Nguyên Hoàng Kim",
    "biome": "altus",
    "img": "./assets/maps/altus/preview.jpg",
    "bgImg": "./assets/maps/altus/bg.jpg",
    "tiles": [
      "./assets/maps/altus/tile_0.png",
      "./assets/maps/altus/tile_1.png",
      "./assets/maps/altus/tile_2.png"
    ],
    "bounds": {
      "minX": 70,
      "maxX": 4730
    },
    "groundY": 1205,
    "hasBottomVoid": false,
    "lavaPit": {
      "x1": 1520,
      "x2": 2920,
      "deathY": 1272
    },
    "lavaPits": [
      {
        "x1": 1520,
        "x2": 2920,
        "deathY": 1272
      },
      {
        "x1": 3520,
        "x2": 4060,
        "deathY": 1272
      }
    ],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 140,
      "xMax": 460,
      "y": 1205
    },
    "spawnRed": {
      "xMin": 4340,
      "xMax": 4660,
      "y": 1205
    },
    "platforms": [
      {
        "x1": 340,
        "y1": 1060,
        "x2": 560,
        "y2": 1060,
        "thickness": 24,
        "oneWay": true,
        "style": "fortress_wood"
      },
      {
        "x1": 560,
        "y1": 940,
        "x2": 1160,
        "y2": 940,
        "thickness": 32,
        "style": "fortress_wood"
      },
      {
        "x1": 1160,
        "y1": 940,
        "x2": 1540,
        "y2": 845,
        "thickness": 28,
        "oneWay": true,
        "style": "fortress_stone"
      },
      {
        "x1": 420,
        "y1": 670,
        "x2": 1040,
        "y2": 670,
        "thickness": 30,
        "oneWay": true,
        "style": "fortress_stone"
      },
      {
        "x1": 1040,
        "y1": 670,
        "x2": 1440,
        "y2": 760,
        "thickness": 28,
        "oneWay": true,
        "style": "fortress_wood"
      },
      {
        "x1": 1760,
        "y1": 1160,
        "x2": 2160,
        "y2": 1160,
        "thickness": 56,
        "style": "basalt"
      },
      {
        "x1": 2360,
        "y1": 1110,
        "x2": 2740,
        "y2": 1110,
        "thickness": 56,
        "style": "basalt"
      },
      {
        "x1": 1540,
        "y1": 845,
        "x2": 2080,
        "y2": 845,
        "thickness": 30,
        "style": "fortress_stone"
      },
      {
        "x1": 2320,
        "y1": 885,
        "x2": 3020,
        "y2": 885,
        "thickness": 30,
        "style": "fortress_stone"
      },
      {
        "x1": 1860,
        "y1": 555,
        "x2": 2780,
        "y2": 555,
        "thickness": 34,
        "oneWay": true,
        "style": "fortress_stone"
      },
      {
        "x1": 3020,
        "y1": 885,
        "x2": 3340,
        "y2": 1015,
        "thickness": 28,
        "oneWay": true,
        "style": "fortress_wood"
      },
      {
        "x1": 3340,
        "y1": 1015,
        "x2": 4220,
        "y2": 965,
        "thickness": 32,
        "style": "fortress_stone"
      },
      {
        "x1": 4220,
        "y1": 1065,
        "x2": 4440,
        "y2": 1065,
        "thickness": 24,
        "oneWay": true,
        "style": "fortress_wood"
      },
      {
        "x1": 3220,
        "y1": 715,
        "x2": 3960,
        "y2": 715,
        "thickness": 30,
        "oneWay": true,
        "style": "fortress_stone"
      },
      {
        "x1": 3960,
        "y1": 715,
        "x2": 4380,
        "y2": 835,
        "thickness": 28,
        "oneWay": true,
        "style": "fortress_wood"
      }
    ],
    "ladders": [
      {
        "x": 860,
        "w": 52,
        "topY": 940,
        "botY": 1205,
        "style": "wood"
      }
    ],
    "walls": [],
    "covers": [
      {
        "x": 1880,
        "y": 1122,
        "w": 110,
        "h": 38,
        "style": "fortress_crate"
      },
      {
        "x": 2480,
        "y": 1072,
        "w": 110,
        "h": 38,
        "style": "fortress_crate"
      },
      {
        "x": 1760,
        "y": 807,
        "w": 105,
        "h": 38,
        "style": "fortress_crate"
      },
      {
        "x": 2240,
        "y": 517,
        "w": 140,
        "h": 38,
        "style": "fortress_parapet"
      },
      {
        "x": 3660,
        "y": 952,
        "w": 115,
        "h": 38,
        "style": "fortress_parapet"
      }
    ],
    "windCurrents": [
      {
        "x": 1420,
        "w": 92,
        "topY": 620,
        "botY": 1190,
        "liftVel": -640,
        "color": "#fb923c"
      },
      {
        "x": 2200,
        "w": 100,
        "topY": 520,
        "botY": 1140,
        "liftVel": -660,
        "color": "#fb923c"
      },
      {
        "x": 3100,
        "w": 92,
        "topY": 670,
        "botY": 1190,
        "liftVel": -630,
        "color": "#fb923c"
      }
    ],
    "jumpPads": [],
    "rideDragons": [],
    "lights": [
      {
        "x": 1910,
        "y": 485,
        "color": "#fb923c",
        "r": 135,
        "kind": "brazier"
      },
      {
        "x": 2730,
        "y": 485,
        "color": "#fb923c",
        "r": 135,
        "kind": "brazier"
      },
      {
        "x": 680,
        "y": 605,
        "color": "#fb923c",
        "r": 110,
        "kind": "brazier"
      },
      {
        "x": 3620,
        "y": 645,
        "color": "#fb923c",
        "r": 110,
        "kind": "brazier"
      },
      {
        "x": 380,
        "y": 1120,
        "color": "#fde68a",
        "r": 85,
        "kind": "lantern"
      },
      {
        "x": 4420,
        "y": 1120,
        "color": "#fde68a",
        "r": 85,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 740,
        "y": 635
      },
      {
        "x": 1120,
        "y": 1170
      },
      {
        "x": 1940,
        "y": 1120
      },
      {
        "x": 1820,
        "y": 810
      },
      {
        "x": 2220,
        "y": 520
      }
    ],
    "pickupRight": [
      {
        "x": 2540,
        "y": 1075
      },
      {
        "x": 2760,
        "y": 850
      },
      {
        "x": 3560,
        "y": 680
      },
      {
        "x": 3760,
        "y": 950
      },
      {
        "x": 4180,
        "y": 1170
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 1760,
          "y": 845
        },
        {
          "x": 1940,
          "y": 1160
        },
        {
          "x": 1980,
          "y": 555
        }
      ],
      "red": [
        {
          "x": 2620,
          "y": 885
        },
        {
          "x": 2520,
          "y": 1110
        },
        {
          "x": 2640,
          "y": 555
        }
      ]
    }
  },
  "mountaintop": {
    "id": "mountaintop",
    "name": "Đỉnh Băng Cự Nhân",
    "biome": "mountaintop",
    "img": "./assets/maps/mountaintop/preview.jpg",
    "bgImg": "./assets/maps/mountaintop/bg.jpg",
    "tiles": [
      "./assets/maps/mountaintop/tile_0.png",
      "./assets/maps/mountaintop/tile_1.png",
      "./assets/maps/mountaintop/tile_2.png"
    ],
    "bounds": {
      "minX": 48,
      "maxX": 4752
    },
    "groundY": 1300,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 120,
      "xMax": 420,
      "y": 1080
    },
    "spawnRed": {
      "xMin": 4380,
      "xMax": 4680,
      "y": 1040
    },
    "platforms": [
      {
        "x1": 40,
        "y1": 1080,
        "x2": 760,
        "y2": 1080,
        "thickness": 38,
        "style": "ice_stone"
      },
      {
        "x1": 760,
        "y1": 1080,
        "x2": 1140,
        "y2": 965,
        "thickness": 34,
        "style": "ice_stone"
      },
      {
        "x1": 1140,
        "y1": 965,
        "x2": 1680,
        "y2": 965,
        "thickness": 34,
        "style": "ice_stone"
      },
      {
        "x1": 340,
        "y1": 925,
        "x2": 560,
        "y2": 925,
        "thickness": 22,
        "oneWay": true,
        "style": "ice_step"
      },
      {
        "x1": 180,
        "y1": 765,
        "x2": 880,
        "y2": 725,
        "thickness": 30,
        "style": "ice_stone"
      },
      {
        "x1": 980,
        "y1": 625,
        "x2": 1540,
        "y2": 625,
        "thickness": 30,
        "oneWay": true,
        "style": "ice_stone"
      },
      {
        "x1": 1820,
        "y1": 1035,
        "x2": 2920,
        "y2": 1035,
        "thickness": 38,
        "style": "ice_stone"
      },
      {
        "x1": 1960,
        "y1": 755,
        "x2": 2740,
        "y2": 755,
        "thickness": 32,
        "style": "ice_stone"
      },
      {
        "x1": 2160,
        "y1": 495,
        "x2": 3060,
        "y2": 495,
        "thickness": 34,
        "oneWay": true,
        "style": "ice_stone"
      },
      {
        "x1": 3060,
        "y1": 1040,
        "x2": 3760,
        "y2": 1040,
        "thickness": 36,
        "style": "ice_stone"
      },
      {
        "x1": 3900,
        "y1": 1040,
        "x2": 4760,
        "y2": 1040,
        "thickness": 38,
        "style": "ice_stone"
      },
      {
        "x1": 2980,
        "y1": 815,
        "x2": 3680,
        "y2": 745,
        "thickness": 30,
        "style": "ice_stone"
      },
      {
        "x1": 3680,
        "y1": 745,
        "x2": 4380,
        "y2": 745,
        "thickness": 32,
        "oneWay": true,
        "style": "ice_stone"
      },
      {
        "x1": 4160,
        "y1": 895,
        "x2": 4380,
        "y2": 895,
        "thickness": 22,
        "oneWay": true,
        "style": "ice_step"
      },
      {
        "x1": 3480,
        "y1": 555,
        "x2": 4240,
        "y2": 555,
        "thickness": 30,
        "oneWay": true,
        "style": "ice_stone"
      }
    ],
    "ladders": [
      {
        "x": 2350,
        "w": 52,
        "topY": 755,
        "botY": 1035,
        "style": "iron"
      }
    ],
    "walls": [],
    "covers": [
      {
        "x": 1280,
        "y": 927,
        "w": 110,
        "h": 38,
        "style": "ice_parapet"
      },
      {
        "x": 2140,
        "y": 997,
        "w": 115,
        "h": 38,
        "style": "ice_parapet"
      },
      {
        "x": 2580,
        "y": 997,
        "w": 115,
        "h": 38,
        "style": "ice_parapet"
      },
      {
        "x": 2520,
        "y": 457,
        "w": 130,
        "h": 38,
        "style": "ice_parapet"
      },
      {
        "x": 3860,
        "y": 707,
        "w": 115,
        "h": 38,
        "style": "ice_parapet"
      }
    ],
    "windCurrents": [
      {
        "x": 1750,
        "w": 96,
        "topY": 560,
        "botY": 1160,
        "liftVel": -640,
        "color": "#7dd3fc"
      },
      {
        "x": 2860,
        "w": 96,
        "topY": 470,
        "botY": 1080,
        "liftVel": -650,
        "color": "#7dd3fc"
      },
      {
        "x": 3830,
        "w": 96,
        "topY": 530,
        "botY": 1180,
        "liftVel": -640,
        "color": "#7dd3fc"
      }
    ],
    "jumpPads": [],
    "rideDragons": [],
    "lights": [
      {
        "x": 2220,
        "y": 430,
        "color": "#fbbf24",
        "r": 125,
        "kind": "brazier"
      },
      {
        "x": 3000,
        "y": 430,
        "color": "#fbbf24",
        "r": 125,
        "kind": "brazier"
      },
      {
        "x": 2020,
        "y": 695,
        "color": "#38bdf8",
        "r": 105,
        "kind": "brazier"
      },
      {
        "x": 2680,
        "y": 695,
        "color": "#38bdf8",
        "r": 105,
        "kind": "brazier"
      },
      {
        "x": 420,
        "y": 995,
        "color": "#7dd3fc",
        "r": 90,
        "kind": "lantern"
      },
      {
        "x": 3740,
        "y": 665,
        "color": "#fde68a",
        "r": 90,
        "kind": "lantern"
      },
      {
        "x": 4440,
        "y": 960,
        "color": "#7dd3fc",
        "r": 90,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 620,
        "y": 695
      },
      {
        "x": 1340,
        "y": 590
      },
      {
        "x": 1440,
        "y": 930
      },
      {
        "x": 2280,
        "y": 1000
      },
      {
        "x": 2400,
        "y": 460
      }
    ],
    "pickupRight": [
      {
        "x": 2620,
        "y": 720
      },
      {
        "x": 2860,
        "y": 460
      },
      {
        "x": 3380,
        "y": 1005
      },
      {
        "x": 3880,
        "y": 520
      },
      {
        "x": 4120,
        "y": 710
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 2080,
          "y": 755
        },
        {
          "x": 2020,
          "y": 1035
        },
        {
          "x": 2300,
          "y": 495
        }
      ],
      "red": [
        {
          "x": 2640,
          "y": 755
        },
        {
          "x": 2740,
          "y": 1035
        },
        {
          "x": 2920,
          "y": 495
        }
      ]
    }
  },
  "farum": {
    "id": "farum",
    "name": "Đảo Thiên Không",
    "biome": "farum",
    "img": "./assets/maps/farum/preview.jpg",
    "bgImg": "./assets/maps/farum/bg.jpg",
    "tiles": [
      "./assets/maps/farum/tile_0.png",
      "./assets/maps/farum/tile_1.png",
      "./assets/maps/farum/tile_2.png"
    ],
    "bounds": {
      "minX": 50,
      "maxX": 4750
    },
    "groundY": 1315,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 160,
      "xMax": 540,
      "y": 995
    },
    "spawnRed": {
      "xMin": 4260,
      "xMax": 4640,
      "y": 945
    },
    "platforms": [
      {
        "x1": 100,
        "y1": 995,
        "x2": 820,
        "y2": 995,
        "thickness": 42,
        "style": "sky_island"
      },
      {
        "x1": 240,
        "y1": 815,
        "x2": 520,
        "y2": 815,
        "thickness": 28,
        "oneWay": true,
        "style": "sky_slab"
      },
      {
        "x1": 620,
        "y1": 690,
        "x2": 1180,
        "y2": 690,
        "thickness": 34,
        "oneWay": true,
        "style": "sky_island"
      },
      {
        "x1": 1020,
        "y1": 1035,
        "x2": 1660,
        "y2": 1035,
        "thickness": 40,
        "style": "sky_island"
      },
      {
        "x1": 1320,
        "y1": 850,
        "x2": 1580,
        "y2": 850,
        "thickness": 26,
        "oneWay": true,
        "style": "sky_slab"
      },
      {
        "x1": 1920,
        "y1": 985,
        "x2": 2680,
        "y2": 985,
        "thickness": 42,
        "style": "sky_island"
      },
      {
        "x1": 1680,
        "y1": 545,
        "x2": 2460,
        "y2": 545,
        "thickness": 36,
        "oneWay": true,
        "style": "sky_island"
      },
      {
        "x1": 2740,
        "y1": 765,
        "x2": 3280,
        "y2": 765,
        "thickness": 34,
        "oneWay": true,
        "style": "sky_island"
      },
      {
        "x1": 2840,
        "y1": 455,
        "x2": 3560,
        "y2": 455,
        "thickness": 36,
        "oneWay": true,
        "style": "sky_island"
      },
      {
        "x1": 3080,
        "y1": 1045,
        "x2": 3740,
        "y2": 1045,
        "thickness": 40,
        "style": "sky_island"
      },
      {
        "x1": 3460,
        "y1": 865,
        "x2": 3720,
        "y2": 865,
        "thickness": 26,
        "oneWay": true,
        "style": "sky_slab"
      },
      {
        "x1": 3780,
        "y1": 715,
        "x2": 4360,
        "y2": 715,
        "thickness": 34,
        "oneWay": true,
        "style": "sky_island"
      },
      {
        "x1": 4020,
        "y1": 945,
        "x2": 4700,
        "y2": 945,
        "thickness": 42,
        "style": "sky_island"
      }
    ],
    "ladders": [],
    "walls": [],
    "covers": [
      {
        "x": 2080,
        "y": 943,
        "w": 150,
        "h": 42,
        "style": "sky_parapet"
      },
      {
        "x": 2400,
        "y": 943,
        "w": 150,
        "h": 42,
        "style": "sky_parapet"
      },
      {
        "x": 1980,
        "y": 505,
        "w": 140,
        "h": 40,
        "style": "sky_parapet"
      },
      {
        "x": 3120,
        "y": 415,
        "w": 140,
        "h": 40,
        "style": "sky_parapet"
      }
    ],
    "windCurrents": [
      {
        "x": 1790,
        "w": 96,
        "topY": 520,
        "botY": 1040,
        "liftVel": -640,
        "color": "#fde047"
      },
      {
        "x": 2680,
        "w": 96,
        "topY": 440,
        "botY": 990,
        "liftVel": -650,
        "color": "#fde047"
      }
    ],
    "jumpPads": [],
    "rideDragons": [
      {
        "id": "sky_drg_west",
        "x1": 890,
        "y1": 945,
        "x2": 1620,
        "y2": 600,
        "period": 11.0,
        "phase": 0.0,
        "arcY": 38,
        "halfW": 88
      },
      {
        "id": "sky_drg_mid",
        "x1": 2180,
        "y1": 830,
        "x2": 2960,
        "y2": 525,
        "period": 12.5,
        "phase": 2.1,
        "arcY": 44,
        "halfW": 92
      },
      {
        "id": "sky_drg_east",
        "x1": 3340,
        "y1": 620,
        "x2": 3990,
        "y2": 890,
        "period": 11.5,
        "phase": 4.2,
        "arcY": 38,
        "halfW": 88
      }
    ],
    "lights": [
      {
        "x": 1750,
        "y": 475,
        "color": "#fb923c",
        "r": 135,
        "kind": "brazier"
      },
      {
        "x": 2390,
        "y": 475,
        "color": "#fb923c",
        "r": 135,
        "kind": "brazier"
      },
      {
        "x": 2910,
        "y": 385,
        "color": "#fb923c",
        "r": 135,
        "kind": "brazier"
      },
      {
        "x": 3490,
        "y": 385,
        "color": "#fb923c",
        "r": 135,
        "kind": "brazier"
      },
      {
        "x": 860,
        "y": 620,
        "color": "#fde68a",
        "r": 95,
        "kind": "lantern"
      },
      {
        "x": 4060,
        "y": 645,
        "color": "#fde68a",
        "r": 95,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 900,
        "y": 655
      },
      {
        "x": 1340,
        "y": 1000
      },
      {
        "x": 2060,
        "y": 510
      },
      {
        "x": 2280,
        "y": 950
      },
      {
        "x": 460,
        "y": 960
      }
    ],
    "pickupRight": [
      {
        "x": 3000,
        "y": 730
      },
      {
        "x": 3200,
        "y": 420
      },
      {
        "x": 3420,
        "y": 1010
      },
      {
        "x": 4060,
        "y": 680
      },
      {
        "x": 4360,
        "y": 910
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 2080,
          "y": 985
        },
        {
          "x": 1960,
          "y": 545
        },
        {
          "x": 1380,
          "y": 1035
        }
      ],
      "red": [
        {
          "x": 2520,
          "y": 985
        },
        {
          "x": 2980,
          "y": 765
        },
        {
          "x": 3180,
          "y": 455
        }
      ]
    }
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

// Deterministic moving position for Rideable Sky Dragons on Đảo Thiên Không (100% synced Host & Clients with 0 extra net bytes!)
export function getRideDragonState(d, time) {
  const period = d.period || 11.5;
  const phase = d.phase || 0;
  const omega = (Math.PI * 2) / period;
  const u = 0.5 - 0.5 * Math.cos(time * omega + phase); // smooth ease-in-out 0..1..0
  const duDt = 0.5 * omega * Math.sin(time * omega + phase);
  const x = d.x1 + (d.x2 - d.x1) * u;
  const arc = Math.sin(u * Math.PI) * (d.arcY || 36);
  const y = d.y1 + (d.y2 - d.y1) * u - arc;
  const vx = (d.x2 - d.x1) * duDt;
  const dArcDt = Math.cos(u * Math.PI) * Math.PI * (d.arcY || 36) * duDt;
  const vy = (d.y2 - d.y1) * duDt - dArcDt;
  const facing = Math.abs(vx) > 4 ? (vx >= 0 ? 1 : -1) : ((d.x2 >= d.x1) ? 1 : -1);
  return { x, y, vx, vy, facing, halfW: d.halfW || 88, topY: y - 16 };
}
