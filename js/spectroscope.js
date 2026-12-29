/**
 * Calligraphy Spectroscope 2D — Real-time Optical & Kinematic Spectroscope Engine
 * Performs a radix-2 Cooley-Tukey FFT on live stroke velocity/curvature signals
 * and renders three optical instrument modes: Split, Band Waterfall, and Polar Phase.
 */
window.CalligSpectroscope = (function () {
  const { SPECTRO_CONFIG, wavelengthToCSS, wavelengthToRGB } = window.CalligConfig;
  const N = SPECTRO_CONFIG.fftSize; // 64
  const BINS = N / 2;               // 32

  let canvas = null;
  let ctx = null;
  let sigCanvas = null;
  let sigCtx = null;

  let mode = 'split'; // 'split' | 'waterfall' | 'polar'
  let dpr = 1;
  let width = 288;
  let height = 318;
  let sigW = 260;
  let sigH = 58;

  // Sliding kinematic signal buffer for FFT
  const signalRing = new Float32Array(N);
  let ringIdx = 0;

  // Smoothed spectral magnitudes (0..1)
  const spectrum = new Float32Array(BINS);
  const peakHold = new Float32Array(BINS);

  // Scrolling spectrogram waterfall history (offscreen canvas)
  let waterfallCanvas = null;
  let waterfallCtx = null;

  // Cumulative wavelength fingerprint histogram (64 bins from 380nm to 750nm)
  const FINGERPRINT_BINS = 48;
  const fingerprint = new Float32Array(FINGERPRINT_BINS);

  // Polar phase trail points
  const polarTrail = [];
  const MAX_TRAIL = 140;

  // Live telemetry state
  const telemetry = {
    peakFreq: 0,
    wavelength: 540,
    velocity: 0,
    angleDeg: 0,
    curvature: 0,
    purity: 0,
    active: false,
    lastSampleAt: 0
  };

  // DOM metric nodes
  let dom = {};

  /**
   * Compact in-place radix-2 Cooley-Tukey FFT.
   */
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        [re[i], re[j]] = [re[j], re[i]];
        [im[i], im[j]] = [im[j], im[i]];
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (-2 * Math.PI) / len;
      const wlenRe = Math.cos(ang);
      const wlenIm = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let wRe = 1;
        let wIm = 0;
        for (let j = 0; j < len / 2; j++) {
          const uRe = re[i + j];
          const uIm = im[i + j];
          const vRe = re[i + j + len / 2] * wRe - im[i + j + len / 2] * wIm;
          const vIm = re[i + j + len / 2] * wIm + im[i + j + len / 2] * wRe;
          re[i + j] = uRe + vRe;
          im[i + j] = uIm + vIm;
          re[i + j + len / 2] = uRe - vRe;
          im[i + j + len / 2] = uIm - vIm;
          const nextWRe = wRe * wlenRe - wIm * wlenIm;
          wIm = wRe * wlenIm + wIm * wlenRe;
          wRe = nextWRe;
        }
      }
    }
  }

  function init(spectroCanvasEl, signatureCanvasEl) {
    canvas = spectroCanvasEl;
    ctx = canvas.getContext('2d');
    sigCanvas = signatureCanvasEl;
    sigCtx = sigCanvas.getContext('2d');

    dom = {
      freq: document.getElementById('metricFreq'),
      waveVal: document.getElementById('metricWaveVal'),
      waveDot: document.getElementById('waveDot'),
      vel: document.getElementById('metricVel'),
      angle: document.getElementById('metricAngle'),
      curve: document.getElementById('metricCurve'),
      purity: document.getElementById('metricPurity'),
      coverage: document.getElementById('metricCoverage'),
      scale: document.getElementById('wavelengthScale')
    };

    waterfallCanvas = document.createElement('canvas');
    waterfallCanvas.width = 256;
    waterfallCanvas.height = 140;
    waterfallCtx = waterfallCanvas.getContext('2d');
    waterfallCtx.fillStyle = '#090b10';
    waterfallCtx.fillRect(0, 0, waterfallCanvas.width, waterfallCanvas.height);

    resize();
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);

    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(180, Math.floor(rect.width));
    height = Math.max(200, Math.floor(rect.height));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sRect = sigCanvas.getBoundingClientRect();
    sigW = Math.max(160, Math.floor(sRect.width));
    sigH = 58;
    sigCanvas.width = Math.floor(sigW * dpr);
    sigCanvas.height = Math.floor(sigH * dpr);
    sigCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    renderSignature();
  }

  function setMode(newMode) {
    mode = newMode;
    if (dom.scale) {
      dom.scale.style.opacity = mode === 'polar' ? '0' : '1';
    }
  }

  function reset() {
    signalRing.fill(0);
    spectrum.fill(0);
    peakHold.fill(0);
    fingerprint.fill(0);
    polarTrail.length = 0;
    telemetry.peakFreq = 0;
    telemetry.velocity = 0;
    telemetry.angleDeg = 0;
    telemetry.curvature = 0;
    telemetry.purity = 0;
    telemetry.active = false;
    if (waterfallCtx) {
      waterfallCtx.fillStyle = '#090b10';
      waterfallCtx.fillRect(0, 0, waterfallCanvas.width, waterfallCanvas.height);
    }
    renderSignature();
    updateDOM();
  }

  /**
   * Feed a new stroke kinematic sample into the spectroscope analyzer.
   */
  function pushSample(kin) {
    if (!kin) return;
    const speedNorm = Math.min(1, kin.speed / 1100);
    const curveNorm = Math.min(1, kin.curvature / 1.8);
    // Composite kinematic energy signal with Hann-like weighting applied during FFT
    const sigVal = speedNorm * 0.72 + curveNorm * 0.48 + Math.sin(kin.angle * 2) * 0.28 * speedNorm;
    signalRing[ringIdx] = sigVal;
    ringIdx = (ringIdx + 1) % N;

    // Accumulate optical wavelength fingerprint
    const fBin = Math.max(
      0,
      Math.min(
        FINGERPRINT_BINS - 1,
        Math.floor(((kin.wavelength - 380) / 370) * FINGERPRINT_BINS)
      )
    );
    fingerprint[fBin] += 0.35 + speedNorm * 0.9;

    // Append to polar reticle phase trail
    polarTrail.push({
      angle: kin.angle,
      radius: Math.min(1, 0.14 + speedNorm * 0.78),
      wave: kin.wavelength,
      curve: curveNorm,
      life: 1.0
    });
    if (polarTrail.length > MAX_TRAIL) polarTrail.shift();

    // Update FFT spectrum
    computeSpectrum();

    // Update telemetry readout
    telemetry.velocity = kin.speed;
    telemetry.angleDeg = ((Math.round((kin.angle * 180) / Math.PI) % 360) + 360) % 360;
    telemetry.curvature = kin.curvature;
    telemetry.wavelength = kin.wavelength;
    telemetry.active = true;
    telemetry.lastSampleAt = performance.now();

    pushWaterfallRow();
  }

  function computeSpectrum() {
    const re = new Float32Array(N);
    const im = new Float32Array(N);

    for (let i = 0; i < N; i++) {
      const idx = (ringIdx + i) % N;
      const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N - 1)));
      re[i] = signalRing[idx] * hann;
    }

    fft(re, im);

    let maxMag = 0.0001;
    let peakIdx = 1;
    let sumEnergy = 0;

    for (let k = 1; k < BINS; k++) {
      const mag = Math.hypot(re[k], im[k]) / (N * 0.28);
      const clamped = Math.min(1, mag);
      spectrum[k] = spectrum[k] * 0.62 + clamped * 0.38;
      if (spectrum[k] > peakHold[k]) peakHold[k] = spectrum[k];

      sumEnergy += spectrum[k];
      if (spectrum[k] > maxMag) {
        maxMag = spectrum[k];
        peakIdx = k;
      }
    }

    telemetry.peakFreq = (peakIdx / BINS) * 18.0; // expressive stroke-harmonic Hz equivalent
    telemetry.purity = sumEnergy > 0.001 ? Math.min(100, Math.round((maxMag / (sumEnergy / 3.2)) * 100)) : 0;
  }

  function pushWaterfallRow() {
    if (!waterfallCtx) return;
    const wfW = waterfallCanvas.width;
    const wfH = waterfallCanvas.height;

    // Scroll down 2 px for crisp readable spectrographic bands
    waterfallCtx.drawImage(waterfallCanvas, 0, 0, wfW, wfH - 2, 0, 2, wfW, wfH - 2);

    const colW = wfW / (BINS - 1);
    for (let k = 1; k < BINS; k++) {
      const v = Math.min(1, spectrum[k] * 1.15);
      const wave = 380 + ((k - 1) / (BINS - 2)) * 370;
      const [r, g, b] = wavelengthToRGB(wave);
      const lum = Math.pow(v, 0.72);
      const br = Math.round(9 + r * lum);
      const bg = Math.round(11 + g * lum);
      const bb = Math.round(16 + b * lum);
      waterfallCtx.fillStyle = `rgb(${br},${bg},${bb})`;
      waterfallCtx.fillRect(Math.floor((k - 1) * colW), 0, Math.ceil(colW + 0.5), 2);
    }
  }

  /**
   * Main per-frame update & draw loop called by app.js.
   */
  function tick(now) {
    const idle = now - telemetry.lastSampleAt > 120;
    if (idle) {
      for (let k = 0; k < BINS; k++) {
        spectrum[k] *= SPECTRO_CONFIG.decayRate;
        peakHold[k] *= 0.985;
      }
      telemetry.velocity *= 0.88;
      telemetry.peakFreq *= 0.94;
      telemetry.purity = Math.round(telemetry.purity * 0.94);
      telemetry.active = false;
    } else {
      for (let k = 0; k < BINS; k++) {
        peakHold[k] *= 0.992;
      }
    }

    for (let i = polarTrail.length - 1; i >= 0; i--) {
      polarTrail[i].life *= idle ? 0.97 : 0.986;
      if (polarTrail[i].life < 0.03) polarTrail.splice(i, 1);
    }

    renderFrame(now);
    renderSignature();
    updateDOM();
  }

  function renderFrame(now) {
    if (!ctx) return;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, width, height);

    if (mode === 'split') {
      const splitY = Math.floor(height * 0.52);
      drawPolarScope(0, 0, width, splitY, now);
      // Divider bezel
      ctx.strokeStyle = 'rgba(240, 184, 110, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, splitY + 0.5);
      ctx.lineTo(width, splitY + 0.5);
      ctx.stroke();
      drawBandAndWaterfall(0, splitY + 1, width, height - splitY - 1);
    } else if (mode === 'waterfall') {
      drawBandAndWaterfall(0, 0, width, height);
    } else {
      drawPolarScope(0, 0, width, height, now);
    }
  }

  function drawPolarScope(x, y, w, h, now) {
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const maxR = Math.min(w, h) * 0.41;

    ctx.save();
    // Subtle instrument radial background
    const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR * 1.25);
    bgGrad.addColorStop(0, 'rgba(30, 38, 52, 0.55)');
    bgGrad.addColorStop(1, 'rgba(9, 11, 16, 0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(x, y, w, h);

    // Concentric brass reticle rings
    ctx.strokeStyle = 'rgba(240, 184, 110, 0.14)';
    ctx.lineWidth = 1;
    [0.33, 0.66, 1.0].forEach((f) => {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Degree tick marks around outer ring
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const inner = i % 6 === 0 ? maxR * 0.88 : maxR * 0.94;
      ctx.strokeStyle = i % 6 === 0 ? 'rgba(240, 184, 110, 0.34)' : 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.stroke();
    }

    // Crosshairs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(cx - maxR * 1.08, cy);
    ctx.lineTo(cx + maxR * 1.08, cy);
    ctx.moveTo(cx, cy - maxR * 1.08);
    ctx.lineTo(cx, cy + maxR * 1.08);
    ctx.stroke();

    // Radial FFT harmonic crown
    ctx.beginPath();
    const bins = BINS - 1;
    for (let i = 0; i <= bins; i++) {
      const k = 1 + (i % bins);
      const a = (i / bins) * Math.PI * 2 - Math.PI / 2;
      const r = maxR * (0.28 + spectrum[k] * 0.68);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const crownGrad = ctx.createRadialGradient(cx, cy, maxR * 0.1, cx, cy, maxR);
    crownGrad.addColorStop(0, 'rgba(79, 209, 197, 0.04)');
    crownGrad.addColorStop(1, 'rgba(240, 184, 110, 0.24)');
    ctx.fillStyle = crownGrad;
    ctx.fill();
    ctx.strokeStyle = wavelengthToCSS(telemetry.wavelength, 0.72);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Phosphor polar stroke phase trail
    for (let i = 1; i < polarTrail.length; i++) {
      const p0 = polarTrail[i - 1];
      const p1 = polarTrail[i];
      const x0 = cx + Math.cos(p0.angle) * (p0.radius * maxR);
      const y0 = cy + Math.sin(p0.angle) * (p0.radius * maxR);
      const x1 = cx + Math.cos(p1.angle) * (p1.radius * maxR);
      const y1 = cy + Math.sin(p1.angle) * (p1.radius * maxR);

      ctx.strokeStyle = wavelengthToCSS(p1.wave, p1.life * 0.85);
      ctx.lineWidth = 1.2 + p1.curve * 2.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // Current beam indicator dot
    if (polarTrail.length > 0) {
      const last = polarTrail[polarTrail.length - 1];
      const lx = cx + Math.cos(last.angle) * (last.radius * maxR);
      const ly = cy + Math.sin(last.angle) * (last.radius * maxR);
      ctx.fillStyle = '#fff9ec';
      ctx.beginPath();
      ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Gentle idle optical sweep pulse
      const sweep = (now * 0.0009) % (Math.PI * 2);
      ctx.strokeStyle = 'rgba(240, 184, 110, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweep) * maxR, cy + Math.sin(sweep) * maxR);
      ctx.stroke();
    }

    // Subtle cardinal label
    ctx.fillStyle = 'rgba(240, 184, 110, 0.45)';
    ctx.font = '600 9px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('PHASE RETICLE', x + 10, y + 14);
    ctx.restore();
  }

  function drawBandAndWaterfall(x, y, w, h) {
    const barAreaH = Math.floor(h * 0.44);
    const wfY = y + barAreaH + 2;
    const wfH = Math.max(20, h - barAreaH - 18);

    ctx.save();
    // Draw live harmonic spectral bars
    const count = BINS - 1;
    const padX = 8;
    const usableW = w - padX * 2;
    const step = usableW / count;
    const barW = Math.max(2, step - 1.5);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let g = 1; g <= 2; g++) {
      const gy = y + Math.floor((barAreaH * g) / 3) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padX, gy);
      ctx.lineTo(w - padX, gy);
      ctx.stroke();
    }

    for (let k = 1; k < BINS; k++) {
      const val = Math.min(1, spectrum[k] * 1.12);
      const peak = Math.min(1, peakHold[k] * 1.12);
      const wave = 380 + ((k - 1) / (count - 1)) * 370;
      const bx = x + padX + (k - 1) * step;
      const bh = Math.max(2, val * (barAreaH - 14));

      ctx.fillStyle = wavelengthToCSS(wave, 0.88);
      ctx.fillRect(bx, y + barAreaH - bh, barW, bh);

      // Peak-hold cap
      const py = y + barAreaH - Math.max(3, peak * (barAreaH - 14));
      ctx.fillStyle = 'rgba(255,252,240,0.72)';
      ctx.fillRect(bx, py - 1.5, barW, 1.5);
    }

    // Scrolling waterfall heatmap
    if (waterfallCanvas) {
      ctx.drawImage(waterfallCanvas, x + padX, wfY, usableW, wfH);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.strokeRect(x + padX + 0.5, wfY + 0.5, usableW - 1, wfH - 1);
    }

    // Micro label
    ctx.fillStyle = 'rgba(240, 184, 110, 0.45)';
    ctx.font = '600 9px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('FFT SPECTRUM', x + 10, y + 12);
    ctx.restore();
  }

  function renderSignature() {
    if (!sigCtx) return;
    sigCtx.fillStyle = '#0a0c11';
    sigCtx.fillRect(0, 0, sigW, sigH);

    let maxVal = 0.001;
    for (let i = 0; i < FINGERPRINT_BINS; i++) {
      if (fingerprint[i] > maxVal) maxVal = fingerprint[i];
    }

    const barStep = sigW / FINGERPRINT_BINS;
    for (let i = 0; i < FINGERPRINT_BINS; i++) {
      const wave = 380 + (i / (FINGERPRINT_BINS - 1)) * 370;
      const norm = fingerprint[i] / maxVal;
      const h = Math.max(2, norm * (sigH - 10));
      sigCtx.fillStyle = wavelengthToCSS(wave, 0.18 + norm * 0.8);
      sigCtx.fillRect(i * barStep, sigH - h - 4, Math.max(1.5, barStep - 1), h);
    }

    // Bottom optical baseline strip
    const grad = sigCtx.createLinearGradient(0, 0, sigW, 0);
    grad.addColorStop(0.0, wavelengthToCSS(400));
    grad.addColorStop(0.28, wavelengthToCSS(485));
    grad.addColorStop(0.55, wavelengthToCSS(565));
    grad.addColorStop(0.78, wavelengthToCSS(625));
    grad.addColorStop(1.0, wavelengthToCSS(720));
    sigCtx.fillStyle = grad;
    sigCtx.fillRect(0, sigH - 3, sigW, 3);
  }

  function setCoverage(pct) {
    if (dom.coverage) {
      dom.coverage.textContent = `${pct.toFixed(1)}% cover`;
    }
  }

  function updateDOM() {
    if (!dom.freq) return;
    dom.freq.innerHTML = `${telemetry.peakFreq.toFixed(1)} <small>Hz</small>`;
    if (telemetry.active || telemetry.velocity > 5) {
      dom.waveVal.textContent = Math.round(telemetry.wavelength);
      dom.waveDot.style.background = wavelengthToCSS(telemetry.wavelength);
    } else {
      dom.waveVal.textContent = '—';
      dom.waveDot.style.background = 'var(--text-muted)';
    }
    dom.vel.innerHTML = `${Math.round(telemetry.velocity)} <small>px/s</small>`;
    dom.angle.textContent = `${telemetry.angleDeg}°`;
    dom.curve.textContent = telemetry.curvature.toFixed(2);
    dom.purity.textContent = `${telemetry.purity}%`;
  }

  return {
    init,
    resize,
    setMode,
    reset,
    pushSample,
    tick,
    setCoverage,
    getTelemetry: () => telemetry
  };
})();
