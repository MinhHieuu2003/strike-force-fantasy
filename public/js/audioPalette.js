// A layer is [sample, playback rate, gain, optional delay in seconds].
// Cast cues use the same weapon IDs as constants.js. The grunt is mixed separately.
export const CASTS = {
  sword: {
    Q: [['swing', .92, .95], ['steel', 1.3, .32, .12]],
    R: [['swing', .81, .84], ['blades', .83, .65, .14], ['swing', .95, .68, .44], ['swing', 1.1, .62, .72]],
  },
  spear: {
    Q: [['clang', 1.16, .48], ['chime', 1.53, .45]],
    R: [['swing', .72, 1], ['bolt', .8, .76], ['frost', 1.64, .42, .06]],
  },
  hammer: {
    Q: [['swing', .68, .88], ['swing', .79, .62, .21], ['steel', .68, .48]],
    R: [['hit', .7, .69], ['rocks', 1.28, .86], ['fire', .98, .68]],
  },
  staff_fire: {
    Q: [['warp', 1.18, .6], ['fire', 1.56, .68]],
    R: [['fire', .69, .95], ['boom', .8, .62, .23]],
  },
  staff_ice: {
    Q: [['warp', 1.32, .57], ['shatter', 1.58, .46]],
    R: [['frost', .75, .9], ['shatter', .96, .72, .18]],
  },
  staff_lightning: {
    Q: [['warp', 1.51, .6], ['zap', 2.4, .45]],
    R: [['zap', 1.65, .7], ['boom', 1.13, .99, .14]],
  },
  longbow: {
    Q: [['roll', 1.68, .65], ['swing', 1.07, .38]],
    R: [['bow', .78, .89], ['swing', .83, .73], ['bow', 1.03, .58, .11]],
  },
  crossbow: {
    Q: [['roll', 1.44, .68], ['bolt', 1.63, .35, .18]],
    R: [['bolt', .78, .89], ['bolt', .92, .62, .08], ['swing', .96, .69]],
  },
  shortbow: {
    Q: [['roll', 1.91, .61], ['dart', .92, .52]],
    R: [['bow', 1.13, .83], ['blades', 1.32, .6], ['bow', 1.31, .52, .13]],
  },
  tome_light: {
    Q: [['chime', .98, .76], ['frost', 1.33, .51]],
    R: [['chime', .84, .86], ['chime', 1.27, .54, .27]],
  },
  tome_wave: {
    Q: [['chime', 1.17, .66], ['warp', .72, .39]],
    R: [['frost', .86, .52], ['chime', 1.04, .83, .12]],
  },
  tome_orb: {
    Q: [['warp', 1.3, .4], ['chime', 1.42, .74]],
    R: [['chime', .9, .76], ['warp', 1.7, .32], ['chime', 1.8, .45, .18]],
  },
  daggers: {
    Q: [['hit', 1.55, .47], ['frost', 1.32, .78]],
    R: [['dark', 1.4, .82], ['blades', 1.43, .71, .05]],
  },
  shuriken: {
    Q: [['dart', 1.12, .67], ['frost', 1.51, .76]],
    R: [['blades', 1.1, .85], ['swing', 1.4, .75], ['blades', 1.37, .58, .15]],
  },
  katana: {
    Q: [['steel', 1.31, .61], ['clang', 1.65, .45, .08]],
    R: [['steel', .78, .65], ['dark', .87, .59], ['swing', .83, .75, .17]],
  },
  runestone: {
    Q: [['rocks', 1.13, .95], ['dark', .83, .62]],
    R: [['rocks', .75, .93], ['boom', .88, .76, .34]],
  },
  necronomicon: {
    Q: [['bones', .93, .92], ['bones', 1.17, .68, .22], ['dark', 1.26, .65]],
    R: [['roar', 1.54, .53], ['dark', .83, .89]],
  },
  beast_staff: {
    Q: [['swing', 1.22, .58], ['swing', 1.6, .51, .14], ['swing', 1.4, .57, .3]],
    R: [['dragonFanfare', 1, .64], ['dragonRoar', .95, 1.01, .38], ['fire', .88, .36, .59]],
  },
};

export const EFFECTS = {
  sword: [['swing', 1.17, .67], ['snip', .75, .26, .08]],
  spear: [['swing', 1.38, .6], ['dart', .65, .4]],
  hammer: [['swing', .67, .65], ['steel', .55, .36, .11]],
  block: [['clang', .96, .85], ['hit', .84, .41]],
  impact: [['hit', 1.04, .5]],
  shield_wall: [['rocks', 1.5, .6], ['clang', .73, .67]],
  vanguard_ult: [['boom', .88, .81], ['hit', .76, .6]],
  fireball: [['fire', 1.72, .52]],
  explode: [['fire', 1.15, .55], ['boom', 1.5, .43]],
  ice: [['shatter', 1.75, .49]],
  freeze: [['shatter', 1.13, .73]],
  blizzard: [['frost', .83, .58]],
  lightning: [['zap', 2.57, .42], ['snip', 1.25, .49]],
  thunder: [['boom', 1, .94], ['zap', 1.39, .38]],
  arrow: [['bow', 1.03, .69], ['swing', 1.7, .39]],
  short_arrow: [['bow', 1.4, .59], ['dart', 1.17, .41]],
  xbow: [['bolt', .86, .7], ['snip', 1.2, .38]],
  heal: [['chime', 2.2, .42]],
  holy_wave: [['frost', 1.76, .42], ['chime', 1.84, .33]],
  orb: [['warp', 1.55, .34], ['chime', 2.32, .34]],
  rune: [['rocks', 2.04, .4], ['warp', .84, .34]],
  bone_bolt: [['bones', 1.6, .58], ['dark', 1.87, .44]],
  crit: [['steel', 1.43, .51], ['hit', .85, .53]],
  pickup: [['chime', 2.54, .52], ['snip', 1.68, .28]],
  footstep: [['step', 2.05, .16]],
  land: [['hit', 1.14, .26], ['step', 1.41, .28]],
  climb: [['bones', 2.05, .19]],
  spikes: [['snip', .85, .6], ['blades', 1.46, .35]],
  rolling_stone: [['hit', .67, .57], ['rocks', .79, .91]],
  jump: [['step', 1.46, .46]],
  jumppad: [['swing', .93, .48], ['warp', 1.58, .44]],
  kill: [['dark', 1.24, .62], ['clang', .79, .54]],
  ui_click: [['snip', 1.55, .29]],
  empower: [['steel', 1.16, .4], ['zap', 1.92, .29]],
  execute: [['hit', .79, .7], ['snip', .83, .58]],
  dagger: [['dart', 1.26, .56], ['swing', 1.67, .43]],
  shuriken: [['blades', 1.76, .52]],
  katana: [['swing', 1.26, .63], ['steel', 1.44, .36]],
  katana_parry: [['clang', 1.26, .71], ['blades', 1.39, .52]],
  katana_ult: [['swing', .87, .8], ['clang', 1.17, .49, .08]],
  double_jump: [['swing', 1.47, .61]],
  golem_slam: [['rocks', 1.35, .72], ['hit', .65, .69]],
  drake_breath: [['fire', .92, .59], ['roar', 1.24, .32]],
  skel_boom: [['bones', 1.21, .66], ['boom', 1.56, .5]],
  bird_flock: [['swing', 1.56, .46], ['swing', 1.26, .42, .13]],
  soul_curse: [['dark', .91, .58], ['warp', .76, .34]],
  undead_rise: [['bones', .81, .6], ['roar', 1.13, .46]],
  victory: [['clang', .88, .52], ['chime', .85, .85], ['chime', 1.29, .54, .34]],
  defeat: [['dark', .65, .76], ['steel', .67, .49]],
  draw: [['steel', .98, .56], ['frost', 1, .51]],
};
