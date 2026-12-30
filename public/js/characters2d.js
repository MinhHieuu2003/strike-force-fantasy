// v14 Hand-Inked 2D Articulated Hero Renderer — Faithful Non-Chibi Reference Proportions & Custom Class Animations!
// Matches E:\Games\Game Vibe Code\Ảnh nhân vật\ (Tiên phong, Pháp sư, Cung thủ, Tu six, Sát thủ, Triệu hồi sư)
// - True 2-segment articulated legs (hip -> knee -> shin -> armored boot/foot) with realistic running gait & 1-knee crouch!
// - True 2-segment articulated arms (shoulder -> elbow -> forearm -> hand) manipulating every weapon naturally!
// - Vanguard: Sword Q dash crescent slash, Sword R 360° horizontal whirlwind, Spear R pull-back windup & hurl,
//             Hammer Q arm throw swing, Hammer R horizontal SUPERMAN FLIGHT holding hammer straight ahead!
// - Mage    : R floating cast raises BOTH hands tightly gripping staff straight UP to the sky!
// - Archer  : 1 hand grips bow, 1 hand draws bowstring; stealth cyan rim + golden goggle gleam!
// - Cleric  : Tia Sáng & Sóng Âm = 1 hand open Holy Book + 1 hand casts; Ném Thuốc = 1 hand open Book + 1 hand holds purple potion!
//             Q & R skills snap the Book CLOSED then immediately burst WIDE OPEN (+ Blender golden angel wings on R)!
// - Assassin: Sleek non-chibi shinobi! Dual Daggers in BOTH hands; Katana Q immediately sheathes blade (1 hand scabbard, 1 hand hilt)
//             and flashes out on parry; Katana R windup crouches LOW with BOTH hands gripping hilt before forward slash!
// - Summoner: Graceful non-chibi Victorian maiden! Runestone & Beast Staff held with BOTH hands & blaze brightly when summoning;
//             Necronomicon held like Cleric (open book + close-open snap on Q/R)!

import { profile, INK, CLASSES } from './constants.js';
import { state } from './state.js';
import { getVfx } from './assets2d.js';
import { drawWarHammer, drawWeaponSprite, tryDrawCutoutRig2D, tryDrawBlenderSheet2D, tryDrawStep1Sprite2D } from './rigAssets2d.js';

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Overhead rotating 3D-perspective magic circle for Mage (0.75s Ult channel) & Cleric (instant R)
function drawOverheadMagicCircle(ctx, texKey, glowSpr, yOff, scaleIn, fade, time, size = 88) {
  const tex = getVfx(texKey);
  if (!tex && !glowSpr) return;
  const s = 0.28 + 0.72 * Math.max(0, Math.min(1, scaleIn));
  const a = Math.max(0, Math.min(1, fade));
  ctx.save();
  ctx.translate(0, yOff);
  ctx.scale(s, s * 0.48); // crisp angled halo perspective floating over hero's head
  if (glowSpr) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42 * a;
    ctx.drawImage(glowSpr, -size * 0.65, -size * 0.65, size * 1.3, size * 1.3);
    ctx.restore();
  }
  ctx.rotate(time * 2.1);
  if (tex) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.94 * a;
    ctx.drawImage(tex, -size * 0.5, -size * 0.5, size, size);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 * a;
    ctx.drawImage(tex, -size * 0.5, -size * 0.5, size, size);
  }
  ctx.restore();
}

// Contoured diamond aura matching vanguard_spear.png blade geometry (no floating rectangle bar!)
function drawSpearAura(ctx, baseX, wideX, tipX, halfH, isUlt, charge, time) {
  const pulse = 0.85 + 0.15 * Math.sin(time * (isUlt ? 30 : 20));
  const c = isUlt ? Math.max(0, Math.min(1, charge || 0)) : 0;
  const pad = isUlt ? (3.2 + c * 2.4) : 2.6;
  const tipExt = isUlt ? (6 + c * 7) : 3.5;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Collar glint trailing along the shaft just behind the spearhead
  const trailLen = isUlt ? (26 + c * 14) : 22;
  const tg = ctx.createLinearGradient(baseX - trailLen, 0, baseX + 2, 0);
  tg.addColorStop(0, isUlt ? 'rgba(251,113,133,0)' : 'rgba(253,224,71,0)');
  tg.addColorStop(1, isUlt ? `rgba(251,113,133,${0.72 * pulse})` : `rgba(253,224,71,${0.65 * pulse})`);
  ctx.strokeStyle = tg;
  ctx.lineWidth = isUlt ? (3.0 + c * 1.4) : 2.4;
  ctx.beginPath(); ctx.moveTo(baseX - trailLen, 0); ctx.lineTo(baseX + 2, 0); ctx.stroke();

  // Outer blade diamond aura hugging the actual steel head
  ctx.beginPath();
  ctx.moveTo(baseX - 3, 0);
  ctx.lineTo(wideX, -(halfH + pad));
  ctx.lineTo(tipX + tipExt, 0);
  ctx.lineTo(wideX, halfH + pad);
  ctx.closePath();
  ctx.fillStyle = isUlt ? `rgba(251,113,133,${(0.38 + c * 0.24) * pulse})` : `rgba(253,224,71,${0.32 * pulse})`;
  ctx.fill();
  ctx.strokeStyle = isUlt ? `rgba(254,205,211,${0.86 * pulse})` : `rgba(254,240,138,${0.84 * pulse})`;
  ctx.lineWidth = isUlt ? 2.0 : 1.6;
  ctx.stroke();

  // Inner luminous core diamond
  ctx.beginPath();
  ctx.moveTo(baseX + 2, 0);
  ctx.lineTo(wideX + 1, -(halfH * 0.52));
  ctx.lineTo(tipX + (isUlt ? 2 + c * 3 : 1), 0);
  ctx.lineTo(wideX + 1, halfH * 0.52);
  ctx.closePath();
  ctx.fillStyle = isUlt ? `rgba(255,255,255,${(0.68 + c * 0.25) * pulse})` : `rgba(254,249,195,${0.68 * pulse})`;
  ctx.fill();

  if (isUlt) {
    // Converging charge chevrons hugging the spear neck
    const chevrons = c > 0.45 ? 2 : 1;
    ctx.strokeStyle = `rgba(254,240,138,${(0.65 + c * 0.3) * pulse})`;
    ctx.lineWidth = 1.8;
    for (let i = 0; i < chevrons; i++) {
      const cx = baseX - 4 - i * 10;
      const cy = halfH + 3.5 + i * 2.5 - c * 1.5;
      ctx.beginPath(); ctx.moveTo(cx - 5, -cy); ctx.lineTo(cx + 4, 0); ctx.lineTo(cx - 5, cy); ctx.stroke();
    }
    // Blazing lance tip flare
    const fx = tipX + 3 + c * 2;
    const fr = (6.5 + c * 4.5) * pulse;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(fx - fr * 0.9, 0); ctx.lineTo(fx, -fr * 0.38); ctx.lineTo(fx + fr * 1.5, 0); ctx.lineTo(fx, fr * 0.38);
    ctx.closePath(); ctx.fill();
  } else {
    // Crisp 4-point golden tip glint
    const fx = tipX + 2, fr = 5.5 * pulse;
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(fx - fr * 1.1, 0); ctx.lineTo(fx, -fr * 0.32); ctx.lineTo(fx + fr * 1.1, 0); ctx.lineTo(fx, fr * 0.32);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx, -fr * 0.95); ctx.lineTo(fx + fr * 0.25, 0); ctx.lineTo(fx, fr * 0.95); ctx.lineTo(fx - fr * 0.25, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Draw a crisp hand-inked cel-shaded limb segment between (x1,y1) -> (x2,y2)
function drawInkedSeg(ctx, x1, y1, x2, y2, width, fill, stroke = INK) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width + 4.2;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.restore();
}

// Analytic 2-bone IK helper (returns knee or elbow joint bending in bendSign direction!)
function solve2Bone(ax, ay, bx, by, L1, L2, bendSign = 1) {
  const dx = bx - ax, dy = by - ay;
  const dist = Math.max(0.001, Math.min(L1 + L2 - 0.01, Math.hypot(dx, dy)));
  const baseAng = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
  const ang = baseAng + bendSign * Math.acos(cosA);
  return { x: ax + Math.cos(ang) * L1, y: ay + Math.sin(ang) * L1 };
}

// Draw realistic 2-segment articulated leg (hip -> knee -> ankle -> boot/foot + optional knee armor!)
function drawArticulatedLeg(ctx, hx, hy, fx, fy, L1, L2, cfg) {
  const {
    thighCol, shinCol, bootCol, width = 6.0, kneePadCol = null,
    kneePadTrim = null, wrapCol = null, barefoot = false, footAng = 0,
  } = cfg;
  // Bend knees forward (+X in local facing coords, so bendSign = -1 since y grows downward!)
  const knee = solve2Bone(hx, hy, fx, fy, L1, L2, -1);

  // Upper leg (thigh)
  drawInkedSeg(ctx, hx, hy, knee.x, knee.y, width + 0.6, thighCol);
  // Lower leg (shin / greave)
  drawInkedSeg(ctx, knee.x, knee.y, fx, fy, width * 0.9, shinCol || thighCol);

  // Shin criss-cross wraps (Assassin!)
  if (wrapCol) {
    ctx.save();
    ctx.strokeStyle = wrapCol;
    ctx.lineWidth = 2.0;
    for (let t = 0.28; t <= 0.78; t += 0.25) {
      const wx = knee.x + (fx - knee.x) * t;
      const wy = knee.y + (fy - knee.y) * t;
      ctx.beginPath(); ctx.moveTo(wx - 3.2, wy - 1.2); ctx.lineTo(wx + 3.2, wy + 1.4); ctx.stroke();
    }
    ctx.restore();
  }

  // Sculpted Knee Guard (Vanguard steel, Archer round steel pad, Cleric gold guard, Mage dark pad!)
  if (kneePadCol) {
    ctx.save();
    ctx.fillStyle = kneePadCol;
    ctx.strokeStyle = kneePadTrim || INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(knee.x + 1.2, knee.y, width * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Foot / Armored Boot / Bare Foot
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(footAng);
  if (barefoot) {
    ctx.fillStyle = '#fde2d2'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(2.5, 0, 5.2, 2.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = bootCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-4.2, -3.5);
    ctx.lineTo(3.5, -3.5);
    ctx.quadraticCurveTo(9.5, -2.5, 9.8, 1.5);
    ctx.lineTo(8.5, 3.2);
    ctx.lineTo(-4.6, 3.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Subtle boot highlight
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-1, -2.4, 6, 1.8);
  }
  ctx.restore();
}

// Compute realistic 2-leg foot targets for Idle, Running 2-Leg Gait, Mid-Air Leap, Kneeling Crouch, Climbing, Superman Flight!
function computeLegTargets(h, time, hipY, isMoving, isKneelCrouch, legReach) {
  const standFootY = -3;
  // Mid-air flying Superman pose (Vanguard Hammer R)
  if (h.cls === 'vanguard' && h.leapActive) {
    return {
      backFoot:  { x: -16, y: hipY + 8,  ang: 0.9 },
      frontFoot: { x: -10, y: hipY + 13, ang: 0.7 },
    };
  }
  // Ladder climbing (distinct Climb UP vs Climb DOWN footwork!)
  if (h.onLadder) {
    const c = Math.sin(h.climbPhase || 0);
    if ((h.vy || 0) < -10) {
      return {
        backFoot:  { x: -5, y: standFootY - Math.max(0, -c) * 11.5, ang: -0.12 },
        frontFoot: { x: 5,  y: standFootY - Math.max(0, c) * 11.5,  ang: -0.12 },
      };
    } else if ((h.vy || 0) > 10) {
      return {
        backFoot:  { x: -4, y: standFootY - 4 + Math.max(0, -c) * 8.5, ang: 0.24 },
        frontFoot: { x: 5,  y: standFootY - 4 + Math.max(0, c) * 8.5,  ang: 0.24 },
      };
    }
    return {
      backFoot:  { x: -5, y: standFootY - 2, ang: 0.08 },
      frontFoot: { x: 5,  y: standFootY - 6, ang: 0.05 },
    };
  }
  // True 1-Knee Kneeling Crouch (Matches Reference CROUCH poses & Katana R low crouch!)
  if (isKneelCrouch) {
    const crawl = Math.abs(h.vx) > 15 ? Math.sin(time * 12) * 4.5 : 0;
    return {
      backFoot:  { x: -15 - crawl, y: standFootY - 1, ang: 0.55 },
      frontFoot: { x: 11 + crawl,  y: standFootY,     ang: 0.0 },
    };
  }
  // Mage R Floating in Air
  if (h.cls === 'mage' && h.ultFloatTimer > 0) {
    const fl = Math.sin(time * 7) * 2.5;
    return {
      backFoot:  { x: -7, y: standFootY - 4 + fl, ang: 0.35 },
      frontFoot: { x: 7,  y: standFootY - 7 - fl, ang: 0.25 },
    };
  }
  // Mid-air Jump / Fall athletic leg tuck!
  if (!h.onGround) {
    const rising = h.vy < 0;
    return {
      backFoot:  { x: rising ? -11 : -8, y: rising ? standFootY - 8 : standFootY - 3, ang: 0.42 },
      frontFoot: { x: rising ? 11 : 9,   y: rising ? standFootY - 12 : standFootY - 5, ang: -0.22 },
    };
  }
  // Realistic 2-Leg Running Cycle (Front leg extends & plants, back leg kicks up behind!)
  if (isMoving) {
    const p = h.runPhase || 0;
    const sp = Math.sin(p), cp = Math.cos(p);
    const strideX = legReach * 0.68;
    const liftH = legReach * 0.42;
    const bX = -sp * strideX;
    const bY = standFootY - Math.max(0, -cp) * liftH;
    const fX = sp * strideX;
    const fY = standFootY - Math.max(0, cp) * liftH;
    return {
      backFoot:  { x: bX, y: bY, ang: Math.max(-0.25, Math.min(0.6, -cp * 0.45)) },
      frontFoot: { x: fX, y: fY, ang: Math.max(-0.25, Math.min(0.6, cp * 0.45)) },
    };
  }
  // Athletic Combat Idle Stance (wider stance for Assassin & Vanguard!)
  const wide = h.cls === 'assassin' ? 12.5 : (h.cls === 'vanguard' ? 9.5 : 7.5);
  return {
    backFoot:  { x: -wide, y: standFootY, ang: -0.05 },
    frontFoot: { x: wide,  y: standFootY, ang: 0.05 },
  };
}

// Helper: Draw Holy Book / Necronomicon with smooth Close-Then-Open Snap Animation on Q & R (`bookSnapAnim`!)
function drawAnimatedTome(ctx, x, y, coverCol, pageCol, sparkCol, bookSnapAnim, swing, time, isNecro = false) {
  // bookSnapAnim ticks 0.55 -> 0:
  //   elapsed 0.00..0.20s -> snaps SHUT (openAmt: 1 -> 0)
  //   elapsed 0.20..0.55s -> bursts WIDE OPEN (openAmt: 0 -> 1.25 -> 1.0) + radial light burst!
  let openAmt = 1.0;
  let burst = 0;
  if (bookSnapAnim > 0) {
    const el = 0.55 - bookSnapAnim;
    if (el < 0.18) {
      openAmt = Math.max(0, 1 - (el / 0.18));
    } else if (el < 0.24) {
      openAmt = 0; // Brief crisp closed hold!
    } else {
      const p = Math.min(1, (el - 0.24) / 0.22);
      openAmt = p < 0.65 ? (p / 0.65) * 1.22 : 1.22 - ((p - 0.65) / 0.35) * 0.22;
      burst = Math.sin(p * Math.PI);
    }
  }

  ctx.save();
  ctx.translate(x, y - swing * 2.5);
  ctx.rotate(-0.14);

  // Hand palm cradling the bottom spine
  ctx.fillStyle = isNecro ? '#f8fafc' : '#e2e8f0';
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  roundRectPath(ctx, -5, 2, 10, 5.2, 2); ctx.fill(); ctx.stroke();

  if (openAmt <= 0.12) {
    // CLOSED BOOK POSE (Crisp leather cover + gold clasp / skull emblem!)
    ctx.fillStyle = coverCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    roundRectPath(ctx, -9, -7, 18, 12, 2.5); ctx.fill(); ctx.stroke();
    // Gold/silver book spine & clasp stripe
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.6;
    ctx.strokeRect(-7, -5, 14, 8);
    if (isNecro) {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(0, -1, 3.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#f5b324';
      ctx.fillRect(-1.1, -4.5, 2.2, 7); ctx.fillRect(-3.5, -2.1, 7, 2.2);
    }
  } else {
    // OPEN BOOK POSE (V-spread cover + fanning parchment pages + magical burst!)
    const spread = 10.5 * Math.min(1.22, openAmt);
    const lift = 3.2 * Math.min(1.22, openAmt);
    ctx.strokeStyle = INK; ctx.lineWidth = 5.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-spread, -lift); ctx.lineTo(0, 3); ctx.lineTo(spread + 1, -lift - 0.8); ctx.stroke();
    ctx.strokeStyle = coverCol; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(-spread, -lift); ctx.lineTo(0, 3); ctx.lineTo(spread + 1, -lift - 0.8); ctx.stroke();

    // Upturned parchment pages
    ctx.fillStyle = pageCol; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-spread * 0.9, -lift - 1.5);
    ctx.quadraticCurveTo(-spread * 0.42, -lift - 7.5, 0, -1);
    ctx.quadraticCurveTo(spread * 0.48, -lift - 8.5, spread * 0.96, -lift - 2.5);
    ctx.lineTo(spread * 0.88, -1);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-spread * 0.82, -1);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Skull clasp on Necronomicon spine
    if (isNecro) {
      ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 1.5, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Bursting magic rays & glowing sparkles rising from open pages!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (burst > 0.05) {
      ctx.globalAlpha = burst * 0.92;
      ctx.fillStyle = sparkCol;
      ctx.beginPath();
      ctx.moveTo(-spread * 0.6, -lift);
      ctx.lineTo(-spread * 1.4, -30 * burst - 8);
      ctx.lineTo(spread * 1.4, -30 * burst - 8);
      ctx.lineTo(spread * 0.6, -lift);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = sparkCol;
    const spR = 3.2 + swing * 2.2 + burst * 4.5;
    ctx.beginPath(); ctx.arc(1, -10 - Math.sin(time * 7) * 1.8 - burst * 6, spR, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawHero2D(ctx, h, time, glowSprites) {
  const isEnemy = state.myHero && h.team !== state.myHero.team;

  if (h.hazardDead && h.downed) return;
  if (h.cls === 'archer' && h.stealthMode === 'invisible' && isEnemy && h.marked <= 0) return;
  if (h.cls === 'assassin' && h.inSmokeInvis && isEnemy && h.marked <= 0) return;

  const isBlue = h.team === 'blue';
  const teamMain = isBlue ? '#2563eb' : '#dc2626';
  const teamLight = isBlue ? '#60a5fa' : '#f87171';
  const teamDark = isBlue ? '#1e3a8a' : '#7f1d1d';
  const teamRing = isBlue ? '#38bdf8' : '#fb7185';
  const inStealth = (h.cls === 'archer' && h.marked <= 0 && h.stealthMode !== 'none') || (h.cls === 'assassin' && h.inSmokeInvis && h.marked <= 0);

  let alpha = h.isUndeadClone ? 0.82 : 1.0;
  if (inStealth) {
    if (h.cls === 'assassin' || h.stealthMode === 'invisible') alpha = 0.46;
    else alpha = isEnemy ? 0.16 : 0.64;
  }

  // 1. Afterimages (Sword Q dash, Mage Q blink, Archer Q roll, Katana R, Hammer R Superman!)
  if (h.afterimages && h.afterimages.length > 0 && !(inStealth && isEnemy)) {
    ctx.save();
    for (const af of h.afterimages) {
      const a = Math.max(0, (af.life / af.maxLife) * 0.44);
      ctx.globalAlpha = a;
      ctx.fillStyle = af.color || (h.cls === 'archer' ? '#2dd4bf' : (h.cls === 'mage' ? '#a855f7' : '#38bdf8'));
      ctx.beginPath();
      ctx.ellipse(af.x, af.y - 32 * profile.scale, 16 * profile.scale, 26 * profile.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Ground Contact Shadow + Team Ring (softer floating shadow for levitating Summoner!)
  if (!h.onLadder && !(h.cls === 'vanguard' && h.leapActive)) {
    const isSummHover = h.cls === 'summoner' && !h.downed;
    ctx.save();
    ctx.globalAlpha = alpha * (h.onGround ? (isSummHover ? 0.30 : 0.48) : 0.20);
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + 1, h.downed ? 28 : (isSummHover ? 16 : 20), isSummHover ? 4.2 : 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!h.downed) {
      ctx.globalAlpha = alpha * (isSummHover ? 0.78 : 0.72);
      ctx.strokeStyle = teamRing;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 1, 22 * profile.scale, 6 * profile.scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Vanguard Spear Q Speed-Boost Wind Streaks (tapered fading trails)
  if (h.cls === 'vanguard' && h.qEmpowerTimer > 0 && !h.downed) {
    ctx.save();
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (let s = 0; s < 3; s++) {
      const sy = h.y - 16 - s * 16;
      const sx = h.x - h.facing * (16 + ((time * 180 + s * 19) % 28));
      const ex = sx - h.facing * 28;
      const g = ctx.createLinearGradient(sx, sy, ex, sy);
      g.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
      g.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.strokeStyle = g;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, sy); ctx.stroke();
    }
    ctx.restore();
  }

  // 4. VANGUARD SWORD R: GORGEOUS 360° HORIZONTAL WHIRLWIND BLADE STORM!
  if (h.cls === 'vanguard' && h.swordSpinTimer > 0 && !h.downed) {
    const prog = Math.max(0, Math.min(1, 1 - h.swordSpinTimer / 3.0));
    const colMain = prog > 0.6 ? '#fde047' : '#38bdf8';
    const colHot = prog > 0.6 ? '#fef9c3' : '#e0f2fe';
    ctx.save();
    ctx.translate(h.x, h.y - 34 * profile.scale);
    ctx.globalCompositeOperation = 'lighter';
    const spinTex = getVfx('sword_spin_ring');
    if (spinTex) {
      ctx.save();
      ctx.scale(1.0, 0.34);
      ctx.rotate(time * 22);
      ctx.globalAlpha = 0.86;
      const sz = 232 + prog * 28;
      ctx.drawImage(spinTex, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }
    // Razor-sharp horizontal spinning steel slash ribbons on both flanks
    for (let k = 0; k < 4; k++) {
      const phase = time * 20 + k * 1.57;
      const yOff = (k - 1.5) * 9 + Math.sin(phase) * 3;
      const rx = 106 + prog * 18 + Math.sin(phase * 1.4) * 7;
      const ry = 13 + k * 2.8;
      ctx.strokeStyle = k % 2 === 0 ? colHot : colMain;
      ctx.lineWidth = k === 1 ? 6.0 : 3.6;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.ellipse(0, yOff, rx, ry, 0, phase % (Math.PI * 2), (phase % (Math.PI * 2)) + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. ARCHER Q (LỘN NÉ): Aerodynamic emerald-white wind-ribbon swirl wrapping the full articulated rolling rig!
  if (h.cls === 'archer' && h.rollTimer > 0 && !h.downed) {
    const p = 1 - Math.max(0, Math.min(1, h.rollTimer / 0.34));
    const rot = p * Math.PI * 2 * h.rollDir;
    const cy = h.y - (24 + Math.sin(p * Math.PI) * 14) * profile.scale;
    const fade = Math.sin(p * Math.PI);
    ctx.save();
    ctx.translate(h.x, cy);
    ctx.scale(profile.scale, profile.scale);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    // Outer translucent white-silver slipstream ribbon
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4.0; ctx.globalAlpha = 0.42 + fade * 0.40;
    ctx.beginPath(); ctx.arc(0, 0, 29, rot - Math.PI * 1.15 * h.rollDir, rot, h.rollDir < 0); ctx.stroke();
    // Inner teal-emerald wind arc
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2.6; ctx.globalAlpha = 0.50 + fade * 0.38;
    ctx.beginPath(); ctx.arc(0, 0, 23, rot - Math.PI * 0.78 * h.rollDir, rot + 0.15 * h.rollDir, h.rollDir < 0); ctx.stroke();
    // Crisp trailing velocity wisps behind the somersault
    ctx.strokeStyle = 'rgba(153,246,228,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-h.rollDir * 16, -9); ctx.lineTo(-h.rollDir * 34, -9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-h.rollDir * 14, 10); ctx.lineTo(-h.rollDir * 30, 10); ctx.stroke();
    ctx.restore();
  }

  // 6. MAIN ARTICULATED 2D INK CEL-SHADED HERO BODY (Reference Proportions!)
  ctx.save();
  ctx.globalAlpha = alpha;
  const scaleY = h.crouching ? profile.crouch / 46 : profile.scale;
  ctx.translate(h.x, h.y);
  ctx.scale(profile.scale, scaleY);

  // VANGUARD HAMMER R — HORIZONTAL "SUPERMAN" FLIGHT POSE!
  const isSupermanFlight = h.cls === 'vanguard' && h.leapActive && !h.downed;
  let facing = h.swordSpinTimer > 0 ? (Math.sin(time * 32) >= 0 ? 1 : -1) : h.facing;

  if (isSupermanFlight) {
    const flightAng = Math.atan2(h.vy, h.vx);
    facing = Math.cos(flightAng) >= 0 ? 1 : -1;
    // Center at hero torso & rotate entire knight straight along velocity vector (+X forward!)
    ctx.translate(0, -34);
    const localRot = facing > 0 ? flightAng : (Math.PI - flightAng);
    ctx.scale(facing, 1);
    ctx.rotate(localRot);
    // Blender supersonic golden shock-cone wrapping the flying hammer-first knight!
    const coneTex = getVfx('superman_cone');
    if (coneTex) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.88;
      ctx.drawImage(coneTex, -44, -46, 132, 92);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(-20, -28); ctx.quadraticCurveTo(58, 0, -20, 28); ctx.stroke();
      ctx.restore();
    }
    // Shift local origin so drawing hero upright rotated +90° makes feet point straight back (-X) and head+hammer point straight forward (+X)!
    ctx.rotate(Math.PI * 0.5);
    ctx.translate(0, 32);
  } else if (h.downed) {
    ctx.translate(0, -10);
    ctx.rotate(-h.facing * Math.PI * 0.46);
    ctx.scale(facing * (h.squashX || 1), (h.squashY || 1));
  } else {
    ctx.scale(facing * (h.squashX || 1), (h.squashY || 1));
  }

  const isMoving = Math.abs(h.vx) > 22 && h.onGround && !h.downed && h.stun <= 0 && h.freeze <= 0;
  // Assassin Katana R Windup CROUCHES LOW into coiled iaido stance!
  const isKatanaCrouch = h.cls === 'assassin' && h.katanaUltWindup > 0 && !h.downed;
  const isKneelCrouch = (h.crouching || isKatanaCrouch) && !isSupermanFlight && !h.onLadder;

  // Sleek non-chibi proportions per class (Assassin & Summoner taller/sleeker per Sát thủ.jpg & Triệu hồi sư.jpg!)
  const isSleek = h.cls === 'assassin' || h.cls === 'summoner';
  const crouchOff = isKneelCrouch ? (isKatanaCrouch ? 16 : 14) : 0;
  const floatOff = (h.cls === 'mage' && h.ultFloatTimer > 0) ? (12 + Math.sin(time * 8) * 3.5) : 0;
  const bob = isSupermanFlight ? 0 : (
    h.onLadder
      ? Math.sin((h.climbPhase || 0)) * 2.5
      : (isMoving ? Math.abs(Math.sin(h.runPhase)) * 4.2 : Math.sin(time * 3.8 + h.id) * 1.1)
  );

  // Articulated vertical skeleton anchors (feet at y = 0!)
  const legLen1 = isSleek ? 14.5 : 12.2;
  const legLen2 = isSleek ? 14.5 : 12.2;
  const hipY      = (isSleek ? -27 : -23) + crouchOff - bob - floatOff;
  const torsoTopY = (isSleek ? -50 : -46) + crouchOff - bob - floatOff;
  const headY     = (isSleek ? -61 : -56) + crouchOff - bob - floatOff;

  let localAim = Math.atan2(Math.sin(h.aimAngle), Math.abs(Math.cos(h.aimAngle)));
  const swing = h.attackAnim > 0 ? Math.sin((h.attackAnim / (h.attackAnimMax || 0.3)) * Math.PI) : 0;
  const legs = computeLegTargets(h, time, hipY, isMoving, isKneelCrouch, legLen1 + legLen2);

  const torsoLean = isSupermanFlight ? 0
    : (h.swordDashTimer > 0 ? 0.32
    : (isKatanaCrouch ? 0.36
    : (h.katanaCounterTimer > 0 ? 0.16
    : (h.katanaCounterStrikeAnim > 0 ? 0.28
    : (h.spearUltAiming ? -0.24 - h.spearUltCharge * 0.10
    : (h.spearThrowAnim > 0 ? 0.26
    : (h.hammerThrowAnim > 0 ? (h.hammerThrowAnim > 0.24 ? -0.22 : 0.24)
    : (isMoving ? (h.cls === 'assassin' ? 0.22 : 0.11)
    : (isKneelCrouch ? 0.14 : 0)))))))));

  // Subtle Stealth Aura / Mage Floating Arcane Ground Circle / Summoner Tether Ring
  if (inStealth && !isEnemy && glowSprites?.cyan) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.52;
    ctx.drawImage(glowSprites.cyan, -38, -80, 76, 90);
    ctx.restore();
  }
  if (h.cls === 'mage' && h.ultFloatTimer > 0 && !h.downed) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const eCols = ['#f97316', '#38bdf8', '#c084fc'];
    const eC = eCols[h.weaponIdx] || '#f97316';
    ctx.strokeStyle = eC; ctx.lineWidth = 2.6; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.ellipse(0, -4, 30 + Math.sin(time * 12) * 3, 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (h.cls === 'summoner' && h.summonTetherActive && !h.downed) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = isBlue ? 'rgba(56,189,248,0.52)' : 'rgba(244,63,94,0.52)';
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.ellipse(0, -34, 27, 39, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Drop-in Cutout Rig (Step 2) OR High-Res Step 1 PNG Sprite (auto-activates per available hero in index.json!)
  const rigStride = isMoving ? Math.sin(h.runPhase) * 11 : (isKneelCrouch ? 5 : (!h.onGround ? 6 : 0));
  const rigAnim = { hipY, torsoTopY, headY, torsoLean, localAim, stride: rigStride, isMoving, swing };
  const drawRigWeaponLayer = (socket) => {
    // True 2-Pass Hand-Socket Weapon Renderer for 9-Part v4 Cutout Rigs (with exact calibrated pivots!)
    const hasSocket = !!(socket && socket.isCutoutSocket);
    const layer = hasSocket ? (socket.layer || 'front') : 'both';
    const drawBack = layer === 'back' || layer === 'both';
    const drawFront = layer === 'front' || layer === 'both';
    const wShoulderY = (h.cls === 'summoner' || h.cls === 'assassin') ? -38 : -36;
    const aimAng = hasSocket ? socket.aimInTorso : localAim;
    const bladeAng = hasSocket ? socket.bladeAng : (localAim + swing * 1.4 - 0.3);
    const hx = hasSocket ? socket.handX : 9;
    const hy = hasSocket ? socket.handY : (wShoulderY + 2);
    const bhx = hasSocket ? socket.backHandX : 14;
    const bhy = hasSocket ? socket.backHandY : (wShoulderY + 5);
    const sweep = hasSocket ? socket.atkSweep : (swing * 1.65 - (swing > 0 ? 0.55 : 0));

    if (h.cls === 'vanguard') {
      const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;
      if (drawBack) {
        // Off-hand Shield anchored right on Vanguard's forward off-hand forearm!
        const shOffX = h.blocking ? (bhx + 6) : (bhx + 1);
        const shOffY = h.blocking ? (bhy - 4) : (bhy + 1);
        drawWeaponSprite(ctx, isBlue ? 'vanguard_shield_blue' : 'vanguard_shield_red', h.blocking ? 31 : 27, h.blocking ? 43 : 38, 0.5, 0.5, shOffX, shOffY);
      }
      if (drawFront && !(wId === 'spear' && h.spearThrowAnim > 0.16)) {
        ctx.save();
        ctx.translate(hx, hy);
        if (wId === 'sword') {
          let ang = bladeAng;
          if (h.swordDashTimer > 0) {
            const dp = 1 - Math.min(1, h.swordDashTimer / 0.20);
            ang = -1.15 + dp * 2.35;
          } else if (h.swordSpinTimer > 0) {
            ang = Math.sin(time * 42) * 0.14;
          }
          ctx.rotate(ang);
          // Exact calibrated sword grip handle pivot (pivotX=0.21, pivotY=0.50!)
          drawWeaponSprite(ctx, 'vanguard_sword', 60, 30, 0.21, 0.50, 0, 0);
          if (h.swordDashTimer > 0 || (swing > 0.35 && hasSocket)) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const arcTex = getVfx(isBlue ? 'slash_arc_cyan' : 'slash_arc_red');
            if (arcTex) {
              ctx.globalAlpha = h.swordDashTimer > 0 ? 0.90 : (swing * 0.65);
              ctx.drawImage(arcTex, -12, -52, 78, 104);
            }
            ctx.restore();
          }
        } else if (wId === 'spear') {
          let ang = bladeAng;
          let thrustOff = hasSocket ? (swing * 10) : (swing * 22);
          if (h.spearUltAiming) {
            thrustOff = -10 - (h.spearUltCharge || 0) * 8;
          } else if (h.spearThrowAnim > 0) {
            thrustOff = 16;
          }
          ctx.rotate(ang);
          // Exact calibrated spear shaft centerline (v=0.498 -> pivotY=0.50) so blade & aura align 1:1 with hand!
          drawWeaponSprite(ctx, 'vanguard_spear', 106, 35, 0.44, 0.50, thrustOff, 0);
          if (h.qEmpowerTimer > 0 || h.spearUltAiming) {
            const x0 = thrustOff - 106 * 0.44;
            drawSpearAura(ctx, x0 + 77.0, x0 + 88.5, x0 + 104.9, 6.5, h.spearUltAiming, h.spearUltCharge || 0, time);
          }
        } else {
          // War Hammer — exact wooden shaft grip pivot (pivotX=0.33, pivotY=0.50!)
          let ang = isSupermanFlight ? (-Math.PI * 0.5) : bladeAng;
          let ext = 0;
          if (!isSupermanFlight && h.hammerThrowAnim > 0) {
            const tp = 1 - Math.min(1, h.hammerThrowAnim / 0.38);
            ang = tp < 0.30 ? (aimAng - 1.45 * (tp / 0.30)) : (aimAng - 1.45 + ((tp - 0.30) / 0.70) * 2.10);
            ext = tp >= 0.30 ? Math.sin(((tp - 0.30) / 0.70) * Math.PI) * 8 : -3;
          }
          ctx.rotate(ang);
          drawWarHammer(ctx, 'grip', ext);
        }
        ctx.restore();
      }
    } else if (h.cls === 'mage') {
      if (!drawFront) return;
      const sk = h.weaponIdx === 0 ? 'mage_staff_fire' : (h.weaponIdx === 1 ? 'mage_staff_ice' : 'mage_staff_lightning');
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate((h.ultFloatTimer > 0) ? (-Math.PI * 0.5 + Math.sin(time * 10) * 0.08) : bladeAng);
      drawWeaponSprite(ctx, sk, 76, 31, 0.38, 0.50, 0, 0);
      ctx.restore();
    } else if (h.cls === 'archer') {
      const wId = CLASSES.archer.weapons[h.weaponIdx].id;
      if (wId === 'crossbow') {
        if (!drawFront) return;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(aimAng);
        // Redesigned repeating crossbow anchored at sculpted pistol grip (pivotX=0.28, pivotY=0.58!)
        drawWeaponSprite(ctx, 'archer_crossbow', 46, 29, 0.28, 0.58, 0, 0);
        if (h.xbowAmmo > 0 && h.xbowReload <= 0) {
          ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(4, -5); ctx.lineTo(34, -5); ctx.stroke();
        }
        ctx.restore();
      } else {
        // Redesigned Crimson Crescent Longbow (Image 1) vs Compact Green Recurve Shortbow held by arm_b with live bowstring!
        const isLong = wId === 'longbow';
        const bowW = isLong ? 34 : 24;
        const bowH = isLong ? 66 : 42;
        if (!drawFront) return;
        const bgx = hasSocket ? socket.bowGripX : 18;
        const bgy = hasSocket ? socket.bowGripY : (wShoulderY + 1);
        const pull = hasSocket ? socket.bowPull : (isLong && h.chargingBow ? 0.25 + h.bowCharge * 0.75 : 0.26);
        const hideArrow = isLong
          ? (!h.chargingBow && (h.attackAnim > 0.10 || h.longReload > 0.25))
          : ((h.attackAnim > 0 && (h.attackAnim / (h.attackAnimMax || 0.22)) <= 0.55) || h.shortReload > 0.25);

        ctx.save();
        ctx.translate(bgx, bgy);
        ctx.rotate(aimAng);
        // Exact painted nock collar coordinates: longbow (54/256, 34/512) w/ grip (176/256, 0.50); shortbow (-0.31*W, ±0.40*H) w/ grip 0.60
        const pivotX = isLong ? 0.6875 : 0.60;
        const tipX = -bowW * (isLong ? 0.4766 : 0.31);
        const halfH = bowH * (isLong ? 0.4336 : 0.40);
        const nockLocalX = tipX - pull * (isLong ? 11.5 : 9.0);

        drawWeaponSprite(ctx, isLong ? 'archer_longbow' : 'archer_shortbow', bowW, bowH, pivotX, 0.50, 0, 0);
        if (isLong) {
          // Image 1 crisp dark charcoal taut bowstring (high contrast, never washes out over hood!)
          ctx.strokeStyle = '#1e1922'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.lineTo(nockLocalX, 0); ctx.lineTo(tipX, halfH); ctx.stroke();
          ctx.strokeStyle = '#5c5262'; ctx.lineWidth = 0.95;
          ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.lineTo(nockLocalX, 0); ctx.lineTo(tipX, halfH); ctx.stroke();
        } else {
          ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.lineTo(nockLocalX, 0); ctx.lineTo(tipX, halfH); ctx.stroke();
        }
        if (!hideArrow) {
          const arrLen = isLong ? 32 : 24;
          ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
          ctx.beginPath(); ctx.moveTo(nockLocalX, 0); ctx.lineTo(nockLocalX + arrLen, 0); ctx.stroke();
          ctx.strokeStyle = (isLong && h.bowCharge > 0.8) ? '#fde047' : '#e7dec8'; ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.moveTo(nockLocalX, 0); ctx.lineTo(nockLocalX + arrLen, 0); ctx.stroke();
          ctx.fillStyle = (isLong && h.bowCharge > 0.8) ? '#f59e0b' : '#fde047';
          ctx.beginPath(); ctx.moveTo(nockLocalX + arrLen + 5.5, 0); ctx.lineTo(nockLocalX + arrLen - 2, -3.3); ctx.lineTo(nockLocalX + arrLen - 2, 3.3); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    } else if (h.cls === 'cleric') {
      const tk = h.weaponIdx === 0 ? 'cleric_tome_light' : (h.weaponIdx === 1 ? 'cleric_tome_wave' : 'cleric_tome_orb');
      if (drawFront) {
        // Redesigned Ornate Holy Tome cradled neatly at backHand (spine pivotX=0.50, pivotY=0.64!)
        const tomeX = hasSocket ? bhx : 18;
        const tomeY = hasSocket ? bhy : (wShoulderY + 2 + Math.sin(time * 4.5) * 1.8 - swing * 3);
        drawWeaponSprite(ctx, tk, 34, 28, 0.50, 0.64, tomeX, tomeY);
        if (h.weaponIdx === 2 && h.attackAnim < (h.attackAnimMax || 0.28) * 0.55) {
          const potTex = getVfx('potion_purple');
          if (potTex) ctx.drawImage(potTex, hx - 9, hy - 10, 19, 19);
        } else if (swing > 0.1 || h.bookSnapAnim > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.max(swing, h.bookSnapAnim ? 0.75 : 0) * 0.85;
          ctx.fillStyle = h.weaponIdx === 0 ? '#fef08a' : '#6ee7b7';
          ctx.beginPath(); ctx.arc(hx + Math.cos(aimAng) * 4, hy + Math.sin(aimAng) * 4, 5.2 + swing * 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    } else if (h.cls === 'assassin') {
      const wId = CLASSES.assassin.weapons[h.weaponIdx].id;
      const edgeCol = isBlue ? '#38bdf8' : '#fb7185';
      if (wId === 'daggers') {
        if (drawBack) {
          ctx.save();
          ctx.translate(bhx, bhy);
          ctx.rotate(aimAng + 0.45 - sweep * 0.65);
          drawWeaponSprite(ctx, isBlue ? 'assassin_dagger_blue' : 'assassin_dagger_red', 33, 17, 0.30, 0.50, 0, 0);
          ctx.restore();
        }
        if (drawFront) {
          ctx.save();
          ctx.translate(hx, hy);
          ctx.rotate(bladeAng);
          drawWeaponSprite(ctx, isBlue ? 'assassin_dagger_blue' : 'assassin_dagger_red', 38, 19, 0.28, 0.50, 0, 0);
          ctx.restore();
        }
      } else if (wId === 'shuriken') {
        const isShurikenUlt = (h.shurikenUltAnim || 0) > 0 && !h.downed;
        const atkProg = (h.attackAnim > 0 && !h.downed) ? Math.max(0, Math.min(1, 1 - h.attackAnim / Math.max(0.12, h.attackAnimMax || 0.24))) : -1;
        if (isShurikenUlt) {
          // Ultimate R: glowing spinning shuriken in BOTH hands during the dual-arm thrust!
          if (drawBack) {
            ctx.save();
            ctx.translate(bhx + Math.cos(aimAng) * 4, bhy + Math.sin(aimAng) * 4);
            ctx.rotate(-time * 24);
            drawWeaponSprite(ctx, 'assassin_shuriken', 22, 22, 0.50, 0.50, 0, 0);
            ctx.restore();
          }
          if (drawFront) {
            ctx.save();
            ctx.translate(hx + Math.cos(aimAng) * 4, hy + Math.sin(aimAng) * 4);
            ctx.rotate(time * 24);
            drawWeaponSprite(ctx, 'assassin_shuriken', 22, 22, 0.50, 0.50, 0, 0);
            ctx.restore();
          }
        } else if (atkProg >= 0) {
          // Normal 1-hand flick throw: briefly hide launched front shuriken while backup stays ready in support hand!
          if (drawBack) {
            ctx.save();
            ctx.translate(bhx + Math.cos(aimAng) * 2, bhy + Math.sin(aimAng) * 2);
            ctx.rotate(time * 12);
            drawWeaponSprite(ctx, 'assassin_shuriken', 19, 19, 0.50, 0.50, 0, 0);
            ctx.restore();
          }
          if (drawFront && (atkProg < 0.25 || atkProg >= 0.65)) {
            ctx.save();
            ctx.translate(hx + Math.cos(aimAng) * 4, hy + Math.sin(aimAng) * 4);
            ctx.rotate(time * 18);
            drawWeaponSprite(ctx, 'assassin_shuriken', 21, 21, 0.50, 0.50, 0, 0);
            ctx.restore();
          }
        } else if (drawFront) {
          // Idle / Run / Crouch: shuriken clamped right between both pressed palms (peeking cleanly out)!
          const mx = (hx + bhx) * 0.5 + Math.cos(aimAng) * 3;
          const my = (hy + bhy) * 0.5 + Math.sin(aimAng) * 3;
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(time * 10);
          drawWeaponSprite(ctx, 'assassin_shuriken', 20, 20, 0.50, 0.50, 0, 0);
          ctx.restore();
        }
      } else if (drawFront) {
        // 2-HANDED KATANA anchored cleanly at upper tsuka (hx, hy) — back hand sits locked on lower hilt!
        const counterFlash = h.katanaCounterStrikeAnim > 0;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(bladeAng);
        drawWeaponSprite(ctx, isBlue ? 'assassin_katana_blue' : 'assassin_katana_red', 68, 23, 0.26, 0.52, 0, 0);
        if (h.katanaCounterTimer > 0) {
          // Katana Q Parry: NO front shield barrier — ONLY crisp glowing blade aura + tsuba star glint!
          ctx.globalCompositeOperation = 'lighter';
          const pulse = 0.78 + Math.sin(time * 22) * 0.22;
          ctx.lineCap = 'round';
          ctx.strokeStyle = edgeCol;
          ctx.lineWidth = 5.4 * pulse;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(4, -1.2);
          ctx.quadraticCurveTo(26, -2.8, 49, -4.6);
          ctx.stroke();

          ctx.strokeStyle = '#fef9c3';
          ctx.lineWidth = 2.2;
          ctx.globalAlpha = 0.94;
          ctx.beginPath();
          ctx.moveTo(4, -1.2);
          ctx.quadraticCurveTo(26, -2.8, 49, -4.6);
          ctx.stroke();

          // Sharp 4-point steel glint right on the tsuba guard!
          const gl = 6.5 + Math.sin(time * 26) * 2.5;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(3 - gl, -1); ctx.lineTo(3 + gl, -1);
          ctx.moveTo(3, -1 - gl); ctx.lineTo(3, -1 + gl);
          ctx.stroke();
        } else if (counterFlash || (swing > 0.35 && hasSocket)) {
          ctx.globalCompositeOperation = 'lighter';
          const arcTex = getVfx(isBlue ? 'slash_arc_cyan' : 'slash_arc_red');
          ctx.globalAlpha = counterFlash ? Math.min(1, h.katanaCounterStrikeAnim / 0.35) : (swing * 0.65);
          if (arcTex) ctx.drawImage(arcTex, -10, -56, 86, 112);
        }
        ctx.restore();
      }
    } else if (h.cls === 'summoner') {
      const wId = CLASSES.summoner.weapons[h.weaponIdx].id;
      const isGlowing = h.summonGlowAnim > 0;
      if (!drawFront) return;
      if (wId === 'runestone') {
        // Redesigned Golem Runestone cradled cleanly BETWEEN both Summoner hands!
        const rx = hasSocket ? socket.stoneX : 18;
        const ry = hasSocket ? socket.stoneY : (wShoulderY + Math.sin(time * 4.5) * 2.0);
        if (isGlowing && glowSprites) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.90;
          ctx.drawImage(isBlue ? glowSprites.cyan : glowSprites.orange, rx - 30, ry - 30, 60, 60);
          ctx.restore();
        }
        drawWeaponSprite(ctx, 'summoner_runestone', 28, 33, 0.50, 0.50, rx, ry);
      } else if (wId === 'necronomicon') {
        // Redesigned Victorian-Gothic Necronomicon cradled cleanly at backHand (spine pivotX=0.50, pivotY=0.64!)
        const nx = hasSocket ? bhx : 18;
        const ny = hasSocket ? bhy : (wShoulderY + Math.sin(time * 4) * 1.8 - swing * 3);
        drawWeaponSprite(ctx, 'summoner_necronomicon', 34, 28, 0.50, 0.64, nx, ny);
      } else {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(bladeAng);
        if (isGlowing && glowSprites) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
          ctx.drawImage(isBlue ? glowSprites.cyan : glowSprites.orange, 34 - 36, -36, 72, 72);
          ctx.restore();
        }
        drawWeaponSprite(ctx, 'summoner_beast_staff', 76, 34, 0.35, 0.50, 0, 0);
        ctx.restore();
      }
    }
  };

  // Overhead Ult Magic Circles (Mage 0.75s channel & Cleric instant divine circle!)
  if (h.cls === 'mage' && h.mageUltCastTimer > 0 && !h.downed) {
    const chProg = Math.max(0, Math.min(1, 1 - h.mageUltCastTimer / 0.75));
    const mw = h.mageUltCastWeapon || CLASSES.mage.weapons[h.weaponIdx].id;
    const cKey = mw === 'staff_ice' ? 'magic_circle_ice' : (mw === 'staff_lightning' ? 'magic_circle_lightning' : 'magic_circle_fire');
    const cGlow = mw === 'staff_ice' ? glowSprites?.cyan : (mw === 'staff_lightning' ? glowSprites?.violet : glowSprites?.orange);
    drawOverheadMagicCircle(ctx, cKey, cGlow, -88 - floatOff, Math.min(1, chProg / 0.22), Math.min(1, 0.35 + chProg * 0.9), time, 90);
  } else if (h.cls === 'cleric' && h.clericUltVfxTimer > 0 && !h.downed) {
    const el = Math.max(0, 1.45 - h.clericUltVfxTimer);
    drawOverheadMagicCircle(ctx, 'magic_circle_cleric', glowSprites?.amber, -84, Math.min(1, el / 0.16), Math.min(1, h.clericUltVfxTimer / 0.38), time, 84);
  }

  const usedCutoutRig =
    tryDrawCutoutRig2D(ctx, h, time, rigAnim, drawRigWeaponLayer, glowSprites) ||
    tryDrawBlenderSheet2D(ctx, h, time, rigAnim, drawRigWeaponLayer) ||
    tryDrawStep1Sprite2D(ctx, h, time, rigAnim, drawRigWeaponLayer, glowSprites);

  if (!usedCutoutRig) {
  // --- LAYER A: BACK GEAR (Capes, Wings, Backpack, Quiver, Halos, Scarf, Scabbard) ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  ctx.translate(0, -hipY);

  if (h.cls === 'vanguard') {
    const sway = (isSupermanFlight ? 22 : (isMoving ? 11 : 3.5)) + Math.sin(time * 8 + h.id) * 3;
    ctx.fillStyle = teamDark; ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-6, torsoTopY + 3);
    ctx.quadraticCurveTo(-20 - sway * 0.5, hipY - 2, -23 - sway, -5 + crouchOff * 0.45);
    ctx.lineTo(-9 - sway * 0.4, -3 + crouchOff * 0.45);
    ctx.lineTo(-3, hipY + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (h.cls === 'mage') {
    const sway = (h.ultFloatTimer > 0 ? 15 : (isMoving ? 13 : 4)) + Math.sin(time * 7.8 + h.id) * 3.5;
    ctx.fillStyle = isBlue ? '#4c1d95' : '#881337'; ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-5, torsoTopY + 2);
    ctx.quadraticCurveTo(-24 - sway * 0.5, hipY - 3, -28 - sway, -4 + crouchOff * 0.45);
    ctx.lineTo(-10 - sway * 0.3, -2 + crouchOff * 0.45);
    ctx.lineTo(-2, hipY + 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (h.cls === 'cleric') {
    const sway = (isMoving ? 11 : 3.5) + Math.sin(time * 7.2 + h.id) * 3.0;
    const robeMain = isBlue ? '#f8fafc' : '#fff7ed';
    const robeTrim = isBlue ? '#0ea5e9' : '#dc2626';
    const robeLine = isBlue ? '#1d4ed8' : '#9f1239';
    const emblemCol = isBlue ? '#10b981' : '#e11d48';

    // Feathered Angel Wings on Ultimate R (Crisp source-over preservation!)
    if ((h.clericUltVfxTimer > 0 || (h.attackAnimMax >= 0.5 && h.attackAnim > 0)) && !h.downed) {
      const t = h.clericUltVfxTimer > 0 ? h.clericUltVfxTimer : h.attackAnim;
      const elapsed = Math.max(0, 1.45 - t);
      const unfurl = h.clericUltVfxTimer > 0 ? Math.min(1, elapsed / 0.20) : 1;
      const fade = h.clericUltVfxTimer > 0 ? Math.min(1, t / 0.38) : Math.min(1, t / 0.25);
      const flapY = 1 + Math.sin(time * 7.5) * 0.06;
      const wingTex = getVfx('angel_wings');
      ctx.save();
      ctx.translate(-2, torsoTopY + 8);
      if (glowSprites?.amber) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.32 * fade;
        ctx.drawImage(glowSprites.amber, -62, -46, 124, 92);
        ctx.restore();
      }
      ctx.scale(0.35 + 0.65 * unfurl, flapY * (0.86 + 0.14 * unfurl));
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.96 * fade;
      if (wingTex) {
        const wW = 128, wH = wW * (wingTex.height / Math.max(1, wingTex.width));
        ctx.drawImage(wingTex, -wW * 0.5, -wH * 0.52, wW, wH);
      }
      ctx.restore();
    }

    // Fluttering split priestess cloak tail
    ctx.fillStyle = robeLine; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-6, hipY - 3);
    ctx.quadraticCurveTo(-18 - sway * 0.45, hipY + 7, -25 - sway * 0.8, -5 + crouchOff * 0.4);
    ctx.quadraticCurveTo(-14 - sway * 0.35, -3 + crouchOff * 0.4, -7, hipY + 7);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = robeMain;
    ctx.beginPath();
    ctx.moveTo(-5, hipY - 4);
    ctx.quadraticCurveTo(-16 - sway * 0.38, hipY + 4, -22 - sway * 0.65, -7 + crouchOff * 0.4);
    ctx.lineTo(-11 - sway * 0.25, -6 + crouchOff * 0.4);
    ctx.lineTo(-4, hipY + 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Flowing Team Sash Ribbon from backpack
    ctx.fillStyle = robeTrim; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-19, torsoTopY + 12);
    ctx.quadraticCurveTo(-27 - sway * 0.45, torsoTopY + 15, -33 - sway * 0.85, torsoTopY + 25 + Math.sin(time * 9 + h.id) * 2.5);
    ctx.lineTo(-27 - sway * 0.8, torsoTopY + 29 + Math.sin(time * 9 + h.id) * 2.5);
    ctx.quadraticCurveTo(-22 - sway * 0.35, torsoTopY + 21, -17, torsoTopY + 18);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Leather & Ivory Reliquary Backpack + Rolled Parchment Scroll (Tu six.jpg!)
    ctx.fillStyle = '#8b5a2b'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    roundRectPath(ctx, -22, torsoTopY + 3, 14.5, 21, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = robeMain;
    roundRectPath(ctx, -20.5, torsoTopY + 9, 11.5, 13, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3e5c7';
    ctx.beginPath(); ctx.arc(-15, torsoTopY, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(-15, torsoTopY, 2.8, 0, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = emblemCol;
    ctx.fillRect(-16.2, torsoTopY + 11.5, 3, 8);
    ctx.fillRect(-18.7, torsoTopY + 14, 8, 3);
  } else if (h.cls === 'archer') {
    // Leather Quiver + 5 Gold-Fletched Arrows (Cung thủ.jpg!)
    ctx.save();
    ctx.translate(-12, torsoTopY + 8);
    ctx.rotate(-0.36);
    ctx.fillStyle = '#6b3e1f'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    roundRectPath(ctx, -5, -8, 10, 22, 3); ctx.fill(); ctx.stroke();
    for (let a = -2; a <= 2; a++) {
      ctx.strokeStyle = '#e7dec8'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(a * 2.1, -8); ctx.lineTo(a * 2.6, -18); ctx.stroke();
      ctx.fillStyle = a % 2 === 0 ? '#fde047' : '#f8fafc';
      ctx.beginPath(); ctx.arc(a * 2.6, -18, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (h.cls === 'assassin') {
    // Flowing 2-Tail Shinobi Silk Scarf + Hip Scabbard (Sát thủ.jpg!)
    const sway = (isMoving ? 15 : 5.5) + Math.sin(time * 9.5 + h.id) * 4;
    const scMain = isBlue ? '#2563eb' : '#dc2626';
    const scHi = isBlue ? '#38bdf8' : '#f87171';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.fillStyle = scHi;
    ctx.beginPath();
    ctx.moveTo(-4, torsoTopY + 1);
    ctx.quadraticCurveTo(-22 - sway * 0.5, torsoTopY - 12, -35 - sway, torsoTopY - 2 + Math.sin(time * 11) * 4);
    ctx.quadraticCurveTo(-19 - sway * 0.4, torsoTopY - 2, -6, torsoTopY + 7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = scMain;
    ctx.beginPath();
    ctx.moveTo(-5, torsoTopY + 5);
    ctx.quadraticCurveTo(-24 - sway * 0.5, torsoTopY + 6, -37 - sway, torsoTopY + 18 + Math.cos(time * 10) * 4);
    ctx.quadraticCurveTo(-19 - sway * 0.3, torsoTopY + 14, -5, torsoTopY + 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Lacquered Katana Scabbard (positioned along back-hip; during Katana Q it shifts forward so hand grips it!)
    if (!(CLASSES.assassin.weapons[h.weaponIdx].id === 'katana' && h.katanaCounterTimer > 0)) {
      ctx.strokeStyle = INK; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-24, hipY + 7); ctx.lineTo(10, hipY - 2); ctx.stroke();
      ctx.strokeStyle = isBlue ? '#1e3a8a' : '#7f1d1d'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-24, hipY + 7); ctx.lineTo(10, hipY - 2); ctx.stroke();
    }
  } else if (h.cls === 'summoner') {
    // Rotating Ornate Summoning Halo (Uses Blender summoner_halo_blue/red.png if loaded!)
    const haloCol = isBlue ? '#38bdf8' : '#f43f5e';
    const haloHot = isBlue ? '#e0f2fe' : '#fecdd3';
    const haloTex = getVfx(isBlue ? 'summoner_halo_blue' : 'summoner_halo_red');
    ctx.save();
    ctx.translate(-2, headY + 2);
    ctx.globalCompositeOperation = 'lighter';
    if (haloTex) {
      ctx.rotate(time * 0.65);
      const hSz = h.summonGlowAnim > 0 ? 74 : 62;
      ctx.globalAlpha = h.summonGlowAnim > 0 ? 0.96 : 0.80;
      ctx.drawImage(haloTex, -hSz * 0.5, -hSz * 0.5, hSz, hSz);
    } else {
      if (glowSprites) {
        ctx.globalAlpha = 0.45;
        ctx.drawImage(isBlue ? glowSprites.cyan : glowSprites.crimson, -34, -34, 68, 68);
      }
      ctx.rotate(time * 0.72);
      ctx.strokeStyle = haloCol; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI * 0.5;
        ctx.fillStyle = haloHot;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 27, Math.sin(a) * 27, 2.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();

    // Long Flowing Silver Hair + Translucent Bridal/Gothic Lace Veil (Triệu hồi sư.jpg!)
    const sway = (isMoving ? 14 : 4) + Math.sin(time * 4.6 + h.id) * 3.5;
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-4, headY - 5);
    ctx.quadraticCurveTo(-19 - sway * 0.4, torsoTopY + 10, -23 - sway * 0.7, hipY + 14);
    ctx.quadraticCurveTo(-11 - sway * 0.3, hipY + 12, -4, hipY + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = isBlue ? 'rgba(224, 242, 254, 0.54)' : 'rgba(18, 12, 26, 0.78)';
    ctx.strokeStyle = isBlue ? '#7dd3fc' : '#7e22ce'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, headY - 12);
    ctx.quadraticCurveTo(-25 - sway * 0.5, torsoTopY + 4, -32 - sway, -5 + crouchOff * 0.4);
    ctx.quadraticCurveTo(-22 - sway * 0.6, -1 + crouchOff * 0.4, -14 - sway * 0.4, -4 + crouchOff * 0.4);
    ctx.quadraticCurveTo(-8 - sway * 0.2, 0, -2, hipY + 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    if (isBlue) {
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-7, hipY - 2); ctx.quadraticCurveTo(-21 - sway * 0.3, -10, -22 - sway * 0.35, -3);
      ctx.lineTo(-10, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();

  // --- LAYER B: REALISTIC 2-SEGMENT ARTICULATED LEGS & BOOTS / SKIRTS! ---
  if (h.cls === 'summoner') {
    // Graceful barefoot stepping beneath long flared Victorian gown (Triệu hồi sư.jpg!)
    const skirtSw = Math.sin(h.runPhase || 0) * (isMoving ? 5.0 : 0);
    drawArticulatedLeg(ctx, -3, hipY + 3, legs.backFoot.x * 0.62, legs.backFoot.y, legLen1, legLen2, {
      thighCol: '#fde2d2', shinCol: '#fde2d2', bootCol: '#fde2d2', width: 4.4, barefoot: true, footAng: legs.backFoot.ang,
    });
    drawArticulatedLeg(ctx, 3, hipY + 3, legs.frontFoot.x * 0.62, legs.frontFoot.y, legLen1, legLen2, {
      thighCol: '#fde2d2', shinCol: '#fde2d2', bootCol: '#fde2d2', width: 4.4, barefoot: true, footAng: legs.frontFoot.ang,
    });
    // Flowing Victorian Gown Skirt (lifts naturally when kneeling!)
    const skirtBot = isKneelCrouch ? -3 : -5;
    ctx.fillStyle = isBlue ? '#f1f5f9' : '#12121a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-9, hipY - 2); ctx.lineTo(9, hipY - 2);
    ctx.quadraticCurveTo(18 + skirtSw, hipY + 12, 19 + skirtSw, skirtBot);
    ctx.lineTo(-19 + skirtSw, skirtBot);
    ctx.quadraticCurveTo(-18 + skirtSw, hipY + 12, -9, hipY - 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (isBlue) {
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath(); ctx.moveTo(-5, hipY - 1); ctx.lineTo(5, hipY - 1); ctx.lineTo(9 + skirtSw, skirtBot - 1); ctx.lineTo(-9 + skirtSw, skirtBot - 1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-18 + skirtSw, skirtBot - 1.5); ctx.lineTo(18 + skirtSw, skirtBot - 1.5); ctx.stroke();
    } else {
      ctx.fillStyle = '#581c87';
      ctx.fillRect(-17 + skirtSw, skirtBot - 6, 34, 4.2);
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(-18 + skirtSw, skirtBot - 2.5, 36, 2.5);
      ctx.fillStyle = '#1e1b26'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10, hipY); ctx.quadraticCurveTo(0, hipY + 10, 11, hipY);
      ctx.quadraticCurveTo(13, hipY + 7, 10, hipY + 10);
      ctx.quadraticCurveTo(0, hipY + 13, -11, hipY + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (h.cls === 'cleric') {
    const tightCol = isBlue ? '#1e40af' : '#7f1d1d';
    const greaveCol = isBlue ? '#f8fafc' : '#fff1f2';
    const skirtOuter = isBlue ? '#f8fafc' : '#fff7ed';
    const skirtInner = isBlue ? '#1d4ed8' : '#9f1239';
    const skirtTrim = isBlue ? '#0ea5e9' : '#dc2626';
    const skirtSw = Math.sin(h.runPhase || 0) * (isMoving ? 3.5 : 0);

    drawArticulatedLeg(ctx, -3.5, hipY + 2, legs.backFoot.x, legs.backFoot.y, legLen1, legLen2, {
      thighCol: tightCol, shinCol: greaveCol, bootCol: '#5c361a', width: 5.2, kneePadCol: '#f5b324', footAng: legs.backFoot.ang,
    });
    drawArticulatedLeg(ctx, 3.5, hipY + 2, legs.frontFoot.x, legs.frontFoot.y, legLen1, legLen2, {
      thighCol: tightCol, shinCol: greaveCol, bootCol: '#5c361a', width: 5.2, kneePadCol: '#f5b324', footAng: legs.frontFoot.ang,
    });

    // Flared Pleated Priestess Battle-Skirt
    const skBot = Math.min(-4, hipY + 11);
    const skTip = Math.min(-2, hipY + 14);
    ctx.fillStyle = skirtInner; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-8.5, hipY - 2); ctx.lineTo(8.5, hipY - 2);
    ctx.lineTo(13.5 + skirtSw, skBot); ctx.lineTo(-13.5 + skirtSw, skBot);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = skirtOuter;
    ctx.beginPath();
    ctx.moveTo(-4, hipY - 1); ctx.lineTo(5, hipY - 1);
    ctx.lineTo(6 + skirtSw * 0.5, skBot - 1); ctx.lineTo(0.5 + skirtSw * 0.5, skTip); ctx.lineTo(-4.5 + skirtSw * 0.5, skBot - 1);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = skirtTrim; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-3.5 + skirtSw * 0.4, skBot - 1.5); ctx.lineTo(0.5 + skirtSw * 0.5, skTip - 1.5); ctx.lineTo(4.8 + skirtSw * 0.4, skBot - 1.5); ctx.stroke();
  } else if (h.cls === 'vanguard') {
    // Heavy Armored Knight Legs w/ Steel Thighs, Knee Guards, Greaves & Steel Boots (Tiên phong.jpg!)
    drawArticulatedLeg(ctx, -4, hipY + 2, legs.backFoot.x, legs.backFoot.y, legLen1, legLen2, {
      thighCol: '#64748b', shinCol: '#94a3b8', bootCol: '#cbd5e1', width: 6.4, kneePadCol: '#cbd5e1', footAng: legs.backFoot.ang,
    });
    drawArticulatedLeg(ctx, 4, hipY + 2, legs.frontFoot.x, legs.frontFoot.y, legLen1, legLen2, {
      thighCol: '#64748b', shinCol: '#94a3b8', bootCol: '#cbd5e1', width: 6.4, kneePadCol: '#cbd5e1', footAng: legs.frontFoot.ang,
    });
  } else if (h.cls === 'mage') {
    // Tactical Battle-Mage Legs w/ Purple/Crimson Knee Guards & Strapped Boots (Pháp sư.jpg!)
    drawArticulatedLeg(ctx, -3.5, hipY + 2, legs.backFoot.x, legs.backFoot.y, legLen1, legLen2, {
      thighCol: '#1e293b', shinCol: '#334155', bootCol: '#47301e', width: 5.6, kneePadCol: isBlue ? '#6d28d9' : '#9f1239', kneePadTrim: '#f5b324', footAng: legs.backFoot.ang,
    });
    drawArticulatedLeg(ctx, 3.5, hipY + 2, legs.frontFoot.x, legs.frontFoot.y, legLen1, legLen2, {
      thighCol: '#1e293b', shinCol: '#334155', bootCol: '#47301e', width: 5.6, kneePadCol: isBlue ? '#6d28d9' : '#9f1239', kneePadTrim: '#f5b324', footAng: legs.frontFoot.ang,
    });
  } else if (h.cls === 'archer') {
    // Ranger Legs w/ Forest/Crimson Trousers, Round Steel Knee Pads & Tall Leather Boots (Cung thủ.jpg!)
    const pantCol = isBlue ? '#274d35' : '#5e2415';
    drawArticulatedLeg(ctx, -3.5, hipY + 2, legs.backFoot.x, legs.backFoot.y, legLen1, legLen2, {
      thighCol: pantCol, shinCol: '#47301e', bootCol: '#3b2414', width: 5.6, kneePadCol: '#94a3b8', footAng: legs.backFoot.ang,
    });
    drawArticulatedLeg(ctx, 3.5, hipY + 2, legs.frontFoot.x, legs.frontFoot.y, legLen1, legLen2, {
      thighCol: pantCol, shinCol: '#47301e', bootCol: '#3b2414', width: 5.6, kneePadCol: '#94a3b8', footAng: legs.frontFoot.ang,
    });
  } else if (h.cls === 'assassin') {
    // Sleek Athletic Shinobi Legs w/ Baggy Trousers, Faction Shin Wraps & Tabi Sandals (Sát thủ.jpg!)
    const giCol = isBlue ? '#172033' : '#26171a';
    const wrapCol = isBlue ? '#3b82f6' : '#dc2626';
    drawArticulatedLeg(ctx, -4, hipY + 2, legs.backFoot.x, legs.backFoot.y, legLen1, legLen2, {
      thighCol: giCol, shinCol: '#1e293b', bootCol: '#1f2937', width: 5.8, wrapCol, footAng: legs.backFoot.ang,
    });
    drawArticulatedLeg(ctx, 4, hipY + 2, legs.frontFoot.x, legs.frontFoot.y, legLen1, legLen2, {
      thighCol: giCol, shinCol: '#1e293b', bootCol: '#1f2937', width: 5.8, wrapCol, footAng: legs.frontFoot.ang,
    });
  }

  // --- LAYER C: TORSO, BACK ARM, BELT & HEAD ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  ctx.translate(0, -hipY);

  // BACK ARM (drawn behind torso for crisp 2.5D layered depth!)
  if (h.cls === 'vanguard') {
    drawVanguardWeapon(ctx, h, time, torsoTopY + 7, localAim, swing, teamMain, isSupermanFlight);
  } else if (h.cls === 'cleric') {
    // Cleric Right/Back Arm: Tia Sáng & Sóng Âm cast magic; Ném Thuốc PHYSICALLY HOLDS PURPLE POTION BOTTLE!
    const wId = CLASSES.cleric.weapons[h.weaponIdx].id;
    const isPotion = wId === 'tome_orb';
    const armAng = isPotion ? (localAim - 0.55 + swing * 1.45) : (localAim - 0.12 + swing * 0.52);
    ctx.save();
    ctx.translate(5, torsoTopY + 8);
    ctx.rotate(armAng);
    drawInkedSeg(ctx, 0, 0, 9.5, 0.5, 4.4, isBlue ? '#1d4ed8' : '#9f1239');
    drawInkedSeg(ctx, 9.5, 0.5, 17, 0, 4.4, isBlue ? '#f8fafc' : '#fff1f2');
    ctx.fillStyle = '#fde2d2'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(18.5, 0, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (isPotion) {
      // Visually holds glowing purple glass potion bottle (briefly hidden right after tossing!)
      if (h.attackAnim < (h.attackAnimMax || 0.28) * 0.48) {
        const potTex = getVfx('potion_purple');
        if (potTex) {
          ctx.drawImage(potTex, 13, -11, 20, 20);
        } else {
          ctx.fillStyle = '#a855f7'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(23, 1, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#e9d5ff'; ctx.beginPath(); ctx.arc(21.5, -0.5, 1.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#cbd5e1'; ctx.fillRect(21, -6.5, 4, 3); ctx.strokeRect(21, -6.5, 4, 3);
          ctx.fillStyle = '#b45309'; ctx.fillRect(21.4, -9, 3.2, 2.8); ctx.strokeRect(21.4, -9, 3.2, 2.8);
        }
      }
    } else {
      const cCol = h.weaponIdx === 0 ? '#fef08a' : '#34d399';
      ctx.fillStyle = cCol;
      ctx.beginPath(); ctx.arc(22, 0, 4.0 + swing * 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (h.cls === 'assassin' && CLASSES.assassin.weapons[h.weaponIdx].id === 'daggers') {
    // ASSASSIN BACK ARM HOLDING 2ND REVERSE-GRIP GLOWING DAGGER (Exact Sát thủ.jpg silhouette!)
    const edgeCol = isBlue ? '#38bdf8' : '#fb7185';
    const hit2Swing = h.daggerHit2Timer > 0 ? Math.sin((h.daggerHit2Timer / 0.13) * Math.PI) : 0;
    ctx.save();
    ctx.translate(4, torsoTopY + 8);
    ctx.rotate(localAim - 0.65 + hit2Swing * 1.9);
    drawInkedSeg(ctx, 0, 0, 9.5, -2.5, 4.8, isBlue ? '#172033' : '#26171a');
    drawInkedSeg(ctx, 9.5, -2.5, 17, 0, 4.5, '#cbd5e1');
    // Reverse-grip curved glowing dagger in back hand!
    ctx.fillStyle = '#f1f5f9'; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(15, -2); ctx.lineTo(31, -4.5); ctx.lineTo(37, 0); ctx.lineTo(29, 3.5); ctx.lineTo(15, 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(34, 0); ctx.stroke();
    ctx.restore();
  } else if (h.cls === 'summoner' && CLASSES.summoner.weapons[h.weaponIdx].id === 'necronomicon') {
    // Summoner Necronomicon Back Arm casts necrotic bolts just like Cleric!
    ctx.save();
    ctx.translate(5, torsoTopY + 8);
    ctx.rotate(localAim - 0.15 + swing * 0.5);
    drawInkedSeg(ctx, 0, 0, 10, 0.5, 4.2, isBlue ? '#e2e8f0' : '#18181b');
    drawInkedSeg(ctx, 10, 0.5, 17, 0, 4.0, isBlue ? '#f8fafc' : '#27272a');
    ctx.fillStyle = isBlue ? '#38bdf8' : '#c084fc';
    ctx.beginPath(); ctx.arc(21, 0, 4.0 + swing * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // MAIN TORSO ARMOR / TUNIC / BODICE
  if (h.cls === 'cleric') {
    const robeMain = isBlue ? '#f8fafc' : '#fff7ed';
    const underTunic = isBlue ? '#1d4ed8' : '#9f1239';
    const trimCol = isBlue ? '#0ea5e9' : '#dc2626';
    const crossCol = isBlue ? '#0ea5e9' : '#dc2626';

    ctx.fillStyle = underTunic; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10.5, torsoTopY + 2); ctx.quadraticCurveTo(0, torsoTopY - 1, 10.5, torsoTopY + 2);
    ctx.lineTo(7.8, hipY - 2); ctx.lineTo(-7.8, hipY - 2); ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = robeMain;
    ctx.beginPath();
    ctx.moveTo(-7.2, torsoTopY + 2); ctx.lineTo(8.2, torsoTopY + 2);
    ctx.lineTo(6.6, hipY - 2); ctx.lineTo(-6.0, hipY - 2); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Draped Priestess Collar Shawl
    ctx.fillStyle = robeMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-10.5, torsoTopY + 1); ctx.quadraticCurveTo(0, torsoTopY + 8.5, 10.5, torsoTopY + 1);
    ctx.lineTo(9.5, torsoTopY - 2); ctx.quadraticCurveTo(0, torsoTopY + 1, -9.5, torsoTopY - 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = trimCol; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-8.5, torsoTopY + 2.5); ctx.quadraticCurveTo(0, torsoTopY + 7.2, 8.5, torsoTopY + 2.5); ctx.stroke();

    // Sacred Cross Chest Emblem + Waist Belt
    ctx.fillStyle = crossCol;
    ctx.fillRect(0.6, torsoTopY + 8, 3.4, 9.5); ctx.fillRect(-2.4, torsoTopY + 11, 9.4, 3.4);
    ctx.fillStyle = '#f5b324'; ctx.beginPath(); ctx.arc(2.3, torsoTopY + 12.7, 2.0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b3e1f'; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    roundRectPath(ctx, -9.0, hipY - 3.5, 18.0, 4.5, 1.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5b324'; ctx.fillRect(0, hipY - 4.0, 5.0, 5.5); ctx.strokeRect(0, hipY - 4.0, 5.0, 5.5);
  } else {
    const torsoW = isSleek ? 20 : 23;
    const torsoH = hipY - torsoTopY + 2;
    const torsoCol = h.cls === 'vanguard' ? teamMain
      : (h.cls === 'mage' ? (isBlue ? '#5b21b6' : '#9f1239')
      : (h.cls === 'assassin' ? (isBlue ? '#172033' : '#26171a')
      : (h.cls === 'summoner' ? (isBlue ? '#f1f5f9' : '#14141c')
      : (isBlue ? '#2f6b47' : '#85351e'))));
    ctx.fillStyle = torsoCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    if (isSleek) {
      // Athletic V-taper (Assassin) or hourglass Victorian bodice (Summoner)
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.54, torsoTopY + 1);
      ctx.lineTo(torsoW * 0.54, torsoTopY + 1);
      ctx.lineTo(torsoW * 0.40, hipY);
      ctx.lineTo(-torsoW * 0.40, hipY);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      roundRectPath(ctx, -torsoW * 0.5, torsoTopY, torsoW, torsoH, 6); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRectPath(ctx, 1, torsoTopY + 2, torsoW * 0.36, torsoH - 5, 3); ctx.fill();
  }

  // Class Torso Details
  if (h.cls === 'vanguard') {
    ctx.fillStyle = teamLight;
    ctx.fillRect(-3, torsoTopY + 3, 9, hipY - torsoTopY + 2);
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.6;
    ctx.strokeRect(-3, torsoTopY + 3, 9, hipY - torsoTopY + 2);
  } else if (h.cls === 'mage') {
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(2, torsoTopY + 2); ctx.lineTo(2, hipY + 3); ctx.stroke();
    // 2 Glowing Round Mana Flasks at Belt (Pháp sư.jpg!)
    ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(-4, hipY + 5, 4.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(3.5, hipY + 6, 4.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Shoulder Ice Crystal Cluster (Pháp sư.jpg!)
    ctx.fillStyle = '#67e8f9'; ctx.strokeStyle = INK; ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-11, torsoTopY - 7); ctx.lineTo(-6, torsoTopY + 2); ctx.lineTo(-11, torsoTopY + 7); ctx.lineTo(-16, torsoTopY + 1);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (h.cls === 'archer') {
    // Quilted leather crossed chest straps (Cung thủ.jpg!)
    ctx.strokeStyle = '#6b3e1f'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-9, torsoTopY + 2); ctx.lineTo(9, hipY - 1); ctx.moveTo(9, torsoTopY + 2); ctx.lineTo(-9, hipY - 1); ctx.stroke();
  } else if (h.cls === 'assassin') {
    // Wrapped faction scarf collar + crossed shinobi gi + tied waist sash w/ kunai!
    ctx.fillStyle = isBlue ? '#2563eb' : '#dc2626'; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    roundRectPath(ctx, -10, torsoTopY - 2, 20, 6.5, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = isBlue ? '#38bdf8' : '#f87171'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-6, torsoTopY + 6); ctx.lineTo(6, hipY - 2); ctx.stroke();
    ctx.fillStyle = isBlue ? '#2563eb' : '#dc2626';
    ctx.fillRect(-10, hipY - 4, 20, 5.5);
    ctx.beginPath(); ctx.moveTo(2, hipY + 1); ctx.lineTo(8, hipY + 13); ctx.lineTo(1, hipY + 11); ctx.closePath(); ctx.fill();
    // 2 Steel Kunai tucked at hip sash!
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-7, hipY + 1); ctx.lineTo(-11, hipY + 11); ctx.lineTo(-5, hipY + 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (h.cls === 'summoner') {
    if (isBlue) {
      ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.4;
      roundRectPath(ctx, -10.5, torsoTopY, 21, 5.5, 3); ctx.fill(); ctx.stroke();
      // Gold floral brooch cluster down bodice + mini chained hip spellbook (Triệu hồi sư.jpg!)
      ctx.fillStyle = '#f5b324'; ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(2.5, torsoTopY + 9, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(6.2, torsoTopY + 11.5, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(3.2, torsoTopY + 14.5, 2.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2563eb'; ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.3;
      roundRectPath(ctx, -10.5, hipY + 1, 7.5, 8.5, 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#1e1b26'; ctx.strokeStyle = '#7e22ce'; ctx.lineWidth = 1.5;
      roundRectPath(ctx, -6.5, torsoTopY - 3, 13, 4.8, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(2, torsoTopY + 3); ctx.lineTo(2, hipY + 1); ctx.stroke();
      ctx.fillStyle = '#581c87'; ctx.fillRect(-9.5, hipY - 2, 19, 4.2);
    }
    // Iconic 2 Long Front Silver Braids (Triệu hồi sư.jpg!)
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, torsoTopY + 1); ctx.lineTo(-5, hipY + 12); ctx.moveTo(6, torsoTopY + 1); ctx.lineTo(7, hipY + 12); ctx.stroke();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.moveTo(-4, torsoTopY + 1); ctx.lineTo(-5, hipY + 12); ctx.moveTo(6, torsoTopY + 1); ctx.lineTo(7, hipY + 12); ctx.stroke();
    ctx.fillStyle = isBlue ? '#38bdf8' : '#a855f7';
    ctx.fillRect(-6.4, hipY + 9, 2.8, 2.4); ctx.fillRect(5.6, hipY + 9, 2.8, 2.4);
  }

  if (h.cls !== 'assassin' && h.cls !== 'summoner' && h.cls !== 'cleric') {
    ctx.fillStyle = '#5c361a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.fillRect(-11.5, hipY - 3, 23, 5.2); ctx.strokeRect(-11.5, hipY - 3, 23, 5.2);
    ctx.fillStyle = '#f5b324';
    ctx.fillRect(1, hipY - 3.5, 6.2, 6.2); ctx.strokeRect(1, hipY - 3.5, 6.2, 6.2);
  }

  // --- HEAD & HELM / HAT / HOOD (Authentic Reference Proportions!) ---
  ctx.save();
  ctx.translate(0, headY);
  const headTilt = isSupermanFlight ? -0.35 : Math.max(-0.26, Math.min(0.26, localAim * 0.28));
  ctx.rotate(headTilt);

  if (h.cls === 'vanguard') {
    ctx.fillStyle = teamMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-2, -12); ctx.quadraticCurveTo(-18, -23, -22, -5); ctx.quadraticCurveTo(-12, -9, -7, -2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    roundRectPath(ctx, -11, -13, 22, 22, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath(); ctx.arc(2, -8, 5.5, Math.PI, Math.PI * 1.9); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, -4.5, 10.5, 3.6); ctx.fillRect(4.5, -4.5, 2.8, 9.5);
    ctx.fillRect(1, 0, 1.9, 5.5); ctx.fillRect(8.8, 0, 1.9, 5.5);
  } else if (h.cls === 'mage') {
    ctx.fillStyle = '#1e2436'; ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath(); ctx.ellipse(4.8, -2, 3.6, 1.8, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9.8, -2.4, 2.0, 1.4, 0.1, 0, Math.PI * 2); ctx.fill();
    const hatCol = isBlue ? '#6d28d9' : '#be123c';
    ctx.fillStyle = hatCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, -7.5, 21, 5.2, -0.06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, -8.5); ctx.quadraticCurveTo(-8, -27, -19, -30); ctx.quadraticCurveTo(2, -30, 10.5, -8.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e1b4b'; ctx.fillRect(-10.5, -12.5, 21, 4.2);
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.fillRect(2, -14, 7.6, 6.2); ctx.strokeRect(2, -14, 7.6, 6.2);
    ctx.fillStyle = '#1e1b4b'; ctx.fillRect(4.3, -12, 2.8, 2.4);
  } else if (h.cls === 'cleric') {
    const hoodOuter = isBlue ? '#f8fafc' : '#fff7ed';
    const hoodInner = isBlue ? '#0284c7' : '#9f1239';
    const hoodTrim  = isBlue ? '#38bdf8' : '#dc2626';
    const hairMain  = isBlue ? '#fbbf24' : '#6b1d2b';
    const hairHi    = isBlue ? '#fef08a' : '#a8324a';
    const hairTie   = isBlue ? '#0ea5e9' : '#e11d48';
    const eyeMain   = isBlue ? '#0284c7' : '#be123c';
    const eyeLight  = isBlue ? '#38bdf8' : '#fb7185';
    const ponyBob   = Math.sin(time * 8.2 + h.id) * (isMoving ? 3.5 : 1.4) + (isMoving ? -3.0 : 0);

    // Ponytail
    ctx.fillStyle = hairMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-7, -7); ctx.quadraticCurveTo(-18, -19 + ponyBob * 0.4, -26, -10 + ponyBob);
    ctx.quadraticCurveTo(-21, -5 + ponyBob * 0.8, -25, -2 + ponyBob);
    ctx.quadraticCurveTo(-15, -1 + ponyBob * 0.4, -9, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hairTie; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(-10, -5.5, 3.0, 4.2, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Open-Front Hood + Expressive Feminine Face
    ctx.fillStyle = hoodOuter; ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.arc(-1, -1.5, 13.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hoodInner;
    ctx.beginPath(); ctx.arc(2.5, -0.5, 10.6, -Math.PI * 0.62, Math.PI * 0.56); ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#fde2d2'; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.arc(3.3, 0.8, 8.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(251, 113, 133, 0.38)';
    ctx.beginPath(); ctx.ellipse(4.4, 3.4, 2.2, 1.1, 0, 0, Math.PI * 2); ctx.fill();

    // Expressive eyes
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(6.2, 0.0, 2.7, 2.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeMain; ctx.beginPath(); ctx.ellipse(6.7, 0.2, 2.0, 2.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeLight; ctx.beginPath(); ctx.arc(6.8, 0.9, 1.0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(6.9, -0.1, 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(6.0, -0.9, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(3.4, -1.9); ctx.quadraticCurveTo(6.3, -3.3, 9.2, -1.6); ctx.stroke();

    // Side-parted bangs
    ctx.fillStyle = hairMain; ctx.strokeStyle = INK; ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4, -7.5); ctx.quadraticCurveTo(3, -11, 10.8, -6.2);
    ctx.lineTo(9.8, -2.5); ctx.lineTo(6.8, -5.0); ctx.lineTo(3.8, -2.0); ctx.lineTo(1.4, -5.2);
    ctx.quadraticCurveTo(-1.1, 2.4, 0.8, 8.2); ctx.quadraticCurveTo(-4.0, 5.8, -4.3, -1.4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hairHi; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-0.5, -6.8); ctx.quadraticCurveTo(3.8, -8.2, 7.8, -5.8); ctx.stroke();

    // Hood Brim & Gold Forehead Cross
    ctx.fillStyle = hoodOuter; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-7.5, -12.5); ctx.quadraticCurveTo(3, -15.8, 11.8, -7.0);
    ctx.quadraticCurveTo(4.5, -10.0, -4.8, -7.0); ctx.quadraticCurveTo(-8.0, 0, -4.8, 8.8);
    ctx.lineTo(-10, 7.0); ctx.quadraticCurveTo(-13.8, -2.8, -7.5, -12.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hoodTrim; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(-4.8, 8.4); ctx.quadraticCurveTo(-7.8, -0.5, -4.3, -7.0); ctx.quadraticCurveTo(4.3, -10.0, 11.4, -7.0); ctx.stroke();
    ctx.fillStyle = '#f5b324'; ctx.fillRect(3.0, -13.5, 2.1, 5.0); ctx.fillRect(1.5, -12.0, 5.1, 2.0);
  } else if (h.cls === 'archer') {
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.arc(0, 0, 10.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = isBlue ? '#387f54' : '#9a3412';
    ctx.beginPath();
    ctx.moveTo(-4, -11.5); ctx.quadraticCurveTo(-17, -13.5, -18, 1);
    ctx.quadraticCurveTo(-9, 11.5, 2, 10.5); ctx.lineTo(-2, 0);
    ctx.quadraticCurveTo(3, -8.5, 11.5, -5.5); ctx.quadraticCurveTo(7.5, -14.5, -4, -11.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Glowing ORANGE-GOLD Round Ranger Goggles (Exact Cung thủ.jpg!)
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(5.8, -1.5, 4.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = inStealth ? '#fef08a' : '#f59e0b';
    ctx.beginPath(); ctx.arc(6.2, -1.5, 2.6, 0, Math.PI * 2); ctx.fill();
    // Gleaming sniper flare from eye during Vô Hình / Stealth (Cung thủ.jpg ULTIMATE!)
    if (inStealth && !isEnemy) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-4, -1.5); ctx.lineTo(26, -1.5); ctx.stroke();
      ctx.restore();
    }
  } else if (h.cls === 'assassin') {
    // Sleek Anime Shinobi Head (Proportional to Sát thủ.jpg — smaller sharper anime head!)
    const hairCol = isBlue ? '#1e293b' : '#291a1c';
    ctx.fillStyle = hairCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-3, -9); ctx.lineTo(-21, -21); ctx.lineTo(-13, -11);
    ctx.lineTo(-23, -12); ctx.lineTo(-11, -4); ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#f5d0b5';
    ctx.beginPath(); ctx.arc(0, 0, 10.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hairCol;
    ctx.beginPath(); ctx.arc(-1, -2.5, 10.2, Math.PI * 0.9, Math.PI * 2.05); ctx.lineTo(10, -3.5); ctx.lineTo(4.5, -6.5); ctx.lineTo(-7.5, -3.5); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Metal Ninja Forehead Headband
    ctx.fillStyle = isBlue ? '#2563eb' : '#dc2626';
    ctx.fillRect(-10, -7.2, 20, 3.6);
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    roundRectPath(ctx, 0, -8.2, 9.2, 5.0, 1.5); ctx.fill(); ctx.stroke();

    // Half-Face Mask (Blue Crescent vs Red Horned Oni!)
    ctx.fillStyle = isBlue ? '#334155' : '#18181b';
    ctx.strokeStyle = isBlue ? '#38bdf8' : '#dc2626'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.roundRect(-2, 0.2, 11.8, 9.2, 2.8); ctx.fill(); ctx.stroke();
    if (isBlue) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.arc(4.6, 4.8, 2.7, 0.5, Math.PI * 1.6); ctx.stroke();
    } else {
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.moveTo(3.5, 6.8); ctx.lineTo(4.9, 3.5); ctx.lineTo(6.3, 6.8); ctx.fill();
      ctx.beginPath(); ctx.moveTo(7.2, 6.8); ctx.lineTo(8.6, 3.8); ctx.lineTo(9.8, 6.8); ctx.fill();
    }
    ctx.fillStyle = isBlue ? '#38bdf8' : '#fbbf24';
    ctx.beginPath(); ctx.ellipse(4.5, -2.2, 3.2, 1.6, -0.18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9.0, -2.5, 1.8, 1.3, 0.1, 0, Math.PI * 2); ctx.fill();

    if (h.katanaUltWindup > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-16, -2.2); ctx.lineTo(30, -2.2); ctx.stroke();
      ctx.restore();
    }
  } else if (h.cls === 'summoner') {
    // Sleek Delicate Anime Victorian Head (Triệu hồi sư.jpg!)
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.arc(-2, -1, 11.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef2f2';
    ctx.beginPath(); ctx.arc(2.2, 0.5, 8.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, -3.0, 9.8, Math.PI * 0.96, Math.PI * 2.02);
    ctx.lineTo(9, -1); ctx.lineTo(4.5, -5.2); ctx.lineTo(0, -1); ctx.lineTo(-4.5, -5.2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (isBlue) {
      ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.4;
      for (let k = -8; k <= 8; k += 4) {
        ctx.beginPath(); ctx.arc(k, -9.8 + Math.abs(k) * 0.14, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(5.2, -0.4, 2.4, 2.0, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(5.8, -0.9, 0.85, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#111318'; ctx.strokeStyle = '#7e22ce'; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.arc(-1, -2.2, 12.6, Math.PI * 0.68, Math.PI * 1.94); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(0, -2.2, 10.6, Math.PI * 0.85, Math.PI * 1.85); ctx.stroke();
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(5.2, -0.4, 2.4, 2.0, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(5.8, -0.9, 0.85, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore(); // end head

  // --- LAYER D: FRONT PAULDRON, ARTICULATED ARMS & SIGNATURE WEAPONS / ANIMATIONS! ---
  if (h.cls === 'vanguard') {
    // Rounded Steel Shoulder Pauldron + Glowing Cyan Diamond Rune!
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.arc(-4, torsoTopY + 5, 8.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-4, torsoTopY + 1); ctx.lineTo(-1, torsoTopY + 5); ctx.lineTo(-4, torsoTopY + 9); ctx.lineTo(-7, torsoTopY + 5);
    ctx.closePath(); ctx.fill();

    // Tall Tower Shield (tucked tightly along left side during Superman flight or Spear windup, raised forward on Block!)
    const shX = isSupermanFlight ? -11 : (h.blocking ? 18 : 10);
    const shY = isSupermanFlight ? torsoTopY + 14 : (h.blocking ? torsoTopY + 12 : torsoTopY + 16);
    ctx.save();
    ctx.translate(shX, shY);
    if (h.blocking) ctx.scale(1.12, 1.12);
    if (!drawWeaponSprite(ctx, isBlue ? 'vanguard_shield_blue' : 'vanguard_shield_red', 28, 39, 0.5, 0.5)) {
      ctx.fillStyle = teamMain; ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 2.7;
      ctx.beginPath();
      ctx.moveTo(-7, -15); ctx.quadraticCurveTo(0, -19, 7, -15);
      ctx.lineTo(7, 10); ctx.lineTo(0, 18); ctx.lineTo(-7, 10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(3.5, 1); ctx.lineTo(0, 9); ctx.lineTo(-3.5, 1);
      ctx.closePath(); ctx.fill();
    }

    if (h.blocking && !h.downed) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const swTex = getVfx(isBlue ? 'shield_wall_cyan' : 'shield_wall_red');
      if (swTex) {
        ctx.globalAlpha = 0.85 + Math.sin(time * 12) * 0.12;
        ctx.drawImage(swTex, -8, -36, 48, 72);
      } else {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5;
        ctx.globalAlpha = 0.75 + Math.sin(time * 12) * 0.15;
        ctx.beginPath(); ctx.arc(-6, 0, 26, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  } else if (h.cls === 'mage') {
    const elemCols = ['#f97316', '#38bdf8', '#c084fc'];
    const elemHot = ['#fef08a', '#e0f2fe', '#f5d0fe'];
    const eCol = elemCols[h.weaponIdx] || elemCols[0];
    const eHot = elemHot[h.weaponIdx] || elemHot[0];
    const sleeveCol = isBlue ? '#5b21b6' : '#9f1239';

    if (h.ultFloatTimer > 0 && !h.downed) {
      // MAGE R FLOATING CAST: BOTH ARTICULATED HANDS TIGHTLY GRIPPING STAFF RAISED STRAIGHT UP TO THE SKY!
      ctx.save();
      const staffX = 2;
      const staffTopY = headY - 44;
      const staffBotY = torsoTopY + 8;
      // Back & Front raised arms tightly gripping vertical staff shaft overhead!
      drawInkedSeg(ctx, -6, torsoTopY + 6, -4, headY - 8, 4.8, sleeveCol);
      drawInkedSeg(ctx, -4, headY - 8, staffX - 1, headY - 22, 4.6, sleeveCol);
      drawInkedSeg(ctx, 6, torsoTopY + 6, 8, headY - 6, 4.8, sleeveCol);
      drawInkedSeg(ctx, 8, headY - 6, staffX + 1, headY - 16, 4.6, sleeveCol);

      // Vertical ornate staff raised straight skyward!
      ctx.strokeStyle = INK; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(staffX, staffBotY); ctx.lineTo(staffX, staffTopY + 12); ctx.stroke();
      ctx.strokeStyle = '#47362b'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(staffX, staffBotY); ctx.lineTo(staffX, staffTopY + 12); ctx.stroke();

      // Gloved hands gripping tightly
      ctx.fillStyle = '#334155'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(staffX, headY - 22, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(staffX, headY - 14, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Blazing Crescent Claw & Elemental Gem pulsing high in the sky!
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(staffX, staffTopY + 5, 9.5, Math.PI * 1.98, Math.PI * 1.02, true); ctx.stroke();
      ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(staffX, staffTopY + 5, 9.5, Math.PI * 1.98, Math.PI * 1.02, true); ctx.stroke();

      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (glowSprites) {
        const gSpr = h.weaponIdx === 0 ? glowSprites.orange : (h.weaponIdx === 1 ? glowSprites.cyan : glowSprites.violet);
        const rad = 36 + Math.sin(time * 24) * 6;
        ctx.drawImage(gSpr, staffX - rad, staffTopY - rad, rad * 2, rad * 2);
      }
      ctx.restore();
      ctx.fillStyle = eCol; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(staffX, staffTopY - 8); ctx.lineTo(staffX + 6, staffTopY + 1);
      ctx.lineTo(staffX, staffTopY + 9); ctx.lineTo(staffX - 6, staffTopY + 1);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = eHot; ctx.beginPath(); ctx.arc(staffX, staffTopY, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      // Standard 2-Hand Aimed Gold Crescent-Claw Elemental Staff (Blender Cel-Shaded PNG + Procedural Fallback!)
      const staffKey = h.weaponIdx === 0 ? 'mage_staff_fire' : (h.weaponIdx === 1 ? 'mage_staff_ice' : 'mage_staff_lightning');
      ctx.save();
      ctx.translate(2, torsoTopY + 10);
      ctx.rotate(localAim + swing * 0.28);
      drawInkedSeg(ctx, -6, 2, 3, 5, 4.8, sleeveCol);
      drawInkedSeg(ctx, 3, 5, 12, 0, 4.8, sleeveCol);
      if (!drawWeaponSprite(ctx, staffKey, 76, 31, 0.36, 0.5, 4, 0)) {
        ctx.strokeStyle = INK; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(28, 0); ctx.stroke();
        ctx.strokeStyle = '#47362b'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(28, 0); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(33, 0, 9, Math.PI * 0.48, Math.PI * 1.52); ctx.stroke();
        ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(33, 0, 9, Math.PI * 0.48, Math.PI * 1.52); ctx.stroke();
        ctx.fillStyle = eCol; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(43, 0); ctx.lineTo(35, -5.5); ctx.lineTo(29, 0); ctx.lineTo(35, 5.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = eHot; ctx.beginPath(); ctx.arc(36, -1, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  } else if (h.cls === 'cleric') {
    const pauldronFill = isBlue ? '#f8fafc' : '#fff7ed';
    const sleeveCol = isBlue ? '#1d4ed8' : '#9f1239';
    const badgeCol = isBlue ? '#0ea5e9' : '#dc2626';

    ctx.fillStyle = pauldronFill; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.arc(-4.2, torsoTopY + 5, 6.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-4.2, torsoTopY + 5, 5.0, -Math.PI * 0.8, Math.PI * 0.35); ctx.stroke();
    ctx.fillStyle = badgeCol;
    ctx.fillRect(-5.3, torsoTopY + 2.3, 2.2, 5.4); ctx.fillRect(-6.9, torsoTopY + 3.9, 5.4, 2.2);

    // Left Articulated Arm cradling Open Holy Tome (with Close-Then-Open Snap on Q & R!)
    const bookX = 16, bookY = torsoTopY + 11;
    drawInkedSeg(ctx, -3, torsoTopY + 8, 5, torsoTopY + 13, 4.4, sleeveCol);
    drawInkedSeg(ctx, 5, torsoTopY + 13, bookX - 3, bookY + 4, 4.4, pauldronFill);

    const covCol = h.weaponIdx === 0 ? '#92400e' : (h.weaponIdx === 1 ? '#065f46' : '#581c87');
    const sparkCol = h.weaponIdx === 0 ? '#fde047' : (h.weaponIdx === 1 ? '#34d399' : '#c084fc');
    drawAnimatedTome(ctx, bookX, bookY, covCol, '#fef3c7', sparkCol, h.bookSnapAnim || 0, swing, time, false);
  } else if (h.cls === 'archer') {
    const wId = CLASSES.archer.weapons[h.weaponIdx].id;
    const slCol = isBlue ? '#2f6b47' : '#85351e';
    const slHi = isBlue ? '#387f54' : '#9a3412';
    ctx.save();
    ctx.translate(2, torsoTopY + 9);
    ctx.rotate(localAim);

    if (wId === 'crossbow') {
      drawInkedSeg(ctx, -4, 2, 5, 4, 4.8, slCol);
      drawInkedSeg(ctx, 5, 4, 15, 1, 4.8, slHi);
      if (!drawWeaponSprite(ctx, 'archer_crossbow', 44, 28, 0.34, 0.5, 6, 0)) {
        ctx.fillStyle = '#6b3e1f'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        roundRectPath(ctx, -4, -3, 28, 6.5, 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(20, -12); ctx.quadraticCurveTo(25, 0, 20, 12); ctx.stroke();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(20, -12); ctx.quadraticCurveTo(25, 0, 20, 12); ctx.stroke();
      }
      if (h.xbowAmmo > 0 && h.xbowReload <= 0) {
        ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(31, -2); ctx.stroke();
      }
    } else {
      const isLong = wId === 'longbow';
      const bowW = isLong ? 34 : 24;
      const bowH = isLong ? 66 : 42;
      const halfH = isLong ? bowH * 0.4336 : bowH * 0.40;
      const gripX = isLong ? 24 : 19;
      const tipX = gripX - bowW * (isLong ? 0.4766 : 0.31);

      let pull = 0, hideArrow = false;
      if (isLong) {
        if (h.chargingBow) pull = 0.28 + h.bowCharge * 0.72;
        else if (h.attackAnim > 0.10 || h.longReload > 0.25) hideArrow = true;
        else pull = 0.22;
      } else {
        if (h.attackAnim > 0) {
          const prog = h.attackAnim / (h.attackAnimMax || 0.22);
          pull = prog > 0.55 ? 0.75 : 0;
          hideArrow = prog <= 0.55;
        } else if (h.shortReload > 0.25) hideArrow = true;
        else pull = 0.28;
      }
      const nockX = tipX - pull * (isLong ? 11.5 : 9.0);

      // Front extended bow-holding articulated arm
      drawInkedSeg(ctx, 2, 1, gripX * 0.52, 2.5, 4.8, slCol);
      drawInkedSeg(ctx, gripX * 0.52, 2.5, gripX - 1, 0, 4.6, slHi);

      // Redesigned Crimson Crescent Longbow (Image 1) vs Compact Green Recurve Shortbow
      const bowKey = isLong ? 'archer_longbow' : 'archer_shortbow';
      if (!drawWeaponSprite(ctx, bowKey, bowW, bowH, isLong ? 0.6875 : 0.60, 0.50, gripX, 0)) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
        ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.quadraticCurveTo(gripX + 5, 0, tipX, halfH); ctx.stroke();
        ctx.strokeStyle = isLong ? '#d94548' : '#15803d'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.quadraticCurveTo(gripX + 5, 0, tipX, halfH); ctx.stroke();
      }

      // Live 2-segment bowstring
      if (isLong) {
        ctx.strokeStyle = '#1e1922'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.lineTo(nockX, 0); ctx.lineTo(tipX, halfH); ctx.stroke();
        ctx.strokeStyle = '#5c5262'; ctx.lineWidth = 0.95;
        ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.lineTo(nockX, 0); ctx.lineTo(tipX, halfH); ctx.stroke();
      } else {
        ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.lineTo(nockX, 0); ctx.lineTo(tipX, halfH); ctx.stroke();
      }

      if (!hideArrow) {
        const arrLen = isLong ? 34 : 26;
        ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.moveTo(nockX, 0); ctx.lineTo(nockX + arrLen, 0); ctx.stroke();
        ctx.strokeStyle = (isLong && h.bowCharge > 0.8) ? '#fde047' : '#e7dec8'; ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(nockX, 0); ctx.lineTo(nockX + arrLen, 0); ctx.stroke();
        ctx.fillStyle = (isLong && h.bowCharge > 0.8) ? '#f59e0b' : '#fde047';
        ctx.beginPath(); ctx.moveTo(nockX + arrLen + 6, 0); ctx.lineTo(nockX + arrLen - 2, -3.5); ctx.lineTo(nockX + arrLen - 2, 3.5); ctx.closePath(); ctx.fill();
      }

      // Back string-drawing arm (bent elbow drawing string back to cheek!)
      const drawElbow = solve2Bone(-5, 0, nockX, 0, 10, 10, 1);
      drawInkedSeg(ctx, -5, 0, drawElbow.x, drawElbow.y, 4.8, slCol);
      drawInkedSeg(ctx, drawElbow.x, drawElbow.y, nockX, 0, 4.6, slHi);
      ctx.fillStyle = '#5c361a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(nockX, 0, 3.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  } else if (h.cls === 'assassin') {
    // Tiered Layered Samurai Shoulder Pauldron (Silver Blue vs Black-Gold Red — Sát thủ.jpg!)
    ctx.fillStyle = isBlue ? '#94a3b8' : '#27272a';
    ctx.strokeStyle = isBlue ? INK : '#f59e0b'; ctx.lineWidth = 2.0;
    roundRectPath(ctx, -12, torsoTopY + 1, 13, 6, 2.5); ctx.fill(); ctx.stroke();
    roundRectPath(ctx, -13, torsoTopY + 6.5, 13, 6, 2.5); ctx.fill(); ctx.stroke();

    const wId = CLASSES.assassin.weapons[h.weaponIdx].id;
    const edgeCol = isBlue ? '#38bdf8' : '#fb7185';
    const hotCol = isBlue ? '#e0f2fe' : '#fef08a';
    const slCol = isBlue ? '#172033' : '#26171a';
    ctx.save();
    ctx.translate(3, torsoTopY + 9);

    if (wId === 'daggers') {
      // FRONT ARM HOLDING MATCHING REVERSE-GRIP GLOWING DAGGER (Blender PNG + fallback!)
      ctx.rotate(localAim - 0.5 + swing * 2.15);
      drawInkedSeg(ctx, -5, 0, 4, 3, 4.8, slCol);
      drawInkedSeg(ctx, 4, 3, 12, 0, 4.6, '#cbd5e1');
      if (!drawWeaponSprite(ctx, isBlue ? 'assassin_dagger_blue' : 'assassin_dagger_red', 38, 19, 0.28, 0.5, 11, 0)) {
        ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
        ctx.beginPath(); ctx.arc(10, 0, 3.1, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath(); ctx.moveTo(13, -2.5); ctx.lineTo(32, -4.2); ctx.lineTo(38, 0); ctx.lineTo(30, 4.2); ctx.lineTo(13, 2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = edgeCol; ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(35, 0); ctx.stroke();
      }
    } else if (wId === 'shuriken') {
      ctx.rotate(localAim + swing * 0.95);
      drawInkedSeg(ctx, -4, 0, 6, 2, 4.8, slCol);
      drawInkedSeg(ctx, 6, 2, 15, 0, 4.6, '#cbd5e1');
      ctx.save();
      ctx.translate(21, 0); ctx.rotate(time * 14);
      if (!drawWeaponSprite(ctx, 'assassin_shuriken', 22, 22, 0.5, 0.5)) {
        ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5;
          ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
          ctx.lineTo(Math.cos(a + 0.45) * 4, Math.sin(a + 0.45) * 4);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = edgeCol; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else {
      // KATANA SPECIALIZED ANIMATIONS!
      if (h.katanaCounterTimer > 0) {
        // KATANA Q (PHẢN ĐÒN): IMMEDIATELY SHEATHED! 1 HAND GRIPS SCABBARD (SAYA), 1 HAND GRIPS HILT (TSUKA)!
        const sayaY = hipY - (torsoTopY + 9) - 1;
        // Drawn scabbard held forward across waist!
        ctx.strokeStyle = INK; ctx.lineWidth = 6.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-26, sayaY + 5); ctx.lineTo(10, sayaY - 1); ctx.stroke();
        ctx.strokeStyle = isBlue ? '#1e3a8a' : '#7f1d1d'; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.moveTo(-26, sayaY + 5); ctx.lineTo(10, sayaY - 1); ctx.stroke();
        // Katana hilt protruding cleanly out of scabbard mouth!
        ctx.fillStyle = isBlue ? '#cbd5e1' : '#f59e0b'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.fillRect(9.5, sayaY - 6.5, 3.6, 11); ctx.strokeRect(9.5, sayaY - 6.5, 3.6, 11);
        ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
        ctx.beginPath(); ctx.moveTo(13, sayaY - 1.5); ctx.lineTo(24, sayaY - 3.5); ctx.stroke();
        ctx.strokeStyle = isBlue ? '#38bdf8' : '#dc2626'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(13, sayaY - 1.5); ctx.lineTo(24, sayaY - 3.5); ctx.stroke();

        // Left/Front articulated hand firmly gripping the SCABBARD!
        drawInkedSeg(ctx, -4, 0, -2, sayaY - 3, 4.6, slCol);
        drawInkedSeg(ctx, -2, sayaY - 3, 2, sayaY + 0.5, 4.4, '#cbd5e1');
        // Right/Back articulated hand firmly gripping the KATANA HILT poised to unsheathe!
        drawInkedSeg(ctx, 4, 0, 12, sayaY - 6, 4.6, slCol);
        drawInkedSeg(ctx, 12, sayaY - 6, 18, sayaY - 2.5, 4.4, '#cbd5e1');

        // Shimmering Iaido Parry Glint strictly on Katana blade/tsuba (NO front shield arc!)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gl = 6 + Math.sin(time * 24) * 3;
        ctx.strokeStyle = edgeCol; ctx.lineWidth = 4.5; ctx.globalAlpha = 0.78;
        ctx.beginPath(); ctx.moveTo(-26, sayaY + 5); ctx.lineTo(10, sayaY - 1); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.moveTo(11 - gl, sayaY - 1); ctx.lineTo(11 + gl, sayaY - 1); ctx.moveTo(11, sayaY - 1 - gl); ctx.lineTo(11, sayaY - 1 + gl); ctx.stroke();
        ctx.restore();
      } else if (h.katanaUltWindup > 0) {
        // KATANA R WINDUP: CROUCHING LOW, BOTH HANDS TIGHTLY GRIPPING KATANA HILT CHARGING FORWARD SLASH!
        const ch = 1 - Math.min(1, h.katanaUltWindup / 0.50);
        ctx.save();
        ctx.rotate(localAim - 0.15);
        // BOTH articulated arms pulled back tightly clutching the hilt/pommel!
        drawInkedSeg(ctx, -5, 2, -14, 6, 4.8, slCol);
        drawInkedSeg(ctx, -14, 6, -4, 4, 4.5, '#cbd5e1');
        drawInkedSeg(ctx, 4, 1, 2, 6, 4.8, slCol);
        drawInkedSeg(ctx, 2, 6, 2, 3, 4.5, '#cbd5e1');
        // Hilt & Blazing Forward-Pointed Charged Katana Blade!
        ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
        ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(6, 2); ctx.stroke();
        ctx.strokeStyle = isBlue ? '#38bdf8' : '#dc2626'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(6, 2); ctx.stroke();
        ctx.fillStyle = isBlue ? '#cbd5e1' : '#f59e0b'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.fillRect(5.5, -5, 3.6, 13); ctx.strokeRect(5.5, -5, 3.6, 13);
        ctx.strokeStyle = INK; ctx.lineWidth = 5.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(9, 1.5); ctx.quadraticCurveTo(32, -1, 56, -4); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(9, 1.5); ctx.quadraticCurveTo(32, -1, 56, -4); ctx.stroke();
        // Crackling energy aura along blade during crouch charge!
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = edgeCol; ctx.lineWidth = 6 + ch * 5; ctx.globalAlpha = 0.72 + ch * 0.25;
        ctx.beginPath(); ctx.moveTo(9, 1.5); ctx.quadraticCurveTo(32, -1, 58, -4); ctx.stroke();
        ctx.restore();
        ctx.restore();
      } else {
        // Normal Katana / INSTANT UNSHEATHE COUNTER SLASH (`katanaCounterStrikeAnim > 0`)!
        const counterFlash = h.katanaCounterStrikeAnim > 0;
        const ang = counterFlash
          ? (localAim + 0.95 - (h.katanaCounterStrikeAnim / 0.42) * 1.85)
          : (localAim - 0.65 + swing * 2.25);
        ctx.rotate(ang);
        drawInkedSeg(ctx, -4, 0, 5, 2, 4.8, slCol);
        drawInkedSeg(ctx, 5, 2, 13, 0, 4.6, '#cbd5e1');
        if (!drawWeaponSprite(ctx, isBlue ? 'assassin_katana_blue' : 'assassin_katana_red', 68, 23, 0.22, 0.52, 12, 0)) {
          ctx.fillStyle = isBlue ? '#cbd5e1' : '#f59e0b'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
          ctx.fillRect(12, -6.5, 3.5, 13); ctx.strokeRect(12, -6.5, 3.5, 13);
          ctx.strokeStyle = INK; ctx.lineWidth = 5.6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(15, 0); ctx.quadraticCurveTo(38, -3, 58, -6); ctx.stroke();
          ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 2.8;
          ctx.beginPath(); ctx.moveTo(15, 0); ctx.quadraticCurveTo(38, -3, 58, -6); ctx.stroke();
          ctx.strokeStyle = (counterFlash || h.katanaCombo === 2) ? hotCol : edgeCol; ctx.lineWidth = counterFlash ? 3.0 : 1.9;
          ctx.beginPath(); ctx.moveTo(17, -1.5); ctx.quadraticCurveTo(38, -4.5, 58, -7); ctx.stroke();
        }

        // Blinding Iaido Counter Draw-Slash Arc!
        if (counterFlash) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const arcTex = getVfx(isBlue ? 'slash_arc_cyan' : 'slash_arc_red');
          const a = Math.min(1, h.katanaCounterStrikeAnim / 0.35);
          ctx.globalAlpha = a;
          if (arcTex) {
            ctx.drawImage(arcTex, -8, -56, 86, 112);
          } else {
            ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 8 * a;
            ctx.beginPath(); ctx.arc(4, 0, 54, -1.1, 1.1); ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
    ctx.restore();
  } else if (h.cls === 'summoner') {
    const wId = CLASSES.summoner.weapons[h.weaponIdx].id;
    const fxCol = isBlue ? '#38bdf8' : '#f43f5e';
    const slCol = isBlue ? '#f1f5f9' : '#18181b';
    const isGlowing = h.summonGlowAnim > 0;
    const glowBoost = isGlowing ? (0.65 + 0.35 * Math.sin(time * 26)) : 0;

    ctx.save();
    ctx.translate(3, torsoTopY + 10);

    if (wId === 'runestone') {
      // RUNESTONE: BOTH ARTICULATED HANDS FIRMLY HOLD/CRADLE THE CARVED RUNESTONE (Blazes brightly when summoning!)
      const fy = -2 + Math.sin(time * 4.5) * 1.8 - swing * 3.5;
      // Back arm reaching around right side of stone
      drawInkedSeg(ctx, 5, 1, 12, 4, 4.2, slCol);
      drawInkedSeg(ctx, 12, 4, 20, fy + 4, 4.0, '#fde2d2');
      // Front arm cradling left/bottom of stone
      drawInkedSeg(ctx, -3, 2, 6, 6, 4.2, slCol);
      drawInkedSeg(ctx, 6, 6, 15, fy + 5, 4.0, '#fde2d2');

      ctx.save();
      ctx.translate(18, fy);
      if (isGlowing && glowSprites) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.92;
        const rSz = 62 + glowBoost * 24;
        ctx.drawImage(isBlue ? glowSprites.cyan : glowSprites.orange, -rSz * 0.5, -rSz * 0.5, rSz, rSz);
        ctx.strokeStyle = isBlue ? '#e0f2fe' : '#fef08a'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, 18 + glowBoost * 6, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = isGlowing ? (isBlue ? '#e0f2fe' : '#fed7aa') : (isBlue ? '#cbd5e1' : '#292524');
      ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(7.5, -4); ctx.lineTo(6.5, 9); ctx.lineTo(0, 14); ctx.lineTo(-6.5, 9); ctx.lineTo(-7.5, -4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = isGlowing ? '#ffffff' : (isBlue ? '#38bdf8' : '#f97316');
      ctx.lineWidth = isGlowing ? 3.2 : 2.1;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(2.4, 0); ctx.lineTo(-2.4, 7); ctx.stroke();
      // Orbiting crystal shards (spin faster & glow brighter during summon!)
      const shardN = isGlowing ? 3 : 1;
      for (let k = 0; k < shardN; k++) {
        const a = time * (isGlowing ? 13 : 6) + k * (Math.PI * 2 / shardN);
        ctx.fillStyle = isBlue ? '#7dd3fc' : '#fb923c';
        ctx.beginPath(); ctx.arc(Math.cos(a) * 13, Math.sin(a) * 5.5, isGlowing ? 3.0 : 2.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (wId === 'necronomicon') {
      // NECRONOMICON: Held JUST LIKE CLERIC (Left hand cradles open skull book, close-open snap on Q & R!)
      drawInkedSeg(ctx, -3, 1, 6, 6, 4.2, slCol);
      drawInkedSeg(ctx, 6, 6, 15, 4, 4.0, '#fde2d2');
      drawAnimatedTome(
        ctx, 18, 0,
        isBlue ? '#334155' : '#451a1a',
        isBlue ? '#e0f2fe' : '#f3e8ff',
        isBlue ? '#38bdf8' : '#c084fc',
        h.bookSnapAnim || 0, swing, time, true
      );
    } else {
      // BEAST STAFF: BOTH ARTICULATED HANDS TIGHTLY GRIP THE DRAGON-CLAW STAFF (Blazes brightly when summoning!)
      ctx.rotate(localAim + swing * 0.25);
      // Back hand gripping upper staff shaft
      drawInkedSeg(ctx, 3, -1, 10, -4, 4.2, slCol);
      drawInkedSeg(ctx, 10, -4, 15, 0, 4.0, '#fde2d2');
      // Front hand gripping lower staff shaft
      drawInkedSeg(ctx, -5, 2, 0, 6, 4.2, slCol);
      drawInkedSeg(ctx, 0, 6, 4, 0.5, 4.0, '#fde2d2');

      // Staff shaft glowing aura when summoning!
      if (isGlowing) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = isBlue ? '#38bdf8' : '#f97316';
        ctx.lineWidth = 9 + glowBoost * 5; ctx.lineCap = 'round'; ctx.globalAlpha = 0.65;
        ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(35, 0); ctx.stroke();
        if (glowSprites) {
          const rSz = 66 + glowBoost * 26;
          ctx.drawImage(isBlue ? glowSprites.cyan : glowSprites.orange, 33 - rSz * 0.5, -rSz * 0.5, rSz, rSz);
        }
        ctx.restore();
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 5.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(28, 0); ctx.stroke();
      ctx.strokeStyle = isGlowing ? (isBlue ? '#bae6fd' : '#fde047') : (isBlue ? '#cbd5e1' : '#573620');
      ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(28, 0); ctx.stroke();
      // Hands gripping tightly
      ctx.fillStyle = '#fde2d2'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(4, 0.5, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(15, 0, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Hanging feathers + Dragon Claw Crown + Blazing Soul Orb
      ctx.fillStyle = isBlue ? '#7dd3fc' : '#f59e0b';
      ctx.beginPath(); ctx.ellipse(21, 7, 2.5, 6, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isGlowing ? '#fef08a' : (isBlue ? '#94a3b8' : '#f59e0b'); ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(32, 0, 8.5, Math.PI * 0.45, Math.PI * 1.55); ctx.stroke();
      ctx.fillStyle = isGlowing ? '#ffffff' : (isBlue ? '#38bdf8' : '#f97316'); ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(33.5, 0, isGlowing ? 7.2 : 5.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(35, -1.5, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore(); // end torsoLean
  } // end if (!usedCutoutRig)
  ctx.restore(); // end hero main transform

  // --- LAYER E: STATUS OVERLAYS ON CHARACTER (World space) ---
  if (h.downed) return;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.scale(profile.scale, scaleY);
  ctx.translate(-h.x, -h.y);

  if (h.hitFlash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.55, h.hitFlash * 3.5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(h.x, h.y - 36, 18, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  if (h.spawnPrepTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#fde047'; ctx.fillStyle = 'rgba(253, 224, 71, 0.14)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(h.x, h.y - 36, 40 + Math.sin(time * 8) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  if (h.freeze > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.42)'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(h.x, h.y - 76); ctx.lineTo(h.x + 24, h.y - 46); ctx.lineTo(h.x + 18, h.y);
    ctx.lineTo(h.x - 18, h.y); ctx.lineTo(h.x - 24, h.y - 46); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  if (h.stun > 0) {
    ctx.save();
    const sy = h.y - 76;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(h.x, sy, 18, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
    for (let s = 0; s < 3; s++) {
      const a = time * 8 + s * (Math.PI * 2 / 3);
      ctx.fillStyle = '#fde047'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(h.x + Math.cos(a) * 18, sy + Math.sin(a) * 5.5, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  if (h.isUndeadClone) {
    ctx.save();
    const hy = h.y - 80 - Math.sin(time * 6) * 2;
    const hCol = isBlue ? '#38bdf8' : '#c084fc';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hCol; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.ellipse(h.x, hy, 20, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(h.x, hy, 20, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  if (h.soulCurseTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cCol = h.soulCurseTeam === 'blue' ? '#38bdf8' : '#c084fc';
    ctx.strokeStyle = cCol; ctx.lineWidth = 2.6; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.ellipse(h.x, h.y - 36, 24, 32, Math.sin(time * 5) * 0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.restore();
}

// Helper: Vanguard's 3 Signature Weapons + Sword Q Swipe, Sword R Spin, Spear R Pull-Back & Throw, Hammer Q Throw & R Superman!
function drawVanguardWeapon(ctx, h, time, shoulderY, localAim, swing, teamMain, isSupermanFlight) {
  const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;
  if (wId === 'spear' && h.spearThrowAnim > 0.16) return;

  ctx.save();
  ctx.translate(4, shoulderY);

  if (wId === 'sword') {
    let ang = localAim - 0.55 + swing * 2.0;
    if (h.swordDashTimer > 0) {
      // SWORD Q DASH SWIPE: Sweeps sword cleanly across a wide glowing crescent slash!
      const dp = 1 - Math.min(1, h.swordDashTimer / 0.20);
      ang = -1.15 + dp * 2.35;
    } else if (h.swordSpinTimer > 0) {
      // SWORD R WHIRLWIND: Held straight out horizontally spinning rapidly!
      ang = Math.sin(time * 42) * 0.14;
    }
    ctx.rotate(ang);
    drawInkedSeg(ctx, 0, 0, 8, 2, 5.4, '#8b9bb0');
    drawInkedSeg(ctx, 8, 2, 15, 0, 5.2, '#cbd5e1');
    if (!drawWeaponSprite(ctx, 'vanguard_sword', 62, 31, 0.24, 0.5, 14, 0)) {
      ctx.fillStyle = '#f5b324'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillRect(14, -7.5, 4.5, 15); ctx.strokeRect(14, -7.5, 4.5, 15);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(18.5, -4); ctx.lineTo(48, -2.5); ctx.lineTo(56, 0); ctx.lineTo(48, 2.5); ctx.lineTo(18.5, 4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.moveTo(21, 0); ctx.lineTo(46, 0); ctx.stroke();
    }

    // Sword Q Dash Glowing Crescent Slash Ribbon!
    if (h.swordDashTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const arcTex = getVfx(h.team === 'blue' ? 'slash_arc_cyan' : 'slash_arc_red');
      if (arcTex) {
        ctx.globalAlpha = 0.92;
        ctx.drawImage(arcTex, -4, -52, 78, 104);
      } else {
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(8, 0, 50, -1.05, 0.85); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(8, 0, 50, -0.85, 0.65); ctx.stroke();
      }
      ctx.restore();
    }
  } else if (wId === 'spear') {
    // SPEAR R WINDUP (Hold R): Pulls arm & blazing spear FAR BACK behind shoulder, then HURLS forward on release!
    let ang = localAim + (swing > 0 ? 0.04 : -0.14);
    let thrustOff = swing * 25;
    let shoulderOffX = 0, shoulderOffY = 0;
    if (h.spearUltAiming) {
      // Deep javelin pull-back behind head/shoulder!
      shoulderOffX = -12 - h.spearUltCharge * 10;
      shoulderOffY = -12 - h.spearUltCharge * 5;
      ang = localAim - 0.16 - h.spearUltCharge * 0.10;
      thrustOff = -16 - h.spearUltCharge * 12;
    } else if (h.spearThrowAnim > 0) {
      // Explosive forward follow-through hurl!
      shoulderOffX = 12;
      shoulderOffY = -4;
      ang = localAim + 0.12;
      thrustOff = 24;
    }
    ctx.translate(shoulderOffX, shoulderOffY);
    ctx.rotate(ang);
    drawInkedSeg(ctx, -shoulderOffX * 0.5, 0, 8 + thrustOff * 0.35, 0, 5.4, '#8b9bb0');
    drawInkedSeg(ctx, 8 + thrustOff * 0.35, 0, 14 + thrustOff * 0.45, 0, 5.2, '#cbd5e1');

    // Long Steel/Wood War Spear (Blender PNG + fallback!)
    if (!drawWeaponSprite(ctx, 'vanguard_spear', 108, 36, 0.34, 0.5, 14 + thrustOff, 0)) {
      ctx.strokeStyle = INK; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-24 + thrustOff, 0); ctx.lineTo(58 + thrustOff, 0); ctx.stroke();
      ctx.strokeStyle = '#784421'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-24 + thrustOff, 0); ctx.lineTo(58 + thrustOff, 0); ctx.stroke();
      ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(54 + thrustOff, 4, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(56 + thrustOff, -5.5); ctx.lineTo(78 + thrustOff, 0); ctx.lineTo(56 + thrustOff, 5.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    if (h.qEmpowerTimer > 0 || h.spearUltAiming) {
      const x0 = 14 + thrustOff - 108 * 0.34;
      drawSpearAura(ctx, x0 + 78.5, x0 + 90.1, x0 + 106.9, 6.7, h.spearUltAiming, h.spearUltCharge || 0, time);
    }
  } else if (wId === 'hammer') {
    if (isSupermanFlight) {
      // HAMMER R SUPERMAN FLIGHT: Arm & Hammer thrust STRAIGHT UP overhead (which points STRAIGHT FORWARD along flight direction!)
      ctx.translate(-3, -6);
      ctx.rotate(-Math.PI * 0.5);
      drawInkedSeg(ctx, 0, 0, 12, 0, 5.6, '#8b9bb0');
      drawInkedSeg(ctx, 12, 0, 22, 0, 5.4, '#cbd5e1');
      drawWarHammer(ctx, 'grip', 18);
    } else {
      // HAMMER Q ARM THROW SWING (`hammerThrowAnim > 0`): crisp overhead windup -> explosive forward arm whip!
      let ang = localAim - 0.65 + swing * 2.15;
      let ext = 0;
      if (h.hammerThrowAnim > 0) {
        const tp = 1 - Math.min(1, h.hammerThrowAnim / 0.38);
        if (tp < 0.30) {
          // Wind back overhead
          ang = localAim - 1.55 * (tp / 0.30);
          ext = -4;
        } else {
          // Whip forward releasing throw!
          const wp = (tp - 0.30) / 0.70;
          ang = localAim - 1.55 + wp * 2.15;
          ext = Math.sin(wp * Math.PI) * 10;
        }
      }
      ctx.rotate(ang);
      drawInkedSeg(ctx, 0, 0, 8 + ext * 0.4, 2, 5.5, '#8b9bb0');
      drawInkedSeg(ctx, 8 + ext * 0.4, 2, 15 + ext, 0, 5.3, '#cbd5e1');
      drawWarHammer(ctx, 'grip', 15 + ext);
    }
  }

  ctx.restore();
}
