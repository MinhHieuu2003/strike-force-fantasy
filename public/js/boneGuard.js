// Joint positions are relative to the summon feet, before facing and scale.
// The two teams share ivory bone, leather and steel. Only armor and cloth vary.
const skulls = [
  [36, 3, 144, 151], [219, 3, 144, 151],
  [405, 25, 142, 131], [594, 25, 140, 131],
];
const bodies = [
  [33, 178, 147, 180], [217, 178, 150, 180],
  [406, 175, 142, 182], [590, 175, 145, 182],
];
const sword = [18, 400, 195, 79];
const bow = [231, 358, 59, 150];
const bone = [332, 414, 134, 48];
const boot = [507, 389, 102, 101];
const glove = [636, 394, 112, 78];
const tau = 2 * Math.PI;

function ease(t) {
  const u = Math.max(0, Math.min(t, 1));
  return u * u * (3 - 2 * u);
}

// Same launch point as the projectile in summons.js, in world units.
export const BOW_X = 34;
export const BOW_Y = 48;

export function drawBoneGuard(g, atlas, s, clip) {
  const archer = s.kind === 'skel_archer';
  const index = (archer ? 2 : 0) + (s.team === 'blue' ? 0 : 1);
  const t = s.animTime || 0;
  const frame = t * clip.fps;
  const walking = s.animState === 'walk';
  const air = s.animState === 'jump' || s.isCommandFlying;
  const attacking = s.animState === 'attack' && !s.dying;
  const fall = s.dying ? ease(frame / (clip.count * .76)) : 0;
  const recoil = s.animState === 'hit' ? Math.sin(Math.PI * Math.min(1, frame / clip.count)) : 0;
  const phase = tau * frame / clip.count;
  const gait = walking && !air ? Math.sin(phase) : 0;
  const bob = walking ? 2.4 * gait * gait : Math.sin(t * 4) * .85;
  // Windup, contact and follow-through use the combat clock, not display FPS.
  const hit = clip.impactIdx || 1;
  const windup = attacking ? ease(frame / (hit * .72)) : 0;
  const swing = attacking ? ease((frame / hit - .72) / .28) : 0;
  const recover = attacking ? ease((frame - hit - 1) / (clip.count - hit - 1)) : 0;
  const strike = swing - recover;
  const lift = windup - swing;
  const lean = (archer ? 0 : 7 * strike - 3 * lift) - recoil * 5;
  const hip = -25 + bob + fall * 20 + (air ? 3 : 0);
  const shoulder = hip - 15 + fall * 11;

  function part(rect, x, y, w, h) {
    g.drawImage(atlas, rect[0], rect[1], rect[2], rect[3], x, y, w, h);
  }
  function joint(x1, y1, x2, y2, width) {
    g.save();
    g.translate(x1, y1);
    g.rotate(Math.atan2(y2 - y1, x2 - x1));
    part(bone, -2, -width / 2, Math.hypot(x2 - x1, y2 - y1) + 4, width);
    g.restore();
  }
  function leg(side) {
    const step = walking && !air ? Math.max(0, side * Math.cos(phase)) : 0;
    const footX = side * (walking && !air ? 2 + 12 * gait : 8 + 11 * fall) - (air ? 6 : 0);
    const footY = -5 - step * 6 - (air ? 6 + side * 3 : 0);
    const kneeX = (footX + side * 4) / 2 + 3 + step * 5 + (air ? 6 : 0);
    const kneeY = (footY + hip) / 2 - step * 3;
    joint(side * 4, hip, kneeX, kneeY, 6.6);
    joint(kneeX, kneeY, footX, footY, 5.8);
    part(boot, footX - 3, footY - 4, 10, 9);
  }
  function arm(side, x, y, bend) {
    const start = lean + side * 6;
    const elbowX = (start + x) / 2 + bend;
    const elbowY = (shoulder + y) / 2 + (fall ? 0 : Math.min(6, Math.abs(bend)));
    joint(start, shoulder, elbowX, elbowY, 5.4);
    joint(elbowX, elbowY, x, y, 4.8);
    part(glove, x - 4, y - 3, 8, 6);
  }

  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  leg(-1);
  leg(1);
  const draw = windup - recover;
  const release = attacking ? ease((frame - hit) / 1.6) : 0;
  const pull = windup - release;
  const bowX = 16 + 8 * draw + fall * 12;
  const bowY = (shoulder + 9 - fall * 5) * (1 - draw) - BOW_Y / (s.scale || 1) * draw;
  const stringX = bowX - 10 - 15 * pull;
  if (archer) arm(1, bowX, bowY, -3);
  else arm(1, 13 + 4 * gait + 5 * lift, shoulder + 12 - 8 * lift, 3);

  joint(lean, shoulder, lean - fall * 13, shoulder - 9 + fall * 9, 6);
  g.save();
  g.translate(lean * .55, shoulder + 8);
  g.rotate(lean * .035 - fall * 1.45);
  part(bodies[index], archer ? -14 : -12, -14, 23, 28);
  g.restore();
  g.save();
  g.translate(lean - 20 * fall, shoulder - 14 + fall * 12);
  g.rotate(lean * .04 - fall * 2.3);
  part(skulls[index], -11, -12, 23, 24);
  g.restore();

  if (archer) {
    const bowHeight = 38 - 4 * pull;
    g.save();
    g.translate(bowX, bowY);
    g.rotate(fall * 1.56);
    g.translate(-bowX, -bowY);
    g.beginPath();
    g.moveTo(bowX - 10, bowY - bowHeight / 2 + 2);
    g.lineTo(stringX, bowY);
    g.lineTo(bowX - 10, bowY + bowHeight / 2 - 2);
    g.lineWidth = .9;
    g.strokeStyle = '#ecd9ac';
    g.stroke();
    part(bow, bowX - 12, bowY - bowHeight / 2, 15, bowHeight);
    if (attacking && frame < hit) {
      const tip = BOW_X / (s.scale || 1);
      g.beginPath();
      g.moveTo(stringX, bowY);
      g.lineTo(tip, bowY);
      g.stroke();
      g.fillStyle = '#d5e7ee';
      g.beginPath();
      g.moveTo(tip, bowY); g.lineTo(tip - 5, bowY - 2); g.lineTo(tip - 5, bowY + 2);
      g.fill();
    }
    g.restore();
    arm(-1, stringX - 7 * (1 - draw), bowY + 8 * (1 - draw) - 8 * fall, -7);
  } else {
    const x = 5 - gait * 5 - 10 * lift + 15 * strike + 10 * fall;
    const y = shoulder + 14 - 28 * lift - 6 * strike - 12 * fall;
    const angle = -.73 - 1.52 * lift + .76 * strike + .65 * fall;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    part(sword, -6, -7, 37, 14);
    g.restore();
    arm(-1, x, y, -6);
  }
  g.restore();
}
