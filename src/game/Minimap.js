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

    // Draw Godavari river & water bodies
    if (world.water?.length) {
      for (const wItem of world.water) {
        const pts = wItem.points;
        if (!pts || pts.length < 2) continue;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const sx = cx + (pts[i][0] - player.x) * this.scale;
          const sy = cy + (pts[i][1] - player.z) * this.scale;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        if (wItem.kind === 'river') {
          ctx.strokeStyle = '#1d6fa5';
          ctx.lineWidth = Math.max(4, (wItem.width || 115) * this.scale);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else {
          ctx.closePath();
          ctx.fillStyle = '#1d6fa5';
          ctx.fill();
        }
      }
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
    }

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

    // Draw Nanded Landmark labels inside minimap radius
    const maxR = cx - 10;
    if (world.landmarks?.length) {
      ctx.font = '600 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (const lm of world.landmarks) {
        const lx = cx + (lm.x - player.x) * this.scale;
        const ly = cy + (lm.z - player.z) * this.scale;
        if (Math.hypot(lx - cx, ly - cy) > maxR - 8) continue;
        ctx.fillStyle = lm.color || '#cbd5e1';
        ctx.beginPath();
        ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        const shortName = lm.name.replace('Hazur Sahib Nanded ', '').replace('Nanded Central ', '');
        ctx.fillText(shortName, lx, ly - 4);
      }
    }

    // Helper to draw objective marker (clamped to rim if outside minimap)
    const drawMarker = (wx, wz, color) => {
      const dx = (wx - player.x) * this.scale;
      const dy = (wz - player.z) * this.scale;
      const dist = Math.hypot(dx, dy);
      const clampR = cx - 9;
      const mx = dist > clampR ? cx + (dx / dist) * clampR : cx + dx;
      const my = dist > clampR ? cy + (dy / dist) * clampR : cy + dy;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(mx, my, dist > clampR ? 5 : 6, 0, Math.PI * 2);
      ctx.fill();
      if (dist > clampR) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    };

    // Parcel (yellow) & Dropoff (green)
    if (parcel && !parcel.carrier) {
      drawMarker(parcel.x, parcel.z, '#ffbe0b');
    }

    if (dropoff) {
      drawMarker(dropoff.x, dropoff.z, '#06d6a0');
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
