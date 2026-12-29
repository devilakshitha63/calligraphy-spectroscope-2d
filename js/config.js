/**
 * Calligraphy Spectroscope 2D — Shared configuration & optical color utilities
 */
window.CalligConfig = (function () {
  const NIBS = {
    prism: { label: 'Prism', defaultSize: 22, defaultAngle: 42 },
    broad: { label: 'Broad', defaultSize: 26, defaultAngle: 45 },
    flex:  { label: 'Flex',  defaultSize: 18, defaultAngle: 55 },
    sumi:  { label: 'Sumi',  defaultSize: 28, defaultAngle: 35 }
  };

  const PALETTES = [
    {
      id: 'spectral',
      name: 'Full Spectrum',
      swatch: 'linear-gradient(135deg, #7c5cff 0%, #34d3d3 36%, #f5cf5b 70%, #ef5f55 100%)',
      primary: '#f0b86e',
      mode: 'spectral'
    },
    {
      id: 'gold',
      name: 'Gilded Brass',
      swatch: 'linear-gradient(135deg, #8c5c22, #f0c26c 55%, #fff0c2)',
      primary: '#eab75c',
      primaryLight: '#9c681c',
      mode: 'solid'
    },
    {
      id: 'sumi',
      name: 'Sumi Carbon',
      swatch: 'linear-gradient(135deg, #1b1d24, #4c5261 60%, #99a1b3)',
      primary: '#e8e4da',
      primaryLight: '#1c1b18',
      mode: 'solid'
    },
    {
      id: 'vermilion',
      name: 'Cinnabar Red',
      swatch: 'linear-gradient(135deg, #8d2219, #e4503f 65%, #ff9982)',
      primary: '#ef604b',
      primaryLight: '#b93424',
      mode: 'solid'
    },
    {
      id: 'azurite',
      name: 'Indigo Azurite',
      swatch: 'linear-gradient(135deg, #1d356b, #3c7be0 60%, #7fd1ff)',
      primary: '#5da4ff',
      primaryLight: '#1f4e99',
      mode: 'solid'
    },
    {
      id: 'malachite',
      name: 'Jade Malachite',
      swatch: 'linear-gradient(135deg, #0d4b42, #25b39d 60%, #8bf2da)',
      primary: '#3fd4be',
      primaryLight: '#167567',
      mode: 'solid'
    },
    {
      id: 'amethyst',
      name: 'Violet Amethyst',
      swatch: 'linear-gradient(135deg, #3f226b, #8b5cf6 60%, #d4b8ff)',
      primary: '#a78bfa',
      primaryLight: '#5b37a6',
      mode: 'solid'
    },
    {
      id: 'aurora',
      name: 'Solar Aurora',
      swatch: 'linear-gradient(135deg, #ff7b54, #f9d949 48%, #47e0c2)',
      primary: '#f9b949',
      mode: 'aurora'
    }
  ];

  const SPECTRO_CONFIG = {
    fftSize: 64,
    sampleBufferSize: 64,
    minWavelength: 380,
    maxWavelength: 750,
    decayRate: 0.94
  };

  /**
   * Approximate visible spectrum wavelength (380–750 nm) to RGB array [r, g, b].
   * Based on Dan Bruton's perceptual spectral approximation.
   */
  function wavelengthToRGB(nm) {
    let r = 0, g = 0, b = 0;
    const w = Math.max(380, Math.min(750, nm));

    if (w >= 380 && w < 440) {
      r = -(w - 440) / (440 - 380);
      g = 0;
      b = 1;
    } else if (w >= 440 && w < 490) {
      r = 0;
      g = (w - 440) / (490 - 440);
      b = 1;
    } else if (w >= 490 && w < 510) {
      r = 0;
      g = 1;
      b = -(w - 510) / (510 - 490);
    } else if (w >= 510 && w < 580) {
      r = (w - 510) / (580 - 510);
      g = 1;
      b = 0;
    } else if (w >= 580 && w < 645) {
      r = 1;
      g = -(w - 645) / (645 - 580);
      b = 0;
    } else if (w >= 645 && w <= 750) {
      r = 1;
      g = 0;
      b = 0;
    }

    let factor = 1;
    if (w >= 380 && w < 420) factor = 0.4 + 0.6 * (w - 380) / (420 - 380);
    else if (w > 700 && w <= 750) factor = 0.4 + 0.6 * (750 - w) / (750 - 700);

    const gamma = 0.82;
    const toByte = (c) => Math.round(255 * Math.pow(Math.max(0, c * factor), gamma));
    return [toByte(r), toByte(g), toByte(b)];
  }

  function wavelengthToCSS(nm, alpha = 1) {
    const [r, g, b] = wavelengthToRGB(nm);
    return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
  }

  function hexToRGB(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function getPalette(id) {
    return PALETTES.find((p) => p.id === id) || PALETTES[0];
  }

  function resolveInkColor(paletteId, theme, wavelengthNm, alpha = 1, t = 0) {
    const p = getPalette(paletteId);
    if (p.mode === 'spectral') {
      return wavelengthToCSS(wavelengthNm, alpha);
    }
    if (p.mode === 'aurora') {
      const shifted = 440 + ((Math.sin(t * 2.1 + wavelengthNm * 0.015) * 0.5 + 0.5) * 230);
      return wavelengthToCSS(shifted, alpha);
    }
    const hex = theme === 'washi' && p.primaryLight ? p.primaryLight : p.primary;
    const [r, g, b] = hexToRGB(hex);
    return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
  }

  return {
    NIBS,
    PALETTES,
    SPECTRO_CONFIG,
    wavelengthToRGB,
    wavelengthToCSS,
    hexToRGB,
    getPalette,
    resolveInkColor
  };
})();
