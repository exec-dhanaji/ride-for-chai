import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

export class PuddleAndParticles {
  constructor(scene, world, preset) {
    this.scene = scene;
    this.world = world;
    this.preset = preset;
    this.weatherMode = 'clear';

    // Raindrops
    this.rainPoints = null;
    this.rainCount = 0;

    // Pooled spray / dust / brake smoke InstancedMesh
    this.maxSpray = preset.sprayCount || 64;
    this.sprayMesh = null;
    this.sprayPool = [];
    this.sprayCursor = 0;
    this.dummy = new THREE.Object3D();

    // Wet road puddles (planar Reflector on high/cinematic, glossy physical fallback on balanced)
    this.puddles = [];
    this.rippleRings = [];
    this.rippleCursor = 0;
    this.planarDisabledByPerf = false;
    this.slowFrameStreak = 0;
    this._repositionTimer = 0;
    this.birdsMesh = null;
    this.birdsData = [];
  }

  init(weatherMode = 'clear', isNight = false) {
    this.weatherMode = weatherMode;
    this.buildSprayPool();
    if (!isNight && weatherMode !== 'rain') {
      this.buildBirds();
    }
    if (weatherMode === 'rain') {
      this.buildRain();
      this.buildPuddles();
    }
  }

  buildBirds() {
    const birdCount = this.preset.rainCount > 800 ? 18 : 10;
    const geo = new THREE.ConeGeometry(0.28, 0.9, 4);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    this.birdsMesh = new THREE.InstancedMesh(geo, mat, birdCount);
    this.birdsMesh.frustumCulled = false;
    for (let i = 0; i < birdCount; i++) {
      this.birdsData.push({
        angle: (i / birdCount) * Math.PI * 2 + Math.random() * 0.5,
        radius: 42 + (i % 4) * 18,
        height: 36 + (i % 3) * 8,
        speed: 0.16 + Math.random() * 0.1,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.scene.add(this.birdsMesh);
  }

  buildRain() {
    this.rainCount = this.preset.rainCount || 650;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 85;
      pos[i * 3 + 1] = Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 85;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.2,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);
  }

  buildSprayPool() {
    const geo = new THREE.SphereGeometry(0.18, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.sprayMesh = new THREE.InstancedMesh(geo, mat, this.maxSpray);
    this.sprayMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sprayMesh.frustumCulled = false;
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxSpray; i++) {
      this.sprayMesh.setMatrixAt(i, zeroMat);
      this.sprayPool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        scale: 1,
      });
    }
    this.sprayMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.sprayMesh);
  }

  buildPuddles() {
    if (this.preset.puddleMode === 'none') return;
    const usePlanar = this.preset.puddleMode === 'planar' && !this.planarDisabledByPerf;
    const puddleCount = usePlanar ? 4 : 6;
    const puddleGeo = new THREE.CircleGeometry(2.6, 18);

    for (let i = 0; i < puddleCount; i++) {
      let mesh;
      if (usePlanar && i < 3) {
        mesh = new Reflector(puddleGeo, {
          clipBias: 0.003,
          textureWidth: 256,
          textureHeight: 256,
          color: 0x3b4a5e,
        });
      } else {
        mesh = new THREE.Mesh(
          puddleGeo,
          new THREE.MeshPhysicalMaterial({
            color: 0x1e293b,
            roughness: 0.05,
            metalness: 0.25,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
          })
        );
      }
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(0, 0.022, 0);
      mesh.visible = false;
      this.scene.add(mesh);
      this.puddles.push({ mesh, x: 0, z: 0, radius: 2.6, isPlanar: usePlanar && i < 3 });
    }

    // Pooled water ripple rings
    const ringGeo = new THREE.RingGeometry(0.18, 0.26, 16);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const ring = new THREE.Mesh(ringGeo, ringMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.scene.add(ring);
      this.rippleRings.push({ mesh: ring, life: 0, maxLife: 0.55 });
    }
  }

  emitSpray(x, y, z, vx, vy, vz, scale = 1, maxLife = 0.45, colorHex = 0xdbeafe) {
    if (!this.sprayMesh) return;
    const p = this.sprayPool[this.sprayCursor];
    this.sprayCursor = (this.sprayCursor + 1) % this.maxSpray;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = 0;
    p.maxLife = maxLife;
    p.scale = scale;
    this.sprayMesh.setColorAt(this.sprayCursor === 0 ? this.maxSpray - 1 : this.sprayCursor - 1, new THREE.Color(colorHex));
    if (this.sprayMesh.instanceColor) this.sprayMesh.instanceColor.needsUpdate = true;
  }

  spawnRipple(x, z, scale = 1) {
    if (!this.rippleRings.length) return;
    const r = this.rippleRings[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % this.rippleRings.length;
    r.life = 0;
    r.maxLife = 0.55;
    r.mesh.position.set(x, 0.032, z);
    r.mesh.scale.setScalar(scale);
    r.mesh.material.opacity = 0.5;
    r.mesh.visible = true;
  }

  placePuddlesNearPlayer(player) {
    if (!this.puddles.length || !this.world) return;
    for (let i = 0; i < this.puddles.length; i++) {
      const pd = this.puddles[i];
      const angle = (i / this.puddles.length) * Math.PI * 2 + player.heading;
      const dist = 14 + (i % 3) * 18;
      const tx = player.x + Math.sin(angle) * dist;
      const tz = player.z + Math.cos(angle) * dist;
      const snapped = this.world.snapToNearestRoad(tx, tz);
      if (snapped && Math.hypot(snapped.x - tx, snapped.z - tz) < 28) {
        pd.x = snapped.x;
        pd.z = snapped.z;
        pd.mesh.position.set(pd.x, 0.022, pd.z);
        pd.mesh.visible = true;
      } else {
        pd.mesh.visible = false;
      }
    }
  }

  update(dt, player, isDrifting = false, isBraking = false) {
    // Auto-disable expensive planar reflections if frame time consistently drops below ~32 FPS
    if (dt > 0.034 && !this.planarDisabledByPerf) {
      this.slowFrameStreak++;
      if (this.slowFrameStreak > 24) {
        this.planarDisabledByPerf = true;
        for (const pd of this.puddles) {
          if (pd.isPlanar) pd.mesh.visible = false;
        }
      }
    } else {
      this.slowFrameStreak = Math.max(0, this.slowFrameStreak - 1);
    }

    // Update raindrops
    if (this.rainPoints && player) {
      this.rainPoints.position.set(player.x, 0, player.z);
      const pos = this.rainPoints.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - 34 * dt;
        if (y < 0) y = 34;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // Reposition puddles around player as they move through Nanded
    if (this.puddles.length && player) {
      this._repositionTimer -= dt;
      if (this._repositionTimer <= 0) {
        this._repositionTimer = 1.6;
        let needReposition = false;
        for (const pd of this.puddles) {
          if (!pd.mesh.visible || Math.hypot(pd.x - player.x, pd.z - player.z) > 65) {
            needReposition = true;
            break;
          }
        }
        if (needReposition) this.placePuddlesNearPlayer(player);
      }

      // Raindrop ripples & tire puddle splashes
      if (Math.random() < 0.28) {
        const pd = this.puddles[Math.floor(Math.random() * this.puddles.length)];
        if (pd.mesh.visible) {
          this.spawnRipple(pd.x + (Math.random() - 0.5) * 2.4, pd.z + (Math.random() - 0.5) * 2.4, 0.8);
        }
      }
      for (const pd of this.puddles) {
        if (!pd.mesh.visible) continue;
        if (Math.hypot(player.x - pd.x, player.z - pd.z) < pd.radius && Math.abs(player.speed) > 6) {
          if (Math.random() < 0.55) {
            this.spawnRipple(player.x, player.z, 1.4);
            this.emitSpray(
              player.x + (Math.random() - 0.5) * 0.6,
              0.25,
              player.z + (Math.random() - 0.5) * 0.6,
              (Math.random() - 0.5) * 3.5,
              2.2 + Math.random() * 1.6,
              (Math.random() - 0.5) * 3.5,
              1.1,
              0.42,
              0xe0f2fe
            );
          }
        }
      }
    }

    // Emit wheel spray / shoulder dust / brake smoke
    if (player && Math.abs(player.speed) > 7) {
      const sinH = Math.sin(player.heading);
      const cosH = Math.cos(player.heading);
      const rearX = player.x - sinH * 0.85;
      const rearZ = player.z - cosH * 0.85;

      if (this.weatherMode === 'rain' && Math.random() < 0.65) {
        this.emitSpray(
          rearX + (Math.random() - 0.5) * 0.5,
          0.22,
          rearZ + (Math.random() - 0.5) * 0.5,
          -sinH * 2.2 + (Math.random() - 0.5) * 1.4,
          1.2 + Math.random() * 1.3,
          -cosH * 2.2 + (Math.random() - 0.5) * 1.4,
          0.9,
          0.38,
          0xcbd5e1
        );
      } else if (isDrifting || (isBraking && Math.abs(player.speed) > 18)) {
        if (Math.random() < 0.55) {
          this.emitSpray(
            rearX + (Math.random() - 0.5) * 0.5,
            0.18,
            rearZ + (Math.random() - 0.5) * 0.5,
            (Math.random() - 0.5) * 1.2,
            0.75 + Math.random() * 0.6,
            (Math.random() - 0.5) * 1.2,
            1.15,
            0.48,
            0x94a3b8
          );
        }
      } else if (player.isOffRoad && Math.random() < 0.45) {
        this.emitSpray(
          rearX + (Math.random() - 0.5) * 0.6,
          0.16,
          rearZ + (Math.random() - 0.5) * 0.6,
          (Math.random() - 0.5) * 1.5,
          0.8 + Math.random() * 0.8,
          (Math.random() - 0.5) * 1.5,
          1.2,
          0.5,
          0xb89b72
        );
      }
    }

    // Update spray instances
    if (this.sprayMesh) {
      let dirty = false;
      for (let i = 0; i < this.maxSpray; i++) {
        const p = this.sprayPool[i];
        if (!p.active) continue;
        dirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          this.dummy.scale.set(0, 0, 0);
          this.dummy.updateMatrix();
          this.sprayMesh.setMatrixAt(i, this.dummy.matrix);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 4.2 * dt;
        if (p.y < 0.05) p.y = 0.05;
        const t = p.life / p.maxLife;
        const s = p.scale * (1 - t * 0.75);
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.scale.setScalar(Math.max(0.01, s));
        this.dummy.updateMatrix();
        this.sprayMesh.setMatrixAt(i, this.dummy.matrix);
      }
      if (dirty) this.sprayMesh.instanceMatrix.needsUpdate = true;
    }

    // Update ripple rings
    for (const r of this.rippleRings) {
      if (!r.mesh.visible) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.mesh.visible = false;
        continue;
      }
      const t = r.life / r.maxLife;
      r.mesh.scale.setScalar(0.8 + t * 2.6);
      r.mesh.material.opacity = 0.45 * (1 - t);
    }

    // Update gliding birds high above Nanded streets
    if (this.birdsMesh && player) {
      const t = performance.now() * 0.005;
      for (let i = 0; i < this.birdsData.length; i++) {
        const b = this.birdsData[i];
        b.angle += b.speed * dt;
        const bx = player.x + Math.cos(b.angle) * b.radius;
        const bz = player.z + Math.sin(b.angle) * b.radius;
        const by = b.height + Math.sin(t + b.phase) * 1.1;
        this.dummy.position.set(bx, by, bz);
        this.dummy.rotation.set(0, -b.angle, Math.sin(t * 2.4 + b.phase) * 0.18);
        this.dummy.scale.set(1.25, 0.32, 1.0);
        this.dummy.updateMatrix();
        this.birdsMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.birdsMesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    if (this.birdsMesh) {
      this.birdsMesh.geometry.dispose();
      this.birdsMesh.material.dispose();
      this.scene.remove(this.birdsMesh);
      this.birdsMesh = null;
      this.birdsData = [];
    }
    if (this.rainPoints) {
      this.rainPoints.geometry.dispose();
      this.rainPoints.material.dispose();
      this.scene.remove(this.rainPoints);
      this.rainPoints = null;
    }
    if (this.sprayMesh) {
      this.sprayMesh.geometry.dispose();
      this.sprayMesh.material.dispose();
      this.scene.remove(this.sprayMesh);
      this.sprayMesh = null;
    }
    for (const pd of this.puddles) {
      pd.mesh.geometry.dispose();
      if (pd.mesh.material) pd.mesh.material.dispose();
      if (pd.mesh.dispose) pd.mesh.dispose();
      this.scene.remove(pd.mesh);
    }
    this.puddles = [];
    for (const r of this.rippleRings) {
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      this.scene.remove(r.mesh);
    }
    this.rippleRings = [];
  }
}
