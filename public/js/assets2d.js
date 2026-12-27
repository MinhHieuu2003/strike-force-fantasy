// GPU ImageBitmap Asset Loader for Transparent Skill VFX, Wind Columns & Blue Wind Dragon (Zero-Stutter 60/144 FPS!)

const ASSET_VER = '?v=16';
const VFX_MANIFEST = {
  // 4-frame flapping Wind Dragon (the blue) — Rideable moving platform on Đảo Thiên Không!
  sky_dragon_0: './assets/vfx/sky_dragon_0.png' + ASSET_VER,
  sky_dragon_1: './assets/vfx/sky_dragon_1.png' + ASSET_VER,
  sky_dragon_2: './assets/vfx/sky_dragon_2.png' + ASSET_VER,
  sky_dragon_3: './assets/vfx/sky_dragon_3.png' + ASSET_VER,
  wind_stream: './assets/vfx/wind_stream.png' + ASSET_VER,

  // Blender-rendered crisp skill VFX cutouts (Fog Glow + Cel Ink)
  shield_wall_cyan: './assets/vfx/shield_wall_cyan.png' + ASSET_VER,
  shield_wall_red: './assets/vfx/shield_wall_red.png' + ASSET_VER,
  sword_spin_ring: './assets/vfx/sword_spin_ring.png' + ASSET_VER,
  superman_cone: './assets/vfx/superman_cone.png' + ASSET_VER,
  slash_arc_cyan: './assets/vfx/slash_arc_cyan.png' + ASSET_VER,
  slash_arc_red: './assets/vfx/slash_arc_red.png' + ASSET_VER,
  angel_wings: './assets/vfx/angel_wings.png' + ASSET_VER,
  cleric_rune_circle: './assets/vfx/cleric_rune_circle.png' + ASSET_VER,
  mark_eye_red: './assets/vfx/mark_eye_red.png' + ASSET_VER,
  summoner_halo_blue: './assets/vfx/summoner_halo_blue.png' + ASSET_VER,
  summoner_halo_red: './assets/vfx/summoner_halo_red.png' + ASSET_VER,
  fire_meteor: './assets/vfx/fire_meteor.png' + ASSET_VER,
  ice_crystal: './assets/vfx/ice_crystal.png' + ASSET_VER,
  potion_purple: './assets/vfx/potion_purple.png' + ASSET_VER,
};

const rawImages = new Map();
const bitmaps = new Map();
let started = false;

export function preloadVfxAssets() {
  if (started) return;
  started = true;
  for (const [key, url] of Object.entries(VFX_MANIFEST)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      rawImages.set(key, img);
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(img).then(bmp => bitmaps.set(key, bmp)).catch(() => {});
      }
    };
    img.onerror = () => {};
    img.src = url;
  }
}

export function getVfx(key) {
  if (!started) preloadVfxAssets();
  const bmp = bitmaps.get(key);
  if (bmp) return bmp;
  const img = rawImages.get(key);
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}
