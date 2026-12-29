window.CalligraphyApp = window.CalligraphyApp || {};

(function (App) {
  "use strict";

  App.CONFIG = {
    scroll: {
      width: 2400,
      height: 760,
      marginX: 88,
      marginY: 68,
      rollerWidth: 38,
      rollerOverhang: 34,
    },
    studio: {
      // Walkable studio room interior bounded by carved wooden & brass walls
      minX: -430,
      maxX: 2830,
      minY: -340,
      maxY: 1100,
      wallThickness: 28,
    },
    player: {
      radius: 26,
      maxSpeed: 310, // world pixels per second
      accel: 1650,
      friction: 11,
      turnSpeed: 12,
      startX: 340,
      startY: 585,
      lensOffset: 44, // distance from player center to handheld spectroscope lens tip
    },
    camera: {
      minZoom: 0.4,
      maxZoom: 2.6,
      zoomStep: 0.12,
      panSpeed: 760, // world pixels per second
      smoothing: 14,
      maxPanOverscroll: 240,
    },
    brush: {
      defaultWidth: 22,
      minWidth: 4,
      maxWidth: 64,
      defaultAngleDeg: 38,
      angleRotateSpeed: 95, // degrees per second via Q/E
      maxUndoSteps: 18,
    },
    spectroscope: {
      sweepSpeed: 210, // world pixels per second
      slitHalfHeight: 190,
      sampleBins: 48,
      minWavelengthNm: 400,
      maxWavelengthNm: 700,
    },
    inks: [
      {
        id: "sumi",
        name: "Sumi Carbon",
        hex: "#1f1b18",
        rgb: [31, 27, 24],
        peakNm: 540,
        key: "1",
      },
      {
        id: "vermilion",
        name: "Vermilion Cinnabar",
        hex: "#b83a2d",
        rgb: [184, 58, 45],
        peakNm: 632,
        key: "2",
      },
      {
        id: "indigo",
        name: "Prussian Indigo",
        hex: "#234263",
        rgb: [35, 66, 99],
        peakNm: 458,
        key: "3",
      },
      {
        id: "malachite",
        name: "Malachite Jade",
        hex: "#2c6b52",
        rgb: [44, 107, 82],
        peakNm: 518,
        key: "4",
      },
      {
        id: "ochre",
        name: "Ochre Gold",
        hex: "#b07d2b",
        rgb: [176, 125, 43],
        peakNm: 584,
        key: "5",
      },
    ],
  };

  /**
   * Seeded pseudo-random generator for deterministic paper fibers & wood grain.
   */
  App.createRng = function createRng(seed) {
    let state = seed >>> 0;
    return function next() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  };

  App.clamp = function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  };

  App.lerp = function lerp(a, b, t) {
    return a + (b - a) * t;
  };
})(window.CalligraphyApp);
