window.CalligraphyApp = window.CalligraphyApp || {};

(function (App) {
  "use strict";

  /**
   * Builds and renders the ancient calligraphy studio environment:
   * - Aged parchment-tiled floor with golden geometric inlays & glowing floor sigils
   * - Grand carved dark walnut writing desk with brass brackets & recessed trim
   * - Cluster of apothecary ink bottles (active pigment softly illuminated)
   * - Carved wooden brush rack with decorative writing brushes & resting hero brush
   * - Unrolled parchment scroll with gold scrollwork, silk brocade, crimson tassels & rolled spare scrolls
   * - Glowing ancient calligraphic symbols, flickering warm oil lanterns & drifting golden motes
   * - Dedicated offscreen inkCanvas storing user calligraphy strokes
   */
  class ParchmentStudio {
    constructor() {
      this.cfg = App.CONFIG.scroll;
      this.width = this.cfg.width;
      this.height = this.cfg.height;

      // Desk geometry surrounding the main unrolled scroll in world coordinates
      this.deskBounds = {
        x: -185,
        y: -210,
        w: this.width + 370,
        h: this.height + 365,
      };

      // Procedural static textures generated once for crisp 60fps rendering
      this.floorTileCanvas = this._buildParchmentFloorTile();
      this.woodGrainCanvas = this._buildWoodGrainTexture();
      this.paperCanvas = this._buildPaperTexture();
      this.floorPattern = null;
      this.woodPattern = null;

      // Offscreen ink layer holding user strokes
      this.inkCanvas = document.createElement("canvas");
      this.inkCanvas.width = this.width;
      this.inkCanvas.height = this.height;
      this.inkCtx = this.inkCanvas.getContext("2d", { willReadFrequently: true });

      // Pre-seeded drifting golden dust motes & glowing floating glyphs
      this.motes = this._createAmbientMotes(54);
      this.glowSymbols = this._createGlowingSymbols();

      // Ink bottle layout along the upper-left desk shelf (linked to CONFIG.inks indices)
      this.bottles = [
        { x: 170, y: -112, r: 24, shape: "round", inkIdx: 0, cap: "brass" },
        { x: 246, y: -118, r: 20, shape: "oct", inkIdx: 1, cap: "cork" },
        { x: 314, y: -110, r: 19, shape: "tall", inkIdx: 2, cap: "brass" },
        { x: 382, y: -116, r: 21, shape: "round", inkIdx: 3, cap: "cork" },
        { x: 454, y: -110, r: 23, shape: "oct", inkIdx: 4, cap: "brass" },
      ];

      // Studio room perimeter walls & solid desk prop colliders for player collision
      this.studioBounds = {
        minX: App.CONFIG.studio.minX,
        maxX: App.CONFIG.studio.maxX,
        minY: App.CONFIG.studio.minY,
        maxY: App.CONFIG.studio.maxY,
        wallThickness: App.CONFIG.studio.wallThickness,
      };
      this.colliders = this._buildColliders();
    }

    _buildColliders() {
      const list = [];

      // 4 corner brass oil lantern pedestals
      const lanterns = [
        { x: -110, y: -135, r: 28 },
        { x: this.width + 110, y: -135, r: 28 },
        { x: -110, y: this.height + 92, r: 28 },
        { x: this.width + 110, y: this.height + 92, r: 28 },
      ];
      for (const l of lanterns) {
        list.push({ type: "circle", x: l.x, y: l.y, r: l.r, label: "lantern" });
      }

      // 5 apothecary ink bottles
      for (const b of this.bottles) {
        list.push({ type: "circle", x: b.x, y: b.y, r: b.r + 2, label: "bottle" });
      }

      // Inkstone (76, -108)
      list.push({ type: "rect", x: 12, y: -148, w: 128, h: 80, label: "inkstone" });

      // Decorative brush rack (640, -148)
      list.push({ type: "rect", x: 604, y: -160, w: 340, h: 96, label: "brushRack" });

      // Brass spectroscope rail (1180, -100)
      list.push({ type: "rect", x: 1025, y: -113, w: 310, h: 26, label: "rail" });

      // Rolled spare scrolls along desk edges
      list.push({ type: "rect", x: this.width - 410, y: this.height + 76, w: 260, h: 32, label: "scroll" });
      list.push({ type: "rect", x: this.width - 680, y: this.height + 84, w: 220, h: 32, label: "scroll" });
      list.push({ type: "rect", x: this.width - 435, y: -134, w: 250, h: 32, label: "scroll" });

      return list;
    }

    _createAmbientMotes(count) {
      const rng = App.createRng(40812);
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: -260 + rng() * (this.width + 520),
          y: -260 + rng() * (this.height + 520),
          r: 1 + rng() * 2.4,
          vx: (rng() - 0.5) * 14,
          vy: -6 - rng() * 14,
          phase: rng() * Math.PI * 2,
          alpha: 0.28 + rng() * 0.52,
        });
      }
      return list;
    }

    _createGlowingSymbols() {
      // Decorative calligraphic / optical runes etched on the floor, desk corners & scroll flanks
      const glyphs = ["光", "墨", "風", "心", "月", "道", "火", "水", "天", "文"];
      return [
        // Around upper-left floor perimeter
        { x: -305, y: -100, glyph: glyphs[0], size: 42, phase: 0.0, ring: true },
        { x: -295, y: 865, glyph: glyphs[1], size: 38, phase: 1.3, ring: true },
        // Upper-right & lower-right floor perimeter
        { x: this.width + 305, y: -85, glyph: glyphs[2], size: 40, phase: 2.1, ring: true },
        { x: this.width + 300, y: 860, glyph: glyphs[3], size: 42, phase: 3.5, ring: true },
        // Subtle floor rune band below the desk
        { x: 260, y: 970, glyph: glyphs[4], size: 30, phase: 0.8, ring: false },
        { x: 760, y: 985, glyph: glyphs[5], size: 32, phase: 1.9, ring: false },
        { x: 1280, y: 975, glyph: glyphs[6], size: 30, phase: 2.7, ring: false },
        { x: 1840, y: 985, glyph: glyphs[7], size: 32, phase: 3.9, ring: false },
        // Engraved glowing runes on top wooden desk frame
        { x: 1520, y: -145, glyph: glyphs[8], size: 22, phase: 0.5, ring: false },
        { x: 1620, y: -145, glyph: glyphs[9], size: 22, phase: 2.4, ring: false },
        { x: 1720, y: -145, glyph: glyphs[0], size: 22, phase: 4.1, ring: false },
      ];
    }

    /**
     * Generates a seamless 512x512 ancient parchment-tiled floor slab pattern
     * with dark ink seams, subtle aging stains, fibers, and golden diamond inlays.
     */
    _buildParchmentFloorTile() {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      const rng = App.createRng(77123);

      // Warm dark umber-parchment base
      ctx.fillStyle = "#5b4129";
      ctx.fillRect(0, 0, 512, 512);

      // 2x2 grid of aged parchment floor slabs
      const size = 256;
      for (let ty = 0; ty < 2; ty++) {
        for (let tx = 0; tx < 2; tx++) {
          const sx = tx * size;
          const sy = ty * size;
          const shade = (tx + ty) % 2 === 0 ? 1 : -1;

          const grad = ctx.createRadialGradient(
            sx + size * 0.45,
            sy + size * 0.42,
            24,
            sx + size * 0.5,
            sy + size * 0.5,
            size * 0.78
          );
          grad.addColorStop(0, shade > 0 ? "#8a6842" : "#7e5e3b");
          grad.addColorStop(0.65, shade > 0 ? "#694c30" : "#5e432a");
          grad.addColorStop(1, "#3f2c1b");
          ctx.fillStyle = grad;
          ctx.fillRect(sx, sy, size, size);

          // Organic tea-stain aging clouds on each floor parchment tile
          for (let i = 0; i < 6; i++) {
            const cx = sx + rng() * size;
            const cy = sy + rng() * size;
            const r = 28 + rng() * 64;
            const sg = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
            sg.addColorStop(0, `rgba(28, 17, 10, ${0.08 + rng() * 0.08})`);
            sg.addColorStop(1, "rgba(28, 17, 10, 0)");
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
          }

          // Fine parchment fibers
          for (let i = 0; i < 90; i++) {
            const fx = sx + rng() * size;
            const fy = sy + rng() * size;
            const len = 6 + rng() * 18;
            const ang = rng() * Math.PI * 2;
            ctx.strokeStyle =
              rng() > 0.45
                ? `rgba(24, 15, 8, ${0.08 + rng() * 0.08})`
                : `rgba(232, 198, 134, ${0.07 + rng() * 0.08})`;
            ctx.lineWidth = 0.6 + rng() * 0.7;
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
            ctx.stroke();
          }

          // Inner double-ruled antique border etched in warm gold & dark ink
          ctx.strokeStyle = "rgba(22, 14, 9, 0.55)";
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 1, sy + 1, size - 2, size - 2);

          ctx.strokeStyle = "rgba(218, 174, 92, 0.22)";
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 14, sy + 14, size - 28, size - 28);

          // Subtle hand-drawn circular compass arc in center of alternate tiles
          if ((tx + ty) % 2 === 0) {
            ctx.strokeStyle = "rgba(224, 182, 98, 0.14)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(sx + size * 0.5, sy + size * 0.5, 62, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(sx + size * 0.5, sy + size * 0.5, 44, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Tiny golden corner diamond rivets where tiles meet
          ctx.fillStyle = "rgba(226, 182, 96, 0.42)";
          const corners = [
            [sx + 14, sy + 14],
            [sx + size - 14, sy + 14],
            [sx + 14, sy + size - 14],
            [sx + size - 14, sy + size - 14],
          ];
          for (const [cx, cy] of corners) {
            ctx.beginPath();
            ctx.moveTo(cx, cy - 4);
            ctx.lineTo(cx + 4, cy);
            ctx.lineTo(cx, cy + 4);
            ctx.lineTo(cx - 4, cy);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      return c;
    }

    /**
     * Generates a rich dark carved walnut wood grain texture for the studio desks.
     */
    _buildWoodGrainTexture() {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      const rng = App.createRng(91247);

      ctx.fillStyle = "#2b1910";
      ctx.fillRect(0, 0, c.width, c.height);

      const plankH = 128;
      for (let p = 0; p < 4; p++) {
        const y = p * plankH;
        const r = 46 + Math.floor(rng() * 14);
        const g = 27 + Math.floor(rng() * 8);
        const b = 16 + Math.floor(rng() * 6);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(0, y, c.width, plankH);

        for (let i = 0; i < 110; i++) {
          const gy = y + rng() * plankH;
          const alpha = 0.05 + rng() * 0.1;
          ctx.strokeStyle =
            rng() > 0.35
              ? `rgba(14, 8, 4, ${alpha})`
              : `rgba(138, 92, 48, ${alpha * 0.6})`;
          ctx.lineWidth = 0.6 + rng() * 1.9;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          const wave = (rng() - 0.5) * 10;
          ctx.bezierCurveTo(
            c.width * 0.32,
            gy + wave,
            c.width * 0.68,
            gy - wave,
            c.width,
            gy + (rng() - 0.5) * 2
          );
          ctx.stroke();
        }

        // Subtle plank seam with warm brass-lit edge highlight
        if (p > 0) {
          ctx.fillStyle = "rgba(10, 5, 3, 0.62)";
          ctx.fillRect(0, y, c.width, 2);
          ctx.fillStyle = "rgba(196, 146, 78, 0.1)";
          ctx.fillRect(0, y + 2, c.width, 1);
        }
      }

      return c;
    }

    /**
     * Generates the aged golden-ivory calligraphy scroll parchment with silk borders,
     * botanical/cloud scroll motifs, corner medallions, and vermilion hanko seal.
     */
    _buildPaperTexture() {
      const c = document.createElement("canvas");
      c.width = this.width;
      c.height = this.height;
      const ctx = c.getContext("2d");
      const rng = App.createRng(202612);

      // Warm golden-aged parchment surface
      const bg = ctx.createLinearGradient(0, 0, 0, this.height);
      bg.addColorStop(0, "#dfcaa0");
      bg.addColorStop(0.08, "#efe1c2");
      bg.addColorStop(0.5, "#f5ead0");
      bg.addColorStop(0.92, "#eadab6");
      bg.addColorStop(1, "#d5bc8f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);

      // Warm amber tea-stain clouds
      for (let i = 0; i < 42; i++) {
        const cx = rng() * this.width;
        const cy = rng() * this.height;
        const r = 80 + rng() * 230;
        const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        const warm = rng() > 0.5 ? "178, 134, 72" : "208, 170, 108";
        grad.addColorStop(0, `rgba(${warm}, ${0.035 + rng() * 0.06})`);
        grad.addColorStop(1, `rgba(${warm}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine laid-paper wire lines
      ctx.fillStyle = "rgba(130, 96, 52, 0.055)";
      for (let ly = 12; ly < this.height; ly += 14) {
        ctx.fillRect(0, ly, this.width, 1);
      }

      // Washi paper fibers & antique speckles
      for (let i = 0; i < 1800; i++) {
        const fx = rng() * this.width;
        const fy = rng() * this.height;
        const len = 6 + rng() * 22;
        const ang = rng() * Math.PI * 2;
        ctx.strokeStyle =
          rng() > 0.35
            ? `rgba(128, 92, 50, ${0.06 + rng() * 0.09})`
            : `rgba(255, 246, 222, ${0.22 + rng() * 0.22})`;
        ctx.lineWidth = 0.5 + rng() * 0.8;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
        ctx.stroke();
      }

      for (let i = 0; i < 950; i++) {
        const sx = rng() * this.width;
        const sy = rng() * this.height;
        ctx.fillStyle = `rgba(92, 62, 32, ${0.06 + rng() * 0.12})`;
        ctx.fillRect(sx, sy, 1 + rng() * 1.5, 1 + rng() * 1.5);
      }

      // Faint antique watermark emblem centered on the scroll
      this._drawScrollWatermark(ctx, this.width * 0.5, this.height * 0.5);

      // Ornate top & bottom gilded silk brocade mounting trim
      const trimH = 34;
      const drawSilkBorder = (by) => {
        const silk = ctx.createLinearGradient(0, by, 0, by + trimH);
        silk.addColorStop(0, "#4c321d");
        silk.addColorStop(0.5, "#6b4829");
        silk.addColorStop(1, "#3b2514");
        ctx.fillStyle = silk;
        ctx.fillRect(0, by, this.width, trimH);

        // Double gold filigree edge lines
        ctx.fillStyle = "#d9ad5b";
        ctx.fillRect(0, by + 2, this.width, 1.5);
        ctx.fillRect(0, by + trimH - 3.5, this.width, 1.5);

        // Repeating golden lotus-diamond brocade motif
        ctx.strokeStyle = "rgba(232, 188, 102, 0.52)";
        ctx.lineWidth = 1.1;
        for (let tx = 14; tx < this.width; tx += 44) {
          const cy = by + trimH * 0.5;
          ctx.beginPath();
          ctx.moveTo(tx, cy);
          ctx.lineTo(tx + 11, cy - 8);
          ctx.lineTo(tx + 22, cy);
          ctx.lineTo(tx + 11, cy + 8);
          ctx.closePath();
          ctx.stroke();

          ctx.fillStyle = "rgba(232, 188, 102, 0.35)";
          ctx.beginPath();
          ctx.arc(tx + 11, cy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      drawSilkBorder(0);
      drawSilkBorder(this.height - trimH);

      // Corner gold scroll-work flourishes inside the parchment margins
      this._drawCornerFlourish(ctx, 56, 56, 1, 1);
      this._drawCornerFlourish(ctx, this.width - 56, 56, -1, 1);
      this._drawCornerFlourish(ctx, 56, this.height - 56, 1, -1);
      this._drawCornerFlourish(ctx, this.width - 56, this.height - 56, -1, -1);

      // Inner dark curl shadow beside left and right wooden rollers
      const leftShadow = ctx.createLinearGradient(0, 0, 96, 0);
      leftShadow.addColorStop(0, "rgba(28, 17, 9, 0.45)");
      leftShadow.addColorStop(0.45, "rgba(38, 24, 12, 0.14)");
      leftShadow.addColorStop(1, "rgba(38, 24, 12, 0)");
      ctx.fillStyle = leftShadow;
      ctx.fillRect(0, 0, 96, this.height);

      const rightShadow = ctx.createLinearGradient(this.width, 0, this.width - 96, 0);
      rightShadow.addColorStop(0, "rgba(28, 17, 9, 0.45)");
      rightShadow.addColorStop(0.45, "rgba(38, 24, 12, 0.14)");
      rightShadow.addColorStop(1, "rgba(38, 24, 12, 0)");
      ctx.fillStyle = rightShadow;
      ctx.fillRect(this.width - 96, 0, 96, this.height);

      // Traditional vermilion hanko studio seal stamped in lower-right corner
      this._drawHankoSeal(ctx, this.width - 140, this.height - 142);

      return c;
    }

    _drawScrollWatermark(ctx, cx, cy) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = "rgba(164, 120, 56, 0.085)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 128, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 128, Math.sin(a) * 128);
        ctx.lineTo(Math.cos(a) * 160, Math.sin(a) * 160);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(154, 110, 48, 0.065)";
      ctx.font = "bold 92px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("光", 0, 4);
      ctx.restore();
    }

    _drawCornerFlourish(ctx, x, y, sx, sy) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, sy);
      ctx.strokeStyle = "rgba(166, 120, 48, 0.42)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 68);
      ctx.lineTo(0, 0);
      ctx.lineTo(68, 0);
      ctx.stroke();

      ctx.strokeStyle = "rgba(110, 72, 32, 0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(8, 52);
      ctx.lineTo(8, 8);
      ctx.lineTo(52, 8);
      ctx.stroke();

      // Tiny spiral scroll accent
      ctx.beginPath();
      ctx.arc(16, 16, 8, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.fillStyle = "rgba(212, 162, 74, 0.5)";
      ctx.beginPath();
      ctx.arc(16, 16, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawHankoSeal(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.04);
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = "#9e3124";
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, 48, 48);
      ctx.strokeStyle = "rgba(158, 49, 36, 0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(4, 4, 40, 40);
      ctx.fillStyle = "#9e3124";
      ctx.font = "bold 20px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("光", 24, 16);
      ctx.font = "bold 10.5px Georgia, serif";
      ctx.fillText("SPEC", 24, 34);
      ctx.restore();
    }

    seedSampleStudy() {
      const ctx = this.inkCtx;
      ctx.save();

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
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.stroke();
        }
      };

      // Sumi dark ink calligraphic wave
      const wave = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const x = 190 + t * 520;
        const y = 390 + Math.sin(t * Math.PI * 2.2) * 86 - t * 28;
        wave.push([x, y]);
      }
      paintSweep(wave, "#1f1b18", 24);

      // Prussian indigo spectral arc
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

      // Warm golden ochre sweep
      paintSweep(
        [
          [260, 480],
          [340, 468],
          [430, 476],
          [505, 456],
        ],
        "#b07d2b",
        14
      );

      ctx.restore();
    }

    clearInk() {
      this.inkCtx.clearRect(0, 0, this.width, this.height);
    }

    /**
     * Renders the seamless ancient parchment-tiled floor in world space.
     * Called behind the wooden desk and scroll.
     */
    renderFloorWorld(ctx, viewWidth, viewHeight, camX, camY, zoom, time) {
      if (!this.floorPattern) {
        this.floorPattern = ctx.createPattern(this.floorTileCanvas, "repeat");
      }

      const halfW = (viewWidth * 0.5) / zoom + 200;
      const halfH = (viewHeight * 0.5) / zoom + 200;
      const left = camX - halfW;
      const top = camY - halfH;

      ctx.save();
      ctx.fillStyle = this.floorPattern || "#5b4129";
      ctx.fillRect(left, top, halfW * 2, halfH * 2);

      // Soft ambient golden floor runner circle radiating beneath the desk
      const aura = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        240,
        this.width * 0.5,
        this.height * 0.5,
        1750
      );
      aura.addColorStop(0, "rgba(244, 198, 108, 0.14)");
      aura.addColorStop(0.55, "rgba(18, 11, 6, 0.18)");
      aura.addColorStop(1, "rgba(8, 4, 2, 0.72)");
      ctx.fillStyle = aura;
      ctx.fillRect(left, top, halfW * 2, halfH * 2);

      // Faint golden floor astrolabe rings visible around the desk edges
      ctx.translate(this.width * 0.5, this.height * 0.5);
      ctx.strokeStyle = `rgba(232, 184, 88, ${0.14 + Math.sin(time * 0.9) * 0.04})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 960, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([12, 16]);
      ctx.strokeStyle = "rgba(222, 174, 86, 0.11)";
      ctx.beginPath();
      ctx.arc(0, 0, 1120, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Carved dark-walnut & golden-brass studio boundary walls around the walkable room
      this._renderStudioWalls(ctx);
    }

    _renderStudioWalls(ctx) {
      const b = this.studioBounds;
      const t = b.wallThickness;
      const innerW = b.maxX - b.minX;
      const innerH = b.maxY - b.minY;

      ctx.save();

      // Dark outer void surrounding the studio walls
      ctx.fillStyle = "rgba(12, 7, 4, 0.86)";
      // Top void
      ctx.fillRect(b.minX - 1800, b.minY - 1800, innerW + 3600, 1800 - t);
      // Bottom void
      ctx.fillRect(b.minX - 1800, b.maxY + t, innerW + 3600, 1800);
      // Left void
      ctx.fillRect(b.minX - 1800, b.minY - t, 1800 - t, innerH + t * 2);
      // Right void
      ctx.fillRect(b.maxX + t, b.minY - t, 1800, innerH + t * 2);

      // Inner cast shadow along the floor edges touching the studio walls
      const shadowDepth = 28;
      const topS = ctx.createLinearGradient(0, b.minY, 0, b.minY + shadowDepth);
      topS.addColorStop(0, "rgba(8, 4, 2, 0.68)");
      topS.addColorStop(1, "rgba(8, 4, 2, 0)");
      ctx.fillStyle = topS;
      ctx.fillRect(b.minX, b.minY, innerW, shadowDepth);

      const botS = ctx.createLinearGradient(0, b.maxY, 0, b.maxY - shadowDepth);
      botS.addColorStop(0, "rgba(8, 4, 2, 0.68)");
      botS.addColorStop(1, "rgba(8, 4, 2, 0)");
      ctx.fillStyle = botS;
      ctx.fillRect(b.minX, b.maxY - shadowDepth, innerW, shadowDepth);

      const leftS = ctx.createLinearGradient(b.minX, 0, b.minX + shadowDepth, 0);
      leftS.addColorStop(0, "rgba(8, 4, 2, 0.68)");
      leftS.addColorStop(1, "rgba(8, 4, 2, 0)");
      ctx.fillStyle = leftS;
      ctx.fillRect(b.minX, b.minY, shadowDepth, innerH);

      const rightS = ctx.createLinearGradient(b.maxX, 0, b.maxX - shadowDepth, 0);
      rightS.addColorStop(0, "rgba(8, 4, 2, 0.68)");
      rightS.addColorStop(1, "rgba(8, 4, 2, 0)");
      ctx.fillStyle = rightS;
      ctx.fillRect(b.maxX - shadowDepth, b.minY, shadowDepth, innerH);

      // Thick carved dark walnut wall molding around all four sides
      ctx.fillStyle = "#2d1a0f";
      ctx.fillRect(b.minX - t, b.minY - t, innerW + t * 2, t); // North
      ctx.fillRect(b.minX - t, b.maxY, innerW + t * 2, t); // South
      ctx.fillRect(b.minX - t, b.minY, t, innerH); // West
      ctx.fillRect(b.maxX, b.minY, t, innerH); // East

      // Inner golden brass trim rail running along the playable studio boundary
      ctx.strokeStyle = "#d9a94e";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(b.minX, b.minY, innerW, innerH);

      ctx.strokeStyle = "rgba(244, 210, 128, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.minX - t + 4, b.minY - t + 4, innerW + t * 2 - 8, innerH + t * 2 - 8);

      // Carved brass pillar caps at the 4 studio corners
      const pillarSize = t + 18;
      const pillars = [
        [b.minX - t - 4, b.minY - t - 4],
        [b.maxX - 14, b.minY - t - 4],
        [b.minX - t - 4, b.maxY - 14],
        [b.maxX - 14, b.maxY - 14],
      ];
      for (const [px, py] of pillars) {
        const pg = ctx.createLinearGradient(px, py, px + pillarSize, py + pillarSize);
        pg.addColorStop(0, "#f0cf82");
        pg.addColorStop(0.5, "#b38036");
        pg.addColorStop(1, "#4e3214");
        ctx.fillStyle = pg;
        ctx.fillRect(px, py, pillarSize, pillarSize);
        ctx.strokeStyle = "#2b180b";
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pillarSize, pillarSize);
      }

      ctx.restore();
    }

    /**
     * Warm candlelit vignette drawn in screen space after the world.
     */
    renderStudioLightingOverlay(ctx, viewWidth, viewHeight, time) {
      const flicker = 1 + Math.sin(time * 5.2) * 0.015 + Math.sin(time * 11.7) * 0.008;
      const cx = viewWidth * 0.5;
      const cy = viewHeight * 0.46;
      const outerR = Math.hypot(viewWidth, viewHeight) * 0.68 * flicker;

      const lamp = ctx.createRadialGradient(cx, cy, outerR * 0.14, cx, cy, outerR);
      lamp.addColorStop(0, "rgba(255, 224, 148, 0.08)");
      lamp.addColorStop(0.55, "rgba(32, 19, 10, 0.1)");
      lamp.addColorStop(1, "rgba(10, 5, 2, 0.58)");
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, viewWidth, viewHeight);
    }

    /**
     * Renders the carved walnut desk, ink bottles, brush rack, rolled spare scrolls,
     * unrolled parchment scroll, glowing symbols, lanterns, and ink layer.
     */
    renderScrollWorld(ctx, options) {
      const showGuides = Boolean(options && options.showGuides);
      const time = (options && options.time) || 0;
      const activeInkIndex = (options && options.activeInkIndex) || 0;

      // 1. Glowing ancient floor symbols around the desk
      this._renderGlowingSymbols(ctx, time, "floor");

      // 2. Grand carved dark walnut writing desk resting on the parchment floor
      this._renderWoodenDesk(ctx);

      // 3. Desk props: inkstone, apothecary ink bottles, brush rack, resting brush,
      //    rolled spare scrolls, brass spectroscope rail & glowing oil lanterns
      this._renderInkstone(ctx, 76, -108);
      this._renderInkBottles(ctx, activeInkIndex, time);
      this._renderBrushRack(ctx, 640, -148);
      this._renderRestingBrush(ctx, 92, 822);
      this._renderBrassRail(ctx, 1180, -100);
      this._renderRolledScrolls(ctx);
      this._renderLantern(ctx, -110, -135, time, 0);
      this._renderLantern(ctx, this.width + 110, -135, time, 1.8);
      this._renderLantern(ctx, -110, this.height + 92, time, 3.1);
      this._renderLantern(ctx, this.width + 110, this.height + 92, time, 4.4);

      // Engraved glowing symbols along the upper wooden desk beam
      this._renderGlowingSymbols(ctx, time, "desk");

      // 4. Unrolled parchment scroll shadow + sheet
      ctx.save();
      ctx.shadowColor = "rgba(6, 3, 1, 0.65)";
      ctx.shadowBlur = 38;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = "#e6d2a8";
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();

      ctx.drawImage(this.paperCanvas, 0, 0);

      if (showGuides) {
        this._renderGuides(ctx);
      }

      // User calligraphy ink layer
      ctx.drawImage(this.inkCanvas, 0, 0);

      // Left & right carved rosewood rollers with brass finials and hanging crimson silk tassels
      this._renderRoller(ctx, -this.cfg.rollerWidth * 0.5, true, time);
      this._renderRoller(ctx, this.width + this.cfg.rollerWidth * 0.5, false, time);
    }

    renderAmbientMotes(ctx, time, dt) {
      ctx.save();
      for (const m of this.motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;

        // Wrap softly around the studio room bounds
        if (m.y < -280) {
          m.y = this.height + 280;
        }
        if (m.x < -300) m.x = this.width + 300;
        if (m.x > this.width + 300) m.x = -300;

        const twinkle = 0.55 + 0.45 * Math.sin(time * 2.2 + m.phase);
        const a = m.alpha * twinkle;

        const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3.8);
        g.addColorStop(0, `rgba(255, 224, 136, ${a})`);
        g.addColorStop(0.5, `rgba(226, 168, 66, ${a * 0.35})`);
        g.addColorStop(1, "rgba(226, 168, 66, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderWoodenDesk(ctx) {
      if (!this.woodPattern) {
        this.woodPattern = ctx.createPattern(this.woodGrainCanvas, "repeat");
      }

      const d = this.deskBounds;
      ctx.save();

      // Deep drop shadow grounding the desk onto the parchment floor
      ctx.shadowColor = "rgba(8, 4, 2, 0.72)";
      ctx.shadowBlur = 54;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 26;
      ctx.fillStyle = "#1c1009";
      this._roundRect(ctx, d.x, d.y, d.w, d.h, 18);
      ctx.fill();

      ctx.shadowBlur = 0;

      // Carved dark walnut tabletop surface
      ctx.fillStyle = this.woodPattern || "#2b1910";
      this._roundRect(ctx, d.x, d.y, d.w, d.h, 18);
      ctx.fill();

      // Warm beveled wooden border rim
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#4b2c19";
      this._roundRect(ctx, d.x + 5, d.y + 5, d.w - 10, d.h - 10, 14);
      ctx.stroke();

      // Recessed golden brass inlay framing the tabletop
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(218, 174, 92, 0.48)";
      this._roundRect(ctx, d.x + 22, d.y + 22, d.w - 44, d.h - 44, 10);
      ctx.stroke();

      // Subtle upper recessed shelf groove separating tools from the parchment scroll
      const shelfGrad = ctx.createLinearGradient(0, -182, 0, -48);
      shelfGrad.addColorStop(0, "rgba(12, 6, 3, 0.42)");
      shelfGrad.addColorStop(0.5, "rgba(22, 12, 7, 0.2)");
      shelfGrad.addColorStop(1, "rgba(212, 166, 87, 0.08)");
      ctx.fillStyle = shelfGrad;
      this._roundRect(ctx, -40, -180, this.width + 80, 130, 8);
      ctx.fill();

      // Engraved brass corner plates on the desk
      const drawBrassCorner = (cx, cy, sx, sy) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sx, sy);
        const bg = ctx.createLinearGradient(0, 0, 56, 56);
        bg.addColorStop(0, "#f0cf82");
        bg.addColorStop(0.5, "#b9873c");
        bg.addColorStop(1, "#6b491c");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(58, 0);
        ctx.lineTo(58, 12);
        ctx.lineTo(12, 12);
        ctx.lineTo(12, 58);
        ctx.lineTo(0, 58);
        ctx.closePath();
        ctx.fill();

        // Corner rivets
        ctx.fillStyle = "#3a2410";
        ctx.beginPath();
        ctx.arc(6, 6, 2.2, 0, Math.PI * 2);
        ctx.arc(44, 6, 2, 0, Math.PI * 2);
        ctx.arc(6, 44, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      drawBrassCorner(d.x + 10, d.y + 10, 1, 1);
      drawBrassCorner(d.x + d.w - 10, d.y + 10, -1, 1);
      drawBrassCorner(d.x + 10, d.y + d.h - 10, 1, -1);
      drawBrassCorner(d.x + d.w - 10, d.y + d.h - 10, -1, -1);

      ctx.restore();
    }

    _renderInkstone(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;

      ctx.fillStyle = "#201c1a";
      this._roundRect(ctx, -64, -40, 128, 80, 12);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#4d3e31";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glossy dark sumi ink pool
      const poolGrad = ctx.createRadialGradient(14, -5, 4, 14, 0, 36);
      poolGrad.addColorStop(0, "#3a332d");
      poolGrad.addColorStop(0.55, "#100c0a");
      poolGrad.addColorStop(1, "#070504");
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(14, 0, 34, 23, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warm golden specular reflection across wet ink
      ctx.fillStyle = "rgba(255, 224, 152, 0.22)";
      ctx.beginPath();
      ctx.ellipse(5, -8, 12, 3.5, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderInkBottles(ctx, activeInkIndex, time) {
      for (const b of this.bottles) {
        const ink = App.CONFIG.inks[b.inkIdx];
        if (!ink) continue;
        const isActive = b.inkIdx === activeInkIndex;

        ctx.save();
        ctx.translate(b.x, b.y);

        // Soft glowing golden ring around the currently selected ink bottle
        if (isActive) {
          const pulse = 0.45 + 0.22 * Math.sin(time * 3.8);
          const ring = ctx.createRadialGradient(0, 0, b.r * 0.6, 0, 0, b.r + 18);
          ring.addColorStop(0, `rgba(244, 198, 100, ${pulse})`);
          ring.addColorStop(1, "rgba(244, 198, 100, 0)");
          ctx.fillStyle = ring;
          ctx.beginPath();
          ctx.arc(0, 0, b.r + 18, 0, Math.PI * 2);
          ctx.fill();
        }

        // Contact shadow
        ctx.shadowColor = "rgba(0, 0, 0, 0.62)";
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 7;

        // Faceted or round antique glass bottle body
        ctx.fillStyle = "#1d1410";
        if (b.shape === "oct") {
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4 + Math.PI / 8;
            const px = Math.cos(a) * b.r;
            const py = Math.sin(a) * b.r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        } else if (b.shape === "tall") {
          this._roundRect(ctx, -b.r * 0.88, -b.r * 1.05, b.r * 1.76, b.r * 2.1, 8);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.shadowBlur = 0;

        // Colored ink meniscus seen from above inside the bottle
        ctx.fillStyle = ink.hex;
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.72, 0, Math.PI * 2);
        ctx.fill();

        // Glass rim highlight
        ctx.strokeStyle = isActive
          ? "rgba(248, 214, 130, 0.85)"
          : "rgba(222, 186, 128, 0.42)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner glossy specular crescent
        ctx.strokeStyle = "rgba(255, 240, 200, 0.42)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.56, Math.PI * 1.08, Math.PI * 1.68);
        ctx.stroke();

        // Neck collar & stopper (top-down view)
        ctx.fillStyle = b.cap === "brass" ? "#d4a450" : "#8c6139";
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(24, 14, 6, 0.65)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Tiny curved parchment label strip below bottle
        ctx.fillStyle = "#e6d0a4";
        ctx.fillRect(-14, b.r - 4, 28, 9);
        ctx.fillStyle = "#3b2615";
        ctx.font = "bold 7.5px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ink.key, 0, b.r + 0.5);

        ctx.restore();
      }
    }

    /**
     * Renders an ornate dark-wood & brass calligraphy brush rack holding 5 decorative
     * writing brushes resting horizontally along the upper desk ledge.
     */
    _renderBrushRack(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);

      // Rack base & twin curved end stanchions
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = "#3e2414";
      this._roundRect(ctx, -36, -12, 340, 96, 8);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = "rgba(218, 174, 92, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Recessed velvet/felt dark ink liner
      ctx.fillStyle = "#1b120e";
      this._roundRect(ctx, -22, -2, 312, 76, 5);
      ctx.fill();

      // Twin carved wooden cradle bars
      ctx.fillStyle = "#6e4222";
      ctx.fillRect(36, -8, 14, 88);
      ctx.fillRect(216, -8, 14, 88);

      // 4 horizontal decorative writing brushes resting on the rack
      const brushes = [
        { oy: 10, handle: "#5c2f1a", band: "#e2b862", tip: "#1b1512", len: 268, w: 7 },
        { oy: 28, handle: "#8c6132", band: "#f0cf82", tip: "#8f2c22", len: 282, w: 8 },
        { oy: 46, handle: "#2b1b13", band: "#d4a450", tip: "#1d1714", len: 256, w: 6.5 },
        { oy: 63, handle: "#6e3920", band: "#e8c272", tip: "#b07d2b", len: 274, w: 7.5 },
      ];

      for (const br of brushes) {
        this._drawDecorativeBrush(ctx, -8, br.oy, 0, br.len, br.w, br.handle, br.band, br.tip);
      }

      ctx.restore();
    }

    _drawDecorativeBrush(ctx, x, y, angle, len, thickness, handleColor, bandColor, inkTipColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      // Subtle shadow beneath brush shaft
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.fillRect(0, thickness * 0.5 + 1, len * 0.85, thickness * 0.65);

      // End tassel loop finial
      ctx.strokeStyle = "#b53c2e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-6, 0, 4.5, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();

      // Main lacquered/bamboo brush shaft
      const shaftLen = len * 0.78;
      const shaftGrad = ctx.createLinearGradient(0, -thickness * 0.5, 0, thickness * 0.5);
      shaftGrad.addColorStop(0, handleColor);
      shaftGrad.addColorStop(0.38, "#c2925a");
      shaftGrad.addColorStop(1, "#1e120a");
      ctx.fillStyle = shaftGrad;
      this._roundRect(ctx, 0, -thickness * 0.5, shaftLen, thickness, thickness * 0.45);
      ctx.fill();

      // Golden filigree decorative collar rings along shaft
      ctx.fillStyle = bandColor;
      ctx.fillRect(14, -thickness * 0.55, 5, thickness * 1.1);
      ctx.fillRect(shaftLen * 0.52, -thickness * 0.55, 4, thickness * 1.1);
      ctx.fillRect(shaftLen - 10, -thickness * 0.62, 12, thickness * 1.24);

      // Tapered bristle tuft dipped in warm dark/colored ink
      const bx = shaftLen + 2;
      const tipLen = len * 0.22;
      ctx.fillStyle = "#d9c7a4";
      ctx.beginPath();
      ctx.moveTo(bx, -thickness * 0.52);
      ctx.quadraticCurveTo(bx + tipLen * 0.45, -thickness * 0.9, bx + tipLen, 0);
      ctx.quadraticCurveTo(bx + tipLen * 0.45, thickness * 0.9, bx, thickness * 0.52);
      ctx.closePath();
      ctx.fill();

      // Ink-saturated tapered tip
      ctx.fillStyle = inkTipColor;
      ctx.beginPath();
      ctx.moveTo(bx + tipLen * 0.36, -thickness * 0.52);
      ctx.quadraticCurveTo(bx + tipLen * 0.7, -thickness * 0.5, bx + tipLen, 0);
      ctx.quadraticCurveTo(bx + tipLen * 0.7, thickness * 0.5, bx + tipLen * 0.36, thickness * 0.52);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    /**
     * Renders a decorative hero calligraphy brush resting diagonally along the
     * bottom-left wooden ledge on a brass pillow rest.
     */
    _renderRestingBrush(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);

      // Small curved brass brush rest
      const brass = ctx.createLinearGradient(0, -10, 0, 10);
      brass.addColorStop(0, "#ebd088");
      brass.addColorStop(1, "#7c5420");
      ctx.fillStyle = brass;
      this._roundRect(ctx, 18, -12, 16, 48, 5);
      ctx.fill();

      this._drawDecorativeBrush(ctx, -40, 14, -0.06, 320, 11, "#3d1e12", "#f0cb7a", "#17110e");
      ctx.restore();
    }

    _renderBrassRail(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = "rgba(0, 0, 0, 0.52)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;

      const brass = ctx.createLinearGradient(0, -16, 0, 16);
      brass.addColorStop(0, "#b8873c");
      brass.addColorStop(0.45, "#f0cf82");
      brass.addColorStop(1, "#6f4c1b");
      ctx.fillStyle = brass;
      this._roundRect(ctx, -155, -13, 310, 26, 6);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(38, 22, 8, 0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "rgba(36, 22, 8, 0.68)";
      ctx.font = "600 10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SPECTROSCOPE RAIL · 400–700 NM", 0, 0.5);
      ctx.restore();
    }

    /**
     * Renders rolled spare parchment scrolls tied with crimson & gold ribbons
     * resting along the lower-right and upper-right edges of the wooden desk.
     */
    _renderRolledScrolls(ctx) {
      const drawRolledScroll = (x, y, len, angle, ribbonHex) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 8;

        const tube = ctx.createLinearGradient(0, -18, 0, 18);
        tube.addColorStop(0, "#b89660");
        tube.addColorStop(0.32, "#f0dfb9");
        tube.addColorStop(0.7, "#ccb07b");
        tube.addColorStop(1, "#6e5028");
        ctx.fillStyle = tube;
        this._roundRect(ctx, -len * 0.5, -16, len, 32, 6);
        ctx.fill();

        ctx.shadowBlur = 0;

        // Spiral parchment ends
        const drawEnd = (ex) => {
          ctx.fillStyle = "#5d3b20";
          ctx.beginPath();
          ctx.ellipse(ex, 0, 5, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#e8cb8e";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(ex, 0, 3, 11, 0, 0, Math.PI * 2);
          ctx.stroke();
        };
        drawEnd(-len * 0.5 + 2);
        drawEnd(len * 0.5 - 2);

        // Silk tie ribbon & golden clasp
        ctx.fillStyle = ribbonHex;
        ctx.fillRect(-10, -17, 20, 34);
        ctx.fillStyle = "#e2b85f";
        ctx.fillRect(-3, -17, 6, 34);
        ctx.restore();
      };

      // Spare scrolls resting gracefully along the lower-right desk shelf
      drawRolledScroll(this.width - 280, this.height + 92, 260, -0.04, "#8e2d24");
      drawRolledScroll(this.width - 570, this.height + 100, 220, 0.05, "#6b4722");
      // Spare scroll tucked along upper-right corner
      drawRolledScroll(this.width - 310, -118, 250, 0.03, "#8e2d24");
    }

    /**
     * Renders warm brass oil lanterns on the four desk corners casting golden pools.
     */
    _renderLantern(ctx, x, y, time, phase) {
      const flicker = 0.88 + 0.12 * Math.sin(time * 5.8 + phase) + 0.06 * Math.sin(time * 13.1 + phase);

      ctx.save();
      ctx.translate(x, y);

      // Warm radial lantern pool spilling across desk & scroll corner
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 230 * flicker);
      glow.addColorStop(0, `rgba(255, 208, 108, ${0.32 * flicker})`);
      glow.addColorStop(0.35, `rgba(224, 152, 54, ${0.14 * flicker})`);
      glow.addColorStop(1, "rgba(224, 152, 54, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 230 * flicker, 0, Math.PI * 2);
      ctx.fill();

      // Lantern saucer base
      ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      const dish = ctx.createRadialGradient(-4, -4, 4, 0, 0, 28);
      dish.addColorStop(0, "#e6be6c");
      dish.addColorStop(0.7, "#8f6024");
      dish.addColorStop(1, "#3b240c");
      ctx.fillStyle = dish;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Dark oil well
      ctx.fillStyle = "#261509";
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      // Bright candle/oil flame core
      const flame = ctx.createRadialGradient(0, -1, 1, 0, 0, 13 * flicker);
      flame.addColorStop(0, "#fff8d6");
      flame.addColorStop(0.42, "#ffd166");
      flame.addColorStop(0.78, "rgba(232, 128, 36, 0.72)");
      flame.addColorStop(1, "rgba(232, 128, 36, 0)");
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.arc(0, 0, 13 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _renderGlowingSymbols(ctx, time, layer) {
      ctx.save();
      for (const s of this.glowSymbols) {
        const isDesk = s.y < 0;
        if ((layer === "desk" && !isDesk) || (layer === "floor" && isDesk)) continue;

        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.9 + s.phase));

        ctx.save();
        ctx.translate(s.x, s.y);

        // Soft golden halo beneath each ancient symbol
        const r = s.size * 1.45;
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
        glow.addColorStop(0, `rgba(255, 212, 112, ${0.28 * pulse})`);
        glow.addColorStop(1, "rgba(255, 192, 76, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        if (s.ring) {
          ctx.rotate(time * 0.14 * (s.phase % 2 > 1 ? 1 : -1));
          ctx.strokeStyle = `rgba(240, 194, 96, ${0.32 * pulse})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, s.size * 0.92, 0, Math.PI * 2);
          ctx.stroke();

          ctx.setLineDash([5, 7]);
          ctx.beginPath();
          ctx.arc(0, 0, s.size * 1.16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.rotate(-time * 0.14 * (s.phase % 2 > 1 ? 1 : -1));
        }

        // Luminous golden-amber ink calligraphy glyph
        ctx.shadowColor = "rgba(255, 198, 86, 0.85)";
        ctx.shadowBlur = 12 * pulse;
        ctx.fillStyle = `rgba(255, 224, 146, ${0.42 + 0.44 * pulse})`;
        ctx.font = `bold ${s.size}px Georgia, serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(s.glyph, 0, 2);

        ctx.restore();
      }
      ctx.restore();
    }

    _renderGuides(ctx) {
      const mX = this.cfg.marginX;
      const mY = this.cfg.marginY;
      const innerW = this.width - mX * 2;
      const innerH = this.height - mY * 2;

      ctx.save();
      ctx.strokeStyle = "rgba(130, 92, 46, 0.24)";
      ctx.lineWidth = 1;
      ctx.strokeRect(mX, mY, innerW, innerH);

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
        ctx.strokeStyle = `rgba(122, 84, 42, ${row.alpha})`;
        ctx.beginPath();
        ctx.moveTo(mX, row.y);
        ctx.lineTo(this.width - mX, row.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      ctx.font = "10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(116, 82, 44, 0.48)";
      for (let gx = mX; gx <= this.width - mX; gx += 120) {
        ctx.strokeStyle = "rgba(122, 84, 42, 0.08)";
        ctx.beginPath();
        ctx.moveTo(gx, mY);
        ctx.lineTo(gx, this.height - mY);
        ctx.stroke();

        ctx.strokeStyle = "rgba(122, 84, 42, 0.34)";
        ctx.beginPath();
        ctx.moveTo(gx, this.height - mY);
        ctx.lineTo(gx, this.height - mY + 8);
        ctx.stroke();

        ctx.fillText(`${Math.round(gx - mX)}`, gx, this.height - mY + 20);
      }
      ctx.restore();
    }

    _renderRoller(ctx, centerX, isLeft, time) {
      const rw = this.cfg.rollerWidth;
      const overhang = this.cfg.rollerOverhang;
      const topY = -overhang;
      const totalH = this.height + overhang * 2;
      const x = centerX - rw * 0.5;

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = isLeft ? -5 : 7;
      ctx.shadowOffsetY = 12;

      const wood = ctx.createLinearGradient(x, 0, x + rw, 0);
      wood.addColorStop(0, "#1f1008");
      wood.addColorStop(0.28, "#6e3b1e");
      wood.addColorStop(0.48, "#94542d");
      wood.addColorStop(0.75, "#3f2010");
      wood.addColorStop(1, "#180c06");
      ctx.fillStyle = wood;
      this._roundRect(ctx, x, topY, rw, totalH, 6);
      ctx.fill();

      ctx.shadowBlur = 0;

      // Subtle gilded band wrapping middle of the wooden roller
      ctx.fillStyle = "rgba(218, 174, 92, 0.45)";
      ctx.fillRect(x, this.height * 0.5 - 6, rw, 12);

      const drawFinial = (fy, isTop) => {
        const brass = ctx.createLinearGradient(x - 3, 0, x + rw + 3, 0);
        brass.addColorStop(0, "#664516");
        brass.addColorStop(0.32, "#f0cf82");
        brass.addColorStop(0.6, "#be8c3c");
        brass.addColorStop(1, "#4e3310");
        ctx.fillStyle = brass;

        const collarY = isTop ? fy + 16 : fy - 24;
        ctx.fillRect(x - 2, collarY, rw + 4, 8);

        const capY = isTop ? fy - 12 : fy;
        this._roundRect(ctx, x - 4, capY, rw + 8, 24, 6);
        ctx.fill();

        ctx.strokeStyle = "rgba(38, 22, 8, 0.55)";
        ctx.lineWidth = 1;
        ctx.stroke();
      };

      drawFinial(topY, true);
      drawFinial(topY + totalH - 10, false);

      // Swaying crimson & gold silk tassel hanging off the bottom brass finial
      const sway = Math.sin(time * 1.4 + (isLeft ? 0 : 1.7)) * 5;
      const ty = topY + totalH + 14;
      ctx.strokeStyle = "#8c2b22";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(centerX, ty);
      ctx.quadraticCurveTo(centerX + sway * 0.5, ty + 20, centerX + sway, ty + 38);
      ctx.stroke();

      ctx.fillStyle = "#e2b65b";
      ctx.beginPath();
      ctx.arc(centerX + sway, ty + 39, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#9e3124";
      ctx.beginPath();
      ctx.moveTo(centerX + sway - 3, ty + 42);
      ctx.lineTo(centerX + sway + 3, ty + 42);
      ctx.lineTo(centerX + sway + 7, ty + 72);
      ctx.lineTo(centerX + sway - 7, ty + 72);
      ctx.closePath();
      ctx.fill();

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

