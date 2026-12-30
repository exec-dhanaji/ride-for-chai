import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

export class ScooterEntity {
  constructor(riderConfig, isPlayer = false) {
    this.config = riderConfig;
    this.isPlayer = isPlayer;

    this.group = new THREE.Group();
    this.x = 0;
    this.z = 0;
    this.heading = 0;
    this.speed = 0;
    this.maxSpeed = 48; // ~170 km/h arcade scale for full city
    this.boostTimer = 0;
    this.shieldTimer = 0;
    this.stunTimer = 0;
    this.heldItem = null;
    this.hasParcel = false;
    this.holdTime = 0;

    this.headSlot = new THREE.Group();
    this.headSlot.position.set(0, 2.15, -0.15);
    this.group.add(this.headSlot);

    this.parcelBadge = null;
    this.buildScooterMesh();
    this.applyCustomHead();
  }

  buildScooterMesh() {
    const bodyCol = new THREE.Color(this.config.color || '#ffbe0b');
    const accentCol = new THREE.Color(this.config.accent || '#fb5607');

    // Chassis
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.55, 2.2),
      new THREE.MeshLambertMaterial({ color: bodyCol })
    );
    chassis.position.set(0, 0.6, 0);
    this.group.add(chassis);

    // Front shield & handlebars
    const front = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.0, 0.45),
      new THREE.MeshLambertMaterial({ color: bodyCol })
    );
    front.position.set(0, 1.05, 0.85);
    this.group.add(front);

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.12, 0.15),
      new THREE.MeshLambertMaterial({ color: 0x222222 })
    );
    handle.position.set(0, 1.55, 0.85);
    this.group.add(handle);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 12);
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
    const wFront = new THREE.Mesh(wheelGeo, wheelMat);
    wFront.rotation.z = Math.PI / 2;
    wFront.position.set(0, 0.35, 0.85);
    const wBack = wFront.clone();
    wBack.position.set(0, 0.35, -0.85);
    this.group.add(wFront, wBack);

    // Rider Torso + Chai Delivery Backpack
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.9, 0.5),
      new THREE.MeshLambertMaterial({ color: accentCol })
    );
    torso.position.set(0, 1.35, -0.15);
    this.group.add(torso);

    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.75, 0.55),
      new THREE.MeshLambertMaterial({ color: bodyCol })
    );
    bag.position.set(0, 1.4, -0.68);
    this.group.add(bag);

    // Parcel indicator crown (visible when carrying parcel)
    this.parcelBadge = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffbe0b })
    );
    this.parcelBadge.position.set(0, 3.1, -0.15);
    this.parcelBadge.visible = false;
    this.group.add(this.parcelBadge);
  }

  clearHead() {
    while (this.headSlot.children.length > 0) {
      this.headSlot.remove(this.headSlot.children[0]);
    }
  }

  applyCustomHead() {
    this.clearHead();

    if (this.config.glbUrl) {
      gltfLoader.load(
        this.config.glbUrl,
        (gltf) => {
          this.clearHead();
          const model = gltf.scene;
          model.scale.setScalar(0.65);
          this.headSlot.add(model);
        },
        undefined,
        () => this.buildDefaultHead()
      );
      return;
    }

    if (this.config.faceUrl) {
      textureLoader.load(
        this.config.faceUrl,
        (tex) => {
          this.clearHead();
          const faceBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.68, 0.68, 0.68),
            [
              new THREE.MeshLambertMaterial({ color: 0xffd1a9 }),
              new THREE.MeshLambertMaterial({ color: 0xffd1a9 }),
              new THREE.MeshLambertMaterial({ color: 0x222222 }),
              new THREE.MeshLambertMaterial({ color: 0xffd1a9 }),
              new THREE.MeshLambertMaterial({ map: tex }), // front face
              new THREE.MeshLambertMaterial({ color: 0x222222 }),
            ]
          );
          this.headSlot.add(faceBox);
        },
        undefined,
        () => this.buildDefaultHead()
      );
      return;
    }

    this.buildDefaultHead();
  }

  buildDefaultHead() {
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 14),
      new THREE.MeshLambertMaterial({ color: 0xffd1a9 })
    );
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.22, 0.22),
      new THREE.MeshLambertMaterial({ color: 0x111111 })
    );
    visor.position.set(0, 0.04, 0.26);
    this.headSlot.add(head, visor);
  }

  setFaceFromFile(file) {
    const url = URL.createObjectURL(file);
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
      this.config.glbUrl = url;
      this.config.faceUrl = '';
    } else {
      this.config.faceUrl = url;
      this.config.glbUrl = '';
    }
    this.applyCustomHead();
  }

  setPosition(x, z, heading = 0) {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.group.position.set(x, 0.12, z);
    this.group.rotation.y = heading;
  }

  updatePhysics(dt, input, bounds, world = null) {
    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.shieldTimer > 0) this.shieldTimer -= dt;
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.speed *= 0.92;
      this.group.rotation.z = Math.sin(performance.now() * 0.025) * 0.35;
    } else {
      this.group.rotation.z *= 0.85;
      const top = this.boostTimer > 0 ? this.maxSpeed * 1.55 : this.maxSpeed;
      const accel = this.boostTimer > 0 ? 52 : 34;

      if (input.forward) {
        this.speed = Math.min(top, this.speed + accel * dt);
      } else if (input.backward) {
        this.speed = Math.max(-16, this.speed - 36 * dt);
      } else {
        this.speed *= Math.pow(0.25, dt);
      }

      const turnRate = (input.drift ? 3.2 : 2.3) * (this.speed >= 0 ? 1 : -1);
      if (Math.abs(this.speed) > 1.2) {
        if (input.left) this.heading += turnRate * dt;
        if (input.right) this.heading -= turnRate * dt;
      }
    }

    this.x += Math.sin(this.heading) * this.speed * dt;
    this.z += Math.cos(this.heading) * this.speed * dt;

    // Keep inside Nanded city bounds
    this.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.x));
    this.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, this.z));

    // Keep scooter strictly on Nanded cement roads (never sink or go off-road)
    if (world && world.roadSegments?.length) {
      const snapped = world.snapToNearestRoad(this.x, this.z);
      this.x = snapped.x;
      this.z = snapped.z;
      if (!snapped.onRoad) {
        this.speed *= 0.9;
      }
    }

    this.group.position.set(this.x, 0.12, this.z);
    this.group.rotation.y = this.heading;
    this.parcelBadge.visible = this.hasParcel;
  }
}
