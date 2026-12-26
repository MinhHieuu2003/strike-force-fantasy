# ⚔️ Strike Force: Realmbreakers — 2D Hand-Inked Cel-Shaded Arena (v14 — Blender 3D→2D Remastered)

Game hành động đấu đội 2D **Ink Cel-Shaded** phong cách **Strike Force Heroes 2023 Remastered** dựng tài nguyên trực tiếp từ **Blender 5.3** với **6 Class Giả Tưởng Chibi 2 Phe** (*Tiên Phong • Pháp Sư • Cung Thủ • Tu Sĩ • Sát Thủ • Triệu Hồi Sư* — 12 spritesheet 7 tư thế + 21 vũ khí xoay 360° + 18 VFX trong suốt), **6 Bản Đồ mở rộng GẤP ĐÔI (`4800 × 2700`) bố cục BẤT ĐỐI XỨNG tự nhiên** tách lớp **Parallax BG (`bg.jpg`) + 2×2 RGBA Terrain Tiles (`tile_0_0..tile_1_1.png`)** khớp hitbox 1:1 từng pixel (nhấn **`F3`** bật/tắt soi hitbox 1:1 trực tiếp trong trận), cơ chế **nhấn 2 lần phím `S`** đáp tầng, thời tiết động (Bão tuyết Đỉnh Băng & Sét rồng Đảo Thiên Không), **Phòng Tập 2 Team**, âm thanh SFX/BGM/Announcer, bảng **KDA (`Tab`)**, và **Multiplayer Online tối ưu đa phòng**.

---

## 📁 Cấu Trúc Project Gọn Gàng

```text
strike-force-fantasy/
├── server.js                    # Express + WebSocket (TCP_NODELAY, Zero-Parse Snapshot Relay, Backpressure Guard)
├── package.json                 # Gọn nhẹ chỉ gồm express & ws
├── render.yaml                  # Cấu hình deploy Render.com
├── blender_src/                 # Toàn bộ file nguồn .blend & script Blender 5.3 (6 heroes, weapons_pack, vfx_pack, 6 maps 4800x2700)
└── public/
    ├── index.html               # Client UI, Lobby 3v3 & Phòng Tập 2 Team, Fullscreen Dual-Canvas Arena
    ├── css/style.css            # Giao diện hiện đại gọn nhẹ
    ├── assets/
    │   ├── heroes/              # 12 spritesheet chibi 7 tư thế (1792x256) & 21 vũ khí RGBA (weapons/)
    │   ├── vfx/                 # 18 hiệu ứng chiêu thức Blender RGBA (Shield Wall, Lightning, Meteor, Smoke, Rune Circle, Wings, Mark Eye, Halo...)
    │   └── maps/{id}/           # 6 map 4800x2700 bất đối xứng (bg.jpg parallax + 4 tile_0_0..1_1.png + preview.jpg)
    └── js/
        ├── constants.js         # WORLD_W=4800, WORLD_H=2700, thông số 6 Class, vũ khí, chiêu thức
        ├── assets2d.js          # Bộ tải & cache GPU ImageBitmap cho 12 hero sheets, 21 vũ khí, 18 VFX
        ├── maps.js              # 6 Bản Đồ 4800x2700 đồng bộ 1:1 trực tiếp từ nguồn tọa độ Blender
        ├── state.js             # Trạng thái trận đấu, 6 cục hồi máu/map, KDA, linh thú, F3 hitbox debug
        ├── perf.js              # Hiệu suất 60 FPS (Auto/Mượt/Cao, Adaptive DPR, FPS Meter, Dirty DOM)
        ├── audio.js             # Web Audio SFX (48 hiệu ứng), BGM & Announcer
        ├── physics.js           # Vật lý 2D chuẩn xác (đa hố dung nham, sàn dốc, đáp tầng 2xS, cột ngồi S, thang leo, vực sâu)
        ├── summons.js           # AI & Đồ họa 2D cho Golem, Chibi Skeleton & Rồng 3 pha xuyên địa hình
        ├── combat.js            # Hệ thống chiến đấu 6 Class, thời tiết 4800px & Zero-GC VFX loop
        ├── ai.js                # BOT AI đa tầng bất đối xứng 4800x2700 (thang leo, bệ gió, đáp tầng 2xS, né đa hố dung nham)
        ├── net.js               # Compact Delta-Stripped Snapshots (-60% băng thông) & Client-Side Prediction
        ├── characters2d.js      # Vẽ 6 Class Chibi từ Blender spritesheet + 21 vũ khí xoay aimAngle + VFX cánh/hào quang
        ├── renderer2d.js        # Canvas 2D tối ưu (Parallax 0.35x + 2x2 Frustum-Culled Tiles + Blender VFX + F3 Hitbox Overlay)
        ├── hudOverlay.js        # HUD 2D, Minimap 4800x2700 kèm khung Camera & Blender Mark Eye
        ├── ui.js                # Lobby 3v3 & Phòng Tập, Toolbar tập luyện, KDA Tab & chế độ Đồ Họa
        └── main.js              # Vòng lặp 60/144fps (try/catch chống đứng), F3 Hitbox Debug, 25Hz Net Sync & 15Hz DOM HUD
```
