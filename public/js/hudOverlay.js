// v8 Crisp Clutter-Free 2D HUD Overlay (Projected 1:1 Over Painted 2400x1350 SFH Maps)
// - Clean visual targeting reticles (Spear Hold-R 540px range, Sword R horizontal vortex, Hammer R lock, Cleric R lock, Archer sightline)
// - Overhead HP bars, Names, Charge/Reload/Stealth bars, Allowed Status Indicators & Floating Numbers/Statuses ONLY
// - Exact 2400x1350 Mini-map with Platforms, Ladders, Lava Pit, Abyss Void, Dropped Hammers & Heroes!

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

  // 1. Clean Visual Skill Targeting Telegraphs (Zero noisy text spam!)
  if (myHero && !myHero.downed && myHero.spawnPrepTimer <= 0) {
    const wId = CLASSES[myHero.cls].weapons[myHero.weaponIdx].id;

    // A. Vanguard Spear Hold-R (240..540px range + pulsing lock reticle!)
    if (myHero.cls === 'vanguard' && wId === 'spear' && myHero.spearUltAiming) {
      const sy = myHero.y - (myHero.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const range = CLASSES.vanguard.spearMinRange + myHero.spearUltCharge * (CLASSES.vanguard.spearMaxRange - CLASSES.vanguard.spearMinRange);
      const c = engine.world2DToScreen(myHero.x, sy);
      const rPx = range * engine.zoom;

      const locked = findVanguardUltTarget(myHero, mouse.wx, mouse.wy, range);
      const endPt = locked
        ? engine.world2DToScreen(locked.x, locked.y - 36)
        : engine.world2DToScreen(myHero.x + Math.cos(myHero.aimAngle) * range, sy + Math.sin(myHero.aimAngle) * range);

      ctx.save();
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.44)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();

      const grad = ctx.createLinearGradient(c.x, c.y, endPt.x, endPt.y);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
      grad.addColorStop(1, 'rgba(244, 63, 94, 0.98)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.5 + myHero.spearUltCharge * 2.5;
      ctx.setLineDash(locked ? [] : [10, 6]);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(endPt.x, endPt.y); ctx.stroke();
      ctx.setLineDash([]);

      if (locked) {
        const isExec = (locked.hp / locked.maxHp) < 0.10;
        const pulseR = 26 + Math.sin(state.time * 14) * 4;
        ctx.strokeStyle = isExec ? '#f43f5e' : '#fde047';
        ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.arc(endPt.x, endPt.y, pulseR, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(endPt.x, endPt.y, 12, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // B. Vanguard Sword R Compact Horizontal Whirlwind Zone Outline!
    if (myHero.cls === 'vanguard' && wId === 'sword' && myHero.swordSpinTimer > 0) {
      const c = engine.world2DToScreen(myHero.x, myHero.y - 32);
      const rx = 116 * engine.zoom;
      const ry = 42 * engine.zoom;
      const prog = clamp(1 - myHero.swordSpinTimer / 3.0, 0, 1);
      ctx.save();
      ctx.strokeStyle = prog > 0.6 ? 'rgba(253,224,71,0.75)' : 'rgba(56,189,248,0.75)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // C. Vanguard Hammer R Cursor-Lock Reticle (540px range)
    if (myHero.cls === 'vanguard' && wId === 'hammer' && myHero.cdR <= 0) {
      const c = engine.world2DToScreen(myHero.x, myHero.y - 34);
      const rPx = CLASSES.vanguard.ultRange * engine.zoom;
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.26)'; ctx.lineWidth = 1.8; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();
      const lockEn = findVanguardUltTarget(myHero, mouse.wx, mouse.wy);
      if (lockEn) {
        const lp = engine.world2DToScreen(lockEn.x, lockEn.y - 36);
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3; ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(lp.x, lp.y, 26 + Math.sin(state.time * 10) * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // D. Cleric R (Ước Nguyện) Ally Lock Reticle
    if (myHero.cls === 'cleric') {
      const tgt = findClericCursorTarget(myHero, mouse.wx, mouse.wy);
      if (tgt) {
        const tp = engine.world2DToScreen(tgt.x, tgt.y - 36);
        ctx.save();
        ctx.strokeStyle = myHero.cdR <= 0 ? '#facc15' : '#94a3b8'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(tp.x, tp.y, 26 + Math.sin(state.time * 8) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // E. Archer Sniper Sightline while Vô Hình / Tàng Hình
    if (myHero.cls === 'archer' && myHero.stealthMode !== 'none') {
      const sy = myHero.y - (myHero.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND);
      const isInvis = myHero.stealthMode === 'invisible';
      const sightLen = isInvis ? 1150 : 720;
      const p0 = engine.world2DToScreen(myHero.x, sy);
      const p1 = engine.world2DToScreen(myHero.x + Math.cos(myHero.aimAngle) * sightLen, sy + Math.sin(myHero.aimAngle) * sightLen);
      ctx.save();
      ctx.strokeStyle = isInvis ? 'rgba(94, 234, 212, 0.72)' : 'rgba(94, 234, 212, 0.42)';
      ctx.lineWidth = isInvis ? 2.4 : 1.8;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Clean Overhead Hero HP Bars, Names, Reload/Charge/Stealth Bars & Minimal Statuses
  state.heroes.forEach(h => {
    const isEnemy = myHero && h.team !== myHero.team;
    if (h.hazardDead && h.downed) return;
    if (h.cls === 'archer' && h.stealthMode !== 'none' && isEnemy && h.marked <= 0) return;

    const headScr = engine.world2DToScreen(h.x, h.y - 76);
    const sx = headScr.x, sy = headScr.y;

    if (h.downed) {
      const dp = engine.world2DToScreen(h.x, h.y - 34);
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      const msg = `${h.downedTimer.toFixed(1)}s`;
      ctx.strokeText(msg, dp.x, dp.y);
      ctx.fillStyle = '#fde047'; ctx.fillText(msg, dp.x, dp.y);
      return;
    }

    const showExec = myHero && myHero.cls === 'vanguard' && CLASSES.vanguard.weapons[myHero.weaponIdx].id === 'spear' && isEnemy && (h.hp / h.maxHp) < 0.10;

    // HP Bar (Crisp dark frame + segmented fill)
    const bw = 50;
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(sx - bw / 2, sy, bw, 6.5);
    ctx.fillStyle = showExec ? '#f43f5e' : (h.team === 'blue' ? '#38bdf8' : '#ef4444');
    ctx.fillRect(sx - bw / 2 + 1, sy + 1, (bw - 2) * clamp(h.hp / h.maxHp, 0, 1), 4.5);

    // Name
    ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.strokeText(h.name, sx, sy - 5);
    ctx.fillStyle = h === myHero ? '#fde047' : (h.team === 'blue' ? '#bae6fd' : '#fecdd3');
    ctx.fillText(h.name, sx, sy - 5);

    // Subtle Execute skull icon when <10% HP vs Spear Vanguard
    if (showExec) {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('💀', sx + bw * 0.5 + 10, sy + 6);
    }

    // Charge / Reload / Archer 1.0s Crouch Progress Bar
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

    // Crimson Mark Eye
    if (h.marked > 0) {
      const pulse = 1 + Math.sin(state.time * 10) * 0.14;
      ctx.save(); ctx.translate(sx, sy - 26); ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  });

  // 3. Projected Floating Combat Texts (STRICT: ONLY Numbers + Allowed Statuses!)
  state.floatingTexts.forEach(ft => {
    const sp = engine.world2DToScreen(ft.x, ft.y);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.font = `900 ${ft.size}px sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 3.6; ctx.strokeStyle = INK;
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

  // 5. Exact 2400x1350 (16:9) Tactical Mini-map — TOP-RIGHT CORNER (below compact top-right buttons!)
  const map = getMap(state.activeMapId);
  const mw = 196, mh = 110, mx = VW - mw - 12, my = 44;
  ctx.save();
  ctx.fillStyle = 'rgba(9,14,26,0.84)'; ctx.strokeStyle = 'rgba(255,255,255,0.24)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 9); ctx.fill(); ctx.stroke();

  // Floor / Hazard Bar
  const gRowY = my + (map.groundY / WORLD_H) * mh;
  if (map.hasBottomVoid) {
    ctx.fillStyle = 'rgba(99, 102, 241, 0.42)';
    ctx.fillRect(mx + 2, gRowY - 2, mw - 4, mh - (gRowY - my));
  } else if (map.lavaPit) {
    const lx1 = mx + (map.lavaPit.x1 / WORLD_W) * mw;
    const lx2 = mx + (map.lavaPit.x2 / WORLD_W) * mw;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.fillRect(mx + 2, gRowY, lx1 - mx - 2, 2.5);
    ctx.fillRect(lx2, gRowY, (mx + mw - 2) - lx2, 2.5);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(lx1, gRowY, lx2 - lx1, 5);
  } else {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.fillRect(mx + 2, gRowY, mw - 4, 2.5);
  }

  // Vertical Ladders on Mini-map
  if (map.ladders) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)'; ctx.lineWidth = 1.5;
    map.ladders.forEach(l => {
      const lx = mx + (l.x / WORLD_W) * mw;
      ctx.beginPath();
      ctx.moveTo(lx, my + (l.topY / WORLD_H) * mh);
      ctx.lineTo(lx, my + (l.botY / WORLD_H) * mh);
      ctx.stroke();
    });
  }

  // Platforms & Walkable Rooftops
  map.platforms.forEach(p => {
    ctx.strokeStyle = p.roof ? 'rgba(251,191,36,0.72)' : 'rgba(217,178,124,0.92)';
    ctx.lineWidth = p.roof ? 1.5 : 2;
    ctx.beginPath();
    ctx.moveTo(mx + (p.x1 / WORLD_W) * mw, my + (p.y1 / WORLD_H) * mh);
    ctx.lineTo(mx + (p.x2 / WORLD_W) * mw, my + (p.y2 / WORLD_H) * mh);
    ctx.stroke();
  });

  // Health Pickups
  state.healthPickups.forEach(pk => {
    if (!pk.active) return;
    ctx.fillStyle = '#34d399';
    ctx.beginPath(); ctx.arc(mx + (pk.x / WORLD_W) * mw, my + (pk.y / WORLD_H) * mh, 2.8, 0, Math.PI * 2); ctx.fill();
  });

  // Dropped Vanguard Hammers
  (state.droppedHammers || []).forEach(dh => {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(mx + (dh.x / WORLD_W) * mw, my + (dh.y / WORLD_H) * mh, 3.0, 0, Math.PI * 2); ctx.fill();
  });

  // Heroes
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
