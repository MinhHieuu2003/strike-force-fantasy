// Core game constants & v7 class balance definitions (Spacious 3400x1200 Arena + Three.js 1 unit = 1m)

export const WORLD_W = 3400;
export const WORLD_H = 1200;
export const GROUND_Y = 1080;
export const INK = '#12151c';
export const WIN_KILLS = 25;

// Single Coordinate System for Three.js: 36px = 1 meter (+Y up, ground at y = 0)
export const METER_SCALE = 1 / 36;
export const HERO_STAND_H = 64;
export const HERO_CROUCH_H = 48;
export const HERO_HALF_W = 15;
export const HERO_SHOULDER_STAND = 40;
export const HERO_SHOULDER_CROUCH = 28;
export const HERO_HEAD_STAND = 54;
export const HERO_HEAD_CROUCH = 40;
export const HERO_HEAD_R = 13.5;

export const SPAWN_PREP_TIME = 5.0;
export const PICKUP_HEAL_AMOUNT = 50;
export const GRAVITY = 1380;
export const JUMP_VEL = -690; // Max jump height ~172px -> easily clears every 95-125px tier!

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
    spearMaxRange: 1180,
    summary: '400 HP • 100 TL • Kiếm (Q lướt đâm, R xoay kiếm 3s tăng dần ST vừa đi vừa xoay) | Thương (tầm xa, Q sáng thương 2s cường hóa đòn kế, giữ R vận sức phóng chắc chắn trúng + kết liễu <10% HP) | Búa (Q nội tại đánh lan + 25% choáng, R nhảy bổ hất tung).',
    weapons: [
      {
        id: 'sword', name: 'Kiếm & Khiên', label: '1. Kiếm & Khiên',
        hint: '25% giảm 25% CD • Q: Lướt đâm ngắn • R: Xoay kiếm 3s (vừa đi vừa xoay, ST tăng dần)',
        qName: 'Đột Kích Kiếm', qColor: '#0284c7', qPassive: false,
        ultName: 'Bão Kiếm Xoay (3s)', ultColor: '#0ea5e9',
      },
      {
        id: 'spear', name: 'Thương & Khiên', label: '2. Thương & Khiên',
        hint: 'Tầm đâm xa nhất + 25% hút máu • Q: Sáng thương 2s (+ST đòn kế) • Giữ R: Phóng thương trúng 100% & kết liễu <10% HP',
        qName: 'Cường Hóa Thương', qColor: '#f59e0b', qPassive: false,
        ultName: 'Thần Thương (Giữ R)', ultColor: '#e11d48',
      },
      {
        id: 'hammer', name: 'Búa & Khiên', label: '3. Búa & Khiên',
        hint: 'Q Nội tại: Luôn đánh lan & 25% choáng xung quanh • R: Nhảy bổ khóa địch choáng 2s + hất tung choáng 1.5s',
        qName: 'Nội Tại Chấn Địa', qColor: '#b45309', qPassive: true,
        ultName: 'Xung Phong', ultColor: '#d97706',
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
    ultWidth: 520,
    summary: '200 HP • 200 Mana • 3 Trượng đổi 3 Chiêu Cuối: Lửa (Mưa Thiên Thạch 100% Thiêu đốt) | Băng (Bão Tuyết có mây tuyết rơi, 25% Đóng băng, ST nhẹ) | Sét (Sấm Sét giáng nhanh ST cao + giật lan) • Q Dịch chuyển tức thời.',
    weapons: [
      {
        id: 'staff_fire', name: 'Trượng Lửa', label: '1. Trượng Lửa',
        hint: '5 MP • Quả cầu lửa bốc cháy nổ lan + 25% Thiêu đốt (-30% hồi máu) • R: Mưa Thiên Thạch',
        ultName: 'Mưa Thiên Thạch', ultColor: '#ea580c',
      },
      {
        id: 'staff_ice', name: 'Trượng Băng', label: '2. Trượng Băng',
        hint: '5 MP • Đạn pha lê băng làm chậm + 25% Đóng băng • R: Bão Tuyết (25% Đóng băng, ST nhẹ)',
        ultName: 'Bão Tuyết', ultColor: '#0284c7',
      },
      {
        id: 'staff_lightning', name: 'Trượng Sét', label: '3. Trượng Sét',
        hint: '5 MP • Tia sét sáng rực giật lan 280px • R: Sấm Sét (giáng nhanh, ST cao + giật lan)',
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
    stealthWaitSec: 1.5,
    summary: '150 HP • 100 TL • Ngồi (S) 1.5s → Vô Hình (+tăng tầm bắn thường, bắn tên không lộ) • Q Lộn né về trước né MỌI đòn đánh & chiêu thức 4 class • R Xạ Tiễn 3 mũi tên lớn xuyên địa hình, đánh dấu & phá ẩn thân.',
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
      { id: 'tome_light', name: 'Tia Sáng',     label: '1. Tia Sáng',      hint: '5 MP • Bắn tia sáng vàng rực, trúng địch bật hồi máu đồng đội gần đó' },
      { id: 'tome_wave',  name: 'Sóng Âm',      label: '2. Sóng Âm',       hint: '5 MP • Đẩy lùi địch áp sát + hồi máu quanh bản thân' },
      { id: 'tome_orb',   name: 'Ném Hồi / Độc', label: '3. Ném Hồi / Độc', hint: '5 MP • Trúng đồng đội hồi máu, trúng địch gây độc' },
    ],
    skills: [
      { slot: 'Q', name: 'Vùng đất thần thánh', cost: '25 MP', cd: 11, color: '#059669' },
      { slot: 'R', name: 'Ước Nguyện', cost: '25% HP', cd: 16, color: '#ca8a04' },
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

export function toWorld3D(x2d, y2d, zMeters = 0) {
  return {
    x: x2d * METER_SCALE,
    y: (GROUND_Y - y2d) * METER_SCALE,
    z: zMeters,
  };
}
