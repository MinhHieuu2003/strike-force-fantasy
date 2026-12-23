// Full 3D Sloped Map Builder for All 4 Biomes (Synced 1:1 with maps.js Physics!)
// Uses procedural PBR CanvasTextures, InstancedMesh props, Animated Lagoon Water Shader,
// Erdtree Volumetric God-Rays, Liurnia Gothic Spires, Altus Volcanic Peaks & Spectral Banners.

import * as THREE from 'three';
import { WORLD_W, GROUND_Y, METER_SCALE } from '../constants.js';
import { getMap, getPlatformYAt } from '../maps.js';
import { getTextures, disposeObject3D } from './textures.js';

const _dummy = new THREE.Object3D();

// Custom GLSL Animated Lagoon Water Shader (Village Biome)
function createWaterShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(0x5eead4) },
      uDeep: { value: new THREE.Color(0x0d9488) },
      uFoam: { value: new THREE.Color(0xe0f2fe) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 0.45 + uTime * 2.1) * 0.14 + cos(p.z * 0.55 - uTime * 1.6) * 0.1;
        p.y += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        float band = sin(vUv.x * 65.0 + uTime * 2.4) * sin(vUv.y * 28.0 - uTime * 1.8);
        vec3 col = mix(uDeep, uShallow, clamp(vUv.y * 0.85 + 0.18 + vWave * 0.8, 0.0, 1.0));
        float shimmer = smoothstep(0.68, 0.96, band + vWave * 1.5);
        col = mix(col, uFoam, shimmer * 0.55);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
    transparent: true,
  });
}

// Gradient Sky Backdrop Plane (deep in Z = -62 so it frames all 4 biomes atmospherically!)
function createSkyPlane(topHex, midHex, botHex) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uBot: { value: new THREE.Color(botHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      varying vec2 vUv;
      void main() {
        vec3 c = vUv.y > 0.5
          ? mix(uMid, uTop, (vUv.y - 0.5) * 2.0)
          : mix(uBot, uMid, vUv.y * 2.0);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 110), mat);
  mesh.position.set(WORLD_W * METER_SCALE * 0.5, 22, -62);
  return mesh;
}

export class Map3DBuilder {
  constructor(scene) {
    this.scene = scene;
    this.root = null;
    this.currentMapId = null;
    this.animatedRefs = [];
  }

  build(mapId) {
    if (this.root) {
      this.scene.remove(this.root);
      disposeObject3D(this.root);
      this.root = null;
    }
    this.animatedRefs = [];
    this.currentMapId = mapId;

    const map = getMap(mapId);
    const tex = getTextures();
    const root = new THREE.Group();
    this.root = root;
    this.scene.add(root);

    const worldWM = WORLD_W * METER_SCALE;

    // 1. Biome Sky Backdrop & Extended Ground Floor (exact y = 0 playable surface!)
    const skyColors = {
      village: [0x2ea7e0, 0x7fdcf2, 0xcffafe],
      liurnia: [0x17203d, 0x3b4d74, 0x8ea4c4],
      erdtree: [0x0f2a24, 0x255a4e, 0x5c9c82],
      altus:   [0x593608, 0xb87b12, 0xe8bd58],
    }[map.id] || [0x2ea7e0, 0x7fdcf2, 0xcffafe];
    root.add(createSkyPlane(...skyColors));

    const groundTint = {
      village: 0x5a7f46,
      liurnia: 0x4b5c75,
      erdtree: 0x356952,
      altus:   0x9c6e2c,
    }[map.id] || 0x5a7f46;

    const groundMat = new THREE.MeshStandardMaterial({
      map: tex.groundAlbedo,
      color: groundTint,
      roughness: 0.88,
      metalness: 0.04,
    });
    const groundMesh = new THREE.Mesh(new THREE.BoxGeometry(worldWM + 70, 5, 26), groundMat);
    groundMesh.position.set(worldWM * 0.5, -2.5, -2);
    groundMesh.receiveShadow = true;
    root.add(groundMesh);

    // 2. Shared Materials for Sloped Platforms & Supports
    const deckMats = {
      log: new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, bumpMap: tex.woodBump, bumpScale: 0.06, roughness: 0.82, metalness: 0.05 }),
      tower: new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, bumpMap: tex.woodBump, bumpScale: 0.06, color: 0xdcc09a, roughness: 0.78, metalness: 0.08 }),
      spawn: new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.05, color: 0x94a3b8, roughness: 0.65, metalness: 0.25 }),
      stone: new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.08, roughness: 0.78, metalness: 0.1 }),
      stone_spawn: new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.06, color: 0x9fb2cc, roughness: 0.65, metalness: 0.22 }),
      marble: new THREE.MeshStandardMaterial({ map: tex.marbleAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.68, metalness: 0.12 }),
      marble_spawn: new THREE.MeshStandardMaterial({ map: tex.marbleAlbedo, color: 0xc2dfd0, roughness: 0.6, metalness: 0.2 }),
      rock: new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.1, color: 0x64746b, roughness: 0.9, metalness: 0.04 }),
      ridge: new THREE.MeshStandardMaterial({ map: tex.altusAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.08, color: 0xc78d3a, roughness: 0.86, metalness: 0.06 }),
      fortress: new THREE.MeshStandardMaterial({ map: tex.altusAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.07, roughness: 0.74, metalness: 0.15 }),
      gold_spawn: new THREE.MeshStandardMaterial({ map: tex.altusAlbedo, color: 0xd4b278, roughness: 0.6, metalness: 0.28 }),
    };

    const stiltTransforms = [];
    const railPostTransforms = [];
    const isWoodBiome = map.id === 'village';

    // 3. Build 3D Sloped & Flat Platforms 1:1 with Physics!
    map.platforms.forEach((p) => {
      const dx = p.x2 - p.x1;
      const dy = p.y2 - p.y1; // in 2D down-space
      const lenM = Math.hypot(dx, dy) * METER_SCALE;
      const thM = (p.thickness || 22) * METER_SCALE;
      const depthM = 3.2;

      const midX = ((p.x1 + p.x2) * 0.5) * METER_SCALE;
      const midTopY = (GROUND_Y - (p.y1 + p.y2) * 0.5) * METER_SCALE;
      const angle = Math.atan2(-dy, dx); // +Y up angle

      const mat = deckMats[p.kind] || deckMats.log;
      const deckGroup = new THREE.Group();
      deckGroup.position.set(midX, midTopY, 0);
      deckGroup.rotation.z = angle;

      // Top of box sits at local y = 0 so feet match physics 1:1!
      const slab = new THREE.Mesh(new THREE.BoxGeometry(lenM, thM, depthM), mat);
      slab.position.set(0, -thM * 0.5, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      deckGroup.add(slab);

      // Decorative front trim molding (crisp silhouette edge!)
      const trimMat = new THREE.MeshStandardMaterial({
        color: isWoodBiome ? 0x4d311a : (map.id === 'altus' ? 0xd9a03b : 0x334155),
        roughness: 0.6,
        metalness: isWoodBiome ? 0.08 : 0.35,
      });
      const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(lenM + 0.08, thM * 0.32, 0.22), trimMat);
      frontTrim.position.set(0, -thM * 0.18, depthM * 0.5 + 0.06);
      deckGroup.add(frontTrim);

      // Rear railing beam along back edge (z = -1.45, purely visual depth behind heroes!)
      if (p.railing) {
        const railBeam = new THREE.Mesh(new THREE.BoxGeometry(lenM, 0.14, 0.14), trimMat);
        railBeam.position.set(0, 0.85, -depthM * 0.44);
        deckGroup.add(railBeam);
        const railMid = new THREE.Mesh(new THREE.BoxGeometry(lenM, 0.09, 0.1), trimMat);
        railMid.position.set(0, 0.45, -depthM * 0.44);
        deckGroup.add(railMid);
      }

      root.add(deckGroup);

      // Collect instanced stilt / pillar transforms beneath the deck
      const count = Math.max(2, Math.floor(lenM / 4.2) + 1);
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0.5 : i / (count - 1);
        const wx2d = p.x1 + 26 + frac * (dx - 52);
        const topY = (GROUND_Y - getPlatformYAt(p, wx2d)) * METER_SCALE - thM;
        if (topY > 0.4) {
          const xM = wx2d * METER_SCALE;
          stiltTransforms.push({ x: xM, y: topY * 0.5, z: -1.15, h: topY, lean: isWoodBiome ? ((i % 2 === 0 ? -0.06 : 0.06)) : 0 });
          stiltTransforms.push({ x: xM, y: topY * 0.5, z: 1.15, h: topY, lean: isWoodBiome ? ((i % 2 === 0 ? 0.05 : -0.05)) : 0 });
        }
      }

      if (p.railing) {
        const rc = Math.max(2, Math.floor(lenM / 1.4));
        for (let r = 0; r <= rc; r++) {
          const wx2d = p.x1 + 14 + (r / rc) * (dx - 28);
          const wy = (GROUND_Y - getPlatformYAt(p, wx2d)) * METER_SCALE;
          railPostTransforms.push({ x: wx2d * METER_SCALE, y: wy + 0.48, z: -depthM * 0.44 });
        }
      }
    });

    // Instanced Stilts / Arch Columns (1 single draw call!)
    if (stiltTransforms.length > 0) {
      const postGeo = isWoodBiome
        ? new THREE.CylinderGeometry(0.14, 0.18, 1, 7)
        : new THREE.BoxGeometry(0.46, 1, 0.46);
      const postMat = isWoodBiome
        ? new THREE.MeshStandardMaterial({ color: 0x573b24, roughness: 0.9, metalness: 0.04 })
        : new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, color: map.id === 'erdtree' ? 0x6b8779 : (map.id === 'altus' ? 0x7c623d : 0x475569), roughness: 0.82 });
      const postInst = new THREE.InstancedMesh(postGeo, postMat, stiltTransforms.length);
      stiltTransforms.forEach((t, i) => {
        _dummy.position.set(t.x, t.y, t.z);
        _dummy.rotation.set(0, 0, t.lean);
        _dummy.scale.set(1, t.h, 1);
        _dummy.updateMatrix();
        postInst.setMatrixAt(i, _dummy.matrix);
      });
      postInst.instanceMatrix.needsUpdate = true;
      postInst.castShadow = true;
      postInst.receiveShadow = true;
      root.add(postInst);
    }

    // Instanced Railing Posts (1 single draw call!)
    if (railPostTransforms.length > 0) {
      const rGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.96, 6);
      const rMat = new THREE.MeshStandardMaterial({ color: isWoodBiome ? 0x6b4728 : 0x64748b, roughness: 0.82 });
      const rInst = new THREE.InstancedMesh(rGeo, rMat, railPostTransforms.length);
      railPostTransforms.forEach((t, i) => {
        _dummy.position.set(t.x, t.y, t.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        rInst.setMatrixAt(i, _dummy.matrix);
      });
      rInst.instanceMatrix.needsUpdate = true;
      root.add(rInst);
    }

    // 4. Two 3D Spawn Protection Walls (Exact 1:1 with map.spawnWalls)
    map.spawnWalls.forEach(w => {
      const wM = w.w * METER_SCALE;
      const hM = w.h * METER_SCALE;
      const cx = (w.x + w.w * 0.5) * METER_SCALE;
      const cy = (GROUND_Y - (w.y + w.h * 0.5)) * METER_SCALE;

      const wallMat = new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, color: 0x64748b, roughness: 0.5, metalness: 0.45 });
      const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(wM, hM, 3.0), wallMat);
      wallMesh.position.set(cx, cy, 0);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      root.add(wallMesh);

      // Glowing Team Rune Pillar Core
      const runeCol = w.side === 'blue' ? 0x38bdf8 : 0xfb7185;
      const runeMat = new THREE.MeshStandardMaterial({ color: runeCol, emissive: runeCol, emissiveIntensity: 1.8, roughness: 0.2 });
      const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(wM * 0.35, hM * 0.72, 3.16), runeMat);
      runeStrip.position.set(cx, cy, 0);
      root.add(runeStrip);

      // Beveled metallic cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(wM + 0.18, 0.22, 3.2), wallMat);
      cap.position.set(cx, cy + hM * 0.5 + 0.08, 0);
      root.add(cap);
    });

    // 5. Four 3D Wind-Rune Jump Pads
    map.jumpPads.forEach(jp => {
      const xM = jp.x * METER_SCALE;
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.28, 8), baseMat);
      base.position.set(xM, 0.14, 0);
      root.add(base);

      const glowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0, roughness: 0.2 });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 12), glowMat);
      core.position.set(xM, 0.28, 0);
      root.add(core);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.06, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(xM, 0.6, 0);
      root.add(ring);
      this.animatedRefs.push({ type: 'jumppad_ring', mesh: ring, baseY: 0.4 });
    });

    // 6. Monumental Biome-Specific 3D Scenery & Architecture!
    if (map.id === 'village') this.buildVillageScenery(root, map, tex, worldWM);
    else if (map.id === 'liurnia') this.buildLiurniaScenery(root, tex, worldWM);
    else if (map.id === 'erdtree') this.buildErdtreeScenery(root, tex, worldWM);
    else if (map.id === 'altus') this.buildAltusScenery(root, tex, worldWM);
  }

  buildVillageScenery(root, map, tex, worldWM) {
    // 1. Animated Turquoise Tropical Lagoon Water Plane!
    const waterMat = createWaterShaderMaterial();
    const water = new THREE.Mesh(new THREE.PlaneGeometry(worldWM + 90, 48, 48, 12), waterMat);
    water.rotation.x = -Math.PI * 0.5;
    water.position.set(worldWM * 0.5, 0.25, -26);
    root.add(water);
    this.animatedRefs.push({ type: 'shader_time', mat: waterMat });

    // Distant Misty Lagoon Islands
    const islandMat = new THREE.MeshStandardMaterial({ color: 0x52a695, roughness: 0.92 });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6d3a3, roughness: 0.9 });
    [12, 34, 60, 84].forEach((ix, idx) => {
      const sand = new THREE.Mesh(new THREE.CylinderGeometry(7, 9.5, 1.2, 10), sandMat);
      sand.position.set(ix, 0.4, -34 - (idx % 2) * 8);
      root.add(sand);
      const hill = new THREE.Mesh(new THREE.ConeGeometry(7.2, 9 + (idx % 3) * 3, 9), islandMat);
      hill.position.set(ix, 4.5, -35 - (idx % 2) * 8);
      root.add(hill);
    });

    // Framing Giant Ancient World-Tree Trunks on Left & Right edges
    const barkMat = new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, color: 0x5c3e26, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e6437, roughness: 0.85 });
    [-1.5, worldWM + 1.5].forEach(ex => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.6, 32, 9), barkMat);
      trunk.position.set(ex, 15, -3.5);
      trunk.castShadow = true;
      root.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(7.5, 1), leafMat);
      crown.position.set(ex + (ex < 10 ? 3.5 : -3.5), 27, -4);
      root.add(crown);
    });

    // Proportioned 3D SFH Thatched Stilt Huts behind playable bridge (z = -3.8)!
    const hutWallMat = new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, color: 0x6b472b, roughness: 0.88 });
    const roofMat = new THREE.MeshStandardMaterial({ map: tex.thatchAlbedo, roughness: 0.92 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x160f09, roughness: 0.95 });
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 2.2 });

    map.huts.forEach(hut => {
      const wM = hut.w * METER_SCALE;
      const hM = hut.h * METER_SCALE;
      const cx = (hut.x + hut.w * 0.5) * METER_SCALE;
      const baseY = (GROUND_Y - hut.y) * METER_SCALE;
      const hutGroup = new THREE.Group();
      hutGroup.position.set(cx, baseY, -3.8);

      // Main timber cabin box (proportioned so 1.78m heroes look crisp in front of 2.8m door!)
      const wallH = hM * 0.58;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(wM * 0.84, wallH, 4.2), hutWallMat);
      cabin.position.set(0, wallH * 0.5, 0);
      cabin.castShadow = true;
      cabin.receiveShadow = true;
      hutGroup.add(cabin);

      // Framed doorway (2.75m tall x 1.9m wide -> fits 1.78m hero with natural headroom like SFH!)
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.75, 0.25), doorMat);
      door.position.set(0, 1.38, 2.08);
      hutGroup.add(door);
      // Warm interior lantern glow slits
      const slitMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.45 });
      [-0.45, 0.45].forEach(ox => {
        const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.8), slitMat);
        slit.position.set(ox, 1.45, 2.22);
        hutGroup.add(slit);
      });

      // Pitched 3D Thatched Straw Pyramid Roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(wM * 0.68, hM * 0.54, 4), roofMat);
      roof.rotation.y = Math.PI * 0.25;
      roof.scale.set(1.0, 1.0, 0.68);
      roof.position.set(0, wallH + hM * 0.24, 0);
      roof.castShadow = true;
      hutGroup.add(roof);

      // Glowing hanging arcane lantern + Team Banner
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), lanternMat);
      lantern.position.set(wM * 0.34, wallH * 0.72, 2.35);
      hutGroup.add(lantern);

      const bannerMat = new THREE.MeshStandardMaterial({ color: hut.side === 'blue' ? 0x2563eb : 0xdc2626, roughness: 0.8 });
      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.08), bannerMat);
      banner.position.set(-wM * 0.34, wallH * 0.62, 2.2);
      hutGroup.add(banner);

      root.add(hutGroup);
    });

    // Iconic SFH Suspended Boulder Counterweight swinging beneath Central Watchtower!
    const rockPivot = new THREE.Group();
    const towerY = (GROUND_Y - 410) * METER_SCALE - 0.6;
    rockPivot.position.set(1700 * METER_SCALE, towerY, -0.8);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.2, 6), new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.9 }));
    rope.position.y = -2.6;
    rockPivot.add(rope);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c4f42, roughness: 0.92 });
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), rockMat);
    boulder.position.y = -5.4;
    boulder.castShadow = true;
    rockPivot.add(boulder);
    root.add(rockPivot);
    this.animatedRefs.push({ type: 'pendulum', mesh: rockPivot });
  }

  buildLiurniaScenery(root, tex, worldWM) {
    // Misty Twilight Indigo Lake below
    const lakeMat = new THREE.MeshStandardMaterial({ color: 0x33476b, roughness: 0.25, metalness: 0.65 });
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(worldWM + 90, 60), lakeMat);
    lake.rotation.x = -Math.PI * 0.5;
    lake.position.set(worldWM * 0.5, 0.15, -32);
    root.add(lake);

    // Colossal Central Gothic Academy Cathedral Citadel (Elden-Ring-01.jpg homage!)
    const gothMat = new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, color: 0x4b5b7a, roughness: 0.8 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 1.8 });
    const academy = new THREE.Group();
    academy.position.set(worldWM * 0.5, 0, -24);
    const spires = [
      [0, 26, 3.4, 14], [-6.5, 19, 2.3, 10], [6.5, 19, 2.3, 10],
      [-12, 13, 2.0, 8], [12, 13, 2.0, 8],
    ];
    spires.forEach(([ox, h, r, coneH]) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 8), gothMat);
      body.position.set(ox, h * 0.5, 0);
      academy.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.15, coneH, 8), gothMat);
      roof.position.set(ox, h + coneH * 0.5, 0);
      academy.add(roof);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.2), winMat);
      win.position.set(ox, h * 0.72, r * 0.95);
      academy.add(win);
    });
    root.add(academy);

    // Twin Glowing Golden Minor Erdtrees on distant flanking cliffs!
    const goldLeaf = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.45, roughness: 0.4 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78501c, roughness: 0.9 });
    [16, worldWM - 16].forEach((tx, idx) => {
      const tg = new THREE.Group();
      tg.position.set(tx, 9 + idx * 2, -28);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.6, 11, 7), trunkMat);
      tg.add(tr);
      const can = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8, 1), goldLeaf);
      can.position.y = 6.5;
      tg.add(can);
      root.add(tg);
    });

    // Instanced Jagged Slate Cliffs & Autumn Amber Bushes
    const bushGeo = new THREE.DodecahedronGeometry(0.95, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, 18);
    for (let i = 0; i < 18; i++) {
      _dummy.position.set(4 + i * 5.2, 0.7, -3.5 - (i % 3) * 2.5);
      _dummy.rotation.set(0, i * 0.8, 0);
      _dummy.scale.setScalar(0.75 + (i % 4) * 0.22);
      _dummy.updateMatrix();
      bushInst.setMatrixAt(i, _dummy.matrix);
    }
    bushInst.instanceMatrix.needsUpdate = true;
    root.add(bushInst);
  }

  buildErdtreeScenery(root, tex, worldWM) {
    // Colossal Glowing Golden Erdtree dead-center (images.jpg homage!)
    const erdGroup = new THREE.Group();
    erdGroup.position.set(worldWM * 0.5, 0, -25);

    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c7a6b, emissive: 0xfde047, emissiveIntensity: 0.35, roughness: 0.75,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 8.8, 30, 12), trunkMat);
    trunk.position.y = 14;
    erdGroup.add(trunk);

    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.35, roughness: 0.4,
    });
    [[-14, 29, 9.5], [-6, 34, 11.5], [0, 36, 13], [6, 34, 11.5], [14, 29, 9.5]].forEach(([ox, oy, r]) => {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), canopyMat);
      b.position.set(ox, oy, 0);
      erdGroup.add(b);
    });

    // Sweeping Diagonal Additive Volumetric God-Rays!
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    for (let i = -4; i <= 4; i++) {
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 48), rayMat);
      ray.position.set(i * 6.5, 19, 3.5);
      ray.rotation.z = -i * 0.11;
      erdGroup.add(ray);
    }
    root.add(erdGroup);

    // Instanced Fluted Ancient Sanctuary Columns along flanks
    const colGeo = new THREE.CylinderGeometry(0.75, 0.85, 1, 10);
    const colMat = new THREE.MeshStandardMaterial({ map: tex.marbleAlbedo, roughness: 0.72 });
    const cols = [6, 11, 16, 22, worldWM - 22, worldWM - 16, worldWM - 11, worldWM - 6];
    const colInst = new THREE.InstancedMesh(colGeo, colMat, cols.length);
    cols.forEach((cx, i) => {
      const h = 7 + (i % 3) * 3.5;
      _dummy.position.set(cx, h * 0.5, -9 - (i % 2) * 3);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, h, 1);
      _dummy.updateMatrix();
      colInst.setMatrixAt(i, _dummy.matrix);
    });
    colInst.instanceMatrix.needsUpdate = true;
    root.add(colInst);
  }

  buildAltusScenery(root, tex, worldWM) {
    // Leaning Jagged Volcanic Black-Slate Mountain Crags on Left (x7camhijnxp81.jpg homage!)
    const cragMat = new THREE.MeshStandardMaterial({ color: 0x3b352a, roughness: 0.92 });
    [[10, 26, 7], [20, 22, 6], [30, 17, 5.5], [40, 13, 5]].forEach(([mx, h, r]) => {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), cragMat);
      peak.position.set(mx, h * 0.46, -24);
      peak.rotation.z = -0.26; // sharp volcanic lean!
      root.add(peak);
    });

    // Fortified Golden Citadel Walls on Right Ridge
    const fortMat = new THREE.MeshStandardMaterial({ map: tex.altusAlbedo, color: 0x6b5638, roughness: 0.82 });
    const fort = new THREE.Mesh(new THREE.BoxGeometry(24, 16, 6), fortMat);
    fort.position.set(worldWM - 15, 8, -22);
    root.add(fort);

    // Tall Glowing Spectral Golden Banner Obelisks!
    const bannerBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a, transparent: true, opacity: 0.32,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    [54, 68, 82].forEach((bx, idx) => {
      const h = 24 - idx * 2;
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.2, h), bannerBeamMat);
      beam.position.set(bx, h * 0.5 + 3, -15);
      root.add(beam);
      this.animatedRefs.push({ type: 'pulse_opacity', mesh: beam, phase: idx * 1.4 });
    });

    // Instanced Autumn Amber-Gold Pines lining rolling ridges
    const pineGeo = new THREE.ConeGeometry(1.3, 5.5, 6);
    const pineMat = new THREE.MeshStandardMaterial({ color: 0xc26c12, roughness: 0.85 });
    const pineInst = new THREE.InstancedMesh(pineGeo, pineMat, 22);
    for (let i = 0; i < 22; i++) {
      _dummy.position.set(3 + i * 4.4, 2.5, -5.5 - (i % 4) * 2.5);
      _dummy.rotation.set(0, i * 0.5, 0);
      _dummy.scale.setScalar(0.8 + (i % 3) * 0.25);
      _dummy.updateMatrix();
      pineInst.setMatrixAt(i, _dummy.matrix);
    }
    pineInst.instanceMatrix.needsUpdate = true;
    root.add(pineInst);
  }

  update(time) {
    for (const ref of this.animatedRefs) {
      if (ref.type === 'shader_time') {
        ref.mat.uniforms.uTime.value = time;
      } else if (ref.type === 'pendulum') {
        ref.mesh.rotation.z = Math.sin(time * 1.3) * 0.08;
      } else if (ref.type === 'jumppad_ring') {
        ref.mesh.position.y = ref.baseY + ((time * 1.6) % 1.1);
        ref.mesh.material.opacity = 1 - ((time * 1.6) % 1.1) / 1.1;
      } else if (ref.type === 'pulse_opacity') {
        ref.mesh.material.opacity = 0.24 + 0.14 * Math.sin(time * 2.3 + ref.phase);
      }
    }
  }
}
