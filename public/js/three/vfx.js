// v7 Pooled 3D Combat VFX System (ZERO per-frame allocation!)
// - Blazing Fireball & Meteor meshes with animated flaming tails & ember shells
// - Faceted spinning crystalline Ice Crystal Orb projectiles (NOT arrows!)
// - Classic radiant golden Capsule Holy Beam for Cleric Tia Sáng
// - Larger & wider Crimson-Gold Piercing Energy Arrows for Archer R (Xạ Tiễn)
// - Radiant Hurled War Spear mesh for Vanguard Spear R
// - 3D Fluffy Storm Clouds overhead for Blizzard (snow falling from clouds!) & Thunderstorm (dark crackling thunder clouds!)
// - Thick 3D Glowing Jagged Lightning Cylinder Beams (inner pure-white core + outer additive cyan/violet sheath — beats 1px WebGL line limit!)

import * as THREE from 'three';
import { GROUND_Y, METER_SCALE } from '../constants.js';
import { state } from '../state.js';
import { disposeObject3D } from './textures.js';

const MAX_PARTICLES = 560;
const MAX_PROJ_POOL = 88;
const MAX_RING_POOL = 28;
const MAX_BLIZ_FLAKES = 140;
const MAX_BOLT_SEGS = 128; // Thick 3D dual-layer lightning cylinder segments!

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();

// Helper: Build reusable 3D Fluffy Storm Cloud Group (Blizzard icy-blue or Thunder dark-violet)
function createStormCloudCluster(baseColor, topColor, glowColor, widthM = 15) {
  const g = new THREE.Group();
  const botMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.92, transparent: true, opacity: 0.92 });
  const topMat = new THREE.MeshStandardMaterial({ color: topColor, emissive: glowColor, emissiveIntensity: 0.35, roughness: 0.85, transparent: true, opacity: 0.94 });
  const puffGeo = new THREE.DodecahedronGeometry(1.0, 1);

  const count = 9;
  for (let i = 0; i < count; i++) {
    const frac = (i / (count - 1)) - 0.5;
    const x = frac * widthM;
    const dome = new THREE.Mesh(puffGeo, i % 2 === 0 ? topMat : botMat);
    const sx = 2.0 + (1 - Math.abs(frac) * 1.4) * 1.6;
    const sy = 1.05 + (1 - Math.abs(frac) * 1.3) * 0.75;
    dome.scale.set(sx, sy, 1.85);
    dome.position.set(x, (i % 2 === 0 ? 0.35 : -0.18), (i % 3 - 1) * 0.65);
    g.add(dome);
  }
  return { group: g, topMat, botMat };
}

// Helper: Build rich multi-part pooled Projectile Visual Node with switchable sub-models!
function createProjectileSlot(sharedGeos) {
  const root = new THREE.Group();

  // 1. BLAZING FIREBALL / METEOR (Core + Pulsing Fire Aura + Long Flaming Tail Cone!)
  const fireG = new THREE.Group();
  const fCore = new THREE.Mesh(sharedGeos.sphereSmall, new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
  const fShell = new THREE.Mesh(sharedGeos.dodec, new THREE.MeshBasicMaterial({
    color: 0xf97316, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fShell.scale.setScalar(1.38);
  const fTailInner = new THREE.Mesh(sharedGeos.flameCone, new THREE.MeshBasicMaterial({
    color: 0xfde047, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fTailInner.position.x = -0.58;
  fTailInner.scale.set(0.95, 0.72, 0.72);
  const fTailOuter = new THREE.Mesh(sharedGeos.flameCone, new THREE.MeshBasicMaterial({
    color: 0xea580c, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fTailOuter.position.x = -0.92;
  fTailOuter.scale.set(1.55, 1.15, 1.15);
  fireG.add(fCore, fShell, fTailInner, fTailOuter);
  fireG.visible = false;
  root.add(fireG);

  // 2. FACETED ICE CRYSTAL ORB (NOT an arrow! Spinning crystal diamond + frost halo!)
  const iceG = new THREE.Group();
  const iCore = new THREE.Mesh(sharedGeos.icosa, new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  const iShell = new THREE.Mesh(sharedGeos.octa, new THREE.MeshBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  iShell.scale.set(1.45, 1.45, 1.45);
  const iHalo = new THREE.Mesh(sharedGeos.frostRing, new THREE.MeshBasicMaterial({
    color: 0x7dd3fc, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  const iTail = new THREE.Mesh(sharedGeos.flameCone, new THREE.MeshBasicMaterial({
    color: 0x7dd3fc, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  iTail.position.x = -0.45;
  iTail.scale.set(0.75, 0.55, 0.55);
  iceG.add(iCore, iShell, iHalo, iTail);
  iceG.visible = false;
  root.add(iceG);

  // 3. CLERIC CLASSIC GOLDEN HOLY BEAM (Radiant white-gold glowing capsule!)
  const holyG = new THREE.Group();
  const hCore = new THREE.Mesh(sharedGeos.capsuleBeam, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const hAura = new THREE.Mesh(sharedGeos.capsuleBeam, new THREE.MeshBasicMaterial({
    color: 0xfde047, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  hAura.scale.set(1.35, 1.9, 1.9);
  holyG.add(hCore, hAura);
  holyG.visible = false;
  root.add(holyG);

  // 4. STANDARD ARROW / CROSSBOW BOLT
  const arrowG = new THREE.Group();
  const aShaftMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const aShaft = new THREE.Mesh(sharedGeos.arrowShaft, aShaftMat);
  const aHead = new THREE.Mesh(sharedGeos.arrowTip, aShaftMat);
  aHead.position.x = 0.52;
  arrowG.add(aShaft, aHead);
  arrowG.visible = false;
  root.add(arrowG);

  // 5. ARCHER R (XẠ TIỄN) — LARGER & WIDER CRIMSON-GOLD ENERGY ARROW!
  const markArrowG = new THREE.Group();
  const mCore = new THREE.Mesh(sharedGeos.bigArrowShaft, new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const mAura = new THREE.Mesh(sharedGeos.bigArrowAura, new THREE.MeshBasicMaterial({
    color: 0xf43f5e, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  const mHead = new THREE.Mesh(sharedGeos.bigArrowHead, new THREE.MeshBasicMaterial({ color: 0xfb7185 }));
  mHead.position.x = 0.92;
  const mFin = new THREE.Mesh(sharedGeos.bigArrowFin, new THREE.MeshBasicMaterial({
    color: 0xf43f5e, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  mFin.position.x = -0.68;
  markArrowG.add(mCore, mAura, mHead, mFin);
  markArrowG.visible = false;
  root.add(markArrowG);

  // 6. VANGUARD HURLED WAR SPEAR (Glowing crimson-gold giant spear + trailing flame!)
  const spearG = new THREE.Group();
  const spShaft = new THREE.Mesh(sharedGeos.spearShaft, new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  const spHead = new THREE.Mesh(sharedGeos.spearHead, new THREE.MeshBasicMaterial({ color: 0xfb7185 }));
  spHead.position.x = 1.15;
  const spAura = new THREE.Mesh(sharedGeos.flameCone, new THREE.MeshBasicMaterial({
    color: 0xf43f5e, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  spAura.position.x = -0.85;
  spAura.scale.set(2.2, 1.0, 1.0);
  spearG.add(spShaft, spHead, spAura);
  spearG.visible = false;
  root.add(spearG);

  // 7. GENERIC GLOWING ORB (Cleric Heal/Poison Orb)
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
  const orbMesh = new THREE.Mesh(sharedGeos.sphereSmall, orbMat);
  orbMesh.visible = false;
  root.add(orbMesh);

  root.visible = false;
  return {
    root, fireG, fShell, fTailOuter,
    iceG, iShell, iHalo,
    holyG,
    arrowG, aShaftMat,
    markArrowG,
    spearG,
    orbMesh, orbMat,
  };
}

export class Vfx3DManager {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);

    // Shared Geometries (Allocated Once!)
    const flameCone = new THREE.ConeGeometry(0.32, 1.15, 8);
    flameCone.rotateZ(Math.PI * 0.5); // Tip points toward -X (trailing tail!)
    const capsuleBeam = new THREE.CapsuleGeometry(0.11, 0.72, 6, 8);
    capsuleBeam.rotateZ(Math.PI * 0.5);
    const arrowShaft = new THREE.CylinderGeometry(0.035, 0.04, 0.92, 6);
    arrowShaft.rotateZ(-Math.PI * 0.5);
    const arrowTip = new THREE.ConeGeometry(0.09, 0.24, 5);
    arrowTip.rotateZ(-Math.PI * 0.5);
    const bigArrowShaft = new THREE.CylinderGeometry(0.068, 0.068, 1.68, 7);
    bigArrowShaft.rotateZ(-Math.PI * 0.5);
    const bigArrowAura = new THREE.CylinderGeometry(0.15, 0.17, 1.82, 8);
    bigArrowAura.rotateZ(-Math.PI * 0.5);
    const bigArrowHead = new THREE.ConeGeometry(0.24, 0.56, 5);
    bigArrowHead.rotateZ(-Math.PI * 0.5);
    const bigArrowFin = new THREE.PlaneGeometry(0.54, 0.42);
    const spearShaft = new THREE.CylinderGeometry(0.065, 0.075, 2.25, 7);
    spearShaft.rotateZ(-Math.PI * 0.5);
    const spearHead = new THREE.ConeGeometry(0.24, 0.74, 4);
    spearHead.rotateZ(-Math.PI * 0.5);

    this.sharedGeos = {
      sphereSmall: new THREE.SphereGeometry(0.24, 10, 8),
      dodec: new THREE.DodecahedronGeometry(0.26, 0),
      icosa: new THREE.IcosahedronGeometry(0.22, 0),
      octa: new THREE.OctahedronGeometry(0.26, 0),
      frostRing: new THREE.TorusGeometry(0.34, 0.032, 6, 14),
      flameCone, capsuleBeam, arrowShaft, arrowTip,
      bigArrowShaft, bigArrowAura, bigArrowHead, bigArrowFin,
      spearShaft, spearHead,
    };

    // 1. 560-Slot InstancedMesh Particle Pool
    const pGeo = new THREE.OctahedronGeometry(0.16, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.92,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleInst.frustumCulled = false;
    this.root.add(this.particleInst);

    // 2. Pooled Multi-Type 3D Projectiles
    this.projPool = [];
    for (let i = 0; i < MAX_PROJ_POOL; i++) {
      const slot = createProjectileSlot(this.sharedGeos);
      this.root.add(slot.root);
      this.projPool.push(slot);
    }

    // 3. Pooled 3D Shockwave Rings
    this.ringPool = [];
    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 28);
    for (let i = 0; i < MAX_RING_POOL; i++) {
      const m = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff, transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        })
      );
      m.visible = false;
      this.root.add(m);
      this.ringPool.push(m);
    }

    // 4. Two 3D Glowing Emerald Health Pickups (NO text label!)
    this.pickupMeshes = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 1),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x34d399, emissiveIntensity: 1.95, roughness: 0.15 })
      );
      const cV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.48), new THREE.MeshBasicMaterial({ color: 0xecfdf5 }));
      const cH = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.48), new THREE.MeshBasicMaterial({ color: 0xecfdf5 }));
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.50, 0.68, 20),
        new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      g.add(orb, cV, cH, halo);
      g.visible = false;
      this.root.add(g);
      this.pickupMeshes.push(g);
    }

    // 5. Cleric Heal Circles Pool (up to 4)
    this.circlePool = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(1, 32),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      disc.rotation.x = -Math.PI * 0.5;
      const border = new THREE.Mesh(
        new THREE.RingGeometry(0.91, 1.0, 32),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      border.rotation.x = -Math.PI * 0.5;
      border.position.y = 0.03;
      g.add(disc, border);
      g.visible = false;
      this.root.add(g);
      this.circlePool.push(g);
    }

    // 6. Blizzard 3D Storm Clouds Overhead + Frost Veil + Dense 3D Falling Crystal Snowflakes!
    this.blizCloud = createStormCloudCluster(0x64748b, 0xcbe9ff, 0x38bdf8, 14.5);
    this.blizCloud.group.visible = false;
    this.root.add(this.blizCloud.group);

    this.blizVeil = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc, transparent: true, opacity: 0.22,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      })
    );
    this.blizVeil.visible = false;
    this.root.add(this.blizVeil);

    const flakeGeo = new THREE.OctahedronGeometry(0.16, 0);
    const flakeMat = new THREE.MeshBasicMaterial({
      color: 0xf0f9ff, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.blizFlakeInst = new THREE.InstancedMesh(flakeGeo, flakeMat, MAX_BLIZ_FLAKES);
    this.blizFlakeInst.frustumCulled = false;
    this.blizFlakeInst.visible = false;
    this.root.add(this.blizFlakeInst);

    // 7. Dark-Violet 3D Thunder Storm Cloud + Telegraph Strike Rings (up to 10)
    this.thunderCloud = createStormCloudCluster(0x1e1b4b, 0x4c1d95, 0xa855f7, 15.5);
    this.thunderCloud.group.visible = false;
    this.root.add(this.thunderCloud.group);

    this.thunderWarnPool = [];
    const warnGeo = new THREE.CylinderGeometry(0.45, 0.55, 24, 10, 1, true);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        warnGeo,
        new THREE.MeshBasicMaterial({
          color: 0xc084fc, transparent: true, opacity: 0.4,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        })
      );
      m.visible = false;
      this.root.add(m);
      this.thunderWarnPool.push(m);
    }

    // 8. Revive Golden Sky Pillars Pool (up to 4)
    this.revivePool = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 1.15, 32, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a, transparent: true, opacity: 0.65,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        })
      );
      m.visible = false;
      this.root.add(m);
      this.revivePool.push(m);
    }

    // 9. THICK 3D GLOWING JAGGED LIGHTNING BEAM POOL (Dual-Layer Cylinder Segments — NO 1px WebGL line!)
    const segGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false);
    this.boltCorePool = [];
    this.boltGlowPool = [];
    for (let i = 0; i < MAX_BOLT_SEGS; i++) {
      const core = new THREE.Mesh(segGeo, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.98, depthWrite: false,
      }));
      const glow = new THREE.Mesh(segGeo, new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.65,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      core.visible = false;
      glow.visible = false;
      this.root.add(core, glow);
      this.boltCorePool.push(core);
      this.boltGlowPool.push(glow);
    }
  }

  // Orient a single pooled dual-layer 3D lightning cylinder segment between (x1,y1) -> (x2,y2) in 2D physics coords!
  placeBoltSegment(segIdx, x1, y1, x2, y2, radiusM, glowColor, opacity) {
    if (segIdx >= MAX_BOLT_SEGS) return segIdx;
    _pA.set(x1 * METER_SCALE, (GROUND_Y - y1) * METER_SCALE, 0.55);
    _pB.set(x2 * METER_SCALE, (GROUND_Y - y2) * METER_SCALE, 0.55);
    _dir.subVectors(_pB, _pA);
    const len = _dir.length();
    if (len < 0.02) return segIdx;
    _mid.addVectors(_pA, _pB).multiplyScalar(0.5);
    _dir.divideScalar(len);
    _quat.setFromUnitVectors(_up, _dir);

    const core = this.boltCorePool[segIdx];
    const glow = this.boltGlowPool[segIdx];
    core.visible = true;
    glow.visible = true;

    core.position.copy(_mid);
    core.quaternion.copy(_quat);
    core.scale.set(radiusM * 0.48, len + radiusM * 0.4, radiusM * 0.48);
    core.material.opacity = opacity;

    glow.position.copy(_mid);
    glow.quaternion.copy(_quat);
    glow.scale.set(radiusM * 1.65, len + radiusM * 0.8, radiusM * 1.65);
    glow.material.color.set(glowColor);
    glow.material.opacity = opacity * 0.68;
    return segIdx + 1;
  }

  update(time) {
    // 1. Sync 560-Slot Pooled Particles
    const pts = state.particles;
    const pCount = Math.min(pts.length, MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (i < pCount) {
        const pt = pts[i];
        const a = Math.max(0.01, pt.life / pt.maxLife);
        _dummy.position.set(pt.x * METER_SCALE, (GROUND_Y - pt.y) * METER_SCALE, 0.35);
        _dummy.rotation.set(time * 5 + i, time * 4, 0);
        _dummy.scale.setScalar((pt.size / 3.6) * a);
        _dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, _dummy.matrix);
        _col.set(pt.color || '#ffffff');
        this.particleInst.setColorAt(i, _col);
      } else {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, _dummy.matrix);
      }
    }
    this.particleInst.instanceMatrix.needsUpdate = true;
    if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;

    // 2. Sync Multi-Type 3D Projectiles (Fireball w/ flame tail, Crystal Ice Orb, Golden Holy Beam, Bigger R Arrows, War Spear!)
    const projs = state.projectiles;
    for (let i = 0; i < MAX_PROJ_POOL; i++) {
      const slot = this.projPool[i];
      if (i < projs.length) {
        const p = projs[i];
        slot.root.visible = true;
        slot.root.position.set(p.x * METER_SCALE, (GROUND_Y - p.y) * METER_SCALE, 0.22);

        const ang = Math.atan2(-p.vy, p.vx);
        slot.fireG.visible = false;
        slot.iceG.visible = false;
        slot.holyG.visible = false;
        slot.arrowG.visible = false;
        slot.markArrowG.visible = false;
        slot.spearG.visible = false;
        slot.orbMesh.visible = false;

        if (p.kind === 'fireball' || p.kind === 'meteor') {
          slot.fireG.visible = true;
          slot.root.rotation.set(0, 0, ang);
          const sc = p.kind === 'meteor' ? 2.1 : 1.12;
          slot.root.scale.setScalar(sc);
          slot.fShell.rotation.set(time * 9 + i, time * 7, 0);
          slot.fTailOuter.scale.set(1.45 + Math.sin(time * 28 + i) * 0.28, 1.15, 1.15);
        } else if (p.kind === 'icebolt') {
          // Faceted spinning Ice Crystal Orb (NOT an arrow!)
          slot.iceG.visible = true;
          slot.root.rotation.set(0, 0, ang);
          slot.root.scale.setScalar(1.08);
          slot.iShell.rotation.set(time * 7 + i, time * 9, time * 5);
          slot.iHalo.rotation.set(time * 6, time * 8, 0);
        } else if (p.kind === 'holy_beam') {
          // Classic radiant golden capsule beam!
          slot.holyG.visible = true;
          slot.root.rotation.set(0, 0, ang);
          slot.root.scale.set(1.15, 1.0, 1.0);
        } else if (p.kind === 'mark_arrow') {
          // Archer R (Xạ Tiễn): Bigger & wider crimson-gold piercing arrow!
          slot.markArrowG.visible = true;
          slot.root.rotation.set(0, 0, ang);
          slot.root.scale.set(1.18, 1.25, 1.25);
        } else if (p.kind === 'spear_ult') {
          // Vanguard Hurled War Spear!
          slot.spearG.visible = true;
          slot.root.rotation.set(0, 0, ang);
          slot.root.scale.setScalar(1.15);
        } else if (p.kind === 'arrow' || p.kind === 'xbow_bolt') {
          slot.arrowG.visible = true;
          slot.root.rotation.set(0, 0, ang);
          slot.aShaftMat.color.set(p.color || '#fef08a');
          const sc = p.kind === 'xbow_bolt' ? 1.22 : 1.05;
          slot.root.scale.setScalar(sc);
        } else {
          slot.orbMesh.visible = true;
          slot.root.rotation.set(time * 5, time * 4, 0);
          slot.orbMat.color.set(p.color || '#c084fc');
          slot.root.scale.setScalar(p.r / 7.5);
        }
      } else {
        slot.root.visible = false;
      }
    }

    // 3. Sync 3D Shockwaves
    const sws = state.shockwaves;
    for (let i = 0; i < MAX_RING_POOL; i++) {
      const m = this.ringPool[i];
      if (i < sws.length) {
        const s = sws[i];
        m.visible = true;
        m.position.set(s.x * METER_SCALE, (GROUND_Y - s.y) * METER_SCALE, 0.30);
        m.scale.setScalar(Math.max(0.2, s.r * METER_SCALE));
        m.material.color.set(s.color || '#ffffff');
        m.material.opacity = Math.max(0, (s.life / s.maxLife) * 0.88);
      } else {
        m.visible = false;
      }
    }

    // 4. Sync 3D Health Pickups (+50 HP, NO text label!)
    for (let i = 0; i < this.pickupMeshes.length; i++) {
      const pk = state.healthPickups[i];
      const g = this.pickupMeshes[i];
      if (pk && pk.active) {
        g.visible = true;
        const bob = Math.sin(time * 4.4 + pk.x) * 0.18;
        g.position.set(pk.x * METER_SCALE, (GROUND_Y - pk.y) * METER_SCALE + bob, 0);
        g.rotation.y = time * 2.2;
      } else {
        g.visible = false;
      }
    }

    // 5. Sync Cleric Heal Circles
    for (let i = 0; i < this.circlePool.length; i++) {
      const g = this.circlePool[i];
      const c = state.healCircles[i];
      if (c) {
        g.visible = true;
        g.position.set(c.x * METER_SCALE, (GROUND_Y - c.y) * METER_SCALE + 0.05, 0);
        const rM = c.r * METER_SCALE;
        g.scale.set(rM, 1, rM * 0.55);
      } else {
        g.visible = false;
      }
    }

    // 6. Sync Blizzard Zones — 3D Icy Storm Clouds Overhead + Snow Falling from Clouds!
    if (state.blizzardZones.length > 0) {
      const bz = state.blizzardZones[0];
      const cloudY2D = bz.cloudY ?? 220;
      const cloudYM = (GROUND_Y - cloudY2D) * METER_SCALE;
      const spanM = bz.halfW * 2 * METER_SCALE;
      const fade = Math.min(1, bz.life * 1.4);

      this.blizCloud.group.visible = true;
      this.blizCloud.group.position.set(bz.x * METER_SCALE + Math.sin(time * 1.6) * 0.4, cloudYM, 0.7);
      this.blizCloud.group.scale.set(spanM / 14.5, 1.15, 1.0);
      this.blizCloud.topMat.opacity = 0.94 * fade;
      this.blizCloud.botMat.opacity = 0.90 * fade;

      const veilH = Math.max(4, cloudYM);
      this.blizVeil.visible = true;
      this.blizVeil.position.set(bz.x * METER_SCALE, veilH * 0.5, 0.5);
      this.blizVeil.scale.set(spanM, veilH, 1);
      this.blizVeil.material.opacity = 0.22 * fade;

      this.blizFlakeInst.visible = true;
      const flakes = bz.flakes || [];
      const fc = Math.min(flakes.length, MAX_BLIZ_FLAKES);
      for (let i = 0; i < MAX_BLIZ_FLAKES; i++) {
        if (i < fc) {
          const fl = flakes[i];
          // Clamp snow cleanly beneath the storm clouds so it falls logically OUT of the clouds!
          const fy2d = Math.max(cloudY2D + 12, fl.y);
          _dummy.position.set((bz.x + fl.ox) * METER_SCALE, (GROUND_Y - fy2d) * METER_SCALE, (i % 5 - 2) * 0.55);
          _dummy.rotation.set(fl.rot + time * 3, fl.rot * 0.8, time * 2);
          _dummy.scale.setScalar((fl.sz / 3.4) * fade);
          _dummy.updateMatrix();
          this.blizFlakeInst.setMatrixAt(i, _dummy.matrix);
        } else {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          this.blizFlakeInst.setMatrixAt(i, _dummy.matrix);
        }
      }
      this.blizFlakeInst.instanceMatrix.needsUpdate = true;
    } else {
      this.blizCloud.group.visible = false;
      this.blizVeil.visible = false;
      this.blizFlakeInst.visible = false;
    }

    // 7. Sync Thunder Storm Clouds Overhead + Warning Columns + Thick Jagged Sky Bolts!
    let segIdx = 0;

    if (state.thunderStrikes.length > 0) {
      let sumX = 0, minCloudY = 9999, anyFlash = false;
      for (const ts of state.thunderStrikes) {
        sumX += ts.x;
        minCloudY = Math.min(minCloudY, ts.cloudY ?? 220);
        if (ts.struck && ts.flashLife > 0.1) anyFlash = true;
      }
      const avgX = sumX / state.thunderStrikes.length;
      const cloudYM = (GROUND_Y - minCloudY) * METER_SCALE;
      this.thunderCloud.group.visible = true;
      this.thunderCloud.group.position.set(avgX * METER_SCALE, cloudYM, 0.75);
      this.thunderCloud.topMat.emissiveIntensity = anyFlash ? 2.2 : 0.45;
    } else {
      this.thunderCloud.group.visible = false;
    }

    for (let i = 0; i < this.thunderWarnPool.length; i++) {
      const m = this.thunderWarnPool[i];
      const ts = state.thunderStrikes[i];
      if (ts) {
        const cloudY2D = ts.cloudY ?? 220;
        const colH = (GROUND_Y - cloudY2D) * METER_SCALE;
        if (!ts.struck) {
          m.visible = true;
          m.position.set(ts.x * METER_SCALE, colH * 0.5, 0.4);
          m.scale.set(0.32, colH / 24, 0.32);
          m.material.color.setHex(0xc084fc);
          m.material.opacity = 0.25 + (1 - Math.min(1, ts.delay / 0.35)) * 0.45;
        } else {
          m.visible = false;
          // Draw thick multi-segment jagged forked 3D bolt straight down from the dark thunder clouds!
          const a = Math.max(0, ts.flashLife / 0.42);
          const steps = 7;
          let prevX = ts.x, prevY = cloudY2D;
          for (let s = 1; s <= steps; s++) {
            const frac = s / steps;
            const ny = cloudY2D + frac * (GROUND_Y - cloudY2D);
            const jitter = s === steps ? 0 : Math.sin(s * 17.3 + ts.x * 0.1 + Math.floor(time * 28)) * 34;
            const nx = ts.x + jitter;
            segIdx = this.placeBoltSegment(segIdx, prevX, prevY, nx, ny, 0.22 * (0.6 + a * 0.7), '#c084fc', a);
            // Forked side spark halfway down!
            if (s === 3 || s === 5) {
              const fDir = s === 3 ? -1 : 1;
              segIdx = this.placeBoltSegment(segIdx, nx, ny, nx + fDir * 68, ny + 78, 0.11 * a, '#7dd3fc', a * 0.82);
            }
            prevX = nx; prevY = ny;
          }
        }
      } else {
        m.visible = false;
      }
    }

    // 8. Sync Revive Golden Beams
    for (let i = 0; i < this.revivePool.length; i++) {
      const m = this.revivePool[i];
      const b = state.reviveBeams[i];
      if (b) {
        m.visible = true;
        const a = b.life / b.maxLife;
        m.position.set(b.x * METER_SCALE, (GROUND_Y - b.y) * METER_SCALE + 16, 0.3);
        m.scale.set(0.8 + (1 - a) * 0.5, 1, 0.8 + (1 - a) * 0.5);
        m.material.opacity = a * 0.72;
      } else {
        m.visible = false;
      }
    }

    // 9. Sync Thick 3D Glowing Jagged Lightning Arcs (Mage Basic Lightning Staff & Chains!)
    for (let i = 0; i < state.lightningArcs.length; i++) {
      const arc = state.lightningArcs[i];
      if (!arc || !arc.pts || arc.pts.length < 2) continue;
      const a = Math.max(0, arc.life / arc.maxLife);
      const rad = Math.max(0.11, (arc.width || 8) * 0.019) * (0.65 + a * 0.55);
      const col = arc.color || '#38bdf8';

      for (let k = 0; k < arc.pts.length - 1; k++) {
        const p1 = arc.pts[k], p2 = arc.pts[k + 1];
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const sub = Math.max(3, Math.min(7, Math.floor(dist / 65)));
        const perpX = -(p2.y - p1.y) / (dist || 1);
        const perpY = (p2.x - p1.x) / (dist || 1);
        let px = p1.x, py = p1.y;
        for (let s = 1; s <= sub; s++) {
          const t = s / sub;
          const off = s === sub ? 0 : Math.sin(s * 13.7 + k * 7.1 + Math.floor(time * 32)) * 22;
          const nx = p1.x + (p2.x - p1.x) * t + perpX * off;
          const ny = p1.y + (p2.y - p1.y) * t + perpY * off;
          segIdx = this.placeBoltSegment(segIdx, px, py, nx, ny, rad, col, a);
          px = nx; py = ny;
        }
      }
    }

    // Hide unused pooled lightning beam segments
    for (let i = segIdx; i < MAX_BOLT_SEGS; i++) {
      this.boltCorePool[i].visible = false;
      this.boltGlowPool[i].visible = false;
    }
  }

  dispose() {
    disposeObject3D(this.root);
    this.scene.remove(this.root);
  }
}
