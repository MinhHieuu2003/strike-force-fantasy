// Art coordinates, measured on the 1086 x 362 map grid.
export const WATER = [[14, 201, 0.28], [18, 274, .21], [911, 351, .28], [1020, 350, .3]];
export const HEARTH = [113, 268, .29];
export const BRAZIERS = [[421, 62, .22], [632, 62, .22]];
export const SOUNDS = {
  village: { key: 'millstream', points: WATER },
  altus: { key: 'forgefire', points: [HEARTH, ...BRAZIERS] },
};
