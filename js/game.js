/**
 * Calligraphy Spectroscope 2D — Main Game Loop & Interactive Studio Engine
 * Coordinates logical canvas dimensions (1280x720), delta-time loop,
 * keyboard & mouse controls, studio prop interactions, calligraphy painting
 * on the central parchment scroll, and an antique brass spectroscope dial.
 */
(function () {
  const { WORLD, PALETTE, INKS, BRUSHES, SCROLL_PAD, PROPS, SYMBOLS, PLAYER } = window.StudioConfig;
  const Input = window.StudioInput;
  const Renderer = window.StudioRenderer;
  const Player = window.StudioPlayer;
  const Emitter = window.SpectralEmitter;
  const Spectro = window.MainSpectroscope;
  const AudioSynth = window.CalligAudio;

  // Main display canvas & offscreen parchment calligraphy layer
  const canvas = document.getElementById('studioCanvas');
  const ctx = canvas.getContext('2d');

  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = WORLD.width;
  inkCanvas.height = WORLD.height;
  const inkCtx = inkCanvas.getContext('2d');

  // HUD DOM references
  const hudStatus = document.getElementById('hudStatus');
  const hudInk = document.getElementById('hudInk');
  const hudBrush = document.getElementById('hudBrush');
  const hudHealth = document.getElementById('hudHealth');
  const hudTimer = document.getElementById('hudTimer');
  const hudLevel = document.getElementById('hudLevel');
  const hudScore = document.getElementById('hudScore');
  const hudSpecBat = document.getElementById('hudSpecBat');
  const menuOverlay = document.getElementById('menuOverlay');
  const btnPlay = document.getElementById('btnPlay');
  const hudDashBat = document.getElementById('hudDashBat');
  const hudFps = document.getElementById('hudFps');
  const hudToast = document.getElementById('hudToast');
  const btnPause = document.getElementById('btnPause');
  const btnGuides = document.getElementById('btnGuides');
  const btnLanterns = document.getElementById('btnLanterns');
  const btnAudio = document.getElementById('btnAudio');
  const btnClear = document.getElementById('btnClear');
  const btnReset = document.getElementById('btnReset');
  const btnSpectro = document.getElementById('btnSpectro');
  const btnEmitter = document.getElementById('btnEmitter');

  // Core game/studio state
  const state = {
    paused: false,
    time: 0,
    lastFrame: performance.now(),
    fpsFrames: 0,
    fpsTimer: 0,
    fps: 60,

    selectedInkIndex: 0, // 0: Obsidian, 1: Sepia, 2: Gold, 3: Cinnabar
    selectedBrushIndex: 0,
    lanternsLit: true,
    showGuides: false,
    symbolBoost: 0,
    specBattery: 100,
    timeLeft: 120,
    level: 1,
    score: 0,
    victory: false,

    cursor: {
      x: WORLD.centerX,
      y: WORLD.centerY,
      vx: 0,
      vy: 0,
      speed: 0,
      angle: 0,
      usingKeyboard: false
    },

    drawing: false,
    lastDrawPt: null,
    strokeCount: 0,
    hoveredProp: null,

    inkCanvas,
    motes: [],
    particles: [],

    // Compact live brass spectroscope readings
    spectro: {
      bins: new Float32Array(16),
      energy: 0,
      angle: 0,
      freq: 0
    }
  };

  let toastTimeout = null;

  // ---------------- Initialization ----------------
  function init() {
    setupCanvasDimensions();
    seedDustMotes();
    Renderer.buildStaticScene();
    Input.attach(canvas);
    bindHUD();

    // Paint an inviting subtle golden-ink calligraphic flourish on the main scroll
    paintSampleFlourish(false);

    updateHUD();
    showToast('Welcome to the Ancient Calligraphy Studio — paint on the scroll or explore props');
    requestAnimationFrame(loop);
  }

  function setupCanvasDimensions() {
    const dpr = Math.min(WORLD.maxDpr, window.devicePixelRatio || 1);
    canvas.width = Math.round(WORLD.width * dpr);
    canvas.height = Math.round(WORLD.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fitCanvasToViewport();
  }

  function fitCanvasToViewport() {
    const frame = document.getElementById('canvasFrame');
    const availW = frame ? frame.clientWidth : window.innerWidth;
    const availH = frame ? frame.clientHeight : window.innerHeight;
    const scale = Math.min(availW / WORLD.width, availH / WORLD.height);
    canvas.style.width = `${Math.floor(WORLD.width * scale)}px`;
    canvas.style.height = `${Math.floor(WORLD.height * scale)}px`;
  }

  function seedDustMotes() {
    state.motes = [];
    for (let i = 0; i < 46; i++) {
      state.motes.push({
        x: Math.random() * WORLD.width,
        y: Math.random() * WORLD.height,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 14,
        r: 1.0 + Math.random() * 2.1,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function bindHUD() {
    btnPause.addEventListener('click', togglePause);
    btnGuides.addEventListener('click', () => {
      state.showGuides = !state.showGuides;
      btnGuides.classList.toggle('active', state.showGuides);
      showToast(state.showGuides ? 'Scroll ruling guides shown' : 'Scroll ruling guides hidden');
    });
    btnLanterns.addEventListener('click', toggleLanterns);
    btnAudio.addEventListener('click', () => {
      const next = !AudioSynth.isEnabled();
      AudioSynth.setEnabled(next);
      btnAudio.classList.toggle('active', next);
      if (next) AudioSynth.playChime(587.33);
      showToast(next ? 'Studio chimes & brush synth enabled' : 'Audio muted');
    });
    btnClear.addEventListener('click', clearScroll);
    btnReset.addEventListener('click', resetStudio);
    if (btnPlay) {
      btnPlay.addEventListener('click', () => startLevel(1));
    }
    document.querySelectorAll('.lvl-btn').forEach((btn) => {
      btn.addEventListener('click', () => startLevel(Number(btn.dataset.level) || 1));
    });
    if (btnSpectro) {
      btnSpectro.addEventListener('click', () => {
        const open = Spectro.toggle();
        if (open) Spectro.setSourceIndex(state.selectedInkIndex);
        btnSpectro.classList.toggle('active', open);
        AudioSynth.playChime(open ? 587.33 : 392);
        showToast(open ? 'Optical spectroscope bench opened' : 'Spectroscope closed');
      });
    }
    if (btnEmitter) {
      btnEmitter.addEventListener('click', () => {
        const label = Emitter.cycleBand();
        AudioSynth.playChime(659.25);
        showToast(`Light emitter: ${label}`);
      });
    }

    window.addEventListener('resize', fitCanvasToViewport);
  }

  function showToast(msg) {
    if (!hudToast) return;
    hudToast.textContent = msg;
    hudToast.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => hudToast.classList.remove('show'), 2500);
  }

  function startLevel(num) {
    state.level = Math.max(1, Math.min(3, num));
    state.timeLeft = state.level === 1 ? 180 : state.level === 2 ? 120 : 90;
    state.specBattery = 100;
    state.victory = false;
    state.paused = false;
    Player.reset();
    if (menuOverlay) menuOverlay.classList.add('hidden');
    btnPause.classList.remove('active');
    btnPause.textContent = 'Pause';
    updateHUD();
    AudioSynth.playChime(523.25 + state.level * 65);
    showToast(`Level ${state.level} started — Unlock all 6 elemental seals!`);
  }

  function updateHUD() {
    const ink = INKS[state.selectedInkIndex];
    const brush = BRUSHES[state.selectedBrushIndex];
    if (hudLevel) hudLevel.textContent = `LVL ${state.level}`;
    if (hudScore) hudScore.textContent = `SCORE ${state.score}`;
    if (hudInk) {
      hudInk.innerHTML = `<span class="dot" style="background:${ink.color}"></span>${ink.name}`;
    }
    if (hudBrush) {
      hudBrush.textContent = brush.name;
    }
    if (hudStatus) {
      hudStatus.textContent = state.paused ? 'PAUSED' : `${WORLD.width}×${WORLD.height}`;
    }
    if (hudTimer) {
      const t = Math.max(0, Math.ceil(state.timeLeft));
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = String(t % 60).padStart(2, '0');
      hudTimer.textContent = `${mm}:${ss}`;
      hudTimer.style.color = t <= 25 ? '#ff8b78' : '#ffe07d';
    }
    if (hudHealth) {
      const hp = Math.round(Player.state.health ?? 100);
      hudHealth.textContent = `HP ${hp}%`;
      hudHealth.style.color = hp <= 30 ? '#ff8b78' : hp <= 60 ? '#ffe07d' : '#a8f0bc';
    }
    if (hudSpecBat) {
      const sb = Math.round(state.specBattery);
      hudSpecBat.textContent = `SPEC ${sb}%`;
      hudSpecBat.style.color = sb <= 25 ? '#ff8b78' : '#7fd8ff';
    }
    if (hudDashBat) {
      const db = Math.round(Player.state.dashBattery ?? 100);
      hudDashBat.textContent = `DASH ${db}%`;
      hudDashBat.style.color = db < 35 ? '#ff8b78' : '#ffe07d';
    }
    if (hudFps) {
      hudFps.textContent = `${state.fps} FPS`;
    }
  }

  // ---------------- Core Actions ----------------
  function togglePause() {
    state.paused = !state.paused;
    btnPause.classList.toggle('active', state.paused);
    btnPause.textContent = state.paused ? 'Resume' : 'Pause';
    if (state.paused) AudioSynth.silence();
    updateHUD();
  }

  function toggleLanterns() {
    state.lanternsLit = !state.lanternsLit;
    btnLanterns.classList.toggle('active', state.lanternsLit);
    spawnBurst(WORLD.centerX, 240, state.lanternsLit ? 'rgba(255,214,112,ALPHA)' : 'rgba(120,86,44,ALPHA)', 18);
    AudioSynth.playChime(state.lanternsLit ? 659.25 : 329.63);
    showToast(state.lanternsLit ? 'Golden lanterns kindled' : 'Studio lanterns dimmed');
  }

  function clearScroll() {
    inkCtx.clearRect(0, 0, WORLD.width, WORLD.height);
    state.strokeCount = 0;
    state.spectro.bins.fill(0);
    state.spectro.energy = 0;
    spawnBurst(SCROLL_PAD.x + SCROLL_PAD.w * 0.5, SCROLL_PAD.y + SCROLL_PAD.h * 0.5, 'rgba(255,220,136,ALPHA)', 20);
    showToast('Parchment scroll cleared');
  }

  function resetStudio() {
    Player.reset();
    state.specBattery = 100;
    state.timeLeft = 120;
    state.victory = false;
    state.cursor.x = WORLD.centerX;
    state.cursor.y = WORLD.centerY;
    state.selectedInkIndex = 0;
    state.selectedBrushIndex = 0;
    state.lanternsLit = true;
    state.showGuides = false;
    state.paused = false;
    btnPause.classList.remove('active');
    btnPause.textContent = 'Pause';
    btnGuides.classList.remove('active');
    btnLanterns.classList.add('active');
    inkCtx.clearRect(0, 0, WORLD.width, WORLD.height);
    paintSampleFlourish(false);
    updateHUD();
    showToast('Studio recentered');
  }

  function spawnBurst(x, y, colorTemplate, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 110;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 14,
        life: 0.75 + Math.random() * 0.4,
        size: 1.8 + Math.random() * 3.0,
        color: colorTemplate
      });
    }
  }

  function isInsideScrollPad(x, y) {
    return (
      x >= SCROLL_PAD.x + 8 &&
      x <= SCROLL_PAD.x + SCROLL_PAD.w - 8 &&
      y >= SCROLL_PAD.y + 8 &&
      y <= SCROLL_PAD.y + SCROLL_PAD.h - 8
    );
  }

  function findPropAt(x, y) {
    // Check specific small props before the large scroll pad
    for (let i = PROPS.length - 1; i >= 0; i--) {
      const p = PROPS[i];
      if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) {
        return p;
      }
    }
    return null;
  }

  function findNearestProp(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (let i = 0; i < PROPS.length; i++) {
      const p = PROPS[i];
      if (p.type === 'scroll_pad') continue;
      // Distance to closest edge of prop AABB so walking near wide desks/racks works cleanly
      const cx = Math.max(p.x, Math.min(x, p.x + p.w));
      const cy = Math.max(p.y, Math.min(y, p.y + p.h));
      const d = Math.hypot(x - cx, y - cy);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function interactWithProp(prop) {
    if (!prop) return;
    const cx = prop.x + prop.w * 0.5;
    const cy = prop.y + prop.h * 0.5;

    if (prop.type === 'ink') {
      state.selectedInkIndex = prop.inkIndex;
      const ink = INKS[prop.inkIndex];
      spawnBurst(cx, cy, ink.id === 'cinnabar' ? 'rgba(220,86,62,ALPHA)' : 'rgba(255,214,116,ALPHA)', 16);
      AudioSynth.playChime(392 + prop.inkIndex * 65);
      showToast(`Dipped brush in ${ink.name}`);
      updateHUD();
    } else if (prop.type === 'brush_rack') {
      state.selectedBrushIndex = (state.selectedBrushIndex + 1) % BRUSHES.length;
      const brush = BRUSHES[state.selectedBrushIndex];
      spawnBurst(cx, cy, 'rgba(255,222,138,ALPHA)', 16);
      AudioSynth.playChime(523.25);
      showToast(`Selected brush: ${brush.name}`);
      updateHUD();
    } else if (prop.type === 'glyph_scroll') {
      state.symbolBoost = 1.45;
      spawnBurst(cx, cy, 'rgba(255,232,146,ALPHA)', 26);
      AudioSynth.playChime(659.25);
      showToast(`${prop.label} resonates with golden light`);
    } else if (prop.type === 'sample_flourish') {
      paintSampleFlourish(true);
      spawnBurst(SCROLL_PAD.x + SCROLL_PAD.w * 0.5, SCROLL_PAD.y + SCROLL_PAD.h * 0.5, 'rgba(255,218,120,ALPHA)', 24);
      AudioSynth.playChime(440);
      showToast('Inscribed a calligraphic flourish on the scroll');
    } else if (prop.type === 'lantern_toggle') {
      toggleLanterns();
    }
  }

  /**
   * Draw an authentic golden-and-ink calligraphic curve onto the center scroll.
   */
  function paintSampleFlourish(withGoldAccent) {
    const cx = SCROLL_PAD.x + SCROLL_PAD.w * 0.5;
    const cy = SCROLL_PAD.y + SCROLL_PAD.h * 0.52;
    const samples = 96;

    for (let i = 1; i <= samples; i++) {
      const u0 = (i - 1) / samples;
      const u1 = i / samples;
      const p0 = flourishPoint(cx, cy, u0);
      const p1 = flourishPoint(cx, cy, u1);
      const swell = 0.22 + 0.78 * Math.sin(u1 * Math.PI);
      const color = withGoldAccent ? '#c98824' : '#24170e';
      drawCalligSegment(p0.x, p0.y, p1.x, p1.y, 13 * swell, color, withGoldAccent ? 0.85 : 0.78, 0.72);
    }

    // Subtle secondary golden ribbon accent
    for (let i = 1; i <= 54; i++) {
      const u0 = (i - 1) / 54;
      const u1 = i / 54;
      const x0 = SCROLL_PAD.x + 88 + u0 * (SCROLL_PAD.w - 176);
      const y0 = cy + 44 + Math.sin(u0 * Math.PI * 2) * 14;
      const x1 = SCROLL_PAD.x + 88 + u1 * (SCROLL_PAD.w - 176);
      const y1 = cy + 44 + Math.sin(u1 * Math.PI * 2) * 14;
      drawCalligSegment(x0, y0, x1, y1, 4.5 * Math.sin(u1 * Math.PI), '#c68a28', 0.65, 0.6);
    }
    state.strokeCount++;
  }

  function flourishPoint(cx, cy, u) {
    const ang = -Math.PI * 0.78 + u * Math.PI * 2.1;
    const rx = 180 * (0.48 + 0.52 * u);
    const ry = 66;
    return {
      x: cx + Math.cos(ang) * rx * 0.96,
      y: cy - 12 + Math.sin(ang * 1.5) * ry * 0.82
    };
  }

  function drawCalligSegment(x0, y0, x1, y1, width, color, alpha = 0.92, nibAngle = 0.72) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 2));
    const hw = Math.max(1.2, width * 0.5);
    const ox = Math.cos(nibAngle) * hw;
    const oy = Math.sin(nibAngle) * hw;

    inkCtx.save();
    inkCtx.globalAlpha = alpha;
    inkCtx.fillStyle = color;
    inkCtx.beginPath();
    inkCtx.moveTo(x0 - ox, y0 - oy);
    inkCtx.lineTo(x0 + ox, y0 + oy);
    inkCtx.lineTo(x1 + ox, y1 + oy);
    inkCtx.lineTo(x1 - ox, y1 - oy);
    inkCtx.closePath();
    inkCtx.fill();

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      inkCtx.beginPath();
      inkCtx.arc(x0 + dx * t, y0 + dy * t, hw * 0.36, 0, Math.PI * 2);
      inkCtx.fill();
    }
    inkCtx.restore();
  }

  // ---------------- Update Step (Game Loop) ----------------
  function update(dt) {
    // Keyboard shortcuts (even while paused for P)
    if (Input.wasPressed('KeyP')) {
      togglePause();
    }
    if (state.paused) {
      Input.endFrame();
      return;
    }

    // Toggle main adjustable optical spectroscope bench (O)
    if (Input.wasPressed('KeyO')) {
      const open = Spectro.toggle();
      if (open) Spectro.setSourceIndex(state.selectedInkIndex);
      if (btnSpectro) btnSpectro.classList.toggle('active', open);
      AudioSynth.playChime(open ? 587.33 : 392);
      showToast(open ? 'Optical spectroscope bench opened' : 'Spectroscope closed');
      Input.endFrame();
      return;
    }

    // Countdown timer ticks during active play (triggers Game Over at 0:00)
    if (!state.victory) {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      if (state.timeLeft <= 0) {
        state.paused = true;
        btnPause.classList.add('active');
        btnPause.textContent = 'Resume';
        updateHUD();
        AudioSynth.playChime(180);
        showToast('GAME OVER — Time expired! Press R to retry.');
        Input.endFrame();
        return;
      }
    } else {
      // Final celebratory completion fireworks animation
      if (Math.random() < dt * 4.5) {
        spawnBurst(
          160 + Math.random() * 960,
          140 + Math.random() * 440,
          Math.random() > 0.5 ? 'rgba(255,224,132,ALPHA)' : 'rgba(126,245,168,ALPHA)',
          24
        );
      }
    }

    // Spectroscope battery drains faster while open (4.2%/s) and recharges while closed
    if (Spectro.isOpen()) {
      state.specBattery = Math.max(0, state.specBattery - dt * 4.2);
      if (state.specBattery <= 25 && state.specBattery > 0 && Math.floor(state.time * 2) % 6 === 0 && !state.lowSpecWarned) {
        state.lowSpecWarned = true;
        AudioSynth.playChime(260);
        showToast('⚠ LOW SPEC BATTERY! Close bench (O) to recharge.');
      } else if (state.specBattery > 30) {
        state.lowSpecWarned = false;
      }
      if (state.specBattery <= 0) {
        Spectro.close();
        if (btnSpectro) btnSpectro.classList.remove('active');
        state.paused = true;
        btnPause.classList.add('active');
        btnPause.textContent = 'Resume';
        updateHUD();
        AudioSynth.playChime(180);
        showToast('GAME OVER — Spectroscope battery depleted! Press R to retry.');
        Input.endFrame();
        return;
      }
    } else {
      state.specBattery = Math.min(100, state.specBattery + dt * 6.5);
    }

    // While the main spectroscope bench is open, route keyboard & mouse to it
    // while ink spills continue patrolling the studio floor
    if (Spectro.isOpen()) {
      const ev = Spectro.update(dt, Input);
      if (ev) {
        if (ev.sourceChanged !== undefined) {
          state.selectedInkIndex = ev.sourceChanged;
          updateHUD();
        }
        // Extra energy cost for advanced spectroscope operations (locking/calibrating)
        if (ev.toast && (ev.toast.includes('Locked') || ev.toast.includes('auto-calibrated') || ev.toast.includes('pulse'))) {
          state.specBattery = Math.max(0, state.specBattery - 8);
          if (ev.toast.includes('Locked')) state.score += 250;
          updateHUD();
        }
        if (ev.allUnlocked) {
          state.symbolBoost = 2.0;
          state.score += 500 + Math.round(state.timeLeft * 10);
          if (state.level < 3) {
            state.level++;
            state.timeLeft = state.level === 2 ? 120 : 90;
            state.specBattery = 100;
            showToast(`★ LEVEL COMPLETE! Advancing to Level ${state.level} — Score: ${state.score}`);
          } else {
            state.victory = true;
            showToast(`★ GRAND VICTORY! All 3 levels cleared — Final Score: ${state.score}! Press R to replay!`);
          }
          spawnBurst(WORLD.centerX, WORLD.centerY, 'rgba(126,245,168,ALPHA)', 48);
          spawnBurst(WORLD.centerX, WORLD.centerY, 'rgba(255,224,132,ALPHA)', 48);
          updateHUD();
        }
        if (ev.chime) AudioSynth.playChime(ev.chime);
        if (ev.toast && !ev.allUnlocked) showToast(ev.toast);
      }
      if (btnSpectro) btnSpectro.classList.toggle('active', Spectro.isOpen());
      Emitter.update(dt);
      if (window.InkSpills) window.InkSpills.update(dt, Player.state);
      Input.endFrame();
      return;
    }

    state.time += dt;
    state.symbolBoost = Math.max(0, state.symbolBoost - dt * 0.55);
    Emitter.update(dt);
    if (window.InkSpills && window.InkSpills.update(dt, Player.state)) {
      spawnBurst(Player.state.x, Player.state.y, 'rgba(220,76,58,ALPHA)', 18);
      AudioSynth.playChime(Player.state.health <= 0 ? 180 : 240);
      updateHUD();
      if (Player.state.health <= 0) {
        state.paused = true;
        btnPause.classList.add('active');
        btnPause.textContent = 'Resume';
        showToast('Ink overwhelmed you! Press R to restart the studio.');
      } else {
        showToast(`⚠ Ink spill! Slowed & -15 HP (${Math.round(Player.state.health)}% left)`);
      }
    }

    // Cycle spectral light emitter wavelength band (V) or toggle power (Shift+V)
    if (Input.wasPressed('KeyV')) {
      if (Input.isDown('ShiftLeft') || Input.isDown('ShiftRight')) {
        const on = Emitter.toggle();
        AudioSynth.playChime(on ? 659.25 : 293.66);
        showToast(on ? 'Spectral light emitter activated' : 'Spectral light emitter off');
      } else {
        const label = Emitter.cycleBand();
        AudioSynth.playChime(587.33);
        showToast(`Emitter band: ${label}`);
      }
    }

    // Quick number keys 1-4 select ink bottles
    if (Input.wasPressed('Digit1')) { state.selectedInkIndex = 0; updateHUD(); showToast(`Ink: ${INKS[0].name}`); }
    if (Input.wasPressed('Digit2')) { state.selectedInkIndex = 1; updateHUD(); showToast(`Ink: ${INKS[1].name}`); }
    if (Input.wasPressed('Digit3')) { state.selectedInkIndex = 2; updateHUD(); showToast(`Ink: ${INKS[2].name}`); }
    if (Input.wasPressed('Digit4')) { state.selectedInkIndex = 3; updateHUD(); showToast(`Ink: ${INKS[3].name}`); }

    if (Input.wasPressed('KeyB')) {
      state.selectedBrushIndex = (state.selectedBrushIndex + 1) % BRUSHES.length;
      updateHUD();
      showToast(`Brush: ${BRUSHES[state.selectedBrushIndex].name}`);
    }
    if (Input.wasPressed('KeyG')) {
      state.showGuides = !state.showGuides;
      btnGuides.classList.toggle('active', state.showGuides);
    }
    if (Input.wasPressed('KeyL')) toggleLanterns();
    if (Input.wasPressed('KeyC')) clearScroll();
    if (Input.wasPressed('KeyR')) resetStudio();

    // 1. Update player character movement (WASD / Arrow keys), Dash (Shift / Space), & collisions
    const move = Input.getMoveVector();
    const dashKey = Input.wasPressed('ShiftLeft') || Input.wasPressed('ShiftRight') || Input.wasPressed('Space');
    if (dashKey && (move.x !== 0 || move.y !== 0)) {
      if (Player.triggerDash()) {
        spawnBurst(Player.state.x, Player.state.y, 'rgba(255,224,132,ALPHA)', 16);
        AudioSynth.playChime(659.25);
      } else {
        showToast('Dash battery recharging!');
      }
    }
    let nearbySymBoost = 0;
    const scanPt = Player.getInteractPoint();
    for (let i = 0; i < SYMBOLS.length; i++) {
      const d = Math.hypot(SYMBOLS[i].x - scanPt.x, SYMBOLS[i].y - scanPt.y);
      if (d < 125) {
        nearbySymBoost = Math.max(nearbySymBoost, 1 - d / 125);
      }
    }
    Player.update(dt, move, nearbySymBoost);

    if (Player.state.moving) {
      // Gently feed player movement & nearby symbol resonance into the spectroscope dial
      feedSpectroscope(Player.state.speed * (0.45 + nearbySymBoost * 0.9), Player.state.facing);
      if (nearbySymBoost > 0.25) {
        state.symbolBoost = Math.max(state.symbolBoost, nearbySymBoost * 0.55);
      }
    }

    // 2. Update mouse calligraphy brush cursor independently so player can walk AND paint
    const prevX = state.cursor.x;
    const prevY = state.cursor.y;
    if (Input.mouse.inside) {
      state.cursor.usingKeyboard = false;
      state.cursor.x = Input.mouse.x;
      state.cursor.y = Input.mouse.y;
    }

    state.cursor.vx = (state.cursor.x - prevX) / Math.max(0.001, dt);
    state.cursor.vy = (state.cursor.y - prevY) / Math.max(0.001, dt);
    state.cursor.speed = Math.hypot(state.cursor.vx, state.cursor.vy);
    if (state.cursor.speed > 8) {
      state.cursor.angle = Math.atan2(state.cursor.vy, state.cursor.vx);
    }

    // Hover detection: prefer mouse-hovered prop, otherwise nearest prop in player reach
    let hovered = Input.mouse.inside ? findPropAt(state.cursor.x, state.cursor.y) : null;
    if (!hovered || hovered.type === 'scroll_pad') {
      const nearProp = findNearestProp(Player.state.x, Player.state.y, PLAYER.interactRange);
      if (nearProp) hovered = nearProp;
    }
    state.hoveredProp = hovered;

    // Mouse wheel cycles brush size/style quickly
    if (Input.mouse.wheelDelta !== 0) {
      const len = BRUSHES.length;
      state.selectedBrushIndex = (state.selectedBrushIndex + (Input.mouse.wheelDelta > 0 ? 1 : len - 1)) % len;
      updateHUD();
      showToast(`Brush: ${BRUSHES[state.selectedBrushIndex].name}`);
    }

    // Keyboard interaction (E / Space) uses nearest prop to player carrying spectroscope
    if (Input.wasPressed('KeyE') || Input.wasPressed('Space')) {
      const targetProp = findNearestProp(Player.state.x, Player.state.y, PLAYER.interactRange) ||
        (state.hoveredProp && state.hoveredProp.type !== 'scroll_pad' ? state.hoveredProp : null);
      if (targetProp) {
        interactWithProp(targetProp);
      } else {
        // Trigger a golden spectroscope scan pulse from the handheld device
        const pt = Player.getInteractPoint();
        state.symbolBoost = 1.25;
        spawnBurst(pt.x, pt.y, 'rgba(255,222,126,ALPHA)', 18);
        feedSpectroscope(560, Player.state.facing);
        AudioSynth.playChime(523.25);
        showToast('Spectroscope harmonic scan pulse');
      }
    }

    // Mouse click on emitter, interactive studio props, or start drawing on scroll pad
    if (Input.mouse.justPressed) {
      if (Emitter.isHit(state.cursor.x, state.cursor.y)) {
        const label = Emitter.cycleBand();
        spawnBurst(Emitter.EMITTER.x, Emitter.EMITTER.y, 'rgba(255,228,152,ALPHA)', 18);
        AudioSynth.playChime(659.25);
        showToast(`Emitter band: ${label}`);
      } else if (Math.hypot(state.cursor.x - (WORLD.width - 96), state.cursor.y - (WORLD.height - 88)) <= 62) {
        // Clicking the corner brass spectroscope dial opens the main optical bench
        const open = Spectro.toggle();
        if (open) Spectro.setSourceIndex(state.selectedInkIndex);
        if (btnSpectro) btnSpectro.classList.toggle('active', open);
        AudioSynth.playChime(open ? 587.33 : 392);
        showToast(open ? 'Optical spectroscope bench opened' : 'Spectroscope closed');
      } else {
        const prop = findPropAt(state.cursor.x, state.cursor.y);
        if (prop && prop.type !== 'scroll_pad') {
          interactWithProp(prop);
        } else if (isInsideScrollPad(state.cursor.x, state.cursor.y)) {
          state.drawing = true;
          state.lastDrawPt = { x: state.cursor.x, y: state.cursor.y };
          state.strokeCount++;
        }
      }
    }

    // Active calligraphy stroke drawing on the central parchment scroll via mouse drag
    if (state.drawing && isInsideScrollPad(state.cursor.x, state.cursor.y)) {
      if (!state.lastDrawPt) {
        state.lastDrawPt = { x: state.cursor.x, y: state.cursor.y };
      }
      const dist = Math.hypot(state.cursor.x - state.lastDrawPt.x, state.cursor.y - state.lastDrawPt.y);
      if (dist > 1.2) {
        const ink = INKS[state.selectedInkIndex];
        const brush = BRUSHES[state.selectedBrushIndex];
        const speedThin = Math.max(0.32, 1 - state.cursor.speed / 1200);
        const w = Math.max(2, brush.width * (0.35 + 0.85 * speedThin));
        drawCalligSegment(
          state.lastDrawPt.x, state.lastDrawPt.y,
          state.cursor.x, state.cursor.y,
          w, ink.color, 0.9, (brush.angle * Math.PI) / 180
        );

        // Emit subtle golden shimmer sparks when painting
        if (Math.random() < (ink.id === 'gold' ? 0.65 : 0.25)) {
          state.particles.push({
            x: state.cursor.x,
            y: state.cursor.y,
            vx: (Math.random() - 0.5) * 32,
            vy: -14 - Math.random() * 28,
            life: 0.55 + Math.random() * 0.35,
            size: 1.5 + Math.random() * 1.8,
            color: ink.id === 'cinnabar' ? 'rgba(232,96,70,ALPHA)' : 'rgba(255,222,126,ALPHA)'
          });
        }

        // Feed live stroke energy into the compact brass spectroscope dial
        feedSpectroscope(state.cursor.speed, state.cursor.angle);
        AudioSynth.update({
          speed: state.cursor.speed,
          curvature: 0.4,
          wavelength: 440 + ((state.cursor.angle + Math.PI) / (Math.PI * 2)) * 280,
          pressure: speedThin
        });
        state.lastDrawPt = { x: state.cursor.x, y: state.cursor.y };
      }
    }

    if (Input.mouse.justReleased || !Input.mouse.down) {
      if (state.drawing) AudioSynth.silence();
      state.drawing = false;
      state.lastDrawPt = null;
    }

    // Update spectroscope harmonic decay
    state.spectro.energy *= Math.pow(0.22, dt);
    state.spectro.freq *= Math.pow(0.25, dt);
    for (let i = 0; i < state.spectro.bins.length; i++) {
      state.spectro.bins[i] *= Math.pow(0.18, dt);
    }

    // Update floating golden dust motes
    state.motes.forEach((m) => {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.phase += dt * 1.8;
      if (m.y < -8) {
        m.y = WORLD.height + 8;
        m.x = Math.random() * WORLD.width;
      }
      if (m.x < -8) m.x = WORLD.width + 8;
      if (m.x > WORLD.width + 8) m.x = -8;
    });

    // Update interaction particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 38 * dt;
      p.life -= dt * 1.25;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    Input.endFrame();
  }

  function feedSpectroscope(speed, angle) {
    const norm = Math.min(1, speed / 900);
    state.spectro.energy = Math.min(1, state.spectro.energy * 0.6 + norm * 0.5);
    state.spectro.angle = angle;
    state.spectro.freq = norm * 14.5 + 1.2;

    const bins = state.spectro.bins;
    const center = Math.floor((((angle + Math.PI) / (Math.PI * 2)) * bins.length)) % bins.length;
    for (let i = 0; i < bins.length; i++) {
      const dist = Math.min(Math.abs(i - center), bins.length - Math.abs(i - center));
      const bump = Math.max(0, 1 - dist / 4.2) * norm;
      bins[i] = Math.min(1, Math.max(bins[i], bump));
    }
  }

  // ---------------- Compact Antique Brass Spectroscope Dial ----------------
  function drawSpectroscopeDial(ctx) {
    const cx = WORLD.width - 96;
    const cy = WORLD.height - 88;
    const r = 56;

    ctx.save();
    // Drop shadow & dark ink dial face
    ctx.fillStyle = 'rgba(10, 6, 3, 0.62)';
    ctx.beginPath();
    ctx.arc(cx + 3, cy + 5, r + 4, 0, Math.PI * 2);
    ctx.fill();

    const faceGrad = ctx.createRadialGradient(cx, cy, 6, cx, cy, r);
    faceGrad.addColorStop(0, '#2c1b10');
    faceGrad.addColorStop(1, '#120b07');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Burnished brass bezel ring
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 228, 152, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
    ctx.stroke();

    // 16 radial harmonic spectrum bars inside dial
    const bins = state.spectro.bins;
    for (let i = 0; i < bins.length; i++) {
      const a = (i / bins.length) * Math.PI * 2 - Math.PI * 0.5;
      const len = 14 + bins[i] * 28;
      ctx.strokeStyle = bins[i] > 0.35 ? PALETTE.goldBright : 'rgba(218, 158, 66, 0.5)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }

    // Live stroke heading needle
    ctx.strokeStyle = '#ffdf8e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(state.spectro.angle) * (r - 12), cy + Math.sin(state.spectro.angle) * (r - 12));
    ctx.stroke();

    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    // Engraved readout text
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 224, 148, 0.85)';
    ctx.font = '600 9px Consolas, monospace';
    ctx.fillText('SPECTROSCOPE', cx, cy - r - 8);
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText(`${state.spectro.freq.toFixed(1)} Hz`, cx, cy + r - 12);
    ctx.restore();
  }

  // ---------------- Render & Main Loop ----------------
  function render() {
    Renderer.renderDynamic(ctx, state.time, state);
    drawSpectroscopeDial(ctx);
    Spectro.draw(ctx);
  }

  function loop(now) {
    const rawDt = (now - state.lastFrame) / 1000;
    state.lastFrame = now;
    const dt = Math.max(0, Math.min(WORLD.maxDelta, rawDt));

    state.fpsFrames++;
    state.fpsTimer += rawDt;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.fpsFrames / state.fpsTimer);
      state.fpsFrames = 0;
      state.fpsTimer = 0;
      updateHUD();
    }

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  init();
})();
