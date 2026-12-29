window.CalligraphyApp = window.CalligraphyApp || {};

(function (App) {
  "use strict";

  /**
   * Main Calligraphy Spectroscope studio engine:
   * - HiDPI responsive canvas sizing
   * - Smooth camera pan & zoom targeting
   * - requestAnimationFrame game loop with clamped deltaTime
   * - Keyboard & mouse binding orchestration
   * - HUD synchronization
   */
  class CalligraphyStudio {
    constructor() {
      this.canvas = document.getElementById("studio-canvas");
      this.ctx = this.canvas.getContext("2d");

      this.viewWidth = window.innerWidth;
      this.viewHeight = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.parchment = new App.ParchmentStudio();
      this.brush = new App.CalligraphyBrush(this.parchment);
      this.player = new App.Player(this.parchment);
      this.spectroscope = new App.Spectroscope(
        this.parchment,
        document.getElementById("spectroscope-canvas")
      );

      this.showGuides = true;
      this.helpVisible = false;
      this.followPlayer = true;

      // Camera tracks the world-space point centered in the viewport
      this.camera = {
        x: 640,
        y: this.parchment.height * 0.5,
        zoom: 1,
        targetX: 640,
        targetY: this.parchment.height * 0.5,
        targetZoom: 1,
      };

      // Timing & FPS readout
      this.lastFrameTime = 0;
      this.elapsedTime = 0;
      this.lastDt = 0.016;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      this.currentFps = 60;
      this.rafId = null;

      // HUD element references
      this.hud = {
        fps: document.getElementById("hud-fps"),
        zoom: document.getElementById("hud-zoom"),
        coords: document.getElementById("hud-coords"),
        state: document.getElementById("hud-state"),
        btnGuides: document.getElementById("btn-guides"),
        btnSweep: document.getElementById("btn-sweep"),
        btnUndo: document.getElementById("btn-undo"),
        btnReset: document.getElementById("btn-reset"),
        btnClear: document.getElementById("btn-clear"),
        btnHelp: document.getElementById("btn-help"),
        helpPanel: document.getElementById("help-panel"),
        palette: document.getElementById("ink-palette"),
        sliderWidth: document.getElementById("slider-width"),
        valWidth: document.getElementById("val-width"),
        sliderAngle: document.getElementById("slider-angle"),
        valAngle: document.getElementById("val-angle"),
      };

      this.input = new App.InputManager(this.canvas, {
        onStrokeStart: (sx, sy, p, pt) => {
          const w = this.screenToWorld(sx, sy);
          // Allow clicking directly on any desk ink bottle to dip/select that ink
          for (const b of this.parchment.bottles) {
            if (Math.hypot(w.x - b.x, w.y - b.y) <= b.r + 8) {
              this.selectInk(b.inkIdx);
              return;
            }
          }
          this.brush.beginStroke(w.x, w.y, p, pt);
        },
        onStrokeMove: (sx, sy, p, pt) => {
          const w = this.screenToWorld(sx, sy);
          this.brush.moveStroke(w.x, w.y, p, pt);
        },
        onStrokeEnd: () => {
          this.brush.endStroke();
        },
        onPanScreen: (dx, dy) => {
          this.followPlayer = false;
          this.camera.targetX -= dx / this.camera.targetZoom;
          this.camera.targetY -= dy / this.camera.targetZoom;
          this._clampCameraTarget();
        },
        onZoomAt: (sx, sy, factor) => {
          this._zoomAtScreenPoint(sx, sy, factor);
        },
        onToggleSweep: () => this.toggleSweep(),
        onToggleGuides: () => this.toggleGuides(),
        onToggleHelp: () => this.toggleHelp(),
        onResetView: () => this.resetView(),
        onUndo: () => this.brush.undo(),
        onClear: () => this.clearParchment(),
        onAdjustWidth: (delta) => this.setBrushWidth(this.brush.width + delta),
        onSelectInk: (idx) => this.selectInk(idx),
      });

      this._onResize = this.resize.bind(this);
    }

    init() {
      this._buildInkPalette();
      this._bindHudEvents();
      this.parchment.seedSampleStudy();

      this.resize();
      this.resetView(true);

      window.addEventListener("resize", this._onResize);

      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame(this._loop.bind(this));
    }

    resize() {
      this.viewWidth = window.innerWidth;
      this.viewHeight = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.max(1, Math.floor(this.viewWidth * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(this.viewHeight * this.dpr));
      this.canvas.style.width = `${this.viewWidth}px`;
      this.canvas.style.height = `${this.viewHeight}px`;

      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.viewWidth * 0.5) / this.camera.zoom + this.camera.x,
        y: (sy - this.viewHeight * 0.5) / this.camera.zoom + this.camera.y,
      };
    }

    _zoomAtScreenPoint(sx, sy, factor) {
      const before = this.screenToWorld(sx, sy);
      const nextZoom = App.clamp(
        this.camera.targetZoom * factor,
        App.CONFIG.camera.minZoom,
        App.CONFIG.camera.maxZoom
      );
      this.camera.targetZoom = nextZoom;
      this.camera.targetX = before.x - (sx - this.viewWidth * 0.5) / nextZoom;
      this.camera.targetY = before.y - (sy - this.viewHeight * 0.5) / nextZoom;
      this._clampCameraTarget();
    }

    _clampCameraTarget() {
      const over = 540;
      this.camera.targetX = App.clamp(
        this.camera.targetX,
        -over,
        this.parchment.width + over
      );
      this.camera.targetY = App.clamp(
        this.camera.targetY,
        -over,
        this.parchment.height + over
      );
    }

    resetView(instant) {
      // Frame the carved wooden desk, scholar, ink bottles, brushes, glowing floor symbols & scroll
      const fitZoom = App.clamp(
        Math.min((this.viewHeight - 160) / (this.parchment.height + 420), 0.88),
        App.CONFIG.camera.minZoom,
        0.92
      );
      this.followPlayer = true;
      this.camera.targetZoom = fitZoom;
      if (instant) {
        this.player.reset();
        this.camera.targetX = this.player.x + 120;
        this.camera.targetY = this.parchment.height * 0.5 - 18;
        this.camera.x = this.camera.targetX;
        this.camera.y = this.camera.targetY;
        this.camera.zoom = this.camera.targetZoom;
      } else {
        this.camera.targetX = this.player.x;
        this.camera.targetY = this.player.y;
        this._clampCameraTarget();
      }
    }

    toggleGuides() {
      this.showGuides = !this.showGuides;
      this.hud.btnGuides.classList.toggle("active", this.showGuides);
    }

    toggleSweep() {
      const active = this.spectroscope.toggleSweep();
      this.hud.btnSweep.classList.toggle("active", active);
      this.hud.state.textContent = active ? "Live" : "Tracking";
      this.hud.state.classList.toggle("paused", !active);
    }

    toggleHelp() {
      this.helpVisible = !this.helpVisible;
      this.hud.helpPanel.classList.toggle("hidden", !this.helpVisible);
      this.hud.btnHelp.classList.toggle("active", this.helpVisible);
    }

    clearParchment() {
      this.brush.pushUndoSnapshot();
      this.parchment.clearInk();
    }

    selectInk(index) {
      this.brush.setInk(index);
      const swatches = this.hud.palette.querySelectorAll(".ink-swatch");
      swatches.forEach((el, idx) => {
        el.classList.toggle("selected", idx === this.brush.inkIndex);
        el.setAttribute("aria-checked", idx === this.brush.inkIndex ? "true" : "false");
      });
    }

    setBrushWidth(width) {
      this.brush.setWidth(width);
      this.hud.sliderWidth.value = String(this.brush.width);
      this.hud.valWidth.textContent = `${this.brush.width}px`;
    }

    setBrushAngle(deg) {
      this.brush.setAngle(deg);
      const rounded = Math.round(this.brush.angleDeg) % 180;
      this.hud.sliderAngle.value = String(rounded);
      this.hud.valAngle.textContent = `${rounded}°`;
    }

    _buildInkPalette() {
      this.hud.palette.innerHTML = "";
      App.CONFIG.inks.forEach((ink, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ink-swatch" + (idx === 0 ? " selected" : "");
        btn.style.backgroundColor = ink.hex;
        btn.title = `${ink.name} (${ink.key}) · Peak ${ink.peakNm} nm`;
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-label", ink.name);
        btn.setAttribute("aria-checked", idx === 0 ? "true" : "false");

        const keyTag = document.createElement("span");
        keyTag.textContent = ink.key;
        btn.appendChild(keyTag);

        btn.addEventListener("click", () => this.selectInk(idx));
        this.hud.palette.appendChild(btn);
      });
    }

    _bindHudEvents() {
      this.hud.btnGuides.addEventListener("click", () => this.toggleGuides());
      this.hud.btnSweep.addEventListener("click", () => this.toggleSweep());
      this.hud.btnUndo.addEventListener("click", () => this.brush.undo());
      this.hud.btnReset.addEventListener("click", () => this.resetView(false));
      this.hud.btnClear.addEventListener("click", () => this.clearParchment());
      this.hud.btnHelp.addEventListener("click", () => this.toggleHelp());

      this.hud.sliderWidth.addEventListener("input", (e) => {
        this.setBrushWidth(Number(e.target.value));
      });
      this.hud.sliderAngle.addEventListener("input", (e) => {
        this.setBrushAngle(Number(e.target.value));
      });
    }

    _updateKeyboardMotion(dt) {
      let moveX = 0;
      let moveY = 0;
      if (this.input.isDown("KeyA") || this.input.isDown("ArrowLeft")) moveX -= 1;
      if (this.input.isDown("KeyD") || this.input.isDown("ArrowRight")) moveX += 1;
      if (this.input.isDown("KeyW") || this.input.isDown("ArrowUp")) moveY -= 1;
      if (this.input.isDown("KeyS") || this.input.isDown("ArrowDown")) moveY += 1;

      const moving = this.player.update(dt, moveX, moveY);
      if (moving) {
        this.followPlayer = true;
      }

      if (this.followPlayer) {
        // Gentle camera look-ahead toward the handheld spectroscope cone
        const lookX = Math.cos(this.player.facing) * 65;
        const lookY = Math.sin(this.player.facing) * 35;
        this.camera.targetX = this.player.x + lookX;
        this.camera.targetY = this.player.y + lookY;
        this._clampCameraTarget();
      }

      // Smoothly rotate nib angle with Q / E
      let rot = 0;
      if (this.input.isDown("KeyQ")) rot -= 1;
      if (this.input.isDown("KeyE")) rot += 1;
      if (rot !== 0) {
        this.setBrushAngle(
          this.brush.angleDeg + rot * App.CONFIG.brush.angleRotateSpeed * dt
        );
      }
    }

    _update(dt) {
      this._updateKeyboardMotion(dt);

      const camSmooth = 1 - Math.exp(-App.CONFIG.camera.smoothing * 0.65 * dt);
      this.camera.x = App.lerp(this.camera.x, this.camera.targetX, camSmooth);
      this.camera.y = App.lerp(this.camera.y, this.camera.targetY, camSmooth);
      this.camera.zoom = App.lerp(this.camera.zoom, this.camera.targetZoom, camSmooth);

      const worldPtr = this.screenToWorld(
        this.input.pointer.screenX,
        this.input.pointer.screenY
      );
      this.input.pointer.worldX = worldPtr.x;
      this.input.pointer.worldY = worldPtr.y;

      // When auto-sweep is off, track the scholar's handheld spectroscope lens live
      const lens = this.player.getLensPosition();
      const targetScanX =
        this.input.pointer.leftDown && this.input.pointer.inside ? worldPtr.x : lens.x;
      const trackActive = this.input.pointer.leftDown || !this.spectroscope.sweepActive;
      this.spectroscope.update(dt, targetScanX, trackActive);

      // Update telemetry strip
      this.hud.zoom.textContent = `${Math.round(this.camera.zoom * 100)}%`;
      this.hud.coords.textContent = `${Math.round(this.player.x)}, ${Math.round(this.player.y)}`;
      this.canvas.style.cursor = this.input.pointer.panDown ? "grabbing" : "none";
    }

    _render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.viewWidth, this.viewHeight);

      // 1. World-space ancient parchment floor, carved desk, ink bottles, brushes,
      //    glowing symbols, scroll, lanterns, ambient motes, and spectroscope slit
      ctx.save();
      ctx.translate(this.viewWidth * 0.5, this.viewHeight * 0.5);
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-this.camera.x, -this.camera.y);

      this.parchment.renderFloorWorld(
        ctx,
        this.viewWidth,
        this.viewHeight,
        this.camera.x,
        this.camera.y,
        this.camera.zoom,
        this.elapsedTime
      );
      this.parchment.renderScrollWorld(ctx, {
        showGuides: this.showGuides,
        time: this.elapsedTime,
        activeInkIndex: this.brush.inkIndex,
      });
      this.spectroscope.renderBeamOverlay(ctx);
      this.player.render(ctx, this.elapsedTime, this.spectroscope);
      this.parchment.renderAmbientMotes(ctx, this.elapsedTime, this.lastDt);

      ctx.restore();

      // 2. Warm flickering candlelit studio atmosphere vignette
      this.parchment.renderStudioLightingOverlay(
        ctx,
        this.viewWidth,
        this.viewHeight,
        this.elapsedTime
      );

      // 3. Screen-space live oriented calligraphy nib preview reticle
      this.brush.renderCursorReticle(
        ctx,
        this.input.pointer.screenX,
        this.input.pointer.screenY,
        this.camera.zoom,
        this.input.pointer.inside && !this.input.pointer.panDown
      );
    }

    _loop(now) {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(rawDt, 0.05); // clamp dt for tab-switch stability
      this.lastDt = dt;
      this.elapsedTime += dt;

      // FPS counter averaged over ~0.35s
      this.fpsAccum += rawDt;
      this.fpsFrames++;
      if (this.fpsAccum >= 0.35) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.hud.fps.textContent = `${this.currentFps} FPS`;
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      this._update(dt);
      this._render();

      this.rafId = requestAnimationFrame(this._loop.bind(this));
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      window.removeEventListener("resize", this._onResize);
      this.input.destroy();
    }
  }

  App.CalligraphyStudio = CalligraphyStudio;
})(window.CalligraphyApp);
