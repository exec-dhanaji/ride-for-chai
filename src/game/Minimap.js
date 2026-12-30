export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 0.085; // ~1 km radius around player visible
  }

  render(player, rivals, world, parcel, dropoff, routeTarget = null) {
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

    // Draw Nanded roads relative to player
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2;
    for (const road of world.roads) {
      const pts = road.points;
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

    // Parcel (yellow) & Dropoff (green)
    if (parcel && !parcel.carrier) {
      const px = cx + (parcel.x - player.x) * this.scale;
      const py = cy + (parcel.z - player.z) * this.scale;
      ctx.fillStyle = '#ffbe0b';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (dropoff) {
      const dx = cx + (dropoff.x - player.x) * this.scale;
      const dy = cy + (dropoff.z - player.z) * this.scale;
      ctx.fillStyle = '#06d6a0';
      ctx.beginPath();
      ctx.arc(dx, dy, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Highlighted search route line
    if (routeTarget) {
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
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(tx, ty, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rivals (red dots)
    ctx.fillStyle = '#ff006e';
    for (const r of rivals) {
      const rx = cx + (r.x - player.x) * this.scale;
      const ry = cy + (r.z - player.z) * this.scale;
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }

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
