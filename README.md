# ⚔️ Strike Force: Realmbreakers — 2D Hand-Inked Cel-Shaded Arena (v12)

Game hành động đấu đội 2D **Ink Cel-Shaded** phong cách **Strike Force Heroes** với **6 Class Giả Tưởng** (*Tiên Phong • Pháp Sư • Cung Thủ • Tu Sĩ • Sát Thủ • Triệu Hồi Sư*), **5 Bản Đồ độ phân giải cao (`2400×1350`)** khớp hitbox 1:1 từng pixel (bao gồm bản đồ 3D→2D *Đỉnh Băng Cự Nhân* dựng bằng Blender), **Phòng Tập tạo Room 2 Team tự do**, âm thanh SFX/BGM/Announcer (`Double Kill`, `Triple Kill`, `CLEAN!`), bảng **KDA (`Tab`)**, và hệ thống **Multiplayer Online tối ưu đa phòng** deploy 1 chạm lên Render.com.

---

## 📁 Cấu Trúc Project Gọn Gàng (Zero Unused Dependencies)

```text
strike-force-fantasy/
├── server.js                    # Express + WebSocket (TCP_NODELAY, Zero-Parse Snapshot Relay, Backpressure Guard, 7d Asset Cache)
├── package.json                 # Gọn nhẹ chỉ gồm express & ws (đã gỡ bỏ three.js thừa)
├── render.yaml                  # Cấu hình deploy Render.com
└── public/
    ├── index.html               # Client UI, Lobby 3v3 & Phòng Tập 2 Team, Fullscreen Dual-Canvas Arena
    ├── css/style.css            # Giao diện hiện đại gọn nhẹ
    ├── assets/maps/             # 5 tranh map HD (village.jpg, liurnia.jpg, erdtree.jpg, altus.jpg, mountaintop.jpg)
    └── js/
        ├── constants.js         # Thông số 6 Class, vũ khí, chiêu thức & cân bằng
        ├── maps.js              # 5 Bản Đồ 1:1 (sàn, cầu dốc, mái nhà đặc, thang leo, cột ngồi S, vực/dung nham/bão tuyết)
        ├── state.js             # Quản lý trạng thái trận đấu, KDA, linh thú, hiệu ứng
        ├── perf.js              # Quản lý hiệu suất đồ họa (Auto/Mượt/Cao, Adaptive DPR, FPS Meter, Dirty DOM)
        ├── audio.js             # Web Audio SFX (48 hiệu ứng), BGM & Announcer
        ├── physics.js           # Vật lý 2D chuẩn xác (sàn dốc, mái nhà đặc, cột ngồi S, thang leo, vực/nham thạch)
        ├── summons.js           # AI & Đồ họa 2D viền mực cho Golem, Chibi Skeleton & Rồng 3 pha xuyên địa hình
        ├── combat.js            # Hệ thống chiến đấu 6 Class & Zero-GC VFX loop
        ├── ai.js                # BOT AI thông minh (leo thang, nhảy hố, ngồi chui cột gỗ, dùng chiêu 6 Class)
        ├── net.js               # Compact Delta-Stripped Snapshots (-60% băng thông) & Client-Side Prediction mượt
        ├── characters2d.js      # Vẽ 6 Class nhân vật 2D viền mực + 18 vũ khí + hiệu ứng chiêu thức
        ├── renderer2d.js        # Canvas 2D tối ưu (ImageBitmap viewport blit, Pre-baked glow/clouds, Frustum Culling)
        ├── hudOverlay.js        # HUD 2D sắc nét + Mini-map Offscreen Cache (1 drawImage/frame)
        ├── ui.js                # Lobby 3v3 & Phòng Tập, Toolbar tập luyện, KDA Tab & chuyển chế độ Đồ Họa
        └── main.js              # Vòng lặp 60/144fps, 25Hz Net Sync, Edge-Triggered Input & 15Hz Throttled DOM HUD
```
