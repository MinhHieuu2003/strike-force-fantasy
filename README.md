# ⚔️ Strike Force: Realmbreakers — Three.js 3D Arena (v6)

Game hành động đấu đội 2.5D dựng bằng **Three.js** phong cách **Strike Force Heroes** kết hợp **4 Class Giả Tưởng** (*Tiên Phong • Pháp Sư • Cung Thủ • Tu Sĩ*), **4 Bản Đồ 3D lớn (`3400×1200`) có độ dốc**, giao diện chơi **toàn màn hình tràn viền**, âm thanh SFX/BGM/Announcer (`Double Kill`, `Triple Kill`, `CLEAN!`), bảng **KDA (giữ `Tab`)**, cơ chế **5s Bất Tử Chọn Vũ Khí tại cứ điểm**, nhấn **2 lần `S` xuống tầng**, và **Multiplayer Online 30Hz nội suy mượt** deploy 1 chạm lên Render.com.

---

## 📁 Cấu Trúc Module Codebase (Three.js + ES Modules)

```text
strike-force-fantasy/
├── server.js                    # Express + WebSocket + phục vụ /vendor/three (Three.js r170)
├── package.json                 # express, ws, three
├── render.yaml                  # Cấu hình deploy Render.com
└── public/
    ├── index.html               # Import map Three.js + Client UI + Fullscreen Dual-Canvas Arena
    ├── css/style.css
    └── js/
        ├── constants.js         # Cân bằng v6, hệ tọa độ 1m = 36px (3400x1200)
        ├── maps.js              # Khai báo 4 Bản Đồ dốc (Single Source of Truth cho Physics & 3D)
        ├── audio.js             # Web Audio SFX, Nhạc nền BGM, Announcer Double/Triple/Clean
        ├── state.js             # Quản lý trạng thái trận đấu, KDA, chiêu mới, sự kiện sync
        ├── physics.js           # Vật lý mặt phẳng dốc + nhấn 2 lần S xuống tầng
        ├── combat.js            # Cơ chế chiến đấu v6 (Tiên Phong Q/3 chiêu R, Cung Thủ 1.5s, Pháp Sư Bão Tuyết 25%)
        ├── ai.js                # AI Bot 4 Class
        ├── net.js               # Đồng bộ WebSocket 30Hz + nội suy 60/144fps
        ├── hudOverlay.js        # Lớp HUD 2D sắc nét phủ trên WebGL (HP/Tên, Reticle, Mini-map, Crosshair)
        ├── ui.js                # Client UI, Lobby, Phòng Tập, chọn vũ khí 5s, Bảng KDA (Tab), Fullscreen
        ├── main.js              # Khởi tạo Three.js Engine + vòng lặp game chính
        └── three/
            ├── textures.js      # Procedural PBR CanvasTexture (gỗ, rơm, đá Gothic, cẩm thạch, sa thạch) & dispose
            ├── scene.js         # WebGLRenderer (ACES, SRGB, PCFSoftShadow, PMREM RoomEnvironment) + Camera
            ├── mapBuilder.js    # Dựng 3D cả 4 bản đồ (Shader nước đầm phá, Học Viện, Cây Thần, Cao Nguyên)
            ├── characters.js    # 4 Model 3D có khớp xương & hoạt ảnh mượt (3 vũ khí mỗi class + hào quang Q)
            └── vfx.js           # Hệ thống VFX 3D tối ưu (InstancedMesh 500 hạt, Bão Tuyết 3D, Sấm Sét, Phóng Thương)
```
