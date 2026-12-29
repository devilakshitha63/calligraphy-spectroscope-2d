window.CalligraphyApp = window.CalligraphyApp || {};

(function (App) {
  "use strict";

  /**
   * Optical spectroscope analyzer that sweeps across the parchment scroll
   * (or tracks the cursor X coordinate when paused), samples ink pixels directly
   * from parchment.inkCanvas, and renders both the main-canvas optical slit
   * and the compact spectral waveform canvas.
   */
  class Spectroscope {
    constructor(parchment, displayCanvas) {
      this.parchment = parchment;
      this.displayCanvas = displayCanvas;
      this.displayCtx = displayCanvas.getContext("2d");

      this.cfg = App.CONFIG.spectroscope;
      this.sweepActive = true;
      this.beamX = App.CONFIG.scroll.marginX + 180;
      this.scanDir = 1;

      this.bins = new Float32Array(this.cfg.sampleBins);
      this.smoothBins = new Float32Array(this.cfg.sampleBins);
      this.dominantInk = App.CONFIG.inks[0];
      this.dominantNm = null;
      this.densityPct = 0;

      // DOM readout references
      this.elPigment = document.getElementById("spec-pigment");
      this.elWavelength = document.getElementById("spec-wavelength");
      this.elDensity = document.getElementById("spec-density");
      this.lastHudUpdate = 0;
    }

    toggleSweep() {
      this.sweepActive = !this.sweepActive;
      return this.sweepActive;
    }

    update(dt, pointerWorldX, pointerInside) {
      const minX = App.CONFIG.scroll.marginX;
      const maxX = this.parchment.width - App.CONFIG.scroll.marginX;

      if (this.sweepActive) {
        this.beamX += this.scanDir * this.cfg.sweepSpeed * dt;
        if (this.beamX >= maxX) {
          this.beamX = maxX;
          this.scanDir = -1;
        } else if (this.beamX <= minX) {
          this.beamX = minX;
          this.scanDir = 1;
        }
      } else if (pointerInside) {
        const target = App.clamp(pointerWorldX, minX, maxX);
        this.beamX = App.lerp(this.beamX, target, App.clamp(dt * 14, 0, 1));
      }

      this._sampleColumn(Math.round(this.beamX));

      // Smooth spectral bars for fluid optical readout
      const lerpAmt = App.clamp(dt * 12, 0, 1);
      for (let i = 0; i < this.bins.length; i++) {
        this.smoothBins[i] = App.lerp(this.smoothBins[i], this.bins[i], lerpAmt);
      }

      this._renderMiniGraph();
      this._updateHudText();
    }

    _sampleColumn(worldX) {
      const sampleW = 10;
      const sx = App.clamp(worldX - Math.floor(sampleW / 2), 0, this.parchment.width - sampleW);
      const sy = App.CONFIG.scroll.marginY;
      const sh = this.parchment.height - App.CONFIG.scroll.marginY * 2;

      const data = this.parchment.inkCtx.getImageData(sx, sy, sampleW, sh).data;
      const numBins = this.bins.length;
      this.bins.fill(0);

      let inkPixels = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumW = 0;

      const totalPixels = sampleW * sh;

      // Also build wavelength-oriented optical signature across 400–700 nm
      for (let row = 0; row < sh; row++) {
        for (let col = 0; col < sampleW; col++) {
          const i = (row * sampleW + col) * 4;
          const a = data[i + 3];
          if (a < 20) continue;

          const w = a / 255;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          inkPixels++;
          sumR += r * w;
          sumG += g * w;
          sumB += b * w;
          sumW += w;

          // Map vertical pigment position lightly into spatial density bins
          const spatialBin = Math.min(numBins - 1, Math.floor((row / sh) * numBins));
          this.bins[spatialBin] += w * 0.6;
        }
      }

      this.densityPct = Math.round(App.clamp((inkPixels / totalPixels) * 180, 0, 100));

      if (sumW > 0.5) {
        const avgR = sumR / sumW;
        const avgG = sumG / sumW;
        const avgB = sumB / sumW;
        this.dominantInk = this._nearestInk(avgR, avgG, avgB);
        this.dominantNm = this.dominantInk.peakNm;

        // Add subtle spectral emission peak centered on the matched pigment wavelength
        const peakPos =
          ((this.dominantNm - this.cfg.minWavelengthNm) /
            (this.cfg.maxWavelengthNm - this.cfg.minWavelengthNm)) *
          (numBins - 1);

        const peakStrength = App.clamp(this.densityPct / 38, 0.25, 1.0);
        for (let i = 0; i < numBins; i++) {
          const d = (i - peakPos) / 5.2;
          this.bins[i] = App.clamp(this.bins[i] * 0.12 + Math.exp(-d * d) * peakStrength, 0, 1);
        }
      } else {
        this.dominantNm = null;
        this.bins.fill(0);
      }
    }

    _nearestInk(r, g, b) {
      let best = App.CONFIG.inks[0];
      let bestDist = Infinity;
      for (const ink of App.CONFIG.inks) {
        const dr = r - ink.rgb[0];
        const dg = g - ink.rgb[1];
        const db = b - ink.rgb[2];
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          best = ink;
        }
      }
      return best;
    }

    /**
     * Draws the translucent brass optical slit overlay across the parchment scroll
     * in world coordinates.
     */
    renderBeamOverlay(ctx) {
      const x = this.beamX;
      const top = 26;
      const bottom = this.parchment.height - 26;
      const slitHalfW = 7;

      ctx.save();
      // Soft glowing sampling band
      const glow = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
      glow.addColorStop(0, "rgba(212, 166, 87, 0)");
      glow.addColorStop(0.5, "rgba(212, 166, 87, 0.14)");
      glow.addColorStop(1, "rgba(212, 166, 87, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 18, top, 36, bottom - top);

      // Slit border rails
      ctx.strokeStyle = this.sweepActive
        ? "rgba(212, 166, 87, 0.62)"
        : "rgba(184, 166, 138, 0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x - slitHalfW, top);
      ctx.lineTo(x - slitHalfW, bottom);
      ctx.moveTo(x + slitHalfW, top);
      ctx.lineTo(x + slitHalfW, bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Fine central optical crosshair line
      ctx.strokeStyle = this.dominantNm
        ? `${this.dominantInk.hex}aa`
        : "rgba(212, 166, 87, 0.72)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();

      // Brass triangular prism markers on top & bottom silk edges
      const drawMarker = (my, dir) => {
        ctx.fillStyle = "#d4a657";
        ctx.beginPath();
        ctx.moveTo(x, my + dir * 9);
        ctx.lineTo(x - 6, my);
        ctx.lineTo(x + 6, my);
        ctx.closePath();
        ctx.fill();
      };
      drawMarker(top, 1);
      drawMarker(bottom, -1);

      ctx.restore();
    }

    _renderMiniGraph() {
      const ctx = this.displayCtx;
      const w = this.displayCanvas.width;
      const h = this.displayCanvas.height;

      ctx.clearRect(0, 0, w, h);

      // Subtle baseline & wavelength grid lines
      ctx.fillStyle = "rgba(18, 13, 10, 0.9)";
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(212, 166, 87, 0.14)";
      ctx.lineWidth = 1;
      for (let gx = w * 0.25; gx < w; gx += w * 0.25) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }

      const numBins = this.smoothBins.length;
      const barW = w / numBins;

      for (let i = 0; i < numBins; i++) {
        const val = this.smoothBins[i];
        const barH = Math.max(1.5, val * (h - 10));
        const hue = App.lerp(265, 8, i / (numBins - 1));
        ctx.fillStyle =
          val > 0.03
            ? `hsla(${hue}, 72%, 58%, ${0.42 + val * 0.56})`
            : "rgba(212, 166, 87, 0.18)";
        ctx.fillRect(i * barW + 0.5, h - 3 - barH, Math.max(1, barW - 1), barH);
      }
    }

    _updateHudText() {
      const now = performance.now();
      if (now - this.lastHudUpdate < 75) return;
      this.lastHudUpdate = now;

      if (this.elPigment) {
        this.elPigment.textContent = this.dominantNm ? this.dominantInk.name : "Bare Parchment";
      }
      if (this.elWavelength) {
        this.elWavelength.textContent = this.dominantNm ? `${this.dominantNm} nm` : "— nm";
      }
      if (this.elDensity) {
        this.elDensity.textContent = `${this.densityPct}%`;
      }
    }
  }

  App.Spectroscope = Spectroscope;
})(window.CalligraphyApp);
