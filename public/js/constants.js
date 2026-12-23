// Core game constants & v6 class balance definitions (Spacious 3400x1200 Arena + Three.js 1 unit = 1m)

export const WORLD_W = 3400;
export const WORLD_H = 1200;
export const GROUND_Y = 1080;
export const INK = '#12151c';
export const WIN_KILLS = 25;

// Single Coordinate System for Three.js: 36px = 1 meter (+Y up, ground at y = 0)
// Standing hero = 64px ≈ 1.78m (exact Strike Force Heroes hero-to-arena proportion!)
export const METER_SCALE = 1 / 36;
export const HERO_STAND_H = 64;
export const HERO_CROUCH_H = 48;
export const HERO_HALF_W = 15;
export const HERO_SHOULDER_STAND = 40;
export const HERO_SHOULDER_CROUCH = 28;
export const HERO_HEAD_STAND = 54;
export const HERO_HEAD_CROUCH = 40;
export const HERO_HEAD_R = 13.5;

export const SPAWN_PREP_TIME = 5.0; // 5s invulnerable base prep to choose class weapon
export const PICKUP_HEAL_AMOUNT = 50;
export const GRAVITY = 1380;
export const JUMP_VEL = -650;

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
    spearMinRange: 280,
    spearMaxRange: 1020,
    summary: '400 HP • 100 TL • Q cường hóa đòn đánh kế tiếp của cả 3 vũ khí (thêm ST + hồi máu) • R đổi theo vũ khí: Kiếm (lướt 2 lần R) | Thương (giữ chuột tăng tầm phóng thương + kết liễu <10% HP) | Búa (nhảy bổ choáng 2s + hất tung & choáng 1.5s xung quanh).',
    weapons: [
      {
        id: 'sword', name: 'Kiếm & Khiên', label: '1. Kiếm & Khiên',
        hint: '25% giảm 25% CD mọi chiêu • R: Lần 1 lướt thẳng, Lần 2 (3s) xoay kiếm AOE',
        ultName: 'Kiếm Vũ (R×2)', ultColor: '#0284c7',
      },
      {
        id: 'spear', name: 'Thương & Khiên', label: '2. Thương & Khiên',
        hint: 'Đâm xa + 25% hút máu • R: Giữ chuột tăng tầm phóng thương (-30% hồi máu, kết liễu <10% HP)',
        ultName: 'Thần Thương', ultColor: '#e11d48',
      },
      {
        id: 'hammer', name: 'Búa & Khiên', label: '3. Búa & Khiên',
        hint: 'Đánh lan + 25% choáng • R: Nhảy bổ khóa địch choáng 2s, hất tung & choáng 1.5s xung quanh',
        ultName: 'Xung Phong', ultColor: '#d97706',
      },
    ],
    skills: [
      { slot: 'Q', name: 'Chiến Khí Cường Hóa', cost: '0 TL', cd: 10, color: '#0284c7' },
      { slot: 'R', name: 'Kiếm Vũ (R×2)', cost: '0 TL', cd: 16, color: '#d97706' },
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
    ultWidth: 520,
    summary: '200 HP • 200 Mana • 3 Trượng đổi 3 Chiêu Cuối: Lửa (Mưa Thiên Thạch 100% Thiêu đốt) | Băng (Bão Tuyết 25% Đóng băng, ST nhẹ hơn) | Sét (Sấm Sét giáng nhanh ST cao + giật lan) • Q Dịch chuyển tức thời.',
    weapons: [
      {
        id: 'staff_fire', name: 'Trượng Lửa', label: '1. Trượng Lửa',
        hint: '5 MP • Nổ lan + 25% Thiêu đốt (-30% hồi máu) • R: Mưa Thiên Thạch (100% Thiêu đốt)',
        ultName: 'Mưa Thiên Thạch', ultColor: '#ea580c',
      },
      {
        id: 'staff_ice', name: 'Trượng Băng', label: '2. Trượng Băng',
        hint: '5 MP • Làm chậm + 25% Đóng băng 1s • R: Bão Tuyết (25% Đóng băng, ST nhẹ)',
        ultName: 'Bão Tuyết', ultColor: '#0284c7',
      },
      {
        id: 'staff_lightning', name: 'Trượng Sét', label: '3. Trượng Sét',
        hint: '5 MP • Giật lan 280px • R: Sấm Sét (giáng nhanh, ST cao + giật lan)',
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
    stealthWaitSec: 1.5, // v6: Reduced from 2.0s to 1.5s!
    summary: '150 HP • 100 TL • Ngồi (S) 1.5s → Vô Hình hoàn toàn (bắn tên không lộ); ngồi di chuyển giữ Tàng Hình • Q Lộn né • R Xạ Tiễn 3 tia xuyên địa hình, đánh dấu & phá ẩn thân.',
    weapons: [
      { id: 'longbow',  name: 'Cung Dài',  label: '1. Cung Dài (1/1s)', hint: 'ST to nhất • Giữ kéo 2→10 TL • 1 tên nạp 1s • Trúng đầu Chí Mạng' },
      { id: 'crossbow', name: 'Nỏ',        label: '2. Nỏ (4/3s)',       hint: '4 tên nạp 3s • Xuyên Khiên & -30% hồi máu mọi nguồn • 5 TL' },
      { id: 'shortbow', name: 'Cung Ngắn', label: '3. Cung Ngắn (8/3s)', hint: '8 tên nạp 3s • Vừa chạy nhảy vừa bắn nhanh • 5 TL' },
    ],
    skills: [
      { slot: 'Q', name: 'Lộn né', cost: '0 TL', cd: 5, color: '#0d9488' },
      { slot: 'R', name: 'Xạ Tiễn', cost: '0 TL', cd: 10, color: '#e11d48' },
      { slot: 'P', name: 'Ẩn Thân (S 1.5s)', cost: 'Nội tại', cd: 6, color: '#0891b2', passive: true },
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
    summary: '250 HP • 100 Mana • Sách Thánh 5 MP (Tia sáng bật hồi / Sóng âm đẩy lùi + hồi / Ném hồi-độc) • Q Vùng đất thần thánh • R Ước Nguyện hiến tế 25% HP cứu/hồi sinh theo chuột.',
    weapons: [
      { id: 'tome_light', name: 'Tia Sáng',     label: '1. Tia Sáng',      hint: '5 MP • Bắn tia sáng, trúng địch bật hồi máu đồng đội gần đó' },
      { id: 'tome_wave',  name: 'Sóng Âm',      label: '2. Sóng Âm',       hint: '5 MP • Đẩy lùi địch áp sát + hồi máu quanh bản thân' },
      { id: 'tome_orb',   name: 'Ném Hồi / Độc', label: '3. Ném Hồi / Độc', hint: '5 MP • Trúng đồng đội hồi máu, trúng địch gây độc' },
    ],
    skills: [
      { slot: 'Q', name: 'Vùng đất thần thánh', cost: '25 MP', cd: 11, color: '#059669' },
      { slot: 'R', name: 'Ước Nguyện', cost: '25% HP', cd: 16, color: '#ca8a04' },
    ],
  },
};

export function getDynamicUltMeta(cls, weaponIdx) {
  if (cls === 'mage') {
    const w = CLASSES.mage.weapons[weaponIdx] || CLASSES.mage.weapons[0];
    return { name: w.ultName, color: w.ultColor, id: w.id };
  }
  if (cls === 'vanguard') {
    const w = CLASSES.vanguard.weapons[weaponIdx] || CLASSES.vanguard.weapons[0];
    return { name: w.ultName, color: w.ultColor, id: w.id };
  }
  const rSkill = CLASSES[cls].skills.find(s => s.slot === 'R');
  return { name: rSkill?.name || 'Chiêu Cuối', color: rSkill?.color || '#d97706', id: cls };
}

// Convert 2D gameplay coordinates (x right, y down) -> Three.js 3D coordinates (meters, +Y up, Z = 0 plane)
export function toWorld3D(x2d, y2d, zMeters = 0) {
  return {
    x: x2d * METER_SCALE,
    y: (GROUND_Y - y2d) * METER_SCALE,
    z: zMeters,
  };
}
