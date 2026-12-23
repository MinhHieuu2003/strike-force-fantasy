# ⚔️ Strike Force: Realmbreakers — 3v3 Online Arena (v5)

Game hành động đấu đội 2D màn hình ngang phong cách **Strike Force Heroes Remastered** kết hợp **4 Class Giả Tưởng** (*Tiên Phong • Pháp Sư • Cung Thủ • Tu Sĩ*), **4 Bản Đồ có độ dốc**, âm thanh SFX/BGM/Announcer (`Double Kill`, `Triple Kill`, `CLEAN!`), bảng **KDA (giữ `Tab`)**, cơ chế **5s Bất Tử Chọn Vũ Khí tại cứ điểm**, và **Multiplayer Online 30Hz nội suy mượt** sẵn sàng deploy miễn phí lên Render.com.

---

## 📁 Cấu Trúc Module Codebase

```text
strike-force-fantasy/
├── server.js               # Express + WebSocket Server (Mã phòng 6 ký tự, tự hủy khi hết người chơi, 25s heartbeat)
├── package.json
├── render.yaml             # Cấu hình deploy 1 chạm trên Render.com
└── public/
    ├── index.html          # Giao diện Client tối giản + khung đấu trường mở rộng
    ├── css/style.css       # Giao diện Dark-Fantasy Tactical
    └── js/
        ├── constants.js    # Thông số cân bằng v5 của 4 Class, tên kỹ năng, tỉ lệ model
        ├── maps.js         # 4 Bản đồ có độ dốc (Làng Cổ Thần Rừng, Học Viện Sương Mù, Thánh Địa Cây Thần, Cao Nguyên Hoàng Kim)
        ├── audio.js        # Bộ tổng hợp Web Audio SFX, Nhạc nền BGM, Announcer (Double/Triple/Clean)
        ├── state.js        # Quản lý trạng thái trận đấu, KDA, sự kiện đồng bộ
        ├── physics.js      # Vật lý mặt phẳng dốc & chặn đạn theo địa hình
        ├── combat.js       # Cơ chế chiến đấu, 3 chiêu cuối Pháp Sư, 2 tầng Ẩn Thân Cung Thủ, 5s Spawn Lock
        ├── ai.js           # AI Bot 4 Class
        ├── render.js       # Đồ họa Vector 2D SFH 2023, VFX Bão Tuyết/Sấm Sét, Mini-map dốc
        ├── net.js          # Đồng bộ 30Hz + nội suy 60/144fps giảm giật lag + đồng bộ hiệu ứng & âm thanh
        ├── ui.js           # Client Screens, Lobby, Phòng Tập, chọn vũ khí 5s, Bảng KDA (Tab)
        └── main.js         # Điều khiển & vòng lặp game chính
```

---

## 🗺️ 4 Bản Đồ Chiến Đấu
1. **🌿 Làng Cổ Thần Rừng** — Cầu gỗ có độ dốc, đầm phá xanh, nhà sàn tỉ lệ chuẩn, đá đối trọng treo dưới tháp canh.
2. **🏰 Học Viện Sương Mù** — Thung lũng sương mù xanh lam, tháp Gothic giữa hồ, cầu đá dốc & cây thần vàng phía xa.
3. **🌳 Thánh Địa Cây Thần** — Đại thụ hoàng kim tỏa tia nắng chéo qua màn sương lục bảo, bậc thang đền cổ đối xứng.
4. **⛰️ Cao Nguyên Hoàng Kim** — Bầu trời bão vàng rực, đỉnh núi đen nghiêng, đồi thu lá vàng & cột cờ thần phát sáng.

---

## 🌐 Deploy Miễn Phí Lên Render.com & Cập Nhật Lên GitHub

```powershell
git add .
git commit -m "Update v5: 4 maps, balance, audio, KDA, smooth multiplayer & modular JS"
git push
```
Render.com sẽ tự động build lại và cập nhật phiên bản mới sau ~1–2 phút.
