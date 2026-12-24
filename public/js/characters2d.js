// v8 Hand-Inked 2D Cel-Shaded Character Renderer (100% Unified with Painted SFH Maps & Key Art!)
// - Bold comic ink outlines (#111520) + 2-tone cel shading + crisp rim highlights
// - Vanguard: Greathelm + swept plume + cyan shoulder runes + Tower Shield (+ holographic barrier on block),
//             Sword (Q lunge, R compact horizontal whirlwind!), Spear (Q glow + speed trails, Hold-R raise & throw!), Hammer (empty hand when thrown!)
// - Mage    : Crooked purple wizard hat w/ silver buckle + dark mask + cyan eyes + shoulder crystal + 2 hip mana flasks + gold crescent-claw staves
// - Cleric  : White-gold hood w/ gold cross + scroll-roll backpack + green crosses + LEFT HAND logically cradling open Holy Tome!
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

  // Hide heroes dead inside Abyss/Lava, or invisible Archer on enemy screens (unless marked!)
  if (h.hazardDead && h.downed) return;
  if (h.cls === 'archer' && h.stealthMode === 'invisible' && isEnemy && h.marked <= 0) return;

  const isBlue = h.team === 'blue';
  const teamMain = isBlue ? '#2563eb' : '#dc2626';
  const teamLight = isBlue ? '#60a5fa' : '#f87171';
  const teamDark = isBlue ? '#1e3a8a' : '#7f1d1d';
  const teamRing = isBlue ? '#38bdf8' : '#fb7185';
  const inStealth = h.cls === 'archer' && h.marked <= 0 && h.stealthMode !== 'none';

  // Opacity for Archer stealth
  let alpha = 1.0;
  if (inStealth) {
    if (h.stealthMode === 'invisible') alpha = 0.44;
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
  const torsoLean = h.swordDashTimer > 0 ? 0.28 : (h.spearUltAiming ? -0.18 : (h.spearThrowAnim > 0 ? 0.22 : (isMoving ? 0.08 : 0)));

  // Subtle cyan stealth aura glow behind Archer (just like key art!)
  if (inStealth && !isEnemy && glowSprites?.cyan) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(glowSprites.cyan, -38, -76, 76, 86);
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
    // Bulky Cream Rolled-Scroll + White Reliquary Backpack w/ Green Cross!
    ctx.fillStyle = '#f1f5f9';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    roundRectPath(ctx, -23, torsoTopY + 2, 16, 23, 4);
    ctx.fill(); ctx.stroke();
    // Rolled scroll cylinder on top of pack
    ctx.fillStyle = '#e7dec8';
    ctx.beginPath();
    ctx.arc(-16, torsoTopY - 1, 7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-16, torsoTopY - 1, 3.2, 0, Math.PI * 1.5); ctx.stroke();
    // Green/Red medical cross on backpack
    ctx.fillStyle = isBlue ? '#10b981' : '#f43f5e';
    ctx.fillRect(-17.5, torsoTopY + 9, 4, 10);
    ctx.fillRect(-20.5, torsoTopY + 12, 10, 4);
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
  }
  ctx.restore();

  // --- LAYER B: LEGS & BOOTS ---
  const legCol = h.cls === 'cleric' ? '#4b5c43' : (h.cls === 'vanguard' ? '#64748b' : '#1e293b');
  const bootCol = h.cls === 'vanguard' ? '#b8c5d6' : (h.cls === 'cleric' ? '#e2e8f0' : '#5c361a');

  // Back leg
  drawInkedLimb(ctx, -4, hipY + 2, -4 - stride, -5, 6.5, legCol);
  ctx.fillStyle = bootCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  roundRectPath(ctx, -9 - stride, -8, 13, 8, 3); ctx.fill(); ctx.stroke();

  // Front leg
  drawInkedLimb(ctx, 4, hipY + 2, 4 + stride, -5, 6.5, legCol);
  ctx.fillStyle = bootCol; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  roundRectPath(ctx, -1 + stride, -8, 13, 8, 3); ctx.fill(); ctx.stroke();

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
    // Cleric Right/Back arm casts spells along aimAngle!
    ctx.save();
    ctx.translate(6, torsoTopY + 8);
    ctx.rotate(localAim - 0.15 + swing * 0.45);
    drawInkedLimb(ctx, 0, 0, 16, 0, 5.5, '#f8fafc');
    const cCol = h.weaponIdx === 0 ? '#fef08a' : (h.weaponIdx === 1 ? '#34d399' : '#c084fc');
    ctx.fillStyle = cCol;
    ctx.beginPath(); ctx.arc(19, 0, 4.5 + swing * 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Main Torso Armor / Coat
  const torsoCol = h.cls === 'vanguard' ? teamMain : (h.cls === 'mage' ? (isBlue ? '#5b21b6' : '#9f1239') : (h.cls === 'cleric' ? '#f8fafc' : (isBlue ? '#2f6b47' : '#85351e')));
  ctx.fillStyle = torsoCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  roundRectPath(ctx, -12, torsoTopY, 24, 25, 7);
  ctx.fill(); ctx.stroke();

  // Cel-shading highlight on chest front
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRectPath(ctx, 1, torsoTopY + 2, 9, 18, 4);
  ctx.fill();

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
  } else if (h.cls === 'cleric') {
    // Emerald cross on white chest tabard + gold belt
    ctx.fillStyle = isBlue ? '#10b981' : '#f43f5e';
    ctx.fillRect(1, torsoTopY + 6, 3.5, 11);
    ctx.fillRect(-2.5, torsoTopY + 9.5, 10.5, 3.5);
  } else if (h.cls === 'archer') {
    // Crossed leather chest strap
    ctx.strokeStyle = '#6b3e1f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-9, torsoTopY + 2); ctx.lineTo(9, hipY); ctx.stroke();
  }

  // Waist belt + gold buckle
  ctx.fillStyle = '#5c361a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.fillRect(-12, hipY - 3, 24, 5.5); ctx.strokeRect(-12, hipY - 3, 24, 5.5);
  ctx.fillStyle = '#f5b324';
  ctx.fillRect(1, hipY - 3.5, 6.5, 6.5); ctx.strokeRect(1, hipY - 3.5, 6.5, 6.5);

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
    // Pure White Hood + Gold Trim + Gold Forehead Cross + Shadowed Eyes + White Face Mask!
    ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -1, 14, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Shadowed upper face opening
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.roundRect(1, -6, 11, 7, 3); ctx.fill();
    // White face mask covering lower face
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.roundRect(1, 0, 11, 7, 2); ctx.fill(); ctx.stroke();
    // Gold hood border trim
    ctx.strokeStyle = '#f5b324'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(2, -1, 12.5, -Math.PI * 0.65, Math.PI * 0.55); ctx.stroke();
    // Raised Gold Forehead Cross!
    ctx.fillStyle = '#f5b324';
    ctx.fillRect(5, -13, 2.8, 7);
    ctx.fillRect(2.8, -11, 7.2, 2.8);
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
    // White-gold Pauldron w/ green cross + LEFT ARM LOGICALLY CRADLING OPEN HOLY TOME IN HAND!
    ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(-4, torsoTopY + 5, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = isBlue ? '#10b981' : '#f43f5e';
    ctx.fillRect(-5.2, torsoTopY + 2, 2.4, 6); ctx.fillRect(-7, torsoTopY + 3.8, 6, 2.4);

    // Front/Left arm physically extended holding the bottom spine of the open Holy Tome!
    const bookX = 16, bookY = torsoTopY + 11 - swing * 3;
    drawInkedLimb(ctx, -3, torsoTopY + 8, bookX - 3, bookY + 4, 5.5, '#f8fafc');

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
}

// Helper: Draw Vanguard's 3 Melee Weapons (Sword, Spear w/ Q glow & Hold-R raise/throw, Hammer w/ empty hand when thrown!)
function drawVanguardWeapon(ctx, h, time, shoulderY, localAim, swing, teamMain) {
  const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;

  // Hide hammer in hand while thrown and waiting to be picked up!
  if (wId === 'hammer' && h.hammerAway) return;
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
