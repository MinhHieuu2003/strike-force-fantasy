// Core game constants & v5 class balance definitions

export const WORLD_W = 2400;
export const WORLD_H = 860;
export const GROUND_Y = 768;
export const INK = '#12151c';
export const WIN_KILLS = 25;

// Scaled hero proportion so characters fit naturally with hut doorways & bridges (SFH Remastered scale)
export const HERO_SCALE = 0.76;
export const HERO_STAND_H = 62;
export const HERO_CROUCH_H = 47;
export const HERO_HALF_W = 14;
export const HERO_SHOULDER_STAND = 36;
export const HERO_SHOULDER_CROUCH = 25;
export const HERO_HEAD_STAND = 50;
export const HERO_HEAD_CROUCH = 38;
export const HERO_HEAD_R = 13.5;

export const SPAWN_PREP_TIME = 5.0; // 5s invulnerable base prep to choose class weapon
export const PICKUP_HEAL_AMOUNT = 50;
export const GRAVITY = 1300;
export const JUMP_VEL = -585;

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
    ultRange: 460,
    summary: '400 HP • 100 TL • Kiếm 25% giảm 25% hồi chiêu | Thương 25% hút máu | Búa lan đẩy lùi + 25% choáng • Q Tường chắn • R Xung phong khóa địch choáng 2s & đẩy lùi xung quanh.',
    weapons: [
      { id: 'sword',  name: 'Kiếm & Khiên',  label: '1. Kiếm & Khiên',  hint: 'Nhanh, ST cao • 25% giảm 25% hồi chiêu Q & R • 5 TL • Giữ RMB đỡ khiên' },
      { id: 'spear',  name: 'Thương & Khiên', label: '2. Thương & Khiên', hint: 'Đâm xa, chặn địch • 25% HÚT MÁU khi trúng • 5 TL • Giữ RMB đỡ khiên' },
      { id: 'hammer', name: 'Búa & Khiên',   label: '3. Búa & Khiên',   hint: 'Chậm, đánh lan & đẩy lùi xung quanh • 25% CHOÁNG • 5 TL • Giữ RMB đỡ khiên' },
    ],
    skills: [
      { slot: 'Q', name: 'Tường chắn', cost: '0 TL', cd: 10, color: '#0284c7' },
      { slot: 'R', name: 'Xung phong', cost: '0 TL', cd: 16, color: '#d97706' },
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
    ultWidth: 440,
    summary: '200 HP • 200 Mana • 3 Trượng đổi 3 Chiêu Cuối: Lửa (Mưa Thiên Thạch 100% Thiêu đốt -30% hồi máu) | Băng (Bão Tuyết 100% Đóng băng) | Sét (Sấm Sét giáng nhanh ST cao + giật lan) • Q Dịch chuyển tức thời.',
    weapons: [
      { id: 'staff_fire',      name: 'Trượng Lửa',  label: '1. Trượng Lửa',  hint: '5 MP • Nổ lan + 25% Thiêu đốt 3s (-30% hồi máu mọi nguồn) • R: Mưa Thiên Thạch', ultName: 'Mưa Thiên Thạch', ultColor: '#ea580c' },
      { id: 'staff_ice',       name: 'Trượng Băng', label: '2. Trượng Băng', hint: '5 MP • Làm chậm + 25% Đóng băng 1s • R: Bão Tuyết (100% Đóng băng)', ultName: 'Bão Tuyết', ultColor: '#0284c7' },
      { id: 'staff_lightning', name: 'Trượng Sét',  label: '3. Trượng Sét',  hint: '5 MP • Giật lan 240px • R: Sấm Sét (giáng nhanh, ST to + giật lan)', ultName: 'Sấm Sét', ultColor: '#7c3aed' },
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
    summary: '150 HP • 100 TL • Ngồi (S) 2s → Vô Hình hoàn toàn (bắn tên không lộ, tung chiêu mới lộ); ngồi di chuyển giữ Tàng Hình (bắn/chiêu sẽ lộ) • Q Lộn né • R Xạ Tiễn 3 tia xuyên địa hình, đánh dấu & phá tàng hình.',
    weapons: [
      { id: 'longbow',  name: 'Cung Dài',  label: '1. Cung Dài (1/1s)', hint: 'ST to nhất • Giữ kéo 2→10 TL • 1 tên nạp 1s • Trúng đầu Chí Mạng' },
      { id: 'crossbow', name: 'Nỏ',        label: '2. Nỏ (4/3s)',       hint: '4 tên nạp 3s • Xuyên Khiên/Tường & -30% hồi máu mọi nguồn • 5 TL' },
      { id: 'shortbow', name: 'Cung Ngắn', label: '3. Cung Ngắn (8/3s)', hint: '8 tên nạp 3s • Vừa chạy nhảy vừa bắn nhanh • 5 TL' },
    ],
    skills: [
      { slot: 'Q', name: 'Lộn né', cost: '0 TL', cd: 5, color: '#0d9488' },
      { slot: 'R', name: 'Xạ Tiễn', cost: '0 TL', cd: 10, color: '#e11d48' },
      { slot: 'P', name: 'Ẩn Thân (S 2s)', cost: 'Nội tại', cd: 6, color: '#0891b2', passive: true },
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
    summary: '250 HP • 100 Mana • Sách Thánh 5 MP (Tia sáng bật hồi / Sóng âm đẩy lùi + hồi / Ném hồi-độc) • Q Vùng đất thần thánh (hồi đồng đội + độc & chậm địch) • R Ước Nguyện hiến tế 25% HP cứu/hồi sinh theo chuột.',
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

export function getMageUltMeta(weaponIdx) {
  const w = CLASSES.mage.weapons[weaponIdx] || CLASSES.mage.weapons[0];
  return {
    name: w.ultName || 'Mưa Thiên Thạch',
    color: w.ultColor || '#ea580c',
    id: w.id,
  };
}
