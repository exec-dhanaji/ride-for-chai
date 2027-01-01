// Off-thread A* road routing worker so AI rivals never stall the main render thread
let nodeCoords = null;
let roadGraph = null;

function computePath(sx, sz, tx, tz, startSeeds, goalKeys, startSnapPt, endSnapPt) {
  if (!nodeCoords || !roadGraph || !startSeeds.length || !goalKeys.length) {
    return null;
  }
  const goalSet = new Set(goalKeys);
  const [ex, ez] = endSnapPt;
  const getCoord = (k) => nodeCoords.get(k) || [sx, sz];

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
    if (goalSet.has(u)) {
      reachedGoal = u;
      break;
    }
    const gU = gScore.get(u) ?? Infinity;
    const edges = roadGraph.get(u);
    if (!edges) continue;
    for (let i = 0; i < edges.length; i++) {
      const [v, len] = edges[i];
      if (!v || closed.has(v)) continue;
      const alt = gU + len;
      if (alt < (gScore.get(v) ?? Infinity)) {
        gScore.set(v, alt);
        prev.set(v, u);
        const [vx, vz] = getCoord(v);
        pushHeap(alt + Math.hypot(ex - vx, ez - vz), v);
      }
    }
  }

  if (!reachedGoal) return null;

  const path = [[tx, tz], endSnapPt];
  let cur = reachedGoal;
  const seen = new Set();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    path.push(getCoord(cur));
    cur = prev.get(cur);
  }
  path.push(startSnapPt, [sx, sz]);
  path.reverse();
  return path;
}

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    nodeCoords = new Map(msg.coords);
    roadGraph = new Map(msg.graph);
    return;
  }
  if (msg.type === 'route') {
    const path = computePath(
      msg.sx, msg.sz, msg.tx, msg.tz,
      msg.startSeeds, msg.goalKeys, msg.startSnapPt, msg.endSnapPt
    );
    self.postMessage({ type: 'route_result', id: msg.id, path });
  }
};
