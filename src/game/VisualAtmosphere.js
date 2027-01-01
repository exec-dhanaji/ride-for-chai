import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export const GRAPHICS_PRESETS = {
  low: {
    label: 'Low (Max FPS)',
    pixelRatioCap: 0.9,
    shadowMapSize: 512,
    shadowsEnabled: true,
    puddleMode: 'none',
    rainCount: 350,
    sprayCount: 36,
    useComposer: false,
    useBloom: false,
    useDof: false,
    envIntensity: 0.65,
  },
  balanced: {
    label: 'Balanced (Mobile Fast)',
    pixelRatioCap: 1.15,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    puddleMode: 'gloss',
    rainCount: 650,
    sprayCount: 64,
    useComposer: false,
    useBloom: false,
    useDof: false,
    envIntensity: 0.85,
  },
  high: {
    label: 'High (Shadows + Reflections)',
    pixelRatioCap: 1.65,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    puddleMode: 'planar',
    rainCount: 1000,
    sprayCount: 96,
    useComposer: false,
    useBloom: false,
    useDof: false,
    envIntensity: 1.05,
  },
  cinematic: {
    label: 'Cinematic (HDR + Bloom + DoF)',
    pixelRatioCap: 2.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    puddleMode: 'planar',
    rainCount: 1350,
    sprayCount: 128,
    useComposer: true,
    useBloom: true,
    useDof: true,
    envIntensity: 1.15,
  },
};

export function getMoodConfig(timeMode = 'day', weatherMode = 'clear') {
  const isNight = timeMode === 'night';
  const isMorning = timeMode === 'morning';
  const isGolden = timeMode === 'golden';
  const isDhaba = timeMode === 'dhaba_evening';
  const isRain = weatherMode === 'rain';
  const isCloudy = weatherMode === 'cloudy';

  if (isMorning && !isRain && !isCloudy) {
    return {
      isNight: false,
      skyStops: ['#1e40af', '#60a5fa', '#fde68a', '#fef3c7'],
      fogColor: 0xdbeafe,
      fogDensity: 0.00086,
      sunColor: 0xffe4b5,
      sunIntensity: 1.38,
      hemiSky: 0xbae6fd,
      hemiGround: 0x7a6c5a,
      hemiIntensity: 0.92,
      discColor: 0xfef08a,
      exposure: 1.09,
      dayAngle: 0.42,
      bloomStrength: 0.16,
      stars: false,
      headlightsOn: false,
    };
  }

  if (isNight) {
    return {
      isNight: true,
      skyStops: ['#020617', '#0a1428', '#162442', '#26354f'],
      fogColor: isRain ? 0x0b1526 : 0x091122,
      fogDensity: isRain ? 0.00145 : 0.00118,
      sunColor: 0x93c5fd,
      sunIntensity: isRain ? 0.52 : 0.72,
      hemiSky: 0x3b5278,
      hemiGround: 0x171e2b,
      hemiIntensity: 0.62,
      discColor: 0xe2e8f0,
      exposure: 1.14,
      dayAngle: -0.35,
      bloomStrength: 0.34,
      stars: true,
      headlightsOn: true,
    };
  }

  if (isRain) {
    return {
      isNight: false,
      skyStops: ['#334155', '#475569', '#64748b', '#94a3b8'],
      fogColor: 0x62748a,
      fogDensity: 0.00138,
      sunColor: 0xcbd5e1,
      sunIntensity: 0.95,
      hemiSky: 0x94a3b8,
      hemiGround: 0x475569,
      hemiIntensity: 0.95,
      discColor: 0xe2e8f0,
      exposure: 1.04,
      dayAngle: 0.75,
      bloomStrength: 0.22,
      stars: false,
      headlightsOn: true,
    };
  }

  if (isGolden) {
    return {
      isNight: false,
      skyStops: ['#1e3a8a', '#3b82f6', '#fb923c', '#fde68a'],
      fogColor: 0xd9a87e,
      fogDensity: 0.00084,
      sunColor: 0xffb36b,
      sunIntensity: 1.65,
      hemiSky: 0xfdba74,
      hemiGround: 0x6b5344,
      hemiIntensity: 0.86,
      discColor: 0xfde047,
      exposure: 1.12,
      dayAngle: 0.24,
      bloomStrength: 0.24,
      stars: false,
      headlightsOn: false,
    };
  }

  if (isDhaba) {
    return {
      isNight: false,
      skyStops: ['#0f172a', '#1e3a5f', '#7c3aed', '#f59e0b'],
      fogColor: 0x3b4260,
      fogDensity: 0.00102,
      sunColor: 0xfbbf24,
      sunIntensity: 0.92,
      hemiSky: 0x64748b,
      hemiGround: 0x452f21,
      hemiIntensity: 0.74,
      discColor: 0xf59e0b,
      exposure: 1.1,
      dayAngle: 0.08,
      bloomStrength: 0.3,
      stars: true,
      headlightsOn: true,
    };
  }

  if (isCloudy) {
    return {
      isNight: false,
      skyStops: ['#475569', '#64748b', '#94a3b8', '#cbd5e1'],
      fogColor: 0x9aa8b8,
      fogDensity: 0.0009,
      sunColor: 0xf1f5f9,
      sunIntensity: 1.2,
      hemiSky: 0xcbd5e1,
      hemiGround: 0x646056,
      hemiIntensity: 0.95,
      discColor: 0xf8fafc,
      exposure: 1.06,
      dayAngle: 0.82,
      bloomStrength: 0.16,
      stars: false,
      headlightsOn: false,
    };
  }

  // Clear Nanded Day
  return {
    isNight: false,
    skyStops: ['#1d4ed8', '#3b82f6', '#93c5fd', '#fef3c7'],
    fogColor: 0xc7dce8,
    fogDensity: 0.00068,
    sunColor: 0xfff3db,
    sunIntensity: 1.58,
    hemiSky: 0xbae6fd,
    hemiGround: 0x786b59,
    hemiIntensity: 0.9,
    discColor: 0xfffbeb,
    exposure: 1.1,
    dayAngle: 0.88,
    bloomStrength: 0.14,
    stars: false,
    headlightsOn: false,
  };
}

export class VisualAtmosphere {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
    this.bokehPass = null;
    this.outputPass = null;
    this.envTarget = null;
    this.skyTex = null;
    this.headlightGroup = null;
    this.headSpot = null;
    this.beamCones = [];
    this.presetKey = 'high';
    this.preset = GRAPHICS_PRESETS.high;
    this.mood = getMoodConfig('day', 'clear');
    this.baseFogDensity = 0.00068;
  }

  setup(timeMode, weatherMode, graphicsKey) {
    this.presetKey = GRAPHICS_PRESETS[graphicsKey] ? graphicsKey : 'high';
    this.preset = GRAPHICS_PRESETS[this.presetKey];
    this.mood = getMoodConfig(timeMode, weatherMode);
    this.baseFogDensity = this.mood.fogDensity;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.preset.pixelRatioCap));
    this.renderer.shadowMap.enabled = this.preset.shadowsEnabled;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.mood.exposure;

    this.scene.background = new THREE.Color(this.mood.fogColor);
    this.scene.fog = new THREE.FogExp2(this.mood.fogColor, this.mood.fogDensity);

    this.buildSkyAndEnv();
    this.buildLights();
    this.setupComposer();

    return {
      isNight: this.mood.isNight,
      dayAngle: this.mood.dayAngle,
      preset: this.preset,
      mood: this.mood,
    };
  }

  buildSkyAndEnv() {
    if (this.skyTex) this.skyTex.dispose();
    if (this.envTarget) this.envTarget.dispose();

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    const s = this.mood.skyStops;
    grad.addColorStop(0, s[0]);
    grad.addColorStop(0.38, s[1]);
    grad.addColorStop(0.75, s[2]);
    grad.addColorStop(1, s[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 512);

    if (this.mood.stars) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      for (let i = 0; i < 110; i++) {
        ctx.fillRect(Math.random() * 128, Math.random() * 290, 1, 1);
      }
    }

    // Soft atmospheric cloud wisps in daytime/golden/cloudy
    if (!this.mood.isNight) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 18; i++) {
        ctx.fillRect(Math.random() * 110, 140 + Math.random() * 180, 18 + Math.random() * 32, 3 + Math.random() * 4);
      }
    }

    this.skyTex = new THREE.CanvasTexture(c);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(2400, 32, 20),
      new THREE.MeshBasicMaterial({ map: this.skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    this.scene.add(skyDome);
    this.scene.userData.skyDome = skyDome;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(
      new THREE.SphereGeometry(50, 16, 12),
      new THREE.MeshBasicMaterial({ map: this.skyTex, side: THREE.BackSide })
    ));
    this.envTarget = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = this.preset.envIntensity;
    pmrem.dispose();

    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(38, 16, 16),
      new THREE.MeshBasicMaterial({ color: this.mood.discColor, fog: false })
    );
    sunDisc.position.set(500, this.mood.isNight ? 380 : 620, -900);
    this.scene.add(sunDisc);
    this.scene.userData.sunDisc = sunDisc;
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(
      this.mood.hemiSky,
      this.mood.hemiGround,
      this.mood.hemiIntensity
    );
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(this.mood.sunColor, this.mood.sunIntensity);
    dir.position.set(160, 240, 110);
    dir.castShadow = this.preset.shadowsEnabled;
    dir.shadow.mapSize.width = this.preset.shadowMapSize;
    dir.shadow.mapSize.height = this.preset.shadowMapSize;
    dir.shadow.camera.near = 20;
    dir.shadow.camera.far = 750;
    const sBound = this.presetKey === 'low' ? 110 : 165;
    dir.shadow.camera.left = -sBound;
    dir.shadow.camera.right = sBound;
    dir.shadow.camera.top = sBound;
    dir.shadow.camera.bottom = -sBound;
    dir.shadow.bias = -0.0004;
    this.scene.add(dir);
    this.scene.add(dir.target);

    this.scene.userData.sunLight = dir;
    this.scene.userData.hemiLight = hemi;
  }

  attachPlayerHeadlight(playerGroup) {
    if (!playerGroup) return;
    if (this.headlightGroup && this.headlightGroup.parent) {
      this.headlightGroup.parent.remove(this.headlightGroup);
    }
    this.headlightGroup = new THREE.Group();

    this.headSpot = new THREE.SpotLight(0xfff4d6, 0, 58, Math.PI * 0.22, 0.55, 1.35);
    this.headSpot.position.set(0, 0.95, 0.85);
    this.headSpot.target.position.set(0, 0.1, 18);
    this.headlightGroup.add(this.headSpot, this.headSpot.target);

    // Lightweight volumetric mist scattering cone pointing forward (+Z) from headlamp
    const coneGeo = new THREE.ConeGeometry(2.1, 13, 14, 1, true);
    coneGeo.translate(0, -6.5, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.045,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(0, 0.9, 1.0);
    this.headlightGroup.add(cone);
    this.beamCones = [cone];

    playerGroup.add(this.headlightGroup);
    this.updateHeadlights(this.mood.headlightsOn);
  }

  updateHeadlights(active) {
    if (!this.headSpot) return;
    this.headSpot.intensity = active ? 3.4 : 0;
    for (const c of this.beamCones) {
      c.visible = Boolean(active);
    }
  }

  setupComposer() {
    this.disposeComposer();
    if (!this.preset.useComposer) return;

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    if (this.preset.useBloom) {
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        this.mood.bloomStrength,
        0.42,
        0.86
      );
      this.composer.addPass(this.bloomPass);
    }

    if (this.preset.useDof) {
      this.bokehPass = new BokehPass(this.scene, this.camera, {
        focus: 10.5,
        aperture: 0.00018,
        maxblur: 0.0038,
      });
      this.bokehPass.enabled = false; // Enabled only during 360° inspection / stationary cinematic view
      this.composer.addPass(this.bokehPass);
    }

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  update(player, is360View, nearRiver = false) {
    if (this.scene.fog) {
      const targetDensity = nearRiver ? this.baseFogDensity * 1.24 : this.baseFogDensity;
      this.scene.fog.density += (targetDensity - this.scene.fog.density) * 0.04;
    }

    if (this.bokehPass) {
      // Gentle DoF only during 360° vehicle inspection; keep normal driving & road razor-sharp
      this.bokehPass.enabled = Boolean(is360View && this.preset.useDof);
      if (this.bokehPass.enabled && player) {
        const dist = this.camera.position.distanceTo(player.group.position);
        this.bokehPass.uniforms.focus.value = Math.max(4, dist);
      }
    }
  }

  render() {
    if (this.composer && this.preset.useComposer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  onResize(width, height) {
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
  }

  disposeComposer() {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    this.renderPass = null;
    this.bloomPass = null;
    this.bokehPass = null;
    this.outputPass = null;
  }

  dispose() {
    this.disposeComposer();
    if (this.skyTex) {
      this.skyTex.dispose();
      this.skyTex = null;
    }
    if (this.envTarget) {
      this.envTarget.dispose();
      this.envTarget = null;
    }
    this.headlightGroup = null;
    this.headSpot = null;
    this.beamCones = [];
  }
}
