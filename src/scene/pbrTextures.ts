import * as THREE from 'three';

export interface PbrMaterialMaps {
  map?: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
}

function makeRng(seedStart: number) {
  let seed = seedStart % 2147483647;
  if (seed <= 0) seed += 2147483646;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tileable Sobel heightfield -> tangent-space OpenGL normal map (Y-up green).
 * Pure linear data map (NoColorSpace).
 */
function heightToNormalTexture(
  height: Float32Array,
  size: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(new THREE.CanvasTexture(c), repeatX, repeatY, false, anisotropy);
}

function grayscaleToTexture(
  values: Float32Array,
  size: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    d[idx] = v;
    d[idx + 1] = v;
    d[idx + 2] = v;
    d[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(new THREE.CanvasTexture(c), repeatX, repeatY, false, anisotropy);
}

/**
 * Generates PBR normal + roughness maps for weathered dark wet asphalt with
 * polished wheel tracks, tar cracks, and stone micro-relief.
 */
export function createAsphaltPbrMaps(
  repeatX: number,
  repeatY: number,
  anisotropy: number
): PbrMaterialMaps {
  const size = 256;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(4242);

  for (let y = 0; y < size; y++) {
    const track1 = Math.exp(-Math.pow((y - 52) / 18, 2)) + Math.exp(-Math.pow((y - 84) / 18, 2));
    const track2 = Math.exp(-Math.pow((y - 172) / 18, 2)) + Math.exp(-Math.pow((y - 204) / 18, 2));
    const track = Math.min(1, track1 + track2);
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const macro =
        Math.sin(x * 0.098 + y * 0.049) * 0.14 +
        Math.cos(x * 0.147 - y * 0.196) * 0.1;
      const grit = rand() * 0.42;
      h[idx] = 0.5 + macro + grit - track * 0.12;
      // Tire tracks & damp patches are significantly glossier (~0.24–0.38) vs aggregate (~0.62–0.78)
      r[idx] = 0.66 - track * 0.34 + macro * 0.12 + (rand() - 0.5) * 0.1;
    }
  }

  // Subtle tar-sealed cracks (glossy linear seams)
  for (let k = 0; k < 4; k++) {
    let cx = rand() * size;
    let cy = rand() * size;
    for (let s = 0; s < 48; s++) {
      cx = (cx + (rand() - 0.48) * 5 + size) % size;
      cy = (cy + (rand() - 0.5) * 4 + size) % size;
      const ix = Math.floor(cx);
      const iy = Math.floor(cy);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const wx = (ix + ox + size) % size;
          const wy = (iy + oy + size) % size;
          const w = ox === 0 && oy === 0 ? 1 : 0.45;
          h[wy * size + wx] -= 0.28 * w;
          r[wy * size + wx] = Math.min(r[wy * size + wx], 0.22 + (1 - w) * 0.2);
        }
      }
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 1.35, repeatX, repeatY, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, repeatX, repeatY, anisotropy),
  };
}

/**
 * Generates PBR normal + roughness maps for interlocking Czech concrete sidewalk pavers.
 */
export function createSidewalkPaverPbrMaps(
  repeatX: number,
  repeatY: number,
  anisotropy: number
): PbrMaterialMaps {
  const size = 256;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(211);
  const cols = 8;
  const rows = 8;
  const bw = size / cols;
  const bh = size / rows;

  for (let row = 0; row < rows; row++) {
    const offX = (row % 2) * (bw * 0.5);
    for (let y = Math.floor(row * bh); y < Math.floor((row + 1) * bh); y++) {
      const ly = y - row * bh;
      const edgeY = Math.min(ly, bh - 1 - ly);
      for (let x = 0; x < size; x++) {
        const sx = (x - offX + size * 2) % size;
        const col = Math.floor(sx / bw);
        const lx = sx - col * bw;
        const edgeX = Math.min(lx, bw - 1 - lx);
        const minEdge = Math.min(edgeX, edgeY);

        const bevel = Math.min(1, Math.max(0, (minEdge - 1.2) / 3.0));
        const tileSeed = ((row * 31 + col * 17) % 19) / 19;
        const grain = (rand() - 0.5) * 0.14;
        const idx = y * size + x;
        h[idx] = bevel * (0.78 + tileSeed * 0.14) + grain;
        // Joints are gritty matte (0.94), pavers vary between slightly worn satin (0.58) & concrete (0.86)
        r[idx] = minEdge < 1.8 ? 0.95 : 0.62 + tileSeed * 0.24 + (rand() - 0.5) * 0.08;
      }
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 2.2, repeatX, repeatY, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, repeatX, repeatY, anisotropy),
  };
}

/**
 * Generates PBR normal + roughness maps for rounded granite cobblestones (kočičí hlavy).
 */
export function createCobblePbrMaps(
  repeatX: number,
  repeatY: number,
  anisotropy: number
): PbrMaterialMaps {
  const size = 256;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(808);
  const step = 32;

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / step);
    const off = (row % 2) * 16;
    const ny = ((y % step) + 0.5) / step * 2 - 1;
    for (let x = 0; x < size; x++) {
      const sx = (x - off + size * 2) % size;
      const col = Math.floor(sx / step);
      const nx = ((sx % step) + 0.5) / step * 2 - 1;
      const d = Math.max(Math.abs(nx), Math.abs(ny));
      const dome = Math.max(0, 1 - Math.pow(d, 2.4));
      const jitter = (((row * 13 + col * 29) % 11) / 11 - 0.5) * 0.14;
      const idx = y * size + x;
      h[idx] = dome * (0.88 + jitter) + (rand() - 0.5) * 0.08;
      // Polished granite stone crowns catch golden specular reflections; recessed mortar stays matte
      r[idx] = dome < 0.15 ? 0.96 : 0.38 + (1 - dome) * 0.42 + (rand() - 0.5) * 0.08;
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 3.0, repeatX, repeatY, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, repeatX, repeatY, anisotropy),
  };
}

/**
 * Generates PBR normal + roughness maps for autumn meadow grass.
 */
export function createLawnPbrMaps(
  repeatX: number,
  repeatY: number,
  anisotropy: number
): PbrMaterialMaps {
  const size = 256;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(777);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const wave =
        Math.sin(x * 0.098 + y * 0.073) * 0.18 +
        Math.cos(x * 0.172 - y * 0.123) * 0.14;
      h[idx] = 0.45 + wave + rand() * 0.35;
      r[idx] = 0.86 + wave * 0.08 + (rand() - 0.5) * 0.08;
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 1.4, repeatX, repeatY, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, repeatX, repeatY, anisotropy),
  };
}

/**
 * Generates PBR normal + roughness maps for Czech panelák prefab concrete, plaster, or brick facades.
 */
export function createFacadePbrMaps(
  style: 'panel' | 'plaster' | 'brick',
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  seed = 1337
): PbrMaterialMaps {
  const size = 256;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(seed);

  for (let y = 0; y < size; y++) {
    const vNorm = y / size;
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const stucco = (rand() - 0.5) * 0.18 + Math.sin(x * 0.196 + y * 0.147) * 0.07;

      if (style === 'brick') {
        const bh = 16;
        const bw = 32;
        const row = Math.floor(y / bh);
        const off = (row % 2) * (bw * 0.5);
        const sx = (x + off) % size;
        const lx = sx % bw;
        const ly = y % bh;
        const mortar = lx < 2 || ly < 2 || lx > bw - 2 || ly > bh - 2;
        const brickTint = (((row * 17 + Math.floor(sx / bw) * 23) % 13) / 13 - 0.5) * 0.18;
        h[idx] = mortar ? 0.14 : 0.78 + brickTint + stucco * 0.4;
        r[idx] = mortar ? 0.96 : 0.74 + brickTint * 0.25 + (rand() - 0.5) * 0.09;
      } else if (style === 'panel') {
        const seamX = x < 4 || x > size - 4 || Math.abs(x - size * 0.5) < 3;
        const seamY = y < 4 || y > size - 4 || Math.abs(y - size * 0.5) < 3;
        const dampBase = Math.max(0, (vNorm - 0.78) / 0.22);
        h[idx] = seamX || seamY ? 0.12 : 0.72 + stucco * 0.65;
        r[idx] = seamX || seamY ? 0.95 : 0.8 - dampBase * 0.22 + (rand() - 0.5) * 0.1;
      } else {
        const dampBase = Math.max(0, (vNorm - 0.8) / 0.2);
        h[idx] = 0.58 + stucco;
        r[idx] = 0.82 - dampBase * 0.18 + (rand() - 0.5) * 0.1;
      }
    }
  }

  const normalStrength = style === 'brick' ? 2.6 : style === 'panel' ? 2.1 : 1.05;
  return {
    normalMap: heightToNormalTexture(h, size, normalStrength, repeatX, repeatY, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, repeatX, repeatY, anisotropy),
  };
}

/**
 * Generates PBR normal + roughness maps for bitumen gravel flat roofs.
 */
export function createRoofGravelPbrMaps(anisotropy: number): PbrMaterialMaps {
  const size = 256;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(912);

  for (let y = 0; y < size; y++) {
    const seam = y % 64 < 4;
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      h[idx] = seam ? 0.18 : 0.5 + (rand() - 0.5) * 0.65;
      // Tar seams shine slightly, river pebbles stay coarse matte
      r[idx] = seam ? 0.48 : 0.82 + (rand() - 0.5) * 0.14;
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 1.9, 3, 2, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, 3, 2, anisotropy),
  };
}

/**
 * Generates PBR normal + roughness maps for curved Czech clay roof tiles.
 */
export function createRoofTilePbrMaps(anisotropy: number): PbrMaterialMaps {
  const size = 128;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(319);

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / 16);
    const ly = (y % 16) / 16;
    const off = (row % 2) * 8;
    for (let x = 0; x < size; x++) {
      const lx = ((x + off) % 16) / 16;
      const arc = Math.sin(lx * Math.PI);
      const lip = ly > 0.84 ? 0.2 : 1.0;
      const idx = y * size + x;
      h[idx] = (0.25 + arc * 0.68) * lip + (rand() - 0.5) * 0.06;
      r[idx] = lip < 0.5 ? 0.9 : 0.46 + (1 - arc) * 0.28 + (rand() - 0.5) * 0.08;
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 2.5, 4, 2, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, 4, 2, anisotropy),
  };
}

/**
 * Subtle brushed-metal normal + roughness + metalness maps for cars, railings, lamps & machinery.
 */
export function createBrushedMetalPbrMaps(anisotropy: number): PbrMaterialMaps {
  const size = 128;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const m = new Float32Array(size * size);
  const rand = makeRng(5150);

  for (let y = 0; y < size; y++) {
    const streak = (rand() - 0.5) * 0.36;
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const micro = streak + (rand() - 0.5) * 0.08;
      h[idx] = 0.5 + micro;
      r[idx] = Math.max(0.16, Math.min(0.54, 0.28 - streak * 0.25 + (rand() - 0.5) * 0.05));
      m[idx] = Math.max(0.76, Math.min(1.0, 0.9 + (rand() - 0.5) * 0.08));
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 0.85, 2, 2, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, 2, 2, anisotropy),
    metalnessMap: grayscaleToTexture(m, size, 2, 2, anisotropy),
  };
}

/**
 * Subtle woven fabric micro-normal + roughness maps for hero jacket, scarf & NPC coats.
 */
export function createFabricPbrMaps(anisotropy: number): PbrMaterialMaps {
  const size = 128;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(8842);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = Math.sin(x * Math.PI * 0.5) * 0.5 + 0.5;
      const weft = Math.sin(y * Math.PI * 0.5) * 0.5 + 0.5;
      const weave = ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0 ? warp : weft);
      const idx = y * size + x;
      h[idx] = 0.25 + weave * 0.55 + (rand() - 0.5) * 0.08;
      r[idx] = 0.72 + (1 - weave) * 0.2 + (rand() - 0.5) * 0.06;
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 0.95, 4, 4, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, 4, 4, anisotropy),
  };
}

/**
 * Subtle wood-grain normal + roughness maps for benches, door trim, furniture & crates.
 */
export function createWoodPbrMaps(anisotropy: number): PbrMaterialMaps {
  const size = 128;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(6209);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ring = Math.sin((y * 0.28 + Math.sin(x * 0.08) * 2.2) * 1.6) * 0.5 + 0.5;
      const fine = Math.sin(y * 1.15 + x * 0.04) * 0.12;
      const idx = y * size + x;
      h[idx] = 0.35 + ring * 0.45 + fine + (rand() - 0.5) * 0.08;
      r[idx] = 0.52 + (1 - ring) * 0.32 + (rand() - 0.5) * 0.06;
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 1.1, 2, 2, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, 2, 2, anisotropy),
  };
}

/**
 * Generates cohesive PBR albedo + normal + roughness maps for enterable building interiors:
 * - 'panelak': classic speckled Czech terrazzo lobby tiles
 * - 'potraviny': clean two-tone checkered ceramic supermarket tiles
 * - 'pekarna': warm honey oak plank flooring with bevel seams
 * - 'lekarna': glossy mint-white clinical porcelain tiles
 */
export function createInteriorFloorPbrMaps(
  kind: 'panelak' | 'potraviny' | 'pekarna' | 'lekarna',
  repeatX: number,
  repeatY: number,
  anisotropy: number
): PbrMaterialMaps {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(
    kind === 'panelak' ? 1101 : kind === 'potraviny' ? 2202 : kind === 'pekarna' ? 3303 : 4404
  );

  if (kind === 'pekarna') {
    // Warm honey oak wood planks
    ctx.fillStyle = '#9c6e42';
    ctx.fillRect(0, 0, size, size);
    const plankH = 32;
    const rows = size / plankH;
    for (let row = 0; row < rows; row++) {
      const y0 = row * plankH;
      const toneShift = (rand() - 0.5) * 18;
      const jointX = Math.floor(((row * 79) % 192) + 32);
      ctx.fillStyle = `rgb(${Math.round(156 + toneShift)}, ${Math.round(112 + toneShift * 0.7)}, ${Math.round(68 + toneShift * 0.5)})`;
      ctx.fillRect(0, y0 + 1, size, plankH - 2);
      // Subtle wood grain streaks
      for (let s = 0; s < 14; s++) {
        const sy = y0 + 2 + rand() * (plankH - 4);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(65,38,18,0.16)' : 'rgba(235,195,140,0.12)';
        ctx.fillRect(0, sy, size, 1.4);
      }
      // Plank seams
      ctx.fillStyle = 'rgba(42,24,10,0.55)';
      ctx.fillRect(0, y0, size, 1.5);
      ctx.fillRect(jointX, y0, 2, plankH);

      for (let y = y0; y < y0 + plankH; y++) {
        const ly = y - y0;
        const seamY = ly < 2 || ly > plankH - 2;
        for (let x = 0; x < size; x++) {
          const idx = y * size + x;
          const seamX = Math.abs(x - jointX) < 2;
          const grain = Math.sin(y * 0.6 + Math.sin(x * 0.05 + row) * 2.0) * 0.14;
          h[idx] = seamX || seamY ? 0.18 : 0.72 + grain + (rand() - 0.5) * 0.06;
          r[idx] = seamX || seamY ? 0.88 : 0.36 + (rand() - 0.5) * 0.1 + Math.abs(grain) * 0.35;
        }
      }
    }
  } else if (kind === 'panelak') {
    // Classic Czech lobby terrazzo (warm grey stone base + quartz chips + grid joints)
    ctx.fillStyle = '#8b8378';
    ctx.fillRect(0, 0, size, size);
    const tile = 64;
    for (let i = 0; i < 650; i++) {
      const fx = rand() * size;
      const fy = rand() * size;
      const sz = 1.5 + rand() * 3.5;
      ctx.fillStyle =
        rand() > 0.65
          ? 'rgba(235,228,215,0.45)'
          : rand() > 0.3
            ? 'rgba(72,66,60,0.42)'
            : 'rgba(176,154,124,0.36)';
      ctx.fillRect(fx, fy, sz, sz);
    }
    ctx.strokeStyle = 'rgba(42,38,34,0.45)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= size; g += tile) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }
    for (let y = 0; y < size; y++) {
      const ly = y % tile;
      for (let x = 0; x < size; x++) {
        const lx = x % tile;
        const seam = lx < 2 || ly < 2;
        const idx = y * size + x;
        h[idx] = seam ? 0.2 : 0.78 + (rand() - 0.5) * 0.1;
        r[idx] = seam ? 0.88 : 0.42 + (rand() - 0.5) * 0.14;
      }
    }
  } else if (kind === 'potraviny') {
    // Clean sage/cream supermarket ceramic tiles
    const tile = 64;
    for (let ty = 0; ty < size / tile; ty++) {
      for (let tx = 0; tx < size / tile; tx++) {
        const alt = (tx + ty) % 2 === 0;
        ctx.fillStyle = alt ? '#c7d1ca' : '#8da398';
        ctx.fillRect(tx * tile + 1.5, ty * tile + 1.5, tile - 3, tile - 3);
      }
    }
    ctx.strokeStyle = 'rgba(54,64,58,0.45)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= size; g += tile) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }
    for (let y = 0; y < size; y++) {
      const ly = y % tile;
      for (let x = 0; x < size; x++) {
        const lx = x % tile;
        const seam = lx < 2 || ly < 2;
        const idx = y * size + x;
        h[idx] = seam ? 0.15 : 0.84 + (rand() - 0.5) * 0.05;
        r[idx] = seam ? 0.86 : 0.28 + (rand() - 0.5) * 0.08;
      }
    }
  } else {
    // Clinical mint-white glazed porcelain pharmacy tiles
    const tile = 64;
    for (let ty = 0; ty < size / tile; ty++) {
      for (let tx = 0; tx < size / tile; tx++) {
        const alt = (tx + ty) % 2 === 0;
        ctx.fillStyle = alt ? '#e4f0ec' : '#cfe3dc';
        ctx.fillRect(tx * tile + 1, ty * tile + 1, tile - 2, tile - 2);
      }
    }
    ctx.strokeStyle = 'rgba(72,112,102,0.34)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= size; g += tile) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }
    for (let y = 0; y < size; y++) {
      const ly = y % tile;
      for (let x = 0; x < size; x++) {
        const lx = x % tile;
        const seam = lx < 2 || ly < 2;
        const idx = y * size + x;
        h[idx] = seam ? 0.16 : 0.88 + (rand() - 0.5) * 0.03;
        r[idx] = seam ? 0.82 : 0.18 + (rand() - 0.5) * 0.05;
      }
    }
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(c), repeatX, repeatY, true, anisotropy),
    normalMap: heightToNormalTexture(h, size, kind === 'pekarna' ? 1.55 : 1.75, repeatX, repeatY, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, repeatX, repeatY, anisotropy),
  };
}

/**
 * Subtle matte interior plaster micro-relief normal + roughness maps.
 */
export function createInteriorPlasterPbrMaps(anisotropy: number): PbrMaterialMaps {
  const size = 128;
  const h = new Float32Array(size * size);
  const r = new Float32Array(size * size);
  const rand = makeRng(7741);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const trowel = Math.sin(x * 0.147 + y * 0.098) * 0.12 + Math.cos(x * 0.098 - y * 0.172) * 0.1;
      h[idx] = 0.5 + trowel + (rand() - 0.5) * 0.18;
      r[idx] = 0.84 + trowel * 0.12 + (rand() - 0.5) * 0.08;
    }
  }

  return {
    normalMap: heightToNormalTexture(h, size, 0.72, 3, 2, anisotropy),
    roughnessMap: grayscaleToTexture(r, size, 3, 2, anisotropy),
  };
}

