/**
 * Calligraphy Spectroscope 2D — Studio dimensions, warm palette, and world constants
 */
window.StudioConfig = (function () {
  const WORLD = {
    width: 1280,
    height: 720,
    centerX: 640,
    centerY: 360,
    wallHeight: 152,
    maxDpr: 2,
    maxDelta: 0.05
  };

  // Warm golden, rich wood brown, aged parchment, and deep dark ink palette
  const PALETTE = {
    inkDeep: '#120c08',
    inkWarm: '#1f150e',
    inkCharcoal: '#2c1d13',
    inkSepia: '#432b18',

    woodDarkest: '#24140b',
    woodDark: '#382012',
    woodMid: '#56331b',
    woodLight: '#754626',
    woodHighlight: '#966135',

    parchmentBright: '#f6e7c3',
    parchmentLight: '#ebd3a3',
    parchmentMid: '#d9ba84',
    parchmentAged: '#be9860',
    parchmentEdge: '#9b7542',

    goldBright: '#ffe49c',
    gold: '#f0b857',
    goldDeep: '#c2832c',
    brass: '#9d6a27',
    amberGlow: 'rgba(255, 198, 92, 0.32)',

    crimsonSeal: '#9e2f24',
    crimsonBright: '#c94a38',
    jadeAccent: '#4b7a62'
  };

  // Selectable inks from the studio ink bottles
  const INKS = [
    { id: 'sumi', name: 'Obsidian Ink', color: '#1b120c', glow: 'rgba(240, 184, 87, 0.28)', bottleColor: '#1b1512' },
    { id: 'sepia', name: 'Amber Sepia', color: '#5c3314', glow: 'rgba(220, 148, 62, 0.38)', bottleColor: '#6d3c16' },
    { id: 'gold', name: 'Gilded Gold', color: '#e6ae44', glow: 'rgba(255, 214, 108, 0.65)', bottleColor: '#c98f28' },
    { id: 'cinnabar', name: 'Cinnabar Seal', color: '#a83123', glow: 'rgba(224, 92, 68, 0.48)', bottleColor: '#8d2519' }
  ];

  // Brush styles from the decorative brush rack
  const BRUSHES = [
    { id: 'sable', name: 'Master Sable', width: 12, taper: 0.72, angle: 42 },
    { id: 'broad', name: 'Reed Chisel', width: 18, taper: 0.45, angle: 35 },
    { id: 'hairline', name: 'Golden Stylus', width: 5, taper: 0.88, angle: 55 }
  ];

  // Central interactive scroll parchment drawing canvas bounds
  const SCROLL_PAD = {
    x: 372,
    y: 256,
    w: 536,
    h: 250
  };

  // Interactive studio props (world coordinates inside 1280 x 720)
  const PROPS = [
    {
      id: 'desk_main',
      label: 'Master Calligraphy Scroll',
      hint: 'Click & drag to paint ink · Clear (C)',
      x: 372, y: 256, w: 536, h: 250,
      type: 'scroll_pad'
    },
    {
      id: 'ink_sumi',
      label: 'Obsidian Ink Bottle',
      hint: 'Select deep dark sumi ink (1)',
      x: 274, y: 298, w: 52, h: 66,
      type: 'ink', inkIndex: 0
    },
    {
      id: 'ink_sepia',
      label: 'Amber Sepia Bottle',
      hint: 'Select warm sepia ink (2)',
      x: 238, y: 368, w: 48, h: 60,
      type: 'ink', inkIndex: 1
    },
    {
      id: 'ink_gold',
      label: 'Gilded Gold Elixir',
      hint: 'Select luminous gold ink (3)',
      x: 944, y: 296, w: 52, h: 66,
      type: 'ink', inkIndex: 2
    },
    {
      id: 'ink_cinnabar',
      label: 'Cinnabar Seal Ink',
      hint: 'Select vermilion seal ink (4)',
      x: 984, y: 368, w: 48, h: 60,
      type: 'ink', inkIndex: 3
    },
    {
      id: 'brush_rack',
      label: 'Ornate Brush Rack',
      hint: 'Cycle decorative writing brush (B)',
      x: 520, y: 120, w: 240, h: 92,
      type: 'brush_rack'
    },
    {
      id: 'scroll_left',
      label: 'Scroll of First Light',
      hint: 'Awaken glowing floor glyphs (E)',
      x: 112, y: 50, w: 120, h: 170,
      type: 'glyph_scroll', glyphGroup: 'left'
    },
    {
      id: 'scroll_right',
      label: 'Scroll of Resonance',
      hint: 'Awaken glowing floor glyphs (E)',
      x: 1048, y: 50, w: 120, h: 170,
      type: 'glyph_scroll', glyphGroup: 'right'
    },
    {
      id: 'desk_west',
      label: 'Scholar Side Desk',
      hint: 'Inscribe a golden flourish sample',
      x: 36, y: 430, w: 118, h: 108,
      type: 'sample_flourish'
    },
    {
      id: 'desk_east',
      label: 'Archivist Side Desk',
      hint: 'Toggle studio lantern glow',
      x: 1126, y: 430, w: 118, h: 108,
      type: 'lantern_toggle'
    }
  ];

  // Player character constants
  const PLAYER = {
    startX: 640,
    startY: 626,
    radius: 18,
    maxSpeed: 235,
    accel: 1500,
    friction: 1180,
    interactRange: 116
  };

  // Studio boundary walls & solid furniture colliders (circle-vs-AABB)
  const BOUNDS = {
    left: 28,
    right: 1252,
    top: 158,    // base of timber back wall
    bottom: 698
  };

  const COLLIDERS = [
    { id: 'desk_main', x: 206, y: 212, w: 868, h: 336 },
    { id: 'desk_west', x: 36, y: 430, w: 118, h: 108 },
    { id: 'desk_east', x: 1126, y: 430, w: 118, h: 108 },
    // Complex pathway parchment divider screens
    { id: 'screen_sw', x: 360, y: 598, w: 18, h: 98 },
    { id: 'screen_se', x: 902, y: 598, w: 18, h: 98 },
    { id: 'screen_nw', x: 224, y: 162, w: 18, h: 72 },
    { id: 'screen_ne', x: 1038, y: 162, w: 18, h: 72 }
  ];

  // Multiple interactive spectroscope stations placed around the studio
  const STATIONS = [
    { id: 'station_north', label: 'North Prism Station',    x: 640, y: 178, r: 22 },
    { id: 'station_west',  label: 'West Refraction Station', x: 162, y: 360, r: 22 },
    { id: 'station_east',  label: 'East Dispersion Station', x: 1118, y: 360, r: 22 }
  ];

  // Floor & wall glowing ancient calligraphic symbols (including all 6 elemental seals)
  const SYMBOLS = [
    { x: 168, y: 314, glyph: '墨', size: 34, phase: 0.0, ring: true },
    { x: 1112, y: 314, glyph: '金', size: 34, phase: 1.4, ring: true },
    { x: 320, y: 604, glyph: '朱', size: 30, phase: 2.3, ring: true },
    { x: 640, y: 628, glyph: '道', size: 42, phase: 0.7, ring: true },
    { x: 960, y: 604, glyph: '藍', size: 30, phase: 3.1, ring: true },
    { x: 470, y: 618, glyph: '翠', size: 28, phase: 1.1, ring: true },
    { x: 810, y: 618, glyph: '琥', size: 28, phase: 2.6, ring: true },
    { x: 400, y: 92, glyph: '風', size: 22, phase: 1.9, ring: false },
    { x: 880, y: 92, glyph: '光', size: 22, phase: 4.1, ring: false },
    { x: 172, y: 122, glyph: '書', size: 32, phase: 2.8, ring: false },
    { x: 1108, y: 122, glyph: '心', size: 32, phase: 0.4, ring: false }
  ];

  return {
    WORLD,
    PALETTE,
    INKS,
    BRUSHES,
    SCROLL_PAD,
    PROPS,
    PLAYER,
    BOUNDS,
    COLLIDERS,
    STATIONS,
    SYMBOLS
  };
})();
