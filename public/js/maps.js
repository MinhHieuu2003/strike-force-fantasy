import { BRAZIERS } from './mapSources.js';
import { WORLD_W, WORLD_H } from './constants.js';

export const MAP_LIST = [
  {
    id: 'village',
    name: 'Làng Cổ Thần Rừng',
    icon: '🌿',
    tag: 'Nhà sàn, cầu dây, chông tre và đom đóm',
    img: './assets/maps/village-wide.jpg',
    previewGrad: 'linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)',
  },
  {
    id: 'liurnia',
    name: 'Học Viện Sương Mù',
    icon: '🏰',
    tag: 'Đài thiên văn, vực sâu, cột gió và đá lăn',
    img: './assets/maps/liurnia-wide.jpg',
    previewGrad: 'linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #38bdf8 100%)',
  },
  {
    id: 'erdtree',
    name: 'Thánh Địa Cây Thần',
    icon: '🌳',
    tag: 'Đại Cổ Thụ Hoàng Kim tán phủ tầng trên • 2 cánh lệch tầng, 1 thang thân cây & Lá vàng rơi',
    img: './assets/maps/erdtree-wide.jpg',
    previewGrad: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)',
  },
  {
    id: 'altus',
    name: 'Cao Nguyên Hoàng Kim',
    icon: '🌋',
    tag: 'Pháo đài trên vực dung nham • Chòi gỗ, xích sắt leo, 2 đảo đá',
    img: './assets/maps/altus-wide.jpg',
    previewGrad: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)',
  },
  {
    id: 'mountaintop',
    name: 'Đỉnh Băng Cự Nhân',
    icon: '❄️',
    tag: 'Cầu cổ vực băng bất đối xứng • Tháp băng phủ tuyết, bánh răng cổ, bão tuyết & Vực chết',
    img: './assets/maps/mountaintop-wide.jpg',
    previewGrad: 'linear-gradient(135deg, #0f172a 0%, #3b556b 50%, #bae6fd 100%)',
  },
  {
    id: 'farum',
    name: 'Đảo Thiên Không',
    icon: '🌪️',
    tag: 'Quần đảo bay lệch tầng tự nhiên • Cột gió trời, 2 Rồng Drake & Sky bay ngang map & Sấm sét',
    img: './assets/maps/farum-wide.jpg',
    previewGrad: 'linear-gradient(135deg, #451a03 0%, #b45309 50%, #fde68a 100%)',
  },
];

// Coordinates are measured on the 1086 × 362 art grid.
// Path rows contain name, first floor number, depth, then connected x/y pairs.
// IDs stay stable across edits. Academy 22 is the landing beyond the new gap.
export const ART_SCALE = WORLD_W / 1086;
const layout = {
  village: {
    paths: [
      ['west', 1, 10,  22, 193, 246, 193],
      ['rmill', 2, 7,  43, 143, 104, 107, 164, 143],
      ['earth', 4, 37,  0, 317, 120, 297, 209, 279],
      ['earth', 10, 45,  424, 317, 575, 317],
      ['earth', 10, 45,  657, 317, 720, 317],
      ['earth', 12, 92,  840, 332, 859, 330, 978, 286, 1086, 272],
      ['root', 15, 114,  209, 279, 257, 250, 301, 273, 332, 309],
      ['rootR', 18, 133,  720, 317, 756, 280, 807, 253, 840, 230],
      ['rock', 21, 81,  332, 309, 357, 283, 381, 283, 424, 317],
      // Trace the smaller boulder, keeping the path and projectile surfaces identical.
      ['rock2', 24, 81,  575, 317, 608, 291, 632, 291, 657, 317],
      ['a', 27, 10,  257, 219, 341, 216, 391, 210, 462, 183, 491, 198],
      // The loose thatch overhang is decorative. Leave headroom above the bridge crest.
      ['ra', 31, 7,  307, 183, 348, 129, 381, 158, 417, 125, 447, 154],
      ['b', 35, 10,  400, 260, 479, 233, 597, 253],
      ['tower', 37, 10,  505, 151, 570, 151, 637, 183, 688, 183],
      ['rmid', 40, 8,  617, 142, 661, 100, 692, 132, 724, 122, 759, 176],
      ['under', 44, 11,  639, 247, 677, 262, 740, 262],
      ['east', 46, 10,  709, 224, 742, 206, 809, 221, 841, 197, 903, 207, 932, 204, 968, 183, 1077, 183],
      ['rchalet', 53, 6,  965, 142, 1022, 103, 1076, 141],
    ],
    spawns: [['west',54,117],['east',986,1053]],
    heal: [[['a',372],['earth',449],['west',209]],[['tower',668],['east',807],['earth',914]]],
    climbs: [[1002,'earth','east',13]],
    spikes: [[487,'earth'],[540,'tower']],
  },
  liurnia: {
    paths: [
      ['west', 1, 9,  3, 196, 89, 196, 184, 242],
      ['rstar', 4, 6,  16, 109, 32, 109, 69, 77, 114, 109, 133, 109],
      ['a', 8, 10,  251, 185, 420, 185],
      ['ra', 9, 7,  325, 116, 353, 62, 375, 116],
      ['b', 11, 10,  437, 257, 589, 257],
      ['mid', 12, 11,  512, 165, 638, 165],
      ['c', 13, 11,  659, 263, 1086, 263],
      ['east', 14, 10,  655, 167, 824, 167],
      ['reast', 15, 6,  743, 103, 773, 52, 805, 103],
      ['balcony', 17, 8,  824, 194, 1086, 194],
      ['rlib', 18, 6,  989, 152, 1035, 116, 1082, 152],
      ['top', 20, 9,  448, 96, 705, 96],
      ['ground', 21, 8,  2, 275, 193, 275],
      ['landing', 22, 10,  255, 280, 414, 280],
    ],
    spawns: [['ground',27,118],['c',983,1050]],
    heal: [[['a',302],['landing',315],['top',485]],[['east',753],['c',788],['balcony',928]]],
    climbs: [[353,'landing','a'],[575,'mid','top'],[723,'c','east']],
    air: [[151,23,81,205,-833],[475,21,132,225,-830],[646.5,7,138,261,-745]],
  },
  erdtree: {
    paths: [
      ['main', 1, 11,  0, 215, 183, 215, 257, 235, 386, 235, 478, 220, 593, 220, 685, 247, 800, 247, 907, 215, 1086, 215],
      ['floor', 11, 36,  0, 324, 1086, 324],
      ['a', 12, 12,  334, 179, 466, 179],
      ['b', 13, 12,  598, 164, 754, 164],
      ['ra', 14, 6,  343, 114, 404, 114],
      ['rb', 15, 6,  680, 94, 743, 94],
      ['rwest', 16, 11,  43, 121, 106, 83, 166, 120],
      ['reast', 18, 10,  933, 119, 958, 84, 991, 73, 1022, 82, 1046, 119],
    ],
    spawns: [['main',61,121],['main',960,1020]],
    heal: [[['main',162],['floor',115],['main',284],['floor',362],['a',386],['main',488],['ra',380]],[['main',728],['floor',772],['b',680],['rb',712],['main',894],['floor',947],['floor',607]]],
    climbs: [[532,'floor','main',13]],
    air: [[191,15,83,201,-925],[892,17,86,204,-925],[316,16,135,212,-805],[772,17,118,220,-855]],
  },
  altus: {
    paths: [
      ['west', 1, 69,  0, 296, 230, 296, 271, 300, 448, 300],
      ['rforge', 4, 7,  25, 220, 113, 181, 193, 220],
      ['chimney', 6, 5,  51, 159, 84, 159],
      ['a', 7, 11,  229, 231, 489, 231],
      ['ra', 8, 6,  229, 190, 260, 165, 277, 166, 309, 190],
      ['b', 11, 12,  325, 162, 449, 162],
      ['cchain', 12, 5,  366, 162, 420, 90],
      ['top', 13, 12,  420, 90, 636, 90],
      ['cchain2', 14, 5,  636, 90, 693, 162],
      ['c', 15, 12,  610, 162, 755, 162],
      ['d', 16, 11,  590, 231, 836, 231],
      ['rd', 17, 6,  770, 188, 799, 162, 819, 162, 846, 188],
      ['descent', 20, 131,  836, 231, 1014, 296, 1086, 296],
      ['low', 22, 67,  629, 298, 836, 298],
      ['stone', 23, 17,  468, 300, 545, 300],
      ['stone2', 24, 16,  554, 279, 616, 279],
      ['rcrate', 25, 4,  170, 265, 190, 265],
      // The gate is open below. Jump from the guardhouse via the flag rail.
      ['stepTowerL', 26, 10,  840, 65, 901, 65],
      ['stepGateWalk', 27, 11,  901, 87, 1022, 87],
      ['stepTowerR', 28, 10,  1022, 65, 1082, 65],
      ['stepFlagL', 29, 5,  849, 137, 884, 137],
      ['stepFlagR', 30, 5,  1033, 137, 1070, 137],
    ],
    spawns: [['west',71,143],['descent',1019,1066]],
    heal: [[['a',398],['b',346],['west',311]],[['d',653],['c',710],['low',686]]],
    lights: BRAZIERS,
    chimney: [67.5,154],
    climbs: [[346,'west','a'],[735,'low','d']],
  },
  mountaintop: {
    paths: [
      ['left', 1, 65,  0, 274, 43, 294, 144, 294],
      ['lake', 3, 6,  144, 294, 218, 294],
      ['ledge', 4, 7,  218, 294, 231, 294],
      ['rhouse', 5, 6,  30, 240, 52, 238, 100, 200, 149, 235, 169, 236],
      ['shelf', 9, 7,  125, 214, 157, 214, 169, 234],
      ['cliff', 11, 10,  116, 138, 180, 144],
      ['peak', 12, 12,  0, 81, 149, 93],
      ['a', 13, 10,  234, 262, 406, 262],
      ['b', 14, 11,  461, 281, 635, 281],
      ['c', 15, 11,  661, 285, 836, 285],
      ['right', 16, 57,  836, 285, 845, 295, 1086, 295],
      ['chapel', 18, 11,  251, 165, 414, 165],
      ['rchapel', 19, 6,  269, 99, 299, 45, 331, 99],
      ['middle', 21, 9,  438, 191, 569, 191],
      ['bell', 22, 12,  651, 199, 819, 199],
      ['rbell', 23, 6,  737, 129, 769, 75, 798, 129],
      ['high', 25, 9,  384, 105, 620, 105],
      ['arc', 26, 7,  838, 232, 982, 232],
      ['bridge', 27, 8,  796, 152, 977, 152],
      ['fascia', 28, 6,  978, 117, 1078, 117],
      ['rclock', 29, 6,  985, 58, 1027, 9, 1069, 58],
    ],
    spawns: [['left',60,121],['right',987,1046]],
    heal: [[['a',271],['chapel',376],['high',446]],[['bell',762],['bridge',891],['arc',905]]],
    climbs: [[350,'a','chapel'],[502,'middle','high'],[548,'b','middle'],[720,'c','bell']],
    air: [[198,18,101,275,-920],[964,7,103,152,-740],[643,6.8,166,293,-810]],
    chimney: [69,196],
  },
  farum: {
    paths: [
      ['west', 1, 12,  0, 193, 7, 193, 88, 245, 243, 245],
      ['rwest', 4, 6,  83, 174, 124, 150, 164, 174],
      ['step1', 6, 5,  215, 226, 244, 226],
      ['step2', 7, 5,  231, 208, 259, 208],
      ['step3', 8, 6,  258, 185, 308, 185],
      ['a', 9, 13,  267, 258, 414, 258],
      ['ra', 10, 5,  305, 224, 318, 211, 356, 211, 367, 224],
      ['b', 13, 15,  477, 244, 622, 244],
      ['c', 14, 15,  673, 251, 784, 251, 890, 214, 1086, 214],
      ['rc', 17, 5,  722, 219, 734, 206, 774, 206, 786, 219],
      ['upper1', 20, 15,  357, 158, 466, 158],
      ['upper2', 21, 15,  608, 178, 722, 178],
      ['upper3', 22, 9,  725, 124, 793, 124],
      ['top', 23, 10,  409, 99, 609, 99],
      ['corniceL', 24, 7,  890, 144, 938, 144],
      ['rwind', 25, 7,  934, 106, 985, 80, 1036, 106],
      ['corniceR', 27, 7,  1032, 144, 1078, 144],
    ],
    spawns: [['west',109,169],['c',970,1033]],
    heal: [[['a',295],['upper1',419],['top',456]],[['c',726],['upper2',685],['upper3',760]]],
    air: [[590,15,135,225,-788],[853,19,115,210,-835]],
    lightningRod: [187.5,192],
  },
};

function buildMap({ id, name, img }) {
  const k = ART_SCALE;
  const { paths, spawns, heal, climbs = [], air = [], lights = [], spikes = [] } = layout[id];
  const platforms = [];
  for (const [key, first, depth, ...pts] of paths) {
    const bottom = ['earth', 'root', 'rootR', 'rock', 'rock2'].includes(key);
    for (let j = 0; j + 3 < pts.length; j += 2) {
      const [x1, y1, x2, y2] = pts.slice(j, j + 4).map(v => v * k);
      platforms.push({
        key, num: first + j / 2, x1, y1, x2, y2, continuous: true, bottom,
        thickness: bottom ? WORLD_H - Math.min(y1, y2) : depth * k,
        roof: !bottom && key.startsWith('r'), steps: key.startsWith('cchain'),
        solidLip: key.startsWith('stepTower'),
        oneWay: (id === 'liurnia' && key === 'west') || key.startsWith('step') ||
          (key === 'rforge' && j === 2), // Ascend from the stacked crates.
      });
    }
  }
  function surface(key, x) {
    const p = platforms.find(p => p.key === key && p.x1 <= x * k && p.x2 >= x * k);
    return getPlatformYAt(p, x * k);
  }
  function spawn([key, left, right]) {
    return { xMin: left * k, xMax: right * k, y: surface(key, left) };
  }
  const pickups = pool => pool.map(([key, x]) => ({ x: x * k, y: surface(key, x) - 36 }));
  const ladders = climbs.map(([x, base, top, w = 13]) => ({
    x: x * k, w: w * k, botY: surface(base, x), topY: surface(top, x),
  }));
  if (id === 'erdtree') {
    Object.assign(ladders[0], { landingY: ladders[0].topY, gripTop: true, topY: 145 * k });
  }
  const lavaPit = id === 'altus' ? { x1: 448 * k, x2: 629 * k, deathY: 1245 } : null;
  const anchor = point => point && { x: point[0] * k, y: point[1] * k };
  return {
    id, name, img, biome: id, platforms, ladders, lavaPit,
    hasBottomVoid: true, groundY: 1340,
    bounds: { minX: 12 * k, maxX: WORLD_W - 12 * k },
    spawnBlue: spawn(spawns[0]), spawnRed: spawn(spawns[1]),
    pickupLeft: pickups(heal[0]), pickupRight: pickups(heal[1]),
    spawnWalls: [], covers: [], jumpPads: [], rideDragons: [],
    chimney: anchor(layout[id].chimney),
    lightningRod: anchor(layout[id].lightningRod),
    walls: id === 'village' ? [{ x: 537*k, y: 151*k, w: 17*k, h: 76.2*k }] : [],
    windCurrents: air.map(([x,w,top,base,liftVel]) => ({
      x: x*k, w: w*k, topY: top*k, botY: base*k, liftVel,
    })),
    spikes: spikes.map(([x,key], i) => ({
      x: x*k - 39, y: surface(key,x) - 38, w: 78, h: 38, phase: i*1.6,
    })),
    lights: lights.map(([x,y]) => ({ x: x*k, y: y*k, color: '#fb923c', r: 95, kind: 'brazier' })),
    farumDragonLanes: id === 'farum' ? [
      { tier: 3, yMin: 236, yMax: 294 }, { tier: 2, yMin: 485, yMax: 535 },
      { tier: 1, yMin: 729, yMax: 761 },
    ] : [],
  };
}

export const MAPS = Object.fromEntries(MAP_LIST.map(entry => [entry.id, buildMap(entry)]));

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
