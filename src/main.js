import * as THREE from 'three';
import { GAME_CONFIG } from './config/gameConfig.js';
import { AudioManager } from './game/AudioManager.js';
import { NandedWorld } from './game/NandedWorld.js';
import { ScooterEntity } from './game/ScooterEntity.js';
import { Minimap } from './game/Minimap.js';

const audio = new AudioManager();
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 1800);

// DOM Elements
const menuOverlay = document.getElementById('menu-overlay');
const hud = document.getElementById('hud');
const riderGrid = document.getElementById('rider-grid');
const teamCredit = document.getElementById('team-credit');
const gameTitleEl = document.getElementById('game-title');
const zoneBadge = document.getElementById('zone-badge');
const speedBadge = document.getElementById('speed-badge');
const objTitle = document.getElementById('obj-title');
const parcelDistEl = document.getElementById('parcel-dist');
const dropoffDistEl = document.getElementById('dropoff-dist');
const matchTimerEl = document.getElementById('match-timer');
const playerScoreEl = document.getElementById('player-score');
const alertBanner = document.getElementById('alert-banner');
const powerupPill = document.getElementById('powerup-pill');
const minimap = new Minimap(document.getElementById('minimap'));

// Modals
const audioModal = document.getElementById('audio-modal');
const audioEventsList = document.getElementById('audio-events-list');
const gameoverModal = document.getElementById('gameover-modal');
const gameoverTitle = document.getElementById('gameover-title');
const gameoverDesc = document.getElementById('gameover-desc');

gameTitleEl.textContent = GAME_CONFIG.title;
teamCredit.textContent = GAME_CONFIG.teamName;

let selectedRiderIndex = 0;
let world = null;
let player = null;
let rivals = [];
let parcel = null;
let dropoff = null;
let dropoffMesh = null;
let gameMode = 'race';
let matchTimeLeft = 180;
let elapsedMatch = 0;
let isPlaying = false;
let cameraMode = 0; // 0 = chase, 1 = front 3/4
let cameraZoom = 1;
let cameraHeading = 0;
const cameraLookTarget = new THREE.Vector3();
let is360View = false;
let orbitYaw = 0;
let orbitPitch = 0.28;
const ORBIT_MIN_PITCH = 0.08;
const ORBIT_MAX_PITCH = 1.15;
let orbitPointerId = null;
let orbitLastX = 0;
let orbitLastY = 0;
let orbitDragDist = 0;
let lastZone = '';
let weatherMode = 'clear';
let steerSensitivity = 1.0;
let rainSystem = null;
let missionCheckpoints = [];
let missionIndex = 0;
let routeTarget = null;
let routeLine = null;
let routeBeacon = null;
let dayCycleAngle = 0.85;
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

const keys = new Set();
const touchInput = { left: false, right: false, forward: false, action: false };

function showAlert(msg, duration = 2200) {
  alertBanner.textContent = msg;
  alertBanner.classList.remove('hidden');
  clearTimeout(showAlert._t);
  showAlert._t = setTimeout(() => alertBanner.classList.add('hidden'), duration);
}

function renderRiderCards() {
  riderGrid.innerHTML = '';
  GAME_CONFIG.riders.forEach((r, idx) => {
    const card = document.createElement('div');
    card.className = `rider-card ${idx === selectedRiderIndex ? 'selected' : ''}`;
    const avatarHtml = r.faceUrl
      ? `<img src="${r.faceUrl}" alt="${r.name}" />`
      : `<span>${r.glbUrl ? '3D' : r.initials}</span>`;
    card.innerHTML = `
      <div class="rider-avatar" style="background:${r.color}">${avatarHtml}</div>
      <div class="rider-name">${r.name}</div>
      <div class="rider-brand">${r.brand}</div>
    `;
    card.addEventListener('click', () => {
      selectedRiderIndex = idx;
      renderRiderCards();
    });
    riderGrid.appendChild(card);
  });
}

function renderAudioMixer() {
  audioEventsList.innerHTML = '';
  for (const ev of GAME_CONFIG.audioEvents) {
    const row = document.createElement('div');
    row.className = 'audio-row';
    row.innerHTML = `
      <div>
        <div>${ev.label}</div>
        <small style="color:#555">${audio.getClipName(ev.id)}</small>
      </div>
      <div class="audio-row-actions">
        <button class="btn small" data-test="${ev.id}">▶ Test</button>
        <label class="btn small secondary">
          Upload
          <input type="file" accept="audio/*" data-upload="${ev.id}" hidden />
        </label>
      </div>
    `;
    audioEventsList.appendChild(row);
  }

  audioEventsList.querySelectorAll('[data-test]').forEach((btn) => {
    btn.addEventListener('click', () => audio.playEvent(btn.dataset.test));
  });

  audioEventsList.querySelectorAll('[data-upload]').forEach((inp) => {
    inp.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      await audio.setCustomClip(inp.dataset.upload, file);
      renderAudioMixer();
      audio.playEvent(inp.dataset.upload);
    });
  });
}

document.getElementById('face-upload').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const rider = GAME_CONFIG.riders[selectedRiderIndex];
  const url = URL.createObjectURL(file);
  if (file.name.toLowerCase().endsWith('.glb') || file.name.toLowerCase().endsWith('.gltf')) {
    rider.glbUrl = url;
    rider.faceUrl = '';
  } else {
    rider.faceUrl = url;
    rider.glbUrl = '';
  }
  renderRiderCards();
});

document.getElementById('open-audio-btn').addEventListener('click', () => {
  renderAudioMixer();
  audioModal.classList.remove('hidden');
});
document.getElementById('close-audio-btn').addEventListener('click', () => {
  audioModal.classList.add('hidden');
});

async function startMatch() {
  audio.ensureContext();
  menuOverlay.classList.add('hidden');
  gameoverModal.classList.add('hidden');
  hud.classList.remove('hidden');

  // Clear previous scene
  while (scene.children.length > 0) {
    scene.remove(scene.children[0]);
  }

  const isNight = document.getElementById('time-select').value === 'night';
  weatherMode = document.getElementById('weather-select')?.value || 'clear';
  const graphicsMode = document.getElementById('graphics-select')?.value || 'high';
  steerSensitivity = Number(document.getElementById('sensitivity-select')?.value) || 1.0;
  gameMode = document.getElementById('mode-select').value;
  const spawnId = document.getElementById('spawn-select').value;
  const rivalCount = Number(document.getElementById('rivals-select').value) || 5;

  renderer.setPixelRatio(graphicsMode === 'balanced' ? 1 : Math.min(window.devicePixelRatio, 2));

  const fogColor = isNight ? 0x090f20 : weatherMode === 'rain' ? 0x64748b : weatherMode === 'cloudy' ? 0x94a3b8 : 0xc7dce8;
  const fogDensity = isNight ? 0.0013 : weatherMode === 'rain' ? 0.00145 : weatherMode === 'cloudy' ? 0.00095 : 0.00072;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  // Photorealistic Sky Dome + PMREM Environment Map for real reflections on glass, puddles & chrome
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64;
  skyCanvas.height = 512;
  const skyCtx = skyCanvas.getContext('2d');
  const grad = skyCtx.createLinearGradient(0, 0, 0, 512);
  if (isNight) {
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.52, '#0f172a');
    grad.addColorStop(0.84, '#1e293b');
    grad.addColorStop(1, '#334155');
  } else {
    grad.addColorStop(0, '#1d4ed8');
    grad.addColorStop(0.35, '#3b82f6');
    grad.addColorStop(0.68, '#93c5fd');
    grad.addColorStop(0.88, '#e0f2fe');
    grad.addColorStop(1, '#fef3c7');
  }
  skyCtx.fillStyle = grad;
  skyCtx.fillRect(0, 0, 64, 512);
  if (isNight) {
    skyCtx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let s = 0; s < 90; s++) {
      skyCtx.fillRect(Math.random() * 64, Math.random() * 320, 1, 1);
    }
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(2400, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  scene.add(skyDome);

  // Generate IBL environment reflections from the sky dome
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(
    new THREE.SphereGeometry(50, 16, 12),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })
  ));
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  // Visible sun / moon disc in the sky
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(38, 16, 16),
    new THREE.MeshBasicMaterial({ color: isNight ? 0xe2e8f0 : 0xfffbeb, fog: false })
  );
  sunDisc.position.set(500, isNight ? 380 : 620, -900);
  scene.add(sunDisc);

  const hemi = new THREE.HemisphereLight(
    isNight ? 0x475569 : 0xbae6fd,
    isNight ? 0x1e293b : 0x786b59,
    isNight ? 0.6 : 0.9
  );
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(isNight ? 0x93c5fd : 0xfff3db, isNight ? 0.65 : 1.55);
  dir.position.set(160, 240, 110);
  dir.castShadow = true;
  const shadowRes = graphicsMode === 'balanced' ? 1024 : 2048;
  dir.shadow.mapSize.width = shadowRes;
  dir.shadow.mapSize.height = shadowRes;
  dir.shadow.camera.near = 20;
  dir.shadow.camera.far = 750;
  const sBound = 160;
  dir.shadow.camera.left = -sBound;
  dir.shadow.camera.right = sBound;
  dir.shadow.camera.top = sBound;
  dir.shadow.camera.bottom = -sBound;
  dir.shadow.bias = -0.0004;
  scene.add(dir);
  scene.add(dir.target);
  scene.userData.sunLight = dir;
  scene.userData.hemiLight = hemi;
  scene.userData.skyDome = skyDome;
  scene.userData.sunDisc = sunDisc;
  dayCycleAngle = isNight ? -0.35 : 0.85;

  world = new NandedWorld(scene);
  await world.load(isNight);
  if (world.roadMaterial) {
    world.roadMaterial.roughness = weatherMode === 'rain' ? 0.24 : weatherMode === 'cloudy' ? 0.65 : 0.78;
  }

  // Monsoon rain particle system
  rainSystem = null;
  if (weatherMode === 'rain') {
    const rainCount = 900;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 90;
      rainPos[i * 3 + 1] = Math.random() * 35;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainSystem = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.22, transparent: true, opacity: 0.65 })
    );
    scene.add(rainSystem);
  }
  populateSearchPlaces();
  routeTarget = null;
  routeLine = null;
  routeBeacon = null;
  document.getElementById('route-clear-btn').classList.add('hidden');
  document.getElementById('building-info-card').classList.add('hidden');

  const spawnLm = world.landmarks.find((l) => l.id === spawnId) || world.landmarks[0];
  const spawnRoad = world.snapToNearestRoad(spawnLm.x, spawnLm.z);
  player = new ScooterEntity(GAME_CONFIG.riders[selectedRiderIndex], true);
  player.setPosition(spawnRoad.x, spawnRoad.z, 0);
  cameraHeading = 0;
  cameraLookTarget.set(spawnRoad.x, 1.65, spawnRoad.z);
  camera.position.set(spawnRoad.x, 4.4, spawnRoad.z - 9.0);
  scene.add(player.group);
  if (world.trafficManager) {
    world.trafficManager.setPlayer(player);
  }

  rivals = [];
  for (let i = 0; i < rivalCount; i++) {
    const rConf = GAME_CONFIG.riders[(selectedRiderIndex + 1 + i) % GAME_CONFIG.riders.length];
    const rival = new ScooterEntity(rConf, false);
    const lm = world.landmarks[(i * 2) % world.landmarks.length];
    const rRoad = world.snapToNearestRoad(lm.x + (i - 2) * 18, lm.z + 25);
    rival.setPosition(rRoad.x, rRoad.z, Math.random() * Math.PI * 2);
    scene.add(rival.group);
    rivals.push(rival);
  }

  // Spawn Parcel & Drop-off based on selected mode or Nanded Mission (never inside Respect Zones)
  const safeLms = world.landmarks.filter((l) => l.id !== spawnLm.id && !world.isInRespectZone(l.x, l.z));
  const pool = safeLms.length >= 2 ? safeLms : world.landmarks.filter((l) => l.id !== spawnLm.id);

  let parcelLm = pool[Math.floor(Math.random() * pool.length)];
  let dropLm = pool.filter((l) => l.id !== parcelLm.id)[0] || world.landmarks[0];
  missionCheckpoints = [];
  missionIndex = 0;

  const findLm = (id) => world.landmarks.find((l) => l.id === id) || dropLm;
  if (gameMode === 'station_hotel') {
    parcelLm = findLm('railway_station');
    dropLm = findLm('vazirabad');
    player.setPosition(world.snapToNearestRoad(parcelLm.x, parcelLm.z).x, world.snapToNearestRoad(parcelLm.x, parcelLm.z).z, 0);
  } else if (gameMode === 'market_delivery') {
    parcelLm = findLm('old_mondha');
    dropLm = findLm('anand_nagar');
    player.setPosition(world.snapToNearestRoad(parcelLm.x, parcelLm.z).x, world.snapToNearestRoad(parcelLm.x, parcelLm.z).z, 0);
  } else if (gameMode === 'heritage_tour') {
    missionCheckpoints = ['nanded_fort', 'vazirabad', 'old_mondha', 'railway_station'].map(findLm);
    parcelLm = missionCheckpoints[0];
    dropLm = missionCheckpoints[1];
  } else if (gameMode === 'river_trial') {
    parcelLm = findLm('vazirabad');
    dropLm = findLm('degloor_naka');
    player.setPosition(world.snapToNearestRoad(parcelLm.x, parcelLm.z).x, world.snapToNearestRoad(parcelLm.x, parcelLm.z).z, 0);
    matchTimeLeft = 90;
  }

  const parcelRoad = world.snapToNearestRoad(parcelLm.x + 12, parcelLm.z + 12);
  const dropRoad = world.snapToNearestRoad(dropLm.x, dropLm.z);

  const parcelMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.2, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xffbe0b, emissive: 0xffbe0b, emissiveIntensity: 0.6 })
  );
  parcelMesh.position.set(parcelRoad.x, 1.5, parcelRoad.z);
  scene.add(parcelMesh);

  parcel = {
    x: parcelRoad.x,
    z: parcelRoad.z,
    mesh: parcelMesh,
    carrier: null,
  };

  dropoff = { x: dropRoad.x, z: dropRoad.z, name: dropLm.name };
  dropoffMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(8, 8, 2, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x06d6a0, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  dropoffMesh.position.set(dropoff.x, 1, dropoff.z);
  scene.add(dropoffMesh);

  matchTimeLeft = 180;
  elapsedMatch = 0;
  isPlaying = true;
  lastZone = '';
  audio.playEvent('intro');
  showAlert(`GO! GRAB THE CHAI PARCEL NEAR ${parcelLm.name.toUpperCase()}!`);
}

function triggerHitAction(attacker) {
  const all = [player, ...rivals];
  for (const target of all) {
    if (target === attacker || target.stunTimer > 0) continue;
    const d = Math.hypot(target.x - attacker.x, target.z - attacker.z);
    if (d < 9.5) {
      if (target.shieldTimer > 0) {
        if (attacker === player) showAlert('BLOCKED BY BUN MASKA SHIELD!');
        return;
      }
      target.stunTimer = 1.6;
      if (attacker === player) {
        audio.playEvent('hit');
        showAlert(`SMACKED ${target.config.name.toUpperCase()}!`);
      } else if (target === player) {
        audio.playEvent('fallen');
        showAlert(`KNOCKED OFF BY ${attacker.config.name.toUpperCase()}!`);
      }

      if (target.hasParcel) {
        target.hasParcel = false;
        parcel.carrier = attacker;
        attacker.hasParcel = true;
        if (attacker === player) {
          audio.playEvent('snatch');
          showAlert(`STOLE CHAI PARCEL! HEAD TO ${dropoff.name.toUpperCase()}!`);
        }
      }
      break;
    }
  }
}

function updateRivals(dt) {
  for (let i = 0; i < rivals.length; i++) {
    const r = rivals[i];
    let tx = parcel.carrier ? parcel.carrier.x : parcel.x;
    let tz = parcel.carrier ? parcel.carrier.z : parcel.z;
    if (r.hasParcel) {
      tx = dropoff.x;
      tz = dropoff.z;
    }

    const dx = tx - r.x;
    const dz = tz - r.z;
    const desired = Math.atan2(dx, dz);
    let diff = desired - r.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const absDiff = Math.abs(diff);
    // Slow down before sharp turns / U-turns, hold steady through curve, accelerate on exit
    const aiInput = {
      forward: absDiff < 1.25 || r.speed < 18,
      backward: absDiff >= 1.25 && r.speed > 20,
      steerAxis: Math.max(-1, Math.min(1, diff / 0.85)),
      drift: absDiff > 0.95 && r.speed > 22,
    };
    r.updatePhysics(dt, aiInput, world.bounds, world);

    if (parcel.carrier && parcel.carrier !== r) {
      const distToCarrier = Math.hypot(parcel.carrier.x - r.x, parcel.carrier.z - r.z);
      if (distToCarrier < 6.5 && Math.random() < dt * 1.4) {
        triggerHitAction(r);
      }
    }
  }
}

function checkParcelAndPickups(now) {
  const all = [player, ...rivals];

  if (!parcel.carrier) {
    parcel.mesh.visible = true;
    parcel.mesh.rotation.y += 0.04;
    for (const rider of all) {
      if (rider.stunTimer > 0) continue;
      if (Math.hypot(rider.x - parcel.x, rider.z - parcel.z) < 6.5) {
        parcel.carrier = rider;
        rider.hasParcel = true;
        parcel.mesh.visible = false;
        if (rider === player) {
          audio.playEvent('carry');
          showAlert(`GOT THE CHAI! DELIVER TO ${dropoff.name.toUpperCase()}!`);
        } else {
          showAlert(`${rider.config.name.toUpperCase()} GRABBED THE CHAI!`);
        }
        break;
      }
    }
  } else {
    parcel.x = parcel.carrier.x;
    parcel.z = parcel.carrier.z;

    if (gameMode === 'race' || gameMode === 'station_hotel' || gameMode === 'market_delivery' || gameMode === 'river_trial') {
      const dDrop = Math.hypot(parcel.carrier.x - dropoff.x, parcel.carrier.z - dropoff.z);
      if (dDrop < 11) {
        endMatch(parcel.carrier === player, `${parcel.carrier.config.name} completed the ride to ${dropoff.name}!`);
        return;
      }
    } else if (gameMode === 'heritage_tour' && parcel.carrier === player) {
      const dDrop = Math.hypot(player.x - dropoff.x, player.z - dropoff.z);
      if (dDrop < 13) {
        missionIndex++;
        if (missionIndex + 1 >= missionCheckpoints.length) {
          endMatch(true, 'Completed the Nanded Heritage Tour!');
          return;
        }
        const nextLm = missionCheckpoints[missionIndex + 1];
        const nextRoad = world.snapToNearestRoad(nextLm.x, nextLm.z);
        dropoff.x = nextRoad.x;
        dropoff.z = nextRoad.z;
        dropoff.name = nextLm.name;
        dropoffMesh.position.set(dropoff.x, 1, dropoff.z);
        showAlert(`CHECKPOINT! NEXT STOP: ${nextLm.name.toUpperCase()}`);
      }
    }
  }

  // Pickups
  for (const p of world.pickups) {
    if (!p.mesh.visible) continue;
    if (Math.hypot(player.x - p.x, player.z - p.z) < 5.5) {
      p.mesh.visible = false;
      p.respawnAt = now + 15000;
      if (p.id === 'chai') {
        player.boostTimer = 4.0;
        audio.playEvent('boost');
        showAlert('GARAM CHAI BOOST!');
      } else if (p.id === 'maska') {
        player.shieldTimer = 6.0;
        showAlert('BUN MASKA SHIELD ACTIVE!');
      } else {
        player.heldItem = p.label;
        powerupPill.textContent = `ITEM: ${p.label} (SPACE)`;
        powerupPill.classList.remove('hidden');
      }
    }
  }

  // Traffic vehicle collisions (suppressed inside Respect Zones so no crashes near shrines/statues)
  const playerInRespect = world.isInRespectZone(player.x, player.z);
  if (!playerInRespect && player.stunTimer <= 0 && player.shieldTimer <= 0) {
    for (const v of world.traffic) {
      const d = Math.hypot(player.x - v.x, player.z - v.z);
      if (d < v.radius + 1.1) {
        player.stunTimer = 0.85;
        player.speed = -10;
        audio.playEvent('fallen');
        showAlert(`WATCH OUT! HIT ${v.kind.toUpperCase()}!`);
        break;
      }
    }
  }

  // Red traffic signal warning
  for (const sig of world.trafficSignals) {
    if (sig.state === 'red') {
      const dSig = Math.hypot(player.x - sig.x, player.z - sig.z);
      if (dSig < 26 && Math.abs(player.speed) > 12) {
        showAlert('RED SIGNAL AHEAD! SLOW DOWN!', 900);
        break;
      }
    }
  }

  // Speed-breaker suspension bump
  if (Math.abs(player.speed) > 6 && now - (player._lastBump || 0) > 600) {
    for (const sb of world.speedBreakers) {
      if (Math.hypot(player.x - sb.x, player.z - sb.z) < sb.radius * 0.85) {
        player.bumpSuspension(-1.15);
        player._lastBump = now;
        break;
      }
    }
  }
}

function set360View(active) {
  is360View = active;
  const btn = document.getElementById('btn-view-360');
  const label = document.getElementById('view-360-label');
  if (btn) {
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.title = active
      ? 'Exit 360° Bike View (O) — Return to riding camera'
      : 'Toggle 360° Bike View (O) — Drag/Swipe to orbit';
  }
  if (label) label.textContent = active ? 'Exit 360°' : '360°';

  if (active && player) {
    // Initialize orbit angle seamlessly from current camera behind bike
    orbitYaw = cameraHeading + Math.PI;
    orbitPitch = 0.28;
    showAlert('360° BIKE VIEW · DRAG / SWIPE OR J/L/I/K TO LOOK', 2000);
  }
  if (!active) {
    orbitPointerId = null;
  }
}

document.getElementById('btn-view-360').addEventListener('click', () => {
  if (!isPlaying) return;
  set360View(!is360View);
});

function endMatch(playerWon, reason) {
  isPlaying = false;
  set360View(false);
  audio.updateEngine(0, false);
  audio.updateAmbience(false, false);
  audio.playEvent(playerWon ? 'won' : 'lost');
  gameoverTitle.textContent = playerWon ? 'CHAI DELIVERED — YOU WON!' : 'MATCH OVER!';
  gameoverDesc.textContent = reason;
  gameoverModal.classList.remove('hidden');
}

function updateCamera(dt) {
  if (is360View) {
    // Keyboard / controller orbit support (J/L yaw, I/K pitch) without affecting WASD driving
    const yawRate = 1.9;
    const pitchRate = 1.25;
    if (keys.has('KeyJ')) orbitYaw += yawRate * dt;
    if (keys.has('KeyL')) orbitYaw -= yawRate * dt;
    if (keys.has('KeyI')) orbitPitch = Math.min(ORBIT_MAX_PITCH, orbitPitch + pitchRate * dt);
    if (keys.has('KeyK')) orbitPitch = Math.max(ORBIT_MIN_PITCH, orbitPitch - pitchRate * dt);

    const targetFov = 58;
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-8 * dt));
    camera.updateProjectionMatrix();

    const orbitDist = 6.2 * cameraZoom;
    const horiz = Math.cos(orbitPitch) * orbitDist;
    const vert = 1.15 + Math.sin(orbitPitch) * orbitDist;
    const cx = player.x + Math.sin(orbitYaw) * horiz;
    const cz = player.z + Math.cos(orbitYaw) * horiz;

    const posAlpha = 1 - Math.exp(-16 * dt);
    camera.position.x += (cx - camera.position.x) * posAlpha;
    camera.position.y += (vert - camera.position.y) * posAlpha;
    camera.position.z += (cz - camera.position.z) * posAlpha;

    const lookAlpha = 1 - Math.exp(-18 * dt);
    cameraLookTarget.x += (player.x - cameraLookTarget.x) * lookAlpha;
    cameraLookTarget.y += (1.15 - cameraLookTarget.y) * lookAlpha;
    cameraLookTarget.z += (player.z - cameraLookTarget.z) * lookAlpha;
    camera.lookAt(cameraLookTarget);
    return;
  }

  const speedRatio = Math.min(1.2, Math.abs(player.speed) / player.maxSpeed);
  const targetFov = 62 + speedRatio * 13;
  camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-6.5 * dt));
  camera.updateProjectionMatrix();

  // Smoothly ease camera heading behind the bike so corners & U-turns feel fluid with zero jerks
  let hDiff = player.heading - cameraHeading;
  while (hDiff > Math.PI) hDiff -= Math.PI * 2;
  while (hDiff < -Math.PI) hDiff += Math.PI * 2;
  cameraHeading += hDiff * (1 - Math.exp(-7.5 * dt));

  const dist = (cameraMode === 0 ? 8.8 + speedRatio * 1.6 : -9.5) * cameraZoom;
  const height = (cameraMode === 0 ? 4.2 + speedRatio * 0.4 : 4.8) * cameraZoom;
  const cx = player.x - Math.sin(cameraHeading) * dist;
  const cz = player.z - Math.cos(cameraHeading) * dist;
  const posAlpha = 1 - Math.exp(-10 * dt);
  camera.position.x += (cx - camera.position.x) * posAlpha;
  camera.position.y += (height - camera.position.y) * posAlpha;
  camera.position.z += (cz - camera.position.z) * posAlpha;

  const lookAhead = cameraMode === 0 ? 5.5 + speedRatio * 4.5 : 0;
  const lx = player.x + Math.sin(player.heading) * lookAhead;
  const lz = player.z + Math.cos(player.heading) * lookAhead;
  const lookAlpha = 1 - Math.exp(-12 * dt);
  cameraLookTarget.x += (lx - cameraLookTarget.x) * lookAlpha;
  cameraLookTarget.y += (1.65 - cameraLookTarget.y) * lookAlpha;
  cameraLookTarget.z += (lz - cameraLookTarget.z) * lookAlpha;
  camera.lookAt(cameraLookTarget);
}

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!isPlaying || !player || !world) {
    renderer.render(scene, camera);
    return;
  }

  elapsedMatch += dt;
  const respectZone = world.isInRespectZone(player.x, player.z);
  const input = {
    forward: keys.has('KeyW') || keys.has('ArrowUp') || touchInput.forward,
    backward: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft') || touchInput.left,
    right: keys.has('KeyD') || keys.has('ArrowRight') || touchInput.right,
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    steerSensitivity,
    wetGrip: weatherMode === 'rain' ? 0.88 : 1.0,
    inRespectZone: Boolean(respectZone),
  };

  // Fixed-step sub-stepping for consistent bike & rival physics across all frame rates
  const subSteps = dt > 0.02 ? 2 : 1;
  const subDt = dt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    player.updatePhysics(subDt, input, world.bounds, world);
    updateRivals(subDt);
  }
  audio.updateEngine(respectZone ? 0.15 : Math.abs(player.speed) / player.maxSpeed, isPlaying);
  audio.updateAmbience(weatherMode === 'rain', isPlaying && !respectZone);

  if (rainSystem) {
    rainSystem.position.set(player.x, 0, player.z);
    const pos = rainSystem.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - 34 * dt;
      if (y < 0) y = 35;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }
  world.update(dt, now);
  checkParcelAndPickups(now);

  if (gameMode === 'deathmatch' || gameMode === 'river_trial') {
    matchTimeLeft -= dt;
    if (gameMode === 'deathmatch' && parcel.carrier) parcel.carrier.holdTime += dt;
    if (matchTimeLeft <= 0) {
      if (gameMode === 'river_trial') {
        endMatch(false, 'Time up on the Godavari Bridge Time Trial!');
      } else {
        const all = [player, ...rivals].sort((a, b) => b.holdTime - a.holdTime);
        endMatch(all[0] === player, `${all[0].config.name} held the Chai for ${Math.round(all[0].holdTime)}s!`);
      }
    }
  }

  // HUD Updates
  const zone = world.getNearestZone(player.x, player.z);
  const zoneText = respectZone ? `CALM ZONE · ${respectZone.name.toUpperCase()}` : `NANDED · ${zone}`;
  if (zoneText !== lastZone) {
    lastZone = zoneText;
    zoneBadge.textContent = zoneText;
  }
  speedBadge.textContent = `${Math.round(Math.abs(player.speed) * 2.2)} km/h`;
  const dParcel = Math.round(Math.hypot(player.x - parcel.x, player.z - parcel.z));
  const dDrop = Math.round(Math.hypot(player.x - dropoff.x, player.z - dropoff.z));
  parcelDistEl.textContent = player.hasParcel ? 'CARRYING!' : `${dParcel} m`;
  dropoffDistEl.textContent = `${dDrop} m (${dropoff.name})`;

  const tSec = Math.max(0, Math.floor(gameMode === 'deathmatch' ? matchTimeLeft : elapsedMatch));
  const mm = String(Math.floor(tSec / 60)).padStart(2, '0');
  const ss = String(tSec % 60).padStart(2, '0');
  matchTimerEl.textContent = `${mm}:${ss}`;
  playerScoreEl.textContent = gameMode === 'deathmatch' ? `${Math.round(player.holdTime)}s` : (player.hasParcel ? 'CARRYING' : 'RACING');
  objTitle.textContent = player.hasParcel ? `DELIVER TO ${dropoff.name.toUpperCase()}` : 'GRAB THE CHAI PARCEL';

  if (player.shieldTimer <= 0 && !player.heldItem) {
    powerupPill.classList.add('hidden');
  }

  updateCamera(dt);

  // Gradual natural Day/Night cycle
  dayCycleAngle += dt * 0.008;
  const sunElev = Math.sin(dayCycleAngle);
  const dayFactor = Math.max(0.15, Math.min(1, (sunElev + 0.3) * 0.85));
  if (scene.userData.sunLight) {
    const sun = scene.userData.sunLight;
    const sunY = Math.max(55, 80 + sunElev * 190);
    sun.position.set(player.x + Math.cos(dayCycleAngle) * 180, sunY, player.z + 110);
    sun.intensity = 0.4 + dayFactor * 0.95;
    sun.target.position.set(player.x, 0, player.z);
    sun.target.updateMatrixWorld();
  }
  if (scene.userData.hemiLight) {
    scene.userData.hemiLight.intensity = 0.45 + dayFactor * 0.55;
  }
  if (scene.userData.skyDome) {
    scene.userData.skyDome.position.set(player.x, 0, player.z);
  }
  if (scene.userData.sunDisc) {
    scene.userData.sunDisc.position.set(
      player.x + Math.cos(dayCycleAngle) * 750,
      Math.max(120, 220 + sunElev * 650),
      player.z - 900
    );
  }
  if (routeLine && routeTarget) {
    const pos = routeLine.geometry.attributes.position;
    pos.setXYZ(0, player.x, 0.55, player.z);
    pos.setXYZ(1, routeTarget.x, 0.55, routeTarget.z);
    pos.needsUpdate = true;
    if (routeBeacon) routeBeacon.rotation.z += dt * 1.8;
  }

  minimap.render(player, rivals, world, parcel, dropoff, routeTarget);
  renderer.render(scene, camera);
}

function populateSearchPlaces() {
  const list = document.getElementById('nanded-places-list');
  if (!list || !world) return;
  list.innerHTML = '';
  const seen = new Set();
  for (const lm of world.landmarks) {
    if (seen.has(lm.name)) continue;
    seen.add(lm.name);
    const opt = document.createElement('option');
    opt.value = lm.name;
    list.appendChild(opt);
  }
  for (const r of world.roads) {
    if (!r.name || seen.has(r.name)) continue;
    seen.add(r.name);
    const opt = document.createElement('option');
    opt.value = r.name;
    list.appendChild(opt);
    if (seen.size >= 45) break;
  }
}

function clearRoute() {
  routeTarget = null;
  if (routeLine) { scene.remove(routeLine); routeLine = null; }
  if (routeBeacon) { scene.remove(routeBeacon); routeBeacon = null; }
  document.getElementById('route-clear-btn').classList.add('hidden');
}

function setRouteFromQuery(query) {
  if (!world || !query) return;
  const q = query.trim().toLowerCase();
  if (!q) return;

  let found = null;
  const lm = world.landmarks.find((l) => l.name.toLowerCase().includes(q));
  if (lm) {
    const snapped = world.snapToNearestRoad(lm.x, lm.z);
    found = { x: snapped.x, z: snapped.z, name: lm.name };
  } else {
    const road = world.roads.find((r) => r.name && r.name.toLowerCase().includes(q) && r.points?.length);
    if (road) {
      const mid = road.points[Math.floor(road.points.length / 2)];
      found = { x: mid[0], z: mid[1], name: road.name };
    }
  }

  if (!found) {
    showAlert(`NO PLACE FOUND FOR "${query.toUpperCase()}"`);
    return;
  }

  clearRoute();
  routeTarget = found;
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(player.x, 0.55, player.z),
    new THREE.Vector3(found.x, 0.55, found.z),
  ]);
  routeLine = new THREE.Line(
    lineGeo,
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
  );
  scene.add(routeLine);

  routeBeacon = new THREE.Mesh(
    new THREE.RingGeometry(4.5, 6.2, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  routeBeacon.rotation.x = -Math.PI / 2;
  routeBeacon.position.set(found.x, 0.25, found.z);
  scene.add(routeBeacon);

  document.getElementById('route-clear-btn').classList.remove('hidden');
  showAlert(`ROUTE SET TO ${found.name.toUpperCase()}`);
}

document.getElementById('route-go-btn').addEventListener('click', () => {
  setRouteFromQuery(document.getElementById('route-search-input').value);
});
document.getElementById('route-search-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    setRouteFromQuery(e.target.value);
    e.target.blur();
  }
});
document.getElementById('route-clear-btn').addEventListener('click', clearRoute);
document.getElementById('binfo-close').addEventListener('click', () => {
  document.getElementById('building-info-card').classList.add('hidden');
});

// 360° Orbit Drag / Swipe on canvas (never blocks HUD or touch driving buttons)
canvas.addEventListener('pointerdown', (e) => {
  if (!isPlaying || !is360View) return;
  orbitPointerId = e.pointerId;
  orbitLastX = e.clientX;
  orbitLastY = e.clientY;
  orbitDragDist = 0;
});
window.addEventListener('pointermove', (e) => {
  if (!isPlaying || !is360View || e.pointerId !== orbitPointerId) return;
  const dx = e.clientX - orbitLastX;
  const dy = e.clientY - orbitLastY;
  orbitLastX = e.clientX;
  orbitLastY = e.clientY;
  orbitDragDist += Math.hypot(dx, dy);
  orbitYaw -= dx * 0.0085;
  orbitPitch = Math.max(ORBIT_MIN_PITCH, Math.min(ORBIT_MAX_PITCH, orbitPitch + dy * 0.0065));
});
window.addEventListener('pointerup', (e) => {
  if (e.pointerId === orbitPointerId) orbitPointerId = null;
});
window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === orbitPointerId) orbitPointerId = null;
});

// Clickable buildings -> raycast & show building info
canvas.addEventListener('click', (e) => {
  if (!isPlaying || !world || !world.buildingPickables?.length) return;
  if (is360View && orbitDragDist > 6) return;
  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  const meshes = world.buildingPickables.map((b) => b.mesh);
  const hits = raycaster.intersectObjects(meshes, false);
  if (!hits.length) return;

  const hit = hits[0];
  const groupInfo = world.buildingPickables.find((b) => b.mesh === hit.object);
  if (!groupInfo || hit.instanceId == null) return;

  const bData = groupInfo.list[hit.instanceId];
  if (!bData) return;
  const [cx, cz, w, d, h] = bData;
  const floors = Math.max(1, Math.round(h / 3.3));
  const zone = world.getNearestZone(cx, cz);
  const dist = Math.round(Math.hypot(cx - player.x, cz - player.z));
  const label = groupInfo.labels[hit.instanceId % groupInfo.labels.length];

  document.getElementById('binfo-title').textContent = label;
  document.getElementById('binfo-body').innerHTML = `
    <div><b>District:</b> ${zone}</div>
    <div><b>Material:</b> ${groupInfo.style.toUpperCase()}</div>
    <div><b>Height:</b> ${floors} Floors (${Math.round(h)} m)</div>
    <div><b>Footprint:</b> ${Math.round(w)}m × ${Math.round(d)}m</div>
    <div><b>Distance:</b> ${dist} m away</div>
  `;
  document.getElementById('building-info-card').classList.remove('hidden');
});

// Event Listeners
window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  keys.add(e.code);
  if (!isPlaying) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (world.isInRespectZone(player.x, player.z)) {
      showAlert('CALM ZONE · NO HITS OR STUNTS HERE', 1200);
      return;
    }
    triggerHitAction(player);
    if (player.heldItem) {
      player.heldItem = null;
      powerupPill.classList.add('hidden');
    }
  } else if (e.code === 'KeyC') {
    if (is360View) set360View(false);
    else cameraMode = (cameraMode + 1) % 2;
  } else if (e.code === 'KeyO') {
    set360View(!is360View);
  } else if (e.code === 'KeyV') {
    cameraZoom = cameraZoom === 1 ? 1.45 : cameraZoom === 1.45 ? 0.75 : 1;
  } else if (e.code === 'KeyM') {
    const muted = audio.toggleMute();
    showAlert(muted ? 'AUDIO MUTED' : 'AUDIO ON');
  } else if (e.code === 'KeyH') {
    audio.playHorn();
  } else if (e.code === 'KeyR') {
    const snapped = world.snapToNearestRoad(player.x, player.z);
    player.setPosition(snapped.roadX ?? snapped.x, snapped.roadZ ?? snapped.z, player.heading);
    player.speed = 0;
    player.stunTimer = 0;
    showAlert('RECOVERED TO ROAD');
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    if (e.code === 'Escape' && is360View) {
      set360View(false);
      return;
    }
    isPlaying = false;
    set360View(false);
    audio.updateEngine(0, false);
    audio.updateAmbience(false, false);
    hud.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

// Touch Controls
const bindTouch = (id, prop) => {
  const el = document.getElementById(id);
  el.addEventListener('touchstart', (e) => { e.preventDefault(); touchInput[prop] = true; });
  el.addEventListener('touchend', (e) => { e.preventDefault(); touchInput[prop] = false; });
};
bindTouch('btn-left', 'left');
bindTouch('btn-right', 'right');
bindTouch('btn-gas', 'forward');
document.getElementById('btn-action').addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (isPlaying && player) triggerHitAction(player);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

document.getElementById('start-btn').addEventListener('click', startMatch);
document.getElementById('play-again-btn').addEventListener('click', startMatch);
document.getElementById('back-menu-btn').addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  hud.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
});

renderRiderCards();
requestAnimationFrame(animate);
