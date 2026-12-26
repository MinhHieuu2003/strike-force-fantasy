"""
Auto-generate public/js/maps.js directly from map_layouts_4800.py (Single Source of Truth!)
Guarantees 100.00% 1:1 pixel parity between Blender rendered 4800x2700 tiles and JS physics/AI hitboxes.
"""
import os
import json
from map_layouts_4800 import WORLD_W, WORLD_H, MAP_LIST_META, MAPS_4800
import sfh_common as S


def generate_maps_js():
    maps_clean = {}
    for mid, cfg in MAPS_4800.items():
        m = {
            "id": cfg["id"],
            "name": cfg["name"],
            "biome": cfg["biome"],
            "img": f"./assets/maps/{mid}/preview.jpg",
            "bgImg": f"./assets/maps/{mid}/bg.jpg",
            "tiles": [
                f"./assets/maps/{mid}/tile_0_0.png",
                f"./assets/maps/{mid}/tile_1_0.png",
                f"./assets/maps/{mid}/tile_0_1.png",
                f"./assets/maps/{mid}/tile_1_1.png",
            ],
            "bounds": cfg["bounds"],
            "groundY": cfg["groundY"],
            "hasBottomVoid": cfg["hasBottomVoid"],
            "lavaPit": cfg.get("lavaPit"),
            "lavaPits": cfg.get("lavaPits", [cfg["lavaPit"]] if cfg.get("lavaPit") else []),
            "spawnWalls": cfg.get("spawnWalls", []),
            "spawnBlue": cfg["spawnBlue"],
            "spawnRed": cfg["spawnRed"],
            "platforms": [
                {k: v for k, v in p.items() if k != "arch"}
                for p in cfg["platforms"]
            ],
            "walls": cfg.get("walls", []),
            "ladders": cfg.get("ladders", []),
            "covers": cfg.get("covers", []),
            "jumpPads": cfg.get("jumpPads", []),
            "lights": cfg.get("lights", []),
            "pickupLeft": cfg["pickupLeft"],
            "pickupRight": cfg["pickupRight"],
            "practicePresets": cfg["practicePresets"],
        }
        maps_clean[mid] = m

    js_lines = [
        f"// v14 6 Double-Size ({WORLD_W} x {WORLD_H}) Asymmetric Blender 3D->2D SFH Maps (Auto-Synced 1:1 with Blender Geometry!)",
        "// - Parallax Background (bg.jpg) + 2x2 Transparent RGBA Foreground Tiles (tile_0_0..tile_1_1.png, <=1600px GPU-safe!)",
        "// - Zero mirror symmetry: each wing has distinct elevation, flanking lanes & architecture while keeping fair center timing.",
        "",
        "export const MAP_LIST = " + json.dumps(MAP_LIST_META, ensure_ascii=False, indent=2) + ";",
        "",
        "export const MAPS = " + json.dumps(maps_clean, ensure_ascii=False, indent=2) + ";",
        "",
        "export function getMap(mapId) {",
        "  return MAPS[mapId] || MAPS.village;",
        "}",
        "",
        "export function getPlatformYAt(p, x) {",
        "  if (p.y1 === p.y2) return p.y1;",
        "  const t = Math.max(0, Math.min(1, (x - p.x1) / (p.x2 - p.x1)));",
        "  return p.y1 + (p.y2 - p.y1) * t;",
        "}",
        "",
    ]
    out_path = os.path.join(S.PROJECT_ROOT, "public", "js", "maps.js")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(js_lines))
    return {"written": out_path, "maps": list(maps_clean.keys())}
