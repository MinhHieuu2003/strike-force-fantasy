// GPU ImageBitmap Asset Loader for Transparent Skill VFX, Wind Columns & Authentic GIF Creature Sprite Sheets (Zero-Stutter 60/144 FPS!)

const ASSET_VER = '?v=29';
const VFX_MANIFEST = {
  village_props: './assets/maps/trap-kit.webp' + ASSET_VER,
  bone_guard: './assets/creatures/bone-guard.webp' + ASSET_VER,
  // Single preview / fallback frames for Rideable Sky Dragons & Summoner Creatures
  sky_dragon_0: './assets/vfx/sky_dragon_blue_0.png' + ASSET_VER,
  sky_dragon_red_0: './assets/vfx/sky_dragon_red_0.png' + ASSET_VER,
  wind_stream: './assets/vfx/wind_stream.png' + ASSET_VER,

  // Authentic Multi-Frame GIF Sprite Sheets (Zero-Halo, Shared-Anchor Atlases!)
  sky_dragon_blue_sheet: './assets/vfx/sky_dragon_blue_sheet.png' + ASSET_VER,
  sky_dragon_red_sheet: './assets/vfx/sky_dragon_red_sheet.png' + ASSET_VER,
  drake_orig_sheet: './assets/creatures/drake_orig_sheet.png' + ASSET_VER,
  drake_red_sheet: './assets/creatures/drake_red_sheet.png' + ASSET_VER,
  drake_blue_sheet: './assets/creatures/drake_blue_sheet.png' + ASSET_VER,
  golem_colossus_blue_sheet: './assets/creatures/golem_colossus_blue_sheet.png' + ASSET_VER,
  golem_colossus_red_sheet: './assets/creatures/golem_colossus_red_sheet.png' + ASSET_VER,

  // Regular Q Golem (golem Q.png) + Single Frame Fallbacks
  golem_blue: './assets/creatures/golem_blue.png' + ASSET_VER,
  golem_red: './assets/creatures/golem_red.png' + ASSET_VER,
  golem_colossus_blue: './assets/creatures/golem_colossus_blue.png' + ASSET_VER,
  golem_colossus_red: './assets/creatures/golem_colossus_red.png' + ASSET_VER,
  skel_archer_blue: './assets/creatures/skel_archer_blue.png' + ASSET_VER,
  skel_archer_red: './assets/creatures/skel_archer_red.png' + ASSET_VER,
  skel_melee_blue: './assets/creatures/skel_melee_blue.png' + ASSET_VER,
  skel_melee_red: './assets/creatures/skel_melee_red.png' + ASSET_VER,
  drake_orig_0: './assets/creatures/drake_orig_0.png' + ASSET_VER,
  drake_blue_0: './assets/creatures/drake_blue_0.png' + ASSET_VER,
  drake_red_0: './assets/creatures/drake_red_0.png' + ASSET_VER,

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
  lightning_bolt: './assets/vfx/lightning_bolt.png' + ASSET_VER,
  fire_meteor_ult: './assets/vfx/fire_meteor_ult.png' + ASSET_VER,
  thunder_ult_bolt: './assets/vfx/thunder_ult_bolt.png' + ASSET_VER,
  farum_sky_bolt: './assets/vfx/farum_sky_bolt.png' + ASSET_VER,
  magic_circle_fire: './assets/vfx/magic_circle_fire.png' + ASSET_VER,
  magic_circle_ice: './assets/vfx/magic_circle_ice.png' + ASSET_VER,
  magic_circle_lightning: './assets/vfx/magic_circle_lightning.png' + ASSET_VER,
  magic_circle_cleric: './assets/vfx/magic_circle_cleric.png' + ASSET_VER,
  golem_q_blue_parts: './assets/creatures/golem_q_blue_parts.png' + ASSET_VER,
  golem_q_red_parts: './assets/creatures/golem_q_red_parts.png' + ASSET_VER,
  blink_rune: './assets/vfx/blink_rune.png' + ASSET_VER,
  shockwave_gold: './assets/vfx/shockwave_gold.png' + ASSET_VER,
};

// Built-in synced atlas descriptors (updated dynamically from JSON if available, zero-latency on frame 1!)
const SHEET_META_URLS = {
  golem_colossus: './assets/creatures/golem_colossus_sheet.json' + ASSET_VER,
  skel_melee: './assets/creatures/skel_melee_sheet.json' + ASSET_VER,
  skel_archer: './assets/creatures/skel_archer_sheet.json' + ASSET_VER,
  drake: './assets/creatures/drake_sheet.json' + ASSET_VER,
  sky_dragon: './assets/vfx/sky_dragon_sheet.json' + ASSET_VER,
};

export const CREATURE_SHEET_DEFAULTS = {
  golem_colossus: {
    frameW: 260, frameH: 127, cols: 8, rows: 8, frameCount: 58,
    anchorXNorm: 0.2962, footYNorm: 1.0, bodyHNorm: 0.9097, bodyWNorm: 0.42, spineNormY: 0.45,
    clips: {
      idle:   { start: 0,  count: 12, fps: 12, loop: true },
      walk:   { start: 12, count: 12, fps: 11, loop: true },
      hit:    { start: 24, count: 5,  fps: 14, loop: false },
      attack: { start: 29, count: 19, fps: 18, loop: false, impactIdx: 9 },
      death:  { start: 48, count: 10, fps: 12, loop: false },
    },
  },
  skel_melee: {
    frameW: 220, frameH: 160, cols: 8, rows: 7, frameCount: 53,
    anchorXNorm: 0.5205, footYNorm: 0.9798, bodyHNorm: 0.7742, bodyWNorm: 0.40, spineNormY: 0.45,
    clips: {
      idle:   { start: 0,  count: 4,  fps: 7,  loop: true },
      walk:   { start: 4,  count: 8,  fps: 10, loop: true },
      attack: { start: 12, count: 15, fps: 18, loop: false, impactIdx: 8 },
      jump:   { start: 27, count: 7,  fps: 10, loop: false },
      hit:    { start: 34, count: 4,  fps: 12, loop: false },
      death:  { start: 38, count: 15, fps: 12, loop: false },
    },
  },
  skel_archer: {
    frameW: 214, frameH: 220, cols: 8, rows: 8, frameCount: 59,
    anchorXNorm: 0.3587, footYNorm: 0.9894, bodyHNorm: 0.6761, bodyWNorm: 0.40, spineNormY: 0.45,
    clips: {
      idle:   { start: 0,  count: 4,  fps: 7,  loop: true },
      walk:   { start: 4,  count: 8,  fps: 10, loop: true },
      attack: { start: 12, count: 26, fps: 22, loop: false, impactIdx: 18 },
      jump:   { start: 38, count: 7,  fps: 10, loop: false },
      hit:    { start: 45, count: 4,  fps: 12, loop: false },
      death:  { start: 49, count: 10, fps: 13, loop: false },
    },
  },
  drake: {
    frameW: 157, frameH: 200, cols: 5, rows: 2, frameCount: 9,
    anchorXNorm: 0.516, footYNorm: 0.985, bodyHNorm: 0.59, bodyWNorm: 0.90, spineNormY: 0.431,
    clips: {
      fly: { start: 0, count: 9, fps: 11, loop: true },
    },
  },
  sky_dragon: {
    frameW: 246, frameH: 310, cols: 5, rows: 4, frameCount: 20,
    anchorXNorm: 0.5069, footYNorm: 1.0, bodyHNorm: 0.59, bodyWNorm: 0.95, spineNormY: 0.4516,
    clips: {
      fly: { start: 0, count: 20, fps: 13, loop: true },
    },
  },
};

const rawImages = new Map();
const bitmaps = new Map();
const sheetMetaCache = new Map();
let started = false;

export function preloadVfxAssets() {
  if (started) return;
  started = true;
  if (typeof Image === 'undefined') return;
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
  if (typeof fetch === 'function') {
    for (const [family, url] of Object.entries(SHEET_META_URLS)) {
      fetch(url, { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : null))
        .then(meta => { if (meta && meta.frameW) sheetMetaCache.set(family, meta); })
        .catch(() => {});
    }
  }
}

export function getVfx(key) {
  if (!started) preloadVfxAssets();
  const bmp = bitmaps.get(key);
  if (bmp) return bmp;
  const img = rawImages.get(key);
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

export function getCreatureSheet(family, variantKey) {
  if (!started) preloadVfxAssets();
  const bmp = getVfx(variantKey);
  const meta = sheetMetaCache.get(family) || CREATURE_SHEET_DEFAULTS[family] || null;
  if (!bmp || !meta) return null;
  return { bmp, meta };
}

export function drawSheetFrame(ctx, bmp, meta, frameIdx, dx, dy, drawW, drawH, pixelArt = false) {
  const safeIdx = Math.max(0, Math.min(meta.frameCount - 1, Math.floor(frameIdx)));
  const col = safeIdx % meta.cols;
  const row = Math.floor(safeIdx / meta.cols);
  const prevSmooth = ctx.imageSmoothingEnabled;
  if (pixelArt) ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    bmp,
    col * meta.frameW, row * meta.frameH, meta.frameW, meta.frameH,
    dx, dy, drawW, drawH
  );
  if (pixelArt) ctx.imageSmoothingEnabled = prevSmooth;
}
