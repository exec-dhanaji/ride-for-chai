import fs from 'node:fs';
import path from 'node:path';

// Bounding box covering Anand Nagar, Shrinagar, Airport, Vazirabad, Railway Station,
// Old Mondha, Hazur Sahib, Nanded Fort, Nagina Ghat, Degloor Naka, Kaleshwar Mandir,
// SRTM University, and Asna Bridge (NH-161/NH-361).
const BBOX = {
  south: 19.102,
  west: 77.282,
  north: 19.196,
  east: 77.355,
};

const CENTER_LAT = (BBOX.south + BBOX.north) / 2;
const CENTER_LON = (BBOX.west + BBOX.east) / 2;
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LON = 111320 * Math.cos((CENTER_LAT * Math.PI) / 180);
const BOUNDS = {
  minX: Math.round((BBOX.west - CENTER_LON) * METERS_PER_DEG_LON),
  maxX: Math.round((BBOX.east - CENTER_LON) * METERS_PER_DEG_LON),
  minZ: Math.round(-(BBOX.north - CENTER_LAT) * METERS_PER_DEG_LAT),
  maxZ: Math.round(-(BBOX.south - CENTER_LAT) * METERS_PER_DEG_LAT),
};

function latLonToXZ(lat, lon) {
  const x = (lon - CENTER_LON) * METERS_PER_DEG_LON;
  const z = -(lat - CENTER_LAT) * METERS_PER_DEG_LAT;
  return [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
}

const LANDMARKS = [
  // Neighborhoods & Zones
  { id: 'anand_nagar', name: 'Anand Nagar', lat: 19.1765, lon: 77.3165, color: '#ffbe0b', type: 'zone', category: 'Neighborhood' },
  { id: 'shrinagar', name: 'Shrinagar', lat: 19.1755, lon: 77.3025, color: '#fb5607', type: 'zone', category: 'Neighborhood' },
  { id: 'baba_nagar', name: 'Baba Nagar', lat: 19.1695, lon: 77.3065, color: '#ff006e', type: 'zone', category: 'Neighborhood' },
  { id: 'vazirabad', name: 'Vazirabad', lat: 19.1585, lon: 77.3110, color: '#8338ec', type: 'zone', category: 'Neighborhood' },
  { id: 'shivaji_nagar', name: 'Shivaji Nagar', lat: 19.1640, lon: 77.3055, color: '#073b4c', type: 'zone', category: 'Neighborhood' },
  { id: 'degloor_naka', name: 'Degloor Naka', lat: 19.1385, lon: 77.3170, color: '#ef476f', type: 'gate', category: 'Neighborhood' },

  // Transport Stops
  { id: 'railway_station', name: 'Hazur Sahib Nanded Railway Station', lat: 19.1613, lon: 77.3177, color: '#3a86ff', type: 'station', category: 'Transport' },
  { id: 'bus_stand', name: 'Nanded Central Bus Stand', lat: 19.15941, lon: 77.30612, color: '#ff9f1c', type: 'bus', category: 'Transport' },
  { id: 'nanded_airport', name: 'Shri Guru Gobind Singh Ji Airport', lat: 19.1830, lon: 77.3220, color: '#6366f1', type: 'airport', category: 'Transport' },

  // Bridges & Flyovers (all major verified OSM bridges & flyovers in Nanded)
  { id: 'asna_bridge', name: 'Asna Bridge (NH-161 / NH-361)', lat: 19.18112, lon: 77.34855, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'hingoli_gate_flyover', name: 'Hingoli Gate Flyover', lat: 19.16043, lon: 77.31614, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'vazirabad_bridge', name: 'Vazirabad Road Bridge (ROB)', lat: 19.15990, lon: 77.30673, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'station_road_rob', name: 'Station Road / Bafna Bridge', lat: 19.16160, lon: 77.32286, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'govardhan_bridge', name: 'Govardhan Ghat Godavari Bridge', lat: 19.14426, lon: 77.31785, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'new_godavari_bridge', name: 'New Godavari River Bridge (Kautha Rd)', lat: 19.14665, lon: 77.30816, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'sh44_godavari_bridge', name: 'SH-44 Godavari Bridge (East)', lat: 19.14611, lon: 77.34037, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'vishnupuri_flyover', name: 'NH-50 / NH-361 Vishnupuri Flyover', lat: 19.11186, lon: 77.29099, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'bypass_flyover_ne', name: 'NH-61 / NH-361 Bypass Flyover (North-East)', lat: 19.19422, lon: 77.34094, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },
  { id: 'bypass_flyover_east', name: 'NH-161 / NH-361 Bypass Bridge (East)', lat: 19.17030, lon: 77.34941, color: '#0ea5e9', type: 'bridge', category: 'Bridge' },

  // Chowks, Roads & Statues
  { id: 'iti_corner', name: 'ITI Corner', lat: 19.1665, lon: 77.3145, color: '#118ab2', type: 'chowk', category: 'Chowk & Road' },
  { id: 'bafna_t_point', name: 'Bafna T-Point (Bafna Chowk)', lat: 19.1578, lon: 77.3225, color: '#118ab2', type: 'chowk', category: 'Chowk & Road' },
  { id: 'hospital_line', name: 'Hospital Line (Doctors Lane)', lat: 19.1595, lon: 77.3135, color: '#ef476f', type: 'hospital', category: 'Chowk & Road' },
  { id: 'shivaji_statue', name: 'Chhatrapati Shivaji Maharaj Statue', lat: 19.15606, lon: 77.31059, color: '#f59e0b', type: 'landmark', category: 'Landmark' },
  { id: 'maharana_pratap_statue', name: 'Maharana Pratap Statue', lat: 19.17101, lon: 77.32197, color: '#f59e0b', type: 'landmark', category: 'Landmark' },

  // Riverfronts & Heritage Landmarks
  { id: 'nagina_ghat', name: 'Nagina Ghat', lat: 19.1455, lon: 77.3185, color: '#38bdf8', type: 'ghat', category: 'Riverfront' },
  { id: 'nanded_fort', name: 'Nanded Fort (Nandagiri)', lat: 19.14161, lon: 77.32477, color: '#d97706', type: 'fort', category: 'Landmark' },
  { id: 'clock_tower', name: 'Clock Tower', lat: 19.14838, lon: 77.31939, color: '#d97706', type: 'landmark', category: 'Landmark' },
  { id: 'shankarao_museum', name: 'Shankarao Chavan Museum', lat: 19.16858, lon: 77.30937, color: '#d97706', type: 'landmark', category: 'Landmark' },

  // Religious Places
  { id: 'hazur_sahib', name: 'Takht Sachkhand Sri Hazur Sahib', lat: 19.15238, lon: 77.31896, color: '#ffd166', type: 'temple', category: 'Religious' },
  { id: 'kaleshwar_mandir', name: 'Kaleshwar Mandir', lat: 19.11988, lon: 77.28393, color: '#f59e0b', type: 'temple', category: 'Religious' },
  { id: 'balaji_temple', name: 'Balaji Temple', lat: 19.16153, lon: 77.29908, color: '#f59e0b', type: 'temple', category: 'Religious' },
  { id: 'sai_baba_temple', name: 'Sai Baba Temple', lat: 19.18577, lon: 77.31047, color: '#f59e0b', type: 'temple', category: 'Religious' },

  // Markets & Verified Food Spots
  { id: 'old_mondha', name: 'Old Mondha Market', lat: 19.1510, lon: 77.3185, color: '#06d6a0', type: 'market', category: 'Market' },
  { id: 'haldirams', name: "Haldiram's (Bhagya Nagar)", lat: 19.16633, lon: 77.30532, color: '#f97316', type: 'food', category: 'Food & Shop' },
  { id: 'cottage_coffee', name: 'Cottage Coffee', lat: 19.17620, lon: 77.31038, color: '#f97316', type: 'food', category: 'Food & Shop' },
  { id: 'andhra_idli', name: 'Andhra Idli Center', lat: 19.17549, lon: 77.31211, color: '#f97316', type: 'food', category: 'Food & Shop' },

  // Schools & Colleges
  { id: 'govt_polytechnic', name: 'Government Polytechnic Nanded', lat: 19.16928, lon: 77.30975, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'srtm_university', name: 'SRTM University Campus', lat: 19.1065, lon: 77.2915, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'sggs_college', name: 'SGGS Institute of Engineering & Technology', lat: 19.11167, lon: 77.29299, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'mgm_college', name: 'MGM College of Engineering', lat: 19.17981, lon: 77.32555, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'yeshwant_college', name: 'Yeshwant College', lat: 19.17117, lon: 77.30894, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'nsb_college', name: 'NSB College', lat: 19.14941, lon: 77.31257, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'peoples_college', name: "People's College (Sneh Nagar)", lat: 19.1731, lon: 77.2983, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'agri_college', name: 'Nanded Agricultural College', lat: 19.17530, lon: 77.29541, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'law_college', name: 'Narayanrao Chavan Law College', lat: 19.16921, lon: 77.30934, color: '#10b981', type: 'campus', category: 'Education' },
  { id: 'kv_nanded', name: 'Kendriya Vidyalaya SCR Nanded', lat: 19.18737, lon: 77.31745, color: '#10b981', type: 'school', category: 'Education' },
  { id: 'nagarjuna_school', name: 'Nagarjuna Public School', lat: 19.13272, lon: 77.30167, color: '#10b981', type: 'school', category: 'Education' },

  // Hospitals
  { id: 'gmc_vazirabad', name: 'Dr. Shankarrao Chavan Govt Medical College & Hospital (Vazirabad)', lat: 19.15648, lon: 77.31310, color: '#ef476f', type: 'hospital', category: 'Hospital' },
  { id: 'gmc_vishnupuri', name: 'Dr. Shankarrao Chavan Govt Medical College (Vishnupuri)', lat: 19.1105, lon: 77.2908, color: '#ef476f', type: 'hospital', category: 'Hospital' },
  { id: 'sggs_hospital', name: 'SGGS Memorial Government Hospital', lat: 19.15540, lon: 77.31177, color: '#ef476f', type: 'hospital', category: 'Hospital' },
  { id: 'global_hospital', name: 'Global Super Speciality Hospital', lat: 19.16854, lon: 77.30651, color: '#ef476f', type: 'hospital', category: 'Hospital' },
  { id: 'godavari_hospital', name: 'Godavari Hospital', lat: 19.16181, lon: 77.31761, color: '#ef476f', type: 'hospital', category: 'Hospital' },
  { id: 'railway_hospital', name: 'Railway Hospital Nanded', lat: 19.16015, lon: 77.31515, color: '#ef476f', type: 'hospital', category: 'Hospital' },

  // Government Offices
  { id: 'sp_office', name: 'SP Office Nanded', lat: 19.15457, lon: 77.30903, color: '#64748b', type: 'government', category: 'Government' },
  { id: 'property_reg_office', name: 'Property Registration Office', lat: 19.16836, lon: 77.30807, color: '#64748b', type: 'government', category: 'Government' },
  { id: 'talathi_office', name: 'Talathi Office', lat: 19.17507, lon: 77.31377, color: '#64748b', type: 'government', category: 'Government' },
  { id: 'social_justice_office', name: 'Dr. Babasaheb Ambedkar Social Justice Building', lat: 19.17508, lon: 77.33408, color: '#64748b', type: 'government', category: 'Government' },
  { id: 'lic_office', name: 'LIC Divisional Office', lat: 19.17045, lon: 77.32164, color: '#64748b', type: 'government', category: 'Government' },
];

const UNCONFIRMED_PLACES = [
  {
    name: 'Pagal Chai',
    reason: 'Ambiguous branch location across sources (Justdial lists Anand Nagar Chowk / Bhagya Nagar Road; another local reference mentions Tilak Nagar Corner) and no verified OSM node.',
  },
  {
    name: 'Bafna Gurudwara',
    reason: 'No Gurudwara named "Bafna Gurudwara" is confirmed in OSM or official listings; Bafna T-Point (Bafna Chowk) and Takht Sachkhand Sri Hazur Sahib are mapped separately.',
  },
  {
    name: 'District Collector Office (Collectorate), Vazirabad',
    reason: 'Street address confirmed on Railway Station Road, Vazirabad (opposite BSNL Office), but exact building GPS coordinates are not mapped on OSM.',
  },
  {
    name: 'N.E.S. Science College (Sneh Nagar)',
    reason: 'Address confirmed in Sneh Nagar, but exact campus entrance coordinates on OSM need confirmation against Nanded Education Society campus.',
  },
];

const query = `
[out:json][timeout:60];
(
  way["highway"~"^(trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|living_street|service)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["railway"="rail"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["waterway"~"^(river|riverbank)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["natural"="water"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["building"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  way["amenity"="college"](19.167,77.309,19.1725,77.3145);
  way["man_made"="water_tower"](19.167,77.309,19.1725,77.3145);
  nwr["amenity"~"^(university|college|school|hospital|clinic|doctors|pharmacy|place_of_worship|bus_station|bank|fuel|police|fire_station|post_office|marketplace|library|restaurant|cafe|fast_food|cinema|theatre|community_centre|townhall|parking|toilets)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  nwr["shop"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  nwr["tourism"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  nwr["historic"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  nwr["leisure"~"^(park|garden|playground|pitch|sports_centre|stadium|sports_hall)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  nwr["office"~"^(government|company|administrative)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  nwr["public_transport"~"^(station|stop_position|platform)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  nwr["railway"~"^(station|halt|tram_stop)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
  nwr["man_made"~"^(bridge|water_tower)$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
);
out body center;
>;
out skel qt;
`;

function round1(v) {
  return Math.round(v * 10) / 10;
}

function getPlaceCategory(tags = {}) {
  if (tags.amenity) return tags.amenity.replaceAll('_', ' ');
  if (tags.shop) return 'shop';
  if (tags.tourism) return tags.tourism.replaceAll('_', ' ');
  if (tags.historic) return tags.historic.replaceAll('_', ' ');
  if (tags.leisure) return tags.leisure.replaceAll('_', ' ');
  if (tags.office) return tags.office.replaceAll('_', ' ');
  if (tags.public_transport) return tags.public_transport.replaceAll('_', ' ');
  if (tags.railway) return tags.railway.replaceAll('_', ' ');
  if (tags.man_made) return tags.man_made.replaceAll('_', ' ');
  return '';
}

function getPlaceColor(tags = {}) {
  if (tags.amenity === 'place_of_worship' || tags.religion) return '#f59e0b';
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic' || tags.healthcare) return '#ef476f';
  if (tags.amenity === 'college' || tags.amenity === 'school' || tags.amenity === 'university') return '#10b981';
  if (tags.shop || tags.amenity === 'restaurant' || tags.amenity === 'cafe' || tags.amenity === 'fast_food') return '#f97316';
  if (tags.railway || tags.public_transport || tags.amenity === 'bus_station') return '#3a86ff';
  if (tags.historic || tags.tourism) return '#d97706';
  return '#38bdf8';
}

function clipSegmentToBounds(x0, z0, x1, z1, bounds, id0 = null, id1 = null) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  let t0 = 0;
  let t1 = 1;
  const checks = [
    [-dx, x0 - bounds.minX],
    [dx, bounds.maxX - x0],
    [-dz, z0 - bounds.minZ],
    [dz, bounds.maxZ - z0],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return [
    [round1(x0 + t0 * dx), round1(z0 + t0 * dz), t0 === 0 ? id0 : null],
    [round1(x0 + t1 * dx), round1(z0 + t1 * dz), t1 === 1 ? id1 : null],
  ];
}

function clipPolylineToBounds(points, bounds, nodeIds = null) {
  const result = [];
  let currentPts = null;
  let currentIds = null;
  for (let i = 0; i < points.length - 1; i++) {
    const seg = clipSegmentToBounds(
      points[i][0], points[i][1],
      points[i + 1][0], points[i + 1][1],
      bounds,
      nodeIds ? nodeIds[i] : null,
      nodeIds ? nodeIds[i + 1] : null
    );
    if (!seg) {
      if (currentPts && currentPts.length >= 2) result.push({ points: currentPts, nodeIds: currentIds });
      currentPts = null;
      currentIds = null;
      continue;
    }
    const [a, b] = seg;
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segLen < 0.5 || segLen > 1200) continue;
    if (!currentPts) {
      currentPts = [[a[0], a[1]], [b[0], b[1]]];
      currentIds = [a[2], b[2]];
    } else {
      const last = currentPts[currentPts.length - 1];
      if (Math.hypot(last[0] - a[0], last[1] - a[1]) <= 0.25) {
        currentPts.push([b[0], b[1]]);
        currentIds.push(b[2]);
      } else {
        if (currentPts.length >= 2) result.push({ points: currentPts, nodeIds: currentIds });
        currentPts = [[a[0], a[1]], [b[0], b[1]]];
        currentIds = [a[2], b[2]];
      }
    }
  }
  if (currentPts && currentPts.length >= 2) result.push({ points: currentPts, nodeIds: currentIds });
  return result;
}

function clipPolygonToBounds(points, bounds) {
  const edges = [
    { inside: ([x]) => x >= bounds.minX, intersect: ([x1, z1], [x2, z2]) => [bounds.minX, z1 + ((z2 - z1) * (bounds.minX - x1)) / (x2 - x1)] },
    { inside: ([x]) => x <= bounds.maxX, intersect: ([x1, z1], [x2, z2]) => [bounds.maxX, z1 + ((z2 - z1) * (bounds.maxX - x1)) / (x2 - x1)] },
    { inside: ([, z]) => z >= bounds.minZ, intersect: ([x1, z1], [x2, z2]) => [x1 + ((x2 - x1) * (bounds.minZ - z1)) / (z2 - z1), bounds.minZ] },
    { inside: ([, z]) => z <= bounds.maxZ, intersect: ([x1, z1], [x2, z2]) => [x1 + ((x2 - x1) * (bounds.maxZ - z1)) / (z2 - z1), bounds.maxZ] },
  ];
  let output = points.slice(0, -1);
  for (const edge of edges) {
    if (output.length === 0) return [];
    const input = output;
    output = [];
    let s = input[input.length - 1];
    for (const e of input) {
      if (edge.inside(e)) {
        if (!edge.inside(s)) output.push(edge.intersect(s, e));
        output.push(e);
      } else if (edge.inside(s)) {
        output.push(edge.intersect(s, e));
      }
      s = e;
    }
  }
  if (output.length < 3) return [];
  const rounded = output.map(([x, z]) => [round1(x), round1(z)]);
  rounded.push([...rounded[0]]);
  return rounded;
}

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
  const places = [];
  const placeIds = new Set();
  for (const el of data.elements) {
    if (el.type === 'node') {
      nodes.set(el.id, latLonToXZ(el.lat, el.lon));
    }
    const category = getPlaceCategory(el.tags);
    const name = el.tags?.name || el.tags?.['name:en'] || el.tags?.official_name || el.tags?.brand;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!category || !name || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const id = `osm_${el.type}_${el.id}`;
    if (placeIds.has(id)) continue;
    const [x, z] = latLonToXZ(lat, lon);
    if (x < BOUNDS.minX || x > BOUNDS.maxX || z < BOUNDS.minZ || z > BOUNDS.maxZ) continue;
    placeIds.add(id);
    places.push({
      id,
      name,
      lat,
      lon,
      x,
      z,
      category,
      type: el.tags.amenity || el.tags.shop || el.tags.tourism || el.tags.historic || el.tags.leisure || el.tags.office || el.tags.public_transport || el.tags.railway || el.tags.man_made || 'place',
      color: getPlaceColor(el.tags),
      source: 'OpenStreetMap',
    });
  }

  const boundsMeters = BOUNDS;

  const roads = [];
  const railways = [];
  const buildings = [];
  const water = [];
  let gpCampusBoundary = null;
  let gpWaterTower = null;
  const gpCandidateBuildings = [];

  for (const el of data.elements) {
    if (el.type !== 'way' || !el.nodes || el.nodes.length < 2) continue;
    const pts = [];
    const nIds = [];
    for (const id of el.nodes) {
      const coord = nodes.get(id);
      if (coord) {
        pts.push(coord);
        nIds.push(id);
      }
    }
    if (pts.length < 2) continue;

    if (el.tags?.amenity === 'college' && /Government Polytechnic/i.test(el.tags.name || '') && pts.length >= 4) {
      gpCampusBoundary = pts.map(([x, z]) => [round1(x), round1(z)]);
      continue;
    }
    if (el.tags?.man_made === 'water_tower' && pts.length >= 4) {
      gpWaterTower = pts.map(([x, z]) => [round1(x), round1(z)]);
      continue;
    }

    if (el.tags?.highway) {
      const hw = el.tags.highway;
      const width =
        hw === 'trunk' || hw === 'primary' ? 16 :
        hw === 'trunk_link' || hw === 'primary_link' || hw === 'secondary' ? 13 :
        hw === 'secondary_link' || hw === 'tertiary' || hw === 'tertiary_link' ? 11 :
        hw === 'living_street' || hw === 'service' ? 6.5 : 8;
      for (const clipped of clipPolylineToBounds(pts, boundsMeters, nIds)) {
        roads.push({
          name: el.tags.name || '',
          kind: hw,
          width,
          oneway: el.tags.oneway || undefined,
          access: el.tags.access || undefined,
          lanes: Number(el.tags.lanes) || undefined,
          bridge: el.tags.bridge === 'yes',
          tunnel: el.tags.tunnel === 'yes' || undefined,
          nodeIds: clipped.nodeIds,
          points: clipped.points,
        });
      }
    } else if (el.tags?.railway === 'rail') {
      for (const clipped of clipPolylineToBounds(pts, boundsMeters)) {
        railways.push({
          name: el.tags.name || 'Nanded Rail Line',
          points: clipped.points,
        });
      }
    } else if (el.tags?.waterway || el.tags?.natural === 'water') {
      const first = pts[0], last = pts[pts.length - 1];
      const isClosed = pts.length >= 4 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 15;
      if (isClosed) {
        const poly = clipPolygonToBounds(pts, boundsMeters);
        if (poly.length >= 4) water.push({ points: poly });
      } else {
        for (const clipped of clipPolylineToBounds(pts, boundsMeters)) {
          water.push({ points: clipped.points });
        }
      }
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
      if (cx < boundsMeters.minX || cx > boundsMeters.maxX || cz < boundsMeters.minZ || cz > boundsMeters.maxZ) {
        continue;
      }
      const levels = Number(el.tags['building:levels']) || 0;
      const h = levels > 0 ? levels * 3.4 : 6 + ((el.id % 5) * 2.5);
      if (el.tags.building === 'college') {
        gpCandidateBuildings.push({
          id: el.id,
          cx: round1(cx),
          cz: round1(cz),
          height: round1(levels > 0 ? levels * 3.4 : 10.5),
          points: pts.map(([x, z]) => [round1(x), round1(z)]),
        });
      } else {
        buildings.push([
          round1(cx),
          round1(cz),
          round1(w),
          round1(d),
          round1(h),
        ]);
      }
    }
  }

  // Filter college buildings strictly inside Government Polytechnic campus boundary
  let gpCampus = null;
  if (gpCampusBoundary) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of gpCampusBoundary) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const campusBuildings = [];
    for (const b of gpCandidateBuildings) {
      if (b.cx >= minX && b.cx <= maxX && b.cz >= minZ && b.cz <= maxZ) {
        campusBuildings.push({ id: b.id, height: b.height, points: b.points });
      } else {
        // Other college buildings outside GP Nanded remain normal city buildings
        let bMinX = Infinity, bMaxX = -Infinity, bMinZ = Infinity, bMaxZ = -Infinity;
        for (const [x, z] of b.points) {
          if (x < bMinX) bMinX = x; if (x > bMaxX) bMaxX = x;
          if (z < bMinZ) bMinZ = z; if (z > bMaxZ) bMaxZ = z;
        }
        buildings.push([
          b.cx, b.cz,
          round1(Math.max(4, Math.min(45, bMaxX - bMinX))),
          round1(Math.max(4, Math.min(45, bMaxZ - bMinZ))),
          b.height,
        ]);
      }
    }
    const [ex, ez] = latLonToXZ(19.1692804, 77.3097484);
    gpCampus = {
      name: 'Government Polytechnic Nanded',
      address: 'Veer Savarkar Marg, Baba Nagar, Nanded - 431602',
      entrance: [ex, ez],
      boundary: gpCampusBoundary,
      buildings: campusBuildings,
      waterTower: gpWaterTower,
      missingFromOSM: [
        'Individual block names (Admin, Civil, Mechanical, Electrical, IT, Central Workshop, Central Library, Boys Hostel, Girls Hostel)',
        'Cricket Ground and Kho-Kho Ground boundary polygons',
        'Dedicated parking bay polygons and secondary pedestrian gate locations',
      ],
    };
  }

  const landmarks = LANDMARKS.map((lm) => {
    const [x, z] = latLonToXZ(lm.lat, lm.lon);
    return { ...lm, x, z };
  });

  // Avoid displaying the same real place twice when it is both a curated
  // landmark and an OSM feature, or when OSM maps it as both a node and a way.
  const curatedNames = new Set(landmarks.map((lm) => lm.name.trim().toLowerCase()));
  const uniquePlaces = [];
  const byName = new Map();
  for (const place of places) {
    const nameKey = place.name.trim().toLowerCase();
    if (curatedNames.has(nameKey)) continue;
    const siblings = byName.get(nameKey) || [];
    if (siblings.some((p) => Math.hypot(p.x - place.x, p.z - place.z) < 35)) continue;
    siblings.push(place);
    byName.set(nameKey, siblings);
    uniquePlaces.push(place);
  }

  const out = {
    meta: {
      city: 'Nanded',
      source: 'OpenStreetMap',
      fetchedAt: new Date().toISOString(),
      attribution: '© OpenStreetMap contributors (ODbL) — https://www.openstreetmap.org/copyright',
      center: { lat: CENTER_LAT, lon: CENTER_LON },
      boundsMeters,
      roadCount: roads.length,
      railwayCount: railways.length,
      buildingCount: buildings.length,
      landmarkCount: landmarks.length,
      placeCount: uniquePlaces.length,
      unconfirmedPlaces: UNCONFIRMED_PLACES,
    },
    landmarks,
    places: uniquePlaces,
    roads,
    railways,
    buildings,
    water,
    campuses: gpCampus ? { govtPolytechnic: gpCampus } : undefined,
  };

  const outPath = path.resolve('public/data/nanded-map.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(out));
  console.log(`Saved Nanded map: ${roads.length} roads, ${railways.length} railways, ${buildings.length} buildings, ${uniquePlaces.length} searchable places -> ${outPath}`);
}

fetchOSM().catch((err) => {
  console.error('Failed to fetch OSM data:', err.message);
  process.exit(1);
});
