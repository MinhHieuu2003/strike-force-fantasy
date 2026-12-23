// Scaled SFH 2023 Vector Renderer, 4-Map Scenery, Blizzard/Thunderstorm/Stealth VFX, Minimap & Announcer

import {
  WORLD_W, WORLD_H, GROUND_Y, INK, CLASSES, HERO_SCALE,
  HERO_SHOULDER_STAND, HERO_SHOULDER_CROUCH,
} from './constants.js';
import { getMap, drawCurrentMap } from './maps.js';
import { state } from './state.js';
import { clamp } from './physics.js';
import { findVanguardUltTarget, findClericCursorTarget } from './combat.js';

function drawRoundRect(ctx, x, y, w, h, r, fill, lw = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
}

function drawCircle(ctx, x, y, r, fill, lw = 3) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
}

function drawHealthPickups(ctx) {
  state.healthPickups.forEach(pk => {
    if (!pk.active) return;
    const py = pk.y + Math.sin(state.time * 4.4 + pk.x) * 5.5;
    ctx.save();
    const glowR = 26 + Math.sin(state.time * 6) * 4;
    const g = ctx.createRadialGradient(pk.x, py, 3, pk.x, py, glowR);
    g.addColorStop(0, 'rgba(167,243,208,0.98)');
    g.addColorStop(0.5, 'rgba(16,185,129,0.52)');
    g.addColorStop(1, 'rgba(16,185,129,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(pk.x, py, glowR, 0, Math.PI * 2); ctx.fill();

    // Glowing emerald orb with crisp white cross (NO text label per v5!)
    drawCircle(ctx, pk.x, py, 13, '#10b981', 3);
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(pk.x - 2.6, py - 7, 5.2, 14);
    ctx.fillRect(pk.x - 7, py - 2.6, 14, 5.2);
    // Specular highlight
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.arc(pk.x - 4.5, py - 4.5, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
}

function drawBlizzardZones(ctx) {
  state.blizzardZones.forEach(bz => {
    const a = Math.min(1, bz.life / 0.65);
    const left = bz.x - bz.halfW;
    const width = bz.halfW * 2;
    ctx.save();

    // Soft icy-blue frost veil column
    const colGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    colGrad.addColorStop(0, `rgba(186,230,253,${(0.28 * a).toFixed(2)})`);
    colGrad.addColorStop(0.55, `rgba(56,189,248,${(0.18 * a).toFixed(2)})`);
    colGrad.addColorStop(1, `rgba(224,242,254,${(0.38 * a).toFixed(2)})`);
    ctx.fillStyle = colGrad;
    ctx.fillRect(left, 0, width, GROUND_Y);

    // Swirling frosty wind ribbons
    ctx.strokeStyle = `rgba(224,242,254,${(0.58 * a).toFixed(2)})`;
    ctx.lineWidth = 3;
    for (let r = 0; r < 6; r++) {
      const ry = ((state.time * 180 + r * 130) % GROUND_Y);
      const rx = left + ((state.time * 90 + r * 85) % width);
      ctx.beginPath();
      ctx.moveTo(rx - 40, ry);
      ctx.quadraticCurveTo(rx, ry - 18, rx + 44, ry + 8);
      ctx.stroke();
    }

    // Crisp 6-pointed sparkling snowflakes & crystalline ice shards
    (bz.flakes || []).forEach(fl => {
      const fx = bz.x + fl.ox;
      const fy = fl.y;
      ctx.save();
      ctx.globalAlpha = a * 0.92;
      ctx.translate(fx, fy);
      ctx.rotate(fl.rot);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.8;
      for (let k = 0; k < 3; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-fl.sz, 0); ctx.lineTo(fl.sz, 0);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, fl.sz * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // Frozen icy ground frost sheen
    ctx.fillStyle = `rgba(186,230,253,${(0.55 * a).toFixed(2)})`;
    ctx.fillRect(left, GROUND_Y - 6, width, 8);
    ctx.restore();
  });
}

function drawThunderStrikes(ctx) {
  state.thunderStrikes.forEach(ts => {
    ctx.save();
    if (!ts.struck) {
      // Dark crackling storm cloud top + fast glowing electric telegraph ring!
      const prog = clamp(1 - ts.delay / 0.65, 0, 1);
      ctx.fillStyle = `rgba(88, 28, 135, ${(0.35 + prog * 0.4).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(ts.x, 38, 65, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Vertical faint ion channel warning
      ctx.strokeStyle = `rgba(192, 132, 252, ${(0.25 + prog * 0.55).toFixed(2)})`;
      ctx.lineWidth = 2 + prog * 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.moveTo(ts.x, 45); ctx.lineTo(ts.x, GROUND_Y); ctx.stroke();
      ctx.setLineDash([]);
      // Ground ring
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(ts.x, GROUND_Y - 2, 42 * (1.2 - prog * 0.5), 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ts.flashLife > 0) {
      // Blinding electric sky-to-ground impact beam glow!
      const a = ts.flashLife / 0.36;
      const g = ctx.createLinearGradient(ts.x - 42, 0, ts.x + 42, 0);
      g.addColorStop(0, 'rgba(168,85,247,0)');
      g.addColorStop(0.35, `rgba(168,85,247,${(0.55 * a).toFixed(2)})`);
      g.addColorStop(0.5, `rgba(255,255,255,${(0.95 * a).toFixed(2)})`);
      g.addColorStop(0.65, `rgba(56,189,248,${(0.55 * a).toFixed(2)})`);
      g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ts.x - 42, 0, 84, GROUND_Y);
    }
    ctx.restore();
  });
}

function drawHero(ctx, h, alphaOverride = 1) {
  const isEnemy = state.myHero && h.team !== state.myHero.team;

  // v5 Archer Vô Hình: 100% invisible on enemy screens unless Marked!
  if (h.cls === 'archer' && h.stealthMode === 'invisible' && isEnemy && h.marked <= 0) {
    return;
  }

  // v5 Archer Tàng Hình (crouch-walking after Vô Hình): faint shimmer (~14%) to enemies!
  const isEnemyStealth = h.cls === 'archer' && h.stealthMode === 'stealth' && isEnemy && h.marked <= 0;
  let stealthAlpha = 1;
  if (h.cls === 'archer' && h.marked <= 0) {
    if (h.stealthMode === 'invisible') stealthAlpha = 0.34; // self/ally ghostly view
    else if (h.stealthMode === 'stealth') stealthAlpha = isEnemyStealth ? 0.14 : 0.54;
  }

  ctx.save();
  ctx.globalAlpha = alphaOverride * stealthAlpha;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath(); ctx.ellipse(h.x, h.y + 1.5, 16, 4.2, 0, 0, Math.PI * 2); ctx.fill();

  // Downed state
  if (h.downed) {
    ctx.save();
    ctx.translate(h.x, h.y - 10);
    ctx.scale(HERO_SCALE, HERO_SCALE);
    ctx.rotate(h.facing * -1.35);
    drawRoundRect(ctx, -14, -36, 28, 32, 7, h.team === 'blue' ? '#38bdf8' : '#f43f5e', 3.2);
    drawCircle(ctx, 0, -48, 14, '#cbd5e1', 3.2);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    const msg = state.myHero && h.team === state.myHero.team
      ? `⚠️ GỤC (${h.downedTimer.toFixed(1)}s) • Tu Sĩ R cứu!`
      : `💀 GỤC (${h.downedTimer.toFixed(1)}s)`;
    ctx.strokeText(msg, h.x, h.y - 34);
    ctx.fillStyle = '#fde047';
    ctx.fillText(msg, h.x, h.y - 34);
    ctx.restore();
    return;
  }

  // Archer Sniper Sightline Cone (visible to own team while Vô Hình or Tàng Hình)
  if (state.myHero && h.cls === 'archer' && h.stealthMode !== 'none' && !isEnemy && alphaOverride === 1) {
    ctx.save();
    ctx.globalAlpha = h.stealthMode === 'invisible' ? 0.28 : 0.18;
    ctx.translate(h.x, h.y - (h.crouching ? HERO_SHOULDER_CROUCH : HERO_SHOULDER_STAND));
    ctx.rotate(h.aimAngle);
    const g = ctx.createLinearGradient(0, 0, 680, 0);
    g.addColorStop(0, '#2dd4bf'); g.addColorStop(1, 'rgba(45,212,191,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(680, -40); ctx.lineTo(680, 40); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 1.8; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(680, 0); ctx.stroke();
    ctx.restore();
  }

  // Scaled Hero Coordinate Frame (HERO_SCALE = 0.76 -> fits doorways & bridges proportionally!)
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.scale(h.facing * HERO_SCALE * (h.squashX || 1), HERO_SCALE * (h.squashY || 1));

  if (h.rollTimer > 0) {
    const p = 1 - h.rollTimer / 0.32;
    ctx.translate(0, -24);
    ctx.rotate(p * Math.PI * 2 * (h.rollDir * h.facing));
    ctx.translate(0, 24);
  }

  const crouchDrop = h.crouching ? 15 : 0;
  const isMoving = Math.abs(h.vx) > 22 && h.onGround && h.rollTimer <= 0 && h.freeze <= 0 && h.spawnPrepTimer <= 0;
  const bodyY = -36 + crouchDrop - (isMoving ? Math.abs(Math.sin(h.runPhase)) * 5.5 : 0) + (h.freeze > 0 ? 0 : Math.sin(state.time * 4 + h.id) * 1);
  const lean = isMoving ? 0.14 : (h.crouching ? 0.18 : 0.04);
  const teamAccent = h.team === 'blue' ? '#2563eb' : '#dc2626';
  const pal = {
    vanguard: { armor: '#94a3b8', armorDark: '#475569', accent: teamAccent, trim: '#f59e0b', pants: '#334155', boot: '#1e293b', skin: '#e2b690' },
    mage:     { armor: h.team === 'blue' ? '#4c1d95' : '#7f1d1d', armorDark: '#2e1065', accent: teamAccent, trim: '#fbbf24', pants: '#1e1b4b', boot: '#312e81', skin: '#e2b690' },
    cleric:   { armor: '#f8fafc', armorDark: '#cbd5e1', accent: h.team === 'blue' ? '#10b981' : '#f43f5e', trim: '#f59e0b', pants: '#4d5d46', boot: '#3f3a2f', skin: '#e2b690' },
    archer:   { armor: h.team === 'blue' ? '#166534' : '#7c2d12', armorDark: '#14532d', accent: teamAccent, trim: '#d97706', pants: '#334155', boot: '#451a03', skin: '#e2b690' },
  }[h.cls];

  // Back Gear
  ctx.save(); ctx.translate(-8, bodyY - 8); ctx.rotate(lean);
  if (h.cls === 'cleric') {
    drawRoundRect(ctx, -27, -20, 25, 39, 8, '#f8fafc', 3.4);
    drawRoundRect(ctx, -24, 0, 19, 15, 4, '#ffffff', 2.4);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-16.5, 2.5, 4.5, 10); ctx.fillRect(-19.5, 5.5, 10.5, 4.5);
  } else if (h.cls === 'archer') {
    ctx.save(); ctx.rotate(-0.32);
    drawRoundRect(ctx, -15, -23, 14, 34, 5, '#78350f', 3);
    [-12, -7, -2].forEach((ax, idx) => {
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(ax, -23); ctx.lineTo(ax - 1 + idx, -33); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.ellipse(ax - 1 + idx, -34, 3, 5, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  } else if (h.cls === 'mage') {
    const wave = Math.sin(state.time * 7) * (isMoving ? 8 : 3);
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(-22, 2, -28 - wave * 0.4, 26); ctx.lineTo(-8, 24); ctx.closePath();
    ctx.fillStyle = pal.armor; ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
    const oy = -26 + Math.sin(state.time * 5) * 4;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(-21, oy - 8); ctx.lineTo(-15, oy); ctx.lineTo(-21, oy + 8); ctx.lineTo(-27, oy); ctx.closePath();
    ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
  } else if (h.cls === 'vanguard') {
    ctx.beginPath(); ctx.moveTo(-2, -16); ctx.lineTo(-22, 20); ctx.lineTo(-4, 18); ctx.closePath();
    ctx.fillStyle = pal.accent; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();

  // Legs
  [false, true].forEach(isFront => {
    const phase = isMoving ? h.runPhase + (isFront ? 0 : Math.PI) : 0;
    const strideX = isMoving ? Math.sin(phase) * 13 : (isFront ? 9 : -9);
    const liftY = isMoving ? Math.max(0, -Math.cos(phase)) * 9 : (!h.onGround ? (isFront ? 7 : 2) : 0);
    const hipX = isFront ? 5 : -6, hipY = bodyY + 14;
    const footX = strideX + (h.crouching ? (isFront ? 7 : -5) : 0), footY = -4 - liftY;
    const kneeX = (hipX + footX) * 0.5 + (h.crouching ? 10 : 6), kneeY = (hipY + footY) * 0.5 + (h.crouching ? 4 : -1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 14.5;
    ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
    ctx.strokeStyle = isFront ? pal.pants : '#1e293b'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
    drawCircle(ctx, kneeX + 2, kneeY, 5.8, isFront ? '#e2e8f0' : '#64748b', 2.4);
    drawRoundRect(ctx, footX - 6, footY - 5, 18, 10, 4, pal.boot, 2.8);
  });

  // Torso, Head & Weapon
  ctx.save(); ctx.translate(0, bodyY); ctx.rotate(lean);
  drawRoundRect(ctx, -15, -18, 30, 35, 8, h.hitFlash > 0 ? '#ffffff' : pal.armor, 3.4);
  ctx.fillStyle = pal.armorDark; ctx.beginPath(); ctx.roundRect(-13, -15, 10, 29, 4); ctx.fill();
  drawRoundRect(ctx, -16, 6, 32, 7, 3, '#1e293b', 2.4);
  drawRoundRect(ctx, -4, 5, 8, 9, 2, pal.trim, 2.2);
  if (h.cls === 'vanguard') {
    drawRoundRect(ctx, -4, -14, 13, 21, 3, pal.accent, 2.4);
    drawCircle(ctx, -6, -12, 11, '#cbd5e1', 3.2);
  } else if (h.cls === 'cleric') {
    drawCircle(ctx, -4, -10, 9.5, '#ffffff', 3);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-6, -14.5, 4, 9); ctx.fillRect(-8.5, -12, 9, 4);
  }

  // Head
  ctx.save(); ctx.translate(2, -30);
  const localAim = Math.atan2(Math.sin(h.aimAngle), Math.abs(Math.cos(h.aimAngle)));
  ctx.rotate(clamp(localAim * 0.32, -0.26, 0.26));
  drawCircle(ctx, 0, 0, 17, pal.skin, 3.4);
  if (h.cls === 'vanguard') {
    drawRoundRect(ctx, -18, -19, 36, 34, 11, '#cbd5e1', 3.6);
    ctx.beginPath(); ctx.moveTo(-11, -18); ctx.quadraticCurveTo(0, -34, 14, -19); ctx.closePath();
    ctx.fillStyle = pal.accent; ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
    drawRoundRect(ctx, -2, -6, 18, 7.5, 3, '#0f172a', 2.2);
    drawRoundRect(ctx, 6, -6, 5.5, 17, 2, '#0f172a', 2);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(5, -4, 6.5, 3);
  } else if (h.cls === 'mage') {
    drawRoundRect(ctx, -13, 1, 28, 14, 5, '#1e1b4b', 3);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(-9, -8, 24, 9);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(4, -3, 3, 0, Math.PI * 2); ctx.arc(12, -3, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-25, -7); ctx.quadraticCurveTo(0, -13, 25, -6); ctx.lineTo(18, -12); ctx.lineTo(-20, -12); ctx.closePath();
    ctx.fillStyle = pal.armor; ctx.fill(); ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-17, -11); ctx.lineTo(-5, -38); ctx.lineTo(-20, -30); ctx.lineTo(17, -10); ctx.closePath();
    ctx.fillStyle = pal.armor; ctx.fill(); ctx.stroke();
    drawRoundRect(ctx, -15, -15, 30, 5.5, 2, '#f59e0b', 2.4);
  } else if (h.cls === 'cleric') {
    drawRoundRect(ctx, -18, -18, 36, 34, 12, '#ffffff', 3.6);
    drawRoundRect(ctx, -4, -7, 20, 9.5, 3, '#1e293b', 2.6);
    drawRoundRect(ctx, -5, 3, 21, 12, 5, '#f1f5f9', 3);
    ctx.fillStyle = pal.accent; ctx.fillRect(4, -15, 4, 10); ctx.fillRect(1, -12, 10, 4);
    drawCircle(ctx, -6, -3, 6, '#f59e0b', 2.6);
  } else if (h.cls === 'archer') {
    ctx.beginPath(); ctx.moveTo(-22, 6); ctx.lineTo(-20, -15); ctx.quadraticCurveTo(-4, -25, 18, -11); ctx.lineTo(17, 13); ctx.lineTo(-17, 13); ctx.closePath();
    ctx.fillStyle = pal.armor; ctx.fill(); ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
    drawRoundRect(ctx, -2, -7, 18, 9.5, 3, '#0f172a', 2.6);
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(9.5, -2, 3, 0, Math.PI * 2); ctx.fill();
    drawRoundRect(ctx, -3, 3, 19, 11, 5, '#334155', 2.8);
  }
  ctx.restore();

  // Weapon & Arms
  ctx.save(); ctx.translate(4, -4); ctx.rotate(clamp(localAim, -1.25, 1.25));
  const wId = CLASSES[h.cls].weapons[h.weaponIdx].id;
  const swing = h.attackAnim > 0 ? Math.sin((h.attackAnim / (h.attackAnimMax || 0.3)) * Math.PI) : 0;

  if (h.cls === 'vanguard') {
    if (wId === 'sword') {
      ctx.save(); ctx.rotate(h.blocking ? -0.6 : -0.45 + swing * 1.65);
      drawRoundRect(ctx, 8, -3.5, 13, 7, 2.5, '#78350f', 2.6);
      drawRoundRect(ctx, 18, -11, 5.5, 22, 2, '#f59e0b', 2.6);
      ctx.beginPath(); ctx.moveTo(23.5, -6.5); ctx.lineTo(54, -4.5); ctx.lineTo(62, 0); ctx.lineTo(54, 4.5); ctx.lineTo(23.5, 6.5); ctx.closePath();
      ctx.fillStyle = '#e2e8f0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.restore();
    } else if (wId === 'spear') {
      const thrust = swing * 34;
      drawRoundRect(ctx, -14 + thrust, -3, 82, 6, 3, '#78350f', 3);
      ctx.beginPath(); ctx.moveTo(64 + thrust, -7.5); ctx.lineTo(92 + thrust, 0); ctx.lineTo(64 + thrust, 7.5); ctx.closePath();
      ctx.fillStyle = '#e2e8f0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    } else if (wId === 'hammer') {
      ctx.save(); ctx.rotate(-0.85 + swing * 2.15);
      drawRoundRect(ctx, -4, -3.5, 48, 7, 3, '#78350f', 3);
      drawRoundRect(ctx, 36, -20, 24, 40, 5, '#94a3b8', 3.6);
      drawRoundRect(ctx, 39, -20, 18, 9, 2, '#f59e0b', 2.4);
      drawRoundRect(ctx, 39, 11, 18, 9, 2, '#f59e0b', 2.4);
      ctx.restore();
    }
    ctx.save(); ctx.translate(h.blocking ? 25 : 15, 4);
    const sc = h.blocking ? 1.12 : 0.92; ctx.scale(sc, sc);
    ctx.beginPath(); ctx.moveTo(-9, -22); ctx.lineTo(11, -18); ctx.lineTo(11, 11); ctx.lineTo(0, 24); ctx.lineTo(-9, 13); ctx.closePath();
    ctx.fillStyle = pal.accent; ctx.fill(); ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke();
    drawRoundRect(ctx, -3.5, -14, 9, 25, 2.5, '#cbd5e1', 2.2);
    if (h.blocking) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(8, 0, 29, -0.8, 0.8); ctx.stroke();
    }
    ctx.restore();
    drawCircle(ctx, 10, 2, 7, '#cbd5e1', 2.8);
  } else if (h.cls === 'mage') {
    const ec = wId === 'staff_fire' ? '#f97316' : wId === 'staff_ice' ? '#38bdf8' : '#c084fc';
    ctx.save(); ctx.rotate(-0.15 + swing * 0.35);
    drawRoundRect(ctx, -10, -3, 58, 6, 3, '#581c87', 3);
    drawCircle(ctx, 49, 0, 10, '#f59e0b', 2.8);
    drawCircle(ctx, 49, 0, 6.8, ec, 2.2);
    ctx.restore();
    drawCircle(ctx, 11, 2, 6.5, '#312e81', 2.6);
  } else if (h.cls === 'cleric') {
    const gc = wId === 'tome_light' ? '#fde047' : wId === 'tome_wave' ? '#34d399' : '#c084fc';
    drawCircle(ctx, 15, 4, 6.5, '#f8fafc', 2.8);
    ctx.save(); ctx.translate(32, -3 + Math.sin(state.time * 6) * 3); ctx.rotate(-0.12 - swing * 0.25);
    drawRoundRect(ctx, -12, -14, 24, 28, 3.5, '#f59e0b', 3.2);
    drawRoundRect(ctx, -9, -11, 8, 22, 2, '#fffbeb', 1.8);
    drawRoundRect(ctx, 1, -11, 8, 22, 2, '#fffbeb', 1.8);
    ctx.fillStyle = gc; ctx.fillRect(-2, -9, 4, 18);
    ctx.restore();
  } else if (h.cls === 'archer') {
    if (wId === 'crossbow') {
      drawRoundRect(ctx, 2, -4, 34, 8, 3, '#78350f', 3);
      drawRoundRect(ctx, 24, -15, 7, 30, 3, '#475569', 3);
      if (h.xbowAmmo > 0 && h.xbowReload <= 0) {
        ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(42, 0); ctx.stroke();
      }
      drawCircle(ctx, 12, 3, 5.8, '#451a03', 2.6); drawCircle(ctx, 24, 3, 5.8, '#451a03', 2.6);
    } else {
      const isLong = wId === 'longbow', bowH = isLong ? 28 : 20;
      const pull = isLong ? (4 + h.bowCharge * 17) : (swing > 0 ? 11 : 4);
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(21, -bowH); ctx.lineTo(19 - pull, 0); ctx.lineTo(21, bowH); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 8.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(21, -bowH); ctx.quadraticCurveTo(36, 0, 21, bowH); ctx.stroke();
      ctx.strokeStyle = isLong ? '#b45309' : '#15803d'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(21, -bowH); ctx.quadraticCurveTo(36, 0, 21, bowH); ctx.stroke();
      ctx.strokeStyle = h.bowCharge > 0.8 ? '#fbbf24' : '#f8fafc'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(19 - pull, 0); ctx.lineTo(42 - pull * 0.4, 0); ctx.stroke();
      drawCircle(ctx, 23, 0, 5.8, '#451a03', 2.6); drawCircle(ctx, 17 - pull, 0, 5.8, '#451a03', 2.6);
    }
  }
  ctx.restore(); // end weapon
  ctx.restore(); // end torso
  ctx.restore(); // end scaled hero frame

  // 5s Spawn Prep Invulnerable Golden Sanctuary Bubble!
  if (h.spawnPrepTimer > 0 && alphaOverride === 1) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    const g = ctx.createRadialGradient(h.x, h.y - 32, 8, h.x, h.y - 32, 38);
    g.addColorStop(0, 'rgba(254,240,138,0.08)');
    g.addColorStop(1, 'rgba(250,204,21,0.42)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(h.x, h.y - 32, 38, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(h.x, h.y - 32, 38, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    const txt = `🛡️ BẤT TỬ ${h.spawnPrepTimer.toFixed(1)}s`;
    ctx.strokeText(txt, h.x, h.y - 95); ctx.fillStyle = '#fde047'; ctx.fillText(txt, h.x, h.y - 95);
    ctx.restore();
  }

  // Freeze & Burn Overlays
  if (h.freeze > 0 && alphaOverride === 1) {
    ctx.save();
    ctx.fillStyle = 'rgba(125,211,252,0.48)'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.roundRect(h.x - 19, h.y - 68, 38, 68, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (h.burn > 0 && alphaOverride === 1) {
    ctx.save();
    ctx.fillStyle = 'rgba(249,115,22,0.58)';
    ctx.beginPath(); ctx.arc(h.x + Math.sin(state.time * 16) * 5, h.y - 42, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Overhead HP bar, Name, Stealth/Reload Bars, Stun Stars & Mark Eye
  if ((!isEnemyStealth || h.marked > 0) && alphaOverride === 1) {
    ctx.globalAlpha = 1;
    const bw = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.68)'; ctx.fillRect(h.x - bw / 2, h.y - 78, bw, 5.5);
    ctx.fillStyle = h.team === 'blue' ? '#38bdf8' : '#ef4444';
    ctx.fillRect(h.x - bw / 2 + 1, h.y - 77, (bw - 2) * (h.hp / h.maxHp), 3.5);

    ctx.font = 'bold 9.5px sans-serif'; ctx.textAlign = 'center';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.strokeText(h.name, h.x, h.y - 82);
    ctx.fillStyle = h === state.myHero ? '#fde047' : (h.team === 'blue' ? '#bae6fd' : '#fecdd3');
    ctx.fillText(h.name, h.x, h.y - 82);

    // Charge / Reload / Crouch-to-Invisible 2s progress bar
    let rp = null, rc = '#fbbf24';
    if (h.chargingBow) { rp = h.bowCharge; rc = h.bowCharge > 0.85 ? '#f59e0b' : '#22c55e'; }
    else if (h.cls === 'archer' && !isEnemy && h.crouchStillTimer > 0.05 && h.stealthMode !== 'invisible') {
      rp = h.crouchStillTimer / 2.0; rc = '#2dd4bf';
    } else if (h.cls === 'archer') {
      const wId = CLASSES.archer.weapons[h.weaponIdx].id;
      if (wId === 'longbow' && h.longReload > 0) { rp = 1 - h.longReload / 1.0; rc = '#fde047'; }
      else if (wId === 'crossbow' && h.xbowReload > 0) { rp = 1 - h.xbowReload / 3.0; rc = '#fb7185'; }
      else if (wId === 'shortbow' && h.shortReload > 0) { rp = 1 - h.shortReload / 3.0; rc = '#38bdf8'; }
    }
    if (rp !== null) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(h.x - 22, h.y - 93, 44, 4.5);
      ctx.fillStyle = rc; ctx.fillRect(h.x - 21, h.y - 92, 42 * clamp(rp, 0, 1), 2.5);
    }

    if (h.cls === 'archer' && !isEnemy && h.stealthMode !== 'none') {
      ctx.font = 'bold 9px sans-serif';
      ctx.fillStyle = h.stealthMode === 'invisible' ? '#5eead4' : '#93c5fd';
      ctx.strokeText(h.stealthMode === 'invisible' ? '👻 VÔ HÌNH' : '🌫️ TÀNG HÌNH', h.x, h.y - 98);
      ctx.fillText(h.stealthMode === 'invisible' ? '👻 VÔ HÌNH' : '🌫️ TÀNG HÌNH', h.x, h.y - 98);
    }

    if (h.stun > 0) {
      for (let k = 0; k < 3; k++) {
        const a = state.time * 6 + k * (Math.PI * 2 / 3);
        drawCircle(ctx, h.x + Math.cos(a) * 14, h.y - 69 + Math.sin(a) * 3.5, 3.2, '#facc15', 1.6);
      }
    }
    if (h.antiHeal > 0 || h.burn > 0) {
      ctx.font = 'bold 9px sans-serif'; ctx.fillStyle = '#fb7185';
      ctx.fillText('💔-30%', h.x + 30, h.y - 74);
    }
    if (h.marked > 0) {
      const pulse = 1 + Math.sin(state.time * 10) * 0.14;
      ctx.save(); ctx.translate(h.x, h.y - 102); ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2); ctx.stroke();
      drawCircle(ctx, 0, 0, 3.6, '#f43f5e', 1.4);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function renderGame(ctx) {
  if (state.screen !== 'game') return;
  const { VW, VH, cam, mouse, myHero } = state;

  ctx.save();
  ctx.clearRect(0, 0, VW, VH);
  ctx.translate(VW * 0.5, VH * 0.5);
  ctx.scale(cam.zoom, cam.zoom);
  const sx = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake : 0;
  const sy = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake : 0;
  ctx.translate(-cam.x + sx, -cam.y + sy);

  // 1. Active Map & Pickups
  drawCurrentMap(ctx, state.activeMapId, cam, state.time);
  drawHealthPickups(ctx);

  // 2. Cleric Q (Vùng đất thần thánh)
  state.healCircles.forEach(c => {
    ctx.save();
    const a = Math.min(1, c.life);
    ctx.globalAlpha = a * 0.34;
    ctx.fillStyle = c.team === 'blue' ? '#10b981' : '#a855f7';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, 14, 0, 0, Math.PI * 2); ctx.stroke();
    for (let k = -2; k <= 2; k++) {
      const px = c.x + k * 30, py = c.y - 10 - ((state.time * 40 + k * 23) % 42);
      ctx.fillStyle = k % 2 === 0 ? '#34d399' : '#c084fc';
      ctx.fillRect(px - 2, py - 5, 4, 10); ctx.fillRect(px - 5, py - 2, 10, 4);
    }
    ctx.restore();
  });

  // 3. Cleric R (Ước Nguyện) Revival Beams & Angel Wings
  state.reviveBeams.forEach(b => {
    const a = b.life / b.maxLife;
    ctx.save(); ctx.globalAlpha = a * 0.76;
    const g = ctx.createLinearGradient(b.x - 36, 0, b.x + 36, 0);
    g.addColorStop(0, 'rgba(250,204,21,0)'); g.addColorStop(0.5, '#fef08a'); g.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = g; ctx.fillRect(b.x - 38, 0, 76, b.y);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
    [-1, 1].forEach(side => {
      ctx.beginPath(); ctx.moveTo(b.x, b.y - 42);
      ctx.quadraticCurveTo(b.x + side * 38, b.y - 78, b.x + side * 54, b.y - 36);
      ctx.quadraticCurveTo(b.x + side * 26, b.y - 34, b.x, b.y - 30);
      ctx.stroke();
    });
    ctx.restore();
  });

  // 4. Targeting Reticles for Vanguard R (Xung phong) & Cleric R (Ước Nguyện)
  if (myHero && !myHero.downed && myHero.spawnPrepTimer <= 0) {
    if (myHero.cls === 'vanguard' && myHero.cdR <= 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.28)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(myHero.x, myHero.y - 34, CLASSES.vanguard.ultRange, 0, Math.PI * 2); ctx.stroke();
      const lockEn = findVanguardUltTarget(myHero, mouse.wx, mouse.wy);
      if (lockEn) {
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.8; ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(lockEn.x, lockEn.y - 34, 28 + Math.sin(state.time * 10) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
        ctx.strokeText('R: XUNG PHONG!', lockEn.x, lockEn.y - 68);
        ctx.fillStyle = '#facc15'; ctx.fillText('R: XUNG PHONG!', lockEn.x, lockEn.y - 68);
      }
      ctx.restore();
    } else if (myHero.cls === 'cleric') {
      const tgt = findClericCursorTarget(myHero, mouse.wx, mouse.wy);
      if (tgt) {
        ctx.save();
        ctx.strokeStyle = myHero.cdR <= 0 ? '#facc15' : '#94a3b8'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(tgt.x, tgt.y - 34, 28 + Math.sin(state.time * 8) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fde047';
        ctx.fillText(tgt.downed ? 'R: ƯỚC NGUYỆN (Hồi sinh)' : 'R: ƯỚC NGUYỆN (Cứu)', tgt.x, tgt.y - 66);
        ctx.restore();
      }
    }
  }

  // 5. Heroes
  state.heroes.forEach(h => {
    (h.afterimages || []).forEach(ai => drawHero(ctx, { ...h, x: ai.x, y: ai.y, facing: ai.facing, rollTimer: 0, downed: false }, (ai.life / ai.maxLife) * 0.42));
    drawHero(ctx, h, 1);
  });

  // 6. Shield Walls (Tường chắn)
  state.shieldWalls.forEach(sw => {
    const a = Math.min(1, sw.life);
    ctx.save();
    ctx.globalAlpha = a * 0.38;
    ctx.fillStyle = sw.team === 'blue' ? '#38bdf8' : '#fb7185';
    ctx.fillRect(sw.x - 8, sw.y - sw.h, 16, sw.h);
    ctx.globalAlpha = a;
    drawRoundRect(ctx, sw.x - 6, sw.y - sw.h, 12, sw.h, 4, sw.team === 'blue' ? 'rgba(56,189,248,0.45)' : 'rgba(251,113,133,0.45)', 2.8);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.2;
    for (let y = sw.y - sw.h + 16; y < sw.y - 10; y += 20) {
      ctx.beginPath();
      ctx.moveTo(sw.x - sw.facing * 3.5, y - 4.5);
      ctx.lineTo(sw.x + sw.facing * 4.5, y);
      ctx.lineTo(sw.x - sw.facing * 3.5, y + 4.5);
      ctx.stroke();
    }
    ctx.restore();
  });

  // 7. Blizzard Zones & Thunder Strikes (Mage Ice & Lightning Ultimates!)
  drawBlizzardZones(ctx);
  drawThunderStrikes(ctx);

  // 8. Shockwaves
  state.shockwaves.forEach(s => {
    ctx.save(); ctx.globalAlpha = s.life / s.maxLife;
    ctx.strokeStyle = s.color; ctx.lineWidth = 4.2;
    ctx.beginPath();
    if (s.arc) ctx.arc(s.x, s.y, s.r, s.dir > 0 ? -1.1 : Math.PI - 1.1, s.dir > 0 ? 1.1 : Math.PI + 1.1);
    else ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.stroke(); ctx.restore();
  });

  // 9. Lightning Arcs (Staff + Thunderstorm!)
  state.lightningArcs.forEach(arc => {
    ctx.save(); ctx.globalAlpha = arc.life / arc.maxLife; ctx.lineJoin = 'round';
    ctx.strokeStyle = arc.color || '#38bdf8'; ctx.lineWidth = arc.width || 6.5;
    ctx.beginPath();
    arc.pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else {
        const prev = arc.pts[idx - 1];
        ctx.lineTo((prev.x + pt.x) * 0.5 + (Math.random() - 0.5) * 24, (prev.y + pt.y) * 0.5 + (Math.random() - 0.5) * 24);
        ctx.lineTo(pt.x, pt.y);
      }
    });
    ctx.stroke();
    ctx.strokeStyle = arc.coreColor || '#fef08a'; ctx.lineWidth = (arc.width || 6.5) * 0.42;
    ctx.stroke();
    ctx.restore();
  });

  // 10. Projectiles
  state.projectiles.forEach(p => {
    ctx.save();
    if (p.kind === 'arrow' || p.kind === 'xbow_bolt' || p.kind === 'mark_arrow') {
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.strokeStyle = INK; ctx.lineWidth = p.kind === 'xbow_bolt' ? 5.5 : 4.2;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(11, 0); ctx.stroke();
      ctx.strokeStyle = p.color; ctx.lineWidth = p.kind === 'xbow_bolt' ? 3 : 2.2;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(11, 0); ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(7, -4); ctx.lineTo(7, 4); ctx.closePath(); ctx.fill();
    } else if (p.kind === 'meteor') {
      ctx.strokeStyle = 'rgba(249,115,22,0.55)'; ctx.lineWidth = 15; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.14, p.y - p.vy * 0.14); ctx.stroke();
      drawCircle(ctx, p.x, p.y, p.r, '#ea580c', 3);
      drawCircle(ctx, p.x - 3, p.y - 3, p.r * 0.5, '#fde047', 0);
    } else if (p.kind === 'icebolt') {
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-4, -6); ctx.lineTo(-10, 0); ctx.lineTo(-4, 6); ctx.closePath();
      ctx.fillStyle = '#38bdf8'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    } else if (p.kind === 'holy_beam') {
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      drawRoundRect(ctx, -14, -4, 28, 8, 4, '#fde047', 2.2);
    } else {
      drawCircle(ctx, p.x, p.y, p.r, p.color, 2.4);
    }
    ctx.restore();
  });

  // 11. Particles & Floating Combat Texts
  state.particles.forEach(pt => {
    ctx.save(); ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  });
  state.floatingTexts.forEach(ft => {
    ctx.save(); ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.font = `900 ${ft.size}px sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 3.2; ctx.strokeStyle = INK;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  });

  ctx.restore(); // end world camera space

  // --- SCREEN-SPACE OVERLAYS ---

  // 12. Epic Killstreak Announcer Banner (DOUBLE KILL / TRIPLE KILL / CLEAN!)
  if (state.announcerBanner) {
    const ab = state.announcerBanner;
    const fadeIn = clamp((ab.maxLife - ab.life) / 0.18, 0, 1);
    const fadeOut = clamp(ab.life / 0.45, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);
    const popScale = 1.28 - 0.28 * fadeIn;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(VW * 0.5, 92);
    ctx.scale(popScale, popScale);
    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.strokeStyle = ab.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-190, -28, 380, 62, 14); ctx.fill(); ctx.stroke();
    ctx.font = '900 26px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = INK;
    ctx.strokeText(ab.title, 0, 4);
    ctx.fillStyle = ab.color; ctx.fillText(ab.title, 0, 4);
    ctx.font = '700 11.5px sans-serif';
    ctx.fillStyle = '#f8fafc'; ctx.fillText(ab.sub, 0, 23);
    ctx.restore();
  }

  // 13. Sloped Mini-map (bottom-right)
  const map = getMap(state.activeMapId);
  const mw = 186, mh = 58, mx = VW - mw - 12, my = VH - mh - 12;
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.82)'; ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 8); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(203,168,122,0.85)'; ctx.lineWidth = 2;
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
    ctx.beginPath(); ctx.arc(mx + (pk.x / WORLD_W) * mw, my + (pk.y / WORLD_H) * mh, 3, 0, Math.PI * 2); ctx.fill();
  });
  state.heroes.forEach(h => {
    if (h.downed) return;
    if (myHero && h.cls === 'archer' && h.stealthMode !== 'none' && h.team !== myHero.team && h.marked <= 0) return;
    ctx.fillStyle = h === myHero ? '#fde047' : (h.team === 'blue' ? '#38bdf8' : '#fb7185');
    ctx.beginPath(); ctx.arc(mx + (h.x / WORLD_W) * mw, my + (h.y / WORLD_H) * mh, h === myHero ? 3.6 : 2.6, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();

  // 14. Crisp SFH Crosshair at Mouse
  ctx.save();
  ctx.translate(mouse.sx, mouse.sy);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.moveTo(-15, 0); ctx.lineTo(-6, 0); ctx.moveTo(6, 0); ctx.lineTo(15, 0);
  ctx.moveTo(0, -15); ctx.lineTo(0, -6); ctx.moveTo(0, 6); ctx.lineTo(0, 15);
  ctx.stroke();
  ctx.restore();
}
