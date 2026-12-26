// v14 Blender 3D->2D Chibi SFH Hero Sprite + 21 Aimable Weapons + Blender VFX Renderer
// - Renders 7-pose Blender spritesheets (idle, run_a, run_b, jump, crouch, attack, cast) for all 6 classes x 2 teams
// - Attaches all 21 Blender-rendered beveled cel-shaded weapons at exact hand/shoulder pivots with live 360-deg aimAngle!
// - Zero ctx.shadowBlur (uses pre-baked additive glow sprites + single reusable 128x128 hitFlash buffer -> locked 60/144 FPS!)

import { INK, CLASSES } from './constants.js';
import { state } from './state.js';
import { assets2d } from './assets2d.js';

// Single reusable tiny offscreen scratch canvas for crisp white hitFlash tinting (zero GC!)
let _flashCanvas = null;
let _flashCtx = null;
function getFlashBuf() {
  if (!_flashCanvas && typeof document !== 'undefined') {
    _flashCanvas = document.createElement('canvas');
    _flashCanvas.width = 128;
    _flashCanvas.height = 128;
    _flashCtx = _flashCanvas.getContext('2d');
  }
  return { c: _flashCanvas, g: _flashCtx };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Determine which of the 7 Blender spritesheet cells (0..6) best matches the hero's live state!
function pickPoseFrame(h, isMoving) {
  if (h.downed) return 4;
  if (h.ultFloatTimer > 0 || h.swordSpinTimer > 0 || h.katanaUltWindup > 0) return 6; // cast
  if (h.crouching) return 4; // crouch
  if (!h.onGround && !h.onLadder) return 3; // jump
  if (h.attackAnim > 0 || h.chargingBow || h.spearUltAiming || h.katanaCounterTimer > 0) return 5; // attack
  if (h.onLadder) return (Math.sin(h.climbPhase || 0) >= 0) ? 1 : 2;
  if (isMoving) {
    const ph = ((h.runPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return ph < Math.PI ? 1 : 2; // run_a / run_b
  }
  return 0; // idle
}

// Draw foreground Blender weapon rotated smoothly toward localAim!
function drawBlenderWeapon(ctx, h, isBlue, localAim, swing, crouchOff, bob, time, glowSprites) {
  const clsDef = CLASSES[h.cls];
  const wId = (clsDef && clsDef.weapons[h.weaponIdx]) ? clsDef.weapons[h.weaponIdx].id : '';
  const team = isBlue ? 'blue' : 'red';
  const pivotX = 5;
  const pivotY = -36 + crouchOff - bob;

  ctx.save();
  ctx.translate(pivotX, pivotY);

  if (h.cls === 'vanguard') {
    // Vanguard Shield + Shield Wall Q (always visible on off-hand / raised on Block!)
    const shImg = assets2d.getWeapon(isBlue ? 'vg_shield_blue' : 'vg_shield_red');
    const shX = h.blocking ? 18 : 8;
    const shY = h.blocking ? 2 : 5;
    if (shImg) {
      ctx.drawImage(shImg, shX - 15, shY - 19, 30, 36);
    }
    if (h.blocking) {
      const wallImg = assets2d.getVfx(isBlue ? 'shield_wall_cyan' : 'shield_wall_red');
      if (wallImg) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.88;
        ctx.drawImage(wallImg, shX - 4, shY - 34, 42, 66);
        ctx.restore();
      }
    }

    // Main Melee Weapon (Sword / Spear / Hammer)
    if (wId === 'hammer' && h.hammerAway) {
      ctx.restore();
      return;
    }
    const swingAng = wId === 'spear'
      ? 0
      : (swing > 0 ? (-0.85 + swing * 2.15) : -0.18);
    const thrustOff = (wId === 'spear' && swing > 0) ? swing * 22 : (h.spearUltAiming ? -10 - h.spearUltCharge * 10 : 0);
    ctx.rotate(localAim + swingAng);
    ctx.translate(thrustOff, 0);

    if (wId === 'sword') {
      const img = assets2d.getWeapon('vg_sword');
      if (img) ctx.drawImage(img, -12, -17, 56, 28);
      if (swing > 0.15 || h.swordDashTimer > 0) {
        const sl = assets2d.getVfx(isBlue ? 'slash_arc_cyan' : 'slash_arc_red');
        if (sl) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
          ctx.drawImage(sl, 10, -30, 56, 60);
          ctx.restore();
        }
      }
    } else if (wId === 'spear') {
      if (h.qEmpowerTimer > 0 && glowSprites?.amber) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
        ctx.drawImage(glowSprites.amber, 16, -24, 54, 48);
        ctx.restore();
      }
      const img = assets2d.getWeapon('vg_spear');
      if (img) ctx.drawImage(img, -28, -12, 88, 26);
    } else if (wId === 'hammer') {
      const img = assets2d.getWeapon('vg_hammer');
      if (img) ctx.drawImage(img, -16, -22, 62, 39);
      if (swing > 0.15) {
        const sl = assets2d.getVfx(isBlue ? 'slash_arc_cyan' : 'slash_arc_red');
        if (sl) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.80;
          ctx.drawImage(sl, 8, -32, 58, 64);
          ctx.restore();
        }
      }
    }
  } else if (h.cls === 'mage') {
    const key = wId === 'staff_ice' ? 'mg_ice' : (wId === 'staff_lightning' ? 'mg_lightning' : 'mg_fire');
    const img = assets2d.getWeapon(key);
    ctx.rotate(localAim - (swing > 0 ? swing * 0.28 : 0));
    if (img) ctx.drawImage(img, -18, -17, 68, 32);
    if (glowSprites) {
      const gl = wId === 'staff_ice' ? glowSprites.cyan : (wId === 'staff_lightning' ? glowSprites.violet : glowSprites.orange);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + Math.sin(time * 9) * 0.18;
      ctx.drawImage(gl, 24, -18, 34, 34);
      ctx.restore();
    }
  } else if (h.cls === 'archer') {
    ctx.rotate(localAim);
    if (wId === 'crossbow') {
      const img = assets2d.getWeapon('ar_crossbow');
      if (img) ctx.drawImage(img, -6, -18, 46, 33);
    } else {
      const isLong = wId === 'longbow';
      const img = assets2d.getWeapon(isLong ? 'ar_longbow' : 'ar_shortbow');
      const bw = isLong ? 34 : 28;
      const bh = isLong ? 54 : 42;
      const bx = 6;
      const pull = h.chargingBow ? (6 + h.bowCharge * 15) : (swing > 0 ? 11 : 4);
      // Live 2-segment taut bowstring behind bow limbs!
      const tipX = bx + 4;
      const tipY = bh * 0.44;
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(tipX, -tipY);
      ctx.lineTo(tipX - pull, 0);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      if (img) ctx.drawImage(img, bx - bw * 0.35, -bh * 0.5, bw, bh);

      // Nocked glowing arrow when aiming / charging!
      if (h.chargingBow || swing > 0) {
        ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.moveTo(tipX - pull, 0); ctx.lineTo(tipX + 22 - pull * 0.4, 0); ctx.stroke();
        ctx.strokeStyle = h.bowCharge > 0.8 ? '#f97316' : '#fde047'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(tipX - pull, 0); ctx.lineTo(tipX + 22 - pull * 0.4, 0); ctx.stroke();
        if (h.bowCharge > 0.3 && glowSprites?.amber) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const gs = 18 + h.bowCharge * 18;
          ctx.drawImage(glowSprites.amber, tipX + 20 - pull * 0.4 - gs * 0.5, -gs * 0.5, gs, gs);
          ctx.restore();
        }
      }
    }
  } else if (h.cls === 'cleric') {
    const img = assets2d.getWeapon('cl_tome');
    ctx.rotate(localAim * 0.45);
    const hover = Math.sin(time * 5 + h.id) * 2.2;
    if (img) ctx.drawImage(img, 2, -16 + hover, 34, 29);
    if (h.crouching || swing > 0.1) {
      const pot = assets2d.getVfx(wId === 'tome_orb' ? 'potion_purple' : 'potion_green');
      if (pot) ctx.drawImage(pot, 18, -10 + hover, 18, 20);
    }
  } else if (h.cls === 'assassin') {
    if (wId === 'daggers') {
      const img = assets2d.getWeapon(`as_dagger_${team}`);
      ctx.rotate(localAim + (swing > 0 ? (-0.8 + swing * 1.9) : 0.15));
      if (img) ctx.drawImage(img, -8, -12, 42, 21);
      if (swing > 0.15) {
        const sl = assets2d.getVfx(isBlue ? 'slash_arc_cyan' : 'slash_arc_red');
        if (sl) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.82;
          ctx.drawImage(sl, 4, -22, 42, 44);
          ctx.restore();
        }
      }
    } else if (wId === 'shuriken') {
      const img = assets2d.getWeapon(`as_shuriken_${team}`);
      ctx.rotate(localAim);
      ctx.translate(16, 0);
      ctx.rotate(time * 12);
      if (img) ctx.drawImage(img, -12, -12, 24, 24);
    } else {
      const img = assets2d.getWeapon(`as_katana_${team}`);
      const kAng = h.katanaCounterTimer > 0
        ? -0.95
        : (h.katanaUltWindup > 0 ? -1.35 : (swing > 0 ? (-1.05 + swing * 2.45) : -0.25));
      ctx.rotate(localAim + kAng);
      if (img) ctx.drawImage(img, -14, -14, 72, 26);
      if (swing > 0.15 || h.katanaCounterTimer > 0) {
        const sl = assets2d.getVfx(isBlue ? 'slash_arc_cyan' : 'slash_arc_red');
        if (sl) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.88;
          ctx.drawImage(sl, 14, -32, 62, 64);
          ctx.restore();
        }
      }
    }
  } else if (h.cls === 'summoner') {
    const hover = Math.sin(time * 5.2 + h.id) * 3.5;
    if (wId === 'runestone') {
      const img = assets2d.getWeapon('sm_runestone');
      ctx.rotate(localAim * 0.3);
      if (glowSprites?.cyan) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6;
        ctx.drawImage(glowSprites.cyan, 8, -22 + hover, 36, 36);
        ctx.restore();
      }
      if (img) ctx.drawImage(img, 12, -17 + hover, 28, 28);
    } else if (wId === 'necronomicon') {
      const img = assets2d.getWeapon('sm_necrobook');
      ctx.rotate(localAim * 0.35);
      if (img) ctx.drawImage(img, 6, -20 + hover, 30, 35);
    } else {
      const img = assets2d.getWeapon('sm_beaststaff');
      ctx.rotate(localAim - (swing > 0 ? swing * 0.25 : 0));
      if (img) ctx.drawImage(img, -18, -17, 68, 31);
    }
  }

  ctx.restore();
}

export function drawHero2D(ctx, h, time, glowSprites) {
  const isEnemy = state.myHero && h.team !== state.myHero.team;

  // Hide heroes dead inside Abyss/Lava, or invisible Archer / Smoke-hidden Assassin on enemy screens (unless marked!)
  if (h.hazardDead && h.downed) return;
  if (h.cls === 'archer' && h.stealthMode === 'invisible' && isEnemy && h.marked <= 0) return;
  if (h.cls === 'assassin' && h.inSmokeInvis && isEnemy && h.marked <= 0) return;

  const isBlue = h.team === 'blue';
  const teamRing = isBlue ? '#38bdf8' : '#fb7185';
  const inStealth = (h.cls === 'archer' && h.marked <= 0 && h.stealthMode !== 'none') || (h.cls === 'assassin' && h.inSmokeInvis && h.marked <= 0);

  let alpha = h.isUndeadClone ? 0.82 : 1.0;
  if (inStealth) {
    if (h.cls === 'assassin' || h.stealthMode === 'invisible') alpha = 0.44;
    else alpha = isEnemy ? 0.16 : 0.64;
  }

  // 1. Afterimages (Sword Q dash, Mage Q blink, Archer Q roll, Assassin dash)
  if (h.afterimages && h.afterimages.length > 0 && !(inStealth && isEnemy)) {
    const sheet = assets2d.getHeroSheet(h.cls, h.team);
    ctx.save();
    for (const af of h.afterimages) {
      const a = Math.max(0, (af.life / af.maxLife) * 0.42);
      ctx.globalAlpha = a;
      if (sheet) {
        ctx.save();
        ctx.translate(af.x, af.y);
        ctx.scale(h.facing, 1);
        ctx.drawImage(sheet, 256, 0, 256, 256, -52, -92, 104, 104);
        ctx.restore();
      } else {
        ctx.fillStyle = af.color || (h.cls === 'archer' ? '#2dd4bf' : (h.cls === 'mage' ? '#a855f7' : '#38bdf8'));
        ctx.beginPath(); ctx.ellipse(af.x, af.y - 28, 16, 22, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. Ground Contact Shadow + Team Ring
  if (!h.onLadder) {
    ctx.save();
    ctx.globalAlpha = alpha * (h.onGround ? 0.48 : 0.22);
    ctx.fillStyle = '#090d16';
    ctx.beginPath(); ctx.ellipse(h.x, h.y + 1, h.downed ? 26 : 19, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    if (!h.downed) {
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = teamRing; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(h.x, h.y + 1, 21, 6, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Vanguard Spear Q Speed-Boost Wind Streaks!
  if (h.cls === 'vanguard' && h.qEmpowerTimer > 0 && !h.downed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
    ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let s = 0; s < 3; s++) {
      const sy = h.y - 12 - s * 16;
      const sx = h.x - h.facing * (14 + ((time * 160 + s * 19) % 28));
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - h.facing * 22, sy); ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Vanguard Sword R: Compact Horizontal Whirlwind Tornado!
  if (h.cls === 'vanguard' && h.swordSpinTimer > 0 && !h.downed) {
    const prog = Math.max(0, Math.min(1, 1 - h.swordSpinTimer / 3.0));
    const colMain = prog > 0.6 ? '#fde047' : '#38bdf8';
    const colHot = prog > 0.6 ? '#fef9c3' : '#bae6fd';
    ctx.save();
    ctx.translate(h.x, h.y - 32);
    ctx.globalCompositeOperation = 'lighter';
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

  // 5. Archer Q (Lộn Né): Crisp Compact Forward Somersault Roll!
  if (h.cls === 'archer' && h.rollTimer > 0 && !h.downed) {
    const p = 1 - h.rollTimer / 0.34;
    const rot = p * Math.PI * 2 * h.rollDir;
    const cy = h.y - 23 - Math.sin(p * Math.PI) * 10;
    ctx.save();
    ctx.translate(h.x, cy);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(0, 0, 26, rot - Math.PI * 0.9 * h.rollDir, rot, h.rollDir < 0); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 22, rot - Math.PI * 0.55 * h.rollDir, rot, h.rollDir < 0); ctx.stroke();
    ctx.restore();
    ctx.rotate(rot);
    const sheet = assets2d.getHeroSheet('archer', h.team);
    if (sheet) {
      ctx.drawImage(sheet, 4 * 256, 0, 256, 256, -34, -34, 68, 68);
    } else {
      ctx.fillStyle = isBlue ? '#2f6b47' : '#85351e'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 6. MAIN BLENDER-RENDERED 2D CHIBI SFH HERO + AIMABLE WEAPON!
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(h.x, h.y);

  if (h.downed) {
    ctx.translate(0, -10);
    ctx.rotate(-h.facing * Math.PI * 0.46);
  }

  const facing = h.swordSpinTimer > 0 ? (Math.sin(time * 30) >= 0 ? 1 : -1) : h.facing;
  const isMoving = Math.abs(h.vx) > 22 && h.onGround && !h.downed && h.stun <= 0 && h.freeze <= 0;
  const crouchOff = h.crouching ? 10 : 0;
  const bob = h.onLadder
    ? Math.sin((h.climbPhase || 0)) * 2.2
    : (isMoving ? Math.abs(Math.sin(h.runPhase)) * 3.2 : Math.sin(time * 3.8 + h.id) * 1.1);
  const localAim = Math.atan2(Math.sin(h.aimAngle), Math.abs(Math.cos(h.aimAngle)));
  const swing = h.attackAnim > 0 ? Math.sin((h.attackAnim / (h.attackAnimMax || 0.3)) * Math.PI) : 0;

  ctx.scale(facing * (h.squashX || 1), (h.squashY || 1));

  // Special Behind-Hero VFX Auras (Stealth Cyan Rim, Summoner Rotating Halo, Cleric Radiant Angel Wings!)
  if (inStealth && !isEnemy && glowSprites?.cyan) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.62;
    ctx.drawImage(glowSprites.cyan, -40, -78, 80, 88);
    ctx.restore();
  }
  if (h.cls === 'summoner' && !h.downed) {
    const haloImg = assets2d.getVfx(isBlue ? 'summoner_halo_blue' : 'summoner_halo_red');
    if (haloImg) {
      ctx.save();
      ctx.translate(-4, -56 + crouchOff - bob);
      ctx.rotate(time * 0.75);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.78;
      ctx.drawImage(haloImg, -30, -30, 60, 60);
      ctx.restore();
    }
    if (h.summonTetherActive) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = isBlue ? 'rgba(56,189,248,0.55)' : 'rgba(244,63,94,0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, -32, 28, 38, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  if (h.cls === 'cleric' && !h.downed && (h.ultFloatTimer > 0 || h.cdR > 13.8)) {
    const wings = assets2d.getVfx('angel_wings');
    if (wings) {
      const flap = 1.0 + Math.sin(time * 12) * 0.08;
      ctx.save();
      ctx.translate(-4, -42 + crouchOff - bob);
      ctx.scale(flap, flap);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.92;
      ctx.drawImage(wings, -56, -40, 112, 74);
      ctx.restore();
    }
  }

  // Draw Exact Frame from 1792x256 Blender Hero Spritesheet (7 frames x 256x256, foot anchored at y=0!)
  const sheet = assets2d.getHeroSheet(h.cls, h.team);
  const frameIdx = pickPoseFrame(h, isMoving);
  const drawSize = 104;
  const drawX = -drawSize * 0.5;
  const drawY = -drawSize * 0.883 - bob; // Matches Blender FOOT_Z = 0.28 / 2.40 -> 11.7% bottom margin!

  if (sheet) {
    ctx.drawImage(sheet, frameIdx * 256, 0, 256, 256, drawX, drawY, drawSize, drawSize);

    // Crisp White Hit Flash using tiny reusable offscreen canvas (zero shadowBlur!)
    if (h.hitFlash > 0) {
      const { c: fc, g: fg } = getFlashBuf();
      if (fc && fg) {
        fg.clearRect(0, 0, 128, 128);
        fg.globalCompositeOperation = 'source-over';
        fg.drawImage(sheet, frameIdx * 256, 0, 256, 256, 0, 0, 128, 128);
        fg.globalCompositeOperation = 'source-atop';
        fg.fillStyle = `rgba(255,255,255,${Math.min(0.85, h.hitFlash * 3.5)})`;
        fg.fillRect(0, 0, 128, 128);
        ctx.drawImage(fc, drawX, drawY, drawSize, drawSize);
      }
    }
  } else {
    // Graceful ultra-brief fallback on frame 0 before PNG decode completes
    ctx.fillStyle = isBlue ? '#2563eb' : '#dc2626';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    roundRectPath(ctx, -14, -54 + crouchOff - bob, 28, 44, 8);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -56 + crouchOff - bob, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Draw Aimable Blender Foreground Weapon!
  if (!h.downed) {
    drawBlenderWeapon(ctx, h, isBlue, localAim, swing, crouchOff, bob, time, glowSprites);
  }

  // Archer Stealth Eye Glint when firing from Vô Hình!
  if (h.cls === 'archer' && inStealth && swing > 0.1 && glowSprites?.amber) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprites.amber, -6, -68 + crouchOff - bob, 32, 32);
    ctx.restore();
  }

  // Status Effect Overlays on Hero (Freeze ice crystal block, Stun spinning stars, Burn flames, Spawn Invuln Gold Aura)
  if (h.spawnPrepTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, -34, 30, 42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (h.freeze > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.2;
    roundRectPath(ctx, -22, -68, 44, 70, 8);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (h.stun > 0) {
    ctx.save();
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.2;
    const sy = -72 + crouchOff;
    ctx.beginPath(); ctx.ellipse(0, sy, 16, 5, 0, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const a = time * 8 + k * 2.09;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(Math.cos(a) * 16, sy + Math.sin(a) * 5, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (h.burn > 0 && glowSprites?.orange) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.65;
    ctx.drawImage(glowSprites.orange, -26, -62, 52, 52);
    ctx.restore();
  }
  if (h.soulCurseTimer > 0 && glowSprites?.violet) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -34, 24 + Math.sin(time * 12) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
