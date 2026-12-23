// Crisp 2D Transparent HUD Overlay Projected 1:1 Over Three.js 3D Scene:
// - Zero-blur Overhead HP bars, Names, Reload/Charge/Stealth bars, Status badges, Floating Damage Texts
// - Live Skill Targeting Telegraphs (Vanguard Spear Charge Range + <10% Execute Indicator, Sword Spin Preview, Hammer Lock, Cleric Lock)
// - Epic Announcer Banner (DOUBLE KILL / TRIPLE KILL / CLEAN!), Sloped 3400x1200 Mini-map & SFH Crosshair!

import {
  WORLD_W, WORLD_H, INK, CLASSES,
  HERO_SHOULDER_STAND, HERO_SHOULDER_CROUCH,
} from './constants.js';
import { getMap } from './maps.js';
import { state } from './state.js';
import { clamp } from './physics.js';
import { findVanguardUltTarget, findClericCursorTarget } from './combat.js';

export function renderHudOverlay(ctx, engine) {
  if (state.screen !== 'game') return;
  const { VW, VH, mouse, myHero } = state;
  ctx.clearRect(0, 0, VW, VH);

  // 1. Live Skill Targeting Telegraphs in Projected 3D Screen Space!
  if (myHero && !myHero.downed && myHero.spawnPrepTimer <= 0) {
    const wId = CLASSES[myHero.cls].weapons[myHero.weaponIdx].id;

    // A. Vanguard Spear R: Growing Range Aiming Telegraph + <10% HP Execute Markers!
    if (myHero.cls === 'vanguard' && wId === 'spear' && myHero.spearUltAiming) {
      const sy = myHero.y - (myHero.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const range = CLASSES.vanguard.spearMinRange + myHero.spearUltCharge * (CLASSES.vanguard.spearMaxRange - CLASSES.vanguard.spearMinRange);
      const endX = myHero.x + Math.cos(myHero.aimAngle) * range;
      const endY = sy + Math.sin(myHero.aimAngle) * range;
      const p0 = engine.world2DToScreen(myHero.x, sy, 0.2);
      const p1 = engine.world2DToScreen(endX, endY, 0.2);

      ctx.save();
      const grad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
      grad.addColorStop(0, 'rgba(251, 191, 36, 0.9)');
      grad.addColorStop(1, 'rgba(244, 63, 94, 0.95)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4 + myHero.spearUltCharge * 3;
      ctx.setLineDash([12, 6]);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.setLineDash([]);

      // Spear destination ring
      ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p1.x, p1.y, 16 + Math.sin(state.time * 12) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      const lbl = `🔱 TẦM ${Math.round(range / 36)}m (${Math.round(myHero.spearUltCharge * 100)}%) • Thả chuột phóng!`;
      ctx.strokeText(lbl, p1.x, p1.y - 24);
      ctx.fillStyle = '#fda4af'; ctx.fillText(lbl, p1.x, p1.y - 24);
      ctx.restore();
    }

    // B. Vanguard Sword R Stage 2 Preview Ring (3s window!)
    if (myHero.cls === 'vanguard' && wId === 'sword' && myHero.rComboWindow > 0) {
      const c = engine.world2DToScreen(myHero.x, myHero.y - 34, 0.1);
      const edge = engine.world2DToScreen(myHero.x + 168, myHero.y - 34, 0.1);
      const rPx = Math.abs(edge.x - c.x);
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      const lbl = `🌀 NHẤN R LẦN 2: XOAY KIẾM (${myHero.rComboWindow.toFixed(1)}s)`;
      ctx.strokeText(lbl, c.x, c.y - rPx - 8);
      ctx.fillStyle = '#7dd3fc'; ctx.fillText(lbl, c.x, c.y - rPx - 8);
      ctx.restore();
    }

    // C. Vanguard Hammer R Cursor-Lock Reticle
    if (myHero.cls === 'vanguard' && wId === 'hammer' && myHero.cdR <= 0) {
      const c = engine.world2DToScreen(myHero.x, myHero.y - 34, 0);
      const edge = engine.world2DToScreen(myHero.x + CLASSES.vanguard.ultRange, myHero.y - 34, 0);
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.28)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(c.x, c.y, Math.abs(edge.x - c.x), 0, Math.PI * 2); ctx.stroke();
      const lockEn = findVanguardUltTarget(myHero, mouse.wx, mouse.wy);
      if (lockEn) {
        const lp = engine.world2DToScreen(lockEn.x, lockEn.y - 36, 0.2);
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3; ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(lp.x, lp.y, 28 + Math.sin(state.time * 10) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.strokeText('R: XUNG PHONG!', lp.x, lp.y - 36);
        ctx.fillStyle = '#facc15'; ctx.fillText('R: XUNG PHONG!', lp.x, lp.y - 36);
      }
      ctx.restore();
    }

    // D. Cleric R (Ước Nguyện) Ally Lock Reticle
    if (myHero.cls === 'cleric') {
      const tgt = findClericCursorTarget(myHero, mouse.wx, mouse.wy);
      if (tgt) {
        const tp = engine.world2DToScreen(tgt.x, tgt.y - 36, 0.2);
        ctx.save();
        ctx.strokeStyle = myHero.cdR <= 0 ? '#facc15' : '#94a3b8'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(tp.x, tp.y, 28 + Math.sin(state.time * 8) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
        const msg = tgt.downed ? 'R: ƯỚC NGUYỆN (Hồi sinh)' : 'R: ƯỚC NGUYỆN (Cứu)';
        ctx.strokeText(msg, tp.x, tp.y - 36);
        ctx.fillStyle = '#fde047'; ctx.fillText(msg, tp.x, tp.y - 36);
        ctx.restore();
      }
    }

    // E. Archer Sniper Sightline while Vô Hình / Tàng Hình
    if (myHero.cls === 'archer' && myHero.stealthMode !== 'none') {
      const sy = myHero.y - (myHero.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const p0 = engine.world2DToScreen(myHero.x, sy, 0.2);
      const p1 = engine.world2DToScreen(myHero.x + Math.cos(myHero.aimAngle) * 850, sy + Math.sin(myHero.aimAngle) * 850, 0.2);
      ctx.save();
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Overhead Hero HP Bars, Names, Reload/Charge/Stealth Bars & Status Indicators
  state.heroes.forEach(h => {
    const isEnemy = myHero && h.team !== myHero.team;
    if (h.cls === 'archer' && h.stealthMode !== 'none' && isEnemy && h.marked <= 0) return;

    const headScr = engine.world2DToScreen(h.x, h.y - 76, 0.2);
    if (!headScr.visible) return;
    const sx = headScr.x, sy = headScr.y;

    if (h.downed) {
      const dp = engine.world2DToScreen(h.x, h.y - 34, 0.2);
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      const msg = !isEnemy ? `⚠️ GỤC (${h.downedTimer.toFixed(1)}s) • Tu Sĩ R cứu!` : `💀 GỤC (${h.downedTimer.toFixed(1)}s)`;
      ctx.strokeText(msg, dp.x, dp.y);
      ctx.fillStyle = '#fde047'; ctx.fillText(msg, dp.x, dp.y);
      return;
    }

    // Execute indicator (<10% HP) when myHero is Vanguard with Spear!
    const showExec = myHero && myHero.cls === 'vanguard' && CLASSES.vanguard.weapons[myHero.weaponIdx].id === 'spear' && isEnemy && (h.hp / h.maxHp) < 0.10;

    // HP Bar
    const bw = 48;
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(sx - bw / 2, sy, bw, 6);
    ctx.fillStyle = showExec ? '#f43f5e' : (h.team === 'blue' ? '#38bdf8' : '#ef4444');
    ctx.fillRect(sx - bw / 2 + 1, sy + 1, (bw - 2) * clamp(h.hp / h.maxHp, 0, 1), 4);

    // Name
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
    ctx.strokeText(h.name, sx, sy - 5);
    ctx.fillStyle = h === myHero ? '#fde047' : (h.team === 'blue' ? '#bae6fd' : '#fecdd3');
    ctx.fillText(h.name, sx, sy - 5);

    if (showExec) {
      ctx.font = '900 10.5px sans-serif'; ctx.strokeText('💀 KẾT LIỄU (<10%)', sx, sy - 18);
      ctx.fillStyle = '#fb7185'; ctx.fillText('💀 KẾT LIỄU (<10%)', sx, sy - 18);
    }

    // Spawn Invulnerability Countdown
    if (h.spawnPrepTimer > 0) {
      ctx.font = 'bold 10px sans-serif';
      const txt = `🛡️ BẤT TỬ ${h.spawnPrepTimer.toFixed(1)}s`;
      ctx.strokeText(txt, sx, sy - 18);
      ctx.fillStyle = '#fde047'; ctx.fillText(txt, sx, sy - 18);
    }

    // Charge / Reload / Archer 1.5s Crouch Bar
    let rp = null, rc = '#fbbf24';
    if (h.chargingBow) { rp = h.bowCharge; rc = h.bowCharge > 0.85 ? '#f59e0b' : '#22c55e'; }
    else if (h.spearUltAiming) { rp = h.spearUltCharge; rc = '#fb7185'; }
    else if (h.cls === 'archer' && !isEnemy && h.crouchStillTimer > 0.05 && h.stealthMode !== 'invisible') {
      rp = h.crouchStillTimer / CLASSES.archer.stealthWaitSec; rc = '#2dd4bf';
    } else if (h.cls === 'archer') {
      const wId = CLASSES.archer.weapons[h.weaponIdx].id;
      if (wId === 'longbow' && h.longReload > 0) { rp = 1 - h.longReload / 1.0; rc = '#fde047'; }
      else if (wId === 'crossbow' && h.xbowReload > 0) { rp = 1 - h.xbowReload / 3.0; rc = '#fb7185'; }
      else if (wId === 'shortbow' && h.shortReload > 0) { rp = 1 - h.shortReload / 3.0; rc = '#38bdf8'; }
    }
    if (rp !== null) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(sx - 23, sy - 22, 46, 5);
      ctx.fillStyle = rc; ctx.fillRect(sx - 22, sy - 21, 44 * clamp(rp, 0, 1), 3);
    }

    // Status pills
    const pills = [];
    if (h.qEmpowerTimer > 0) pills.push('✨Q');
    if (h.stun > 0) pills.push('⚡CHOÁNG');
    if (h.freeze > 0) pills.push('🧊BĂNG');
    if (h.antiHeal > 0 || h.burn > 0) pills.push('💔-30%');
    if (h.cls === 'archer' && !isEnemy && h.stealthMode !== 'none') {
      pills.push(h.stealthMode === 'invisible' ? '👻VÔ HÌNH' : '🌫️TÀNG HÌNH');
    }
    if (pills.length > 0) {
      ctx.font = 'bold 9.5px sans-serif';
      const stTxt = pills.join(' ');
      ctx.strokeText(stTxt, sx, sy - (rp !== null ? 27 : 18));
      ctx.fillStyle = '#fde047';
      ctx.fillText(stTxt, sx, sy - (rp !== null ? 27 : 18));
    }

    // Crimson Mark Eye
    if (h.marked > 0) {
      const pulse = 1 + Math.sin(state.time * 10) * 0.14;
      ctx.save(); ctx.translate(sx, sy - 32); ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  });

  // 3. Projected Floating Combat Texts
  state.floatingTexts.forEach(ft => {
    const sp = engine.world2DToScreen(ft.x, ft.y, 0.35);
    if (!sp.visible) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.font = `900 ${ft.size}px sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 3.4; ctx.strokeStyle = INK;
    ctx.strokeText(ft.text, sp.x, sp.y);
    ctx.fillStyle = ft.color; ctx.fillText(ft.text, sp.x, sp.y);
    ctx.restore();
  });

  // 4. Epic Killstreak Announcer Banner (DOUBLE KILL / TRIPLE KILL / CLEAN!)
  if (state.announcerBanner) {
    const ab = state.announcerBanner;
    const fadeIn = clamp((ab.maxLife - ab.life) / 0.18, 0, 1);
    const fadeOut = clamp(ab.life / 0.45, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);
    const popScale = 1.28 - 0.28 * fadeIn;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(VW * 0.5, 96);
    ctx.scale(popScale, popScale);
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.strokeStyle = ab.color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-200, -28, 400, 64, 14); ctx.fill(); ctx.stroke();
    ctx.font = '900 26px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = INK;
    ctx.strokeText(ab.title, 0, 4);
    ctx.fillStyle = ab.color; ctx.fillText(ab.title, 0, 4);
    ctx.font = '700 11.5px sans-serif';
    ctx.fillStyle = '#f8fafc'; ctx.fillText(ab.sub, 0, 24);
    ctx.restore();
  }

  // 5. Sloped 3400x1200 Mini-map (bottom-right)
  const map = getMap(state.activeMapId);
  const mw = 212, mh = 68, mx = VW - mw - 14, my = VH - mh - 14;
  ctx.save();
  ctx.fillStyle = 'rgba(9,14,26,0.82)'; ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 9); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(217,178,124,0.88)'; ctx.lineWidth = 2;
  map.platforms.forEach(p => {
    ctx.beginPath();
    ctx.moveTo(mx + (p.x1 / WORLD_W) * mw, my + (p.y1 / WORLD_H) * mh);
    ctx.lineTo(mx + (p.x2 / WORLD_W) * mw, my + (p.y2 / WORLD_H) * mh);
    ctx.stroke();
  });
  ctx.fillStyle = '#cbd5e1';
  map.spawnWalls.forEach(w => ctx.fillRect(mx + (w.x / WORLD_W) * mw, my + (w.y / WORLD_H) * mh, 2.5, (w.h / WORLD_H) * mh));
  state.healthPickups.forEach(pk => {
    if (!pk.active) return;
    ctx.fillStyle = '#34d399';
    ctx.beginPath(); ctx.arc(mx + (pk.x / WORLD_W) * mw, my + (pk.y / WORLD_H) * mh, 3.2, 0, Math.PI * 2); ctx.fill();
  });
  state.heroes.forEach(h => {
    if (h.downed) return;
    if (myHero && h.cls === 'archer' && h.stealthMode !== 'none' && h.team !== myHero.team && h.marked <= 0) return;
    ctx.fillStyle = h === myHero ? '#fde047' : (h.team === 'blue' ? '#38bdf8' : '#fb7185');
    ctx.beginPath(); ctx.arc(mx + (h.x / WORLD_W) * mw, my + (h.y / WORLD_H) * mh, h === myHero ? 3.8 : 2.8, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();

  // 6. SFH Crosshair at Mouse
  ctx.save();
  ctx.translate(mouse.sx, mouse.sy);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.9;
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.moveTo(-16, 0); ctx.lineTo(-6, 0); ctx.moveTo(6, 0); ctx.lineTo(16, 0);
  ctx.moveTo(0, -16); ctx.lineTo(0, -6); ctx.moveTo(0, 6); ctx.lineTo(0, 16);
  ctx.stroke();
  ctx.restore();
}
