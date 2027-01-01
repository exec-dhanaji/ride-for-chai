import * as THREE from 'three';
import { GAME_CONFIG } from './config/gameConfig.js';
import { VEHICLES, getVehicleById } from './config/vehiclesConfig.js';
import { AudioManager } from './game/AudioManager.js';
import { NandedWorld } from './game/NandedWorld.js';
import { ScooterEntity } from './game/ScooterEntity.js';
import { Minimap } from './game/Minimap.js';
import { FullMapModal } from './game/FullMapModal.js';
import { MultiplayerClient } from './game/MultiplayerClient.js';
import { disposeObject3D } from './game/VehicleModels.js';
import { VisualAtmosphere } from './game/VisualAtmosphere.js';
import { PuddleAndParticles } from './game/PuddleAndParticles.js';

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
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 3200);
const atmosphere = new VisualAtmosphere(renderer, scene, camera);
let puddleParticles = null;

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
let selectedVehicleId = (() => {
  try {
    return getVehicleById(localStorage.getItem('mh26_selected_vehicle')).id;
  } catch {
    return 'motorcycle';
  }
})();
let previewVehicleId = selectedVehicleId;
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
let isPhotoMode = false;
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
let routePath = null;
let routeLine = null;
let routeBeacon = null;
let missionRoutePath = null;
let missionRouteLine = null;
let missionRouteTimer = 0;
let missionRouteTargetKey = '';
let fullMapModal = null;
let dayCycleAngle = 0.85;
const remotePlayers = new Map();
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
      // Unlock WebAudio & BGM on any user interaction (fixes browser autoplay blocks on live HTTPS)
const unlockAudioOnce = () => {
  if (isPlaying) audio.unlock();
  else audio.ensureContext();
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
window.addEventListener('keydown', unlockAudioOnce, { passive: true });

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
  // Unlock WebAudio & BGM on any user interaction (fixes browser autoplay blocks on live HTTPS)
const unlockAudioOnce = () => {
  if (isPlaying) audio.unlock();
  else audio.ensureContext();
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
window.addEventListener('keydown', unlockAudioOnce, { passive: true });

renderRiderCards();
});

document.getElementById('open-audio-btn').addEventListener('click', () => {
  renderAudioMixer();
  audioModal.classList.remove('hidden');
});
document.getElementById('close-audio-btn').addEventListener('click', () => {
  audioModal.classList.add('hidden');
});

async function startMatch(networkOpts = null) {
  if (mp.isInRoom && !networkOpts && !mp.isHost) {
    setMpStatus('Waiting for the room host to start the ride...');
    return;
  }
  audio.bgmEnabled = document.getElementById('music-select')?.value !== 'off';
  audio.unlock();
  menuOverlay.classList.add('hidden');
  gameoverModal.classList.add('hidden');
  const loadingOverlay = document.getElementById('loading-overlay');
  loadingOverlay?.classList.remove('hidden');
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  try {
    hud.classList.remove('hidden');
    if (networkOpts?.settings) {
      if (networkOpts.settings.mode) document.getElementById('mode-select').value = networkOpts.settings.mode;
      if (networkOpts.settings.spawnId) document.getElementById('spawn-select').value = networkOpts.settings.spawnId;
      if (networkOpts.settings.timeOfDay) document.getElementById('time-select').value = networkOpts.settings.timeOfDay;
      if (networkOpts.settings.weather) document.getElementById('weather-select').value = networkOpts.settings.weather;
    }

  // Clear previous scene & dispose previous atmosphere/particle pools
  if (puddleParticles) {
    puddleParticles.dispose();
    puddleParticles = null;
  }
  atmosphere.dispose();
  while (scene.children.length > 0) {
    scene.remove(scene.children[0]);
  }

  const timeMode = document.getElementById('time-select').value || 'day';
  const isNight = timeMode === 'night';
  weatherMode = document.getElementById('weather-select')?.value || 'clear';
  const graphicsMode = document.getElementById('graphics-select')?.value || 'high';
  steerSensitivity = Number(document.getElementById('sensitivity-select')?.value) || 1.0;
  gameMode = document.getElementById('mode-select').value;
  const spawnId = document.getElementById('spawn-select').value;
  const rivalCount = Number(document.getElementById('rivals-select').value) || 5;

  const atmoInfo = atmosphere.setup(timeMode, weatherMode, graphicsMode);
  dayCycleAngle = atmoInfo.dayAngle;

  world = new NandedWorld(scene);
  await world.load(isNight);
  world.setWeather(weatherMode);
  fullMapModal = new FullMapModal(world, applyRouteTarget, clearRoute);
  routePath = null;

  puddleParticles = new PuddleAndParticles(scene, world, atmoInfo.preset);
  puddleParticles.init(weatherMode, isNight);
  rainSystem = null;
  populateSearchPlaces();
  routeTarget = null;
  routeLine = null;
  routeBeacon = null;
  document.getElementById('route-clear-btn').classList.add('hidden');
  document.getElementById('building-info-card').classList.add('hidden');

  const spawnLm = world.landmarks.find((l) => l.id === spawnId) || world.landmarks[0];
  const spawnRoad = world.snapToNearestRoad(spawnLm.x, spawnLm.z);
  const chosenVehicle = getVehicleById(selectedVehicleId);
  player = new ScooterEntity(GAME_CONFIG.riders[selectedRiderIndex], true, chosenVehicle);
  const vBadge = document.getElementById('vehicle-hud-badge');
  if (vBadge) vBadge.textContent = `${chosenVehicle.icon} ${chosenVehicle.name}`;
  player.setPosition(spawnRoad.x, spawnRoad.z, 0);
  cameraHeading = 0;
  cameraLookTarget.set(spawnRoad.x, 1.65, spawnRoad.z);
  camera.position.set(spawnRoad.x, 4.4, spawnRoad.z - 9.0);
  atmosphere.attachPlayerHeadlight(player.group);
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

  const isClearRoadSpot = (x, z) => {
    const obsList = world.getNearbyObstacles(x, z);
    for (const obs of obsList) {
      const r = obs.radius || Math.max(obs.halfW || 2, obs.halfD || 2);
      if (Math.hypot(x - obs.x, z - obs.z) < r + 2.6) return false;
    }
    return true;
  };

  const pickReachableSpot = (lm, offsetX = 0, offsetZ = 0, fromX = player.x, fromZ = player.z) => {
    const offsets = [
      [offsetX, offsetZ],
      [0, 0],
      [14, 0],
      [-14, 0],
      [0, 14],
      [0, -14],
    ];
    let best = world.snapToNearestRoad(lm.x + offsetX, lm.z + offsetZ);
    for (const [ox, oz] of offsets) {
      const cand = world.snapToNearestRoad(lm.x + ox, lm.z + oz);
      if (!isClearRoadSpot(cand.x, cand.z)) continue;
      if (fullMapModal) {
        const path = fullMapModal.computeRoadPath(fromX, fromZ, cand.x, cand.z);
        if (path && path.length >= 2) return cand;
      } else {
        return cand;
      }
      best = cand;
    }
    return best;
  };

  // Ensure random mode picks reachable & distinct pickup/drop-off landmarks
  if (networkOpts?.parcelLmId && networkOpts?.dropLmId) {
    parcelLm = findLm(networkOpts.parcelLmId);
    dropLm = findLm(networkOpts.dropLmId);
  } else if (gameMode === 'race' || gameMode === 'deathmatch') {
    const reachablePool = pool.filter((lm) => {
      const spot = world.snapToNearestRoad(lm.x, lm.z);
      return !fullMapModal || fullMapModal.computeRoadPath(player.x, player.z, spot.x, spot.z).length >= 2;
    });
    const activePool = reachablePool.length >= 2 ? reachablePool : pool;
    parcelLm = activePool[Math.floor(Math.random() * activePool.length)];
    const dropCandidates = activePool.filter((l) => l.id !== parcelLm.id);
    dropLm = dropCandidates[Math.floor(Math.random() * dropCandidates.length)] || world.landmarks[0];
  }

  if (mp.isInRoom && mp.isHost && !networkOpts) {
    mp.startGame(
      {
        mode: gameMode,
        spawnId,
        timeOfDay: isNight ? 'night' : 'day',
        weather: weatherMode,
      },
      parcelLm.id,
      dropLm.id
    );
  }

  // Spawn remote friends currently in room
  remotePlayers.clear();
  if (mp.isInRoom) {
    for (const p of mp.players) {
      if (p.id === mp.playerId) continue;
      spawnRemoteFriend(p);
    }
    const pill = document.getElementById('mp-hud-pill');
    if (pill) {
      pill.textContent = `ROOM: ${mp.roomCode} · ${mp.players.length} RIDERS`;
      pill.classList.remove('hidden');
    }
  } else {
    document.getElementById('mp-hud-pill')?.classList.add('hidden');
  }

  const parcelRoad = pickReachableSpot(parcelLm, 12, 12, player.x, player.z);
  const dropRoad = pickReachableSpot(dropLm, 0, 0, parcelRoad.x, parcelRoad.z);

  const parcelMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.2, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xffbe0b, emissive: 0xffbe0b, emissiveIntensity: 0.6 })
  );
  parcelMesh.position.set(parcelRoad.x, 1.5, parcelRoad.z);
  scene.add(parcelMesh);

  parcel = {
    x: parcelRoad.x,
    z: parcelRoad.z,
    name: parcelLm.name,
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

  clearMissionRoute();
  if (gameMode === 'free_ride') {
    parcelMesh.visible = false;
    dropoffMesh.visible = false;
  } else {
    updateMissionRoute(true);
  }

  matchTimeLeft = gameMode === 'river_trial' ? 90 : 180;
  elapsedMatch = 0;
  isPlaying = true;
  lastZone = '';
  audio.bgmEnabled = document.getElementById('music-select')?.value !== 'off';
  syncMusicUI(audio.bgmEnabled, false);
  audio.playEvent('intro');
  audio.startMusic();
  if (gameMode === 'free_ride') {
    showAlert('FREE RIDE · EXPLORE NANDED CITY (NO TIMER)', 2600);
  } else {
    showAlert(`PICK UP AT ${parcelLm.name.toUpperCase()} · DELIVER TO ${dropLm.name.toUpperCase()}`);
  }
  } finally {
    document.getElementById('loading-overlay')?.classList.add('hidden');
  }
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

  // Also allow hitting online friends in multiplayer
  if (attacker === player && mp.isInRoom) {
    for (const [peerId, rp] of remotePlayers.entries()) {
      const d = Math.hypot(rp.entity.x - attacker.x, rp.entity.z - attacker.z);
      if (d < 9.5) {
        const nx = (rp.entity.x - attacker.x) / (d || 1);
        const nz = (rp.entity.z - attacker.z) / (d || 1);
        audio.playEvent('hit');
        mp.sendHitPlayer(peerId, document.getElementById('mp-name')?.value || 'Friend', nx, nz);
        if (rp.hasParcel) {
          rp.hasParcel = false;
          rp.entity.hasParcel = false;
          parcel.carrier = player;
          player.hasParcel = true;
          updateMissionRoute(true);
          mp.sendParcelEvent('steal', { carrierId: mp.playerId });
          audio.playEvent('snatch');
          showAlert(`STOLE CHAI FROM ${rp.name.toUpperCase()}!`);
        } else {
          showAlert(`SMACKED ${rp.name.toUpperCase()}!`);
        }
        break;
      }
    }
  }
}

let routeWorker = null;
function ensureRouteWorker() {
  if (!world?.roadGraph || !world?.roadNodeCoords || typeof Worker === 'undefined') return null;
  if (!routeWorker) {
    routeWorker = new Worker(new URL('./game/routeWorker.js', import.meta.url), { type: 'module' });
    const coords = [...world.roadNodeCoords.entries()];
    const graph = [];
    for (const [k, edges] of world.roadGraph.entries()) {
      graph.push([k, edges.map((e) => [e.to, e.seg.len])]);
    }
    routeWorker.postMessage({ type: 'init', coords, graph });
    routeWorker.onmessage = (ev) => {
      const { id, path } = ev.data || {};
      const rival = rivals[id];
      if (rival && path && path.length >= 2) {
        rival._navPath = path;
        rival._navIdx = 1;
      }
      if (rival) rival._pathPending = false;
    };
  }
  return routeWorker;
}

let nextGlobalRivalPathAt = 0;
function updateRivals(dt) {
  const now = performance.now();
  const worker = ensureRouteWorker();
  for (let i = 0; i < rivals.length; i++) {
    const r = rivals[i];
    let goalX = parcel.carrier ? parcel.carrier.x : parcel.x;
    let goalZ = parcel.carrier ? parcel.carrier.z : parcel.z;
    if (gameMode === 'free_ride' && world?.landmarks?.length) {
      const cruiseLm = world.landmarks[(i * 7 + Math.floor(now / 25000)) % world.landmarks.length];
      goalX = cruiseLm.x;
      goalZ = cruiseLm.z;
    } else if (r.hasParcel) {
      goalX = dropoff.x;
      goalZ = dropoff.z;
    }

    // Off-thread staggered road-graph A* across rivals (never stalls main render thread)
    const needsPath = !r._navPath?.length || (r._navIdx || 1) >= r._navPath.length - 1 || now > (r._nextPathAt || 0);
    if (world && needsPath && !r._pathPending && now > nextGlobalRivalPathAt) {
      nextGlobalRivalPathAt = now + 700;
      r._nextPathAt = now + 5000 + i * 450;
      if (worker) {
        const sSnap = world.snapToNearestRoad(r.x, r.z);
        const eSnap = world.snapToNearestRoad(goalX, goalZ);
        if (sSnap.seg && eSnap.seg) {
          const startSeeds = [];
          const sOw = sSnap.seg.oneway;
          if (sOw === 'yes' || sOw === '1' || sOw === 'true') { if (sSnap.seg.nodeKeyB) startSeeds.push(sSnap.seg.nodeKeyB); }
          else if (sOw === '-1') { if (sSnap.seg.nodeKeyA) startSeeds.push(sSnap.seg.nodeKeyA); }
          else { if (sSnap.seg.nodeKeyA) startSeeds.push(sSnap.seg.nodeKeyA); if (sSnap.seg.nodeKeyB) startSeeds.push(sSnap.seg.nodeKeyB); }

          const goalKeys = [];
          const eOw = eSnap.seg.oneway;
          if (eOw === 'yes' || eOw === '1' || eOw === 'true') { if (eSnap.seg.nodeKeyA) goalKeys.push(eSnap.seg.nodeKeyA); }
          else if (eOw === '-1') { if (eSnap.seg.nodeKeyB) goalKeys.push(eSnap.seg.nodeKeyB); }
          else { if (eSnap.seg.nodeKeyA) goalKeys.push(eSnap.seg.nodeKeyA); if (eSnap.seg.nodeKeyB) goalKeys.push(eSnap.seg.nodeKeyB); }

          if (startSeeds.length && goalKeys.length) {
            r._pathPending = true;
            worker.postMessage({
              type: 'route',
              id: i,
              sx: r.x, sz: r.z, tx: goalX, tz: goalZ,
              startSeeds, goalKeys,
              startSnapPt: [sSnap.x, sSnap.z],
              endSnapPt: [eSnap.x, eSnap.z],
            });
          }
        }
      } else if (fullMapModal) {
        r._navPath = fullMapModal.computeRoadPath(r.x, r.z, goalX, goalZ);
        r._navIdx = 1;
      }
    }

    let tx = goalX;
    let tz = goalZ;
    if (r._navPath && r._navPath.length > 1) {
      while ((r._navIdx || 1) < r._navPath.length - 1) {
        const wp = r._navPath[r._navIdx || 1];
        if (Math.hypot(wp[0] - r.x, wp[1] - r.z) < 18) {
          r._navIdx = (r._navIdx || 1) + 1;
        } else {
          break;
        }
      }
      const wp = r._navPath[Math.min(r._navIdx || 1, r._navPath.length - 1)];
      tx = wp[0];
      tz = wp[1];
    }

    const dx = tx - r.x;
    const dz = tz - r.z;
    const desired = Math.atan2(dx, dz);
    let diff = desired - r.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const absDiff = Math.abs(diff);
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

  if (gameMode === 'free_ride') {
    parcel.mesh.visible = false;
    dropoffMesh.visible = false;
    // Still allow roadside chai/powerup pickups in Free Ride
    for (const p of world.pickups) {
      if (!p.mesh.visible) continue;
      if (Math.hypot(player.x - p.x, player.z - p.z) < 5.5) {
        p.mesh.visible = false;
        p.respawnAt = now + 10000;
        if (p.type === 'chai') {
          player.boostTimer = 4.0;
          audio.playEvent('boost');
          showAlert('GARAM CHAI BOOST!');
        }
      }
    }
    return;
  }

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
          updateMissionRoute(true);
          mp.sendParcelEvent('pickup', { carrierId: mp.playerId });
          showAlert(`PARCEL COLLECTED! DELIVER TO ${dropoff.name.toUpperCase()}!`);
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
        clearMissionRoute();
        if (parcel.carrier === player) {
          const winMsg = `${document.getElementById('mp-name')?.value || player.config.name} completed the ride to ${dropoff.name}!`;
          mp.sendParcelEvent('win', { carrierId: mp.playerId, reason: winMsg });
          showAlert(`DELIVERY COMPLETE AT ${dropoff.name.toUpperCase()}!`);
          endMatch(true, winMsg);
        } else {
          endMatch(false, `${parcel.carrier.config.name} completed the ride to ${dropoff.name}!`);
        }
        return;
      }
    } else if (gameMode === 'heritage_tour' && parcel.carrier === player) {
      const dDrop = Math.hypot(player.x - dropoff.x, player.z - dropoff.z);
      if (dDrop < 13) {
        missionIndex++;
        if (missionIndex + 1 >= missionCheckpoints.length) {
          clearMissionRoute();
          endMatch(true, 'Completed the Nanded Heritage Tour!');
          return;
        }
        const nextLm = missionCheckpoints[missionIndex + 1];
        const nextRoad = world.snapToNearestRoad(nextLm.x, nextLm.z);
        dropoff.x = nextRoad.x;
        dropoff.z = nextRoad.z;
        dropoff.name = nextLm.name;
        dropoffMesh.position.set(dropoff.x, 1, dropoff.z);
        updateMissionRoute(true);
        showAlert(`CHECKPOINT! NEXT STOP: ${nextLm.name.toUpperCase()}`);
      }
    }
  }

  // Clear feedback if player reaches the green drop-off ring without holding the parcel
  if (parcel.carrier !== player && Math.hypot(player.x - dropoff.x, player.z - dropoff.z) < 12) {
    if (!player._dropWarnAt || now - player._dropWarnAt > 3000) {
      player._dropWarnAt = now;
      if (!parcel.carrier) {
        showAlert(`PICK UP THE CHAI PARCEL FIRST AT ${(parcel.name || 'YELLOW MARKER').toUpperCase()}!`, 2200);
      } else {
        showAlert(`${parcel.carrier.config.name.toUpperCase()} HAS THE CHAI! HIT THEM (SPACE) TO STEAL IT!`, 2200);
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

  // Traffic vehicle collisions (suppressed inside Respect Zones and during crash/recovery grace)
  const playerInRespect = world.isInRespectZone(player.x, player.z);
  if (!playerInRespect && player.crashState === 'none' && player.recoveryGraceTimer <= 0 && player.shieldTimer <= 0) {
    const pVx = Math.sin(player.heading) * player.speed;
    const pVz = Math.cos(player.heading) * player.speed;
    for (const v of world.traffic) {
      const d = Math.hypot(player.x - v.x, player.z - v.z);
      const pRad = player.collisionRadius || 0.95;
      if (d > v.radius + pRad + 0.9) {
        v._inBumpContact = false;
      }
      if (v._inBumpContact || now < (v._bumpCooldownUntil || 0)) continue;
      if (d < v.radius + pRad) {
        const vVx = Math.sin(v.heading || 0) * (v.speed || 0);
        const vVz = Math.cos(v.heading || 0) * (v.speed || 0);
        const relVx = pVx - vVx;
        const relVz = pVz - vVz;
        const relSpeed = Math.hypot(relVx, relVz);
        const nx = (player.x - v.x) / Math.max(0.001, d);
        const nz = (player.z - v.z) / Math.max(0.001, d);
        const closingSpeed = -(relVx * nx + relVz * nz);
        if (closingSpeed <= 0.4) continue; // already moving apart
        const impactSpeed = Math.abs(closingSpeed);
        const isHeavy = v.kind === 'bus' || v.kind === 'truck';

        v._inBumpContact = true;
        const hardImpact = impactSpeed > 10.5 * Math.sqrt(player.mass || 1) || (isHeavy && relSpeed > 8 && Math.abs(player.speed) > 9);
        if (hardImpact) {
          v.crashStopTimer = 2.4;
          v._bumpCooldownUntil = now + 3000;
          const side = (player.x - v.x) * Math.cos(player.heading) - (player.z - v.z) * Math.sin(player.heading);
          if (player.triggerCrash(side, Math.max(impactSpeed, isHeavy ? relSpeed * 0.7 : 0))) {
            audio.playEvent('fallen');
            showAlert(`HARD CRASH WITH ${v.kind.toUpperCase()}! RECOVERING...`, 2600);
          }
        } else {
          // Minor bump: pair-wise suppression until separated, brief slowdown, safe separation
          v._bumpCooldownUntil = now + 1600;
          player.speed *= 0.72;
          player.bumpSuspension(-0.55);
          const pushDist = (isHeavy ? 1.85 : 1.05) + Math.max(0, (player.collisionRadius || 0.9) - 0.9);
          const sep = world.snapToNearestRoad(player.x + nx * pushDist, player.z + nz * pushDist);
          player.x = sep.x;
          player.z = sep.z;
          const avoidDir = (nx * Math.cos(v.heading || 0) - nz * Math.sin(v.heading || 0)) >= 0 ? -1 : 1;
          v.avoidDir = avoidDir;
          v.avoidHoldTimer = 1.4;
          v.avoidOffset = avoidDir * 1.85;
          showAlert(`BUMPED ${v.kind.toUpperCase()}!`, 950);
        }
        break;
      }
    }

    // Environment obstacles (spatial grid lookup for O(1) performance)
    if (player.crashState === 'none') {
      const nearbyObs = world.getNearbyObstacles ? world.getNearbyObstacles(player.x, player.z) : world.obstacles;
      for (const ob of nearbyObs) {
        let hit = false;
        const pRad = player.collisionRadius || 0.85;
        if (ob.kind === 'building') {
          hit = Math.abs(player.x - ob.x) < ob.halfW + pRad && Math.abs(player.z - ob.z) < ob.halfD + pRad;
        } else {
          const d = Math.hypot(player.x - ob.x, player.z - ob.z);
          hit = d < ob.radius + pRad;
        }
        if (hit) {
          const side = (player.x - ob.x) * Math.cos(player.heading) - (player.z - ob.z) * Math.sin(player.heading);
          if (Math.abs(player.speed) > 12) {
            if (player.triggerCrash(side, Math.abs(player.speed))) {
              audio.playEvent('fallen');
              showAlert(`CRASHED INTO ${ob.kind.toUpperCase()}! RECOVERING...`, 2600);
            }
          } else if (player.stunTimer <= 0) {
            player.stunTimer = 0.45;
            player.speed *= -0.35;
            player.bumpSuspension(-0.7);
          }
          break;
        }
      }
    }

    // High-speed rival collisions
    if (player.crashState === 'none') {
      for (const r of rivals) {
        const d = Math.hypot(player.x - r.x, player.z - r.z);
        if (d < 1.9) {
          const rVx = Math.sin(r.heading) * r.speed;
          const rVz = Math.cos(r.heading) * r.speed;
          const nx = (player.x - r.x) / Math.max(0.001, d);
          const nz = (player.z - r.z) / Math.max(0.001, d);
          const impactSpeed = Math.abs((pVx - rVx) * nx + (pVz - rVz) * nz);
          if (impactSpeed > 11) {
            const side = (player.x - r.x) * Math.cos(player.heading) - (player.z - r.z) * Math.sin(player.heading);
            if (player.triggerCrash(side, impactSpeed)) {
              audio.playEvent('fallen');
              showAlert(`COLLIDED WITH ${r.config.name.toUpperCase()}! RECOVERING...`, 2600);
            }
            break;
          }
        }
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

function recoverPlayerToRoad(fromStuck = false) {
  if (!world || !player) return;
  const snapped = world.snapToNearestRoad(player.x, player.z);
  let safeX = snapped.roadX ?? snapped.x;
  let safeZ = snapped.roadZ ?? snapped.z;
  let safeHeading = player.heading;
  if (snapped.seg) {
    const sdx = snapped.seg.x2 - snapped.seg.x1;
    const sdz = snapped.seg.z2 - snapped.seg.z1;
    const sLen = snapped.seg.len || 1;
    const fwdDot = Math.sin(player.heading) * sdx + Math.cos(player.heading) * sdz;
    safeHeading = Math.atan2(fwdDot >= 0 ? sdx : -sdx, fwdDot >= 0 ? sdz : -sdz);

    // Ensure recovery spot is clear of nearby traffic vehicles
    for (const shift of [0, 7, -7, 14, -14]) {
      const cx = safeX + (sdx / sLen) * shift;
      const cz = safeZ + (sdz / sLen) * shift;
      const trafficNear = world.traffic?.some((v) => Math.hypot(cx - v.x, cz - v.z) < 4.8);
      if (!trafficNear) {
        safeX = cx;
        safeZ = cz;
        break;
      }
    }
  }
  player.resetRecovery(safeX, safeZ, safeHeading);
  showAlert(fromStuck ? 'CLEARED OBSTACLE · BACK ON ROAD' : 'RECOVERED TO ROAD');
}

document.getElementById('btn-recover-bike').addEventListener('click', recoverPlayerToRoad);

function endMatch(playerWon, reason) {
  isPlaying = false;
  set360View(false);
  audio.updateEngine(0, false);
  audio.updateAmbience(false, false);
  audio.pauseMusic();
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

  if (cameraMode === 2) {
    // First-Person Rider / Windshield View
    const eyeY = (player.vehicleSpec?.hasRider ? 1.52 : 1.38) + (player.suspensionOffset || 0) * 0.25;
    const fwdX = Math.sin(player.heading);
    const fwdZ = Math.cos(player.heading);
    const eyeX = player.x + fwdX * 0.32;
    const eyeZ = player.z + fwdZ * 0.32;
    const fpAlpha = 1 - Math.exp(-18 * dt);
    camera.position.x += (eyeX - camera.position.x) * fpAlpha;
    camera.position.y += (eyeY - camera.position.y) * fpAlpha;
    camera.position.z += (eyeZ - camera.position.z) * fpAlpha;
    cameraLookTarget.set(eyeX + fwdX * 22, eyeY - 0.35, eyeZ + fwdZ * 22);
    camera.lookAt(cameraLookTarget);
    return;
  }

  const baseDist = player.vehicleSpec?.camDist ?? 8.8;
  const baseHeight = player.vehicleSpec?.camHeight ?? 4.2;
  const dist = (cameraMode === 0 ? baseDist + speedRatio * 1.6 : -(baseDist + 0.7)) * cameraZoom;
  const height = (cameraMode === 0 ? baseHeight + speedRatio * 0.4 + (player.suspensionOffset || 0) * 0.35 : baseHeight + 0.6) * cameraZoom;
  let cx = player.x - Math.sin(cameraHeading) * dist;
  let cz = player.z - Math.cos(cameraHeading) * dist;

  // Prevent chase camera from clipping inside nearby buildings
  if (world && world.getNearbyObstacles) {
    const nearbyObs = world.getNearbyObstacles(cx, cz);
    for (const ob of nearbyObs) {
      if (ob.kind === 'building') {
        const pad = 1.4;
        if (Math.abs(cx - ob.x) < ob.halfW + pad && Math.abs(cz - ob.z) < ob.halfD + pad) {
          cx = player.x - Math.sin(cameraHeading) * (dist * 0.45);
          cz = player.z - Math.cos(cameraHeading) * (dist * 0.45);
          break;
        }
      }
    }
  }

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

  try {
    // Fixed-step sub-stepping for consistent bike & rival physics across all frame rates
    const subSteps = dt > 0.02 ? 2 : 1;
    const subDt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      player.updatePhysics(subDt, input, world.bounds, world);
      updateRivals(subDt);
    }
    if (!Number.isFinite(player.x) || !Number.isFinite(player.z) || !Number.isFinite(player.speed)) {
      recoverPlayerToRoad(true);
    }

  // Player stuck detection: if throttle is held while blocked near 0 speed, move to clear road
  if (input.forward && Math.abs(player.speed) < 1.1 && player.crashState === 'none' && player.stunTimer <= 0) {
    player._stuckTimer = (player._stuckTimer || 0) + dt;
    if (player._stuckTimer > 1.8) {
      player._stuckTimer = 0;
      recoverPlayerToRoad(true);
    }
  } else {
    player._stuckTimer = 0;
  }
  audio.updateEngine(respectZone ? 0.15 : Math.abs(player.speed) / player.maxSpeed, isPlaying);
  audio.updateAmbience(weatherMode === 'rain', isPlaying && !respectZone);

  if (puddleParticles) {
    const isDrifting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const isBraking = keys.has('KeyS') || keys.has('ArrowDown');
    puddleParticles.update(dt, player, isDrifting, isBraking);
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
  const roadDist = missionRoutePath && missionRoutePath.length >= 2 && !missionRoutePath.isFallback
    ? Math.round(FullMapModal.computePathDistance(missionRoutePath))
    : null;
  const rivalCarrying = Boolean(parcel.carrier && parcel.carrier !== player);
  const dParcel = !player.hasParcel && roadDist != null ? roadDist : Math.round(Math.hypot(player.x - parcel.x, player.z - parcel.z));
  const dDrop = player.hasParcel && roadDist != null ? roadDist : Math.round(Math.hypot(player.x - dropoff.x, player.z - dropoff.z));
  if (gameMode === 'free_ride') {
    objTitle.textContent = 'FREE RIDE · EXPLORE NANDED';
    parcelDistEl.textContent = routeTarget ? routeTarget.name : 'Open Roam';
    dropoffDistEl.textContent = routeTarget
      ? `${Math.round(Math.hypot(player.x - routeTarget.x, player.z - routeTarget.z))}\u00A0m`
      : 'Any Nanded Road';
    matchTimerEl.textContent = '∞ (No Limit)';
    playerScoreEl.textContent = 'FREE ROAM';
  } else {
    if (player.hasParcel) {
      parcelDistEl.textContent = 'COLLECTED ✓';
      objTitle.textContent = `DELIVER TO: ${dropoff.name.toUpperCase()}`;
    } else if (rivalCarrying) {
      const cName = parcel.carrier.config?.name || 'Rival';
      parcelDistEl.textContent = `${cName} · ${dParcel}\u00A0m`;
      objTitle.textContent = `CHASE ${cName.toUpperCase()} (SPACE TO STEAL)`;
    } else {
      parcelDistEl.textContent = `${parcel.name || 'Chai Spot'} · ${dParcel}\u00A0m`;
      objTitle.textContent = `PICK UP AT: ${(parcel.name || 'CHAI PARCEL').toUpperCase()}`;
    }
    dropoffDistEl.textContent = `${dropoff.name} · ${dDrop}\u00A0m`;

    const tSec = Math.max(0, Math.floor((gameMode === 'deathmatch' || gameMode === 'river_trial') ? matchTimeLeft : elapsedMatch));
    const mm = String(Math.floor(tSec / 60)).padStart(2, '0');
    const ss = String(tSec % 60).padStart(2, '0');
    matchTimerEl.textContent = `${mm}:${ss}`;
    playerScoreEl.textContent = gameMode === 'deathmatch' ? `${Math.round(player.holdTime)}s` : (player.hasParcel ? 'CARRYING' : 'RACING');
  }

  const recoverBtn = document.getElementById('btn-recover-bike');
  if (recoverBtn) {
    recoverBtn.classList.toggle('hidden', player.crashState === 'none');
  }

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
    if (routePath && routePath.length > 2) {
      let trimmed = false;
      while (routePath.length > 2 && Math.hypot(routePath[1][0] - player.x, routePath[1][1] - player.z) < 22) {
        routePath.splice(1, 1);
        trimmed = true;
      }
      if (trimmed) {
        routeLine.geometry.dispose();
        routeLine.geometry = new THREE.BufferGeometry().setFromPoints(
          routePath.map(([x, z]) => new THREE.Vector3(x, 0.55, z))
        );
      }
    }
    const pos = routeLine.geometry.attributes.position;
    pos.setXYZ(0, player.x, 0.55, player.z);
    pos.needsUpdate = true;
    if (routeBeacon) routeBeacon.rotation.z += dt * 1.8;
  }

  updateRemoteFriends(dt);
  mp.sendState(now, player);
  if (gameMode !== 'free_ride') updateMissionRoute(false, dt);
  const missionColor = player.hasParcel ? '#06d6a0' : '#ffbe0b';
  const radarRivals = [...rivals, ...[...remotePlayers.values()].map((rp) => ({
    x: rp.entity.x,
    z: rp.entity.z,
    hasParcel: rp.hasParcel,
    isRemote: true,
  }))];
  minimap.render(
    player,
    radarRivals,
    world,
    gameMode === 'free_ride' ? null : parcel,
    gameMode === 'free_ride' ? null : dropoff,
    routeTarget,
    routePath,
    gameMode === 'free_ride' ? null : missionRoutePath,
    missionColor
  );
  const nearRiver = Math.abs(player.z - 1650) < 280;
  atmosphere.update(player, is360View || isPhotoMode, nearRiver);
  atmosphere.render();
  if (typeof window !== 'undefined') {
    window.__RFC_PERF = {
      fps: dt > 0 ? Math.round(1 / dt) : 60,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    };
  }
  } catch (err) {
    console.error('Game loop recovered from frame error:', err);
  }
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
    if (lm.category) opt.label = `${lm.name} (${lm.category})`;
    list.appendChild(opt);
  }
  for (const place of world.places || []) {
    if (!place.name || seen.has(place.name)) continue;
    seen.add(place.name);
    const opt = document.createElement('option');
    opt.value = place.name;
    if (place.category) opt.label = `${place.name} (${place.category})`;
    list.appendChild(opt);
  }
  for (const r of world.roads) {
    if (!r.name || seen.has(r.name)) continue;
    seen.add(r.name);
    const opt = document.createElement('option');
    opt.value = r.name;
    list.appendChild(opt);
    if (seen.size >= 110) break;
  }
}

function clearMissionRoute() {
  missionRoutePath = null;
  missionRouteTargetKey = '';
  missionRouteTimer = 0;
  if (missionRouteLine) {
    scene.remove(missionRouteLine);
    missionRouteLine.geometry.dispose();
    missionRouteLine = null;
  }
}

function updateMissionRoute(force = false, dt = 0) {
  if (!player || !parcel || !dropoff || !fullMapModal) return;
  const activeTarget = player.hasParcel ? dropoff : parcel;
  const rivalCarrying = Boolean(!player.hasParcel && parcel.carrier && parcel.carrier !== player);
  const targetKey = player.hasParcel
    ? `drop:${Math.round(dropoff.x)}:${Math.round(dropoff.z)}`
    : rivalCarrying
      ? `carrier:${parcel.carrier.config?.name || 'rival'}`
      : `pickup:${Math.round(parcel.x)}:${Math.round(parcel.z)}`;
  const colorHex = player.hasParcel ? 0x06d6a0 : 0xffbe0b;
  const colorCss = player.hasParcel ? '#06d6a0' : '#ffbe0b';

  missionRouteTimer -= dt;
  const targetChanged = targetKey !== missionRouteTargetKey;
  let offRoute = false;
  if (missionRoutePath && missionRoutePath.length >= 2) {
    // Keep route origin synced to player for accurate live distance & line rendering
    missionRoutePath[0] = [player.x, player.z];
    let trimmed = false;
    while (missionRoutePath.length > 2 && Math.hypot(missionRoutePath[1][0] - player.x, missionRoutePath[1][1] - player.z) < 22) {
      missionRoutePath.splice(1, 1);
      trimmed = true;
    }
    const nextDist = Math.hypot(missionRoutePath[1][0] - player.x, missionRoutePath[1][1] - player.z);
    if (nextDist > 55 && missionRouteTimer <= 0) offRoute = true;
    if (trimmed && missionRouteLine && !targetChanged && !offRoute) {
      missionRouteLine.geometry.dispose();
      missionRouteLine.geometry = new THREE.BufferGeometry().setFromPoints(
        missionRoutePath.map(([x, z]) => new THREE.Vector3(x, 0.45, z))
      );
    }
  }

  const movingCarrierRefresh = rivalCarrying && missionRouteTimer <= 0;
  if (force || targetChanged || !missionRoutePath || offRoute || movingCarrierRefresh) {
    missionRouteTargetKey = targetKey;
    missionRouteTimer = rivalCarrying ? 2.5 : 2.0;
    const computed = fullMapModal.computeRoadPath(player.x, player.z, activeTarget.x, activeTarget.z);
    if (computed.isFallback && missionRoutePath && !targetChanged) {
      // Keep previous valid road path if temporary off-road snap fails
    } else {
      missionRoutePath = computed;
    }
    if (missionRouteLine) {
      scene.remove(missionRouteLine);
      missionRouteLine.geometry.dispose();
      missionRouteLine = null;
    }
    if (missionRoutePath && missionRoutePath.length >= 2 && !missionRoutePath.isFallback) {
      const pts3d = missionRoutePath.map(([x, z]) => new THREE.Vector3(x, 0.45, z));
      missionRouteLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts3d),
        new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
      );
      scene.add(missionRouteLine);
    }
  } else if (missionRouteLine) {
    const pos = missionRouteLine.geometry.attributes.position;
    if (pos) {
      pos.setXYZ(0, player.x, 0.45, player.z);
      pos.needsUpdate = true;
    }
  }

  if (fullMapModal.isOpen) {
    fullMapModal.missionRoutePath = missionRoutePath;
    fullMapModal.missionColor = colorCss;
  }
}

function clearRoute() {
  routeTarget = null;
  routePath = null;
  if (routeLine) { scene.remove(routeLine); routeLine = null; }
  if (routeBeacon) { scene.remove(routeBeacon); routeBeacon = null; }
  document.getElementById('route-clear-btn').classList.add('hidden');
}

function applyRouteTarget(found, path = null) {
  if (!player || !world || !found) return;
  clearRoute();
  routeTarget = found;
  routePath = path || (fullMapModal ? fullMapModal.computeRoadPath(player.x, player.z, found.x, found.z) : [[player.x, player.z], [found.x, found.z]]);
  if (routePath?.isFallback) {
    showAlert(`NO CONNECTED ROAD ROUTE TO ${found.name.toUpperCase()}`, 2200);
    return;
  }

  const pts3d = routePath.map(([x, z]) => new THREE.Vector3(x, 0.55, z));
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pts3d);
  routeLine = new THREE.Line(
    lineGeo,
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })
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

function setRouteFromQuery(query) {
  if (!world || !query) return;
  const q = query.trim().toLowerCase();
  if (!q) return;

  let found = null;
  const lm =
    world.landmarks.find((l) => l.name.toLowerCase() === q) ||
    world.landmarks.find((l) => l.name.toLowerCase().includes(q)) ||
    world.landmarks.find((l) => l.category && l.category.toLowerCase().includes(q));
  if (lm) {
    const snapped = world.snapToNearestRoad(lm.x, lm.z);
    found = { x: snapped.x, z: snapped.z, name: lm.name };
  } else {
    const place = (world.places || []).find((p) => p.name.toLowerCase() === q) ||
      (world.places || []).find((p) => p.name.toLowerCase().includes(q));
    if (place) {
      const snapped = world.snapToNearestRoad(place.x, place.z);
      found = { x: snapped.x, z: snapped.z, name: place.name };
    }
  }
  if (!found) {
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

  applyRouteTarget(found);
}

function openFullMap() {
  if (!isPlaying || !fullMapModal) return;
  const missionColor = player?.hasParcel ? '#06d6a0' : '#ffbe0b';
  fullMapModal.open(player, parcel, dropoff, routeTarget, routePath, missionRoutePath, missionColor);
}

function syncMusicUI(enabled, applyAudio = true) {
  if (applyAudio) {
    if (audio.bgmEnabled !== enabled) audio.toggleMusic();
  }
  const sel = document.getElementById('music-select');
  if (sel) sel.value = enabled ? 'on' : 'off';
  const btn = document.getElementById('btn-music-toggle');
  if (btn) {
    btn.textContent = enabled ? '🎵 Music: ON' : '🔇 Music: OFF';
    btn.classList.toggle('active', enabled);
    btn.setAttribute('aria-pressed', String(enabled));
  }
}

document.getElementById('music-select')?.addEventListener('change', (e) => {
  syncMusicUI(e.target.value !== 'off');
});

document.getElementById('btn-music-toggle')?.addEventListener('click', () => {
  const next = !audio.bgmEnabled;
  syncMusicUI(next);
  showAlert(next ? 'BACKGROUND MUSIC ON' : 'BACKGROUND MUSIC OFF', 1200);
});

document.getElementById('minimap').addEventListener('click', openFullMap);
document.getElementById('open-fullmap-btn').addEventListener('click', openFullMap);

function debounce(fn, delayMs = 180) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}

document.getElementById('route-go-btn').addEventListener('click', () => {
  setRouteFromQuery(document.getElementById('route-search-input').value);
});
document.getElementById('route-search-input').addEventListener('input', debounce((e) => {
  const q = e.target.value.trim().toLowerCase();
  if (!q || !world) return;
  const hasMatch = world.landmarks.some((l) => l.name.toLowerCase().includes(q) || l.category?.toLowerCase().includes(q)) ||
    world.roads.some((r) => r.name && r.name.toLowerCase().includes(q));
  e.target.title = hasMatch ? '' : `No Nanded place matching "${e.target.value.trim()}"`;
}, 180));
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
  const campusMeshes = world.campusBuildingMeshes || [];
  const hits = raycaster.intersectObjects([...meshes, ...campusMeshes], false);
  if (!hits.length) return;

  const hit = hits[0];
  if (hit.object.userData?.buildingInfo) {
    const info = hit.object.userData.buildingInfo;
    const floors = Math.max(1, Math.round(info.h / 3.3));
    const zone = world.getNearestZone(info.cx, info.cz);
    const dist = Math.round(Math.hypot(info.cx - player.x, info.cz - player.z));
    document.getElementById('binfo-title').textContent = info.label;
    document.getElementById('binfo-body').innerHTML = `
      <div><b>District:</b> ${zone}</div>
      <div><b>Material:</b> ${info.style.toUpperCase()}</div>
      <div><b>Height:</b> ${floors} Floors (${Math.round(info.h)} m)</div>
      <div><b>Footprint:</b> ${Math.round(info.w)}m × ${Math.round(info.d)}m</div>
      <div><b>Distance:</b> ${dist} m away</div>
    `;
    document.getElementById('building-info-card').classList.remove('hidden');
    return;
  }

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
    if (player.crashState !== 'none') return;
    if (world.isInRespectZone(player.x, player.z)) {
      showAlert('CALM ZONE · NO HITS OR STUNTS HERE', 1200);
      return;
    }
    triggerHitAction(player);
    if (player.heldItem) {
      player.heldItem = null;
      powerupPill.classList.add('hidden');
    }
  } else if (e.code === 'KeyV') {
    isPhotoMode = !isPhotoMode;
    set360View(isPhotoMode);
    const hudEl = document.getElementById('hud');
    if (hudEl) hudEl.style.opacity = isPhotoMode ? '0.25' : '1';
    showAlert(isPhotoMode ? 'PHOTO MODE · DRAG TO FRAME · PRESS V TO EXIT' : 'PHOTO MODE EXITED', 1600);
  } else if (e.code === 'KeyC') {
    if (is360View) set360View(false);
    else {
      cameraMode = (cameraMode + 1) % 3;
      const modeNames = ['CHASE CAMERA', 'FRONT LOOK CAMERA', 'FIRST-PERSON RIDER VIEW'];
      showAlert(modeNames[cameraMode] || 'CAMERA CHANGED', 1100);
    }
  } else if (e.code === 'KeyO') {
    set360View(!is360View);
  } else if (e.code === 'KeyG') {
    if (fullMapModal?.isOpen) fullMapModal.close();
    else openFullMap();
  } else if (e.code === 'KeyV') {
    cameraZoom = cameraZoom === 1 ? 1.45 : cameraZoom === 1.45 ? 0.75 : 1;
  } else if (e.code === 'KeyM') {
    const muted = audio.toggleMute();
    showAlert(muted ? 'AUDIO MUTED' : 'AUDIO ON');
  } else if (e.code === 'KeyN') {
    const track = audio.nextTrack();
    showAlert(`MUSIC · TRACK ${track}/2`, 1200);
  } else if (e.code === 'KeyB') {
    const on = !audio.bgmEnabled;
    syncMusicUI(on);
    showAlert(on ? 'BACKGROUND MUSIC ON' : 'BACKGROUND MUSIC OFF', 1200);
  } else if (e.code === 'KeyH') {
    audio.playHorn();
    mp.sendHorn();
  } else if (e.code === 'KeyR') {
    recoverPlayerToRoad();
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    if (e.code === 'Escape' && fullMapModal?.isOpen) {
      fullMapModal.close();
      return;
    }
    if (e.code === 'Escape' && is360View) {
      set360View(false);
      return;
    }
    isPlaying = false;
    set360View(false);
    audio.updateEngine(0, false);
    audio.updateAmbience(false, false);
    audio.pauseMusic();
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
  atmosphere.onResize(window.innerWidth, window.innerHeight);
});

document.getElementById('start-btn').addEventListener('click', () => startMatch());
document.getElementById('play-again-btn').addEventListener('click', () => startMatch());
document.getElementById('back-menu-btn').addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  hud.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
});

function setMpStatus(msg) {
  const el = document.getElementById('mp-status');
  if (el) el.textContent = msg;
}

function createNameplateSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(16, 12, 224, 40);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 12, 224, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 16), 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.2, 0.8, 1);
  sprite.position.set(0, 2.95, 0);
  return sprite;
}

function spawnRemoteFriend(peer) {
  if (remotePlayers.has(peer.id) || !world) return;
  const baseCfg = GAME_CONFIG.riders[peer.riderIndex % GAME_CONFIG.riders.length] || GAME_CONFIG.riders[0];
  const cfg = { ...baseCfg, name: peer.name || baseCfg.name };
  const entity = new ScooterEntity(cfg, false, getVehicleById(peer.vehicleId));
  const startX = player ? player.x + 4 : 0;
  const startZ = player ? player.z + 4 : 0;
  entity.setPosition(startX, startZ, 0);
  entity.group.add(createNameplateSprite(cfg.name));
  scene.add(entity.group);
  remotePlayers.set(peer.id, {
    id: peer.id,
    name: cfg.name,
    vehicleId: peer.vehicleId || 'motorcycle',
    entity,
    targetX: startX,
    targetZ: startZ,
    targetHeading: 0,
    targetLean: 0,
    targetSteer: 0,
    hasParcel: false,
    holdTime: 0,
  });
}

function updateRemoteFriends(dt) {
  const alpha = 1 - Math.exp(-14 * dt);
  for (const rp of remotePlayers.values()) {
    const e = rp.entity;
    e.x += (rp.targetX - e.x) * alpha;
    e.z += (rp.targetZ - e.z) * alpha;
    let diff = rp.targetHeading - e.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    e.heading += diff * alpha;
    e.leanAngle += (rp.targetLean - e.leanAngle) * alpha;
    e.steerAngle += (rp.targetSteer - e.steerAngle) * alpha;
    e.hasParcel = rp.hasParcel;
    e.parcelBadge.visible = rp.hasParcel;
    e.group.position.set(e.x, world?.roadTopY ?? 0.08, e.z);
    e.group.rotation.y = e.heading;
    e.leanGroup.rotation.z = e.leanAngle;
    e.riderGroup.rotation.z = e.leanAngle;
    if (e.frontForkGroup) e.frontForkGroup.rotation.y = e.steerAngle;
  }
}

const mp = new MultiplayerClient({
  onRoomChange(client, info) {
    const roomBox = document.getElementById('mp-room-box');
    const codeText = document.getElementById('mp-room-code-text');
    const roster = document.getElementById('mp-roster');
    const startBtn = document.getElementById('start-btn');
    if (client.isInRoom) {
      roomBox?.classList.remove('hidden');
      if (codeText) codeText.textContent = client.roomCode;
      if (roster) {
        roster.innerHTML = client.players
          .map((p) => `<span class="mp-chip">${p.isHost ? '👑 ' : ''}${p.name}</span>`)
          .join('');
      }
      if (startBtn) {
        startBtn.textContent = client.isHost ? 'START ONLINE RIDE' : 'WAITING FOR HOST...';
        startBtn.disabled = !client.isHost;
      }
      setMpStatus(client.isHost ? `Room ${client.roomCode} ready! Share invite link with friends.` : `Joined room ${client.roomCode}. Waiting for host to start.`);
      if (info?.joinedName) showAlert(`${info.joinedName.toUpperCase()} JOINED THE ROOM!`, 1500);
      // Sync any new peer during active match
      if (isPlaying) {
        for (const p of client.players) {
          if (p.id !== client.playerId && !remotePlayers.has(p.id)) spawnRemoteFriend(p);
        }
        if (info?.leftId && remotePlayers.has(info.leftId)) {
          scene.remove(remotePlayers.get(info.leftId).entity.group);
          remotePlayers.delete(info.leftId);
        }
        const pill = document.getElementById('mp-hud-pill');
        if (pill) pill.textContent = `ROOM: ${client.roomCode} · ${client.players.length} RIDERS`;
      }
    } else {
      roomBox?.classList.add('hidden');
      if (startBtn) {
        startBtn.textContent = 'START RIDE IN NANDED';
        startBtn.disabled = false;
      }
      setMpStatus('Play solo or create/join a room to race friends live.');
    }
  },
  onError(err) {
    setMpStatus(err);
    showAlert(err.toUpperCase(), 2400);
  },
  onGameStart(msg) {
    startMatch(msg);
  },
  onPeerState(msg) {
    let rp = remotePlayers.get(msg.id);
    if (rp && msg.vehicleId && rp.vehicleId !== msg.vehicleId) {
      scene.remove(rp.entity.group);
      remotePlayers.delete(msg.id);
      rp = null;
    }
    if (!rp && isPlaying) {
      const peer = mp.players.find((p) => p.id === msg.id) || { id: msg.id, name: 'Friend', riderIndex: 0, vehicleId: msg.vehicleId };
      if (msg.vehicleId) peer.vehicleId = msg.vehicleId;
      spawnRemoteFriend(peer);
      rp = remotePlayers.get(msg.id);
    }
    if (!rp) return;
    rp.targetX = msg.x;
    rp.targetZ = msg.z;
    rp.targetHeading = msg.heading;
    rp.targetLean = msg.leanAngle || 0;
    rp.targetSteer = msg.steerAngle || 0;
    rp.hasParcel = Boolean(msg.hasParcel);
    rp.holdTime = msg.holdTime || 0;
    if (rp.hasParcel && parcel && parcel.carrier !== rp.entity) {
      parcel.carrier = rp.entity;
      if (parcel.mesh) parcel.mesh.visible = false;
      if (player) player.hasParcel = false;
    }
  },
  onParcelEvent(msg) {
    if (!isPlaying || !parcel) return;
    if (msg.event === 'pickup' || msg.event === 'steal') {
      const rp = remotePlayers.get(msg.carrierId);
      if (rp) {
        parcel.carrier = rp.entity;
        rp.hasParcel = true;
        if (parcel.mesh) parcel.mesh.visible = false;
        if (player) player.hasParcel = false;
        updateMissionRoute(true);
        showAlert(`${rp.name.toUpperCase()} ${msg.event === 'steal' ? 'STOLE' : 'GRABBED'} THE CHAI!`, 1800);
      }
    } else if (msg.event === 'win') {
      clearMissionRoute();
      endMatch(false, msg.reason || 'A friend completed the Chai delivery first!');
    }
  },
  onHitReceived(msg) {
    if (!isPlaying || !player) return;
    audio.playEvent('fallen');
    player.stunTimer = 1.6;
    if (player.hasParcel) {
      player.hasParcel = false;
      const rp = remotePlayers.get(msg.fromId);
      if (rp) parcel.carrier = rp.entity;
      updateMissionRoute(true);
    }
    showAlert(`KNOCKED BY ${String(msg.fromName || 'FRIEND').toUpperCase()}!`, 1800);
  },
  onPeerHorn() {
    if (isPlaying) audio.playHorn();
  },
});

function initMultiplayerUI() {
  const nameEl = document.getElementById('mp-name');
  const codeEl = document.getElementById('mp-code-input');
  const createBtn = document.getElementById('mp-create-btn');
  const joinBtn = document.getElementById('mp-join-btn');
  const copyBtn = document.getElementById('mp-copy-btn');
  const leaveBtn = document.getElementById('mp-leave-btn');

  createBtn?.addEventListener('click', async () => {
    try {
      setMpStatus('Connecting to multiplayer server...');
      await mp.createRoom(nameEl?.value || 'MH26 Rider', selectedRiderIndex, selectedVehicleId);
    } catch (e) {
      setMpStatus(e.message);
    }
  });

  joinBtn?.addEventListener('click', async () => {
    const code = codeEl?.value?.trim();
    if (!code) {
      setMpStatus('Enter a 4-letter room code first.');
      return;
    }
    try {
      setMpStatus(`Joining room ${code.toUpperCase()}...`);
      await mp.joinRoom(code, nameEl?.value || 'MH26 Friend', selectedRiderIndex, selectedVehicleId);
    } catch (e) {
      setMpStatus(e.message);
    }
  });

  copyBtn?.addEventListener('click', async () => {
    if (!mp.roomCode) return;
    const url = `${location.origin}${location.pathname}?room=${mp.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setMpStatus(`Invite link copied! (${url})`);
    } catch {
      setMpStatus(`Share Room Code: ${mp.roomCode}`);
    }
  });

  leaveBtn?.addEventListener('click', () => mp.leaveRoom());

  const urlRoom = new URLSearchParams(location.search).get('room');
  if (urlRoom && codeEl) {
    codeEl.value = urlRoom.toUpperCase();
    setMpStatus(`Invite detected for room ${urlRoom.toUpperCase()} — click Join Room!`);
  }
}

function initVehicleSelectorUI() {
  const modal = document.getElementById('vehicle-modal');
  const grid = document.getElementById('vehicle-grid');
  const previewCanvas = document.getElementById('vehicle-preview-canvas');
  const selLabel = document.getElementById('selected-vehicle-label');
  if (!modal || !grid || !previewCanvas) return;

  let pRenderer = null;
  let pScene = null;
  let pCam = null;
  let pGroup = null;
  let pRaf = null;
  let previewYaw = 0.48;
  let targetPreviewYaw = 0.48;
  let previewTourStep = 0;
  let pCamTargetPos = new THREE.Vector3(0, 1.85, 5.2);
  let pCamLookAt = new THREE.Vector3(0, 0.85, 0);
  let currentSpecForTour = getVehicleById(previewVehicleId);
  const TOUR_LABELS = ['1/6 Full', '2/6 Front', '3/6 Paint', '4/6 Wheels', '5/6 Detail', '6/6 Reset'];
  const applyTourStep = (step) => {
    previewTourStep = ((step % 6) + 6) % 6;
    const tourBtn = document.getElementById('vp-tour-next');
    if (tourBtn) tourBtn.textContent = `Tour (${TOUR_LABELS[previewTourStep].split(' ')[0]})`;
    const r = currentSpecForTour?.collisionRadius || 1.1;
    const fit = 3.1 + r * 1.45;
    autoSpinPreview = previewTourStep === 0 || previewTourStep === 5;
    if (previewTourStep === 0 || previewTourStep === 5) {
      targetPreviewYaw = 0.48;
      pCamTargetPos.set(0, 1.45 + r * 0.45, fit);
      pCamLookAt.set(0, 0.85, 0);
    } else if (previewTourStep === 1) {
      targetPreviewYaw = 0.12;
      pCamTargetPos.set(0, 1.1, fit * 0.72);
      pCamLookAt.set(0, 0.72, 0.4);
    } else if (previewTourStep === 2) {
      targetPreviewYaw = 1.08;
      pCamTargetPos.set(0, 1.45, fit * 0.78);
      pCamLookAt.set(0, 0.9, 0);
    } else if (previewTourStep === 3) {
      targetPreviewYaw = Math.PI * 0.5;
      pCamTargetPos.set(0, 0.62, fit * 0.7);
      pCamLookAt.set(0, 0.4, 0.6);
    } else if (previewTourStep === 4) {
      targetPreviewYaw = -0.65;
      pCamTargetPos.set(0, 1.85, fit * 0.65);
      pCamLookAt.set(0, 1.05, 0.15);
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      pCam.position.copy(pCamTargetPos);
      previewYaw = targetPreviewYaw;
    }
  };
  let autoSpinPreview = true;
  let previewDragging = false;
  let previewLastX = 0;

  const ensurePreview = () => {
    if (pRenderer) return;
    pRenderer = new THREE.WebGLRenderer({ canvas: previewCanvas, antialias: true, alpha: true });
    pRenderer.setSize(320, 200, false);
    pRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    pRenderer.toneMappingExposure = 1.15;
    pRenderer.shadowMap.enabled = true;
    pScene = new THREE.Scene();
    pCam = new THREE.PerspectiveCamera(40, 320 / 200, 0.2, 60);
    pCam.position.set(0, 2.0, 5.2);
    pCam.lookAt(0, 0.85, 0);
    pScene.add(new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.15));
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.65);
    keyLight.position.set(5, 8, 6);
    keyLight.castShadow = true;
    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
    rimLight.position.set(-5, 4, -5);
    pScene.add(keyLight, rimLight);

    // Showroom turntable platform
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.9, 0.08, 36),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.25 })
    );
    pad.position.y = -0.04;
    pad.receiveShadow = true;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.72, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    pScene.add(pad, ring);
  };

  const renderPreviewModel = (vSpec) => {
    ensurePreview();
    if (pGroup) {
      pScene.remove(pGroup);
      disposeObject3D(pGroup);
    }
    const dummy = new ScooterEntity(GAME_CONFIG.riders[selectedRiderIndex], true, vSpec);
    pGroup = dummy.group;
    pScene.add(pGroup);

    // Smoothly frame camera to vehicle size & reset to front-3/4 view
    currentSpecForTour = vSpec;
    const fitDist = 3.1 + (vSpec.collisionRadius || 1.1) * 1.45;
    pCamTargetPos.set(0, 1.45 + (vSpec.collisionRadius || 1.0) * 0.45, fitDist);
    pCamLookAt.set(0, 0.85, 0);
    pCam.position.copy(pCamTargetPos);
    pCam.lookAt(pCamLookAt);
    targetPreviewYaw = 0.48;
    previewTourStep = 0;
    const tourBtn = document.getElementById('vp-tour-next');
    if (tourBtn) tourBtn.textContent = 'Tour (1/6)';
    autoSpinPreview = true;

    document.getElementById('vp-name').textContent = `${vSpec.icon} ${vSpec.name}`;
    document.getElementById('vp-cat').textContent = vSpec.category;
    document.getElementById('vp-desc').textContent = vSpec.description;
    const pct = (val, max) => Math.max(12, Math.min(100, Math.round((val / max) * 100)));
    document.getElementById('vp-stats').innerHTML = `
      <div class="vp-stat-row"><span>Speed</span><div class="vp-bar-bg"><div class="vp-bar-fill" style="width:${pct(vSpec.maxSpeed, 66)}%"></div></div></div>
      <div class="vp-stat-row"><span>Accel</span><div class="vp-bar-bg"><div class="vp-bar-fill" style="width:${pct(vSpec.accel, 30)}%"></div></div></div>
      <div class="vp-stat-row"><span>Handling</span><div class="vp-bar-bg"><div class="vp-bar-fill" style="width:${pct(vSpec.turnRate, 2.6)}%"></div></div></div>
      <div class="vp-stat-row"><span>Off-Road</span><div class="vp-bar-bg"><div class="vp-bar-fill" style="width:${pct(vSpec.offroadGrip, 1.0)}%"></div></div></div>
    `;
  };

  const renderVehicleCards = () => {
    grid.innerHTML = '';
    for (const v of VEHICLES) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `vehicle-card ${v.id === previewVehicleId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="vehicle-card-title">${v.icon} ${v.name}</div>
        <div class="vehicle-card-cat">${v.category} · ${Math.round(v.maxSpeed * 2.2)} km/h</div>
      `;
      card.addEventListener('click', () => {
        previewVehicleId = v.id;
        renderVehicleCards();
        renderPreviewModel(v);
      });
      grid.appendChild(card);
    }
  };

  const tickPreview = () => {
    if (modal.classList.contains('hidden')) {
      pRaf = null;
      return;
    }
    if (pGroup) {
      if (autoSpinPreview && !previewDragging) {
        targetPreviewYaw += 0.008;
      }
      previewYaw += (targetPreviewYaw - previewYaw) * 0.14;
      pGroup.rotation.y = previewYaw;
      pCam.position.lerp(pCamTargetPos, 0.12);
      pCam.lookAt(pCamLookAt);
    }
    pRenderer?.render(pScene, pCam);
    pRaf = requestAnimationFrame(tickPreview);
  };

  previewCanvas.style.touchAction = 'none';
  previewCanvas.style.cursor = 'grab';
  previewCanvas.addEventListener('pointerdown', (e) => {
    previewDragging = true;
    autoSpinPreview = false;
    previewLastX = e.clientX;
    previewCanvas.style.cursor = 'grabbing';
  });
  window.addEventListener('pointermove', (e) => {
    if (!previewDragging) return;
    targetPreviewYaw += (e.clientX - previewLastX) * 0.014;
    previewLastX = e.clientX;
  });
  window.addEventListener('pointerup', () => {
    previewDragging = false;
    previewCanvas.style.cursor = 'grab';
  });

  window.addEventListener('keydown', (e) => {
    if (modal.classList.contains('hidden')) return;
    const idx = VEHICLES.findIndex((v) => v.id === previewVehicleId);
    if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
      e.preventDefault();
      const next = VEHICLES[(idx + 1) % VEHICLES.length];
      previewVehicleId = next.id;
      renderVehicleCards();
      renderPreviewModel(next);
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
      e.preventDefault();
      const next = VEHICLES[(idx - 1 + VEHICLES.length) % VEHICLES.length];
      previewVehicleId = next.id;
      renderVehicleCards();
      renderPreviewModel(next);
    } else if (e.code === 'Enter') {
      e.preventDefault();
      document.getElementById('vehicle-confirm-btn')?.click();
    } else if (e.code === 'Escape') {
      e.preventDefault();
      closeModal();
    }
  });

  const openModal = () => {
    previewVehicleId = selectedVehicleId;
    modal.classList.remove('hidden');
    renderVehicleCards();
    renderPreviewModel(getVehicleById(previewVehicleId));
    if (!pRaf) pRaf = requestAnimationFrame(tickPreview);
  };

  const closeModal = () => {
    modal.classList.add('hidden');
  };

  document.getElementById('open-vehicles-btn')?.addEventListener('click', openModal);
  document.getElementById('gameover-vehicle-btn')?.addEventListener('click', () => {
    gameoverModal.classList.add('hidden');
    hud.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    openModal();
  });
  previewCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    applyTourStep(previewTourStep + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  document.getElementById('vp-tour-next')?.addEventListener('click', () => applyTourStep(previewTourStep + 1));
  document.getElementById('vp-angle-front')?.addEventListener('click', () => { autoSpinPreview = false; targetPreviewYaw = 0.14; });
  document.getElementById('vp-angle-side')?.addEventListener('click', () => { autoSpinPreview = false; targetPreviewYaw = Math.PI * 0.5; });
  document.getElementById('vp-angle-rear')?.addEventListener('click', () => { autoSpinPreview = false; targetPreviewYaw = Math.PI - 0.14; });

  document.getElementById('vehicle-back-btn')?.addEventListener('click', closeModal);
  document.getElementById('vehicle-cancel-btn')?.addEventListener('click', closeModal);
  const confirmSelection = () => {
    selectedVehicleId = previewVehicleId;
    try { localStorage.setItem('mh26_selected_vehicle', selectedVehicleId); } catch {}
    const v = getVehicleById(selectedVehicleId);
    if (selLabel) selLabel.textContent = `${v.icon} ${v.name}`;
    closeModal();
  };
  document.getElementById('vehicle-confirm-btn')?.addEventListener('click', confirmSelection);
  document.getElementById('vehicle-start-btn')?.addEventListener('click', () => {
    confirmSelection();
    startMatch();
  });

  const initialV = getVehicleById(selectedVehicleId);
  if (selLabel) selLabel.textContent = `${initialV.icon} ${initialV.name}`;
}

// Unlock WebAudio & BGM on any user interaction (fixes browser autoplay blocks on live HTTPS)
const unlockAudioOnce = () => {
  if (isPlaying) audio.unlock();
  else audio.ensureContext();
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
window.addEventListener('keydown', unlockAudioOnce, { passive: true });

renderRiderCards();
initVehicleSelectorUI();
initMultiplayerUI();
requestAnimationFrame(animate);
