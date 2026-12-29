// v8 Crisp Clutter-Free 2D HUD Overlay (Projected 1:1 Over Painted 4050x1350 SFH Maps)
// - Clean visual targeting reticles (Spear Hold-R 540px range, Sword R horizontal vortex, Hammer R lock, Cleric R lock, Archer sightline)
// - Overhead HP bars, Names, Charge/Reload/Stealth bars, Allowed Status Indicators & Floating Numbers/Statuses ONLY
// - Exact 4050x1350 Mini-map with Platforms, Ladders, Lava Pit, Abyss Void, Dropped Hammers & Heroes!

import {
  profile, WORLD_W, WORLD_H, INK, CLASSES,
  HERO_SHOULDER_STAND, HERO_SHOULDER_CROUCH,
} from './constants.js';
import { getMap, getRideDragonState, isWindCurrentActive } from './maps.js';
import { state } from './state.js';
import { clamp, findNearestSafePlatformSpot } from './physics.js';
import { getVfx } from './assets2d.js';
import { findVanguardUltTarget, findClericCursorTarget, findAssassinShadowTarget, findSummonerSoulTarget } from './combat.js';

// Pre-baked static Mini-Map offscreen cache (draws static platforms, ladders, walls & floor ONCE per map -> 1 single drawImage/frame!)
let cachedMiniMapId = null;
let cachedMiniMapCanvas = null;

function getBakedMiniMap(map, mw, mh) {
  const cacheKey = `${map.id}_${map.platforms.length}`;
  if (cachedMiniMapCanvas && cachedMiniMapId === cacheKey) return cachedMiniMapCanvas;
  const c = document.createElement('canvas');
  c.width = mw;
  c.height = mh;
  const g = c.getContext('2d');

  g.fillStyle = 'rgba(9,14,26,0.84)';
  g.strokeStyle = 'rgba(255,255,255,0.24)';
  g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(0.75, 0.75, mw - 1.5, mh - 1.5, 9); g.fill(); g.stroke();

  const gRowY = ((map.lavaPit?.deathY ?? map.groundY) / WORLD_H) * mh;
  if (map.hasBottomVoid && !map.lavaPit) {
    g.fillStyle = 'rgba(99, 102, 241, 0.42)';
    g.fillRect(2, gRowY - 2, mw - 4, mh - gRowY);
  } else if (map.lavaPit) {
    const lx1 = (map.lavaPit.x1 / WORLD_W) * mw;
    const lx2 = (map.lavaPit.x2 / WORLD_W) * mw;
    g.fillStyle = 'rgba(148, 163, 184, 0.5)';
    g.fillRect(2, gRowY, lx1 - 2, 2.5);
    g.fillRect(lx2, gRowY, (mw - 2) - lx2, 2.5);
    g.fillStyle = '#f97316';
    g.fillRect(lx1, gRowY, lx2 - lx1, 5);
  } else {
    g.fillStyle = 'rgba(148, 163, 184, 0.5)';
    g.fillRect(2, gRowY, mw - 4, 2.5);
  }

  if (map.ladders) {
    g.strokeStyle = 'rgba(125, 211, 252, 0.72)'; g.lineWidth = 1.5;
    map.ladders.forEach(l => {
      const lx = (l.x / WORLD_W) * mw;
      g.beginPath();
      g.moveTo(lx, (l.topY / WORLD_H) * mh);
      g.lineTo(lx, (l.botY / WORLD_H) * mh);
      g.stroke();
    });
  }

  map.platforms.forEach(p => {
    g.strokeStyle = p.roof ? 'rgba(251,191,36,0.72)' : 'rgba(217,178,124,0.92)';
    g.lineWidth = p.roof ? 1.5 : 2;
    g.beginPath();
    g.moveTo((p.x1 / WORLD_W) * mw, (p.y1 / WORLD_H) * mh);
    g.lineTo((p.x2 / WORLD_W) * mw, (p.y2 / WORLD_H) * mh);
    g.stroke();
  });

  if (map.walls) {
    g.fillStyle = 'rgba(180, 130, 75, 0.92)';
    map.walls.forEach(w => {
      g.fillRect((w.x / WORLD_W) * mw, (w.y / WORLD_H) * mh, Math.max(2, (w.w / WORLD_W) * mw), Math.max(2, (w.h / WORLD_H) * mh));
    });
  }

  cachedMiniMapId = `${map.id}_${map.platforms.length}`;
  cachedMiniMapCanvas = c;
  return c;
}

export function renderHudOverlay(ctx, engine) {
  if (state.screen !== 'game') return;
  const { VW, VH, mouse, myHero } = state;
  ctx.clearRect(0, 0, VW, VH);

  // 0. v9 ASSASSIN SMOKE BOMB VISION BLUR (Obscures enemy player's screen when standing inside enemy Smoke Cloud!)
  if (myHero && myHero.smokeBlinded && !myHero.downed) {
    const meScr = engine.world2DToScreen(myHero.x, myHero.y - 34);
    ctx.save();
    const grad = ctx.createRadialGradient(meScr.x, meScr.y, 48, meScr.x, meScr.y, Math.max(VW, VH) * 0.56);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.18)');
    grad.addColorStop(0.28, 'rgba(15, 23, 42, 0.84)');
    grad.addColorStop(0.55, 'rgba(9, 13, 24, 0.96)');
    grad.addColorStop(1, 'rgba(5, 8, 16, 0.99)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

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
        ? engine.world2DToScreen(locked.x, locked.y - 36 * profile.scale)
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

    // C. v11 Vanguard Hammer R: Clean faint cast-range circle ONLY (no giant cursor AoE/line blocking vision!)
    if (myHero.cls === 'vanguard' && wId === 'hammer' && myHero.cdR <= 0) {
      const c = engine.world2DToScreen(myHero.x, myHero.y - 34);
      const rPx = CLASSES.vanguard.ultRange * engine.zoom;
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.24)'; ctx.lineWidth = 1.6; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // D. Cleric R (Ước Nguyện) Ally Lock Reticle
    if (myHero.cls === 'cleric') {
      const tgt = findClericCursorTarget(myHero, mouse.wx, mouse.wy);
      if (tgt) {
        const tp = engine.world2DToScreen(tgt.x, tgt.y - 36 * profile.scale);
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

    // F. v9 Assassin Daggers R (500px Shadow Step Lock Reticle!)
    if (myHero.cls === 'assassin' && wId === 'daggers' && myHero.cdR <= 0) {
      const c = engine.world2DToScreen(myHero.x, myHero.y - 34);
      const rPx = CLASSES.assassin.ultRange * engine.zoom;
      ctx.save();
      ctx.strokeStyle = 'rgba(167,139,250,0.28)'; ctx.lineWidth = 1.8; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();
      const lockEn = findAssassinShadowTarget(myHero, mouse.wx, mouse.wy);
      if (lockEn) {
        const lp = engine.world2DToScreen(lockEn.x, lockEn.y - 36 * profile.scale);
        ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3.2; ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(lp.x, lp.y, 26 + Math.sin(state.time * 12) * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // G. v10 Assassin Katana R (0.50s Windup 460px Wall-Piercing Flash Telegraph!)
    if (myHero.cls === 'assassin' && myHero.katanaUltWindup > 0) {
      const p0 = engine.world2DToScreen(myHero.x, myHero.y - 34);
      const p1 = engine.world2DToScreen(myHero.x + Math.cos(myHero.katanaUltAngle) * 460, (myHero.y - 34) + Math.sin(myHero.katanaUltAngle) * 460);
      ctx.save();
      ctx.strokeStyle = myHero.team === 'blue' ? 'rgba(56,189,248,0.92)' : 'rgba(244,63,94,0.92)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.restore();
    }

    // H. v10 Summoner Necronomicon R (500px Soul Curse Target Lock Reticle!)
    if (myHero.cls === 'summoner' && wId === 'necronomicon' && myHero.cdR <= 0) {
      const c = engine.world2DToScreen(myHero.x, myHero.y - 34);
      const rPx = (CLASSES.summoner.ultRange || 500) * engine.zoom;
      ctx.save();
      ctx.strokeStyle = 'rgba(192,132,252,0.32)'; ctx.lineWidth = 1.8; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();
      const lockEn = findSummonerSoulTarget(myHero, mouse.wx, mouse.wy);
      if (lockEn) {
        const lp = engine.world2DToScreen(lockEn.x, lockEn.y - 36 * profile.scale);
        ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3.2; ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(lp.x, lp.y, 26 + Math.sin(state.time * 12) * 3, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 2. Clean Overhead Hero HP Bars, Names, Reload/Charge/Stealth Bars & Minimal Statuses
  state.heroes.forEach(h => {
    const isEnemy = myHero && h.team !== myHero.team;
    if (h.hazardDead && h.downed) {
      // v10 Cleric Rescue Beacon: Show downed timer over nearest safe ledge so Cleric can target & rescue fallen ally!
      if (!isEnemy && !h.isUndeadClone) {
        const safe = findNearestSafePlatformSpot(h.x, h.y, state.activeMapId);
        const dp = engine.world2DToScreen(safe.x, safe.y - 36 * profile.scale);
        ctx.save();
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.arc(dp.x, dp.y, 18 + Math.sin(state.time * 9) * 2.5, 0, Math.PI * 2); ctx.stroke();
        ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        const msg = `👼 ${h.downedTimer.toFixed(1)}s`;
        ctx.strokeText(msg, dp.x, dp.y - 22);
        ctx.fillStyle = '#fde047'; ctx.fillText(msg, dp.x, dp.y - 22);
        ctx.restore();
      }
      return;
    }
    if (h.cls === 'archer' && h.stealthMode !== 'none' && isEnemy && h.marked <= 0) return;
    if (h.cls === 'assassin' && h.inSmokeInvis && isEnemy && h.marked <= 0) return;

    const headScr = engine.world2DToScreen(h.x, h.y - (h.crouching ? profile.crouch : profile.height) - 26);
    const sx = headScr.x, sy = headScr.y;
    if (sx < -70 || sx > VW + 70 || sy < -70 || sy > VH + 70) return;

    if (h.downed) {
      const dp = engine.world2DToScreen(h.x, h.y - 34 * profile.scale);
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      const msg = `${h.downedTimer.toFixed(1)}s`;
      ctx.strokeText(msg, dp.x, dp.y);
      ctx.fillStyle = '#fde047'; ctx.fillText(msg, dp.x, dp.y);
      return;
    }

    const showExec = myHero && isEnemy && (
      (myHero.cls === 'vanguard' && CLASSES.vanguard.weapons[myHero.weaponIdx].id === 'spear' && (h.hp / h.maxHp) < 0.10) ||
      (myHero.cls === 'assassin' && (h.hp / h.maxHp) < 0.05)
    );

    // HP Bar (Crisp dark frame + segmented fill; Undead Clones get purple-tinted bar + remaining timer!)
    const bw = 50 * Math.sqrt(profile.scale);
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(sx - bw / 2, sy, bw, 6.5);
    ctx.fillStyle = showExec ? '#f43f5e' : (h.isUndeadClone ? '#c084fc' : (h.team === 'blue' ? '#38bdf8' : '#ef4444'));
    ctx.fillRect(sx - bw / 2 + 1, sy + 1, (bw - 2) * clamp(h.hp / h.maxHp, 0, 1), 4.5);

    // Name (show remaining timer on 5s Undead Clone!)
    const labelText = h.isUndeadClone ? `${h.name} (${Math.max(0, h.undeadLife).toFixed(1)}s)` : h.name;
    ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.strokeText(labelText, sx, sy - 5);
    ctx.fillStyle = h === myHero ? '#fde047' : (h.isUndeadClone ? '#e9d5ff' : (h.team === 'blue' ? '#bae6fd' : '#fecdd3'));
    ctx.fillText(labelText, sx, sy - 5);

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

    // Crimson Mark Eye (Archer R — uses Blender mark_eye_red.png if loaded!)
    if (h.marked > 0) {
      const pulse = 1 + Math.sin(state.time * 10) * 0.14;
      const eyeTex = getVfx('mark_eye_red');
      ctx.save(); ctx.translate(sx, sy - 27); ctx.scale(pulse, pulse);
      if (eyeTex) {
        ctx.drawImage(eyeTex, -15, -15, 30, 30);
      } else {
        ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // Summoner Command Mark Diamond Sigil (Ấn Chỉ Huy!)
    if (h.commandMark > 0) {
      const pulse = 1 + Math.sin(state.time * 11) * 0.12;
      ctx.save(); ctx.translate(sx, sy - (h.marked > 0 ? 42 : 26)); ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(8, 0); ctx.lineTo(0, 8); ctx.lineTo(-8, 0); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#e879f9'; ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  });

  // 2b. Clean Overhead HP + Shield Bars for Living Summons!
  (state.summons || []).forEach(s => {
    if (s.hp <= 0 || s.ascending) return;
    const hH = (s.height || 50) * (s.scale || 1);
    const sp = engine.world2DToScreen(s.x, s.y - hH - 12);
    const bw = s.kind === 'golem' ? 42 : 30;
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(sp.x - bw * 0.5, sp.y, bw, 5);
    ctx.fillStyle = s.team === 'blue' ? '#38bdf8' : '#fb7185';
    ctx.fillRect(sp.x - bw * 0.5 + 1, sp.y + 1, (bw - 2) * clamp(s.hp / s.maxHp, 0, 1), 3);
    if (s.shield > 0) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sp.x - bw * 0.5 + 1, sp.y - 2, (bw - 2) * clamp(s.shield / 40, 0, 1), 2);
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

  // 5. Exact 4050x1350 Pre-Baked Tactical Mini-map — TOP-RIGHT CORNER (1 drawImage + moving dots!)
  const map = getMap(state.activeMapId);
  const mw = 243, mh = 81, mx = VW - mw - 12, my = 44;
  ctx.save();
  ctx.drawImage(getBakedMiniMap(map, mw, mh), mx, my);

  // Active Wind Updraft Columns on Mini-map (live fade for cycling gusts!)
  if (map.windCurrents && map.windCurrents.length > 0) {
    map.windCurrents.forEach(wc => {
      const str = isWindCurrentActive(wc, state.time);
      if (str <= 0.05) return;
      ctx.fillStyle = map.id === 'farum'
        ? `rgba(253, 224, 71, ${(0.38 * str).toFixed(2)})`
        : `rgba(103, 232, 249, ${(0.42 * str).toFixed(2)})`;
      const wx = mx + ((wc.x - wc.w * 0.5) / WORLD_W) * mw;
      const ww = Math.max(3, (wc.w / WORLD_W) * mw);
      const wy1 = my + (wc.topY / WORLD_H) * mh;
      const wy2 = my + (wc.botY / WORLD_H) * mh;
      ctx.fillRect(wx, wy1, ww, wy2 - wy1);
    });
  }

  // Rideable Cross-Map Dragons (Drake & Sky) on Đảo Thiên Không!
  if (map.id === 'farum' && state.skyDragons && state.skyDragons.length > 0) {
    state.skyDragons.forEach(d => {
      const dx = mx + clamp(d.x / WORLD_W, 0.02, 0.98) * mw;
      const dy = my + clamp(d.topY / WORLD_H, 0.05, 0.95) * mh;
      const isSky = d.species === 'sky';
      ctx.fillStyle = isSky ? '#fb7185' : '#fbbf24';
      ctx.fillRect(dx - 6, dy - 2.2, 12, 4.4);
      ctx.fillStyle = isSky ? '#ffe4e6' : '#fef9c3';
      ctx.fillRect(dx + (d.dir || 1) * 3 - 2, dy - 1.1, 4, 2.2);
    });
  }
  if (map.rideDragons && map.rideDragons.length > 0) {
    map.rideDragons.forEach(drg => {
      const ds = getRideDragonState(drg, state.time);
      const dx = mx + (ds.x / WORLD_W) * mw;
      const dy = my + (ds.y / WORLD_H) * mh;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(dx - 5, dy - 2, 10, 4);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(dx - 3, dy - 1, 6, 2);
    });
  }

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

  // Active Smoke Zones & Summons on Mini-map
  (state.smokeZones || []).forEach(sz => {
    ctx.fillStyle = 'rgba(148,163,184,0.34)';
    ctx.beginPath(); ctx.arc(mx + (sz.x / WORLD_W) * mw, my + (sz.y / WORLD_H) * mh, Math.max(4, (sz.r / WORLD_W) * mw), 0, Math.PI * 2); ctx.fill();
  });
  (state.summons || []).forEach(s => {
    if (s.hp <= 0) return;
    ctx.fillStyle = s.team === 'blue' ? '#7dd3fc' : '#fca5a5';
    ctx.fillRect(mx + (s.x / WORLD_W) * mw - 2, my + (s.y / WORLD_H) * mh - 2, 4, 4);
  });

  // Heroes
  state.heroes.forEach(h => {
    if (h.downed) return;
    if (myHero && h.cls === 'archer' && h.stealthMode !== 'none' && h.team !== myHero.team && h.marked <= 0) return;
    if (myHero && h.cls === 'assassin' && h.inSmokeInvis && h.team !== myHero.team && h.marked <= 0) return;
    ctx.fillStyle = h === myHero ? '#fde047' : (h.team === 'blue' ? '#38bdf8' : '#fb7185');
    ctx.beginPath(); ctx.arc(mx + (h.x / WORLD_W) * mw, my + (h.y / WORLD_H) * mh, h === myHero ? 3.8 : 2.8, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();

  // 5b. Subtle Off-Screen Edge Entry Telegraph for Approaching Farum Cross-Map Dragons (like Farum sky lightning!)
  if (map.id === 'farum' && state.skyDragons && state.skyDragons.length > 0) {
    state.skyDragons.forEach(d => {
      const scr = engine.world2DToScreen(d.x, d.topY);
      const approachingFromLeft = d.dir > 0 && scr.x < 12;
      const approachingFromRight = d.dir < 0 && scr.x > VW - 12;
      if (!approachingFromLeft && !approachingFromRight) return;
      const isSky = d.species === 'sky';
      const ex = approachingFromLeft ? 22 : (VW - 22);
      const ey = clamp(scr.y, 76, VH - 76);
      const pulse = 0.55 + 0.35 * Math.sin(state.time * 12 + (d.phase || 0));
      const dir = approachingFromLeft ? 1 : -1;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = isSky ? '#fda4af' : '#fde047';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - dir * 8, ey - 10);
      ctx.lineTo(ex + dir * 7, ey);
      ctx.lineTo(ex - dir * 8, ey + 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex - dir * 16, ey - 7);
      ctx.lineTo(ex - dir * 4, ey);
      ctx.lineTo(ex - dir * 16, ey + 7);
      ctx.stroke();
      ctx.restore();
    });
  }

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
