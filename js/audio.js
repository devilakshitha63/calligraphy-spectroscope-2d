/**
 * Calligraphy Spectroscope 2D — Procedural Web Audio harmonic synthesizer
 * Translates live stroke velocity, nib angle, and curvature into gentle paper
 * brush friction and harmonic tones. Opt-in via the topbar audio button.
 */
window.CalligAudio = (function () {
  let ctx = null;
  let enabled = false;
  let masterGain = null;
  let toneOsc = null;
  let overtoneOsc = null;
  let toneGain = null;
  let overtoneGain = null;
  let noiseFilter = null;
  let noiseGain = null;

  function init() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;
    masterGain.connect(ctx.destination);

    // Primary harmonic oscillator (gentle triangle)
    toneOsc = ctx.createOscillator();
    toneOsc.type = 'sine';
    toneOsc.frequency.value = 220;
    toneGain = ctx.createGain();
    toneGain.gain.value = 0;
    toneOsc.connect(toneGain);
    toneGain.connect(masterGain);
    toneOsc.start();

    // Fifth harmonic overtone
    overtoneOsc = ctx.createOscillator();
    overtoneOsc.type = 'triangle';
    overtoneOsc.frequency.value = 330;
    overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0;
    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(masterGain);
    overtoneOsc.start();

    // Subtle paper-brush filtered noise buffer
    const bufSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1400;
    noiseFilter.Q.value = 2.4;

    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noiseSrc.start();
  }

  function setEnabled(state) {
    enabled = Boolean(state);
    if (enabled) {
      init();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(0.18, ctx.currentTime, 0.05);
      }
    } else if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.05);
      silence();
    }
    return enabled;
  }

  function update({ speed, curvature, wavelength, pressure }) {
    if (!enabled || !ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const now = ctx.currentTime;
    const speedNorm = Math.min(1, speed / 950);
    const waveNorm = Math.max(0, Math.min(1, (750 - wavelength) / 370));

    // Map optical wavelength to a pentatonic-ish harmonic range (C4–E5+)
    const scale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
    const fIdx = waveNorm * (scale.length - 1);
    const lo = Math.floor(fIdx);
    const hi = Math.min(scale.length - 1, lo + 1);
    const frac = fIdx - lo;
    const baseFreq = scale[lo] * (1 - frac) + scale[hi] * frac;

    toneOsc.frequency.setTargetAtTime(baseFreq, now, 0.035);
    overtoneOsc.frequency.setTargetAtTime(baseFreq * (1.5 + curvature * 0.12), now, 0.045);

    const amp = (0.04 + 0.16 * speedNorm) * (0.45 + 0.55 * pressure);
    toneGain.gain.setTargetAtTime(amp, now, 0.03);
    overtoneGain.gain.setTargetAtTime(amp * Math.min(0.45, curvature * 0.35 + 0.08), now, 0.04);

    // Paper friction noise
    noiseFilter.frequency.setTargetAtTime(900 + speedNorm * 2400, now, 0.03);
    noiseGain.gain.setTargetAtTime(speedNorm * 0.09, now, 0.025);
  }

  function playChime(freq = 523.25) {
    if (!enabled || !ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.01, now + 0.35);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  function silence() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (toneGain) toneGain.gain.setTargetAtTime(0, now, 0.08);
    if (overtoneGain) overtoneGain.gain.setTargetAtTime(0, now, 0.08);
    if (noiseGain) noiseGain.gain.setTargetAtTime(0, now, 0.06);
  }

  return {
    setEnabled,
    isEnabled: () => enabled,
    update,
    playChime,
    silence
  };
})();
