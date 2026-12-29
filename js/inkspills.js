/**
 * Calligraphy Spectroscope 2D — Moving Blotting Ink Spills
 * Animated dark ink puddles that drift and patrol across the parchment studio
 * floor with undulating organic edges, pulsing crimson-gold warning ripples,
 * and player contact feedback.
 */
window.InkSpills = (function () {
  const { BOUNDS, PALETTE } = window.StudioConfig;

  const spills = [
    { x: 420, y: 618, vx: 112, vy: 36, r: 28, baseR: 24, maxR: 68, expandSpeed: 0.95, phase: 0.0, warnCooldown: 0, dirTimer: 2.2 },
    { x: 840, y: 642, vx: -108, vy: -42, r: 30, baseR: 26, maxR: 70, expandSpeed: 0.88, phase: 1.8, warnCooldown: 0, dirTimer: 2.8 },
    { x: 148, y: 268, vx: 38, vy: 98, r: 24, baseR: 20, maxR: 56, expandSpeed: 1.05, phase: 3.1, warnCooldown: 0, dirTimer: 2.5 },
    { x: 1134, y: 292, vx: -42, vy: 92, r: 24, baseR: 20, maxR: 56, expandSpeed: 0.98, phase: 4.4, warnCooldown: 0, dirTimer: 3.0 }
  ];

  // Incoming ink hazard telegraph warnings before spawning a new spill
  const warnings = [];
  let spawnTimer = 5.5;
  let time = 0;

  function update(dt, playerState) {
    time += dt;
    let playerHit = false;

    // Periodically spawn a telegraph warning before a new fast ink hazard appears
    spawnTimer -= dt;
    if (spawnTimer <= 0 && spills.length + warnings.length < 6) {
      spawnTimer = 6.5;
      warnings.push({
        x: 240 + Math.random() * 800,
        y: 590 + Math.random() * 82,
        timer: 1.6,
        maxTimer: 1.6
      });
    }

    for (let w = warnings.length - 1; w >= 0; w--) {
      warnings[w].timer -= dt;
      if (warnings[w].timer <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 115 + Math.random() * 35;
        spills.push({
          x: warnings[w].x,
          y: warnings[w].y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 22,
          baseR: 20,
          maxR: 58,
          expandSpeed: 1.0,
          phase: Math.random() * 6,
          warnCooldown: 0,
          dirTimer: 2.0 + Math.random() * 1.5
        });
        warnings.splice(w, 1);
      }
    }

    for (let i = 0; i < spills.length; i++) {
      const s = spills[i];
      s.phase += dt * 3.8;
      if (s.warnCooldown > 0) s.warnCooldown -= dt;

      // Periodically change movement direction
      s.dirTimer -= dt;
      if (s.dirTimer <= 0) {
        s.dirTimer = 1.8 + Math.random() * 2.2;
        const spd = Math.hypot(s.vx, s.vy) || 110;
        const a = Math.atan2(s.vy, s.vx) + (Math.random() - 0.5) * 2.1;
        s.vx = Math.cos(a) * spd;
        s.vy = Math.sin(a) * spd;
      }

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

    // 0. Incoming hazard telegraph warning animations
    for (let w = 0; w < warnings.length; w++) {
      const warn = warnings[w];
      const frac = 1 - warn.timer / warn.maxTimer;
      const rad = 14 + frac * 34;
      ctx.strokeStyle = `rgba(255, 110, 82, ${(0.35 + (1 - frac) * 0.6).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(warn.x, warn.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff9880';
      ctx.font = '700 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('! INCOMING', warn.x, warn.y + 3);
    }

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
