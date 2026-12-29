/**
 * Calligraphy Spectroscope 2D — Unified Keyboard & Mouse Input Manager
 * Maps pointer coordinates cleanly into logical 1280x720 world coordinates
 * and tracks held keys + edge-triggered key presses for the game loop.
 */
window.StudioInput = (function () {
  const { WORLD } = window.StudioConfig;

  const state = {
    keysDown: new Set(),
    keysPressed: new Set(),
    mouse: {
      x: WORLD.centerX,
      y: WORLD.centerY,
      prevX: WORLD.centerX,
      prevY: WORLD.centerY,
      down: false,
      justPressed: false,
      justReleased: false,
      inside: false,
      wheelDelta: 0
    }
  };

  let targetCanvas = null;

  function toWorldCoords(clientX, clientY) {
    if (!targetCanvas) return { x: WORLD.centerX, y: WORLD.centerY };
    const rect = targetCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: WORLD.centerX, y: WORLD.centerY };
    const x = ((clientX - rect.left) / rect.width) * WORLD.width;
    const y = ((clientY - rect.top) / rect.height) * WORLD.height;
    return {
      x: Math.max(0, Math.min(WORLD.width, x)),
      y: Math.max(0, Math.min(WORLD.height, y))
    };
  }

  function onKeyDown(e) {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    if (
      code === 'ArrowUp' || code === 'ArrowDown' ||
      code === 'ArrowLeft' || code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (!state.keysDown.has(code)) {
      state.keysPressed.add(code);
    }
    state.keysDown.add(code);
  }

  function onKeyUp(e) {
    state.keysDown.delete(e.code);
  }

  function onBlur() {
    state.keysDown.clear();
    state.mouse.down = false;
  }

  function onPointerMove(e) {
    const pt = toWorldCoords(e.clientX, e.clientY);
    state.mouse.prevX = state.mouse.x;
    state.mouse.prevY = state.mouse.y;
    state.mouse.x = pt.x;
    state.mouse.y = pt.y;
    state.mouse.inside = true;
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = toWorldCoords(e.clientX, e.clientY);
    state.mouse.prevX = pt.x;
    state.mouse.prevY = pt.y;
    state.mouse.x = pt.x;
    state.mouse.y = pt.y;
    state.mouse.inside = true;
    state.mouse.down = true;
    state.mouse.justPressed = true;
    try {
      targetCanvas.setPointerCapture(e.pointerId);
    } catch (_) {}
  }

  function onPointerUp(e) {
    if (!state.mouse.down) return;
    state.mouse.down = false;
    state.mouse.justReleased = true;
    try {
      targetCanvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  }

  function onPointerLeave() {
    state.mouse.inside = false;
  }

  function onWheel(e) {
    state.mouse.wheelDelta += Math.sign(e.deltaY);
  }

  function attach(canvas) {
    targetCanvas = canvas;
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('wheel', onWheel, { passive: true });
  }

  function isDown(code) {
    return state.keysDown.has(code);
  }

  function wasPressed(code) {
    return state.keysPressed.has(code);
  }

  function getMoveVector() {
    let dx = 0;
    let dy = 0;
    if (isDown('KeyA') || isDown('ArrowLeft')) dx -= 1;
    if (isDown('KeyD') || isDown('ArrowRight')) dx += 1;
    if (isDown('KeyW') || isDown('ArrowUp')) dy -= 1;
    if (isDown('KeyS') || isDown('ArrowDown')) dy += 1;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    return { x: dx, y: dy };
  }

  function endFrame() {
    state.keysPressed.clear();
    state.mouse.justPressed = false;
    state.mouse.justReleased = false;
    state.mouse.wheelDelta = 0;
    state.mouse.prevX = state.mouse.x;
    state.mouse.prevY = state.mouse.y;
  }

  return {
    attach,
    state,
    mouse: state.mouse,
    isDown,
    wasPressed,
    getMoveVector,
    endFrame
  };
})();
