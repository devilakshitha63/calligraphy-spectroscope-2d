/**
 * Calligraphy Spectroscope 2D — Calligraphic brush & ink physics engine
 * Supports four nib engines: Prism (spectral dispersion), Broad (chisel italic),
 * Flex (pressure/velocity pointed nib), and Sumi (multi-filament dry brush).
 */
window.CalligBrush = (function () {
  const { resolveInkColor, wavelengthToCSS, getPalette } = window.CalligConfig;

  /**
   * Deterministic fast PRNG so splatters and brush bristles replay identically
   * across undo/redo, resizes, and paper-theme toggles.
   */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Compute instantaneous kinematic properties between previous and current points.
   */
  function analyzeSegment(prev2, prev, curr) {
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy);
    const dt = Math.max(0.004, (curr.t - prev.t) / 1000);
    const speed = Math.min(2600, dist / dt);
    const angle = Math.atan2(dy, dx); // radians

    let curvature = 0;
    if (prev2) {
      const a0 = Math.atan2(prev.y - prev2.y, prev.x - prev2.x);
      let dAngle = angle - a0;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      curvature = Math.min(2.5, Math.abs(dAngle) / Math.max(4, dist) * 42);
    }

    // Map stroke angle & speed into optical wavelength (380–750 nm)
    const speedShift = Math.min(1, speed / 1200) * 185;
    const angleShift = ((angle + Math.PI) / (Math.PI * 2)) * 185;
    const wavelength = 380 + ((speedShift + angleShift) % 370);

    return { dx, dy, dist, dt, speed, angle, curvature, wavelength };
  }

  /**
   * Draw one interpolated calligraphic segment onto the ink canvas context.
   */
  function drawSegment(ctx, stroke, prev2, prev, curr, theme, rng) {
    const kin = analyzeSegment(prev2, prev, curr);
    if (kin.dist < 0.15) return kin;

    const { nib, size, angle: nibAngleDeg, palette, dispersion, splatter } = stroke;
    const nibRad = (nibAngleDeg * Math.PI) / 180;
    const dispFrac = dispersion / 100;

    // Velocity-modulated effective pressure (works gracefully for mouse & stylus)
    const velFactor = Math.max(0.18, Math.min(1.0, 1 - kin.speed / 1650));
    const pStart = prev.pressure !== undefined ? prev.pressure : velFactor;
    const pEnd = curr.pressure !== undefined ? curr.pressure : velFactor;
    const pMid = (pStart + pEnd) * 0.5;

    const steps = Math.max(1, Math.min(28, Math.ceil(kin.dist / 2.2)));
    const isLight = theme === 'washi';

    ctx.save();
    if (nib === 'prism') {
      drawPrismSegment(ctx, prev, curr, kin, steps, nibRad, size, palette, dispFrac, pMid, theme, isLight);
    } else if (nib === 'broad') {
      drawBroadSegment(ctx, prev, curr, kin, steps, nibRad, size, palette, dispFrac, pMid, theme, isLight);
    } else if (nib === 'flex') {
      drawFlexSegment(ctx, prev, curr, kin, steps, size, palette, dispFrac, pStart, pEnd, theme, isLight);
    } else if (nib === 'sumi') {
      drawSumiSegment(ctx, prev, curr, kin, steps, nibRad, size, palette, dispFrac, pMid, theme, isLight, rng);
    }

    // Optional delicate ink splatter droplets on brisk flicks
    if (splatter && kin.speed > 560 && rng && rng() < Math.min(0.42, (kin.speed - 560) / 1800)) {
      const count = 1 + Math.floor(rng() * 3);
      for (let i = 0; i < count; i++) {
        const spread = (rng() - 0.5) * size * 1.9;
        const fwd = (rng() - 0.25) * size * 1.4;
        const nx = -Math.sin(kin.angle);
        const ny = Math.cos(kin.angle);
        const sx = curr.x + nx * spread + Math.cos(kin.angle) * fwd;
        const sy = curr.y + ny * spread + Math.sin(kin.angle) * fwd;
        const r = 0.7 + rng() * (1.8 + size * 0.045);
        const col = resolveInkColor(palette, theme, kin.wavelength + (rng() - 0.5) * 60, 0.52 + rng() * 0.35, curr.t * 0.001);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    return kin;
  }

  function drawBroadSegment(ctx, prev, curr, kin, steps, nibRad, size, palette, dispFrac, pMid, theme, isLight) {
    const hw = (size * (0.78 + 0.34 * pMid)) * 0.5;
    const dxNib = Math.cos(nibRad) * hw;
    const dyNib = Math.sin(nibRad) * hw;

    // Slight spectral edge fringe when dispersion > 0
    const pal = getPalette(palette);
    const hasFringe = dispFrac > 0.12;
    const nx = -Math.sin(kin.angle);
    const ny = Math.cos(kin.angle);

    if (hasFringe) {
      const shift = dispFrac * 2.6;
      const alpha = isLight ? 0.2 : 0.28;
      const cLow = wavelengthToCSS(Math.max(380, kin.wavelength - 95), alpha);
      const cHigh = wavelengthToCSS(Math.min(750, kin.wavelength + 95), alpha);

      ctx.fillStyle = cLow;
      ctx.beginPath();
      ctx.moveTo(prev.x - dxNib - nx * shift, prev.y - dyNib - ny * shift);
      ctx.lineTo(prev.x + dxNib - nx * shift, prev.y + dyNib - ny * shift);
      ctx.lineTo(curr.x + dxNib - nx * shift, curr.y + dyNib - ny * shift);
      ctx.lineTo(curr.x - dxNib - nx * shift, curr.y - dyNib - ny * shift);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = cHigh;
      ctx.beginPath();
      ctx.moveTo(prev.x - dxNib + nx * shift, prev.y - dyNib + ny * shift);
      ctx.lineTo(prev.x + dxNib + nx * shift, prev.y + dyNib + ny * shift);
      ctx.lineTo(curr.x + dxNib + nx * shift, curr.y + dyNib + ny * shift);
      ctx.lineTo(curr.x - dxNib + nx * shift, curr.y - dyNib + ny * shift);
      ctx.closePath();
      ctx.fill();
    }

    // Core crisp broad-edge polygon ribbon
    const mainColor = resolveInkColor(palette, theme, kin.wavelength, pal.mode === 'solid' ? 0.94 : 0.92, curr.t * 0.001);
    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.moveTo(prev.x - dxNib, prev.y - dyNib);
    ctx.lineTo(prev.x + dxNib, prev.y + dyNib);
    ctx.lineTo(curr.x + dxNib, curr.y + dyNib);
    ctx.lineTo(curr.x - dxNib, curr.y - dyNib);
    ctx.closePath();
    ctx.fill();

    // Subtle overlap bevel stroke to prevent micro-seams on tight curves
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Center metallic glint along dense downstrokes
    const thicknessRatio = Math.abs(Math.sin(kin.angle - nibRad));
    if (thicknessRatio > 0.55 && steps > 0) {
      ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = Math.max(0.8, size * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x - dxNib * 0.25, prev.y - dyNib * 0.25);
      ctx.lineTo(curr.x - dxNib * 0.25, curr.y - dyNib * 0.25);
      ctx.stroke();
    }
  }

  function drawFlexSegment(ctx, prev, curr, kin, steps, size, palette, dispFrac, pStart, pEnd, theme, isLight) {
    // True pointed-nib feel: downstrokes swell dramatically, upstrokes become razor hairlines
    const downstrokeBias = Math.max(0, Math.sin(kin.angle));
    const speedThin = Math.max(0.28, 1 - kin.speed / 1500);
    const nx = -Math.sin(kin.angle);
    const ny = Math.cos(kin.angle);

    for (let i = 0; i < steps; i++) {
      const u = (i + 1) / steps;
      const x = prev.x + (curr.x - prev.x) * u;
      const y = prev.y + (curr.y - prev.y) * u;
      const p = pStart + (pEnd - pStart) * u;
      const w = Math.max(1.1, size * (0.1 + 0.92 * p * (0.42 + 0.58 * downstrokeBias)) * (0.55 + 0.45 * speedThin));

      // Chromatic halo on high dispersion
      if (dispFrac > 0.15) {
        const shift = dispFrac * (w * 0.36 + 1.4);
        ctx.fillStyle = wavelengthToCSS(Math.max(380, kin.wavelength - 80), isLight ? 0.18 : 0.24);
        ctx.beginPath();
        ctx.arc(x - nx * shift, y - ny * shift, w * 0.48, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = wavelengthToCSS(Math.min(750, kin.wavelength + 80), isLight ? 0.18 : 0.24);
        ctx.beginPath();
        ctx.arc(x + nx * shift, y + ny * shift, w * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      const mainCol = resolveInkColor(palette, theme, kin.wavelength, 0.95, curr.t * 0.001);
      ctx.fillStyle = mainCol;
      ctx.beginPath();
      ctx.arc(x, y, w * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Delicate split-nib ink shine on wide swells
      if (w > 6) {
        ctx.fillStyle = isLight ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.arc(x - nx * w * 0.12, y - ny * w * 0.12, w * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPrismSegment(ctx, prev, curr, kin, steps, nibRad, size, palette, dispFrac, pMid, theme, isLight) {
    // Signature Calligraphy Spectroscope nib: splits the broad stroke into optically dispersed spectral bands
    const bands = 7;
    const hw = size * (0.48 + 0.52 * pMid) * 0.5;
    const dxNib = Math.cos(nibRad);
    const dyNib = Math.sin(nibRad);
    const nx = -Math.sin(kin.angle);
    const ny = Math.cos(kin.angle);
    const pal = getPalette(palette);

    const spreadAmount = (0.28 + dispFrac * 0.95) * size * (0.35 + Math.min(0.85, kin.curvature * 0.5 + kin.speed / 1200));

    ctx.lineCap = 'round';
    if (!isLight) {
      ctx.globalCompositeOperation = 'screen';
    }

    for (let b = 0; b < bands; b++) {
      const f = (b / (bands - 1)) - 0.5; // -0.5 .. 0.5
      const bandWave = 400 + (b / (bands - 1)) * 315;
      const offsetNib = f * hw * 1.45;
      const offsetDisp = f * spreadAmount * 0.72;
      const ox = dxNib * offsetNib + nx * offsetDisp;
      const oy = dyNib * offsetNib + ny * offsetDisp;

      let col;
      if (pal.mode === 'spectral') {
        col = wavelengthToCSS(bandWave, isLight ? 0.58 : 0.62);
      } else if (pal.mode === 'aurora') {
        col = wavelengthToCSS(420 + ((b * 42 + curr.t * 0.08) % 290), isLight ? 0.52 : 0.6);
      } else {
        // Blend pigment core with spectral dispersion edges
        const edgeMix = Math.abs(f) * 2;
        col = edgeMix > 0.42
          ? wavelengthToCSS(bandWave, (isLight ? 0.42 : 0.5) * (0.35 + dispFrac * 0.65))
          : resolveInkColor(palette, theme, kin.wavelength, isLight ? 0.78 : 0.72, curr.t * 0.001);
      }

      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.2, (size / bands) * (1.25 + pMid * 0.85));
      ctx.beginPath();
      ctx.moveTo(prev.x + ox, prev.y + oy);
      ctx.lineTo(curr.x + ox, curr.y + oy);
      ctx.stroke();
    }

    // Crisp luminous core spine so strokes stay legible and razor-sharp
    ctx.globalCompositeOperation = 'source-over';
    const coreWidth = Math.max(1.3, size * (0.14 + 0.16 * pMid));
    const coreAlpha = isLight ? 0.55 : 0.78;
    const coreCol = pal.mode === 'spectral'
      ? (isLight ? `rgba(26, 23, 20, ${coreAlpha})` : `rgba(255, 250, 238, ${coreAlpha})`)
      : resolveInkColor(palette, theme, kin.wavelength, coreAlpha, curr.t * 0.001);

    ctx.strokeStyle = coreCol;
    ctx.lineWidth = coreWidth;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
  }

  function drawSumiSegment(ctx, prev, curr, kin, steps, nibRad, size, palette, dispFrac, pMid, theme, isLight, rng) {
    // Organic sumi ink wash with multi-filament dry-brush "kasure" effect at high speed
    const dryness = Math.max(0, Math.min(0.85, (kin.speed - 280) / 1050));
    const filaments = Math.max(8, Math.min(22, Math.round(size * 0.55)));
    const nx = -Math.sin(kin.angle);
    const ny = Math.cos(kin.angle);
    const hw = size * (0.42 + 0.65 * pMid) * 0.5;
    const dxNib = Math.cos(nibRad) * 0.35 + nx * 0.65;
    const dyNib = Math.sin(nibRad) * 0.35 + ny * 0.65;
    const norm = Math.hypot(dxNib, dyNib) || 1;
    const bx = dxNib / norm;
    const by = dyNib / norm;

    ctx.lineCap = 'round';
    for (let i = 0; i < filaments; i++) {
      // Skip outer bristles as speed increases to create flying-white dry-brush streaks
      const frac = filaments > 1 ? (i / (filaments - 1)) * 2 - 1 : 0; // -1 .. 1
      const skipProb = dryness * (0.2 + Math.abs(frac) * 0.68);
      if (rng && rng() < skipProb) continue;

      const jitter = rng ? (rng() - 0.5) * 1.6 : 0;
      const offset = frac * hw + jitter;
      const alpha = (0.24 + (1 - Math.abs(frac)) * 0.42) * (1 - dryness * 0.45);
      const col = dispFrac > 0.2 && Math.abs(frac) > 0.72
        ? wavelengthToCSS(kin.wavelength + frac * 110, alpha * 0.75)
        : resolveInkColor(palette, theme, kin.wavelength + frac * 25, isLight ? alpha * 0.92 : alpha, curr.t * 0.001);

      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1, (size / filaments) * (1.85 + pMid * 0.9));
      ctx.beginPath();
      ctx.moveTo(prev.x + bx * offset, prev.y + by * offset);
      ctx.lineTo(curr.x + bx * offset, curr.y + by * offset);
      ctx.stroke();
    }

    // Wet-edge subtle bleed on slow deliberate brush strokes
    if (dryness < 0.22) {
      ctx.strokeStyle = resolveInkColor(palette, theme, kin.wavelength, isLight ? 0.08 : 0.06, curr.t * 0.001);
      ctx.lineWidth = hw * 2.25;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
  }

  /**
   * Render a complete saved stroke cleanly (for resize, theme switch, undo/redo).
   */
  function drawFullStroke(ctx, stroke, theme) {
    const pts = stroke.points;
    if (!pts || pts.length < 2) return;
    const rng = mulberry32(stroke.seed || 1337);
    for (let i = 1; i < pts.length; i++) {
      const prev2 = i >= 2 ? pts[i - 2] : null;
      drawSegment(ctx, stroke, prev2, pts[i - 1], pts[i], theme, rng);
    }
  }

  return {
    mulberry32,
    analyzeSegment,
    drawSegment,
    drawFullStroke
  };
})();
