/**
 * Calligraphy Spectroscope 2D — Spectral Light Emitter & Photon Particle System
 * An ornate brass-and-prism light emitter positioned on the upper-left alcove
 * of the studio. It projects visually distinct colored spectral bands across
 * the parchment studio and emits animated glowing photon particles tagged by
 * wavelength (Violet 410nm → Red 665nm).
 */
window.SpectralEmitter = (function () {
  const { WORLD, PALETTE } = window.StudioConfig;

  // Seven visually distinct visible-light spectral bands
  const BANDS = [
    { name: 'Violet', nm: 410, color: '#9b5dff', rgb: '155, 93, 255', angleOffset: -0.24 },
    { name: 'Blue',   nm: 465, color: '#3b82ff', rgb: '59, 130, 255', angleOffset: -0.16 },
    { name: 'Cyan',   nm: 495, color: '#22e0d4', rgb: '34, 224, 212', angleOffset: -0.08 },
    { name: 'Green',  nm: 535, color: '#39e87c', rgb: '57, 232, 124', angleOffset:  0.00 },
    { name: 'Yellow', nm: 580, color: '#ffe14d', rgb: '255, 225, 77', angleOffset:  0.08 },
    { name: 'Orange', nm: 615, color: '#ff8c2e', rgb: '255, 140, 46', angleOffset:  0.16 },
    { name: 'Red',    nm: 665, color: '#ff4242', rgb: '255, 66, 66',  angleOffset:  0.24 }
  ];

  // Physical emitter pedestal position in 1280x720 world coordinates
  const EMITTER = {
    x: 274,
    y: 112,
    w: 58,
    h: 58,
    baseAngle: 0.42 // aimed diagonally down-right across the master scroll & desk
  };

  const state = {
    active: true,
    activeBandIndex: -1, // -1 = full rainbow spectrum, 0..6 = focused single wavelength band
    intensity: 0.92,
    time: 0,
    photons: [],
    spawnAccum: 0
  };

  function toggle() {
    state.active = !state.active;
    return state.active;
  }

  function cycleBand() {
    state.activeBandIndex++;
    if (state.activeBandIndex >= BANDS.length) {
      state.activeBandIndex = -1; // back to full spectrum
    }
    return state.activeBandIndex === -1 ? 'Full Spectrum' : `${BANDS[state.activeBandIndex].name} (${BANDS[state.activeBandIndex].nm} nm)`;
  }

  function spawnPhoton(bandIdx) {
    const band = BANDS[bandIdx];
    const spread = (Math.random() - 0.5) * 0.045;
    const angle = EMITTER.baseAngle + band.angleOffset + spread;
    const speed = 155 + Math.random() * 140;
    const maxLife = 1.6 + Math.random() * 1.4;

    state.photons.push({
      x: EMITTER.x + Math.cos(angle) * 20,
      y: EMITTER.y + Math.sin(angle) * 20,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: maxLife,
      maxLife,
      size: 1.8 + Math.random() * 2.8,
      rgb: band.rgb,
      nm: band.nm,
      wavePhase: Math.random() * Math.PI * 2,
      waveAmp: 4 + Math.random() * 8
    });
  }

  function update(dt) {
    state.time += dt;

    if (state.active) {
      const rate = state.activeBandIndex === -1 ? 42 : 28; // photons per second
      state.spawnAccum += dt * rate;
      while (state.spawnAccum >= 1) {
        state.spawnAccum -= 1;
        const idx = state.activeBandIndex === -1
          ? Math.floor(Math.random() * BANDS.length)
          : state.activeBandIndex;
        spawnPhoton(idx);
      }
    }

    // Update photon particles along their wavelength paths with subtle sinusoidal shimmer
    for (let i = state.photons.length - 1; i >= 0; i--) {
      const p = state.photons[i];
      p.life -= dt;
      if (p.life <= 0 || p.x > WORLD.width + 20 || p.y > WORLD.height + 20) {
        state.photons.splice(i, 1);
        continue;
      }
      p.wavePhase += dt * 7.5;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function isHit(x, y) {
    return Math.hypot(x - EMITTER.x, y - EMITTER.y) <= 34;
  }

  function draw(ctx) {
    ctx.save();

    // 1. Projected colored spectral bands across the studio
    if (state.active) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const beamLen = 580;

      for (let i = 0; i < BANDS.length; i++) {
        if (state.activeBandIndex !== -1 && state.activeBandIndex !== i) continue;
        const band = BANDS[i];
        const a = EMITTER.baseAngle + band.angleOffset;
        const halfSpread = state.activeBandIndex === -1 ? 0.042 : 0.09;
        const pulse = 0.85 + 0.15 * Math.sin(state.time * 2.8 + i * 0.85);
        const alpha = (state.activeBandIndex === -1 ? 0.18 : 0.30) * state.intensity * pulse;

        const ex = EMITTER.x + Math.cos(a) * beamLen;
        const ey = EMITTER.y + Math.sin(a) * beamLen;
        const grad = ctx.createLinearGradient(EMITTER.x, EMITTER.y, ex, ey);
        grad.addColorStop(0.0, `rgba(${band.rgb}, ${(alpha * 1.45).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(${band.rgb}, ${alpha.toFixed(3)})`);
        grad.addColorStop(1.0, `rgba(${band.rgb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(EMITTER.x + Math.cos(a) * 14, EMITTER.y + Math.sin(a) * 14);
        ctx.lineTo(
          EMITTER.x + Math.cos(a - halfSpread) * beamLen,
          EMITTER.y + Math.sin(a - halfSpread) * beamLen
        );
        ctx.lineTo(
          EMITTER.x + Math.cos(a + halfSpread) * beamLen,
          EMITTER.y + Math.sin(a + halfSpread) * beamLen
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 2. Animated glowing photon particle stream
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < state.photons.length; i++) {
        const p = state.photons[i];
        const lifeFrac = p.life / p.maxLife;
        const alpha = Math.sin(lifeFrac * Math.PI) * 0.92;
        const wobbleX = -Math.sin(p.wavePhase) * 2.2;
        const wobbleY = Math.cos(p.wavePhase) * 2.2;
        const px = p.x + wobbleX;
        const py = p.y + wobbleY;

        // Soft outer colored glow
        ctx.fillStyle = `rgba(${p.rgb}, ${(alpha * 0.38).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size * 2.1, 0, Math.PI * 2);
        ctx.fill();

        // Bright white-tinted photon core
        ctx.fillStyle = `rgba(255, 250, 240, ${(alpha * 0.88).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Antique Brass & Crystal Light Emitter Fixture
    ctx.save();
    ctx.translate(EMITTER.x, EMITTER.y);

    // Wall mount shadow
    ctx.fillStyle = 'rgba(10, 5, 2, 0.5)';
    ctx.beginPath();
    ctx.arc(3, 5, 26, 0, Math.PI * 2);
    ctx.fill();

    // Outer bronze housing ring
    ctx.fillStyle = '#2c180c';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner angled emitter barrel
    ctx.rotate(EMITTER.baseAngle);
    ctx.fillStyle = '#5c3c19';
    ctx.fillRect(0, -10, 24, 20);
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(0, -10, 24, 20);

    // Glowing prism crystal lens at barrel tip
    const coreColor = !state.active
      ? '#4a3c30'
      : state.activeBandIndex === -1
        ? '#fff5d1'
        : BANDS[state.activeBandIndex].color;

    ctx.fillStyle = coreColor;
    if (state.active) {
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = 16;
    }
    ctx.beginPath();
    ctx.ellipse(22, 0, 5.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Tiny decorative brass dial rivets
    ctx.fillStyle = PALETTE.goldBright;
    for (let r = 0; r < 4; r++) {
      const a = (r * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 16, Math.sin(a) * 16, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtle micro label beneath the emitter
    ctx.font = '600 9px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = state.active ? 'rgba(255, 228, 152, 0.85)' : 'rgba(186, 152, 108, 0.5)';
    const tag = !state.active
      ? 'EMITTER OFF [V]'
      : state.activeBandIndex === -1
        ? 'SPECTRUM [V]'
        : `${BANDS[state.activeBandIndex].nm} nm [V]`;
    ctx.fillText(tag, EMITTER.x, EMITTER.y + 38);

    ctx.restore();
  }

  return {
    BANDS,
    EMITTER,
    state,
    toggle,
    cycleBand,
    isHit,
    update,
    draw
  };
})();
