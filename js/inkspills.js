/**
 * Calligraphy Spectroscope 2D — Moving Blotting Ink Spills
 * Animated dark ink puddles that drift and patrol across the parchment studio
 * floor with undulating organic edges, pulsing crimson-gold warning ripples,
 * and player contact feedback.
 */
window.InkSpills = (function () {
  const { BOUNDS, PALETTE } = window.StudioConfig;

  const spills = [
    { x: 420, y: 618, vx: 68, vy: 22, r: 28, baseR: 26, maxR: 64, expandSpeed: 0.55, phase: 0.0, warnCooldown: 0 },
    { x: 840, y: 642, vx: -62, vy: -26, r: 30, baseR: 28, maxR: 66, expandSpeed: 0.48, phase: 1.8, warnCooldown: 0 },
    { x: 148, y: 268, vx: 20, vy: 58, r: 24, baseR: 22, maxR: 54, expandSpeed: 0.62, phase: 3.1, warnCooldown: 0 },
    { x: 1134, y: 292, vx: -22, vy: 54, r: 24, baseR: 22, maxR: 54, expandSpeed: 0.58, phase: 4.4, warnCooldown: 0 }
  ];

  let time = 0;

  function update(dt, playerState) {
    time += dt;
    let playerHit = false;

    for (let i = 0; i < spills.length; i++) {
      const s = spills[i];
      s.phase += dt * 3.2;
      if (s.warnCooldown > 0) s.warnCooldown -= dt;

      // Dynamically expand and contract to temporarily block pathways
      const expandWave = 0.5 + 0.5 * Math.sin(time * s.expandSpeed + s.phase);
      s.r = s.baseR + expandWave * (s.maxR - s.baseR);
      s.blocking = s.r > s.baseR + 18;

      s.x += s.vx * dt;
      s.y += s.vy * dt;

      // Bounce softly off outer studio boundaries and lower corridor edges
      if (s.x - s.r < BOUNDS.left + 12) { s.x = BOUNDS.left + 12 + s.r; s.vx = Math.abs(s.vx); }
      if (s.x + s.r > BOUNDS.right - 12) { s.x = BOUNDS.right - 12 - s.r; s.vx = -Math.abs(s.vx); }
      if (s.y - s.r < BOUNDS.top + 18) { s.y = BOUNDS.top + 18 + s.r; s.vy = Math.abs(s.vy); }
      if (s.y + s.r > BOUNDS.bottom - 12) { s.y = BOUNDS.bottom - 12 - s.r; s.vy = -Math.abs(s.vy); }

      // Keep horizontal patrolling spills out of the central desk footprint
      if (s.x > 195 && s.x < 1085 && s.y - s.r < 556 && s.vy < 0) {
        s.y = 556 + s.r;
        s.vy = Math.abs(s.vy);
      }

      // Check contact with the player character
      if (playerState) {
        const dx = playerState.x - s.x;
        const dy = playerState.y - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist < s.r + playerState.radius - 2) {
          // Slow the player down while in contact with blotting ink
          playerState.slowTimer = Math.max(playerState.slowTimer || 0, 1.4);
          // Gently push player out of the blotting puddle
          if (dist > 0.01) {
            const nx = dx / dist;
            const ny = dy / dist;
            playerState.x = s.x + nx * (s.r + playerState.radius);
            playerState.y = s.y + ny * (s.r + playerState.radius);
            playerState.vx = nx * 115;
            playerState.vy = ny * 115;
          }
          if (s.warnCooldown <= 0) {
            s.warnCooldown = 1.0;
            playerState.health = Math.max(0, (playerState.health ?? 100) - 15);
            playerHit = true;
          }
        }
      }
    }

    return playerHit;
  }

  function draw(ctx) {
    ctx.save();
    for (let i = 0; i < spills.length; i++) {
      const s = spills[i];
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.4 + s.phase);

      // 1. Pulsing crimson-gold visual warning ring around moving puddle
      const warnR = s.r + 8 + pulse * 10;
      ctx.strokeStyle = `rgba(218, 68, 52, ${(0.28 + pulse * 0.42).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, warnR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Soft blotting outer stain halo
      const halo = ctx.createRadialGradient(s.x, s.y, s.r * 0.25, s.x, s.y, s.r + 12);
      halo.addColorStop(0, 'rgba(18, 10, 6, 0.72)');
      halo.addColorStop(0.7, 'rgba(42, 22, 12, 0.34)');
      halo.addColorStop(1, 'rgba(42, 22, 12, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r + 12, 0, Math.PI * 2);
      ctx.fill();

      // 3. Undulating dark ink puddle body
      ctx.fillStyle = '#140c08';
      ctx.beginPath();
      const lobes = 14;
      for (let j = 0; j <= lobes; j++) {
        const a = (j / lobes) * Math.PI * 2;
        const wobble = Math.sin(a * 3 + s.phase) * 4.5 + Math.cos(a * 2 - s.phase * 0.8) * 3;
        const rr = s.r + wobble;
        const px = s.x + Math.cos(a) * rr;
        const py = s.y + Math.sin(a) * rr;
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // 4. Glossy dark-gold wet ink highlight crescent
      ctx.strokeStyle = `rgba(240, 184, 87, ${(0.28 + pulse * 0.25).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(s.x - s.r * 0.18, s.y - s.r * 0.18, s.r * 0.45, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();

      // 5. Clear warning badge marker above puddle
      ctx.fillStyle = `rgba(255, 138, 108, ${(0.62 + pulse * 0.35).toFixed(3)})`;
      ctx.font = '700 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(s.blocking ? '! BLOCKED' : '! INK', s.x, s.y + 3);
    }
    ctx.restore();
  }

  return {
    spills,
    update,
    draw
  };
})();
