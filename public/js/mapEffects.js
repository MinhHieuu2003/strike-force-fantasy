import { ART_SCALE as K } from './maps.js';
import { WATER, HEARTH } from './mapSources.js';
import { FLIGHT, FIRE_TIME, FIRE_RADIUS, meteorAt } from './mapHazards.js';
import { getVfx } from './assets2d.js';

const TAU = Math.PI * 2;
function oval(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.beginPath(); g.ellipse(x, y, w, h, 0, 0, TAU); g.fill();
}

// Draw in art coordinates. Advect highlights down the falls, then throw
// droplets out from the foot and let them fall back into the foam.
function cascade(g, x, y, h, w, time) {
  g.save();
  g.translate(x, y);
  const flow = g.createLinearGradient(-w/2, 0, w/2, 0);
  flow.addColorStop(0,'#a9fcff'); flow.addColorStop(.16,'#26bccc');
  flow.addColorStop(.56,'#057b94'); flow.addColorStop(.86,'#2bced2'); flow.addColorStop(1,'#cfffff');
  g.fillStyle = flow;
  g.globalAlpha = .53;
  g.beginPath();
  for (let i=0;i<=36;i++) {
    const side=i<=18?1:-1, t=1-Math.abs(i-18)/18;
    const edge=w*(.47-.09*Math.sin(t*Math.PI))+.38*Math.sin(t*24-time*9+side);
    g.lineTo(side*edge+.32*Math.sin(t*18-time*11),-h*(1-t));
  }
  g.closePath(); g.fill();
  g.lineCap = 'round';
  for (let i=0;i<19;i++) {
    const t=(time*(1.25+i%3*.22)+i*.618)%1;
    const px=(i*7%19/18-.5)*w, py=h*(t*t-1);
    g.globalAlpha = Math.sin(t*Math.PI)*.69;
    g.strokeStyle = i%3 ? '#bdffff' : '#fffde8';
    g.lineWidth = .28 + .12*(i%4);
    g.beginPath(); g.moveTo(px,py);
    g.lineTo(px+.55*Math.sin(t*6+i), Math.min(0,py+2+11*t)); g.stroke();
  }
  g.globalAlpha = .88;
  oval(g,0,0,w*1.38,1.7,'#1aaeb7');
  for(let i=0;i<16;i++) {
    const t=(time*1.8+i*.36)%1;
    const dx=(i%2?-1:1)*(w*.29+t*(3+i%6));
    oval(g,dx,-(3+i%5)*4*t*(1-t),.47,.68,'#d4ffff');
    oval(g,(i/15-.5)*w*2.2,-.6+.55*Math.sin(time*12+i),1.6,.7+.41*Math.cos(i+time*8),'#e1ffff');
  }
  g.restore();
}

// Follow the painted waterline around the two rock clusters on the east bank.
function drawEastStream(g, time) {
  g.save();
  g.beginPath();
  g.moveTo(872,351);
  g.lineTo(892,351);
  g.quadraticCurveTo(909,353,933,349.6);
  g.lineTo(934,346);
  g.lineTo(1001,346);
  g.quadraticCurveTo(1003,352,1037,350);
  g.lineTo(1038,348.7);
  g.lineTo(1068,349);
  g.lineTo(1072,350.5);
  g.lineTo(1086,350.5);
  g.lineTo(1086,362);
  g.lineTo(872,362);
  g.closePath();
  g.clip();
  g.lineCap='round';
  // Short ribbons of reflected light travel left with the surface current.
  for (let i=0;i<56;i++) {
    const t=(i*.618+time*(.13+.02*(i%5)))%1;
    const x=1086-214*t;
    const y=347+(i*7%17)*.86+.55*Math.sin(i+time*4);
    const len=3+i%9;
    g.globalAlpha=Math.min(1,t*10,(1-t)*10)*(.43+.24*Math.sin(i+time*3));
    g.strokeStyle=i%4===0?'#075457':i%3?'#42d5d6':'#cbfffa';
    g.lineWidth=i%3===0?.55:1.05;
    g.beginPath();
    g.moveTo(x+len,y);
    g.quadraticCurveTo(x,y-1.5*Math.cos(time*4+i),x-len,y+.35);
    g.stroke();
  }
  // Expanding foam trails curl around the submerged base of each rock.
  for (const [cx,cy,rx] of [[911,349,22],[1020,348,18],[1065,347,17]]) {
    for (let i=0;i<3;i++) {
      const t=(time*.83+i/3+cx*.09)%1;
      g.globalAlpha=.84*Math.sin(t*Math.PI);
      g.strokeStyle=i===1?'#70eeed':'#dcffff';
      g.lineWidth=.85-.42*t;
      g.beginPath();
      g.ellipse(cx-5*t,cy,rx+9*t,1.4+4.7*t,0,.13+t*.7,Math.PI-.15);
      g.stroke();
    }
  }
  g.restore();
}

export function drawWater(g, view, time) {
  g.save();
  g.scale(K,K);
  if (view._vMinX < 250*K) {
    cascade(g,WATER[0][0],WATER[0][1],56,8,time);
    cascade(g,WATER[1][0],WATER[1][1],71,11,time+.51);
    // Water in the painted mill race and spray spilling onto the wheel.
    for(let i=0;i<13;i++) {
      const t=(time*1.45+i*.38)%1;
      oval(g,22+34*t,153+.6*Math.sin(i+time*9),1.8,.45,'#cdffff');
      oval(g,47+5*Math.sin(i*14)+t*3,154+7*t*t,.55,.76,'#a7fffa');
    }
  }
  if (view._vMaxY > 345*K) {
    if (view._vMaxX > 872*K) drawEastStream(g,time);
    if (view._vMinX < 220*K) {
      for(let i=0;i<58;i++) {
        const t=(time*(.12+i%3*.035)+i*.617)%1;
        const x=t*214, y=350+(i%9)*1.24+.5*Math.sin(time*4+i);
        g.globalAlpha = .64*Math.sin(t*Math.PI);
        oval(g,x,y,2+i%9,.23+(i%3)*.11,i%4?'#a0faf1':'#025c70');
      }
    }
  }
  g.restore();
}

// Separate ember, orange envelope and hot core for each tongue of flame.
function fire(g,x,y,width,height,time,glow) {
  g.save();
  g.translate(x,y);
  const pulse=time*8.7+x;
  g.globalCompositeOperation='lighter';
  g.globalAlpha=.38+.08*Math.sin(pulse);
  g.drawImage(glow,-width,-height*1.55,width*2,height*2.45);
  g.globalAlpha=1;
  g.globalCompositeOperation='source-over';
  // Overlapping tongues share a hot base. Curl the tip independently
  // of the broader root so that adjacent flames break apart as they rise.
  const count=Math.max(3,Math.round(width/16));
  const step=width/count;
  for(const [scale,color] of [[1,'#ce360cca'],[.89,'#ff7509'],[.68,'#ffb512'],[.39,'#fff179'],[.15,'#fffbd6']]) {
    const span=width*(.39+.095*scale);
    oval(g,0,-height*scale*.093,span,height*scale*.162,color);
    for(let i=0;i<count;i++) {
      const u=(i+.5)/count-.5, a=pulse*.71+i*2.57;
      const px=span*2*u;
      const h=height*(1-1.1*Math.abs(u))*(.88+.26*Math.sin(a)+.14*Math.cos(a*.67+i))*scale;
      const w=step*(.54+.23*scale+.12*Math.cos(a));
      const dx=step*(.53*Math.cos(a)+.37*Math.sin(a*.55))*scale;
      const bend=step*(.57+.48*Math.sin(a*.81))*(i%2===0?1:-1)*scale;
      g.save();
      g.translate(px,-height*scale*.075);
      g.beginPath();
      g.moveTo(-w*.9,0);
      g.bezierCurveTo(-w*1.4,-h*.47,-w*.23-bend,-h*.38,dx*.62-w*.26,-h*.61);
      g.quadraticCurveTo(dx+bend-w*.07,-h*.78,dx,-h);
      g.bezierCurveTo(dx+bend+w*.29,-h*.78,dx*.51+w*.09,-h*.59,w*.76,-h*.41);
      g.quadraticCurveTo(w*1.28,-h*.18,w*.82,0);
      g.quadraticCurveTo(0,height*scale*.19,-w*.9,0);
      g.fillStyle=color; g.fill();
      g.restore();
    }
  }
  for(let i=0;i<9;i++) {
    const t=(time*(.85+i%3*.3)+.32*i)%1;
    g.globalAlpha=1-t;
    oval(g, Math.sin(i*13)*width*.36+7*Math.sin(t*5+i), -height*(.5+t),1.25,2.5,'#ffe885');
  }
  g.restore();
}

export function drawForge(g, view, map, time, eruption) {
  const [x,y]=HEARTH;
  if(view.isInView(x*K,y*K,170)) fire(g,x*K,y*K+5,30*K,24*K,time,view.glows.orange);
  for(const l of map.lights) {
    if(view.isInView(l.x,l.y,150)) fire(g,l.x,l.y,49,85,time,view.glows.amber);
  }
  if(!eruption) return;
  const age=time-eruption.start-FLIGHT;
  g.save();
  if(age<0) {
    const p=meteorAt(eruption,time);
    g.translate(p.x,p.y);
    g.rotate(p.angle);
    g.globalCompositeOperation='lighter';
    g.drawImage(view.glows.orange,-64,-64,128,128);
    const img=getVfx('fire_meteor_ult');
    if(img) {
      const w=145, h=w*img.height/img.width;
      g.globalCompositeOperation='source-over';
      g.drawImage(img,-w*.7829,-h/2,w,h);
    } else oval(g,0,0,19,19,'#ffce52');
  } else if (age<FIRE_TIME) {
    g.translate(eruption.x,eruption.y);
    oval(g,0,-1,FIRE_RADIUS,5,'#b8330deb');
    fire(g,0,0,2*FIRE_RADIUS-10,41,time,view.glows.orange);
  }
  g.restore();
}

// Bolt geometry is seeded by the host so forks stay put during the flash.
export function drawSkyStrike(g, view, strike) {
  const {x, cloudY, endY, groupId, struck, flashLife, delay} = strike;
  const fade=struck ? Math.min(1,flashLife*5) : Math.min(1,(.95-delay)*4);
  if (fade<=0 || x<view._vMinX-310 || x>view._vMaxX+310) return;
  const noise=i=>{ const n=Math.sin(i*18.77+groupId)*48732; return n-Math.floor(n); };
  const drift=(noise(1)-.5)*168;
  const height=endY-cloudY;
  const flash=struck ? Math.min(1, .34+flashLife+Math.abs(Math.cos(flashLife*21))*.37) : 0;
  g.save();
  g.translate(x+drift,cloudY);
  // Soft-edged cumulus with warm backlight and a cool, charged underside.
  g.globalAlpha=fade;
  const width=strike.cloudW;
  g.scale(width/242,width/242);
  const lobes=[[-87,-15,45,28],[77,-18,48,32],[37,-36,51,41],
    [-25,-39,59,54],[-59,-21,55,38],[8,-18,65,45],[70,-7,38,20]];
  for(const [cx,cy,rx,ry] of lobes) {
    g.save(); g.translate(cx,cy+noise(cx)*8); g.scale(rx,ry);
    const grad=g.createRadialGradient(-.13,-.16,.1,0,0,1.12);
    grad.addColorStop(0,'#777fa5');
    grad.addColorStop(.56,'#727592f2');
    grad.addColorStop(1,'#65698500');
    oval(g,0,0,1.12,1.12,grad);
    const light=g.createRadialGradient(-.21,-.51,0,-.14,-.34,.83);
    light.addColorStop(0,'#ffe5b9cc');
    light.addColorStop(.45,'#e0c5b4b3');
    light.addColorStop(.82,'#a398a552');
    light.addColorStop(1,'#928bad00');
    oval(g,-.14,-.34,.84,.84,light);
    g.restore();
  }
  g.scale(242/width,242/width);
  g.globalCompositeOperation='lighter';
  g.globalAlpha=fade*(struck ? flash : .3+.28*(1-delay));
  g.drawImage(view.glows.violet,-105,-70,210,125);
  if (struck) {
    const trunk=new Path2D(), forks=new Path2D();
    const count=Math.max(12,Math.round(height/15));
    trunk.moveTo(0,0);
    for (let i=1;i<=count;i++) {
      const t=i/count;
      const px=-drift*t+Math.sin(t*Math.PI)*(Math.sin(12*t)*35+(noise(30+i)-.5)*39);
      const py=height*t;
      trunk.lineTo(px,py);
      if(i%5===2 && t<.82) {
        const dir=noise(100+i)>.5?1:-1;
        forks.moveTo(px,py);
        for(let j=1;j<=7;j++) {
          forks.lineTo(px+dir*(j*10+noise(130+i+j)*15),py+j*8+noise(260+i+j)*24);
        }
      }
    }
    g.lineCap='round'; g.lineJoin='round';
    g.globalCompositeOperation='source-over';
    g.shadowColor='#7f88ff'; g.shadowBlur=16;
    for(const [w,color,alpha] of [[14,'#7584ff',.23],[6,'#aaaaff',.78],[2.8,'#f9ffff',1]]) {
      g.globalAlpha=fade*flash*alpha;
      g.strokeStyle=color;
      g.lineWidth=w; g.stroke(trunk);
      g.lineWidth=w*.34; g.stroke(forks);
    }
    g.shadowBlur=0;
    g.globalCompositeOperation='lighter';
    g.drawImage(view.glows.cyan,-drift-69,height-16,138,32);
    oval(g,-drift,height,23,2,'#e1edff');
  }
  g.restore();
}
