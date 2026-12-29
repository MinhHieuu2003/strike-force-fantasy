// v8 Core Game Constants & Balanced 4-Class Definitions (4050 x 1350 Painted SFH Maps!)

export const WORLD_W = 4050;
export const WORLD_H = 1350;
export const GROUND_Y = 1285; // Fallback; each map defines its own exact 1:1 groundY!
export const INK = '#111520';
export const WIN_KILLS = 25;

// Hero dimensions in world units. Sprites are anchored at the feet.
export const profile = Object.freeze({
  scale: 1.25, zoom: 1.32, walk: 355, assassin: 380, climb: 375,
  reach: 1.15, pet: 1.15, height: 80, crouch: 54,
});
export const HERO_STAND_H = profile.height;
export const HERO_CROUCH_H = profile.crouch;
export const HERO_HALF_W = 18;
export const HERO_SHOULDER_STAND = 42 * profile.scale;
export const HERO_SHOULDER_CROUCH = 28 * HERO_CROUCH_H / 46;
export const HERO_HEAD_STAND = 54 * profile.scale;
export const HERO_HEAD_CROUCH = 38 * HERO_CROUCH_H / 46;
export const HERO_HEAD_R = 13.5 * profile.scale;

export const SPAWN_PREP_TIME = 5.0;
export const PICKUP_HEAL_AMOUNT = 50;
export const GRAVITY = 1380;
export const JUMP_VEL = -814; // ~240 world units at peak height.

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
    summary: '400 HP · 100 thể lực. Kiếm lướt chém và giảm hồi chiêu. Thương hút máu, giữ R để phóng xa. Búa đánh lan, có 25% cơ hội làm choáng 1s.',
    weapons: [
      {
        id: 'sword', name: 'Kiếm & Khiên', label: '1. Kiếm & Khiên',
        hint: 'Chém 38 sát thương. Có thể rút ngắn hồi chiêu. Q lướt đâm, R xoay kiếm.',
        qName: 'Đột kích kiếm', qColor: '#0284c7',
        qDescription: 'Lướt tới, gây 56 sát thương và đẩy lùi địch trên đường đi.',
        ultName: 'Bão kiếm xoay', ultColor: '#0ea5e9',
        ultDescription: 'Xoay 3s, gây 18–56 sát thương/nhịp. Giảm 50% sát thương nhận vào.',
        passiveName: 'Kiếm pháp', passiveDescription: 'Đánh trúng có 25% cơ hội giảm 2,5s hồi chiêu Q và 4s hồi chiêu R.',
      },
      {
        id: 'spear', name: 'Thương & Khiên', label: '2. Thương & Khiên',
        hint: 'Đâm xa gây 31 sát thương, có thể hút máu. Q tăng tốc, giữ R để phóng thương.',
        qName: 'Cường hóa thương', qColor: '#f59e0b',
        qDescription: 'Chạy nhanh hơn 38% trong tối đa 2s. Đòn đâm kế tiếp thêm 42 sát thương.',
        ultName: 'Thần thương', ultColor: '#e11d48',
        ultDescription: 'Giữ R rồi thả, gây 68–110 sát thương. Kết liễu địch còn dưới 10% HP.',
        passiveName: 'Hút máu', passiveDescription: 'Khi đâm trúng, có 25% cơ hội hồi 60% sát thương đã gây (ít nhất 15 HP).',
      },
      {
        id: 'hammer', name: 'Búa & Khiên', label: '3. Búa & Khiên',
        hint: 'Đánh lan 56 sát thương, có thể gây choáng. Q ném búa, R lao tới hất tung.',
        qName: 'Ném búa', qColor: '#d97706',
        qDescription: 'Gây 48 sát thương, làm chậm 2,6s. Nhặt búa giảm nửa thời gian chờ Q.',
        ultName: 'Xung phong xuyên phá', ultColor: '#b45309',
        ultDescription: 'Lao tới, gây 68 sát thương diện rộng. Hất tung và làm choáng 1s.',
        passiveName: 'Búa chấn động', passiveDescription: 'Đánh lan gây 56 sát thương. 25% cơ hội làm choáng 1s.',
      },
    ],
    skills: [
      { slot: 'Q', cost: '0 TL', cd: 10, color: '#0284c7' },
      { slot: 'R', cost: '0 TL', cd: 16, color: '#0ea5e9' },
      { slot: 'P', cd: 0, color: '#d97706', passive: true },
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
    summary: '200 HP · 200 MP. Q dịch chuyển và để lại bóng nổ. R gọi mưa lửa, bão tuyết hoặc sét lan. Hạ địch hồi 30 MP và giảm 25% thời gian hồi chiêu còn lại.',
    weapons: [
      {
        id: 'staff_fire', name: 'Trượng Lửa', label: '1. Trượng Lửa',
        hint: '5 MP mỗi đòn. Nổ lan gây 32 sát thương, 25% cơ hội thiêu đốt.',
        ultName: 'Mưa thiên thạch', ultColor: '#ea580c',
        ultDescription: '8 viên đá, mỗi viên gây 42–44 sát thương và thiêu đốt địch trong 3,2s.',
      },
      {
        id: 'staff_ice', name: 'Trượng Băng', label: '2. Trượng Băng',
        hint: '5 MP mỗi đòn. Gây 24 sát thương và làm chậm, 25% cơ hội đóng băng.',
        ultName: 'Bão tuyết', ultColor: '#0284c7',
        ultDescription: 'Làm chậm, gây 7–22 sát thương/nhịp. Mỗi nhịp có 25% cơ hội đóng băng 1s.',
      },
      {
        id: 'staff_lightning', name: 'Trượng Sét', label: '3. Trượng Sét',
        hint: '5 MP mỗi đòn. Gây 30 sát thương lên địch đầu tiên, giảm dần khi lan.',
        ultName: 'Sấm sét', ultColor: '#7c3aed',
        ultDescription: '5 tia xuyên khiên, 64 sát thương/tia. Địch ở gần chịu 34 sát thương lan.',
      },
    ],
    skills: [
      { slot: 'Q', name: 'Dịch chuyển', cost: '25 MP', cd: 6, color: '#6366f1',
        description: 'Dịch chuyển xuyên tường. Bóng nổ sau 1s, gây 30 sát thương và đẩy lùi.' },
      { slot: 'R', cost: '50 MP', cd: 18, color: '#ea580c' },
      { slot: 'P', name: 'Hồi năng lượng', cd: 0, color: '#8b5cf6', passive: true,
        description: 'Hạ địch hồi 30 MP và giảm 25% thời gian hồi còn lại của Q và R.' },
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
    summary: '150 HP · 100 thể lực. Giữ S và đứng yên 1s để ẩn thân, bắn xa hơn. Q lộn né. R bắn 3 mũi tên xuyên tường và phá ẩn thân.',
    weapons: [
      { id: 'longbow',  name: 'Cung Dài',  label: '1. Cung Dài (1/1s)', hint: 'Giữ để kéo cung, tốn 2–10 thể lực. Gây tối đa 78 sát thương trước chí mạng.' },
      { id: 'crossbow', name: 'Nỏ',        label: '2. Nỏ (4/3s)',       hint: '5 thể lực mỗi phát. Gây 48 sát thương, xuyên khiên và giảm hồi máu.' },
      { id: 'shortbow', name: 'Cung Ngắn', label: '3. Cung Ngắn (8/3s)', hint: '5 thể lực mỗi phát. Bắn nhanh khi di chuyển, gây 24 sát thương mỗi tên.' },
    ],
    skills: [
      { slot: 'Q', name: 'Lộn né', cost: '0 TL', cd: 5, color: '#0d9488',
        description: 'Lộn về phía trước và né mọi đòn đánh trong 0,34s.' },
      { slot: 'R', name: 'Xạ tiễn', cost: '0 TL', cd: 10, color: '#e11d48',
        description: '3 tên xuyên tường và khiên. Mỗi tên gây 38 sát thương và phá ẩn thân.' },
      { slot: 'P', name: 'Ẩn thân', cd: 6, color: '#0891b2', passive: true,
        description: 'Giữ S và đứng yên 1s để vô hình. Tên thường bay nhanh và xa hơn.' },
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
    summary: '250 HP · 100 MP. Q tạo vùng hồi máu và làm chậm địch. R hồi 95 HP hoặc hồi sinh đồng đội. Mỗi lần hạ địch tăng 20 HP tối đa đến hết trận.',
    weapons: [
      { id: 'tome_light', name: 'Tia Sáng',   label: '1. Tia Sáng',  hint: '5 MP mỗi đòn. Gây 26 sát thương và hồi 24 HP cho đồng đội có tỉ lệ HP thấp nhất.' },
      { id: 'tome_wave',  name: 'Sóng Âm',    label: '2. Sóng Âm',   hint: '5 MP mỗi đòn. Gây 20 sát thương, đẩy lùi địch và hồi máu cho phe ta.' },
      { id: 'tome_orb',   name: 'Ném Thuốc',  label: '3. Ném Thuốc', hint: '5 MP mỗi đòn. Bình thuốc nổ lan, hồi máu phe ta và đầu độc địch.' },
    ],
    skills: [
      { slot: 'Q', name: 'Vùng đất thần thánh', cost: '25 MP', cd: 11, color: '#059669',
        description: 'Vùng làm chậm tồn tại 6s. Mỗi nhịp hồi 15 HP cho phe ta, gây 11 sát thương.' },
      { slot: 'R', name: 'Ước nguyện', cost: '25% HP tối đa', cd: 16, color: '#ca8a04',
        description: 'Hồi 95 HP cho đồng đội còn sống hoặc hồi sinh họ với 25% HP tối đa.' },
      { slot: 'P', name: 'Sinh lực', cd: 0, color: '#10b981', passive: true,
        description: 'Hạ địch hồi 20 HP và tăng 20 HP tối đa. Hiệu ứng cộng dồn đến hết trận.' },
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
    summary: '180 HP · 100 thể lực. Có thể nhảy đôi. Đánh sau lưng tăng 25% sát thương. Q tạo khói hoặc phản đòn. Dùng R kết liễu địch dưới 5% HP để giảm 30% hồi R.',
    weapons: [
      {
        id: 'daggers', name: 'Song Dao Găm', label: '1. Song Dao Găm',
        hint: 'Đâm hai lần, gây 20 rồi 22 sát thương. Q tạo khói, R áp sát từ phía sau.',
        qColor: '#0284c7', qCd: 10, qCost: '0 TL',
        ultName: 'Bước nhảy bóng đêm', ultColor: '#7c3aed', ultCd: 15, ultCost: '0 TL',
        ultDescription: 'Áp sát từ sau, chí mạng 102 sát thương. Kết liễu dưới 5% HP, giảm 30% hồi R.',
      },
      {
        id: 'shuriken', name: 'Phi Tiêu', label: '2. Phi Tiêu',
        hint: 'Ném xa gây 22 sát thương. Q tạo khói, R phóng 10 tiêu truy đuổi địch yếu.',
        qColor: '#0284c7', qCd: 10, qCost: '0 TL',
        ultName: 'Vũ bão phi tiêu', ultColor: '#0ea5e9', ultCd: 16, ultCost: '0 TL',
        ultDescription: 'Phóng 10 phi tiêu. Mỗi tiêu gây 14 sát thương lúc đi, 9 lúc quay lại.',
      },
      {
        id: 'katana', name: 'Katana', label: '3. Katana',
        hint: 'Chém 34 sát thương, nhát thứ ba phóng kiếm khí. Q phản đòn, R lướt xuyên tường.',
        qName: 'Phản đòn', qColor: '#f59e0b', qCd: 9, qCost: '0 TL',
        qDescription: 'Đỡ đòn trong 0,85s, phản 56 sát thương ở gần hoặc 46 ở xa, làm choáng 0,8s.',
        ultName: 'Nhất kiếm đoạn không', ultColor: '#e11d48', ultCd: 17, ultCost: '0 TL',
        ultDescription: 'Lướt xuyên tường gây 34 sát thương. Vết chém nổ sau 0,45s, gây thêm 72.',
      },
    ],
    skills: [
      { slot: 'Q', name: 'Bom khói', cost: '0 TL', cd: 10, color: '#0284c7',
        description: 'Ẩn trong khói 3s, hồi 25 thể lực. Địch trong khói bị mờ mắt, chậm 25%.' },
      { slot: 'R', cost: '0 TL', cd: 15, color: '#7c3aed' },
      { slot: 'P', name: 'Nhảy đôi và đánh lén', cost: '15 TL', cd: 0, color: '#0891b2', passive: true,
        description: 'Nhảy thêm một lần trên không. Đánh sau lưng tăng 25% sát thương.' },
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
    summary: '210 HP · 180 MP. Gọi Golem, lính xương hoặc rồng. Đòn thường đánh dấu địch trong 3s để đệ tử tập trung tấn công. Gần đệ tử, bạn chịu ít hơn 12% sát thương.',
    weapons: [
      {
        id: 'runestone', name: 'Đá Cổ Ngữ (Golem)', label: '1. Đá Golem',
        hint: 'Bắn đá gây 20 sát thương. Q gọi Golem, nhấn lại để tạo giáp. R hất tung địch.',
        qName: 'Triệu hồi Golem', qColor: '#0284c7', qCd: 13, qCost: '40 MP',
        qDescription: 'Gọi Golem gây 18 sát thương. Mỗi cú đấm gây 24. Nhấn Q lại để tạo giáp.',
        ultName: 'Cự nhân nộ địa', ultColor: '#ea580c', ultCd: 19, ultCost: '55 MP',
        ultDescription: 'Golem dậm đất gây 60 sát thương. Hất tung và làm choáng 1s.',
      },
      {
        id: 'necronomicon', name: 'Sách Undeath (Xương)', label: '2. Sách Xương',
        hint: 'Gây 22 sát thương, hồi 3 HP khi trúng. Q gọi lính xương, R nguyền rủa địch.',
        qName: 'Song cốt binh', qColor: '#7c3aed', qCd: 11, qCost: '35 MP',
        qDescription: 'Gọi hai lính xương trong 14s. Kiếm gây 18, tên gây 15 sát thương.',
        ultName: 'Hồn ấn tử linh', ultColor: '#be123c', ultCd: 18, ultCost: '55 MP',
        ultDescription: 'Gây 8–24 sát thương/nhịp. Địch chết khi bị nguyền sẽ theo phe ta 5s.',
      },
      {
        id: 'beast_staff', name: 'Trượng Linh Thú', label: '3. Trượng Thú',
        hint: 'Đánh xa gây 21 sát thương. Q gọi đàn chim làm chậm địch, R gọi rồng.',
        qName: 'Đàn chim', qColor: '#0d9488', qCd: 10, qCost: '30 MP',
        qDescription: 'Xuyên tường, gây 48 sát thương. Làm chậm 2,2s và đánh dấu địch 3s.',
        ultName: 'Cự long huyền ảo', ultColor: '#d97706', ultCd: 20, ultCost: '55 MP',
        ultDescription: 'Gọi rồng phun lửa, băng và sét. Lửa gây 40 sát thương, sét gây 48.',
      },
    ],
    skills: [
      { slot: 'Q', cost: '40 MP', cd: 13, color: '#0284c7' },
      { slot: 'R', cost: '55 MP', cd: 19, color: '#ea580c' },
      { slot: 'P', name: 'Cộng sinh', cd: 0, color: '#a855f7', passive: true,
        description: 'Đòn thường đánh dấu địch 3s. Gần đệ tử, bạn chịu ít hơn 12% sát thương.' },
    ],
  },
};

// Class defaults are shared by all weapons unless the selected weapon overrides them.
export function getDynamicSkillMeta(cls, weaponIdx, slot, team = 'blue') {
  const def = CLASSES[cls];
  const w = def.weapons[weaponIdx] || def.weapons[0];
  const base = def.skills.find(skill => skill.slot === slot);
  const key = slot === 'Q' ? 'q' : slot === 'R' ? 'ult' : 'passive';
  const flock = w.id === 'beast_staff' && slot === 'Q';
  return {
    ...base, id: w.id,
    name: flock ? (team === 'blue' ? 'Đàn bồ câu' : 'Đàn quạ') : w[key + 'Name'] ?? base.name,
    description: w[key + 'Description'] ?? base.description,
    color: w[key + 'Color'] ?? base.color,
    cost: w[key + 'Cost'] ?? base.cost,
    cd: w[key + 'Cd'] ?? base.cd,
  };
}
