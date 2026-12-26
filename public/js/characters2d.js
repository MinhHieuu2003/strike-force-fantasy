// v8 Hand-Inked 2D Cel-Shaded Character Renderer (100% Unified with Painted SFH Maps & Key Art!)
// - Bold comic ink outlines (#111520) + 2-tone cel shading + crisp rim highlights
// - Vanguard: Greathelm + swept plume + cyan shoulder runes + Tower Shield (+ holographic barrier on block),
//             Sword (Q lunge, R compact horizontal whirlwind!), Spear (Q glow + speed trails, Hold-R raise & throw!), Hammer (empty hand when thrown!)
// - Mage    : Crooked purple wizard hat w/ silver buckle + dark mask + cyan eyes + shoulder crystal + 2 hip mana flasks + gold crescent-claw staves
// - Cleric  : Female Battle-Priestess (2 Teams!) — Open white/ivory hood w/ gold trim, blonde (Blue) vs burgundy (Red) bangs & swinging ponytail, pleated battle-skirt, reliquary scroll pack + team sash, LEFT HAND cradling open Holy Tome!
// - Archer  : Green ranger hood + goggles + 5-arrow quiver + cyan stealth outline + PROPER 2-hand bowstring draw + clean compact forward somersault Q roll!

import { INK, CLASSES } from './constants.js';
import { state } from './state.js';

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Draw an inked cel-shaded rounded pill/limb between (x1,y1) -> (x2,y2)
function drawInkedLimb(ctx, x1, y1, x2, y2, width, fill, stroke = INK) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width + 4.4;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.restore();
}

export function drawHero2D(ctx, h, time, glowSprites) {
  const isEnemy = state.myHero && h.team !== state.myHero.team;

  // Hide heroes dead inside Abyss/Lava, or invisible Archer / Smoke-hidden Assassin on enemy screens (unless marked!)
  if (h.hazardDead && h.downed) return;
  if (h.cls === 'archer' && h.stealthMode === 'invisible' && isEnemy && h.marked <= 0) return;
  if (h.cls === 'assassin' && h.inSmokeInvis && isEnemy && h.marked <= 0) return;

  const isBlue = h.team === 'blue';
  const teamMain = isBlue ? '#2563eb' : '#dc2626';
  const teamLight = isBlue ? '#60a5fa' : '#f87171';
  const teamDark = isBlue ? '#1e3a8a' : '#7f1d1d';
  const teamRing = isBlue ? '#38bdf8' : '#fb7185';
  const inStealth = (h.cls === 'archer' && h.marked <= 0 && h.stealthMode !== 'none') || (h.cls === 'assassin' && h.inSmokeInvis && h.marked <= 0);

  // Opacity for Archer stealth, Assassin smoke invisibility, & Resurrected Undead Clone ghostly tint!
  let alpha = h.isUndeadClone ? 0.82 : 1.0;
  if (inStealth) {
    if (h.cls === 'assassin' || h.stealthMode === 'invisible') alpha = 0.44;
    else alpha = isEnemy ? 0.16 : 0.64;
  }

  // 1. Afterimages (Sword Q dash, Mage Q blink, Archer Q roll)
  if (h.afterimages && h.afterimages.length > 0 && !(inStealth && isEnemy)) {
    ctx.save();
    for (const af of h.afterimages) {
      const a = Math.max(0, (af.life / af.maxLife) * 0.42);
      ctx.globalAlpha = a;
      ctx.fillStyle = af.color || (h.cls === 'archer' ? '#2dd4bf' : (h.cls === 'mage' ? '#a855f7' : '#38bdf8'));
      ctx.beginPath();
      ctx.ellipse(af.x, af.y - 28, 16, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Ground Contact Shadow + Team Ring (only when grounded or near floor)
  if (!h.onLadder) {
    ctx.save();
    ctx.globalAlpha = alpha * (h.onGround ? 0.48 : 0.22);
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + 1, h.downed ? 26 : 19, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!h.downed) {
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = teamRing;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 1, 21, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Vanguard Spear Q Speed-Boost Wind Streaks!
  if (h.cls === 'vanguard' && h.qEmpowerTimer > 0 && !h.downed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let s = 0; s < 3; s++) {
      const sy = h.y - 12 - s * 16;
      const sx = h.x - h.facing * (14 + ((time * 160 + s * 19) % 28));
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - h.facing * 22, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. VANGUARD SWORD R: COMPACT HORIZONTAL WHIRLWIND TORNADO (Only surrounds both sides horizontally!)
  if (h.cls === 'vanguard' && h.swordSpinTimer > 0 && !h.downed) {
    const prog = Math.max(0, Math.min(1, 1 - h.swordSpinTimer / 3.0));
    const colMain = prog > 0.6 ? '#fde047' : '#38bdf8';
    const colHot = prog > 0.6 ? '#fef9c3' : '#bae6fd';
    ctx.save();
    ctx.translate(h.x, h.y - 32);
    ctx.globalCompositeOperation = 'lighter';
    // 3 flat horizontal vortex wind-slash bands (width ±112px, height ±26px — horizontal tornado!)
    for (let k = 0; k < 3; k++) {
      const phase = time * 16 + k * 2.1;
      const yOff = (k - 1) * 12 + Math.sin(phase) * 3;
      const rx = 104 + prog * 14 + Math.sin(phase * 1.3) * 8;
      const ry = 14 + k * 3;
      ctx.strokeStyle = k === 1 ? colHot : colMain;
      ctx.lineWidth = k === 1 ? 5.5 : 3.5;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.ellipse(0, yOff, rx, ry, 0, phase % (Math.PI * 2), (phase % (Math.PI * 2)) + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. ARCHER Q (LỘN NÉ): CRISP COMPACT FORWARD CIRCULAR SOMERSAULT ROLL!
  if (h.cls === 'archer' && h.rollTimer > 0 && !h.downed) {
    const p = 1 - h.rollTimer / 0.34;
    const rot = p * Math.PI * 2 * h.rollDir;
    const cy = h.y - 23 - Math.sin(p * Math.PI) * 10;

    ctx.save();
    ctx.translate(h.x, cy);

    // Bright cyan-emerald circular motion-arc swoosh ring around the curled roll!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, 26, rot - Math.PI * 0.9 * h.rollDir, rot, h.rollDir < 0);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 22, rot - Math.PI * 0.55 * h.rollDir, rot, h.rollDir < 0);
    ctx.stroke();
    ctx.restore();

    // Compact curled somersault body (hood + green cloak + tucked boots spinning cleanly!)
    ctx.rotate(rot);
    ctx.fillStyle = isBlue ? '#2f6b47' : '#85351e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner tucked hood & leather strap detail so rotation is 100% readable!
    ctx.fillStyle = isBlue ? '#3e8e5d' : '#a84325';
    ctx.beginPath();
    ctx.arc(6 * h.rollDir, -5, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing ranger goggle dot orbiting cleanly!
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.arc(11 * h.rollDir, -5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Tucked boots opposite head
    ctx.fillStyle = '#5c361a';
    roundRectPath(ctx, -12 * h.rollDir - 5, 5, 11, 8, 3);
    ctx.fill(); ctx.stroke();

    ctx.restore();
    return;
  }

  // 6. MAIN ARTICULATED 2D INK CEL-SHADED HERO BODY
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(h.x, h.y);

  // Downed collapse pose
  if (h.downed) {
    ctx.translate(0, -10);
    ctx.rotate(-h.facing * Math.PI * 0.46);
  }

  const facing = h.swordSpinTimer > 0 ? (Math.sin(time * 30) >= 0 ? 1 : -1) : h.facing;
  const isMoving = Math.abs(h.vx) > 22 && h.onGround && !h.downed && h.stun <= 0 && h.freeze <= 0;
  const crouchOff = h.crouching ? 13 : 0;
  const bob = h.onLadder
    ? Math.sin((h.climbPhase || 0)) * 2.5
    : (isMoving ? Math.abs(Math.sin(h.runPhase)) * 4.5 : Math.sin(time * 3.8 + h.id) * 1.2);

  // Apply facing flip & subtle squash/stretch
  ctx.scale(facing * (h.squashX || 1), (h.squashY || 1));

  // Local aiming pitch (with flip applied, local +X is forward, local -Y is up!)
  let localAim = Math.atan2(Math.sin(h.aimAngle), Math.abs(Math.cos(h.aimAngle)));
  const swing = h.attackAnim > 0 ? Math.sin((h.attackAnim / (h.attackAnimMax || 0.3)) * Math.PI) : 0;
  const stride = h.onLadder
    ? Math.sin(h.climbPhase || 0) * 8
    : (isMoving ? Math.sin(h.runPhase) * 11 : (h.crouching ? 5 : (!h.onGround ? 6 : 0)));

  // Body vertical anchors (feet at y = 0, head top around y = -64!)
  const hipY = -20 + crouchOff - bob;
  const torsoTopY = -43 + crouchOff - bob;
  const headY = -53 + crouchOff - bob;
  const torsoLean = h.swordDashTimer > 0 ? 0.28 : (h.katanaCounterTimer > 0 ? 0.22 : (h.katanaUltWindup > 0 ? 0.30 : (h.spearUltAiming ? -0.18 : (h.spearThrowAnim > 0 ? 0.22 : (isMoving ? (h.cls === 'assassin' ? 0.18 : 0.08) : 0)))));

  // Subtle cyan stealth aura glow behind Archer / Smoke Assassin, OR Summoner Soul Tether protection ring!
  if (inStealth && !isEnemy && glowSprites?.cyan) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(glowSprites.cyan, -38, -76, 76, 86);
    ctx.restore();
  }
  if (h.cls === 'summoner' && h.summonTetherActive && !h.downed) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = isBlue ? 'rgba(56,189,248,0.55)' : 'rgba(244,63,94,0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, -30, 26, 36, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // --- LAYER A: BACK GEAR (Cape, Backpack, Quiver) ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  ctx.translate(0, -hipY);

  if (h.cls === 'vanguard') {
    const sway = (isMoving ? 10 : 3) + Math.sin(time * 7 + h.id) * 3;
    ctx.fillStyle = teamDark;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, torsoTopY + 3);
    ctx.quadraticCurveTo(-20 - sway * 0.5, hipY - 2, -22 - sway, -5 + crouchOff * 0.5);
    ctx.lineTo(-9 - sway * 0.4, -3 + crouchOff * 0.5);
    ctx.lineTo(-3, hipY + 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (h.cls === 'mage') {
    const sway = (isMoving ? 12 : 4) + Math.sin(time * 7.5 + h.id) * 3.5;
    ctx.fillStyle = isBlue ? '#4c1d95' : '#881337';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-5, torsoTopY + 2);
    ctx.quadraticCurveTo(-24 - sway * 0.5, hipY - 4, -27 - sway, -4 + crouchOff * 0.5);
    ctx.lineTo(-10 - sway * 0.3, -2 + crouchOff * 0.5);
    ctx.lineTo(-2, hipY + 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (h.cls === 'cleric') {
    // Female Battle-Priestess (2 Teams!): Radiant Ult Wings + Split Cloak Tail + Scroll Reliquary Pack + Flowing Team Ribbon Sash!
    const sway = (isMoving ? 11 : 3.5) + Math.sin(time * 7.2 + h.id) * 3.0;
    const robeMain = isBlue ? '#f8fafc' : '#fff7ed';
    const robeTrim = isBlue ? '#0ea5e9' : '#dc2626';
    const robeLine = isBlue ? '#1d4ed8' : '#9f1239';
    const emblemCol = isBlue ? '#10b981' : '#e11d48';

    // Golden Angel Wings shimmer behind her while casting Ultimate R (Ước Nguyện)!
    if (h.attackAnimMax >= 0.5 && h.attackAnim > 0 && !h.downed) {
      const wPulse = Math.min(1, h.attackAnim / 0.55);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 + wPulse * 0.35;
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      // Swept angelic wing silhouette
      ctx.beginPath();
      ctx.moveTo(-6, torsoTopY + 6);
      ctx.quadraticCurveTo(-28, torsoTopY - 22, -44, torsoTopY - 12);
      ctx.quadraticCurveTo(-34, torsoTopY - 1, -38, torsoTopY + 5);
      ctx.quadraticCurveTo(-26, torsoTopY + 8, -28, torsoTopY + 15);
      ctx.quadraticCurveTo(-15, torsoTopY + 14, -6, torsoTopY + 14);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Fluttering split priestess cloak tail behind legs (team-lined!)
    ctx.fillStyle = robeLine;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, hipY - 3);
    ctx.quadraticCurveTo(-18 - sway * 0.45, hipY + 7, -25 - sway * 0.8, -5 + crouchOff * 0.4);
    ctx.quadraticCurveTo(-14 - sway * 0.35, -3 + crouchOff * 0.4, -7, hipY + 7);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = robeMain;
    ctx.beginPath();
    ctx.moveTo(-5, hipY - 4);
    ctx.quadraticCurveTo(-16 - sway * 0.38, hipY + 4, -22 - sway * 0.65, -7 + crouchOff * 0.4);
    ctx.lineTo(-11 - sway * 0.25, -6 + crouchOff * 0.4);
    ctx.lineTo(-4, hipY + 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Flowing Team Sash Ribbon trailing from backpack with golden cross pendant!
    ctx.fillStyle = robeTrim;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-19, torsoTopY + 12);
    ctx.quadraticCurveTo(-27 - sway * 0.45, torsoTopY + 15, -33 - sway * 0.85, torsoTopY + 25 + Math.sin(time * 9 + h.id) * 2.5);
    ctx.lineTo(-27 - sway * 0.8, torsoTopY + 29 + Math.sin(time * 9 + h.id) * 2.5);
    ctx.quadraticCurveTo(-22 - sway * 0.35, torsoTopY + 21, -17, torsoTopY + 18);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5b324';
    ctx.beginPath();
    ctx.arc(-29.5 - sway * 0.82, torsoTopY + 26 + Math.sin(time * 9 + h.id) * 2.5, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Compact Leather & Ivory Reliquary Backpack + Rolled Parchment Scroll!
    ctx.fillStyle = '#8b5a2b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    roundRectPath(ctx, -22, torsoTopY + 3, 14.5, 21, 4);
    ctx.fill(); ctx.stroke();
    // Ivory sacred front pouch inset
    ctx.fillStyle = robeMain;
    roundRectPath(ctx, -20.5, torsoTopY + 9, 11.5, 13, 3);
    ctx.fill(); ctx.stroke();
    // Rolled cream parchment scroll cylinder on top of pack
    ctx.fillStyle = '#f3e5c7';
    ctx.beginPath();
    ctx.arc(-15, torsoTopY, 6.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(-15, torsoTopY, 2.8, 0, Math.PI * 1.55); ctx.stroke();
    // Team Cross emblem on backpack pouch
    ctx.fillStyle = emblemCol;
    ctx.fillRect(-16.2, torsoTopY + 11.5, 3, 8);
    ctx.fillRect(-18.7, torsoTopY + 14, 8, 3);
  } else if (h.cls === 'archer') {
    // Leather Quiver + 5 Fletched Arrows angled on back!
    ctx.save();
    ctx.translate(-12, torsoTopY + 8);
    ctx.rotate(-0.36);
    ctx.fillStyle = '#6b3e1f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, -5, -8, 10, 22, 3);
    ctx.fill(); ctx.stroke();
    // 5 gold-fletched arrow tips peeking out!
    for (let a = -2; a <= 2; a++) {
      ctx.strokeStyle = '#e7dec8'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(a * 2.1, -8); ctx.lineTo(a * 2.6, -18); ctx.stroke();
      ctx.fillStyle = a % 2 === 0 ? '#fde047' : '#f8fafc';
      ctx.beginPath(); ctx.arc(a * 2.6, -18, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (h.cls === 'assassin') {
    // 2-Tail Flowing Shinobi Silk Scarf + Hip Katana Scabbard!
    const sway = (isMoving ? 14 : 5) + Math.sin(time * 9.5 + h.id) * 4;
    const scMain = isBlue ? '#2563eb' : '#dc2626';
    const scHi = isBlue ? '#38bdf8' : '#f87171';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    // Upper scarf ribbon tail
    ctx.fillStyle = scHi;
    ctx.beginPath();
    ctx.moveTo(-4, torsoTopY + 1);
    ctx.quadraticCurveTo(-20 - sway * 0.5, torsoTopY - 12, -32 - sway, torsoTopY - 2 + Math.sin(time * 11) * 4);
    ctx.quadraticCurveTo(-18 - sway * 0.4, torsoTopY - 2, -6, torsoTopY + 7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Lower scarf ribbon tail
    ctx.fillStyle = scMain;
    ctx.beginPath();
    ctx.moveTo(-5, torsoTopY + 5);
    ctx.quadraticCurveTo(-22 - sway * 0.5, torsoTopY + 6, -34 - sway, torsoTopY + 18 + Math.cos(time * 10) * 4);
    ctx.quadraticCurveTo(-18 - sway * 0.3, torsoTopY + 14, -5, torsoTopY + 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Lacquered Katana Scabbard angled across hip!
    ctx.strokeStyle = INK; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-22, hipY + 7); ctx.lineTo(10, hipY - 2); ctx.stroke();
    ctx.strokeStyle = isBlue ? '#1e3a8a' : '#7f1d1d'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-22, hipY + 7); ctx.lineTo(10, hipY - 2); ctx.stroke();
  } else if (h.cls === 'summoner') {
    // v10 FULL REDESIGN — SPECTRAL DOLL MAIDEN (Pale Frost Maiden Blue vs Dark Gothic Maiden Red!)
    const haloCol = isBlue ? '#38bdf8' : '#f43f5e';
    const haloHot = isBlue ? '#e0f2fe' : '#fecdd3';
    // 1. Ornate Multi-Ring Rotating Arcane Summoning Halo + Inscribed Star + Cardinal Diamonds!
    ctx.save();
    ctx.translate(-2, headY + 3);
    if (glowSprites) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.45;
      ctx.drawImage(isBlue ? glowSprites.cyan : glowSprites.crimson, -34, -34, 68, 68);
    }
    ctx.rotate(time * 0.72);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = haloCol; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
    // Inscribed geometric star polygon + 4 cardinal rune diamonds!
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const b = ((k + 2) / 6) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.lineTo(Math.cos(b) * 20, Math.sin(b) * 20);
    }
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5;
      const dx = Math.cos(a) * 27, dy = Math.sin(a) * 27;
      ctx.fillStyle = haloHot;
      ctx.beginPath(); ctx.arc(dx, dy, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 2. Lush Long Flowing Silver-White Back Hair + Scalloped Translucent Bridal/Gothic Lace Veil!
    const sway = (isMoving ? 13 : 4) + Math.sin(time * 4.6 + h.id) * 3.5;
    // Flowing silver hair stream underneath veil
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-4, headY - 6);
    ctx.quadraticCurveTo(-18 - sway * 0.4, torsoTopY + 8, -22 - sway * 0.7, hipY + 12);
    ctx.quadraticCurveTo(-11 - sway * 0.3, hipY + 10, -4, hipY + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Sheer scalloped translucent veil (Luminous White-Frost Silk vs Tattered Black Gothic Lace!)
    ctx.fillStyle = isBlue ? 'rgba(224, 242, 254, 0.56)' : 'rgba(18, 12, 26, 0.78)';
    ctx.strokeStyle = isBlue ? '#7dd3fc' : '#7e22ce';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, headY - 13);
    ctx.quadraticCurveTo(-24 - sway * 0.5, torsoTopY + 2, -31 - sway, -5 + crouchOff * 0.4);
    ctx.quadraticCurveTo(-22 - sway * 0.6, -1 + crouchOff * 0.4, -14 - sway * 0.4, -4 + crouchOff * 0.4);
    ctx.quadraticCurveTo(-8 - sway * 0.2, 0, -2, hipY + 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Blue Frost Maiden's split white-gold outer cloak wing!
    if (isBlue) {
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-7, hipY - 2); ctx.quadraticCurveTo(-20 - sway * 0.3, -10, -21 - sway * 0.35, -3);
      ctx.lineTo(-10, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();

  // --- LAYER B: LEGS & BOOTS (v10 Detailed Tiered Victorian Gown for Summoner!) ---
  if (h.cls === 'summoner') {
    const skirtSw = Math.sin(h.runPhase || 0) * (isMoving ? 4.5 : 0);
    // Dainty bare feet peeking under long Victorian gown (+ silver anklet / glowing rune!)
    ctx.fillStyle = '#fde2d2'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(-4 - stride * 0.4, -3, 5.2, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(5 + stride * 0.4, -3, 5.2, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (isBlue) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(2 + stride * 0.4, -5); ctx.lineTo(8 + stride * 0.4, -5); ctx.stroke();
    }
    // Full Flared Victorian Long Gown Skirt
    ctx.fillStyle = isBlue ? '#f1f5f9' : '#12121a';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, hipY - 2); ctx.lineTo(10, hipY - 2);
    ctx.quadraticCurveTo(18 + skirtSw, -12, 19 + skirtSw, -4);
    ctx.lineTo(-19 + skirtSw, -4);
    ctx.quadraticCurveTo(-18 + skirtSw, -12, -10, hipY - 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Pleated skirt depth shading & signature Victorian hem ruffles!
    if (isBlue) {
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath(); ctx.moveTo(-6, hipY - 1); ctx.lineTo(6, hipY - 1); ctx.lineTo(10 + skirtSw, -5); ctx.lineTo(-10 + skirtSw, -5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(skirtSw, -5); ctx.stroke();
      // Gold embroidered skirt border
      ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-18 + skirtSw, -5.5); ctx.lineTo(18 + skirtSw, -5.5); ctx.stroke();
    } else {
      // Dark Gothic Maiden: Tiered black bustle + double deep-purple gothic lace hem ruffles!
      ctx.fillStyle = '#581c87';
      ctx.fillRect(-17 + skirtSw, -10, 34, 4.5);
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(-18 + skirtSw, -6.5, 36, 2.8);
      // Draping upper bustle fold
      ctx.fillStyle = '#1e1b26'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-11, hipY); ctx.quadraticCurveTo(0, hipY + 10, 12, hipY); ctx.quadraticCurveTo(14, hipY + 7, 11, hipY + 10);
      ctx.quadraticCurveTo(0, hipY + 13, -12, hipY + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (h.cls === 'cleric') {
    // Female Cleric: Fitted Team Tights + Knee-High White/Gold Armored Shin Greaves + Flared Pleated Battle-Skirt!
    const tightCol = isBlue ? '#1e40af' : '#7f1d1d';
    const greaveCol = isBlue ? '#f8fafc' : '#fff1f2';
    const skirtOuter = isBlue ? '#f8fafc' : '#fff7ed';
    const skirtInner = isBlue ? '#1d4ed8' : '#9f1239';
    const skirtTrim = isBlue ? '#0ea5e9' : '#dc2626';
    const skirtSw = Math.sin(h.runPhase || 0) * (isMoving ? 3.2 : 0);
    const kneeY = Math.min(-7.5, hipY + 9);
    const skBot = Math.min(-3.5, hipY + 10);
    const skSide = Math.min(-2.8, hipY + 11.5);
    const skMid = Math.min(-4.8, hipY + 8.5);
    const skTip = Math.min(-2.0, hipY + 13);

    // Back leg (fitted tights -> white/gold shin greave -> sleek brown boot)
    drawInkedLimb(ctx, -3.5, hipY + 2, -4 - stride * 0.92, -6, 5.4, tightCol);
    drawInkedLimb(ctx, -3.8 - stride * 0.45, kneeY, -4 - stride * 0.92, -6, 5.0, greaveCol);
    ctx.fillStyle = '#5c361a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    roundRectPath(ctx, -8 - stride * 0.92, -7.5, 11.5, 7.2, 3); ctx.fill(); ctx.stroke();
    // Gold knee guard dot on back leg
    ctx.fillStyle = '#f5b324'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-3.5 - stride * 0.45, kneeY - 0.5, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Front leg (fitted tights -> white/gold shin greave -> sleek brown boot)
    drawInkedLimb(ctx, 3.5, hipY + 2, 4 + stride * 0.92, -6, 5.4, tightCol);
    drawInkedLimb(ctx, 3.8 + stride * 0.45, kneeY, 4 + stride * 0.92, -6, 5.0, greaveCol);
    ctx.fillStyle = '#5c361a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    roundRectPath(ctx, -0.5 + stride * 0.92, -7.5, 11.5, 7.2, 3); ctx.fill(); ctx.stroke();
    // Gold knee guard dot on front leg
    ctx.fillStyle = '#f5b324'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(4.2 + stride * 0.45, kneeY - 0.5, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Flared Pleated Priestess Battle-Skirt (Team Underskirt + White/Ivory Split Tabard Panels w/ Gold & Team Trim!)
    ctx.fillStyle = skirtInner;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8.5, hipY - 2); ctx.lineTo(8.5, hipY - 2);
    ctx.lineTo(13.5 + skirtSw, skBot); ctx.lineTo(-13.5 + skirtSw, skBot);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // White/Ivory flared pleated outer side skirts
    ctx.fillStyle = skirtOuter;
    ctx.beginPath();
    ctx.moveTo(-8.5, hipY - 2); ctx.lineTo(-2.5, hipY - 2);
    ctx.lineTo(-4 + skirtSw * 0.7, skSide); ctx.lineTo(-14.5 + skirtSw, skBot - 0.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(2.5, hipY - 2); ctx.lineTo(8.5, hipY - 2);
    ctx.lineTo(14.5 + skirtSw, skBot - 0.5); ctx.lineTo(4 + skirtSw * 0.7, skSide);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Center pointed priestess front tabard flap with team & gold trim!
    ctx.fillStyle = skirtOuter;
    ctx.beginPath();
    ctx.moveTo(-4, hipY - 1); ctx.lineTo(5, hipY - 1);
    ctx.lineTo(6 + skirtSw * 0.5, skMid); ctx.lineTo(0.5 + skirtSw * 0.5, skTip); ctx.lineTo(-4.5 + skirtSw * 0.5, skMid);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = skirtTrim; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3.5 + skirtSw * 0.4, skMid - 1); ctx.lineTo(0.5 + skirtSw * 0.5, skTip - 1.8); ctx.lineTo(4.8 + skirtSw * 0.4, skMid - 1);
    ctx.stroke();
  } else {
    const legCol = h.cls === 'vanguard' ? '#64748b' : (h.cls === 'assassin' ? (isBlue ? '#111827' : '#231419') : '#1e293b');
    const bootCol = h.cls === 'vanguard' ? '#b8c5d6' : (h.cls === 'assassin' ? (isBlue ? '#1d4ed8' : '#991b1b') : '#5c361a');

    // Back leg
    drawInkedLimb(ctx, -4, hipY + 2, -4 - stride, -5, 6.5, legCol);
    ctx.fillStyle = bootCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    roundRectPath(ctx, -9 - stride, -8, 13, 8, 3); ctx.fill(); ctx.stroke();

    // Front leg
    drawInkedLimb(ctx, 4, hipY + 2, 4 + stride, -5, 6.5, legCol);
    ctx.fillStyle = bootCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    roundRectPath(ctx, -1 + stride, -8, 13, 8, 3); ctx.fill(); ctx.stroke();
  }

  // --- LAYER C: TORSO, BELT, PAULDRONS & HEAD ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(torsoLean);
  ctx.translate(0, -hipY);

  // Back arm (drawn behind torso for clean depth unless Archer bow/Cleric book)
  if (h.cls === 'vanguard') {
    // Back arm holds active melee weapon (or raises high overhead on Spear Hold-R!)
    drawVanguardWeapon(ctx, h, time, torsoTopY + 7, localAim, swing, teamMain);
  } else if (h.cls === 'cleric') {
    // Cleric Right/Back arm (slimmer feminine team sleeve + white-gold cuff!) casts spells along aimAngle!
    ctx.save();
    ctx.translate(5, torsoTopY + 8);
    ctx.rotate(localAim - 0.15 + swing * 0.45);
    drawInkedLimb(ctx, 0, 0, 10, 0, 4.4, isBlue ? '#1d4ed8' : '#9f1239');
    drawInkedLimb(ctx, 8, 0, 15, 0, 4.6, isBlue ? '#f8fafc' : '#fff1f2');
    ctx.fillStyle = '#fde2d2'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(16.5, 0, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const cCol = h.weaponIdx === 0 ? '#fef08a' : (h.weaponIdx === 1 ? '#34d399' : '#c084fc');
    ctx.fillStyle = cCol;
    ctx.beginPath(); ctx.arc(20, 0, 4.2 + swing * 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Main Torso Armor / Coat (Tailored Cinched Hourglass Bodice for Female Cleric!)
  if (h.cls === 'cleric') {
    const robeMain = isBlue ? '#f8fafc' : '#fff7ed';
    const underTunic = isBlue ? '#1d4ed8' : '#9f1239';
    const trimCol = isBlue ? '#0ea5e9' : '#dc2626';
    const crossCol = isBlue ? '#0ea5e9' : '#dc2626';

    // Tailored cinched waist bodice silhouette (wide shoulders tapering smoothly into narrow waist!)
    ctx.fillStyle = underTunic;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-10.5, torsoTopY + 2);
    ctx.quadraticCurveTo(0, torsoTopY - 1, 10.5, torsoTopY + 2);
    ctx.lineTo(8.0, hipY - 2);
    ctx.lineTo(-8.0, hipY - 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Pure White / Ivory Priestess Front Corset Tabard
    ctx.fillStyle = robeMain;
    ctx.beginPath();
    ctx.moveTo(-7.5, torsoTopY + 2);
    ctx.lineTo(8.5, torsoTopY + 2);
    ctx.lineTo(6.8, hipY - 2);
    ctx.lineTo(-6.2, hipY - 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Soft cel-shading highlight along front chest
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(1, torsoTopY + 4, 5.5, 14);

    // Draped White & Gold Priestess Shoulder Cowl / Collar Shawl
    ctx.fillStyle = robeMain;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-10.5, torsoTopY + 1);
    ctx.quadraticCurveTo(0, torsoTopY + 8.5, 10.5, torsoTopY + 1);
    ctx.lineTo(9.5, torsoTopY - 2);
    ctx.quadraticCurveTo(0, torsoTopY + 1, -9.5, torsoTopY - 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = trimCol; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8.5, torsoTopY + 2.5); ctx.quadraticCurveTo(0, torsoTopY + 7.2, 8.5, torsoTopY + 2.5);
    ctx.stroke();

    // Ornate Team Starburst / Sacred Cross Chest Emblem with Gold Core!
    ctx.fillStyle = crossCol;
    ctx.fillRect(0.6, torsoTopY + 8, 3.4, 9.5);
    ctx.fillRect(-2.4, torsoTopY + 11, 9.4, 3.4);
    ctx.fillStyle = '#f5b324';
    ctx.beginPath(); ctx.arc(2.3, torsoTopY + 12.7, 2.0, 0, Math.PI * 2); ctx.fill();

    // Cinched Feminine Leather Waist Belt + Gold Buckle + Mini Potion Pouch!
    ctx.fillStyle = '#6b3e1f'; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    roundRectPath(ctx, -9.2, hipY - 3.5, 18.4, 4.6, 1.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5b324';
    ctx.fillRect(0, hipY - 4.0, 5.2, 5.6); ctx.strokeRect(0, hipY - 4.0, 5.2, 5.6);
    ctx.fillStyle = '#8b5a2b';
    roundRectPath(ctx, -8.5, hipY - 1, 4.8, 5.5, 1.5); ctx.fill(); ctx.stroke();
  } else {
    const torsoCol = h.cls === 'vanguard' ? teamMain
      : (h.cls === 'mage' ? (isBlue ? '#5b21b6' : '#9f1239')
      : (h.cls === 'assassin' ? (isBlue ? '#111827' : '#241418')
      : (h.cls === 'summoner' ? (isBlue ? '#f1f5f9' : '#14141c')
      : (isBlue ? '#2f6b47' : '#85351e'))));
    ctx.fillStyle = torsoCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, -12, torsoTopY, 24, 25, 7);
    ctx.fill(); ctx.stroke();

    // Cel-shading highlight on chest front
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRectPath(ctx, 1, torsoTopY + 2, 9, 18, 4);
    ctx.fill();
  }

  // Class Torso Details
  if (h.cls === 'vanguard') {
    // Gold-trimmed front tabard & leather belt
    ctx.fillStyle = teamLight;
    ctx.fillRect(-3, torsoTopY + 3, 9, 24);
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.6;
    ctx.strokeRect(-3, torsoTopY + 3, 9, 24);
  } else if (h.cls === 'mage') {
    // Gold lapels + 2 round glowing cyan mana flasks on belt!
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(2, torsoTopY + 2); ctx.lineTo(2, hipY + 3); ctx.stroke();
    ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(-4, hipY + 5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(3, hipY + 6, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Glowing cyan crystal mounted on shoulder!
    ctx.fillStyle = '#67e8f9'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-11, torsoTopY - 6); ctx.lineTo(-6, torsoTopY + 2); ctx.lineTo(-11, torsoTopY + 7); ctx.lineTo(-16, torsoTopY + 1);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (h.cls === 'archer') {
    // Crossed leather chest strap
    ctx.strokeStyle = '#6b3e1f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-9, torsoTopY + 2); ctx.lineTo(9, hipY); ctx.stroke();
  } else if (h.cls === 'assassin') {
    // Wrapped faction collar scarf + crossed shinobi gi lapel + tied faction waist sash!
    ctx.fillStyle = isBlue ? '#2563eb' : '#dc2626';
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    roundRectPath(ctx, -10, torsoTopY - 2, 20, 7, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = isBlue ? '#38bdf8' : '#f87171'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-6, torsoTopY + 6); ctx.lineTo(6, hipY - 2); ctx.stroke();
    // Faction sash ribbon knot hanging down
    ctx.fillStyle = isBlue ? '#2563eb' : '#dc2626';
    ctx.fillRect(-12, hipY - 4, 24, 6);
    ctx.beginPath(); ctx.moveTo(2, hipY + 1); ctx.lineTo(8, hipY + 12); ctx.lineTo(1, hipY + 10); ctx.closePath(); ctx.fill();
  } else if (h.cls === 'summoner') {
    if (isBlue) {
      // Pale Frost Maiden: Blue-gold embroidered shoulder mantle + golden chest medallion cluster + hip rune book pouch!
      ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.4;
      roundRectPath(ctx, -12, torsoTopY, 24, 6, 3); ctx.fill(); ctx.stroke();
      // Cluster of ornate golden flower brooches on left chest
      ctx.fillStyle = '#f5b324'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(3, torsoTopY + 10, 2.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(7, torsoTopY + 12, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(4, torsoTopY + 15, 2.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Cute chained blue-gold mini spell-book pouch at waist!
      ctx.fillStyle = '#2563eb'; ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.4;
      roundRectPath(ctx, -11, hipY + 1, 8, 9, 2); ctx.fill(); ctx.stroke();
    } else {
      // Dark Gothic Maiden: High Victorian lace ruffle collar + puffed sleeves + purple corset lacing!
      ctx.fillStyle = '#1e1b26'; ctx.strokeStyle = '#7e22ce'; ctx.lineWidth = 1.6;
      roundRectPath(ctx, -7, torsoTopY - 3, 14, 5, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(2, torsoTopY + 3); ctx.lineTo(2, hipY + 1); ctx.stroke();
      ctx.fillStyle = '#581c87';
      ctx.fillRect(-11, hipY - 2, 22, 4.5);
    }
    // Iconic 2 Long Silver-White Twin Braids hanging straight down front of chest w/ ribbon ties!
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, torsoTopY + 1); ctx.lineTo(-5, hipY + 11); ctx.moveTo(6.5, torsoTopY + 1); ctx.lineTo(7.5, hipY + 11); ctx.stroke();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-4, torsoTopY + 1); ctx.lineTo(-5, hipY + 11); ctx.moveTo(6.5, torsoTopY + 1); ctx.lineTo(7.5, hipY + 11); ctx.stroke();
    ctx.fillStyle = isBlue ? '#38bdf8' : '#a855f7';
    ctx.fillRect(-6.5, hipY + 8, 3, 2.5); ctx.fillRect(6, hipY + 8, 3, 2.5);
  }

  // Waist belt + gold buckle (skip heavy male leather belt on Assassin/Summoner/Female Cleric!)
  if (h.cls !== 'assassin' && h.cls !== 'summoner' && h.cls !== 'cleric') {
    ctx.fillStyle = '#5c361a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.fillRect(-12, hipY - 3, 24, 5.5); ctx.strokeRect(-12, hipY - 3, 24, 5.5);
    ctx.fillStyle = '#f5b324';
    ctx.fillRect(1, hipY - 3.5, 6.5, 6.5); ctx.strokeRect(1, hipY - 3.5, 6.5, 6.5);
  }

  // --- HEAD & HELM / HAT / HOOD (Heroic SFH Chibi Proportions matching image.png!) ---
  ctx.save();
  ctx.translate(0, headY);
  const headTilt = Math.max(-0.26, Math.min(0.26, localAim * 0.28));
  ctx.rotate(headTilt);

  if (h.cls === 'vanguard') {
    // Swept-back Royal Blue/Red Horsehair Plume!
    ctx.fillStyle = teamMain; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-2, -13);
    ctx.quadraticCurveTo(-18, -24, -22, -6);
    ctx.quadraticCurveTo(-12, -10, -7, -2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Steel Greathelm
    ctx.fillStyle = '#cbd5e1';
    roundRectPath(ctx, -12, -14, 24, 24, 9);
    ctx.fill(); ctx.stroke();
    // Bright metallic top shine
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath(); ctx.arc(2, -9, 6, Math.PI, Math.PI * 1.9); ctx.fill();
    // Dark T-visor + 3 breather slits!
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, -5, 11, 3.8);
    ctx.fillRect(5, -5, 3, 10);
    ctx.fillRect(1, 0, 2, 6);
    ctx.fillRect(9.5, 0, 2, 6);
  } else if (h.cls === 'mage') {
    // Dark ninja mask + glowing cyan slit eyes
    ctx.fillStyle = '#1e2436'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath(); ctx.ellipse(5, -2, 3.8, 1.9, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10.5, -2.5, 2.2, 1.5, 0.1, 0, Math.PI * 2); ctx.fill();
    // Iconic Oversized Crooked Pointed Purple Wizard Hat + Silver Rectangular Buckle!
    const hatCol = isBlue ? '#6d28d9' : '#be123c';
    ctx.fillStyle = hatCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    // Wide brim
    ctx.beginPath(); ctx.ellipse(0, -8, 22, 5.5, -0.06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Crooked pointed cone
    ctx.beginPath();
    ctx.moveTo(-12, -9);
    ctx.quadraticCurveTo(-8, -28, -19, -31);
    ctx.quadraticCurveTo(2, -31, 11, -9);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Hat band + Silver rectangular buckle!
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(-11, -13, 22, 4.5);
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.fillRect(2, -14.5, 8, 6.5); ctx.strokeRect(2, -14.5, 8, 6.5);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(4.5, -12.5, 3, 2.5);
  } else if (h.cls === 'cleric') {
    // Female Battle-Priestess Head (2 Teams!):
    // Blue Team = Golden-Blonde Ponytail & Bangs + Sky-Blue Eyes + Pure White/Sky-Gold Open Hood!
    // Red Team  = Dark Burgundy Ponytail & Bangs + Ruby Eyes + Warm Ivory/Crimson-Gold Open Hood!
    const hoodOuter = isBlue ? '#f8fafc' : '#fff7ed';
    const hoodInner = isBlue ? '#0284c7' : '#9f1239';
    const hoodTrim  = isBlue ? '#38bdf8' : '#dc2626';
    const hairMain  = isBlue ? '#fbbf24' : '#6b1d2b';
    const hairHi    = isBlue ? '#fef08a' : '#a8324a';
    const hairTie   = isBlue ? '#0ea5e9' : '#e11d48';
    const eyeMain   = isBlue ? '#0284c7' : '#be123c';
    const eyeLight  = isBlue ? '#38bdf8' : '#fb7185';
    const ponyBob   = Math.sin(time * 8.2 + h.id) * (isMoving ? 3.5 : 1.4) + (isMoving ? -3.0 : 0);

    // 1. High Swinging Ponytail bursting gracefully behind the hood!
    ctx.fillStyle = hairMain;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.quadraticCurveTo(-18, -19 + ponyBob * 0.4, -27, -11 + ponyBob);
    ctx.quadraticCurveTo(-22, -6 + ponyBob * 0.8, -26, -2 + ponyBob);
    ctx.quadraticCurveTo(-16, -1 + ponyBob * 0.4, -10, -2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Glossy hair highlight arc on ponytail
    ctx.strokeStyle = hairHi; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -9); ctx.quadraticCurveTo(-18, -14 + ponyBob * 0.4, -23, -10 + ponyBob * 0.8);
    ctx.stroke();
    // Team hair ribbon band securing ponytail
    ctx.fillStyle = hairTie; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-10.5, -5.5, 3.2, 4.4, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 2. Open-Front Hood Outer Shell + Bold Team-Colored Inner Lining!
    ctx.fillStyle = hoodOuter; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-1, -1.5, 14.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Inner hood opening (team colored lining around hair/face)
    ctx.fillStyle = hoodInner;
    ctx.beginPath();
    ctx.arc(2.5, -0.5, 11.4, -Math.PI * 0.62, Math.PI * 0.56);
    ctx.closePath();
    ctx.fill();

    // 3. Expressive Feminine Face (Warm porcelain-peach skin, NO mask!)
    ctx.fillStyle = '#fde2d2'; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(3.5, 0.8, 9.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Subtle rosy cheek blush & gentle confident smile
    ctx.fillStyle = 'rgba(251, 113, 133, 0.38)';
    ctx.beginPath(); ctx.ellipse(4.5, 3.6, 2.3, 1.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9f4a4a'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(8.2, 4.0, 2.3, 0.2, Math.PI * 0.85); ctx.stroke();

    // 4. Large Expressive Feminine Eyes w/ Upturned Black Eyelash Flick & Sparkle!
    // Front primary eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(6.5, 0.0, 2.9, 3.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeMain;
    ctx.beginPath(); ctx.ellipse(7.0, 0.2, 2.1, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeLight;
    ctx.beginPath(); ctx.arc(7.1, 1.0, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(7.2, -0.1, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(6.3, -1.0, 0.95, 0, Math.PI * 2); ctx.fill();
    // Crisp upturned black feminine upper eyelash wing!
    ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(3.4, -2.0);
    ctx.quadraticCurveTo(6.6, -3.5, 9.6, -1.7);
    ctx.stroke();
    // Far-side peeking eye edge for crisp 3/4 anime profile
    ctx.fillStyle = eyeMain;
    ctx.beginPath(); ctx.ellipse(11.3, 0.1, 1.2, 2.0, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(10.3, -1.8); ctx.lineTo(12.2, -1.5); ctx.stroke();

    // 5. Sweeping Side-Parted Feminine Bangs & Cheek Lock framing the face!
    ctx.fillStyle = hairMain; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.quadraticCurveTo(3, -11.5, 11.5, -6.5);
    ctx.lineTo(10.5, -2.5);
    ctx.lineTo(7.2, -5.2);
    ctx.lineTo(4.0, -2.2);
    ctx.lineTo(1.5, -5.5);
    // Cute side-lock framing cheek
    ctx.quadraticCurveTo(-1.2, 2.5, 0.8, 8.8);
    ctx.quadraticCurveTo(-4.2, 6.2, -4.5, -1.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Hair shine highlight across bangs
    ctx.strokeStyle = hairHi; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-0.5, -7.2); ctx.quadraticCurveTo(4.0, -8.5, 8.2, -6.2); ctx.stroke();

    // 6. Curved Open-Front Hood Brim + Team Trim + Gold Forehead Cross Crest!
    ctx.fillStyle = hoodOuter; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, -13);
    ctx.quadraticCurveTo(3, -16.5, 12.5, -7.5);
    ctx.quadraticCurveTo(5, -10.5, -5, -7.5);
    ctx.quadraticCurveTo(-8.5, 0, -5, 9.5);
    ctx.lineTo(-10.5, 7.5);
    ctx.quadraticCurveTo(-14.5, -3, -8, -13);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Vibrant Team-Colored Hood Edge Trim + Gold Accent Piping
    ctx.strokeStyle = hoodTrim; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-5, 9.0);
    ctx.quadraticCurveTo(-8.2, -0.5, -4.5, -7.5);
    ctx.quadraticCurveTo(4.5, -10.5, 12.0, -7.5);
    ctx.stroke();

    // Delicate Gold Forehead Cross Emblem on Hood Crown!
    ctx.fillStyle = '#f5b324';
    ctx.fillRect(3.2, -14.2, 2.3, 5.4);
    ctx.fillRect(1.6, -12.6, 5.5, 2.2);
  } else if (h.cls === 'archer') {
    // Dark tactical mask + Pointed Forest-Green Ranger Hood + Glowing Goggles!
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Pointed ranger hood
    ctx.fillStyle = isBlue ? '#387f54' : '#9a3412';
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.quadraticCurveTo(-18, -14, -19, 1);
    ctx.quadraticCurveTo(-10, 12, 2, 11);
    ctx.lineTo(-2, 0);
    ctx.quadraticCurveTo(3, -9, 12, -6);
    ctx.quadraticCurveTo(8, -15, -4, -12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Glowing cyan-emerald round ranger goggles!
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(6, -1.5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5eead4';
    ctx.beginPath(); ctx.arc(6.5, -1.5, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (h.cls === 'assassin') {
    // NO HOOD! Spiky High Ponytail + Metal Forehead Headband + Crescent/Oni Half-Mask!
    const hairCol = isBlue ? '#1e293b' : '#291a1c';
    // Swept spiky high ponytail behind head!
    ctx.fillStyle = hairCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, -10); ctx.lineTo(-22, -23); ctx.lineTo(-14, -12);
    ctx.lineTo(-24, -13); ctx.lineTo(-12, -5); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Head base + skin upper face
    ctx.fillStyle = '#f5d0b5';
    ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Hair top + sharp side bangs
    ctx.fillStyle = hairCol;
    ctx.beginPath(); ctx.arc(-1, -3, 11.5, Math.PI * 0.9, Math.PI * 2.05); ctx.lineTo(11, -4); ctx.lineTo(5, -7); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Metal ninja forehead headband plate!
    ctx.fillStyle = isBlue ? '#2563eb' : '#dc2626';
    ctx.fillRect(-11, -8, 22, 4);
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    roundRectPath(ctx, 0, -9, 10, 5.5, 1.5); ctx.fill(); ctx.stroke();
    // Half-face Mask (Azure Crescent Mask vs Crimson Oni Demon Mask!)
    ctx.fillStyle = isBlue ? '#334155' : '#18181b';
    ctx.strokeStyle = isBlue ? '#38bdf8' : '#dc2626'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-2, 0, 13, 10, 3); ctx.fill(); ctx.stroke();
    if (isBlue) {
      // Glowing cyan crescent moon on mask!
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(5, 5, 3, 0.5, Math.PI * 1.6); ctx.stroke();
    } else {
      // Oni fangs accent on red mask!
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.moveTo(4, 7); ctx.lineTo(5.5, 3.5); ctx.lineTo(7, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(8, 7); ctx.lineTo(9.5, 4); ctx.lineTo(10.5, 7); ctx.fill();
    }
    // Piercing Glowing Eyes (Frost-Cyan Blue vs Fiery Gold-Crimson Red!)
    ctx.fillStyle = isBlue ? '#38bdf8' : '#fbbf24';
    ctx.beginPath(); ctx.ellipse(5, -2.5, 3.5, 1.8, -0.18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10.2, -2.8, 2.0, 1.4, 0.1, 0, Math.PI * 2); ctx.fill();
    // Dramatic horizontal eye flash during Katana R windup!
    if (h.katanaUltWindup > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, -2.5); ctx.lineTo(28, -2.5); ctx.stroke();
      ctx.restore();
    }
  } else if (h.cls === 'summoner') {
    // v10 Detailed Spectral Doll Head: Porcelain face + expressive anime eyes + Silver Hair + Frost Wreath vs Gothic Lace Bonnet!
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(-2, -1, 13.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Porcelain doll face
    ctx.fillStyle = '#fef2f2';
    ctx.beginPath(); ctx.arc(2.5, 0.5, 9.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Flowing parted silver-white front bangs
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, -3.5, 11.2, Math.PI * 0.96, Math.PI * 2.02);
    ctx.lineTo(10, -1); ctx.lineTo(5, -6); ctx.lineTo(0, -1); ctx.lineTo(-5, -6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (isBlue) {
      // Pale Frost Maiden: Intricate Ice-Blue Crystal Blossom Wreath Crown!
      ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.5;
      for (let k = -9; k <= 9; k += 4.5) {
        ctx.beginPath(); ctx.arc(k, -11 + Math.abs(k) * 0.14, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(5.8, -0.4, 2.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(6.5, -1.0, 0.9, 0, Math.PI * 2); ctx.fill();
    } else {
      // Dark Gothic Maiden: Ruffled Black Lace Victorian Mourning Bonnet!
      ctx.fillStyle = '#111318'; ctx.strokeStyle = '#7e22ce'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(-1, -2.5, 14.4, Math.PI * 0.68, Math.PI * 1.94); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Scalloped gothic lace edge
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, -2.5, 12.2, Math.PI * 0.85, Math.PI * 1.85); ctx.stroke();
      // Luminous amber-crimson doll eyes!
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.ellipse(5.8, -0.4, 2.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(6.5, -1.0, 0.9, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore(); // end head

  // --- LAYER D: FRONT PAULDRON, FRONT ARM & ACTIVE WEAPON / SHIELD / BOOK / BOW ---
  if (h.cls === 'vanguard') {
    // Heavy Steel Pauldron + Glowing Cyan Diamond Rune!
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-4, torsoTopY + 5, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-4, torsoTopY + 1); ctx.lineTo(-1, torsoTopY + 5); ctx.lineTo(-4, torsoTopY + 9); ctx.lineTo(-7, torsoTopY + 5);
    ctx.closePath(); ctx.fill();

    // Tall Curved-Top Tower Shield (Raises forward + projects Cyan Holographic Barrier when Blocking!)
    const shX = h.blocking ? 17 : 10;
    const shY = h.blocking ? torsoTopY + 12 : torsoTopY + 16;
    ctx.save();
    ctx.translate(shX, shY);
    if (h.blocking) ctx.scale(1.12, 1.12);
    ctx.fillStyle = teamMain; ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-7, -15); ctx.quadraticCurveTo(0, -19, 7, -15);
    ctx.lineTo(7, 10); ctx.lineTo(0, 18); ctx.lineTo(-7, 10);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Outer ink stroke
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    // Glowing cyan vertical diamond rune on shield face
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(3.5, 1); ctx.lineTo(0, 9); ctx.lineTo(-3.5, 1);
    ctx.closePath(); ctx.fill();

    // Curved Holographic Cyan Energy Barrier while Blocking (matching image.png!)
    if (h.blocking && !h.downed) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.72 + Math.sin(time * 12) * 0.15;
      ctx.beginPath();
      ctx.arc(-6, 0, 26, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-6, 0, 28, -Math.PI * 0.36, Math.PI * 0.36);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (h.cls === 'mage') {
    // 2-Hand Gold Crescent-Claw Elemental Staff!
    const elemCols = ['#f97316', '#38bdf8', '#c084fc'];
    const elemHot = ['#fef08a', '#e0f2fe', '#f5d0fe'];
    const eCol = elemCols[h.weaponIdx] || elemCols[0];
    const eHot = elemHot[h.weaponIdx] || elemHot[0];
    ctx.save();
    ctx.translate(2, torsoTopY + 10);
    ctx.rotate(localAim + swing * 0.25);
    drawInkedLimb(ctx, -6, 2, 10, 0, 5.5, isBlue ? '#5b21b6' : '#9f1239');
    // Staff shaft
    ctx.strokeStyle = INK; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(28, 0); ctx.stroke();
    ctx.strokeStyle = '#47362b'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(28, 0); ctx.stroke();
    // Gold crescent twin-prong claw head!
    ctx.strokeStyle = INK; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(33, 0, 9, Math.PI * 0.48, Math.PI * 1.52); ctx.stroke();
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(33, 0, 9, Math.PI * 0.48, Math.PI * 1.52); ctx.stroke();
    // Faceted glowing elemental crystal inside claw!
    ctx.fillStyle = eCol; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(43, 0); ctx.lineTo(35, -5.5); ctx.lineTo(29, 0); ctx.lineTo(35, 5.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = eHot;
    ctx.beginPath(); ctx.arc(36, -1, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (h.cls === 'cleric') {
    // Feminine White/Ivory & Gold Pauldron w/ Team Starburst Cross + Sleek Left Arm Cradling Open Holy Tome!
    const pauldronFill = isBlue ? '#f8fafc' : '#fff7ed';
    const sleeveCol = isBlue ? '#1d4ed8' : '#9f1239';
    const badgeCol = isBlue ? '#0ea5e9' : '#dc2626';

    ctx.fillStyle = pauldronFill; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(-4.2, torsoTopY + 5, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-4.2, torsoTopY + 5, 5.2, -Math.PI * 0.8, Math.PI * 0.35); ctx.stroke();
    ctx.fillStyle = badgeCol;
    ctx.fillRect(-5.3, torsoTopY + 2.3, 2.2, 5.4); ctx.fillRect(-6.9, torsoTopY + 3.9, 5.4, 2.2);

    // Sleek Left arm physically extended holding the bottom spine of the open Holy Tome!
    const bookX = 15.5, bookY = torsoTopY + 11 - swing * 3;
    drawInkedLimb(ctx, -3, torsoTopY + 8, 6, torsoTopY + 12, 4.4, sleeveCol);
    drawInkedLimb(ctx, 5, torsoTopY + 11.5, bookX - 3, bookY + 4, 4.6, pauldronFill);

    ctx.save();
    ctx.translate(bookX, bookY);
    ctx.rotate(-0.18);
    // Gloved hand palm visibly cradling the spine from underneath!
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    roundRectPath(ctx, -5, 2, 10, 5.5, 2); ctx.fill(); ctx.stroke();
    // Leather-and-gold open cover (V-shape)
    const covCol = h.weaponIdx === 0 ? '#92400e' : (h.weaponIdx === 1 ? '#065f46' : '#581c87');
    ctx.strokeStyle = INK; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(0, 3); ctx.lineTo(11, -3); ctx.stroke();
    ctx.strokeStyle = covCol; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(0, 3); ctx.lineTo(11, -3); ctx.stroke();
    // Open upturned cream parchment pages!
    ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, -4); ctx.quadraticCurveTo(-4, -9, 0, -1); ctx.quadraticCurveTo(5, -10, 10, -5);
    ctx.lineTo(9, -1); ctx.lineTo(0, 2); ctx.lineTo(-8, -1);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Soft glowing magic spark rising from open pages
    const sparkCol = h.weaponIdx === 0 ? '#fde047' : (h.weaponIdx === 1 ? '#34d399' : '#c084fc');
    ctx.fillStyle = sparkCol;
    ctx.beginPath(); ctx.arc(1, -10 - Math.sin(time * 7) * 1.5, 3.2 + swing * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (h.cls === 'archer') {
    // PROPER 2-HAND LOGICAL BOW RIG FOR LONGBOW & SHORTBOW (Crossbow stays crisp horizontal!)
    const wId = CLASSES.archer.weapons[h.weaponIdx].id;
    ctx.save();
    ctx.translate(2, torsoTopY + 9);
    ctx.rotate(localAim);

    if (wId === 'crossbow') {
      // Crisp 2-hand horizontal Crossbow
      drawInkedLimb(ctx, -4, 2, 14, 1, 5.2, isBlue ? '#2f6b47' : '#85351e');
      ctx.fillStyle = '#6b3e1f'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      roundRectPath(ctx, -4, -3, 28, 6.5, 2); ctx.fill(); ctx.stroke();
      // Steel prod bow limbs
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(20, -12); ctx.quadraticCurveTo(25, 0, 20, 12); ctx.stroke();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(20, -12); ctx.quadraticCurveTo(25, 0, 20, 12); ctx.stroke();
      // Glowing crimson bolt
      if (h.xbowAmmo > 0 && h.xbowReload <= 0) {
        ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(31, -2); ctx.stroke();
      }
    } else {
      // LONGBOW (tall) or SHORTBOW (compact) — TRUE 2-HAND DRAW & LIVE 2-SEGMENT BOWSTRING!
      const isLong = wId === 'longbow';
      const halfH = isLong ? 25 : 17;
      const gripX = isLong ? 22 : 19;
      const tipX = gripX - (isLong ? 10 : 8);

      let pull = 0;
      let hideArrow = false;
      if (isLong) {
        if (h.chargingBow) pull = 0.22 + h.bowCharge * 0.78;
        else if (h.attackAnim > 0.10 || h.longReload > 0.25) hideArrow = true;
      } else {
        if (h.attackAnim > 0) {
          const prog = h.attackAnim / (h.attackAnimMax || 0.22);
          pull = prog > 0.55 ? 0.75 : 0;
          hideArrow = prog <= 0.55;
        } else if (h.shortReload > 0.25) {
          hideArrow = true;
        } else {
          pull = 0.28;
        }
      }

      const nockX = tipX - pull * (isLong ? 15 : 11);

      // Front extended bow-holding arm gripping the vertical bow handle!
      drawInkedLimb(ctx, 2, 1, gripX - 1, 0, 5.0, isBlue ? '#2f6b47' : '#85351e');

      // Curved Recurve Bow Limbs (wooden / emerald with crisp ink outline!)
      ctx.lineCap = 'round';
      ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.quadraticCurveTo(gripX + 5, 0, tipX, halfH); ctx.stroke();
      ctx.strokeStyle = isLong ? '#b45309' : '#15803d'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(tipX, -halfH); ctx.quadraticCurveTo(gripX + 5, 0, tipX, halfH); ctx.stroke();

      // Dynamic 2-Segment Bowstring pulling straight back from both tips to nockX!
      ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tipX, -halfH);
      ctx.lineTo(nockX, 0);
      ctx.lineTo(tipX, halfH);
      ctx.stroke();

      // Nocked Arrow gliding smoothly backward with the string!
      if (!hideArrow) {
        const arrLen = isLong ? 34 : 26;
        ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.moveTo(nockX, 0); ctx.lineTo(nockX + arrLen, 0); ctx.stroke();
        ctx.strokeStyle = (isLong && h.bowCharge > 0.8) ? '#fde047' : '#e7dec8'; ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(nockX, 0); ctx.lineTo(nockX + arrLen, 0); ctx.stroke();
        // Glowing arrowhead tip
        ctx.fillStyle = (isLong && h.bowCharge > 0.8) ? '#f59e0b' : '#fde047';
        ctx.beginPath();
        ctx.moveTo(nockX + arrLen + 6, 0);
        ctx.lineTo(nockX + arrLen - 2, -3.5);
        ctx.lineTo(nockX + arrLen - 2, 3.5);
        ctx.closePath(); ctx.fill();
      }

      // Back string-drawing hand glued right onto nockX!
      drawInkedLimb(ctx, -6, 1, nockX, 0, 4.8, isBlue ? '#387f54' : '#9a3412');
      ctx.fillStyle = '#5c361a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(nockX, 0, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  } else if (h.cls === 'assassin') {
    // Asymmetric Layered Samurai Shoulder Pauldron + 3 Shinobi Weapons (Daggers, Shuriken, Katana)!
    ctx.fillStyle = isBlue ? '#94a3b8' : '#27272a';
    ctx.strokeStyle = isBlue ? INK : '#f59e0b'; ctx.lineWidth = 2.2;
    roundRectPath(ctx, -12, torsoTopY + 1, 14, 12, 4); ctx.fill(); ctx.stroke();

    const wId = CLASSES.assassin.weapons[h.weaponIdx].id;
    const edgeCol = isBlue ? '#38bdf8' : '#fb7185';
    const hotCol = isBlue ? '#e0f2fe' : '#fef08a';
    ctx.save();
    ctx.translate(4, torsoTopY + 10);

    if (wId === 'daggers') {
      // Reverse-grip Dual Daggers (front + offhand X-slash!)
      const offSwing = h.daggerHit2Timer > 0 ? 1.4 : -0.5;
      // Back dagger
      ctx.save(); ctx.translate(6, -2); ctx.rotate(localAim + offSwing);
      ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(18, -3.5); ctx.lineTo(24, 0); ctx.lineTo(16, 3.5); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(21, 0); ctx.stroke();
      ctx.restore();
      // Front arm + reverse-grip dagger w/ pommel ring
      ctx.rotate(localAim - 0.55 + swing * 2.1);
      drawInkedLimb(ctx, -4, 0, 11, 0, 4.8, '#cbd5e1');
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(9, 0, 3.2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath(); ctx.moveTo(12, -2.5); ctx.lineTo(31, -4); ctx.lineTo(37, 0); ctx.lineTo(29, 4); ctx.lineTo(12, 2.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(34, 0); ctx.stroke();
    } else if (wId === 'shuriken') {
      // Ready Throwing Arm + Glowing 4-Blade Crescent Shuriken!
      ctx.rotate(localAim + swing * 0.9);
      drawInkedLimb(ctx, -4, 0, 14, 0, 4.8, '#cbd5e1');
      ctx.save();
      ctx.translate(20, 0);
      ctx.rotate(time * 12);
      ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI * 0.5;
        ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a + 0.45) * 4, Math.sin(a + 0.45) * 4);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = edgeCol; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      // Katana (Iaido Counter sheathed crouch vs wide curved katana slash!)
      if (h.katanaCounterTimer > 0) {
        // Sheathed hand gripping hilt at waist + Glowing Golden-Cyan Parry Crescent Arc!
        drawInkedLimb(ctx, -4, 2, 6, 7, 4.8, '#cbd5e1');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(4, 0, 28, -Math.PI * 0.48, Math.PI * 0.48); ctx.stroke();
        ctx.strokeStyle = edgeCol; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(4, 0, 32, -Math.PI * 0.4, Math.PI * 0.4); ctx.stroke();
        ctx.restore();
      } else {
        const ang = h.katanaUltWindup > 0 ? (localAim - 1.15) : (localAim - 0.65 + swing * 2.25);
        ctx.rotate(ang);
        drawInkedLimb(ctx, -4, 0, 12, 0, 4.8, '#cbd5e1');
        // Tsuba guard
        ctx.fillStyle = isBlue ? '#cbd5e1' : '#f59e0b'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.fillRect(11, -6.5, 3.5, 13); ctx.strokeRect(11, -6.5, 3.5, 13);
        // Sleek curved Katana blade w/ glowing energy edge!
        ctx.strokeStyle = INK; ctx.lineWidth = 5.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.quadraticCurveTo(36, -3, 56, -6); ctx.stroke();
        ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.quadraticCurveTo(36, -3, 56, -6); ctx.stroke();
        ctx.strokeStyle = h.katanaCombo === 2 ? hotCol : edgeCol; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(16, -1.5); ctx.quadraticCurveTo(36, -4.5, 56, -7); ctx.stroke();
      }
    }
    ctx.restore();
  } else if (h.cls === 'summoner') {
    // Summoner's 3 Signature Weapons (Levitating Runestone, Skull Necronomicon, Mythic Dragon-Claw Staff!)
    const wId = CLASSES.summoner.weapons[h.weaponIdx].id;
    const fxCol = isBlue ? '#38bdf8' : '#f43f5e';
    ctx.save();
    ctx.translate(4, torsoTopY + 10);

    if (wId === 'runestone') {
      // Upturned bandaged hand + Floating glowing carved Runestone monolith & orbiting pebble shards!
      drawInkedLimb(ctx, -2, 2, 13, 3, 4.5, isBlue ? '#f1f5f9' : '#18181b');
      const fy = -9 + Math.sin(time * 5.2) * 3 - swing * 4;
      ctx.save(); ctx.translate(18, fy);
      ctx.fillStyle = isBlue ? '#cbd5e1' : '#292524'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(7, -4); ctx.lineTo(6, 9); ctx.lineTo(0, 14); ctx.lineTo(-6, 9); ctx.lineTo(-7, -4); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = isBlue ? '#38bdf8' : '#f97316'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(2, 0); ctx.lineTo(-2, 6); ctx.stroke();
      // Orbiting stone shard
      const ox = Math.cos(time * 6) * 11, oy = Math.sin(time * 6) * 4;
      ctx.fillStyle = isBlue ? '#7dd3fc' : '#fb923c';
      ctx.beginPath(); ctx.arc(ox, oy, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (wId === 'necronomicon') {
      // Open Skull-Clasped Necronomicon billowing spectral smoke!
      drawInkedLimb(ctx, -2, 2, 13, 4, 4.5, isBlue ? '#f1f5f9' : '#18181b');
      ctx.save(); ctx.translate(18, 0 - swing * 3); ctx.rotate(-0.15);
      ctx.fillStyle = isBlue ? '#334155' : '#451a1a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      roundRectPath(ctx, -9, -7, 18, 13, 2); ctx.fill(); ctx.stroke();
      // Skull clasp icon
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(0, -1, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fxCol; ctx.fillRect(-1.8, -2, 1.4, 1.4); ctx.fillRect(0.8, -2, 1.4, 1.4);
      // Rising necrotic flame wisp
      ctx.fillStyle = isBlue ? '#38bdf8' : '#c084fc';
      ctx.beginPath(); ctx.arc(0, -12 - Math.sin(time * 8) * 2, 3.5 + swing * 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      // Mythic Beast Dragon-Claw Staff + Glowing Soul Orb + Hanging Feathers!
      ctx.rotate(localAim + swing * 0.25);
      drawInkedLimb(ctx, -4, 2, 11, 0, 4.5, isBlue ? '#f1f5f9' : '#18181b');
      ctx.strokeStyle = INK; ctx.lineWidth = 5.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(27, 0); ctx.stroke();
      ctx.strokeStyle = isBlue ? '#cbd5e1' : '#573620'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(27, 0); ctx.stroke();
      // Hanging feathers
      ctx.fillStyle = isBlue ? '#7dd3fc' : '#f59e0b';
      ctx.beginPath(); ctx.ellipse(21, 7, 2.5, 6, 0.3, 0, Math.PI * 2); ctx.fill();
      // Dragon claw crown + Soul Orb
      ctx.strokeStyle = isBlue ? '#94a3b8' : '#f59e0b'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(32, 0, 8, Math.PI * 0.45, Math.PI * 1.55); ctx.stroke();
      ctx.fillStyle = isBlue ? '#38bdf8' : '#f97316'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(33, 0, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(34.5, -1.5, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore(); // end torsoLean
  ctx.restore(); // end hero main transform

  // --- LAYER E: STATUS OVERLAYS ON CHARACTER (Non-flipped world space!) ---
  if (h.downed) return;

  // Hit white flash ring
  if (h.hitFlash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.55, h.hitFlash * 3.5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y - 34, 18, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Spawn Prep Invulnerability Golden Dome
  if (h.spawnPrepTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(h.x, h.y - 34, 38 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Freeze Ice Crystal Shell
  if (h.freeze > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(h.x, h.y - 72); ctx.lineTo(h.x + 24, h.y - 44); ctx.lineTo(h.x + 18, h.y);
    ctx.lineTo(h.x - 18, h.y); ctx.lineTo(h.x - 24, h.y - 44);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Stun (1.0s Standing Still) — Orbiting Golden Stars Halo directly over head!
  if (h.stun > 0) {
    ctx.save();
    const sy = h.y - 70;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(h.x, sy, 18, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
    for (let s = 0; s < 3; s++) {
      const a = time * 8 + s * (Math.PI * 2 / 3);
      const sx = h.x + Math.cos(a) * 18;
      const py = sy + Math.sin(a) * 5.5;
      ctx.fillStyle = '#fde047'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(sx, py, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // v10 Summoner Necronomicon R: Glowing Overhead Crown Halo on Resurrected 5s Undead AI Bot Ally!
  if (h.isUndeadClone) {
    ctx.save();
    const hy = h.y - 74 - Math.sin(time * 6) * 2;
    const hCol = isBlue ? '#38bdf8' : '#c084fc';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hCol; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.ellipse(h.x, hy, 20, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(h.x, hy, 20, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // v10 Summoner Necronomicon R: Swirling Soul Curse Ring around cursed enemy!
  if (h.soulCurseTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cCol = h.soulCurseTeam === 'blue' ? '#38bdf8' : '#c084fc';
    ctx.strokeStyle = cCol; ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.ellipse(h.x, h.y - 34, 24, 30, Math.sin(time * 5) * 0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

// Helper: Draw Vanguard's 3 Melee Weapons (Sword, Spear w/ Q glow & Hold-R raise/throw, Hammer always kept visible in hand!)
function drawVanguardWeapon(ctx, h, time, shoulderY, localAim, swing, teamMain) {
  const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;

  // Hide spear briefly right after hurling R Spear!
  if (wId === 'spear' && h.spearThrowAnim > 0.14) return;

  ctx.save();
  ctx.translate(4, shoulderY);

  if (wId === 'sword') {
    let ang = localAim - 0.5 + swing * 1.9;
    if (h.swordDashTimer > 0) ang = 0; // Straight forward lunge!
    else if (h.swordSpinTimer > 0) ang = 0.05; // Held horizontally out while spinning!
    ctx.rotate(ang);
    drawInkedLimb(ctx, 0, 0, 14, 0, 5.5, '#8b9bb0');
    // Gold crossguard + beveled broadsword blade!
    ctx.fillStyle = '#f5b324'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.fillRect(13, -7.5, 4.5, 15); ctx.strokeRect(13, -7.5, 4.5, 15);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(17.5, -4); ctx.lineTo(46, -2.5); ctx.lineTo(54, 0); ctx.lineTo(46, 2.5); ctx.lineTo(17.5, 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(44, 0); ctx.stroke();
  } else if (wId === 'spear') {
    // Dramatic RAISE-SPEAR OVERHEAD CHARGING POSE on Hold R, and FORWARD THROW FOLLOW-THROUGH on release!
    let ang = localAim + (swing > 0 ? 0.05 : -0.15);
    let thrustOff = swing * 24;
    if (h.spearUltAiming) {
      ctx.translate(-8, -16 - h.spearUltCharge * 6);
      ang = localAim - 0.35 - h.spearUltCharge * 0.25;
      thrustOff = -10 - h.spearUltCharge * 8;
    } else if (h.spearThrowAnim > 0) {
      ang = localAim + 0.35;
      thrustOff = 18;
    }
    ctx.rotate(ang);
    drawInkedLimb(ctx, 0, 0, 12 + thrustOff * 0.3, 0, 5.5, '#8b9bb0');

    // Long War Spear shaft + crimson tassel + steel spearhead!
    ctx.strokeStyle = INK; ctx.lineWidth = 6.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-22 + thrustOff, 0); ctx.lineTo(56 + thrustOff, 0); ctx.stroke();
    ctx.strokeStyle = '#784421'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-22 + thrustOff, 0); ctx.lineTo(56 + thrustOff, 0); ctx.stroke();

    // Red tassel
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath(); ctx.arc(52 + thrustOff, 4, 3.5, 0, Math.PI * 2); ctx.fill();

    // Spear blade
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(54 + thrustOff, -5.5); ctx.lineTo(76 + thrustOff, 0); ctx.lineTo(54 + thrustOff, 5.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Glowing Spear Empower Aura (Q 2s!) or Charging Crimson Spear R Aura!
    if (h.qEmpowerTimer > 0 || h.spearUltAiming) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = h.spearUltAiming ? '#fb7185' : '#fde047';
      ctx.lineWidth = 7 + Math.sin(time * 22) * 2;
      ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.moveTo(28 + thrustOff, 0); ctx.lineTo(78 + thrustOff, 0); ctx.stroke();
      ctx.restore();
    }
  } else if (wId === 'hammer') {
    const ang = localAim - 0.65 + swing * 2.15;
    ctx.rotate(ang);
    drawInkedLimb(ctx, 0, 0, 12, 0, 5.5, '#8b9bb0');
    // Heavy War Hammer shaft + massive steel-and-gold head!
    ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(36, 0); ctx.stroke();
    ctx.strokeStyle = '#6b3e1f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(36, 0); ctx.stroke();
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    roundRectPath(ctx, 28, -14, 18, 28, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5b324';
    ctx.fillRect(34.5, -14, 5, 28);
    ctx.strokeRect(34.5, -14, 5, 28);
  }

  ctx.restore();
}
