# 🦴 Unity 2D Animation & Spine Cutout Rig Specification (Chặng 1 — Cách 2)

Thư mục `public/assets/cutout_rig/parts/<hero>_<team>/` đã được chuẩn hóa để dùng chung cho **3 môi trường**:
1. **Web Game (HTML5 Canvas 60 FPS)** qua `public/js/rigAssets2d.js` (`manifest.json`).
2. **Spine 2D (v4.1+)** nhập trực tiếp file `skeleton.json` + các mảnh PNG cùng thư mục.
3. **Unity 2D Animation (`.psb` / Sprite Editor Skinning)** theo đúng cây xương & thứ tự layer dưới đây.

---

## 1. Cấu trúc Layer & Thứ tự vẽ (Draw Order từ sau ra trước)

| Thứ tự | Tên Layer / Slot | Xương cha (Parent Bone) | Ghi chú khớp & Photoshop/Krita |
| :---: | :--- | :--- | :--- |
| 1 | `cape_cloth` (hoặc `back_gear`) | `torso` | Áo choàng, khăn lụa, mạng che mặt, ống tên, balo. Xoay trễ theo vận tốc chạy/nhảy. |
| 2 | `arm_b` | `torso` | Cánh tay sau (nằm sau thân). Vẽ đầu vai bo tròn lấn vào thân ~15%. |
| 3 | `leg_b` | `hips` | Chân sau. Đầu đùi bo tròn giấu sau vạt áo/thắt lưng. |
| 4 | `torso` | `hips` | Thân giữa (lồng ngực + thắt lưng + váy/vạt áo). **Tô kín phần nách & cổ** để tay/đầu xoay không hở nền. |
| 5 | `leg_f` | `hips` | Chân trước. Dùng 2-bone IK nếu tách thêm `leg_f_upper` + `leg_f_lower`. |
| 6 | `head` | `torso` | Đầu + mũ/tóc. Cổ bo tròn cắm vào cổ áo. Gật nhẹ `±15°` theo hướng ngắm. |
| 7 | **`weapon_socket`** | **`arm_f` (AimRig)** | **Lớp vũ khí rời** (23 PNG từ Blender ở `public/assets/weapons/`) xoay độc lập theo góc trỏ chuột `aimAngle`. |
| 8 | `arm_f` | `torso` | Cánh tay trước cầm vũ khí — xoay độc lập theo `aimAngle` trong khi chân vẫn `run/jump/crouch`. |

---

## 2. Quy trình tinh chỉnh khớp trong Photoshop / Krita (khi nhận đủ Bước 2 sau 13:50)

1. Thả các ảnh bảng tách mảnh Bước 2 vào `public/assets/cutout_rig/step2_parts/<hero>_<team>.jpg`.
2. Chạy lệnh tự tách nền & cắt mảnh:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\tools\process_cutout_rig.ps1 -Mode all
   ```
3. Mở các mảnh `part_XX.png` vào **Photoshop** hoặc **Krita** (mỗi mảnh 1 layer):
   - Đặt lại tên layer đúng bảng trên (`head`, `torso`, `arm_f`, `arm_b`, `leg_f`, `leg_b`, `cape_cloth`).
   - Vẽ bù thêm **đầu khớp bo tròn chồng mí** ở vai, khuỷu, hông, đầu gối, cổ; kiểm tra bằng cách xoay thử từng layer ±60° xem có hở nét viền `#111520` không.
4. **Xuất cho Unity 2D Animation:** Lưu file `.psb` (giữ nguyên tên layer) → kéo vào Unity có gói **2D PSD Importer** & **2D Animation** → tạo xương theo cột *Parent Bone*, đặt riêng layer `AimRig` (tay + vũ khí) ở *Animator Override Layer* hoặc xoay bằng script `AimArmController.cs` theo hướng chuột.
5. **Xuất cho Spine:** Chọn `Import Data` → trỏ tới `parts/<hero>_<team>/skeleton.json` → kiểm tra 5 clip animation chuẩn: `idle`, `run`, `jump`, `crouch`, `roll`.
