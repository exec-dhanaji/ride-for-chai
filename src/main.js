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
let lastZone = '';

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
  gameMode = document.getElementById('mode-select').value;
  const spawnId = document.getElementById('spawn-select').value;
  const rivalCount = Number(document.getElementById('rivals-select').value) || 5;

  scene.background = new THREE.Color(isNight ? 0x0b1021 : 0x87ceeb);
  scene.fog = new THREE.Fog(isNight ? 0x0b1021 : 0x87ceeb, 180, 950);

  const hemi = new THREE.HemisphereLight(isNight ? 0x4b6cb7 : 0xffffff, 0x444444, isNight ? 0.7 : 1.15);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, isNight ? 0.55 : 0.9);
  dir.position.set(150, 300, 120);
  scene.add(dir);

  world = new NandedWorld(scene);
  await world.load(isNight);

  const spawnLm = world.landmarks.find((l) => l.id === spawnId) || world.landmarks[0];
  const spawnRoad = world.snapToNearestRoad(spawnLm.x, spawnLm.z);
  player = new ScooterEntity(GAME_CONFIG.riders[selectedRiderIndex], true);
  player.setPosition(spawnRoad.x, spawnRoad.z, 0);
  scene.add(player.group);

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

  // Spawn Parcel at a nearby-ish landmark road (not the spawn landmark)
  const otherLms = world.landmarks.filter((l) => l.id !== spawnLm.id);
  const parcelLm = otherLms[Math.floor(Math.random() * otherLms.length)];
  const dropLm = otherLms.filter((l) => l.id !== parcelLm.id)[0] || world.landmarks[0];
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

    const aiInput = {
      forward: true,
      backward: false,
      left: diff > 0.12,
      right: diff < -0.12,
      drift: Math.abs(diff) > 0.8,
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

    if (gameMode === 'race') {
      const dDrop = Math.hypot(parcel.carrier.x - dropoff.x, parcel.carrier.z - dropoff.z);
      if (dDrop < 11) {
        endMatch(parcel.carrier === player, `${parcel.carrier.config.name} delivered the Chai to ${dropoff.name}!`);
        return;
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

  // Traffic vehicle collisions
  if (player.stunTimer <= 0 && player.shieldTimer <= 0) {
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
}

function endMatch(playerWon, reason) {
  isPlaying = false;
  audio.playEvent(playerWon ? 'won' : 'lost');
  gameoverTitle.textContent = playerWon ? 'CHAI DELIVERED — YOU WON!' : 'MATCH OVER!';
  gameoverDesc.textContent = reason;
  gameoverModal.classList.remove('hidden');
}

function updateCamera() {
  const dist = (cameraMode === 0 ? 11 : -10) * cameraZoom;
  const height = 5.2 * cameraZoom;
  const cx = player.x - Math.sin(player.heading) * dist;
  const cz = player.z - Math.cos(player.heading) * dist;
  camera.position.lerp(new THREE.Vector3(cx, height, cz), 0.16);
  camera.lookAt(player.x, 1.8, player.z);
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
  const input = {
    forward: keys.has('KeyW') || keys.has('ArrowUp') || touchInput.forward,
    backward: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft') || touchInput.left,
    right: keys.has('KeyD') || keys.has('ArrowRight') || touchInput.right,
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };

  player.updatePhysics(dt, input, world.bounds, world);
  updateRivals(dt);
  world.update(dt, now);
  checkParcelAndPickups(now);

  if (gameMode === 'deathmatch') {
    matchTimeLeft -= dt;
    if (parcel.carrier) parcel.carrier.holdTime += dt;
    if (matchTimeLeft <= 0) {
      const all = [player, ...rivals].sort((a, b) => b.holdTime - a.holdTime);
      endMatch(all[0] === player, `${all[0].config.name} held the Chai for ${Math.round(all[0].holdTime)}s!`);
    }
  }

  // HUD Updates
  const zone = world.getNearestZone(player.x, player.z);
  if (zone !== lastZone) {
    lastZone = zone;
    zoneBadge.textContent = `NANDED · ${zone}`;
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

  updateCamera();
  minimap.render(player, rivals, world, parcel, dropoff);
  renderer.render(scene, camera);
}

// Event Listeners
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (!isPlaying) return;
  if (e.code === 'Space') {
    e.preventDefault();
    triggerHitAction(player);
    if (player.heldItem) {
      player.heldItem = null;
      powerupPill.classList.add('hidden');
    }
  } else if (e.code === 'KeyC') {
    cameraMode = (cameraMode + 1) % 2;
  } else if (e.code === 'KeyV') {
    cameraZoom = cameraZoom === 1 ? 1.45 : cameraZoom === 1.45 ? 0.75 : 1;
  } else if (e.code === 'KeyM') {
    const muted = audio.toggleMute();
    showAlert(muted ? 'AUDIO MUTED' : 'AUDIO ON');
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    isPlaying = false;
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
