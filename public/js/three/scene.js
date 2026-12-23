// Three.js WebGL Renderer Baseline, IBL RoomEnvironment, Biome Lighting & Side-Scroller Camera Rig

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WORLD_W, WORLD_H, GROUND_Y, METER_SCALE } from '../constants.js';
import { state } from '../state.js';
import { clamp } from '../physics.js';

// Reusable scratch objects (zero per-frame GC!)
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _playPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0); // Exact Z = 0 gameplay plane
const _hitPt = new THREE.Vector3();
const _projPt = new THREE.Vector3();

const BIOME_LIGHTING = {
  village: {
    bg: 0x67d4f2, fog: 0x7bdcf0, fogDensity: 0.0044,
    sunColor: 0xfff5dc, sunIntensity: 2.38, sunPos: [26, 38, 22],
    hemiSky: 0xa6ecff, hemiGround: 0x2d5e4c, hemiIntensity: 0.96,
    fillColor: 0x7dd3fc, fillIntensity: 0.46,
  },
  liurnia: {
    bg: 0x304063, fog: 0x41547c, fogDensity: 0.0048,
    sunColor: 0xdbeafe, sunIntensity: 1.95, sunPos: [-22, 34, 24],
    hemiSky: 0x9cbbe8, hemiGround: 0x1e293b, hemiIntensity: 0.96,
    fillColor: 0xfbbf24, fillIntensity: 0.38,
  },
  erdtree: {
    bg: 0x1e4c40, fog: 0x26594c, fogDensity: 0.0046,
    sunColor: 0xfef08a, sunIntensity: 2.5, sunPos: [8, 42, 20],
    hemiSky: 0xfef9c3, hemiGround: 0x1b3d33, hemiIntensity: 1.0,
    fillColor: 0x6ee7b7, fillIntensity: 0.45,
  },
  altus: {
    bg: 0x996412, fog: 0xb0781b, fogDensity: 0.0045,
    sunColor: 0xffdf8e, sunIntensity: 2.6, sunPos: [28, 34, 22],
    hemiSky: 0xfde68a, hemiGround: 0x452c14, hemiIntensity: 0.96,
    fillColor: 0xf97316, fillIntensity: 0.46,
  },
};

export class ThreeGameEngine {
  constructor(webglCanvas) {
    this.canvas = webglCanvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas: webglCanvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();

    // Narrow-FOV PerspectiveCamera gives crisp SFH 2.5D side-scroller read + rich 3D depth parallax!
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 240);
    this.cameraZ = 27.5;

    // IBL Environment reflections via PMREMGenerator + RoomEnvironment
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = envTex;
      this.scene.environmentIntensity = 0.55;
      pmrem.dispose();
    } catch {
      // Fallback safely to HemisphereLight if RoomEnvironment unsupported
    }

    // Disciplined 3-Layer Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xa6ecff, 0x2d5e4c, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -12;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.45);
    this.fillLight.position.set(-18, 10, 18);
    this.scene.add(this.fillLight);

    this.sunOffset = new THREE.Vector3(24, 38, 22);
    this.applyBiomeLighting('village');
  }

  applyBiomeLighting(mapId) {
    const preset = BIOME_LIGHTING[mapId] || BIOME_LIGHTING.village;
    this.scene.background = new THREE.Color(preset.bg);
    this.scene.fog = new THREE.FogExp2(preset.fog, preset.fogDensity);
    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunOffset.set(...preset.sunPos);
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.fillLight.color.setHex(preset.fillColor);
    this.fillLight.intensity = preset.fillIntensity;
  }

  resize(width, height) {
    if (width < 10 || height < 10) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  // Smoothly tracks player with SFH proportions + tight shadow frustum tracking!
  updateCamera(dt) {
    const { myHero, cam, mouse, VW, VH } = state;
    if (!myHero) return;

    // Wider camera zoom when Archer is in Vô Hình or Tàng Hình!
    const targetZ = (myHero.cls === 'archer' && myHero.stealthMode !== 'none') ? 36.5 : 27.5;
    this.cameraZ = THREE.MathUtils.damp(this.cameraZ, targetZ, 5, dt);

    // Gentle look-ahead toward cursor (classic SFH feel!)
    const lookOffX = ((mouse.sx / Math.max(1, VW)) - 0.5) * 280;
    const lookOffY = ((mouse.sy / Math.max(1, VH)) - 0.5) * 140;

    cam.x = THREE.MathUtils.damp(cam.x, myHero.x + lookOffX, 7.5, dt);
    cam.y = THREE.MathUtils.damp(cam.y, myHero.y - 88 + lookOffY, 7.5, dt);

    // Clamp cleanly inside expanded 3400x1200 arena
    const visHalfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * this.cameraZ / METER_SCALE;
    const visHalfW = visHalfH * this.camera.aspect;
    cam.x = clamp(cam.x, Math.min(WORLD_W * 0.5, visHalfW * 0.85), Math.max(WORLD_W * 0.5, WORLD_W - visHalfW * 0.85));
    const botExtra = (state.activeMapId === 'liurnia' || state.activeMapId === 'altus') ? 155 : 95;
    cam.y = clamp(cam.y, Math.min(WORLD_H * 0.5, visHalfH * 0.72), Math.max(WORLD_H * 0.5, GROUND_Y + botExtra - visHalfH * 0.75));

    const cam3DX = cam.x * METER_SCALE;
    const cam3DY = (GROUND_Y - cam.y) * METER_SCALE;

    const shakeX = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 0.035 : 0;
    const shakeY = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 0.035 : 0;

    this.camera.position.set(cam3DX + shakeX, cam3DY + 1.15 + shakeY, this.cameraZ);
    this.camera.lookAt(cam3DX + shakeX, cam3DY + 0.35 + shakeY, 0);
    this.camera.updateMatrixWorld();

    // Keep tight directional shadow frustum centered around active play zone!
    this.sunLight.target.position.set(cam3DX, Math.max(2, cam3DY), 0);
    this.sunLight.position.set(cam3DX + this.sunOffset.x, this.sunOffset.y, this.sunOffset.z);
    this.sunLight.target.updateMatrixWorld();
  }

  // Exact raycast from screen mouse pixel onto Z = 0 playable plane -> 2D physics (wx, wy)
  screenToWorld2D(sx, sy) {
    const { VW, VH } = state;
    _ndc.set((sx / Math.max(1, VW)) * 2 - 1, -(sy / Math.max(1, VH)) * 2 + 1);
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_playPlane, _hitPt)) {
      return {
        wx: _hitPt.x / METER_SCALE,
        wy: GROUND_Y - (_hitPt.y / METER_SCALE),
      };
    }
    return { wx: state.cam.x, wy: state.cam.y };
  }

  // Project 2D physics point (or 3D point) onto 2D HUD canvas pixel coordinates
  world2DToScreen(x2d, y2d, zMeters = 0) {
    _projPt.set(x2d * METER_SCALE, (GROUND_Y - y2d) * METER_SCALE, zMeters);
    _projPt.project(this.camera);
    return {
      x: (_projPt.x * 0.5 + 0.5) * state.VW,
      y: (-_projPt.y * 0.5 + 0.5) * state.VH,
      visible: _projPt.z < 1.0,
    };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
