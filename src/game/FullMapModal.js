export class FullMapModal {
  constructor(world, onSelectRoute, onClearRoute) {
    this.world = world;
    this.onSelectRoute = onSelectRoute;
    this.onClearRoute = onClearRoute;

    this.modal = document.getElementById('fullmap-modal');
    this.canvas = document.getElementById('fullmap-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.infoEl = document.getElementById('fullmap-route-info');
    this.searchEl = document.getElementById('fullmap-search');

    this.isOpen = false;
    this.camX = 0;
    this.camZ = 0;
    this.zoom = 0.16;
    this.targetCamX = 0;
    this.targetCamZ = 0;
    this.targetZoom = 0.16;
    this.velX = 0;
    this.velZ = 0;

    this.dragging = false;
    this.dragDist = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.lastMoveTime = 0;
    this.rafId = null;
    this.lastFrameTime = 0;

    this.routePath = null;
    this.routeTarget = null;
    this.player = null;
    this.parcel = null;
    this.dropoff = null;

    this.roadBBoxes = this.precomputeRoadBBoxes();
    this.bindEvents();
  }

  precomputeRoadBBoxes() {
    if (!this.world?.roads) return [];
    return this.world.roads.map((road) => {
      const pts = road.points;
      if (!pts || pts.length < 2) return null;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const x = pts[i][0];
        const z = pts[i][1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      return {
        road,
        minX,
        maxX,
        minZ,
        maxZ,
        isPrimary: road.kind === 'trunk' || road.kind === 'primary',
        isSecondary: road.kind === 'secondary' || road.kind === 'tertiary',
      };
    }).filter(Boolean);
  }

  bindEvents() {
    document.getElementById('fullmap-close-btn').addEventListener('click', () => this.close());
    document.getElementById('fullmap-zoom-in').addEventListener('click', () => this.zoomAt(1.4, this.canvas.width * 0.5, this.canvas.height * 0.5));
    document.getElementById('fullmap-zoom-out').addEventListener('click', () => this.zoomAt(0.7, this.canvas.width * 0.5, this.canvas.height * 0.5));
    document.getElementById('fullmap-center-btn').addEventListener('click', () => {
      if (this.player) {
        this.targetCamX = this.player.x;
        this.targetCamZ = this.player.z;
        this.velX = 0;
        this.velZ = 0;
      }
    });
    document.getElementById('fullmap-clear-btn').addEventListener('click', () => {
      this.routePath = null;
      this.routeTarget = null;
      this.infoEl.textContent = 'Click any landmark or road on the Nanded map to navigate';
      if (this.onClearRoute) this.onClearRoute();
    });

    if (this.searchEl) {
      this.searchEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.searchAndSelect(e.target.value);
          e.target.blur();
        }
      });
      this.searchEl.addEventListener('change', (e) => {
        this.searchAndSelect(e.target.value);
      });
    }

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.dragDist = 0;
      this.velX = 0;
      this.velZ = 0;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.lastMoveTime = performance.now();
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isOpen || !this.dragging) return;
      const now = performance.now();
      const dt = Math.max(0.004, (now - this.lastMoveTime) / 1000);
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.lastMoveTime = now;
      this.dragDist += Math.hypot(dx, dy);

      const wx = -dx / this.zoom;
      const wz = -dy / this.zoom;
      this.targetCamX += wx;
      this.targetCamZ += wz;
      this.camX = this.targetCamX;
      this.camZ = this.targetCamZ;
      this.velX = (wx / dt) * 0.35;
      this.velZ = (wz / dt) * 0.35;
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.isOpen || !this.dragging) return;
      this.dragging = false;
      if (this.dragDist < 6) {
        this.velX = 0;
        this.velZ = 0;
        this.handleMapClick(e);
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.22 : 0.82;
      this.zoomAt(factor, sx, sy);
    }, { passive: false });
  }

  zoomAt(factor, sx, sy) {
    const [wxBefore, wzBefore] = this.screenToWorld(sx, sy, this.targetCamX, this.targetCamZ, this.targetZoom);
    const nextZoom = Math.max(0.055, Math.min(1.6, this.targetZoom * factor));
    const cx = this.canvas.width * 0.5;
    const cy = this.canvas.height * 0.5;
    this.targetZoom = nextZoom;
    this.targetCamX = wxBefore - (sx - cx) / nextZoom;
    this.targetCamZ = wzBefore - (sy - cy) / nextZoom;
  }

  open(player, parcel, dropoff, routeTarget = null, routePath = null, missionRoutePath = null, missionColor = '#ffbe0b') {
    this.player = player;
    this.parcel = parcel;
    this.dropoff = dropoff;
    this.routeTarget = routeTarget;
    this.routePath = routePath;
    this.missionRoutePath = missionRoutePath;
    this.missionColor = missionColor;
    if (player) {
      this.camX = player.x;
      this.camZ = player.z;
      this.targetCamX = player.x;
      this.targetCamZ = player.z;
    }
    this.velX = 0;
    this.velZ = 0;
    this.isOpen = true;
    this.modal.classList.remove('hidden');
    this.resizeCanvas();
    this.startLoop();
  }

  close() {
    this.isOpen = false;
    this.dragging = false;
    this.modal.classList.add('hidden');
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  startLoop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      if (!this.isOpen) return;
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      if (!this.dragging) {
        if (Math.hypot(this.velX, this.velZ) > 1) {
          this.targetCamX += this.velX * dt;
          this.targetCamZ += this.velZ * dt;
          const friction = Math.exp(-6.5 * dt);
          this.velX *= friction;
          this.velZ *= friction;
        }
        const alpha = 1 - Math.exp(-14 * dt);
        this.camX += (this.targetCamX - this.camX) * alpha;
        this.camZ += (this.targetCamZ - this.camZ) * alpha;
      }
      const zoomAlpha = 1 - Math.exp(-16 * dt);
      this.zoom += (this.targetZoom - this.zoom) * zoomAlpha;

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  resizeCanvas() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = Math.max(320, Math.floor(rect.width));
    this.canvas.height = Math.max(260, Math.floor(rect.height));
  }

  screenToWorld(sx, sy, cxWorld = this.camX, czWorld = this.camZ, z = this.zoom) {
    const cx = this.canvas.width * 0.5;
    const cy = this.canvas.height * 0.5;
    return [
      cxWorld + (sx - cx) / z,
      czWorld + (sy - cy) / z,
    ];
  }

  worldToScreen(wx, wz) {
    const cx = this.canvas.width * 0.5;
    const cy = this.canvas.height * 0.5;
    return [
      cx + (wx - this.camX) * this.zoom,
      cy + (wz - this.camZ) * this.zoom,
    ];
  }

  searchAndSelect(query) {
    if (!this.world || !query) return;
    const q = query.trim().toLowerCase();
    const lm = this.world.landmarks.find((l) => l.name.toLowerCase().includes(q));
    if (lm) {
      this.targetCamX = lm.x;
      this.targetCamZ = lm.z;
      this.selectDestination(lm.x, lm.z, lm.name);
      return;
    }
    const place = (this.world.places || []).find((p) => p.name.toLowerCase() === q) ||
      (this.world.places || []).find((p) => p.name.toLowerCase().includes(q));
    if (place) {
      this.targetCamX = place.x;
      this.targetCamZ = place.z;
      this.selectDestination(place.x, place.z, place.name);
      return;
    }
    const road = this.world.roads.find((r) => r.name && r.name.toLowerCase().includes(q) && r.points?.length);
    if (road) {
      const mid = road.points[Math.floor(road.points.length / 2)];
      this.targetCamX = mid[0];
      this.targetCamZ = mid[1];
      this.selectDestination(mid[0], mid[1], road.name);
    }
  }

  handleMapClick(e) {
    if (!this.world) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const [wx, wz] = this.screenToWorld(sx, sy);

    let bestLm = null;
    let bestDist = 28 / this.zoom;
    for (const lm of this.world.landmarks) {
      const d = Math.hypot(lm.x - wx, lm.z - wz);
      if (d < bestDist) {
        bestDist = d;
        bestLm = lm;
      }
    }

    let bestPlace = null;
    for (const place of this.world.places || []) {
      const d = Math.hypot(place.x - wx, place.z - wz);
      if (d < bestDist) {
        bestDist = d;
        bestPlace = place;
        bestLm = null;
      }
    }

    if (bestLm) {
      this.selectDestination(bestLm.x, bestLm.z, bestLm.name);
    } else if (bestPlace) {
      this.selectDestination(bestPlace.x, bestPlace.z, bestPlace.name);
    } else {
      const snapped = this.world.snapToNearestRoad(wx, wz);
      const label = snapped.seg?.name || `Nanded (${this.world.getNearestZone(snapped.x, snapped.z)})`;
      this.selectDestination(snapped.x, snapped.z, label);
    }
  }

  selectDestination(x, z, name) {
    const snapped = this.world.snapToNearestRoad(x, z);
    const target = { x: snapped.x, z: snapped.z, name };
    const path = this.computeRoadPath(this.player?.x ?? 0, this.player?.z ?? 0, target.x, target.z);
    this.routeTarget = target;
    this.routePath = path;

    if (path.isFallback) {
      this.infoEl.textContent = `No connected road route found to ${name} (off-network)`;
      return;
    }

    let dist = 0;
    for (let i = 0; i < path.length - 1; i++) {
      dist += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    }
    const mins = Math.max(1, Math.round(dist / 650));
    this.infoEl.textContent = `Route to ${name}: ${(dist / 1000).toFixed(2)} km (~${mins} min by bike)`;

    if (this.onSelectRoute) {
      this.onSelectRoute(target, path);
    }
  }

  static computePathDistance(path) {
    if (!path || path.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < path.length - 1; i++) {
      total += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    }
    return total;
  }

  computeRoadPath(sx, sz, tx, tz) {
    const startSnap = this.world.snapToNearestRoad(sx, sz);
    const endSnap = this.world.snapToNearestRoad(tx, tz);
    if (!startSnap.seg || !endSnap.seg || !this.world.roadGraph) {
      const fb = [[sx, sz], [tx, tz]];
      fb.isFallback = true;
      return fb;
    }

    const nodeCoords = this.world.roadNodeCoords;
    const getCoord = (k) => nodeCoords?.get(k) || [sx, sz];

    const sSeg = startSnap.seg;
    const eSeg = endSnap.seg;
    const goalKeys = new Set();
    if (eSeg.oneway === 'yes' || eSeg.oneway === '1' || eSeg.oneway === 'true') {
      if (eSeg.nodeKeyA) goalKeys.add(eSeg.nodeKeyA);
    } else if (eSeg.oneway === '-1') {
      if (eSeg.nodeKeyB) goalKeys.add(eSeg.nodeKeyB);
    } else {
      if (eSeg.nodeKeyA) goalKeys.add(eSeg.nodeKeyA);
      if (eSeg.nodeKeyB) goalKeys.add(eSeg.nodeKeyB);
    }
    if (goalKeys.size === 0) {
      const fb = [[sx, sz], [tx, tz]];
      fb.isFallback = true;
      return fb;
    }

    const [ex, ez] = [endSnap.x, endSnap.z];

    // Binary min-heap for fast A* search
    const heap = [];
    const pushHeap = (f, k) => {
      heap.push([f, k]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const popHeap = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        let i = 0;
        const n = heap.length;
        while (true) {
          let smallest = i;
          const l = 2 * i + 1;
          const r = 2 * i + 2;
          if (l < n && heap[l][0] < heap[smallest][0]) smallest = l;
          if (r < n && heap[r][0] < heap[smallest][0]) smallest = r;
          if (smallest === i) break;
          [heap[i], heap[smallest]] = [heap[smallest], heap[i]];
          i = smallest;
        }
      }
      return top;
    };

    const gScore = new Map();
    const prev = new Map();
    const closed = new Set();

    const startSeeds = [];
    if (sSeg.oneway === 'yes' || sSeg.oneway === '1' || sSeg.oneway === 'true') {
      if (sSeg.nodeKeyB) startSeeds.push(sSeg.nodeKeyB);
    } else if (sSeg.oneway === '-1') {
      if (sSeg.nodeKeyA) startSeeds.push(sSeg.nodeKeyA);
    } else {
      if (sSeg.nodeKeyA) startSeeds.push(sSeg.nodeKeyA);
      if (sSeg.nodeKeyB) startSeeds.push(sSeg.nodeKeyB);
    }
    for (const sk of startSeeds) {
      const [kx, kz] = getCoord(sk);
      const d = Math.hypot(kx - sx, kz - sz);
      gScore.set(sk, d);
      pushHeap(d + Math.hypot(ex - kx, ez - kz), sk);
    }

    let reachedGoal = null;
    let iter = 0;
    while (heap.length && iter < 15000) {
      iter++;
      const [, u] = popHeap();
      if (closed.has(u)) continue;
      closed.add(u);
      if (goalKeys.has(u)) {
        reachedGoal = u;
        break;
      }

      const gU = gScore.get(u) ?? Infinity;
      const edges = this.world.roadGraph.get(u);
      if (!edges) continue;
      for (let i = 0; i < edges.length; i++) {
        const edge = edges[i];
        const v = edge.to;
        if (!v || closed.has(v)) continue;
        const alt = gU + edge.seg.len;
        if (alt < (gScore.get(v) ?? Infinity)) {
          gScore.set(v, alt);
          prev.set(v, u);
          const [vx, vz] = getCoord(v);
          pushHeap(alt + Math.hypot(ex - vx, ez - vz), v);
        }
      }
    }

    if (!reachedGoal) {
      const fb = [[sx, sz], [tx, tz]];
      fb.isFallback = true;
      return fb;
    }

    const path = [[tx, tz], [endSnap.x, endSnap.z]];
    let cur = reachedGoal;
    const seenTrace = new Set();
    while (cur && !seenTrace.has(cur)) {
      seenTrace.add(cur);
      const [cx, cz] = getCoord(cur);
      path.push([cx, cz]);
      cur = prev.get(cur);
    }
    path.push([startSnap.x, startSnap.z], [sx, sz]);
    path.reverse();
    return path;
  }

  render() {
    if (!this.isOpen || !this.world) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Visible world bounds for fast viewport culling
    const halfWorldW = cx / this.zoom + 40;
    const halfWorldH = cy / this.zoom + 40;
    const viewMinX = this.camX - halfWorldW;
    const viewMaxX = this.camX + halfWorldW;
    const viewMinZ = this.camZ - halfWorldH;
    const viewMaxZ = this.camZ + halfWorldH;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // 1. Real OpenStreetMap Godavari River & Water Bodies
    if (this.world.water?.length) {
      ctx.strokeStyle = '#1d4ed8';
      ctx.fillStyle = 'rgba(29, 78, 216, 0.55)';
      ctx.lineWidth = Math.max(4, 48 * this.zoom);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const wWay of this.world.water) {
        const pts = wWay.points;
        if (!pts || pts.length < 2) continue;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const [sx, sy] = this.worldToScreen(pts[i][0], pts[i][1]);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        const first = pts[0], last = pts[pts.length - 1];
        if (pts.length >= 4 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 15) {
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.stroke();
        }
      }
    }

    // 2. Culled Nanded Roads
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let idx = 0; idx < this.roadBBoxes.length; idx++) {
      const item = this.roadBBoxes[idx];
      if (!item.isPrimary && !item.isSecondary && this.zoom < 0.14) continue;
      if (item.maxX < viewMinX || item.minX > viewMaxX || item.maxZ < viewMinZ || item.minZ > viewMaxZ) continue;

      const pts = item.road.points;
      if (item.road.bridge) {
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = Math.max(3, ((item.isPrimary ? 10 : item.isSecondary ? 6 : 3) + 4) * this.zoom);
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const [sx, sy] = this.worldToScreen(pts[i][0], pts[i][1]);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = item.isPrimary ? '#fbbf24' : item.isSecondary ? '#94a3b8' : '#475569';
      ctx.lineWidth = Math.max(1, (item.isPrimary ? 10 : item.isSecondary ? 6 : 3) * this.zoom);
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const sx = cx + (pts[i][0] - this.camX) * this.zoom;
        const sy = cy + (pts[i][1] - this.camZ) * this.zoom;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // 3. Railway Tracks
    if (this.world.railways?.length) {
      ctx.strokeStyle = '#f97316';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      for (const rail of this.world.railways) {
        const pts = rail.points;
        if (!pts || pts.length < 2) continue;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const [sx, sy] = this.worldToScreen(pts[i][0], pts[i][1]);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 3b. Government Polytechnic Nanded Campus Boundary & Buildings
    const gp = this.world.campuses?.govtPolytechnic;
    if (gp && gp.boundary && gp.boundary.length >= 3 && this.zoom >= 0.2) {
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      gp.boundary.forEach(([px, pz], i) => {
        const [sx, sy] = this.worldToScreen(px, pz);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      for (const cb of gp.buildings || []) {
        if (!cb.points || cb.points.length < 3) continue;
        ctx.beginPath();
        cb.points.forEach(([px, pz], i) => {
          const [sx, sy] = this.worldToScreen(px, pz);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Highlighted Route Path
    if (this.routePath && this.routePath.length >= 2) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i < this.routePath.length; i++) {
        const [sx, sy] = this.worldToScreen(this.routePath[i][0], this.routePath[i][1]);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // 4b. Active Mission Route (road-following path to parcel or drop-off)
    if (this.missionRoutePath && this.missionRoutePath.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      for (let i = 0; i < this.missionRoutePath.length; i++) {
        const [sx, sy] = this.worldToScreen(this.missionRoutePath[i][0], this.missionRoutePath[i][1]);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.strokeStyle = this.missionColor || '#ffbe0b';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    // 5. OpenStreetMap places (all mapped searchable real destinations)
    if (this.zoom >= 0.12) {
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      for (const place of this.world.places || []) {
        const [sx, sy] = this.worldToScreen(place.x, place.z);
        if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;
        ctx.fillStyle = place.color || '#38bdf8';
        ctx.beginPath();
        ctx.arc(sx, sy, this.zoom >= 0.5 ? 3.5 : 2, 0, Math.PI * 2);
        ctx.fill();
        if (this.zoom >= 0.68) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          const tw = Math.min(220, ctx.measureText(place.name).width + 8);
          ctx.fillRect(sx - tw / 2, sy - 18, tw, 13);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(place.name, sx, sy - 8, 210);
        }
      }
    }

    // 6. Landmark Pins & Labels
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    for (const lm of this.world.landmarks) {
      const [sx, sy] = this.worldToScreen(lm.x, lm.z);
      if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) continue;

      ctx.fillStyle = lm.color || '#ffbe0b';
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      const showLabel =
        this.zoom >= 0.34 ||
        lm.type === 'zone' ||
        lm.type === 'station' ||
        lm.type === 'bus' ||
        lm.type === 'airport' ||
        lm.type === 'bridge' ||
        lm.type === 'temple' ||
        lm.type === 'fort';
      if (showLabel) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        const tw = ctx.measureText(lm.name).width + 10;
        ctx.fillRect(sx - tw / 2, sy - 24, tw, 15);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(lm.name, sx, sy - 13);
      }
    }

    // 7. Parcel, Drop-off & Destination Pins
    const parcelActive = Boolean(this.parcel && !this.parcel.carrier);
    if (this.parcel && !this.parcel.carrier) {
      const [px, py] = this.worldToScreen(this.parcel.x, this.parcel.z);
      ctx.fillStyle = '#ffbe0b';
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffbe0b';
      ctx.fillText(`PICKUP: ${this.parcel.name || 'CHAI PARCEL'}`, px, py - 14);
    }
    if (this.dropoff) {
      const [dx, dy] = this.worldToScreen(this.dropoff.x, this.dropoff.z);
      ctx.fillStyle = '#06d6a0';
      ctx.beginPath();
      ctx.arc(dx, dy, parcelActive ? 7 : 10, 0, Math.PI * 2);
      ctx.fill();
      if (!parcelActive) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#06d6a0';
        ctx.fillText(`DROP-OFF: ${this.dropoff.name}`, dx, dy - 14);
      }
    }
    if (this.routeTarget) {
      const [tx, ty] = this.worldToScreen(this.routeTarget.x, this.routeTarget.z);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(tx, ty, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Player "You Are Here" Arrow
    if (this.player) {
      const [px, py] = this.worldToScreen(this.player.x, this.player.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-this.player.heading);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 8);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
