import * as THREE from 'three';

export class TrafficManager {
  constructor(world) {
    this.world = world;
    this.vehicles = [];
    this.pedestrians = [];
    this.playerRef = null;
  }

  setPlayer(player) {
    this.playerRef = player;
  }

  build(isNight) {
    const segs = this.world.driveableSegments.length ? this.world.driveableSegments : this.world.roadSegments;
    if (!segs.length) return;

    // Proportions suited to a busy Indian city: rickshaws, bikes, cars, bicycles, buses, trucks
    const kinds = [
      'rickshaw', 'rickshaw', 'rickshaw',
      'bike', 'bike', 'bike',
      'car', 'car',
      'bicycle',
      'bus',
      'truck',
    ];

    const count = isNight ? 44 : 78;
    for (let i = 0; i < count; i++) {
      const kind = kinds[i % kinds.length];
      const mesh = this.createVehicleMesh(kind, isNight);
      this.world.group.add(mesh);

      const seg = segs[(i * 7) % segs.length];
      const t = 0.15 + ((i * 0.17) % 0.7);
      const dir = i % 2 === 0 ? 1 : -1;
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const initHeading = Math.atan2(dir * dx, dir * dz);
      const jitter = 0.9 + ((i % 5) * 0.05);
      const baseSpeed =
        (kind === 'bicycle' ? 6.5 :
        kind === 'bus' ? 11.5 :
        kind === 'truck' ? 12.0 :
        kind === 'rickshaw' ? 14.5 :
        kind === 'bike' ? 18.5 : 17.5) * jitter;

      const isHeavy = kind === 'bus' || kind === 'truck';
      this.vehicles.push({
        kind,
        mesh,
        seg,
        t,
        dir,
        baseSpeed,
        speed: baseSpeed,
        heading: initHeading,
        accelRate: isHeavy ? 4.2 : kind === 'rickshaw' ? 6.8 : 9.2,
        brakeRate: isHeavy ? 7.5 : kind === 'rickshaw' ? 11.5 : 14.5,
        turnLerp: isHeavy ? 4.5 : 8.5,
        safeGap: isHeavy ? 17 : kind === 'bike' ? 9.5 : 12.5,
        overtakeOffset: 0,
        avoidOffset: 0,
        avoidHoldTimer: 0,
        avoidDir: 1,
        stuckTimer: 0,
        crashStopTimer: 0,
        x: seg.x1 + dx * t,
        z: seg.z1 + dz * t,
        radius: isHeavy ? 3.6 : kind === 'car' ? 2.0 : kind === 'rickshaw' ? 1.55 : kind === 'bike' ? 1.1 : 0.9,
      });
    }

    this.buildParkedVehicles(segs, isNight);
    this.buildBusStops(isNight);
    this.buildVendors(segs, isNight);
    this.buildPedestrians(segs);
  }

  buildVendors(segs, isNight) {
    const count = Math.min(18, Math.floor(segs.length / 8));
    const tarpColors = [0x2563eb, 0xf59e0b, 0x16a34a, 0xdc2626];
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.5 });

    for (let i = 0; i < count; i++) {
      const seg = segs[(i * 11 + 3) % segs.length];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      const side = i % 2 === 0 ? 1 : -1;
      // Designated vendor space behind the 1.4m sidewalk so pedestrians have clear room to pass
      const vx = (seg.x1 + seg.x2) * 0.5 + nx * side * (seg.halfW + 3.2);
      const vz = (seg.z1 + seg.z2) * 0.5 + nz * side * (seg.halfW + 3.2);
      if (!this.world.isClearOfAllRoads(vx, vz, 1.2)) continue;
      if (this.world.isInRespectZone?.(vx, vz)) continue;

      const g = new THREE.Group();
      g.position.set(vx, 0.24, vz);
      g.lookAt((seg.x1 + seg.x2) * 0.5, 0.24, (seg.z1 + seg.z2) * 0.5);

      const cart = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 1.1), woodMat);
      cart.position.y = 0.72;
      cart.castShadow = true;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.12, 1.5),
        new THREE.MeshStandardMaterial({ color: tarpColors[i % tarpColors.length], roughness: 0.8 })
      );
      canopy.position.y = 2.15;
      canopy.castShadow = true;
      for (const px of [-0.85, 0.85]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), metalMat);
        post.position.set(px, 1.45, 0);
        g.add(post);
      }
      if (isNight) {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        bulb.position.set(0, 2.02, 0.3);
        g.add(bulb);
      }
      g.add(cart, canopy);
      this.world.obstacles?.push({ x: vx, z: vz, radius: 1.2, kind: 'vendor stall' });
      this.world.group.add(g);
    }
  }

  createVehicleMesh(kind, isNight) {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ';
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.1, metalness: 0.85 });
    const addWheels = (coords, r = 0.34, w = 0.18) => {
      const wGeo = new THREE.CylinderGeometry(r, r, w, 12);
      for (const [wx, wy, wz] of coords) {
        const wheel = new THREE.Mesh(wGeo, tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, wy, wz);
        g.add(wheel);
      }
    };

    if (kind === 'rickshaw') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 1.15, 2.45),
        new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.45, metalness: 0.25 })
      );
      body.position.y = 0.88;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(1.46, 0.34, 2.25),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 })
      );
      roof.position.y = 1.62;
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.48, 0.06), glassMat);
      windshield.position.set(0, 1.32, 1.2);
      addWheels([[0, 0.28, 0.95], [-0.68, 0.28, -0.82], [0.68, 0.28, -0.82]], 0.28, 0.15);
      g.add(body, roof, windshield);
    } else if (kind === 'bike') {
      const bikeColors = [0x1f2937, 0xb91c1c, 0x1d4ed8, 0x0f766e, 0xd97706];
      const tankCol = bikeColors[Math.floor(Math.random() * bikeColors.length)];
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.6 });
      const tankMat = new THREE.MeshStandardMaterial({ color: tankCol, roughness: 0.3, metalness: 0.45 });
      const jacketMat = new THREE.MeshStandardMaterial({ color: [0x334155, 0x1e3a8a, 0x7c2d12, 0x065f46][Math.floor(Math.random() * 4)], roughness: 0.78 });
      const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

      const engine = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.52), frameMat);
      engine.position.set(0, 0.46, 0);
      const tank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.5), tankMat);
      tank.position.set(0, 0.86, 0.22);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.62), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }));
      seat.position.set(0, 0.78, -0.28);
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), frameMat);
      fork.position.set(0, 0.68, 0.62);
      fork.rotation.x = -0.24;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.64, 6), frameMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 1.02, 0.54);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10), new THREE.MeshBasicMaterial({ color: 0xfff8d6 }));
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0, 0.88, 0.74);

      // Seated human rider with helmet, visor, arms to grips, legs to pegs
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.48, 8), jacketMat);
      torso.position.set(0, 1.18, -0.14);
      torso.rotation.x = 0.26;
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
      helmet.position.set(0, 1.54, -0.05);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.1), glassMat);
      visor.position.set(0, 1.54, 0.09);
      for (const side of [-0.18, 0.18]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.48, 6), jacketMat);
        arm.position.set(side * 1.15, 1.16, 0.22);
        arm.rotation.x = 1.05;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.52, 6), jeansMat);
        leg.position.set(side * 0.95, 0.62, -0.06);
        leg.rotation.x = -0.45;
        g.add(arm, leg);
      }
      addWheels([[0, 0.34, 0.72], [0, 0.34, -0.72]], 0.34, 0.12);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.02), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
      plate.position.set(0, 0.62, -0.92);
      g.add(engine, tank, seat, fork, bar, lamp, torso, helmet, visor, plate);
    } else if (kind === 'bicycle') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 1.35), new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.5 }));
      frame.position.y = 0.58;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6), new THREE.MeshStandardMaterial({ color: 0x9ca3af }));
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.98, 0.48);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.46, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 }));
      torso.position.set(0, 1.14, -0.1);
      torso.rotation.x = 0.32;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshStandardMaterial({ color: 0xd9a077 }));
      head.position.set(0, 1.46, 0);
      for (const side of [-0.16, 0.16]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.44, 6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
        arm.position.set(side * 1.1, 1.1, 0.22);
        arm.rotation.x = 1.1;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.48, 6), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
        leg.position.set(side * 0.85, 0.58, -0.05);
        leg.rotation.x = -0.35;
        g.add(arm, leg);
      }
      addWheels([[0, 0.34, 0.65], [0, 0.34, -0.65]], 0.34, 0.06);
      g.add(frame, bar, torso, head);
    } else if (kind === 'bus') {
      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 1.6, 7.6),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.2 })
      );
      lower.position.y = 1.2;
      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(2.46, 1.1, 7.45),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
      );
      upper.position.y = 2.55;
      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.85, 0.08), glassMat);
      frontGlass.position.set(0, 2.35, 3.74);
      addWheels([[-1.2, 0.48, 2.4], [1.2, 0.48, 2.4], [-1.2, 0.48, -2.3], [1.2, 0.48, -2.3]], 0.48, 0.28);
      g.add(lower, upper, frontGlass);
    } else if (kind === 'truck') {
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 1.75, 2.0),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.25 })
      );
      cab.position.set(0, 1.25, 1.85);
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(2.28, 2.1, 4.2),
        new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.82 })
      );
      cargo.position.set(0, 1.42, -1.25);
      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.68, 0.08), glassMat);
      frontGlass.position.set(0, 1.65, 2.86);
      addWheels([[-1.08, 0.45, 1.85], [1.08, 0.45, 1.85], [-1.08, 0.45, -2.1], [1.08, 0.45, -2.1]], 0.45, 0.26);
      g.add(cab, cargo, frontGlass);
    } else {
      const colors = [0xf8fafc, 0x94a3b8, 0x334155, 0xb91c1c, 0x1d4ed8];
      const col = colors[Math.floor(Math.random() * colors.length)];
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.88, 0.72, 4.1),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.22, metalness: 0.55 })
      );
      body.position.y = 0.68;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 0.58, 2.05),
        glassMat
      );
      cabin.position.set(0, 1.32, -0.2);
      addWheels([[-0.9, 0.33, 1.25], [0.9, 0.33, 1.25], [-0.9, 0.33, -1.25], [0.9, 0.33, -1.25]], 0.33, 0.2);
      g.add(body, cabin);
    }

    // Taillights, Headlights, Side Mirrors & MH 26 Plates
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(kind === 'bike' || kind === 'bicycle' ? 0.16 : 0.9, 0.12, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    tl.position.set(0, 0.75, kind === 'bus' ? -3.82 : kind === 'car' ? -2.06 : -1.1);
    g.add(tl);

    if (kind !== 'bicycle' && kind !== 'bike') {
      const plateMat = new THREE.MeshBasicMaterial({ color: kind === 'rickshaw' || kind === 'bus' || kind === 'truck' ? 0xfacc15 : 0xf8fafc });
      const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.03), plateMat);
      rearPlate.position.set(0, 0.52, kind === 'bus' ? -3.82 : kind === 'car' ? -2.06 : -1.24);
      g.add(rearPlate);

      const mirrorMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });
      const mOffX = kind === 'bus' ? 1.32 : kind === 'truck' ? 1.15 : kind === 'car' ? 1.02 : 0.78;
      const mOffZ = kind === 'bus' ? 3.55 : kind === 'truck' ? 2.65 : kind === 'car' ? 0.65 : 1.05;
      const mOffY = kind === 'bus' ? 2.1 : kind === 'truck' ? 1.55 : kind === 'car' ? 1.12 : 1.28;
      for (const side of [-1, 1]) {
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), mirrorMat);
        mir.position.set(side * mOffX, mOffY, mOffZ);
        g.add(mir);
      }
    }

    if (isNight) {
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(kind === 'bike' ? 0.22 : 0.95, 0.16, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xfff8d6 })
      );
      hl.position.set(0, 0.78, kind === 'bus' ? 3.82 : kind === 'car' ? 2.06 : 1.15);
      g.add(hl);
    }

    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return g;
  }

  buildParkedVehicles(segs, isNight) {
    const parkedCount = Math.min(26, Math.floor(segs.length / 5));
    const kinds = ['car', 'rickshaw', 'bike'];
    for (let i = 0; i < parkedCount; i++) {
      const seg = segs[(i * 9 + 1) % segs.length];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      const side = i % 2 === 0 ? 1 : -1;
      const t = 0.25 + ((i % 4) * 0.15);
      // Park in designated off-road shoulder bays (clear of drivable road and 1.4m sidewalk)
      const px = seg.x1 + dx * t + nx * side * (seg.halfW + 2.8);
      const pz = seg.z1 + dz * t + nz * side * (seg.halfW + 2.8);
      if (!this.world.isClearOfAllRoads(px, pz, 0.9)) continue;

      const m = this.createVehicleMesh(kinds[i % kinds.length], isNight);
      m.position.set(px, 0.04, pz);
      m.lookAt(px + dx * side, 0.04, pz + dz * side);
      this.world.obstacles?.push({ x: px, z: pz, radius: 1.8, kind: 'parked vehicle' });
      this.world.group.add(m);
    }
  }

  buildBusStops(isNight) {
    const stopMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.6 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.5 });
    for (let i = 0; i < this.world.landmarks.length; i += 2) {
      const lm = this.world.landmarks[i];
      const snapped = this.world.snapToNearestRoad(lm.x + 18, lm.z - 14);
      const bx = snapped.x + (snapped.seg ? snapped.seg.halfW + 3.0 : 8.5);
      const bz = snapped.z + (snapped.seg ? snapped.seg.halfW + 3.0 : 8.5);
      if (!this.world.isClearOfAllRoads(bx, bz, 1.4)) continue;
      const g = new THREE.Group();
      g.position.set(bx, 0.2, bz);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.22, 2.2), stopMat);
      roof.position.y = 2.6;
      roof.castShadow = true;
      g.add(roof);

      for (const px of [-2.4, 2.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), postMat);
        post.position.set(px, 1.3, -0.8);
        g.add(post);
      }

      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.45, 0.7),
        new THREE.MeshStandardMaterial({ color: isNight ? 0x4b5563 : 0x9ca3af })
      );
      bench.position.set(0, 0.45, -0.4);
      g.add(bench);

      this.world.obstacles?.push({ x: bx, z: bz, radius: 2.5, kind: 'bus stop' });
      this.world.group.add(g);
    }
  }

  buildPedestrians(segs) {
    const count = Math.min(48, segs.length);
    const shirtColors = [0xf8fafc, 0x3b82f6, 0xf59e0b, 0xef4444, 0x10b981, 0x8b5cf6];
    for (let i = 0; i < count; i++) {
      const seg = segs[(i * 4 + 3) % segs.length];
      const side = i % 2 === 0 ? 1 : -1;
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.7, 0.24),
        new THREE.MeshStandardMaterial({ color: shirtColors[i % shirtColors.length] })
      );
      body.position.y = 0.95;
      const legs = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.6, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x1e293b })
      );
      legs.position.y = 0.3;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xd9a077 })
      );
      head.position.y = 1.48;
      g.add(body, legs, head);
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      this.world.group.add(g);

      this.pedestrians.push({
        mesh: g,
        seg,
        side,
        t: Math.random(),
        dir: i % 2 === 0 ? 1 : -1,
        speed: 1.5 + (i % 3) * 0.35,
        phase: i * 1.3,
      });
    }
  }

  pickNextSegment(v) {
    const graph = this.world.roadGraph;
    if (!graph) {
      v.dir *= -1;
      return;
    }
    const nodeKey = v.dir > 0 ? v.seg.nodeKeyB : v.seg.nodeKeyA;
    const options = graph.get(nodeKey);
    if (!options || options.length <= 1) {
      v.dir *= -1;
      return;
    }
    const candidates = options.filter((o) => o.seg !== v.seg);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || options[0];
    v.seg = chosen.seg;
    v.dir = chosen.end;
    v.t = v.dir > 0 ? 0.02 : 0.98;
  }

  update(dt, now) {
    // Update moving traffic with left-side driving, signal braking, overtaking & safe spacing
    const damp = (cur, target, lambda) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.seg) continue;

      if (v.crashStopTimer > 0) {
        v.crashStopTimer -= dt;
        v.speed = damp(v.speed, 0, v.brakeRate * 0.8);
      } else {
        let desiredSpeed = v.baseSpeed;
        let wantOvertake = 0;
        let wantAvoid = 0;
        let atSignal = false;

        // Slow down in Respect Zones & near Speed Breakers
        if (this.world.isInRespectZone?.(v.x, v.z)) {
          desiredSpeed = Math.min(desiredSpeed, 9.5);
        }
        if (this.world.speedBreakers?.length) {
          for (const sb of this.world.speedBreakers) {
            if ((v.x - sb.x) ** 2 + (v.z - sb.z) ** 2 < 225) {
              desiredSpeed = Math.min(desiredSpeed, 8.5);
              break;
            }
          }
        }

        const fwdX = Math.sin(v.heading);
        const fwdZ = Math.cos(v.heading);

        // 1. Check red/yellow traffic signals ONLY when approaching the signal
        for (const sig of this.world.trafficSignals) {
          if (sig.state === 'red' || sig.state === 'yellow') {
            const sdx = sig.x - v.x;
            const sdz = sig.z - v.z;
            const dotSig = sdx * fwdX + sdz * fwdZ;
            const stopDist = v.kind === 'bus' || v.kind === 'truck' ? 22 : 17;
            if (dotSig > 3 && dotSig < stopDist && Math.hypot(sdx, sdz) < stopDist + 4) {
              desiredSpeed = 0;
              atSignal = true;
              break;
            }
          }
        }

        // 2. Early player detection & persistent avoidance while overlapping/passing
        if (v.avoidHoldTimer > 0) {
          v.avoidHoldTimer -= dt;
          wantAvoid = (v.avoidDir || 1) * 1.85;
        }
        if (desiredSpeed > 0 && this.playerRef) {
          const pdx = this.playerRef.x - v.x;
          const pdz = this.playerRef.z - v.z;
          const dPlayer = Math.hypot(pdx, pdz);
          const fwdDist = pdx * fwdX + pdz * fwdZ;
          const signedLat = pdx * fwdZ - pdz * fwdX;
          const latDist = Math.abs(signedLat);
          if (dPlayer < 6.0 || (fwdDist > -1.0 && fwdDist < 16 && latDist < 3.4)) {
            v.avoidDir = signedLat >= 0 ? -1 : 1;
            wantAvoid = v.avoidDir * (dPlayer < 4.5 ? 2.0 : 1.45);
            if (latDist < 2.2 && fwdDist > 0.5 && fwdDist < 11) {
              desiredSpeed = Math.min(desiredSpeed, Math.max(5.5, Math.abs(this.playerRef.speed) * 0.85));
            }
          }
        }

        // 3. Safe spacing & careful overtaking of slower vehicles on wide roads
        if (desiredSpeed > 0) {
          for (let j = 0; j < this.vehicles.length; j++) {
            if (i === j) continue;
            const other = this.vehicles[j];
            if (other.seg === v.seg && other.dir === v.dir) {
              const ahead = (other.t - v.t) * v.dir * v.seg.len;
              if (ahead > 0 && ahead < v.safeGap) {
                const canOvertake =
                  (v.kind === 'car' || v.kind === 'bike') &&
                  v.seg.halfW >= 6.5 &&
                  other.baseSpeed < v.baseSpeed * 0.75 &&
                  ahead > 4.5;
                if (canOvertake) {
                  wantOvertake = v.dir * 2.1;
                } else {
                  desiredSpeed = Math.min(desiredSpeed, Math.max(0, other.speed * 0.82));
                }
              }
            }
          }
        }

        // Stuck detection: if blocked when not at a signal, steer aside and nudge past blockage
        if (!atSignal && v.speed < 1.8) {
          v.stuckTimer += dt;
          if (v.stuckTimer > 1.35) {
            wantAvoid = (i % 2 === 0 ? 1 : -1) * 1.8;
            desiredSpeed = Math.max(desiredSpeed, v.baseSpeed * 0.6);
            if (v.stuckTimer > 3.2) {
              v.stuckTimer = 0;
              this.pickNextSegment(v);
            }
          }
        } else {
          v.stuckTimer = 0;
        }

        v.overtakeOffset = damp(v.overtakeOffset, wantOvertake, 3.2);
        v.avoidOffset = damp(v.avoidOffset, wantAvoid, 4.0);
        const rate = desiredSpeed < v.speed ? v.brakeRate : v.accelRate;
        v.speed = damp(v.speed, desiredSpeed, rate * 0.35);
      }

      v.t += (v.dir * v.speed * dt) / v.seg.len;

      if (v.t >= 1 || v.t <= 0) {
        this.pickNextSegment(v);
      }

      const dx = v.seg.x2 - v.seg.x1;
      const dz = v.seg.z2 - v.seg.z1;
      const nx = -dz / v.seg.len;
      const nz = dx / v.seg.len;

      // Left-side driving lane offset: -dir * (halfW * 0.44) + smooth overtakeOffset + avoidOffset
      const maxLaneShift = Math.max(0.5, v.seg.halfW - 1.5);
      const rawOff = -v.dir * Math.max(2.0, v.seg.halfW * 0.44) + v.overtakeOffset + v.avoidOffset;
      const laneOff = Math.max(-maxLaneShift, Math.min(maxLaneShift, rawOff));
      const px = v.seg.x1 + dx * v.t + nx * laneOff;
      const pz = v.seg.z1 + dz * v.t + nz * laneOff;

      const targetHeading = Math.atan2(v.dir * dx, v.dir * dz);
      let hDiff = targetHeading - v.heading;
      while (hDiff > Math.PI) hDiff -= Math.PI * 2;
      while (hDiff < -Math.PI) hDiff += Math.PI * 2;
      v.heading += hDiff * (1 - Math.exp(-v.turnLerp * dt));

      // Two-wheelers lean naturally into turns (pure roll in YXZ order)
      const targetLean = (v.kind === 'bike' || v.kind === 'bicycle') && v.speed > 4
        ? Math.max(-0.24, Math.min(0.24, -hDiff * 0.55))
        : 0;
      v.leanAngle = damp(v.leanAngle || 0, targetLean, 9);

      v.x = px;
      v.z = pz;

      // Distance culling for smooth 60fps desktop / 30fps mobile performance
      const visible = !this.playerRef || ((px - this.playerRef.x) ** 2 + (pz - this.playerRef.z) ** 2 < 440 * 440);
      v.mesh.visible = visible;
      if (visible) {
        v.mesh.position.set(px, this.world.roadTopY, pz);
        v.mesh.rotation.set(0, v.heading, v.leanAngle);
      }
    }

    // Animate pedestrians along sidewalks (with distance culling)
    for (const p of this.pedestrians) {
      p.t += (p.dir * p.speed * dt) / p.seg.len;
      if (p.t >= 1) { p.t = 1; p.dir = -1; }
      else if (p.t <= 0) { p.t = 0; p.dir = 1; }

      const dx = p.seg.x2 - p.seg.x1;
      const dz = p.seg.z2 - p.seg.z1;
      const nx = -dz / p.seg.len;
      const nz = dx / p.seg.len;
      const sidewalkOff = p.side * (p.seg.halfW + 0.75);
      const px = p.seg.x1 + dx * p.t + nx * sidewalkOff;
      const pz = p.seg.z1 + dz * p.t + nz * sidewalkOff;

      const visible = !this.playerRef || ((px - this.playerRef.x) ** 2 + (pz - this.playerRef.z) ** 2 < 320 * 320);
      p.mesh.visible = visible;
      if (visible) {
        const bob = Math.abs(Math.sin(now * 0.008 + p.phase)) * 0.07;
        p.mesh.position.set(px, 0.24 + bob, pz);
        p.mesh.lookAt(px + p.dir * dx, 0.24 + bob, pz + p.dir * dz);
      }
    }
  }
}
