/**
 * Calligraphy Spectroscope 2D — Ancient Scroll Parchment Studio Renderer
 * Draws a rich procedural 2D calligraphy studio with parchment floors, carved
 * wooden desks, ink bottles, hanging & rolled scrolls, glowing calligraphic
 * symbols, ornate decorative brushes, and warm golden lantern atmosphere.
 */
window.StudioRenderer = (function () {
  const { WORLD, PALETTE, INKS, SCROLL_PAD, SYMBOLS, PROPS, BOUNDS, COLLIDERS, STATIONS } = window.StudioConfig;

  let staticCanvas = null;
  let staticCtx = null;

  // Deterministic PRNG for organic wood grain, parchment fibers & blotches
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  /**
   * Build the offscreen static environment once for crisp, silky 60fps playback.
   */
  function buildStaticScene() {
    staticCanvas = document.createElement('canvas');
    staticCanvas.width = WORLD.width;
    staticCanvas.height = WORLD.height;
    staticCtx = staticCanvas.getContext('2d');

    const ctx = staticCtx;
    const rng = mulberry32(20261229);

    drawParchmentFloor(ctx, rng);
    drawBackWall(ctx, rng);
    drawFloorRunnerAndMedallion(ctx, rng);
    drawWallHangingScroll(ctx, 112, 46, 120, 174, 'left');
    drawWallHangingScroll(ctx, 1048, 46, 120, 174, 'right');
    drawBrushRack(ctx, 518, 96, 244, 102);

    // Side wooden study desks (pulled outward for smooth 360-degree walkable corridors)
    drawSideDesk(ctx, 36, 430, 118, 108, 'west', rng);
    drawSideDesk(ctx, 1126, 430, 118, 108, 'east', rng);

    // Rolled scrolls resting on the parchment floor corners
    drawRolledScroll(ctx, 146, 636, 108, 22, -0.14);
    drawRolledScroll(ctx, 1134, 638, 112, 22, 0.16);
    drawRolledScroll(ctx, 290, 194, 78, 17, 0.08);
    drawRolledScroll(ctx, 922, 198, 78, 17, -0.09);

    // Grand central master calligraphy wooden desk
    drawMainWoodenDesk(ctx, 206, 212, 868, 336, rng);

    // Slate inkstone & resting dark ink saucer on left side of desk
    drawInkstone(ctx, 296, 444, 92, 54);

    // Ornate ink bottles arranged around the master scroll
    drawInkBottle(ctx, 300, 334, 22, 34, INKS[0], '墨');
    drawInkBottle(ctx, 262, 400, 20, 31, INKS[1], '茶');
    drawInkBottle(ctx, 970, 332, 22, 34, INKS[2], '金');
    drawInkBottle(ctx, 1008, 400, 20, 31, INKS[3], '朱');

    // Central unrolled drawable parchment scroll
    drawCentralScroll(ctx, SCROLL_PAD.x, SCROLL_PAD.y, SCROLL_PAD.w, SCROLL_PAD.h, rng);

    // Decorative resting brushes on ceramic rests
    drawRestingBrush(ctx, 430, 524, 168, -0.025, '#2b1a10', '#e6ae44', '#16100c');
    drawRestingBrush(ctx, 682, 525, 176, 0.022, '#5a3217', '#d8a64c', '#c94a38');

    // Four wall & desk brass oil lanterns
    drawLanternBase(ctx, 338, 108);
    drawLanternBase(ctx, 942, 108);
    drawLanternBase(ctx, 64, 456);
    drawLanternBase(ctx, 1216, 456);

    // Giant vertical scroll walls framing the left & right wings of the final studio
    [
      { x: 18, y: 166, w: 28, h: 492 },
      { x: WORLD.width - 46, y: 166, w: 28, h: 492 }
    ].forEach((sw) => {
      ctx.save();
      ctx.fillStyle = '#4e2918';
      roundRect(ctx, sw.x, sw.y, sw.w, sw.h, 4);
      ctx.fill();
      ctx.fillStyle = '#ead09e';
      ctx.fillRect(sw.x + 5, sw.y + 18, sw.w - 10, sw.h - 36);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.6;
      roundRect(ctx, sw.x, sw.y, sw.w, sw.h, 4);
      ctx.stroke();
      // Top & bottom giant wooden scroll rollers
      ctx.fillStyle = '#2a160b';
      roundRect(ctx, sw.x - 4, sw.y - 6, sw.w + 8, 12, 4);
      ctx.fill();
      roundRect(ctx, sw.x - 4, sw.y + sw.h - 6, sw.w + 8, 12, 4);
      ctx.fill();
      ctx.restore();
    });

    // Decorative brass corner clasps around the entire room frame
    drawRoomFrame(ctx);

    // Narrow pathway walnut-and-parchment partition screens
    COLLIDERS.filter((c) => c.id.startsWith('screen_')).forEach((scr) => {
      ctx.save();
      ctx.fillStyle = 'rgba(18, 10, 5, 0.45)';
      roundRect(ctx, scr.x + 5, scr.y + 6, scr.w, scr.h, 4);
      ctx.fill();
      ctx.fillStyle = '#3d2413';
      roundRect(ctx, scr.x, scr.y, scr.w, scr.h, 4);
      ctx.fill();
      ctx.fillStyle = '#ecd5a4';
      ctx.fillRect(scr.x + 4, scr.y + 8, scr.w - 8, scr.h - 16);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.4;
      roundRect(ctx, scr.x, scr.y, scr.w, scr.h, 4);
      ctx.stroke();
      ctx.restore();
    });

    // Multiple brass spectroscope stations across the expanded studio
    STATIONS.forEach((st) => {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 8, 4, 0.45)';
      ctx.beginPath();
      ctx.arc(st.x + 3, st.y + 4, st.r + 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2b180c';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.arc(st.x, st.y, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '600 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 228, 152, 0.8)';
      ctx.fillText(st.label.split(' ')[0].toUpperCase(), st.x, st.y + st.r + 12);
      ctx.restore();
    });
  }

  function drawParchmentFloor(ctx, rng) {
    // Base warm parchment floor gradient
    const bg = ctx.createRadialGradient(
      WORLD.centerX, WORLD.centerY + 40, 80,
      WORLD.centerX, WORLD.centerY, 820
    );
    bg.addColorStop(0, '#ebd4a6');
    bg.addColorStop(0.55, '#d4b179');
    bg.addColorStop(1, '#8c6438');
    ctx.fillStyle = bg;
    ctx.fillRect(0, WORLD.wallHeight - 8, WORLD.width, WORLD.height - WORLD.wallHeight + 8);

    // Laid parchment sheet tiles with subtle tonal variation & deckled borders
    const tileW = 160;
    const tileH = 114;
    for (let row = 0; row < 6; row++) {
      const y = WORLD.wallHeight + row * tileH;
      const xOffset = (row % 2) * (tileW * 0.5);
      for (let col = -1; col < 10; col++) {
        const x = col * tileW + xOffset;
        const tone = (rng() - 0.5) * 14;
        const r = Math.round(218 + tone);
        const g = Math.round(186 + tone * 0.9);
        const b = Math.round(132 + tone * 0.72);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);

        // Soft worn edge shadow inside each parchment tile
        ctx.strokeStyle = 'rgba(72, 44, 20, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 2.5, y + 2.5, tileW - 5, tileH - 5);

        // Delicate gold corner filigree dot on alternating parchment flagstones
        ctx.fillStyle = 'rgba(186, 132, 48, 0.25)';
        ctx.fillRect(x + 8, y + 8, 4, 4);
        ctx.fillRect(x + tileW - 12, y + tileH - 12, 4, 4);
      }
    }

    // Organic parchment fiber strokes & subtle aged ink speckles
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 650; i++) {
      const fx = rng() * WORLD.width;
      const fy = WORLD.wallHeight + rng() * (WORLD.height - WORLD.wallHeight);
      const len = 8 + rng() * 24;
      const ang = (rng() - 0.5) * 0.45;
      ctx.strokeStyle = rng() > 0.35
        ? `rgba(112, 74, 34, ${(0.04 + rng() * 0.055).toFixed(3)})`
        : `rgba(255, 240, 200, ${(0.05 + rng() * 0.06).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Aged tea/ink watermarks on floor edges
    for (let i = 0; i < 14; i++) {
      const sx = rng() * WORLD.width;
      const sy = WORLD.wallHeight + 30 + rng() * (WORLD.height - WORLD.wallHeight - 60);
      const sr = 24 + rng() * 58;
      const stain = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
      stain.addColorStop(0, 'rgba(92, 54, 24, 0.08)');
      stain.addColorStop(1, 'rgba(92, 54, 24, 0)');
      ctx.fillStyle = stain;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBackWall(ctx, rng) {
    // Rich dark walnut timber & warm amber wall plaster
    const wallGrad = ctx.createLinearGradient(0, 0, 0, WORLD.wallHeight);
    wallGrad.addColorStop(0, '#23140b');
    wallGrad.addColorStop(0.7, '#3a2214');
    wallGrad.addColorStop(1, '#2a180d');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.wallHeight);

    // Subtle recessed wooden wainscoting bays
    for (let i = 0; i < 8; i++) {
      const px = i * 160 + 10;
      ctx.fillStyle = 'rgba(20, 11, 6, 0.28)';
      roundRect(ctx, px, 18, 140, 114, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(206, 152, 68, 0.22)';
      ctx.lineWidth = 1.2;
      roundRect(ctx, px + 6, 24, 128, 102, 2);
      ctx.stroke();

      // Wood grain lines inside wall panel
      ctx.strokeStyle = 'rgba(130, 82, 42, 0.12)';
      ctx.lineWidth = 0.8;
      for (let g = 0; g < 6; g++) {
        const gy = 30 + g * 16 + rng() * 5;
        ctx.beginPath();
        ctx.moveTo(px + 8, gy);
        ctx.bezierCurveTo(px + 48, gy + (rng() - 0.5) * 4, px + 92, gy + (rng() - 0.5) * 4, px + 132, gy);
        ctx.stroke();
      }
    }

    // Center alcove parchment backdrop behind the brush rack
    const alcoveGrad = ctx.createLinearGradient(440, 14, 440, 148);
    alcoveGrad.addColorStop(0, '#4f3018');
    alcoveGrad.addColorStop(0.5, '#6a4221');
    alcoveGrad.addColorStop(1, '#3d2412');
    ctx.fillStyle = alcoveGrad;
    roundRect(ctx, 448, 16, 384, 128, 6);
    ctx.fill();
    ctx.strokeStyle = '#c88c34';
    ctx.lineWidth = 2;
    roundRect(ctx, 448, 16, 384, 128, 6);
    ctx.stroke();

    // Decorative wall baseboard & drop shadow onto parchment floor
    ctx.fillStyle = '#24140b';
    ctx.fillRect(0, WORLD.wallHeight - 12, WORLD.width, 14);
    ctx.fillStyle = '#b98233';
    ctx.fillRect(0, WORLD.wallHeight - 14, WORLD.width, 2.5);

    const floorShadow = ctx.createLinearGradient(0, WORLD.wallHeight, 0, WORLD.wallHeight + 34);
    floorShadow.addColorStop(0, 'rgba(18, 10, 5, 0.55)');
    floorShadow.addColorStop(1, 'rgba(18, 10, 5, 0)');
    ctx.fillStyle = floorShadow;
    ctx.fillRect(0, WORLD.wallHeight, WORLD.width, 34);
  }

  function drawFloorRunnerAndMedallion(ctx) {
    // Deep ink-and-gold woven scroll carpet border beneath the master desk
    ctx.save();
    ctx.fillStyle = 'rgba(42, 24, 14, 0.24)';
    roundRect(ctx, 180, 196, 920, 486, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(196, 140, 48, 0.45)';
    ctx.lineWidth = 2.5;
    roundRect(ctx, 188, 204, 904, 470, 14);
    ctx.stroke();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(54, 32, 16, 0.35)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, 200, 216, 880, 446, 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inlaid golden compass medallion on the parchment floor in front of the desk
    const mx = WORLD.centerX;
    const my = 628;
    ctx.strokeStyle = 'rgba(184, 128, 38, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, my, 42, 0, Math.PI * 2);
    ctx.stroke();

    // Connecting ink ley-lines radiating to the symbol circles
    ctx.strokeStyle = 'rgba(72, 44, 18, 0.28)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(356, 608);
    ctx.quadraticCurveTo(490, 650, 586, 628);
    ctx.moveTo(694, 628);
    ctx.quadraticCurveTo(790, 650, 924, 608);
    ctx.stroke();
    ctx.restore();
  }

  function drawMainWoodenDesk(ctx, x, y, w, h, rng) {
    ctx.save();
    // Heavy grounded drop shadow
    ctx.fillStyle = 'rgba(20, 11, 5, 0.48)';
    roundRect(ctx, x + 12, y + 18, w, h, 14);
    ctx.fill();

    // Front wooden desk skirt (gives strong 2.5D tabletop depth)
    const skirtGrad = ctx.createLinearGradient(0, y + h - 22, 0, y + h + 18);
    skirtGrad.addColorStop(0, '#3a2011');
    skirtGrad.addColorStop(1, '#1d0f08');
    ctx.fillStyle = skirtGrad;
    roundRect(ctx, x + 10, y + h - 14, w - 20, 32, 8);
    ctx.fill();

    // Tabletop rich mahogany/walnut gradient
    const topGrad = ctx.createLinearGradient(x, y, x, y + h);
    topGrad.addColorStop(0, '#724424');
    topGrad.addColorStop(0.28, '#5b341b');
    topGrad.addColorStop(0.75, '#432513');
    topGrad.addColorStop(1, '#2f190c');
    ctx.fillStyle = topGrad;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();

    // Clipped procedural wood grain lines
    ctx.save();
    roundRect(ctx, x, y, w, h, 12);
    ctx.clip();
    for (let i = 0; i < 42; i++) {
      const gy = y + (i / 42) * h + (rng() - 0.5) * 8;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(28, 14, 7, 0.24)' : 'rgba(176, 116, 62, 0.14)';
      ctx.lineWidth = 0.8 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 10, gy);
      ctx.bezierCurveTo(
        x + w * 0.3, gy + (rng() - 0.5) * 14,
        x + w * 0.7, gy + (rng() - 0.5) * 14,
        x + w + 10, gy + (rng() - 0.5) * 8
      );
      ctx.stroke();
    }
    ctx.restore();

    // Chamfered highlight bevel & warm dark ink trim
    ctx.strokeStyle = 'rgba(244, 198, 116, 0.35)';
    ctx.lineWidth = 2;
    roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 10);
    ctx.stroke();
    ctx.strokeStyle = '#1b0f08';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, y, w, h, 12);
    ctx.stroke();

    // Brass corner brackets
    const brackets = [
      [x + 6, y + 6, 1, 1],
      [x + w - 6, y + 6, -1, 1],
      [x + 6, y + h - 6, 1, -1],
      [x + w - 6, y + h - 6, -1, -1]
    ];
    brackets.forEach(([bx, by, sx, sy]) => {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx, by + sy * 22);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + sx * 22, by);
      ctx.stroke();
      ctx.fillStyle = PALETTE.goldBright;
      ctx.beginPath();
      ctx.arc(bx + sx * 8, by + sy * 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawSideDesk(ctx, x, y, w, h, side, rng) {
    ctx.save();
    ctx.fillStyle = 'rgba(22, 12, 6, 0.42)';
    roundRect(ctx, x + 8, y + 12, w, h, 10);
    ctx.fill();

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#693d20');
    grad.addColorStop(1, '#341c0d');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, w, h, 9);
    ctx.fill();

    ctx.strokeStyle = 'rgba(232, 182, 92, 0.34)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 6);
    ctx.stroke();

    // Subtle wood grain
    ctx.strokeStyle = 'rgba(24, 12, 6, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const gy = y + 14 + i * 13 + (rng() - 0.5) * 3;
      ctx.beginPath();
      ctx.moveTo(x + 6, gy);
      ctx.lineTo(x + w - 6, gy + (rng() - 0.5) * 4);
      ctx.stroke();
    }

    if (side === 'west') {
      // Compact open ancient calligraphy folio
      ctx.fillStyle = '#e8cda0';
      roundRect(ctx, x + 22, y + 44, 80, 50, 3);
      ctx.fill();
      ctx.strokeStyle = '#6f421f';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 62, y + 44);
      ctx.lineTo(x + 62, y + 94);
      ctx.stroke();
      // Tiny ink script lines
      ctx.strokeStyle = 'rgba(30, 18, 10, 0.55)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 30, y + 54 + i * 9);
        ctx.lineTo(x + 54, y + 54 + i * 9);
        ctx.moveTo(x + 70, y + 54 + i * 9);
        ctx.lineTo(x + 94, y + 54 + i * 9);
        ctx.stroke();
      }
      // Red wax seal stamp
      ctx.fillStyle = PALETTE.crimsonSeal;
      ctx.beginPath();
      ctx.arc(x + 86, y + 82, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Compact rolled scroll bundle & brass inkwell
      drawRolledScroll(ctx, x + 52, y + 54, 72, 15, -0.1);
      drawRolledScroll(ctx, x + 56, y + 74, 68, 15, 0.08);
      ctx.fillStyle = PALETTE.goldDeep;
      ctx.beginPath();
      ctx.arc(x + 92, y + 90, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d120a';
      ctx.beginPath();
      ctx.arc(x + 92, y + 90, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x + 92, y + 90, 9.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawCentralScroll(ctx, x, y, w, h, rng) {
    ctx.save();
    // Soft scroll drop shadow on the dark wood desk
    ctx.fillStyle = 'rgba(12, 6, 2, 0.5)';
    roundRect(ctx, x - 20, y + 8, w + 40, h + 10, 8);
    ctx.fill();

    // Rich aged cream parchment gradient
    const pGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    pGrad.addColorStop(0, '#f7e9c8');
    pGrad.addColorStop(0.5, '#eed7a8');
    pGrad.addColorStop(1, '#dfc089');
    ctx.fillStyle = pGrad;
    ctx.fillRect(x, y, w, h);

    // Subtle horizontal ruling lines etched softly on parchment
    ctx.strokeStyle = 'rgba(122, 76, 36, 0.14)';
    ctx.lineWidth = 1;
    for (let ry = y + 36; ry < y + h - 20; ry += 36) {
      ctx.beginPath();
      ctx.moveTo(x + 26, ry + 0.5);
      ctx.lineTo(x + w - 26, ry + 0.5);
      ctx.stroke();
    }

    // Double golden border frame inside the scroll
    ctx.strokeStyle = 'rgba(176, 120, 42, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);
    ctx.strokeStyle = 'rgba(92, 54, 22, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 17, y + 17, w - 34, h - 34);

    // Delicate parchment fibers
    for (let i = 0; i < 120; i++) {
      const fx = x + rng() * w;
      const fy = y + rng() * h;
      ctx.strokeStyle = `rgba(140, 96, 46, ${(0.04 + rng() * 0.05).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + (rng() - 0.5) * 18, fy + (rng() - 0.5) * 8);
      ctx.stroke();
    }

    // Left & Right rolled wooden scroll dowels with gold end-caps
    [x - 18, x + w - 6].forEach((rx) => {
      const rollGrad = ctx.createLinearGradient(rx, 0, rx + 24, 0);
      rollGrad.addColorStop(0, '#966d3c');
      rollGrad.addColorStop(0.38, '#f1daab');
      rollGrad.addColorStop(0.7, '#d1ad74');
      rollGrad.addColorStop(1, '#785229');
      ctx.fillStyle = rollGrad;
      roundRect(ctx, rx, y - 8, 24, h + 16, 10);
      ctx.fill();
      ctx.strokeStyle = '#3d2410';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Ornate mahogany & gold roller knobs top & bottom
      [y - 20, y + h + 6].forEach((ky) => {
        ctx.fillStyle = '#381e0f';
        roundRect(ctx, rx + 4, ky, 16, 14, 4);
        ctx.fill();
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(rx + 3, ky + 5, 18, 3);
      });
    });

    // Brass scroll weights holding corners flat
    [
      [x + 28, y + 6],
      [x + w - 92, y + 6],
      [x + 28, y + h - 14],
      [x + w - 92, y + h - 14]
    ].forEach(([wx, wy]) => {
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + 8);
      wg.addColorStop(0, '#ffe49c');
      wg.addColorStop(1, '#9d6a27');
      ctx.fillStyle = wg;
      roundRect(ctx, wx, wy, 64, 8, 3);
      ctx.fill();
      ctx.strokeStyle = '#3a220e';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });

    // Subtle crimson artist seal watermark in bottom-right corner
    ctx.fillStyle = 'rgba(158, 47, 36, 0.72)';
    roundRect(ctx, x + w - 52, y + h - 52, 24, 24, 3);
    ctx.fill();
    ctx.fillStyle = '#f6e7c3';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('印', x + w - 40, y + h - 40);

    ctx.restore();
  }

  function drawWallHangingScroll(ctx, x, y, w, h, side) {
    ctx.save();
    // Soft wall shadow
    ctx.fillStyle = 'rgba(12, 7, 3, 0.45)';
    ctx.fillRect(x + 6, y + 8, w, h);

    // Dark crimson-gold silk brocade mount
    ctx.fillStyle = side === 'left' ? '#5e2c1f' : '#4a3518';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    // Inner aged parchment panel
    const pg = ctx.createLinearGradient(x, y, x, y + h);
    pg.addColorStop(0, '#eed9ad');
    pg.addColorStop(1, '#cfa96c');
    ctx.fillStyle = pg;
    ctx.fillRect(x + 14, y + 20, w - 28, h - 44);
    ctx.strokeStyle = 'rgba(84, 48, 20, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 17, y + 23, w - 34, h - 50);

    // Subtle decorative calligraphy brush lines on scroll
    ctx.strokeStyle = 'rgba(30, 18, 10, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 32, y + 106);
    ctx.quadraticCurveTo(x + w * 0.5, y + 92, x + w - 32, y + 114);
    ctx.moveTo(x + 38, y + 122);
    ctx.quadraticCurveTo(x + w * 0.5, y + 132, x + w - 40, y + 120);
    ctx.stroke();

    // Small red seal
    ctx.fillStyle = PALETTE.crimsonSeal;
    ctx.fillRect(x + w - 34, y + h - 42, 12, 12);

    // Wooden top & bottom roller rods with brass knobs
    [y - 6, y + h - 4].forEach((ry) => {
      ctx.fillStyle = '#2d180c';
      roundRect(ctx, x - 12, ry, w + 24, 10, 4);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(x - 12, ry + 2, 7, 6);
      ctx.fillRect(x + w + 5, ry + 2, 7, 6);
    });

    // Hanging silk cord at top
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + 18, y - 6);
    ctx.lineTo(x + w * 0.5, y - 24);
    ctx.lineTo(x + w - 18, y - 6);
    ctx.stroke();
    ctx.fillStyle = PALETTE.goldBright;
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y - 24, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBrushRack(ctx, x, y, w, h) {
    ctx.save();
    // Carved walnut brush stand silhouette
    ctx.fillStyle = 'rgba(10, 5, 2, 0.42)';
    roundRect(ctx, x + 6, y + 6, w, h, 8);
    ctx.fill();

    // Side pillars
    ctx.fillStyle = '#2c170b';
    roundRect(ctx, x + 12, y + 10, 12, h - 18, 4);
    ctx.fill();
    roundRect(ctx, x + w - 24, y + 10, 12, h - 18, 4);
    ctx.fill();

    // Base plinth
    ctx.fillStyle = '#3e2212';
    roundRect(ctx, x, y + h - 14, w, 14, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Top arched crossbar with carved cloud ends
    const barGrad = ctx.createLinearGradient(0, y + 6, 0, y + 20);
    barGrad.addColorStop(0, '#7c4c26');
    barGrad.addColorStop(1, '#3b2111');
    ctx.fillStyle = barGrad;
    roundRect(ctx, x - 6, y + 8, w + 12, 11, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 7 graduated decorative hanging writing brushes
    const count = 7;
    const handles = ['#2d1a0f', '#724622', '#1d1814', '#8e5a2b', '#26150c', '#633d1e', '#1a120d'];
    const tips = ['#120c08', '#1f150e', '#e6ae44', '#16100b', '#b83b2c', '#1a120c', '#e6ae44'];
    for (let i = 0; i < count; i++) {
      const bx = x + 38 + i * ((w - 76) / (count - 1));
      const bLen = 46 + Math.sin(i * 0.6) * 14;
      const bw = 4 + (i % 3 === 1 ? 2.4 : 1.1);

      // Gold hanging cord
      ctx.strokeStyle = 'rgba(240, 184, 87, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, y + 18);
      ctx.lineTo(bx, y + 24);
      ctx.stroke();

      // Bamboo / lacquered shaft
      ctx.fillStyle = handles[i];
      ctx.fillRect(bx - bw * 0.5, y + 24, bw, bLen * 0.66);

      // Jade or gold ferrule collar
      ctx.fillStyle = i % 2 === 0 ? PALETTE.gold : PALETTE.jadeAccent;
      ctx.fillRect(bx - bw * 0.65, y + 24 + bLen * 0.64, bw * 1.3, 6);

      // Tapered bristle tip
      ctx.fillStyle = tips[i];
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.62, y + 30 + bLen * 0.64);
      ctx.lineTo(bx + bw * 0.62, y + 30 + bLen * 0.64);
      ctx.quadraticCurveTo(bx + bw * 0.28, y + 30 + bLen * 0.88, bx, y + 30 + bLen);
      ctx.quadraticCurveTo(bx - bw * 0.28, y + 30 + bLen * 0.88, bx - bw * 0.62, y + 30 + bLen * 0.64);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawInkstone(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 3, 0.45)';
    roundRect(ctx, x + 4, y + 5, w, h, 9);
    ctx.fill();

    // Carved slate stone body
    const sg = ctx.createLinearGradient(x, y, x + w, y + h);
    sg.addColorStop(0, '#443f3c');
    sg.addColorStop(1, '#1e1a18');
    ctx.fillStyle = sg;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#68594a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Deep glistening ink basin
    ctx.fillStyle = '#0c0908';
    roundRect(ctx, x + 10, y + 10, w - 26, h - 20, 6);
    ctx.fill();

    // Flat grinding slope on right side
    ctx.fillStyle = 'rgba(88, 78, 70, 0.35)';
    roundRect(ctx, x + w - 26, y + 12, 16, h - 24, 3);
    ctx.fill();
    ctx.restore();
  }

  function drawInkBottle(ctx, cx, cy, rx, h, ink, kanji) {
    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(12, 6, 2, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx + 5, cy + h * 0.56, rx + 3, rx * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faceted glass bottle body
    const bg = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, rx + 8);
    bg.addColorStop(0, ink.color);
    bg.addColorStop(0.55, ink.bottleColor);
    bg.addColorStop(1, '#100a06');
    ctx.fillStyle = bg;
    roundRect(ctx, cx - rx, cy - h * 0.36, rx * 2, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 224, 152, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Tiny golden parchment label on bottle front
    ctx.fillStyle = '#ecd5a4';
    roundRect(ctx, cx - 10, cy - 2, 20, 18, 2);
    ctx.fill();
    ctx.fillStyle = '#24140b';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kanji, cx, cy + 7);

    // Bottle neck & twine wrap
    ctx.fillStyle = '#26170d';
    roundRect(ctx, cx - 9, cy - h * 0.58, 18, 10, 3);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - h * 0.4);
    ctx.lineTo(cx + 9, cy - h * 0.4);
    ctx.stroke();

    // Cork stopper
    ctx.fillStyle = '#a87442';
    roundRect(ctx, cx - 7, cy - h * 0.72, 14, 9, 3);
    ctx.fill();

    // Glass specular highlight
    ctx.strokeStyle = 'rgba(255, 244, 210, 0.46)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rx + 5, cy - h * 0.16);
    ctx.lineTo(cx - rx + 5, cy + h * 0.32);
    ctx.stroke();

    ctx.restore();
  }

  function drawRolledScroll(ctx, cx, cy, len, thickness, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Shadow
    ctx.fillStyle = 'rgba(20, 10, 4, 0.38)';
    roundRect(ctx, -len * 0.5 + 4, -thickness * 0.5 + 6, len, thickness, thickness * 0.45);
    ctx.fill();

    // Parchment cylinder
    const g = ctx.createLinearGradient(0, -thickness * 0.5, 0, thickness * 0.5);
    g.addColorStop(0, '#f3dfb4');
    g.addColorStop(0.55, '#d8b47b');
    g.addColorStop(1, '#8c6131');
    ctx.fillStyle = g;
    roundRect(ctx, -len * 0.5, -thickness * 0.5, len, thickness, thickness * 0.4);
    ctx.fill();
    ctx.strokeStyle = '#472a13';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Wooden end caps
    [-len * 0.5 - 5, len * 0.5 - 2].forEach((ex) => {
      ctx.fillStyle = '#381e0f';
      roundRect(ctx, ex, -thickness * 0.36, 7, thickness * 0.72, 2);
      ctx.fill();
    });

    // Crimson & gold silk tie ribbon
    ctx.fillStyle = PALETTE.crimsonSeal;
    ctx.fillRect(-5, -thickness * 0.5 - 1, 10, thickness + 2);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-2, -thickness * 0.5 - 1, 4, thickness + 2);

    ctx.restore();
  }

  function drawRestingBrush(ctx, x, y, len, angle, handleCol, ferruleCol, tipCol) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Brass curved brush rest underneath
    ctx.fillStyle = PALETTE.goldDeep;
    roundRect(ctx, len * 0.14, -10, 16, 20, 4);
    ctx.fill();

    // Drop shadow
    ctx.fillStyle = 'rgba(10, 5, 2, 0.42)';
    ctx.fillRect(0, 3, len, 6);

    // Tapered decorative handle
    ctx.fillStyle = handleCol;
    roundRect(ctx, 0, -4, len * 0.74, 8, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 190, 100, 0.3)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Gold/jade ferrule
    ctx.fillStyle = ferruleCol;
    ctx.fillRect(len * 0.72, -5, 12, 10);

    // Pointed sable brush hair tip
    ctx.fillStyle = tipCol;
    ctx.beginPath();
    ctx.moveTo(len * 0.79, -5);
    ctx.quadraticCurveTo(len * 0.92, -3.5, len, 0);
    ctx.quadraticCurveTo(len * 0.92, 3.5, len * 0.79, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawLanternBase(ctx, cx, cy) {
    ctx.save();
    ctx.fillStyle = '#2b180c';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();

    const fg = ctx.createRadialGradient(cx, cy, 1, cx, cy, 10);
    fg.addColorStop(0, '#fff7d4');
    fg.addColorStop(0.55, '#f7b94c');
    fg.addColorStop(1, '#c8641c');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRoomFrame(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(198, 144, 54, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, WORLD.width - 20, WORLD.height - 20);
    ctx.restore();
  }

  // ---------------- Dynamic Per-Frame Rendering ----------------
  function renderDynamic(ctx, time, state) {
    if (!staticCanvas) buildStaticScene();

    // 1. Blit cached static studio world
    ctx.drawImage(staticCanvas, 0, 0);

    // 2. Render live parchment scroll calligraphy ink canvas
    if (state.inkCanvas) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(SCROLL_PAD.x + 2, SCROLL_PAD.y + 2, SCROLL_PAD.w - 4, SCROLL_PAD.h - 4);
      ctx.clip();
      ctx.drawImage(state.inkCanvas, 0, 0);
      ctx.restore();
    }

    // 3. Gently swaying silk tassels under the wall scrolls
    drawSwayingTassel(ctx, 172, 224, time, 0.0);
    drawSwayingTassel(ctx, 1108, 224, time, 1.4);

    // 4. Pulsing glowing calligraphic symbols on floor & scrolls
    drawGlowingSymbols(ctx, time, state.symbolBoost);

    // 5. Subtle liquid shimmer on inkstone & active ink bottle highlight
    drawInkShimmer(ctx, time, state.selectedInkIndex);

    // 6. Selected / hovered studio prop rim glow & minimal parchment label
    if (state.hoveredProp) {
      drawPropHighlight(ctx, state.hoveredProp, time);
    }

    // 6b. Moving blotting ink spills with pulsing warning ripples
    if (window.InkSpills) {
      window.InkSpills.draw(ctx);
    }

    // 6b2. Luminous optical beams interconnecting the 3 spectroscope stations
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const linkPulse = 0.25 + 0.18 * Math.sin(time * 3.2);
    const links = [
      [STATIONS[1], STATIONS[0], 'rgba(84, 214, 255, ' + linkPulse.toFixed(3) + ')'],
      [STATIONS[0], STATIONS[2], 'rgba(255, 214, 108, ' + linkPulse.toFixed(3) + ')'],
      [STATIONS[1], { x: 320, y: 604 }, 'rgba(240, 108, 88, ' + (linkPulse * 0.8).toFixed(3) + ')'],
      [STATIONS[2], { x: 960, y: 604 }, 'rgba(98, 240, 168, ' + (linkPulse * 0.8).toFixed(3) + ')']
    ];
    links.forEach(([a, b, col]) => {
      if (!a || !b) return;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.2;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -time * 28;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    // 6c. Spectral light emitter & colored photon particle bands
    if (window.SpectralEmitter) {
      window.SpectralEmitter.draw(ctx);
    }

    // 6c. Player character carrying small antique brass spectroscope
    if (window.StudioPlayer) {
      const activeInk = INKS[state.selectedInkIndex] || INKS[0];
      window.StudioPlayer.draw(ctx, time, activeInk.color);
    }

    // 7. Ambient golden lantern pools & candlelight flicker
    if (state.lanternsLit) {
      drawLanternAtmosphere(ctx, time);
    } else {
      ctx.fillStyle = 'rgba(16, 10, 6, 0.34)';
      ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    }

    // 8. Optional ruler/grid guide overlay (G key)
    if (state.showGuides) {
      drawScrollGuides(ctx);
    }

    // 9. Floating illuminated dust motes
    drawDustMotes(ctx, state.motes);

    // 10. Active interaction & stroke particles
    drawParticles(ctx, state.particles);

    // 11. Keyboard/mouse scholar lantern-nib cursor
    drawScholarCursor(ctx, state, time);

    // 12. Subtle antique vignette around studio edges
    const vig = ctx.createRadialGradient(
      WORLD.centerX, WORLD.centerY, 340,
      WORLD.centerX, WORLD.centerY, 790
    );
    vig.addColorStop(0, 'rgba(12, 7, 3, 0)');
    vig.addColorStop(1, 'rgba(12, 7, 3, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  }

  function drawSwayingTassel(ctx, x, y, time, phase) {
    const sway = Math.sin(time * 1.4 + phase) * 5;
    ctx.save();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway * 0.4, y + 12, x + sway, y + 22);
    ctx.stroke();

    ctx.fillStyle = PALETTE.crimsonBright;
    ctx.beginPath();
    ctx.moveTo(x + sway - 4, y + 22);
    ctx.lineTo(x + sway + 4, y + 22);
    ctx.lineTo(x + sway * 1.3 + 6, y + 40);
    ctx.lineTo(x + sway * 1.3 - 6, y + 40);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.goldBright;
    ctx.beginPath();
    ctx.arc(x + sway, y + 22, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGlowingSymbols(ctx, time, boost) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    SYMBOLS.forEach((sym) => {
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.8 + sym.phase);
      const energy = Math.min(1.6, 0.55 + pulse * 0.45 + boost * 0.65);

      // Soft warm golden glow halo behind each symbol
      const r = sym.size * (1.25 + pulse * 0.22 + boost * 0.3);
      const halo = ctx.createRadialGradient(sym.x, sym.y, 2, sym.x, sym.y, r);
      halo.addColorStop(0, `rgba(255, 224, 132, ${(0.28 * energy).toFixed(3)})`);
      halo.addColorStop(0.55, `rgba(232, 162, 54, ${(0.12 * energy).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(232, 162, 54, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sym.x, sym.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Rotating segmented rune ring on floor symbols
      if (sym.ring) {
        ctx.save();
        ctx.translate(sym.x, sym.y);
        ctx.rotate(time * (sym.phase % 2 > 1 ? 0.24 : -0.24));
        ctx.strokeStyle = `rgba(240, 190, 88, ${(0.26 + pulse * 0.22 + boost * 0.25).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, sym.size * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Luminous calligraphic glyph character
      ctx.font = `bold ${sym.size}px "Palatino Linotype", Georgia, serif`;
      ctx.fillStyle = `rgba(255, 228, 152, ${(0.62 + pulse * 0.34).toFixed(3)})`;
      ctx.shadowColor = 'rgba(255, 190, 72, 0.85)';
      ctx.shadowBlur = 10 + pulse * 10 + boost * 10;
      ctx.fillText(sym.glyph, sym.x, sym.y);
      ctx.shadowBlur = 0;
    });

    ctx.restore();
  }

  function drawInkShimmer(ctx, time, selectedInkIndex) {
    ctx.save();
    // Subtle dark-gold ripple inside the slate inkstone basin
    const alpha = 0.22 + 0.14 * Math.sin(time * 2.1);
    ctx.strokeStyle = `rgba(240, 192, 104, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(330, 471, 14 + Math.sin(time * 1.3) * 3, 7 + Math.cos(time * 1.3) * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Active ink bottle glowing selection ring
    const activeProp = PROPS.find((p) => p.type === 'ink' && p.inkIndex === selectedInkIndex);
    if (activeProp) {
      const cx = activeProp.x + activeProp.w * 0.5;
      const cy = activeProp.y + activeProp.h * 0.62;
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
      ctx.strokeStyle = `rgba(255, 220, 126, ${(0.55 + pulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 26 + pulse * 3, 12 + pulse * 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPropHighlight(ctx, prop, time) {
    if (prop.type === 'scroll_pad') return;
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
    ctx.strokeStyle = `rgba(255, 226, 138, ${(0.45 + pulse * 0.35).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    roundRect(ctx, prop.x - 4, prop.y - 4, prop.w + 8, prop.h + 8, 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Floating warm parchment & dark ink tooltip pill
    const labelW = Math.max(150, prop.label.length * 7.8 + 26);
    const lx = Math.max(24, Math.min(WORLD.width - labelW - 24, prop.x + prop.w * 0.5 - labelW * 0.5));
    const ly = prop.y > 90 ? prop.y - 44 : prop.y + prop.h + 12;

    ctx.fillStyle = 'rgba(26, 16, 10, 0.88)';
    roundRect(ctx, lx, ly, labelW, 34, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 184, 87, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.goldBright;
    ctx.font = '600 11.5px "Segoe UI", sans-serif';
    ctx.fillText(prop.label, lx + labelW * 0.5, ly + 13);
    ctx.fillStyle = '#d8be92';
    ctx.font = '10px "Segoe UI", sans-serif';
    ctx.fillText(prop.hint, lx + labelW * 0.5, ly + 26);
    ctx.restore();
  }

  function drawLanternAtmosphere(ctx, time) {
    const lights = [
      [338, 108, 220, 0.16],
      [942, 108, 220, 0.16],
      [64, 456, 185, 0.14],
      [1216, 456, 185, 0.14],
      [WORLD.centerX, 380, 420, 0.08]
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    lights.forEach(([lx, ly, r, baseAlpha], idx) => {
      const flick = Math.sin(time * 5.2 + idx * 1.9) * 0.015 + Math.cos(time * 8.7 + idx) * 0.01;
      const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
      g.addColorStop(0, `rgba(255, 206, 104, ${(baseAlpha + flick).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(218, 134, 42, ${((baseAlpha + flick) * 0.35).toFixed(3)})`);
      g.addColorStop(1, 'rgba(218, 134, 42, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawScrollGuides(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 74, 24, 0.32)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    const { x, y, w, h } = SCROLL_PAD;
    // Center crosshair & calligraphy slant lines
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y + 14);
    ctx.lineTo(x + w * 0.5, y + h - 14);
    ctx.moveTo(x + 14, y + h * 0.5);
    ctx.lineTo(x + w - 14, y + h * 0.5);
    ctx.stroke();

    for (let sx = x + 40; sx < x + w; sx += 76) {
      ctx.beginPath();
      ctx.moveTo(sx + 28, y + 18);
      ctx.lineTo(sx - 28, y + h - 18);
      ctx.stroke();
    }

    // Also show studio collision bounds subtly when Guides (G) are active
    ctx.strokeStyle = 'rgba(255, 214, 112, 0.38)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(BOUNDS.left, BOUNDS.top, BOUNDS.right - BOUNDS.left, BOUNDS.bottom - BOUNDS.top);
    COLLIDERS.forEach((box) => {
      ctx.strokeRect(box.x, box.y, box.w, box.h);
    });
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawDustMotes(ctx, motes) {
    ctx.save();
    motes.forEach((m) => {
      const a = 0.25 + 0.35 * Math.sin(m.phase);
      ctx.fillStyle = `rgba(255, 228, 148, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawParticles(ctx, particles) {
    ctx.save();
    particles.forEach((p) => {
      ctx.fillStyle = p.color.replace('ALPHA', p.life.toFixed(3));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * p.life), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawScholarCursor(ctx, state, time) {
    const cx = state.cursor.x;
    const cy = state.cursor.y;
    const ink = INKS[state.selectedInkIndex];
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);

    ctx.save();
    // Subtle golden floating aura
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
    glow.addColorStop(0, ink.glow);
    glow.addColorStop(1, 'rgba(240, 184, 87, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();

    // Brass spectroscope nib reticle ring
    ctx.strokeStyle = `rgba(255, 222, 134, ${(0.52 + pulse * 0.25).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, state.drawing ? 10 : 13, 0, Math.PI * 2);
    ctx.stroke();

    // Miniature tilted bamboo brush icon trailing the reticle
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI * 0.28);
    ctx.fillStyle = ink.color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, -3.5, 11, -3);
    ctx.quadraticCurveTo(11, 3, 11, 3);
    ctx.quadraticCurveTo(6, 3.5, 0, 0);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(10, -3.2, 5, 6.4);
    ctx.fillStyle = '#4e2d16';
    ctx.fillRect(15, -2.6, 22, 5.2);
    ctx.restore();
  }

  return {
    buildStaticScene,
    renderDynamic
  };
})();
