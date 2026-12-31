import fs from 'node:fs';
import { FullMapModal } from '../src/game/FullMapModal.js';

const pubRaw = fs.readFileSync('public/data/nanded-map.json', 'utf8');
const distPath = 'dist/data/nanded-map.json';
if (fs.existsSync(distPath)) {
  const distRaw = fs.readFileSync(distPath, 'utf8');
  if (pubRaw !== distRaw) throw new Error('public/data/nanded-map.json and dist/data/nanded-map.json differ!');
}

const m = JSON.parse(pubRaw);
const b = m.meta.boundsMeters;
let outRoadPts = 0, outRailPts = 0, outWaterPts = 0, outBld = 0, outLm = 0;

for (const r of m.roads) {
  for (const [x, z] of r.points) {
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) outRoadPts++;
  }
}
for (const r of m.railways) {
  for (const [x, z] of r.points) {
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) outRailPts++;
  }
}
for (const w of m.water) {
  for (const [x, z] of w.points) {
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) outWaterPts++;
  }
}
for (const [cx, cz] of m.buildings) {
  if (cx < b.minX || cx > b.maxX || cz < b.minZ || cz > b.maxZ) outBld++;
}
for (const l of m.landmarks) {
  if (l.x < b.minX || l.x > b.maxX || l.z < b.minZ || l.z > b.maxZ) outLm++;
}

if (outRoadPts || outRailPts || outWaterPts || outBld || outLm) {
  throw new Error(`Out-of-bounds geometry: roads=${outRoadPts}, rail=${outRailPts}, water=${outWaterPts}, bld=${outBld}, lm=${outLm}`);
}

const gp = m.campuses?.govtPolytechnic;
if (!gp || !gp.boundary?.length || gp.buildings?.length !== 12) {
  throw new Error('Government Polytechnic Nanded campus geometry missing or incomplete!');
}

// Build road graph & test A* reachability to all landmarks
const roadSegments = [];
for (const road of m.roads) {
  const pts = road.points;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.5 || len > 1200) continue;
    roadSegments.push({
      x1, z1, x2, z2, len,
      oneway: road.oneway || null,
      access: road.access || null,
      nodeIdA: road.nodeIds?.[i] ?? null,
      nodeIdB: road.nodeIds?.[i + 1] ?? null,
    });
  }
}

const nodeMap = new Map();
const nodeCoords = new Map();
const keyFor = (x, z, nid) => (nid != null ? `osm:${nid}` : `pt:${Math.round(x / 3) * 3},${Math.round(z / 3) * 3}`);
for (const seg of roadSegments) {
  if (seg.access === 'private' || seg.access === 'no') continue;
  const k1 = keyFor(seg.x1, seg.z1, seg.nodeIdA);
  const k2 = keyFor(seg.x2, seg.z2, seg.nodeIdB);
  if (k1 === k2) continue;
  if (!nodeCoords.has(k1)) nodeCoords.set(k1, [seg.x1, seg.z1]);
  if (!nodeCoords.has(k2)) nodeCoords.set(k2, [seg.x2, seg.z2]);
  if (!nodeMap.has(k1)) nodeMap.set(k1, []);
  if (!nodeMap.has(k2)) nodeMap.set(k2, []);
  const ow = seg.oneway;
  if (ow === 'yes' || ow === '1' || ow === 'true') nodeMap.get(k1).push({ to: k2, seg });
  else if (ow === '-1') nodeMap.get(k2).push({ to: k1, seg });
  else {
    nodeMap.get(k1).push({ to: k2, seg });
    nodeMap.get(k2).push({ to: k1, seg });
  }
  seg.nodeKeyA = k1;
  seg.nodeKeyB = k2;
}

const noopEl = () => ({
  addEventListener: () => {},
  classList: { add: () => {}, remove: () => {} },
  getContext: () => ({}),
  parentElement: { getBoundingClientRect: () => ({ width: 800, height: 600 }) },
  value: '',
});
globalThis.document = { getElementById: noopEl, createElement: noopEl };
globalThis.window = { addEventListener: () => {} };

const mockWorld = {
  roads: m.roads,
  landmarks: m.landmarks,
  roadSegments,
  roadGraph: nodeMap,
  roadNodeCoords: nodeCoords,
  snapToNearestRoad(x, z) {
    let bestDist = Infinity, bestX = x, bestZ = z, bestSeg = null;
    for (const seg of roadSegments) {
      if (seg.access === 'private' || seg.access === 'no') continue;
      const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - seg.x1) * dx + (z - seg.z1) * dz) / l2));
      const px = seg.x1 + t * dx, pz = seg.z1 + t * dz;
      const d = Math.hypot(x - px, z - pz);
      if (d < bestDist) { bestDist = d; bestX = px; bestZ = pz; bestSeg = seg; }
    }
    return { x: bestX, z: bestZ, dist: bestDist, seg: bestSeg };
  },
};

const modal = new FullMapModal(mockWorld);
const startLm = m.landmarks.find((l) => l.id === 'vazirabad');
let routed = 0;
for (const lm of m.landmarks) {
  const path = modal.computeRoadPath(startLm.x, startLm.z, lm.x, lm.z);
  if (lm.id === 'vazirabad' || path.length > 2) routed++;
  else throw new Error(`Landmark unreachable via road graph: ${lm.name}`);
}

console.log(`PASS: ${m.roads.length} roads, ${m.buildings.length} buildings, ${gp.buildings.length} GP Nanded blocks, ${routed}/${m.landmarks.length} landmarks routed.`);
