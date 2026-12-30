import fs from 'node:fs';
import path from 'node:path';

// Bounding box covering Anand Nagar, Shrinagar, Baba Nagar, Vazirabad,
// Nanded Railway Station, Hospital Line, Bus Stand, Old Mondha, Hazur Sahib, Godavari River, and Degloor Naka.
const BBOX = {
  south: 19.132,
  west: 77.288,
  north: 19.185,
  east: 77.338,
};

const CENTER_LAT = (BBOX.south + BBOX.north) / 2;
const CENTER_LON = (BBOX.west + BBOX.east) / 2;
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LON = 111320 * Math.cos((CENTER_LAT * Math.PI) / 180);

function latLonToXZ(lat, lon) {
  const x = (lon - CENTER_LON) * METERS_PER_DEG_LON;
  const z = -(lat - CENTER_LAT) * METERS_PER_DEG_LAT;
  return [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
}

const LANDMARKS = [
  { id: 'anand_nagar', name: 'Anand Nagar', lat: 19.1765, lon: 77.3165, color: '#ffbe0b', type: 'zone' },
  { id: 'shrinagar', name: 'Shrinagar', lat: 19.1755, lon: 77.3025, color: '#fb5607', type: 'zone' },
  { id: 'baba_nagar', name: 'Baba Nagar', lat: 19.1695, lon: 77.3065, color: '#ff006e', type: 'zone' },
  { id: 'vazirabad', name: 'Vazirabad', lat: 19.1585, lon: 77.3110, color: '#8338ec', type: 'zone' },
  { id: 'railway_station', name: 'Hazur Sahib Nanded Railway Station', lat: 19.1613, lon: 77.3177, color: '#3a86ff', type: 'station' },
  { id: 'hospital_line', name: 'Hospital Line (Doctors Lane)', lat: 19.1595, lon: 77.3135, color: '#ef476f', type: 'hospital' },
  { id: 'bus_stand', name: 'Nanded Central Bus Stand', lat: 19.1567, lon: 77.3105, color: '#ff9f1c', type: 'bus' },
  { id: 'old_mondha', name: 'Old Mondha', lat: 19.1510, lon: 77.3185, color: '#06d6a0', type: 'market' },
  { id: 'hazur_sahib', name: 'Takht Sachkhand Sri Hazur Sahib', lat: 19.1475, lon: 77.3198, color: '#ffd166', type: 'temple' },
  { id: 'nagina_ghat', name: 'Nagina Ghat', lat: 19.1445, lon: 77.3175, color: '#38bdf8', type: 'ghat' },
  { id: 'nanded_fort', name: 'Nanded Fort (Nandagiri)', lat: 19.1425, lon: 77.3125, color: '#d97706', type: 'fort' },
  { id: 'kaleshwar_mandir', name: 'Kaleshwar Mandir', lat: 19.1360, lon: 77.2960, color: '#f59e0b', type: 'temple' },
  { id: 'srtm_university', name: 'SRTM University Campus', lat: 19.1340, lon: 77.2910, color: '#10b981', type: 'campus' },
  { id: 'nanded_airport', name: 'Shri Guru Gobind Singh Ji Airport', lat: 19.1815, lon: 77.3310, color: '#6366f1', type: 'airport' },
  { id: 'degloor_naka', name: 'Degloor Naka', lat: 19.1385, lon: 77.3170, color: '#ef476f', type: 'gate' },
  { id: 'iti_corner', name: 'ITI Corner', lat: 19.1665, lon: 77.3145, color: '#118ab2', type: 'chowk' },
  { id: 'shivaji_nagar', name: 'Shivaji Nagar', lat: 19.1640, lon: 77.3055, color: '#073b4c', type: 'zone' },
  { id: 'workshop_corner', name: 'Workshop Corner', lat: 19.1669, lon: 77.3095, color: '#f77f00', type: 'chowk' },
  { id: 'taroda_naka', name: 'Taroda Naka', lat: 19.1795, lon: 77.3115, color: '#fcbf49', type: 'gate' },
  { id: 'hingoli_gate', name: 'Hingoli Gate', lat: 19.1638, lon: 77.3168, color: '#00bbf9', type: 'gate' },
  { id: 'govardhan_ghat', name: 'Govardhan Ghat (Godavari)', lat: 19.1448, lon: 77.3185, color: '#00b4d8', type: 'ghat' },
];

const query = `
[out:json][timeout:60];
(
  way["highway"~"^(primary|secondary|tertiary|residential|unclassified|trunk)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["railway"="rail"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["waterway"~"^(river|riverbank)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["natural"="water"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["building"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
);
out body;
>;
out skel qt;
`;

async function fetchOSM() {
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];
  console.log('Fetching Nanded OpenStreetMap data (roads, railways, buildings)...');
  let res;
  for (const url of endpoints) {
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
          'User-Agent': 'RideForChai-NandedMapBuilder/1.0',
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (res.ok) break;
      console.warn(`${url} returned ${res.status}, trying next...`);
    } catch (e) {
      console.warn(`${url} failed: ${e.message}`);
    }
  }

  if (!res || !res.ok) {
    throw new Error(`Overpass API returned ${res?.status} ${res?.statusText}`);
  }

  const data = await res.json();
  const nodes = new Map();
  for (const el of data.elements) {
    if (el.type === 'node') {
      nodes.set(el.id, latLonToXZ(el.lat, el.lon));
    }
  }

  const roads = [];
  const railways = [];
  const buildings = [];
  const water = [];

  for (const el of data.elements) {
    if (el.type !== 'way' || !el.nodes || el.nodes.length < 2) continue;
    const pts = el.nodes.map((id) => nodes.get(id)).filter(Boolean);
    if (pts.length < 2) continue;

    if (el.tags?.highway) {
      const hw = el.tags.highway;
      const width =
        hw === 'trunk' || hw === 'primary' ? 16 :
        hw === 'secondary' ? 13 :
        hw === 'tertiary' ? 11 : 8;
      roads.push({
        name: el.tags.name || '',
        kind: hw,
        width,
        points: pts,
      });
    } else if (el.tags?.railway === 'rail') {
      railways.push({
        name: el.tags.name || 'Nanded Rail Line',
        points: pts,
      });
    } else if (el.tags?.waterway === 'river') {
      water.push({
        name: el.tags.name || 'Godavari River',
        kind: 'river',
        width: 115,
        points: pts,
      });
    } else if (el.tags?.waterway === 'riverbank' || el.tags?.natural === 'water') {
      water.push({
        name: el.tags.name || '',
        kind: 'polygon',
        points: pts,
      });
    } else if (el.tags?.building && pts.length >= 3) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, z] of pts) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      const w = Math.max(4, Math.min(45, maxX - minX));
      const d = Math.max(4, Math.min(45, maxZ - minZ));
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      const levels = Number(el.tags['building:levels']) || 0;
      const h = levels > 0 ? levels * 3.4 : 6 + ((el.id % 5) * 2.5);
      buildings.push([
        Math.round(cx * 10) / 10,
        Math.round(cz * 10) / 10,
        Math.round(w * 10) / 10,
        Math.round(d * 10) / 10,
        Math.round(h * 10) / 10,
      ]);
    }
  }

  const landmarks = LANDMARKS.map((lm) => {
    const [x, z] = latLonToXZ(lm.lat, lm.lon);
    return { ...lm, x, z };
  });

  const out = {
    meta: {
      city: 'Nanded',
      source: 'OpenStreetMap',
      center: { lat: CENTER_LAT, lon: CENTER_LON },
      boundsMeters: {
        minX: Math.round((BBOX.west - CENTER_LON) * METERS_PER_DEG_LON),
        maxX: Math.round((BBOX.east - CENTER_LON) * METERS_PER_DEG_LON),
        minZ: Math.round(-(BBOX.north - CENTER_LAT) * METERS_PER_DEG_LAT),
        maxZ: Math.round(-(BBOX.south - CENTER_LAT) * METERS_PER_DEG_LAT),
      },
      roadCount: roads.length,
      railwayCount: railways.length,
      buildingCount: buildings.length,
    },
    landmarks,
    roads,
    railways,
    buildings,
    water,
  };

  const outPath = path.resolve('public/data/nanded-map.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(out));
  console.log(`Saved Nanded map: ${roads.length} roads, ${railways.length} railways, ${buildings.length} buildings -> ${outPath}`);
}

fetchOSM().catch((err) => {
  console.error('Failed to fetch OSM data:', err.message);
  process.exit(1);
});
