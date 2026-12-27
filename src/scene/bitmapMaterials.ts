import * as THREE from 'three';

/**
 * Small indexed-colour bitmap material helpers for crisp retro props, labels and
 * signage. Pixel mode uses nearest magnification and mipmaps for stable distant
 * sampling; smooth mode is reserved for painted/photo-like canvas textures.
 */
export type BitmapPaletteId =
  | 'czechoslovak-80s'
  | 'newspaper'
  | 'vb-police'
  | 'tatra-industrial'
  | 'favorit-80s'
  | 'crt-monitor';

export interface BitmapPalette {
  ink: string;
  shadow: string;
  mid: string;
  light: string;
  paper: string;
  accent: string;
  warning: string;
  highlight: string;
}

export const BITMAP_PALETTES: Readonly<Record<BitmapPaletteId, BitmapPalette>> = {
  'czechoslovak-80s': {
    ink: '#181a1d',
    shadow: '#343a40',
    mid: '#777a78',
    light: '#b8b8aa',
    paper: '#e5dfcd',
    accent: '#a53b32',
    warning: '#d49b3f',
    highlight: '#f5f0df',
  },
  newspaper: {
    ink: '#211f1a',
    shadow: '#5d574d',
    mid: '#938a78',
    light: '#c4bba6',
    paper: '#e8dfc7',
    accent: '#9e342b',
    warning: '#b7843b',
    highlight: '#f8f2df',
  },
  'vb-police': {
    ink: '#151b25',
    shadow: '#24416a',
    mid: '#3566a0',
    light: '#d8d6ca',
    paper: '#f0e7cd',
    accent: '#d7ae35',
    warning: '#e5c34a',
    highlight: '#fff8e6',
  },
  'tatra-industrial': {
    ink: '#1d2225',
    shadow: '#454a48',
    mid: '#74766d',
    light: '#a9a89a',
    paper: '#d8d0b9',
    accent: '#a95b2e',
    warning: '#c58a38',
    highlight: '#eee8d7',
  },
  'favorit-80s': {
    ink: '#161d24',
    shadow: '#36424c',
    mid: '#657784',
    light: '#b8c2c7',
    paper: '#e7e2d4',
    accent: '#315f91',
    warning: '#c18b3b',
    highlight: '#faf6e9',
  },
  'crt-monitor': {
    ink: '#07120c',
    shadow: '#183622',
    mid: '#347747',
    light: '#78b96a',
    paper: '#b9d6a1',
    accent: '#d0e7a4',
    warning: '#d49a48',
    highlight: '#e4f6c3',
  },
};

export type BitmapFilterMode = 'pixel' | 'smooth';

export interface BitmapTextureOptions {
  width?: number;
  height?: number;
  wrap?: THREE.Wrapping;
  filter?: BitmapFilterMode;
  mipmaps?: boolean;
  anisotropy?: number;
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function isValidBitmapPalette(palette: BitmapPalette): boolean {
  return Object.values(palette).every((value) => HEX_COLOR.test(value));
}

export function createBitmapPaletteTexture(
  paletteId: BitmapPaletteId,
  draw: (ctx: CanvasRenderingContext2D, palette: BitmapPalette) => void,
  options: BitmapTextureOptions = {}
): THREE.CanvasTexture {
  const width = Math.max(8, Math.floor(options.width ?? 64));
  const height = Math.max(8, Math.floor(options.height ?? 64));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable for bitmap texture generation.');

  const palette = BITMAP_PALETTES[paletteId];
  if (!palette || !isValidBitmapPalette(palette)) {
    throw new Error(`Invalid bitmap palette: ${paletteId}`);
  }

  ctx.imageSmoothingEnabled = false;
  draw(ctx, palette);

  const texture = new THREE.CanvasTexture(canvas);
  const filter = options.filter ?? 'pixel';
  const mipmaps = options.mipmaps ?? true;
  texture.wrapS = options.wrap ?? THREE.ClampToEdgeWrapping;
  texture.wrapT = options.wrap ?? THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = mipmaps;
  texture.minFilter = mipmaps
    ? filter === 'pixel'
      ? THREE.NearestMipmapLinearFilter
      : THREE.LinearMipmapLinearFilter
    : filter === 'pixel'
      ? THREE.NearestFilter
      : THREE.LinearFilter;
  texture.magFilter = filter === 'pixel' ? THREE.NearestFilter : THREE.LinearFilter;
  texture.anisotropy = filter === 'pixel' ? 1 : Math.max(1, Math.floor(options.anisotropy ?? 4));
  texture.needsUpdate = true;
  texture.userData.bitmapPalette = paletteId;
  texture.userData.bitmapFilter = filter;
  return texture;
}

export function createBitmapPaletteMaterial(
  texture: THREE.Texture,
  options: THREE.MeshStandardMaterialParameters = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: texture,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0,
    flatShading: true,
    ...options,
  });
}
