import * as THREE from 'three';

const FALLBACK_LANDMARKS = [
  { id: 'anand_nagar', name: 'Anand Nagar', x: 370, z: -1950, color: '#ffbe0b', type: 'zone' },
  { id: 'shrinagar', name: 'Shrinagar', x: -1100, z: -1840, color: '#fb5607', type: 'zone' },
  { id: 'baba_nagar', name: 'Baba Nagar', x: -680, z: -1170, color: '#ff006e', type: 'zone' },
  { id: 'vazirabad', name: 'Vazirabad', x: -210, z: 55, color: '#8338ec', type: 'zone' },
  { id: 'railway_station', name: 'Nanded Railway Station', x: 470, z: -165, color: '#3a86ff', type: 'station' },
  { id: 'old_mondha', name: 'Old Mondha', x: 580, z: 890, color: '#06d6a0', type: 'market' },
  { id: 'hazur_sahib', name: 'Hazur Sahib', x: 715, z: 1280, color: '#ffd166', type: 'temple' },
  { id: 'degloor_naka', name: 'Degloor Naka', x: 420, z: 2280, color: '#ef476f', type: 'gate' },
  { id: 'iti_corner', name: 'ITI Corner', x: 157.7, z: -890.6, color: '#118ab2', type: 'chowk' },
  { id: 'shivaji_nagar', name: 'Shivaji Nagar', x: -788.7, z: -612.3, color: '#073b4c', type: 'zone' },
  { id: 'workshop_corner', name: 'Workshop Corner', x: -368, z: -935, color: '#f77f00', type: 'chowk' },
  { id: 'taroda_naka', name: 'Taroda Naka', x: -158, z: -2338, color: '#fcbf49', type: 'gate' },
  { id: 'hingoli_gate', name: 'Hingoli Gate', x: 400, z: -590, color: '#00bbf9', type: 'gate' },
  { id: 'govardhan_ghat', name: 'Govardhan Ghat (Godavari)', x: 578, z: 1525, color: '#00b4d8', type: 'ghat' },
];

const STATUES = [
  { name: 'CHHATRAPATI SHIVAJI MAHARAJ', sub: 'Shivaji Nagar Chowk', landmarkId: 'shivaji_nagar', style: 'horse_warrior', color: 0xd4af37 },
  { name: 'DR. BABASAHEB AMBEDKAR', sub: 'Vazirabad · Station Rd', landmarkId: 'vazirabad', style: 'standing_leader', color: 0xc9a227 },
  { name: 'BABA BANDA SINGH BAHADUR', sub: 'Hazur Sahib Corridor', landmarkId: 'hazur_sahib', style: 'warrior', color: 0xffd166 },
  { name: 'MAHARANA PRATAP', sub: 'Anand Nagar Chowk', landmarkId: 'anand_nagar', style: 'horse_warrior', color: 0xb8860b },
  { name: 'MAHATMA JYOTIBA PHULE', sub: 'Old Mondha Chowk', landmarkId: 'old_mondha', style: 'standing_leader', color: 0xd4af37 },
  { name: 'AHILYABAI HOLKAR', sub: 'Degloor Naka Circle', landmarkId: 'degloor_naka', style: 'warrior', color: 0xe0aa3e },
  { name: 'CHHATRAPATI SAMBHAJI MAHARAJ', sub: 'ITI Corner', landmarkId: 'iti_corner', style: 'warrior', color: 0xd4af37 },
];

const FAMOUS_SHOPS = [
  { name: 'VAZIRABAD SPECIAL CHAI', tag: 'HOT ADRAK CHAI • ₹10', color: '#ffbe0b', accent: '#fb5607' },
  { name: 'MONDHA KIRANA & SPICES', tag: 'WHOLESALE GRAIN MARKET', color: '#06d6a0', accent: '#118ab2' },
  { name: 'STATION NASHTA & POHA', tag: '24x7 TARRI POHA • IDLI', color: '#3a86ff', accent: '#ffbe0b' },
  { name: 'DEGLOOR NAKA BIRYANI', tag: 'HYDERABADI DUM BIRYANI', color: '#ef476f', accent: '#ffd166' },
  { name: 'ANAND NAGAR SWEET MART', tag: 'JALEBI • PEDHA • LASSI', color: '#ff9f1c', accent: '#e71d36' },
  { name: 'SHRINAGAR CAFE & XEROX', tag: 'COLLEGE HANGOUT SPOT', color: '#fb5607', accent: '#ffbe0b' },
  { name: 'BABA NAGAR AUTO WORKS', tag: 'SCOOTER REPAIR & NITRO', color: '#ff006e', accent: '#06d6a0' },
  { name: 'GURUDWARA LANGAR PRASAD', tag: 'TAKHT HAZUR SAHIB', color: '#ffd166', accent: '#3a86ff' },
  { name: 'ITI CORNER BUN MASKA', tag: 'IRANI CHAI & PAV', color: '#118ab2', accent: '#ffbe0b' },
  { name: 'SHIVAJI NAGAR BAKERY', tag: 'FRESH KHALI & TOAST', color: '#8338ec', accent: '#ffbe0b' },
  { name: 'NANDED DAIRY & LASSI', tag: 'PURE MALAI LASSI', color: '#06d6a0', accent: '#ffd166' },
  { name: 'GODAVARI MEDICAL STORE', tag: '24 HRS CHEMIST', color: '#3a86ff', accent: '#ffffff' },
];

export class NandedWorld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.landmarks = [];
    this.roads = [];
    this.railways = [];
    this.water = [];
    this.roadSegments = [];
    this.driveableSegments = [];
    this.trafficSignals = [];
    this.pickups = [];
    this.traffic = [];
    this.animatedProps = [];
    this.train = null;
    this.railSegments = [];
    this.bounds = { minX: -2600, maxX: 2600, minZ: -2900, maxZ: 2900 };
    this.roadTopY = 0.08;
  }

  async load(isNight = false) {
    let mapData = null;
    try {
      const res = await fetch('/data/nanded-map.json');
      if (res.ok) mapData = await res.json();
    } catch {
      // Fallback handled below
    }

    if (!mapData || !mapData.roads?.length) {
      mapData = this.buildFallbackMap();
    }

    this.landmarks = mapData.landmarks || FALLBACK_LANDMARKS;
    this.roads = mapData.roads || [];
    this.railways = mapData.railways || [];
    this.water = mapData.water || [];
    if (mapData.meta?.boundsMeters) {
      this.bounds = mapData.meta.boundsMeters;
    }

    this.buildGround(isNight);
    this.buildGodavariRiver(isNight);
    this.buildCementRoads(this.roads, isNight);
    this.buildRailways();
    this.buildBuildings(mapData.buildings || [], isNight);
    this.buildTrees();
    this.buildRoadLamps(isNight);
    this.buildTrafficSignals();
    this.buildAreaArches(isNight);
    this.buildSpecialDistricts(isNight);
    this.buildStatues();
    this.buildRoadsideShops(isNight);
    this.buildPickups();
    this.buildTraffic();
  }

  buildFallbackMap() {
    const lms = FALLBACK_LANDMARKS;
    const roads = [];
    for (let i = 0; i < lms.length - 1; i++) {
      roads.push({
        name: `${lms[i].name} Rd`,
        kind: 'primary',
        width: 15,
        points: [[lms[i].x, lms[i].z], [lms[i + 1].x, lms[i + 1].z]],
      });
    }
    const buildings = [];
    for (let i = 0; i < 400; i++) {
      const x = (Math.random() - 0.5) * 3200;
      const z = (Math.random() - 0.5) * 4400;
      buildings.push([x, z, 12 + Math.random() * 18, 12 + Math.random() * 18, 8 + Math.random() * 16]);
    }
    return { landmarks: lms, roads, buildings };
  }

  buildGround(isNight) {
    const groundGeo = new THREE.PlaneGeometry(8000, 8000);
    const groundMat = new THREE.MeshLambertMaterial({
      color: isNight ? 0x151920 : 0xc4baa2,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    this.group.add(ground);
  }

  buildGodavariRiver(isNight = false) {
    const waterColor = isNight ? 0x0f3b5c : 0x1d6fa5;
    const waterMat = new THREE.MeshLambertMaterial({ color: waterColor, side: THREE.DoubleSide });

    const rivers = this.water.filter((w) => w.kind === 'river' && w.points?.length >= 2);
    const polygons = this.water.filter((w) => w.kind !== 'river' && w.points?.length >= 3);

    if (rivers.length || polygons.length) {
      const pos = [];
      const norm = [];
      const idx = [];
      let vert = 0;

      for (const river of rivers) {
        const halfW = (river.width || 115) * 0.5;
        const pts = river.points;
        for (let i = 0; i < pts.length - 1; i++) {
          const [x1, z1] = pts[i];
          const [x2, z2] = pts[i + 1];
          const dx = x2 - x1;
          const dz = z2 - z1;
          const len = Math.hypot(dx, dz);
          if (len < 1) continue;
          const nx = (-dz / len) * halfW;
          const nz = (dx / len) * halfW;
          const y = 0.01;
          pos.push(
            x1 + nx, y, z1 + nz,
            x1 - nx, y, z1 - nz,
            x2 + nx, y, z2 + nz,
            x2 - nx, y, z2 - nz
          );
          norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
          idx.push(vert, vert + 1, vert + 2, vert + 1, vert + 3, vert + 2);
          vert += 4;
        }
      }

      if (pos.length) {
        const riverGeo = new THREE.BufferGeometry();
        riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        riverGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
        riverGeo.setIndex(idx);
        this.group.add(new THREE.Mesh(riverGeo, waterMat));
      }

      for (const poly of polygons) {
        const shape = new THREE.Shape();
        poly.points.forEach(([x, z], i) => {
          if (i === 0) shape.moveTo(x, -z);
          else shape.lineTo(x, -z);
        });
        shape.closePath();
        const polyGeo = new THREE.ShapeGeometry(shape);
        const polyMesh = new THREE.Mesh(polyGeo, waterMat);
        polyMesh.rotation.x = -Math.PI / 2;
        polyMesh.position.y = 0.015;
        this.group.add(polyMesh);
      }
      return;
    }

    // Fallback Godavari river plane if no OSM water data is present
    const riverGeo = new THREE.PlaneGeometry(6000, 150);
    const river = new THREE.Mesh(riverGeo, waterMat);
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = 0.08;
    river.position.set(0, 0.01, 1650);
    this.group.add(river);
  }

  createConcreteTexture(isNight) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = isNight ? '#585e68' : '#a7adb5';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle cement speckle & expansion joints
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(128, 64);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  buildCementRoads(roads, isNight) {
    const roadPos = [];
    const roadNorm = [];
    const roadUv = [];
    const roadIdx = [];
    let roadVert = 0;

    const curbPos = [];
    const curbNorm = [];
    const curbIdx = [];
    let curbVert = 0;

    const dashPos = [];
    const dashNorm = [];
    const dashIdx = [];
    let dashVert = 0;

    for (const road of roads) {
      const pts = road.points;
      const fullW = road.width || 10;
      const halfW = fullW * 0.5;
      const curbHalfW = halfW + 1.1;
      const isMajor = road.kind === 'primary' || road.kind === 'trunk' || road.kind === 'secondary';

      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, z1] = pts[i];
        const [x2, z2] = pts[i + 1];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 1.0) continue;

        const seg = { x1, z1, x2, z2, len, halfW, isMajor };
        this.roadSegments.push(seg);
        if (isMajor && len > 18) {
          this.driveableSegments.push(seg);
        }

        const dirX = dx / len;
        const dirZ = dz / len;
        const nx = -dirZ;
        const nz = dirX;

        // Concrete Curb / Sidewalk border
        const cy = 0.03;
        curbPos.push(
          x1 + nx * curbHalfW, cy, z1 + nz * curbHalfW,
          x1 - nx * curbHalfW, cy, z1 - nz * curbHalfW,
          x2 + nx * curbHalfW, cy, z2 + nz * curbHalfW,
          x2 - nx * curbHalfW, cy, z2 - nz * curbHalfW
        );
        curbNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        curbIdx.push(curbVert, curbVert + 1, curbVert + 2, curbVert + 1, curbVert + 3, curbVert + 2);
        curbVert += 4;

        // Cement Concrete Road Surface
        const ry = isMajor ? this.roadTopY : 0.06;
        roadPos.push(
          x1 + nx * halfW, ry, z1 + nz * halfW,
          x1 - nx * halfW, ry, z1 - nz * halfW,
          x2 + nx * halfW, ry, z2 + nz * halfW,
          x2 - nx * halfW, ry, z2 - nz * halfW
        );
        roadNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        roadUv.push(0, 0, 1, 0, 0, len / 12, 1, len / 12);
        roadIdx.push(roadVert, roadVert + 1, roadVert + 2, roadVert + 1, roadVert + 3, roadVert + 2);
        roadVert += 4;

        // Dashed yellow/white lane markings on major concrete roads
        if (isMajor && len > 8) {
          const dashLen = 4.0;
          const gapLen = 5.0;
          const step = dashLen + gapLen;
          const dy = this.roadTopY + 0.015;
          const lw = 0.22;
          for (let d = 1; d + dashLen < len; d += step) {
            const sx = x1 + dirX * d;
            const sz = z1 + dirZ * d;
            const ex = x1 + dirX * (d + dashLen);
            const ez = z1 + dirZ * (d + dashLen);
            dashPos.push(
              sx + nx * lw, dy, sz + nz * lw,
              sx - nx * lw, dy, sz - nz * lw,
              ex + nx * lw, dy, ez + nz * lw,
              ex - nx * lw, dy, ez - nz * lw
            );
            dashNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
            dashIdx.push(dashVert, dashVert + 1, dashVert + 2, dashVert + 1, dashVert + 3, dashVert + 2);
            dashVert += 4;
          }
        }
      }
    }

    // Curb mesh
    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(curbNorm, 3));
    curbGeo.setIndex(curbIdx);
    this.group.add(new THREE.Mesh(curbGeo, new THREE.MeshLambertMaterial({
      color: isNight ? 0x3b4048 : 0x6f747c,
      side: THREE.DoubleSide,
    })));

    // Cement Concrete road mesh
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNorm, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
    roadGeo.setIndex(roadIdx);
    this.group.add(new THREE.Mesh(roadGeo, new THREE.MeshLambertMaterial({
      map: this.createConcreteTexture(isNight),
      side: THREE.DoubleSide,
    })));

    // Lane markings
    if (dashPos.length) {
      const dashGeo = new THREE.BufferGeometry();
      dashGeo.setAttribute('position', new THREE.Float32BufferAttribute(dashPos, 3));
      dashGeo.setAttribute('normal', new THREE.Float32BufferAttribute(dashNorm, 3));
      dashGeo.setIndex(dashIdx);
      this.group.add(new THREE.Mesh(dashGeo, new THREE.MeshBasicMaterial({
        color: 0xffd166,
        side: THREE.DoubleSide,
      })));
    }
  }

  buildRailways() {
    if (!this.railways.length) return;
    const bedPos = [];
    const bedNorm = [];
    const bedIdx = [];
    let bedVert = 0;

    for (const rail of this.railways) {
      const pts = rail.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, z1] = pts[i];
        const [x2, z2] = pts[i + 1];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 1) continue;
        this.railSegments.push({ x1, z1, x2, z2, len });
        const nx = (-dz / len) * 2.4;
        const nz = (dx / len) * 2.4;
        const y = 0.11;
        bedPos.push(
          x1 + nx, y, z1 + nz,
          x1 - nx, y, z1 - nz,
          x2 + nx, y, z2 + nz,
          x2 - nx, y, z2 - nz
        );
        bedNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        bedIdx.push(bedVert, bedVert + 1, bedVert + 2, bedVert + 1, bedVert + 3, bedVert + 2);
        bedVert += 4;
      }
    }

    if (bedPos.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bedPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(bedNorm, 3));
      geo.setIndex(bedIdx);
      this.group.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x4b4238, side: THREE.DoubleSide })));
    }

    // Animated Indian Express Train running on a Nanded rail segment
    if (this.railSegments.length) {
      const seg = this.railSegments.reduce((a, b) => (b.len > a.len ? b : a), this.railSegments[0]);
      const trainGroup = new THREE.Group();
      const loco = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 3.4, 9.0),
        new THREE.MeshLambertMaterial({ color: 0xd62828 })
      );
      loco.position.set(0, 1.8, 6);
      trainGroup.add(loco);
      for (let c = 0; c < 3; c++) {
        const coach = new THREE.Mesh(
          new THREE.BoxGeometry(2.7, 3.2, 10.5),
          new THREE.MeshLambertMaterial({ color: 0x1d4ed8 })
        );
        coach.position.set(0, 1.7, -5.5 - c * 11.2);
        trainGroup.add(coach);
      }
      this.group.add(trainGroup);
      this.train = { mesh: trainGroup, seg, t: 0.2, dir: 1, speed: 22 };
    }
  }

  buildTrees() {
    const segs = this.driveableSegments;
    if (!segs.length) return;
    const pts = [];
    for (let i = 0; i < segs.length; i += 4) {
      const seg = segs[i];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      const side = (i % 2 === 0 ? 1 : -1) * (seg.halfW + 3.0);
      pts.push({
        x: (seg.x1 + seg.x2) * 0.5 + nx * side,
        z: (seg.z1 + seg.z2) * 0.5 + nz * side,
      });
      if (pts.length >= 220) break;
    }

    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.28, 0.38, 2.8, 6),
      new THREE.MeshLambertMaterial({ color: 0x5c4033 }),
      pts.length
    );
    const crownInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.9, 0),
      new THREE.MeshLambertMaterial({ color: 0x2d6a4f }),
      pts.length
    );
    const dummy = new THREE.Object3D();
    pts.forEach((p, idx) => {
      dummy.position.set(p.x, 1.4, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, 3.8, p.z);
      const s = 0.85 + (idx % 4) * 0.15;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      crownInst.setMatrixAt(idx, dummy.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    this.group.add(trunkInst, crownInst);
  }

  buildSpecialDistricts(isNight) {
    // 1. HAZUR SAHIB NANDED RAILWAY STATION (NED)
    const stLm = this.landmarks.find((l) => l.id === 'railway_station');
    if (stLm) {
      const g = new THREE.Group();
      g.position.set(stLm.x, 0, stLm.z - 16);

      const mainHall = new THREE.Mesh(
        new THREE.BoxGeometry(34, 8.5, 14),
        new THREE.MeshLambertMaterial({ color: isNight ? 0x4a3b32 : 0xf4e4c1 })
      );
      mainHall.position.y = 4.25;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(36, 1.2, 15.5),
        new THREE.MeshLambertMaterial({ color: 0xb5342a })
      );
      roof.position.y = 9.0;
      const dome = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.8, 3.5, 12),
        new THREE.MeshLambertMaterial({ color: 0xd4af37 })
      );
      dome.position.y = 11.2;
      const signTex = this.makeSignTexture('HAZUR SAHIB NANDED STATION', 'INDIAN RAILWAYS · NED', '#9b1c1c', '#ffd166');
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(26, 3.6, 0.6),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(0, 7.2, 7.4);
      g.add(mainHall, roof, dome, sign);
      this.group.add(g);
    }

    // 2. HOSPITAL LINE (DOCTORS LANE) NEAR RAILWAY STATION
    const hospLm = this.landmarks.find((l) => l.id === 'hospital_line');
    if (hospLm) {
      const g = new THREE.Group();
      g.position.set(hospLm.x, 0, hospLm.z - 15);
      for (let i = -1; i <= 1; i++) {
        const bldg = new THREE.Mesh(
          new THREE.BoxGeometry(11, 9 + Math.abs(i) * 2, 10),
          new THREE.MeshLambertMaterial({ color: 0xf8fafc })
        );
        bldg.position.set(i * 14, 4.5, 0);
        g.add(bldg);

        // Glowing Red Cross (+)
        const crossMat = new THREE.MeshBasicMaterial({ color: 0xef233c });
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.0, 0.4), crossMat);
        vBar.position.set(i * 14, 6.2, 5.2);
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.9, 0.4), crossMat);
        hBar.position.set(i * 14, 6.2, 5.2);
        g.add(vBar, hBar);
      }
      const hospSign = new THREE.Mesh(
        new THREE.BoxGeometry(24, 3.2, 0.5),
        new THREE.MeshBasicMaterial({
          map: this.makeSignTexture('HOSPITAL LINE · DOCTORS LANE', '24x7 EMERGENCY & CLINICS', '#ffffff', '#ef233c', '#111111'),
        })
      );
      hospSign.position.set(0, 10.5, 5.2);
      g.add(hospSign);
      this.group.add(g);
    }

    // 3. NANDED CENTRAL BUS STAND (MSRTC)
    const busLm = this.landmarks.find((l) => l.id === 'bus_stand');
    if (busLm) {
      const g = new THREE.Group();
      g.position.set(busLm.x, 0, busLm.z - 16);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(30, 0.9, 14),
        new THREE.MeshLambertMaterial({ color: 0xd62828 })
      );
      canopy.position.y = 6.2;
      g.add(canopy);
      for (let x of [-13, 0, 13]) {
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.4, 0.4, 6.2, 8),
          new THREE.MeshLambertMaterial({ color: 0x333333 })
        );
        col.position.set(x, 3.1, 0);
        g.add(col);
      }
      // Parked MSRTC Buses
      for (let b = -1; b <= 1; b += 2) {
        const bus = this.createVehicleMesh('bus');
        bus.position.set(b * 6.5, 0.08, 2);
        g.add(bus);
      }
      const busSign = new THREE.Mesh(
        new THREE.BoxGeometry(24, 3.2, 0.5),
        new THREE.MeshBasicMaterial({
          map: this.makeSignTexture('NANDED CENTRAL BUS STAND', 'MSRTC · LAL PARI TERMINAL', '#b91c1c', '#ffbe0b'),
        })
      );
      busSign.position.set(0, 8.2, 6.8);
      g.add(busSign);
      this.group.add(g);
    }
  }

  // Clamp any point (scooter, pickup, spawn) onto the nearest real Nanded road!
  snapToNearestRoad(x, z) {
    let bestX = x;
    let bestZ = z;
    let bestDistSq = Infinity;
    let bestSeg = null;

    for (const seg of this.roadSegments) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 0.01) continue;
      let t = ((x - seg.x1) * dx + (z - seg.z1) * dz) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const px = seg.x1 + t * dx;
      const pz = seg.z1 + t * dz;
      const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = px;
        bestZ = pz;
        bestSeg = seg;
      }
    }

    if (!bestSeg) return { x, z, onRoad: true };

    const dist = Math.sqrt(bestDistSq);
    const maxOffset = Math.max(3.5, bestSeg.halfW - 1.2);
    if (dist <= maxOffset) {
      return { x, z, onRoad: true };
    }
    const ratio = maxOffset / dist;
    return {
      x: bestX + (x - bestX) * ratio,
      z: bestZ + (z - bestZ) * ratio,
      onRoad: false,
    };
  }

  createBuildingTexture(isNight) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        const lit = isNight ? Math.random() > 0.4 : true;
        ctx.fillStyle = isNight ? (lit ? '#ffd166' : '#1b2230') : '#4a5d73';
        ctx.fillRect(10 + col * 29, 10 + r * 29, 18, 18);
      }
    }
    return new THREE.CanvasTexture(c);
  }

  buildBuildings(buildings, isNight) {
    if (!buildings.length) return;
    const maxCount = Math.min(buildings.length, 12000);
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: this.createBuildingTexture(isNight),
    });
    const inst = new THREE.InstancedMesh(boxGeo, mat, maxCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const paletteDay = [0xf2e8cf, 0xe9c46a, 0xf4a261, 0xd9dcd6, 0xe6ccb2, 0xcbd5e1];
    const paletteNight = [0x3d405b, 0x4a4e69, 0x2b2d42, 0x35394c];
    const pal = isNight ? paletteNight : paletteDay;

    for (let i = 0; i < maxCount; i++) {
      const [cx, cz, w, d, h] = buildings[i];
      dummy.position.set(cx, h / 2, cz);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      color.setHex(pal[i % pal.length]);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
  }

  buildRoadLamps(isNight) {
    const segs = this.driveableSegments;
    if (!segs.length) return;

    const lampPositions = [];
    for (let i = 0; i < segs.length; i += 3) {
      const seg = segs[i];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      const side = (i % 2 === 0 ? 1 : -1) * (seg.halfW + 0.9);
      const mx = (seg.x1 + seg.x2) * 0.5 + nx * side;
      const mz = (seg.z1 + seg.z2) * 0.5 + nz * side;
      const angle = Math.atan2(-nx * Math.sign(side), -nz * Math.sign(side));
      lampPositions.push({ x: mx, z: mz, angle });
      if (lampPositions.length >= 260) break;
    }

    const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 6.2, 6);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x2b2d42 });
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);

    const bulbGeo = new THREE.BoxGeometry(0.7, 0.28, 1.3);
    const bulbMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xffe066 : 0xfff3bf });
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampPositions.length);

    const dummy = new THREE.Object3D();
    lampPositions.forEach((lp, idx) => {
      dummy.position.set(lp.x, 3.1, lp.z);
      dummy.rotation.set(0, lp.angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(lp.x + Math.sin(lp.angle) * 0.7, 6.1, lp.z + Math.cos(lp.angle) * 0.7);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(idx, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    this.group.add(poleInst, bulbInst);
  }

  buildTrafficSignals() {
    for (let i = 0; i < this.landmarks.length; i++) {
      const lm = this.landmarks[i];
      const snapped = this.snapToNearestRoad(lm.x + 12, lm.z + 12);
      const g = new THREE.Group();
      g.position.set(snapped.x + 6.5, 0, snapped.z + 6.5);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 5.4, 8),
        new THREE.MeshLambertMaterial({ color: 0x1f242b })
      );
      pole.position.y = 2.7;

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 2.2, 0.8),
        new THREE.MeshLambertMaterial({ color: 0x111111 })
      );
      box.position.y = 5.2;

      const redMat = new THREE.MeshBasicMaterial({ color: 0x330000 });
      const yellowMat = new THREE.MeshBasicMaterial({ color: 0x332200 });
      const greenMat = new THREE.MeshBasicMaterial({ color: 0x003311 });

      const rLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), redMat);
      rLight.position.set(0, 5.85, 0.42);
      const yLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), yellowMat);
      yLight.position.set(0, 5.2, 0.42);
      const gLight = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), greenMat);
      gLight.position.set(0, 4.55, 0.42);

      g.add(pole, box, rLight, yLight, gLight);
      this.group.add(g);

      this.trafficSignals.push({
        x: snapped.x,
        z: snapped.z,
        redMat,
        yellowMat,
        greenMat,
        phaseOffset: i * 3.1,
        state: 'green',
      });
    }
  }

  makeSignTexture(title, subtitle, bg, border, textCol = '#ffffff') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 150);

    ctx.fillStyle = textCol;
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, subtitle ? 58 : 80);

    if (subtitle) {
      ctx.fillStyle = border;
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText(subtitle, 256, 114);
    }
    return new THREE.CanvasTexture(canvas);
  }

  buildAreaArches(isNight) {
    for (const lm of this.landmarks) {
      const snapped = this.snapToNearestRoad(lm.x, lm.z);
      const col = new THREE.Color(lm.color || '#ffbe0b');
      const archGroup = new THREE.Group();
      archGroup.position.set(snapped.x, 0, snapped.z);

      const postMat = new THREE.MeshLambertMaterial({ color: isNight ? 0x2b2d42 : 0x222222 });
      const postGeo = new THREE.CylinderGeometry(0.45, 0.55, 11, 10);
      const leftPost = new THREE.Mesh(postGeo, postMat);
      leftPost.position.set(-9, 5.5, 0);
      const rightPost = new THREE.Mesh(postGeo, postMat);
      rightPost.position.set(9, 5.5, 0);

      const boardTex = this.makeSignTexture(lm.name.toUpperCase(), 'NANDED · MH-26', '#111111', lm.color || '#ffbe0b');
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(19, 4.2, 0.8),
        new THREE.MeshBasicMaterial({ map: boardTex })
      );
      board.position.set(0, 10.2, 0);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(6.5, 8.2, 24),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = this.roadTopY + 0.04;

      archGroup.add(leftPost, rightPost, board, ring);
      this.group.add(archGroup);
    }
  }

  buildStatues() {
    for (const st of STATUES) {
      const lm = this.landmarks.find((l) => l.id === st.landmarkId);
      if (!lm) continue;
      const snapped = this.snapToNearestRoad(lm.x, lm.z);

      const g = new THREE.Group();
      g.position.set(snapped.x + 12, 0, snapped.z + 12);

      const stoneMat = new THREE.MeshLambertMaterial({ color: 0x5c5852 });
      const trimMat = new THREE.MeshLambertMaterial({ color: 0xd4af37 });
      const base1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.0, 7.2), stoneMat);
      base1.position.y = 0.5;
      const base2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 5.2), stoneMat);
      base2.position.y = 2.1;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 5.5), trimMat);
      trim.position.y = 3.25;
      g.add(base1, base2, trim);

      const statueMat = new THREE.MeshStandardMaterial({
        color: st.color,
        metalness: 0.65,
        roughness: 0.35,
      });

      if (st.style === 'horse_warrior') {
        const horseBody = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 3.2), statueMat);
        horseBody.position.set(0, 4.6, 0);
        const horseNeck = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, 1.0), statueMat);
        horseNeck.position.set(0, 5.5, 1.3);
        horseNeck.rotation.x = -0.35;
        const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.6, 0.8), statueMat);
        riderTorso.position.set(0, 6.0, -0.1);
        const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), statueMat);
        riderHead.position.set(0, 7.1, -0.1);
        const sword = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.0, 0.25), statueMat);
        sword.position.set(0.7, 7.1, 0.4);
        sword.rotation.x = 0.45;
        g.add(horseBody, horseNeck, riderTorso, riderHead, sword);
      } else {
        const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 1.8, 10), statueMat);
        legs.position.y = 4.3;
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 1.9, 10), statueMat);
        torso.position.y = 5.9;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 12), statueMat);
        head.position.y = 7.3;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.32), statueMat);
        arm.position.set(0.75, 6.7, 0.35);
        arm.rotation.x = -0.5;
        g.add(legs, torso, head, arm);
      }

      const aura = new THREE.Mesh(
        new THREE.TorusGeometry(4.6, 0.14, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd166 })
      );
      aura.rotation.x = Math.PI / 2;
      aura.position.y = 0.25;
      g.add(aura);

      const tex = this.makeSignTexture(st.name, st.sub, '#1a140c', '#ffd166');
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
      sprite.position.set(0, 10.0, 0);
      sprite.scale.set(16, 5, 1);
      g.add(sprite);

      this.group.add(g);
    }
  }

  buildRoadsideShops(isNight) {
    const segs = this.driveableSegments.length ? this.driveableSegments : this.roadSegments;
    if (!segs.length) return;

    // Place shops neatly along BOTH sides of major Nanded roads facing the street!
    const totalShops = Math.min(48, segs.length * 2);
    for (let i = 0; i < totalShops; i++) {
      const seg = segs[(i * 5) % segs.length];
      const sh = FAMOUS_SHOPS[i % FAMOUS_SHOPS.length];

      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;

      // Alternate left (-1) and right (+1) side of the road!
      const side = i % 2 === 0 ? 1 : -1;
      const distFromCenter = seg.halfW + 7.2;
      const t = 0.3 + ((i % 3) * 0.2);
      const sx = seg.x1 + dx * t + nx * side * distFromCenter;
      const sz = seg.z1 + dz * t + nz * side * distFromCenter;

      const g = new THREE.Group();
      g.position.set(sx, 0, sz);
      // Face inward toward the road centerline
      g.lookAt(seg.x1 + dx * t, 0, seg.z1 + dz * t);

      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(11, 5.8, 7.5),
        new THREE.MeshLambertMaterial({ color: isNight ? 0x2b2d42 : 0xf4ede0 })
      );
      wall.position.y = 2.9;
      g.add(wall);

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(11.4, 0.5, 2.8),
        new THREE.MeshLambertMaterial({ color: sh.accent })
      );
      awning.position.set(0, 3.1, 4.4);
      awning.rotation.x = 0.25;
      g.add(awning);

      const signTex = this.makeSignTexture(sh.name, sh.tag, '#111111', sh.color);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(10.6, 2.3, 0.45),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(0, 4.9, 3.85);
      g.add(sign);

      const prop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 0.7, 1.5, 10),
        new THREE.MeshStandardMaterial({
          color: sh.color,
          emissive: sh.color,
          emissiveIntensity: 0.55,
        })
      );
      prop.position.set(0, 7.1, 0);
      g.add(prop);

      this.animatedProps.push({ mesh: prop, sign, baseY: 7.1, phase: i * 0.7 });
      this.group.add(g);
    }
  }

  buildPickups() {
    const types = [
      { id: 'chai', label: 'GARAM CHAI BOOST', color: 0xffbe0b },
      { id: 'maska', label: 'BUN MASKA SHIELD', color: 0x06d6a0 },
      { id: 'chappal', label: 'CHAPPAL ATTACK', color: 0xff006e },
    ];

    const segs = this.driveableSegments.length ? this.driveableSegments : this.roadSegments;
    const count = Math.min(30, segs.length);
    for (let i = 0; i < count; i++) {
      const seg = segs[(i * 4) % segs.length];
      const px = (seg.x1 + seg.x2) * 0.5;
      const pz = (seg.z1 + seg.z2) * 0.5;
      const t = types[i % types.length];

      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.3, 0),
        new THREE.MeshStandardMaterial({
          color: t.color,
          emissive: t.color,
          emissiveIntensity: 0.5,
        })
      );
      mesh.position.set(px, 1.8, pz);
      this.group.add(mesh);

      this.pickups.push({ ...t, mesh, x: px, z: pz, respawnAt: 0 });
    }
  }

  createVehicleMesh(kind) {
    const g = new THREE.Group();
    if (kind === 'rickshaw') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 1.6, 2.8),
        new THREE.MeshLambertMaterial({ color: 0x151515 })
      );
      body.position.y = 1.05;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.35, 2.6),
        new THREE.MeshLambertMaterial({ color: 0xffbe0b })
      );
      roof.position.y = 2.0;
      g.add(body, roof);
    } else if (kind === 'bus') {
      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.8, 7.6),
        new THREE.MeshLambertMaterial({ color: 0xd62828 })
      );
      lower.position.y = 1.25;
      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(2.55, 1.2, 7.4),
        new THREE.MeshLambertMaterial({ color: 0xf8f9fa })
      );
      upper.position.y = 2.75;
      g.add(lower, upper);
    } else if (kind === 'tempo') {
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.9, 2.0),
        new THREE.MeshLambertMaterial({ color: 0x3a86ff })
      );
      cab.position.set(0, 1.15, 1.6);
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.1, 3.6),
        new THREE.MeshLambertMaterial({ color: 0xadb5bd })
      );
      cargo.position.set(0, 1.3, -1.2);
      g.add(cab, cargo);
    } else {
      const colors = [0xffffff, 0xc0c0c0, 0x2b2d42, 0xe63946];
      const col = colors[Math.floor(Math.random() * colors.length)];
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 1.0, 4.2),
        new THREE.MeshLambertMaterial({ color: col })
      );
      body.position.y = 0.78;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.75, 2.2),
        new THREE.MeshLambertMaterial({ color: 0x222222 })
      );
      cabin.position.set(0, 1.55, -0.2);
      g.add(body, cabin);
    }
    return g;
  }

  buildTraffic() {
    const kinds = ['rickshaw', 'rickshaw', 'car', 'car', 'bus', 'tempo'];
    const segs = this.driveableSegments;

    for (let i = 0; i < 65; i++) {
      const kind = kinds[i % kinds.length];
      const mesh = this.createVehicleMesh(kind);
      this.group.add(mesh);

      if (segs.length > 0) {
        const seg = segs[(i * 7) % segs.length];
        const t = Math.random();
        const dir = i % 2 === 0 ? 1 : -1;
        this.traffic.push({
          kind,
          mesh,
          seg,
          t,
          dir,
          speed: kind === 'bus' ? 11 : kind === 'rickshaw' ? 14 : 18,
          x: seg.x1 + (seg.x2 - seg.x1) * t,
          z: seg.z1 + (seg.z2 - seg.z1) * t,
          radius: kind === 'bus' ? 3.8 : 2.2,
        });
      }
    }
  }

  update(dt, now) {
    for (const p of this.pickups) {
      if (p.respawnAt > 0 && now >= p.respawnAt) {
        p.respawnAt = 0;
        p.mesh.visible = true;
      }
      if (p.mesh.visible) {
        p.mesh.rotation.y += dt * 2.2;
        p.mesh.position.y = 1.7 + Math.sin(now * 0.004 + p.x) * 0.35;
      }
    }

    for (const prop of this.animatedProps) {
      prop.mesh.rotation.y += dt * 1.8;
      prop.mesh.position.y = prop.baseY + Math.sin(now * 0.003 + prop.phase) * 0.45;
      if (prop.sign) {
        const pulse = 1 + Math.sin(now * 0.005 + prop.phase) * 0.03;
        prop.sign.scale.set(pulse, pulse, 1);
      }
    }

    // Cycle Traffic Signals (Green 7s -> Yellow 2s -> Red 6s)
    const sec = now * 0.001;
    for (const sig of this.trafficSignals) {
      const cyc = (sec + sig.phaseOffset) % 15;
      if (cyc < 7) {
        sig.state = 'green';
        sig.redMat.color.setHex(0x330000);
        sig.yellowMat.color.setHex(0x332200);
        sig.greenMat.color.setHex(0x00ff66);
      } else if (cyc < 9) {
        sig.state = 'yellow';
        sig.redMat.color.setHex(0x330000);
        sig.yellowMat.color.setHex(0xffbe0b);
        sig.greenMat.color.setHex(0x003311);
      } else {
        sig.state = 'red';
        sig.redMat.color.setHex(0xff2244);
        sig.yellowMat.color.setHex(0x332200);
        sig.greenMat.color.setHex(0x003311);
      }
    }

    if (this.train && this.train.seg) {
      const tr = this.train;
      tr.t += (tr.dir * tr.speed * dt) / tr.seg.len;
      if (tr.t >= 1) { tr.t = 1; tr.dir = -1; }
      else if (tr.t <= 0) { tr.t = 0; tr.dir = 1; }
      const nx = tr.seg.x1 + (tr.seg.x2 - tr.seg.x1) * tr.t;
      const nz = tr.seg.z1 + (tr.seg.z2 - tr.seg.z1) * tr.t;
      const tx = tr.dir > 0 ? tr.seg.x2 : tr.seg.x1;
      const tz = tr.dir > 0 ? tr.seg.z2 : tr.seg.z1;
      tr.mesh.lookAt(tx, 0.15, tz);
      tr.mesh.position.set(nx, 0.15, nz);
    }

    for (const v of this.traffic) {
      if (!v.seg) continue;
      v.t += (v.dir * v.speed * dt) / v.seg.len;
      if (v.t >= 1) {
        v.t = 1;
        v.dir = -1;
      } else if (v.t <= 0) {
        v.t = 0;
        v.dir = 1;
      }

      const nx = v.seg.x1 + (v.seg.x2 - v.seg.x1) * v.t;
      const nz = v.seg.z1 + (v.seg.z2 - v.seg.z1) * v.t;
      const tx = v.dir > 0 ? v.seg.x2 : v.seg.x1;
      const tz = v.dir > 0 ? v.seg.z2 : v.seg.z1;
      v.mesh.lookAt(tx, 0, tz);
      v.mesh.position.set(nx, this.roadTopY, nz);
      v.x = nx;
      v.z = nz;
    }
  }

  getNearestZone(x, z) {
    let best = this.landmarks[0];
    let bestDist = Infinity;
    for (const lm of this.landmarks) {
      const d = Math.hypot(lm.x - x, lm.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = lm;
      }
    }
    return best ? best.name.toUpperCase() : 'NANDED';
  }
}
