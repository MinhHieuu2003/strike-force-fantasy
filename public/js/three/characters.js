// v7 Stylized 3D Articulated Character Models Matching Key Art (Vanguard, Mage, Archer, Cleric)
// - Bold comic-ink BackSide outline shells for crisp 2.5D SFH readability
// - Vanguard: Swept plume greathelm, cyan diamond shoulder runes, Tower Shield + Fresnel barrier on block,
//             Sword (Q lunge + R horizontal 3s spin), Spear (Q 2s glow + Hold-R raise & throw anim), War Hammer
// - Mage    : Crooked purple hat w/ silver buckle, dark mask + cyan eyes, shoulder crystal + 2 hip mana flasks,
//             gold crescent-claw staves cradling faceted Fire/Ice/Lightning crystals
// - Cleric  : White-gold hood w/ forehead cross, bulky scroll-roll reliquary backpack, green crosses,
//             LEFT HAND logically cradling the open Holy Tome while RIGHT HAND channels spells!
// - Archer  : Ranger hood + goggles + 5-arrow quiver + cyan stealth Fresnel aura,
//             PROPER 2-HAND BOW RIG with dynamic 2-segment pulling bowstring & nocked arrow for Longbow & Shortbow!

import * as THREE from 'three';
import { GROUND_Y, METER_SCALE, CLASSES } from '../constants.js';
import { state } from '../state.js';
import { disposeObject3D, sharedAssets } from './textures.js';

// Shared Comic Ink Outline Material (BackSide shell, never disposed!)
const OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x10141f,
  side: THREE.BackSide,
});
sharedAssets.add(OUTLINE_MAT);

function addOutline(mesh, scale = 1.075, outlineList = null) {
  const out = new THREE.Mesh(mesh.geometry, OUTLINE_MAT);
  out.scale.setScalar(scale);
  mesh.add(out);
  if (outlineList) outlineList.push(out);
  return out;
}

function createFresnelMat(colorHex, power = 2.2, opacity = 0.85) {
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
        float pulse = 0.84 + 0.16 * sin(uTime * 5.2);
        gl_FragColor = vec4(uColor * (1.4 * pulse), clamp(f * uOpacity + 0.14, 0.0, 0.96));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

// Beveled Tall Tower Shield (matching Vanguard key art)
function makeTowerShieldGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.28, 0.46);
  s.quadraticCurveTo(0, 0.56, 0.28, 0.46);
  s.lineTo(0.28, -0.22);
  s.lineTo(0.0, -0.54);
  s.lineTo(-0.28, -0.22);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.075, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 2 });
}

// Broadsword Blade
function makeSwordBladeGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.08, 0);
  s.lineTo(0.08, 0);
  s.lineTo(0.06, 0.86);
  s.lineTo(0, 1.08);
  s.lineTo(-0.06, 0.86);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1 });
}

// Swept Horsehair Plume Crest for Vanguard Greathelm
function makePlumeGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.44, 0.06),
    new THREE.Vector3(0, 0.66, -0.05),
    new THREE.Vector3(0, 0.62, -0.28),
    new THREE.Vector3(0, 0.42, -0.44),
  ]);
  return new THREE.TubeGeometry(curve, 12, 0.095, 7, false);
}

// Recurve Bow Limb Geometry (Top & Bottom graceful recurve tips, grip at origin!)
function makeRecurveBowGeo(halfH = 0.66, bellyZ = 0.22, tipZ = -0.14) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -halfH, tipZ),
    new THREE.Vector3(0, -halfH * 0.52, bellyZ * 0.85),
    new THREE.Vector3(0, 0, bellyZ),
    new THREE.Vector3(0, halfH * 0.52, bellyZ * 0.85),
    new THREE.Vector3(0, halfH, tipZ),
  ]);
  return new THREE.TubeGeometry(curve, 22, 0.036, 7, false);
}

// Dynamic 2-segment bowstring mesh (3 vertices: top tip -> nock point -> bottom tip)
function makeDynamicBowstring(halfH, tipZ) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array([
    0, halfH, tipZ,
    0, 0, tipZ,
    0, -halfH, tipZ,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.92 });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  return { line, pos, halfH, tipZ };
}

// Build complete articulated 3D character rig (+Y up, local +Z forward, ~1.82m tall)
function createHeroRig(cls, team) {
  const root = new THREE.Group();
  const outlineMeshes = [];
  const teamCol = team === 'blue' ? 0x2563eb : 0xdc2626;
  const teamGlow = team === 'blue' ? 0x38bdf8 : 0xfb7185;

  // Ground team footprint ring
  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.58, 22),
    new THREE.MeshBasicMaterial({ color: teamGlow, transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide })
  );
  groundRing.rotation.x = -Math.PI * 0.5;
  groundRing.position.y = 0.03;
  root.add(groundRing);

  const rigRoot = new THREE.Group();
  root.add(rigRoot);

  // Differentiated PBR Materials matching key art palette
  const mats = {
    steel: new THREE.MeshStandardMaterial({ color: 0xc4d0df, roughness: 0.26, metalness: 0.82 }),
    steelMid: new THREE.MeshStandardMaterial({ color: 0x8b9bb0, roughness: 0.34, metalness: 0.76 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x3f4c5e, roughness: 0.40, metalness: 0.68 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xf5b324, roughness: 0.25, metalness: 0.88 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.90 }),
    teamCloth: new THREE.MeshStandardMaterial({ color: teamCol, roughness: 0.78, metalness: 0.05 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x6b3e1f, roughness: 0.72, metalness: 0.06 }),
    darkFabric: new THREE.MeshStandardMaterial({ color: 0x1c2434, roughness: 0.88, metalness: 0.03 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xe8be98, roughness: 0.72, metalness: 0.02 }),
    whiteArmor: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.14 }),
    creamRoll: new THREE.MeshStandardMaterial({ color: 0xeae2cf, roughness: 0.84, metalness: 0.02 }),
    olivePants: new THREE.MeshStandardMaterial({ color: 0x4b5c43, roughness: 0.84, metalness: 0.03 }),
    mageCloth: new THREE.MeshStandardMaterial({ color: team === 'blue' ? 0x5b21b6 : 0x881337, roughness: 0.80, metalness: 0.06 }),
    mageHat: new THREE.MeshStandardMaterial({ color: team === 'blue' ? 0x6d28d9 : 0x9f1239, roughness: 0.76, metalness: 0.06 }),
    rangerCloth: new THREE.MeshStandardMaterial({ color: team === 'blue' ? 0x2f6b47 : 0x7c3621, roughness: 0.82, metalness: 0.04 }),
    rangerHood: new THREE.MeshStandardMaterial({ color: team === 'blue' ? 0x387f54 : 0x92400e, roughness: 0.78, metalness: 0.04 }),
    emissiveCyan: new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 2.3, roughness: 0.18 }),
    emissiveGold: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.1, roughness: 0.2 }),
    emissiveGreen: new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 1.9, roughness: 0.2 }),
    emissiveRed: new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xf43f5e, emissiveIntensity: 2.2, roughness: 0.2 }),
    empowerAura: new THREE.MeshBasicMaterial({
      color: 0xfde047, transparent: true, opacity: 0.74,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
    spearChargeAura: new THREE.MeshBasicMaterial({
      color: 0xf43f5e, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  };

  // --- PELVIS & LEGS (y = 0.70 so chunky boots sit cleanly on y = 0!) ---
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.70, 0);
  rigRoot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.27, 0.15, 10), mats.leather);
  addOutline(belt, 1.07, outlineMeshes);
  pelvis.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.14), mats.gold);
  buckle.position.set(0, 0, 0.23);
  pelvis.add(buckle);

  // Cleric & Archer leather waist pouches
  if (cls === 'cleric' || cls === 'archer') {
    [-0.22, 0.22].forEach(px => {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.12), mats.leather);
      pouch.position.set(px, -0.02, 0.18);
      pelvis.add(pouch);
    });
  }

  // Mage iconic 2 hanging glowing blue glass mana flasks on hip!
  if (cls === 'mage') {
    [[-0.24, -0.14, 0.15], [-0.14, -0.18, 0.22]].forEach(([fx, fy, fz]) => {
      const flask = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.emissiveCyan);
      flask.position.set(fx, fy, fz);
      pelvis.add(flask);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6), mats.gold);
      cork.position.set(fx, fy + 0.08, fz);
      pelvis.add(cork);
    });
  }

  const legMat = cls === 'cleric' ? mats.olivePants : (cls === 'vanguard' ? mats.steelMid : mats.darkFabric);
  const bootMat = cls === 'vanguard' ? mats.steel : (cls === 'cleric' ? mats.whiteArmor : mats.leather);

  const makeLeg = (xOff) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, -0.04, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 6, 8), legMat);
    thigh.position.set(0, -0.21, 0);
    thigh.castShadow = true;
    addOutline(thigh, 1.09, outlineMeshes);
    hip.add(thigh);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), cls === 'cleric' ? mats.whiteArmor : mats.steel);
    knee.position.set(0, -0.35, 0.05);
    hip.add(knee);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.32), bootMat);
    boot.position.set(0, -0.54, 0.05);
    boot.castShadow = true;
    addOutline(boot, 1.08, outlineMeshes);
    hip.add(boot);
    pelvis.add(hip);
    return hip;
  };
  const leftHip = makeLeg(0.155);
  const rightHip = makeLeg(-0.155);

  // --- TORSO ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.06, 0);
  pelvis.add(torso);

  const torsoMat = cls === 'vanguard' ? mats.teamCloth : (cls === 'mage' ? mats.mageCloth : (cls === 'cleric' ? mats.whiteArmor : mats.rangerCloth));
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.28, 8, 12), torsoMat);
  chest.position.set(0, 0.30, 0);
  chest.scale.set(1.10, 1.0, 0.90);
  chest.castShadow = true;
  chest.receiveShadow = true;
  addOutline(chest, 1.07, outlineMeshes);
  torso.add(chest);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.50, -0.24);
  torso.add(capePivot);
  let floatingOrb = null;

  if (cls === 'vanguard') {
    // Front gold-edged royal tabard + armored steel collar + flowing team cape
    const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.08), mats.teamCloth);
    tabard.position.set(0, 0.06, 0.25);
    addOutline(tabard, 1.08, outlineMeshes);
    torso.add(tabard);
    const goldHem = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.09), mats.gold);
    goldHem.position.set(0, -0.24, 0.25);
    torso.add(goldHem);
    const steelCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), mats.steel);
    steelCollar.rotation.x = Math.PI * 0.5;
    steelCollar.position.set(0, 0.56, 0);
    torso.add(steelCollar);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.80, 0.05), mats.teamCloth);
    cape.position.set(0, -0.36, -0.06);
    cape.rotation.x = 0.14;
    cape.castShadow = true;
    addOutline(cape, 1.06, outlineMeshes);
    capePivot.add(cape);
  } else if (cls === 'mage') {
    // Gold-trimmed lapel vest + billowing purple cape + glowing cyan crystal mounted on shoulder!
    const goldTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.06), mats.gold);
    goldTrimL.position.set(0.14, 0.26, 0.25);
    const goldTrimR = goldTrimL.clone();
    goldTrimR.position.x = -0.14;
    torso.add(goldTrimL, goldTrimR);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.86, 0.05), mats.mageCloth);
    cape.position.set(0, -0.38, -0.06);
    cape.rotation.x = 0.18;
    cape.castShadow = true;
    addOutline(cape, 1.06, outlineMeshes);
    capePivot.add(cape);
    // Glowing cyan mana crystal perched on shoulder (matching key art!)
    floatingOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), mats.emissiveCyan);
    floatingOrb.scale.set(0.7, 1.4, 0.7);
    floatingOrb.position.set(0.32, 0.62, -0.08);
    torso.add(floatingOrb);
  } else if (cls === 'cleric') {
    // White-gold armored tabard with glowing emerald cross + bulky cream rolled-scroll backpack!
    const crossMat = team === 'blue' ? mats.emissiveGreen : mats.emissiveRed;
    const fCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.20, 0.05), crossMat);
    const fCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 0.05), crossMat);
    fCrossV.position.set(0, 0.26, 0.26);
    fCrossH.position.set(0, 0.26, 0.26);
    torso.add(fCrossV, fCrossH);

    // Bulky Cleric Reliquary Backpack + Rolled Scroll Cylinder on Top (exactly like key art!)
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.30), mats.whiteArmor);
    pack.position.set(0, 0.28, -0.32);
    pack.castShadow = true;
    addOutline(pack, 1.07, outlineMeshes);
    torso.add(pack);

    const scrollRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.54, 10), mats.creamRoll);
    scrollRoll.rotation.z = Math.PI * 0.5;
    scrollRoll.position.set(0, 0.60, -0.32);
    addOutline(scrollRoll, 1.08, outlineMeshes);
    torso.add(scrollRoll);

    const bCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.04), crossMat);
    const bCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.04), crossMat);
    bCrossV.position.set(0, 0.28, -0.48);
    bCrossH.position.set(0, 0.28, -0.48);
    torso.add(bCrossV, bCrossH);

    // Fluttering white coattail
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.04), mats.whiteArmor);
    tail.position.set(0, -0.26, -0.06);
    tail.rotation.x = 0.25;
    capePivot.add(tail);
  } else if (cls === 'archer') {
    // Crossed leather chest strap + Quiver overflowing with 5 fletched arrows!
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.52), mats.leather);
    strap.position.set(0, 0.30, 0);
    strap.rotation.z = 0.55;
    torso.add(strap);

    const quiver = new THREE.Group();
    quiver.position.set(0.08, 0.36, -0.30);
    quiver.rotation.z = -0.32;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.62, 8), mats.leather);
    tube.castShadow = true;
    addOutline(tube, 1.08, outlineMeshes);
    quiver.add(tube);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 5), mats.creamRoll);
      shaft.position.set(Math.cos(ang) * 0.055, 0.36, Math.sin(ang) * 0.055);
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), i % 2 === 0 ? mats.emissiveGold : mats.whiteArmor);
      fletch.position.set(Math.cos(ang) * 0.055, 0.47, Math.sin(ang) * 0.055);
      quiver.add(shaft, fletch);
    }
    torso.add(quiver);
  }

  // --- HEAD PIVOT (Heroic chunky proportions matching key art!) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.64, 0);
  torso.add(headPivot);

  if (cls === 'vanguard') {
    // Iconic Steel Greathelm + T-visor + 3 breather vents + Swept-back Team Plume!
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.44, 14), mats.steel);
    helm.position.y = 0.22;
    helm.castShadow = true;
    addOutline(helm, 1.08, outlineMeshes);
    headPivot.add(helm);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.steel);
    dome.position.y = 0.43;
    addOutline(dome, 1.08, outlineMeshes);
    headPivot.add(dome);

    // Swept-back horsehair plume!
    const plume = new THREE.Mesh(makePlumeGeo(), mats.teamCloth);
    addOutline(plume, 1.09, outlineMeshes);
    headPivot.add(plume);

    // Dark T-Visor slit + 3 vertical breather slits!
    const visorH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.085, 0.08), mats.darkFabric);
    visorH.position.set(0, 0.26, 0.27);
    const visorV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, 0.08), mats.darkFabric);
    visorV.position.set(0, 0.16, 0.28);
    headPivot.add(visorH, visorV);
    [-0.12, 0.12].forEach(vx => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.06), mats.darkFabric);
      vent.position.set(vx, 0.11, 0.29);
      headPivot.add(vent);
    });
  } else if (cls === 'mage') {
    // Dark ninja mask + sharp glowing cyan eyes + Oversized Purple Wizard Hat w/ Silver Rectangular Buckle!
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), mats.darkFabric);
    mask.position.y = 0.20;
    addOutline(mask, 1.08, outlineMeshes);
    headPivot.add(mask);
    [-0.095, 0.095].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.042, 0.04), mats.emissiveCyan);
      eye.position.set(ex, 0.24, 0.24);
      eye.rotation.z = ex < 0 ? -0.18 : 0.18;
      headPivot.add(eye);
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.60, 0.065, 16), mats.mageHat);
    brim.position.y = 0.37;
    brim.castShadow = true;
    addOutline(brim, 1.06, outlineMeshes);
    headPivot.add(brim);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.32, 0.11, 14), mats.darkFabric);
    band.position.y = 0.44;
    headPivot.add(band);
    // Silver rectangular hat buckle on front (matching key art!)
    const hatBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.06), mats.silver);
    hatBuckle.position.set(0, 0.45, 0.31);
    const buckleHole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.07), mats.darkFabric);
    buckleHole.position.set(0, 0.45, 0.315);
    headPivot.add(hatBuckle, buckleHole);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.68, 12), mats.mageHat);
    cone.position.set(0, 0.76, -0.08);
    cone.rotation.x = -0.32;
    cone.castShadow = true;
    addOutline(cone, 1.07, outlineMeshes);
    headPivot.add(cone);
  } else if (cls === 'cleric') {
    // Pure White Hood + Gold Trim + Gold Forehead Cross + Shadowed Eyes + White Face Mask!
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), mats.whiteArmor);
    hood.position.set(0, 0.23, -0.02);
    hood.castShadow = true;
    addOutline(hood, 1.08, outlineMeshes);
    headPivot.add(hood);
    const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 14), mats.gold);
    hoodRim.position.set(0, 0.22, 0.18);
    headPivot.add(hoodRim);
    const shadowFace = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.12), mats.darkFabric);
    shadowFace.position.set(0, 0.25, 0.23);
    headPivot.add(shadowFace);
    const whiteMask = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.13), mats.whiteArmor);
    whiteMask.position.set(0, 0.11, 0.24);
    headPivot.add(whiteMask);
    // Raised Gold Forehead Cross!
    const gV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.05), mats.gold);
    const gH = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.05), mats.gold);
    gV.position.set(0, 0.42, 0.27);
    gH.position.set(0, 0.42, 0.27);
    headPivot.add(gV, gH);
  } else if (cls === 'archer') {
    // Pointed Forest Ranger Hood + Shadowed Mask + Glowing Round Ranger Goggles!
    const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), mats.darkFabric);
    headBase.position.y = 0.20;
    addOutline(headBase, 1.08, outlineMeshes);
    headPivot.add(headBase);

    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.62, 12), mats.rangerHood);
    hood.position.set(0, 0.38, -0.08);
    hood.rotation.x = -0.34;
    hood.castShadow = true;
    addOutline(hood, 1.07, outlineMeshes);
    headPivot.add(hood);

    [-0.095, 0.095].forEach(ex => {
      const gogRim = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 10), mats.steelDark);
      gogRim.position.set(ex, 0.24, 0.25);
      const gogLens = new THREE.Mesh(new THREE.CircleGeometry(0.052, 10), mats.emissiveCyan);
      gogLens.position.set(ex, 0.24, 0.26);
      headPivot.add(gogRim, gogLens);
    });
  }

  // --- LEFT & RIGHT SHOULDERS + CLASS-SPECIFIC WEAPON RIGS ---
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.35, 0.48, 0);
  torso.add(leftShoulder);

  const pauldronMat = cls === 'vanguard' ? mats.steel : (cls === 'cleric' ? mats.whiteArmor : torsoMat);
  const pauldronR = (cls === 'vanguard' || cls === 'cleric') ? 0.19 : 0.135;
  const leftPauldron = new THREE.Mesh(new THREE.SphereGeometry(pauldronR, 10, 10), pauldronMat);
  addOutline(leftPauldron, 1.09, outlineMeshes);
  leftShoulder.add(leftPauldron);

  // Glowing cyan diamond shoulder rune for Vanguard / green cross for Cleric!
  if (cls === 'vanguard') {
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mats.emissiveCyan);
    rune.scale.set(0.5, 1.1, 1.0);
    rune.position.set(0.18, 0.02, 0.04);
    leftShoulder.add(rune);
  } else if (cls === 'cleric') {
    const cm = team === 'blue' ? mats.emissiveGreen : mats.emissiveRed;
    const pV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.05), cm);
    const pH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.13), cm);
    pV.position.set(0.19, 0.02, 0); pH.position.set(0.19, 0.02, 0);
    leftShoulder.add(pV, pH);
  }

  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.28, 6, 8), cls === 'vanguard' ? mats.steelMid : torsoMat);
  leftArm.position.set(0, -0.20, 0.10);
  leftArm.rotation.x = -0.65;
  addOutline(leftArm, 1.09, outlineMeshes);
  leftShoulder.add(leftArm);

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-0.35, 0.48, 0);
  torso.add(rightShoulder);

  const rightPauldron = new THREE.Mesh(new THREE.SphereGeometry(pauldronR, 10, 10), pauldronMat);
  addOutline(rightPauldron, 1.09, outlineMeshes);
  rightShoulder.add(rightPauldron);

  if (cls === 'vanguard') {
    const runeR = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mats.emissiveCyan);
    runeR.scale.set(0.5, 1.1, 1.0);
    runeR.position.set(-0.18, 0.02, 0.04);
    rightShoulder.add(runeR);
  }

  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.28, 6, 8), cls === 'vanguard' ? mats.steelMid : torsoMat);
  rightArm.position.set(0, -0.18, 0.16);
  rightArm.rotation.x = -1.15;
  addOutline(rightArm, 1.09, outlineMeshes);
  rightShoulder.add(rightArm);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.16, 0.36);
  rightShoulder.add(weaponSocket);

  // Class-Specific Special Refs
  let shieldGroup = null;
  let shieldHoloBarrier = null;
  let shieldHoloMat = null;
  let swordMesh = null;
  let spearMesh = null;
  let spearEmpowerGlow = null;
  let spearChargeGlow = null;
  let swordSpinRing = null;
  let clericHandGlow = null;
  let archerBowPivot = null;
  let archerBowData = null; // { long: {grp, str, arr}, short: {grp, str, arr}, xbow: grp, drawHand }

  const weaponMeshes = [];

  if (cls === 'vanguard') {
    // TOWER SHIELD + CURVED HOLOGRAPHIC CYAN ENERGY BARRIER ON LEFT ARM!
    shieldGroup = new THREE.Group();
    shieldGroup.position.set(0.08, -0.22, 0.34);
    const shBody = new THREE.Mesh(makeTowerShieldGeo(), mats.teamCloth);
    shBody.castShadow = true;
    addOutline(shBody, 1.07, outlineMeshes);
    const shGoldRim = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.07, 0.11), mats.gold);
    shGoldRim.position.set(0, 0.45, 0.04);
    const shRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.emissiveCyan);
    shRune.scale.set(0.65, 1.4, 0.35);
    shRune.position.set(0, 0.06, 0.10);
    shieldGroup.add(shBody, shGoldRim, shRune);

    // Translucent curved glowing cyan Fresnel shield barrier (lights up while blocking!)
    shieldHoloMat = createFresnelMat(0x38bdf8, 1.7, 0.92);
    shieldHoloBarrier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 1.48, 14, 1, true, -Math.PI * 0.28, Math.PI * 0.56),
      shieldHoloMat
    );
    shieldHoloBarrier.position.set(0, 0.02, -0.45);
    shieldHoloBarrier.visible = false;
    shieldGroup.add(shieldHoloBarrier);
    leftShoulder.add(shieldGroup);

    // 0: BROADSWORD (rotates horizontally during R 3s Spin!)
    const swordG = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 7), mats.leather);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.10), mats.gold);
    guard.position.y = 0.15;
    const blade = new THREE.Mesh(makeSwordBladeGeo(), mats.steel);
    blade.position.set(0, 0.18, -0.02);
    blade.castShadow = true;
    addOutline(blade, 1.08, outlineMeshes);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.72, 0.05), mats.emissiveCyan);
    fuller.position.set(0, 0.58, 0);
    swordG.add(grip, guard, blade, fuller);
    swordG.rotation.x = Math.PI * 0.42;
    weaponSocket.add(swordG);
    weaponMeshes.push(swordG);
    swordMesh = swordG;

    // Horizontal Whirlwind Blade-Slash Tornado Ring (visible during Sword R 3s spin!)
    swordSpinRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.95, 28),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.52,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      })
    );
    swordSpinRing.rotation.x = -Math.PI * 0.5;
    swordSpinRing.position.set(0, 0.96, 0);
    swordSpinRing.visible = false;
    root.add(swordSpinRing);

    // 1: LONG WAR SPEAR (Q 2s glowing empower + Hold-R raise & throw!)
    const spearG = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 2.28, 7), mats.leather);
    shaft.position.y = 0.62;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.12, 8), mats.gold);
    collar.position.y = 1.66;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.48, 4), mats.steel);
    tip.position.y = 1.94;
    tip.castShadow = true;
    addOutline(tip, 1.09, outlineMeshes);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), mats.emissiveRed);
    tassel.position.set(0, 1.56, -0.06);
    tassel.rotation.x = Math.PI;
    spearEmpowerGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 1.45, 8), mats.empowerAura);
    spearEmpowerGlow.position.y = 1.58;
    spearEmpowerGlow.visible = false;
    spearChargeGlow = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.95, 8), mats.spearChargeAura);
    spearChargeGlow.position.y = 1.92;
    spearChargeGlow.visible = false;
    spearG.add(shaft, collar, tip, tassel, spearEmpowerGlow, spearChargeGlow);
    spearG.rotation.x = Math.PI * 0.5;
    spearG.visible = false;
    weaponSocket.add(spearG);
    weaponMeshes.push(spearG);
    spearMesh = spearG;

    // 2: COLOSSAL WAR HAMMER (Passive AoE gold runes always softly glowing!)
    const hamG = new THREE.Group();
    const hShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 1.38, 7), mats.leather);
    hShaft.position.y = 0.52;
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.42, 0.68), mats.steel);
    hHead.position.y = 1.22;
    hHead.castShadow = true;
    addOutline(hHead, 1.08, outlineMeshes);
    const hBand = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.45, 0.15), mats.gold);
    hBand.position.y = 1.22;
    const hFaceF = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.71), mats.emissiveGold);
    hFaceF.position.y = 1.22;
    hamG.add(hShaft, hHead, hBand, hFaceF);
    hamG.rotation.x = Math.PI * 0.38;
    hamG.visible = false;
    weaponSocket.add(hamG);
    weaponMeshes.push(hamG);
  } else if (cls === 'mage') {
    // 3 Gold Crescent-Claw Staves cradling Faceted Elemental Crystals (Fire, Ice, Lightning)!
    const elemColors = [0xf97316, 0x38bdf8, 0xc084fc];
    elemColors.forEach((col, idx) => {
      const stG = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 1.72, 8), mats.darkFabric);
      shaft.position.y = 0.38;
      // Butt jewel at bottom end of staff
      const buttGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mats.emissiveGold);
      buttGem.position.y = -0.48;
      // Gold crescent twin-prong claw head (just like key art!)
      const clawBase = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.055, 0.18, 6), mats.gold);
      clawBase.position.y = 1.22;
      const prongL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.06), mats.gold);
      prongL.position.set(-0.14, 1.42, 0); prongL.rotation.z = 0.28;
      const prongR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.06), mats.gold);
      prongR.position.set(0.14, 1.42, 0); prongR.rotation.z = -0.28;
      // Faceted glowing elemental crystal floating between the golden prongs!
      const crystalMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.6, roughness: 0.12 });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), crystalMat);
      crystal.scale.set(0.85, 1.45, 0.85);
      crystal.position.y = 1.45;
      stG.add(shaft, buttGem, clawBase, prongL, prongR, crystal);
      stG.rotation.x = Math.PI * 0.45;
      stG.visible = idx === 0;
      weaponSocket.add(stG);
      weaponMeshes.push(stG);
    });
  } else if (cls === 'cleric') {
    // CLERIC LOGICAL BOOK HOLDING:
    // Left arm extended forward physically cradling the open gold-trimmed Holy Tome in hand!
    const leftHandSocket = new THREE.Group();
    leftHandSocket.position.set(0.02, -0.24, 0.36);
    leftShoulder.add(leftHandSocket);

    // Sculpted palm/glove visibly holding the spine of the book underneath!
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.16), mats.whiteArmor);
    palm.position.set(0, -0.05, 0);
    leftHandSocket.add(palm);

    const tomeConfigs = [
      { col: 0xfde047, cover: 0x92400e }, // 0: Tia Sáng (Golden light)
      { col: 0x34d399, cover: 0x065f46 }, // 1: Sóng Âm (Emerald wave)
      { col: 0xc084fc, cover: 0x581c87 }, // 2: Ném Hồi/Độc (Mystic violet)
    ];
    tomeConfigs.forEach((cfg, idx) => {
      const tG = new THREE.Group();
      // Tilt open book naturally upward & forward so player & cleric read the pages!
      tG.rotation.set(-0.35, -0.18, 0.08);
      const coverMat = new THREE.MeshStandardMaterial({ color: cfg.cover, roughness: 0.55, metalness: 0.25 });
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.36), mats.gold);
      const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.36), coverMat);
      coverL.position.set(-0.13, 0.04, 0); coverL.rotation.z = -0.26;
      const coverR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.36), coverMat);
      coverR.position.set(0.13, 0.04, 0); coverR.rotation.z = 0.26;
      const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.045, 0.31), mats.creamRoll);
      pageL.position.set(-0.12, 0.075, 0); pageL.rotation.z = -0.26;
      const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.045, 0.31), mats.creamRoll);
      pageR.position.set(0.12, 0.075, 0); pageR.rotation.z = 0.26;
      const runeSpark = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.10, 0),
        new THREE.MeshBasicMaterial({ color: cfg.col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
      );
      runeSpark.position.set(0, 0.22, 0);
      tG.add(spine, coverL, coverR, pageL, pageR, runeSpark);
      tG.visible = idx === 0;
      leftHandSocket.add(tG);
      weaponMeshes.push(tG);
    });

    // Right hand casts spells cleanly with a glowing spell focus sphere!
    clericHandGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
    );
    clericHandGlow.position.set(0, 0, 0.06);
    weaponSocket.add(clericHandGlow);
  } else if (cls === 'archer') {
    // PROPER 2-HAND LOGICAL BOW RIG FOR LONGBOW & SHORTBOW (Crossbow stays crisp horizontal stock!)
    // Hide default dangling arm capsules when holding a bow so our dedicated 2-hand bow arms align 100% logically!
    archerBowPivot = new THREE.Group();
    archerBowPivot.position.set(0, 0.44, 0.08);
    torso.add(archerBowPivot);

    // Extended Front Bow-Holding Arm (Left Arm reaches straight to +Z grip!)
    const bowArmFront = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.36, 6, 8), mats.rangerCloth);
    bowArmFront.rotation.x = Math.PI * 0.5;
    bowArmFront.position.set(0.16, 0, 0.32);
    addOutline(bowArmFront, 1.09, outlineMeshes);
    archerBowPivot.add(bowArmFront);

    // Back String-Drawing Arm + Hand (Right Hand dynamically slides back along -Z as bowstring draws!)
    const drawArmGroup = new THREE.Group();
    drawArmGroup.position.set(-0.18, 0, 0.28);
    const drawHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.leather);
    const drawForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.24, 6, 8), mats.rangerCloth);
    drawForearm.rotation.x = Math.PI * 0.5;
    drawForearm.position.set(-0.04, 0, -0.16);
    drawArmGroup.add(drawHand, drawForearm);
    archerBowPivot.add(drawArmGroup);

    // 0: LONGBOW (Tall elegant recurve wood & gold bow + live 2-segment string + sliding nocked arrow!)
    const lbG = new THREE.Group();
    lbG.position.set(0.04, 0, 0.48);
    const lbLimb = new THREE.Mesh(makeRecurveBowGeo(0.70, 0.20, -0.14), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.58 }));
    addOutline(lbLimb, 1.12, outlineMeshes);
    const lbGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.20, 7), mats.leather);
    lbGrip.position.set(0, 0, 0.20);
    const lbStr = makeDynamicBowstring(0.70, -0.14);
    const lbArr = new THREE.Group();
    const lbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.96, 6), mats.creamRoll);
    lbShaft.rotation.x = Math.PI * 0.5;
    lbShaft.position.z = 0.48;
    const lbHead = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), mats.emissiveGold);
    lbHead.rotation.x = Math.PI * 0.5;
    lbHead.position.z = 0.98;
    lbArr.add(lbShaft, lbHead);
    lbArr.position.z = -0.14;
    lbG.add(lbLimb, lbGrip, lbStr.line, lbArr);
    archerBowPivot.add(lbG);
    weaponMeshes.push(lbG);

    // 1: HEAVY CROSSBOW (Kept crisp & clean!)
    const xbG = new THREE.Group();
    xbG.position.set(0, 0, 0.44);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.72), mats.leather);
    addOutline(stock, 1.09, outlineMeshes);
    const prod = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.10), mats.steelDark);
    prod.position.z = 0.24;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 5), mats.emissiveRed);
    bolt.rotation.x = Math.PI * 0.5;
    bolt.position.set(0, 0.075, 0.18);
    xbG.add(stock, prod, bolt);
    xbG.visible = false;
    archerBowPivot.add(xbG);
    weaponMeshes.push(xbG);

    // 2: COMPACT SHORTBOW (Nimble emerald recurve bow + live 2-segment string + nocked arrow!)
    const sbG = new THREE.Group();
    sbG.position.set(0.04, 0, 0.46);
    const sbLimb = new THREE.Mesh(makeRecurveBowGeo(0.48, 0.17, -0.12), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.54 }));
    addOutline(sbLimb, 1.12, outlineMeshes);
    const sbGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 7), mats.leather);
    sbGrip.position.set(0, 0, 0.17);
    const sbStr = makeDynamicBowstring(0.48, -0.12);
    const sbArr = new THREE.Group();
    const sbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.74, 6), mats.whiteArmor);
    sbShaft.rotation.x = Math.PI * 0.5;
    sbShaft.position.z = 0.37;
    const sbHead = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), mats.emissiveCyan);
    sbHead.rotation.x = Math.PI * 0.5;
    sbHead.position.z = 0.76;
    sbArr.add(sbShaft, sbHead);
    sbArr.position.z = -0.12;
    sbG.add(sbLimb, sbGrip, sbStr.line, sbArr);
    sbG.visible = false;
    archerBowPivot.add(sbG);
    weaponMeshes.push(sbG);

    // Hide original separate arm tubes for Archer (replaced cleanly by bowArmFront + drawArmGroup!)
    leftArm.visible = false;
    rightArm.visible = false;

    archerBowData = {
      long: { grp: lbG, str: lbStr, arr: lbArr },
      short: { grp: sbG, str: sbStr, arr: sbArr },
      xbow: xbG,
      drawArmGroup,
    };
  }

  // --- STATUS VFX ANCHOR (Spawn Gold Dome, Freeze Crystal, Archer Cyan Stealth Fresnel Aura) ---
  const vfxAnchor = new THREE.Group();
  vfxAnchor.position.set(0, 0.92, 0);
  root.add(vfxAnchor);

  const spawnDomeMat = createFresnelMat(0xfde047, 2.2, 0.85);
  const spawnDome = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 14), spawnDomeMat);
  spawnDome.visible = false;
  vfxAnchor.add(spawnDome);

  const freezeShell = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.08, 1),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.65, transparent: true, opacity: 0.54, roughness: 0.1, metalness: 0.2 })
  );
  freezeShell.scale.set(0.75, 1.05, 0.75);
  freezeShell.visible = false;
  vfxAnchor.add(freezeShell);

  // Ethereal cyan-emerald stealth Fresnel shimmer (like key art Archer!)
  const stealthAuraMat = createFresnelMat(0x5eead4, 2.0, 0.88);
  const stealthAura = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.92, 8, 12), stealthAuraMat);
  stealthAura.visible = false;
  vfxAnchor.add(stealthAura);

  // Collect standard meshes for stealth opacity & hit flash
  const bodyMeshes = [];
  rigRoot.traverse((o) => {
    if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
      bodyMeshes.push({ mesh: o, baseMat: o.material });
    }
  });

  return {
    cls, team, root, rigRoot, pelvis, torso, headPivot,
    leftShoulder, rightShoulder, leftHip, rightHip, capePivot,
    shieldGroup, shieldHoloBarrier, shieldHoloMat,
    swordMesh, swordSpinRing, spearMesh, spearEmpowerGlow, spearChargeGlow,
    clericHandGlow, archerBowPivot, archerBowData,
    weaponSocket, weaponMeshes, floatingOrb,
    spawnDome, spawnDomeMat, freezeShell, stealthAura, stealthAuraMat,
    bodyMeshes, outlineMeshes,
    yawCurrent: team === 'blue' ? Math.PI * 0.5 : -Math.PI * 0.5,
  };
}

export class Character3DManager {
  constructor(scene) {
    this.scene = scene;
    this.rigs = new Map();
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

      // Hide heroes killed by Lava / Abyss cleanly, OR Archer Vô Hình on enemy screens!
      if ((h.hazardDead && h.downed) || (h.cls === 'archer' && h.stealthMode === 'invisible' && isEnemy && h.marked <= 0)) {
        rig.root.visible = false;
        continue;
      }
      rig.root.visible = true;

      // Stealth transparency & cyan Fresnel stealth aura (hide black outlines when translucent!)
      let targetOpacity = 1.0;
      const inStealth = h.cls === 'archer' && h.marked <= 0 && h.stealthMode !== 'none';
      if (inStealth) {
        if (h.stealthMode === 'invisible') targetOpacity = 0.42;
        else if (h.stealthMode === 'stealth') targetOpacity = isEnemy ? 0.16 : 0.62;
      }
      rig.outlineMeshes.forEach(om => { om.visible = targetOpacity > 0.95; });
      rig.stealthAura.visible = inStealth && !isEnemy;
      if (rig.stealthAura.visible) rig.stealthAuraMat.uniforms.uTime.value = time;

      rig.bodyMeshes.forEach(({ mesh }) => {
        const mat = mesh.material;
        const needTrans = targetOpacity < 0.99;
        if (mat.transparent !== needTrans) { mat.transparent = needTrans; mat.needsUpdate = true; }
        mat.opacity = targetOpacity;
        if (h.hitFlash > 0) {
          mat.emissiveIntensity = Math.max(mat.emissiveIntensity || 0, 1.3);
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

      // Facing yaw (or 360° Mobile Whirlwind Spin during Vanguard Sword R 3.0s!)
      if (h.swordSpinTimer > 0) {
        rig.yawCurrent += dt * 28;
      } else {
        const targetYaw = h.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        rig.yawCurrent = THREE.MathUtils.damp(rig.yawCurrent, targetYaw, 18, dt);
      }
      rig.rigRoot.rotation.y = rig.yawCurrent;

      // Switch active 3D weapon
      rig.weaponMeshes.forEach((wm, idx) => { wm.visible = idx === h.weaponIdx; });

      // Vanguard Special Weapon Visual States!
      if (h.cls === 'vanguard') {
        const wId = CLASSES.vanguard.weapons[h.weaponIdx].id;

        // Holographic Cyan Fresnel Shield Barrier while Blocking!
        if (rig.shieldHoloBarrier) {
          rig.shieldHoloBarrier.visible = h.blocking && !h.downed;
          if (rig.shieldHoloBarrier.visible) rig.shieldHoloMat.uniforms.uTime.value = time;
        }

        // Sword R 3.0s Horizontal Extended Spin Pose + Spinning Slash Ring!
        if (rig.swordMesh && rig.swordSpinRing) {
          const spinning = wId === 'sword' && h.swordSpinTimer > 0 && !h.downed;
          rig.swordMesh.rotation.x = spinning ? Math.PI * 0.5 : Math.PI * 0.42;
          rig.swordMesh.rotation.z = spinning ? -Math.PI * 0.42 : 0;
          rig.swordSpinRing.visible = spinning;
          if (spinning) {
            rig.swordSpinRing.rotation.z = time * 18;
            const prog = 1 - h.swordSpinTimer / 3.0;
            rig.swordSpinRing.material.color.setHex(prog > 0.6 ? 0xfde047 : 0x38bdf8);
            rig.swordSpinRing.scale.setScalar(1.0 + prog * 0.35 + Math.sin(time * 24) * 0.08);
          }
        }

        // Spear Q 2s Glowing Empower + Hold-R Raise Spear Charging + Throw Follow-Through!
        if (rig.spearMesh && wId === 'spear') {
          const empowered = h.qEmpowerTimer > 0;
          const chargingR = h.spearUltAiming;
          // Briefly hide spear right after release so it visibly leaves the hand!
          rig.spearMesh.visible = !(h.spearThrowAnim > 0.14);
          if (rig.spearEmpowerGlow) {
            rig.spearEmpowerGlow.visible = empowered;
            if (empowered) rig.spearEmpowerGlow.scale.setScalar(0.95 + Math.sin(time * 18) * 0.18);
          }
          if (rig.spearChargeGlow) {
            rig.spearChargeGlow.visible = chargingR;
            if (chargingR) rig.spearChargeGlow.scale.setScalar(0.85 + h.spearUltCharge * 0.75 + Math.sin(time * 22) * 0.15);
          }
        }
      }

      // Spawn Prep Dome & Freeze Crystal Shell
      rig.spawnDome.visible = h.spawnPrepTimer > 0 && !h.downed;
      if (rig.spawnDome.visible) rig.spawnDomeMat.uniforms.uTime.value = time;
      rig.freezeShell.visible = h.freeze > 0 && !h.downed;

      // Downed collapse
      if (h.downed) {
        rig.rigRoot.rotation.x = THREE.MathUtils.damp(rig.rigRoot.rotation.x, -Math.PI * 0.48, 12, dt);
        rig.rigRoot.position.y = THREE.MathUtils.damp(rig.rigRoot.position.y, 0.24, 12, dt);
        continue;
      }

      // Archer Forward Somersault Roll (Q — dodges everything!)
      if (h.rollTimer > 0) {
        const p = 1 - h.rollTimer / 0.34;
        rig.rigRoot.rotation.x = p * Math.PI * 2;
        rig.rigRoot.position.y = 0.56;
        continue;
      }

      rig.rigRoot.rotation.x = THREE.MathUtils.damp(rig.rigRoot.rotation.x, 0, 16, dt);
      const isMoving = Math.abs(h.vx) > 22 && h.onGround && h.freeze <= 0 && h.spawnPrepTimer <= 0 && h.swordDashTimer <= 0;
      const bob = isMoving ? Math.abs(Math.sin(h.runPhase)) * 0.085 : Math.sin(time * 3.8 + h.id) * 0.025;
      const crouchY = h.crouching ? -0.32 : 0;
      rig.rigRoot.position.y = THREE.MathUtils.damp(rig.rigRoot.position.y, crouchY + bob, 16, dt);

      // Legs run cycle
      const stride = isMoving ? Math.sin(h.runPhase) * 0.78 : (h.crouching ? 0.55 : (!h.onGround ? 0.42 : 0.08));
      rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, stride, 16, dt);
      rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, -stride, 16, dt);

      // Torso lean (lean back heroically while raising Spear R, lean forward on throw/dash!)
      let lean = isMoving ? 0.16 : (h.crouching ? 0.24 : 0.04);
      if (h.swordDashTimer > 0) lean = 0.52;
      else if (h.spearUltAiming) lean = -0.22 - h.spearUltCharge * 0.18;
      else if (h.spearThrowAnim > 0) lean = 0.44;
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, lean, 16, dt);

      // Cape flutter & Mage crystal pulse
      rig.capePivot.rotation.x = 0.12 + (isMoving ? 0.44 : 0.06) + Math.sin(time * 7 + h.id) * 0.08;
      if (rig.floatingOrb) {
        rig.floatingOrb.position.y = 0.62 + Math.sin(time * 4.5) * 0.05;
        rig.floatingOrb.rotation.y = time * 2.8;
      }

      // 360° Aiming Pitch
      const localPitch = -Math.atan2(Math.sin(h.aimAngle), Math.abs(Math.cos(h.aimAngle)));
      rig.headPivot.rotation.x = THREE.MathUtils.damp(rig.headPivot.rotation.x, THREE.MathUtils.clamp(-localPitch * 0.35, -0.32, 0.32), 16, dt);

      const swing = h.attackAnim > 0 ? Math.sin((h.attackAnim / (h.attackAnimMax || 0.3)) * Math.PI) : 0;

      // CLASS-SPECIFIC ARM & WEAPON ANIMATIONS!
      if (h.cls === 'archer' && rig.archerBowPivot && rig.archerBowData) {
        // Proper logical 2-hand Bow aiming, string pullback, draw-hand pull, and arrow launch!
        rig.archerBowPivot.rotation.x = THREE.MathUtils.damp(rig.archerBowPivot.rotation.x, -localPitch, 22, dt);

        const wId = CLASSES.archer.weapons[h.weaponIdx].id;
        let pull = 0; // 0 = string at rest, 1 = fully drawn back to cheek!
        let hideArrow = false;

        if (wId === 'longbow') {
          if (h.chargingBow) pull = 0.25 + h.bowCharge * 0.75;
          else if (h.attackAnim > 0.12) hideArrow = true; // Arrow just flew out!
          else if (h.longReload > 0.25) hideArrow = true;
        } else if (wId === 'shortbow') {
          if (h.attackAnim > 0) {
            const p = h.attackAnim / (h.attackAnimMax || 0.22);
            // Snappy draw & release look!
            pull = p > 0.6 ? 0.75 : 0;
            hideArrow = p <= 0.6;
          } else if (h.shortReload > 0.3) {
            hideArrow = true;
          } else {
            pull = 0.25; // Ready nocked stance
          }
        }

        // Update active bow's 2-segment string vertices + nocked arrow + back draw hand!
        const activeBow = wId === 'longbow' ? rig.archerBowData.long : (wId === 'shortbow' ? rig.archerBowData.short : null);
        if (activeBow) {
          const restZ = activeBow.str.tipZ;
          const nockZ = restZ - pull * 0.38;
          activeBow.str.pos[5] = nockZ; // middle vertex Z!
          activeBow.str.line.geometry.attributes.position.needsUpdate = true;
          activeBow.arr.visible = !hideArrow;
          activeBow.arr.position.z = nockZ;
          // Move right drawing hand straight back glued to the bowstring nock!
          rig.archerBowData.drawArmGroup.position.set(-0.10, 0, 0.32 - pull * 0.36);
        } else {
          // Crossbow 2-hand steady hold
          rig.archerBowData.drawArmGroup.position.set(-0.14, -0.04, 0.32);
        }
      } else if (h.cls === 'cleric') {
        // Cleric: Left arm holds open Holy Tome steady & slightly raised; Right arm casts spells cleanly!
        rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, -0.42 - swing * 0.18, 16, dt);
        rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, -localPitch - 0.15 + swing * 0.55, 20, dt);
        if (rig.clericHandGlow) {
          const s = 0.75 + swing * 1.15 + Math.sin(time * 8) * 0.12;
          rig.clericHandGlow.scale.setScalar(s);
          const col = h.weaponIdx === 0 ? 0xfef08a : (h.weaponIdx === 1 ? 0x34d399 : 0xc084fc);
          rig.clericHandGlow.material.color.setHex(col);
        }
      } else {
        // Vanguard & Mage
        let armPitch = -localPitch;
        if (h.cls === 'vanguard') {
          if (h.swordSpinTimer > 0) {
            armPitch = 0.05; // Hold sword horizontally out during 3s spin!
          } else if (h.swordDashTimer > 0) {
            armPitch = 0; // Sword dead straight forward on Q dash!
          } else if (h.spearUltAiming) {
            // DRAMATIC RAISE-SPEAR OVERHEAD CHARGING POSE!
            armPitch = -2.25 - h.spearUltCharge * 0.42;
          } else if (h.spearThrowAnim > 0) {
            // POWERFUL FORWARD HURL FOLLOW-THROUGH POSE!
            armPitch = -localPitch + 0.72;
          } else {
            armPitch += -0.32 + swing * 1.68;
          }
        } else {
          armPitch += swing * 0.42;
        }
        rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, armPitch, 22, dt);

        if (rig.shieldGroup) {
          const blkX = h.blocking ? -1.02 : (h.spearUltAiming ? -0.55 : -0.22);
          rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, blkX, 18, dt);
          rig.shieldGroup.scale.setScalar(h.blocking ? 1.16 : 0.96);
        } else {
          rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, isMoving ? -stride * 0.65 : -0.45, 14, dt);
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
