window.CalligraphyApp = window.CalligraphyApp || {};

(function (App) {
  "use strict";

  /**
   * Builds and renders the procedural 2D scroll parchment studio environment:
   * - Sunlit walnut desk backdrop with tiled wood-grain texture
   * - Aged horizontal calligraphy scroll with procedural paper fibers & tea stains
   * - Turned wooden rollers with brass finials and drop shadows
   * - Toggleable calligraphy ruling lines & spectroscope millimeter ticks
   * - Dedicated offscreen inkCanvas holding user strokes
   */
  class ParchmentStudio {
    constructor() {
      this.cfg = App.CONFIG.scroll;
      this.width = this.cfg.width;
      this.height = this.cfg.height;

      this.deskPatternCanvas = this._buildDeskTexture();
      this.paperCanvas = this._buildPaperTexture();
      this.inkCanvas = document.createElement("canvas");
      this.inkCanvas.width = this.width;
      this.inkCanvas.height = this.height;
      this.inkCtx = this.inkCanvas.getContext("2d", { willReadFrequently: true });

      this.deskPattern = null;
    }

    _buildDeskTexture() {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      const rng = App.createRng(91247);

      // Rich warm walnut base
      ctx.fillStyle = "#2b1f18";
      ctx.fillRect(0, 0, c.width, c.height);

      // Subtle horizontal plank bands
      const plankHeights = [128, 128, 128, 128];
      let y = 0;
      plankHeights.forEach((ph, idx) => {
        const tone = 39 + Math.floor(rng() * 14);
        ctx.fillStyle = `rgb(${tone + 10}, ${tone - 3}, ${tone - 13})`;
        ctx.fillRect(0, y, c.width, ph);

        // Longitudinal wood grain streaks
        for (let i = 0; i < 95; i++) {
          const gy = y + rng() * ph;
          const alpha = 0.04 + rng() * 0.09;
          ctx.strokeStyle = rng() > 0.4 ? `rgba(18, 11, 7, ${alpha})` : `rgba(105, 75, 50, ${alpha * 0.65})`;
          ctx.lineWidth = 0.6 + rng() * 1.8;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          const wave = (rng() - 0.5) * 8;
          ctx.bezierCurveTo(
            c.width * 0.33,
            gy + wave,
            c.width * 0.66,
            gy - wave,
            c.width,
            gy + (rng() - 0.5) * 2
          );
          ctx.stroke();
        }

        // Plank seam line
        if (idx > 0) {
          ctx.fillStyle = "rgba(12, 8, 5, 0.55)";
          ctx.fillRect(0, y, c.width, 1.5);
          ctx.fillStyle = "rgba(140, 102, 68, 0.12)";
          ctx.fillRect(0, y + 1.5, c.width, 1);
        }
        y += ph;
      });

      return c;
    }

    _buildPaperTexture() {
      const c = document.createElement("canvas");
      c.width = this.width;
      c.height = this.height;
      const ctx = c.getContext("2d");
      const rng = App.createRng(202612);

      // Warm aged ivory-parchment gradient
      const bg = ctx.createLinearGradient(0, 0, 0, this.height);
      bg.addColorStop(0, "#e9dcc0");
      bg.addColorStop(0.08, "#f4ebd5");
      bg.addColorStop(0.5, "#f7f0df");
      bg.addColorStop(0.92, "#f0e5cb");
      bg.addColorStop(1, "#dfd0b0");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle tea-stain clouds for organic parchment warmth
      for (let i = 0; i < 36; i++) {
        const cx = rng() * this.width;
        const cy = rng() * this.height;
        const r = 90 + rng() * 240;
        const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        const warm = rng() > 0.5 ? "188, 152, 98" : "212, 184, 132";
        grad.addColorStop(0, `rgba(${warm}, ${0.03 + rng() * 0.055})`);
        grad.addColorStop(1, `rgba(${warm}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine laid-paper horizontal wire lines
      ctx.fillStyle = "rgba(148, 120, 82, 0.05)";
      for (let ly = 12; ly < this.height; ly += 14) {
        ctx.fillRect(0, ly, this.width, 1);
      }

      // Washi / cotton paper fibers & natural speckles
      for (let i = 0; i < 1600; i++) {
        const fx = rng() * this.width;
        const fy = rng() * this.height;
        const len = 6 + rng() * 20;
        const ang = rng() * Math.PI * 2;
        ctx.strokeStyle =
          rng() > 0.35
            ? `rgba(145, 115, 76, ${0.06 + rng() * 0.09})`
            : `rgba(255, 250, 238, ${0.22 + rng() * 0.2})`;
        ctx.lineWidth = 0.5 + rng() * 0.8;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
        ctx.stroke();
      }

      for (let i = 0; i < 900; i++) {
        const sx = rng() * this.width;
        const sy = rng() * this.height;
        ctx.fillStyle = `rgba(110, 82, 48, ${0.05 + rng() * 0.12})`;
        ctx.fillRect(sx, sy, 1 + rng() * 1.4, 1 + rng() * 1.4);
      }

      // Top & bottom silk mounting border trim
      const trimH = 26;
      const drawSilkBorder = (by) => {
        ctx.fillStyle = "#c9b58f";
        ctx.fillRect(0, by, this.width, trimH);
        ctx.fillStyle = "rgba(96, 70, 40, 0.35)";
        ctx.fillRect(0, by, this.width, 2);
        ctx.fillRect(0, by + trimH - 2, this.width, 2);

        // Delicate gold-ochre geometric motif along the silk band
        ctx.strokeStyle = "rgba(156, 118, 56, 0.35)";
        ctx.lineWidth = 1;
        for (let tx = 16; tx < this.width; tx += 36) {
          ctx.beginPath();
          ctx.moveTo(tx, by + trimH * 0.5);
          ctx.lineTo(tx + 9, by + 6);
          ctx.lineTo(tx + 18, by + trimH * 0.5);
          ctx.lineTo(tx + 9, by + trimH - 6);
          ctx.closePath();
          ctx.stroke();
        }
      };
      drawSilkBorder(0);
      drawSilkBorder(this.height - trimH);

      // Inner dark curl shadow beside left and right rollers
      const leftShadow = ctx.createLinearGradient(0, 0, 85, 0);
      leftShadow.addColorStop(0, "rgba(48, 32, 16, 0.38)");
      leftShadow.addColorStop(0.5, "rgba(48, 32, 16, 0.1)");
      leftShadow.addColorStop(1, "rgba(48, 32, 16, 0)");
      ctx.fillStyle = leftShadow;
      ctx.fillRect(0, 0, 85, this.height);

      const rightShadow = ctx.createLinearGradient(this.width, 0, this.width - 85, 0);
      rightShadow.addColorStop(0, "rgba(48, 32, 16, 0.38)");
      rightShadow.addColorStop(0.5, "rgba(48, 32, 16, 0.1)");
      rightShadow.addColorStop(1, "rgba(48, 32, 16, 0)");
      ctx.fillStyle = rightShadow;
      ctx.fillRect(this.width - 85, 0, 85, this.height);

      // Traditional vermilion hanko studio seal stamped in lower-right corner
      this._drawHankoSeal(ctx, this.width - 134, this.height - 136);

      return c;
    }

    _drawHankoSeal(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.04);
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = "#b4372b";
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, 46, 46);
      ctx.fillStyle = "#b4372b";
      ctx.font = "bold 20px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("光", 23, 15);
      ctx.font = "bold 11px Georgia, serif";
      ctx.fillText("SPEC", 23, 33);
      ctx.restore();
    }

    /**
     * Seeds a subtle calligraphy sample stroke wave on initial load so the
     * spectroscope immediately reads pigment bands while leaving ample open paper.
     */
    seedSampleStudy() {
      const ctx = this.inkCtx;
      ctx.save();

      // Delicate archival ink brush flourish on the left third of the scroll
      const paintSweep = (points, hex, baseWidth) => {
        ctx.strokeStyle = hex;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < points.length; i++) {
          const p0 = points[i - 1];
          const p1 = points[i];
          const t = i / (points.length - 1);
          const taper = Math.sin(Math.PI * t);
          ctx.lineWidth = Math.max(2, baseWidth * (0.25 + 0.85 * taper));
          ctx.globalAlpha = 0.86;
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.stroke();
        }
      };

      // Sumi calligraphic wave
      const wave = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const x = 190 + t * 520;
        const y = 390 + Math.sin(t * Math.PI * 2.2) * 86 - t * 28;
        wave.push([x, y]);
      }
      paintSweep(wave, "#1f1b18", 24);

      // Prussian indigo spectral accent arc
      const arc = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        const x = 420 + t * 340;
        const y = 265 + Math.cos(t * Math.PI * 1.4) * 52 + t * 40;
        arc.push([x, y]);
      }
      paintSweep(arc, "#234263", 16);

      // Vermilion cinnabar punctuation flourish
      paintSweep(
        [
          [320, 260],
          [365, 250],
          [420, 258],
        ],
        "#b83a2d",
        14
      );

      // Malachite jade balancing stroke
      const jade = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const x = 580 + t * 260;
        const y = 490 - Math.sin(t * Math.PI) * 54;
        jade.push([x, y]);
      }
      paintSweep(jade, "#2c6b52", 18);

      // Subtle ochre gold highlight
      paintSweep(
        [
          [260, 480],
          [340, 468],
          [430, 476],
          [505, 456],
        ],
        "#b07d2b",
        12
      );

      ctx.restore();
    }

    clearInk() {
      this.inkCtx.clearRect(0, 0, this.width, this.height);
    }

    /**
     * Draws the full walnut desk backdrop + subtle overhead studio lamp vignette
     * in screen coordinates.
     */
    renderDeskBackdrop(ctx, viewWidth, viewHeight, camX, camY, zoom) {
      if (!this.deskPattern) {
        this.deskPattern = ctx.createPattern(this.deskPatternCanvas, "repeat");
      }

      ctx.save();
      ctx.fillStyle = this.deskPattern || "#2b1f18";
      ctx.translate(
        (-camX * zoom) % 512,
        (-camY * zoom) % 512
      );
      ctx.fillRect(-512, -512, viewWidth + 1024, viewHeight + 1024);
      ctx.restore();

      // Warm overhead studio lamp illumination & edge vignette
      const cx = viewWidth * 0.5;
      const cy = viewHeight * 0.48;
      const outerR = Math.hypot(viewWidth, viewHeight) * 0.65;
      const lamp = ctx.createRadialGradient(cx, cy, outerR * 0.12, cx, cy, outerR);
      lamp.addColorStop(0, "rgba(255, 232, 190, 0.12)");
      lamp.addColorStop(0.55, "rgba(20, 14, 10, 0.14)");
      lamp.addColorStop(1, "rgba(8, 5, 3, 0.64)");
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, viewWidth, viewHeight);
    }

    /**
     * Renders the world-space scroll, desk props, ruling guides, ink layer,
     * and wooden rollers.
     */
    renderScrollWorld(ctx, options) {
      const showGuides = Boolean(options && options.showGuides);

      // Subtle desk studio props positioned around the scroll
      this._renderDeskProps(ctx);

      // Soft cast shadow underneath the entire parchment sheet
      ctx.save();
      ctx.shadowColor = "rgba(8, 4, 2, 0.58)";
      ctx.shadowBlur = 36;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = "#e8d9bb";
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();

      // Aged parchment surface
      ctx.drawImage(this.paperCanvas, 0, 0);

      // Optional calligraphy ruling & spectroscope calibration grid
      if (showGuides) {
        this._renderGuides(ctx);
      }

      // User calligraphy ink layer
      ctx.drawImage(this.inkCanvas, 0, 0);

      // Left and right wooden scroll rollers with brass finials
      this._renderRoller(ctx, -this.cfg.rollerWidth * 0.5);
      this._renderRoller(ctx, this.width + this.cfg.rollerWidth * 0.5);
    }

    _renderDeskProps(ctx) {
      // Inkstone (suzuri) resting above the upper-left corner of the scroll
      ctx.save();
      ctx.translate(160, -96);
      ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;

      ctx.fillStyle = "#222123";
      this._roundRect(ctx, -78, -44, 156, 88, 12);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#3c3a3e";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glossy wet ink pool
      const poolGrad = ctx.createRadialGradient(22, -6, 6, 22, 0, 44);
      poolGrad.addColorStop(0, "#383640");
      poolGrad.addColorStop(0.55, "#111014");
      poolGrad.addColorStop(1, "#09080a");
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(18, 0, 42, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Specular ink reflection
      ctx.fillStyle = "rgba(255, 248, 225, 0.16)";
      ctx.beginPath();
      ctx.ellipse(6, -9, 14, 4, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Brass optical prism bar resting just above the right half of the scroll
      ctx.save();
      ctx.translate(1080, -82);
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      const brass = ctx.createLinearGradient(0, -18, 0, 18);
      brass.addColorStop(0, "#b88a42");
      brass.addColorStop(0.45, "#e6c680");
      brass.addColorStop(1, "#7d5924");
      ctx.fillStyle = brass;
      this._roundRect(ctx, -140, -12, 280, 24, 6);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(30, 22, 12, 0.55)";
      ctx.font = "600 10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SPECTROSCOPE RAIL · 400–700 NM", 0, 0.5);
      ctx.restore();
    }

    _renderGuides(ctx) {
      const mX = this.cfg.marginX;
      const mY = this.cfg.marginY;
      const innerW = this.width - mX * 2;
      const innerH = this.height - mY * 2;

      ctx.save();
      // Subtle calligraphy margin frame
      ctx.strokeStyle = "rgba(130, 96, 54, 0.24)";
      ctx.lineWidth = 1;
      ctx.strokeRect(mX, mY, innerW, innerH);

      // Horizontal writing & baseline guides
      const midY = this.height * 0.5;
      const guideRows = [
        { y: midY - 190, dash: [6, 6], alpha: 0.14 },
        { y: midY - 95, dash: [3, 5], alpha: 0.12 },
        { y: midY, dash: [], alpha: 0.2 },
        { y: midY + 95, dash: [3, 5], alpha: 0.12 },
        { y: midY + 190, dash: [6, 6], alpha: 0.14 },
      ];
      for (const row of guideRows) {
        ctx.setLineDash(row.dash);
        ctx.strokeStyle = `rgba(122, 86, 48, ${row.alpha})`;
        ctx.beginPath();
        ctx.moveTo(mX, row.y);
        ctx.lineTo(this.width - mX, row.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Vertical spectroscope sampling grid every 120px with tick labels
      ctx.font = "10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(116, 86, 52, 0.45)";
      for (let gx = mX; gx <= this.width - mX; gx += 120) {
        ctx.strokeStyle = "rgba(122, 86, 48, 0.08)";
        ctx.beginPath();
        ctx.moveTo(gx, mY);
        ctx.lineTo(gx, this.height - mY);
        ctx.stroke();

        ctx.strokeStyle = "rgba(122, 86, 48, 0.32)";
        ctx.beginPath();
        ctx.moveTo(gx, this.height - mY);
        ctx.lineTo(gx, this.height - mY + 8);
        ctx.stroke();

        ctx.fillText(`${Math.round(gx - mX)}`, gx, this.height - mY + 20);
      }

      ctx.restore();
    }

    _renderRoller(ctx, centerX) {
      const rw = this.cfg.rollerWidth;
      const overhang = this.cfg.rollerOverhang;
      const topY = -overhang;
      const totalH = this.height + overhang * 2;
      const x = centerX - rw * 0.5;

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.52)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetX = centerX < 0 ? -4 : 6;
      ctx.shadowOffsetY = 12;

      // Cylindrical rosewood body
      const wood = ctx.createLinearGradient(x, 0, x + rw, 0);
      wood.addColorStop(0, "#24130b");
      wood.addColorStop(0.28, "#6e3d21");
      wood.addColorStop(0.48, "#8c512c");
      wood.addColorStop(0.75, "#422212");
      wood.addColorStop(1, "#1c0e08");
      ctx.fillStyle = wood;
      this._roundRect(ctx, x, topY, rw, totalH, 6);
      ctx.fill();

      ctx.shadowBlur = 0;

      // Brushed brass end finials & collars
      const drawFinial = (fy, isTop) => {
        const brass = ctx.createLinearGradient(x - 3, 0, x + rw + 3, 0);
        brass.addColorStop(0, "#6e4e1c");
        brass.addColorStop(0.32, "#e8c87e");
        brass.addColorStop(0.6, "#b8893c");
        brass.addColorStop(1, "#573c14");
        ctx.fillStyle = brass;

        const collarY = isTop ? fy + 16 : fy - 24;
        ctx.fillRect(x - 2, collarY, rw + 4, 8);

        const capY = isTop ? fy - 12 : fy;
        this._roundRect(ctx, x - 3, capY, rw + 6, 22, 6);
        ctx.fill();

        ctx.strokeStyle = "rgba(40, 26, 10, 0.5)";
        ctx.lineWidth = 1;
        ctx.stroke();
      };

      drawFinial(topY, true);
      drawFinial(topY + totalH - 10, false);

      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  App.ParchmentStudio = ParchmentStudio;
})(window.CalligraphyApp);
