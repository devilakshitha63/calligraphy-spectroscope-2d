/**
 * Calligraphy Spectroscope 2D — Main Studio Controller
 * Orchestrates the 3-layer HiDPI canvas stack, pointer input, undo/redo history,
 * animated specimen playback, live optical nib reticle, and PNG export.
 */
(function () {
  const { NIBS, PALETTES, wavelengthToCSS } = window.CalligConfig;
  const { drawSegment, drawFullStroke, mulberry32 } = window.CalligBrush;
  const Spectro = window.CalligSpectroscope;
  const AudioSynth = window.CalligAudio;
  const Presets = window.CalligPresets;

  // Application state
  const state = {
    theme: 'obsidian', // 'obsidian' | 'washi'
    nib: 'prism',
    palette: 'spectral',
    size: 22,
    angle: 42,
    dispersion: 65,
    smooth: 55,
    splatter: true,
    showGuides: true,
    showReticle: true,
    strokes: [],
    redoStack: [],
    activeStroke: null,
    activeRng: null,
    smoothedPt: null,
    pointer: { x: 0, y: 0, inside: false, down: false, angle: 0, speed: 0, wavelength: 540 },
    playback: null, // active animated replay / specimen state
    dpr: 1,
    stageW: 800,
    stageH: 600,
    seedCounter: 101
  };

  // DOM Elements
  const stage = document.getElementById('canvasStage');
  const bgCanvas = document.getElementById('bgCanvas');
  const inkCanvas = document.getElementById('inkCanvas');
  const overlayCanvas = document.getElementById('overlayCanvas');
  const bgCtx = bgCanvas.getContext('2d');
  const inkCtx = inkCanvas.getContext('2d');
  const overlayCtx = overlayCanvas.getContext('2d');

  const stageHint = document.getElementById('stageHint');
  const statusStrokeCount = document.getElementById('statusStrokeCount');
  const statusNibReadout = document.getElementById('statusNibReadout');
  const btnUndo = document.getElementById('btnUndo');
  const btnRedo = document.getElementById('btnRedo');
  const btnReplay = document.getElementById('btnReplay');
  const btnClear = document.getElementById('btnClear');
  const btnGuides = document.getElementById('btnGuides');
  const btnReticle = document.getElementById('btnReticle');
  const btnAudio = document.getElementById('btnAudio');
  const btnTheme = document.getElementById('btnTheme');
  const btnExport = document.getElementById('btnExport');
  const toastEl = document.getElementById('toast');

  const sliderSize = document.getElementById('sliderSize');
  const sliderAngle = document.getElementById('sliderAngle');
  const sliderDispersion = document.getElementById('sliderDispersion');
  const sliderSmooth = document.getElementById('sliderSmooth');
  const outSize = document.getElementById('outSize');
  const outAngle = document.getElementById('outAngle');
  const outDispersion = document.getElementById('outDispersion');
  const outSmooth = document.getElementById('outSmooth');
  const chkSplatter = document.getElementById('chkSplatter');

  let toastTimer = null;
  let lastCoverageCalc = 0;

  // ---------------- UI Initialization ----------------
  function initUI() {
    // Populate pigment palette swatches
    const palContainer = document.getElementById('paletteSelector');
    PALETTES.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = 'swatch-btn' + (p.id === state.palette ? ' active' : '');
      btn.dataset.palette = p.id;
      btn.title = p.name;
      btn.setAttribute('aria-label', p.name);
      btn.style.setProperty('--swatch', p.swatch);
      btn.addEventListener('click', () => {
        state.palette = p.id;
        syncPaletteUI();
        showToast(`Ink: ${p.name}`);
      });
      palContainer.appendChild(btn);
    });

    // Populate specimen preset buttons
    const specContainer = document.getElementById('specimenList');
    Presets.SPECIMENS.forEach((spec) => {
      const btn = document.createElement('button');
      btn.className = 'specimen-btn';
      btn.innerHTML = `<span>${spec.name}</span><span class="spec-meta">${spec.meta}</span>`;
      btn.addEventListener('click', () => loadSpecimen(spec));
      specContainer.appendChild(btn);
    });

    // Nib selector cards
    document.querySelectorAll('.nib-card').forEach((card) => {
      card.addEventListener('click', () => {
        const nib = card.dataset.nib;
        state.nib = nib;
        const preset = NIBS[nib];
        if (preset) {
          state.size = preset.defaultSize;
          state.angle = preset.defaultAngle;
          syncSliders();
        }
        syncNibUI();
        updateStatusReadout();
      });
    });

    // Spectroscope view mode pills
    document.querySelectorAll('#spectroModeSelector .pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('#spectroModeSelector .pill').forEach((p) => {
          p.classList.remove('active');
          p.setAttribute('aria-selected', 'false');
        });
        pill.classList.add('active');
        pill.setAttribute('aria-selected', 'true');
        Spectro.setMode(pill.dataset.mode);
      });
    });

    // Sliders
    sliderSize.addEventListener('input', () => {
      state.size = Number(sliderSize.value);
      outSize.textContent = `${state.size} px`;
      updateStatusReadout();
    });
    sliderAngle.addEventListener('input', () => {
      state.angle = Number(sliderAngle.value);
      outAngle.textContent = `${state.angle}°`;
      updateStatusReadout();
    });
    sliderDispersion.addEventListener('input', () => {
      state.dispersion = Number(sliderDispersion.value);
      outDispersion.textContent = `${state.dispersion}%`;
    });
    sliderSmooth.addEventListener('input', () => {
      state.smooth = Number(sliderSmooth.value);
      outSmooth.textContent = `${state.smooth}%`;
    });
    chkSplatter.addEventListener('change', () => {
      state.splatter = chkSplatter.checked;
    });

    // Topbar buttons
    btnUndo.addEventListener('click', undo);
    btnRedo.addEventListener('click', redo);
    btnReplay.addEventListener('click', replayAllStrokes);
    btnClear.addEventListener('click', clearCanvas);

    btnGuides.addEventListener('click', () => {
      state.showGuides = !state.showGuides;
      btnGuides.classList.toggle('active', state.showGuides);
      renderBackground();
    });
    btnReticle.addEventListener('click', () => {
      state.showReticle = !state.showReticle;
      btnReticle.classList.toggle('active', state.showReticle);
    });
    btnAudio.addEventListener('click', () => {
      const next = !AudioSynth.isEnabled();
      AudioSynth.setEnabled(next);
      btnAudio.classList.toggle('active', next);
      showToast(next ? 'Harmonic audio synth enabled' : 'Audio muted');
    });
    btnTheme.addEventListener('click', toggleTheme);
    btnExport.addEventListener('click', exportPNG);

    // Keyboard shortcuts
    window.addEventListener('keydown', onKeyDown);

    syncSliders();
    updateStatusReadout();
  }

  function syncNibUI() {
    document.querySelectorAll('.nib-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.nib === state.nib);
    });
  }

  function syncPaletteUI() {
    document.querySelectorAll('.swatch-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.palette === state.palette);
    });
  }

  function syncSliders() {
    sliderSize.value = state.size;
    outSize.textContent = `${state.size} px`;
    sliderAngle.value = state.angle;
    outAngle.textContent = `${state.angle}°`;
    sliderDispersion.value = state.dispersion;
    outDispersion.textContent = `${state.dispersion}%`;
    sliderSmooth.value = state.smooth;
    outSmooth.textContent = `${state.smooth}%`;
  }

  function updateStatusReadout() {
    const n = state.strokes.length;
    statusStrokeCount.textContent = `${n} stroke${n === 1 ? '' : 's'}`;
    const nibLabel = (NIBS[state.nib] && NIBS[state.nib].label) || state.nib;
    statusNibReadout.textContent = `${nibLabel} · ${state.size}px · ${state.angle}°`;
    btnUndo.disabled = n === 0 && !state.playback;
    btnRedo.disabled = state.redoStack.length === 0;
    btnReplay.disabled = n === 0;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2100);
  }

  function hideHint() {
    if (stageHint) stageHint.classList.add('hidden');
  }

  // ---------------- Canvas Sizing & Paper Background ----------------
  function resizeAll() {
    state.dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = stage.getBoundingClientRect();
    state.stageW = Math.max(240, Math.floor(rect.width));
    state.stageH = Math.max(240, Math.floor(rect.height));

    [bgCanvas, inkCanvas, overlayCanvas].forEach((c) => {
      c.width = Math.floor(state.stageW * state.dpr);
      c.height = Math.floor(state.stageH * state.dpr);
    });
    bgCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    inkCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    overlayCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    renderBackground();
    redrawAllStrokes();
    Spectro.resize();
  }

  function renderBackground() {
    const w = state.stageW;
    const h = state.stageH;
    const isLight = state.theme === 'washi';

    bgCtx.clearRect(0, 0, w, h);

    // Base surface gradient
    const grad = bgCtx.createRadialGradient(w * 0.5, h * 0.44, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    if (isLight) {
      grad.addColorStop(0, '#fbf6ea');
      grad.addColorStop(0.65, '#f2ead8');
      grad.addColorStop(1, '#e5dbc6');
    } else {
      grad.addColorStop(0, '#161922');
      grad.addColorStop(0.6, '#101319');
      grad.addColorStop(1, '#0b0d12');
    }
    bgCtx.fillStyle = grad;
    bgCtx.fillRect(0, 0, w, h);

    // Procedural subtle paper fibers / optical grain
    const rng = mulberry32(4242);
    const fiberCount = Math.min(900, Math.floor((w * h) / 680));
    bgCtx.lineWidth = 0.7;
    for (let i = 0; i < fiberCount; i++) {
      const fx = rng() * w;
      const fy = rng() * h;
      const len = 6 + rng() * 18;
      const ang = rng() * Math.PI * 2;
      bgCtx.strokeStyle = isLight
        ? `rgba(110, 88, 56, ${(0.025 + rng() * 0.04).toFixed(3)})`
        : `rgba(255, 245, 224, ${(0.012 + rng() * 0.022).toFixed(3)})`;
      bgCtx.beginPath();
      bgCtx.moveTo(fx, fy);
      bgCtx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      bgCtx.stroke();
    }

    if (!state.showGuides) return;

    // Classical calligraphy ruling lines (ascender / waist / baseline / descender)
    const cy = h * 0.5;
    const xHeight = Math.min(130, Math.max(76, h * 0.21));
    const lines = [
      { y: cy - xHeight * 1.45, solid: false, label: 'ASC' },
      { y: cy - xHeight * 0.5,  solid: false, label: 'X-H' },
      { y: cy + xHeight * 0.5,  solid: true,  label: 'BASE' },
      { y: cy + xHeight * 1.45, solid: false, label: 'DESC' }
    ];

    bgCtx.save();
    bgCtx.font = '600 9px Consolas, monospace';
    bgCtx.textAlign = 'left';

    lines.forEach((ln) => {
      const y = Math.round(ln.y) + 0.5;
      bgCtx.strokeStyle = isLight
        ? (ln.solid ? 'rgba(130, 88, 42, 0.24)' : 'rgba(130, 88, 42, 0.12)')
        : (ln.solid ? 'rgba(240, 184, 110, 0.18)' : 'rgba(255, 255, 255, 0.07)');
      bgCtx.lineWidth = ln.solid ? 1.1 : 1;
      bgCtx.setLineDash(ln.solid ? [] : [4, 6]);
      bgCtx.beginPath();
      bgCtx.moveTo(28, y);
      bgCtx.lineTo(w - 28, y);
      bgCtx.stroke();

      bgCtx.setLineDash([]);
      bgCtx.fillStyle = isLight ? 'rgba(120, 84, 46, 0.34)' : 'rgba(240, 184, 110, 0.25)';
      bgCtx.fillText(ln.label, 34, y - 4);
    });

    // Subtle 55° Copperplate slant guide lines
    const slantRad = (55 * Math.PI) / 180;
    const dxSlant = h / Math.tan(slantRad);
    bgCtx.strokeStyle = isLight ? 'rgba(130, 88, 42, 0.06)' : 'rgba(255, 255, 255, 0.03)';
    bgCtx.lineWidth = 1;
    bgCtx.setLineDash([2, 8]);
    for (let sx = -dxSlant; sx < w + dxSlant; sx += 96) {
      bgCtx.beginPath();
      bgCtx.moveTo(sx + dxSlant * 0.5, 0);
      bgCtx.lineTo(sx - dxSlant * 0.5, h);
      bgCtx.stroke();
    }

    // Center vertical optical axis tick
    bgCtx.setLineDash([]);
    bgCtx.strokeStyle = isLight ? 'rgba(130, 88, 42, 0.1)' : 'rgba(79, 209, 197, 0.08)';
    bgCtx.beginPath();
    bgCtx.moveTo(Math.round(w * 0.5) + 0.5, 26);
    bgCtx.lineTo(Math.round(w * 0.5) + 0.5, h - 26);
    bgCtx.stroke();
    bgCtx.restore();
  }

  function redrawAllStrokes() {
    inkCtx.clearRect(0, 0, state.stageW, state.stageH);
    state.strokes.forEach((stroke) => {
      drawFullStroke(inkCtx, stroke, state.theme);
    });
    updateInkCoverage();
  }

  function updateInkCoverage() {
    const now = performance.now();
    if (now - lastCoverageCalc < 180 && state.strokes.length > 0) return;
    lastCoverageCalc = now;

    if (state.strokes.length === 0) {
      Spectro.setCoverage(0);
      return;
    }

    // Sample a tiny downscaled view for ultra-fast approximate ink coverage %
    const sampleW = 64;
    const sampleH = 48;
    const tmp = updateInkCoverage.tmp || (updateInkCoverage.tmp = document.createElement('canvas'));
    tmp.width = sampleW;
    tmp.height = sampleH;
    const tCtx = tmp.getContext('2d');
    tCtx.clearRect(0, 0, sampleW, sampleH);
    tCtx.drawImage(inkCanvas, 0, 0, sampleW, sampleH);
    const data = tCtx.getImageData(0, 0, sampleW, sampleH).data;
    let inked = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 28) inked++;
    }
    const pct = (inked / (sampleW * sampleH)) * 100;
    Spectro.setCoverage(pct);
  }

  // ---------------- Pointer Drawing Input ----------------
  function getStagePoint(e) {
    const rect = overlayCanvas.getBoundingClientRect();
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? Math.max(0.08, Math.min(1, e.pressure)) : undefined;
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure,
      t: performance.now()
    };
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cancelPlayback();
    hideHint();

    overlayCanvas.setPointerCapture(e.pointerId);
    const pt = getStagePoint(e);
    state.pointer.down = true;
    state.pointer.inside = true;
    state.pointer.x = pt.x;
    state.pointer.y = pt.y;
    state.smoothedPt = { ...pt };

    const seed = state.seedCounter++;
    state.activeRng = mulberry32(seed);
    state.activeStroke = {
      nib: state.nib,
      palette: state.palette,
      size: state.size,
      angle: state.angle,
      dispersion: state.dispersion,
      splatter: state.splatter,
      seed,
      points: [{ ...pt }]
    };

    // Place a crisp initial ink touch dot for taps
    const initPt = { x: pt.x + 0.35, y: pt.y + 0.35, pressure: pt.pressure, t: pt.t + 8 };
    const kin = drawSegment(inkCtx, state.activeStroke, null, pt, initPt, state.theme, state.activeRng);
    if (kin) {
      Spectro.pushSample(kin);
      AudioSynth.update({
        speed: kin.speed,
        curvature: kin.curvature,
        wavelength: kin.wavelength,
        pressure: pt.pressure || 0.65
      });
    }
  }

  function onPointerMove(e) {
    const raw = getStagePoint(e);
    state.pointer.inside = true;

    if (!state.pointer.down || !state.activeStroke) {
      state.pointer.x = raw.x;
      state.pointer.y = raw.y;
      return;
    }

    // Gentle exponential smoothing stabilizer
    const factor = 1 - (state.smooth / 100) * 0.72;
    const prevSmooth = state.smoothedPt || raw;
    const pt = {
      x: prevSmooth.x + (raw.x - prevSmooth.x) * factor,
      y: prevSmooth.y + (raw.y - prevSmooth.y) * factor,
      pressure: raw.pressure,
      t: raw.t
    };
    state.smoothedPt = pt;
    state.pointer.x = pt.x;
    state.pointer.y = pt.y;

    const pts = state.activeStroke.points;
    const prev = pts[pts.length - 1];
    const prev2 = pts.length >= 2 ? pts[pts.length - 2] : null;
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.1) return;

    pts.push(pt);
    const kin = drawSegment(inkCtx, state.activeStroke, prev2, prev, pt, state.theme, state.activeRng);
    if (kin) {
      state.pointer.angle = kin.angle;
      state.pointer.speed = kin.speed;
      state.pointer.wavelength = kin.wavelength;
      Spectro.pushSample(kin);
      AudioSynth.update({
        speed: kin.speed,
        curvature: kin.curvature,
        wavelength: kin.wavelength,
        pressure: pt.pressure !== undefined ? pt.pressure : 0.62
      });
    }
  }

  function onPointerUp(e) {
    if (!state.pointer.down) return;
    state.pointer.down = false;
    try {
      overlayCanvas.releasePointerCapture(e.pointerId);
    } catch (_) {}

    if (state.activeStroke && state.activeStroke.points.length >= 2) {
      state.strokes.push(state.activeStroke);
      state.redoStack = [];
      updateStatusReadout();
      updateInkCoverage();
    }
    state.activeStroke = null;
    state.activeRng = null;
    AudioSynth.silence();
  }

  function onPointerLeave() {
    state.pointer.inside = false;
  }

  // ---------------- Undo / Redo / Clear / Theme ----------------
  function undo() {
    cancelPlayback();
    if (state.strokes.length === 0) return;
    state.redoStack.push(state.strokes.pop());
    redrawAllStrokes();
    updateStatusReadout();
  }

  function redo() {
    cancelPlayback();
    if (state.redoStack.length === 0) return;
    state.strokes.push(state.redoStack.pop());
    redrawAllStrokes();
    updateStatusReadout();
  }

  function clearCanvas() {
    cancelPlayback();
    state.strokes = [];
    state.redoStack = [];
    inkCtx.clearRect(0, 0, state.stageW, state.stageH);
    Spectro.reset();
    updateStatusReadout();
    showToast('Canvas cleared');
  }

  function toggleTheme() {
    state.theme = state.theme === 'obsidian' ? 'washi' : 'obsidian';
    document.documentElement.setAttribute('data-theme', state.theme);
    renderBackground();
    redrawAllStrokes();
    showToast(state.theme === 'obsidian' ? 'Obsidian optical studio' : 'Archival washi parchment');
  }

  // ---------------- Animated Specimen & Stroke Playback ----------------
  function cancelPlayback() {
    if (state.playback) {
      state.playback = null;
      AudioSynth.silence();
    }
  }

  function startPlayback(strokeList, clearBefore = true) {
    cancelPlayback();
    hideHint();
    if (clearBefore) {
      state.strokes = [];
      state.redoStack = [];
      inkCtx.clearRect(0, 0, state.stageW, state.stageH);
      Spectro.reset();
    }
    if (!strokeList || strokeList.length === 0) return;

    state.playback = {
      queue: strokeList,
      strokeIdx: 0,
      ptIdx: 1,
      rng: mulberry32(strokeList[0].seed || 700),
      activeObj: null,
      waitUntil: performance.now(),
      accumulator: 0,
      lastTime: performance.now()
    };
    updateStatusReadout();
  }

  function stepPlayback(now) {
    const pb = state.playback;
    if (!pb) return;
    if (now < pb.waitUntil) return;

    const dt = Math.min(48, now - pb.lastTime);
    pb.lastTime = now;

    const src = pb.queue[pb.strokeIdx];
    if (!src) {
      state.playback = null;
      AudioSynth.silence();
      updateStatusReadout();
      updateInkCoverage();
      return;
    }

    if (!pb.activeObj) {
      pb.rng = mulberry32(src.seed || (state.seedCounter++));
      pb.activeObj = {
        nib: src.nib,
        palette: src.palette,
        size: src.size,
        angle: src.angle,
        dispersion: src.dispersion,
        splatter: src.splatter,
        seed: src.seed || state.seedCounter,
        points: [src.points[0]]
      };
      pb.ptIdx = 1;
    }

    // Advance smoothly at ~3-4 segments per frame for lively rhythmic calligraphy
    const speedPts = Math.max(1, Math.round(dt * 0.14 + 1));
    for (let i = 0; i < speedPts; i++) {
      if (pb.ptIdx >= src.points.length) {
        state.strokes.push(pb.activeObj);
        pb.activeObj = null;
        pb.strokeIdx++;
        pb.waitUntil = now + (src.offsetNext || 150);
        updateStatusReadout();
        updateInkCoverage();
        if (pb.strokeIdx >= pb.queue.length) {
          state.playback = null;
          AudioSynth.silence();
        }
        return;
      }

      const prev2 = pb.ptIdx >= 2 ? src.points[pb.ptIdx - 2] : null;
      const prev = src.points[pb.ptIdx - 1];
      const curr = src.points[pb.ptIdx];
      pb.activeObj.points.push(curr);

      const kin = drawSegment(inkCtx, pb.activeObj, prev2, prev, curr, state.theme, pb.rng);
      if (kin) {
        state.pointer.x = curr.x;
        state.pointer.y = curr.y;
        state.pointer.angle = kin.angle;
        state.pointer.speed = kin.speed;
        state.pointer.wavelength = kin.wavelength;
        Spectro.pushSample(kin);
        AudioSynth.update({
          speed: kin.speed,
          curvature: kin.curvature,
          wavelength: kin.wavelength,
          pressure: curr.pressure !== undefined ? curr.pressure : 0.65
        });
      }
      pb.ptIdx++;
    }
  }

  function loadSpecimen(spec) {
    state.nib = spec.nib;
    state.palette = spec.palette;
    state.size = spec.size;
    state.angle = spec.angle;
    state.dispersion = spec.dispersion;
    syncNibUI();
    syncPaletteUI();
    syncSliders();
    updateStatusReadout();

    const built = spec.build(state.stageW, state.stageH);
    const strokes = built.map((item, idx) => ({
      nib: spec.nib,
      palette: spec.palette,
      size: spec.size,
      angle: spec.angle,
      dispersion: spec.dispersion,
      splatter: state.splatter,
      seed: 900 + idx * 71,
      points: item.points,
      offsetNext: 160
    }));
    startPlayback(strokes, true);
    showToast(`Specimen: ${spec.name}`);
  }

  function replayAllStrokes() {
    if (state.strokes.length === 0) return;
    const copy = state.strokes.map((s) => ({ ...s, points: s.points.slice(), offsetNext: 180 }));
    startPlayback(copy, true);
    showToast('Replaying calligraphic sequence');
  }

  // ---------------- Live Optical Nib Reticle Overlay ----------------
  function drawOverlay() {
    overlayCtx.clearRect(0, 0, state.stageW, state.stageH);

    const isPlaying = Boolean(state.playback);
    if (!state.showReticle || (!state.pointer.inside && !isPlaying)) return;

    const x = state.pointer.x;
    const y = state.pointer.y;
    const nibRad = (state.angle * Math.PI) / 180;
    const hw = state.size * 0.5;
    const isLight = state.theme === 'washi';
    const ringCol = isLight ? 'rgba(138, 86, 30, 0.42)' : 'rgba(240, 184, 110, 0.45)';
    const waveCol = wavelengthToCSS(state.pointer.wavelength, state.pointer.down || isPlaying ? 0.85 : 0.4);

    overlayCtx.save();

    // Outer optical dispersion ring
    const dispRadius = Math.max(12, hw + 9 + (state.dispersion / 100) * 6);
    overlayCtx.strokeStyle = waveCol;
    overlayCtx.lineWidth = state.pointer.down || isPlaying ? 1.5 : 1;
    overlayCtx.setLineDash([3, 4]);
    overlayCtx.beginPath();
    overlayCtx.arc(x, y, dispRadius, 0, Math.PI * 2);
    overlayCtx.stroke();

    // Precision nib-angle chisel bar preview
    overlayCtx.setLineDash([]);
    overlayCtx.strokeStyle = ringCol;
    overlayCtx.lineWidth = 2.1;
    overlayCtx.lineCap = 'round';
    overlayCtx.beginPath();
    overlayCtx.moveTo(x - Math.cos(nibRad) * hw, y - Math.sin(nibRad) * hw);
    overlayCtx.lineTo(x + Math.cos(nibRad) * hw, y + Math.sin(nibRad) * hw);
    overlayCtx.stroke();

    // Live stroke tangent velocity vector while drawing or playing
    if (state.pointer.down || isPlaying) {
      const vecLen = Math.min(48, 12 + state.pointer.speed * 0.035);
      overlayCtx.strokeStyle = waveCol;
      overlayCtx.lineWidth = 1.2;
      overlayCtx.beginPath();
      overlayCtx.moveTo(x, y);
      overlayCtx.lineTo(x + Math.cos(state.pointer.angle) * vecLen, y + Math.sin(state.pointer.angle) * vecLen);
      overlayCtx.stroke();
    }

    // Center focal pip
    overlayCtx.fillStyle = isLight ? '#1f1b16' : '#fff7e6';
    overlayCtx.beginPath();
    overlayCtx.arc(x, y, 1.8, 0, Math.PI * 2);
    overlayCtx.fill();

    overlayCtx.restore();
  }

  // ---------------- PNG Export ----------------
  function exportPNG() {
    const out = document.createElement('canvas');
    out.width = bgCanvas.width;
    out.height = bgCanvas.height;
    const oCtx = out.getContext('2d');
    oCtx.drawImage(bgCanvas, 0, 0);
    oCtx.drawImage(inkCanvas, 0, 0);

    // Add a refined minimal optical spectrum stamp in the bottom-right corner
    const scale = state.dpr;
    const w = state.stageW;
    const h = state.stageH;
    oCtx.save();
    oCtx.scale(scale, scale);
    const barW = 110;
    const grad = oCtx.createLinearGradient(w - barW - 24, 0, w - 24, 0);
    grad.addColorStop(0, wavelengthToCSS(400, 0.8));
    grad.addColorStop(0.35, wavelengthToCSS(495, 0.8));
    grad.addColorStop(0.68, wavelengthToCSS(585, 0.8));
    grad.addColorStop(1, wavelengthToCSS(710, 0.8));
    oCtx.fillStyle = grad;
    oCtx.fillRect(w - barW - 24, h - 22, barW, 2.5);
    oCtx.fillStyle = state.theme === 'washi' ? 'rgba(60,46,32,0.55)' : 'rgba(241,237,228,0.5)';
    oCtx.font = '600 9.5px Consolas, monospace';
    oCtx.textAlign = 'right';
    oCtx.fillText('CALLIGRAPHY SPECTROSCOPE 2D', w - 24, h - 28);
    oCtx.restore();

    const link = document.createElement('a');
    link.download = `calligraphy-spectroscope-${Date.now()}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    showToast('Exported high-resolution PNG');
  }

  // ---------------- Keyboard Shortcuts ----------------
  function onKeyDown(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }

    switch (e.key.toLowerCase()) {
      case '[':
        state.size = Math.max(4, state.size - 2);
        syncSliders();
        updateStatusReadout();
        break;
      case ']':
        state.size = Math.min(64, state.size + 2);
        syncSliders();
        updateStatusReadout();
        break;
      case 'g':
        state.showGuides = !state.showGuides;
        btnGuides.classList.toggle('active', state.showGuides);
        renderBackground();
        break;
      case 'o':
        state.showReticle = !state.showReticle;
        btnReticle.classList.toggle('active', state.showReticle);
        break;
      case 'r':
        replayAllStrokes();
        break;
      case 'c':
        clearCanvas();
        break;
    }
  }

  // ---------------- Main Render Loop ----------------
  function loop(now) {
    stepPlayback(now);
    Spectro.tick(now);
    drawOverlay();
    requestAnimationFrame(loop);
  }

  // ---------------- Boot ----------------
  initUI();
  Spectro.init(document.getElementById('spectroCanvas'), document.getElementById('signatureCanvas'));

  overlayCanvas.addEventListener('pointerdown', onPointerDown);
  overlayCanvas.addEventListener('pointermove', onPointerMove);
  overlayCanvas.addEventListener('pointerup', onPointerUp);
  overlayCanvas.addEventListener('pointercancel', onPointerUp);
  overlayCanvas.addEventListener('pointerleave', onPointerLeave);

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeAll, 90);
  });

  resizeAll();

  // Play the signature Harmonic Flourish on first load so the studio greets the user alive
  setTimeout(() => {
    if (state.strokes.length === 0 && !state.activeStroke) {
      loadSpecimen(Presets.get('harmonic'));
    }
  }, 260);

  requestAnimationFrame(loop);
})();
