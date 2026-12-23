// v7 Crisp 2D Transparent HUD Overlay Projected 1:1 Over Three.js 3D Scene:
// - Vanguard Spear Hold-R Expanding Lock Range + Pulsing 100%-Hit Reticle + <10% Execute Marker
// - Vanguard Sword R 3.0s Spinning Escalating Countdown Halo
// - Archer Vô Hình Extended Sniper Sightline (1350px boosted range!)
// - Bright 2D Additive Lightning Glow Pass (ensures Mage Lightning & Thunderstorm pop vividly over any bright sky!)
// - Overhead HP bars, Names, Reload/Charge/Stealth bars, Status badges, Floating Damage Texts
// - Sloped 3400x1200 Mini-map with Volcanic Lava Pit (Altus) & Abyss Void (Liurnia) Hazard Indicators!

import {
  WORLD_W, WORLD_H, GROUND_Y, INK, CLASSES,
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

  // 0. Additive Electric Lightning Flash Pass (makes Mage Lightning & Sấm Sét ultra-clear over bright skies!)
  if (state.lightningArcs.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const arc of state.lightningArcs) {
      if (!arc.pts || arc.pts.length < 2) continue;
      const a = clamp(arc.life / arc.maxLife, 0, 1);
      const scrPts = [];
      for (let k = 0; k < arc.pts.length - 1; k++) {
        const p1 = arc.pts[k], p2 = arc.pts[k + 1];
        const sub = 4;
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        const nx = -(p2.y - p1.y) / dist, ny = (p2.x - p1.x) / dist;
        if (k === 0) scrPts.push(engine.world2DToScreen(p1.x, p1.y, 0.55));
        for (let s = 1; s <= sub; s++) {
          const t = s / sub;
          const off = s === sub ? 0 : Math.sin(s * 13.7 + k * 7.1 + Math.floor(state.time * 32)) * 20;
          scrPts.push(engine.world2DToScreen(p1.x + (p2.x - p1.x) * t + nx * off, p1.y + (p2.y - p1.y) * t + ny * off, 0.55));
        }
      }
      ctx.globalAlpha = a * 0.62;
      ctx.strokeStyle = arc.color || '#38bdf8';
      ctx.lineWidth = (arc.width || 8) * 1.45;
      ctx.beginPath();
      scrPts.forEach((sp, idx) => idx === 0 ? ctx.moveTo(sp.x, sp.y) : ctx.lineTo(sp.x, sp.y));
      ctx.stroke();

      ctx.globalAlpha = a * 0.92;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2.2, (arc.width || 8) * 0.42);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 1. Live Skill Targeting Telegraphs in Projected 3D Screen Space!
  if (myHero && !myHero.downed && myHero.spawnPrepTimer <= 0) {
    const wId = CLASSES[myHero.cls].weapons[myHero.weaponIdx].id;

    // A. Vanguard Spear Hold-R: Expanding Range Circle + Cursor-Locked Guaranteed Hit Reticle!
    if (myHero.cls === 'vanguard' && wId === 'spear' && myHero.spearUltAiming) {
      const sy = myHero.y - (myHero.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const range = CLASSES.vanguard.spearMinRange + myHero.spearUltCharge * (CLASSES.vanguard.spearMaxRange - CLASSES.vanguard.spearMinRange);
      const c = engine.world2DToScreen(myHero.x, sy, 0.2);
      const edge = engine.world2DToScreen(myHero.x + range, sy, 0.2);
      const rPx = Math.abs(edge.x - c.x);

      const locked = findVanguardUltTarget(myHero, mouse.wx, mouse.wy, range);
      const endPt = locked
        ? engine.world2DToScreen(locked.x, locked.y - 36, 0.25)
        : engine.world2DToScreen(myHero.x + Math.cos(myHero.aimAngle) * range, sy + Math.sin(myHero.aimAngle) * range, 0.2);

      ctx.save();
      // Expanding range boundary ring
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();

      // Glowing spear throw trajectory line
      const grad = ctx.createLinearGradient(c.x, c.y, endPt.x, endPt.y);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
      grad.addColorStop(1, 'rgba(244, 63, 94, 0.98)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4 + myHero.spearUltCharge * 3;
      ctx.setLineDash(locked ? [] : [12, 6]);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(endPt.x, endPt.y); ctx.stroke();
      ctx.setLineDash([]);

      if (locked) {
        const isExec = (locked.hp / locked.maxHp) < 0.10;
        const pulseR = 30 + Math.sin(state.time * 14) * 4;
        ctx.strokeStyle = isExec ? '#f43f5e' : '#fde047';
        ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.arc(endPt.x, endPt.y, pulseR, 0, Math.PI * 2); ctx.stroke();
        ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        const lbl = isExec ? `💀 THẢ R: KẾT LIỄU ${locked.name}!` : `🔱 KHÓA ${locked.name} (TRÚNG 100%) — THẢ R!`;
        ctx.strokeText(lbl, endPt.x, endPt.y - 38);
        ctx.fillStyle = isExec ? '#fb7185' : '#fde047';
        ctx.fillText(lbl, endPt.x, endPt.y - 38);
      } else {
        ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
        const lbl = `🔱 GIỮ R VẬN SỨC: ${Math.round(myHero.spearUltCharge * 100)}% (${Math.round(range / 36)}m)`;
        ctx.strokeText(lbl, endPt.x, endPt.y - 22);
        ctx.fillStyle = '#fda4af'; ctx.fillText(lbl, endPt.x, endPt.y - 22);
      }
      ctx.restore();
    }

    // B. Vanguard Sword R Active 3.0s Mobile Spin Countdown Ring!
    if (myHero.cls === 'vanguard' && wId === 'sword' && myHero.swordSpinTimer > 0) {
      const c = engine.world2DToScreen(myHero.x, myHero.y - 34, 0.2);
      const edge = engine.world2DToScreen(myHero.x + 152, myHero.y - 34, 0.2);
      const rPx = Math.abs(edge.x - c.x);
      const prog = clamp(1 - myHero.swordSpinTimer / 3.0, 0, 1);
      ctx.save();
      ctx.strokeStyle = prog > 0.6 ? '#fde047' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 6]);
      ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      const lbl = `🌀 BÃO KIẾM XOAY: ${myHero.swordSpinTimer.toFixed(1)}s • ST TĂNG DẦN!`;
      ctx.strokeText(lbl, c.x, c.y - rPx - 8);
      ctx.fillStyle = prog > 0.6 ? '#fde047' : '#7dd3fc';
      ctx.fillText(lbl, c.x, c.y - rPx - 8);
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

    // E. Archer Sniper Sightline (Extended 1350px boosted range while Vô Hình!)
    if (myHero.cls === 'archer' && myHero.stealthMode !== 'none') {
      const sy = myHero.y - (myHero.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const isInvis = myHero.stealthMode === 'invisible';
      const sightLen = isInvis ? 1350 : 780;
      const p0 = engine.world2DToScreen(myHero.x, sy, 0.2);
      const p1 = engine.world2DToScreen(myHero.x + Math.cos(myHero.aimAngle) * sightLen, sy + Math.sin(myHero.aimAngle) * sightLen, 0.2);
      ctx.save();
      ctx.strokeStyle = isInvis ? 'rgba(94, 234, 212, 0.72)' : 'rgba(94, 234, 212, 0.42)';
      ctx.lineWidth = isInvis ? 2.5 : 1.8;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Overhead Hero HP Bars, Names, Reload/Charge/Stealth Bars & Status Indicators
  state.heroes.forEach(h => {
    const isEnemy = myHero && h.team !== myHero.team;
    if (h.hazardDead && h.downed) return;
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
    if (h.qEmpowerTimer > 0) pills.push('✨THƯƠNG SÁNG');
    if (h.swordSpinTimer > 0) pills.push('🌀XOAY');
    if (h.stun > 0) pills.push('⚡CHOÁNG');
    if (h.freeze > 0) pills.push('🧊BĂNG');
    if (h.antiHeal > 0 || h.burn > 0) pills.push('💔-30%');
    if (h.cls === 'archer' && !isEnemy && h.stealthMode !== 'none') {
      pills.push(h.stealthMode === 'invisible' ? '👻VÔ HÌNH (+TẦM)' : '🌫️TÀNG HÌNH');
    }
    if (pills.length > 0) {
      ctx.font = 'bold 9.5px sans-serif';
      const stTxt = pills.join(' ');
      ctx.strokeText(stTxt, sx, sy - (rp !== null ? 27 : 18));
      ctx.fillStyle = '#fde047';
      ctx.fillText(stTxt, sx, sy - (rp !== null ? 27 : 18));
    }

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

  // 4. Epic Killstreak Announcer Banner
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
    ctx.fillStyle = 'rgba(15,23,42,0.84)';
    ctx.strokeStyle = ab.color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-205, -28, 410, 64, 14); ctx.fill(); ctx.stroke();
    ctx.font = '900 26px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = INK;
    ctx.strokeText(ab.title, 0, 4);
    ctx.fillStyle = ab.color; ctx.fillText(ab.title, 0, 4);
    ctx.font = '700 11.5px sans-serif';
    ctx.fillStyle = '#f8fafc'; ctx.fillText(ab.sub, 0, 24);
    ctx.restore();
  }

  // 5. Sloped 3400x1200 Mini-map with Volcanic Lava Pit & Abyss Void Hazard Indicators!
  const map = getMap(state.activeMapId);
  const mw = 216, mh = 70, mx = VW - mw - 14, my = VH - mh - 14;
  ctx.save();
  ctx.fillStyle = 'rgba(9,14,26,0.84)'; ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 9); ctx.fill(); ctx.stroke();

  // Hazard floor indicator on Mini-map!
  const gRowY = my + (GROUND_Y / WORLD_H) * mh;
  if (map.hasBottomVoid) {
    ctx.fillStyle = 'rgba(99, 102, 241, 0.42)';
    ctx.fillRect(mx + 2, gRowY - 1, mw - 4, mh - (gRowY - my) - 1);
  } else if (map.lavaPit) {
    // Solid shores + molten lava pit in center!
    const lx1 = mx + (map.lavaPit.x1 / WORLD_W) * mw;
    const lx2 = mx + (map.lavaPit.x2 / WORLD_W) * mw;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.fillRect(mx + 2, gRowY, lx1 - mx - 2, 3);
    ctx.fillRect(lx2, gRowY, (mx + mw - 2) - lx2, 3);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(lx1, gRowY - 1, lx2 - lx1, 5);
  } else {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.fillRect(mx + 2, gRowY, mw - 4, 2.5);
  }

  ctx.strokeStyle = 'rgba(217,178,124,0.9)'; ctx.lineWidth = 2;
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
