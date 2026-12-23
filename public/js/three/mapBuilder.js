// v7 Monumental 3D Map Builder for All 4 Biomes (Synced 1:1 with maps.js Physics!)
// - village : SFH Tropical Lagoon, Animated Water Shader, Lashed Timber Bridges, Proportioned Stilt Huts, Swinging Boulder
// - liurnia : Elden-Ring-01.jpg Gothic Academy Cathedral, Twin Golden Minor Erdtrees, Jagged Crags + FULL BOTTOM ABYSS VOID SHADER!
// - erdtree : images.jpg Colossal Fluted Golden Erdtree, Soft Volumetric God-Rays, Ruined Marble Sanctuary, Drifting Golden Leaves
// - altus   : x7camhijnxp81.jpg Leaning Volcanic Peaks, Golden Citadel, Spectral Banners + ACTIVE CENTER VOLCANIC LAVA CALDERA SHADER!

import * as THREE from 'three';
import { WORLD_W, GROUND_Y, METER_SCALE } from '../constants.js';
import { getMap, getPlatformYAt } from '../maps.js';
import { getTextures, disposeObject3D } from './textures.js';

const _dummy = new THREE.Object3D();

// 1. Custom GLSL Animated Tropical Lagoon Water Shader (Village)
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
        col = mix(col, uFoam, shimmer * 0.58);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
    transparent: true,
  });
}

// 2. Custom GLSL Animated Molten Volcanic Lava Caldera Shader (Altus Center Pit!)
function createLavaShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vBubble;
      void main() {
        vUv = uv;
        vec3 p = position;
        float b = sin(p.x * 1.1 + uTime * 2.4) * cos(p.z * 0.9 - uTime * 1.9) * 0.16
                + sin(p.x * 2.3 - uTime * 3.2) * 0.07;
        p.y += b;
        vBubble = b;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vBubble;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec2 uv1 = vUv * vec2(11.0, 5.5) + vec2(uTime * 0.22, -uTime * 0.15);
        vec2 uv2 = vUv * vec2(19.0, 9.0) + vec2(-uTime * 0.18, uTime * 0.28);
        float n = noise(uv1) * 0.62 + noise(uv2) * 0.38 + vBubble * 0.85;
        vec3 crust = vec3(0.14, 0.05, 0.04);
        vec3 crimson = vec3(0.86, 0.16, 0.04);
        vec3 magma = vec3(1.0, 0.52, 0.06);
        vec3 whiteHot = vec3(1.0, 0.96, 0.62);
        vec3 col = mix(crust, crimson, smoothstep(0.30, 0.52, n));
        col = mix(col, magma, smoothstep(0.50, 0.72, n));
        col = mix(col, whiteHot, smoothstep(0.72, 0.90, n));
        float pulse = 0.92 + 0.14 * sin(uTime * 3.8 + vUv.x * 8.0);
        gl_FragColor = vec4(col * pulse * 1.25, 1.0);
      }
    `,
    fog: false,
  });
}

// 3. Custom GLSL Swirling Bottomless Twilight Abyss Mist Shader (Liurnia Full-Bottom Chasm!)
function createAbyssMistMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 0.35 + uTime * 1.1) * 0.25 + cos(p.z * 0.4 - uTime * 0.9) * 0.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float w1 = sin(vUv.x * 26.0 + uTime * 0.9) * cos(vUv.y * 14.0 - uTime * 0.7);
        float w2 = sin(vUv.x * 48.0 - uTime * 1.3 + vUv.y * 18.0);
        float mist = clamp(0.5 + 0.32 * w1 + 0.18 * w2, 0.0, 1.0);
        vec3 deepVoid = vec3(0.05, 0.08, 0.18);
        vec3 glintMist = vec3(0.28, 0.42, 0.68);
        vec3 rimGlow = vec3(0.56, 0.76, 0.96);
        vec3 col = mix(deepVoid, glintMist, smoothstep(0.2, 0.75, mist));
        col = mix(col, rimGlow, smoothstep(0.78, 0.98, mist) * 0.48);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
    transparent: true,
    fog: false,
  });
}

// 4. Soft Feathered Volumetric God-Ray Shader (Erdtree Diagonal Light Shafts!)
function createGodRayMaterial(colorHex = 0xfef9c3, opacity = 0.20) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float edge = sin(vUv.x * 3.14159);
        float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(uTime * 1.8 + vUv.x * 6.0);
        gl_FragColor = vec4(uColor, edge * edge * fade * uOpacity * shimmer);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
}

// 5. Vista Panorama Backdrop Plane (Painterly high-res biome artwork in Z = -62!)
function createVistaBackdrop(vistaTex, worldWM) {
  const mat = new THREE.MeshBasicMaterial({
    map: vistaTex,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(255, 118), mat);
  mesh.position.set(worldWM * 0.5, 21, -62);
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

    // 1. Painterly Scenic Vista Panorama matching each reference image!
    const vistaTex = {
      village: tex.vistaVillage,
      liurnia: tex.vistaLiurnia,
      erdtree: tex.vistaErdtree,
      altus: tex.vistaAltus,
    }[map.id] || tex.vistaVillage;
    root.add(createVistaBackdrop(vistaTex, worldWM));

    // 2. Ground Floor vs Environmental Hazards (1:1 synced with maps.js & physics.js!)
    if (map.hasBottomVoid) {
      // LIURNIA: NO SOLID GROUND AT y = 0! Deep Twilight Abyss Chasm below the bridges!
      const abyssMat = createAbyssMistMaterial();
      const abyssSea = new THREE.Mesh(new THREE.PlaneGeometry(worldWM + 110, 76, 48, 16), abyssMat);
      abyssSea.rotation.x = -Math.PI * 0.5;
      abyssSea.position.set(worldWM * 0.5, -2.6, -12);
      root.add(abyssSea);
      this.animatedRefs.push({ type: 'shader_time', mat: abyssMat });

      // Secondary upper drifting chasm fog veil (telegraphs instant-death abyss cleanly!)
      const upperMist = new THREE.Mesh(
        new THREE.PlaneGeometry(worldWM + 90, 14),
        new THREE.MeshBasicMaterial({
          color: 0x93c5fd, transparent: true, opacity: 0.14,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        })
      );
      upperMist.position.set(worldWM * 0.5, -1.6, 2.2);
      root.add(upperMist);
    } else if (map.lavaPit) {
      // ALTUS: Split Solid Basalt Shores [0..x1] & [x2..WORLD_W] + Active Molten Lava Caldera in Center!
      const x1M = map.lavaPit.x1 * METER_SCALE;
      const x2M = map.lavaPit.x2 * METER_SCALE;
      const pitWM = x2M - x1M;
      const shoreMat = new THREE.MeshStandardMaterial({
        map: tex.basaltAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.08,
        color: 0x7a5c3c, roughness: 0.88, metalness: 0.06,
      });

      const leftW = x1M + 35;
      const leftFloor = new THREE.Mesh(new THREE.BoxGeometry(leftW, 6, 24), shoreMat);
      leftFloor.position.set(-35 + leftW * 0.5, -3.0, -2);
      leftFloor.receiveShadow = true;
      root.add(leftFloor);

      const rightW = (worldWM - x2M) + 35;
      const rightFloor = new THREE.Mesh(new THREE.BoxGeometry(rightW, 6, 24), shoreMat);
      rightFloor.position.set(x2M + rightW * 0.5, -3.0, -2);
      rightFloor.receiveShadow = true;
      root.add(rightFloor);

      // Scorched jagged basalt cliff lips bordering the molten caldera at x1 & x2!
      const rimMat = new THREE.MeshStandardMaterial({ map: tex.basaltAlbedo, color: 0x3b302b, roughness: 0.92 });
      const glowTrimMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      [x1M, x2M].forEach((rx, idx) => {
        const dir = idx === 0 ? -1 : 1;
        for (let k = 0; k < 5; k++) {
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + (k % 3) * 0.35, 0), rimMat);
          rock.position.set(rx + dir * (0.4 + k * 0.15), -0.35 - (k % 2) * 0.4, -2.5 + k * 1.4);
          rock.castShadow = true;
          root.add(rock);
        }
        // Bright molten shoreline edge strip
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 6.2), glowTrimMat);
        strip.position.set(rx - dir * 0.08, -0.1, 0);
        root.add(strip);
      });

      // Active Animated GLSL Molten Lava Surface spanning the entire central volcano!
      const lavaMat = createLavaShaderMaterial();
      const lavaMesh = new THREE.Mesh(new THREE.PlaneGeometry(pitWM + 2.0, 26, 42, 14), lavaMat);
      lavaMesh.rotation.x = -Math.PI * 0.5;
      lavaMesh.position.set((x1M + x2M) * 0.5, -0.58, -1.5);
      root.add(lavaMesh);
      this.animatedRefs.push({ type: 'shader_time', mat: lavaMat });

      // Glowing Heat-Haze Veil & Dynamic Pulsing Lava Underlight!
      const hazeMat = new THREE.MeshBasicMaterial({
        color: 0xfb923c, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const haze = new THREE.Mesh(new THREE.PlaneGeometry(pitWM, 3.2), hazeMat);
      haze.position.set((x1M + x2M) * 0.5, 0.9, 1.5);
      root.add(haze);
      this.animatedRefs.push({ type: 'pulse_opacity', mesh: haze, phase: 0, base: 0.13, amp: 0.07 });

      const lavaLight = new THREE.PointLight(0xff5a1f, 8.5, 42, 1.3);
      lavaLight.position.set((x1M + x2M) * 0.5, 2.2, 2.5);
      root.add(lavaLight);
      this.animatedRefs.push({ type: 'lava_light', light: lavaLight });

      // Rising Volcanic Lava Embers (InstancedMesh, 1 draw call!)
      const emberGeo = new THREE.OctahedronGeometry(0.11, 0);
      const emberMat = new THREE.MeshBasicMaterial({
        color: 0xfde047, transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const emberCount = 44;
      const emberInst = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
      emberInst.frustumCulled = false;
      root.add(emberInst);
      this.animatedRefs.push({
        type: 'lava_embers',
        inst: emberInst,
        count: emberCount,
        xMin: x1M + 0.5,
        xMax: x2M - 0.5,
      });
    } else {
      // VILLAGE & ERDTREE: Continuous Solid Ground Floor at exact y = 0!
      const groundTint = map.id === 'erdtree' ? 0x2f634c : 0x587f44;
      const groundMat = new THREE.MeshStandardMaterial({
        map: tex.groundAlbedo, color: groundTint, roughness: 0.88, metalness: 0.04,
      });
      const groundMesh = new THREE.Mesh(new THREE.BoxGeometry(worldWM + 70, 5, 26), groundMat);
      groundMesh.position.set(worldWM * 0.5, -2.5, -2);
      groundMesh.receiveShadow = true;
      root.add(groundMesh);
    }

    // 3. Shared Materials for Sloped & Solid Platforms
    const deckMats = {
      log: new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, bumpMap: tex.woodBump, bumpScale: 0.06, roughness: 0.82, metalness: 0.05 }),
      tower: new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, bumpMap: tex.woodBump, bumpScale: 0.06, color: 0xdcc09a, roughness: 0.78, metalness: 0.08 }),
      spawn: new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.05, color: 0x94a3b8, roughness: 0.65, metalness: 0.25 }),
      stone: new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.08, roughness: 0.76, metalness: 0.12 }),
      stone_spawn: new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.06, color: 0xa5b8d4, roughness: 0.62, metalness: 0.24 }),
      marble: new THREE.MeshStandardMaterial({ map: tex.marbleAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.05, roughness: 0.66, metalness: 0.12 }),
      marble_spawn: new THREE.MeshStandardMaterial({ map: tex.marbleAlbedo, color: 0xc2dfd0, roughness: 0.58, metalness: 0.2 }),
      rock: new THREE.MeshStandardMaterial({
        map: map.id === 'altus' ? tex.basaltAlbedo : tex.slateAlbedo,
        bumpMap: tex.stoneBump, bumpScale: 0.1,
        color: map.id === 'altus' ? 0x6b564a : 0x64746b, roughness: 0.88, metalness: 0.06,
      }),
      ridge: new THREE.MeshStandardMaterial({ map: tex.altusAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.08, color: 0xc98f3c, roughness: 0.84, metalness: 0.08 }),
      fortress: new THREE.MeshStandardMaterial({ map: tex.altusAlbedo, bumpMap: tex.stoneBump, bumpScale: 0.07, roughness: 0.72, metalness: 0.16 }),
      gold_spawn: new THREE.MeshStandardMaterial({ map: tex.altusAlbedo, color: 0xd8b77c, roughness: 0.58, metalness: 0.28 }),
    };

    const stiltTransforms = [];
    const railPostTransforms = [];
    const isWoodBiome = map.id === 'village';
    const pillarFloorY = map.hasBottomVoid ? -6.5 : (map.lavaPit ? -1.2 : 0);

    // 4. Build 3D Sloped & Solid Platforms 1:1 with Physics!
    map.platforms.forEach((p) => {
      const dx = p.x2 - p.x1;
      const dy = p.y2 - p.y1;
      const lenM = Math.hypot(dx, dy) * METER_SCALE;
      const thM = (p.thickness || 22) * METER_SCALE;
      const depthM = 3.25;

      const midX = ((p.x1 + p.x2) * 0.5) * METER_SCALE;
      const midTopY = (GROUND_Y - (p.y1 + p.y2) * 0.5) * METER_SCALE;
      const angle = Math.atan2(-dy, dx);

      const mat = deckMats[p.kind] || deckMats.log;
      const deckGroup = new THREE.Group();
      deckGroup.position.set(midX, midTopY, 0);
      deckGroup.rotation.z = angle;

      // Exact top at local y = 0, exact bottom at local y = -thM -> matches solid physics 1:1!
      const slab = new THREE.Mesh(new THREE.BoxGeometry(lenM, thM, depthM), mat);
      slab.position.set(0, -thM * 0.5, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      deckGroup.add(slab);

      // Crisp dark beveled trim rim along front & underside so solid beams read super clearly!
      const trimMat = new THREE.MeshStandardMaterial({
        color: isWoodBiome ? 0x452a15 : (map.id === 'altus' ? 0xdba33e : (map.id === 'erdtree' ? 0x3f6e5b : 0x2a354d)),
        roughness: 0.58,
        metalness: isWoodBiome ? 0.08 : 0.36,
      });
      const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(lenM + 0.08, thM * 0.36, 0.24), trimMat);
      frontTrim.position.set(0, -thM * 0.18, depthM * 0.5 + 0.06);
      deckGroup.add(frontTrim);

      const underTrim = new THREE.Mesh(new THREE.BoxGeometry(lenM - 0.1, 0.12, depthM + 0.08), trimMat);
      underTrim.position.set(0, -thM + 0.04, 0);
      deckGroup.add(underTrim);

      // Rear decorative railing along back edge (z = -1.45, behind characters!)
      if (p.railing) {
        const railBeam = new THREE.Mesh(new THREE.BoxGeometry(lenM, 0.14, 0.14), trimMat);
        railBeam.position.set(0, 0.85, -depthM * 0.44);
        deckGroup.add(railBeam);
        const railMid = new THREE.Mesh(new THREE.BoxGeometry(lenM, 0.09, 0.1), trimMat);
        railMid.position.set(0, 0.45, -depthM * 0.44);
        deckGroup.add(railMid);
      }

      root.add(deckGroup);

      // Collect support stilts / stone viaduct piers plunging cleanly to ground/lava/abyss
      const count = Math.max(2, Math.floor(lenM / 4.4) + 1);
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0.5 : i / (count - 1);
        const wx2d = p.x1 + 26 + frac * (dx - 52);
        const topY = (GROUND_Y - getPlatformYAt(p, wx2d)) * METER_SCALE - thM;
        const botY = pillarFloorY;
        const h = topY - botY;
        if (h > 0.45) {
          const xM = wx2d * METER_SCALE;
          stiltTransforms.push({ x: xM, y: botY + h * 0.5, z: -1.18, h, lean: isWoodBiome ? (i % 2 === 0 ? -0.05 : 0.05) : 0 });
          stiltTransforms.push({ x: xM, y: botY + h * 0.5, z: 1.18, h, lean: isWoodBiome ? (i % 2 === 0 ? 0.05 : -0.05) : 0 });
        }
      }

      if (p.railing) {
        const rc = Math.max(2, Math.floor(lenM / 1.45));
        for (let r = 0; r <= rc; r++) {
          const wx2d = p.x1 + 14 + (r / rc) * (dx - 28);
          const wy = (GROUND_Y - getPlatformYAt(p, wx2d)) * METER_SCALE;
          railPostTransforms.push({ x: wx2d * METER_SCALE, y: wy + 0.48, z: -depthM * 0.44 });
        }
      }
    });

    // Instanced Support Columns / Stilts (1 draw call!)
    if (stiltTransforms.length > 0) {
      const postGeo = isWoodBiome
        ? new THREE.CylinderGeometry(0.14, 0.19, 1, 7)
        : new THREE.BoxGeometry(0.48, 1, 0.48);
      const postMat = isWoodBiome
        ? new THREE.MeshStandardMaterial({ color: 0x573b24, roughness: 0.9, metalness: 0.04 })
        : new THREE.MeshStandardMaterial({
          map: map.id === 'altus' ? tex.basaltAlbedo : tex.slateAlbedo,
          color: map.id === 'erdtree' ? 0x6b8779 : (map.id === 'altus' ? 0x574538 : 0x3c4b66),
          roughness: 0.82,
        });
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

    // Instanced Railing Posts (1 draw call!)
    if (railPostTransforms.length > 0) {
      const rGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.96, 6);
      const rMat = new THREE.MeshStandardMaterial({
        color: isWoodBiome ? 0x6b4728 : (map.id === 'altus' ? 0xa37a38 : 0x64748b),
        roughness: 0.8,
      });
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

    // 5. Spawn Protection Walls (Exact 1:1 with map.spawnWalls)
    map.spawnWalls.forEach(w => {
      const wM = w.w * METER_SCALE;
      const hM = w.h * METER_SCALE;
      const cx = (w.x + w.w * 0.5) * METER_SCALE;
      const cy = (GROUND_Y - (w.y + w.h * 0.5)) * METER_SCALE;

      const wallMat = new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, color: 0x64748b, roughness: 0.48, metalness: 0.45 });
      const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(wM, hM, 3.0), wallMat);
      wallMesh.position.set(cx, cy, 0);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      root.add(wallMesh);

      const runeCol = w.side === 'blue' ? 0x38bdf8 : 0xfb7185;
      const runeMat = new THREE.MeshStandardMaterial({ color: runeCol, emissive: runeCol, emissiveIntensity: 1.9, roughness: 0.2 });
      const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(wM * 0.36, hM * 0.72, 3.16), runeMat);
      runeStrip.position.set(cx, cy, 0);
      root.add(runeStrip);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(wM + 0.18, 0.22, 3.2), wallMat);
      cap.position.set(cx, cy + hM * 0.5 + 0.08, 0);
      root.add(cap);
    });

    // 6. 3D Wind-Rune Jump Pads — EXACT jp.y elevation (works on solid decks over Abyss & Lava!)
    map.jumpPads.forEach(jp => {
      const xM = jp.x * METER_SCALE;
      const yM = (GROUND_Y - jp.y) * METER_SCALE;
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.12, 0.26, 8), baseMat);
      base.position.set(xM, yM + 0.13, 0);
      root.add(base);

      const glowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2, roughness: 0.2 });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.1, 12), glowMat);
      core.position.set(xM, yM + 0.27, 0);
      root.add(core);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.74, 0.06, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(xM, yM + 0.55, 0);
      root.add(ring);
      this.animatedRefs.push({ type: 'jumppad_ring', mesh: ring, baseY: yM + 0.36 });
    });

    // 7. Monumental Biome-Specific 3D Architecture & Scenery!
    if (map.id === 'village') this.buildVillageScenery(root, map, tex, worldWM);
    else if (map.id === 'liurnia') this.buildLiurniaScenery(root, tex, worldWM);
    else if (map.id === 'erdtree') this.buildErdtreeScenery(root, tex, worldWM);
    else if (map.id === 'altus') this.buildAltusScenery(root, tex, worldWM);
  }

  // =========================================================================
  // BIOME 1: Làng Cổ Thần Rừng (SFH Remastered Lagoon Village)
  // =========================================================================
  buildVillageScenery(root, map, tex, worldWM) {
    const waterMat = createWaterShaderMaterial();
    const water = new THREE.Mesh(new THREE.PlaneGeometry(worldWM + 90, 52, 48, 12), waterMat);
    water.rotation.x = -Math.PI * 0.5;
    water.position.set(worldWM * 0.5, 0.25, -26);
    root.add(water);
    this.animatedRefs.push({ type: 'shader_time', mat: waterMat });

    // Distant Misty Lagoon Atolls with Sand Banks & Lush Hills
    const islandMat = new THREE.MeshStandardMaterial({ color: 0x4ca38f, roughness: 0.92 });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6d3a3, roughness: 0.9 });
    [12, 34, 58, 84].forEach((ix, idx) => {
      const sand = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 9.8, 1.2, 10), sandMat);
      sand.position.set(ix, 0.4, -33 - (idx % 2) * 8);
      root.add(sand);
      const hill = new THREE.Mesh(new THREE.ConeGeometry(7.5, 10 + (idx % 3) * 3.5, 9), islandMat);
      hill.position.set(ix, 4.8, -34 - (idx % 2) * 8);
      root.add(hill);
    });

    // Giant Framing Jungle Trees on Left & Right edges
    const barkMat = new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, color: 0x5c3e26, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2c6836, roughness: 0.85 });
    [-1.5, worldWM + 1.5].forEach(ex => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.8, 34, 9), barkMat);
      trunk.position.set(ex, 16, -3.5);
      trunk.castShadow = true;
      root.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(8.2, 1), leafMat);
      crown.position.set(ex + (ex < 10 ? 3.8 : -3.8), 28, -4);
      root.add(crown);
    });

    // Proportioned 3D SFH Thatched Stilt Huts behind playable bridge (z = -3.8)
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

      const wallH = hM * 0.56;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(wM * 0.84, wallH, 4.2), hutWallMat);
      cabin.position.set(0, wallH * 0.5, 0);
      cabin.castShadow = true;
      cabin.receiveShadow = true;
      hutGroup.add(cabin);

      // Doorway sized naturally for 1.78m characters!
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.75, 0.25), doorMat);
      door.position.set(0, 1.38, 2.08);
      hutGroup.add(door);
      const slitMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.45 });
      [-0.45, 0.45].forEach(ox => {
        const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.8), slitMat);
        slit.position.set(ox, 1.45, 2.22);
        hutGroup.add(slit);
      });

      const roof = new THREE.Mesh(new THREE.ConeGeometry(wM * 0.70, hM * 0.54, 4), roofMat);
      roof.rotation.y = Math.PI * 0.25;
      roof.scale.set(1.0, 1.0, 0.68);
      roof.position.set(0, wallH + hM * 0.24, 0);
      roof.castShadow = true;
      hutGroup.add(roof);

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), lanternMat);
      lantern.position.set(wM * 0.34, wallH * 0.72, 2.35);
      hutGroup.add(lantern);

      const bannerMat = new THREE.MeshStandardMaterial({ color: hut.side === 'blue' ? 0x2563eb : 0xdc2626, roughness: 0.8 });
      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.08), bannerMat);
      banner.position.set(-wM * 0.34, wallH * 0.62, 2.2);
      hutGroup.add(banner);

      root.add(hutGroup);
    });

    // Iconic SFH Swinging Boulder Counterweight hanging cleanly below Central Watchtower (y = 520!)
    const rockPivot = new THREE.Group();
    const towerY = (GROUND_Y - 520) * METER_SCALE - 0.65;
    rockPivot.position.set(1700 * METER_SCALE, towerY, -0.8);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 6), new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.9 }));
    rope.position.y = -2.2;
    rockPivot.add(rope);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c4f42, roughness: 0.92 });
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), rockMat);
    boulder.position.y = -4.6;
    boulder.castShadow = true;
    rockPivot.add(boulder);
    root.add(rockPivot);
    this.animatedRefs.push({ type: 'pendulum', mesh: rockPivot });
  }

  // =========================================================================
  // BIOME 2: Học Viện Sương Mù (Elden-Ring-01.jpg Raya Lucaria Cathedral + Twin Golden Erdtrees!)
  // =========================================================================
  buildLiurniaScenery(root, tex, worldWM) {
    const gothMat = new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, color: 0x5c6e8f, roughness: 0.78, metalness: 0.12 });
    const darkSpireMat = new THREE.MeshStandardMaterial({ color: 0x2f3b54, roughness: 0.75, metalness: 0.22 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 2.2 });

    // 1. Colossal Multi-Spire Gothic Academy Cathedral rising out of the misty valley!
    const academy = new THREE.Group();
    academy.position.set(worldWM * 0.5, -2.5, -26);

    // Craggy rock island foundation under the Cathedral
    const rockBase = new THREE.Mesh(new THREE.ConeGeometry(19, 14, 7), new THREE.MeshStandardMaterial({ color: 0x303b52, roughness: 0.94 }));
    rockBase.position.set(0, 4, -1);
    academy.add(rockBase);

    // Grand Cathedral Nave & Layered Gothic Wings
    const nave = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 8), gothMat);
    nave.position.set(0, 12, 0);
    academy.add(nave);

    // Clustered Raya Lucaria Needle Spires (tall central steeple + terraced gothic towers!)
    const spires = [
      [0, 34, 3.0, 16],
      [-5.2, 27, 2.2, 12], [5.2, 27, 2.2, 12],
      [-10.2, 21, 1.9, 10], [10.2, 21, 1.9, 10],
      [-14.5, 16, 1.6, 8], [14.5, 16, 1.6, 8],
    ];
    spires.forEach(([ox, h, r, coneH]) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 8), gothMat);
      body.position.set(ox, h * 0.5 + 4, 0);
      academy.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.18, coneH, 8), darkSpireMat);
      roof.position.set(ox, h + 4 + coneH * 0.5, 0);
      academy.add(roof);
      // Glowing arched Glintstone Cathedral Windows
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.6, 0.25), winMat);
      win.position.set(ox, h * 0.68 + 4, r * 0.92);
      academy.add(win);
    });
    root.add(academy);

    // 2. Twin Radiant Glowing Golden Minor Erdtrees on High Flanking Cliffs (Left & Right!)
    const goldLeaf = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.85, roughness: 0.35 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c531c, roughness: 0.9 });
    const cliffMat = new THREE.MeshStandardMaterial({ map: tex.slateAlbedo, color: 0x35425e, roughness: 0.92 });
    [15, worldWM - 15].forEach((tx, idx) => {
      const cliff = new THREE.Mesh(new THREE.ConeGeometry(10.5, 22, 6), cliffMat);
      cliff.position.set(tx, 5 + idx * 1.5, -28);
      root.add(cliff);

      const tg = new THREE.Group();
      tg.position.set(tx, 16 + idx * 1.8, -27);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.65, 9.5, 7), trunkMat);
      tg.add(tr);
      [[0, 6.2, 4.8], [-2.8, 5.2, 3.2], [2.8, 5.4, 3.2]].forEach(([bx, by, br]) => {
        const can = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), goldLeaf);
        can.position.set(bx, by, 0);
        tg.add(can);
      });
      root.add(tg);
    });

    // 3. Distant Ruined Stone Viaduct Arch on Right Ridge (from Elden-Ring-01.jpg!)
    const archGroup = new THREE.Group();
    archGroup.position.set(worldWM - 7, 9, -20);
    const pierL = new THREE.Mesh(new THREE.BoxGeometry(3.5, 15, 3.5), gothMat);
    const pierR = new THREE.Mesh(new THREE.BoxGeometry(3.5, 15, 3.5), gothMat);
    pierR.position.x = 7.5;
    const span = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.2, 3.8), gothMat);
    span.position.set(3.75, 7.2, 0);
    archGroup.add(pierL, pierR, span);
    root.add(archGroup);

    // 4. Jagged Leaning Dark Slate Crags & Autumn Amber Canyon Shrubs (InstancedMesh!)
    const cragGeo = new THREE.ConeGeometry(2.8, 16, 5);
    const cragInst = new THREE.InstancedMesh(cragGeo, cliffMat, 14);
    for (let i = 0; i < 14; i++) {
      const sideX = i < 7 ? (2 + i * 5.2) : (worldWM - 2 - (i - 7) * 5.2);
      _dummy.position.set(sideX, 3.5 + (i % 3) * 2.2, -12 - (i % 3) * 5);
      _dummy.rotation.set(0, i * 0.7, i < 7 ? -0.22 : 0.22);
      _dummy.scale.set(0.8 + (i % 3) * 0.28, 0.75 + (i % 4) * 0.25, 0.85);
      _dummy.updateMatrix();
      cragInst.setMatrixAt(i, _dummy.matrix);
    }
    cragInst.instanceMatrix.needsUpdate = true;
    root.add(cragInst);

    const bushGeo = new THREE.DodecahedronGeometry(0.95, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0xe6840b, roughness: 0.85 });
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, 22);
    for (let i = 0; i < 22; i++) {
      _dummy.position.set(4 + i * 4.3, 1.8 + (i % 3) * 1.4, -7.5 - (i % 3) * 3.5);
      _dummy.rotation.set(0, i * 0.8, 0);
      _dummy.scale.setScalar(0.7 + (i % 4) * 0.26);
      _dummy.updateMatrix();
      bushInst.setMatrixAt(i, _dummy.matrix);
    }
    bushInst.instanceMatrix.needsUpdate = true;
    root.add(bushInst);
  }

  // =========================================================================
  // BIOME 3: Thánh Địa Cây Thần (images.jpg Colossal Golden Erdtree + God-Rays + Drifting Leaves!)
  // =========================================================================
  buildErdtreeScenery(root, tex, worldWM) {
    const erdGroup = new THREE.Group();
    erdGroup.position.set(worldWM * 0.5, 0, -25);

    // Massive Fluted Trunk flaring into Gnarled Roots + Luminous Golden Bark Fissures
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x3b6355, emissive: 0xfde047, emissiveIntensity: 0.45, roughness: 0.72,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 11.2, 32, 14), trunkMat);
    trunk.position.y = 14.5;
    erdGroup.add(trunk);

    // Flaring Gnarled Root Buttresses
    for (let r = 0; r < 6; r++) {
      const ang = (r / 6) * Math.PI * 2;
      const rootLimb = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.2, 13, 7), trunkMat);
      rootLimb.position.set(Math.cos(ang) * 7.2, 4.2, Math.sin(ang) * 4.5);
      rootLimb.rotation.z = -Math.cos(ang) * 0.52;
      erdGroup.add(rootLimb);
    }

    // Spreading Golden Filigree Branches & Radiant Multi-Layer Canopy!
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.6, roughness: 0.35,
    });
    const canopyOuterMat = new THREE.MeshStandardMaterial({
      color: 0xd9a82b, emissive: 0xb45309, emissiveIntensity: 0.75, roughness: 0.5,
    });
    [[-18, 30, 10.5], [-9, 35, 12.5], [0, 38, 14.5], [9, 35, 12.5], [18, 30, 10.5]].forEach(([ox, oy, r], idx) => {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), idx === 2 ? canopyMat : canopyOuterMat);
      b.position.set(ox, oy, (idx % 2) * 1.5);
      erdGroup.add(b);
    });

    // Feathered Custom GLSL Diagonal Volumetric God-Rays fanning cleanly down!
    const rayMat = createGodRayMaterial(0xfef9c3, 0.24);
    this.animatedRefs.push({ type: 'shader_time', mat: rayMat });
    for (let i = -5; i <= 5; i++) {
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 52), rayMat);
      ray.position.set(i * 6.0, 21, 3.5);
      ray.rotation.z = -i * 0.105;
      erdGroup.add(ray);
    }
    root.add(erdGroup);

    // Ruined Fluted Mossy Marble Temple Colonnades + Architraves flanking Left & Right!
    const colGeo = new THREE.CylinderGeometry(0.75, 0.88, 1, 10);
    const colMat = new THREE.MeshStandardMaterial({ map: tex.marbleAlbedo, roughness: 0.7 });
    const cols = [5, 9.5, 14, 18.5, 24, worldWM - 24, worldWM - 18.5, worldWM - 14, worldWM - 9.5, worldWM - 5];
    const colInst = new THREE.InstancedMesh(colGeo, colMat, cols.length);
    cols.forEach((cx, i) => {
      const h = 8.5 + (i % 3) * 3.2;
      _dummy.position.set(cx, h * 0.5, -10 - (i % 2) * 3);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, h, 1);
      _dummy.updateMatrix();
      colInst.setMatrixAt(i, _dummy.matrix);
    });
    colInst.instanceMatrix.needsUpdate = true;
    root.add(colInst);

    // Temple lintel beams crowning left & right colonnades
    [11.5, worldWM - 11.5].forEach(lx => {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(15, 1.3, 2.4), colMat);
      lintel.position.set(lx, 12.2, -11);
      root.add(lintel);
    });

    // Slowly Drifting Golden Erdtree Petals (InstancedMesh, 1 draw call!)
    const leafGeo = new THREE.PlaneGeometry(0.24, 0.14);
    const leafMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const leafCount = 55;
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    leafInst.frustumCulled = false;
    root.add(leafInst);
    this.animatedRefs.push({ type: 'golden_leaves', inst: leafInst, count: leafCount, worldWM });
  }

  // =========================================================================
  // BIOME 4: Cao Nguyên Hoàng Kim (x7camhijnxp81.jpg Peaks, Citadel, Spectral Banners + Volcano!)
  // =========================================================================
  buildAltusScenery(root, tex, worldWM) {
    // 1. Sharp Leaning Dark-Slate Volcanic Dragon-Tooth Peaks on Left (x7camhijnxp81.jpg!)
    const cragMat = new THREE.MeshStandardMaterial({ map: tex.basaltAlbedo, color: 0x3b3328, roughness: 0.92 });
    [[7, 30, 8.2], [16, 25, 6.8], [25, 20, 6.0], [34, 15, 5.2], [43, 11, 4.4]].forEach(([mx, h, r]) => {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), cragMat);
      peak.position.set(mx, h * 0.45, -24);
      peak.rotation.z = -0.32; // iconic sharp volcanic lean!
      root.add(peak);
    });

    // 2. Glowing Distant Minor Erdtree in Right-Center Valley Mist
    const treeG = new THREE.Group();
    treeG.position.set(worldWM * 0.68, 7, -34);
    const trk = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.6, 10, 7), new THREE.MeshStandardMaterial({ color: 0x7c531c, roughness: 0.9 }));
    const can = new THREE.Mesh(
      new THREE.DodecahedronGeometry(6.2, 1),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.35, roughness: 0.4 })
    );
    can.position.y = 6.5;
    treeG.add(trk, can);
    root.add(treeG);

    // 3. Fortified Golden Citadel Castle Perched on Right Ridge!
    const fortMat = new THREE.MeshStandardMaterial({ map: tex.altusAlbedo, color: 0x755d3b, roughness: 0.8 });
    const citadel = new THREE.Group();
    citadel.position.set(worldWM - 15, 0, -21);
    const keep = new THREE.Mesh(new THREE.BoxGeometry(26, 17, 7), fortMat);
    keep.position.y = 8.5;
    citadel.add(keep);
    [-11, -3, 6, 12].forEach((tx, idx) => {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 21 + (idx % 2) * 4, 8), fortMat);
      tw.position.set(tx, 10.5 + (idx % 2) * 2, 1.5);
      citadel.add(tw);
    });
    root.add(citadel);

    // 4. Tall Glowing Translucent Golden Spectral Banner Obelisks with Diamond Crests!
    const bannerMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3, transparent: true, opacity: 0.34,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const crestMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true,
    });
    [[60, 22], [74, 27], [86, 21]].forEach(([bx, h], idx) => {
      const g = new THREE.Group();
      g.position.set(bx, 3.5, -14 - idx * 2);
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.3, h), bannerMat.clone());
      beam.position.y = h * 0.5;
      const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), crestMat);
      diamond.position.y = h + 1.4;
      g.add(beam, diamond);
      root.add(g);
      this.animatedRefs.push({ type: 'pulse_opacity', mesh: beam, phase: idx * 1.4, base: 0.28, amp: 0.14 });
    });

    // 5. Instanced Autumn Rust-Orange & Golden Pine Trees lining safe highlands!
    const pineGeo = new THREE.ConeGeometry(1.35, 5.8, 6);
    const pineMat = new THREE.MeshStandardMaterial({ color: 0xc2650e, roughness: 0.84 });
    const pinePositions = [];
    for (let i = 0; i < 24; i++) {
      const px = 2 + i * 4.0;
      // Keep pines behind the lava caldera on the misty back slope, and closer on shores
      const pz = (px > 30 && px < 64) ? (-14 - (i % 3) * 3) : (-5.5 - (i % 4) * 2.4);
      pinePositions.push({ x: px, z: pz, s: 0.78 + (i % 3) * 0.28 });
    }
    const pineInst = new THREE.InstancedMesh(pineGeo, pineMat, pinePositions.length);
    pinePositions.forEach((p, i) => {
      _dummy.position.set(p.x, 2.7 * p.s, p.z);
      _dummy.rotation.set(0, i * 0.5, 0);
      _dummy.scale.setScalar(p.s);
      _dummy.updateMatrix();
      pineInst.setMatrixAt(i, _dummy.matrix);
    });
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
        const cyc = (time * 1.6) % 1.1;
        ref.mesh.position.y = ref.baseY + cyc;
        ref.mesh.material.opacity = 1 - cyc / 1.1;
      } else if (ref.type === 'pulse_opacity') {
        const base = ref.base ?? 0.24;
        const amp = ref.amp ?? 0.14;
        ref.mesh.material.opacity = base + amp * Math.sin(time * 2.3 + ref.phase);
      } else if (ref.type === 'lava_light') {
        ref.light.intensity = 7.8 + Math.sin(time * 5.2) * 1.6 + Math.cos(time * 8.4) * 0.7;
      } else if (ref.type === 'lava_embers') {
        const span = ref.xMax - ref.xMin;
        for (let i = 0; i < ref.count; i++) {
          const prog = (time * (0.32 + (i % 5) * 0.08) + i * 0.237) % 1.0;
          const ex = ref.xMin + ((i * 7.31) % span) + Math.sin(time * 2.5 + i) * 0.65;
          const ey = -0.3 + prog * 11.5;
          const ez = -2.2 + (i % 5) * 1.1;
          const sc = Math.sin(prog * Math.PI) * (0.7 + (i % 3) * 0.35);
          _dummy.position.set(ex, ey, ez);
          _dummy.rotation.set(time * 3 + i, time * 2, 0);
          _dummy.scale.setScalar(Math.max(0.01, sc));
          _dummy.updateMatrix();
          ref.inst.setMatrixAt(i, _dummy.matrix);
        }
        ref.inst.instanceMatrix.needsUpdate = true;
      } else if (ref.type === 'golden_leaves') {
        for (let i = 0; i < ref.count; i++) {
          const prog = (time * (0.09 + (i % 4) * 0.025) + i * 0.193) % 1.0;
          const lx = ((i * 9.73 + time * 1.2) % ref.worldWM);
          const ly = 28 - prog * 28.5;
          const lz = -16 + (i % 7) * 2.5;
          _dummy.position.set(lx, ly, lz);
          _dummy.rotation.set(time * 1.8 + i, time * 2.2, Math.sin(time + i));
          _dummy.scale.setScalar(0.8 + (i % 3) * 0.3);
          _dummy.updateMatrix();
          ref.inst.setMatrixAt(i, _dummy.matrix);
        }
        ref.inst.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
