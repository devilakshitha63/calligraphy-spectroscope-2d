/**
 * Calligraphy Spectroscope 2D — Curated generative specimen strokes
 * Each specimen generates normalized vector stroke sequences scaled to the stage.
 */
window.CalligPresets = (function () {
  function buildPoints(samples, durationMs, fn) {
    const pts = [];
    const dt = durationMs / samples;
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const sample = fn(u);
      pts.push({
        x: sample.x,
        y: sample.y,
        pressure: sample.p !== undefined ? sample.p : 0.65,
        t: i * dt
      });
    }
    return pts;
  }

  const SPECIMENS = [
    {
      id: 'harmonic',
      name: 'Harmonic Flourish',
      meta: 'Prism',
      nib: 'prism',
      palette: 'spectral',
      size: 24,
      angle: 38,
      dispersion: 72,
      build(w, h) {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const rx = Math.min(w, h) * 0.36;
        const ry = Math.min(w, h) * 0.24;

        const mainRibbon = buildPoints(240, 2600, (u) => {
          const a = -Math.PI * 0.85 + u * Math.PI * 2.35;
          const mod = 1 + 0.22 * Math.sin(a * 3.0);
          const env = Math.sin(u * Math.PI);
          return {
            x: cx + Math.cos(a) * rx * mod * (0.45 + 0.55 * u),
            y: cy + Math.sin(a * 1.5) * ry * (0.65 + 0.35 * Math.cos(a * 0.5)),
            p: 0.25 + 0.72 * Math.pow(env, 0.7)
          };
        });

        const sweep = buildPoints(110, 1250, (u) => {
          const x = cx - rx * 1.05 + u * rx * 2.1;
          const y = cy + ry * 0.92 - Math.sin(u * Math.PI) * ry * 0.48 + Math.sin(u * Math.PI * 3) * 14;
          return {
            x,
            y,
            p: 0.15 + 0.7 * Math.sin(u * Math.PI)
          };
        });

        return [
          { points: mainRibbon, offset: 0 },
          { points: sweep, offset: 280 }
        ];
      }
    },
    {
      id: 'enso',
      name: 'Zen Enso',
      meta: 'Sumi',
      nib: 'sumi',
      palette: 'sumi',
      size: 38,
      angle: 30,
      dispersion: 45,
      build(w, h) {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const r = Math.min(w, h) * 0.31;

        const circle = buildPoints(190, 1950, (u) => {
          const theta = -Math.PI * 0.35 + u * Math.PI * 1.88;
          const wobble = Math.sin(u * 13) * 3.5 + Math.cos(u * 7) * 2.2;
          const rad = r + wobble + (u > 0.8 ? (u - 0.8) * 14 : 0);
          // Rich start, full belly, dramatic dry-brush taper at the exit
          let p = 0.82;
          if (u < 0.08) p = 0.4 + (u / 0.08) * 0.55;
          else if (u > 0.72) p = Math.max(0.08, 0.82 * (1 - (u - 0.72) / 0.28));
          else p = 0.75 + 0.2 * Math.sin(u * Math.PI * 1.6);
          return {
            x: cx + Math.cos(theta) * rad,
            y: cy + Math.sin(theta) * rad * 0.96,
            p
          };
        });

        return [{ points: circle, offset: 0 }];
      }
    },
    {
      id: 'lissajous',
      name: 'Lissajous Crest',
      meta: 'Flex',
      nib: 'flex',
      palette: 'aurora',
      size: 20,
      angle: 55,
      dispersion: 60,
      build(w, h) {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const rx = Math.min(w, h) * 0.35;
        const ry = Math.min(w, h) * 0.30;

        const curve = buildPoints(280, 3100, (u) => {
          const t = u * Math.PI * 2;
          const x = cx + Math.sin(3 * t + 0.35) * rx;
          const y = cy + Math.sin(2 * t) * ry;
          const swell = 0.28 + 0.72 * Math.abs(Math.cos(2 * t));
          return { x, y, p: swell };
        });

        return [{ points: curve, offset: 0 }];
      }
    },
    {
      id: 'wavescript',
      name: 'Wave Script',
      meta: 'Prism',
      nib: 'prism',
      palette: 'azurite',
      size: 24,
      angle: 42,
      dispersion: 85,
      build(w, h) {
        const padX = w * 0.14;
        const span = w - padX * 2;
        const cy = h * 0.5;
        const amp = Math.min(h * 0.22, 130);

        const strokes = [];
        for (let line = -1; line <= 1; line++) {
          const yBase = cy + line * (amp * 0.62);
          const phase = line * 0.85;
          const pts = buildPoints(150, 1500, (u) => {
            const env = Math.sin(u * Math.PI);
            const y = yBase + Math.sin(u * Math.PI * 4 + phase) * amp * 0.42 * (0.35 + 0.65 * env);
            return {
              x: padX + u * span,
              y,
              p: 0.2 + 0.78 * Math.pow(Math.abs(Math.cos(u * Math.PI * 2 + phase * 0.5)), 0.65)
            };
          });
          strokes.push({ points: pts, offset: (line + 1) * 260 });
        }
        return strokes;
      }
    },
    {
      id: 'cadence',
      name: 'Broad Cadence',
      meta: 'Broad',
      nib: 'broad',
      palette: 'gold',
      size: 32,
      angle: 45,
      dispersion: 35,
      build(w, h) {
        const count = 6;
        const totalW = Math.min(w * 0.66, 540);
        const startX = (w - totalW) * 0.5;
        const stepX = totalW / (count - 1);
        const topY = h * 0.31;
        const botY = h * 0.69;
        const strokes = [];

        for (let i = 0; i < count; i++) {
          const x = startX + i * stepX;
          const pts = buildPoints(70, 620, (u) => {
            let sx = x;
            let sy = topY + u * (botY - topY);
            if (u < 0.16) {
              const k = u / 0.16;
              sx = x - 18 * (1 - k);
              sy = topY + 12 * (1 - k) * 0.35 + k * 24;
            } else if (u > 0.84) {
              const k = (u - 0.84) / 0.16;
              sx = x + 22 * k;
              sy = botY - 12 * (1 - k) * 0.25 + k * 8;
            } else {
              const mid = (u - 0.16) / 0.68;
              sx = x + Math.sin(mid * Math.PI) * (i % 2 === 0 ? -8 : 8);
              sy = topY + 24 + mid * (botY - topY - 36);
            }
            return { x: sx, y: sy, p: 0.78 };
          });
          strokes.push({ points: pts, offset: 140 });
        }

        // Ornamental crossbar flourish
        const bar = buildPoints(90, 900, (u) => ({
          x: startX - 36 + u * (totalW + 72),
          y: h * 0.5 + Math.sin(u * Math.PI * 2) * 14,
          p: 0.22 + 0.65 * Math.sin(u * Math.PI)
        }));
        strokes.push({ points: bar, offset: 220 });

        return strokes;
      }
    }
  ];

  function get(id) {
    return SPECIMENS.find((s) => s.id === id) || SPECIMENS[0];
  }

  return {
    SPECIMENS,
    get
  };
})();
