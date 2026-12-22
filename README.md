# ⚔️ Strike Force Fantasy 3v3 — Online Multiplayer Web Game

Game hành động đấu đội 2D phong cách **Strike Force Heroes** chuyển thể sang **4 Class Giả Tưởng (Tiên Phong • Pháp Sư • Cung Thủ • Tu Sĩ)** với Client hoàn chỉnh, Phòng Chờ 3v3 dùng **Mã Phòng 6 ký tự**, Phòng Tập tùy biến (Bất tử / Không hao tài nguyên / Không hồi chiêu) và hỗ trợ **chơi Online khác mạng, khác máy tính** qua WebSocket!

---

## 🌐 Cách Đưa Lên Mạng Miễn Phí (Render.com) Để Mời Bạn Bè Khác Mạng

Bạn chỉ cần đưa thư mục này lên GitHub và bấm Deploy trên **Render.com** (miễn phí, hỗ trợ sẵn WebSocket `wss://`!):

1. **Đẩy dự án lên GitHub:**
   ```bash
   cd C:\Users\ACER-FPT\.gemini\antigravity\scratch\strike-force-fantasy
   git init
   git add .
   git commit -m "Strike Force Fantasy 3v3 Online"
   ```
   Tạo 1 repository mới trên GitHub rồi `git push`.
2. **Deploy trên [Render.com](https://render.com):**
   - Đăng nhập Render → **New +** → **Blueprint** (tự đọc file `render.yaml`) hoặc **Web Service** chọn repo vừa tạo.
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Plan: **Free** → bấm **Create Web Service**.
3. **Mời bạn bè ở máy khác, mạng khác vào chơi:**
   - Render sẽ cấp 1 đường link công khai (vd: `https://strike-force-fantasy.onrender.com`).
   - Bạn mở link → nhập **Tên** → bấm **⚔️ Đấu Đội 3v3** → **Tạo Phòng Mới** để nhận **Mã Phòng** (vd `K7M9P2`).
   - Gửi **Link + Mã Phòng** cho bạn bè trên máy/mạng khác → họ chỉ cần mở link, nhập **Tên + Mã Phòng**, chọn đội/class và cùng vào trận 3v3!

---

## 💻 Chạy Thử Trên Máy Cá Nhân (Local)

Yêu cầu cài sẵn [Node.js 18+](https://nodejs.org):
```bash
npm install
npm start
```
Sau đó mở trình duyệt vào `http://localhost:3000`.
*(Nếu mở trực tiếp file `public/index.html` mà chưa bật server, game vẫn tự động hoạt động đầy đủ ở chế độ Offline với BOT AI và Phòng Tập!)*
