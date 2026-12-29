window.CalligraphyApp = window.CalligraphyApp || {};

(function (App) {
  "use strict";

  /**
   * Manages keyboard, mouse/pointer, and wheel input with clean world-coordinate
   * tracking and one-shot action callbacks.
   */
  class InputManager {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.callbacks = callbacks || {};

      this.keys = new Set();
      this.pointer = {
        screenX: 0,
        screenY: 0,
        worldX: 0,
        worldY: 0,
        prevWorldX: 0,
        prevWorldY: 0,
        inside: false,
        leftDown: false,
        panDown: false,
        pressure: 0.6,
        pointerType: "mouse",
        lastPanScreenX: 0,
        lastPanScreenY: 0,
      };

      this._boundKeyDown = this._onKeyDown.bind(this);
      this._boundKeyUp = this._onKeyUp.bind(this);
      this._boundBlur = this._onBlur.bind(this);
      this._boundPointerDown = this._onPointerDown.bind(this);
      this._boundPointerMove = this._onPointerMove.bind(this);
      this._boundPointerUp = this._onPointerUp.bind(this);
      this._boundPointerLeave = this._onPointerLeave.bind(this);
      this._boundWheel = this._onWheel.bind(this);
      this._boundContextMenu = (e) => e.preventDefault();

      this.attach();
    }

    attach() {
      window.addEventListener("keydown", this._boundKeyDown);
      window.addEventListener("keyup", this._boundKeyUp);
      window.addEventListener("blur", this._boundBlur);

      this.canvas.addEventListener("pointerdown", this._boundPointerDown);
      window.addEventListener("pointermove", this._boundPointerMove);
      window.addEventListener("pointerup", this._boundPointerUp);
      this.canvas.addEventListener("pointerleave", this._boundPointerLeave);
      this.canvas.addEventListener("wheel", this._boundWheel, { passive: false });
      this.canvas.addEventListener("contextmenu", this._boundContextMenu);
    }

    destroy() {
      window.removeEventListener("keydown", this._boundKeyDown);
      window.removeEventListener("keyup", this._boundKeyUp);
      window.removeEventListener("blur", this._boundBlur);

      this.canvas.removeEventListener("pointerdown", this._boundPointerDown);
      window.removeEventListener("pointermove", this._boundPointerMove);
      window.removeEventListener("pointerup", this._boundPointerUp);
      this.canvas.removeEventListener("pointerleave", this._boundPointerLeave);
      this.canvas.removeEventListener("wheel", this._boundWheel);
      this.canvas.removeEventListener("contextmenu", this._boundContextMenu);
    }

    isDown(code) {
      return this.keys.has(code);
    }

    _onBlur() {
      this.keys.clear();
      if (this.pointer.leftDown) {
        this.pointer.leftDown = false;
        this.callbacks.onStrokeEnd && this.callbacks.onStrokeEnd();
      }
      this.pointer.panDown = false;
    }

    _onKeyDown(e) {
      // Ignore hotkeys while typing inside form controls (except ranges/buttons)
      const tag = e.target && e.target.tagName;
      if (tag === "INPUT" && e.target.type !== "range") return;

      const code = e.code;
      const isModifierCombo = e.ctrlKey || e.metaKey;

      if (
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "Space"
      ) {
        e.preventDefault();
      }

      if (isModifierCombo && code === "KeyZ") {
        e.preventDefault();
        this.callbacks.onUndo && this.callbacks.onUndo();
        return;
      }

      const wasDown = this.keys.has(code);
      this.keys.add(code);
      if (wasDown) return;

      if (code === "Space") {
        this.callbacks.onToggleSweep && this.callbacks.onToggleSweep();
      } else if (code === "KeyG") {
        this.callbacks.onToggleGuides && this.callbacks.onToggleGuides();
      } else if (code === "KeyR") {
        this.callbacks.onResetView && this.callbacks.onResetView();
      } else if (code === "KeyC") {
        this.callbacks.onClear && this.callbacks.onClear();
      } else if (code === "KeyZ") {
        this.callbacks.onUndo && this.callbacks.onUndo();
      } else if (code === "KeyH") {
        this.callbacks.onToggleHelp && this.callbacks.onToggleHelp();
      } else if (code === "BracketLeft") {
        this.callbacks.onAdjustWidth && this.callbacks.onAdjustWidth(-2);
      } else if (code === "BracketRight") {
        this.callbacks.onAdjustWidth && this.callbacks.onAdjustWidth(2);
      } else if (code.startsWith("Digit")) {
        const idx = parseInt(code.slice(5), 10) - 1;
        if (idx >= 0 && idx < App.CONFIG.inks.length) {
          this.callbacks.onSelectInk && this.callbacks.onSelectInk(idx);
        }
      }
    }

    _onKeyUp(e) {
      this.keys.delete(e.code);
    }

    _updateScreenCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.screenX = e.clientX - rect.left;
      this.pointer.screenY = e.clientY - rect.top;
      this.pointer.inside =
        this.pointer.screenX >= 0 &&
        this.pointer.screenY >= 0 &&
        this.pointer.screenX <= rect.width &&
        this.pointer.screenY <= rect.height;
    }

    _onPointerDown(e) {
      this._updateScreenCoords(e);
      this.pointer.pointerType = e.pointerType || "mouse";
      this.pointer.pressure =
        e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.65;

      // Capture pointer on canvas for smooth dragging even outside viewport
      if (this.canvas.setPointerCapture) {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch (_) {
          // Ignore if synthetic event cannot capture pointer
        }
      }

      // Middle click, right click, or Alt+Left click pans the scroll
      if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
        e.preventDefault();
        this.pointer.panDown = true;
        this.pointer.lastPanScreenX = this.pointer.screenX;
        this.pointer.lastPanScreenY = this.pointer.screenY;
        return;
      }

      if (e.button === 0) {
        this.pointer.leftDown = true;
        this.callbacks.onStrokeStart &&
          this.callbacks.onStrokeStart(
            this.pointer.screenX,
            this.pointer.screenY,
            this.pointer.pressure,
            this.pointer.pointerType
          );
      }
    }

    _onPointerMove(e) {
      this._updateScreenCoords(e);
      this.pointer.pointerType = e.pointerType || "mouse";
      this.pointer.pressure =
        e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.65;

      if (this.pointer.panDown) {
        const dx = this.pointer.screenX - this.pointer.lastPanScreenX;
        const dy = this.pointer.screenY - this.pointer.lastPanScreenY;
        this.pointer.lastPanScreenX = this.pointer.screenX;
        this.pointer.lastPanScreenY = this.pointer.screenY;
        this.callbacks.onPanScreen && this.callbacks.onPanScreen(dx, dy);
        return;
      }

      if (this.pointer.leftDown) {
        this.callbacks.onStrokeMove &&
          this.callbacks.onStrokeMove(
            this.pointer.screenX,
            this.pointer.screenY,
            this.pointer.pressure,
            this.pointer.pointerType
          );
      }
    }

    _onPointerUp(e) {
      if (e.button === 1 || e.button === 2 || this.pointer.panDown) {
        this.pointer.panDown = false;
      }
      if (this.pointer.leftDown && (e.button === 0 || !e.buttons)) {
        this.pointer.leftDown = false;
        this.callbacks.onStrokeEnd && this.callbacks.onStrokeEnd();
      }
    }

    _onPointerLeave() {
      this.pointer.inside = false;
    }

    _onWheel(e) {
      e.preventDefault();
      this._updateScreenCoords(e);

      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        const zoomFactor = e.deltaY < 0 ? 1 + App.CONFIG.camera.zoomStep : 1 / (1 + App.CONFIG.camera.zoomStep);
        this.callbacks.onZoomAt &&
          this.callbacks.onZoomAt(
            this.pointer.screenX,
            this.pointer.screenY,
            zoomFactor
          );
      } else {
        // Horizontal trackpad/wheel delta scrolls along the parchment scroll
        const panX = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? -e.deltaX : -e.deltaY;
        this.callbacks.onPanScreen && this.callbacks.onPanScreen(panX * 0.85, 0);
      }
    }
  }

  App.InputManager = InputManager;
})(window.CalligraphyApp);
