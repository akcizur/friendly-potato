import * as THREE from 'three';

/**
 * Small indexed-colour bitmap material helpers for crisp retro props, labels and
 * signage. Draw at native canvas resolution; nearest magnification preserves
 * hard pixels while mipmapped minification avoids distant texture shimmer.
 */
export type BitmapPaletteId = 'czechoslovak-80s' | 'newspaper' | 'vb-police';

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
};

export interface BitmapTextureOptions {
  width?: number;
  height?: number;
  wrap?: THREE.Wrapping;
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

  ctx.imageSmoothingEnabled = false;
  draw(ctx, BITMAP_PALETTES[paletteId]);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = options.wrap ?? THREE.ClampToEdgeWrapping;
  texture.wrapT = options.wrap ?? THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.anisotropy = 1;
  texture.needsUpdate = true;
  texture.userData.bitmapPalette = paletteId;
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
