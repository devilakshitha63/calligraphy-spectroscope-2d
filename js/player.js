window.CalligraphyApp = window.CalligraphyApp || {};

(function (App) {
  "use strict";

  /**
   * Top-down animated calligraphy scholar carrying a small brass handheld
   * spectroscope device. Handles WASD / Arrow movement with smooth inertia,
   * directional turn interpolation, walking animation, and sliding collision
   * detection against the studio room boundaries and solid desk props.
   */
  class Player {
    constructor(parchment) {
      this.parchment = parchment;
      this.cfg = App.CONFIG.player;

      this.x = this.cfg.startX;
      this.y = this.cfg.startY;
      this.vx = 0;
      this.vy = 0;
      this.radius = this.cfg.radius;

      // Facing right-up slightly toward the starter calligraphy study on load
      this.facing = -0.35;
      this.speed = 0;
      this.walkCycle = 0;
      this.breathPhase = 0;

      // Subtle collision feedback ripple rendered at the point of wall/prop contact
      this.bump = {
        timer: 0,
        x: 0,
        y: 0,
      };
    }

    /**
     * World coordinates of the glowing prism tip of the handheld spectroscope.
     */
    getLensPosition() {
      const dist = this.cfg.lensOffset;
      return {
        x: this.x + Math.cos(this.facing) * dist,
        y: this.y + Math.sin(this.facing) * dist,
      };
    }

    reset() {
      this.x = this.cfg.startX;
      this.y = this.cfg.startY;
      this.vx = 0;
      this.vy = 0;
      this.speed = 0;
      this.facing = -0.35;
      this.bump.timer = 0;
    }

    /**
     * Updates movement, animation timers, and resolves collisions.
     * Returns true if the player is actively receiving movement input.
     */
    update(dt, moveX, moveY) {
      this.breathPhase += dt * 2.4;
      if (this.bump.timer > 0) {
        this.bump.timer = Math.max(0, this.bump.timer - dt);
      }

      const hasInput = moveX !== 0 || moveY !== 0;

      if (hasInput) {
        const len = Math.hypot(moveX, moveY);
        const nx = moveX / len;
        const ny = moveY / len;

        this.vx += nx * this.cfg.accel * dt;
        this.vy += ny * this.cfg.accel * dt;

        // Smooth shortest-angle rotation toward intended movement direction
        const targetAngle = Math.atan2(ny, nx);
        const delta = this._wrapAngle(targetAngle - this.facing);
        this.facing += delta * (1 - Math.exp(-this.cfg.turnSpeed * dt));
      } else {
        // Exponential friction damping for crisp, weighty stops
        const damp = Math.exp(-this.cfg.friction * dt);
        this.vx *= damp;
        this.vy *= damp;
        if (Math.hypot(this.vx, this.vy) < 4) {
          this.vx = 0;
          this.vy = 0;
        }
      }

      // Clamp maximum travel speed
      const curSpeed = Math.hypot(this.vx, this.vy);
      if (curSpeed > this.cfg.maxSpeed) {
        const s = this.cfg.maxSpeed / curSpeed;
        this.vx *= s;
        this.vy *= s;
      }

      // Apply movement and resolve collisions cleanly (with sliding along walls/props)
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      this._resolveStudioCollisions();

      // Advance walk animation proportionally to real speed
      this.speed = Math.hypot(this.vx, this.vy);
      if (this.speed > 10) {
        this.walkCycle += (this.speed / this.cfg.maxSpeed) * dt * 11.5;
      }

      return hasInput;
    }

    _resolveStudioCollisions() {
      const b = this.parchment.studioBounds;
      const r = this.radius;

      // 1. Outer carved studio walls (hard boundary clamp + velocity cancellation)
      if (this.x - r < b.minX) {
        this.x = b.minX + r;
        if (this.vx < -40) this._triggerBump(b.minX, this.y);
        this.vx = Math.max(0, this.vx);
      } else if (this.x + r > b.maxX) {
        this.x = b.maxX - r;
        if (this.vx > 40) this._triggerBump(b.maxX, this.y);
        this.vx = Math.min(0, this.vx);
      }

      if (this.y - r < b.minY) {
        this.y = b.minY + r;
        if (this.vy < -40) this._triggerBump(this.x, b.minY);
        this.vy = Math.max(0, this.vy);
      } else if (this.y + r > b.maxY) {
        this.y = b.maxY - r;
        if (this.vy > 40) this._triggerBump(this.x, b.maxY);
        this.vy = Math.min(0, this.vy);
      }

      // 2. Solid studio desk props (ink bottles, lanterns, inkstone, brush rack, rolled scrolls)
      for (const col of this.parchment.colliders) {
        if (col.type === "circle") {
          this._resolveCircle(col.x, col.y, col.r);
        } else if (col.type === "rect") {
          this._resolveRect(col.x, col.y, col.w, col.h);
        }
      }
    }

    _resolveCircle(cx, cy, cr) {
      const dx = this.x - cx;
      const dy = this.y - cy;
      const dist = Math.hypot(dx, dy);
      const minDist = this.radius + cr;

      if (dist >= minDist) return;

      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      const overlap = minDist - dist;

      this.x += nx * overlap;
      this.y += ny * overlap;

      const vn = this.vx * nx + this.vy * ny;
      if (vn < 0) {
        if (vn < -45) this._triggerBump(cx + nx * cr, cy + ny * cr);
        this.vx -= vn * nx;
        this.vy -= vn * ny;
      }
    }

    _resolveRect(rx, ry, rw, rh) {
      const closestX = App.clamp(this.x, rx, rx + rw);
      const closestY = App.clamp(this.y, ry, ry + rh);
      const dx = this.x - closestX;
      const dy = this.y - closestY;
      const distSq = dx * dx + dy * dy;
      const r = this.radius;

      if (distSq >= r * r) return;

      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = r - dist;
        this.x += nx * overlap;
        this.y += ny * overlap;

        const vn = this.vx * nx + this.vy * ny;
        if (vn < 0) {
          if (vn < -45) this._triggerBump(closestX, closestY);
          this.vx -= vn * nx;
          this.vy -= vn * ny;
        }
      } else {
        // Fallback if player center ever lands inside AABB: push to nearest edge
        const left = this.x - rx;
        const right = rx + rw - this.x;
        const top = this.y - ry;
        const bottom = ry + rh - this.y;
        const minSide = Math.min(left, right, top, bottom);
        if (minSide === left) this.x = rx - r;
        else if (minSide === right) this.x = rx + rw + r;
        else if (minSide === top) this.y = ry - r;
        else this.y = ry + rh + r;
      }
    }

    _triggerBump(cx, cy) {
      if (this.bump.timer <= 0.12) {
        this.bump.timer = 0.28;
        this.bump.x = cx;
        this.bump.y = cy;
      }
    }

    _wrapAngle(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    }

    /**
     * Renders the scholar character, animated stepping feet, swaying cloak,
     * brass handheld spectroscope, scanning optical cone, and collision ripple.
     */
    render(ctx, time, spectroscope) {
      // Optional golden ripple when brushing against a studio wall or prop
      if (this.bump.timer > 0) {
        const t = 1 - this.bump.timer / 0.28;
        const rippleR = 8 + t * 26;
        ctx.save();
        ctx.strokeStyle = `rgba(244, 200, 102, ${(1 - t) * 0.72})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.bump.x, this.bump.y, rippleR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const moveFactor = App.clamp(this.speed / this.cfg.maxSpeed, 0, 1);
      const stepSin = Math.sin(this.walkCycle) * moveFactor;
      const bodyBob = Math.sin(this.walkCycle * 2) * 1.6 * moveFactor;
      const breath = 1 + Math.sin(this.breathPhase) * 0.025;
      const cloakSway = Math.sin(this.walkCycle - 0.6) * 4.5 * moveFactor;

      const beamTint =
        spectroscope && spectroscope.dominantNm
          ? spectroscope.dominantInk.rgb
          : [244, 204, 112];

      ctx.save();
      ctx.translate(this.x, this.y);

      // 1. Soft grounded contact shadow beneath the scholar
      ctx.save();
      ctx.translate(2, 6);
      ctx.fillStyle = "rgba(12, 6, 3, 0.44)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.rotate(this.facing);

      // 2. Soft translucent optical scanning cone emitted from the handheld spectroscope
      this._renderOpticalCone(ctx, time, beamTint);

      // 3. Animated stepping boots peeking under the scholar robe
      ctx.fillStyle = "#1c120d";
      ctx.beginPath();
      ctx.ellipse(stepSin * 9, -10, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-stepSin * 9, 10, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(breath, breath);
      ctx.translate(bodyBob, 0);

      // 4. Flowing rear cloak tail swaying gently during movement
      ctx.fillStyle = "#2f1b12";
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.quadraticCurveTo(-24, -14 + cloakSway * 0.5, -28, cloakSway);
      ctx.quadraticCurveTo(-24, 14 + cloakSway * 0.5, -6, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(218, 174, 92, 0.42)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 5. Scholar torso robes (warm dark umber with crimson & gold trim)
      const robeGrad = ctx.createRadialGradient(2, -4, 4, 0, 0, 24);
      robeGrad.addColorStop(0, "#5c3621");
      robeGrad.addColorStop(0.65, "#3a2114");
      robeGrad.addColorStop(1, "#22120a");
      ctx.fillStyle = robeGrad;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 19, 21, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crimson-and-gold ceremonial sash across shoulders
      ctx.strokeStyle = "#9c3226";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-1, 0, 14, -Math.PI * 0.72, Math.PI * 0.72);
      ctx.stroke();
      ctx.strokeStyle = "rgba(236, 194, 104, 0.68)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 6. Extended sleeved arms holding the small brass spectroscope forward
      const drawArm = (side) => {
        const swing = stepSin * 1.4 * side;
        ctx.fillStyle = "#4d2c19";
        ctx.beginPath();
        ctx.moveTo(4, side * 14);
        ctx.quadraticCurveTo(18, side * 16 + swing, 26, side * 6.5);
        ctx.lineTo(24, side * 1.5);
        ctx.quadraticCurveTo(14, side * 6 + swing, 4, side * 7);
        ctx.closePath();
        ctx.fill();

        // Gold cuff trim
        ctx.strokeStyle = "#e0b45a";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(23, side * 2);
        ctx.lineTo(25, side * 7);
        ctx.stroke();

        // Hands gripping the spectroscope body
        ctx.fillStyle = "#e5c29c";
        ctx.beginPath();
        ctx.arc(27, side * 4.5, 3.6, 0, Math.PI * 2);
        ctx.fill();
      };
      drawArm(-1);
      drawArm(1);

      // 7. Miniature handheld brass & prism spectroscope device
      this._renderHandheldSpectroscope(ctx, time, beamTint);

      // 8. Traditional rounded dark-silk / woven scholar hat with golden finial
      const hatGrad = ctx.createRadialGradient(-2, -3, 2, 0, 0, 16);
      hatGrad.addColorStop(0, "#7e5732");
      hatGrad.addColorStop(0.55, "#462b18");
      hatGrad.addColorStop(1, "#1e1109");
      ctx.fillStyle = hatGrad;
      ctx.beginPath();
      ctx.arc(-1, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      // Golden woven hat band ring & tiny front directional chevron marker
      ctx.strokeStyle = "#e2b65a";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-1, 0, 10.5, 0, Math.PI * 2);
      ctx.stroke();

      // Central brass hairpin finial knob
      ctx.fillStyle = "#f2d282";
      ctx.beginPath();
      ctx.arc(-1, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore(); // end breath/bob
      ctx.restore(); // end world transform
    }

    _renderHandheldSpectroscope(ctx, time, beamTint) {
      const pulse = 0.72 + 0.28 * Math.sin(time * 5.2);

      // Eyepiece near scholar's hands
      ctx.fillStyle = "#6e4b1e";
      ctx.fillRect(19, -3.5, 6, 7);

      // Polished brass cylindrical tube
      const brass = ctx.createLinearGradient(25, -5.5, 25, 5.5);
      brass.addColorStop(0, "#f5da92");
      brass.addColorStop(0.45, "#c28e3c");
      brass.addColorStop(1, "#5c3d14");
      ctx.fillStyle = brass;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(24, -4.8, 16, 9.6, 2.5) : ctx.rect(24, -4.8, 16, 9.6);
      ctx.fill();

      ctx.strokeStyle = "#2b1a09";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Flared prism housing bell
      ctx.fillStyle = "#d9a94e";
      ctx.beginPath();
      ctx.moveTo(39, -5.2);
      ctx.lineTo(44, -7.2);
      ctx.lineTo(44, 7.2);
      ctx.lineTo(39, 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing crystal aperture lens facing forward
      ctx.save();
      ctx.shadowColor = `rgba(${beamTint[0]}, ${beamTint[1]}, ${beamTint[2]}, 0.9)`;
      ctx.shadowBlur = 10 * pulse;
      ctx.fillStyle = `rgba(255, 244, 204, ${0.82 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(44.5, 0, 2.4, 5.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderOpticalCone(ctx, time, beamTint) {
      const len = 115 + Math.sin(time * 3.5) * 6;
      const spread = 34;

      const cone = ctx.createLinearGradient(44, 0, 44 + len, 0);
      cone.addColorStop(0, `rgba(${beamTint[0]}, ${beamTint[1]}, ${beamTint[2]}, 0.34)`);
      cone.addColorStop(0.45, `rgba(244, 204, 112, 0.14)`);
      cone.addColorStop(1, "rgba(244, 204, 112, 0)");

      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(44, -5);
      ctx.lineTo(44 + len, -spread);
      ctx.lineTo(44 + len, spread);
      ctx.lineTo(44, 5);
      ctx.closePath();
      ctx.fill();

      // Fine central prism sightline
      ctx.strokeStyle = `rgba(255, 232, 168, 0.28)`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(44, 0);
      ctx.lineTo(44 + len * 0.85, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  App.Player = Player;
})(window.CalligraphyApp);
