import * as THREE from 'three';

function makeRng(seedStart: number) {
  let seed = seedStart % 2147483647;
  if (seed <= 0) seed += 2147483646;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Realistic interlocking concrete Czech sidewalk pavers (zámková dlažba). */
export function createSidewalkPaverTexture(repeatX = 28, repeatY = 2): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeRng(211);

  ctx.fillStyle = '#5c626a';
  ctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 8;
  const bw = size / cols;
  const bh = size / rows;

  for (let r = 0; r < rows; r++) {
    const offX = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 122 + Math.floor((rand() - 0.5) * 26);
      const warm = Math.floor((rand() - 0.5) * 8);
      ctx.fillStyle = `rgb(${shade + warm}, ${shade}, ${shade - warm + 4})`;
      ctx.fillRect(col * bw + offX + 1.5, r * bh + 1.5, bw - 3, bh - 3);

      // Subtle bevel highlight on top/left edge
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(col * bw + offX + 1.5, r * bh + 1.5, bw - 3, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(col * bw + offX + 1.5, r * bh + bh - 3.5, bw - 3, 2);
    }
  }

  // Scattered damp dirt patches & occasional fallen autumn leaf fleck
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(30,34,40,0.10)' : 'rgba(210,214,220,0.06)';
    ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(148,92,42,0.55)' : 'rgba(122,72,34,0.5)';
    ctx.fillRect(rand() * size, rand() * size, 3 + rand() * 3, 2 + rand() * 2);
  }

  return finalizeTex(c, repeatX, repeatY, true);
}

/** Realistic weathered dark macadam asphalt with wheel tracks, cracks & aggregate. */
export function createWetAsphaltTexture(repeatX = 20, repeatY = 1): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeRng(4242);

  ctx.fillStyle = '#2a3038';
  ctx.fillRect(0, 0, size, size);

  // Subtle darker polished tire tracks along both lanes
  for (const ty of [52, 84, 172, 204]) {
    const grad = ctx.createLinearGradient(0, ty - 16, 0, ty + 16);
    grad.addColorStop(0, 'rgba(14,17,22,0)');
    grad.addColorStop(0.5, 'rgba(14,17,22,0.34)');
    grad.addColorStop(1, 'rgba(14,17,22,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, ty - 16, size, 32);
  }

  // Fine stone aggregate speckle
  for (let i = 0; i < 2400; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const a = 0.04 + rand() * 0.09;
    ctx.fillStyle = rand() > 0.45 ? `rgba(195,204,218,${a})` : `rgba(8,10,14,${a + 0.04})`;
    ctx.fillRect(x, y, rand() > 0.85 ? 2 : 1, 1);
  }

  // Subtle tar-sealed cracks
  ctx.strokeStyle = 'rgba(10,12,16,0.52)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 32;
      cy += (rand() - 0.5) * 26;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  return finalizeTex(c, repeatX, repeatY, true);
}

/** Realistic granite courtyard cobblestones (kočičí hlavy). */
export function createCobbleTexture(repeatX = 6, repeatY = 6): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeRng(808);

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, size, size);

  const step = 32;
  for (let y = 0; y < size; y += step) {
    const off = ((y / step) % 2) * 16;
    for (let x = -16; x < size; x += step) {
      const base = 92 + Math.floor(rand() * 34);
      const r = base + Math.floor((rand() - 0.4) * 12);
      const g = base + Math.floor((rand() - 0.5) * 8);
      const b = base + 4 + Math.floor((rand() - 0.5) * 10);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + off + 2, y + 2, step - 4, step - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x + off + 2, y + 2, step - 4, 2);
    }
  }
  return finalizeTex(c, repeatX, repeatY, true);
}

/** Rich weathered Czech grass / autumn lawn texture. */
export function createLawnTexture(repeatX = 28, repeatY = 28): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeRng(777);

  ctx.fillStyle = '#334636';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rand();
    if (r < 0.45) {
      ctx.fillStyle = 'rgba(72,96,62,0.18)';
    } else if (r < 0.8) {
      ctx.fillStyle = 'rgba(26,38,28,0.22)';
    } else {
      ctx.fillStyle = 'rgba(112,92,52,0.16)';
    }
    ctx.fillRect(x, y, 2 + rand() * 5, 2 + rand() * 5);
  }
  // Tiny fallen autumn leaves
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(166,102,42,0.45)' : 'rgba(196,138,54,0.35)';
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 2, 2);
  }

  return finalizeTex(c, repeatX, repeatY, true);
}

/** Realistic weathered Czech panelák concrete / plaster facade with joints & moisture stains. */
export function createFacadeTexture(
  baseHex: string,
  style: 'panel' | 'plaster' | 'brick',
  seed = 1337
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeRng(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (style === 'brick') {
    const bh = 16;
    const bw = 32;
    for (let y = 0; y < size; y += bh) {
      const off = ((y / bh) % 2) * (bw * 0.5);
      for (let x = -bw; x < size + bw; x += bw) {
        const delta = Math.floor((rand() - 0.5) * 24);
        ctx.fillStyle = `rgba(${delta > 0 ? 255 : 0},${delta > 0 ? 225 : 0},${delta > 0 ? 200 : 0},${Math.abs(delta) / 220})`;
        ctx.fillRect(x + off + 1, y + 1, bw - 2, bh - 2);
        ctx.strokeStyle = 'rgba(20,16,14,0.32)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + off + 0.5, y + 0.5, bw - 1, bh - 1);
      }
    }
  } else {
    // Organic weathered stucco / concrete mottling
    for (let i = 0; i < 950; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 2 + rand() * 12;
      const h = 2 + rand() * 10;
      ctx.fillStyle = rand() > 0.48 ? 'rgba(235,238,242,0.055)' : 'rgba(26,30,36,0.075)';
      ctx.fillRect(x, y, w, h);
    }
  }

  // Subtle vertical rain streaks beneath cornice & base splash dampness
  for (let i = 0; i < 24; i++) {
    const rx = rand() * size;
    const gradTop = ctx.createLinearGradient(0, 0, 0, 42 + rand() * 38);
    gradTop.addColorStop(0, 'rgba(32,28,24,0.22)');
    gradTop.addColorStop(1, 'rgba(32,28,24,0)');
    ctx.fillStyle = gradTop;
    ctx.fillRect(rx, 0, 4 + rand() * 8, 80);
  }
  const baseSplash = ctx.createLinearGradient(0, size - 48, 0, size);
  baseSplash.addColorStop(0, 'rgba(24,26,28,0)');
  baseSplash.addColorStop(1, 'rgba(24,26,28,0.28)');
  ctx.fillStyle = baseSplash;
  ctx.fillRect(0, size - 48, size, 48);

  if (style === 'panel') {
    // Prefab concrete expansion seams (iconic Czech panelák grid)
    ctx.strokeStyle = 'rgba(32,38,44,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(size, 2);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.moveTo(2, 0);
    ctx.lineTo(2, size);
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();

    // Subtle light bevel next to seam
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(size, 5);
    ctx.moveTo(5, 0);
    ctx.lineTo(5, size);
    ctx.stroke();
  }

  return finalizeTex(c, 2, 1, true);
}

/** Realistic flat Czech bitumen tar-paper roof with river gravel ballast. */
export function createRoofGravelTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeRng(912);

  ctx.fillStyle = '#333840';
  ctx.fillRect(0, 0, size, size);

  // Tar-paper roll seams
  ctx.fillStyle = 'rgba(18,20,24,0.45)';
  for (let y = 0; y < size; y += 64) {
    ctx.fillRect(0, y, size, 4);
  }
  for (let i = 0; i < 2000; i++) {
    const shade = 48 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTex(c, 3, 2, true);
}

/** Realistic Czech clay roof tile texture (bobrovka/tašky) for background town houses. */
export function createRoofTileTexture(baseHex = '#7c3f31'): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeRng(319);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    const off = ((y / 16) % 2) * 8;
    for (let x = -8; x < size + 8; x += 16) {
      const a = 0.08 + rand() * 0.12;
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,210,180,${a})` : `rgba(25,12,8,${a + 0.06})`;
      ctx.fillRect(x + off, y, 15, 14);
      ctx.fillStyle = 'rgba(18,8,6,0.35)';
      ctx.fillRect(x + off, y + 14, 16, 2);
    }
  }
  return finalizeTex(c, 4, 2, true);
}

/** Multi-pane realistic residential apartment window with interior depth, blinds & curtains. */
export function createApartmentWindowTexture(
  variant: 'warm' | 'amber' | 'curtain' | 'dark' | 'tv_blue'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const ctx = c.getContext('2d')!;

  if (variant === 'warm' || variant === 'amber') {
    const grad = ctx.createLinearGradient(0, 0, 0, 96);
    grad.addColorStop(0, variant === 'warm' ? '#fff0bd' : '#ffd580');
    grad.addColorStop(0.55, variant === 'warm' ? '#f7c56b' : '#e69f42');
    grad.addColorStop(1, '#c97c36');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 96);
    // Warm ceiling lamp silhouette & shelf suggestion
    ctx.fillStyle = 'rgba(120,70,25,0.28)';
    ctx.fillRect(28, 66, 72, 30);
    // Curtains draped at sides
    ctx.fillStyle = 'rgba(225,190,145,0.72)';
    ctx.fillRect(0, 0, 18, 96);
    ctx.fillRect(110, 0, 18, 96);
    // Potted plant silhouette on sill
    ctx.fillStyle = 'rgba(42,58,34,0.8)';
    ctx.fillRect(36, 76, 12, 20);
    ctx.beginPath();
    ctx.arc(42, 72, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'tv_blue') {
    const grad = ctx.createLinearGradient(0, 0, 128, 96);
    grad.addColorStop(0, '#315278');
    grad.addColorStop(0.5, '#598ec4');
    grad.addColorStop(1, '#1d2d45');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillStyle = 'rgba(180,210,245,0.35)';
    ctx.fillRect(0, 0, 20, 96);
    ctx.fillRect(108, 0, 20, 96);
  } else if (variant === 'curtain') {
    ctx.fillStyle = '#8d949c';
    ctx.fillRect(0, 0, 128, 96);
    // Horizontal venetian blinds
    for (let y = 0; y < 96; y += 7) {
      ctx.fillStyle = y % 14 === 0 ? 'rgba(240,244,248,0.22)' : 'rgba(40,46,54,0.22)';
      ctx.fillRect(0, y, 128, 3);
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 96);
    grad.addColorStop(0, '#1e2b3d');
    grad.addColorStop(0.45, '#2b3e54');
    grad.addColorStop(1, '#141c26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 96);
    // Subtle sky diagonal reflection
    ctx.fillStyle = 'rgba(130,165,205,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(68, 0);
    ctx.lineTo(28, 96);
    ctx.lineTo(0, 96);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp inner white PVC window sash frame
  ctx.strokeStyle = 'rgba(225,228,232,0.75)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 92);
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 96);
  ctx.stroke();

  return finalizeTex(c, 1, 1, true);
}

/** Realistic storefront display window with shelves, baked goods, produce or pharmacy jars. */
export function createShopDisplayTexture(kind: 'potraviny' | 'pekarna' | 'lekarna'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  if (kind === 'potraviny') {
    const grad = ctx.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, '#ffe8b0');
    grad.addColorStop(1, '#d1a45c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);
    // Shelves with colorful grocery packages
    const shelfColors = ['#c94c38', '#387a52', '#e0a22e', '#325f91', '#d9d2c3'];
    for (const sy of [44, 86, 126]) {
      ctx.fillStyle = '#5a4332';
      ctx.fillRect(10, sy, 236, 8);
      for (let bx = 18; bx < 228; bx += 22) {
        ctx.fillStyle = shelfColors[(bx + sy) % shelfColors.length];
        ctx.fillRect(bx, sy - 22 - ((bx * 7) % 8), 16, 22 + ((bx * 7) % 8));
      }
    }
    // Red promo sticker
    ctx.fillStyle = '#c42e29';
    ctx.fillRect(18, 16, 62, 20);
    ctx.fillStyle = '#fff3d4';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('AKCE', 31, 30);
  } else if (kind === 'pekarna') {
    const grad = ctx.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, '#ffdf9e');
    grad.addColorStop(1, '#b86d28');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);
    // Golden bread shelves & pastry baskets
    for (const sy of [60, 108, 146]) {
      ctx.fillStyle = '#634022';
      ctx.fillRect(8, sy, 240, 8);
      for (let bx = 18; bx < 228; bx += 32) {
        ctx.fillStyle = (bx + sy) % 64 === 0 ? '#d98f36' : '#c47527';
        ctx.beginPath();
        ctx.ellipse(bx + 12, sy - 8, 13, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, '#e6fff6');
    grad.addColorStop(1, '#9ad6c8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);
    // Clean white apothecary shelves
    for (const sy of [50, 96, 138]) {
      ctx.fillStyle = '#d4e6e1';
      ctx.fillRect(10, sy, 236, 7);
      for (let bx = 20; bx < 228; bx += 26) {
        ctx.fillStyle = (bx + sy) % 52 === 0 ? '#2b8a76' : '#f2f7f5';
        ctx.fillRect(bx, sy - 20, 14, 20);
      }
    }
    // Glowing green cross decal
    ctx.fillStyle = '#1ca66b';
    ctx.fillRect(114, 20, 28, 72);
    ctx.fillRect(92, 42, 72, 28);
  }

  // Subtle diagonal glass reflection sheen
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(95, 0);
  ctx.lineTo(25, 160);
  ctx.lineTo(0, 160);
  ctx.closePath();
  ctx.fill();

  return finalizeTex(c, 1, 1, true);
}

/** Crisp Czech storefront fascia sign with subtitle & decorative border. */
export function createShopSignTexture(
  title: string,
  subtitle: string,
  bg: string,
  fg: string,
  accent: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, c.width - 10, c.height - 10);

  ctx.fillStyle = fg;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, c.width / 2, 48);

  ctx.fillStyle = accent;
  ctx.font = 'bold 18px monospace';
  ctx.fillText(subtitle, c.width / 2, 86);

  return finalizeTex(c, 1, 1, true);
}

/** Classic red enamel Czech house number plaque (číslo popisné). */
export function createHouseNumberTexture(num: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9e2824';
  ctx.fillRect(0, 0, 96, 72);
  ctx.strokeStyle = '#f2ede4';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 88, 64);
  ctx.fillStyle = '#fff9f0';
  ctx.font = 'bold 38px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 48, 38);
  return finalizeTex(c, 1, 1, true);
}

/** Authentic Czech blue IP 6 pedestrian crosswalk road sign. */
export function createCrosswalkSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1554a6';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#f4f6f8';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);

  // White inner triangle
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.lineTo(114, 108);
  ctx.lineTo(14, 108);
  ctx.closePath();
  ctx.fill();

  // Crosswalk stripes + walking silhouette
  ctx.fillStyle = '#1d2228';
  for (let sx = 32; sx <= 88; sx += 14) {
    ctx.fillRect(sx, 96, 9, 8);
  }
  ctx.beginPath();
  ctx.arc(64, 46, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(58, 55, 12, 22);
  ctx.strokeStyle = '#1d2228';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(62, 74);
  ctx.lineTo(50, 95);
  ctx.moveTo(66, 74);
  ctx.lineTo(78, 95);
  ctx.stroke();

  return finalizeTex(c, 1, 1, true);
}

/** Striped canvas awning texture for authentic Czech storefronts. */
export function createAwningStripeTexture(c1: string, c2: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = (x / 16) % 2 === 0 ? c1 : c2;
    ctx.fillRect(x, 0, 16, 64);
  }
  // Subtle underside shadow darkening at front lip
  const g = ctx.createLinearGradient(0, 44, 0, 64);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 44, 128, 20);
  return finalizeTex(c, 3, 1, true);
}

/** Classic Czech MHD bus stop timetable board texture. */
export function createBusScheduleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ede7d5';
  ctx.fillRect(0, 0, 192, 128);
  ctx.fillStyle = '#b52824';
  ctx.fillRect(0, 0, 192, 26);
  ctx.fillStyle = '#fff9ee';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('MHD • LINKA 124 / 177', 10, 17);
  ctx.fillStyle = '#252930';
  for (let y = 38; y < 118; y += 12) {
    ctx.fillRect(10, y, 172, 2);
    for (let x = 14; x < 170; x += 28) {
      ctx.fillRect(x, y - 6, 18, 4);
    }
  }
  return finalizeTex(c, 1, 1, true);
}

/** Distant multi-story Czech panelák facade texture (horizon skyline blocks). */
export function createDistantPanelakTexture(
  wallHex: string,
  floors: number,
  cols: number,
  seed: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = makeRng(seed);

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal prefab seams
  ctx.strokeStyle = 'rgba(20,24,30,0.28)';
  ctx.lineWidth = 2;
  const fh = 256 / floors;
  const cw = 256 / cols;
  for (let f = 1; f < floors; f++) {
    ctx.beginPath();
    ctx.moveTo(0, f * fh);
    ctx.lineTo(256, f * fh);
    ctx.stroke();
  }

  for (let f = 0; f < floors; f++) {
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + cw * 0.22;
      const wy = f * fh + fh * 0.22;
      const ww = cw * 0.56;
      const wh = fh * 0.56;
      const r = rand();
      if (r < 0.34) {
        ctx.fillStyle = r < 0.16 ? '#ffd278' : '#f2b85a';
      } else if (r < 0.44) {
        ctx.fillStyle = '#5c84b3';
      } else {
        ctx.fillStyle = '#202936';
      }
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = 'rgba(200,206,214,0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx, wy, ww, wh);
    }
  }

  return finalizeTex(c, 1, 1, true);
}
