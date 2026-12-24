// v8 Core Game Constants & Balanced 4-Class Definitions (2400 x 1350 Exact 16:9 Painted SFH Maps!)

export const WORLD_W = 2400;
export const WORLD_H = 1350;
export const GROUND_Y = 1285; // Fallback; each map defines its own exact 1:1 groundY!
export const INK = '#111520';
export const WIN_KILLS = 25;

export const HERO_STAND_H = 64;
export const HERO_CROUCH_H = 46;
export const HERO_HALF_W = 15;
export const HERO_SHOULDER_STAND = 42;
export const HERO_SHOULDER_CROUCH = 28;
export const HERO_HEAD_STAND = 54;
export const HERO_HEAD_CROUCH = 38;
export const HERO_HEAD_R = 13.5;

export const SPAWN_PREP_TIME = 5.0;
export const PICKUP_HEAL_AMOUNT = 50;
export const GRAVITY = 1380;
export const JUMP_VEL = -755; // Smooth ~206px jump height -> effortless tier hops balanced with vertical ladders!

export const CLASS_LIST = ['vanguard', 'mage', 'archer', 'cleric'];

export const CLASSES = {
  vanguard: {
    name: '🛡️ TIÊN PHONG',
    short: 'Tiên Phong',
    icon: '🛡️',
    accentColor: '#38bdf8',
    maxHp: 400,
    resType: 'stamina',
    maxRes: 100,
    resLabel: 'TLỰC',
    resColor: '#f59e0b',
    cdQ: 10,
    cdR: 16,
    ultRange: 540,
    spearMinRange: 240,
    spearMaxRange: 540, // Matched cleanly to Hammer Ult range!
    summary: '400 HP • 100 TL • Kiếm (Q lướt đâm, R xoay lốc ngang 2 bên 3s) | Thương (tầm xa, Q sáng thương 2s + tăng tốc chạy, Giữ R phóng thương kết liễu <10% HP) | Búa (Nội tại lan + 25% choáng 1s, Q ném búa làm chậm & nhặt lại giảm 50% CD, R nhảy bổ không xuyên địa hình).',
    weapons: [
      {
        id: 'sword', name: 'Kiếm & Khiên', label: '1. Kiếm & Khiên',
        hint: '25% giảm 25% CD • Q: Lướt đâm ngắn • R: Xoay kiếm ngang 2 bên 3s (ST tăng dần)',
        qName: 'Đột Kích Kiếm', qColor: '#0284c7', qPassive: false,
        ultName: 'Bão Kiếm Xoay (3s)', ultColor: '#0ea5e9',
      },
      {
        id: 'spear', name: 'Thương & Khiên', label: '2. Thương & Khiên',
        hint: 'Tầm đâm xa + 25% hút máu • Q: Sáng thương + tăng tốc chạy 2s • Giữ R: Phóng thương trúng 100% & kết liễu <10%',
        qName: 'Thương Tốc Cường Hóa', qColor: '#f59e0b', qPassive: false,
        ultName: 'Thần Thương (Giữ R)', ultColor: '#e11d48',
      },
      {
        id: 'hammer', name: 'Búa & Khiên', label: '3. Búa & Khiên',
        hint: 'Nội tại: Đánh lan + 25% choáng 1s • Q: Ném búa làm chậm, nhặt lại giảm 50% CD • R: Xung Phong (chặn bởi tường/sàn)',
        qName: 'Ném Búa (Nhặt -50% CD)', qColor: '#d97706', qPassive: false,
        ultName: 'Xung Phong', ultColor: '#b45309',
      },
    ],
    skills: [
      { slot: 'Q', name: 'Đột Kích Kiếm', cost: '0 TL', cd: 10, color: '#0284c7' },
      { slot: 'R', name: 'Bão Kiếm Xoay (3s)', cost: '0 TL', cd: 16, color: '#0ea5e9' },
    ],
  },
  mage: {
    name: '🔮 PHÁP SƯ',
    short: 'Pháp Sư',
    icon: '🔮',
    accentColor: '#a78bfa',
    maxHp: 200,
    resType: 'mana',
    maxRes: 200,
    resLabel: 'MANA',
    resColor: '#8b5cf6',
    cdQ: 6,
    cdR: 18,
    ultWidth: 460,
    summary: '200 HP • 200 Mana • Lửa (Mưa Thiên Thạch 100% Thiêu đốt) | Băng (Bão Tuyết ST tăng dần theo thời gian + Làm chậm + 25% Đóng băng) | Sét (Sấm Sét giáng nhanh ST cao + giật lan) • Q Dịch chuyển tức thời.',
    weapons: [
      {
        id: 'staff_fire', name: 'Trượng Lửa', label: '1. Trượng Lửa',
        hint: '5 MP • Quả cầu lửa bốc cháy nổ lan + 25% Thiêu đốt • R: Mưa Thiên Thạch',
        ultName: 'Mưa Thiên Thạch', ultColor: '#ea580c',
      },
      {
        id: 'staff_ice', name: 'Trượng Băng', label: '2. Trượng Băng',
        hint: '5 MP • Đạn pha lê băng làm chậm + 25% Đóng băng • R: Bão Tuyết (ST tăng dần theo thời gian)',
        ultName: 'Bão Tuyết', ultColor: '#0284c7',
      },
      {
        id: 'staff_lightning', name: 'Trượng Sét', label: '3. Trượng Sét',
        hint: '5 MP • Tia sét sáng rực giật lan • R: Sấm Sét (giáng nhanh, ST cao + giật lan)',
        ultName: 'Sấm Sét', ultColor: '#7c3aed',
      },
    ],
    skills: [
      { slot: 'Q', name: 'Dịch chuyển tức thời', cost: '25 MP', cd: 6, color: '#6366f1' },
      { slot: 'R', name: 'Mưa Thiên Thạch', cost: '50 MP', cd: 18, color: '#ea580c' },
    ],
  },
  archer: {
    name: '🏹 CUNG THỦ',
    short: 'Cung Thủ',
    icon: '🏹',
    accentColor: '#2dd4bf',
    maxHp: 150,
    resType: 'stamina',
    maxRes: 100,
    resLabel: 'TLỰC',
    resColor: '#14b8a6',
    cdQ: 5,
    cdR: 10,
    cdStealth: 6,
    stealthWaitSec: 1.0, // v8: 1.0s crouch -> Vô Hình!
    summary: '150 HP • 100 TL • Ngồi (S) 1s → Vô Hình (+tăng tầm bắn thường, bắn tên không lộ) • Q Lộn né vòng tròn gọn về trước né MỌI đòn & chiêu • R Xạ Tiễn 3 mũi tên lớn xuyên địa hình, đánh dấu & phá ẩn thân.',
    weapons: [
      { id: 'longbow',  name: 'Cung Dài',  label: '1. Cung Dài (1/1s)', hint: 'ST to nhất • Giữ kéo 2→10 TL • 1 tên nạp 1s • Trúng đầu Chí Mạng' },
      { id: 'crossbow', name: 'Nỏ',        label: '2. Nỏ (4/3s)',       hint: '4 tên nạp 3s • Xuyên Khiên & Giảm hồi máu • 5 TL' },
      { id: 'shortbow', name: 'Cung Ngắn', label: '3. Cung Ngắn (8/3s)', hint: '8 tên nạp 3s • Vừa chạy nhảy vừa bắn nhanh • 5 TL' },
    ],
    skills: [
      { slot: 'Q', name: 'Lộn né', cost: '0 TL', cd: 5, color: '#0d9488' },
      { slot: 'R', name: 'Xạ Tiễn', cost: '0 TL', cd: 10, color: '#e11d48' },
      { slot: 'P', name: 'Ẩn Thân (S 1s)', cost: 'Nội tại', cd: 6, color: '#0891b2', passive: true },
    ],
  },
  cleric: {
    name: '📖 TU SĨ',
    short: 'Tu Sĩ',
    icon: '📖',
    accentColor: '#34d399',
    maxHp: 250,
    resType: 'mana',
    maxRes: 100,
    resLabel: 'MANA',
    resColor: '#10b981',
    cdQ: 11,
    cdR: 16,
    summary: '250 HP • 100 Mana • Nội tại: Hạ gục địch +20 HP vĩnh viễn • Tia Sáng bay siêu nhanh bật hồi / Sóng Âm đẩy lùi + hồi / Ném Thuốc bình tím nổ lan hồi-độc • Q Vùng đất thần thánh • R Ước Nguyện.',
    weapons: [
      { id: 'tome_light', name: 'Tia Sáng',   label: '1. Tia Sáng',  hint: '5 MP • Tia sáng bay cực nhanh, trúng địch bật hồi máu đồng đội gần đó' },
      { id: 'tome_wave',  name: 'Sóng Âm',    label: '2. Sóng Âm',   hint: '5 MP • Đẩy lùi địch áp sát + hồi máu quanh bản thân' },
      { id: 'tome_orb',   name: 'Ném Thuốc',  label: '3. Ném Thuốc', hint: '5 MP • Ném bình thuốc tím nổ lan nhỏ khi chạm đất/địch (hồi đồng đội, độc địch)' },
    ],
    skills: [
      { slot: 'Q', name: 'Vùng đất thần thánh', cost: '25 MP', cd: 11, color: '#059669' },
      { slot: 'R', name: 'Ước Nguyện', cost: '25% HP', cd: 16, color: '#ca8a04' },
      { slot: 'P', name: '+20 HP Vĩnh Viễn / Hạ Gục', cost: 'Nội tại', cd: 0, color: '#10b981', passive: true },
    ],
  },
};

export function getDynamicSkillMeta(cls, weaponIdx, slot) {
  if (cls === 'vanguard') {
    const w = CLASSES.vanguard.weapons[weaponIdx] || CLASSES.vanguard.weapons[0];
    if (slot === 'Q') return { name: w.qName, color: w.qColor, passive: !!w.qPassive, id: w.id };
    if (slot === 'R') return { name: w.ultName, color: w.ultColor, passive: false, id: w.id };
  }
  if (cls === 'mage' && slot === 'R') {
    const w = CLASSES.mage.weapons[weaponIdx] || CLASSES.mage.weapons[0];
    return { name: w.ultName, color: w.ultColor, passive: false, id: w.id };
  }
  const sk = CLASSES[cls].skills.find(s => s.slot === slot);
  return { name: sk?.name || '', color: sk?.color || '#0284c7', passive: !!sk?.passive, id: cls };
}
