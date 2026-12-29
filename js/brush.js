window.CalligraphyApp = window.CalligraphyApp || {};

(function (App) {
  "use strict";

  /**
   * Flat-nib calligraphy brush engine with velocity/pressure modulation,
   * ribbon interpolation, and bounded undo history on the offscreen inkCanvas.
   */
  class CalligraphyBrush {
    constructor(parchment) {
      this.parchment = parchment;
      this.width = App.CONFIG.brush.defaultWidth;
      this.angleDeg = App.CONFIG.brush.defaultAngleDeg;
      this.inkIndex = 0;

      this.isDrawing = false;
      this.lastPoint = null;
      this.lastTime = 0;
      this.smoothSpeed = 0;
      this.undoStack = [];
    }

    get ink() {
      return App.CONFIG.inks[this.inkIndex] || App.CONFIG.inks[0];
    }

    setInk(index) {
      this.inkIndex = App.clamp(index, 0, App.CONFIG.inks.length - 1);
    }

    setWidth(width) {
      this.width = App.clamp(
        Math.round(width),
        App.CONFIG.brush.minWidth,
        App.CONFIG.brush.maxWidth
      );
    }

    setAngle(deg) {
      const normalized = ((deg % 180) + 180) % 180;
      this.angleDeg = normalized;
    }

    pushUndoSnapshot() {
      const ctx = this.parchment.inkCtx;
      const snap = ctx.getImageData(0, 0, this.parchment.width, this.parchment.height);
      this.undoStack.push(snap);
      if (this.undoStack.length > App.CONFIG.brush.maxUndoSteps) {
        this.undoStack.shift();
      }
    }

    undo() {
      if (this.undoStack.length === 0) return false;
      const snap = this.undoStack.pop();
      this.parchment.inkCtx.putImageData(snap, 0, 0);
      return true;
    }

    beginStroke(worldX, worldY, pressure, pointerType) {
      this.pushUndoSnapshot();
      this.isDrawing = true;
      this.smoothSpeed = 0;
      this.lastTime = performance.now();
      this.lastPoint = { x: worldX, y: worldY, p: pressure };

      const nibScale = pointerType === "pen" ? App.clamp(0.5 + pressure * 0.9, 0.45, 1.35) : 0.92;
      this._stampNib(worldX, worldY, this.width * nibScale, 0.92);
    }

    moveStroke(worldX, worldY, pressure, pointerType) {
      if (!this.isDrawing || !this.lastPoint) return;

      const now = performance.now();
      const dt = Math.max(0.004, (now - this.lastTime) / 1000);
      this.lastTime = now;

      const dx = worldX - this.lastPoint.x;
      const dy = worldY - this.lastPoint.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.75) return;

      const speed = dist / dt;
      this.smoothSpeed = App.lerp(this.smoothSpeed, speed, 0.3);

      // Slow strokes deposit fuller ink; fast sweeps narrow slightly like real brush lift
      const speedFactor = App.clamp(1.06 - this.smoothSpeed / 2600, 0.62, 1.08);
      const nibScale =
        pointerType === "pen"
          ? App.clamp(0.42 + pressure * 0.98, 0.38, 1.38)
          : speedFactor;

      const steps = Math.max(1, Math.ceil(dist / 2.2));
      const startW = this.width * (this.lastPoint.scale || nibScale);
      const endW = this.width * nibScale;
      const alpha = App.clamp(0.82 + (1 - speedFactor) * 0.14, 0.74, 0.94);

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const ix = App.lerp(this.lastPoint.x, worldX, t);
        const iy = App.lerp(this.lastPoint.y, worldY, t);
        const iw = App.lerp(startW, endW, t);
        this._stampNib(ix, iy, iw, alpha);
      }

      this.lastPoint = { x: worldX, y: worldY, p: pressure, scale: nibScale };
    }

    endStroke() {
      this.isDrawing = false;
      this.lastPoint = null;
    }

    _stampNib(x, y, nibWidth, alpha) {
      const ctx = this.parchment.inkCtx;
      const rad = (this.angleDeg * Math.PI) / 180;
      const halfLen = nibWidth * 0.5;
      const halfThick = Math.max(1.1, nibWidth * 0.12);

      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.ink.hex;
      ctx.beginPath();
      ctx.ellipse(x, y, halfLen, halfThick, rad, 0, Math.PI * 2);
      ctx.fill();

      // Slight crisp edge core along the nib spine
      ctx.strokeStyle = this.ink.hex;
      ctx.lineWidth = Math.max(1.4, halfThick * 1.15);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - cos * halfLen * 0.85, y - sin * halfLen * 0.85);
      ctx.lineTo(x + cos * halfLen * 0.85, y + sin * halfLen * 0.85);
      ctx.stroke();
      ctx.restore();
    }

    /**
     * Draws the oriented calligraphy nib reticle at the pointer's screen coordinates.
     */
    renderCursorReticle(ctx, screenX, screenY, zoom, inside) {
      if (!inside) return;

      const rad = (this.angleDeg * Math.PI) / 180;
      const screenWidth = this.width * zoom;
      const halfLen = Math.max(4, screenWidth * 0.5);
      const halfThick = Math.max(1.8, screenWidth * 0.12);

      ctx.save();
      ctx.translate(screenX, screenY);

      // Soft brass targeting halo
      ctx.strokeStyle = "rgba(212, 166, 87, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(10, halfLen + 5), 0, Math.PI * 2);
      ctx.stroke();

      // Actual flat nib silhouette angled to match stroke output
      ctx.rotate(rad);
      ctx.fillStyle = this.ink.hex;
      ctx.globalAlpha = this.isDrawing ? 0.4 : 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0, halfLen, halfThick, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = "#f4ebd9";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    }
  }

  App.CalligraphyBrush = CalligraphyBrush;
})(window.CalligraphyApp);
