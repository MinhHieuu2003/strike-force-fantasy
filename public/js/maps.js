// v14 6 Double-Size (4800 x 2700) Asymmetric Blender 3D->2D SFH Maps (Auto-Synced 1:1 with Blender Geometry!)
// - Parallax Background (bg.jpg) + 2x2 Transparent RGBA Foreground Tiles (tile_0_0..tile_1_1.png, <=1600px GPU-safe!)
// - Zero mirror symmetry: each wing has distinct elevation, flanking lanes & architecture while keeping fair center timing.

export const MAP_LIST = [
  {
    "id": "village",
    "name": "Làng Cổ Thần Rừng",
    "icon": "🌿",
    "tag": "4800×2700 Bất đối xứng • Nhà sàn cổ thụ, cầu gỗ dốc & cột ngồi S",
    "img": "./assets/maps/village/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)"
  },
  {
    "id": "altus",
    "name": "Cao Nguyên Hoàng Kim",
    "icon": "🌋",
    "tag": "4800×2700 Bất đối xứng • Tháp đổ nát, 3 đảo dung nham & đại vòm xích sắt",
    "img": "./assets/maps/altus/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)"
  },
  {
    "id": "liurnia",
    "name": "Học Viện Sương Mù",
    "icon": "🏰",
    "tag": "4800×2700 Bất đối xứng • Tháp thư viện zic-zac, cầu vòm gãy & vực sương chết",
    "img": "./assets/maps/liurnia/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #38bdf8 100%)"
  },
  {
    "id": "erdtree",
    "name": "Thánh Địa Cây Thần",
    "icon": "🌳",
    "tag": "4800×2700 Bất đối xứng • Rễ đại thụ, cột Hy Lạp cao tầng & đài tế vàng",
    "img": "./assets/maps/erdtree/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)"
  },
  {
    "id": "mountaintop",
    "name": "Đỉnh Băng Cự Nhân",
    "icon": "❄️",
    "tag": "4800×2700 Bất đối xứng • Rừng thông sườn tuyết, thành bánh răng & bão tuyết",
    "img": "./assets/maps/mountaintop/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #0f172a 0%, #3b556b 50%, #bae6fd 100%)"
  },
  {
    "id": "farum",
    "name": "Đảo Thiên Không",
    "icon": "🌪️",
    "tag": "4800×2700 Bất đối xứng • Cụm đảo bay cổ đại, vực không trung & sét cổ long",
    "img": "./assets/maps/farum/preview.jpg",
    "previewGrad": "linear-gradient(135deg, #451a03 0%, #b45309 50%, #fde68a 100%)"
  }
];

export const MAPS = {
  "altus": {
    "id": "altus",
    "name": "Cao Nguyên Hoàng Kim",
    "biome": "altus",
    "img": "./assets/maps/altus/preview.jpg",
    "bgImg": "./assets/maps/altus/bg.jpg",
    "tiles": [
      "./assets/maps/altus/tile_0_0.png",
      "./assets/maps/altus/tile_1_0.png",
      "./assets/maps/altus/tile_0_1.png",
      "./assets/maps/altus/tile_1_1.png"
    ],
    "bounds": {
      "minX": 70,
      "maxX": 4730
    },
    "groundY": 2280,
    "hasBottomVoid": false,
    "lavaPit": {
      "x1": 1680,
      "x2": 3240,
      "deathY": 2540
    },
    "lavaPits": [
      {
        "x1": 1680,
        "x2": 3240,
        "deathY": 2540
      },
      {
        "x1": 3820,
        "x2": 4080,
        "deathY": 2540
      }
    ],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 160,
      "xMax": 560,
      "y": 2280
    },
    "spawnRed": {
      "xMin": 4240,
      "xMax": 4640,
      "y": 2280
    },
    "platforms": [
      {
        "x1": 160,
        "y1": 1960,
        "x2": 820,
        "y2": 1960,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 820,
        "y1": 1960,
        "x2": 1240,
        "y2": 1780,
        "thickness": 42,
        "oneWay": true
      },
      {
        "x1": 1240,
        "y1": 1780,
        "x2": 1820,
        "y2": 1780,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 360,
        "y1": 1520,
        "x2": 1060,
        "y2": 1520,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 520,
        "y1": 1160,
        "x2": 1180,
        "y2": 1160,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 1180,
        "y1": 1160,
        "x2": 1740,
        "y2": 1340,
        "thickness": 42,
        "oneWay": true
      },
      {
        "x1": 1820,
        "y1": 2260,
        "x2": 2180,
        "y2": 2260,
        "thickness": 68,
        "oneWay": false
      },
      {
        "x1": 2300,
        "y1": 2120,
        "x2": 2740,
        "y2": 2120,
        "thickness": 72,
        "oneWay": false
      },
      {
        "x1": 2860,
        "y1": 2290,
        "x2": 3140,
        "y2": 2290,
        "thickness": 66,
        "oneWay": false
      },
      {
        "x1": 1980,
        "y1": 1640,
        "x2": 2580,
        "y2": 1640,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 2740,
        "y1": 1740,
        "x2": 3420,
        "y2": 1740,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 1840,
        "y1": 1080,
        "x2": 3080,
        "y2": 1080,
        "thickness": 54,
        "oneWay": true
      },
      {
        "x1": 3460,
        "y1": 1960,
        "x2": 4380,
        "y2": 1960,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 3240,
        "y1": 1440,
        "x2": 3920,
        "y2": 1440,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 4060,
        "y1": 1620,
        "x2": 4640,
        "y2": 1620,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 3560,
        "y1": 1140,
        "x2": 4240,
        "y2": 1240,
        "thickness": 44,
        "oneWay": true
      }
    ],
    "walls": [],
    "ladders": [
      {
        "x": 620,
        "w": 64,
        "topY": 1960,
        "botY": 2280,
        "style": "painted"
      },
      {
        "x": 760,
        "w": 64,
        "topY": 1520,
        "botY": 1960,
        "style": "painted"
      },
      {
        "x": 920,
        "w": 64,
        "topY": 1160,
        "botY": 1520,
        "style": "painted"
      },
      {
        "x": 1560,
        "w": 64,
        "topY": 1780,
        "botY": 2280,
        "style": "painted"
      },
      {
        "x": 3560,
        "w": 64,
        "topY": 1960,
        "botY": 2280,
        "style": "painted"
      },
      {
        "x": 3680,
        "w": 64,
        "topY": 1440,
        "botY": 1960,
        "style": "painted"
      },
      {
        "x": 4320,
        "w": 64,
        "topY": 1620,
        "botY": 1960,
        "style": "painted"
      }
    ],
    "covers": [
      {
        "x": 1060,
        "y": 2218,
        "w": 96,
        "h": 62
      },
      {
        "x": 1920,
        "y": 2198,
        "w": 84,
        "h": 62
      },
      {
        "x": 2480,
        "y": 2058,
        "w": 96,
        "h": 62
      },
      {
        "x": 2940,
        "y": 2228,
        "w": 84,
        "h": 62
      },
      {
        "x": 2140,
        "y": 1580,
        "w": 110,
        "h": 60
      },
      {
        "x": 2420,
        "y": 1018,
        "w": 124,
        "h": 62
      },
      {
        "x": 3340,
        "y": 2218,
        "w": 96,
        "h": 62
      },
      {
        "x": 4120,
        "y": 1900,
        "w": 104,
        "h": 60
      }
    ],
    "jumpPads": [
      {
        "x": 1420,
        "y": 1780,
        "vy": -990
      },
      {
        "x": 2120,
        "y": 1640,
        "vy": -1040
      },
      {
        "x": 2860,
        "y": 1740,
        "vy": -1060
      },
      {
        "x": 3420,
        "y": 1440,
        "vy": -960
      },
      {
        "x": 3740,
        "y": 2280,
        "vy": -960
      }
    ],
    "lights": [
      {
        "x": 1920,
        "y": 970,
        "color": "#fb923c",
        "r": 165,
        "kind": "brazier"
      },
      {
        "x": 3000,
        "y": 970,
        "color": "#fb923c",
        "r": 165,
        "kind": "brazier"
      },
      {
        "x": 620,
        "y": 1060,
        "color": "#f97316",
        "r": 140,
        "kind": "brazier"
      },
      {
        "x": 3840,
        "y": 1340,
        "color": "#fb923c",
        "r": 140,
        "kind": "brazier"
      },
      {
        "x": 1320,
        "y": 1690,
        "color": "#fbbf24",
        "r": 115,
        "kind": "lantern"
      },
      {
        "x": 4200,
        "y": 1530,
        "color": "#fbbf24",
        "r": 115,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 520,
        "y": 1920
      },
      {
        "x": 860,
        "y": 1480
      },
      {
        "x": 1480,
        "y": 1740
      },
      {
        "x": 2000,
        "y": 2220
      },
      {
        "x": 2240,
        "y": 1040
      },
      {
        "x": 1180,
        "y": 2240
      }
    ],
    "pickupRight": [
      {
        "x": 4280,
        "y": 1580
      },
      {
        "x": 3580,
        "y": 1400
      },
      {
        "x": 3180,
        "y": 1700
      },
      {
        "x": 2520,
        "y": 2080
      },
      {
        "x": 2740,
        "y": 1040
      },
      {
        "x": 3540,
        "y": 2240
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 720,
          "y": 1960
        },
        {
          "x": 540,
          "y": 1960
        },
        {
          "x": 920,
          "y": 1520
        }
      ],
      "red": [
        {
          "x": 2480,
          "y": 2120
        },
        {
          "x": 2260,
          "y": 1640
        },
        {
          "x": 3140,
          "y": 1740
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
      "./assets/maps/liurnia/tile_0_0.png",
      "./assets/maps/liurnia/tile_1_0.png",
      "./assets/maps/liurnia/tile_0_1.png",
      "./assets/maps/liurnia/tile_1_1.png"
    ],
    "bounds": {
      "minX": 70,
      "maxX": 4730
    },
    "groundY": 2610,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 160,
      "xMax": 620,
      "y": 2160
    },
    "spawnRed": {
      "xMin": 4180,
      "xMax": 4640,
      "y": 2080
    },
    "platforms": [
      {
        "x1": 90,
        "y1": 2160,
        "x2": 1020,
        "y2": 2160,
        "thickness": 52,
        "oneWay": false
      },
      {
        "x1": 1160,
        "y1": 2240,
        "x2": 1660,
        "y2": 2240,
        "thickness": 48,
        "oneWay": false
      },
      {
        "x1": 260,
        "y1": 1820,
        "x2": 980,
        "y2": 1820,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 920,
        "y1": 1500,
        "x2": 1640,
        "y2": 1500,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 340,
        "y1": 1180,
        "x2": 1120,
        "y2": 1180,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 1820,
        "y1": 2040,
        "x2": 2960,
        "y2": 2040,
        "thickness": 56,
        "oneWay": false
      },
      {
        "x1": 1720,
        "y1": 2360,
        "x2": 2140,
        "y2": 2360,
        "thickness": 42,
        "oneWay": false
      },
      {
        "x1": 2680,
        "y1": 2340,
        "x2": 3120,
        "y2": 2340,
        "thickness": 42,
        "oneWay": false
      },
      {
        "x1": 1780,
        "y1": 1620,
        "x2": 2620,
        "y2": 1620,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 2120,
        "y1": 1140,
        "x2": 3280,
        "y2": 1140,
        "thickness": 52,
        "oneWay": true
      },
      {
        "x1": 3120,
        "y1": 2080,
        "x2": 3740,
        "y2": 2080,
        "thickness": 48,
        "oneWay": false
      },
      {
        "x1": 3880,
        "y1": 2080,
        "x2": 4710,
        "y2": 2080,
        "thickness": 52,
        "oneWay": false
      },
      {
        "x1": 2840,
        "y1": 1700,
        "x2": 4160,
        "y2": 1700,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 3560,
        "y1": 1340,
        "x2": 4560,
        "y2": 1340,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 3420,
        "y1": 980,
        "x2": 4120,
        "y2": 980,
        "thickness": 44,
        "oneWay": true
      }
    ],
    "walls": [],
    "ladders": [
      {
        "x": 660,
        "w": 62,
        "topY": 1820,
        "botY": 2160,
        "style": "painted"
      },
      {
        "x": 960,
        "w": 62,
        "topY": 1500,
        "botY": 1820,
        "style": "painted"
      },
      {
        "x": 860,
        "w": 62,
        "topY": 1180,
        "botY": 1500,
        "style": "painted"
      },
      {
        "x": 2240,
        "w": 64,
        "topY": 1620,
        "botY": 2040,
        "style": "painted"
      },
      {
        "x": 2480,
        "w": 64,
        "topY": 1140,
        "botY": 1620,
        "style": "painted"
      },
      {
        "x": 3460,
        "w": 62,
        "topY": 1700,
        "botY": 2080,
        "style": "painted"
      },
      {
        "x": 4020,
        "w": 62,
        "topY": 1340,
        "botY": 1700,
        "style": "painted"
      },
      {
        "x": 3840,
        "w": 62,
        "topY": 980,
        "botY": 1340,
        "style": "painted"
      }
    ],
    "covers": [
      {
        "x": 1960,
        "y": 1982,
        "w": 134,
        "h": 58
      },
      {
        "x": 2660,
        "y": 1982,
        "w": 134,
        "h": 58
      },
      {
        "x": 1220,
        "y": 1444,
        "w": 112,
        "h": 56
      },
      {
        "x": 2360,
        "y": 1082,
        "w": 140,
        "h": 58
      },
      {
        "x": 2920,
        "y": 1082,
        "w": 128,
        "h": 58
      },
      {
        "x": 3240,
        "y": 1644,
        "w": 122,
        "h": 56
      },
      {
        "x": 4240,
        "y": 1284,
        "w": 116,
        "h": 56
      }
    ],
    "jumpPads": [
      {
        "x": 1540,
        "y": 2240,
        "vy": -960
      },
      {
        "x": 1940,
        "y": 2360,
        "vy": -960
      },
      {
        "x": 2880,
        "y": 2340,
        "vy": -960
      },
      {
        "x": 3040,
        "y": 1700,
        "vy": -1060
      }
    ],
    "lights": [
      {
        "x": 2200,
        "y": 1030,
        "color": "#38bdf8",
        "r": 165,
        "kind": "brazier"
      },
      {
        "x": 3200,
        "y": 1030,
        "color": "#38bdf8",
        "r": 165,
        "kind": "brazier"
      },
      {
        "x": 520,
        "y": 1070,
        "color": "#60a5fa",
        "r": 145,
        "kind": "brazier"
      },
      {
        "x": 3960,
        "y": 870,
        "color": "#38bdf8",
        "r": 145,
        "kind": "brazier"
      },
      {
        "x": 1880,
        "y": 1930,
        "color": "#7dd3fc",
        "r": 115,
        "kind": "lantern"
      },
      {
        "x": 4380,
        "y": 1970,
        "color": "#7dd3fc",
        "r": 115,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 520,
        "y": 1780
      },
      {
        "x": 1340,
        "y": 1460
      },
      {
        "x": 740,
        "y": 1140
      },
      {
        "x": 1920,
        "y": 2320
      },
      {
        "x": 2120,
        "y": 1580
      },
      {
        "x": 2480,
        "y": 1100
      }
    ],
    "pickupRight": [
      {
        "x": 4240,
        "y": 1660
      },
      {
        "x": 4380,
        "y": 1300
      },
      {
        "x": 3660,
        "y": 940
      },
      {
        "x": 2940,
        "y": 2300
      },
      {
        "x": 3440,
        "y": 2040
      },
      {
        "x": 3020,
        "y": 1100
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 620,
          "y": 1820
        },
        {
          "x": 440,
          "y": 2160
        },
        {
          "x": 1140,
          "y": 1500
        }
      ],
      "red": [
        {
          "x": 2260,
          "y": 2040
        },
        {
          "x": 2580,
          "y": 2040
        },
        {
          "x": 3240,
          "y": 1700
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
      "./assets/maps/erdtree/tile_0_0.png",
      "./assets/maps/erdtree/tile_1_0.png",
      "./assets/maps/erdtree/tile_0_1.png",
      "./assets/maps/erdtree/tile_1_1.png"
    ],
    "bounds": {
      "minX": 70,
      "maxX": 4730
    },
    "groundY": 2440,
    "hasBottomVoid": false,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 140,
      "xMax": 560,
      "y": 2440
    },
    "spawnRed": {
      "xMin": 4240,
      "xMax": 4660,
      "y": 2440
    },
    "platforms": [
      {
        "x1": 180,
        "y1": 2140,
        "x2": 840,
        "y2": 2140,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 840,
        "y1": 2140,
        "x2": 1360,
        "y2": 1920,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 1360,
        "y1": 1920,
        "x2": 1940,
        "y2": 1920,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 440,
        "y1": 1720,
        "x2": 1160,
        "y2": 1720,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 880,
        "y1": 1380,
        "x2": 1680,
        "y2": 1460,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 1860,
        "y1": 2160,
        "x2": 2980,
        "y2": 2160,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 2080,
        "y1": 1680,
        "x2": 2920,
        "y2": 1680,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 1760,
        "y1": 1180,
        "x2": 3020,
        "y2": 1180,
        "thickness": 56,
        "oneWay": true
      },
      {
        "x1": 3180,
        "y1": 2120,
        "x2": 4460,
        "y2": 2120,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 3340,
        "y1": 1740,
        "x2": 4560,
        "y2": 1740,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 3160,
        "y1": 1360,
        "x2": 4240,
        "y2": 1360,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 3620,
        "y1": 1000,
        "x2": 4420,
        "y2": 1000,
        "thickness": 46,
        "oneWay": true
      }
    ],
    "walls": [],
    "ladders": [
      {
        "x": 620,
        "w": 64,
        "topY": 2140,
        "botY": 2440,
        "style": "painted"
      },
      {
        "x": 660,
        "w": 64,
        "topY": 1720,
        "botY": 2140,
        "style": "painted"
      },
      {
        "x": 2280,
        "w": 64,
        "topY": 2160,
        "botY": 2440,
        "style": "painted"
      },
      {
        "x": 2540,
        "w": 64,
        "topY": 1680,
        "botY": 2160,
        "style": "painted"
      },
      {
        "x": 3480,
        "w": 64,
        "topY": 2120,
        "botY": 2440,
        "style": "painted"
      },
      {
        "x": 4180,
        "w": 64,
        "topY": 1740,
        "botY": 2120,
        "style": "painted"
      },
      {
        "x": 3840,
        "w": 64,
        "topY": 1360,
        "botY": 1740,
        "style": "painted"
      }
    ],
    "covers": [
      {
        "x": 1040,
        "y": 2376,
        "w": 220,
        "h": 64
      },
      {
        "x": 1960,
        "y": 2376,
        "w": 190,
        "h": 64
      },
      {
        "x": 3120,
        "y": 2376,
        "w": 220,
        "h": 64
      },
      {
        "x": 2320,
        "y": 1114,
        "w": 240,
        "h": 66
      },
      {
        "x": 1520,
        "y": 1860,
        "w": 134,
        "h": 60
      },
      {
        "x": 3540,
        "y": 1680,
        "w": 146,
        "h": 60
      }
    ],
    "jumpPads": [
      {
        "x": 1020,
        "y": 1720,
        "vy": -960
      },
      {
        "x": 2200,
        "y": 1680,
        "vy": -1080
      },
      {
        "x": 2800,
        "y": 1680,
        "vy": -1080
      },
      {
        "x": 3740,
        "y": 1360,
        "vy": -990
      },
      {
        "x": 4380,
        "y": 2440,
        "vy": -960
      }
    ],
    "lights": [
      {
        "x": 1880,
        "y": 1070,
        "color": "#fbbf24",
        "r": 175,
        "kind": "brazier"
      },
      {
        "x": 2900,
        "y": 1070,
        "color": "#fbbf24",
        "r": 175,
        "kind": "brazier"
      },
      {
        "x": 4020,
        "y": 890,
        "color": "#fde047",
        "r": 150,
        "kind": "brazier"
      },
      {
        "x": 960,
        "y": 1270,
        "color": "#fbbf24",
        "r": 140,
        "kind": "brazier"
      },
      {
        "x": 2420,
        "y": 2050,
        "color": "#fef08a",
        "r": 120,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 520,
        "y": 2100
      },
      {
        "x": 860,
        "y": 1680
      },
      {
        "x": 1660,
        "y": 1880
      },
      {
        "x": 1440,
        "y": 2400
      },
      {
        "x": 2060,
        "y": 1140
      },
      {
        "x": 2180,
        "y": 2120
      }
    ],
    "pickupRight": [
      {
        "x": 4020,
        "y": 2080
      },
      {
        "x": 3920,
        "y": 1700
      },
      {
        "x": 3440,
        "y": 1320
      },
      {
        "x": 3480,
        "y": 2400
      },
      {
        "x": 2740,
        "y": 1140
      },
      {
        "x": 4060,
        "y": 960
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 640,
          "y": 2140
        },
        {
          "x": 420,
          "y": 2440
        },
        {
          "x": 1120,
          "y": 1720
        }
      ],
      "red": [
        {
          "x": 2420,
          "y": 2160
        },
        {
          "x": 2580,
          "y": 1680
        },
        {
          "x": 3560,
          "y": 2120
        }
      ]
    }
  },
  "village": {
    "id": "village",
    "name": "Làng Cổ Thần Rừng",
    "biome": "village",
    "img": "./assets/maps/village/preview.jpg",
    "bgImg": "./assets/maps/village/bg.jpg",
    "tiles": [
      "./assets/maps/village/tile_0_0.png",
      "./assets/maps/village/tile_1_0.png",
      "./assets/maps/village/tile_0_1.png",
      "./assets/maps/village/tile_1_1.png"
    ],
    "bounds": {
      "minX": 70,
      "maxX": 4730
    },
    "groundY": 2480,
    "hasBottomVoid": false,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 140,
      "xMax": 560,
      "y": 2480
    },
    "spawnRed": {
      "xMin": 4240,
      "xMax": 4660,
      "y": 2480
    },
    "platforms": [
      {
        "x1": 620,
        "y1": 2360,
        "x2": 940,
        "y2": 2280,
        "thickness": 56,
        "oneWay": true
      },
      {
        "x1": 220,
        "y1": 2060,
        "x2": 1160,
        "y2": 1960,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 1160,
        "y1": 1960,
        "x2": 1780,
        "y2": 1760,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 440,
        "y1": 1580,
        "x2": 1180,
        "y2": 1580,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 1340,
        "y1": 2180,
        "x2": 2240,
        "y2": 2120,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 2020,
        "y1": 1540,
        "x2": 2740,
        "y2": 1540,
        "thickness": 52,
        "oneWay": true
      },
      {
        "x1": 2240,
        "y1": 2080,
        "x2": 2940,
        "y2": 2160,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 1720,
        "y1": 1160,
        "x2": 2480,
        "y2": 1160,
        "thickness": 42,
        "oneWay": true
      },
      {
        "x1": 2740,
        "y1": 1540,
        "x2": 3420,
        "y2": 1820,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 3420,
        "y1": 1820,
        "x2": 4480,
        "y2": 1980,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 3180,
        "y1": 2200,
        "x2": 3980,
        "y2": 2240,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 3480,
        "y1": 1380,
        "x2": 4340,
        "y2": 1380,
        "thickness": 44,
        "oneWay": true
      },
      {
        "x1": 2680,
        "y1": 1060,
        "x2": 3480,
        "y2": 1180,
        "thickness": 42,
        "oneWay": true
      }
    ],
    "walls": [
      {
        "x": 2340,
        "y": 1580,
        "w": 92,
        "h": 480
      }
    ],
    "ladders": [
      {
        "x": 420,
        "w": 62,
        "topY": 2060,
        "botY": 2480,
        "style": "painted"
      },
      {
        "x": 920,
        "w": 62,
        "topY": 1580,
        "botY": 1980,
        "style": "painted"
      },
      {
        "x": 2120,
        "w": 62,
        "topY": 1540,
        "botY": 2120,
        "style": "painted"
      },
      {
        "x": 3880,
        "w": 62,
        "topY": 1380,
        "botY": 1880,
        "style": "painted"
      },
      {
        "x": 4340,
        "w": 62,
        "topY": 1960,
        "botY": 2480,
        "style": "painted"
      }
    ],
    "covers": [
      {
        "x": 1560,
        "y": 2418,
        "w": 150,
        "h": 62
      },
      {
        "x": 3240,
        "y": 2418,
        "w": 150,
        "h": 62
      },
      {
        "x": 2320,
        "y": 1480,
        "w": 130,
        "h": 60
      },
      {
        "x": 760,
        "y": 1520,
        "w": 110,
        "h": 60
      },
      {
        "x": 3740,
        "y": 1320,
        "w": 118,
        "h": 60
      }
    ],
    "jumpPads": [
      {
        "x": 1760,
        "y": 1760,
        "vy": -960
      },
      {
        "x": 2580,
        "y": 1540,
        "vy": -960
      },
      {
        "x": 3340,
        "y": 1820,
        "vy": -990
      }
    ],
    "lights": [
      {
        "x": 2060,
        "y": 1420,
        "color": "#5eead4",
        "r": 145,
        "kind": "lantern"
      },
      {
        "x": 2700,
        "y": 1420,
        "color": "#5eead4",
        "r": 145,
        "kind": "lantern"
      },
      {
        "x": 620,
        "y": 1460,
        "color": "#fde68a",
        "r": 130,
        "kind": "lantern"
      },
      {
        "x": 4120,
        "y": 1260,
        "color": "#5eead4",
        "r": 135,
        "kind": "lantern"
      },
      {
        "x": 1440,
        "y": 2080,
        "color": "#fde68a",
        "r": 115,
        "kind": "lantern"
      },
      {
        "x": 3560,
        "y": 2120,
        "color": "#fde68a",
        "r": 115,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 780,
        "y": 1960
      },
      {
        "x": 840,
        "y": 1540
      },
      {
        "x": 1680,
        "y": 2120
      },
      {
        "x": 1240,
        "y": 2440
      },
      {
        "x": 2040,
        "y": 1120
      },
      {
        "x": 2220,
        "y": 1500
      }
    ],
    "pickupRight": [
      {
        "x": 3980,
        "y": 1860
      },
      {
        "x": 4060,
        "y": 1340
      },
      {
        "x": 3560,
        "y": 2180
      },
      {
        "x": 3680,
        "y": 2440
      },
      {
        "x": 3080,
        "y": 1080
      },
      {
        "x": 2620,
        "y": 1500
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 880,
          "y": 1980
        },
        {
          "x": 640,
          "y": 2020
        },
        {
          "x": 1520,
          "y": 2160
        }
      ],
      "red": [
        {
          "x": 2520,
          "y": 2100
        },
        {
          "x": 2440,
          "y": 1540
        },
        {
          "x": 3480,
          "y": 1820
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
      "./assets/maps/mountaintop/tile_0_0.png",
      "./assets/maps/mountaintop/tile_1_0.png",
      "./assets/maps/mountaintop/tile_0_1.png",
      "./assets/maps/mountaintop/tile_1_1.png"
    ],
    "bounds": {
      "minX": 70,
      "maxX": 4730
    },
    "groundY": 2610,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 160,
      "xMax": 620,
      "y": 2180
    },
    "spawnRed": {
      "xMin": 4180,
      "xMax": 4640,
      "y": 2120
    },
    "platforms": [
      {
        "x1": 90,
        "y1": 2180,
        "x2": 1140,
        "y2": 2180,
        "thickness": 56,
        "oneWay": false
      },
      {
        "x1": 1140,
        "y1": 2180,
        "x2": 1640,
        "y2": 1980,
        "thickness": 50,
        "oneWay": false
      },
      {
        "x1": 280,
        "y1": 1820,
        "x2": 1120,
        "y2": 1720,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 520,
        "y1": 1440,
        "x2": 1240,
        "y2": 1440,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 1800,
        "y1": 2060,
        "x2": 2980,
        "y2": 2060,
        "thickness": 56,
        "oneWay": false
      },
      {
        "x1": 1520,
        "y1": 1640,
        "x2": 2480,
        "y2": 1640,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 2660,
        "y1": 1720,
        "x2": 3240,
        "y2": 1720,
        "thickness": 46,
        "oneWay": true
      },
      {
        "x1": 1940,
        "y1": 1180,
        "x2": 3040,
        "y2": 1180,
        "thickness": 52,
        "oneWay": true
      },
      {
        "x1": 3140,
        "y1": 2120,
        "x2": 3740,
        "y2": 2120,
        "thickness": 52,
        "oneWay": false
      },
      {
        "x1": 3900,
        "y1": 2120,
        "x2": 4710,
        "y2": 2120,
        "thickness": 54,
        "oneWay": false
      },
      {
        "x1": 3340,
        "y1": 1760,
        "x2": 4560,
        "y2": 1760,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 3180,
        "y1": 1340,
        "x2": 4280,
        "y2": 1340,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 3620,
        "y1": 960,
        "x2": 4440,
        "y2": 960,
        "thickness": 46,
        "oneWay": true
      }
    ],
    "walls": [],
    "ladders": [
      {
        "x": 460,
        "w": 62,
        "topY": 1800,
        "botY": 2180,
        "style": "painted"
      },
      {
        "x": 860,
        "w": 62,
        "topY": 1440,
        "botY": 1740,
        "style": "painted"
      },
      {
        "x": 2240,
        "w": 64,
        "topY": 1640,
        "botY": 2060,
        "style": "painted"
      },
      {
        "x": 2360,
        "w": 64,
        "topY": 1180,
        "botY": 1640,
        "style": "painted"
      },
      {
        "x": 3560,
        "w": 62,
        "topY": 1760,
        "botY": 2120,
        "style": "painted"
      },
      {
        "x": 4140,
        "w": 62,
        "topY": 1340,
        "botY": 1760,
        "style": "painted"
      },
      {
        "x": 3920,
        "w": 62,
        "topY": 960,
        "botY": 1340,
        "style": "painted"
      }
    ],
    "covers": [
      {
        "x": 1960,
        "y": 2000,
        "w": 132,
        "h": 60
      },
      {
        "x": 2680,
        "y": 2000,
        "w": 132,
        "h": 60
      },
      {
        "x": 2380,
        "y": 1120,
        "w": 150,
        "h": 60
      },
      {
        "x": 1780,
        "y": 1582,
        "w": 118,
        "h": 58
      },
      {
        "x": 3740,
        "y": 1702,
        "w": 124,
        "h": 58
      },
      {
        "x": 3460,
        "y": 1282,
        "w": 124,
        "h": 58
      }
    ],
    "jumpPads": [
      {
        "x": 1520,
        "y": 2030,
        "vy": -960
      },
      {
        "x": 2920,
        "y": 1720,
        "vy": -1080
      },
      {
        "x": 3340,
        "y": 2120,
        "vy": -960
      },
      {
        "x": 1180,
        "y": 1440,
        "vy": -940
      }
    ],
    "lights": [
      {
        "x": 2040,
        "y": 1070,
        "color": "#fbbf24",
        "r": 165,
        "kind": "brazier"
      },
      {
        "x": 2940,
        "y": 1070,
        "color": "#fbbf24",
        "r": 165,
        "kind": "brazier"
      },
      {
        "x": 1760,
        "y": 1530,
        "color": "#38bdf8",
        "r": 145,
        "kind": "brazier"
      },
      {
        "x": 3800,
        "y": 850,
        "color": "#38bdf8",
        "r": 155,
        "kind": "brazier"
      },
      {
        "x": 620,
        "y": 1330,
        "color": "#7dd3fc",
        "r": 125,
        "kind": "lantern"
      },
      {
        "x": 4360,
        "y": 2010,
        "color": "#7dd3fc",
        "r": 120,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 740,
        "y": 1740
      },
      {
        "x": 960,
        "y": 1400
      },
      {
        "x": 1960,
        "y": 1600
      },
      {
        "x": 2180,
        "y": 2020
      },
      {
        "x": 2220,
        "y": 1140
      },
      {
        "x": 1360,
        "y": 2040
      }
    ],
    "pickupRight": [
      {
        "x": 4280,
        "y": 1720
      },
      {
        "x": 3740,
        "y": 1300
      },
      {
        "x": 4040,
        "y": 920
      },
      {
        "x": 2860,
        "y": 1680
      },
      {
        "x": 2740,
        "y": 1140
      },
      {
        "x": 3440,
        "y": 2080
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 720,
          "y": 1760
        },
        {
          "x": 480,
          "y": 2180
        },
        {
          "x": 1040,
          "y": 1440
        }
      ],
      "red": [
        {
          "x": 2380,
          "y": 2060
        },
        {
          "x": 2680,
          "y": 2060
        },
        {
          "x": 3620,
          "y": 1760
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
      "./assets/maps/farum/tile_0_0.png",
      "./assets/maps/farum/tile_1_0.png",
      "./assets/maps/farum/tile_0_1.png",
      "./assets/maps/farum/tile_1_1.png"
    ],
    "bounds": {
      "minX": 70,
      "maxX": 4730
    },
    "groundY": 2610,
    "hasBottomVoid": true,
    "lavaPit": null,
    "lavaPits": [],
    "spawnWalls": [],
    "spawnBlue": {
      "xMin": 200,
      "xMax": 660,
      "y": 2140
    },
    "spawnRed": {
      "xMin": 4140,
      "xMax": 4600,
      "y": 2200
    },
    "platforms": [
      {
        "x1": 140,
        "y1": 2140,
        "x2": 1180,
        "y2": 2140,
        "thickness": 68,
        "oneWay": false
      },
      {
        "x1": 360,
        "y1": 1800,
        "x2": 980,
        "y2": 1800,
        "thickness": 52,
        "oneWay": true
      },
      {
        "x1": 1120,
        "y1": 1640,
        "x2": 1760,
        "y2": 1640,
        "thickness": 52,
        "oneWay": true
      },
      {
        "x1": 540,
        "y1": 1340,
        "x2": 1360,
        "y2": 1340,
        "thickness": 52,
        "oneWay": true
      },
      {
        "x1": 1420,
        "y1": 2240,
        "x2": 2180,
        "y2": 2240,
        "thickness": 66,
        "oneWay": false
      },
      {
        "x1": 2440,
        "y1": 2080,
        "x2": 3240,
        "y2": 2080,
        "thickness": 68,
        "oneWay": false
      },
      {
        "x1": 1960,
        "y1": 1700,
        "x2": 2880,
        "y2": 1700,
        "thickness": 56,
        "oneWay": true
      },
      {
        "x1": 2060,
        "y1": 1180,
        "x2": 3340,
        "y2": 1180,
        "thickness": 62,
        "oneWay": true
      },
      {
        "x1": 3480,
        "y1": 2200,
        "x2": 4660,
        "y2": 2200,
        "thickness": 68,
        "oneWay": false
      },
      {
        "x1": 3180,
        "y1": 1880,
        "x2": 3740,
        "y2": 1880,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 3920,
        "y1": 1920,
        "x2": 4480,
        "y2": 1920,
        "thickness": 48,
        "oneWay": true
      },
      {
        "x1": 3540,
        "y1": 1540,
        "x2": 4240,
        "y2": 1540,
        "thickness": 50,
        "oneWay": true
      },
      {
        "x1": 3680,
        "y1": 1160,
        "x2": 4380,
        "y2": 1160,
        "thickness": 48,
        "oneWay": true
      }
    ],
    "walls": [],
    "ladders": [],
    "covers": [
      {
        "x": 1620,
        "y": 2180,
        "w": 150,
        "h": 60
      },
      {
        "x": 2680,
        "y": 2020,
        "w": 168,
        "h": 60
      },
      {
        "x": 2280,
        "y": 1640,
        "w": 146,
        "h": 60
      },
      {
        "x": 2580,
        "y": 1120,
        "w": 180,
        "h": 60
      },
      {
        "x": 3840,
        "y": 2140,
        "w": 146,
        "h": 60
      }
    ],
    "jumpPads": [
      {
        "x": 960,
        "y": 2140,
        "vy": -980
      },
      {
        "x": 1340,
        "y": 1640,
        "vy": -960
      },
      {
        "x": 2120,
        "y": 1700,
        "vy": -1080
      },
      {
        "x": 2740,
        "y": 1700,
        "vy": -1080
      },
      {
        "x": 3620,
        "y": 2200,
        "vy": -980
      },
      {
        "x": 4140,
        "y": 1920,
        "vy": -1020
      },
      {
        "x": 3840,
        "y": 1540,
        "vy": -1020
      }
    ],
    "lights": [
      {
        "x": 2180,
        "y": 1060,
        "color": "#fb923c",
        "r": 175,
        "kind": "brazier"
      },
      {
        "x": 3220,
        "y": 1060,
        "color": "#fb923c",
        "r": 175,
        "kind": "brazier"
      },
      {
        "x": 860,
        "y": 1220,
        "color": "#fbbf24",
        "r": 150,
        "kind": "brazier"
      },
      {
        "x": 4040,
        "y": 1050,
        "color": "#f97316",
        "r": 150,
        "kind": "brazier"
      },
      {
        "x": 2440,
        "y": 1580,
        "color": "#fde68a",
        "r": 125,
        "kind": "lantern"
      }
    ],
    "pickupLeft": [
      {
        "x": 660,
        "y": 1760
      },
      {
        "x": 1480,
        "y": 1600
      },
      {
        "x": 960,
        "y": 1300
      },
      {
        "x": 1840,
        "y": 2200
      },
      {
        "x": 2420,
        "y": 1140
      },
      {
        "x": 2180,
        "y": 1660
      }
    ],
    "pickupRight": [
      {
        "x": 3460,
        "y": 1840
      },
      {
        "x": 3920,
        "y": 1500
      },
      {
        "x": 4020,
        "y": 1120
      },
      {
        "x": 2920,
        "y": 2040
      },
      {
        "x": 2980,
        "y": 1140
      },
      {
        "x": 4240,
        "y": 1880
      }
    ],
    "practicePresets": {
      "blue": [
        {
          "x": 680,
          "y": 1800
        },
        {
          "x": 480,
          "y": 2140
        },
        {
          "x": 1380,
          "y": 1640
        }
      ],
      "red": [
        {
          "x": 2640,
          "y": 2080
        },
        {
          "x": 2420,
          "y": 1700
        },
        {
          "x": 3460,
          "y": 1880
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
