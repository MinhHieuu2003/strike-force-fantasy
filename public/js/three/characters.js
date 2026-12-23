// 4 Full 3D Articulated Procedural Character Models (Vanguard, Mage, Archer, Cleric)
// Follows threejs-graphics skill standards:
// - Proper hierarchical joint pivots (pelvis, torso, headPivot, shoulders, hips, weaponSockets)
// - Stylized silhouettes using CapsuleGeometry, ExtrudeGeometry, LatheGeometry, TubeGeometry
// - Differentiated PBR roughness/metalness + team-colored accents + Q empower weapon flame glow
// - Smooth damped animation state machine (THREE.MathUtils.damp) & safe GPU disposal

import * as THREE from 'three';
import { GROUND_Y, METER_SCALE, CLASSES } from '../constants.js';
import { state } from '../state.js';
import { disposeObject3D } from './textures.js';

function createFresnelMat(colorHex, power = 2.4, opacity = 0.8) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uPower: { value: power },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uOpacity;
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), uPower);
        float pulse = 0.82 + 0.18 * sin(uTime * 5.0);
        gl_FragColor = vec4(uColor * (1.35 * pulse), clamp(f * uOpacity + 0.12, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

// Build ExtrudeGeometry beveled kite/tower shield
function makeShieldGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.26, 0.42);
  s.lineTo(0.26, 0.42);
  s.lineTo(0.28, -0.10);
  s.lineTo(0.0, -0.48);
  s.lineTo(-0.28, -0.10);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
}

// Build ExtrudeGeometry beveled broadsword blade
function makeSwordBladeGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.075, 0);
  s.lineTo(0.075, 0);
  s.lineTo(0.055, 0.82);
  s.lineTo(0, 1.02);
  s.lineTo(-0.055, 0.82);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1 });
}

// Build curved recurve bow using TubeGeometry
function makeBowArcGeo(halfH = 0.56, bend = 0.28) {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, -halfH, 0),
    new THREE.Vector3(0, 0, bend),
    new THREE.Vector3(0, halfH, 0)
  );
  return new THREE.TubeGeometry(curve, 16, 0.038, 7, false);
}

// Build articulated procedural rig (+Y up, local +Z forward, height ~1.78m)
function createHeroRig(cls, team) {
  const root = new THREE.Group();
  const teamCol = team === 'blue' ? 0x2563eb : 0xdc2626;
  const teamGlow = team === 'blue' ? 0x38bdf8 : 0xfb7185;

  // Ground team footprint ring (y = 0.03)
  const ringMat = new THREE.MeshBasicMaterial({
    color: teamGlow, transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide,
  });
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.58, 22), ringMat);
  groundRing.rotation.x = -Math.PI * 0.5;
  groundRing.position.y = 0.03;
  root.add(groundRing);

  const rigRoot = new THREE.Group();
  root.add(rigRoot);

  // Palette & PBR Materials per Class
  const mats = {
    steel: new THREE.MeshStandardMaterial({ color: 0xb8c5d6, roughness: 0.28, metalness: 0.82 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.72 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26, metalness: 0.88 }),
    teamCloth: new THREE.MeshStandardMaterial({ color: teamCol, roughness: 0.82, metalness: 0.04 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.72, metalness: 0.06 }),
    darkFabric: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.02 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xe6bc96, roughness: 0.72, metalness: 0.02 }),
    whiteArmor: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.18 }),
    mageCloth: new THREE.MeshStandardMaterial({ color: team === 'blue' ? 0x4c1d95 : 0x7f1d1d, roughness: 0.84, metalness: 0.05 }),
    rangerCloth: new THREE.MeshStandardMaterial({ color: team === 'blue' ? 0x166534 : 0x7c2d12, roughness: 0.84, metalness: 0.04 }),
    emissiveCyan: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.0, roughness: 0.2 }),
    emissiveGold: new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 2.0, roughness: 0.2 }),
    emissiveGreen: new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.8, roughness: 0.2 }),
    empowerAura: new THREE.MeshBasicMaterial({
      color: 0xfde047, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  };

  // --- PELVIS & LEGS (y = 0.72 so boots touch exact y = 0!) ---
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.72, 0);
  rigRoot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.26, 0.14, 10), mats.darkFabric);
  pelvis.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), mats.gold);
  buckle.position.set(0, 0, 0.22);
  pelvis.add(buckle);

  const legMat = cls === 'cleric' ? new THREE.MeshStandardMaterial({ color: 0x4d5d46, roughness: 0.82 }) : mats.darkFabric;
  const bootMat = cls === 'archer' ? mats.leather : mats.steelDark;

  const makeLeg = (xOff) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, -0.04, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.26, 6, 8), legMat);
    thigh.position.set(0, -0.22, 0);
    thigh.castShadow = true;
    hip.add(thigh);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), cls === 'vanguard' ? mats.steel : mats.steelDark);
    knee.position.set(0, -0.36, 0.05);
    hip.add(knee);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.30), bootMat);
    boot.position.set(0, -0.56, 0.05);
    boot.castShadow = true;
    hip.add(boot);
    pelvis.add(hip);
    return hip;
  };
  const leftHip = makeLeg(0.145);
  const rightHip = makeLeg(-0.145);

  // --- TORSO ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.06, 0);
  pelvis.add(torso);

  const torsoMat = cls === 'vanguard' ? mats.steel : (cls === 'mage' ? mats.mageCloth : (cls === 'cleric' ? mats.whiteArmor : mats.rangerCloth));
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.28, 8, 12), torsoMat);
  chest.position.set(0, 0.30, 0);
  chest.scale.set(1.08, 1.0, 0.88);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Class Chest Accents & Back Gear
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.50, -0.22);
  torso.add(capePivot);
  let floatingOrb = null;

  if (cls === 'vanguard') {
    // Royal team tabard + heavy flowing cape
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.08), mats.teamCloth);
    tabard.position.set(0, 0.26, 0.24);
    torso.add(tabard);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.78, 0.05), mats.teamCloth);
    cape.position.set(0, -0.36, -0.06);
    cape.rotation.x = 0.14;
    cape.castShadow = true;
    capePivot.add(cape);
  } else if (cls === 'mage') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.82, 0.05), mats.mageCloth);
    cape.position.set(0, -0.38, -0.06);
    cape.rotation.x = 0.16;
    cape.castShadow = true;
    capePivot.add(cape);
    // Floating rotating blue mana crystal behind shoulder!
    floatingOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.emissiveCyan);
    floatingOrb.position.set(-0.32, 0.65, -0.28);
    torso.add(floatingOrb);
  } else if (cls === 'cleric') {
    // Iconic SFH Medic Homage: Chunky White-and-Gold Sacred Reliquary Backpack!
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.32), mats.whiteArmor);
    pack.position.set(0, 0.32, -0.32);
    pack.castShadow = true;
    torso.add(pack);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.34), mats.gold);
    trim.position.set(0, 0.56, -0.32);
    torso.add(trim);
    const crossMat = team === 'blue' ? mats.emissiveGreen : new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.5 });
    const cV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.05), crossMat);
    const cH = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.05), crossMat);
    cV.position.set(0, 0.28, -0.49);
    cH.position.set(0, 0.28, -0.49);
    torso.add(cV, cH);
  } else if (cls === 'archer') {
    // Chunky Leather Quiver overflowing with gold-fletched arrows!
    const quiver = new THREE.Group();
    quiver.position.set(0.06, 0.36, -0.28);
    quiver.rotation.z = -0.35;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.60, 8), mats.leather);
    tube.castShadow = true;
    quiver.add(tube);
    [-0.05, 0, 0.05].forEach((ax, i) => {
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 5), mats.gold);
      fletch.position.set(ax, 0.38 + (i % 2) * 0.03, (i - 1) * 0.03);
      quiver.add(fletch);
    });
    torso.add(quiver);
  }

  // --- HEAD PIVOT (Oversized SFH heroic proportion, total height ~1.78m!) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.64, 0);
  torso.add(headPivot);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), mats.skin);
  skull.position.y = 0.20;
  skull.castShadow = true;
  headPivot.add(skull);

  if (cls === 'vanguard') {
    // Steel Paladin Greathelm + Team Plume Crest + Glowing Cyan Visor Slit
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.44, 12), mats.steel);
    helm.position.y = 0.22;
    helm.castShadow = true;
    headPivot.add(helm);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.steel);
    dome.position.y = 0.42;
    headPivot.add(dome);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.46), mats.teamCloth);
    crest.position.set(0, 0.56, -0.02);
    headPivot.add(crest);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.08), mats.darkFabric);
    visor.position.set(0, 0.24, 0.26);
    headPivot.add(visor);
    const glowEyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.05), mats.emissiveCyan);
    glowEyes.position.set(0, 0.24, 0.29);
    headPivot.add(glowEyes);
  } else if (cls === 'mage') {
    // Dark tactical mask + glowing cyan eyes + Iconic Oversized Crooked Wizard Hat!
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.24, 10), mats.darkFabric);
    mask.position.y = 0.14;
    headPivot.add(mask);
    [-0.09, 0.09].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mats.emissiveCyan);
      eye.position.set(ex, 0.24, 0.24);
      headPivot.add(eye);
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.06, 14), mats.mageCloth);
    brim.position.y = 0.38;
    brim.castShadow = true;
    headPivot.add(brim);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.09, 12), mats.gold);
    band.position.y = 0.44;
    headPivot.add(band);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 10), mats.mageCloth);
    cone.position.set(0, 0.72, -0.06);
    cone.rotation.x = -0.28; // Crooked wizard tip!
    cone.castShadow = true;
    headPivot.add(cone);
  } else if (cls === 'cleric') {
    // Crisp White Armored Hood + Shadowed Goggles + White Face Mask + Gold Crest!
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 12), mats.whiteArmor);
    hood.position.set(0, 0.22, -0.02);
    hood.castShadow = true;
    headPivot.add(hood);
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.10), mats.darkFabric);
    goggles.position.set(0, 0.26, 0.25);
    headPivot.add(goggles);
    const faceMask = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.12), mats.whiteArmor);
    faceMask.position.set(0, 0.11, 0.23);
    headPivot.add(faceMask);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.06), mats.emissiveGreen);
    crest.position.set(0, 0.40, 0.26);
    headPivot.add(crest);
  } else if (cls === 'archer') {
    // Pointed Forest Ranger Hood + Shadowed Face + Glowing Amber Targeting Monocle!
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.56, 10), mats.rangerCloth);
    hood.position.set(0, 0.36, -0.05);
    hood.rotation.x = -0.22;
    hood.castShadow = true;
    headPivot.add(hood);
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.26, 10), mats.darkFabric);
    mask.position.y = 0.18;
    headPivot.add(mask);
    const monocle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.emissiveGold);
    monocle.position.set(-0.09, 0.24, 0.24);
    headPivot.add(monocle);
  }

  // --- LEFT & RIGHT SHOULDERS + MODULAR 3D WEAPON SOCKETS ---
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.34, 0.48, 0);
  torso.add(leftShoulder);
  const leftPauldron = new THREE.Mesh(
    new THREE.SphereGeometry(cls === 'vanguard' ? 0.19 : 0.13, 10, 10),
    cls === 'vanguard' ? mats.steel : torsoMat
  );
  leftShoulder.add(leftPauldron);
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 6, 8), torsoMat);
  leftArm.position.set(0, -0.22, 0.06);
  leftArm.rotation.x = -0.45;
  leftShoulder.add(leftArm);

  // Vanguard Tower Shield attached to Left Arm!
  let shieldGroup = null;
  if (cls === 'vanguard') {
    shieldGroup = new THREE.Group();
    shieldGroup.position.set(0.08, -0.24, 0.30);
    const shMesh = new THREE.Mesh(makeShieldGeo(), mats.teamCloth);
    shMesh.castShadow = true;
    const shTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.12), mats.steel);
    shTrim.position.set(0, 0.02, 0.02);
    shieldGroup.add(shMesh, shTrim);
    leftShoulder.add(shieldGroup);
  }

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-0.34, 0.48, 0);
  torso.add(rightShoulder);
  const rightPauldron = new THREE.Mesh(
    new THREE.SphereGeometry(cls === 'vanguard' ? 0.19 : 0.13, 10, 10),
    cls === 'vanguard' ? mats.steel : torsoMat
  );
  rightShoulder.add(rightPauldron);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 6, 8), torsoMat);
  rightArm.position.set(0, -0.18, 0.16);
  rightArm.rotation.x = -1.15;
  rightShoulder.add(rightArm);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.18, 0.36);
  rightShoulder.add(weaponSocket);

  // Build 3 Distinct 3D Weapons per Class!
  const weaponMeshes = [];
  const empowerGlowMeshes = [];

  if (cls === 'vanguard') {
    // 0: Broadsword
    const swordG = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 7), mats.leather);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.09), mats.gold);
    guard.position.y = 0.14;
    const blade = new THREE.Mesh(makeSwordBladeGeo(), mats.steel);
    blade.position.set(0, 0.17, -0.02);
    blade.castShadow = true;
    const swGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.05, 8), mats.empowerAura);
    swGlow.position.set(0, 0.68, 0);
    swGlow.visible = false;
    empowerGlowMeshes.push(swGlow);
    swordG.add(grip, guard, blade, swGlow);
    swordG.rotation.x = Math.PI * 0.42;
    weaponSocket.add(swordG);
    weaponMeshes.push(swordG);

    // 1: Long Steel Spear
    const spearG = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 2.05, 7), mats.leather);
    shaft.position.y = 0.55;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), mats.steel);
    tip.position.y = 1.72;
    tip.castShadow = true;
    const spGlow = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.65, 8), mats.empowerAura);
    spGlow.position.y = 1.70;
    spGlow.visible = false;
    empowerGlowMeshes.push(spGlow);
    spearG.add(shaft, tip, spGlow);
    spearG.rotation.x = Math.PI * 0.5;
    spearG.visible = false;
    weaponSocket.add(spearG);
    weaponMeshes.push(spearG);

    // 2: Colossal War Hammer
    const hamG = new THREE.Group();
    const hShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.32, 7), mats.leather);
    hShaft.position.y = 0.50;
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.62), mats.steel);
    hHead.position.y = 1.18;
    hHead.castShadow = true;
    const hBand = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.41, 0.14), mats.gold);
    hBand.position.y = 1.18;
    const hGlow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.50, 0.76), mats.empowerAura);
    hGlow.position.y = 1.18;
    hGlow.visible = false;
    empowerGlowMeshes.push(hGlow);
    hamG.add(hShaft, hHead, hBand, hGlow);
    hamG.rotation.x = Math.PI * 0.38;
    hamG.visible = false;
    weaponSocket.add(hamG);
    weaponMeshes.push(hamG);
  } else if (cls === 'mage') {
    const elemColors = [0xf97316, 0x38bdf8, 0xc084fc];
    elemColors.forEach((col, idx) => {
      const stG = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 1.55, 8), mats.mageCloth);
      shaft.position.y = 0.42;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 7, 14), mats.gold);
      ring.position.y = 1.24;
      const orbMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.4, roughness: 0.15 });
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 1), orbMat);
      orb.position.y = 1.24;
      stG.add(shaft, ring, orb);
      stG.rotation.x = Math.PI * 0.45;
      stG.visible = idx === 0;
      weaponSocket.add(stG);
      weaponMeshes.push(stG);
    });
  } else if (cls === 'cleric') {
    const tomeColors = [0xfde047, 0x34d399, 0xc084fc];
    tomeColors.forEach((col, idx) => {
      const tG = new THREE.Group();
      tG.position.set(0, 0.08, 0.36);
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.06), mats.gold);
      const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.32, 0.05), mats.whiteArmor);
      pageL.position.set(-0.11, 0, 0.04); pageL.rotation.y = 0.25;
      const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.32, 0.05), mats.whiteArmor);
      pageR.position.set(0.11, 0, 0.04); pageR.rotation.y = -0.25;
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 8, 8),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
      );
      glow.position.set(0, 0, 0.14);
      tG.add(cover, pageL, pageR, glow);
      tG.visible = idx === 0;
      weaponSocket.add(tG);
      weaponMeshes.push(tG);
    });
  } else if (cls === 'archer') {
    // 0: Longbow
    const lbG = new THREE.Group();
    const lbArc = new THREE.Mesh(makeBowArcGeo(0.62, 0.30), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 }));
    const lbArr = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.86, 5), mats.emissiveGold);
    lbArr.rotation.x = Math.PI * 0.5; lbArr.position.z = 0.22;
    lbG.add(lbArc, lbArr);
    lbG.position.z = 0.16;
    weaponSocket.add(lbG);
    weaponMeshes.push(lbG);

    // 1: Heavy Crossbow
    const xbG = new THREE.Group();
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.68), mats.leather);
    const prod = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.07, 0.10), mats.steelDark);
    prod.position.z = 0.24;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 5), new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xf43f5e, emissiveIntensity: 1.8 }));
    bolt.rotation.x = Math.PI * 0.5; bolt.position.set(0, 0.07, 0.18);
    xbG.add(stock, prod, bolt);
    xbG.position.z = 0.18;
    xbG.visible = false;
    weaponSocket.add(xbG);
    weaponMeshes.push(xbG);

    // 2: Compact Shortbow
    const sbG = new THREE.Group();
    const sbArc = new THREE.Mesh(makeBowArcGeo(0.42, 0.24), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 }));
    const sbArr = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.66, 5), mats.whiteArmor);
    sbArr.rotation.x = Math.PI * 0.5; sbArr.position.z = 0.16;
    sbG.add(sbArc, sbArr);
    sbG.position.z = 0.14;
    sbG.visible = false;
    weaponSocket.add(sbG);
    weaponMeshes.push(sbG);
  }

  // --- STATUS VFX ANCHOR (Spawn Gold Dome, Freeze Crystal Shell, Q Empower Body Aura) ---
  const vfxAnchor = new THREE.Group();
  vfxAnchor.position.set(0, 0.92, 0);
  root.add(vfxAnchor);

  const spawnDomeMat = createFresnelMat(0xfde047, 2.2, 0.85);
  const spawnDome = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 14), spawnDomeMat);
  spawnDome.visible = false;
  vfxAnchor.add(spawnDome);

  const freezeShell = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.08, 1),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.6, transparent: true, opacity: 0.52, roughness: 0.1, metalness: 0.2 })
  );
  freezeShell.scale.set(0.75, 1.05, 0.75);
  freezeShell.visible = false;
  vfxAnchor.add(freezeShell);

  const empowerBodyMat = createFresnelMat(0xfde047, 1.8, 0.9);
  const empowerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 1.85, 14, 1, true), empowerBodyMat);
  empowerBody.visible = false;
  vfxAnchor.add(empowerBody);

  // Collect all standard meshes for hit flash & Archer stealth transparency
  const bodyMeshes = [];
  rigRoot.traverse((o) => {
    if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
      bodyMeshes.push({ mesh: o, baseMat: o.material });
    }
  });

  return {
    cls, team, root, rigRoot, pelvis, torso, headPivot,
    leftShoulder, rightShoulder, leftHip, rightHip, capePivot,
    shieldGroup, weaponSocket, weaponMeshes, empowerGlowMeshes, floatingOrb,
    spawnDome, spawnDomeMat, freezeShell, empowerBody, empowerBodyMat,
    bodyMeshes, yawCurrent: team === 'blue' ? Math.PI * 0.5 : -Math.PI * 0.5,
  };
}

export class Character3DManager {
  constructor(scene) {
    this.scene = scene;
    this.rigs = new Map(); // hero.id -> rig
  }

  clearAll() {
    for (const rig of this.rigs.values()) {
      this.scene.remove(rig.root);
      disposeObject3D(rig.root);
    }
    this.rigs.clear();
  }

  syncHeroes(dt, time) {
    const activeIds = new Set();

    for (const h of state.heroes) {
      activeIds.add(h.id);
      let rig = this.rigs.get(h.id);
      // Recreate rig if class changed (e.g., Practice live class switcher!)
      if (rig && (rig.cls !== h.cls || rig.team !== h.team)) {
        this.scene.remove(rig.root);
        disposeObject3D(rig.root);
        this.rigs.delete(h.id);
        rig = null;
      }
      if (!rig) {
        rig = createHeroRig(h.cls, h.team);
        this.rigs.set(h.id, rig);
        this.scene.add(rig.root);
      }

      const isEnemy = state.myHero && h.team !== state.myHero.team;

      // v6 Archer Vô Hình: 100% invisible on enemy screens unless marked!
      if (h.cls === 'archer' && h.stealthMode === 'invisible' && isEnemy && h.marked <= 0) {
        rig.root.visible = false;
        continue;
      }
      rig.root.visible = true;

      // Stealth transparency handling
      let targetOpacity = 1.0;
      if (h.cls === 'archer' && h.marked <= 0) {
        if (h.stealthMode === 'invisible') targetOpacity = 0.36;
        else if (h.stealthMode === 'stealth') targetOpacity = isEnemy ? 0.16 : 0.56;
      }
      rig.bodyMeshes.forEach(({ mesh }) => {
        const mat = mesh.material;
        const needTrans = targetOpacity < 0.99;
        if (mat.transparent !== needTrans) { mat.transparent = needTrans; mat.needsUpdate = true; }
        mat.opacity = targetOpacity;
        if (h.hitFlash > 0) {
          mat.emissiveIntensity = Math.max(mat.emissiveIntensity || 0, 1.2);
          if (mat.emissive && mat.emissive.getHex() === 0) mat.emissive.setHex(0xffffff);
        } else if (mat.emissive && mat.emissive.getHex() === 0xffffff) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });

      // Exact 1:1 Position from 2D Physics (+Y up, ground at y = 0)
      const wx = h.x * METER_SCALE;
      const wy = (GROUND_Y - h.y) * METER_SCALE;
      rig.root.position.set(wx, wy, 0);

      // Facing yaw (or 360° Whirlwind Spin during Vanguard Sword R Stage 2!)
      if (h.swordSpinTimer > 0) {
        rig.yawCurrent += dt * 26;
      } else {
        const targetYaw = h.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        rig.yawCurrent = THREE.MathUtils.damp(rig.yawCurrent, targetYaw, 18, dt);
      }
      rig.rigRoot.rotation.y = rig.yawCurrent;

      // Switch active 3D weapon socket
      rig.weaponMeshes.forEach((wm, idx) => { wm.visible = idx === h.weaponIdx; });

      // Vanguard Q Empower glowing flames on ALL 3 weapons + body aura!
      const empowered = h.cls === 'vanguard' && h.qEmpowerTimer > 0;
      rig.empowerGlowMeshes.forEach(gm => {
        gm.visible = empowered;
        if (empowered) gm.scale.setScalar(0.95 + Math.sin(time * 16) * 0.15);
      });
      rig.empowerBody.visible = empowered;
      if (empowered) rig.empowerBodyMat.uniforms.uTime.value = time;

      // Spawn Prep Gold Dome & Freeze Ice Crystal Shell
      rig.spawnDome.visible = h.spawnPrepTimer > 0 && !h.downed;
      if (rig.spawnDome.visible) rig.spawnDomeMat.uniforms.uTime.value = time;
      rig.freezeShell.visible = h.freeze > 0 && !h.downed;

      // Downed collapse
      if (h.downed) {
        rig.rigRoot.rotation.x = THREE.MathUtils.damp(rig.rigRoot.rotation.x, -Math.PI * 0.48, 12, dt);
        rig.rigRoot.position.y = THREE.MathUtils.damp(rig.rigRoot.position.y, 0.25, 12, dt);
        continue;
      }

      // Archer Forward Somersault Roll
      if (h.rollTimer > 0) {
        const p = 1 - h.rollTimer / 0.32;
        rig.rigRoot.rotation.x = p * Math.PI * 2;
        rig.rigRoot.position.y = 0.55;
      } else {
        rig.rigRoot.rotation.x = THREE.MathUtils.damp(rig.rigRoot.rotation.x, 0, 16, dt);
        const isMoving = Math.abs(h.vx) > 22 && h.onGround && h.freeze <= 0 && h.spawnPrepTimer <= 0 && h.swordDashTimer <= 0;
        const bob = isMoving ? Math.abs(Math.sin(h.runPhase)) * 0.09 : Math.sin(time * 3.8 + h.id) * 0.025;
        const crouchY = h.crouching ? -0.34 : 0;
        rig.rigRoot.position.y = THREE.MathUtils.damp(rig.rigRoot.position.y, crouchY + bob, 16, dt);

        // Articulated Leg & Arm Run Cycle
        const stride = isMoving ? Math.sin(h.runPhase) * 0.78 : (h.crouching ? 0.55 : (!h.onGround ? 0.42 : 0.08));
        rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, stride, 16, dt);
        rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, -stride, 16, dt);

        // Torso forward lean (dramatic thrust lean during Sword R Dash!)
        const lean = h.swordDashTimer > 0 ? 0.52 : (isMoving ? 0.16 : (h.crouching ? 0.24 : 0.04));
        rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, lean, 14, dt);

        // Cape flutter & Mage floating crystal orbit
        rig.capePivot.rotation.x = 0.12 + (isMoving ? 0.42 : 0.05) + Math.sin(time * 7 + h.id) * 0.08;
        if (rig.floatingOrb) {
          rig.floatingOrb.position.y = 0.65 + Math.sin(time * 4.5) * 0.08;
          rig.floatingOrb.rotation.y = time * 2.5;
        }

        // 360° Aiming Pitch on Right Arm & Head!
        const localPitch = -Math.atan2(Math.sin(h.aimAngle), Math.abs(Math.cos(h.aimAngle)));
        rig.headPivot.rotation.x = THREE.MathUtils.damp(rig.headPivot.rotation.x, THREE.MathUtils.clamp(-localPitch * 0.35, -0.32, 0.32), 16, dt);

        const swing = h.attackAnim > 0 ? Math.sin((h.attackAnim / (h.attackAnimMax || 0.3)) * Math.PI) : 0;
        let armPitch = -localPitch;
        if (h.swordDashTimer > 0) armPitch = 0; // Sword held dead straight forward!
        else if (h.spearUltAiming) armPitch = -localPitch - 0.55 - h.spearUltCharge * 0.35; // Cocked back to hurl spear!
        else if (h.cls === 'vanguard') armPitch += -0.35 + swing * 1.65;
        else armPitch += swing * 0.35;
        rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, armPitch, 22, dt);

        // Vanguard Shield Block Left Arm Raise!
        if (rig.shieldGroup) {
          const blkX = h.blocking ? -0.95 : -0.25;
          rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, blkX, 18, dt);
          rig.shieldGroup.scale.setScalar(h.blocking ? 1.18 : 0.96);
        } else {
          rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, isMoving ? -stride * 0.7 : 0, 14, dt);
        }
      }
    }

    // Remove & dispose rigs for heroes no longer in match
    for (const [id, rig] of this.rigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        disposeObject3D(rig.root);
        this.rigs.delete(id);
      }
    }
  }
}
