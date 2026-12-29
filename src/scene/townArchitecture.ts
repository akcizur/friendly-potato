import * as THREE from 'three';
import { patchPbrMaterial } from './shaderEnhancements';
import {
  createBusScheduleTexture,
  createCrosswalkSignTexture,
} from './townTextures';

export interface TownResources {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

export interface TownPalette {
  steelDark: THREE.MeshStandardMaterial;
  steelGalv: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  woodWarm: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  glassDark: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  alloy: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  amberGlow: THREE.MeshStandardMaterial;
  postRed: THREE.MeshStandardMaterial;
  postBlue: THREE.MeshStandardMaterial;
  postOrange: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
}

/** Crisp plain-color flat-shaded low-poly palette with subtle rim lighting and atmospheric height fog. */
export function createTownPalette(res: TownResources, _anisotropy = 4): TownPalette {
  const mat = <T extends THREE.Material>(m: T): T => {
    res.materials.push(m);
    return m;
  };

  const lp = (params: THREE.MeshStandardMaterialParameters, rim = 0.22) =>
    mat(
      patchPbrMaterial(new THREE.MeshStandardMaterial({ flatShading: true, ...params }), {
        heightFog: true,
        rimStrength: rim,
        rimPower: 3.1,
      })
    );

  return {
    steelDark: lp({ color: 0x323d4a, roughness: 0.62, metalness: 0.36 }),
    steelGalv: lp({ color: 0xaab4be, roughness: 0.48, metalness: 0.52 }),
    castIron: lp({ color: 0x262d36, roughness: 0.68, metalness: 0.32 }, 0.18),
    woodWarm: lp({ color: 0x9e6d44, roughness: 0.86, metalness: 0.0 }, 0.14),
    concrete: lp({ color: 0xc2beb3, roughness: 0.9, metalness: 0.0 }, 0.08),
    concreteDark: lp({ color: 0x6f747a, roughness: 0.92, metalness: 0.0 }, 0.08),
    glassDark: lp({
      color: 0x284560,
      roughness: 0.16,
      metalness: 0.28,
      transparent: true,
      opacity: 0.72,
    }, 0.32),
    tireRubber: lp({ color: 0x22262c, roughness: 0.94, metalness: 0.0 }, 0.12),
    alloy: lp({ color: 0xd8dfe6, roughness: 0.34, metalness: 0.62 }, 0.3),
    headlight: mat(
      new THREE.MeshStandardMaterial({ color: 0xfff7dc, emissive: 0xffd27a, emissiveIntensity: 1.7, roughness: 0.18, flatShading: true })
    ),
    taillight: mat(
      new THREE.MeshStandardMaterial({ color: 0xe04238, emissive: 0xc9261e, emissiveIntensity: 1.4, roughness: 0.24, flatShading: true })
    ),
    amberGlow: mat(
      new THREE.MeshStandardMaterial({ color: 0xffe8b8, emissive: 0xffae4a, emissiveIntensity: 1.75, roughness: 0.22, flatShading: true })
    ),
    postRed: lp({ color: 0xc8453d, roughness: 0.56, metalness: 0.08 }, 0.26),
    postBlue: lp({ color: 0x3b78bd, roughness: 0.58, metalness: 0.08 }, 0.24),
    postOrange: lp({ color: 0xe67c2c, roughness: 0.54, metalness: 0.08 }, 0.28),
    trunk: lp({ color: 0x6c4c34, roughness: 0.92, metalness: 0.0 }, 0.08),
    soil: lp({ color: 0x4b3a2b, roughness: 0.96, metalness: 0.0 }, 0.0),
  };
}

function addPart(
  res: TownResources,
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
  receive = true
): THREE.Mesh {
  res.geometries.push(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function makeChamferBox(w: number, h: number, d: number, bevel = 0.02): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, w * 0.25, h * 0.25);
  const hw = w * 0.5 - b;
  const hh = h * 0.5 - b;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - b);
  shape.lineTo(hw, -hh - b);
  shape.lineTo(hw + b, -hh);
  shape.lineTo(hw + b, hh);
  shape.lineTo(hw, hh + b);
  shape.lineTo(-hw, hh + b);
  shape.lineTo(-hw - b, hh);
  shape.lineTo(-hw - b, -hh);
  shape.closePath();

  const depth = Math.max(0.01, d - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Stylized low-poly Czech MHD bus stop shelter with timetable vitrine, sloped roof, glass back & bench. */
export function buildBusShelter(res: TownResources, pal: TownPalette): THREE.Group {
  const g = new THREE.Group();
  g.name = 'MhdBusShelter';

  // Concrete mounting curb base (matches collision footprint)
  addPart(res, g, makeChamferBox(3.4, 0.08, 1.35, 0.02), pal.concreteDark, 0, 0.04, 0, false, true);

  // Steel structural columns
  for (const px of [-1.52, -0.5, 0.5, 1.52]) {
    addPart(res, g, new THREE.BoxGeometry(0.085, 2.22, 0.085), pal.steelDark, px, 1.15, -0.52);
  }
  addPart(res, g, new THREE.BoxGeometry(0.085, 2.22, 0.085), pal.steelDark, -1.52, 1.15, 0.45);
  addPart(res, g, new THREE.BoxGeometry(0.085, 2.22, 0.085), pal.steelDark, 1.52, 1.15, 0.45);

  // Rear & side glass panes + lower kick rail
  addPart(res, g, new THREE.BoxGeometry(2.96, 1.8, 0.04), pal.glassDark, 0, 1.05, -0.52, false, false);
  addPart(res, g, new THREE.BoxGeometry(0.04, 1.8, 0.92), pal.glassDark, -1.52, 1.05, -0.04, false, false);
  addPart(res, g, new THREE.BoxGeometry(3.04, 0.06, 0.09), pal.steelGalv, 0, 0.16, -0.52, false, false);

  // Sloped cantilevered roof canopy + red MHD fascia band
  const roof = addPart(res, g, makeChamferBox(3.56, 0.12, 1.5, 0.025), pal.steelDark, 0, 2.28, -0.02);
  roof.rotation.x = 0.08;
  addPart(res, g, new THREE.BoxGeometry(3.58, 0.065, 0.065), pal.postRed, 0, 2.23, 0.73, false, false);

  // Lit timetable display vitrine
  const schedTex = createBusScheduleTexture();
  res.textures.push(schedTex);
  const schedMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({
      map: schedTex,
      emissiveMap: schedTex,
      emissive: 0xffe4b5,
      emissiveIntensity: 0.72,
      roughness: 0.24,
    }),
    { heightFog: true, rimStrength: 0.15 }
  );
  res.materials.push(schedMat);
  addPart(res, g, makeChamferBox(0.9, 1.18, 0.09, 0.015), pal.steelDark, 1.02, 1.24, -0.44, false, false);
  addPart(res, g, new THREE.BoxGeometry(0.76, 0.56, 0.1), schedMat, 1.02, 1.38, -0.43, false, false);

  // Slatted timber bench with cast iron legs
  for (let si = -1; si <= 1; si++) {
    addPart(res, g, new THREE.BoxGeometry(1.72, 0.055, 0.1), pal.woodWarm, -0.45, 0.46, -0.2 + si * 0.125);
  }
  addPart(res, g, new THREE.BoxGeometry(1.72, 0.22, 0.055), pal.woodWarm, -0.45, 0.68, -0.37);
  for (const bx of [-1.1, 0.2]) {
    addPart(res, g, new THREE.BoxGeometry(0.065, 0.42, 0.34), pal.castIron, bx, 0.25, -0.2);
  }

  // Czech red/white bus stop signpost beside shelter
  addPart(res, g, new THREE.CylinderGeometry(0.032, 0.036, 2.48, 6), pal.steelGalv, 2.02, 1.24, 0.38);
  addPart(res, g, makeChamferBox(0.4, 0.5, 0.06, 0.015), pal.postRed, 2.02, 2.25, 0.38, false, false);
  addPart(res, g, new THREE.BoxGeometry(0.32, 0.28, 0.072), pal.amberGlow, 2.02, 2.25, 0.38, false, false);

  return g;
}

/** Stylized beveled low-poly European hatchback / compact utility van grounded at y=0. */
export function buildParkedCar(
  res: TownResources,
  pal: TownPalette,
  bodyHex: number,
  isVan = false
): THREE.Group {
  const g = new THREE.Group();
  g.name = isVan ? 'ParkedVan' : 'ParkedCar';

  const bodyMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: 0.48,
      metalness: 0.18,
      flatShading: true,
    }),
    { heightFog: true, rimStrength: 0.32, rimPower: 3.0 }
  );
  res.materials.push(bodyMat);

  const length = isVan ? 4.1 : 3.65;
  const hl = length * 0.5;
  const width = isVan ? 1.66 : 1.56;

  // Beveled extruded side profile silhouette (faces local +X)
  const shape = new THREE.Shape();
  if (isVan) {
    shape.moveTo(-hl + 0.08, 0.27);
    shape.lineTo(hl - 0.08, 0.27);
    shape.lineTo(hl + 0.05, 0.56);
    shape.lineTo(hl - 0.02, 0.88);
    shape.lineTo(hl * 0.72, 1.02);
    shape.lineTo(hl * 0.36, 1.82);
    shape.lineTo(-hl * 0.94, 1.84);
    shape.lineTo(-hl - 0.02, 0.62);
    shape.closePath();
  } else {
    shape.moveTo(-hl + 0.07, 0.27);
    shape.lineTo(hl - 0.07, 0.27);
    shape.lineTo(hl + 0.05, 0.52);
    shape.lineTo(hl - 0.02, 0.74);
    shape.lineTo(hl * 0.44, 0.86);
    shape.lineTo(hl * 0.14, 1.38);
    shape.lineTo(-hl * 0.62, 1.38);
    shape.lineTo(-hl * 0.92, 0.84);
    shape.lineTo(-hl - 0.04, 0.54);
    shape.closePath();
  }
  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: width - 0.08,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 2,
  });
  hullGeo.translate(0, 0, -(width - 0.08) * 0.5);
  hullGeo.computeVertexNormals();
  addPart(res, g, hullGeo, bodyMat, 0, 0, 0);

  // Lower black plastic bumpers & side rubbing strip
  addPart(res, g, makeChamferBox(0.18, 0.18, width + 0.1, 0.02), pal.castIron, hl - 0.02, 0.36, 0);
  addPart(res, g, makeChamferBox(0.18, 0.18, width + 0.1, 0.02), pal.castIron, -hl + 0.02, 0.36, 0);
  addPart(res, g, new THREE.BoxGeometry(length * 0.86, 0.06, width + 0.08), pal.castIron, 0, 0.52, 0, false, false);

  // Flared wheel arch eyebrows
  for (const wx of [-length * 0.31, length * 0.31]) {
    for (const wz of [-width * 0.5 + 0.01, width * 0.5 - 0.01]) {
      addPart(res, g, new THREE.BoxGeometry(0.72, 0.26, 0.12), pal.castIron, wx, 0.54, wz, false, false);
    }
  }

  // Raked tinted windshields & side windows matching silhouette
  if (isVan) {
    const fWin = addPart(res, g, new THREE.BoxGeometry(0.06, 0.68, width - 0.18), pal.glassDark, hl * 0.56, 1.38, 0, false, false);
    fWin.rotation.z = 0.68;
    addPart(res, g, new THREE.BoxGeometry(1.15, 0.48, width + 0.04), pal.glassDark, hl * 0.06, 1.4, 0, false, false);
    addPart(res, g, new THREE.BoxGeometry(0.06, 0.52, width - 0.36), pal.glassDark, -hl + 0.04, 1.38, 0, false, false);
    // Roof rack bars
    for (const rz of [-0.58, 0.58]) {
      addPart(res, g, new THREE.BoxGeometry(length * 0.62, 0.045, 0.045), pal.alloy, -0.35, 1.9, rz, false, false);
    }
  } else {
    addPart(res, g, new THREE.BoxGeometry(length * 0.38, 0.34, width + 0.03), pal.glassDark, -0.24, 1.11, 0, false, false);
    const fWin = addPart(res, g, new THREE.BoxGeometry(0.06, 0.56, width - 0.16), pal.glassDark, hl * 0.29, 1.12, 0, false, false);
    fWin.rotation.z = 0.72;
    const rWin = addPart(res, g, new THREE.BoxGeometry(0.06, 0.5, width - 0.18), pal.glassDark, -hl * 0.77, 1.11, 0, false, false);
    rWin.rotation.z = -0.62;
  }

  // Headlights, grille & taillights
  addPart(res, g, new THREE.BoxGeometry(0.07, 0.15, 0.82), pal.tireRubber, hl + 0.05, 0.58, 0, false, false);
  for (const lz of [-0.52, 0.52]) {
    addPart(res, g, new THREE.BoxGeometry(0.08, 0.15, 0.28), pal.headlight, hl + 0.04, 0.58, lz, false, false);
    addPart(res, g, new THREE.BoxGeometry(0.08, 0.16, 0.32), pal.taillight, -hl - 0.04, 0.58, lz, false, false);
  }

  // Side mirrors
  for (const sz of [-1, 1]) {
    addPart(res, g, makeChamferBox(0.12, 0.095, 0.16, 0.015), pal.castIron, isVan ? 1.0 : 0.42, isVan ? 1.06 : 0.9, sz * (width * 0.5 + 0.08), false, false);
  }

  // 4 faceted rubber tires + spoked alloy rims
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 10);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.235, 8);
  rimGeo.rotateX(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.3, 0.045, 0.245);
  res.geometries.push(wheelGeo, rimGeo, spokeGeo);

  for (const wx of [-length * 0.31, length * 0.31]) {
    for (const wz of [-width * 0.5 - 0.01, width * 0.5 + 0.01]) {
      const wheel = new THREE.Mesh(wheelGeo, pal.tireRubber);
      wheel.position.set(wx, 0.3, wz);
      wheel.castShadow = true;
      g.add(wheel);

      const rim = new THREE.Mesh(rimGeo, pal.alloy);
      rim.position.set(wx, 0.3, wz);
      g.add(rim);

      for (let s = 0; s < 2; s++) {
        const sp = new THREE.Mesh(spokeGeo, pal.castIron);
        sp.position.set(wx, 0.3, wz);
        sp.rotation.z = s * (Math.PI / 2);
        g.add(sp);
      }
    }
  }

  // Czech license plates
  const plateMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({ color: 0xeaecef, roughness: 0.36, metalness: 0.2 }),
    { heightFog: true, rimStrength: 0.18 }
  );
  res.materials.push(plateMat);
  addPart(res, g, new THREE.BoxGeometry(0.04, 0.11, 0.44), plateMat, hl + 0.08, 0.36, 0, false, false);
  addPart(res, g, new THREE.BoxGeometry(0.04, 0.11, 0.44), plateMat, -hl - 0.08, 0.36, 0, false, false);

  return g;
}

/** Crisp flat-shaded low-poly town tree (oak / autumn maple / conifer) with root buttresses. */
export function buildRealisticTree(
  res: TownResources,
  pal: TownPalette,
  kind: 'green' | 'autumn' | 'conifer',
  seed: number,
  withGrate = false
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'StreetTree';
  const sRand = (n: number) => Math.abs(Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1;

  if (withGrate) {
    addPart(res, g, new THREE.BoxGeometry(1.4, 0.03, 1.4), pal.castIron, 0, 0.055, 0, false, true);
    addPart(res, g, new THREE.BoxGeometry(1.05, 0.036, 1.05), pal.soil, 0, 0.058, 0, false, true);
  }

  if (kind === 'conifer') {
    addPart(res, g, new THREE.CylinderGeometry(0.1, 0.21, 2.25, 6), pal.trunk, 0, 1.12, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + sRand(i);
      const root = addPart(res, g, new THREE.ConeGeometry(0.16, 0.42, 4), pal.trunk, Math.sin(a) * 0.16, 0.18, Math.cos(a) * 0.16);
      root.rotation.set(Math.cos(a) * 0.45, a, -Math.sin(a) * 0.45);
    }
    const pineColors = [0x3b6e49, 0x4b8257, 0x2f593c];
    const pineMats = pineColors.map((hex) => {
      const m = patchPbrMaterial(
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88, metalness: 0.0, flatShading: true }),
        { heightFog: true, rimStrength: 0.18 }
      );
      res.materials.push(m);
      return m;
    });
    for (let i = 0; i < 4; i++) {
      const r = 1.5 - i * 0.28;
      const h = 1.6 - i * 0.14;
      const whorl = addPart(res, g, new THREE.ConeGeometry(r, h, 7), pineMats[i % pineMats.length], 0, 1.85 + i * 0.95, 0);
      whorl.rotation.y = i * 0.52 + sRand(i + 5);
    }
    return g;
  }

  const leafColors =
    kind === 'autumn'
      ? [0xd96e32, 0xeb9b38, 0xb8522c]
      : [0x548b4f, 0x6ba35c, 0x437343];
  const leafMats = leafColors.map((hex) => {
    const m = patchPbrMaterial(
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0.0, flatShading: true }),
      { heightFog: true, rimStrength: 0.2 }
    );
    res.materials.push(m);
    return m;
  });

  // Tapered faceted trunk with root buttresses
  addPart(res, g, new THREE.CylinderGeometry(0.13, 0.25, 2.38, 6), pal.trunk, 0, 1.19, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + sRand(i);
    const root = addPart(res, g, new THREE.BoxGeometry(0.13, 0.34, 0.38), pal.trunk, Math.sin(a) * 0.17, 0.14, Math.cos(a) * 0.17);
    root.rotation.y = a;
    root.rotation.x = 0.22;
  }

  // Faceted diverging branches
  const branches: Array<[number, number, number, number, number]> = [
    [0.34, 2.55, 0.2, 0.38, -0.35],
    [-0.36, 2.45, -0.18, -0.32, 0.38],
    [0.08, 2.65, -0.34, -0.4, -0.1],
  ];
  for (const [bx, by, bz, rx, rz] of branches) {
    const limb = addPart(res, g, new THREE.CylinderGeometry(0.055, 0.095, 1.25, 5), pal.trunk, bx, by, bz);
    limb.rotation.set(rx, 0, rz);
  }

  // Bold faceted Dodecahedron / Icosahedron low-poly foliage clusters
  const clusters: Array<[number, number, number, number]> = [
    [0, 3.28, 0, 1.08],
    [0.74, 3.0, 0.42, 0.84],
    [-0.74, 2.95, -0.32, 0.82],
    [0.24, 3.58, -0.58, 0.76],
    [-0.32, 3.88, 0.28, 0.7],
  ];
  for (let i = 0; i < clusters.length; i++) {
    const [cx, cy, cz, cr] = clusters[i];
    const geo =
      i % 2 === 0
        ? new THREE.DodecahedronGeometry(cr * (0.92 + sRand(i + 10) * 0.16), 0)
        : new THREE.IcosahedronGeometry(cr * (0.92 + sRand(i + 10) * 0.16), 0);
    const puff = addPart(res, g, geo, leafMats[i % leafMats.length], cx, cy, cz);
    puff.scale.set(1.08, 0.82, 1.04);
    puff.rotation.set(sRand(i) * 0.6, sRand(i + 3) * Math.PI, 0);
  }

  return g;
}

/** Iconic Czech separated waste recycling station (blue Paper, yellow Plastic, green Glass, black Mixed). */
export function buildRecyclingBins(res: TownResources, pal: TownPalette): THREE.Group {
  const g = new THREE.Group();
  g.name = 'RecyclingStation';

  addPart(res, g, makeChamferBox(3.8, 0.06, 1.05, 0.015), pal.concreteDark, 0, 0.03, 0, false, true);

  const colors = [0x1f62b5, 0xdfb028, 0x2a8248, 0x272c34];
  for (let i = 0; i < colors.length; i++) {
    const bx = -1.35 + i * 0.9;
    const binMat = patchPbrMaterial(
      new THREE.MeshStandardMaterial({
        color: colors[i],
        roughness: 0.62,
        metalness: 0.06,
        flatShading: true,
      }),
      { heightFog: true, rimStrength: 0.22 }
    );
    res.materials.push(binMat);

    addPart(res, g, makeChamferBox(0.76, 0.92, 0.74, 0.03), binMat, bx, 0.52, 0);
    addPart(res, g, makeChamferBox(0.8, 0.2, 0.78, 0.04), binMat, bx, 1.04, 0);
    addPart(res, g, new THREE.BoxGeometry(0.46, 0.14, 0.065), pal.castIron, bx, 0.92, 0.37, false, false);
    addPart(res, g, new THREE.BoxGeometry(0.8, 0.07, 0.07), pal.steelDark, bx, 0.08, -0.32, false, false);
  }

  return g;
}

/** Authentic Czech IP 6 blue crosswalk traffic sign on galvanized steel pole. */
export function buildCrosswalkSign(res: TownResources, pal: TownPalette, rotY = 0): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = rotY;

  addPart(res, g, new THREE.CylinderGeometry(0.03, 0.036, 2.55, 6), pal.steelGalv, 0, 1.275, 0);
  const tex = createCrosswalkSignTexture();
  res.textures.push(tex);
  const signMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xd9ecff,
      emissiveIntensity: 0.26,
      roughness: 0.5,
      metalness: 0.05,
      flatShading: true,
    }),
    { heightFog: true, rimStrength: 0.2 }
  );
  res.materials.push(signMat);
  const board = addPart(res, g, makeChamferBox(0.58, 0.58, 0.045, 0.012), signMat, 0, 2.38, 0.03, true, false);
  board.castShadow = true;

  return g;
}

/** Chamfered concrete planter box with soil & faceted low-poly shrubs. */
export function buildPlanterBox(res: TownResources, pal: TownPalette, autumn = false): THREE.Group {
  const g = new THREE.Group();
  addPart(res, g, makeChamferBox(1.5, 0.44, 0.72, 0.02), pal.concrete, 0, 0.22, 0);
  addPart(res, g, makeChamferBox(1.56, 0.065, 0.78, 0.015), pal.concreteDark, 0, 0.44, 0);
  addPart(res, g, new THREE.BoxGeometry(1.36, 0.04, 0.58), pal.soil, 0, 0.46, 0, false, true);

  const bushColors = autumn ? [0xd6742f, 0xe8a138] : [0x4c824a, 0x629b58];
  const bushMats = bushColors.map((c) => {
    const m = patchPbrMaterial(
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, metalness: 0.0, flatShading: true }),
      { heightFog: true, rimStrength: 0.18 }
    );
    res.materials.push(m);
    return m;
  });
  for (let i = 0; i < 3; i++) {
    const bx = -0.36 + i * 0.36;
    const p = addPart(res, g, new THREE.DodecahedronGeometry(0.26 + (i === 1 ? 0.04 : 0), 0), bushMats[i % 2], bx, 0.62, 0);
    p.scale.set(1.15, 0.85, 0.95);
    p.rotation.y = i * 0.9;
  }
  return g;
}

/** Electrical/telecom street utility cabinet. */
export function buildUtilityCabinet(res: TownResources, pal: TownPalette): THREE.Group {
  const g = new THREE.Group();
  addPart(res, g, makeChamferBox(0.95, 0.14, 0.48, 0.015), pal.concreteDark, 0, 0.07, 0);
  addPart(res, g, makeChamferBox(0.88, 1.15, 0.42, 0.02), pal.concrete, 0, 0.7, 0);
  addPart(res, g, makeChamferBox(0.92, 0.08, 0.46, 0.015), pal.steelDark, 0, 1.3, 0);
  addPart(res, g, new THREE.BoxGeometry(0.26, 0.08, 0.04), pal.postBlue, -0.18, 1.0, 0.22, false, false);
  addPart(res, g, new THREE.BoxGeometry(0.18, 0.04, 0.03), pal.postOrange, 0.18, 0.86, 0.22, false, false);
  return g;
}

/** Iconic Czech orange street postbox (Česká pošta). */
export function buildPostBox(res: TownResources, pal: TownPalette): THREE.Group {
  const g = new THREE.Group();
  addPart(res, g, new THREE.CylinderGeometry(0.04, 0.048, 0.95, 6), pal.steelDark, 0, 0.475, 0);
  addPart(res, g, makeChamferBox(0.42, 0.56, 0.28, 0.02), pal.postOrange, 0, 1.12, 0);
  addPart(res, g, makeChamferBox(0.45, 0.07, 0.32, 0.015), pal.steelDark, 0, 1.42, 0);
  addPart(res, g, new THREE.BoxGeometry(0.3, 0.05, 0.04), pal.castIron, 0, 1.24, 0.145, false, false);
  return g;
}

/** Multi-story stylized low-poly Czech town horizon skyline ring. */
export function buildHorizonTown(res: TownResources, pal: TownPalette): THREE.Group {
  const g = new THREE.Group();
  g.name = 'HorizonTownRing';

  const terraRoofMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({ color: 0xb8583c, roughness: 0.86, metalness: 0.0, flatShading: true }),
    { heightFog: true }
  );
  const slateRoofMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({ color: 0x4c5866, roughness: 0.82, metalness: 0.1, flatShading: true }),
    { heightFog: true }
  );
  const garageDoorMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({ color: 0x6f7f8c, roughness: 0.72, metalness: 0.22, flatShading: true }),
    { heightFog: true }
  );
  const distWinDarkMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({ color: 0x405060, roughness: 0.45, metalness: 0.2, flatShading: true }),
    { heightFog: true }
  );
  const distWinWarmMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffba5c,
    emissiveIntensity: 0.95,
    roughness: 0.35,
    flatShading: true,
  });
  res.materials.push(terraRoofMat, slateRoofMat, garageDoorMat, distWinDarkMat, distWinWarmMat);

  // 1. Tall distant plain-color low-poly Czech panelák blocks framing north & south skyline
  const towers: Array<{ x: number; z: number; w: number; h: number; d: number; wall: number; floors: number; cols: number; seed: number }> = [
    { x: -28, z: -48, w: 14, h: 12.5, d: 8, wall: 0xaab2b8, floors: 5, cols: 6, seed: 11 },
    { x: -4, z: -51, w: 18, h: 15.0, d: 9, wall: 0xc2b8a8, floors: 6, cols: 8, seed: 22 },
    { x: 20, z: -48, w: 15, h: 11.5, d: 8, wall: 0x9fb2b4, floors: 4, cols: 6, seed: 33 },
    { x: -28, z: 48, w: 13, h: 10.5, d: 8, wall: 0xb8ada0, floors: 4, cols: 5, seed: 44 },
    { x: -4, z: 51, w: 16, h: 13.5, d: 8, wall: 0xa8b4be, floors: 5, cols: 7, seed: 55 },
    { x: 20, z: 48, w: 14, h: 12.0, d: 8, wall: 0xc2b5a2, floors: 5, cols: 6, seed: 66 },
    { x: -55, z: -12, w: 10, h: 10.5, d: 13, wall: 0xaab2b8, floors: 4, cols: 5, seed: 77 },
    { x: 55, z: -13, w: 10, h: 11.5, d: 14, wall: 0xbab2a6, floors: 5, cols: 5, seed: 88 },
  ];
  for (let towerIndex = 0; towerIndex < towers.length; towerIndex++) {
    const t = towers[towerIndex];
    const mat = patchPbrMaterial(
      new THREE.MeshStandardMaterial({ color: t.wall, roughness: 0.9, metalness: 0.0, flatShading: true }),
      { heightFog: true }
    );
    res.materials.push(mat);

    // Close-range version keeps individual windows and roof equipment.
    const high = new THREE.Group();
    addPart(res, high, new THREE.BoxGeometry(t.w, t.h, t.d), mat, 0, t.h * 0.5, 0, false, true);

    // Windows face the town center. Coordinates are local to the LOD anchor.
    const facingZ = t.z < 0 ? t.d * 0.5 + 0.04 : -t.d * 0.5 - 0.04;
    const facingX = t.x < 0 ? t.w * 0.5 + 0.04 : -t.w * 0.5 - 0.04;
    const sideTower = Math.abs(t.x) >= 35;
    if (!sideTower) {
      for (let fl = 0; fl < t.floors; fl++) {
        for (let co = 0; co < t.cols; co++) {
          const lit = ((fl * 7 + co * 13 + t.seed) % 5) === 0;
          const wx = -t.w * 0.4 + (co / Math.max(1, t.cols - 1)) * (t.w * 0.8);
          const wy = 1.9 + fl * ((t.h - 2.6) / Math.max(1, t.floors - 1));
          addPart(
            res,
            high,
            new THREE.BoxGeometry(1.1, 0.95, 0.06),
            lit ? distWinWarmMat : distWinDarkMat,
            wx,
            wy,
            facingZ,
            false,
            false
          );
        }
      }
    } else {
      for (let fl = 0; fl < t.floors; fl++) {
        for (let co = 0; co < t.cols; co++) {
          const lit = ((fl * 5 + co * 11 + t.seed) % 5) === 0;
          const wz = -t.d * 0.38 + (co / Math.max(1, t.cols - 1)) * (t.d * 0.76);
          const wy = 1.9 + fl * ((t.h - 2.6) / Math.max(1, t.floors - 1));
          addPart(
            res,
            high,
            new THREE.BoxGeometry(0.06, 0.95, 1.1),
            lit ? distWinWarmMat : distWinDarkMat,
            facingX,
            wy,
            wz,
            false,
            false
          );
        }
      }
    }
    addPart(res, high, new THREE.BoxGeometry(t.w + 0.5, 0.4, t.d + 0.5), pal.concreteDark, 0, t.h + 0.2, 0, false, false);
    addPart(res, high, makeChamferBox(2.8, 1.55, 2.3, 0.08), pal.concreteDark, t.w * 0.18, t.h + 0.95, 0, false, false);
    addPart(res, high, new THREE.CylinderGeometry(0.05, 0.08, 2.4, 5), pal.steelDark, -t.w * 0.24, t.h + 1.4, 0, false, false);

    // Distant proxy preserves the skyline silhouette with only a few shadow-free meshes.
    const low = new THREE.Group();
    addPart(res, low, new THREE.BoxGeometry(t.w, t.h, t.d), mat, 0, t.h * 0.5, 0, false, false);
    addPart(res, low, new THREE.BoxGeometry(t.w + 0.5, 0.4, t.d + 0.5), pal.concreteDark, 0, t.h + 0.2, 0, false, false);
    addPart(res, low, new THREE.BoxGeometry(2.8, 1.2, 2.3), pal.concreteDark, t.w * 0.18, t.h + 0.8, 0, false, false);

    const towerLod = new THREE.LOD();
    towerLod.name = `HorizonTowerLOD_${towerIndex + 1}`;
    towerLod.position.set(t.x, 0, t.z);
    towerLod.autoUpdate = false;
    towerLod.addLevel(high, 0);
    towerLod.addLevel(low, 38);
    g.add(towerLod);
  }

  // 2. Traditional Czech pitched-roof townhouses with dormers (crisp solid colors)
  const houses: Array<{ x: number; z: number; w: number; h: number; d: number; wall: number; roof: THREE.Material }> = [
    { x: -33, z: -5.5, w: 8.5, h: 5.2, d: 6.5, wall: 0xd9c6aa, roof: terraRoofMat },
    { x: 33, z: -5.5, w: 9.0, h: 5.6, d: 6.5, wall: 0xcfc0ab, roof: slateRoofMat },
    { x: -34, z: 14.5, w: 8.2, h: 4.8, d: 6.4, wall: 0xbdc8ca, roof: terraRoofMat },
    { x: 34, z: 14.5, w: 8.8, h: 5.2, d: 6.6, wall: 0xd9ccb4, roof: terraRoofMat },
  ];
  for (const h of houses) {
    const wallMat = patchPbrMaterial(
      new THREE.MeshStandardMaterial({ color: h.wall, roughness: 0.9, metalness: 0.0, flatShading: true }),
      { heightFog: true }
    );
    res.materials.push(wallMat);
    addPart(res, g, new THREE.BoxGeometry(h.w, h.h, h.d), wallMat, h.x, h.h * 0.5, h.z, false, true);
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-h.d * 0.56, 0);
    roofShape.lineTo(h.d * 0.56, 0);
    roofShape.lineTo(0, 2.3);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: h.w + 0.45,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-(h.w + 0.45) * 0.5, 0, 0);
    addPart(res, g, roofGeo, h.roof, h.x, h.h, h.z, false, false);
    addPart(res, g, new THREE.BoxGeometry(0.68, 1.55, 0.68), pal.concreteDark, h.x + h.w * 0.2, h.h + 1.4, h.z - 0.8, false, false);
    addPart(res, g, new THREE.BoxGeometry(1.4, 1.1, 1.4), wallMat, h.x - h.w * 0.16, h.h + 0.72, h.z + h.d * 0.22, false, false);
  }

  // 3. Distant Czech town church / clock spire landmark with finial
  const spireX = 28;
  const spireZ = -34;
  const plasterMat = patchPbrMaterial(
    new THREE.MeshStandardMaterial({ color: 0xddd2bd, roughness: 0.9, metalness: 0.0, flatShading: true }),
    { heightFog: true }
  );
  res.materials.push(plasterMat);
  addPart(res, g, new THREE.BoxGeometry(4.2, 16.5, 4.2), plasterMat, spireX, 8.25, spireZ, false, false);
  addPart(res, g, new THREE.BoxGeometry(4.55, 0.45, 4.55), pal.concreteDark, spireX, 16.6, spireZ, false, false);
  addPart(res, g, new THREE.ConeGeometry(3.2, 7.6, 4), slateRoofMat, spireX, 20.5, spireZ, false, false);
  addPart(res, g, new THREE.CylinderGeometry(0.06, 0.08, 1.8, 4), pal.steelDark, spireX, 25.0, spireZ, false, false);
  addPart(res, g, new THREE.CircleGeometry(0.95, 8), pal.amberGlow, spireX, 14.5, spireZ + 2.12, false, false);

  // 4. Row of Czech brick courtyard garages behind Panelák A/Potraviny (matched to WORLD_PROP_BOXES)
  for (let i = 0; i < 4; i++) {
    const gx = -12 + i * 3.8;
    const gz = -16.5;
    addPart(res, g, makeChamferBox(3.6, 2.5, 4.8, 0.06), pal.concrete, gx, 1.25, gz, false, true);
    addPart(res, g, makeChamferBox(3.8, 0.18, 5.0, 0.04), pal.concreteDark, gx, 2.58, gz, false, false);
    addPart(res, g, new THREE.BoxGeometry(2.6, 2.0, 0.08), garageDoorMat, gx, 1.0, gz + 2.42, false, false);
  }

  // 5. Dense perimeter low-poly tree belt framing the entire town edge
  const beltSpots: Array<[number, number, 'green' | 'autumn' | 'conifer', number]> = [
    [-25, -14, 'green', 1.25], [-21, -18, 'autumn', 1.3], [-15, -20, 'conifer', 1.35],
    [6, -18, 'green', 1.3], [14, -19, 'autumn', 1.25], [24, -18, 'conifer', 1.4],
    [30, -14, 'green', 1.2], [-27, 20, 'autumn', 1.3], [-18, 22, 'conifer', 1.35],
    [-8, 22, 'green', 1.25], [4, 22, 'autumn', 1.3], [15, 22, 'conifer', 1.35],
    [25, 20, 'green', 1.25], [32, 18, 'autumn', 1.2], [-30, 0.0, 'green', 1.1],
    [30, 0.0, 'autumn', 1.15],
  ];
  // Shared shadow-free proxy geometry keeps distant tree variants inexpensive.
  const lowTreeTrunkGeo = new THREE.CylinderGeometry(0.13, 0.2, 2.25, 5);
  const lowTreeCanopyGeo = new THREE.IcosahedronGeometry(1.35, 0);
  const lowTreeConiferGeo = new THREE.ConeGeometry(1.22, 3.8, 6);
  res.geometries.push(lowTreeTrunkGeo, lowTreeCanopyGeo, lowTreeConiferGeo);
  const lowTreeLeafMats = {
    green: patchPbrMaterial(
      new THREE.MeshStandardMaterial({ color: 0x548b4f, roughness: 0.9, flatShading: true }),
      { heightFog: true, rimStrength: 0.16 }
    ),
    autumn: patchPbrMaterial(
      new THREE.MeshStandardMaterial({ color: 0xd96e32, roughness: 0.9, flatShading: true }),
      { heightFog: true, rimStrength: 0.16 }
    ),
    conifer: patchPbrMaterial(
      new THREE.MeshStandardMaterial({ color: 0x3b6e49, roughness: 0.9, flatShading: true }),
      { heightFog: true, rimStrength: 0.16 }
    ),
  };
  res.materials.push(lowTreeLeafMats.green, lowTreeLeafMats.autumn, lowTreeLeafMats.conifer);

  for (let i = 0; i < beltSpots.length; i++) {
    const [tx, tz, kind, sc] = beltSpots[i];
    const highTree = buildRealisticTree(res, pal, kind, i * 3.7 + 1.2, false);
    const lowTree = new THREE.Group();
    const trunk = new THREE.Mesh(lowTreeTrunkGeo, pal.trunk);
    trunk.position.y = 1.12;
    trunk.castShadow = false;
    trunk.receiveShadow = false;
    lowTree.add(trunk);

    if (kind === 'conifer') {
      const crown = new THREE.Mesh(lowTreeConiferGeo, lowTreeLeafMats.conifer);
      crown.position.y = 3.15;
      crown.castShadow = false;
      crown.receiveShadow = false;
      lowTree.add(crown);
    } else {
      const crown = new THREE.Mesh(lowTreeCanopyGeo, lowTreeLeafMats[kind]);
      crown.position.set(0, 3.15, 0);
      crown.scale.set(1.05, 0.9, 1.0);
      crown.castShadow = false;
      crown.receiveShadow = false;
      lowTree.add(crown);
    }

    const treeLod = new THREE.LOD();
    treeLod.name = `HorizonTreeLOD_${i + 1}`;
    treeLod.position.set(tx, 0, tz);
    treeLod.rotation.y = i * 1.4;
    treeLod.scale.setScalar(sc);
    treeLod.autoUpdate = false;
    treeLod.addLevel(highTree, 0);
    treeLod.addLevel(lowTree, 24);
    g.add(treeLod);
  }
  return g;
}
