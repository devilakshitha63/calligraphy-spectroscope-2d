/**
 * Calligraphy Spectroscope 2D — Main Adjustable Optical Spectroscope Device
 * Interactive brass-and-walnut optical bench drawn directly inside the 1280x720
 * canvas. Players adjust the Entrance Slit, Collimating Lens Focus, Rotating
 * Crystal Prism, Wavelength Filter Reticle, Grating Mode, and Light Source
 * using either mouse clicks/drags or keyboard controls.
 */
window.MainSpectroscope = (function () {
  const { WORLD, PALETTE, INKS } = window.StudioConfig;

  // Spectral profiles for each studio ink & light source (wavelength nm, intensity 0..1)
  const SOURCE_PROFILES = {
    sumi: {
      name: 'Obsidian Ink',
      lines: [
        { nm: 412, amp: 0.42 }, { nm: 468, amp: 0.25 }, { nm: 534, amp: 0.32 },
        { nm: 590, amp: 0.58 }, { nm: 626, amp: 0.72 }, { nm: 678, amp: 0.48 }
      ],
      lamp: '#d9b574'
    },
    sepia: {
      name: 'Amber Sepia',
      lines: [
        { nm: 438, amp: 0.22 }, { nm: 518, amp: 0.45 }, { nm: 562, amp: 0.78 },
        { nm: 594, amp: 0.96 }, { nm: 622, amp: 0.88 }, { nm: 660, amp: 0.54 }
      ],
      lamp: '#e89d45'
    },
    gold: {
      name: 'Gilded Gold',
      lines: [
        { nm: 486, amp: 0.38 }, { nm: 545, amp: 0.72 }, { nm: 572, amp: 0.95 },
        { nm: 589, amp: 1.00 }, { nm: 604, amp: 0.84 }, { nm: 632, amp: 0.52 }
      ],
      lamp: '#ffe07d'
    },
    cinnabar: {
      name: 'Cinnabar Seal',
      lines: [
        { nm: 455, amp: 0.20 }, { nm: 582, amp: 0.52 }, { nm: 618, amp: 0.86 },
        { nm: 642, amp: 1.00 }, { nm: 668, amp: 0.92 }, { nm: 705, amp: 0.65 }
      ],
      lamp: '#f06449'
    }
  };

  // Bench modal layout in 1280x720 world coordinates
  const PANEL = { x: 140, y: 106, w: 1000, h: 508 };
  const CHAMBER = { x: PANEL.x + 28, y: PANEL.y + 72, w: 636, h: 312 };
  const PLATE = { x: CHAMBER.x + CHAMBER.w + 18, y: CHAMBER.y, w: 290, h: CHAMBER.h };

  // Optical component world coordinates inside the optical chamber
  const LAMP_POS = { x: CHAMBER.x + 48, y: CHAMBER.y + CHAMBER.h * 0.5 };
  const SLIT_X = CHAMBER.x + 132;
  const LENS_RAIL = { x0: CHAMBER.x + 195, x1: CHAMBER.x + 318, y: CHAMBER.y + CHAMBER.h * 0.5 };
  const PRISM_POS = { x: CHAMBER.x + 422, y: CHAMBER.y + CHAMBER.h * 0.5, r: 58 };
  const SCREEN_X = CHAMBER.x + CHAMBER.w - 22;

  const COMPONENTS = ['slit', 'lens', 'prism', 'alignment', 'filter'];
  const COMPONENT_LABELS = {
    slit: 'Entrance Slit',
    lens: 'Collimating Lens',
    prism: 'Dispersion Prism',
    alignment: 'Beam Alignment',
    filter: 'Filter Reticle'
  };
  const MODES = ['prism', 'grating', 'harmonic'];

  // Seven distinct refracted wavelength bands produced by the dispersion system
  const DISPERSION_BANDS = [
    { name: 'Violet', nm: 410, refract: -1.00 },
    { name: 'Blue',   nm: 465, refract: -0.68 },
    { name: 'Cyan',   nm: 495, refract: -0.36 },
    { name: 'Green',  nm: 535, refract:  0.00 },
    { name: 'Yellow', nm: 580, refract:  0.34 },
    { name: 'Orange', nm: 615, refract:  0.68 },
    { name: 'Red',    nm: 665, refract:  1.00 }
  ];

  // Six elemental lock targets with 3-wavelength absorption patterns (must lock IN SEQUENCE)
  const ELEMENT_LOCKS = [
    { name: 'Carbon (墨)',   lines: [410, 535, 615], unlocked: false },
    { name: 'Aurum (金)',    lines: [465, 580, 665], unlocked: false },
    { name: 'Cinnabar (朱)', lines: [495, 615, 665], unlocked: false },
    { name: 'Indigo (藍)',   lines: [410, 465, 535], unlocked: false },
    { name: 'Jade (翠)',     lines: [465, 495, 580], unlocked: false },
    { name: 'Amber (琥)',    lines: [535, 580, 665], unlocked: false }
  ];

  const state = {
    open: false,
    slitWidth: 0.34,       // 0.08 (sharp) .. 1.0 (wide bright)
    lensFocus: 0.56,       // 0.0 .. 1.0 (sweet spot ~0.58)
    prismAngle: 6,         // -42 .. +42 degrees
    alignment: 0,          // -30 .. +30 degrees incoming beam alignment
    filterNm: 589,         // 380 .. 750 nm
    modeIndex: 0,          // 0: prism, 1: grating, 2: harmonic
    sourceIndex: 2,        // defaults to Gilded Gold ink
    selectedComp: 3,       // default keyboard target: alignment
    hoveredControl: null,
    dragging: null,
    pulseProgress: -1,     // 0..1 optical scan wave
    resonance: 0.9,
    sharpness: 0.85,
    alignmentScore: 1.0,
    elementIdx: 0,         // active elemental lock target
    lockedLines: [],       // matched absorption lines for active element
    time: 0
  };

  function wavelengthToRGB(nm) {
    let r = 0, g = 0, b = 0;
    const w = Math.max(380, Math.min(750, nm));
    if (w >= 380 && w < 440) { r = -(w - 440) / 60; g = 0; b = 1; }
    else if (w >= 440 && w < 490) { r = 0; g = (w - 440) / 50; b = 1; }
    else if (w >= 490 && w < 510) { r = 0; g = 1; b = -(w - 510) / 20; }
    else if (w >= 510 && w < 580) { r = (w - 510) / 70; g = 1; b = 0; }
    else if (w >= 580 && w < 645) { r = 1; g = -(w - 645) / 65; b = 0; }
    else { r = 1; g = 0; b = 0; }

    let f = 1;
    if (w < 420) f = 0.42 + 0.58 * (w - 380) / 40;
    else if (w > 700) f = 0.42 + 0.58 * (750 - w) / 50;
    const c = (v) => Math.round(255 * Math.pow(Math.max(0, v * f), 0.82));
    return [c(r), c(g), c(b)];
  }

  function waveCSS(nm, a = 1) {
    const [r, g, b] = wavelengthToRGB(nm);
    return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a.toFixed(3)})`;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }

  function getActiveSource() {
    const ink = INKS[state.sourceIndex] || INKS[0];
    return SOURCE_PROFILES[ink.id] || SOURCE_PROFILES.gold;
  }

  function getLensX() {
    return LENS_RAIL.x0 + state.lensFocus * (LENS_RAIL.x1 - LENS_RAIL.x0);
  }

  function computeMetrics() {
    const focusError = Math.abs(state.lensFocus - 0.58);
    const focusScore = Math.max(0, 1 - focusError * 2.1);
    const slitScore = Math.max(0.25, 1 - Math.abs(state.slitWidth - 0.24) * 0.95);
    state.sharpness = Math.max(0.08, Math.min(1, focusScore * 0.65 + slitScore * 0.35));

    // Alignment accuracy of the incoming light beam into the slit -> lens -> prism axis
    state.alignmentScore = Math.max(0, Math.min(1, 1 - Math.abs(state.alignment) / 30));

    // Check proximity of filter reticle to any bright emission line of the active source
    const src = getActiveSource();
    let bestLine = 0;
    for (let i = 0; i < src.lines.length; i++) {
      const dist = Math.abs(state.filterNm - src.lines[i].nm);
      const match = Math.max(0, 1 - dist / (14 + (1 - state.sharpness) * 26)) * src.lines[i].amp;
      if (match > bestLine) bestLine = match;
    }
    const prismAlign = Math.max(0.35, 1 - Math.abs(state.prismAngle - 6) / 68);
    state.resonance = Math.max(
      0,
      Math.min(1, bestLine * prismAlign * (0.45 + 0.55 * state.sharpness) * (0.35 + 0.65 * state.alignmentScore))
    );
  }

  function setOpen(next) {
    state.open = Boolean(next);
    if (!state.open) state.dragging = null;
    return state.open;
  }

  function toggle() {
    return setOpen(!state.open);
  }

  function setSourceIndex(idx) {
    state.sourceIndex = ((idx % INKS.length) + INKS.length) % INKS.length;
    computeMetrics();
  }

  function tryLockAbsorptionLine() {
    const elem = ELEMENT_LOCKS[state.elementIdx];
    if (!elem || elem.unlocked) return { chime: 392, toast: `${elem.name} already unlocked` };
    if (state.alignmentScore < 0.65) {
      return { chime: 240, toast: 'Align the spectroscope (>65%) to lock absorption lines' };
    }
    const tol = 18;
    const nextNm = elem.lines[state.lockedLines.length];
    if (nextNm !== undefined && Math.abs(state.filterNm - nextNm) <= tol) {
      state.lockedLines.push(nextNm);
      state.pulseProgress = 0;
      if (state.lockedLines.length >= elem.lines.length) {
        elem.unlocked = true;
        const allDone = ELEMENT_LOCKS.every((e) => e.unlocked);
        if (allDone) {
          state.lockedLines = [];
          return { chime: 1046.5, allUnlocked: true, toast: '★ SUCCESS! All elemental absorption sequences matched & seals unlocked!' };
        }
        const nextIdx = (state.elementIdx + 1) % ELEMENT_LOCKS.length;
        state.elementIdx = nextIdx;
        state.lockedLines = [];
        return { chime: 880, toast: `★ ${elem.name} unlocked! Next: ${ELEMENT_LOCKS[nextIdx].name}` };
      }
      return { chime: 698.46, toast: `Locked ${nextNm} nm! Next in sequence: ${elem.lines[state.lockedLines.length]} nm` };
    }
    return { chime: 260, toast: `Sequence required: tune Filter λ to ${nextNm} nm next (${state.lockedLines.length}/${elem.lines.length})` };
  }

  function autoCalibrate() {
    const src = getActiveSource();
    let strongest = src.lines[0];
    src.lines.forEach((ln) => { if (ln.amp > strongest.amp) strongest = ln; });
    state.slitWidth = 0.24;
    state.lensFocus = 0.58;
    state.prismAngle = 6;
    state.alignment = 0;
    state.filterNm = strongest.nm;
    state.pulseProgress = 0;
    computeMetrics();
  }

  function triggerPulse() {
    state.pulseProgress = 0;
  }

  function cycleMode() {
    state.modeIndex = (state.modeIndex + 1) % MODES.length;
  }

  // Hitboxes for buttons & optical sliders
  function getControls() {
    const rowY = PANEL.y + PANEL.h - 102;
    const modeY = PANEL.y + 20;
    return {
      close: { x: PANEL.x + PANEL.w - 48, y: PANEL.y + 16, w: 32, h: 32 },
      modePrism: { x: PANEL.x + 332, y: modeY, w: 80, h: 28, mode: 0 },
      modeGrating: { x: PANEL.x + 418, y: modeY, w: 88, h: 28, mode: 1 },
      modeHarmonic: { x: PANEL.x + 512, y: modeY, w: 94, h: 28, mode: 2 },
      btnPulse: { x: PANEL.x + 622, y: modeY, w: 108, h: 28 },
      btnCalib: { x: PANEL.x + 738, y: modeY, w: 112, h: 28 },
      // Bottom control deck sliders
      slit: { x: PANEL.x + 32, y: rowY + 34, w: 128, h: 22 },
      lens: { x: PANEL.x + 178, y: rowY + 34, w: 128, h: 22 },
      prism: { x: PANEL.x + 324, y: rowY + 34, w: 128, h: 22 },
      alignment: { x: PANEL.x + 470, y: rowY + 34, w: 128, h: 22 },
      filter: { x: PANEL.x + 616, y: rowY + 34, w: 128, h: 22 },
      // Ink light source pills
      sources: INKS.map((ink, i) => ({
        x: PANEL.x + 772 + (i % 2) * 102,
        y: rowY + 22 + Math.floor(i / 2) * 32,
        w: 96, h: 26, idx: i, ink
      }))
    };
  }

  function hit(pt, rect) {
    return pt.x >= rect.x && pt.x <= rect.x + rect.w && pt.y >= rect.y && pt.y <= rect.y + rect.h;
  }

  function applyDrag(target, mx, my) {
    const c = getControls();
    if (target === 'slit' || target === 'slit_chamber') {
      if (target === 'slit_chamber') {
        const halfGap = Math.abs(my - LAMP_POS.y);
        state.slitWidth = Math.max(0.08, Math.min(1, (halfGap - 5) / 62));
      } else {
        state.slitWidth = Math.max(0.08, Math.min(1, (mx - c.slit.x) / c.slit.w));
      }
      state.selectedComp = 0;
    } else if (target === 'lens' || target === 'lens_chamber') {
      if (target === 'lens_chamber') {
        state.lensFocus = Math.max(0, Math.min(1, (mx - LENS_RAIL.x0) / (LENS_RAIL.x1 - LENS_RAIL.x0)));
      } else {
        state.lensFocus = Math.max(0, Math.min(1, (mx - c.lens.x) / c.lens.w));
      }
      state.selectedComp = 1;
    } else if (target === 'prism' || target === 'prism_chamber') {
      if (target === 'prism_chamber') {
        const a = Math.atan2(my - PRISM_POS.y, mx - PRISM_POS.x) * (180 / Math.PI);
        state.prismAngle = Math.max(-42, Math.min(42, a));
      } else {
        state.prismAngle = -42 + Math.max(0, Math.min(1, (mx - c.prism.x) / c.prism.w)) * 84;
      }
      state.selectedComp = 2;
    } else if (target === 'alignment') {
      state.alignment = -30 + Math.max(0, Math.min(1, (mx - c.alignment.x) / c.alignment.w)) * 60;
      state.selectedComp = 3;
    } else if (target === 'filter' || target === 'plate_filter') {
      const fRect = target === 'plate_filter' ? { x: PLATE.x + 18, w: PLATE.w - 36 } : c.filter;
      state.filterNm = 380 + Math.max(0, Math.min(1, (mx - fRect.x) / fRect.w)) * 370;
      state.selectedComp = 4;
    }
    computeMetrics();
  }

  /**
   * Handle keyboard & mouse input whenever the main spectroscope bench is open.
   * Returns an optional action event ({ chime, toast, sourceChanged }).
   */
  function update(dt, Input) {
    state.time += dt;
    if (state.pulseProgress >= 0) {
      state.pulseProgress += dt * 1.15;
      if (state.pulseProgress > 1) state.pulseProgress = -1;
    }
    if (!state.open) return null;

    let event = null;
    const c = getControls();
    const m = Input.mouse;

    // Close via Esc or O
    if (Input.wasPressed('Escape') || Input.wasPressed('KeyO')) {
      setOpen(false);
      return { toast: 'Spectroscope bench folded away', chime: 392 };
    }

    // Keyboard component selection (Up/Down or W/S)
    if (Input.wasPressed('ArrowUp') || Input.wasPressed('KeyW')) {
      state.selectedComp = (state.selectedComp + COMPONENTS.length - 1) % COMPONENTS.length;
    }
    if (Input.wasPressed('ArrowDown') || Input.wasPressed('KeyS')) {
      state.selectedComp = (state.selectedComp + 1) % COMPONENTS.length;
    }

    // Continuous Left/Right or A/D adjustment for selected optical component
    let dir = 0;
    if (Input.isDown('ArrowLeft') || Input.isDown('KeyA')) dir -= 1;
    if (Input.isDown('ArrowRight') || Input.isDown('KeyD')) dir += 1;
    if (dir !== 0) {
      const comp = COMPONENTS[state.selectedComp];
      if (comp === 'slit') state.slitWidth = Math.max(0.08, Math.min(1, state.slitWidth + dir * dt * 0.72));
      if (comp === 'lens') state.lensFocus = Math.max(0, Math.min(1, state.lensFocus + dir * dt * 0.78));
      if (comp === 'prism') state.prismAngle = Math.max(-42, Math.min(42, state.prismAngle + dir * dt * 52));
      if (comp === 'alignment') state.alignment = Math.max(-30, Math.min(30, state.alignment + dir * dt * 42));
      if (comp === 'filter') state.filterNm = Math.max(380, Math.min(750, state.filterNm + dir * dt * 185));
      computeMetrics();
    }

    // Direct Q / E rotation of the crystal prism
    if (Input.isDown('KeyQ')) { state.prismAngle = Math.max(-42, state.prismAngle - dt * 56); state.selectedComp = 2; computeMetrics(); }
    if (Input.isDown('KeyE')) { state.prismAngle = Math.min(42, state.prismAngle + dt * 56); state.selectedComp = 2; computeMetrics(); }
    // Direct [ / ] adjustment of beam alignment
    if (Input.isDown('BracketLeft')) { state.alignment = Math.max(-30, state.alignment - dt * 42); state.selectedComp = 3; computeMetrics(); }
    if (Input.isDown('BracketRight')) { state.alignment = Math.min(30, state.alignment + dt * 42); state.selectedComp = 3; computeMetrics(); }

    if (Input.wasPressed('KeyM')) {
      cycleMode();
      event = { chime: 523.25, toast: `Optical mode: ${MODES[state.modeIndex].toUpperCase()}` };
    }
    if (Input.wasPressed('Space')) {
      event = tryLockAbsorptionLine();
    }
    if (Input.wasPressed('KeyR')) {
      autoCalibrate();
      event = { chime: 783.99, toast: 'Optics auto-calibrated to resonance' };
    }
    if (Input.wasPressed('Digit1')) { setSourceIndex(0); event = { sourceChanged: 0, chime: 392 }; }
    if (Input.wasPressed('Digit2')) { setSourceIndex(1); event = { sourceChanged: 1, chime: 440 }; }
    if (Input.wasPressed('Digit3')) { setSourceIndex(2); event = { sourceChanged: 2, chime: 523.25 }; }
    if (Input.wasPressed('Digit4')) { setSourceIndex(3); event = { sourceChanged: 3, chime: 587.33 }; }

    // Hover state detection
    state.hoveredControl = null;
    if (hit(m, c.close)) state.hoveredControl = 'close';
    else if (hit(m, c.modePrism)) state.hoveredControl = 'modePrism';
    else if (hit(m, c.modeGrating)) state.hoveredControl = 'modeGrating';
    else if (hit(m, c.modeHarmonic)) state.hoveredControl = 'modeHarmonic';
    else if (hit(m, c.btnPulse)) state.hoveredControl = 'btnPulse';
    else if (hit(m, c.btnCalib)) state.hoveredControl = 'btnCalib';
    else if (hit(m, c.slit)) state.hoveredControl = 'slit';
    else if (hit(m, c.lens)) state.hoveredControl = 'lens';
    else if (hit(m, c.prism)) state.hoveredControl = 'prism';
    else if (hit(m, c.alignment)) state.hoveredControl = 'alignment';
    else if (hit(m, c.filter)) state.hoveredControl = 'filter';
    else if (Math.abs(m.x - SLIT_X) < 18 && m.y > CHAMBER.y + 18 && m.y < CHAMBER.y + CHAMBER.h - 18) state.hoveredControl = 'slit_chamber';
    else if (Math.abs(m.x - getLensX()) < 22 && Math.abs(m.y - LENS_RAIL.y) < 78) state.hoveredControl = 'lens_chamber';
    else if (Math.hypot(m.x - PRISM_POS.x, m.y - PRISM_POS.y) < PRISM_POS.r + 10) state.hoveredControl = 'prism_chamber';
    else if (m.x >= PLATE.x + 12 && m.x <= PLATE.x + PLATE.w - 12 && m.y >= PLATE.y + 38 && m.y <= PLATE.y + 204) state.hoveredControl = 'plate_filter';
    else {
      for (const s of c.sources) {
        if (hit(m, s)) { state.hoveredControl = `src_${s.idx}`; break; }
      }
    }

    // Mouse clicks & drags
    if (m.justPressed) {
      // Clicking outside bench closes it smoothly
      if (!hit(m, PANEL)) {
        setOpen(false);
        return { toast: 'Spectroscope closed', chime: 329.63 };
      }

      if (hit(m, c.close)) {
        setOpen(false);
        return { toast: 'Spectroscope closed', chime: 329.63 };
      }
      if (hit(m, c.modePrism)) { state.modeIndex = 0; return { chime: 493.88, toast: 'Mode: Crystal Prism' }; }
      if (hit(m, c.modeGrating)) { state.modeIndex = 1; return { chime: 523.25, toast: 'Mode: Diffraction Grating' }; }
      if (hit(m, c.modeHarmonic)) { state.modeIndex = 2; return { chime: 587.33, toast: 'Mode: Harmonic Lines' }; }
      if (hit(m, c.btnPulse)) { return tryLockAbsorptionLine(); }
      if (hit(m, c.btnCalib)) { autoCalibrate(); return { chime: 783.99, toast: 'Optics auto-calibrated' }; }

      for (const s of c.sources) {
        if (hit(m, s)) {
          setSourceIndex(s.idx);
          return { sourceChanged: s.idx, chime: 392 + s.idx * 65, toast: `Source: ${s.ink.name}` };
        }
      }

      // Direct interactive dragging of optical components (on rail OR slider)
      if (['slit', 'lens', 'prism', 'alignment', 'filter', 'slit_chamber', 'lens_chamber', 'prism_chamber', 'plate_filter'].includes(state.hoveredControl)) {
        state.dragging = state.hoveredControl;
        applyDrag(state.dragging, m.x, m.y);
      }
    }

    if (state.dragging && m.down) {
      applyDrag(state.dragging, m.x, m.y);
    }
    if (m.justReleased || !m.down) {
      state.dragging = null;
    }

    return event;
  }

  /**
   * Draw the full interactive antique brass & walnut spectroscope bench overlay.
   */
  function draw(ctx) {
    if (!state.open) return;
    computeMetrics();
    const c = getControls();
    const src = getActiveSource();
    const lensX = getLensX();

    ctx.save();
    // Dim studio background warmly so the optical beams glow richly
    ctx.fillStyle = 'rgba(12, 7, 4, 0.72)';
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Outer mahogany & brass instrument housing
    ctx.fillStyle = 'rgba(8, 4, 2, 0.75)';
    roundRect(ctx, PANEL.x + 8, PANEL.y + 12, PANEL.w, PANEL.h, 16);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(0, PANEL.y, 0, PANEL.y + PANEL.h);
    bodyGrad.addColorStop(0, '#3a2213');
    bodyGrad.addColorStop(0.5, '#28160c');
    bodyGrad.addColorStop(1, '#1a0e08');
    ctx.fillStyle = bodyGrad;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14);
    ctx.stroke();

    // Inner brass hairline trim
    ctx.strokeStyle = 'rgba(255, 224, 148, 0.28)';
    ctx.lineWidth = 1;
    roundRect(ctx, PANEL.x + 8, PANEL.y + 8, PANEL.w - 16, PANEL.h - 16, 10);
    ctx.stroke();

    // Title plaque
    ctx.fillStyle = PALETTE.goldBright;
    ctx.font = '600 18px "Palatino Linotype", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Brass Optical Spectroscope', PANEL.x + 28, PANEL.y + 30);
    ctx.fillStyle = '#c4a472';
    ctx.font = '10px Consolas, monospace';
    ctx.fillText('DRAG OPTICS · ↑↓ SELECT · ←→ ADJUST · [/] ALIGN · Q/E PRISM', PANEL.x + 28, PANEL.y + 50);

    // Top mode buttons & actions
    drawButton(ctx, c.modePrism, 'Prism', state.modeIndex === 0, state.hoveredControl === 'modePrism');
    drawButton(ctx, c.modeGrating, 'Grating', state.modeIndex === 1, state.hoveredControl === 'modeGrating');
    drawButton(ctx, c.modeHarmonic, 'Harmonic', state.modeIndex === 2, state.hoveredControl === 'modeHarmonic');
    drawButton(ctx, c.btnPulse, 'Lock [Space]', false, state.hoveredControl === 'btnPulse', true);
    drawButton(ctx, c.btnCalib, 'Calibrate [R]', false, state.hoveredControl === 'btnCalib', true);
    drawButton(ctx, c.close, '✕', false, state.hoveredControl === 'close');

    // ---------------- Optical Ray Chamber ----------------
    ctx.fillStyle = '#110a06';
    roundRect(ctx, CHAMBER.x, CHAMBER.y, CHAMBER.w, CHAMBER.h, 10);
    ctx.fill();
    ctx.save();
    roundRect(ctx, CHAMBER.x, CHAMBER.y, CHAMBER.w, CHAMBER.h, 10);
    ctx.clip();

    // Faint brass measurement grid inside chamber
    ctx.strokeStyle = 'rgba(240, 184, 87, 0.07)';
    ctx.lineWidth = 1;
    for (let gx = CHAMBER.x + 32; gx < CHAMBER.x + CHAMBER.w; gx += 32) {
      ctx.beginPath(); ctx.moveTo(gx, CHAMBER.y); ctx.lineTo(gx, CHAMBER.y + CHAMBER.h); ctx.stroke();
    }
    for (let gy = CHAMBER.y + 32; gy < CHAMBER.y + CHAMBER.h; gy += 32) {
      ctx.beginPath(); ctx.moveTo(CHAMBER.x, gy); ctx.lineTo(CHAMBER.x + CHAMBER.w, gy); ctx.stroke();
    }
    // Optical center axis
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = 'rgba(255, 224, 148, 0.16)';
    ctx.beginPath(); ctx.moveTo(CHAMBER.x, LAMP_POS.y); ctx.lineTo(CHAMBER.x + CHAMBER.w, LAMP_POS.y); ctx.stroke();
    ctx.setLineDash([]);

    // Draw the physical optical ray path: Lamp -> Slit -> Collimating Lens -> Prism -> Spectrum Screen
    drawOpticalRays(ctx, src, lensX);

    // Draw collimating lens brass rail track
    ctx.fillStyle = '#5c3c19';
    ctx.fillRect(LENS_RAIL.x0 - 16, CHAMBER.y + CHAMBER.h - 24, (LENS_RAIL.x1 - LENS_RAIL.x0) + 32, 6);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1;
    ctx.strokeRect(LENS_RAIL.x0 - 16, CHAMBER.y + CHAMBER.h - 24, (LENS_RAIL.x1 - LENS_RAIL.x0) + 32, 6);

    // Ink Crucible / Arc Source Lamp
    drawSourceLamp(ctx, src);

    // Adjustable Entrance Slit Brass Jaws
    drawSlitJaws(ctx);

    // Movable Biconvex Collimating Glass Lens
    drawCollimatingLens(ctx, lensX);

    // Rotating Equilateral Crystal Prism
    drawCrystalPrism(ctx);

    // Receiving parchment strip screen inside right edge of chamber
    ctx.fillStyle = '#edd5a4';
    ctx.fillRect(SCREEN_X, CHAMBER.y + 26, 12, CHAMBER.h - 52);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(SCREEN_X, CHAMBER.y + 26, 12, CHAMBER.h - 52);

    // Light-pulse traveling ring animation
    if (state.pulseProgress >= 0) {
      const px = LAMP_POS.x + state.pulseProgress * (SCREEN_X - LAMP_POS.x);
      ctx.strokeStyle = `rgba(255, 240, 178, ${(1 - state.pulseProgress) * 0.9})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(px, LAMP_POS.y, 8 + state.pulseProgress * 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Component labels in chamber
    ctx.font = '600 9.5px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(235, 200, 134, 0.65)';
    ctx.fillText('SOURCE', LAMP_POS.x, CHAMBER.y + CHAMBER.h - 10);
    ctx.fillText('SLIT', SLIT_X, CHAMBER.y + CHAMBER.h - 10);
    ctx.fillText('LENS', lensX, CHAMBER.y + CHAMBER.h - 10);
    ctx.fillText('PRISM', PRISM_POS.x, CHAMBER.y + CHAMBER.h - 10);

    ctx.restore();
    ctx.strokeStyle = 'rgba(230, 174, 76, 0.5)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, CHAMBER.x, CHAMBER.y, CHAMBER.w, CHAMBER.h, 10);
    ctx.stroke();

    // ---------------- Right Parchment Spectrum Observation Plate ----------------
    drawObservationPlate(ctx, src);

    // ---------------- Bottom Interactive Component Control Deck ----------------
    drawControlDeck(ctx, c);

    // Celebratory completion banner once all elemental absorption lines are matched
    if (ELEMENT_LOCKS.every((e) => e.unlocked)) {
      const bx = PANEL.x + 210;
      const by = PANEL.y + 188;
      const bw = PANEL.w - 420;
      const bh = 86;
      ctx.fillStyle = 'rgba(20, 12, 6, 0.92)';
      roundRect(ctx, bx, by, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = '#7ef5a8';
      ctx.lineWidth = 2.4;
      roundRect(ctx, bx, by, bw, bh, 12);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7ef5a8';
      ctx.font = '700 19px "Palatino Linotype", Georgia, serif';
      ctx.fillText('★  ALL ABSORPTION LINES MATCHED  ★', bx + bw * 0.5, by + 32);
      ctx.fillStyle = PALETTE.goldBright;
      ctx.font = '600 12px Consolas, monospace';
      ctx.fillText(`All ${ELEMENT_LOCKS.length} Elemental Seals Unlocked · Press ESC to return to the studio`, bx + bw * 0.5, by + 59);
    }

    ctx.restore();
  }

  function drawOpticalRays(ctx, src, lensX) {
    const gapHalf = 6 + state.slitWidth * 54;
    const focusDiff = state.lensFocus - 0.58; // positive = converging, negative = diverging
    const prismTilt = (state.prismAngle * Math.PI) / 180;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // 1. Source lamp fan into slit aperture
    const fanCount = 7;
    for (let i = 0; i < fanCount; i++) {
      const f = (i / (fanCount - 1)) * 2 - 1;
      const slitY = LAMP_POS.y + f * Math.min(gapHalf, 52);
      ctx.strokeStyle = src.lamp;
      ctx.globalAlpha = 0.24 + (1 - Math.abs(f)) * 0.24;
      ctx.lineWidth = 2.4 + state.slitWidth * 2;
      ctx.beginPath();
      ctx.moveTo(LAMP_POS.x + 14, LAMP_POS.y);
      ctx.lineTo(SLIT_X, slitY);

      // 2. Slit to Collimating Lens
      const toLensY = slitY + f * 12;
      ctx.lineTo(lensX, toLensY);

      // 3. Collimating Lens to Prism (parallel when focused near 0.58!)
      const prismY = PRISM_POS.y + (toLensY - PRISM_POS.y) * (1 - focusDiff * 1.15);
      ctx.lineTo(PRISM_POS.x - 16, prismY);
      ctx.stroke();
    }

    // 4. Dispersed individual wavelength bands leaving the rotating prism to the screen
    const modeSpread = MODES[state.modeIndex] === 'grating' ? 1.24 : MODES[state.modeIndex] === 'harmonic' ? 0.88 : 1.0;
    const alignOffset = state.alignment * 2.1; // vertical beam shift caused by misalignment
    const baseTiltOffset = Math.sin(prismTilt) * 92 + alignOffset;
    const blurSpread = Math.abs(focusDiff) * 28 + state.slitWidth * 14;
    const alignPower = 0.35 + 0.65 * state.alignmentScore;

    for (let i = 0; i < DISPERSION_BANDS.length; i++) {
      const band = DISPERSION_BANDS[i];
      const nm = band.nm;

      // Intensity weighted by active ink's spectral emission profile and alignment
      let energy = 0.24;
      for (const ln of src.lines) {
        const d = Math.abs(nm - ln.nm);
        energy += Math.max(0, 1 - d / (36 + blurSpread)) * ln.amp * 0.65;
      }
      energy = Math.min(1, energy) * alignPower;

      const entryY = PRISM_POS.y + band.refract * 16 + alignOffset * 0.35;
      const spreadY = band.refract * 108 * modeSpread + baseTiltOffset;
      const hitY = Math.max(CHAMBER.y + 32, Math.min(CHAMBER.y + CHAMBER.h - 32, PRISM_POS.y + spreadY));

      // Crisp refracted spectral band ribbon
      ctx.strokeStyle = waveCSS(nm, 0.22 + energy * 0.72);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 4.5 + energy * 6.5 + (state.slitWidth * 3.0);
      ctx.beginPath();
      ctx.moveTo(PRISM_POS.x + 12, entryY);
      ctx.lineTo(SCREEN_X, hitY);
      ctx.stroke();

      // Bright core ray for each wavelength band
      ctx.strokeStyle = waveCSS(nm, Math.min(1, 0.55 + energy * 0.45));
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(PRISM_POS.x + 12, entryY);
      ctx.lineTo(SCREEN_X, hitY);
      ctx.stroke();

      // Glowing band landing bar on the receiving screen strip
      ctx.fillStyle = waveCSS(nm, Math.min(1, 0.45 + energy * 0.55));
      ctx.fillRect(SCREEN_X + 1, hitY - 5, 10, 10);

      // Wavelength label next to separated band
      ctx.font = '600 9px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = waveCSS(nm, Math.min(1, 0.6 + energy * 0.4));
      ctx.fillText(`${nm}nm`, SCREEN_X - 8, hitY);
    }

    ctx.restore();
  }

  function drawSourceLamp(ctx, src) {
    ctx.save();
    const glow = ctx.createRadialGradient(LAMP_POS.x, LAMP_POS.y, 4, LAMP_POS.x, LAMP_POS.y, 48);
    glow.addColorStop(0, src.lamp);
    glow.addColorStop(1, 'rgba(255, 196, 84, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(LAMP_POS.x, LAMP_POS.y, 48, 0, Math.PI * 2);
    ctx.fill();

    // Brass oil-lamp crucible
    ctx.fillStyle = '#3b2412';
    roundRect(ctx, LAMP_POS.x - 18, LAMP_POS.y - 22, 34, 44, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing ink flame core
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.arc(LAMP_POS.x + 4, LAMP_POS.y, 9 + Math.sin(state.time * 6) * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSlitJaws(ctx) {
    const gapHalf = 6 + state.slitWidth * 54;
    const isHot = state.selectedComp === 0 || state.hoveredControl === 'slit_chamber' || state.dragging === 'slit_chamber';

    ctx.save();
    ctx.fillStyle = '#5f3f1d';
    ctx.strokeStyle = isHot ? PALETTE.goldBright : PALETTE.gold;
    ctx.lineWidth = isHot ? 2.4 : 1.5;

    // Upper jaw
    ctx.fillRect(SLIT_X - 7, CHAMBER.y + 10, 14, (LAMP_POS.y - gapHalf) - (CHAMBER.y + 10));
    ctx.strokeRect(SLIT_X - 7, CHAMBER.y + 10, 14, (LAMP_POS.y - gapHalf) - (CHAMBER.y + 10));
    // Lower jaw
    ctx.fillRect(SLIT_X - 7, LAMP_POS.y + gapHalf, 14, (CHAMBER.y + CHAMBER.h - 26) - (LAMP_POS.y + gapHalf));
    ctx.strokeRect(SLIT_X - 7, LAMP_POS.y + gapHalf, 14, (CHAMBER.y + CHAMBER.h - 26) - (LAMP_POS.y + gapHalf));
    ctx.restore();
  }

  function drawCollimatingLens(ctx, lx) {
    const isHot = state.selectedComp === 1 || state.hoveredControl === 'lens_chamber' || state.dragging === 'lens_chamber';
    const rH = 66;

    ctx.save();
    // Brass carriage mount down to rail
    ctx.fillStyle = '#7c5321';
    ctx.fillRect(lx - 5, LENS_RAIL.y + rH - 4, 10, (CHAMBER.y + CHAMBER.h - 22) - (LENS_RAIL.y + rH - 4));

    // Curved biconvex glass lens
    const lg = ctx.createLinearGradient(lx - 14, 0, lx + 14, 0);
    lg.addColorStop(0, 'rgba(186, 224, 240, 0.25)');
    lg.addColorStop(0.5, 'rgba(255, 246, 210, 0.55)');
    lg.addColorStop(1, 'rgba(186, 224, 240, 0.25)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(lx, LENS_RAIL.y - rH);
    ctx.quadraticCurveTo(lx + 24, LENS_RAIL.y, lx, LENS_RAIL.y + rH);
    ctx.quadraticCurveTo(lx - 24, LENS_RAIL.y, lx, LENS_RAIL.y - rH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isHot ? PALETTE.goldBright : '#d9b26f';
    ctx.lineWidth = isHot ? 2.6 : 1.8;
    ctx.stroke();

    // Sweet-spot resonance ring on lens rail
    const focusX = LENS_RAIL.x0 + 0.58 * (LENS_RAIL.x1 - LENS_RAIL.x0);
    ctx.fillStyle = Math.abs(state.lensFocus - 0.58) < 0.08 ? '#9ff0b8' : PALETTE.gold;
    ctx.beginPath();
    ctx.arc(focusX, CHAMBER.y + CHAMBER.h - 21, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCrystalPrism(ctx) {
    const isHot = state.selectedComp === 2 || state.hoveredControl === 'prism_chamber' || state.dragging === 'prism_chamber';
    const { x, y, r } = PRISM_POS;
    const rot = (state.prismAngle * Math.PI) / 180;

    ctx.save();
    ctx.translate(x, y);

    // Brass turntable dial ring
    ctx.strokeStyle = isHot ? 'rgba(255, 228, 152, 0.65)' : 'rgba(218, 162, 68, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r + 14, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(rot);

    // Equilateral glass prism triangle
    const pg = ctx.createLinearGradient(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6);
    pg.addColorStop(0, 'rgba(220, 240, 255, 0.34)');
    pg.addColorStop(0.5, 'rgba(255, 232, 168, 0.22)');
    pg.addColorStop(1, 'rgba(195, 160, 255, 0.30)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI * 2) / 3;
      const vx = Math.cos(a) * r;
      const vy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isHot ? PALETTE.goldBright : '#e6d39c';
    ctx.lineWidth = isHot ? 2.8 : 2;
    ctx.stroke();

    // Inner specular bevel glint
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -r + 10);
    ctx.lineTo(-r * 0.42, r * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  function drawObservationPlate(ctx, src) {
    ctx.save();
    ctx.fillStyle = '#150d08';
    roundRect(ctx, PLATE.x, PLATE.y, PLATE.w, PLATE.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 174, 76, 0.48)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, PLATE.x, PLATE.y, PLATE.w, PLATE.h, 10);
    ctx.stroke();

    ctx.fillStyle = PALETTE.goldBright;
    ctx.font = '600 10.5px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('OBSERVATION PLATE', PLATE.x + 14, PLATE.y + 19);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d4b47f';
    ctx.fillText(src.name.toUpperCase(), PLATE.x + PLATE.w - 14, PLATE.y + 19);

    // Inner spectrum graph box
    const sx = PLATE.x + 18;
    const sy = PLATE.y + 38;
    const sw = PLATE.w - 36;
    const sh = 148;
    ctx.fillStyle = '#090604';
    ctx.fillRect(sx, sy, sw, sh);

    // Compute visible emission curve at every 2px across the plate
    const blur = 5 + (1 - state.sharpness) * 24;
    for (let px = 0; px < sw; px += 2) {
      const u = px / (sw - 1);
      const nm = 380 + u * 370;
      let val = 0.04;
      for (const ln of src.lines) {
        const shifted = ln.nm - (state.prismAngle - 6) * 0.8;
        const d = Math.abs(nm - shifted);
        val += Math.exp(-(d * d) / (2 * blur * blur)) * ln.amp;
      }
      val = Math.min(1, val);
      if (MODES[state.modeIndex] === 'harmonic') {
        const wave = 0.5 + 0.5 * Math.sin(u * 38 + state.time * 4.5);
        val *= 0.6 + 0.4 * wave;
      }
      const barH = val * (sh - 22);
      ctx.fillStyle = waveCSS(nm, 0.25 + val * 0.72);
      ctx.fillRect(sx + px, sy + sh - barH - 6, 2, barH);
    }

    // Wavelength bottom color bar
    const g = ctx.createLinearGradient(sx, 0, sx + sw, 0);
    [400, 470, 540, 595, 650, 720].forEach((nm, i) => g.addColorStop(i / 5, waveCSS(nm)));
    ctx.fillStyle = g;
    ctx.fillRect(sx, sy + sh - 4, sw, 4);

    // Movable Filter Reticle crosshair
    const fx = sx + ((state.filterNm - 380) / 370) * sw;
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx, sy);
    ctx.lineTo(fx, sy + sh);
    ctx.stroke();
    ctx.fillStyle = waveCSS(state.filterNm);
    ctx.beginPath();
    ctx.arc(fx, sy + 7, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Draw dark absorption line indicators & elemental lock target brackets
    const elem = ELEMENT_LOCKS[state.elementIdx];
    if (elem) {
      elem.lines.forEach((nm) => {
        const lx = sx + ((nm - 380) / 370) * sw;
        const locked = state.lockedLines.includes(nm) || elem.unlocked;
        // Dark Fraunhofer-style absorption notch carved through the spectrum
        ctx.fillStyle = locked ? 'rgba(120, 255, 172, 0.35)' : 'rgba(6, 4, 3, 0.88)';
        ctx.fillRect(lx - 3, sy, 6, sh - 4);
        ctx.strokeStyle = locked ? '#7ef5a8' : '#ffe07d';
        ctx.lineWidth = locked ? 2 : 1.2;
        ctx.setLineDash(locked ? [] : [3, 3]);
        ctx.beginPath();
        ctx.moveTo(lx, sy);
        ctx.lineTo(lx, sy + sh - 4);
        ctx.stroke();
        ctx.setLineDash([]);
        // Target wavelength diamond marker at top
        ctx.fillStyle = locked ? '#7ef5a8' : '#ffe07d';
        ctx.beginPath();
        ctx.moveTo(lx, sy - 1);
        ctx.lineTo(lx + 4, sy + 5);
        ctx.lineTo(lx, sy + 11);
        ctx.lineTo(lx - 4, sy + 5);
        ctx.closePath();
        ctx.fill();
      });
    }

    // Scale labels
    ctx.fillStyle = 'rgba(224, 198, 148, 0.65)';
    ctx.font = '9.5px Consolas, monospace';
    ctx.textAlign = 'left'; ctx.fillText('380nm', sx, sy + sh + 13);
    ctx.textAlign = 'center'; ctx.fillText('565nm', sx + sw * 0.5, sy + sh + 13);
    ctx.textAlign = 'right'; ctx.fillText('750nm', sx + sw, sy + sh + 13);

    // Telemetry Readouts
    const ry = sy + sh + 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8aa79';
    ctx.font = '10px Consolas, monospace';
    ctx.fillText(`FILTER`, sx, ry);
    ctx.fillText(`ALIGNMENT`, sx, ry + 18);
    ctx.fillText(`SHARPNESS`, sx, ry + 36);
    ctx.fillText(`RESONANCE`, sx, ry + 54);

    ctx.textAlign = 'right';
    ctx.fillStyle = waveCSS(state.filterNm);
    ctx.fillText(`${Math.round(state.filterNm)} nm`, sx + sw, ry);
    const alignPct = Math.round(state.alignmentScore * 100);
    ctx.fillStyle = state.alignmentScore > 0.8 ? '#a2f2b6' : state.alignmentScore > 0.45 ? '#ffe284' : '#f06449';
    ctx.fillText(`${alignPct}%${state.alignmentScore > 0.85 ? ' ALIGNED' : ''}`, sx + sw, ry + 18);
    ctx.fillStyle = state.sharpness > 0.72 ? '#a2f2b6' : PALETTE.goldBright;
    ctx.fillText(`${Math.round(state.sharpness * 100)}%`, sx + sw, ry + 36);
    ctx.fillStyle = state.resonance > 0.6 ? '#ffe284' : '#c8aa79';
    ctx.fillText(`${Math.round(state.resonance * 100)}%${state.resonance > 0.75 ? ' ★ LOCK' : ''}`, sx + sw, ry + 54);

    // Active elemental target lock progress
    const curElem = ELEMENT_LOCKS[state.elementIdx];
    const unlockedCount = ELEMENT_LOCKS.filter((e) => e.unlocked).length;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe07d';
    ctx.font = '600 9.5px Consolas, monospace';
    ctx.fillText(`TARGET: ${curElem.name} (${state.lockedLines.length}/${curElem.lines.length})`, sx, ry + 74);
    ctx.textAlign = 'right';
    ctx.fillStyle = unlockedCount === ELEMENT_LOCKS.length ? '#7ef5a8' : '#c8aa79';
    ctx.fillText(`${unlockedCount}/${ELEMENT_LOCKS.length} SEALS`, sx + sw, ry + 74);

    ctx.strokeStyle = 'rgba(230, 174, 76, 0.35)';
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.restore();
  }

  function drawControlDeck(ctx, c) {
    const deckY = PANEL.y + PANEL.h - 106;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 10, 6, 0.65)';
    roundRect(ctx, PANEL.x + 24, deckY, PANEL.w - 48, 88, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 174, 76, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    drawSlider(ctx, c.slit, 'Slit', `${Math.round(state.slitWidth * 100)}%`, state.slitWidth, 0);
    drawSlider(ctx, c.lens, 'Focus', `${Math.round(state.lensFocus * 100)}%`, state.lensFocus, 1);
    drawSlider(ctx, c.prism, 'Prism', `${state.prismAngle >= 0 ? '+' : ''}${Math.round(state.prismAngle)}°`, (state.prismAngle + 42) / 84, 2);
    drawSlider(ctx, c.alignment, 'Alignment', `${state.alignment >= 0 ? '+' : ''}${Math.round(state.alignment)}°`, (state.alignment + 30) / 60, 3);
    drawSlider(ctx, c.filter, 'Filter λ', `${Math.round(state.filterNm)}nm`, (state.filterNm - 380) / 370, 4);

    // Source selector header
    ctx.fillStyle = '#c8aa79';
    ctx.font = '600 9.5px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('INK LIGHT SOURCE [1-4]', PANEL.x + 772, deckY + 13);

    c.sources.forEach((s) => {
      const active = state.sourceIndex === s.idx;
      const hover = state.hoveredControl === `src_${s.idx}`;
      ctx.fillStyle = active ? 'rgba(230, 174, 76, 0.22)' : hover ? 'rgba(255,255,255,0.08)' : '#1d120b';
      roundRect(ctx, s.x, s.y, s.w, s.h, 5);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.goldBright : 'rgba(230, 174, 76, 0.28)';
      ctx.lineWidth = active ? 1.6 : 1;
      ctx.stroke();

      ctx.fillStyle = s.ink.color;
      ctx.beginPath();
      ctx.arc(s.x + 12, s.y + 13, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,228,152,0.5)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = active ? PALETTE.goldBright : '#d7be92';
      ctx.font = '10.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.ink.name.split(' ')[0], s.x + 22, s.y + 13.5);
    });
    ctx.restore();
  }

  function drawSlider(ctx, rect, label, valText, norm, compIdx) {
    const selected = state.selectedComp === compIdx;
    const hover = state.hoveredControl === COMPONENTS[compIdx] || state.dragging === COMPONENTS[compIdx];
    const trackY = rect.y + 11;

    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = selected ? PALETTE.goldBright : '#d4b888';
    ctx.font = `${selected ? '700' : '600'} 10px Consolas, monospace`;
    ctx.fillText(selected ? `▸ ${label}` : label, rect.x, rect.y - 10);

    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText(valText, rect.x + rect.w, rect.y - 10);

    // Rail
    ctx.fillStyle = '#0e0805';
    roundRect(ctx, rect.x, trackY - 3, rect.w, 6, 3);
    ctx.fill();
    ctx.fillStyle = selected || hover ? PALETTE.gold : '#9c6e2c';
    roundRect(ctx, rect.x, trackY - 3, Math.max(6, rect.w * norm), 6, 3);
    ctx.fill();

    // Brass knob thumb
    const kx = rect.x + rect.w * norm;
    ctx.fillStyle = PALETTE.goldBright;
    ctx.strokeStyle = '#24140b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(kx, trackY, hover || selected ? 8 : 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawButton(ctx, rect, text, active, hover, accent = false) {
    ctx.save();
    ctx.fillStyle = active
      ? 'rgba(230, 174, 76, 0.28)'
      : accent
        ? (hover ? 'rgba(230, 174, 76, 0.26)' : 'rgba(230, 174, 76, 0.14)')
        : (hover ? 'rgba(255, 255, 255, 0.12)' : '#23140b');
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
    ctx.fill();
    ctx.strokeStyle = active || hover ? PALETTE.goldBright : 'rgba(230, 174, 76, 0.36)';
    ctx.lineWidth = active ? 1.8 : 1.1;
    ctx.stroke();

    ctx.fillStyle = active || accent || hover ? PALETTE.goldBright : '#d9c096';
    ctx.font = '600 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
    ctx.restore();
  }

  return {
    state,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle,
    isOpen: () => state.open,
    allUnlocked: () => ELEMENT_LOCKS.every((e) => e.unlocked),
    setSourceIndex,
    update,
    draw,
    autoCalibrate,
    triggerPulse
  };
})();
