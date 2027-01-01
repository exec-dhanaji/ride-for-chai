import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VEHICLES } from '../config/vehiclesConfig.js';
import { buildScooterBody, buildFourOrThreeWheelerBody, attachOptionalVehicleGLB, disposeObject3D, createVehicleContactShadow } from './VehicleModels.js';

const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

function createPlateTexture(text = 'MH 26\nCH 0143') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 60);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(4, 4, 18, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 13, 36);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 20px monospace';
  const lines = text.split('\n');
  ctx.fillText(lines[0] || 'MH 26', 74, 27);
  ctx.fillText(lines[1] || 'CH 0143', 74, 50);
  return new THREE.CanvasTexture(c);
}

export class ScooterEntity {
  constructor(riderConfig, isPlayer = false, vehicleSpec = VEHICLES[0]) {
    this.config = riderConfig;
    this.isPlayer = isPlayer;
    this.vehicleSpec = vehicleSpec || VEHICLES[0];

    this.group = new THREE.Group();
    this.leanGroup = new THREE.Group();
    this.group.add(this.leanGroup);

    this.chassisGroup = new THREE.Group();
    this.leanGroup.add(this.chassisGroup);

    // Attach riderGroup to root group (not leanGroup) so falling/standing/walking
    // stay upright in road-plane coordinates while the bike tips independently
    this.riderGroup = new THREE.Group();
    this.group.add(this.riderGroup);

    this.frontForkGroup = new THREE.Group();
    this.frontForkGroup.position.set(0, 0.78, 0.78);
    this.chassisGroup.add(this.frontForkGroup);

    this.x = 0;
    this.z = 0;
    this.heading = 0;
    this.speed = 0;
    this.maxSpeed = this.vehicleSpec.maxSpeed ?? 52;
    this.accelRate = this.vehicleSpec.accel ?? 26;
    this.brakeRate = this.vehicleSpec.brake ?? 48;
    this.turnRate = this.vehicleSpec.turnRate ?? 1.95;
    this.driftTurn = this.vehicleSpec.driftTurn ?? 2.65;
    this.leanScale = this.vehicleSpec.leanScale ?? 1.0;
    this.grip = this.vehicleSpec.grip ?? 1.0;
    this.mass = this.vehicleSpec.mass ?? 1.0;
    this.offroadGrip = this.vehicleSpec.offroadGrip ?? 0.72;
    this.collisionRadius = this.vehicleSpec.collisionRadius ?? 0.9;
    this.wheelRadius = this.vehicleSpec.wheelRadius ?? 0.36;
    this.angularVel = 0;
    this.leanAngle = 0;
    this.steerAngle = 0;
    this.suspHeave = 0;
    this.suspVel = 0;
    this.suspPitch = 0;
    this.wheelSpin = 0;

    this.boostTimer = 0;
    this.shieldTimer = 0;
    this.stunTimer = 0;
    this.crashState = 'none'; // 'none' | 'falling' | 'settled' | 'getting_up' | 'walking_back' | 'mounting'
    this.crashTimer = 0;
    this.crashSide = 1;
    this.recoveryGraceTimer = 0;
    this.heldItem = null;
    this.hasParcel = false;
    this.holdTime = 0;

    this.headSlot = new THREE.Group();
    this.headSlot.position.set(0, 0.66, 0.04);
    this.riderParts = null;

    this.frontWheel = null;
    this.rearWheel = null;
    this.allWheels = [];
    this.steerWheelPivots = [];
    this.parcelBadge = null;
    this.shieldMesh = null;

    this.buildVehicleBySpec();
    attachOptionalVehicleGLB(this, this.vehicleSpec);
    this.group.traverse((o) => {
      if (o.isMesh && !o.material?.transparent) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    if (this.vehicleSpec.hasRider) {
      this.applyCustomHead();
    }
  }

  dispose() {
    disposeObject3D(this.group);
  }

  buildVehicleBySpec() {
    const id = this.vehicleSpec.id;
    const color = this.isPlayer ? this.vehicleSpec.defaultColor : (this.config.color || this.vehicleSpec.defaultColor);
    if (id === 'motorcycle') {
      this.buildMotorcycleMesh();
      if (this.frontWheel) this.allWheels.push(this.frontWheel);
      if (this.rearWheel) this.allWheels.push(this.rearWheel);
    } else if (id === 'scooter') {
      const built = buildScooterBody(this.chassisGroup, this.frontForkGroup, this.vehicleSpec, color);
      this.allWheels = built.wheels;
      this.steerWheelPivots = built.steerWheels;
      this.buildRiderAndBadges(true);
    } else {
      const built = buildFourOrThreeWheelerBody(this.chassisGroup, this.vehicleSpec, color);
      this.allWheels = built.wheels;
      this.steerWheelPivots = built.steerWheels;
      this.buildRiderAndBadges(false);
    }
  }

  buildRiderAndBadges(includeRider) {
    if (includeRider) {
      // Reuse motorcycle rider builder by calling buildMotorcycleMesh's rider section?
      // Simpler: build the articulated rider directly on this.riderGroup
      this.buildArticulatedRider();
    }
    this.parcelBadge = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffbe0b })
    );
    this.parcelBadge.position.set(0, includeRider ? 2.55 : 2.65, -0.05);
    this.parcelBadge.visible = false;
    this.chassisGroup.add(this.parcelBadge);

    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(includeRider ? 1.55 : 2.3, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x06d6a0, wireframe: true, transparent: true, opacity: 0.4 })
    );
    this.shieldMesh.position.y = 1.25;
    this.shieldMesh.visible = false;
    this.chassisGroup.add(this.shieldMesh);
  }

  buildArticulatedRider() {
    const jacketMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.config.accent || '#fb5607'), roughness: 0.72 });
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.config.color || '#ffbe0b'), roughness: 0.2, metalness: 0.3 });
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.1, metalness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.75 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

    const hipsGroup = new THREE.Group();
    hipsGroup.position.set(0, 0.86, -0.26);
    this.riderGroup.add(hipsGroup);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.24), jeansMat);
    hipsGroup.add(pelvis);

    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.08, 0);
    hipsGroup.add(torsoPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.24), jacketMat);
    torso.position.set(0, 0.24, 0.02);
    torsoPivot.add(torso);

    const backpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.36, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.65 })
    );
    backpack.position.set(0, 0.24, -0.17);
    torsoPivot.add(backpack);

    this.headSlot.position.set(0, 0.62, 0.04);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), skinMat);
    neck.position.set(0, 0.52, 0.04);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), helmetMat);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.12), visorMat);
    visor.position.set(0, 0.02, 0.15);
    this.headSlot.add(helmet, visor);
    torsoPivot.add(neck, this.headSlot);

    const makeArm = (side) => {
      const sh = new THREE.Group();
      sh.position.set(side * 0.23, 0.44, 0.02);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.26, 8), jacketMat);
      upper.position.set(0, -0.13, 0);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.24, 8), jacketMat);
      fore.position.set(0, -0.12, 0);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), gloveMat);
      glove.position.set(0, -0.24, 0);
      elbow.add(fore, glove);
      sh.add(upper, elbow);
      torsoPivot.add(sh);
      return { sh, elbow };
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    leftArm.sh.rotation.set(-0.95, 0, -0.12);
    leftArm.elbow.rotation.set(-0.55, 0, 0);
    rightArm.sh.rotation.set(-0.95, 0, 0.12);
    rightArm.elbow.rotation.set(-0.55, 0, 0);

    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.12, -0.02, 0.08);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.056, 0.34, 8), jeansMat);
      thigh.position.set(0, -0.16, 0);
      const knee = new THREE.Group();
      knee.position.set(0, -0.32, 0);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.042, 0.34, 8), jeansMat);
      shin.position.set(0, -0.16, 0);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.22), shoeMat);
      shoe.position.set(0, -0.35, 0.05);
      knee.add(shin, shoe);
      hip.add(thigh, knee);
      hipsGroup.add(hip);
      return { hip, knee };
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);
    leftLeg.hip.rotation.set(-1.15, 0, -0.08);
    leftLeg.knee.rotation.set(1.25, 0, 0);
    rightLeg.hip.rotation.set(-1.15, 0, 0.08);
    rightLeg.knee.rotation.set(1.25, 0, 0);

    this.riderParts = { hipsGroup, torsoPivot, leftArm, rightArm, leftLeg, rightLeg };
  }

  createWheelMesh(radius = 0.36, width = 0.14) {
    const wg = new THREE.Group();

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.85, metalness: 0.05 });
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.07, 0.075, 10, 22), tireMat);
    tire.rotation.y = Math.PI / 2;
    wg.add(tire);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.35, metalness: 0.75 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.12, radius - 0.12, width * 0.7, 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);

    // Alloy spokes
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, (radius - 0.13) * 2, 0.03), rimMat);
      spoke.rotation.x = (i * Math.PI) / 5;
      wg.add(spoke);
    }

    // Brake disc
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.02, 16),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.9 })
    );
    disc.rotation.z = Math.PI / 2;
    disc.position.x = 0.06;
    wg.add(disc);

    return wg;
  }

  buildMotorcycleMesh() {
    const bodyCol = new THREE.Color(this.config.color || '#ffbe0b');
    const accentCol = new THREE.Color(this.config.accent || '#fb5607');

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: bodyCol,
      roughness: 0.32,
      metalness: 0.36,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.08,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.5, metalness: 0.65 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.9 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88, metalness: 0.05 });
    const engineMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.45, metalness: 0.75 });

    // Rear wheel & swingarm
    this.rearWheel = this.createWheelMesh(0.36, 0.15);
    this.rearWheel.position.set(0, 0.36, -0.78);
    this.chassisGroup.add(this.rearWheel);
    this.group.add(createVehicleContactShadow(1.1, 2.35));

    const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.62), frameMat);
    swingarm.position.set(0, 0.38, -0.48);
    this.chassisGroup.add(swingarm);

    // Twin rear shock absorbers
    for (const side of [-0.13, 0.13]) {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.38, 8), chromeMat);
      shock.position.set(side, 0.56, -0.62);
      shock.rotation.x = 0.32;
      this.chassisGroup.add(shock);
    }

    // Engine block + cooling fins + crankcase
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.38), engineMat);
    engine.position.set(0, 0.48, 0.04);
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.38, 12), chromeMat);
    crank.rotation.z = Math.PI / 2;
    crank.position.set(0, 0.38, 0.02);
    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.34), frameMat);
      fin.position.set(0, 0.56 + f * 0.055, 0.06);
      this.chassisGroup.add(fin);
    }
    this.chassisGroup.add(engine, crank);

    // Tubular lower frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 1.05), frameMat);
    frame.position.set(0, 0.68, -0.05);
    this.chassisGroup.add(frame);

    // Chrome Exhaust Pipe + Tapered Muffler on right side
    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.72, 10), chromeMat);
    exhaustPipe.rotation.x = Math.PI / 2;
    exhaustPipe.position.set(0.21, 0.34, -0.15);
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.66, 12), frameMat);
    muffler.rotation.x = Math.PI / 2 - 0.12;
    muffler.position.set(0.23, 0.42, -0.62);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.08, 12), chromeMat);
    tip.rotation.x = Math.PI / 2 - 0.12;
    tip.position.set(0.23, 0.46, -0.96);
    this.chassisGroup.add(exhaustPipe, muffler, tip);

    // Sculpted Teardrop Fuel Tank (extruded side profile with rounded bevels)
    const tankShape = new THREE.Shape();
    tankShape.moveTo(-0.28, -0.1);
    tankShape.lineTo(0.24, -0.06);
    tankShape.quadraticCurveTo(0.32, 0.08, 0.14, 0.17);
    tankShape.quadraticCurveTo(-0.08, 0.18, -0.28, 0.02);
    tankShape.closePath();
    const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 3,
    });
    tankGeo.rotateY(-Math.PI / 2);
    tankGeo.translate(0.14, 0.94, 0.26);
    const tank = new THREE.Mesh(tankGeo, paintMat);
    const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 12), chromeMat);
    tankCap.position.set(0, 1.16, 0.3);
    // Side tank shrouds
    for (const side of [-0.21, 0.21]) {
      const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.32), new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.35 }));
      shroud.position.set(side, 0.88, 0.34);
      shroud.rotation.x = -0.25;
      this.chassisGroup.add(shroud);
    }
    this.chassisGroup.add(tank, tankCap);

    // Curved Stepped Seat + Pillion Grab Rail
    const seatMain = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.54), seatMat);
    seatMain.position.set(0, 0.83, -0.22);
    const seatRear = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.34), seatMat);
    seatRear.position.set(0, 0.89, -0.58);
    seatRear.rotation.x = 0.16;
    const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 14, Math.PI), chromeMat);
    grabRail.rotation.x = Math.PI / 2;
    grabRail.rotation.z = Math.PI;
    grabRail.position.set(0, 0.9, -0.74);
    this.chassisGroup.add(seatMain, seatRear, grabRail);

    // Curved Rear Mudguard + Taillight + MH-26 Registration Plate
    const rearFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.18, 14, 1, true, -0.8, 1.5),
      frameMat
    );
    rearFender.rotation.z = Math.PI / 2;
    rearFender.position.set(0, 0.36, -0.78);
    const taillight = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.08, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xff1e38 })
    );
    taillight.position.set(0, 0.84, -0.88);
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.13, 0.02),
      new THREE.MeshBasicMaterial({ map: createPlateTexture('MH 26\nCH 0143') })
    );
    plate.position.set(0, 0.66, -1.04);
    plate.rotation.x = -0.25;
    this.chassisGroup.add(rearFender, taillight, plate);

    // Front Steering Assembly (forks, wheel, curved fender, headlamp, handlebars, mirrors)
    this.frontWheel = this.createWheelMesh(0.36, 0.13);
    this.frontWheel.position.set(0, -0.42, 0.06);
    this.frontForkGroup.add(this.frontWheel);

    for (const side of [-0.11, 0.11]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.76, 8), chromeMat);
      fork.position.set(side, -0.08, 0.02);
      fork.rotation.x = -0.22;
      this.frontForkGroup.add(fork);
    }

    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.41, 0.41, 0.16, 14, 1, true, -0.65, 1.3),
      paintMat
    );
    frontFender.rotation.z = Math.PI / 2;
    frontFender.position.set(0, -0.42, 0.06);
    this.frontForkGroup.add(frontFender);

    // Headlamp + Cowl + Amber Indicators
    const headlamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff8d6 })
    );
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(0, 0.16, 0.16);
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.2), paintMat);
    cowl.position.set(0, 0.18, 0.08);
    const flyscreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.72 })
    );
    flyscreen.position.set(0, 0.34, 0.1);
    flyscreen.rotation.x = -0.55;
    const speedo = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    speedo.position.set(0, 0.35, 0.03);
    speedo.rotation.x = -0.6;
    this.frontForkGroup.add(headlamp, cowl, flyscreen, speedo);

    for (const side of [-0.18, 0.18]) {
      const ind = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.05, 0.06),
        new THREE.MeshBasicMaterial({ color: 0xff9f1c })
      );
      ind.position.set(side, 0.16, 0.12);
      this.frontForkGroup.add(ind);
    }

    // Handlebars, grips & rear-view mirrors
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8), frameMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.34, -0.04);
    this.frontForkGroup.add(handlebar);

    for (const side of [-0.36, 0.36]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), seatMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side, 0.34, -0.04);
      const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), frameMat);
      mirrorStem.position.set(side * 0.85, 0.43, -0.02);
      mirrorStem.rotation.z = -side * 0.5;
      const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.03), frameMat);
      mirrorHead.position.set(side * 0.96, 0.5, -0.02);
      this.frontForkGroup.add(grip, mirrorStem, mirrorHead);
    }

    // Articulated Human Rider (pelvis, torso, shoulders, forearms, gloves, thighs, shins, shoes, helmet)
    const jacketMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.72 });
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });

    const hipsGroup = new THREE.Group();
    hipsGroup.position.set(0, 0.94, -0.2);
    this.riderGroup.add(hipsGroup);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.24), jeansMat);
    hipsGroup.add(pelvis);

    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.08, 0);
    torsoPivot.rotation.x = 0.24;
    hipsGroup.add(torsoPivot);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.52, 10), jacketMat);
    chest.position.set(0, 0.28, 0);
    chest.scale.set(1.15, 1, 0.78);
    const reflStrip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.26), stripMat);
    reflStrip.position.set(0, 0.28, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0xd9a077 }));
    neck.position.set(0, 0.56, 0.02);
    torsoPivot.add(chest, reflStrip, neck, this.headSlot);

    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.26), paintMat);
    bag.position.set(0, 0.3, -0.24);
    torsoPivot.add(bag);

    const makeArm = (side) => {
      const sh = new THREE.Group();
      sh.position.set(side * 0.24, 0.46, 0.02);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.28, 8), jacketMat);
      upper.position.set(0, -0.13, 0);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.26, 8), jacketMat);
      fore.position.set(0, -0.12, 0);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), gloveMat);
      glove.position.set(0, -0.26, 0);
      elbow.add(fore, glove);
      sh.add(upper, elbow);
      torsoPivot.add(sh);
      return { sh, elbow };
    };

    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    // Seated pose: arms reach forward to handlebars
    leftArm.sh.rotation.set(-0.95, 0, -0.12);
    leftArm.elbow.rotation.set(-0.55, 0, 0);
    rightArm.sh.rotation.set(-0.95, 0, 0.12);
    rightArm.elbow.rotation.set(-0.55, 0, 0);

    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.14, -0.02, 0.02);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.38, 8), jeansMat);
      thigh.position.set(0, -0.18, 0);
      const knee = new THREE.Group();
      knee.position.set(0, -0.36, 0);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.38, 8), jeansMat);
      shin.position.set(0, -0.18, 0);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.22), shoeMat);
      shoe.position.set(0, -0.39, 0.05);
      knee.add(shin, shoe);
      hip.add(thigh, knee);
      hipsGroup.add(hip);
      return { hip, knee };
    };

    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);
    // Seated pose: knees bent onto footpegs
    leftLeg.hip.rotation.set(-0.85, 0, -0.18);
    leftLeg.knee.rotation.set(1.15, 0, 0);
    rightLeg.hip.rotation.set(-0.85, 0, 0.18);
    rightLeg.knee.rotation.set(1.15, 0, 0);

    this.riderParts = { hipsGroup, torsoPivot, leftArm, rightArm, leftLeg, rightLeg };

    // Parcel indicator crown (visible when carrying parcel)
    this.parcelBadge = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffbe0b })
    );
    this.parcelBadge.position.set(0, 2.55, -0.05);
    this.parcelBadge.visible = false;
    this.chassisGroup.add(this.parcelBadge);

    // Bun Maska Shield bubble (visible when shieldTimer > 0)
    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x06d6a0,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
      })
    );
    this.shieldMesh.position.set(0, 1.0, 0);
    this.shieldMesh.visible = false;
    this.chassisGroup.add(this.shieldMesh);

    this.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    // Soft ground contact shadow directly under tires
    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.scale.set(0.65, 1.35, 1);
    contactShadow.position.set(0, 0.02, 0);
    this.group.add(contactShadow);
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
          model.scale.setScalar(0.55);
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
            new THREE.BoxGeometry(0.54, 0.54, 0.54),
            [
              new THREE.MeshStandardMaterial({ color: 0xffd1a9 }),
              new THREE.MeshStandardMaterial({ color: 0xffd1a9 }),
              new THREE.MeshStandardMaterial({ color: 0x222222 }),
              new THREE.MeshStandardMaterial({ color: 0xffd1a9 }),
              new THREE.MeshStandardMaterial({ map: tex }),
              new THREE.MeshStandardMaterial({ color: 0x222222 }),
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
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 14),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(this.config.color || '#ffbe0b'), roughness: 0.3 })
    );
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.15, metalness: 0.6 })
    );
    visor.position.set(0, 0.02, 0.2);
    this.headSlot.add(helmet, visor);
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
    this.group.position.set(x, 0.08, z);
    this.group.rotation.y = heading;
  }

  bumpSuspension(impulse = -0.9) {
    this.suspVel += impulse;
  }

  triggerCrash(side = 1) {
    if (this.crashState !== 'none' || this.recoveryGraceTimer > 0) {
      return false;
    }
    this.crashState = 'falling';
    this.crashTimer = 0;
    this.crashSide = side >= 0 ? 1 : -1;
    this.stunTimer = 0;
    this.angularVel = 0;
    this.leanAngle = 0;
    this.steerAngle = 0;
    return true;
  }

  resetRecovery(x, z, heading) {
    this.crashState = 'none';
    this.crashTimer = 0;
    this.stunTimer = 0;
    this.speed = 0;
    this.angularVel = 0;
    this.leanAngle = 0;
    this.leanGroup.rotation.z = 0;
    this.leanGroup.position.y = 0;
    this.riderGroup.position.set(0, 0, 0);
    this.riderGroup.rotation.set(0, 0, 0);
    if (this.riderParts) {
      const rp = this.riderParts;
      rp.hipsGroup.position.set(0, 0.94, -0.2);
      rp.torsoPivot.rotation.set(0.24, 0, 0);
      rp.leftArm.sh.rotation.set(-0.95, 0, -0.12);
      rp.leftArm.elbow.rotation.set(-0.55, 0, 0);
      rp.rightArm.sh.rotation.set(-0.95, 0, 0.12);
      rp.rightArm.elbow.rotation.set(-0.55, 0, 0);
      rp.leftLeg.hip.rotation.set(-0.85, 0, -0.18);
      rp.leftLeg.knee.rotation.set(1.15, 0, 0);
      rp.rightLeg.hip.rotation.set(-0.85, 0, 0.18);
      rp.rightLeg.knee.rotation.set(1.15, 0, 0);
    }
    this.recoveryGraceTimer = 2.5;
    if (typeof x === 'number' && typeof z === 'number') {
      this.setPosition(x, z, heading ?? this.heading);
    }
  }

  updatePhysics(dt, input, bounds, world = null) {
    if (dt <= 0) return;
    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.shieldTimer > 0) this.shieldTimer -= dt;
    if (this.recoveryGraceTimer > 0) this.recoveryGraceTimer -= dt;

    // Frame-rate independent exponential damping helper
    const damp = (cur, target, lambda) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

    // Handle Crash, Fall, and Recovery animation state machine
    if (this.crashState !== 'none') {
      this.crashTimer += dt;
      this.speed *= Math.exp(-3.6 * dt);
      this.x += Math.sin(this.heading) * this.speed * dt;
      this.z += Math.cos(this.heading) * this.speed * dt;
      if (bounds) {
        this.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.x));
        this.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, this.z));
      }

      const s = this.crashSide;
      if (!this.vehicleSpec.hasRider) {
        // 3/4-wheeler crash: skid/spin with realistic body tilt, settle, then recover to road
        if (this.crashState === 'falling') {
          const maxTilt = this.vehicleSpec.id === 'auto_rickshaw' ? 0.28 : 0.14;
          this.leanGroup.rotation.z = damp(this.leanGroup.rotation.z, s * maxTilt, 10);
          this.heading += s * 0.9 * (1 - Math.min(1, this.crashTimer / 0.85)) * dt;
          if (this.crashTimer >= 0.85) {
            this.crashState = 'settled';
            this.crashTimer = 0;
          }
        } else {
          this.leanGroup.rotation.z = damp(this.leanGroup.rotation.z, 0, 8);
          if (this.crashTimer >= 0.65) {
            if (world && world.snapToNearestRoad) {
              const snapped = world.snapToNearestRoad(this.x, this.z);
              let safeHeading = this.heading;
              if (snapped.seg) {
                const sdx = snapped.seg.x2 - snapped.seg.x1;
                const sdz = snapped.seg.z2 - snapped.seg.z1;
                const fwdDot = Math.sin(this.heading) * sdx + Math.cos(this.heading) * sdz;
                safeHeading = Math.atan2(fwdDot >= 0 ? sdx : -sdx, fwdDot >= 0 ? sdz : -sdz);
              }
              this.resetRecovery(snapped.roadX ?? snapped.x, snapped.roadZ ?? snapped.z, safeHeading);
            } else {
              this.resetRecovery(this.x, this.z, this.heading);
            }
          }
        }
        const roadY = world?.roadTopY ?? 0.08;
        this.group.position.set(this.x, roadY, this.z);
        this.group.rotation.y = this.heading;
        this.parcelBadge.visible = this.hasParcel;
        return;
      }

      if (this.crashState === 'falling') {
        const p = Math.min(1, this.crashTimer / 0.85);
        const ease = 1 - Math.pow(1 - p, 2);
        // Bike tips onto its side
        this.leanGroup.rotation.z = damp(this.leanGroup.rotation.z, s * 1.25, 9);
        this.leanGroup.position.y = ease * 0.22;
        // Rider detaches and lands safely on the road beside the bike (world-aligned road plane)
        this.riderGroup.position.set(s * ease * 1.65, Math.sin(p * Math.PI) * 0.45 + ease * 0.12, ease * 1.15);
        this.riderGroup.rotation.set(-ease * 1.35, s * ease * 0.25, s * ease * 0.4);
        if (this.riderParts) {
          const rp = this.riderParts;
          rp.hipsGroup.position.set(0, 0.78, -0.1);
          rp.leftLeg.hip.rotation.set(-0.4, 0, -0.15);
          rp.rightLeg.hip.rotation.set(-0.2, 0, 0.15);
        }
        if (this.crashTimer >= 0.85) {
          this.crashState = 'settled';
          this.crashTimer = 0;
        }
      } else if (this.crashState === 'settled') {
        if (this.crashTimer >= 0.6) {
          this.crashState = 'getting_up';
          this.crashTimer = 0;
        }
      } else if (this.crashState === 'getting_up') {
        const p = Math.min(1, this.crashTimer / 0.55);
        this.riderGroup.position.set(s * 1.65, (1 - p) * 0.12, 1.15);
        this.riderGroup.rotation.set(-(1 - p) * 1.35, s * (1 - p) * 0.25, s * (1 - p) * 0.4);
        if (this.riderParts) {
          const rp = this.riderParts;
          rp.hipsGroup.position.set(0, 0.78, -0.1);
          rp.torsoPivot.rotation.set(0.24 * (1 - p), 0, 0);
          rp.leftLeg.hip.rotation.set(-0.85 * (1 - p), 0, -0.08);
          rp.leftLeg.knee.rotation.set(1.15 * (1 - p), 0, 0);
          rp.rightLeg.hip.rotation.set(-0.85 * (1 - p), 0, 0.08);
          rp.rightLeg.knee.rotation.set(1.15 * (1 - p), 0, 0);
          rp.leftArm.sh.rotation.set(-0.95 * (1 - p), 0, -0.15);
          rp.leftArm.elbow.rotation.set(-0.55 * (1 - p), 0, 0);
          rp.rightArm.sh.rotation.set(-0.95 * (1 - p), 0, 0.15);
          rp.rightArm.elbow.rotation.set(-0.55 * (1 - p), 0, 0);
        }
        if (this.crashTimer >= 0.55) {
          this.crashState = 'walking_back';
          this.crashTimer = 0;
        }
      } else if (this.crashState === 'walking_back') {
        const p = Math.min(1, this.crashTimer / 0.85);
        const walkCycle = this.crashTimer * 10;
        const stride = Math.sin(walkCycle) * 0.52;
        const walkBob = Math.abs(Math.sin(walkCycle)) * 0.055;
        this.riderGroup.position.set(s * (1 - p) * 1.65, walkBob, (1 - p) * 1.15);
        this.riderGroup.rotation.set(0, -s * 0.7, 0);
        if (this.riderParts) {
          const rp = this.riderParts;
          rp.hipsGroup.position.set(0, 0.78, -0.1);
          rp.torsoPivot.rotation.set(0.08, 0, 0);
          rp.leftLeg.hip.rotation.set(stride, 0, -0.05);
          rp.leftLeg.knee.rotation.set(Math.max(0, -stride * 0.65), 0, 0);
          rp.rightLeg.hip.rotation.set(-stride, 0, 0.05);
          rp.rightLeg.knee.rotation.set(Math.max(0, stride * 0.65), 0, 0);
          rp.leftArm.sh.rotation.set(-stride * 0.6, 0, -0.12);
          rp.rightArm.sh.rotation.set(stride * 0.6, 0, 0.12);
        }
        // Bike rights itself safely onto both wheels
        this.leanGroup.rotation.z = s * (1 - p) * 1.25;
        this.leanGroup.position.y = (1 - p) * 0.22;
        if (this.crashTimer >= 0.85) {
          this.crashState = 'mounting';
          this.crashTimer = 0;
        }
      } else if (this.crashState === 'mounting') {
        const p = Math.min(1, this.crashTimer / 0.35);
        this.riderGroup.position.set(0, Math.sin(p * Math.PI) * 0.22, 0);
        this.riderGroup.rotation.set(0, -s * 0.7 * (1 - p), 0);
        if (this.riderParts) {
          const rp = this.riderParts;
          rp.hipsGroup.position.set(0, 0.78 + p * 0.16, -0.1 - p * 0.1);
          rp.torsoPivot.rotation.set(p * 0.24, 0, 0);
          rp.leftLeg.hip.rotation.set(-p * 0.85, 0, -0.05 - p * 0.13);
          rp.leftLeg.knee.rotation.set(p * 1.15, 0, 0);
          rp.rightLeg.hip.rotation.set(-p * 0.85, 0, 0.05 + p * 0.13 + Math.sin(p * Math.PI) * 0.55);
          rp.rightLeg.knee.rotation.set(p * 1.15, 0, 0);
          rp.leftArm.sh.rotation.set(-p * 0.95, 0, -0.12);
          rp.leftArm.elbow.rotation.set(-p * 0.55, 0, 0);
          rp.rightArm.sh.rotation.set(-p * 0.95, 0, 0.12);
          rp.rightArm.elbow.rotation.set(-p * 0.55, 0, 0);
        }
        if (this.crashTimer >= 0.35) {
          // Place bike safely on nearby road and orient it along the road before returning control
          let safeX = this.x;
          let safeZ = this.z;
          let safeHeading = this.heading;
          if (world && world.roadSegments?.length) {
            const snapped = world.snapToNearestRoad(this.x, this.z);
            safeX = snapped.x;
            safeZ = snapped.z;
            if (snapped.seg) {
              const sdx = snapped.seg.x2 - snapped.seg.x1;
              const sdz = snapped.seg.z2 - snapped.seg.z1;
              const fwdDot = Math.sin(this.heading) * sdx + Math.cos(this.heading) * sdz;
              safeHeading = Math.atan2(fwdDot >= 0 ? sdx : -sdx, fwdDot >= 0 ? sdz : -sdz);
            }
          }
          this.resetRecovery(safeX, safeZ, safeHeading);
        }
      }

      const roadY = world?.roadTopY ?? 0.08;
      this.group.position.set(this.x, roadY, this.z);
      this.group.rotation.y = this.heading;
      this.parcelBadge.visible = this.hasParcel;
      return;
    }

    let targetLean = 0;
    let targetSteer = 0;
    let targetPitch = 0;
    let targetAngVel = 0;

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.speed *= Math.exp(-1.7 * dt);
      targetLean = Math.sin(performance.now() * 0.025) * 0.45;
    } else {
      const top = (this.boostTimer > 0 && !input.inRespectZone)
        ? this.maxSpeed * 1.45
        : input.inRespectZone
          ? this.maxSpeed * 0.4
          : this.maxSpeed;
      const accel = this.boostTimer > 0 ? this.accelRate * 1.65 : this.accelRate;

      // Support both digital (left/right) and proportional (-1..1 steerAxis) input
      const turnInput = typeof input.steerAxis === 'number'
        ? Math.max(-1, Math.min(1, input.steerAxis))
        : (input.left ? 1 : 0) - (input.right ? 1 : 0);

      const steerSens = input.steerSensitivity || 1.0;
      const wetGrip = (input.wetGrip || 1.0) * this.grip;
      const speedAbs = Math.abs(this.speed);
      const speedFactor = Math.min(1, speedAbs / 14);
      const maxTurnRate = (input.drift && !input.inRespectZone ? this.driftTurn : this.turnRate) * steerSens * Math.min(1.12, wetGrip) * (this.speed >= 0 ? 1 : -1) * (0.3 + 0.7 * speedFactor);

      if (speedAbs > 0.6 && Math.abs(turnInput) > 0.01) {
        targetAngVel = turnInput * maxTurnRate;
      }

      // Smooth angular velocity for curved, continuous cornering (no 90-degree snaps)
      this.angularVel = damp(this.angularVel, targetAngVel, 9.5);
      this.heading += this.angularVel * dt;

      // Cornering speed modulation: slow gently into tight turns, hold steady through apex, accelerate on exit
      const turnSharpness = Math.min(1, Math.abs(this.angularVel) / 2.0);
      const cornerTop = top * (1 - turnSharpness * (input.drift ? 0.24 : 0.16));

      if (input.forward) {
        if (this.speed > cornerTop) {
          // Gentle pre-turn / mid-turn scrub rather than sudden brake
          this.speed = damp(this.speed, cornerTop, 2.8);
          targetPitch = 0.02;
        } else {
          const exitScale = 1 - turnSharpness * 0.35;
          this.speed = Math.min(cornerTop, this.speed + accel * exitScale * dt);
          targetPitch = -0.045 * exitScale;
        }
      } else if (input.backward) {
        if (this.speed > 2) {
          this.speed = Math.max(0, this.speed - this.brakeRate * wetGrip * dt);
          targetPitch = 0.075;
        } else {
          this.speed = Math.max(-10, this.speed - 18 * dt);
        }
      } else {
        this.speed *= Math.exp(-0.88 * dt);
      }

      // Centripetal lean (2-wheelers lean inward) or body roll (3/4-wheelers roll slightly outward)
      const centripetal = (this.speed * -this.angularVel) / 28;
      targetLean = Math.max(-0.56, Math.min(0.56, centripetal * this.leanScale * (input.drift ? 1.15 : 1.0)));
      targetSteer = Math.max(-0.38, Math.min(0.38, this.angularVel * 0.16));
    }

    // Smooth motorcycle lean, handlebar steering, and suspension spring (frame-rate independent)
    this.leanAngle = damp(this.leanAngle, targetLean, 9.5);
    this.steerAngle = damp(this.steerAngle, targetSteer, 11.5);
    this.suspPitch = damp(this.suspPitch, targetPitch, 8.5);

    this.suspVel += (-this.suspHeave * 95 - this.suspVel * 11) * dt;
    this.suspHeave = Math.max(-0.12, Math.min(0.12, this.suspHeave + this.suspVel * dt));

    this.leanGroup.rotation.z = this.leanAngle;
    // Keep both wheels touching the road surface (clamp downward heave)
    this.chassisGroup.position.y = Math.max(-0.04, this.suspHeave);
    this.chassisGroup.rotation.x = this.suspPitch;
    this.frontForkGroup.rotation.y = this.steerAngle;
    for (const sp of this.steerWheelPivots) {
      sp.rotation.y = this.steerAngle;
    }

    // Sync seated riderGroup with bike lean & suspension while riding
    this.riderGroup.position.set(0, this.chassisGroup.position.y, 0);
    this.riderGroup.rotation.set(this.suspPitch, 0, this.leanAngle);

    // Live seated rider posture: lean into turns, look into corners, subtle idle breathing
    if (this.riderParts) {
      const rp = this.riderParts;
      const speedRatio = Math.min(1, Math.abs(this.speed) / this.maxSpeed);
      const idleBreath = Math.abs(this.speed) < 0.6 ? Math.sin(performance.now() * 0.003) * 0.018 : 0;
      rp.torsoPivot.rotation.x = 0.22 + speedRatio * 0.14 + this.suspPitch * 1.4 + idleBreath;
      rp.torsoPivot.rotation.y = this.steerAngle * 0.45;
      rp.torsoPivot.rotation.z = -this.leanAngle * 0.22;
      rp.leftArm.sh.rotation.y = this.steerAngle * 0.45;
      rp.rightArm.sh.rotation.y = this.steerAngle * 0.45;
      // Real rider turns head slightly into the corner and keeps eyes level with the horizon
      this.headSlot.rotation.y = this.steerAngle * 0.7;
      this.headSlot.rotation.z = -this.leanAngle * 0.28;
    }

    // Spin wheels proportionally to speed and wheel radius
    this.wheelSpin += (this.speed / (this.wheelRadius || 0.36)) * dt;
    for (const w of this.allWheels) {
      w.rotation.x = this.wheelSpin;
    }

    // Dynamic brake light & turn indicator emissives
    const sig = this.chassisGroup.userData?.signalLights;
    if (sig) {
      const braking = Boolean(input.brake || (this.speed > 1 && input.backward));
      for (const tm of sig.tailMats) {
        tm.emissiveIntensity = braking ? 3.2 : 0.85;
      }
      const blinkOn = Math.floor(performance.now() / 260) % 2 === 0;
      const turnLeft = this.steerAngle > 0.14;
      const turnRight = this.steerAngle < -0.14;
      for (const lm of sig.leftIndMats) {
        lm.emissiveIntensity = turnLeft && blinkOn ? 2.6 : 0.25;
      }
      for (const rm of sig.rightIndMats) {
        rm.emissiveIntensity = turnRight && blinkOn ? 2.6 : 0.25;
      }
    }

    this.x += Math.sin(this.heading) * this.speed * dt;
    this.z += Math.cos(this.heading) * this.speed * dt;

    // Keep inside Nanded city bounds
    this.x = Math.max(bounds.minX, Math.min(bounds.maxX, this.x));
    this.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, this.z));

    // Keep motorcycle smoothly on Nanded road network without hijacking turns at corners
    if (world && world.roadSegments?.length) {
      const snapped = world.snapToNearestRoad(this.x, this.z);
      this.x = damp(this.x, snapped.x, snapped.onRoad ? 60 : 12);
      this.z = damp(this.z, snapped.z, snapped.onRoad ? 60 : 12);

      if (!snapped.onRoad && snapped.seg) {
        const seg = snapped.seg;
        const sdx = seg.x2 - seg.x1;
        const sdz = seg.z2 - seg.z1;
        const fwdDot = Math.sin(this.heading) * sdx + Math.cos(this.heading) * sdz;
        const roadAngle = Math.atan2(fwdDot >= 0 ? sdx : -sdx, fwdDot >= 0 ? sdz : -sdz);
        let diff = roadAngle - this.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        // Only gently guide along the same road (< 55°); never snap onto a 90° cross-street at corners
        const isSteering = Math.abs(input.steerAxis || 0) > 0.05 || input.left || input.right;
        if (Math.abs(diff) < 0.96 && (!this.isPlayer || !isSteering)) {
          this.heading += diff * (1 - Math.exp(-1.5 * dt));
        }
        this.speed *= Math.exp(-(1 - this.offroadGrip * 0.65) * dt);
      }
    }

    const roadY = world?.roadTopY ?? 0.08;
    this.group.position.set(this.x, roadY, this.z);
    this.group.rotation.y = this.heading;
    this.parcelBadge.visible = this.hasParcel;
    if (this.shieldMesh) {
      this.shieldMesh.visible = this.shieldTimer > 0;
      if (this.shieldMesh.visible) this.shieldMesh.rotation.y += dt * 2.5;
    }
  }
}
