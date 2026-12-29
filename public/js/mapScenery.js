import { academyStone, PORTAL, STONE_PERIOD, SPIKE_PERIOD, SPIKE_UP } from './mapTraps.js';

// Bake the softly shaded billows once, outside the render loop.
function smokePuff(snow) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const g = canvas.getContext('2d');
  const color = snow ? '#c3ddf2' : '#563b32';
  const gradient = g.createRadialGradient(48, 48, 14, 48, 48, 48);
  gradient.addColorStop(0, color);
  gradient.addColorStop(.62, color + 'db');
  gradient.addColorStop(1, color + '00');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 96, 96);
  g.fillStyle = snow ? '#f2fbff55' : '#cf96733d';
  g.beginPath();
  g.ellipse(53, 35, 26, 17, .25, 0, 2 * Math.PI);
  g.fill();
  return canvas;
}

const smokeSprites = {};
export function drawChimneySmoke(g, rim, time, snow) {
  const puff = smokeSprites[snow] ??= smokePuff(snow);
  g.save();
  g.translate(rim.x, rim.y);
  g.scale(snow ? 0.76 : -1, snow ? 0.76 : 1);
  g.beginPath();
  g.rect(-210, -340, 420, 342);
  g.clip();
  for (let i = 0; i < 22; i++) {
    const age = (time / 3.25 + i / 22) % 1;
    const wave = Math.sin(age * 10 - time * 1.52);
    const x = age * (77 + wave * 51 + 15 * Math.sin(age * 19));
    const y = -age * 258;
    const r = 18 + age * (55 + 16 * Math.sin(i * 2.1));
    g.globalAlpha = (snow ? .7 : .84) * Math.min(1, age * 35) * (1 - age * age);
    g.drawImage(puff, x - r, y - r * .84, r * 2, r * 1.68);
  }
  g.restore();
}

// A grounded discharge is scenery. Damaging storm strikes still use combat.js.
// Derive timing and forks from the shared match clock without consuming gameplay RNG.
export function drawRodStrike(g, rod, time, glow) {
  const cycle = Math.floor(time / 6);
  const noise = i => {
    const v = Math.sin((cycle + 1) * 92.17 + i * 15.73) * 43758.5453;
    return v - Math.floor(v);
  };
  const age = time - cycle * 6 - 1 - noise(0) * 4;
  if (age < -.38 || age > .75) return;
  const flash = age < 0 ? 0 : Math.max(0, 1 - age * 7, .82 - Math.abs(age - .19) * 4);
  g.save();
  g.translate(rod.x, rod.y);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = age < 0 ? (age + .38) * .9 : .7 * (1 - age / .75);
  const size = 65 + flash * 95;
  g.drawImage(glow, -size, -size, size * 2, size * 2);
  if (flash > 0) {
    const drift = (noise(1) - .5) * 430;
    g.lineJoin = g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 0);
    for (let i = 1; i <= 36; i++) {
      const x = drift * i / 36 + Math.sin(i * .55) * 21 + (noise(i + 1) - .5) * 52;
      const y = -i * 21;
      g.lineTo(x, y);
      if (i % 9 === 5) {
        const dx = (noise(50 + i) > .5 ? 1 : -1) * 42;
        g.lineTo(x + dx, y + 14);
        g.lineTo(x + dx * 1.4, y + 45);
        g.lineTo(x + dx * 2, y + 56);
        g.moveTo(x, y);
      }
    }
    for (const [width, alpha, color] of [[30,.09,'#ff9438'],[13,.28,'#ffbd54'],[4,1,'#fff6ce']]) {
      g.lineWidth = width;
      g.globalAlpha = flash * alpha;
      g.strokeStyle = color;
      g.stroke();
    }
  }
  g.restore();
}

export function drawMapTraps(g, map, time) {
  if (map.id !== 'liurnia' && !map.spikes.length) return;
  g.save();
  for (const p of map.spikes) {
    const phase = (time + p.phase) % SPIKE_PERIOD;
    const y = p.y + p.h;
    g.fillStyle = '#47291a';
    g.fillRect(p.x, y, p.w, 10);
    const raised = phase >= SPIKE_UP;
    const warn = phase >= SPIKE_UP - 1;
    g.fillStyle = warn ? '#ff7730' : '#d1a153';
    g.fillRect(p.x, y, p.w, 3);
    if (warn && !raised) {
      g.font = 'bold 28px sans-serif';
      g.textAlign = 'center';
      g.strokeStyle = '#451e0b';
      g.lineWidth = 5;
      g.strokeText('!', p.x + p.w / 2, y - 16);
      g.fillText('!', p.x + p.w / 2, y - 16);
    }
    for (let i = 0; i < 5; i++) {
      const x = p.x + i * p.w / 5;
      g.beginPath();
      g.moveTo(x, y + 5); g.lineTo(x + 8, raised ? p.y : y - 3); g.lineTo(x + 15, y + 5);
      g.fillStyle = raised ? '#ffd178' : '#b87c3f';
      g.fill(); g.strokeStyle = '#632712'; g.lineWidth = 2; g.stroke();
    }
  }
  if (map.id === 'liurnia') {
    const t = time % STONE_PERIOD;
    if (t < 1.85) {
      g.save();
      g.translate(PORTAL.x, PORTAL.y);
      g.rotate(t * 1.5);
      g.globalAlpha = Math.min(1, 0.1 + 3 * t, (1.85 - t) * 2);
      g.shadowColor = '#009cff'; g.shadowBlur = 14;
      g.strokeStyle = '#9dfbff'; g.lineWidth = 3;
      g.fillStyle = '#096eb477';
      for (const r of [51, 42]) {
        g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      for (let i = 0; i < 12; i++) {
        g.rotate(Math.PI / 6);
        g.beginPath(); g.moveTo(43, 0); g.lineTo(50, 0);
        if (i % 2 === 0) { g.moveTo(38, 0); g.lineTo(-19, 33); }
        g.stroke();
      }
      g.restore();
    }
    const ball = academyStone(map, time);
    if (ball) {
      g.translate(ball.x, ball.y);
      const r = ball.r;
      const stone = g.createRadialGradient(-14, -17, 3, 0, 0, r);
      stone.addColorStop(0, '#e3ecf4'); stone.addColorStop(.6, '#697d96'); stone.addColorStop(1, '#213551');
      g.strokeStyle = '#101c33'; g.lineWidth = 4;
      g.beginPath(); g.arc(0, 0, r, 0, 2*Math.PI);
      g.fillStyle = stone; g.fill(); g.stroke();
      g.rotate(ball.spin);
      for (let i = 0; i < 6; i++) {
        g.rotate(Math.PI/3);
        g.beginPath(); g.moveTo(r-1, 0); g.lineTo(22, 5); g.lineTo(15, 17);
        g.strokeStyle = '#273750'; g.lineWidth = 3; g.stroke();
      }
      g.rotate(Math.PI/4);
      g.fillStyle = '#78efff'; g.fillRect(-9,-9,18,18); g.strokeRect(-9,-9,18,18);
    }
  }
  g.restore();
}

// Small world-space sprites are baked once.
function sprite(x, y, w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  g.translate(-x, -y);
  g.lineJoin = 'round';
  paint(g);
  return { x, y, canvas };
}

// Continue the painted rails across the stone planter to the climbable base.
function ladderFoot({ x, w, paintedBottom, botY }) {
  const left = x - w / 2;
  return sprite(left - 8, paintedBottom - 4, w + 16, botY - paintedBottom + 8, g => {
    g.fillStyle = '#854a1d';
    g.strokeStyle = '#301807';
    g.lineWidth = 3;
    for (let y = paintedBottom + 4; y < botY - 8; y += 29) {
      g.fillRect(left, y, w, 7);
      g.strokeRect(left, y, w, 7);
      g.fillStyle = '#d7a056';
      g.fillRect(left, y + 1, w, 2);
      g.fillStyle = '#854a1d';
    }
    for (const rail of [left, left + w]) {
      const height = botY - paintedBottom;
      g.fillStyle = '#845027';
      g.fillRect(rail - 5, paintedBottom, 10, height);
      g.beginPath();
      g.moveTo(rail - 5, paintedBottom);
      g.lineTo(rail - 5, botY); g.lineTo(rail + 5, botY); g.lineTo(rail + 5, paintedBottom);
      g.stroke();
      g.fillStyle = '#dca458';
      g.fillRect(rail - 3, paintedBottom, 2, height - 2);
    }
  });
}

export function bakeMapScenery(map) {
  const parts = [];
  for (const ladder of map.ladders) {
    if (map.id === "village") parts.push(ladderFoot({ ...ladder, paintedBottom: ladder.topY }));
    else if (ladder.paintedBottom < ladder.botY) parts.push(ladderFoot(ladder));
  }
  return parts;
}
