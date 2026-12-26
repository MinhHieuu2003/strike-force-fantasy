// v14 Blender-Rendered 2D Sprite & VFX Asset Loader (Zero Per-Frame Allocations, ImageBitmap GPU Accelerated!)
// Preloads:
//  - 12 Chibi SFH Hero 7-Pose Spritesheets (1792x256 -> 7 frames x 256x256: idle, run_a, run_b, jump, crouch, attack, cast)
//  - 21 Beveled Cel-Shaded Weapon PNGs (aimable 360 deg via aimAngle!)
//  - 18 Transparent Blender VFX Textures (Shield Wall, Lightning, Fire Meteor, Ice Shards, Smoke, Cleric Rune Circle, Angel Wings, Mark Eye, Slash Arc, Summoner Halo, Potions)

const HERO_CLASSES = ['vanguard', 'mage', 'archer', 'cleric', 'assassin', 'summoner'];
const TEAMS = ['blue', 'red'];

const WEAPON_KEYS = [
  'vg_sword', 'vg_shield_blue', 'vg_shield_red', 'vg_spear', 'vg_hammer',
  'mg_fire', 'mg_ice', 'mg_lightning',
  'ar_longbow', 'ar_shortbow', 'ar_crossbow',
  'cl_tome',
  'as_dagger_blue', 'as_dagger_red', 'as_shuriken_blue', 'as_shuriken_red', 'as_katana_blue', 'as_katana_red',
  'sm_runestone', 'sm_necrobook', 'sm_beaststaff',
];

const VFX_KEYS = [
  'shield_wall_cyan', 'shield_wall_red',
  'shockwave_ring', 'lightning_bolt', 'ice_shards', 'fire_meteor',
  'smoke_cloud', 'cleric_rune_circle', 'angel_wings', 'holy_feather',
  'mark_eye_red', 'mark_eye_blue', 'slash_arc_cyan', 'slash_arc_red',
  'summoner_halo_blue', 'summoner_halo_red', 'potion_green', 'potion_purple',
];

class SpriteAssets2D {
  constructor() {
    this.heroSheets = new Map();
    this.weapons = new Map();
    this.vfx = new Map();
    this._preloaded = false;
  }

  _loadInto(map, key, src) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(img).then(bmp => map.set(key, bmp)).catch(() => {});
      }
    };
    img.src = src;
    map.set(key, img);
  }

  preloadAll() {
    if (this._preloaded) return;
    this._preloaded = true;
    for (const cls of HERO_CLASSES) {
      for (const team of TEAMS) {
        this._loadInto(this.heroSheets, `${cls}_${team}`, `./assets/heroes/${cls}_${team}_sheet.png`);
      }
    }
    for (const k of WEAPON_KEYS) {
      this._loadInto(this.weapons, k, `./assets/heroes/weapons/${k}.png`);
    }
    for (const k of VFX_KEYS) {
      this._loadInto(this.vfx, k, `./assets/vfx/${k}.png`);
    }
  }

  _ready(obj) {
    if (!obj) return null;
    if (typeof ImageBitmap !== 'undefined' && obj instanceof ImageBitmap) return obj;
    if (obj.complete && obj.naturalWidth > 0) return obj;
    return null;
  }

  getHeroSheet(cls, team) {
    return this._ready(this.heroSheets.get(`${cls}_${team}`));
  }

  getWeapon(key) {
    return this._ready(this.weapons.get(key));
  }

  getVfx(key) {
    return this._ready(this.vfx.get(key));
  }
}

export const assets2d = new SpriteAssets2D();
assets2d.preloadAll();
