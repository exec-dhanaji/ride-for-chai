export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 0.085; // ~1 km radius around player visible
    this._cachedRoadsRef = null;
    this._roadBoxes = [];
  }

  ensureRoadBoxes(roads) {
    if (this._cachedRoadsRef === roads) return;
    this._cachedRoadsRef = roads;
    this._roadBoxes = [];
    for (let i = 0; i < roads.length; i++) {
      const pts = roads[i].points;
      if (!pts || pts.length < 2) continue;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let j = 0; j < pts.length; j++) {
        const x = pts[j][0], z = pts[j][1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      this._roadBoxes.push({ pts, minX, maxX, minZ, maxZ });
    }
  }

  render(player, rivals, world, parcel, dropoff, routeTarget = null, routePath = null, missionRoutePath = null, missionColor = '#ffbe0b') {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#1b2026';
    ctx.fillRect(0, 0, w, h);

    // Draw real Godavari River / water bodies on minimap
    if (world.water?.length) {
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = Math.max(3, 45 * this.scale);
      ctx.lineCap = 'round';
      for (const wWay of world.water) {
        const pts = wWay.points;
        if (!pts || pts.length < 2) continue;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const sx = cx + (pts[i][0] - player.x) * this.scale;
          const sy = cy + (pts[i][1] - player.z) * this.scale;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
    }

    // Draw only Nanded roads within ~1.15 km of the player
    this.ensureRoadBoxes(world.roads);
    const viewRad = (cx / this.scale) + 60;
    const vMinX = player.x - viewRad;
    const vMaxX = player.x + viewRad;
    const vMinZ = player.z - viewRad;
    const vMaxZ = player.z + viewRad;

    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2;
    for (let r = 0; r < this._roadBoxes.length; r++) {
      const rb = this._roadBoxes[r];
      if (rb.maxX < vMinX || rb.minX > vMaxX || rb.maxZ < vMinZ || rb.minZ > vMaxZ) continue;
      const pts = rb.pts;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const sx = cx + (pts[i][0] - player.x) * this.scale;
        const sy = cy + (pts[i][1] - player.z) * this.scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Draw Railway tracks
    if (world.railways?.length) {
      ctx.strokeStyle = '#f59e0b';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2.2;
      for (const rail of world.railways) {
        const pts = rail.points;
        if (!pts || pts.length < 2) continue;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const sx = cx + (pts[i][0] - player.x) * this.scale;
          const sy = cy + (pts[i][1] - player.z) * this.scale;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Active mission route (road-following path to parcel or drop-off)
    if (missionRoutePath && missionRoutePath.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i < missionRoutePath.length; i++) {
        const sx = cx + (missionRoutePath[i][0] - player.x) * this.scale;
        const sy = cy + (missionRoutePath[i][1] - player.z) * this.scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.strokeStyle = missionColor;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();
    }

    // Highlighted search route line (road-following path if available)
    if (routePath && routePath.length >= 2) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i < routePath.length; i++) {
        const sx = cx + (routePath[i][0] - player.x) * this.scale;
        const sy = cy + (routePath[i][1] - player.z) * this.scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Parcel (yellow) & Dropoff (green) — highlight active objective
    const parcelActive = Boolean(parcel && !parcel.carrier);
    if (parcel && !parcel.carrier) {
      const px = cx + (parcel.x - player.x) * this.scale;
      const py = cy + (parcel.z - player.z) * this.scale;
      ctx.fillStyle = '#ffbe0b';
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (dropoff) {
      const dx = cx + (dropoff.x - player.x) * this.scale;
      const dy = cy + (dropoff.z - player.z) * this.scale;
      ctx.fillStyle = '#06d6a0';
      ctx.beginPath();
      ctx.arc(dx, dy, parcelActive ? 5 : 7, 0, Math.PI * 2);
      ctx.fill();
      if (!parcelActive) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (routeTarget) {
      const tx = cx + (routeTarget.x - player.x) * this.scale;
      const ty = cy + (routeTarget.z - player.z) * this.scale;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (routeTarget) {
      const tx = cx + (routeTarget.x - player.x) * this.scale;
      const ty = cy + (routeTarget.z - player.z) * this.scale;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(tx, ty, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rivals (red dots) & Online Friends (cyan dots)
    for (const r of rivals) {
      const rx = cx + (r.x - player.x) * this.scale;
      const ry = cy + (r.z - player.z) * this.scale;
      ctx.fillStyle = r.isRemote ? '#38bdf8' : (r.hasParcel ? '#ffd166' : '#ff006e');
      ctx.beginPath();
      ctx.arc(rx, ry, r.isRemote ? 5.2 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (r.isRemote) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // North compass indicator at top of minimap
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('N', cx, 5);

    // Player (center arrow)
    ctx.translate(cx, cy);
    ctx.rotate(-player.heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
