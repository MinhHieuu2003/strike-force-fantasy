// v14 Core Game Constants & Balanced 6-Class Definitions (4800 x 2700 Double-Size Asymmetric Blender 3D->2D SFH Maps!)

export const WORLD_W = 4800;
export const WORLD_H = 2700;
export const GROUND_Y = 2480; // Fallback; each map defines its own exact 1:1 groundY!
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

export const CLASS_LIST = ['vanguard', 'mage', 'archer', 'cleric', 'assassin', 'summoner'];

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
    summary: '400 HP • 100 TL • Kiếm (Q lướt đâm, R xoay lốc ngang 2 bên 3s) | Thương (tầm xa, Q sáng thương 2s + tăng tốc chạy, Giữ R phóng thương kết liễu <10% HP) | Búa (Nội tại lan + 25% choáng 1s, Q ném búa làm chậm & nhặt lại giảm 50% CD, R lao xuyên địa hình hất tung + choáng).',
    weapons: [
      {
        id: 'sword', name: 'Kiếm & Khiên', label: '1. Kiếm & Khiên',
        hint: '25% giảm 25% CD • Q: Lướt đâm ngắn • R: Xoay kiếm ngang 2 bên 3s (ST tăng dần & giảm 50% ST nhận vào)',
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
        hint: 'Nội tại: Đánh lan + 25% choáng 1s • Q: Ném búa làm chậm, nhặt lại giảm 50% CD • R: Lao thẳng xuyên địa hình tới vùng chuột gây Choáng + Hất tung',
        qName: 'Ném Búa (Nhặt -50% CD)', qColor: '#d97706', qPassive: false,
        ultName: 'Xung Phong Xuyên Phá', ultColor: '#b45309',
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
    summary: '200 HP • 200 Mana • Nội tại: Hạ gục hoàn 30 MP & giảm 25% CD mọi chiêu • Q Dịch chuyển xuyên tường/địa hình & để lại Bóng nổ sau 1s • Lửa (Mưa Thiên Thạch) | Băng (Bão Tuyết ST tăng dần) | Sét (Sấm Sét giật lan).',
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
      { slot: 'Q', name: 'Dịch chuyển xuyên tường', cost: '25 MP', cd: 6, color: '#6366f1' },
      { slot: 'R', name: 'Mưa Thiên Thạch', cost: '50 MP', cd: 18, color: '#ea580c' },
      { slot: 'P', name: 'Hạ địch: +30 MP & -25% CD', cost: 'Nội tại', cd: 0, color: '#8b5cf6', passive: true },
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
    summary: '250 HP • 100 Mana • Nội tại: Hạ gục địch +20 HP vĩnh viễn • Tia Sáng / Sóng Âm / Ném Thuốc tím nổ lan • Q Vùng đất thần thánh (220px sáng địa hình) • R Ước Nguyện (cứu cả xác rơi vực/dung nham lên sàn gần nhất).',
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
  assassin: {
    name: '🥷 SÁT THỦ',
    short: 'Sát Thủ',
    icon: '🥷',
    accentColor: '#38bdf8',
    maxHp: 180,
    resType: 'stamina',
    maxRes: 100,
    resLabel: 'TLỰC',
    resColor: '#38bdf8',
    cdQ: 10,
    cdR: 15,
    ultRange: 500,
    summary: '180 HP • 100 TL (+25% hồi TL) • Nội tại: Nhảy Đôi (15 TL) & Đâm Sau Lưng +25% Chí Mạng • Dao Găm (2 nhịp, Q Bom Khói, R Bước Nhảy Bóng Đêm kết liễu <5% -30% CD R) | Phi Tiêu (Q Bom Khói, R 10 Phi Tiêu dồn kẻ ít HP nhất & kết liễu <5%) | Katana (Q Phản Đòn ≤400px, R Lướt xuyên tường 460px nổ 3 vệt chém & kết liễu <5%).',
    weapons: [
      {
        id: 'daggers', name: 'Song Dao Găm', label: '1. Song Dao Găm',
        hint: 'Nội tại: Đánh 2 nhịp liên tiếp • Q: Bom Khói (Vô hình, +25 TL, mờ mắt & chậm địch) • R: Bước Nhảy Bóng Đêm (500px, Chí Mạng, kết liễu <5% HP -30% CD R)',
        qName: 'Bom Khói', qColor: '#0284c7', qCd: 10, qCost: '0 TL',
        ultName: 'Bước Nhảy Bóng Đêm', ultColor: '#7c3aed', ultCd: 15, ultCost: '0 TL',
      },
      {
        id: 'shuriken', name: 'Phi Tiêu', label: '2. Phi Tiêu',
        hint: 'Nội tại: Đánh thường tầm xa • Q: Bom Khói • R: Tung 10 Phi Tiêu; 10 phi tiêu bay xuyên tường (1280) dồn kẻ dính tiêu ít HP nhất (90 ST xuyên khiên) & kết liễu <5% (-30% CD R)',
        qName: 'Bom Khói', qColor: '#0284c7', qCd: 10, qCost: '0 TL',
        ultName: 'Vũ Bão Phi Tiêu', ultColor: '#0ea5e9', ultCd: 16, ultCost: '0 TL',
      },
      {
        id: 'katana', name: 'Katana', label: '3. Katana',
        hint: 'Tam Thức (nhát 3 Kiếm Khí 300px) • Q: Phản Đòn (≤400px lướt 56 ST + Choáng 0.8s; >400px sóng kiếm 46 ST) • R: Tụ 0.5s lướt xuyên tường 460px nổ 3 vệt chém (106 ST) & kết liễu <5% (-30% CD R)',
        qName: 'Phản Đòn (Iaido)', qColor: '#f59e0b', qCd: 9, qCost: '0 TL',
        ultName: 'Nhất Kiếm Đoạn Không', ultColor: '#e11d48', ultCd: 17, ultCost: '0 TL',
      },
    ],
    skills: [
      { slot: 'Q', name: 'Bom Khói', cost: '0 TL', cd: 10, color: '#0284c7' },
      { slot: 'R', name: 'Bước Nhảy Bóng Đêm', cost: '0 TL', cd: 15, color: '#7c3aed' },
      { slot: 'P', name: 'Nhảy Đôi • Đâm Lén +25%', cost: '15 TL', cd: 0, color: '#0891b2', passive: true },
    ],
  },
  summoner: {
    name: '🌀 TRIỆU HỒI SƯ',
    short: 'Triệu Hồi Sư',
    icon: '🌀',
    accentColor: '#c084fc',
    maxHp: 210,
    resType: 'mana',
    maxRes: 180,
    resLabel: 'MANA',
    resColor: '#c084fc',
    cdQ: 13,
    cdR: 19,
    ultRange: 500,
    summary: '210 HP • 180 MP • Đánh thường nhanh (0.5s) gắn Ấn Chỉ Huy 3s (mọi đệ tử bay xuyên địa hình tới tấn công!) • Gần đệ (300px) -12% ST • Đá Golem | Sách Xương (R Đạn Linh Hồn 500px ST tăng dần, địch chết hồi sinh làm BOT đồng minh 5s!) | Trượng (Q Đàn Bồ Câu/Quạ xuyên tường, R Rồng 3 nguyên tố Lửa–Băng–Sét).',
    weapons: [
      {
        id: 'runestone', name: 'Đá Cổ Ngữ (Golem)', label: '1. Đá Golem',
        hint: '5 MP (0.5s): Mảnh Đá nhanh + Ấn Chỉ Huy 3s • Q: Thạch Golem chắn đạn (Q2 +40 Giáp) • R: Đại Golem dậm sóng Hất Tung 1s',
        qName: 'Triệu Hồi Golem', qColor: '#0284c7', qCd: 13, qCost: '40 MP',
        ultName: 'Cự Nhân Nộ Địa', ultColor: '#ea580c', ultCd: 19, ultCost: '55 MP',
      },
      {
        id: 'necronomicon', name: 'Sách Undeath (Xương)', label: '2. Sách Xương',
        hint: '5 MP (0.5s): Tia Tử Khí + Ấn 3s • Q: Song Cốt Binh • R: Đạn Linh Hồn khóa 500px ST tăng dần, địch chết trỗi dậy làm BOT đồng minh 5s!',
        qName: 'Song Cốt Binh', qColor: '#7c3aed', qCd: 11, qCost: '35 MP',
        ultName: 'Hồn Ấn Tử Linh', ultColor: '#be123c', ultCd: 18, ultCost: '55 MP',
      },
      {
        id: 'beast_staff', name: 'Trượng Linh Thú', label: '3. Trượng Thú',
        hint: '5 MP (0.5s): Trảo Quang + Ấn 3s • Q: Đàn Bồ Câu (Xanh) / Đàn Quạ (Đỏ) xuyên tường • R: Rồng lao từ trời xuống đánh địch gần nhất/có ấn (Thiên Thạch xuyên tường → Hơi Băng tăng dần & Đóng băng → Bay lên trời thả Mây Sét nửa tầm)',
        qName: 'Đàn Bồ Câu / Quạ', qColor: '#0d9488', qCd: 10, qCost: '30 MP',
        ultName: 'Cự Long Huyền Ảo', ultColor: '#d97706', ultCd: 20, ultCost: '55 MP',
      },
    ],
    skills: [
      { slot: 'Q', name: 'Triệu Hồi Golem', cost: '40 MP', cd: 13, color: '#0284c7' },
      { slot: 'R', name: 'Cự Nhân Nộ Địa', cost: '55 MP', cd: 19, color: '#ea580c' },
      { slot: 'P', name: 'Ấn 3s (Đệ Bay) • -12% ST', cost: 'Nội tại', cd: 0, color: '#a855f7', passive: true },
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
  if (cls === 'assassin') {
    const w = CLASSES.assassin.weapons[weaponIdx] || CLASSES.assassin.weapons[0];
    if (slot === 'Q') return { name: w.qName, color: w.qColor, cd: w.qCd, cost: w.qCost, passive: false, id: w.id };
    if (slot === 'R') return { name: w.ultName, color: w.ultColor, cd: w.ultCd, cost: w.ultCost, passive: false, id: w.id };
  }
  if (cls === 'summoner') {
    const w = CLASSES.summoner.weapons[weaponIdx] || CLASSES.summoner.weapons[0];
    if (slot === 'Q') return { name: w.qName, color: w.qColor, cd: w.qCd, cost: w.qCost, passive: false, id: w.id };
    if (slot === 'R') return { name: w.ultName, color: w.ultColor, cd: w.ultCd, cost: w.ultCost, passive: false, id: w.id };
  }
  const sk = CLASSES[cls].skills.find(s => s.slot === slot);
  return { name: sk?.name || '', color: sk?.color || '#0284c7', cd: sk?.cd, cost: sk?.cost, passive: !!sk?.passive, id: cls };
}
