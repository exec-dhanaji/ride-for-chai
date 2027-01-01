import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();
let cachedTreadTex = null;
let cachedDustTex = null;
let cachedContactShadowTex = null;

function getContactShadowTexture() {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(5, 8, 15, 0.72)');
  grad.addColorStop(0.55, 'rgba(5, 8, 15, 0.42)');
  grad.addColorStop(0.85, 'rgba(5, 8, 15, 0.12)');
  grad.addColorStop(1, 'rgba(5, 8, 15, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  cachedContactShadowTex = tex;
  return tex;
}

export function createVehicleContactShadow(width = 1.6, length = 3.2) {
  const geo = new THREE.PlaneGeometry(width, length);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    opacity: 0.85,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

function getTreadTexture() {
  if (cachedTreadTex) return cachedTreadTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#15181e';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#252a34';
  for (let y = 0; y < 64; y += 8) {
    ctx.fillRect(4, y, 22, 4);
    ctx.fillRect(38, y + 4, 22, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  cachedTreadTex = tex;
  return tex;
}

function getDustOverlayTexture() {
  if (cachedDustTex) return cachedDustTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130,115,90,0.08)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedDustTex = tex;
  return tex;
}

export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.map && m.map !== cachedTreadTex && m.map !== cachedDustTex && m.map !== cachedContactShadowTex) m.map.dispose();
        m.dispose();
      }
    }
  });
}

export function attachOptionalVehicleGLB(entity, spec) {
  if (!spec?.glbUrl) return;
  gltfLoader.load(
    spec.glbUrl,
    (gltf) => {
      const model = gltf.scene;
      if (!model) return;
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const targetLen = (spec.collisionRadius || 1.2) * 2.5;
      model.scale.setScalar(targetLen / maxDim);
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      disposeObject3D(entity.chassisGroup);
      entity.chassisGroup.clear();
      entity.chassisGroup.add(model);
    },
    undefined,
    () => {
      // Keep procedural fallback silently if local GLB is unavailable
    }
  );
}

function createPlateTexture(text = 'MH 26\nCH 0143', bg = '#f8fafc') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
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
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWheel(radius = 0.34, width = 0.22, rimColor = 0x94a3b8) {
  const wg = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 18),
    new THREE.MeshStandardMaterial({ map: getTreadTexture(), roughness: 0.88, metalness: 0.05 })
  );
  tire.rotation.z = Math.PI / 2;
  wg.add(tire);

  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.3, metalness: 0.78 });
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.02, 14),
    rimMat
  );
  rim.rotation.z = Math.PI / 2;
  wg.add(rim);

  // Brake disc inside wheel
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, 0.02, 14),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.9 })
  );
  disc.rotation.z = Math.PI / 2;
  wg.add(disc);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.04, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 })
  );
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);
  return wg;
}

function addDoorsAndHandles(g, halfW, y, doorZs, handleMat) {
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  for (const sx of [-1, 1]) {
    for (const dz of doorZs) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.02), seamMat);
      seam.position.set(sx * (halfW + 0.005), y, dz);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.14), handleMat);
      handle.position.set(sx * (halfW + 0.02), y + 0.12, dz - 0.18);
      g.add(seam, handle);
    }
  }
}

function addLightsAndPlates(g, halfW, y, fz, rz, plateBg = '#f8fafc', roundHeadlights = false) {
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 1.25, roughness: 0.15 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.9, roughness: 0.25 });
  const leftIndMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.3 });
  const rightIndMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.3 });
  g.userData.signalLights = g.userData.signalLights || { tailMats: [], leftIndMats: [], rightIndMats: [] };
  g.userData.signalLights.tailMats.push(tailMat);
  g.userData.signalLights.leftIndMats.push(leftIndMat);
  g.userData.signalLights.rightIndMats.push(rightIndMat);
  for (const sx of [-1, 1]) {
    const hl = roundHeadlights
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), headMat)
      : new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), headMat);
    if (roundHeadlights) hl.rotation.x = Math.PI / 2;
    hl.position.set(sx * (halfW - 0.28), y, fz);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.06), tailMat);
    tl.position.set(sx * (halfW - 0.26), y + 0.04, rz);

    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.06), sx > 0 ? leftIndMat : rightIndMat);
    ind.position.set(sx * (halfW - 0.12), y - 0.04, fz);
    g.add(hl, tl, ind);
  }
  const plateMat = new THREE.MeshBasicMaterial({ map: createPlateTexture('MH 26\nCH 0143', plateBg) });
  const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.22), plateMat);
  fPlate.position.set(0, y - 0.24, fz + 0.02);
  const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.22), plateMat);
  rPlate.position.set(0, y - 0.18, rz - 0.02);
  rPlate.rotation.y = Math.PI;
  g.add(fPlate, rPlate);
}

function addSideMirrors(g, halfW, y, z, colorMat) {
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.06), colorMat);
    arm.position.set(sx * (halfW + 0.08), y, z);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.1), colorMat);
    housing.position.set(sx * (halfW + 0.16), y + 0.02, z);
    g.add(arm, housing);
  }
}

function addInteriorSeats(g, y, frontZ, rearZ = null) {
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.26, 0.35), seatMat);
  dash.position.set(0, y + 0.16, frontZ + 0.42);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 16), seatMat);
  wheelRing.position.set(0.36, y + 0.28, frontZ + 0.24);
  wheelRing.rotation.x = 0.45;
  g.add(dash, wheelRing);
  for (const sx of [-0.36, 0.36]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.42), seatMat);
    seat.position.set(sx, y + 0.18, frontZ);
    g.add(seat);
  }
  if (rearZ !== null) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.52, 0.44), seatMat);
    bench.position.set(0, y + 0.18, rearZ);
    g.add(bench);
  }
}

function createExtrudedProfile(ptsZL, width, mat) {
  // ptsZL is [[z, y], ...] in side profile; extrude along X centered at 0 with rounded bevels
  const shape = new THREE.Shape();
  ptsZL.forEach(([z, y], i) => {
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width * 0.5, 0, 0);
  return new THREE.Mesh(geo, mat);
}

function addWheelArches(g, halfW, zs, radius, mat) {
  const wellMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.95 });
  for (const sx of [-1, 1]) {
    for (const z of zs) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(radius + 0.075, 0.065, 8, 16, Math.PI),
        mat
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.set(sx * halfW, radius, z);
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(radius + 0.05, radius + 0.05, 0.24, 14, 1, false, 0, Math.PI),
        wellMat
      );
      well.rotation.z = Math.PI / 2;
      well.position.set(sx * (halfW - 0.14), radius, z);
      g.add(arch, well);
    }
  }
}

export function buildScooterBody(chassisGroup, frontForkGroup, spec, colorHex) {
  const wheels = [];
  const steerWheels = [];
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex || spec.defaultColor),
    map: getDustOverlayTexture(),
    roughness: 0.32,
    metalness: 0.3,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.85 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });

  const rearW = makeWheel(0.28, 0.13, 0xcbd5e1);
  rearW.position.set(0, 0.28, -0.66);
  chassisGroup.add(rearW);
  wheels.push(rearW);

  // Step-through floorboard & rear engine cowl
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.65), trimMat);
  floor.position.set(0, 0.26, 0.05);
  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.82), paintMat);
  rearBody.position.set(0, 0.52, -0.45);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.72), seatMat);
  seat.position.set(0, 0.78, -0.34);
  const grabRail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.18), chromeMat);
  grabRail.position.set(0, 0.82, -0.78);
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 10), trimMat);
  muffler.rotation.x = Math.PI / 2;
  muffler.position.set(0.26, 0.28, -0.56);
  chassisGroup.add(floor, rearBody, seat, grabRail, muffler);

  // Front apron shield + steerable fork/handlebar cowl
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.66, 0.28), paintMat);
  apron.position.set(0, 0.64, 0.5);
  apron.rotation.x = -0.22;
  chassisGroup.add(apron);

  frontForkGroup.position.set(0, 0.72, 0.62);
  const frontW = makeWheel(0.28, 0.12, 0xcbd5e1);
  frontW.position.set(0, -0.44, 0.06);
  const fender = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.34), paintMat);
  fender.position.set(0, -0.24, 0.08);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.62, 10), trimMat);
  stem.position.set(0, -0.05, 0);
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.22), paintMat);
  cowl.position.set(0, 0.28, 0.04);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
  head.position.set(0, 0.28, 0.16);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), trimMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.28, -0.02);
  frontForkGroup.add(frontW, fender, stem, cowl, head, bar);
  wheels.push(frontW);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.14),
    new THREE.MeshBasicMaterial({ map: createPlateTexture() })
  );
  plate.position.set(0, 0.56, -0.9);
  plate.rotation.y = Math.PI;
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.9, roughness: 0.25 });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.06), tailMat);
  tail.position.set(0, 0.68, -0.88);
  chassisGroup.userData.signalLights = chassisGroup.userData.signalLights || { tailMats: [], leftIndMats: [], rightIndMats: [] };
  chassisGroup.userData.signalLights.tailMats.push(tailMat);
  chassisGroup.add(plate, tail);
  chassisGroup.add(createVehicleContactShadow(1.15, 2.15));

  return { wheels, steerWheels };
}

export function buildFourOrThreeWheelerBody(chassisGroup, spec, colorHex) {
  const id = spec.id;
  const wheels = [];
  const steerWheels = [];
  const bodyCol = new THREE.Color(colorHex || spec.defaultColor);
  const accentCol = new THREE.Color(spec.accentColor || '#1e293b');
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyCol,
    map: getDustOverlayTexture(),
    roughness: 0.34,
    metalness: 0.32,
    clearcoat: 0.86,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.5, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92, envMapIntensity: 1.15 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.5,
    reflectivity: 0.9,
    transparent: true,
    opacity: 0.62,
    envMapIntensity: 1.25,
  });

  const addAxleWheels = (halfTrack, zPos, radius, width, isSteer = false, rimCol = 0x94a3b8) => {
    for (const sx of [-1, 1]) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(sx * halfTrack, radius, zPos);
      const w = makeWheel(radius, width, rimCol);
      steerPivot.add(w);
      chassisGroup.add(steerPivot);
      wheels.push(w);
      if (isSteer) steerWheels.push(steerPivot);
    }
  };

  if (id === 'auto_rickshaw') {
    // 3-wheel Bajaj-style Auto Rickshaw
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.72, 2.35), new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.6 }));
    lower.position.set(0, 0.64, -0.05);
    const yellowStripe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 2.38), new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.45 }));
    yellowStripe.position.set(0, 0.5, -0.05);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 0.68), new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.55 }));
    nose.position.set(0, 0.7, 1.12);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.24, 2.25), new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.5 }));
    hood.position.set(0, 1.88, -0.08);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.06), glassMat);
    wind.position.set(0, 1.44, 1.02);
    wind.rotation.x = -0.2;
    for (const sx of [-0.66, 0.66]) {
      for (const sz of [-1.08, 0.96]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.96, 8), trimMat);
        pillar.position.set(sx, 1.4, sz);
        chassisGroup.add(pillar);
      }
    }
    // Driver + passenger seats inside
    addInteriorSeats(chassisGroup, 0.7, 0.35, -0.68);
    // Front single steerable wheel + 2 rear wheels
    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.28, 1.14);
    const fw = makeWheel(0.28, 0.18, 0x94a3b8);
    frontPivot.add(fw);
    chassisGroup.add(frontPivot);
    wheels.push(fw);
    steerWheels.push(frontPivot);
    addAxleWheels(0.72, -0.92, 0.28, 0.2, false, 0x94a3b8);

    chassisGroup.add(lower, yellowStripe, nose, hood, wind);
    addSideMirrors(chassisGroup, 0.72, 1.38, 0.98, trimMat);
    addLightsAndPlates(chassisGroup, 0.68, 0.62, 1.47, -1.24, '#ffbe0b', true);
  } else if (id === 'hatchback') {
    const body = createExtrudedProfile(
      [[-1.8, 0.34], [1.8, 0.34], [1.82, 0.82], [0.95, 0.96], [0.42, 1.5], [-1.32, 1.5], [-1.76, 0.92]],
      1.78, paintMat
    );
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 0.06), glassMat);
    wind.position.set(0, 1.24, 0.7);
    wind.rotation.x = -0.68;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 0.06), glassMat);
    rearGlass.position.set(0, 1.22, -1.52);
    rearGlass.rotation.x = 0.62;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.81, 0.42, 1.55), glassMat);
    sideGlass.position.set(0, 1.24, -0.45);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.06), trimMat);
    grille.position.set(0, 0.58, 1.84);
    addWheelArches(chassisGroup, 0.91, [1.15, -1.12], 0.32, trimMat);
    addDoorsAndHandles(chassisGroup, 0.9, 0.74, [0.42, -0.45], trimMat);
    addInteriorSeats(chassisGroup, 0.76, 0.15, -0.68);
    addAxleWheels(0.88, 1.15, 0.32, 0.22, true);
    addAxleWheels(0.88, -1.12, 0.32, 0.22, false);
    chassisGroup.add(body, wind, rearGlass, sideGlass, grille);
    addSideMirrors(chassisGroup, 0.9, 1.04, 0.55, paintMat);
    addLightsAndPlates(chassisGroup, 0.88, 0.68, 1.84, -1.84);
  } else if (id === 'sedan') {
    const body = createExtrudedProfile(
      [[-2.15, 0.34], [2.15, 0.34], [2.16, 0.82], [1.02, 0.96], [0.48, 1.48], [-0.95, 1.48], [-1.52, 0.98], [-2.14, 0.92]],
      1.82, paintMat
    );
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.5, 0.06), glassMat);
    wind.position.set(0, 1.22, 0.75);
    wind.rotation.x = -0.74;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 0.06), glassMat);
    rearGlass.position.set(0, 1.22, -1.24);
    rearGlass.rotation.x = 0.74;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.4, 1.42), glassMat);
    sideGlass.position.set(0, 1.22, -0.24);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 0.06), chromeMat);
    grille.position.set(0, 0.6, 2.18);
    addWheelArches(chassisGroup, 0.93, [1.38, -1.36], 0.33, trimMat);
    addDoorsAndHandles(chassisGroup, 0.92, 0.74, [0.45, -0.48], chromeMat);
    addInteriorSeats(chassisGroup, 0.76, 0.18, -0.68);
    addAxleWheels(0.9, 1.38, 0.33, 0.22, true);
    addAxleWheels(0.9, -1.36, 0.33, 0.22, false);
    chassisGroup.add(body, wind, rearGlass, sideGlass, grille);
    addSideMirrors(chassisGroup, 0.92, 1.02, 0.65, paintMat);
    addLightsAndPlates(chassisGroup, 0.9, 0.68, 2.18, -2.18);
  } else if (id === 'suv') {
    const body = createExtrudedProfile(
      [[-2.14, 0.44], [2.12, 0.44], [2.14, 1.04], [1.02, 1.16], [0.5, 1.82], [-1.72, 1.82], [-2.1, 1.12]],
      1.92, paintMat
    );
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 0.06), glassMat);
    wind.position.set(0, 1.48, 0.76);
    wind.rotation.x = -0.6;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.48, 2.1), glassMat);
    sideGlass.position.set(0, 1.48, -0.58);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.32, 0.06), trimMat);
    grille.position.set(0, 0.78, 2.16);
    for (const sx of [-0.74, 0.74]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.9), chromeMat);
      rail.position.set(sx, 1.9, -0.55);
      chassisGroup.add(rail);
    }
    addWheelArches(chassisGroup, 0.98, [1.36, -1.36], 0.38, trimMat);
    addDoorsAndHandles(chassisGroup, 0.97, 0.94, [0.48, -0.52], chromeMat);
    addInteriorSeats(chassisGroup, 0.94, 0.22, -0.72);
    addAxleWheels(0.96, 1.36, 0.38, 0.26, true);
    addAxleWheels(0.96, -1.36, 0.38, 0.26, false);
    chassisGroup.add(body, wind, sideGlass, grille);
    addSideMirrors(chassisGroup, 0.98, 1.24, 0.66, paintMat);
    addLightsAndPlates(chassisGroup, 0.95, 0.84, 2.16, -2.16);
  } else if (id === 'pickup') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.68, 4.65), paintMat);
    chassis.position.set(0, 0.76, 0);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.66, 1.75), glassMat);
    cab.position.set(0, 1.42, 0.52);
    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.09, 1.55), paintMat);
    cabRoof.position.set(0, 1.76, 0.48);
    // Open rear cargo bed with side rails
    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 1.72), trimMat);
    bedFloor.position.set(0, 0.92, -1.42);
    for (const sx of [-0.88, 0.88]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 1.75), paintMat);
      wall.position.set(sx, 1.18, -1.42);
      chassisGroup.add(wall);
    }
    const tailgate = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.48, 0.12), paintMat);
    tailgate.position.set(0, 1.18, -2.26);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.34, 0.08), chromeMat);
    grille.position.set(0, 0.8, 2.34);
    addInteriorSeats(chassisGroup, 0.92, 0.42);
    addAxleWheels(0.96, 1.52, 0.4, 0.28, true, 0x64748b);
    addAxleWheels(0.96, -1.42, 0.4, 0.28, false, 0x64748b);
    chassisGroup.add(chassis, cab, cabRoof, bedFloor, tailgate, grille);
    addSideMirrors(chassisGroup, 0.98, 1.24, 0.95, trimMat);
    addLightsAndPlates(chassisGroup, 0.94, 0.84, 2.34, -2.34, '#ffbe0b');
  } else if (id === 'utility_4x4') {
    // Original boxy utility 4x4: flat-hood profile, 2-bar horizontal mesh grille, side steps, rear spare tire
    const body = createExtrudedProfile(
      [[-2.05, 0.44], [2.05, 0.44], [2.06, 1.04], [1.05, 1.12], [0.85, 1.88], [-1.92, 1.88], [-2.04, 1.1]],
      1.84, paintMat
    );
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 0.06), glassMat);
    wind.position.set(0, 1.5, 0.94);
    wind.rotation.x = -0.28;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.87, 0.5, 2.2), glassMat);
    sideGlass.position.set(0, 1.52, -0.58);
    // Original 2-bar horizontal utility grille + fictional amber badge
    const grilleBack = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.3, 0.08), trimMat);
    grilleBack.position.set(0, 0.82, 2.08);
    const hBar1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.1), chromeMat);
    hBar1.position.set(0, 0.88, 2.09);
    const hBar2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.1), chromeMat);
    hBar2.position.set(0, 0.76, 2.09);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.05), accentMat);
    badge.position.set(0, 0.82, 2.13);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.18), trimMat);
    bumper.position.set(0, 0.48, 2.12);
    for (const sx of [-0.94, 0.94]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 1.85), trimMat);
      step.position.set(sx, 0.42, 0);
      chassisGroup.add(step);
    }
    const spare = makeWheel(0.36, 0.22, 0x1e293b);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, 1.05, -2.16);
    addWheelArches(chassisGroup, 0.94, [1.32, -1.32], 0.38, trimMat);
    addDoorsAndHandles(chassisGroup, 0.93, 0.94, [0.48, -0.5], trimMat);
    addInteriorSeats(chassisGroup, 0.96, 0.15, -0.82);
    addAxleWheels(0.92, 1.32, 0.38, 0.25, true, 0x94a3b8);
    addAxleWheels(0.92, -1.32, 0.38, 0.25, false, 0x94a3b8);
    chassisGroup.add(body, wind, sideGlass, grilleBack, hBar1, hBar2, badge, bumper, spare);
    addSideMirrors(chassisGroup, 0.94, 1.32, 0.65, trimMat);
    addLightsAndPlates(chassisGroup, 0.88, 0.82, 2.09, -2.09);
  } else if (id === 'family_suv') {
    // Original large 3-row family SUV: aerodynamic profile, split-bar fascia, roof rails, rear spoiler
    const body = createExtrudedProfile(
      [[-2.3, 0.44], [2.28, 0.44], [2.32, 1.08], [1.12, 1.24], [0.52, 1.88], [-1.92, 1.88], [-2.26, 1.15]],
      1.98, paintMat
    );
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 0.06), glassMat);
    wind.position.set(0, 1.54, 0.82);
    wind.rotation.x = -0.66;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(2.01, 0.48, 2.35), glassMat);
    sideGlass.position.set(0, 1.52, -0.68);
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 0.32), paintMat);
    spoiler.position.set(0, 1.88, -2.04);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 0.08), trimMat);
    grille.position.set(0, 0.82, 2.34);
    const fBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), chromeMat);
    fBadge.rotation.x = Math.PI / 2;
    fBadge.position.set(0, 0.86, 2.36);
    for (const sx of [-0.78, 0.78]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.1), chromeMat);
      rail.position.set(sx, 1.96, -0.65);
      chassisGroup.add(rail);
    }
    addWheelArches(chassisGroup, 1.01, [1.45, -1.45], 0.4, trimMat);
    addDoorsAndHandles(chassisGroup, 1.0, 0.98, [0.52, -0.55], chromeMat);
    addInteriorSeats(chassisGroup, 0.98, 0.25, -0.78);
    addAxleWheels(0.98, 1.45, 0.4, 0.28, true, 0xe2e8f0);
    addAxleWheels(0.98, -1.45, 0.4, 0.28, false, 0xe2e8f0);
    chassisGroup.add(body, wind, sideGlass, spoiler, grille, fBadge);
    addSideMirrors(chassisGroup, 1.0, 1.3, 0.68, chromeMat);
    addLightsAndPlates(chassisGroup, 0.96, 0.92, 2.34, -2.34);
  } else if (id === 'expedition_4x4') {
    // Original expedition 4x4: upright boxy silhouette, safari roof basket + LED light bar, skid plate, rear spare
    const body = createExtrudedProfile(
      [[-2.2, 0.46], [2.2, 0.46], [2.22, 1.12], [1.15, 1.24], [0.88, 2.02], [-2.04, 2.02], [-2.18, 1.16]],
      1.96, paintMat
    );
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.64, 0.06), glassMat);
    wind.position.set(0, 1.62, 1.0);
    wind.rotation.x = -0.32;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.99, 0.54, 2.45), glassMat);
    sideGlass.position.set(0, 1.6, -0.62);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.1, 2.7), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
    roofCap.position.set(0, 2.05, -0.58);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, 2.2), trimMat);
    rack.position.set(0, 2.15, -0.6);
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 0.12), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    lightBar.position.set(0, 2.16, 0.54);
    const gearBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.65), trimMat);
    gearBox.position.set(1.0, 1.56, -1.12);
    const bash = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.12), chromeMat);
    bash.position.set(0, 0.52, 2.25);
    const spare = makeWheel(0.39, 0.26, 0x111827);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, 1.12, -2.32);
    addWheelArches(chassisGroup, 1.0, [1.4, -1.4], 0.41, trimMat);
    addDoorsAndHandles(chassisGroup, 0.99, 1.0, [0.5, -0.52], trimMat);
    addInteriorSeats(chassisGroup, 1.0, 0.25, -0.78);
    addAxleWheels(0.98, 1.4, 0.41, 0.28, true, 0x111827);
    addAxleWheels(0.98, -1.4, 0.41, 0.28, false, 0x111827);
    chassisGroup.add(body, wind, sideGlass, roofCap, rack, lightBar, gearBox, bash, spare);
    addSideMirrors(chassisGroup, 1.0, 1.36, 0.72, trimMat);
    addLightsAndPlates(chassisGroup, 0.94, 0.92, 2.24, -2.24, '#f8fafc', true);
  }

  const shadowW = id === 'auto_rickshaw' ? 1.85 : 2.35;
  const shadowL = id === 'auto_rickshaw' ? 2.9 : (id === 'hatchback' ? 4.0 : 4.85);
  chassisGroup.add(createVehicleContactShadow(shadowW, shadowL));

  return { wheels, steerWheels };
}
