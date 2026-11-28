import type { ArenaPalette, RGB } from './types';

export const ARENA_PALETTES: ArenaPalette[] = [
  {
    id: 'obsidian-amber',
    name: 'Obsidian Amber',
    bg: { r: 9, g: 12, b: 20 },
    arenaFloor: { r: 15, g: 20, b: 33 },
    arenaRim: { r: 62, g: 76, b: 108 },
    gridLine: { r: 30, g: 39, b: 60 },
    playerCore: { r: 248, g: 250, b: 252 },
    playerHalo: { r: 245, g: 158, b: 11 },
    energy: { r: 251, g: 191, b: 36 },
    hazard: { r: 244, g: 63, b: 94 },
    accent: { r: 245, g: 158, b: 11 },
  },
  {
    id: 'cobalt-mint',
    name: 'Cobalt Mint',
    bg: { r: 8, g: 16, b: 32 },
    arenaFloor: { r: 13, g: 26, b: 48 },
    arenaRim: { r: 56, g: 98, b: 140 },
    gridLine: { r: 24, g: 46, b: 78 },
    playerCore: { r: 244, g: 252, b: 250 },
    playerHalo: { r: 45, g: 212, b: 191 },
    energy: { r: 52, g: 211, b: 153 },
    hazard: { r: 251, g: 113, b: 133 },
    accent: { r: 45, g: 212, b: 191 },
  },
  {
    id: 'crimson-dusk',
    name: 'Crimson Dusk',
    bg: { r: 19, g: 10, b: 18 },
    arenaFloor: { r: 31, g: 17, b: 29 },
    arenaRim: { r: 116, g: 68, b: 98 },
    gridLine: { r: 56, g: 30, b: 49 },
    playerCore: { r: 254, g: 249, b: 242 },
    playerHalo: { r: 251, g: 191, b: 36 },
    energy: { r: 253, g: 224, b: 71 },
    hazard: { r: 255, g: 77, b: 109 },
    accent: { r: 244, g: 114, b: 182 },
  },
  {
    id: 'emerald-void',
    name: 'Emerald Void',
    bg: { r: 7, g: 18, b: 16 },
    arenaFloor: { r: 12, g: 29, b: 25 },
    arenaRim: { r: 52, g: 108, b: 92 },
    gridLine: { r: 22, g: 52, b: 44 },
    playerCore: { r: 247, g: 254, b: 245 },
    playerHalo: { r: 163, g: 230, b: 53 },
    energy: { r: 190, g: 242, b: 100 },
    hazard: { r: 249, g: 115, b: 22 },
    accent: { r: 163, g: 230, b: 53 },
  },
  {
    id: 'slate-solar',
    name: 'Slate Solar',
    bg: { r: 13, g: 17, b: 25 },
    arenaFloor: { r: 22, g: 29, b: 42 },
    arenaRim: { r: 84, g: 112, b: 152 },
    gridLine: { r: 37, g: 49, b: 70 },
    playerCore: { r: 255, g: 255, b: 255 },
    playerHalo: { r: 56, g: 189, b: 248 },
    energy: { r: 125, g: 211, b: 252 },
    hazard: { r: 249, g: 115, b: 22 },
    accent: { r: 56, g: 189, b: 248 },
  },
];

export function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    r: a.r + (b.r - a.r) * clamped,
    g: a.g + (b.g - a.g) * clamped,
    b: a.b + (b.b - a.b) * clamped,
  };
}

export function lerpPalette(a: ArenaPalette, b: ArenaPalette, t: number): ArenaPalette {
  return {
    id: b.id,
    name: b.name,
    bg: lerpRGB(a.bg, b.bg, t),
    arenaFloor: lerpRGB(a.arenaFloor, b.arenaFloor, t),
    arenaRim: lerpRGB(a.arenaRim, b.arenaRim, t),
    gridLine: lerpRGB(a.gridLine, b.gridLine, t),
    playerCore: lerpRGB(a.playerCore, b.playerCore, t),
    playerHalo: lerpRGB(a.playerHalo, b.playerHalo, t),
    energy: lerpRGB(a.energy, b.energy, t),
    hazard: lerpRGB(a.hazard, b.hazard, t),
    accent: lerpRGB(a.accent, b.accent, t),
  };
}

export function rgbCss(c: RGB, alpha = 1): string {
  const r = Math.round(c.r);
  const g = Math.round(c.g);
  const b = Math.round(c.b);
  if (alpha >= 0.999) {
    return `rgb(${r}, ${g}, ${b})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}
