// Client UI Screens, Lobby, Practice Sandbox, 5s Spawn Loadout Picker, Dynamic HUD, Fullscreen & Tab KDA

import { CLASS_LIST, CLASSES, getDynamicSkillMeta } from './constants.js';
import { MAP_LIST, getMap } from './maps.js';
import { audio } from './audio.js';
import { perf, setTextIfChanged, setWidthPctIfChanged, setClassIfChanged } from './perf.js';
import { state, isRoomHost, resetMatchWorld } from './state.js';
import { sendWS } from './net.js';
import { isPracticeInfiniteRes } from './combat.js';

let resizeCanvasRef = null;

export function setResizeCallback(fn) {
  resizeCanvasRef = fn;
}

export function getPlayerName() {
  const v = document.getElementById('inputPlayerName').value.trim();
  return v || 'Chiến Binh';
}

export function showNotice(msg) {
  const box = document.getElementById('globalNotice');
  document.getElementById('globalNoticeText').textContent = msg;
  box.classList.remove('hidden');
}

export function showScreen(target) {
  state.screen = target;
  document.getElementById('screenHome').classList.toggle('hidden', target !== 'home');
  document.getElementById('screenLobby').classList.toggle('hidden', target !== 'lobby');
  document.getElementById('screenGame').classList.toggle('hidden', target !== 'game');
  document.getElementById('clientHeader').classList.toggle('hidden', target === 'game');
  document.getElementById('btnBackHomeTop').classList.toggle('hidden', target === 'home');
  document.body.classList.toggle('in-game', target === 'game');

  if (target === 'game') {
    audio.startBgm();
    if (resizeCanvasRef) setTimeout(resizeCanvasRef, 20);
  } else {
    audio.stopBgm();
    state.tabHeld = false;
    document.getElementById('kdaModal').classList.add('hidden');
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }
}

export function updateScoreAndClock() {
  setTextIfChanged(document.getElementById('scoreBlue'), String(state.scoreBlue));
  setTextIfChanged(document.getElementById('scoreRed'), String(state.scoreRed));
  const sec = Math.max(0, Math.ceil(state.matchTimeLeft));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  setTextIfChanged(document.getElementById('matchClock'), `${mm}:${ss}`);
}

export function renderKillfeed() {
  document.getElementById('killfeed').innerHTML = state.killfeedItems.map(k =>
    `<div class="px-2 py-0.5 rounded-md bg-slate-950/85 border ${k.blue ? 'border-sky-400/50 text-sky-200' : 'border-rose-400/50 text-rose-200'} text-[10px] font-semibold backdrop-blur-sm">${k.text}</div>`
  ).join('');
}

export function renderKdaOverlay() {
  const modal = document.getElementById('kdaModal');
  modal.classList.toggle('hidden', !state.tabHeld || state.screen !== 'game');
  if (!state.tabHeld || state.screen !== 'game') return;

  const map = getMap(state.activeMapId);
  document.getElementById('kdaMapLabel').textContent = `Map: ${map.name}`;
  document.getElementById('kdaBlueScore').textContent = state.scoreBlue;
  document.getElementById('kdaRedScore').textContent = state.scoreRed;

  const renderRows = (team) => {
    const list = state.heroes
      .filter(h => h.team === team && !h.isUndeadClone)
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    return list.map(h => {
      const def = CLASSES[h.cls];
      const isMe = h === state.myHero;
      const statusDot = h.downed ? '💀' : (h.spawnPrepTimer > 0 ? '🛡️' : '🟢');
      return `
        <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/80 border ${isMe ? 'border-amber-400/70' : 'border-white/10'}">
          <div class="flex items-center gap-1.5 min-w-0">
            <span>${statusDot}</span>
            <span title="${def.short}">${def.icon}</span>
            <span class="font-bold truncate ${isMe ? 'text-amber-300' : 'text-slate-100'}">${h.name}</span>
          </div>
          <div class="font-mono font-bold shrink-0 text-[11px] flex items-center gap-2">
            <span class="text-emerald-400">${h.kills}K</span>
            <span class="text-rose-400">${h.deaths}D</span>
            <span class="text-sky-300">${h.assists}A</span>
          </div>
        </div>`;
    }).join('');
  };

  document.getElementById('kdaBlueTable').innerHTML = renderRows('blue');
  document.getElementById('kdaRedTable').innerHTML = renderRows('red');
}

export function showMatchOverBanner(winnerTeam) {
  const title = winnerTeam === 'blue'
    ? '🏆 ĐỘI XANH CHIẾN THẮNG!'
    : (winnerTeam === 'red' ? '🏆 ĐỘI ĐỎ CHIẾN THẮNG!' : '🤝 TRẬN ĐẤU HÒA!');
  document.getElementById('bannerTitle').textContent = title;
  document.getElementById('bannerSub').textContent = `Tỉ số chung cuộc: Xanh ${state.scoreBlue} — ${state.scoreRed} Đỏ`;

  const rows = state.heroes
    .filter(h => !h.isUndeadClone)
    .sort((a, b) => b.kills - a.kills || b.assists - a.assists)
    .map(h => {
      const def = CLASSES[h.cls];
      return `
        <div class="flex items-center justify-between px-2 py-1 rounded bg-slate-900/70">
          <span class="font-bold ${h.team === 'blue' ? 'text-sky-300' : 'text-rose-300'}">${def.icon} ${h.name}</span>
          <span class="font-mono text-slate-200">${h.kills} / ${h.deaths} / ${h.assists}</span>
        </div>`;
    }).join('');
  document.getElementById('bannerKdaSummary').innerHTML = rows;
  document.getElementById('centerBanner').classList.remove('hidden');
}

export function requestWeaponSelect(idx) {
  const h = state.myHero;
  if (!h || h.downed) return;
  const maxW = CLASSES[h.cls].weapons.length;
  if (idx < 0 || idx >= maxW) return;

  if (h.weaponLocked && state.playMode === '3v3') return;

  h.weaponIdx = idx;
  h.chargingBow = false; h.bowCharge = 0; h.bowStaminaSpent = 0;
  h.spearUltAiming = false; h.spearUltCharge = 0; h.swordSpinTimer = 0; h.swordDashTimer = 0; h.qEmpowerTimer = 0; h.hammerAway = false;
  h.katanaCounterTimer = 0; h.katanaUltWindup = 0; h.daggerHit2Timer = 0; h.katanaCombo = 0;
  if (state.onlineConnected && !isRoomHost()) {
    state.desiredWeaponIdx = idx;
  }
  audio.play('ui_click');
  rebuildGameHUD();
}

export function rebuildGameHUD() {
  const h = state.myHero;
  if (!h) return;
  const def = CLASSES[h.cls];
  document.getElementById('hudClassName').textContent = def.name;
  document.getElementById('hudResName').textContent = def.resLabel;
  document.getElementById('hudResBar').style.backgroundColor = def.resColor;

  const wb = document.getElementById('weaponButtons');
  wb.innerHTML = '';
  const locked = h.weaponLocked && state.playMode === '3v3';
  def.weapons.forEach((w, idx) => {
    const active = h.weaponIdx === idx;
    const b = document.createElement('button');
    b.className = `text-[11px] font-bold px-2.5 py-1 rounded-lg border transition backdrop-blur-sm ${
      active ? 'pill-active' : (locked ? 'pill-locked' : 'pill-idle cursor-pointer')
    }`;
    b.textContent = `${locked && !active ? '🔒 ' : ''}${w.label}`;
    b.title = locked ? 'Chỉ đổi vũ khí trong 5s hồi sinh tại cứ điểm' : w.hint;
    b.onclick = () => requestWeaponSelect(idx);
    wb.appendChild(b);
  });

  const prepCards = document.getElementById('spawnWeaponCards');
  prepCards.innerHTML = '';
  def.weapons.forEach((w, idx) => {
    const active = h.weaponIdx === idx;
    const card = document.createElement('button');
    card.className = `text-left p-2.5 rounded-xl border transition cursor-pointer ${active ? 'pill-active' : 'pill-idle'}`;
    card.innerHTML = `
      <div class="text-xs font-black">${w.label}</div>
      <div class="text-[10px] opacity-85 mt-0.5 leading-snug">${w.hint}</div>
    `;
    card.onclick = () => requestWeaponSelect(idx);
    prepCards.appendChild(card);
  });

  // Dynamic Q & R Skill Names, Costs, CDs, Colors & Passives across all 6 Classes!
  const sh = document.getElementById('skillHudBar');
  sh.innerHTML = '';
  def.skills.forEach(sk => {
    const dyn = getDynamicSkillMeta(h.cls, h.weaponIdx, sk.slot);
    let displayName = dyn.name || sk.name;
    if (h.cls === 'summoner' && sk.slot === 'Q' && dyn.id === 'beast_staff') {
      displayName = h.team === 'blue' ? 'Đàn Bồ Câu' : 'Đàn Quạ';
    }
    const displayColor = dyn.color || sk.color;
    const displayCd = dyn.cd ?? sk.cd;
    const displayCost = dyn.cost ?? sk.cost;
    const isPassive = !!(sk.passive || dyn.passive);
    const subCost = isPassive ? `${displayCost}` : `${displayCost} • CD ${displayCd}s`;
    const btn = document.createElement('button');
    btn.className = `relative overflow-hidden text-left px-3 py-1.5 rounded-xl bg-slate-950/90 text-white border border-white/20 shadow-lg min-w-[152px] ${isPassive ? 'cursor-default' : 'cursor-pointer hover:brightness-110 active:scale-95'} transition backdrop-blur-sm`;
    btn.innerHTML = `
      <div id="skillCdFill_${sk.slot}" class="cd-bar pointer-events-none absolute inset-y-0 left-0 bg-white/15" style="width:0%"></div>
      <div class="relative flex items-center justify-between gap-2 text-[10px] font-bold">
        <span class="px-1.5 py-0.2 rounded" style="background:${displayColor}">${isPassive ? 'NỘI TẠI' : sk.slot}</span>
        <span id="skillCdText_${sk.slot}" class="font-mono text-emerald-300">${isPassive ? 'LUÔN BẬT' : 'SẴN SÀNG'}</span>
      </div>
      <div class="relative text-xs font-black mt-0.5 truncate">${displayName}</div>
      <div class="relative text-[10px] text-slate-300">${subCost}</div>
    `;
    if (!isPassive) {
      if (h.cls === 'vanguard' && dyn.id === 'spear' && sk.slot === 'R') {
        btn.onmousedown = () => { state.keys['KeyR'] = true; state.pendingActions.r = true; };
        const releaseR = () => {
          if (state.keys['KeyR']) {
            state.keys['KeyR'] = false;
            state.pendingActions.rRelease = true;
          }
        };
        btn.onmouseup = releaseR;
        btn.onmouseleave = releaseR;
      } else {
        btn.onclick = () => {
          if (sk.slot === 'Q') state.pendingActions.q = true;
          else if (sk.slot === 'R') state.pendingActions.r = true;
        };
      }
    }
    sh.appendChild(btn);
  });

  document.querySelectorAll('.prac-class-btn').forEach(b => {
    const act = b.dataset.pracClass === h.cls;
    b.classList.toggle('pill-active', act);
    b.classList.toggle('pill-idle', !act);
  });
}

export function updatePlayerHUD() {
  const h = state.myHero;
  if (!h) return;
  const def = CLASSES[h.cls];

  setWidthPctIfChanged(document.getElementById('hudHpBar'), `${Math.round((h.hp / h.maxHp) * 1000) / 10}%`);
  setTextIfChanged(document.getElementById('hudHpNum'), `${Math.ceil(h.hp)}/${h.maxHp}`);
  setWidthPctIfChanged(document.getElementById('hudResBar'), `${Math.round((h.res / h.maxRes) * 1000) / 10}%`);
  setTextIfChanged(document.getElementById('hudResNum'), `${Math.floor(h.res)}/${h.maxRes}`);

  const isStill = Math.abs(h.vx) < 18 && h.onGround;
  const rate = isPracticeInfiniteRes(h)
    ? '∞ Vô hạn'
    : (def.resType === 'stamina'
      ? (h.cls === 'assassin'
        ? ((isStill || h.crouching || h.killBoostTimer > 0) ? '+6.3 TL/s' : '+2.5 TL/s')
        : ((isStill || h.crouching || h.killBoostTimer > 0) ? '+5 TL/s' : '+2 TL/s'))
      : (h.cls === 'summoner' ? '+7.5 MP/s' : (h.cls === 'mage' ? '+6.5 MP/s' : '+7 MP/s')));
  setTextIfChanged(document.getElementById('hudRegenText').firstElementChild, `Hồi: ${rate}`);

  const ammoEl = document.getElementById('hudAmmoText');
  let ammoTxt = '';
  if (h.cls === 'archer') {
    const wId = def.weapons[h.weaponIdx].id;
    if (wId === 'longbow') ammoTxt = h.longReload > 0 ? `Nạp Dài: ${h.longReload.toFixed(1)}s` : `Cung Dài: ${h.longAmmo}/1`;
    else if (wId === 'crossbow') ammoTxt = h.xbowReload > 0 ? `Nạp Nỏ: ${h.xbowReload.toFixed(1)}s` : `Nỏ: ${h.xbowAmmo}/4`;
    else ammoTxt = h.shortReload > 0 ? `Nạp Ngắn: ${h.shortReload.toFixed(1)}s` : `Cung Ngắn: ${h.shortAmmo}/8`;
  } else if (h.cls === 'vanguard' && h.blocking) {
    ammoTxt = '🛡️ ĐỠ (-60%)';
  } else if (h.cls === 'summoner') {
    const mySum = (state.summons || []).filter(s => s.ownerId === h.id && s.hp > 0).length;
    ammoTxt = h.attackCd > 0.05 ? `Ấn: ${h.attackCd.toFixed(1)}s • Đệ: ${mySum}` : `Đệ tử: ${mySum}`;
  } else {
    ammoTxt = `${h.kills}K/${h.deaths}D/${h.assists}A`;
  }
  setTextIfChanged(ammoEl, ammoTxt);

  const badges = [];
  if (h.spawnPrepTimer > 0) badges.push(`🛡️ ${h.spawnPrepTimer.toFixed(1)}s`);
  if (h.cls === 'cleric' && h.bonusMaxHp > 0) badges.push(`💚 +${h.bonusMaxHp} HP`);
  if (h.cls === 'summoner' && h.summonTetherActive) badges.push('🌀 -12% ST');
  if (h.inSmokeInvis) badges.push('🌫️ Vô hình');
  if (h.smokeBlinded) badges.push('☁️ Mờ mắt');
  if (h.katanaCounterTimer > 0) badges.push('⚔️ Phản đòn');
  if (h.qEmpowerTimer > 0) badges.push('⚡ +Tốc');
  if (h.swordSpinTimer > 0) badges.push(`🌀 ${h.swordSpinTimer.toFixed(1)}s`);
  if (h.freeze > 0) badges.push('🧊 Đóng băng');
  if (h.burn > 0) badges.push('🔥 Thiêu đốt');
  if (h.antiHeal > 0) badges.push('💔 -30%');
  if (h.stealthMode === 'invisible') badges.push('👻 Vô hình');
  else if (h.stealthMode === 'stealth') badges.push('🌫️ Tàng hình');
  setTextIfChanged(document.getElementById('hudExtraBadge'), badges.join(' '));

  const prepBox = document.getElementById('spawnPrepOverlay');
  const showPrep = state.playMode === '3v3' && h.spawnPrepTimer > 0 && !h.downed && !state.matchOver;
  prepBox.classList.toggle('hidden', !showPrep);
  if (showPrep) {
    setTextIfChanged(document.getElementById('spawnPrepClock'), `${h.spawnPrepTimer.toFixed(1)}s`);
  }

  def.skills.forEach(sk => {
    const dyn = getDynamicSkillMeta(h.cls, h.weaponIdx, sk.slot);
    const isPassive = !!(sk.passive || dyn.passive);
    const skCd = dyn.cd ?? sk.cd;
    const cdVal = sk.slot === 'Q' ? h.cdQ : (sk.slot === 'R' ? h.cdR : h.cdStealth);
    const fillEl = document.getElementById(`skillCdFill_${sk.slot}`);
    const textEl = document.getElementById(`skillCdText_${sk.slot}`);
    if (!fillEl || !textEl) return;

    if (sk.slot === 'Q' && h.cls === 'vanguard' && h.hammerAway && dyn.id === 'hammer') {
      setWidthPctIfChanged(fillEl, `${Math.round((h.cdQ / skCd) * 100)}%`);
      setTextIfChanged(textEl, '🔨 NHẶT (-50%)');
      setClassIfChanged(textEl, 'font-mono text-amber-300');
      return;
    }
    if (sk.slot === 'Q' && h.cls === 'vanguard' && h.qEmpowerTimer > 0) {
      setWidthPctIfChanged(fillEl, `${Math.round((h.qEmpowerTimer / 2.0) * 100)}%`);
      setTextIfChanged(textEl, `⚡ +TỐC ${h.qEmpowerTimer.toFixed(1)}s`);
      setClassIfChanged(textEl, 'font-mono text-amber-300');
      return;
    }
    if (sk.slot === 'Q' && h.cls === 'assassin' && h.katanaCounterTimer > 0) {
      setWidthPctIfChanged(fillEl, `${Math.round((h.katanaCounterTimer / 0.85) * 100)}%`);
      setTextIfChanged(textEl, `⚔️ THỦ ${h.katanaCounterTimer.toFixed(1)}s`);
      setClassIfChanged(textEl, 'font-mono text-amber-300');
      return;
    }
    if (sk.slot === 'Q' && h.cls === 'summoner') {
      const hasG = dyn.id === 'runestone' && (state.summons || []).some(s => s.ownerId === h.id && s.kind === 'golem' && s.hp > 0);
      if (hasG) {
        setWidthPctIfChanged(fillEl, h.summonRecastCd > 0 ? `${Math.round((h.summonRecastCd / 4.0) * 100)}%` : '0%');
        setTextIfChanged(textEl, h.summonRecastCd > 0 ? `Q2: ${h.summonRecastCd.toFixed(1)}s` : 'Q2: +40 GIÁP');
        setClassIfChanged(textEl, h.summonRecastCd > 0 ? 'font-mono text-amber-300' : 'font-mono text-cyan-300');
        return;
      }
    }
    if (sk.slot === 'R' && h.cls === 'vanguard' && h.swordSpinTimer > 0) {
      setWidthPctIfChanged(fillEl, `${Math.round((h.swordSpinTimer / 3.0) * 100)}%`);
      setTextIfChanged(textEl, `🌀 ${h.swordSpinTimer.toFixed(1)}s`);
      setClassIfChanged(textEl, 'font-mono text-sky-300');
      return;
    }
    if (sk.slot === 'R' && h.cls === 'vanguard' && h.spearUltAiming) {
      setWidthPctIfChanged(fillEl, `${Math.round(h.spearUltCharge * 100)}%`);
      setTextIfChanged(textEl, `GIỮ R: ${Math.round(h.spearUltCharge * 100)}%`);
      setClassIfChanged(textEl, 'font-mono text-rose-300');
      return;
    }

    if (cdVal > 0 && !isPassive) {
      setWidthPctIfChanged(fillEl, `${Math.round((cdVal / Math.max(1, skCd)) * 100)}%`);
      setTextIfChanged(textEl, `${cdVal.toFixed(1)}s`);
      setClassIfChanged(textEl, 'font-mono text-amber-300');
    } else {
      setWidthPctIfChanged(fillEl, '0%');
      if (isPassive) {
        if (h.cls === 'cleric') {
          setTextIfChanged(textEl, `+${h.bonusMaxHp || 0} HP`);
          setClassIfChanged(textEl, 'font-mono text-emerald-300');
        } else if (h.cls === 'mage') {
          setTextIfChanged(textEl, '+30MP/-25%CD');
          setClassIfChanged(textEl, 'font-mono text-purple-300');
        } else if (h.cls === 'assassin') {
          setTextIfChanged(textEl, h.airJumpsLeft > 0 ? 'NHẢY ĐÔI OK' : 'ĐÃ NHẢY');
          setClassIfChanged(textEl, 'font-mono text-sky-300');
        } else if (h.cls === 'summoner') {
          setTextIfChanged(textEl, h.summonTetherActive ? '-12% ST BẬT' : 'CHỜ ĐỆ TỬ');
          setClassIfChanged(textEl, h.summonTetherActive ? 'font-mono text-emerald-300' : 'font-mono text-purple-300');
        } else {
          const waitSec = CLASSES.archer.stealthWaitSec;
          const sTxt = h.stealthMode === 'invisible' ? 'VÔ HÌNH!'
            : (h.stealthMode === 'stealth' ? 'TÀNG HÌNH'
            : (h.crouchStillTimer > 0.05 ? `Ngồi ${Math.max(0, waitSec - h.crouchStillTimer).toFixed(1)}s` : `Giữ S ${waitSec}s`));
          setTextIfChanged(textEl, sTxt);
          setClassIfChanged(textEl, 'font-mono text-cyan-300');
        }
      } else {
        setTextIfChanged(textEl, 'SẴN SÀNG');
        setClassIfChanged(textEl, 'font-mono text-emerald-300');
      }
    }
  });

  if (state.tabHeld) renderKdaOverlay();
}

export function renderLobby() {
  const room = state.currentRoom;
  if (!room) return;
  const host = isRoomHost();
  const isPractice = room.mode === 'practice';
  document.getElementById('lobbyRoomTitle').textContent = isPractice ? '🎯 Mã Phòng Tập (Tự Do 2 Team)' : 'Mã Phòng 3v3';
  document.getElementById('lobbyRoomCode').textContent = room.code;
  document.getElementById('lobbyRoleBadge').textContent = host ? '👑 Chủ Phòng' : '🎮 Thành Viên';
  document.getElementById('btnFillBots').classList.toggle('hidden', !host);
  document.getElementById('btnAddBotBlue').classList.toggle('hidden', !host);
  document.getElementById('btnAddBotRed').classList.toggle('hidden', !host);
  const startBtn = document.getElementById('btnStartMatch');
  startBtn.classList.toggle('hidden', !host);
  startBtn.textContent = isPractice ? '🎯 VÀO PHÒNG TẬP' : '🚀 VÀO GAME';
  document.getElementById('lobbyDurationBlock').classList.toggle('hidden', isPractice);
  document.getElementById('lobbyWaitHint').textContent = host
    ? (isPractice ? 'Tự do chọn đội Xanh/Đỏ, thêm BOT tùy ý & bấm Vào Phòng Tập!' : 'Chọn Map, thời gian & bấm Vào Game!')
    : 'Đang chờ Chủ Phòng bắt đầu trận...';

  const blues = room.slots.filter(s => s.team === 'blue');
  const reds = room.slots.filter(s => s.team === 'red');
  document.getElementById('blueCount').textContent = blues.length;
  document.getElementById('redCount').textContent = reds.length;

  const renderTeamList = (arr, containerId) => {
    const el = document.getElementById(containerId);
    let html = '';
    for (let i = 0; i < 3; i++) {
      const s = arr[i];
      if (s) {
        const isMe = s.clientId === state.myClientId;
        const isH = s.clientId === room.hostId;
        const clsDef = CLASSES[s.cls] || CLASSES.vanguard;
        html += `
          <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/55 border ${isMe ? 'border-amber-400/70' : 'border-white/10'} text-xs">
            <span class="font-bold truncate">${isH ? '👑 ' : ''}${s.isBot ? '🤖 ' : ''}${s.name}${isMe ? ' (Bạn)' : ''}</span>
            <div class="flex items-center gap-1.5 shrink-0">
              <button ${s.isBot && host ? `data-cycle-bot="${s.slotId}"` : ''} class="px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-bold ${s.isBot && host ? 'cursor-pointer hover:bg-white/20' : ''}">
                ${clsDef.name}
              </button>
              ${s.isBot && host ? `<button data-rm-bot="${s.slotId}" class="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500 hover:text-white cursor-pointer font-bold">×</button>` : ''}
            </div>
          </div>`;
      } else {
        html += `<div class="px-3 py-2 rounded-xl border border-dashed border-slate-700 text-xs muted-txt italic">Trống — Chờ người chơi hoặc thêm BOT...</div>`;
      }
    }
    el.innerHTML = html;
    el.querySelectorAll('[data-rm-bot]').forEach(b => b.onclick = () => lobbyRemoveBot(b.dataset.rmBot));
    el.querySelectorAll('[data-cycle-bot]').forEach(b => b.onclick = () => lobbyCycleBot(b.dataset.cycleBot));
  };
  renderTeamList(blues, 'blueSlots');
  renderTeamList(reds, 'redSlots');

  const mapGrid = document.getElementById('lobbyMapGrid');
  mapGrid.innerHTML = MAP_LIST.map((m, idx) => {
    const act = m.id === room.mapId;
    const spanFull = (MAP_LIST.length % 2 === 1 && idx === MAP_LIST.length - 1) ? 'col-span-2' : '';
    return `
      <button data-map="${m.id}" ${host ? '' : 'disabled'}
        class="map-btn ${spanFull} text-left p-2 pt-9 rounded-xl border transition overflow-hidden ${host ? 'cursor-pointer hover:brightness-110' : 'cursor-default'} ${act ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-slate-700 hover:border-slate-500'}"
        style="background: linear-gradient(to top, rgba(2,6,23,0.92) 0%, rgba(2,6,23,0.22) 70%), url('${m.img}') center/cover">
        <div class="rounded-lg px-1.5 py-0.5">
          <div class="font-black text-xs text-white drop-shadow">${m.icon} ${m.name}</div>
          <div class="text-[10px] text-slate-200 truncate drop-shadow">${m.tag}</div>
        </div>
      </button>`;
  }).join('');
  mapGrid.querySelectorAll('.map-btn').forEach(b => {
    b.onclick = () => {
      if (!state.currentRoom || !isRoomHost()) return;
      if (state.onlineConnected) sendWS({ type: 'set_config', mapId: b.dataset.map });
      else { state.currentRoom.mapId = b.dataset.map; renderLobby(); }
    };
  });

  document.querySelectorAll('.dur-btn').forEach(b => {
    const act = Number(b.dataset.dur) === Number(room.durationMin);
    b.classList.toggle('pill-active', act); b.classList.toggle('pill-idle', !act);
    b.disabled = !host;
  });

  const mySlot = room.slots.find(s => s.clientId === state.myClientId);
  const myCls = mySlot ? mySlot.cls : 'vanguard';
  document.querySelectorAll('.lobby-class-btn').forEach(b => {
    const act = b.dataset.lobbyClass === myCls;
    b.classList.toggle('pill-active', act); b.classList.toggle('pill-idle', !act);
  });
  document.getElementById('lobbyClassSummary').textContent = CLASSES[myCls].summary;
}

function genLocalCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = ''; for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
function lobbyAddBot(team) {
  if (!state.currentRoom || !isRoomHost()) return;
  if (state.onlineConnected) { sendWS({ type: 'add_bot', team }); return; }
  if (state.currentRoom.slots.filter(s => s.team === team).length >= 3) return;
  const c = CLASS_LIST[Math.floor(Math.random() * CLASS_LIST.length)];
  const n = state.currentRoom.slots.filter(s => s.isBot).length + 1;
  state.currentRoom.slots.push({ slotId: `BOT_${Date.now()}_${n}`, team, isBot: true, clientId: null, name: `BOT ${team === 'blue' ? 'Xanh' : 'Đỏ'} #${n}`, cls: c });
  renderLobby();
}
function lobbyRemoveBot(slotId) {
  if (!state.currentRoom || !isRoomHost()) return;
  if (state.onlineConnected) { sendWS({ type: 'remove_bot', slotId }); return; }
  state.currentRoom.slots = state.currentRoom.slots.filter(s => !(s.isBot && s.slotId === slotId));
  renderLobby();
}
function lobbyCycleBot(slotId) {
  if (!state.currentRoom || !isRoomHost()) return;
  if (state.onlineConnected) { sendWS({ type: 'cycle_bot_class', slotId }); return; }
  const b = state.currentRoom.slots.find(s => s.isBot && s.slotId === slotId);
  if (b) b.cls = CLASS_LIST[(CLASS_LIST.indexOf(b.cls) + 1) % CLASS_LIST.length];
  renderLobby();
}
function lobbySwitchTeam(team) {
  if (!state.currentRoom) return;
  if (state.onlineConnected) { sendWS({ type: 'switch_team', team }); return; }
  if (state.currentRoom.slots.filter(s => s.team === team).length >= 3) return;
  const me = state.currentRoom.slots.find(s => s.clientId === state.myClientId);
  if (me) me.team = team;
  renderLobby();
}
function lobbySelectClass(cls) {
  if (!state.currentRoom) return;
  if (state.onlineConnected) { sendWS({ type: 'select_class', cls }); return; }
  const me = state.currentRoom.slots.find(s => s.clientId === state.myClientId);
  if (me) me.cls = cls;
  renderLobby();
}

export function begin3v3MatchFromRoom(room) {
  const mode = room.mode === 'practice' ? 'practice' : '3v3';
  resetMatchWorld(room.slots, mode, room.mapId, mode === 'practice' ? 99 : room.durationMin);
  document.getElementById('centerBanner').classList.add('hidden');
  if (mode === 'practice') {
    document.getElementById('pracMapSelect').value = room.mapId || 'village';
    document.getElementById('practiceToolbar').classList.toggle('hidden', !isRoomHost());
    document.getElementById('scoreboardBar').classList.add('hidden');
    syncPracticeButtons();
  } else {
    document.getElementById('practiceToolbar').classList.add('hidden');
    document.getElementById('scoreboardBar').classList.remove('hidden');
    updateScoreAndClock();
  }
  showScreen('game');
  rebuildGameHUD();
  renderKillfeed();
}

export function startPracticeMode(mapId = 'village') {
  if (state.currentRoom && state.currentRoom.mode === 'practice') {
    state.currentRoom.mapId = mapId;
    begin3v3MatchFromRoom(state.currentRoom);
    return;
  }
  const pName = getPlayerName();
  const slots = [
    { slotId: 'PRAC_ME', team: 'blue', isBot: false, clientId: state.myClientId, name: pName, cls: 'vanguard' },
  ];
  resetMatchWorld(slots, 'practice', mapId, 99);
  document.getElementById('pracMapSelect').value = mapId;
  document.getElementById('centerBanner').classList.add('hidden');
  document.getElementById('practiceToolbar').classList.remove('hidden');
  document.getElementById('scoreboardBar').classList.add('hidden');
  syncPracticeButtons();
  showScreen('game');
  rebuildGameHUD();
  renderKillfeed();
}

function syncPracticeButtons() {
  const setBtn = (id, on, labelOn, labelOff) => {
    const el = document.getElementById(id);
    el.textContent = on ? labelOn : labelOff;
    el.classList.toggle('pill-active', on); el.classList.toggle('pill-idle', !on);
  };
  setBtn('togGodMode', state.practiceOpts.godMode, '♾️ Bất Tử', '♾️ Bất Tử: TẮT');
  setBtn('togInfRes', state.practiceOpts.infRes, '⚡ Vô Hạn', '⚡ Vô Hạn: TẮT');
  setBtn('togNoCd', state.practiceOpts.noCd, '⏱️ 0 CD', '⏱️ 0 CD: TẮT');
  setBtn('togBotFight', state.practiceOpts.botFight, '🤖 Bot: BẬT', '🤖 Bot: TẮT');
}

function syncAudioButtonLabels() {
  const bgmOn = !audio.bgmMuted;
  const sfxOn = !audio.sfxMuted;
  document.getElementById('btnToggleBgm').textContent = bgmOn ? '🎵 Nhạc: BẬT' : '🔇 Nhạc: TẮT';
  document.getElementById('btnToggleSfx').textContent = sfxOn ? '🔊 SFX: BẬT' : '🔇 SFX: TẮT';
  document.getElementById('btnGameBgm').textContent = bgmOn ? '🎵' : '🔇';
  document.getElementById('btnGameSfx').textContent = sfxOn ? '🔊' : '🔇';
}

export function bindClientUI() {
  state.uiHooks.onScoreClock = updateScoreAndClock;
  state.uiHooks.onKillfeed = renderKillfeed;
  state.uiHooks.onMatchOver = showMatchOverBanner;
  state.uiHooks.onRebuildHud = rebuildGameHUD;
  state.uiHooks.onRoomUpdate = () => {
    if (state.currentRoom?.status === 'playing' && state.screen === 'game') return;
    showScreen('lobby');
    renderLobby();
  };
  state.uiHooks.onNotice = showNotice;
  state.uiHooks.onError = (msg) => {
    const errEl = document.getElementById('homeJoinErr');
    errEl.textContent = msg;
    errEl.classList.remove('hidden');
    showNotice(msg);
    setTimeout(() => errEl.classList.add('hidden'), 5000);
  };

  const nameInput = document.getElementById('inputPlayerName');
  try { nameInput.value = localStorage.getItem('sfh_player_name') || 'Chiến Binh'; } catch { nameInput.value = 'Chiến Binh'; }
  nameInput.addEventListener('input', () => { try { localStorage.setItem('sfh_player_name', nameInput.value.trim()); } catch {} });

  const urlRoom = new URLSearchParams(location.search).get('room');
  if (urlRoom) document.getElementById('inputJoinCode').value = urlRoom.toUpperCase();

  const toggleBgm = () => { audio.toggleBgm(); syncAudioButtonLabels(); };
  const toggleSfx = () => { audio.toggleSfx(); syncAudioButtonLabels(); };
  document.getElementById('btnToggleBgm').onclick = toggleBgm;
  document.getElementById('btnToggleSfx').onclick = toggleSfx;
  document.getElementById('btnGameBgm').onclick = toggleBgm;
  document.getElementById('btnGameSfx').onclick = toggleSfx;

  const syncPerfLabels = () => {
    setTextIfChanged(document.getElementById('btnTogglePerf'), perf.getLabel());
    setTextIfChanged(document.getElementById('btnGamePerf'), perf.getShortLabel());
  };
  const togglePerf = () => {
    audio.play('ui_click');
    perf.cycleMode(resizeCanvasRef);
    syncPerfLabels();
  };
  document.getElementById('btnTogglePerf').onclick = togglePerf;
  document.getElementById('btnGamePerf').onclick = togglePerf;
  syncPerfLabels();

  document.getElementById('btnFullscreen').onclick = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };
  document.addEventListener('fullscreenchange', () => {
    const btn = document.getElementById('btnFullscreen');
    if (btn) btn.textContent = document.fullscreenElement ? '🗗 Thu Nhỏ' : '⛶ Toàn MH';
    if (resizeCanvasRef) setTimeout(resizeCanvasRef, 40);
  });

  document.getElementById('btnCloseNotice').onclick = () => document.getElementById('globalNotice').classList.add('hidden');

  document.getElementById('btnCreateRoom').onclick = () => {
    audio.unlock(); audio.play('ui_click');
    const name = getPlayerName();
    if (state.onlineConnected) {
      sendWS({ type: 'create_room', name, cls: 'vanguard', mapId: 'village', mode: '3v3' });
    } else {
      state.myClientId = 'LOCAL_HOST';
      state.currentRoom = {
        code: genLocalCode(),
        mode: '3v3',
        hostId: state.myClientId,
        mapId: 'village',
        durationMin: 10,
        status: 'lobby',
        slots: [{ slotId: 'S_ME', team: 'blue', isBot: false, clientId: state.myClientId, name, cls: 'vanguard' }],
      };
      showScreen('lobby');
      renderLobby();
    }
  };

  document.getElementById('btnJoinRoom').onclick = () => {
    audio.unlock(); audio.play('ui_click');
    const code = document.getElementById('inputJoinCode').value.trim().toUpperCase();
    const errEl = document.getElementById('homeJoinErr');
    if (!code) { errEl.textContent = 'Vui lòng nhập Mã Phòng!'; errEl.classList.remove('hidden'); return; }
    if (state.onlineConnected) {
      sendWS({ type: 'join_room', name: getPlayerName(), code, cls: 'vanguard' });
    } else {
      errEl.textContent = 'Đang ở chế độ Offline — hãy mở trên Render để vào phòng khác máy/mạng!';
      errEl.classList.remove('hidden');
    }
  };

  document.getElementById('btnEnterPractice').onclick = () => {
    audio.unlock(); audio.play('ui_click');
    const name = getPlayerName();
    if (state.onlineConnected) {
      sendWS({ type: 'create_room', name, cls: 'vanguard', mapId: 'village', mode: 'practice' });
    } else {
      state.myClientId = 'LOCAL_HOST';
      state.currentRoom = {
        code: genLocalCode(),
        mode: 'practice',
        hostId: state.myClientId,
        mapId: 'village',
        durationMin: 99,
        status: 'lobby',
        slots: [{ slotId: 'S_ME', team: 'blue', isBot: false, clientId: state.myClientId, name, cls: 'vanguard' }],
      };
      showScreen('lobby');
      renderLobby();
    }
  };

  const leaveToHome = () => {
    if (state.onlineConnected && state.currentRoom) sendWS({ type: 'leave_room' });
    state.currentRoom = null;
    showScreen('home');
  };
  document.getElementById('btnBackHomeTop').onclick = leaveToHome;
  document.getElementById('btnLeaveLobby').onclick = leaveToHome;

  document.getElementById('btnCopyCode').onclick = () => {
    if (!state.currentRoom) return;
    navigator.clipboard?.writeText(state.currentRoom.code);
    const b = document.getElementById('btnCopyCode'); b.textContent = '✅ Đã Copy!';
    setTimeout(() => b.textContent = '📋 Copy Mã', 1400);
  };
  document.getElementById('btnCopyLink').onclick = () => {
    if (!state.currentRoom) return;
    const link = `${location.origin}${location.pathname}?room=${state.currentRoom.code}`;
    navigator.clipboard?.writeText(link);
    const b = document.getElementById('btnCopyLink'); b.textContent = '✅ Đã Copy!';
    setTimeout(() => b.textContent = '🔗 Link Mời', 1500);
  };

  document.getElementById('btnJoinBlue').onclick = () => lobbySwitchTeam('blue');
  document.getElementById('btnJoinRed').onclick = () => lobbySwitchTeam('red');
  document.getElementById('btnAddBotBlue').onclick = () => lobbyAddBot('blue');
  document.getElementById('btnAddBotRed').onclick = () => lobbyAddBot('red');
  document.getElementById('btnFillBots').onclick = () => {
    if (!state.currentRoom || !isRoomHost()) return;
    while (state.currentRoom.slots.filter(s => s.team === 'blue').length < 3) lobbyAddBot('blue');
    while (state.currentRoom.slots.filter(s => s.team === 'red').length < 3) lobbyAddBot('red');
  };
  document.querySelectorAll('.dur-btn').forEach(b => b.onclick = () => {
    if (!state.currentRoom || !isRoomHost()) return;
    if (state.onlineConnected) sendWS({ type: 'set_config', durationMin: Number(b.dataset.dur) });
    else { state.currentRoom.durationMin = Number(b.dataset.dur); renderLobby(); }
  });
  document.querySelectorAll('.lobby-class-btn').forEach(b => b.onclick = () => lobbySelectClass(b.dataset.lobbyClass));

  document.getElementById('btnStartMatch').onclick = () => {
    audio.unlock(); audio.play('ui_click');
    if (!state.currentRoom || !isRoomHost()) return;
    if (state.onlineConnected) {
      sendWS({ type: 'start_match' });
    } else {
      if (state.currentRoom.mode !== 'practice') {
        if (state.currentRoom.slots.filter(s => s.team === 'blue').length === 0) lobbyAddBot('blue');
        if (state.currentRoom.slots.filter(s => s.team === 'red').length === 0) lobbyAddBot('red');
      }
      begin3v3MatchFromRoom(state.currentRoom);
    }
  };

  document.getElementById('btnExitMatch').onclick = () => {
    if (state.currentRoom) {
      if (state.onlineConnected) {
        if (isRoomHost()) sendWS({ type: 'return_lobby' });
        else { sendWS({ type: 'leave_room' }); state.currentRoom = null; showScreen('home'); }
      } else {
        showScreen('lobby');
        renderLobby();
      }
    } else {
      showScreen('home');
    }
  };
  document.getElementById('btnBannerReturn').onclick = () => document.getElementById('btnExitMatch').click();

  document.getElementById('togGodMode').onclick = () => { state.practiceOpts.godMode = !state.practiceOpts.godMode; syncPracticeButtons(); };
  document.getElementById('togInfRes').onclick = () => { state.practiceOpts.infRes = !state.practiceOpts.infRes; syncPracticeButtons(); };
  document.getElementById('togNoCd').onclick = () => { state.practiceOpts.noCd = !state.practiceOpts.noCd; syncPracticeButtons(); };
  document.getElementById('togBotFight').onclick = () => { state.practiceOpts.botFight = !state.practiceOpts.botFight; syncPracticeButtons(); };
  document.getElementById('btnResetPracticeBots').onclick = () => {
    if (state.playMode !== 'practice') return;
    state.heroes.forEach(h => {
      if (!h.isBot) return;
      h.downed = false; h.downedTimer = 0; h.hazardDead = false; h.hp = h.maxHp; h.res = h.maxRes;
      h.stun = 0; h.freeze = 0; h.slow = 0; h.burn = 0; h.poison = 0; h.antiHeal = 0; h.marked = 0;
    });
  };
  document.getElementById('pracMapSelect').onchange = (e) => {
    if (state.playMode !== 'practice' || !isRoomHost()) return;
    const nextMap = e.target.value;
    if (state.currentRoom && state.onlineConnected) {
      sendWS({ type: 'set_config', mapId: nextMap });
      sendWS({ type: 'start_match' });
    } else {
      startPracticeMode(nextMap);
    }
  };
  document.querySelectorAll('.prac-class-btn').forEach(b => b.onclick = () => {
    if (state.playMode !== 'practice' || !state.myHero) return;
    const cls = b.dataset.pracClass;
    const def = CLASSES[cls];
    const h = state.myHero;
    h.cls = cls; h.weaponIdx = 0; h.bonusMaxHp = 0; h.hammerAway = false; h.onLadder = false;
    h.maxHp = def.maxHp; h.hp = def.maxHp;
    h.maxRes = def.maxRes; h.res = def.maxRes;
    h.cdQ = 0; h.cdR = 0; h.cdStealth = 0;
    h.qEmpowerTimer = 0; h.swordSpinTimer = 0; h.swordDashTimer = 0; h.spearUltAiming = false; h.spearUltCharge = 0; h.spearThrowAnim = 0;
    h.longAmmo = 1; h.longReload = 0; h.xbowAmmo = 4; h.xbowReload = 0; h.shortAmmo = 8; h.shortReload = 0;
    h.chargingBow = false; h.bowCharge = 0; h.stealthMode = 'none'; h.stealthLevel = 0; h.crouchStillTimer = 0; h.blocking = false;
    h.airJumpsLeft = 1; h.inSmokeInvis = false; h.smokeBlinded = false; h.smokeRevealTimer = 0; h.smokeSpeedTimer = 0;
    h.katanaCounterTimer = 0; h.katanaUltWindup = 0; h.daggerHit2Timer = 0; h.katanaCombo = 0; h.shurikenRecallReady = false;
    h.summonRecastCd = 0; h.summonTetherActive = false;
    state.summons = state.summons.filter(s => s.ownerId !== h.id);
    rebuildGameHUD();
  });
}
