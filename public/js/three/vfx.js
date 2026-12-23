// Pooled 3D Combat VFX System (InstancedMesh 500-Particle Pool, 3D Projectiles, Blizzard, Thunderbolts,
// Sword Whirlwind Ring, Vanguard Hurled War Spear, Cleric Heal Circles & Angel Wings — ZERO per-frame allocation!)

import * as THREE from 'three';
import { GROUND_Y, METER_SCALE } from '../constants.js';
import { state } from '../state.js';
import { disposeObject3D } from './textures.js';

const MAX_PARTICLES = 500;
const MAX_PROJ_POOL = 90;
const MAX_RING_POOL = 24;
const MAX_BLIZ_FLAKES = 120;

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

export class Vfx3DManager {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);

    // 1. 500-Slot InstancedMesh Particle Pool (Additive glowing sparks/fire/snow/heals)
    const pGeo = new THREE.OctahedronGeometry(0.16, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleInst.frustumCulled = false;
    this.root.add(this.particleInst);

    // 2. Pooled 3D Projectiles (shared geometries: arrow/spear/orb/meteor)
    this.projPool = [];
    const sphereGeo = new THREE.SphereGeometry(0.24, 10, 8);
    const spearGeo = new THREE.ConeGeometry(0.14, 1.55, 6);
    spearGeo.rotateZ(-Math.PI * 0.5);
    const arrowGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.85, 5);
    arrowGeo.rotateZ(-Math.PI * 0.5);
    this.sharedGeos = { sphereGeo, spearGeo, arrowGeo };

    for (let i = 0; i < MAX_PROJ_POOL; i++) {
      const m = new THREE.Mesh(
        sphereGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      m.visible = false;
      this.root.add(m);
      this.projPool.push(m);
    }

    // 3. Pooled 3D Shockwave & Whirlwind Slash Rings
    this.ringPool = [];
    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 28);
    for (let i = 0; i < MAX_RING_POOL; i++) {
      const m = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff, transparent: true, opacity: 0.8,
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
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x34d399, emissiveIntensity: 1.9, roughness: 0.15 })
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
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      disc.rotation.x = -Math.PI * 0.5;
      const border = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1.0, 32),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      border.rotation.x = -Math.PI * 0.5;
      border.position.y = 0.03;
      g.add(disc, border);
      g.visible = false;
      this.root.add(g);
      this.circlePool.push(g);
    }

    // 6. Blizzard 3D Snowstorm Veil + Instanced Crystal Snowflakes!
    this.blizVeil = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 32),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc, transparent: true, opacity: 0.24,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      })
    );
    this.blizVeil.visible = false;
    this.root.add(this.blizVeil);

    const flakeGeo = new THREE.OctahedronGeometry(0.14, 0);
    const flakeMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe, transparent: true, opacity: 0.92,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.blizFlakeInst = new THREE.InstancedMesh(flakeGeo, flakeMat, MAX_BLIZ_FLAKES);
    this.blizFlakeInst.frustumCulled = false;
    this.blizFlakeInst.visible = false;
    this.root.add(this.blizFlakeInst);

    // 7. Thunder Strike Columns Pool (up to 10)
    this.thunderPool = [];
    const colGeo = new THREE.CylinderGeometry(0.55, 0.72, 34, 10, 1, true);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        colGeo,
        new THREE.MeshBasicMaterial({
          color: 0xc084fc, transparent: true, opacity: 0.75,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        })
      );
      m.visible = false;
      this.root.add(m);
      this.thunderPool.push(m);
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

    // 9. Dynamic 3D Lightning Lines Pool (up to 12)
    this.arcPool = [];
    for (let i = 0; i < 12; i++) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(32 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95 })
      );
      line.visible = false;
      line.frustumCulled = false;
      this.root.add(line);
      this.arcPool.push(line);
    }
  }

  update(time) {
    // 1. Sync 500-Slot Pooled Particles
    const pts = state.particles;
    const pCount = Math.min(pts.length, MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (i < pCount) {
        const pt = pts[i];
        const a = Math.max(0.01, pt.life / pt.maxLife);
        _dummy.position.set(pt.x * METER_SCALE, (GROUND_Y - pt.y) * METER_SCALE, 0.3);
        _dummy.rotation.set(time * 5 + i, time * 4, 0);
        _dummy.scale.setScalar((pt.size / 3.8) * a);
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

    // 2. Sync 3D Projectiles (including giant hurled Vanguard War Spear!)
    const projs = state.projectiles;
    for (let i = 0; i < MAX_PROJ_POOL; i++) {
      const m = this.projPool[i];
      if (i < projs.length) {
        const p = projs[i];
        m.visible = true;
        m.position.set(p.x * METER_SCALE, (GROUND_Y - p.y) * METER_SCALE, 0.15);
        m.material.color.set(p.color || '#ffffff');

        const ang = Math.atan2(-p.vy, p.vx);
        if (p.kind === 'spear_ult') {
          if (m.geometry !== this.sharedGeos.spearGeo) m.geometry = this.sharedGeos.spearGeo;
          m.rotation.set(0, 0, ang);
          m.scale.set(1.5, 1.5, 1.5);
        } else if (p.kind === 'arrow' || p.kind === 'xbow_bolt' || p.kind === 'mark_arrow' || p.kind === 'holy_beam' || p.kind === 'icebolt') {
          if (m.geometry !== this.sharedGeos.arrowGeo) m.geometry = this.sharedGeos.arrowGeo;
          m.rotation.set(0, 0, ang);
          const sc = p.kind === 'mark_arrow' ? 1.5 : (p.kind === 'xbow_bolt' ? 1.25 : 1.0);
          m.scale.set(sc, sc, sc);
        } else {
          if (m.geometry !== this.sharedGeos.sphereGeo) m.geometry = this.sharedGeos.sphereGeo;
          m.rotation.set(time * 6, time * 5, 0);
          const sc = p.kind === 'meteor' ? 2.4 : (p.r / 8.5);
          m.scale.setScalar(sc);
        }
      } else {
        m.visible = false;
      }
    }

    // 3. Sync 3D Shockwaves & Whirlwind Slash Rings
    const sws = state.shockwaves;
    for (let i = 0; i < MAX_RING_POOL; i++) {
      const m = this.ringPool[i];
      if (i < sws.length) {
        const s = sws[i];
        m.visible = true;
        m.position.set(s.x * METER_SCALE, (GROUND_Y - s.y) * METER_SCALE, 0.25);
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

    // 6. Sync Blizzard Zones (3D Frost Veil + Instanced Snowflakes!)
    if (state.blizzardZones.length > 0) {
      const bz = state.blizzardZones[0];
      this.blizVeil.visible = true;
      this.blizVeil.position.set(bz.x * METER_SCALE, 16, 0.6);
      this.blizVeil.scale.set(bz.halfW * 2 * METER_SCALE, 1, 1);
      this.blizVeil.material.opacity = Math.min(0.28, bz.life * 0.28);

      this.blizFlakeInst.visible = true;
      const flakes = bz.flakes || [];
      const fc = Math.min(flakes.length, MAX_BLIZ_FLAKES);
      for (let i = 0; i < MAX_BLIZ_FLAKES; i++) {
        if (i < fc) {
          const fl = flakes[i];
          _dummy.position.set((bz.x + fl.ox) * METER_SCALE, (GROUND_Y - fl.y) * METER_SCALE, (i % 5 - 2) * 0.55);
          _dummy.rotation.set(fl.rot, fl.rot * 0.7, 0);
          _dummy.scale.setScalar(fl.sz / 3.5);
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
      this.blizVeil.visible = false;
      this.blizFlakeInst.visible = false;
    }

    // 7. Sync Thunder Strike Columns
    for (let i = 0; i < this.thunderPool.length; i++) {
      const m = this.thunderPool[i];
      const ts = state.thunderStrikes[i];
      if (ts) {
        m.visible = true;
        m.position.set(ts.x * METER_SCALE, 16, 0.4);
        if (!ts.struck) {
          m.scale.set(0.32, 1, 0.32);
          m.material.color.setHex(0xc084fc);
          m.material.opacity = 0.25 + (1 - Math.min(1, ts.delay / 0.5)) * 0.35;
        } else {
          const a = ts.flashLife / 0.36;
          m.scale.set(1.5 * a + 0.3, 1, 1.5 * a + 0.3);
          m.material.color.setHex(0xffffff);
          m.material.opacity = Math.max(0, a * 0.92);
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

    // 9. Sync 3D Jagged Lightning Arcs
    for (let i = 0; i < this.arcPool.length; i++) {
      const line = this.arcPool[i];
      const arc = state.lightningArcs[i];
      if (arc && arc.pts && arc.pts.length >= 2) {
        line.visible = true;
        const pos = line.geometry.attributes.position.array;
        let vIdx = 0;
        for (let k = 0; k < arc.pts.length - 1 && vIdx < 28; k++) {
          const a = arc.pts[k], b = arc.pts[k + 1];
          pos[vIdx * 3] = a.x * METER_SCALE;
          pos[vIdx * 3 + 1] = (GROUND_Y - a.y) * METER_SCALE;
          pos[vIdx * 3 + 2] = 0.45;
          vIdx++;
          // Midpoint jagged jitter
          pos[vIdx * 3] = ((a.x + b.x) * 0.5 + (Math.random() - 0.5) * 26) * METER_SCALE;
          pos[vIdx * 3 + 1] = (GROUND_Y - ((a.y + b.y) * 0.5 + (Math.random() - 0.5) * 26)) * METER_SCALE;
          pos[vIdx * 3 + 2] = 0.55;
          vIdx++;
        }
        const last = arc.pts[arc.pts.length - 1];
        pos[vIdx * 3] = last.x * METER_SCALE;
        pos[vIdx * 3 + 1] = (GROUND_Y - last.y) * METER_SCALE;
        pos[vIdx * 3 + 2] = 0.45;
        vIdx++;
        line.geometry.setDrawRange(0, vIdx);
        line.geometry.attributes.position.needsUpdate = true;
        line.material.color.set(arc.color || '#7dd3fc');
        line.material.opacity = Math.max(0, arc.life / arc.maxLife);
      } else {
        line.visible = false;
      }
    }
  }

  dispose() {
    disposeObject3D(this.root);
    this.scene.remove(this.root);
  }
}
