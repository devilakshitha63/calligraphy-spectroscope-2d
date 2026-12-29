/**
 * Calligraphy Spectroscope 2D — Player Character
 * A top-down 2.5D ancient scholar carrying a small antique brass spectroscope.
 * Features smooth acceleration/friction movement, shortest-angle turning,
 * animated walking stride & swaying sash ribbons, glowing spectroscope beam,
 * and circle-vs-AABB collision detection with smooth wall/desk sliding.
 */
window.StudioPlayer = (function () {
  const { PLAYER, BOUNDS, COLLIDERS, PALETTE } = window.StudioConfig;

  const state = {
    x: PLAYER.startX,
    y: PLAYER.startY,
    vx: 0,
    vy: 0,
    speed: 0,
    radius: PLAYER.radius,
    facing: -Math.PI * 0.5, // initially facing up toward the grand calligraphy desk
    walkPhase: 0,
    idleTime: 0,
    moving: false,
    bumpFlash: 0,           // subtle golden pulse when brushing a studio wall/desk
    scanPulse: 0,           // brightens when carrying spectroscope near glowing symbols
    health: 100,            // survival health (0..100)
    maxHealth: 100,
    dashBattery: 100,       // player dash energy (0..100)
    dashTimer: 0,           // active dash burst timer
    slowTimer: 0,           // >0 slows movement after blotting ink spill contact
    lastStepAt: 0
  };

  function reset() {
    state.x = PLAYER.startX;
    state.y = PLAYER.startY;
    state.vx = 0;
    state.vy = 0;
    state.speed = 0;
    state.facing = -Math.PI * 0.5;
    state.walkPhase = 0;
    state.moving = false;
    state.bumpFlash = 0;
    state.scanPulse = 0;
    state.health = state.maxHealth;
    state.dashBattery = 100;
    state.dashTimer = 0;
    state.slowTimer = 0;
  }

  function triggerDash() {
    if (state.dashBattery < 20 || state.dashTimer > 0) return false;
    state.dashTimer = 0.24;
    state.dashRechargeDelay = 0.35;
    return true;
  }

  /**
   * Shortest signed angle delta in [-PI, PI] for smooth turning.
   */
  function angleDiff(from, to) {
    let d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /**
   * Resolve circle-vs-AABB collisions and return whether a collision occurred.
   */
  function resolveCollider(box) {
    const closestX = Math.max(box.x, Math.min(state.x, box.x + box.w));
    const closestY = Math.max(box.y, Math.min(state.y, box.y + box.h));
    let dx = state.x - closestX;
    let dy = state.y - closestY;
    const distSq = dx * dx + dy * dy;
    const r = state.radius;

    if (distSq >= r * r) return false;

    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const overlap = r - dist;
      const nx = dx / dist;
      const ny = dy / dist;
      state.x += nx * overlap;
      state.y += ny * overlap;

      // Cancel velocity component pointing into the collider for smooth sliding
      const vn = state.vx * nx + state.vy * ny;
      if (vn < 0) {
        state.vx -= vn * nx;
        state.vy -= vn * ny;
      }
    } else {
      // Fallback if center ever lands inside an AABB: push out nearest edge
      const penLeft = Math.abs(state.x - box.x);
      const penRight = Math.abs(box.x + box.w - state.x);
      const penTop = Math.abs(state.y - box.y);
      const penBottom = Math.abs(box.y + box.h - state.y);
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) { state.x = box.x - r; state.vx = Math.min(0, state.vx); }
      else if (minPen === penRight) { state.x = box.x + box.w + r; state.vx = Math.max(0, state.vx); }
      else if (minPen === penTop) { state.y = box.y - r; state.vy = Math.min(0, state.vy); }
      else { state.y = box.y + box.h + r; state.vy = Math.max(0, state.vy); }
    }
    return true;
  }

  function resolveStudioBoundaries() {
    let hit = false;
    const r = state.radius;

    if (state.x - r < BOUNDS.left) {
      state.x = BOUNDS.left + r;
      if (state.vx < 0) state.vx = 0;
      hit = true;
    } else if (state.x + r > BOUNDS.right) {
      state.x = BOUNDS.right - r;
      if (state.vx > 0) state.vx = 0;
      hit = true;
    }

    if (state.y - r < BOUNDS.top) {
      state.y = BOUNDS.top + r;
      if (state.vy < 0) state.vy = 0;
      hit = true;
    } else if (state.y + r > BOUNDS.bottom) {
      state.y = BOUNDS.bottom - r;
      if (state.vy > 0) state.vy = 0;
      hit = true;
    }

    return hit;
  }

  /**
   * Update movement physics, animations, facing direction, and collisions.
   */
  function update(dt, moveVec, nearbyBoost = 0) {
    if (state.slowTimer > 0) state.slowTimer = Math.max(0, state.slowTimer - dt);
    if (state.dashTimer > 0) {
      state.dashTimer = Math.max(0, state.dashTimer - dt);
      // High-speed dash drains dash battery rapidly proportional to movement speed
      const speedRatio = Math.max(0.5, state.speed / (PLAYER.maxSpeed * 2.35));
      state.dashBattery = Math.max(0, state.dashBattery - dt * 95 * speedRatio);
      if (state.dashBattery <= 0) state.dashTimer = 0;
    } else if ((state.dashRechargeDelay || 0) > 0) {
      state.dashRechargeDelay = Math.max(0, state.dashRechargeDelay - dt);
    } else {
      // Gradually recharge dash battery when player stops dashing
      state.dashBattery = Math.min(100, state.dashBattery + dt * 22);
    }

    const baseLimit = state.slowTimer > 0 ? PLAYER.maxSpeed * 0.45 : PLAYER.maxSpeed;
    const speedLimit = state.dashTimer > 0 ? PLAYER.maxSpeed * 2.35 : baseLimit;
    const hasInput = Math.abs(moveVec.x) > 0.01 || Math.abs(moveVec.y) > 0.01;

    if (hasInput) {
      state.vx += moveVec.x * PLAYER.accel * dt;
      state.vy += moveVec.y * PLAYER.accel * dt;
      const spd = Math.hypot(state.vx, state.vy);
      if (spd > speedLimit) {
        state.vx = (state.vx / spd) * speedLimit;
        state.vy = (state.vy / spd) * speedLimit;
      }

      // Smoothly turn toward input direction
      const targetAngle = Math.atan2(moveVec.y, moveVec.x);
      state.facing += angleDiff(state.facing, targetAngle) * Math.min(1, dt * 13);
    } else {
      const spd = Math.hypot(state.vx, state.vy);
      if (spd > 0) {
        const drop = PLAYER.friction * dt;
        const nextSpd = Math.max(0, spd - drop);
        state.vx = (state.vx / spd) * nextSpd;
        state.vy = (state.vy / spd) * nextSpd;
      }
    }

    // Integrate position
    state.x += state.vx * dt;
    state.y += state.vy * dt;

    // Collision detection against furniture & outer studio walls (2 iterations for crisp corners)
    let collided = false;
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < COLLIDERS.length; i++) {
        if (resolveCollider(COLLIDERS[i])) collided = true;
      }
      if (resolveStudioBoundaries()) collided = true;
    }

    if (collided && Math.hypot(state.vx, state.vy) > 10) {
      state.bumpFlash = Math.min(1, state.bumpFlash + dt * 6);
    } else {
      state.bumpFlash = Math.max(0, state.bumpFlash - dt * 3.5);
    }

    state.speed = Math.hypot(state.vx, state.vy);
    state.moving = state.speed > 10;

    if (state.moving) {
      state.walkPhase += dt * (4.5 + (state.speed / PLAYER.maxSpeed) * 6.5);
    } else {
      state.idleTime += dt;
      // Gently settle stride phase toward neutral stance when standing still
      const settle = Math.sin(state.walkPhase);
      if (Math.abs(settle) > 0.02) {
        state.walkPhase -= settle * dt * 5;
      }
    }

    state.scanPulse += (nearbyBoost - state.scanPulse) * Math.min(1, dt * 6);
    return collided;
  }

  /**
   * Draw the scholar character & carried glowing brass spectroscope device.
   */
  function draw(ctx, time, inkAccent = '#e6ae44') {
    const x = state.x;
    const y = state.y;
    const stride = state.moving ? Math.sin(state.walkPhase) : 0;
    const bob = state.moving ? Math.abs(Math.sin(state.walkPhase)) * 2.8 : Math.sin(time * 2.2) * 1.1;

    ctx.save();
    ctx.translate(x, y);

    // 1. Subtle golden optical contact ring (pulses slightly when touching a wall/desk)
    if (state.bumpFlash > 0.05) {
      ctx.strokeStyle = `rgba(255, 212, 118, ${(state.bumpFlash * 0.55).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, state.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Soft grounded character shadow on the parchment floor
    ctx.fillStyle = 'rgba(20, 11, 5, 0.42)';
    ctx.beginPath();
    ctx.ellipse(3, 12, 17 - bob * 0.3, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotate character local body toward facing direction
    ctx.rotate(state.facing);

    // 3. Soft translucent spectroscope optical scanning beam cone projecting forward
    const beamLen = 58 + state.scanPulse * 24 + Math.sin(time * 3.5) * 4;
    const beamGrad = ctx.createRadialGradient(20, 0, 2, 20, 0, beamLen);
    beamGrad.addColorStop(0, `rgba(255, 232, 148, ${(0.34 + state.scanPulse * 0.24).toFixed(3)})`);
    beamGrad.addColorStop(0.55, `rgba(240, 184, 87, ${(0.12 + state.scanPulse * 0.14).toFixed(3)})`);
    beamGrad.addColorStop(1, 'rgba(240, 184, 87, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.arc(22, 0, beamLen, -0.44, 0.44);
    ctx.closePath();
    ctx.fill();

    // 4. Swaying crimson-gold waist sash ribbon tails trailing behind
    const ribbonSway = Math.sin(time * 4.2 + state.walkPhase) * (state.moving ? 5 : 2.2);
    ctx.strokeStyle = PALETTE.crimsonBright;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.quadraticCurveTo(-20, -7 + ribbonSway * 0.5, -26 - (state.moving ? 4 : 0), -4 + ribbonSway);
    ctx.moveTo(-10, 5);
    ctx.quadraticCurveTo(-20, 7 + ribbonSway * 0.5, -25 - (state.moving ? 3 : 0), 5 + ribbonSway);
    ctx.stroke();

    // 5. Animated stepping cloth sandals peeking beneath the robe hem
    const footLeft = stride * 7;
    const footRight = -stride * 7;
    ctx.fillStyle = '#24140b';
    ctx.beginPath();
    ctx.ellipse(footLeft, -7, 6.2, 3.8, 0, 0, Math.PI * 2);
    ctx.ellipse(footRight, 7, 6.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slight body bounce applied to upper robe, arms, head & spectroscope
    ctx.translate(0, -bob * 0.2);

    // 6. Scholar's outer dark-ink & walnut robe cloak
    const cloakGrad = ctx.createRadialGradient(-2, -4, 3, 0, 0, 20);
    cloakGrad.addColorStop(0, '#5a351d');
    cloakGrad.addColorStop(0.65, '#331d10');
    cloakGrad.addColorStop(1, '#1a0f08');
    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 15.5, 16.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner robe collar V-trim in warm parchment & gold
    ctx.strokeStyle = PALETTE.parchmentLight;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, -7);
    ctx.lineTo(10, 0);
    ctx.lineTo(4, 7);
    ctx.stroke();

    // 7. Forward sleeves / hands cradling the brass spectroscope
    const handShift = stride * 1.4;
    ctx.fillStyle = '#3c2313';
    ctx.beginPath();
    ctx.ellipse(10 + handShift * 0.4, -10.5, 7, 4.4, 0.35, 0, Math.PI * 2);
    ctx.ellipse(10 - handShift * 0.4, 10.5, 7, 4.4, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Hands gripping the device
    ctx.fillStyle = '#e7be93';
    ctx.beginPath();
    ctx.arc(16, -6.5, 3.2, 0, Math.PI * 2);
    ctx.arc(16, 6.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 8. Small Carried Antique Brass Spectroscope Device
    ctx.save();
    ctx.translate(19, 0);

    // Main circular brass housing
    ctx.fillStyle = '#21140c';
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-5.5, -7.5, 11, 15, 3);
    } else {
      ctx.rect(-5.5, -7.5, 11, 15);
    }
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Projecting optical lens barrel
    ctx.fillStyle = '#8b5d22';
    ctx.fillRect(4, -3.5, 6.5, 7);
    ctx.fillStyle = '#ffd978';
    ctx.fillRect(9.2, -3.8, 2.2, 7.6);

    // Glowing prism lens core inside spectroscope
    const lensPulse = 0.65 + 0.35 * Math.sin(time * 5.2);
    ctx.fillStyle = inkAccent === '#1b120c' ? '#ffe08a' : inkAccent;
    ctx.shadowColor = 'rgba(255, 214, 112, 0.9)';
    ctx.shadowBlur = 7 + state.scanPulse * 8;
    ctx.beginPath();
    ctx.arc(0, 0, 3.3 + lensPulse * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Tiny brass needle detail across spectroscope dial
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(time * 2.5) * 3.2, Math.sin(time * 2.5) * 3.2);
    ctx.stroke();
    ctx.restore();

    // 9. Scholar's Head, Hair & Golden Hairpin Topknot
    // Subtle shoulder-to-head shadow
    ctx.fillStyle = 'rgba(12, 6, 3, 0.35)';
    ctx.beginPath();
    ctx.arc(0.5, 0.5, 10.2, 0, Math.PI * 2);
    ctx.fill();

    // Warm skin face rim facing forward
    ctx.fillStyle = '#ecc59a';
    ctx.beginPath();
    ctx.arc(1.5, 0, 9.2, -1.1, 1.1);
    ctx.fill();

    // Dark ink hair crown
    ctx.fillStyle = '#1b130e';
    ctx.beginPath();
    ctx.arc(-0.5, 0, 9.6, 0, Math.PI * 2);
    ctx.fill();

    // Silk scholar headband with gold clasp
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-0.5, 0, 7.6, -1.25, 1.25);
    ctx.stroke();

    // Traditional topknot bun & horizontal golden hairpin
    ctx.fillStyle = '#251a13';
    ctx.beginPath();
    ctx.arc(-2.5, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2.5, -7.2);
    ctx.lineTo(-2.5, 7.2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.goldBright;
    ctx.beginPath();
    ctx.arc(-2.5, -7.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function getInteractPoint() {
    return {
      x: state.x + Math.cos(state.facing) * 32,
      y: state.y + Math.sin(state.facing) * 32
    };
  }

  return {
    state,
    reset,
    triggerDash,
    update,
    draw,
    getInteractPoint
  };
})();
