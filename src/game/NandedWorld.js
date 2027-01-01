import * as THREE from 'three';
import { TrafficManager } from './TrafficManager.js';

const FALLBACK_LANDMARKS = [
  { id: 'anand_nagar', name: 'Anand Nagar', x: 370, z: -1950, color: '#ffbe0b', type: 'zone' },
  { id: 'shrinagar', name: 'Shrinagar', x: -1100, z: -1840, color: '#fb5607', type: 'zone' },
  { id: 'baba_nagar', name: 'Baba Nagar', x: -680, z: -1170, color: '#ff006e', type: 'zone' },
  { id: 'vazirabad', name: 'Vazirabad', x: -210, z: 55, color: '#8338ec', type: 'zone' },
  { id: 'railway_station', name: 'Nanded Railway Station', x: 470, z: -165, color: '#3a86ff', type: 'station' },
  { id: 'old_mondha', name: 'Old Mondha', x: 580, z: 890, color: '#06d6a0', type: 'market' },
  { id: 'hazur_sahib', name: 'Takht Sachkhand Sri Hazur Sahib', x: 715, z: 1280, color: '#ffd166', type: 'temple' },
  { id: 'nagina_ghat', name: 'Nagina Ghat', x: 510, z: 1580, color: '#38bdf8', type: 'ghat' },
  { id: 'nanded_fort', name: 'Nanded Fort (Nandagiri)', x: 80, z: 1540, color: '#d97706', type: 'fort' },
  { id: 'kaleshwar_mandir', name: 'Kaleshwar Mandir', x: -1350, z: 1750, color: '#f59e0b', type: 'temple' },
  { id: 'srtm_university', name: 'SRTM University Campus', x: -1800, z: 2200, color: '#10b981', type: 'campus' },
  { id: 'nanded_airport', name: 'Shri Guru Gobind Singh Ji Airport', x: 1680, z: -2450, color: '#6366f1', type: 'airport' },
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
  { name: 'वजीराबाद स्पेशल चहा · CHAI', tag: 'गरम अद्रक चहा • ₹10', color: '#ffbe0b', accent: '#fb5607' },
  { name: 'मोंढा किराणा · KIRANA MART', tag: 'WHOLESALE GRAIN & SPICES', color: '#06d6a0', accent: '#118ab2' },
  { name: 'स्टेशन नाश्ता · TARRI POHA', tag: '24x7 पोहे • इडली • चाय', color: '#3a86ff', accent: '#ffbe0b' },
  { name: 'देगलूर नाका बिर्याणी', tag: 'HYDERABADI DUM BIRYANI', color: '#ef476f', accent: '#ffd166' },
  { name: 'आनंद नगर स्वीट मार्ट', tag: 'जलेबी • पेढा • लस्सी', color: '#ff9f1c', accent: '#e71d36' },
  { name: 'श्रीनगर कॅफे & झेरॉक्स', tag: 'COLLEGE HANGOUT SPOT', color: '#fb5607', accent: '#ffbe0b' },
  { name: 'बाबा नगर ऑटो वर्क्स', tag: 'BIKE REPAIR & PUNCTURE', color: '#ff006e', accent: '#06d6a0' },
  { name: 'गुरुद्वारा लंगर प्रसाद', tag: 'तख्त सचखंड श्री हजूर साहिब', color: '#ffd166', accent: '#3a86ff' },
  { name: 'आयटीआय कॉर्नर बन मस्का', tag: 'IRANI CHAI & BUN MASKA', color: '#118ab2', accent: '#ffbe0b' },
  { name: 'शिवाजी नगर बेकरी', tag: 'ताजा पाव • खारी • टोस्ट', color: '#8338ec', accent: '#ffbe0b' },
  { name: 'नांदेड डेअरी & लस्सी', tag: 'PURE MALAI LASSI', color: '#06d6a0', accent: '#ffd166' },
  { name: 'गोदावरी मेडिकल स्टोअर', tag: '24 तास केमिस्ट · CHEMIST', color: '#3a86ff', accent: '#ffffff' },
];

export class NandedWorld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.landmarks = [];
    this.places = [];
    this.roads = [];
    this.railways = [];
    this.water = [];
    this.roadSegments = [];
    this.driveableSegments = [];
    this.trafficSignals = [];
    this.pickups = [];
    this.traffic = [];
    this.speedBreakers = [];
    this.roadGrid = new Map();
    this.trafficManager = null;
    this.buildingPickables = [];
    this.obstacles = [];
    this.obstacleGrid = new Map();
    this.respectZones = [];
    this.liveHoardings = [];
    this.animatedProps = [];
    this.train = null;
    this.railSegments = [];
    this.waterTex = null;
    this.isNight = false;
    this.bounds = { minX: -2600, maxX: 2600, minZ: -2900, maxZ: 2900 };
    this.roadTopY = 0.08;
  }

  async load(isNight = false) {
    this.isNight = isNight;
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

    this.landmarks = mapData.landmarks ? [...mapData.landmarks] : [...FALLBACK_LANDMARKS];
    this.places = Array.isArray(mapData.places) ? [...mapData.places] : [];
    for (const flm of FALLBACK_LANDMARKS) {
      if (!this.landmarks.some((l) => l.id === flm.id)) {
        this.landmarks.push(flm);
      }
    }
    this.roads = mapData.roads || [];
    this.railways = mapData.railways || [];
    this.water = mapData.water || [];
    this.campuses = mapData.campuses || {};
    this.campusBuildingMeshes = [];
    if (mapData.meta?.boundsMeters) {
      this.bounds = mapData.meta.boundsMeters;
    }

    this.buildGround(isNight);
    this.buildGodavariRiver(mapData.water || [], isNight);
    this.buildCementRoads(this.roads, isNight);
    this.buildRoadSpatialGrid();
    this.buildRoadGraph();
    this.buildGodavariBridges(isNight);
    this.buildIndianRoadDetails(isNight);
    this.buildRailways();
    this.buildBuildings(mapData.buildings || [], isNight);
    this.buildGovtPolytechnicCampus(this.campuses?.govtPolytechnic, isNight);
    this.buildTrees();
    this.buildRoadLamps(isNight);
    this.buildUtilityWires();
    this.buildTrafficSignals();
    this.buildAreaArches(isNight);
    this.buildSpecialDistricts(isNight);
    this.buildStatues();
    this.buildRespectZones();
    this.buildLiveHoardings();
    this.buildRoadsideShops(isNight);
    this.buildPickups();
    this.trafficManager = new TrafficManager(this);
    this.trafficManager.build(isNight);
    this.traffic = this.trafficManager.vehicles;
    this.buildObstacleSpatialGrid();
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
    // Cross-links for connected fallback network
    for (let i = 0; i < lms.length - 3; i += 2) {
      roads.push({
        name: `${lms[i].name} Link`,
        kind: 'secondary',
        width: 12,
        points: [[lms[i].x, lms[i].z], [lms[i + 3].x, lms[i + 3].z]],
      });
    }
    const railways = [{
      name: 'Nanded Rail Line',
      points: [[-1800, -350], [470, -165], [1800, 120]],
    }];
    const buildings = [];
    for (let i = 0; i < 400; i++) {
      const x = (Math.random() - 0.5) * 3200;
      const z = (Math.random() - 0.5) * 4400;
      buildings.push([x, z, 12 + Math.random() * 18, 12 + Math.random() * 18, 8 + Math.random() * 16]);
    }
    return { landmarks: lms, roads, railways, buildings, water: [] };
  }

  createGroundTexture(isNight) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = isNight ? '#131820' : '#73684f';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 1 + Math.random() * 3.5;
      if (i % 4 === 0) {
        ctx.fillStyle = isNight ? 'rgba(28, 56, 38, 0.42)' : 'rgba(84, 114, 56, 0.42)';
      } else if (i % 3 === 0) {
        ctx.fillStyle = isNight ? 'rgba(90, 72, 52, 0.15)' : 'rgba(138, 112, 78, 0.28)';
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
      }
      ctx.fillRect(x, y, r, r);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(420, 420);
    tex.anisotropy = 4;
    return tex;
  }

  buildGround(isNight) {
    const groundGeo = new THREE.PlaneGeometry(12000, 12000, 96, 96);
    // Only add distant Deccan plateau silhouettes strictly OUTSIDE the full playable Nanded bounds
    const b = this.bounds || { minX: -3400, maxX: 3400, minZ: -5100, maxZ: 5100 };
    const pad = 180;
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const gx = pos.getX(i);
      const gz = -pos.getY(i);
      const dxOut = Math.max(0, b.minX - pad - gx, gx - (b.maxX + pad));
      const dzOut = Math.max(0, b.minZ - pad - gz, gz - (b.maxZ + pad));
      const outDist = Math.hypot(dxOut, dzOut);
      if (outDist > 0) {
        const t = Math.min(1, outDist / 900);
        const hill = (Math.sin(gx * 0.0032) * Math.cos(gz * 0.0029) + 0.55 * Math.sin(gx * 0.007 + gz * 0.005)) * 22 * t * t;
        pos.setZ(i, Math.max(-1.0, hill));
      }
    }
    groundGeo.computeVertexNormals();

    const groundTex = this.createGroundTexture(isNight);
    const groundBump = this.createGroundBumpTexture();
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: groundBump,
      bumpScale: 0.14,
      roughness: 0.94,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  createGroundBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1600; i++) {
      const v = 95 + Math.floor(Math.random() * 68);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 2, 2 + Math.random() * 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(420, 420);
    tex.anisotropy = 4;
    return tex;
  }

  createNormalMapFromCanvas(canvas, strength = 1.6) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');
    const src = ctx.getImageData(0, 0, w, h).data;
    const out = new Uint8Array(w * h * 4);
    const luma = (x, y) => {
      const ix = ((x % w) + w) % w;
      const iy = ((y % h) + h) % h;
      const idx = (iy * w + ix) * 4;
      return (src[idx] * 0.299 + src[idx + 1] * 0.587 + src[idx + 2] * 0.114) / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (luma(x - 1, y) - luma(x + 1, y)) * strength;
        const dy = (luma(x, y - 1) - luma(x, y + 1)) * strength;
        const dz = 1.0;
        const len = Math.hypot(dx, dy, dz);
        const i = (y * w + x) * 4;
        out[i] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
        out[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
        out[i + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
        out[i + 3] = 255;
      }
    }
    const nTex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
    nTex.colorSpace = THREE.NoColorSpace;
    nTex.wrapS = THREE.RepeatWrapping;
    nTex.wrapT = THREE.RepeatWrapping;
    nTex.needsUpdate = true;
    return nTex;
  }

  buildGodavariRiver(waterWays = [], isNight = false) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    // Muddy green-brown Godavari river palette with subtle sunlit ripples
    ctx.fillStyle = isNight ? '#0c2330' : '#265347';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 195, 190, 0.14)' : (i % 2 === 0 ? 'rgba(30, 62, 52, 0.24)' : 'rgba(92, 82, 54, 0.15)');
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 16 + Math.random() * 28, 2 + Math.random() * 2);
    }
    this.waterTex = new THREE.CanvasTexture(c);
    this.waterTex.colorSpace = THREE.SRGBColorSpace;
    this.waterTex.wrapS = THREE.RepeatWrapping;
    this.waterTex.wrapT = THREE.RepeatWrapping;
    this.waterTex.repeat.set(45, 3);

    // Multi-scale wave height canvas -> tangent-space normal map (NoColorSpace)
    const wc = document.createElement('canvas');
    wc.width = 128;
    wc.height = 128;
    const wctx = wc.getContext('2d');
    const wImg = wctx.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const u = (x / 128) * Math.PI * 2;
        const v = (y / 128) * Math.PI * 2;
        const h = 0.5 + 0.22 * Math.sin(u * 3 + v * 2) + 0.16 * Math.cos(u * 7 - v * 5) + 0.12 * Math.sin(u * 13 + v * 11);
        const val = Math.max(0, Math.min(255, Math.round(h * 255)));
        const idx = (y * 128 + x) * 4;
        wImg.data[idx] = val;
        wImg.data[idx + 1] = val;
        wImg.data[idx + 2] = val;
        wImg.data[idx + 3] = 255;
      }
    }
    wctx.putImageData(wImg, 0, 0);
    this.waterNormalTex = this.createNormalMapFromCanvas(wc, 2.2);
    this.waterNormalTex.repeat.set(55, 4);

    const waterMat = new THREE.MeshPhysicalMaterial({
      map: this.waterTex,
      normalMap: this.waterNormalTex,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.12,
      metalness: 0.16,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      ior: 1.333,
      reflectivity: 0.9,
      envMapIntensity: 1.35,
      side: THREE.DoubleSide,
    });

    if (waterWays.length > 0) {
      // Render real OpenStreetMap Godavari river / water bodies
      const wPos = [];
      const wNorm = [];
      const wUv = [];
      const wIdx = [];
      let wVert = 0;

      for (const way of waterWays) {
        const pts = way.points;
        if (!pts || pts.length < 2) continue;

        // If closed polygon, triangulate with ShapeGeometry; otherwise extrude wide river ribbon
        const first = pts[0];
        const last = pts[pts.length - 1];
        const isClosed = pts.length >= 4 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 15;

        if (isClosed) {
          const shape = new THREE.Shape();
          shape.moveTo(pts[0][0], -pts[0][1]);
          for (let i = 1; i < pts.length; i++) {
            shape.lineTo(pts[i][0], -pts[i][1]);
          }
          const geo = new THREE.ShapeGeometry(shape);
          const m = new THREE.Mesh(geo, waterMat);
          m.rotation.x = -Math.PI / 2;
          m.position.y = 0.03;
          m.receiveShadow = true;
          this.group.add(m);
        } else {
          const halfRiverW = 52;
          for (let i = 0; i < pts.length - 1; i++) {
            const [x1, z1] = pts[i];
            const [x2, z2] = pts[i + 1];
            const dx = x2 - x1;
            const dz = z2 - z1;
            const len = Math.hypot(dx, dz);
            if (len < 1) continue;
            const nx = (-dz / len) * halfRiverW;
            const nz = (dx / len) * halfRiverW;
            const y = 0.03;
            wPos.push(
              x1 + nx, y, z1 + nz,
              x1 - nx, y, z1 - nz,
              x2 + nx, y, z2 + nz,
              x2 - nx, y, z2 - nz
            );
            wNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
            wUv.push(0, 0, 1, 0, 0, len / 40, 1, len / 40);
            wIdx.push(wVert, wVert + 1, wVert + 2, wVert + 1, wVert + 3, wVert + 2);
            wVert += 4;
          }
        }
      }

      if (wPos.length) {
        const wGeo = new THREE.BufferGeometry();
        wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
        wGeo.setAttribute('normal', new THREE.Float32BufferAttribute(wNorm, 3));
        wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
        wGeo.setIndex(wIdx);
        const wMesh = new THREE.Mesh(wGeo, waterMat);
        wMesh.receiveShadow = true;
        this.group.add(wMesh);
      }
      return;
    }

    const riverGroup = new THREE.Group();
    riverGroup.position.set(0, 0.02, 1650);
    riverGroup.rotation.z = 0;
    riverGroup.rotation.y = -0.08;

    const river = new THREE.Mesh(new THREE.PlaneGeometry(6000, 150), waterMat);
    river.rotation.x = -Math.PI / 2;
    river.receiveShadow = true;
    riverGroup.add(river);

    const ghatMat = new THREE.MeshStandardMaterial({ color: 0x9b8f7a, roughness: 0.9 });
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(6000, 1.4, 10), ghatMat);
      bank.position.set(0, 0.55, side * 78);
      bank.receiveShadow = true;
      bank.castShadow = true;
      riverGroup.add(bank);

      const step = new THREE.Mesh(new THREE.BoxGeometry(6000, 0.7, 5), ghatMat);
      step.position.set(0, 0.25, side * 72);
      step.receiveShadow = true;
      riverGroup.add(step);
    }

    this.group.add(riverGroup);
  }

  createConcreteTexture(isNight) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = isNight ? '#1c2028' : '#2f343d';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle tire wear tracks in left & right lanes
    ctx.fillStyle = isNight ? 'rgba(8,10,14,0.38)' : 'rgba(18,20,26,0.28)';
    ctx.fillRect(42, 0, 42, 256);
    ctx.fillRect(172, 0, 42, 256);

    // Fine asphalt stone aggregate speckle
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
    }

    // Realistic hairline asphalt cracks
    ctx.strokeStyle = 'rgba(10,12,16,0.5)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 5; k++) {
      let cx = Math.random() * 256;
      let cy = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 28;
        cy += (Math.random() - 0.5) * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Concrete / tar expansion seams, subtle asphalt repair patches & manhole cover
    ctx.fillStyle = isNight ? 'rgba(12,14,18,0.45)' : 'rgba(28,31,38,0.34)';
    ctx.fillRect(98, 24, 52, 34);
    ctx.fillRect(22, 136, 44, 28);
    ctx.fillStyle = isNight ? '#262b34' : '#434a57';
    ctx.beginPath();
    ctx.arc(204, 118, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 2;
    for (const y of [64, 192]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    this._lastRoadCanvas = c;
    return tex;
  }

  createRoadRoughnessTextures() {
    const buildRough = (wet) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = wet ? '#707070' : '#d2d2d2';
      ctx.fillRect(0, 0, 256, 256);
      // Tire tracks slightly smoother
      ctx.fillStyle = wet ? '#282828' : '#b2b2b2';
      ctx.fillRect(42, 0, 42, 256);
      ctx.fillRect(172, 0, 42, 256);
      if (wet) {
        // Uneven wet patches & damp streaks (never a uniform mirror)
        for (let i = 0; i < 18; i++) {
          const px = Math.random() * 220;
          const py = Math.random() * 220;
          const rx = 14 + Math.random() * 34;
          const ry = 18 + Math.random() * 44;
          const g = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
          g.addColorStop(0, 'rgba(24,24,24,0.92)');
          g.addColorStop(1, 'rgba(110,110,110,0)');
          ctx.fillStyle = g;
          ctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);
        }
      }
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      return tex;
    };
    return {
      dry: buildRough(false),
      wet: buildRough(true),
    };
  }

  setWeather(weatherMode = 'clear') {
    if (!this.roadMaterial || !this.roadRoughTextures) return;
    if (weatherMode === 'rain') {
      this.roadMaterial.roughnessMap = this.roadRoughTextures.wet;
      this.roadMaterial.roughness = 0.42;
      this.roadMaterial.metalness = 0.14;
      this.roadMaterial.color.setHex(0xcbd5e1);
      this.roadMaterial.envMapIntensity = 1.25;
    } else if (weatherMode === 'cloudy') {
      this.roadMaterial.roughnessMap = this.roadRoughTextures.dry;
      this.roadMaterial.roughness = 0.72;
      this.roadMaterial.metalness = 0.08;
      this.roadMaterial.color.setHex(0xe2e8f0);
      this.roadMaterial.envMapIntensity = 0.95;
    } else {
      this.roadMaterial.roughnessMap = this.roadRoughTextures.dry;
      this.roadMaterial.roughness = 0.84;
      this.roadMaterial.metalness = 0.05;
      this.roadMaterial.color.setHex(0xffffff);
      this.roadMaterial.envMapIntensity = 0.85;
    }
    this.roadMaterial.needsUpdate = true;
  }

  createCurbTexture(isNight) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = isNight ? '#a38217' : '#f4b41a';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = isNight ? '#1d2128' : '#262b33';
    ctx.fillRect(0, 64, 64, 64);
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

    // 3D Raised Sidewalk / Curb geometry (top + vertical inner curb face)
    const curbPos = [];
    const curbNorm = [];
    const curbUv = [];
    const curbIdx = [];
    let curbVert = 0;

    // 3D Center Median Dividers for major roads
    const medPos = [];
    const medNorm = [];
    const medUv = [];
    const medIdx = [];
    let medVert = 0;

    const dashPos = [];
    const dashNorm = [];
    const dashIdx = [];
    let dashVert = 0;

    const junctionNodes = new Map();
    const addJunctionCap = (jx, jz, halfW, ry) => {
      const key = `${Math.round(jx * 2) / 2},${Math.round(jz * 2) / 2}`;
      const existing = junctionNodes.get(key);
      if (!existing) {
        junctionNodes.set(key, { x: jx, z: jz, halfW, ry });
      } else {
        if (halfW > existing.halfW) existing.halfW = halfW;
        if (ry > existing.ry) existing.ry = ry;
      }
    };

    const edgePos = [];
    const edgeNorm = [];
    const edgeIdx = [];
    let edgeVert = 0;

    const pushQuad = (pos, norm, uv, idx, vCount, p1, p2, p3, p4, n, uScale = 1, vScale = 1) => {
      pos.push(...p1, ...p2, ...p3, ...p4);
      norm.push(...n, ...n, ...n, ...n);
      if (uv) uv.push(0, 0, uScale, 0, 0, vScale, uScale, vScale);
      idx.push(vCount, vCount + 1, vCount + 2, vCount + 1, vCount + 3, vCount + 2);
      return vCount + 4;
    };

    for (const road of roads) {
      const pts = road.points;
      const fullW = road.width || 10;
      const halfW = fullW * 0.5;
      const curbOuterW = halfW + 1.4;
      const isMajor = road.kind === 'primary' || road.kind === 'trunk' || road.kind === 'secondary';
      const hasMedian = (road.kind === 'primary' || road.kind === 'trunk') && fullW >= 14;

      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, z1] = pts[i];
        const [x2, z2] = pts[i + 1];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.5 || len > 1200) continue;

        const seg = {
          x1, z1, x2, z2, len, halfW, isMajor,
          oneway: road.oneway || null,
          access: road.access || null,
          bridge: Boolean(road.bridge),
          nodeIdA: road.nodeIds?.[i] ?? null,
          nodeIdB: road.nodeIds?.[i + 1] ?? null,
        };
        this.roadSegments.push(seg);
        if (isMajor && len > 18) {
          this.driveableSegments.push(seg);
        }

        const dirX = dx / len;
        const dirZ = dz / len;
        const nx = -dirZ;
        const nz = dirX;

        // Sidewalk / Curb border (kept just below road asphalt Y so intersections stay clean!)
        const curbTopY = 0.05;
        const curbBotY = 0.01;
        for (const side of [1, -1]) {
          const inOff = side * halfW;
          const outOff = side * curbOuterW;
          // Top of sidewalk
          curbVert = pushQuad(
            curbPos, curbNorm, curbUv, curbIdx, curbVert,
            [x1 + nx * outOff, curbTopY, z1 + nz * outOff],
            [x1 + nx * inOff, curbTopY, z1 + nz * inOff],
            [x2 + nx * outOff, curbTopY, z2 + nz * outOff],
            [x2 + nx * inOff, curbTopY, z2 + nz * inOff],
            [0, 1, 0], 1, len / 3
          );
          // Vertical inner curb face
          curbVert = pushQuad(
            curbPos, curbNorm, curbUv, curbIdx, curbVert,
            [x1 + nx * inOff, curbTopY, z1 + nz * inOff],
            [x1 + nx * inOff, curbBotY, z1 + nz * inOff],
            [x2 + nx * inOff, curbTopY, z2 + nz * inOff],
            [x2 + nx * inOff, curbBotY, z2 + nz * inOff],
            [-nx * side, 0, -nz * side], 1, len / 3
          );
        }

        // Cement Concrete / Asphalt Road Surface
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
        addJunctionCap(x1, z1, halfW, ry);
        addJunctionCap(x2, z2, halfW, ry);

        // 3D Center Median Divider on wide trunk/primary roads (trimmed clear of intersections)
        const trim = halfW + 3.5;
        if (hasMedian && len > trim * 2 + 6) {
          const mw = 0.42;
          const myTop = ry + 0.28;
          const mx1 = x1 + dirX * trim;
          const mz1 = z1 + dirZ * trim;
          const mx2 = x2 - dirX * trim;
          const mz2 = z2 - dirZ * trim;
          const mLen = Math.max(1, len - trim * 2);

          // Top
          medVert = pushQuad(
            medPos, medNorm, medUv, medIdx, medVert,
            [mx1 + nx * mw, myTop, mz1 + nz * mw],
            [mx1 - nx * mw, myTop, mz1 - nz * mw],
            [mx2 + nx * mw, myTop, mz2 + nz * mw],
            [mx2 - nx * mw, myTop, mz2 - nz * mw],
            [0, 1, 0], 1, mLen / 2.5
          );
          // Left side wall
          medVert = pushQuad(
            medPos, medNorm, medUv, medIdx, medVert,
            [mx1 + nx * mw, myTop, mz1 + nz * mw],
            [mx1 + nx * mw, ry, mz1 + nz * mw],
            [mx2 + nx * mw, myTop, mz2 + nz * mw],
            [mx2 + nx * mw, ry, mz2 + nz * mw],
            [nx, 0, nz], 1, mLen / 2.5
          );
          // Right side wall
          medVert = pushQuad(
            medPos, medNorm, medUv, medIdx, medVert,
            [mx1 - nx * mw, ry, mz1 - nz * mw],
            [mx1 - nx * mw, myTop, mz1 - nz * mw],
            [mx2 - nx * mw, ry, mz2 - nz * mw],
            [mx2 - nx * mw, myTop, mz2 - nz * mw],
            [-nx, 0, -nz], 1, mLen / 2.5
          );
        }

        // White solid edge lines + dashed center lane markings on major roads
        if (isMajor && len > 8) {
          const ey = this.roadTopY + 0.014;
          const ew = 0.16;
          for (const side of [1, -1]) {
            const eOff = side * (halfW - 0.45);
            edgePos.push(
              x1 + nx * (eOff + ew), ey, z1 + nz * (eOff + ew),
              x1 + nx * (eOff - ew), ey, z1 + nz * (eOff - ew),
              x2 + nx * (eOff + ew), ey, z2 + nz * (eOff + ew),
              x2 + nx * (eOff - ew), ey, z2 + nz * (eOff - ew)
            );
            edgeNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
            edgeIdx.push(edgeVert, edgeVert + 1, edgeVert + 2, edgeVert + 1, edgeVert + 3, edgeVert + 2);
            edgeVert += 4;
          }

          if (!hasMedian) {
            const dashLen = 4.0;
            const gapLen = 5.0;
            const step = dashLen + gapLen;
            const dy = this.roadTopY + 0.015;
            const lw = 0.2;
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
    }

    // Seal all road bends, intersections, and junctions with merged circular asphalt caps
    const capSides = 10;
    for (const node of junctionNodes.values()) {
      const { x: jx, z: jz, halfW: r, ry } = node;
      const centerIdx = roadVert;
      roadPos.push(jx, ry, jz);
      roadNorm.push(0, 1, 0);
      roadUv.push(0.5, 0.5);
      roadVert++;
      for (let s = 0; s < capSides; s++) {
        const ang = (s / capSides) * Math.PI * 2;
        const cx = jx + Math.cos(ang) * r;
        const cz = jz + Math.sin(ang) * r;
        roadPos.push(cx, ry, cz);
        roadNorm.push(0, 1, 0);
        roadUv.push(0.5 + Math.cos(ang) * 0.5, 0.5 + Math.sin(ang) * 0.5);
        roadVert++;
      }
      for (let s = 0; s < capSides; s++) {
        const a = centerIdx + 1 + s;
        const b = centerIdx + 1 + ((s + 1) % capSides);
        roadIdx.push(centerIdx, b, a);
      }
    }

    // 3D Raised Curbs mesh
    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(curbNorm, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
    curbGeo.setIndex(curbIdx);
    const curbMesh = new THREE.Mesh(curbGeo, new THREE.MeshStandardMaterial({
      map: this.createCurbTexture(isNight),
      roughness: 0.88,
      side: THREE.DoubleSide,
    }));
    curbMesh.receiveShadow = true;
    curbMesh.castShadow = true;
    this.group.add(curbMesh);

    // Road Surface mesh
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNorm, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
    roadGeo.setIndex(roadIdx);
    const roadTex = this.createConcreteTexture(isNight);
    const roadNormalTex = this._lastRoadCanvas ? this.createNormalMapFromCanvas(this._lastRoadCanvas, 1.45) : null;
    this.roadRoughTextures = this.createRoadRoughnessTextures();
    this.roadMaterial = new THREE.MeshStandardMaterial({
      map: roadTex,
      normalMap: roadNormalTex,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this.roadRoughTextures.dry,
      roughness: 0.84,
      metalness: 0.05,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide,
    });
    const roadMesh = new THREE.Mesh(roadGeo, this.roadMaterial);
    roadMesh.receiveShadow = true;
    this.group.add(roadMesh);

    // 3D Center Medians mesh
    if (medPos.length) {
      const medGeo = new THREE.BufferGeometry();
      medGeo.setAttribute('position', new THREE.Float32BufferAttribute(medPos, 3));
      medGeo.setAttribute('normal', new THREE.Float32BufferAttribute(medNorm, 3));
      medGeo.setAttribute('uv', new THREE.Float32BufferAttribute(medUv, 2));
      medGeo.setIndex(medIdx);
      const medMesh = new THREE.Mesh(medGeo, new THREE.MeshStandardMaterial({
        map: this.createCurbTexture(isNight),
        roughness: 0.78,
        side: THREE.DoubleSide,
      }));
      medMesh.castShadow = true;
      medMesh.receiveShadow = true;
      this.group.add(medMesh);
    }

    // White edge lines
    if (edgePos.length) {
      const edgeGeo = new THREE.BufferGeometry();
      edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePos, 3));
      edgeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(edgeNorm, 3));
      edgeGeo.setIndex(edgeIdx);
      this.group.add(new THREE.Mesh(edgeGeo, new THREE.MeshBasicMaterial({
        color: isNight ? 0xcbd5e1 : 0xf1f5f9,
        side: THREE.DoubleSide,
      })));
    }

    // Center dashed lane markings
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

    const railPos = [];
    const railNorm = [];
    const railIdx = [];
    let railVert = 0;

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
        const ux = -dz / len;
        const uz = dx / len;
        const nx = ux * 2.1;
        const nz = uz * 2.1;
        // Crushed-stone ballast bed kept below roadTopY (0.08) so level crossings stay clean
        const y = 0.045;
        bedPos.push(
          x1 + nx, y, z1 + nz,
          x1 - nx, y, z1 - nz,
          x2 + nx, y, z2 + nz,
          x2 - nx, y, z2 - nz
        );
        bedNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        bedIdx.push(bedVert, bedVert + 1, bedVert + 2, bedVert + 1, bedVert + 3, bedVert + 2);
        bedVert += 4;

        // Two steel rails (Indian Broad Gauge 1.676m)
        const ry = 0.095;
        const rw = 0.09;
        for (const side of [-0.84, 0.84]) {
          const cx1 = x1 + ux * side;
          const cz1 = z1 + uz * side;
          const cx2 = x2 + ux * side;
          const cz2 = z2 + uz * side;
          railPos.push(
            cx1 + ux * rw, ry, cz1 + uz * rw,
            cx1 - ux * rw, ry, cz1 - uz * rw,
            cx2 + ux * rw, ry, cz2 + uz * rw,
            cx2 - ux * rw, ry, cz2 - uz * rw
          );
          railNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
          railIdx.push(railVert, railVert + 1, railVert + 2, railVert + 1, railVert + 3, railVert + 2);
          railVert += 4;
        }
      }
    }

    if (bedPos.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bedPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(bedNorm, 3));
      geo.setIndex(bedIdx);
      this.group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8c8275, roughness: 0.95, side: THREE.DoubleSide })));
    }

    if (railPos.length) {
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
      rGeo.setAttribute('normal', new THREE.Float32BufferAttribute(railNorm, 3));
      rGeo.setIndex(railIdx);
      this.group.add(new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85, side: THREE.DoubleSide })));
    }

    // Concrete Sleepers (ties) & Indian Railways OHE Catenary Masts (kept clear of road crossings)
    const sleeperPts = [];
    const mastPts = [];
    for (const seg of this.railSegments) {
      const step = 1.4;
      const count = Math.floor(seg.len / step);
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const angle = Math.atan2(dx, dz);
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      for (let s = 0; s < count && sleeperPts.length < 2200; s++) {
        const t = (s + 0.5) / Math.max(1, count);
        const sx = seg.x1 + dx * t;
        const sz = seg.z1 + dz * t;
        if (!this.isClearOfAllRoads(sx, sz, -0.6)) continue; // keep road level crossings clean!
        sleeperPts.push({ x: sx, z: sz, angle });
        if (s % 35 === 0 && mastPts.length < 120) {
          const mx = sx + nx * 2.4;
          const mz = sz + nz * 2.4;
          if (this.isClearOfAllRoads(mx, mz, 0.2)) {
            mastPts.push({ x: mx, z: mz, angle });
          }
        }
      }
    }

    const dummy = new THREE.Object3D();
    if (sleeperPts.length) {
      const sleeperInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(2.5, 0.08, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 }),
        sleeperPts.length
      );
      sleeperPts.forEach((p, idx) => {
        dummy.position.set(p.x, 0.06, p.z);
        dummy.rotation.set(0, p.angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        sleeperInst.setMatrixAt(idx, dummy.matrix);
      });
      sleeperInst.instanceMatrix.needsUpdate = true;
      this.group.add(sleeperInst);
    }

    if (mastPts.length) {
      const mastInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.22, 6.4, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.7 }),
        mastPts.length
      );
      mastInst.castShadow = true;
      const armInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(2.6, 0.14, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.7 }),
        mastPts.length
      );
      mastPts.forEach((p, idx) => {
        dummy.position.set(p.x, 3.2, p.z);
        dummy.rotation.set(0, p.angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mastInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x - Math.cos(p.angle) * 1.1, 5.9, p.z + Math.sin(p.angle) * 1.1);
        dummy.updateMatrix();
        armInst.setMatrixAt(idx, dummy.matrix);
      });
      mastInst.instanceMatrix.needsUpdate = true;
      armInst.instanceMatrix.needsUpdate = true;
      this.group.add(mastInst, armInst);
    }

    // Animated Indian Express Train (WAP-7 style Loco + LHB Coaches)
    if (this.railSegments.length) {
      const seg = this.railSegments.reduce((a, b) => (b.len > a.len ? b : a), this.railSegments[0]);
      const trainGroup = new THREE.Group();
      const locoBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.85, 3.2, 9.6),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      locoBody.position.set(0, 1.85, 6);
      const locoStripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 0.9, 9.65),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
      );
      locoStripe.position.set(0, 1.35, 6);
      const locoGlass = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.75, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.1, metalness: 0.85 })
      );
      locoGlass.position.set(0, 2.55, 10.82);
      const locoLamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      locoLamp.position.set(0, 1.9, 10.85);
      trainGroup.add(locoBody, locoStripe, locoGlass, locoLamp);

      for (let c = 0; c < 4; c++) {
        const coach = new THREE.Mesh(
          new THREE.BoxGeometry(2.75, 3.1, 10.6),
          new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 })
        );
        coach.position.set(0, 1.8, -5.5 - c * 11.2);
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(2.78, 0.35, 10.62),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 })
        );
        roof.position.set(0, 3.45, -5.5 - c * 11.2);
        const winBand = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.7, 9.6),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.7 })
        );
        winBand.position.set(0, 2.25, -5.5 - c * 11.2);
        trainGroup.add(coach, roof, winBand);
      }
      this.group.add(trainGroup);
      this.train = { mesh: trainGroup, seg, t: 0.2, dir: 1, speed: 22 };
    }
  }

  buildTrees() {
    const segs = this.driveableSegments;
    if (!segs.length) return;
    const pts = [];
    for (let i = 0; i < segs.length; i += 3) {
      const seg = segs[i];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      // Place trees well outside the 1.4m sidewalk + branch clearance (4.4m from road edge)
      const side = (i % 2 === 0 ? 1 : -1) * (seg.halfW + 4.4);
      const tx = (seg.x1 + seg.x2) * 0.5 + nx * side;
      const tz = (seg.z1 + seg.z2) * 0.5 + nz * side;
      if (this.isClearOfAllRoads(tx, tz, 1.4)) {
        pts.push({ x: tx, z: tz });
        this.obstacles.push({ x: tx, z: tz, radius: 1.1, kind: 'tree' });
      }
      if (pts.length >= 220) break;
    }
    if (!pts.length) return;

    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.42, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }),
      pts.length
    );
    const crownInst = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(2.1, 1),
      new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 }),
      pts.length
    );
    const upperCrownInst = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1.5, 1),
      new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.82 }),
      pts.length
    );
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    crownInst.castShadow = true;
    crownInst.receiveShadow = true;
    upperCrownInst.castShadow = true;

    const dummy = new THREE.Object3D();
    pts.forEach((p, idx) => {
      dummy.position.set(p.x, 1.6, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, idx * 0.7, 0);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      const s = 0.85 + (idx % 4) * 0.16;
      dummy.position.set(p.x, 4.0, p.z);
      dummy.scale.set(s, s * 0.85, s);
      dummy.updateMatrix();
      crownInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x + 0.35, 5.2, p.z - 0.25);
      dummy.scale.set(s * 0.9, s * 0.85, s * 0.9);
      dummy.updateMatrix();
      upperCrownInst.setMatrixAt(idx, dummy.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    upperCrownInst.instanceMatrix.needsUpdate = true;
    this.group.add(trunkInst, crownInst, upperCrownInst);
  }

  placeGroupOffRoad(g, x, z, clearance = 14, halfSpan = 14) {
    const snapped = this.snapToNearestRoad(x, z);
    const seg = snapped.seg;
    if (!seg) {
      g.position.set(x, 0, z - clearance);
      return;
    }
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = seg.len || 1;
    const tx = dx / len;
    const tz = dz / len;
    const nx = -tz;
    const nz = tx;
    const rx = snapped.roadX ?? snapped.x;
    const rz = snapped.roadZ ?? snapped.z;

    for (const extra of [0, 8, 16, 24]) {
      const dist = seg.halfW + clearance + extra;
      for (const side of [1, -1]) {
        const px = rx + nx * side * dist;
        const pz = rz + nz * side * dist;
        const clear =
          this.isClearOfAllRoads(px, pz, clearance * 0.45) &&
          this.isClearOfAllRoads(px - tx * halfSpan, pz - tz * halfSpan, clearance * 0.35) &&
          this.isClearOfAllRoads(px + tx * halfSpan, pz + tz * halfSpan, clearance * 0.35);
        if (clear) {
          g.position.set(px, 0, pz);
          g.lookAt(rx, 0, rz);
          return;
        }
      }
    }
    g.position.set(rx + nx * (seg.halfW + clearance + 16), 0, rz + nz * (seg.halfW + clearance + 16));
    g.lookAt(rx, 0, rz);
  }

  buildGovtPolytechnicCampus(campus, isNight) {
    if (!campus || !campus.boundary || campus.boundary.length < 3) return;
    const g = new THREE.Group();

    // 1. Exact OSM campus boundary ground pad (kept below service roads)
    const groundShape = new THREE.Shape();
    campus.boundary.forEach(([px, pz], idx) => {
      if (idx === 0) groundShape.moveTo(px, -pz);
      else groundShape.lineTo(px, -pz);
    });
    groundShape.closePath();
    const groundGeo = new THREE.ShapeGeometry(groundShape);
    const groundMesh = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({
        color: isNight ? 0x1e293b : 0xdbe7d3,
        roughness: 0.96,
      })
    );
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0.025;
    groundMesh.receiveShadow = true;
    g.add(groundMesh);

    // 2. Compound wall along campus boundary (leaving gate open near entrance)
    const wallMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x475569 : 0xe5dccb,
      roughness: 0.9,
    });
    const [ex, ez] = campus.entrance || [0, 0];
    for (let i = 0; i < campus.boundary.length - 1; i++) {
      const [x1, z1] = campus.boundary[i];
      const [x2, z2] = campus.boundary[i + 1];
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      if (Math.hypot(mx - ex, mz - ez) < 16) continue;
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 2) continue;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.0, len), wallMat);
      wall.position.set(mx, 1.0, mz);
      wall.lookAt(x2, 1.0, z2);
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);
    }

    // 3. Real entrance gate arch at Veer Savarkar Marg access road
    if (campus.entrance) {
      const gate = new THREE.Group();
      gate.position.set(ex, 0, ez);
      const pillarMat = new THREE.MeshStandardMaterial({ color: isNight ? 0x64748b : 0xf1f5f9, roughness: 0.7 });
      const pL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.1), pillarMat);
      pL.position.set(0, 3.1, -5.2);
      const pR = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.1), pillarMat);
      pR.position.set(0, 3.1, 5.2);
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.5, 12.2),
        new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.6 })
      );
      beam.position.set(0, 6.0, 0);
      const signTex = this.makeSignTexture('GOVERNMENT POLYTECHNIC, NANDED', 'VEER SAVARKAR MARG · ESTD. 1964', '#065f46', '#fef08a');
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      const signF = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1.3), signMat);
      signF.position.set(0.68, 6.0, 0);
      signF.rotation.y = Math.PI / 2;
      const signB = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1.3), signMat);
      signB.position.set(-0.68, 6.0, 0);
      signB.rotation.y = -Math.PI / 2;
      gate.add(pL, pR, beam, signF, signB);
      g.add(gate);
    }

    // 4. Exact OSM building=college footprints extruded in place
    const bldMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x475569 : 0xe2d9c8,
      map: this.createBuildingTexture(isNight, 'concrete'),
      roughness: 0.84,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x334155 : 0x94a3b8,
      roughness: 0.9,
    });
    for (const cb of campus.buildings || []) {
      if (!cb.points || cb.points.length < 3) continue;
      const shape = new THREE.Shape();
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      cb.points.forEach(([px, pz], idx) => {
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
        if (idx === 0) shape.moveTo(px, -pz);
        else shape.lineTo(px, -pz);
      });
      shape.closePath();
      const h = cb.height || 10.5;
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
      const mesh = new THREE.Mesh(geo, [bldMat, roofMat]);
      mesh.rotation.x = -Math.PI / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const w = Math.max(4, maxX - minX);
      const d = Math.max(4, maxZ - minZ);
      mesh.userData.buildingInfo = {
        label: `Government Polytechnic Campus Block (OSM #${cb.id})`,
        style: 'concrete',
        h,
        w,
        d,
        cx,
        cz,
      };
      this.obstacles.push({ x: cx, z: cz, halfW: w * 0.5, halfD: d * 0.5, kind: 'building' });
      this.campusBuildingMeshes.push(mesh);
      g.add(mesh);
    }

    // 5. Exact OSM Water Tower (man_made=water_tower)
    if (campus.waterTower && campus.waterTower.length >= 4) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [px, pz] of campus.waterTower) {
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
      }
      const wx = (minX + maxX) * 0.5;
      const wz = (minZ + maxZ) * 0.5;
      const rad = Math.max(2.5, Math.min(6, (maxX - minX) * 0.5));
      const towerMat = new THREE.MeshStandardMaterial({ color: isNight ? 0x64748b : 0xcbd5e1, roughness: 0.7 });
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.55, rad * 0.7, 13, 12), towerMat);
      leg.position.set(wx, 6.5, wz);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.92, 4.5, 16), towerMat);
      tank.position.set(wx, 15.2, wz);
      leg.castShadow = true;
      tank.castShadow = true;
      this.obstacles.push({ x: wx, z: wz, radius: rad + 0.5, kind: 'building' });
      g.add(leg, tank);
    }

    this.group.add(g);
  }

  buildSpecialDistricts(isNight) {
    // 1. HAZUR SAHIB NANDED RAILWAY STATION (NED) — Open Ride-In Forecourt & Portico
    const stLm = this.landmarks.find((l) => l.id === 'railway_station');
    if (stLm) {
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, stLm.x, stLm.z, 18);

      // Paved station forecourt apron so rider can ride straight into the portico
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(38, 0.08, 22),
        new THREE.MeshStandardMaterial({ color: isNight ? 0x334155 : 0xcbd5e1, roughness: 0.9 })
      );
      apron.position.set(0, 0.04, 2);
      apron.receiveShadow = true;

      // Main station building set back so the front portico & drop-off lane stay open
      const mainHall = new THREE.Mesh(
        new THREE.BoxGeometry(34, 8.5, 9),
        new THREE.MeshLambertMaterial({ color: isNight ? 0x4a3b32 : 0xf4e4c1 })
      );
      mainHall.position.set(0, 4.25, -7.5);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(36, 1.1, 10.5),
        new THREE.MeshLambertMaterial({ color: 0xb5342a })
      );
      roof.position.set(0, 9.0, -7.5);
      const dome = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.8, 3.5, 12),
        new THREE.MeshLambertMaterial({ color: 0xd4af37 })
      );
      dome.position.set(0, 11.2, -7.5);

      // Open ride-through portico canopy (clear span in center, pillars only on outer edges)
      const portico = new THREE.Mesh(
        new THREE.BoxGeometry(34, 0.65, 10),
        new THREE.MeshLambertMaterial({ color: 0x9b1c1c })
      );
      portico.position.set(0, 5.6, 2.0);
      const pillarMat = new THREE.MeshLambertMaterial({ color: isNight ? 0x64748b : 0xe2e8f0 });
      for (const px of [-15.5, 15.5]) {
        for (const pz of [-2.2, 6.2]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.6, 10), pillarMat);
          col.position.set(px, 2.8, pz);
          g.add(col);
        }
      }

      const signTex = this.makeSignTexture('HAZUR SAHIB NANDED STATION', 'INDIAN RAILWAYS · NED · DROP-OFF BAY', '#9b1c1c', '#ffd166');
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(26, 3.2, 0.5),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(0, 7.6, 6.9);
      g.add(apron, mainHall, roof, dome, portico, sign);
      this.group.add(g);
    }

    // 2. HOSPITAL LINE (DOCTORS LANE) NEAR RAILWAY STATION
    const hospLm = this.landmarks.find((l) => l.id === 'hospital_line');
    if (hospLm) {
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, hospLm.x, hospLm.z, 14);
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

    // 3. NANDED CENTRAL BUS STAND (MSRTC) — Open Drive-Through Bays
    const busLm = this.landmarks.find((l) => l.id === 'bus_stand');
    if (busLm) {
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, busLm.x, busLm.z, 18);

      // Paved drive-through bus stand apron
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(36, 0.08, 20),
        new THREE.MeshStandardMaterial({ color: isNight ? 0x334155 : 0xcbd5e1, roughness: 0.9 })
      );
      apron.position.set(0, 0.04, 0);
      apron.receiveShadow = true;

      // Ticket & waiting concourse along the back edge
      const concourse = new THREE.Mesh(
        new THREE.BoxGeometry(32, 3.6, 3.5),
        new THREE.MeshLambertMaterial({ color: isNight ? 0x475569 : 0xf1f5f9 })
      );
      concourse.position.set(0, 1.8, -7.2);

      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(34, 0.9, 15),
        new THREE.MeshLambertMaterial({ color: 0xd62828 })
      );
      canopy.position.set(0, 6.2, 0);
      g.add(apron, concourse, canopy);

      // Perimeter pillars only (no center pillar blocking the rider!)
      for (const x of [-15.5, 15.5]) {
        for (const z of [-6.0, 6.0]) {
          const col = new THREE.Mesh(
            new THREE.CylinderGeometry(0.4, 0.4, 6.2, 8),
            new THREE.MeshLambertMaterial({ color: 0x333333 })
          );
          col.position.set(x, 3.1, z);
          g.add(col);
        }
      }
      // Parked MSRTC Buses tucked into outer bays, leaving wide center ride-through lane
      for (const bx of [-11.2, 11.2]) {
        const bus = this.createVehicleMesh('bus');
        bus.position.set(bx, 0.08, -1.5);
        g.add(bus);
      }
      const busSign = new THREE.Mesh(
        new THREE.BoxGeometry(24, 3.2, 0.5),
        new THREE.MeshBasicMaterial({
          map: this.makeSignTexture('NANDED CENTRAL BUS STAND', 'MSRTC · LAL PARI TERMINAL', '#b91c1c', '#ffbe0b'),
        })
      );
      busSign.position.set(0, 8.2, 7.2);
      g.add(busSign);
      this.group.add(g);
    }

    // 4. TAKHT SACHKHAND SRI HAZUR ABCHAL NAGAR SAHIB (Respectful slow-ride landmark)
    const hsLm = this.landmarks.find((l) => l.id === 'hazur_sahib');
    if (hsLm) {
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, hsLm.x, hsLm.z, 20);
      const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.85 });

      const base = new THREE.Mesh(new THREE.BoxGeometry(28, 8, 22), marbleMat);
      base.position.y = 4;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(5.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), goldMat);
      dome.position.y = 9.5;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.35, 3.2, 8), goldMat);
      spire.position.y = 14.5;
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(24, 3.2, 0.5),
        new THREE.MeshBasicMaterial({
          map: this.makeSignTexture('TAKHT SACHKHAND SRI HAZUR SAHIB', 'तख्त सचखंड श्री हजूर साहिब · CALM ZONE', '#1e3a8a', '#ffd166'),
        })
      );
      sign.position.set(0, 9.2, 11.4);
      g.add(base, dome, spire, sign);
      this.group.add(g);
    }

    // 5. NANDED FORT (NANDAGIRI) & NAGINA GHAT
    const fortLm = this.landmarks.find((l) => l.id === 'nanded_fort');
    if (fortLm) {
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, fortLm.x, fortLm.z, 16);
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x786855, roughness: 0.92 });
      const wall = new THREE.Mesh(new THREE.BoxGeometry(26, 7, 6), stoneMat);
      wall.position.y = 3.5;
      for (const bx of [-12, 12]) {
        const bastion = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 9.5, 10), stoneMat);
        bastion.position.set(bx, 4.75, 0);
        g.add(bastion);
      }
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(20, 2.8, 0.5),
        new THREE.MeshBasicMaterial({ map: this.makeSignTexture('NANDED FORT (NANDAGIRI)', 'HISTORIC HERITAGE FORT', '#451a03', '#f59e0b') })
      );
      sign.position.set(0, 8.2, 3.4);
      g.add(wall, sign);
      this.group.add(g);
    }

    const ghatLm = this.landmarks.find((l) => l.id === 'nagina_ghat');
    if (ghatLm) {
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, ghatLm.x, ghatLm.z, 18);
      const ghatMat = new THREE.MeshStandardMaterial({ color: 0xb6ad9e, roughness: 0.88 });
      for (let s = 0; s < 4; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 3.2), ghatMat);
        step.position.set(0, 0.3 + s * 0.45, -s * 2.4);
        g.add(step);
      }
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(14, 2.4, 0.5),
        new THREE.MeshBasicMaterial({ map: this.makeSignTexture('NAGINA GHAT · गोदावरी घाट', 'SACRED RIVERFRONT · CALM ZONE', '#0c4a6e', '#38bdf8') })
      );
      sign.position.set(0, 5.0, -9);
      g.add(sign);
      this.group.add(g);
    }

    // 6. KALESHWAR MANDIR, SRTM UNIVERSITY & AIRPORT
    const kalLm = this.landmarks.find((l) => l.id === 'kaleshwar_mandir');
    if (kalLm) {
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, kalLm.x, kalLm.z, 16);
      const templeMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.7 });
      const hall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.5, 14), templeMat);
      hall.position.y = 2.75;
      const shikhara = new THREE.Mesh(new THREE.ConeGeometry(4.2, 8.5, 6), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }));
      shikhara.position.y = 9.5;
      g.add(hall, shikhara);
      this.group.add(g);
    }

    const uniLm = this.landmarks.find((l) => l.id === 'srtm_university');
    if (uniLm) {
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, uniLm.x, uniLm.z, 20);
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(32, 9, 14), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 }));
      bldg.position.y = 4.5;
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(24, 3, 0.5),
        new THREE.MeshBasicMaterial({ map: this.makeSignTexture('SRTM UNIVERSITY', 'SWAMI RAMANAND TEERTH MARATHWADA', '#064e3b', '#10b981') })
      );
      sign.position.set(0, 8.8, 7.4);
      g.add(bldg, sign);
      this.group.add(g);
    }

    const airLm = this.landmarks.find((l) => l.id === 'nanded_airport');
    if (airLm) {
      const g = new THREE.Group();
      g.position.set(airLm.x, 0, airLm.z - 20);
      const term = new THREE.Mesh(new THREE.BoxGeometry(34, 8, 14), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25, metalness: 0.65 }));
      term.position.y = 4;
      const runway = new THREE.Mesh(new THREE.PlaneGeometry(180, 22), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
      runway.rotation.x = -Math.PI / 2;
      runway.position.set(0, 0.06, -32);
      g.add(term, runway);
      this.group.add(g);
    }
  }

  // Clamp any point (scooter, pickup, spawn) onto the nearest real Nanded road using roadGrid!
  snapToNearestRoad(x, z) {
    let bestX = x;
    let bestZ = z;
    let bestDistSq = Infinity;
    let bestSeg = null;

    const cellSize = 80;
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);
    let checkedAny = false;

    const testSeg = (seg) => {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 0.01) return;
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
    };

    if (this.roadGrid.size > 0) {
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const list = this.roadGrid.get(`${cx + ox},${cz + oz}`);
          if (!list) continue;
          checkedAny = true;
          for (let i = 0; i < list.length; i++) {
            testSeg(list[i]);
          }
        }
      }
    }

    if (!checkedAny) {
      for (let i = 0; i < this.roadSegments.length; i++) {
        testSeg(this.roadSegments[i]);
      }
    }

    if (!bestSeg) return { x, z, onRoad: true };

    const dist = Math.sqrt(bestDistSq);
    const maxOffset = Math.max(3.5, bestSeg.halfW - 1.2);
    if (dist <= maxOffset) {
      return { x, z, onRoad: true, seg: bestSeg, roadX: bestX, roadZ: bestZ };
    }
    const ratio = maxOffset / dist;
    return {
      x: bestX + (x - bestX) * ratio,
      z: bestZ + (z - bestZ) * ratio,
      onRoad: false,
      seg: bestSeg,
      roadX: bestX,
      roadZ: bestZ,
    };
  }

  buildRoadSpatialGrid() {
    this.roadGrid.clear();
    const cellSize = 80;
    for (const seg of this.roadSegments) {
      const minCX = Math.floor((Math.min(seg.x1, seg.x2) - seg.halfW - 25) / cellSize);
      const maxCX = Math.floor((Math.max(seg.x1, seg.x2) + seg.halfW + 25) / cellSize);
      const minCZ = Math.floor((Math.min(seg.z1, seg.z2) - seg.halfW - 25) / cellSize);
      const maxCZ = Math.floor((Math.max(seg.z1, seg.z2) + seg.halfW + 25) / cellSize);
      for (let cx = minCX; cx <= maxCX; cx++) {
        for (let cz = minCZ; cz <= maxCZ; cz++) {
          const key = `${cx},${cz}`;
          let list = this.roadGrid.get(key);
          if (!list) {
            list = [];
            this.roadGrid.set(key, list);
          }
          list.push(seg);
        }
      }
    }
  }

  isOverlappingRoad(x, z, pad = 4) {
    const cellSize = 80;
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const list = this.roadGrid.get(`${cx + ox},${cz + oz}`);
        if (!list) continue;
        for (const seg of list) {
          const dx = seg.x2 - seg.x1;
          const dz = seg.z2 - seg.z1;
          const lenSq = dx * dx + dz * dz;
          if (lenSq < 0.01) continue;
          let t = ((x - seg.x1) * dx + (z - seg.z1) * dz) / lenSq;
          t = Math.max(0, Math.min(1, t));
          const px = seg.x1 + t * dx;
          const pz = seg.z1 + t * dz;
          const minDist = seg.halfW + pad + 1.5;
          if ((x - px) * (x - px) + (z - pz) * (z - pz) < minDist * minDist) {
            return true;
          }
        }
      }
    }
    return false;
  }

  isClearOfAllRoads(x, z, sidewalkBuffer = 1.5) {
    return !this.isOverlappingRoad(x, z, sidewalkBuffer);
  }

  buildObstacleSpatialGrid() {
    this.obstacleGrid.clear();
    const cellSize = 80;
    for (const ob of this.obstacles) {
      const cx = Math.floor(ob.x / cellSize);
      const cz = Math.floor(ob.z / cellSize);
      const key = `${cx},${cz}`;
      let list = this.obstacleGrid.get(key);
      if (!list) {
        list = [];
        this.obstacleGrid.set(key, list);
      }
      list.push(ob);
    }
  }

  getNearbyObstacles(x, z) {
    if (!this.obstacleGrid.size) return this.obstacles;
    const cellSize = 80;
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);
    const out = [];
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const list = this.obstacleGrid.get(`${cx + ox},${cz + oz}`);
        if (list) {
          for (let i = 0; i < list.length; i++) out.push(list[i]);
        }
      }
    }
    return out;
  }

  buildRoadGraph() {
    const nodeMap = new Map();
    const nodeCoords = new Map();
    const keyFor = (x, z, nodeId = null) =>
      nodeId != null ? `osm:${nodeId}` : `pt:${Math.round(x / 3) * 3},${Math.round(z / 3) * 3}`;

    for (const seg of this.roadSegments) {
      if (seg.access === 'private' || seg.access === 'no') continue;
      const k1 = keyFor(seg.x1, seg.z1, seg.nodeIdA);
      const k2 = keyFor(seg.x2, seg.z2, seg.nodeIdB);
      if (k1 === k2) continue;

      if (!nodeCoords.has(k1)) nodeCoords.set(k1, [seg.x1, seg.z1]);
      if (!nodeCoords.has(k2)) nodeCoords.set(k2, [seg.x2, seg.z2]);
      if (!nodeMap.has(k1)) nodeMap.set(k1, []);
      if (!nodeMap.has(k2)) nodeMap.set(k2, []);

      const ow = seg.oneway;
      if (ow === 'yes' || ow === '1' || ow === 'true') {
        nodeMap.get(k1).push({ to: k2, seg });
      } else if (ow === '-1') {
        nodeMap.get(k2).push({ to: k1, seg });
      } else {
        nodeMap.get(k1).push({ to: k2, seg });
        nodeMap.get(k2).push({ to: k1, seg });
      }
      seg.nodeKeyA = k1;
      seg.nodeKeyB = k2;
    }
    this.roadGraph = nodeMap;
    this.roadNodeCoords = nodeCoords;
  }

  buildGodavariBridges(isNight) {
    const deckMat = new THREE.MeshStandardMaterial({ color: isNight ? 0x4b5563 : 0x9ca3af, roughness: 0.85 });
    const railMat = new THREE.MeshStandardMaterial({ color: isNight ? 0x374151 : 0xd1d5db, roughness: 0.7 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9 });

    // Place 3D bridge decks, railings, piers & flyover gantries on real OpenStreetMap bridge ways
    const osmBridges = this.roads.filter((r) => r.bridge && r.points?.length >= 2);
    const labeledBridges = new Set();
    if (osmBridges.length > 0) {
      for (const bRoad of osmBridges) {
        const pts = bRoad.points;
        const rw = bRoad.width || 12;
        for (let i = 0; i < pts.length - 1; i++) {
          const [x1, z1] = pts[i];
          const [x2, z2] = pts[i + 1];
          const len = Math.hypot(x2 - x1, z2 - z1);
          if (len < 2) continue;
          const mx = (x1 + x2) * 0.5;
          const mz = (z1 + z2) * 0.5;
          const dx = x2 - x1;
          const dz = z2 - z1;
          const nx = -dz / len;
          const nz = dx / len;
          const halfRail = rw * 0.5 + 0.55;

          const g = new THREE.Group();
          g.position.set(mx, 0, mz);
          g.lookAt(x2, 0, z2);

          for (const sideSign of [-1, 1]) {
            const rwx = mx + nx * sideSign * halfRail;
            const rwz = mz + nz * sideSign * halfRail;
            // Skip railing if it sits inside an adjacent parallel carriageway or cross-road
            if (!this.isClearOfAllRoads(rwx, rwz, -0.6)) continue;
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, len), railMat);
            rail.position.set(sideSign * halfRail, 0.52, 0);
            rail.castShadow = true;
            const coping = new THREE.Mesh(
              new THREE.BoxGeometry(0.48, 0.16, len),
              new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 })
            );
            coping.position.set(sideSign * halfRail, 1.04, 0);
            g.add(rail, coping);

            if (len > 14) {
              const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 6), pierMat);
              post.position.set(sideSign * halfRail, 2.9, 0);
              const bulb = new THREE.Mesh(
                new THREE.BoxGeometry(0.55, 0.18, 0.4),
                new THREE.MeshBasicMaterial({ color: isNight ? 0xffe066 : 0xfff3bf })
              );
              bulb.position.set(sideSign * (halfRail - 0.35), 4.95, 0);
              g.add(post, bulb);
            }
          }
          if (len > 18) {
            const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 4.0, 10), pierMat);
            pier.position.set(0, -1.8, 0);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.5, 0.65, 2.2), deckMat);
            cap.position.set(0, -0.25, 0);
            g.add(pier, cap);
          }
          // Overhead name gantry once per named bridge/flyover
          if (i === 0 && bRoad.name && !labeledBridges.has(bRoad.name) && len > 10) {
            labeledBridges.add(bRoad.name);
            const spanW = rw + 1.4;
            const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 8), pierMat);
            postL.position.set(-spanW * 0.5, 3.1, 0);
            const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 8), pierMat);
            postR.position.set(spanW * 0.5, 3.1, 0);
            const board = new THREE.Mesh(
              new THREE.BoxGeometry(spanW, 1.5, 0.32),
              new THREE.MeshBasicMaterial({ map: this.makeSignTexture(bRoad.name.toUpperCase(), 'NANDED BRIDGE / FLYOVER', '#0f172a', '#38bdf8') })
            );
            board.position.set(0, 6.0, 0);
            g.add(postL, postR, board);
          }
          this.group.add(g);
        }
      }
      return;
    }

    const bridgeXs = [520, -280];

    for (const bx of bridgeXs) {
      const g = new THREE.Group();
      g.position.set(bx, 0, 1650);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.9, 175), deckMat);
      deck.position.y = 0.65;
      deck.receiveShadow = true;
      deck.castShadow = true;
      g.add(deck);

      for (const side of [-8.6, 8.6]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 175), railMat);
        rail.position.set(side, 1.65, 0);
        rail.castShadow = true;
        g.add(rail);
      }

      for (let pz = -60; pz <= 60; pz += 30) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 4.5, 10), pierMat);
        pier.position.set(0, -1.5, pz);
        g.add(pier);
      }

      const signTex = this.makeSignTexture('GODAVARI RIVER BRIDGE', 'NANDED · DRIVE SLOW', '#0f172a', '#38bdf8');
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(14, 2.6, 0.4),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(0, 6.2, -84);
      g.add(sign);

      this.group.add(g);
    }
  }

  buildIndianRoadDetails(isNight) {
    const segs = this.driveableSegments.length ? this.driveableSegments : this.roadSegments;
    if (!segs.length) return;

    // 1. 3D Speed Breakers (yellow & black painted bumps) + Zebra Crossings
    const breakerCount = Math.min(36, Math.floor(segs.length / 4));
    const breakerMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0xb45309 : 0xf59e0b,
      roughness: 0.7,
    });
    const breakerGeo = new THREE.CylinderGeometry(0.28, 0.32, 1, 8);
    const breakerInst = new THREE.InstancedMesh(breakerGeo, breakerMat, breakerCount);
    breakerInst.receiveShadow = true;
    breakerInst.castShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < breakerCount; i++) {
      const seg = segs[(i * 7 + 2) % segs.length];
      const mx = (seg.x1 + seg.x2) * 0.5;
      const mz = (seg.z1 + seg.z2) * 0.5;
      const angle = Math.atan2(seg.x2 - seg.x1, seg.z2 - seg.z1);

      dummy.position.set(mx, this.roadTopY + 0.06, mz);
      dummy.rotation.set(0, angle, Math.PI / 2);
      dummy.scale.set(0.45, seg.halfW * 1.85, 1.3);
      dummy.updateMatrix();
      breakerInst.setMatrixAt(i, dummy.matrix);

      this.speedBreakers.push({ x: mx, z: mz, radius: seg.halfW });
    }
    breakerInst.instanceMatrix.needsUpdate = true;
    this.group.add(breakerInst);

    // 2. Painted Zebra Crossings near landmarks
    const zebraPos = [];
    const zebraNorm = [];
    const zebraIdx = [];
    let zVert = 0;
    for (const lm of this.landmarks) {
      const snapped = this.snapToNearestRoad(lm.x, lm.z);
      const y = this.roadTopY + 0.018;
      for (let s = -3; s <= 3; s++) {
        const sx = snapped.x + s * 1.4;
        const sz = snapped.z;
        zebraPos.push(
          sx - 0.45, y, sz - 2.6,
          sx + 0.45, y, sz - 2.6,
          sx - 0.45, y, sz + 2.6,
          sx + 0.45, y, sz + 2.6
        );
        zebraNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        zebraIdx.push(zVert, zVert + 1, zVert + 2, zVert + 1, zVert + 3, zVert + 2);
        zVert += 4;
      }
    }
    if (zebraPos.length) {
      const zGeo = new THREE.BufferGeometry();
      zGeo.setAttribute('position', new THREE.Float32BufferAttribute(zebraPos, 3));
      zGeo.setAttribute('normal', new THREE.Float32BufferAttribute(zebraNorm, 3));
      zGeo.setIndex(zebraIdx);
      this.group.add(new THREE.Mesh(zGeo, new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })));
    }

    // 3. Patched Asphalt & Potholes on secondary/residential roads
    const minorSegs = this.roadSegments.filter((s) => !s.isMajor && s.len > 10);
    const patchCount = Math.min(180, minorSegs.length);
    if (patchCount > 0) {
      const patchInst = new THREE.InstancedMesh(
        new THREE.CircleGeometry(1.1, 10),
        new THREE.MeshStandardMaterial({ color: isNight ? 0x1e222a : 0x3b4048, roughness: 0.95 }),
        patchCount
      );
      patchInst.receiveShadow = true;
      for (let i = 0; i < patchCount; i++) {
        const seg = minorSegs[(i * 5) % minorSegs.length];
        const t = 0.25 + ((i % 5) * 0.12);
        const px = seg.x1 + (seg.x2 - seg.x1) * t + ((i % 3) - 1) * 1.4;
        const pz = seg.z1 + (seg.z2 - seg.z1) * t;
        dummy.position.set(px, this.roadTopY + 0.006, pz);
        dummy.rotation.set(-Math.PI / 2, 0, i * 0.9);
        const sc = 0.65 + (i % 4) * 0.35;
        dummy.scale.set(sc, sc * 0.75, 1);
        dummy.updateMatrix();
        patchInst.setMatrixAt(i, dummy.matrix);
      }
      patchInst.instanceMatrix.needsUpdate = true;
      this.group.add(patchInst);
    }

    // 4. Stormwater Drains along major road curbs
    const drainCount = Math.min(120, segs.length);
    const drainInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.95, 0.03, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.5, metalness: 0.75 }),
      drainCount
    );
    for (let i = 0; i < drainCount; i++) {
      const seg = segs[(i * 3) % segs.length];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      const side = i % 2 === 0 ? 1 : -1;
      const gx = (seg.x1 + seg.x2) * 0.5 + nx * side * (seg.halfW - 0.55);
      const gz = (seg.z1 + seg.z2) * 0.5 + nz * side * (seg.halfW - 0.55);
      dummy.position.set(gx, this.roadTopY + 0.01, gz);
      dummy.rotation.set(0, Math.atan2(dx, dz), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      drainInst.setMatrixAt(i, dummy.matrix);
    }
    drainInst.instanceMatrix.needsUpdate = true;
    this.group.add(drainInst);

    // 5. Reflective Rain Puddles on asphalt
    const puddleCount = Math.min(85, segs.length);
    const puddleInst = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1.7, 14),
      new THREE.MeshStandardMaterial({
        color: isNight ? 0x2a3b4f : 0x5c768d,
        roughness: 0.05,
        metalness: 0.82,
        transparent: true,
        opacity: 0.52,
      }),
      puddleCount
    );
    for (let i = 0; i < puddleCount; i++) {
      const seg = segs[(i * 6 + 1) % segs.length];
      const t = 0.2 + ((i % 4) * 0.18);
      const px = seg.x1 + (seg.x2 - seg.x1) * t + ((i % 3) - 1) * 1.8;
      const pz = seg.z1 + (seg.z2 - seg.z1) * t;
      dummy.position.set(px, this.roadTopY + 0.012, pz);
      dummy.rotation.set(-Math.PI / 2, 0, i * 0.7);
      const sc = 0.75 + (i % 3) * 0.4;
      dummy.scale.set(sc * 1.25, sc * 0.8, 1);
      dummy.updateMatrix();
      puddleInst.setMatrixAt(i, dummy.matrix);
    }
    puddleInst.instanceMatrix.needsUpdate = true;
    this.group.add(puddleInst);

    // 6. Roadside Regulatory & Directional Signboards (Marathi / Hindi / English)
    const signLabels = [
      ['वेगमर्यादा 40 · SPEED 40', 'नांदेड वाहतूक पोलीस'],
      ['पुढे शाळा / रुग्णालय आहे', 'NO HONKING · सावकाश चालवा'],
      ['गोदावरी घाट · GODAVARI', 'हजूर साहिब मार्ग'],
      ['रेल्वे स्टेशन · STATION RD', 'नांदेड बस स्थानक'],
    ];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.6 });
    for (let i = 0; i < Math.min(16, segs.length); i++) {
      const seg = segs[(i * 9) % segs.length];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      const side = i % 2 === 0 ? 1 : -1;
      const sx = seg.x1 + dx * 0.35 + nx * side * (seg.halfW + 2.1);
      const sz = seg.z1 + dz * 0.35 + nz * side * (seg.halfW + 2.1);
      if (!this.isClearOfAllRoads(sx, sz, 0.4)) continue;

      const g = new THREE.Group();
      g.position.set(sx, 0, sz);
      g.lookAt(seg.x1 + dx * 0.35, 0, seg.z1 + dz * 0.35);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), poleMat);
      pole.position.y = 1.7;
      pole.castShadow = true;
      const [t1, t2] = signLabels[i % signLabels.length];
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.0, 0.08),
        new THREE.MeshBasicMaterial({ map: this.makeSignTexture(t1, t2, '#0f172a', '#f8fafc') })
      );
      board.position.y = 3.1;
      g.add(pole, board);
      this.group.add(g);
    }

    // 7. Cast-iron Manhole Covers & Stop Lines
    const manholeCount = Math.min(75, segs.length);
    const manholeInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.55, metalness: 0.7 }),
      manholeCount
    );
    for (let i = 0; i < manholeCount; i++) {
      const seg = segs[(i * 5 + 2) % segs.length];
      const mx = seg.x1 + (seg.x2 - seg.x1) * 0.45;
      const mz = seg.z1 + (seg.z2 - seg.z1) * 0.45;
      dummy.position.set(mx, this.roadTopY + 0.008, mz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      manholeInst.setMatrixAt(i, dummy.matrix);
    }
    manholeInst.instanceMatrix.needsUpdate = true;
    this.group.add(manholeInst);

    // Stop lines near landmarks
    const stopCount = this.landmarks.length;
    const stopInst = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(5.5, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }),
      stopCount
    );
    for (let i = 0; i < stopCount; i++) {
      const lm = this.landmarks[i];
      const snapped = this.snapToNearestRoad(lm.x, lm.z);
      dummy.position.set(snapped.x, this.roadTopY + 0.019, snapped.z - 4.2);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stopInst.setMatrixAt(i, dummy.matrix);
    }
    stopInst.instanceMatrix.needsUpdate = true;
    this.group.add(stopInst);
  }

  buildUtilityWires() {
    const segs = this.driveableSegments;
    if (segs.length < 2) return;
    const pts = [];
    for (let i = 0; i < segs.length; i += 6) {
      const s1 = segs[i];
      const s2 = segs[Math.min(i + 3, segs.length - 1)];
      const dx1 = s1.x2 - s1.x1;
      const dz1 = s1.z2 - s1.z1;
      const nx1 = -dz1 / s1.len;
      const nz1 = dx1 / s1.len;
      const x1 = (s1.x1 + s1.x2) * 0.5 + nx1 * (s1.halfW + 1.0);
      const z1 = (s1.z1 + s1.z2) * 0.5 + nz1 * (s1.halfW + 1.0);

      const dx2 = s2.x2 - s2.x1;
      const dz2 = s2.z2 - s2.z1;
      const nx2 = -dz2 / s2.len;
      const nz2 = dx2 / s2.len;
      const x2 = (s2.x1 + s2.x2) * 0.5 + nx2 * (s2.halfW + 1.0);
      const z2 = (s2.z1 + s2.z2) * 0.5 + nz2 * (s2.halfW + 1.0);

      if (Math.hypot(x2 - x1, z2 - z1) < 95) {
        pts.push(x1, 5.8, z1, x2, 5.8, z2);
      }
    }
    if (pts.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.65 })));
    }
  }

  createBuildingTexture(isNight, style = 'concrete') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    if (style === 'brick') {
      ctx.fillStyle = isNight ? '#4a2c26' : '#a45a49';
      ctx.fillRect(0, 0, 256, 256);
      // Brick courses
      ctx.strokeStyle = 'rgba(235, 220, 200, 0.16)';
      ctx.lineWidth = 1;
      for (let y = 0; y < 256; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
    } else if (style === 'glass') {
      ctx.fillStyle = isNight ? '#1c2a3a' : '#4a6b82';
      ctx.fillRect(0, 0, 256, 256);
      // Mullion grid
      ctx.strokeStyle = isNight ? '#0f172a' : '#cbd5e1';
      ctx.lineWidth = 3;
      for (let x = 0; x <= 256; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
      for (let y = 0; y <= 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
      }
    }

    // Horizontal floor slab bands
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let r = 0; r < 4; r++) {
      ctx.fillRect(0, r * 64, 256, 4);
    }

    // Windows, balconies, and ground-floor shop shutters / entrances
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        const wx = 16 + col * 60;
        const wy = 14 + r * 64;
        if (r === 3) {
          if (col === 1) {
            // Ground-floor building entrance doorway
            ctx.fillStyle = isNight ? '#fbbf24' : '#1f2937';
            ctx.fillRect(wx, wy - 2, 32, 50);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(wx + 4, wy + 4, 24, 22);
          } else {
            // Ground-floor shop shutter
            ctx.fillStyle = isNight ? '#1e2430' : '#4b5563';
            ctx.fillRect(wx - 2, wy + 2, 36, 44);
            ctx.strokeStyle = 'rgba(255,255,255,0.18)';
            ctx.lineWidth = 1;
            for (let s = 6; s < 44; s += 6) {
              ctx.beginPath();
              ctx.moveTo(wx - 2, wy + s);
              ctx.lineTo(wx + 34, wy + s);
              ctx.stroke();
            }
          }
        } else if (style !== 'glass') {
          ctx.fillStyle = 'rgba(0,0,0,0.36)';
          ctx.fillRect(wx - 3, wy - 3, 38, 40);
          const lit = isNight ? Math.random() > 0.38 : true;
          ctx.fillStyle = isNight ? (lit ? '#ffd166' : '#141a26') : '#364d63';
          ctx.fillRect(wx, wy, 32, 34);
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(wx - 4, wy + 34, 40, 4);
        }
      }
    }

    // Subtle ground-contact Ambient Occlusion gradient along building base
    const aoGrad = ctx.createLinearGradient(0, 224, 0, 256);
    aoGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    aoGrad.addColorStop(1, 'rgba(10, 14, 22, 0.24)');
    ctx.fillStyle = aoGrad;
    ctx.fillRect(0, 224, 256, 32);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex._sourceCanvas = c;
    return tex;
  }

  buildBuildings(buildings, isNight) {
    if (!buildings.length) return;

    const valid = [];
    for (let i = 0; i < buildings.length && valid.length < 11000; i++) {
      const [cx, cz, w, d, h] = buildings[i];
      const hx = w * 0.5 + 1.4; // includes compound wall (+1.3m)
      const hz = d * 0.5 + 1.4;
      const clear =
        this.isClearOfAllRoads(cx, cz, 0.5) &&
        this.isClearOfAllRoads(cx - hx, cz - hz, 0.2) &&
        this.isClearOfAllRoads(cx + hx, cz - hz, 0.2) &&
        this.isClearOfAllRoads(cx - hx, cz + hz, 0.2) &&
        this.isClearOfAllRoads(cx + hx, cz + hz, 0.2) &&
        this.isClearOfAllRoads(cx - hx, cz, 0.2) &&
        this.isClearOfAllRoads(cx + hx, cz, 0.2) &&
        this.isClearOfAllRoads(cx, cz - hz, 0.2) &&
        this.isClearOfAllRoads(cx, cz + hz, 0.2);
      if (clear) {
        valid.push([cx, cz, w, d, h]);
      }
    }

    // Spatial hash of existing OSM buildings so street-frontage infill never overlaps
    const bGrid = new Map();
    const cellSz = 24;
    const addBGrid = (b) => {
      const gx = Math.floor(b[0] / cellSz);
      const gz = Math.floor(b[1] / cellSz);
      const k = `${gx},${gz}`;
      if (!bGrid.has(k)) bGrid.set(k, []);
      bGrid.get(k).push(b);
    };
    for (const b of valid) addBGrid(b);

    const hasNearbyBuilding = (cx, cz, w, d) => {
      const gx = Math.floor(cx / cellSz);
      const gz = Math.floor(cz / cellSz);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const list = bGrid.get(`${gx + ox},${gz + oz}`);
          if (!list) continue;
          for (const [bx, bz, bw, bd] of list) {
            if (Math.abs(cx - bx) < (w + bw) * 0.5 + 1.8 && Math.abs(cz - bz) < (d + bd) * 0.5 + 1.8) {
              return true;
            }
          }
        }
      }
      return false;
    };

    // Campus exclusion box (keep GP Nanded exact)
    let gpBox = null;
    const gpB = this.campuses?.govtPolytechnic?.boundary;
    if (gpB && gpB.length) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, z] of gpB) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
      gpBox = { minX: minX - 10, maxX: maxX + 10, minZ: minZ - 10, maxZ: maxZ + 10 };
    }

    // Fill Nanded street frontages with houses, 2-3 storey shop-houses, and apartments
    for (let sIdx = 0; sIdx < this.roadSegments.length && valid.length < 5500; sIdx++) {
      const seg = this.roadSegments[sIdx];
      if (seg.bridge || seg.len < 16) continue;
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const nx = -dz / seg.len;
      const nz = dx / seg.len;
      const stepDist = seg.isMajor ? 22 : 20;
      for (let dAlong = 10; dAlong < seg.len - 8 && valid.length < 5500; dAlong += stepDist) {
        const bx = seg.x1 + (dx / seg.len) * dAlong;
        const bz = seg.z1 + (dz / seg.len) * dAlong;
        for (const side of [-1, 1]) {
          if (valid.length >= 5500) break;
          const seed = (sIdx * 31 + Math.floor(dAlong) * 7 + (side > 0 ? 3 : 11)) & 0xffff;
          const isCommercial = seg.isMajor || (seed % 5 === 0);
          const w = isCommercial ? 8.5 + (seed % 6) : 6.5 + (seed % 5);
          const d = isCommercial ? 7.5 + ((seed >> 2) % 5) : 6.5 + ((seed >> 2) % 4);
          const h = isCommercial ? 7.2 + ((seed >> 4) % 7) : 4.2 + ((seed >> 4) % 4);
          const offset = seg.halfW + Math.max(w, d) * 0.5 + 3.6;
          const cx = Math.round((bx + nx * side * offset) * 10) / 10;
          const cz = Math.round((bz + nz * side * offset) * 10) / 10;

          if (cx < this.bounds.minX + 20 || cx > this.bounds.maxX - 20 || cz < this.bounds.minZ + 20 || cz > this.bounds.maxZ - 20) continue;
          if (gpBox && cx >= gpBox.minX && cx <= gpBox.maxX && cz >= gpBox.minZ && cz <= gpBox.maxZ) continue;
          if (this.isInRespectZone(cx, cz)) continue;

          const hx = w * 0.5 + 1.5;
          const hz = d * 0.5 + 1.5;
          const clear =
            this.isClearOfAllRoads(cx, cz, 0.6) &&
            this.isClearOfAllRoads(cx - hx, cz - hz, 0.4) &&
            this.isClearOfAllRoads(cx + hx, cz - hz, 0.4) &&
            this.isClearOfAllRoads(cx - hx, cz + hz, 0.4) &&
            this.isClearOfAllRoads(cx + hx, cz + hz, 0.4);
          if (!clear) continue;
          if (hasNearbyBuilding(cx, cz, w, d)) continue;

          const nb = [cx, cz, w, d, h];
          valid.push(nb);
          addBGrid(nb);
        }
      }
    }
    if (!valid.length) return;

    // Partition buildings into Concrete, Brick, and Glass-Commercial
    const groups = { concrete: [], brick: [], glass: [] };
    for (let i = 0; i < valid.length; i++) {
      const b = valid[i];
      if (b[4] > 14 && i % 4 === 0) groups.glass.push(b);
      else if (i % 3 === 0) groups.brick.push(b);
      else groups.concrete.push(b);
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const palCommercial = isNight ? [0x3d405b, 0x4a4e69] : [0xd9cbb8, 0xd4b483, 0xc9b8a3];
    const palResidential = isNight ? [0x2b2d42, 0x35394c] : [0xe5dccb, 0xd6d3cd, 0xcbd5e1];
    const palOld = isNight ? [0x3a322d, 0x2d2a32] : [0xd6be9f, 0xe2d5c1];

    const concreteTex = this.createBuildingTexture(isNight, 'concrete');
    const brickTex = this.createBuildingTexture(isNight, 'brick');
    const glassTex = this.createBuildingTexture(isNight, 'glass');
    const styleMats = {
      concrete: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: concreteTex,
        normalMap: concreteTex._sourceCanvas ? this.createNormalMapFromCanvas(concreteTex._sourceCanvas, 1.1) : null,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.86,
        metalness: 0.04,
      }),
      brick: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: brickTex,
        normalMap: brickTex._sourceCanvas ? this.createNormalMapFromCanvas(brickTex._sourceCanvas, 1.35) : null,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.9,
        metalness: 0.02,
      }),
      glass: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: glassTex,
        normalMap: glassTex._sourceCanvas ? this.createNormalMapFromCanvas(glassTex._sourceCanvas, 0.9) : null,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.18,
        metalness: 0.65,
      }),
    };

    const labelsByStyle = {
      concrete: ['Residential Apartment', 'Civic / Office Block', 'Mixed-Use Building'],
      brick: ['Brick Residence', 'Old Nanded House', 'Neighborhood Workshop'],
      glass: ['Commercial Complex', 'Retail & Hotel Plaza', 'Business Center'],
    };

    for (const style of ['concrete', 'brick', 'glass']) {
      const list = groups[style];
      if (!list.length) continue;
      const inst = new THREE.InstancedMesh(boxGeo, styleMats[style], list.length);
      inst.castShadow = true;
      inst.receiveShadow = true;

      for (let i = 0; i < list.length; i++) {
        const [cx, cz, w, d, h] = list[i];
        this.obstacles.push({ x: cx, z: cz, halfW: w * 0.5, halfD: d * 0.5, kind: 'building' });
        dummy.position.set(cx, h / 2, cz);
        dummy.scale.set(w, h, d);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        if (style === 'concrete') {
          const pal = cz > -400 ? palOld : cz < -2100 ? palResidential : palCommercial;
          color.setHex(pal[i % pal.length]);
          inst.setColorAt(i, color);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this.group.add(inst);

      // Register for click-to-inspect
      this.buildingPickables.push({
        mesh: inst,
        list,
        style,
        labels: labelsByStyle[style],
      });
    }

    // 3D Rooftop Parapets, Balconies, Water Tanks, AC Outdoor Units & Compound Walls
    const maxCount = valid.length;
    const roofCount = Math.min(maxCount, 5500);
    const roofInst = new THREE.InstancedMesh(
      boxGeo,
      new THREE.MeshStandardMaterial({ color: isNight ? 0x2b2d42 : 0xcbc4b8, roughness: 0.9 }),
      roofCount
    );
    roofInst.castShadow = true;

    const tankCount = Math.min(maxCount, 2000);
    const tankInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.3, 10),
      new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.6 }),
      tankCount
    );
    tankInst.castShadow = true;

    const acCount = Math.min(maxCount, 1800);
    const acInst = new THREE.InstancedMesh(
      boxGeo,
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.3 }),
      acCount
    );

    const balconyCount = Math.min(maxCount, 1600);
    const balconyInst = new THREE.InstancedMesh(
      boxGeo,
      new THREE.MeshStandardMaterial({ color: isNight ? 0x334155 : 0xb8b0a2, roughness: 0.85 }),
      balconyCount
    );
    balconyInst.castShadow = true;

    const wallCount = Math.min(maxCount, 1000);
    const wallInst = new THREE.InstancedMesh(
      boxGeo,
      new THREE.MeshStandardMaterial({ color: isNight ? 0x333745 : 0xc7bfb0, roughness: 0.92 }),
      wallCount
    );
    wallInst.receiveShadow = true;

    for (let i = 0; i < maxCount; i++) {
      const [cx, cz, w, d, h] = valid[i];
      if (i < roofCount) {
        dummy.position.set(cx, h + 0.35, cz);
        dummy.scale.set(w * 0.94, 0.7, d * 0.94);
        dummy.updateMatrix();
        roofInst.setMatrixAt(i, dummy.matrix);
      }
      if (i < tankCount) {
        dummy.position.set(cx + w * 0.18, h + 1.3, cz - d * 0.18);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tankInst.setMatrixAt(i, dummy.matrix);
      }
      if (i < acCount) {
        dummy.position.set(cx - w * 0.22, h + 0.95, cz + d * 0.2);
        dummy.scale.set(0.9, 0.65, 0.55);
        dummy.updateMatrix();
        acInst.setMatrixAt(i, dummy.matrix);
      }
      if (i < balconyCount && h > 7) {
        dummy.position.set(cx, h * 0.58, cz + d * 0.5 + 0.55);
        dummy.scale.set(w * 0.55, 0.85, 1.1);
        dummy.updateMatrix();
        balconyInst.setMatrixAt(i, dummy.matrix);
      }
      if (i < wallCount) {
        dummy.position.set(cx, 0.65, cz);
        dummy.scale.set(w + 2.6, 1.3, d + 2.6);
        dummy.updateMatrix();
        wallInst.setMatrixAt(i, dummy.matrix);
      }
    }
    roofInst.instanceMatrix.needsUpdate = true;
    tankInst.instanceMatrix.needsUpdate = true;
    acInst.instanceMatrix.needsUpdate = true;
    balconyInst.instanceMatrix.needsUpdate = true;
    wallInst.instanceMatrix.needsUpdate = true;
    this.group.add(roofInst, tankInst, acInst, balconyInst, wallInst);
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
      const side = (i % 2 === 0 ? 1 : -1) * (seg.halfW + 1.35);
      const mx = (seg.x1 + seg.x2) * 0.5 + nx * side;
      const mz = (seg.z1 + seg.z2) * 0.5 + nz * side;
      if (!this.isClearOfAllRoads(mx, mz, -0.4)) continue;
      const angle = Math.atan2(-nx * Math.sign(side), -nz * Math.sign(side));
      lampPositions.push({ x: mx, z: mz, angle });
      if (lampPositions.length >= 260) break;
    }
    if (!lampPositions.length) return;

    const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 6.2, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.5, metalness: 0.5 });
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
    poleInst.castShadow = true;

    const bulbGeo = new THREE.BoxGeometry(0.7, 0.28, 1.3);
    const bulbMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xffe066 : 0xfff3bf });
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampPositions.length);

    let poolInst = null;
    if (isNight) {
      poolInst = new THREE.InstancedMesh(
        new THREE.CircleGeometry(6.5, 16),
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
        }),
        lampPositions.length
      );
    }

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

      if (poolInst) {
        dummy.position.set(lp.x + Math.sin(lp.angle) * 1.4, this.roadTopY + 0.02, lp.z + Math.cos(lp.angle) * 1.4);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        poolInst.setMatrixAt(idx, dummy.matrix);
      }
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    this.group.add(poleInst, bulbInst);
    if (poolInst) {
      poolInst.instanceMatrix.needsUpdate = true;
      this.group.add(poolInst);
    }
  }

  buildTrafficSignals() {
    for (let i = 0; i < this.landmarks.length; i++) {
      const lm = this.landmarks[i];
      const snapped = this.snapToNearestRoad(lm.x + 12, lm.z + 12);
      const g = new THREE.Group();
      this.placeGroupOffRoad(g, lm.x + 12, lm.z + 12, 2.2, 1);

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

      // Live digital countdown board
      const cdCanvas = document.createElement('canvas');
      cdCanvas.width = 64;
      cdCanvas.height = 64;
      const cdCtx = cdCanvas.getContext('2d');
      const cdTex = new THREE.CanvasTexture(cdCanvas);
      const cdBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.85, 0.85),
        new THREE.MeshBasicMaterial({ map: cdTex })
      );
      cdBoard.position.set(0, 6.75, 0.42);

      g.add(pole, box, rLight, yLight, gLight, cdBoard);
      this.group.add(g);

      this.trafficSignals.push({
        x: snapped.x,
        z: snapped.z,
        redMat,
        yellowMat,
        greenMat,
        cdCtx,
        cdTex,
        lastSec: -1,
        phaseOffset: i * 3.1,
        state: 'green',
      });
    }
  }

  buildRespectZones() {
    const quietIds = ['hazur_sahib', 'kaleshwar_mandir', 'nagina_ghat'];
    for (const id of quietIds) {
      const lm = this.landmarks.find((l) => l.id === id);
      if (lm) {
        this.respectZones.push({ x: lm.x, z: lm.z, radius: 58, name: lm.name });
      }
    }
    for (const st of STATUES) {
      const lm = this.landmarks.find((l) => l.id === st.landmarkId);
      if (lm) {
        const snapped = this.snapToNearestRoad(lm.x, lm.z);
        this.respectZones.push({ x: snapped.x + 12, z: snapped.z + 12, radius: 34, name: st.name });
      }
    }
  }

  isInRespectZone(x, z) {
    for (const rz of this.respectZones) {
      if (Math.hypot(x - rz.x, z - rz.z) < rz.radius) {
        return rz;
      }
    }
    return null;
  }

  buildLiveHoardings() {
    const slides = [
      { title: 'नांदेड फेस्टिव्हल · शुभ शुभेच्छा', sub: 'MH-26 RIDER · MARATHWADA', bg: '#1e1b4b', fg: '#fbbf24' },
      { title: 'MH-26 · WEAR HELMET ALWAYS', sub: 'RIDE SAFE ON GODAVARI BRIDGES', bg: '#064e3b', fg: '#34d399' },
      { title: 'NANDED WEATHER · MONSOON READY', sub: 'CHECK TIRES & SLOW ON WET ROADS', bg: '#0f172a', fg: '#38bdf8' },
      { title: 'वजीराबाद स्पेशल चहा · ₹10', sub: 'ताजा बन मस्का आणि गरम चहा', bg: '#451a03', fg: '#fcd34d' },
    ];

    const commercialIds = ['vazirabad', 'railway_station', 'old_mondha', 'bus_stand', 'anand_nagar'];
    for (let i = 0; i < commercialIds.length; i++) {
      const lm = this.landmarks.find((l) => l.id === commercialIds[i]);
      if (!lm) continue;
      const snapped = this.snapToNearestRoad(lm.x + 22, lm.z - 18);
      if (this.isInRespectZone(snapped.x, snapped.z)) continue;
      if (!this.isClearOfAllRoads(snapped.x + 8, snapped.z + 8, 1.5)) continue;

      const g = new THREE.Group();
      g.position.set(snapped.x + 8, 0, snapped.z + 8);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.42, 8.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 })
      );
      pole.position.y = 4.25;
      pole.castShadow = true;

      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 192;
      const ctx = canvas.getContext('2d');
      const tex = new THREE.CanvasTexture(canvas);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 4.4, 0.45),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      board.position.y = 9.2;
      g.add(pole, board);
      this.group.add(g);

      this.liveHoardings.push({ ctx, tex, slides, currentSlide: -1, offset: i });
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
      const seg = snapped.seg;
      const col = new THREE.Color(lm.color || '#ffbe0b');
      const archGroup = new THREE.Group();
      const rx = snapped.roadX ?? snapped.x;
      const rz = snapped.roadZ ?? snapped.z;
      archGroup.position.set(rx, 0, rz);
      if (seg) {
        archGroup.lookAt(rx + (seg.x2 - seg.x1), 0, rz + (seg.z2 - seg.z1));
      }

      const spanHalf = seg ? seg.halfW + 1.6 : 9.5;
      if (seg) {
        const sLen = seg.len || 1;
        const nx = -(seg.z2 - seg.z1) / sLen;
        const nz = (seg.x2 - seg.x1) / sLen;
        const p1Clear = this.isClearOfAllRoads(rx + nx * spanHalf, rz + nz * spanHalf, -0.5);
        const p2Clear = this.isClearOfAllRoads(rx - nx * spanHalf, rz - nz * spanHalf, -0.5);
        if (!p1Clear || !p2Clear) continue;
      }
      const postMat = new THREE.MeshLambertMaterial({ color: isNight ? 0x2b2d42 : 0x222222 });
      const postGeo = new THREE.CylinderGeometry(0.45, 0.55, 11, 10);
      const leftPost = new THREE.Mesh(postGeo, postMat);
      leftPost.position.set(-spanHalf, 5.5, 0);
      const rightPost = new THREE.Mesh(postGeo, postMat);
      rightPost.position.set(spanHalf, 5.5, 0);

      const boardTex = this.makeSignTexture(lm.name.toUpperCase(), 'NANDED · MH-26', '#111111', lm.color || '#ffbe0b');
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(spanHalf * 2 + 1.4, 4.2, 0.8),
        new THREE.MeshBasicMaterial({ map: boardTex })
      );
      board.position.set(0, 10.2, 0);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.5, 5.8, 24),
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

      const g = new THREE.Group();
      this.placeGroupOffRoad(g, lm.x, lm.z, 8.5, 14);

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
      const distFromCenter = seg.halfW + 8.0;
      const t = 0.3 + ((i % 3) * 0.2);
      const sx = seg.x1 + dx * t + nx * side * distFromCenter;
      const sz = seg.z1 + dz * t + nz * side * distFromCenter;
      const tx = dx / seg.len;
      const tz = dz / seg.len;
      const shopClear =
        this.isClearOfAllRoads(sx, sz, 4.2) &&
        this.isClearOfAllRoads(sx - tx * 6, sz - tz * 6, 3.8) &&
        this.isClearOfAllRoads(sx + tx * 6, sz + tz * 6, 3.8);
      if (!shopClear) continue;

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
      this.obstacles.push({ x: sx, z: sz, radius: 5.2, kind: 'shop' });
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
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.72 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3bf });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const addWheels = (xs, zs, r = 0.36, w = 0.24) => {
      const geo = new THREE.CylinderGeometry(r, r, w, 12);
      for (const x of xs) {
        for (const z of zs) {
          const wh = new THREE.Mesh(geo, tireMat);
          wh.rotation.z = Math.PI / 2;
          wh.position.set(x, r, z);
          g.add(wh);
        }
      }
    };
    const addLights = (halfW, y, fz, rz, plateCol = 0xf8fafc) => {
      for (const sx of [-1, 1]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), headMat);
        hl.position.set(sx * (halfW - 0.26), y, fz);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), tailMat);
        tl.position.set(sx * (halfW - 0.26), y, rz);
        g.add(hl, tl);
      }
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.18, 0.06),
        new THREE.MeshBasicMaterial({ color: plateCol })
      );
      plate.position.set(0, y - 0.18, rz);
      g.add(plate);
    };

    if (kind === 'rickshaw') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 1.35, 2.7),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 })
      );
      body.position.y = 0.98;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(1.76, 0.38, 2.65),
        new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.5 })
      );
      roof.position.y = 1.84;
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.58, 0.08), glassMat);
      wind.position.set(0, 1.42, 1.36);
      g.add(body, roof, wind);
      addWheels([-0.82, 0.82], [-0.9], 0.28, 0.2);
      addWheels([0], [1.05], 0.28, 0.2);
      addLights(0.82, 0.72, 1.36, -1.36, 0xffbe0b);
    } else if (kind === 'bus') {
      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(2.58, 1.65, 7.6),
        new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.55 })
      );
      lower.position.y = 1.28;
      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(2.54, 1.25, 7.45),
        new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.45 })
      );
      upper.position.y = 2.72;
      const wind = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.95, 0.08), glassMat);
      wind.position.set(0, 2.45, 3.76);
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.72, 6.2), glassMat);
      sideGlass.position.set(0, 2.55, -0.1);
      g.add(lower, upper, wind, sideGlass);
      addWheels([-1.25, 1.25], [-2.4, 2.3], 0.48, 0.34);
      addLights(1.22, 0.88, 3.81, -3.81, 0xffbe0b);
    } else if (kind === 'tempo') {
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(2.08, 1.8, 1.95),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 })
      );
      cab.position.set(0, 1.25, 1.65);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 0.08), glassMat);
      wind.position.set(0, 1.65, 2.64);
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(2.22, 2.05, 3.7),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 })
      );
      cargo.position.set(0, 1.4, -1.2);
      g.add(cab, wind, cargo);
      addWheels([-1.05, 1.05], [-2.1, 1.7], 0.42, 0.3);
      addLights(1.02, 0.8, 2.64, -3.06, 0xffbe0b);
    } else {
      const colors = [0xf8fafc, 0xcbd5e1, 0x334155, 0xdc2626];
      const col = colors[Math.floor(Math.random() * colors.length)];
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.96, 0.82, 4.15),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.25 })
      );
      body.position.y = 0.72;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.68, 0.68, 2.15),
        glassMat
      );
      cabin.position.set(0, 1.44, -0.15);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.08, 1.6),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.25 })
      );
      roof.position.set(0, 1.79, -0.18);
      g.add(body, cabin, roof);
      addWheels([-0.96, 0.96], [-1.3, 1.3], 0.32, 0.22);
      addLights(0.95, 0.68, 2.08, -2.08, 0xf8fafc);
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
    if (this.waterTex) {
      this.waterTex.offset.x += dt * 0.035;
    }
    if (this.waterNormalTex) {
      this.waterNormalTex.offset.x -= dt * 0.045;
      this.waterNormalTex.offset.y += dt * 0.022;
    }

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

    // Cycle Traffic Signals (Green 7s -> Yellow 2s -> Red 6s) + live countdowns
    const sec = now * 0.001;
    for (const sig of this.trafficSignals) {
      const cyc = (sec + sig.phaseOffset) % 15;
      let rem = 0;
      let col = '#00ff66';
      if (cyc < 7) {
        sig.state = 'green';
        rem = Math.ceil(7 - cyc);
        col = '#00ff66';
        sig.redMat.color.setHex(0x330000);
        sig.yellowMat.color.setHex(0x332200);
        sig.greenMat.color.setHex(0x00ff66);
      } else if (cyc < 9) {
        sig.state = 'yellow';
        rem = Math.ceil(9 - cyc);
        col = '#ffbe0b';
        sig.redMat.color.setHex(0x330000);
        sig.yellowMat.color.setHex(0xffbe0b);
        sig.greenMat.color.setHex(0x003311);
      } else {
        sig.state = 'red';
        rem = Math.ceil(15 - cyc);
        col = '#ff2244';
        sig.redMat.color.setHex(0xff2244);
        sig.yellowMat.color.setHex(0x332200);
        sig.greenMat.color.setHex(0x003311);
      }
      if (sig.cdCtx && sig.lastSec !== rem) {
        sig.lastSec = rem;
        sig.cdCtx.fillStyle = '#090d16';
        sig.cdCtx.fillRect(0, 0, 64, 64);
        sig.cdCtx.fillStyle = col;
        sig.cdCtx.font = 'bold 36px monospace';
        sig.cdCtx.textAlign = 'center';
        sig.cdCtx.textBaseline = 'middle';
        sig.cdCtx.fillText(String(rem).padStart(2, '0'), 32, 34);
        sig.cdTex.needsUpdate = true;
      }
    }

    // Cycle Live Digital Hoardings every 5 seconds
    const slideTick = Math.floor(sec / 5);
    for (const h of this.liveHoardings) {
      const idx = (slideTick + h.offset) % h.slides.length;
      if (idx !== h.currentSlide) {
        h.currentSlide = idx;
        const s = h.slides[idx];
        h.ctx.fillStyle = s.bg;
        h.ctx.fillRect(0, 0, 512, 192);
        h.ctx.strokeStyle = s.fg;
        h.ctx.lineWidth = 8;
        h.ctx.strokeRect(4, 4, 504, 184);
        h.ctx.fillStyle = '#ffffff';
        h.ctx.font = 'bold 30px sans-serif';
        h.ctx.textAlign = 'center';
        h.ctx.fillText(s.title, 256, 78);
        h.ctx.fillStyle = s.fg;
        h.ctx.font = 'bold 22px sans-serif';
        h.ctx.fillText(s.sub, 256, 134);
        h.tex.needsUpdate = true;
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

    if (this.trafficManager) {
      this.trafficManager.update(dt, now);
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
