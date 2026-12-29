import * as THREE from 'three';
import { COURSE, DISTRICT_BUILDING_DEFS, DISTRICT_CITY_BUILDINGS, DISTRICT_GARAGES, DISTRICT_PANELAKS, DISTRICT_PARKED_CARS, DISTRICT_PARKING_LOTS, DISTRICT_RECYCLING_STATIONS, DISTRICT_STREETS, DISTRICT_TREES, STREET_LAMP_PLACEMENTS, WORLD_BOUND_X, WORLD_BOUND_Z, type BuildingDef } from '../core/locomotion';
import { createPropPalette, createStreetLamp, type PropResources } from './proceduralProps';
import { patchPbrMaterial } from './shaderEnhancements';
import {
  buildBusShelter,
  buildCrosswalkSign,
  buildHorizonTown,
  buildParkedCar,
  buildPlanterBox,
  buildPostBox,
  buildRealisticTree,
  buildRecyclingBins,
  buildUtilityCabinet,
  createTownPalette,
  type TownResources,
} from './townArchitecture';
import {
  createHouseNumberTexture,
  createShopSignTexture,
} from './townTextures';

export interface OccluderHandle {
  center: THREE.Vector3;
  radius: number;
  materials: THREE.MeshStandardMaterial[];
  opacity: number;
}

export interface BuildingDoorVisual {
  def: BuildingDef;
  leafL: THREE.Group;
  leafR: THREE.Group;
  leafW: number;
  statusMat: THREE.MeshStandardMaterial;
  openAmount: number;
}

export interface DemoCourseHandles {
  group: THREE.Group;
  doorPivot: THREE.Group;
  leverPivot: THREE.Group;
  dummyPivot: THREE.Group;
  buttonCap: THREE.Mesh;
  buttonMat: THREE.MeshStandardMaterial;
  leverTipMat: THREE.MeshStandardMaterial;
  pickupCrate: THREE.Group;
  pickupHomePos: THREE.Vector3;
  buildingDoorL: THREE.Group;
  buildingDoorR: THREE.Group;
  buildingDoorStatusMat: THREE.MeshStandardMaterial;
  buildingDoors: BuildingDoorVisual[];
  buildingInteriorLights: THREE.PointLight[];
  occluders: OccluderHandle[];
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

/**
 * Rebuilt realistic Czech town / sídliště:
 * - Interlocking concrete paver sidewalks (zámková dlažba), wet worn asphalt road, granite cobble aprons, sewer grates & crosswalk signs
 * - 7 richly detailed buildings (4 paneláky with unique plaster/concrete finishes, rainwater downspouts, enamel house numbers, intercoms,
 *   multi-pane windows with blinds/plants/TV glow, gravel roofs & chimneys/antennas; 3 stocked enterable shops: POTRAVINY, PEKÁRNA, LÉKÁRNA)
 * - Street life infrastructure: MHD bus shelter, Czech recycling station, orange postbox, utility cabinet, slatted cast-iron benches,
 *   concrete planters, autumn & green branched street trees with iron grates, and 4 parked European cars/van
 * - Full 360° horizon skyline of distant multi-story paneláky, pitched-roof terracotta townhouses, garages, church clock tower & tree belt
 */
export function buildDemoCourse(_maxAnisotropy: number): DemoCourseHandles {
  const group = new THREE.Group();
  group.name = 'RealisticCzechTown';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const maxAniso = Math.min(8, Math.max(1, _maxAnisotropy));
  const trackAniso = <T extends THREE.Texture>(t: T): T => {
    t.anisotropy = maxAniso;
    textures.push(t);
    return t;
  };

  const propRes: PropResources = { geometries, materials, textures };
  const pal = createPropPalette(propRes);
  const townRes: TownResources = { geometries, materials, textures };
  const tPal = createTownPalette(townRes, maxAniso);

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true,
    receive = true,
    parent: THREE.Object3D = group
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };

  // --- Shared Crisp Plain-Color Flat-Shaded Low-Poly Materials ---
  const lp = (params: THREE.MeshStandardMaterialParameters, rim = 0.08) =>
    trackMat(
      patchPbrMaterial(new THREE.MeshStandardMaterial({ flatShading: true, ...params }), {
        heightFog: true,
        rimStrength: rim,
        rimPower: 3.1,
      })
    );

  const groundMat = lp({ color: 0x6f8e56, roughness: 0.94, metalness: 0.0 }, 0.0);
  const meadowPatchLight = lp({ color: 0x7f9f5f, roughness: 0.94, metalness: 0.0 }, 0.0);
  const meadowPatchDark = lp({ color: 0x5f7b48, roughness: 0.94, metalness: 0.0 }, 0.0);
  const asphaltMat = lp({ color: 0x414852, roughness: 0.88, metalness: 0.04 }, 0.0);
  const lanePaintMat = lp(
    { color: 0xede9de, roughness: 0.78, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 },
    0.0
  );
  const sidewalkMat = lp({ color: 0xc2beb2, roughness: 0.9, metalness: 0.0 }, 0.0);
  const cobbleMat = lp({ color: 0x91959c, roughness: 0.92, metalness: 0.02 }, 0.0);
  const curbMat = lp({ color: 0xa4a197, roughness: 0.88, metalness: 0.0 }, 0.06);
  const roofMat = lp({ color: 0x737982, roughness: 0.9, metalness: 0.04 }, 0.06);
  const plinthMat = lp({ color: 0x62676f, roughness: 0.9, metalness: 0.02 }, 0.04);
  const frameDarkMat = lp({ color: 0x2d3540, roughness: 0.62, metalness: 0.3 }, 0.18);
  const metalZincMat = lp({ color: 0xa9b3bd, roughness: 0.46, metalness: 0.55 }, 0.22);
  const woodMat = lp({ color: 0x9e6d44, roughness: 0.86, metalness: 0.0 }, 0.14);
  const pharmacyCrossMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x45eb9d, emissive: 0x16b56c, emissiveIntensity: 1.9, roughness: 0.22, flatShading: true })
  );
  const amberGlowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffe8b8, emissive: 0xffaa44, emissiveIntensity: 1.65, roughness: 0.22, flatShading: true })
  );
  const coolTubeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeafff9, emissive: 0xbff7e6, emissiveIntensity: 1.45, roughness: 0.22, flatShading: true })
  );

  // Clean solid-color faceted window panes (zero noisy bitmap textures)
  const winWarmMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe6b3, emissive: 0xffbe60, emissiveIntensity: 0.95, roughness: 0.28, flatShading: true }));
  const winAmberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffd599, emissive: 0xff9f40, emissiveIntensity: 0.82, roughness: 0.28, flatShading: true }));
  const winTvMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8fc3f2, emissive: 0x5598de, emissiveIntensity: 0.85, roughness: 0.26, flatShading: true }));
  const winCurtainMat = lp({ color: 0xebe6d9, roughness: 0.78, metalness: 0.0 }, 0.06);
  const winDarkMat = lp({ color: 0x314a63, roughness: 0.24, metalness: 0.28 }, 0.24);

  const shopDispMats = {
    potraviny: trackMat(new THREE.MeshStandardMaterial({ color: 0xf7e8c0, emissive: 0xffd98a, emissiveIntensity: 0.65, roughness: 0.28, flatShading: true })),
    pekarna: trackMat(new THREE.MeshStandardMaterial({ color: 0xfadcb3, emissive: 0xffbf6b, emissiveIntensity: 0.72, roughness: 0.28, flatShading: true })),
    lekarna: trackMat(new THREE.MeshStandardMaterial({ color: 0xd9f7ee, emissive: 0x9ef0d6, emissiveIntensity: 0.7, roughness: 0.26, flatShading: true })),
  };

  // --- 1. Ground Meadow Lot with clean plain-color low-poly grass blocks ---
  const groundMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(WORLD_BOUND_X * 2 + 24, WORLD_BOUND_Z * 2 + 24)),
    groundMat
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  for (const [gx, gz, gw, gd, light] of [
    [-19, -15, 11, 7, true],
    [9, -15, 14, 8, false],
    [22, -13, 9, 6, true],
    [-19, 14, 12, 8, false],
    [19, 16, 10, 7, true],
    [-4, 19, 13, 6, true],
    [-25, 0, 7, 12, true],
    [26, 0, 7, 12, false],
  ] as Array<[number, number, number, number, boolean]>) {
    addBox(gw, 0.012, gd, gx, 0.006, gz, light ? meadowPatchLight : meadowPatchDark, false, true);
  }

  // --- 2. Realistic 2-Lane Wet Asphalt Avenue, Paver Sidewalks, Granite Aprons & Crosswalks ---
  const road = COURSE.road;
  const swN = COURSE.sidewalkNorth;
  const swS = COURSE.sidewalkSouth;
  const roadLen = WORLD_BOUND_X * 2 + 16;

  addBox(roadLen, 0.05, road.width, 0, 0.0, road.centerZ, asphaltMat, false, true);
  // Subtle drainage curb strips + road lane markings (cleanly elevated above asphalt top 0.025 & AO 0.029)
  addBox(roadLen, 0.008, 0.11, 0, 0.041, road.zMin + 0.24, lanePaintMat, false, true);
  addBox(roadLen, 0.008, 0.11, 0, 0.041, road.zMax - 0.24, lanePaintMat, false, true);
  for (let dx = -WORLD_BOUND_X + 4; dx <= WORLD_BOUND_X - 4; dx += 4.2) {
    const nearCw = road.crosswalkXs.some((cx) => Math.abs(dx - cx) < road.crosswalkHalfX + 1.4);
    if (nearCw) continue;
    addBox(1.9, 0.008, 0.14, dx, 0.041, road.centerZ, lanePaintMat, false, true);
  }
  // Tactile yellow curb pads material (non-slip warning strips at crosswalk ends)
  const tactileMat = lp({ color: 0xe3b436, roughness: 0.88, metalness: 0.0 }, 0.08);
  // Zebra crosswalks, stop bars, tactile curb pads & IP 6 traffic signs (strictly clear of poles)
  for (const cx of road.crosswalkXs) {
    for (let s = 0; s < 6; s++) {
      const sz = road.zMin + 0.58 + s * 0.89;
      addBox(road.crosswalkHalfX * 2, 0.008, 0.44, cx, 0.042, sz, lanePaintMat, false, true);
    }
    // Crisp asphalt stop bars ahead of zebra stripes for both lanes
    addBox(0.32, 0.008, road.width * 0.42, cx - road.crosswalkHalfX - 1.55, 0.042, road.centerZ + 1.45, lanePaintMat, false, true);
    addBox(0.32, 0.008, road.width * 0.42, cx + road.crosswalkHalfX + 1.55, 0.042, road.centerZ - 1.45, lanePaintMat, false, true);
    // Cobblestone crosswalk approach aprons on sidewalks (top at 0.084, cleanly above sidewalk 0.080)
    addBox(3.4, 0.084, 1.35, cx, 0.042, road.zMin - 0.8, cobbleMat, false, true);
    addBox(3.4, 0.084, 1.35, cx, 0.042, road.zMax + 0.8, cobbleMat, false, true);
    // Tactile yellow warning pads flush on curb edge
    addBox(3.1, 0.012, 0.32, cx, 0.086, road.zMin - 0.22, tactileMat, false, true);
    addBox(3.1, 0.012, 0.32, cx, 0.086, road.zMax + 0.22, tactileMat, false, true);
    // Sign poles stay away from intersections where the north/south road must remain clear.
    if (!DISTRICT_STREETS.vertical.some((streetX) => Math.abs(streetX - cx) < 0.1)) {
      const signN = buildCrosswalkSign(townRes, tPal, 0);
      signN.position.set(cx + 1.95, 0.08, road.zMin - 0.48);
      group.add(signN);
      const signS = buildCrosswalkSign(townRes, tPal, Math.PI);
      signS.position.set(cx - 1.95, 0.08, road.zMax + 0.48);
      group.add(signS);
    }
  }
  // Subtle MHD bus bay dashed road marking beside shelter
  for (let bx = 11.4; bx <= 17.6; bx += 1.2) {
    addBox(0.75, 0.008, 0.12, bx, 0.042, road.zMin + 1.95, tactileMat, false, true);
  }
  for (const gx of [-14, -2.2, 10.5, 19]) {
    addBox(0.45, 0.014, 0.34, gx, 0.034, road.zMin + 0.18, tPal.castIron, false, true);
    addBox(0.45, 0.014, 0.34, gx + 1.2, 0.034, road.zMax - 0.18, tPal.castIron, false, true);
  }
  // Flush cast-iron utility manhole covers along the avenue (top ~0.038, cleanly between asphalt AO 0.029 and paint 0.041)
  const manholeGeo = trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.01, 16));
  const manholeRimGeo = trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.006, 16));
  for (const [mx, mz] of [[-11.2, 3.2], [-1.2, 5.4], [9.4, 3.3], [16.5, 5.2]]) {
    const rim = new THREE.Mesh(manholeRimGeo, curbMat);
    rim.position.set(mx, 0.031, mz);
    rim.receiveShadow = true;
    group.add(rim);
    const lid = new THREE.Mesh(manholeGeo, tPal.castIron);
    lid.position.set(mx, 0.033, mz);
    lid.receiveShadow = true;
    group.add(lid);
  }

  // Raised concrete curbs & interlocking paver sidewalks
  addBox(roadLen, 0.14, 0.22, 0, 0.07, road.zMin - 0.11, curbMat, true, true);
  addBox(roadLen, 0.14, 0.22, 0, 0.07, road.zMax + 0.11, curbMat, true, true);
  addBox(roadLen, 0.08, swN.zMax - swN.zMin - 0.22, 0, 0.04, (swN.zMin + swN.zMax - 0.22) * 0.5, sidewalkMat, false, true);
  addBox(roadLen, 0.08, swS.zMax - swS.zMin - 0.22, 0, 0.04, (swS.zMin + swS.zMax + 0.22) * 0.5, sidewalkMat, false, true);

  // Neighborhood grid: narrow residential streets with curbs, sidewalks and dashed center lines.
  // These dimensions are also consumed by locomotion and traffic surface sampling.
  const districtSpanX = WORLD_BOUND_X * 2;
  const districtSpanZ = WORLD_BOUND_Z * 2;
  const localRoadWidth = DISTRICT_STREETS.width;
  for (const z of DISTRICT_STREETS.horizontal) {
    addBox(districtSpanX, 0.05, localRoadWidth, 0, 0.0, z, asphaltMat, false, true);
    addBox(districtSpanX, 0.08, 0.16, 0, 0.04, z - localRoadWidth * 0.5, curbMat, true, true);
    addBox(districtSpanX, 0.08, 0.16, 0, 0.04, z + localRoadWidth * 0.5, curbMat, true, true);
    for (let x = -WORLD_BOUND_X + 4; x <= WORLD_BOUND_X - 4; x += 8) {
      addBox(3.2, 0.008, 0.08, x, 0.041, z, lanePaintMat, false, true);
    }
    addBox(districtSpanX, 0.08, DISTRICT_STREETS.sidewalkWidth, 0, 0.04, z - localRoadWidth * 0.5 - DISTRICT_STREETS.sidewalkWidth * 0.5, sidewalkMat, false, true);
    addBox(districtSpanX, 0.08, DISTRICT_STREETS.sidewalkWidth, 0, 0.04, z + localRoadWidth * 0.5 + DISTRICT_STREETS.sidewalkWidth * 0.5, sidewalkMat, false, true);
  }
  for (const x of DISTRICT_STREETS.vertical) {
    addBox(localRoadWidth, 0.05, districtSpanZ, x, 0.0, 0, asphaltMat, false, true);
    addBox(0.16, 0.08, districtSpanZ, x - localRoadWidth * 0.5, 0.04, 0, curbMat, true, true);
    addBox(0.16, 0.08, districtSpanZ, x + localRoadWidth * 0.5, 0.04, 0, curbMat, true, true);
    for (let z = -WORLD_BOUND_Z + 4; z <= WORLD_BOUND_Z - 4; z += 8) {
      addBox(0.08, 0.008, 3.2, x, 0.041, z, lanePaintMat, false, true);
    }
    addBox(DISTRICT_STREETS.sidewalkWidth, 0.08, districtSpanZ, x - localRoadWidth * 0.5 - DISTRICT_STREETS.sidewalkWidth * 0.5, 0.04, 0, sidewalkMat, false, true);
    addBox(DISTRICT_STREETS.sidewalkWidth, 0.08, districtSpanZ, x + localRoadWidth * 0.5 + DISTRICT_STREETS.sidewalkWidth * 0.5, 0.04, 0, sidewalkMat, false, true);
  }
  for (const z of DISTRICT_STREETS.horizontal) {
    for (const x of DISTRICT_STREETS.vertical) {
      for (let stripe = -2; stripe <= 2; stripe++) {
        addBox(0.28, 0.012, localRoadWidth - 0.55, x + stripe * 0.42, 0.042, z, lanePaintMat, false, true);
      }
      addBox(0.12, 0.012, localRoadWidth + 0.3, x - 1.65, 0.043, z, tactileMat, false, true);
      addBox(0.12, 0.012, localRoadWidth + 0.3, x + 1.65, 0.043, z, tactileMat, false, true);
    }
  }

  // The main avenue crosses every north/south connector; zebra stripes align with AI routes.
  for (const streetX of DISTRICT_STREETS.vertical) {
    for (let stripe = -2; stripe <= 2; stripe++) {
      addBox(localRoadWidth - 0.55, 0.012, 0.28, streetX, 0.044, COURSE.road.centerZ + stripe * 0.42, lanePaintMat, false, true);
    }
  }

  // Granite cobblestone parking aprons at west & east edges (outside active traffic lanes)
  addBox(8.2, 0.05, 8.8, -20.2, 0.025, -5.8, cobbleMat, false, true);
  addBox(7.2, 0.05, 8.8, 25.8, 0.025, -5.8, cobbleMat, false, true);
  addBox(7.6, 0.05, 6.2, -22.2, 0.025, 13.8, cobbleMat, false, true);
  addBox(7.6, 0.05, 6.2, 20.2, 0.025, 13.8, cobbleMat, false, true);

  // --- 3. Detailed Architectural Helpers ---
  const addWindow = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    w: number,
    h: number,
    mat: THREE.Material
  ) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    // Recessed dark frame surround
    addBox(w + 0.18, h + 0.18, 0.09, 0, 0, 0.015, frameDarkMat, false, false, wg);
    // Glass pane
    addBox(w, h, 0.05, 0, 0, 0.052, mat, false, false, wg);
    // Center mullion
    addBox(0.055, h, 0.075, 0, 0, 0.064, curbMat, false, false, wg);
    // Galvanized zinc sloping window sill
    addBox(w + 0.26, 0.075, 0.2, 0, -h * 0.5 - 0.08, 0.085, metalZincMat, true, true, wg);
    // Subtle header lintel
    addBox(w + 0.24, 0.08, 0.14, 0, h * 0.5 + 0.09, 0.045, plinthMat, false, false, wg);
    group.add(wg);
  };

  const addDownspout = (x: number, yTop: number, z: number) => {
    const pipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, yTop, 6)), metalZincMat);
    pipe.position.set(x, yTop * 0.5, z);
    pipe.castShadow = true;
    group.add(pipe);
    // Mounting bracket rings
    for (const by of [0.85, 2.0, yTop - 0.35]) {
      addBox(0.14, 0.04, 0.14, x, by, z, frameDarkMat, false, false);
    }
    // Bottom kick-out elbow
    addBox(0.09, 0.09, 0.24, x, 0.14, z + 0.08, metalZincMat, false, false);
  };

  const addHouseNumber = (x: number, y: number, z: number, rotY: number, num: string) => {
    const tex = trackTex(createHouseNumberTexture(num));
    const mat = trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
    const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.32, 0.04)), mat);
    plaque.position.set(x, y, z);
    plaque.rotation.y = rotY;
    group.add(plaque);
  };

  const addRoofEquipment = (cx: number, yTop: number, cz: number, bW: number, idx: number) => {
    // Concrete ventilation stack + metal cap
    addBox(1.4, 0.62, 0.9, cx - 1.1, yTop + 0.31, cz, plinthMat, true, true);
    addBox(1.56, 0.1, 1.04, cx - 1.1, yTop + 0.66, cz, metalZincMat, true, true);
    // Twin roof chimneys / ducts
    addBox(0.48, 0.88, 0.48, cx + bW * 0.22, yTop + 0.44, cz - 0.6, plinthMat, true, true);
    addBox(0.58, 0.08, 0.58, cx + bW * 0.22, yTop + 0.9, cz - 0.6, frameDarkMat, false, false);
    // TV antenna mast & satellite dish on residential buildings
    if (idx % 2 === 0) {
      const mx = cx - bW * 0.28;
      const mz = cz - 0.5;
      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.042, 2.35, 6)), metalZincMat);
      mast.position.set(mx, yTop + 1.18, mz);
      group.add(mast);
      addBox(1.0, 0.04, 0.04, mx, yTop + 1.85, mz, metalZincMat, false, false);
      addBox(0.72, 0.04, 0.04, mx, yTop + 2.15, mz, metalZincMat, false, false);
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 10, 8)), amberGlowMat);
      beacon.position.set(mx, yTop + 2.38, mz);
      group.add(beacon);
    } else {
      const sx = cx + bW * 0.1;
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.042, 0.72, 6)), frameDarkMat);
      pole.position.set(sx, yTop + 0.36, cz + 0.6);
      group.add(pole);
      const dish = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.06, 0.14, 8)), metalZincMat);
      dish.position.set(sx, yTop + 0.78, cz + 0.68);
      dish.rotation.x = Math.PI * 0.38;
      group.add(dish);
    }
  };

  // --- 4. Build ALL 7 Main Buildings with Authentic Czech Architecture ---
  const buildingDoors: BuildingDoorVisual[] = [];
  const buildingInteriorLights: THREE.PointLight[] = [];
  const occluders: OccluderHandle[] = [];

  const facadeColorById: Record<string, number> = {
    panelak_a: 0xd0c5b2,
    panelak_b: 0xbcc7c8,
    panelak_c: 0xb2c2b4,
    panelak_d: 0xd4b69b,
    shop_potraviny: 0xd9e1cd,
    shop_pekarna: 0xc77654,
    shop_lekarna: 0xdcece6,
  };
  const plinthColorById: Record<string, number> = {
    panelak_a: 0x7a6b60,
    panelak_b: 0x626c75,
    panelak_c: 0x5d6b62,
    panelak_d: 0x736053,
    shop_potraviny: 0x5f6b60,
    shop_pekarna: 0x6b4d3e,
    shop_lekarna: 0x5c706b,
  };
  const floorColorByKind: Record<string, number> = {
    panelak: 0xcac4b8,
    potraviny: 0xd8d3c8,
    pekarna: 0xc9ab88,
    lekarna: 0xe3eeea,
  };
  const houseNumberById: Record<string, string> = {
    panelak_a: '124',
    shop_potraviny: '126',
    shop_pekarna: '128',
    panelak_b: '130',
    panelak_c: '121',
    shop_lekarna: '123',
    panelak_d: '125',
  };

  for (let bi = 0; bi < COURSE.buildings.length; bi++) {
    const b = COURSE.buildings[bi];
    const bW = b.xMax - b.xMin;
    const bD = b.zMax - b.zMin;
    const bCX = (b.xMin + b.xMax) * 0.5;
    const bCZ = (b.zMin + b.zMax) * 0.5;
    const bT = b.wallThickness;
    const bH = b.height;
    const isShop = b.kind !== 'panelak';
    const frontIsSouth = b.doorSide === 'south';
    const frontZ = frontIsSouth ? b.zMax : b.zMin;
    const frontSign = frontIsSouth ? 1 : -1;
    const frontRotY = frontIsSouth ? 0 : Math.PI;
    const facadeHex = facadeColorById[b.id] ?? 0xd0c5b2;
    const plinthHex = plinthColorById[b.id] ?? 0x62676f;

    const wallMat = lp({ color: facadeHex, roughness: 0.88, metalness: 0.0 }, 0.08);
    const frontWallMat = lp({ color: facadeHex, roughness: 0.88, metalness: 0.0 }, 0.08);
    const bPlinthMat = lp({ color: plinthHex, roughness: 0.9, metalness: 0.0 }, 0.06);
    const bRoofMat = lp({ color: isShop ? 0x6c727a : 0x767c84, roughness: 0.9, metalness: 0.04 }, 0.06);

    // Clean plain-color interior floor slab (y top = 0.06, flush inside doorway)
    const innerFloorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: floorColorByKind[b.kind] ?? 0xcac4b8,
        roughness: b.kind === 'lekarna' ? 0.52 : 0.78,
        metalness: 0.02,
        flatShading: true,
      })
    );
    addBox(bW - 0.08, 0.06, bD - 0.08, bCX, 0.03, bCZ, innerFloorMat, false, true);

    // Exterior walls for all 7 enterable buildings (back wall butt-jointed between side walls)
    addBox(bT, bH, bD, b.xMin, bH * 0.5, bCZ, wallMat, true, true);
    addBox(bT, bH, bD, b.xMax, bH * 0.5, bCZ, wallMat, true, true);
    const backZ = frontIsSouth ? b.zMin : b.zMax;
    const backSign = frontIsSouth ? -1 : 1;
    addBox(bW - bT, bH, bT, bCX, bH * 0.5, backZ, wallMat, true, true);

    // Exterior-only plinth strips (ZERO bleed into interior rooms or coplanar overlaps!)
    addBox(0.08, 0.38, bD + 0.14, b.xMin - bT * 0.5 - 0.045, 0.19, bCZ, bPlinthMat, true, true);
    addBox(0.08, 0.38, bD + 0.14, b.xMax + bT * 0.5 + 0.045, 0.19, bCZ, bPlinthMat, true, true);
    addBox(bW + bT + 0.18, 0.38, 0.08, bCX, 0.19, backZ + backSign * (bT * 0.5 + 0.045), bPlinthMat, true, true);

    // Side & back exterior windows so every building reads brightly from all 4 isometric angles
    const winPool = [winWarmMat, winAmberMat, winTvMat, winCurtainMat, winDarkMat];
    if (!isShop) {
      addWindow(bCX - 2.0, 1.65, backZ + backSign * (bT * 0.5 + 0.015), frontRotY + Math.PI, 1.48, 1.12, winPool[(bi + 2) % winPool.length]);
      addWindow(bCX + 2.0, 1.65, backZ + backSign * (bT * 0.5 + 0.015), frontRotY + Math.PI, 1.48, 1.12, winPool[(bi + 3) % winPool.length]);
      addWindow(b.xMin - bT * 0.5 - 0.015, 1.65, bCZ, -Math.PI / 2, 1.4, 1.1, winWarmMat);
      addWindow(b.xMax + bT * 0.5 + 0.015, 1.65, bCZ, Math.PI / 2, 1.4, 1.1, winCurtainMat);
    }

    // Clean plain-color interior plaster liner walls & finished ceiling slab
    const innerHex =
      b.kind === 'panelak'
        ? 0xe8e0d2
        : b.kind === 'potraviny'
          ? 0xe5eee6
          : b.kind === 'pekarna'
            ? 0xf7e8d4
            : 0xecf7f3;
    const innerWallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: innerHex, roughness: 0.9, metalness: 0.0, flatShading: true })
    );
    const baseTrimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: b.kind === 'pekarna' ? 0x7d5130 : b.kind === 'lekarna' ? 0x2f7d6a : 0x625f58,
        roughness: 0.72,
        metalness: 0.04,
        flatShading: true,
      })
    );
    const ceilingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf7f4ed, roughness: 0.92, metalness: 0.0, flatShading: true })
    );

    const inOff = bT * 0.5 + 0.055;
    addBox(0.03, bH - 0.12, bD - bT - 0.08, b.xMin + inOff, bH * 0.5, bCZ, innerWallMat, false, true);
    addBox(0.03, bH - 0.12, bD - bT - 0.08, b.xMax - inOff, bH * 0.5, bCZ, innerWallMat, false, true);
    addBox(bW - bT - 0.08, bH - 0.12, 0.03, bCX, bH * 0.5, backZ - backSign * inOff, innerWallMat, false, true);
    // Baseboard trim inside walls
    addBox(0.03, 0.14, bD - bT - 0.12, b.xMin + inOff + 0.032, 0.13, bCZ, baseTrimMat, false, true);
    addBox(0.03, 0.14, bD - bT - 0.12, b.xMax - inOff - 0.032, 0.13, bCZ, baseTrimMat, false, true);
    addBox(bW - bT - 0.12, 0.14, 0.03, bCX, 0.13, backZ - backSign * (inOff + 0.032), baseTrimMat, false, true);
    // Finished interior ceiling (skipped on multi-story Panelák A/B so animated elevator shaft & cutaway floors stay open!)
    const isTallPanelak = b.id === 'panelak_a' || b.id === 'panelak_b';
    if (!isTallPanelak) {
      addBox(bW - bT - 0.1, 0.06, bD - bT - 0.1, bCX, bH - 0.05, bCZ, ceilingMat, false, true);
    }

    // Front wall split cleanly around automatic sliding double doors (butt-jointed, zero coplanar overlaps!)
    const dh = b.doorOpeningHalfWidth;
    const doorMinX = b.doorXCenter - dh;
    const doorMaxX = b.doorXCenter + dh;
    const innerLeftEdge = b.xMin + bT * 0.5;
    const innerRightEdge = b.xMax - bT * 0.5;
    const leftW = Math.max(0.05, doorMinX - innerLeftEdge);
    const rightW = Math.max(0.05, innerRightEdge - doorMaxX);
    addBox(leftW, bH, bT, innerLeftEdge + leftW * 0.5, bH * 0.5, frontZ, frontWallMat, true, true);
    addBox(rightW, bH, bT, doorMaxX + rightW * 0.5, bH * 0.5, frontZ, frontWallMat, true, true);
    const overH = bH - b.doorHeight;
    addBox(dh * 2, overH, bT, b.doorXCenter, b.doorHeight + overH * 0.5, frontZ, frontWallMat, true, true);

    // Interior plaster lining on front left/right/header walls (strictly non-overlapping!)
    const inLeftStart = b.xMin + inOff + 0.016;
    const inLeftEnd = doorMinX - 0.105;
    if (inLeftEnd - inLeftStart > 0.12) {
      addBox(inLeftEnd - inLeftStart, bH - 0.12, 0.03, (inLeftStart + inLeftEnd) * 0.5, bH * 0.5, frontZ - frontSign * inOff, innerWallMat, false, true);
    }
    const inRightStart = doorMaxX + 0.105;
    const inRightEnd = b.xMax - inOff - 0.016;
    if (inRightEnd - inRightStart > 0.12) {
      addBox(inRightEnd - inRightStart, bH - 0.12, 0.03, (inRightStart + inRightEnd) * 0.5, bH * 0.5, frontZ - frontSign * inOff, innerWallMat, false, true);
    }
    const overPlasterH = Math.max(0.08, overH - 0.16);
    addBox(dh * 2 + 0.21, overPlasterH, 0.03, b.doorXCenter, b.doorHeight + 0.13 + overPlasterH * 0.5, frontZ - frontSign * inOff, innerWallMat, false, true);

    // Exterior-only plinth on left/right front walls (stops cleanly outside dark door jambs!)
    const extPlinthLeftEnd = doorMinX - 0.108;
    const extPlinthLeftStart = b.xMin - bT * 0.5;
    if (extPlinthLeftEnd - extPlinthLeftStart > 0.2) {
      addBox(extPlinthLeftEnd - extPlinthLeftStart, 0.38, 0.08, (extPlinthLeftStart + extPlinthLeftEnd) * 0.5, 0.19, frontZ + frontSign * (bT * 0.5 + 0.045), bPlinthMat, false, true);
    }
    const extPlinthRightStart = doorMaxX + 0.108;
    const extPlinthRightEnd = b.xMax + bT * 0.5;
    if (extPlinthRightEnd - extPlinthRightStart > 0.2) {
      addBox(extPlinthRightEnd - extPlinthRightStart, 0.38, 0.08, (extPlinthRightStart + extPlinthRightEnd) * 0.5, 0.19, frontZ + frontSign * (bT * 0.5 + 0.045), bPlinthMat, false, true);
    }

    // Door threshold metal strip cleanly elevated above sidewalk (0.080) & interior floor (0.060)
    addBox(dh * 2 + 0.14, 0.026, bT + 0.2, b.doorXCenter, 0.073, frontZ, metalZincMat, false, true);

    // Door frame jambs & lintel wrap proudly around the cut-out opening (ZERO coplanar wall faces!)
    const jambH = b.doorHeight - 0.08;
    const jambY = 0.062 + jambH * 0.5;
    addBox(0.114, jambH, bT + 0.13, doorMinX - 0.045, jambY, frontZ, frameDarkMat);
    addBox(0.114, jambH, bT + 0.13, doorMaxX + 0.045, jambY, frontZ, frameDarkMat);
    addBox(dh * 2 + 0.28, 0.15, bT + 0.18, b.doorXCenter, b.doorHeight + 0.055, frontZ, frameDarkMat);
    if (!isShop) {
      // Legible residential entry: covered stoop, labelled portal, warm soffit light & intercom.
      const portalZ = frontZ + frontSign * 0.68;
      const portalWidth = 3.35;
      addBox(portalWidth, 0.18, 1.72, b.doorXCenter, b.doorHeight + 0.57, portalZ, curbMat, true, true);
      addBox(portalWidth, 0.26, 0.16, b.doorXCenter, b.doorHeight + 0.35, frontZ + frontSign * 1.48, bPlinthMat, true, true);
      addBox(0.15, 2.58, 0.15, b.doorXCenter - 1.48, 1.29, frontZ + frontSign * 1.38, curbMat, true, true);
      addBox(0.15, 2.58, 0.15, b.doorXCenter + 1.48, 1.29, frontZ + frontSign * 1.38, curbMat, true, true);
      // Flush exterior landing with two low, broad steps down toward the public sidewalk.
      addBox(3.55, 0.13, 1.12, b.doorXCenter, 0.105, frontZ + frontSign * 0.68, bPlinthMat, false, true);
      addBox(3.25, 0.10, 0.62, b.doorXCenter, 0.055, frontZ + frontSign * 1.38, curbMat, false, true);
      addBox(1.05, 0.055, 0.32, b.doorXCenter, b.doorHeight + 0.16, frontZ + frontSign * 1.44, amberGlowMat, false, false);

      const houseNumber = houseNumberById[b.id] ?? '101';
      const entrySignTex = trackAniso(
        createShopSignTexture(`VCHOD ${houseNumber}`, 'BYTY  •  SÍDLIŠTĚ', '#35434a', '#f5eee0', '#f2b84b')
      );
      const entrySignMat = trackMat(
        new THREE.MeshStandardMaterial({ map: entrySignTex, roughness: 0.62, metalness: 0.04, flatShading: true })
      );
      const entrySign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 0.58, 0.055)), entrySignMat);
      entrySign.position.set(b.doorXCenter, b.doorHeight + 0.69, frontZ + frontSign * 1.51);
      group.add(entrySign);

      // Czech intercom with a lit call button, fixed beside the door at reachable height.
      const intercomX = b.doorXCenter + frontSign * 0.36;
      const intercomZ = frontZ + frontSign * (bT * 0.5 + 0.095);
      addBox(0.24, 0.5, 0.09, intercomX, 1.48, intercomZ, frameDarkMat, false, false);
      addBox(0.13, 0.12, 0.045, intercomX, 1.59, intercomZ + frontSign * 0.055, metalZincMat, false, false);
      addBox(0.065, 0.065, 0.05, intercomX, 1.34, intercomZ + frontSign * 0.06, amberGlowMat, false, false);
    }

    // Status LED bar above doorway (amber closed, emerald open)
    const statusMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.45,
        roughness: 0.24,
        flatShading: true,
      })
    );
    addBox(1.05, 0.08, 0.08, b.doorXCenter, b.doorHeight + 0.46, frontZ + frontSign * 0.18, statusMat, false, false);
    addBox(1.05, 0.08, 0.08, b.doorXCenter, b.doorHeight + 0.46, frontZ - frontSign * 0.18, statusMat, false, false);

    // Twin sliding glass leaves tucked cleanly behind the interior plaster plane (zero z-fighting when sliding!)
    const leafW = dh - 0.02;
    const leafH = b.doorHeight - 0.08;
    const leafZ = frontZ - frontSign * (inOff + 0.052);
    const buildLeaf = (side: -1 | 1) => {
      const leaf = new THREE.Group();
      leaf.position.set(b.doorXCenter + side * (leafW * 0.5), leafH * 0.5 + 0.064, leafZ);
      addBox(leafW, 0.1, 0.052, 0, -leafH * 0.5 + 0.05, 0, frameDarkMat, true, true, leaf);
      addBox(leafW, 0.1, 0.052, 0, leafH * 0.5 - 0.05, 0, frameDarkMat, true, true, leaf);
      addBox(0.09, leafH - 0.2, 0.052, -leafW * 0.5 + 0.045, 0, 0, frameDarkMat, true, true, leaf);
      addBox(0.09, leafH - 0.2, 0.052, leafW * 0.5 - 0.045, 0, 0, frameDarkMat, true, true, leaf);
      const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW - 0.18, leafH - 0.2, 0.02)), pal.glassDark);
      leaf.add(glass);
      addBox(0.04, 0.34, 0.09, -side * (leafW * 0.5 - 0.14), 0.02, 0, metalZincMat, false, false, leaf);
      group.add(leaf);
      return leaf;
    };
    const leafL = buildLeaf(-1);
    const leafR = buildLeaf(1);
    buildingDoors.push({ def: b, leafL, leafR, leafW, statusMat, openAmount: 0 });

    // Interior recessed ceiling fixture + warm/clinical PointLight
    addBox(1.55, 0.06, 0.42, bCX, bH - 0.09, bCZ, frameDarkMat, false, false);
    addBox(1.38, 0.05, 0.3, bCX, bH - 0.12, bCZ, b.kind === 'lekarna' ? coolTubeMat : amberGlowMat, false, false);
    const pt = new THREE.PointLight(b.kind === 'lekarna' ? 0xe0fff4 : 0xffd08c, 10.5, 10.5, 1.6);
    pt.position.set(bCX, bH - 0.55, bCZ);
    group.add(pt);
    buildingInteriorLights.push(pt);

    // Front storefront windows
    const winZ = frontZ + frontSign * (bT * 0.5 + 0.01);
    if (isShop) {
      const dispMat = shopDispMats[b.kind as 'potraviny' | 'pekarna' | 'lekarna'];
      addWindow(b.xMin + 1.48, 1.46, winZ, frontRotY, 1.58, 1.42, dispMat);
      addWindow(b.xMax - 1.48, 1.46, winZ, frontRotY, 1.58, 1.42, dispMat);
      const inWinMat = b.kind === 'lekarna' ? coolTubeMat : amberGlowMat;
      addBox(1.48, 1.28, 0.028, b.xMin + 1.48, 1.46, frontZ - frontSign * (inOff + 0.045), inWinMat, false, false);
      addBox(1.48, 1.28, 0.028, b.xMax - 1.48, 1.46, frontZ - frontSign * (inOff + 0.045), inWinMat, false, false);
    } else {
      addWindow(b.xMin + 1.85, 1.62, winZ, frontRotY, 1.68, 1.22, winPool[bi % winPool.length]);
      addWindow(b.xMax - 1.85, 1.62, winZ, frontRotY, 1.68, 1.22, winPool[(bi + 1) % winPool.length]);
      addBox(1.58, 1.14, 0.028, b.xMin + 1.85, 1.62, frontZ - frontSign * (inOff + 0.045), amberGlowMat, false, false);
      addBox(1.58, 1.14, 0.028, b.xMax - 1.85, 1.62, frontZ - frontSign * (inOff + 0.045), amberGlowMat, false, false);
    }

    // Crisp low-poly interior furnishings synced strictly to COURSE interiorObstacles (ALL 7 buildings!)
    const goodColors = [0xd9534f, 0xe8a838, 0x4b8ec2, 0x52a36b, 0xf2e8cf];
    if (b.kind === 'panelak') {
      // Orientation-aware Czech residential lobby (works cleanly for south-facing A/B and north-facing C/D!)
      const mailObs = b.interiorObstacles[0];
      const benchObs = b.interiorObstacles[1];
      const potObs = b.interiorObstacles[2];
      const mailCX = (mailObs.xMin + mailObs.xMax) * 0.5;
      const mailCZ = (mailObs.zMin + mailObs.zMax) * 0.5;
      addBox(0.55, 1.5, 2.7, mailCX, 0.81, mailCZ, metalZincMat, true, true);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          addBox(0.04, 0.28, 0.52, mailCX + 0.28, 0.56 + r * 0.38, mailCZ - 0.94 + c * 0.62, frameDarkMat, false, false);
        }
      }
      const benchCX = (benchObs.xMin + benchObs.xMax) * 0.5;
      const benchCZ = (benchObs.zMin + benchObs.zMax) * 0.5;
      addBox(0.85, 0.08, 1.9, benchCX, 0.48, benchCZ, woodMat, true, true);
      addBox(0.75, 0.42, 0.1, benchCX, 0.27, benchCZ - 0.78, frameDarkMat, true, true);
      addBox(0.75, 0.42, 0.1, benchCX, 0.27, benchCZ + 0.78, frameDarkMat, true, true);
      // Wall notice board
      addBox(0.05, 0.9, 1.4, b.xMax - inOff - 0.045, 1.65, benchCZ, woodMat, false, false);
      addBox(0.025, 0.72, 1.18, b.xMax - inOff - 0.085, 1.65, benchCZ, ceilingMat, false, false);
      // Static fake elevator box removed — real animated multi-floor elevator cab & sliding doors live in apartmentsAndElevators.ts
      // Welcome doormat flush inside door + corner low-poly potted fern
      addBox(1.55, 0.016, 0.85, b.doorXCenter, 0.072, frontZ - frontSign * 0.95, baseTrimMat, false, true);
      const potCX = (potObs.xMin + potObs.xMax) * 0.5;
      const potCZ = (potObs.zMin + potObs.zMax) * 0.5;
      const pot = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 0.42, 7)),
        lp({ color: 0xb8663d, roughness: 0.84, metalness: 0.0 }, 0.1)
      );
      pot.position.set(potCX, 0.27, potCZ);
      group.add(pot);
      const fern = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(0.32, 0)),
        lp({ color: 0x4d8a50, roughness: 0.86, metalness: 0.0 }, 0.15)
      );
      fern.position.set(potCX, 0.68, potCZ);
      group.add(fern);
    } else if (b.kind === 'potraviny') {
      // Checkout counter + register + stocked low-poly grocery shelving
      addBox(3.85, 0.92, 0.72, -0.2, 0.52, -7.8, woodMat, true, true);
      addBox(3.92, 0.06, 0.78, -0.2, 0.98, -7.8, bPlinthMat, true, true);
      addBox(0.45, 0.34, 0.35, -1.3, 1.18, -7.8, frameDarkMat, false, false);
      addBox(0.32, 0.16, 0.04, -1.3, 1.24, -7.6, coolTubeMat, false, false);
      addBox(4.8, 2.25, 0.28, -0.1, 1.18, b.zMin + inOff + 0.14, frameDarkMat, false, true);
      for (let row = 0; row < 4; row++) {
        const sy = 0.56 + row * 0.48;
        addBox(4.65, 0.05, 0.32, -0.1, sy, b.zMin + inOff + 0.2, metalZincMat, false, false);
        for (let col = 0; col < 8; col++) {
          const gMat = lp({ color: goodColors[(row * 3 + col) % goodColors.length], roughness: 0.72, metalness: 0.0 }, 0.1);
          addBox(0.36, 0.26, 0.18, -2.0 + col * 0.54, sy + 0.15, b.zMin + inOff + 0.24, gMat, false, false);
        }
      }
      addBox(0.92, 2.05, 1.85, 2.7, 1.08, -5.85, metalZincMat, true, true);
      addBox(0.06, 1.68, 1.62, 2.23, 1.16, -5.85, coolTubeMat, false, false);
      addBox(0.44, 0.32, 0.34, -1.9, 0.22, -4.4, lp({ color: 0xc94238, roughness: 0.65, metalness: 0.0 }, 0.14), true, true);
    } else if (b.kind === 'pekarna') {
      addBox(4.6, 0.92, 0.72, 8.25, 0.52, -7.72, woodMat, true, true);
      addBox(4.65, 0.08, 0.78, 8.25, 0.98, -7.72, curbMat, true, true);
      addBox(2.8, 0.42, 0.48, 7.6, 1.23, -7.72, pal.glassDark, false, false);
      const breadMat = lp({ color: 0xd69447, roughness: 0.88, metalness: 0.0 }, 0.1);
      const darkBreadMat = lp({ color: 0x9b5d2b, roughness: 0.88, metalness: 0.0 }, 0.1);
      for (let bi2 = 0; bi2 < 5; bi2++) {
        const loaf = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.14, 0)), bi2 % 2 === 0 ? breadMat : darkBreadMat);
        loaf.scale.set(1.35, 0.72, 0.95);
        loaf.position.set(6.55 + bi2 * 0.52, 1.12, -7.72);
        group.add(loaf);
      }
      addBox(0.72, 0.46, 0.44, 9.85, 1.25, -7.72, frameDarkMat, false, false);
      addBox(0.56, 0.14, 0.46, 9.85, 1.38, -7.72, metalZincMat, false, false);
      addBox(3.6, 1.05, 0.06, 8.25, 2.15, b.zMin + inOff + 0.05, frameDarkMat, false, false);
      addBox(4.2, 0.06, 0.34, 8.25, 1.28, b.zMin + inOff + 0.2, woodMat, false, false);
      for (let bi2 = 0; bi2 < 6; bi2++) {
        const roll = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.13, 0)), breadMat);
        roll.scale.set(1.4, 0.75, 0.9);
        roll.position.set(6.5 + bi2 * 0.68, 1.4, b.zMin + inOff + 0.22);
        group.add(roll);
      }
    } else if (b.kind === 'lekarna') {
      const cleanWhiteMat = lp({ color: 0xeef7f3, roughness: 0.62, metalness: 0.0 }, 0.1);
      const mintAccentMat = lp({ color: 0x26997d, roughness: 0.62, metalness: 0.04 }, 0.14);
      addBox(5.1, 0.94, 0.74, -1.5, 0.53, 14.75, cleanWhiteMat, true, true);
      addBox(5.14, 0.08, 0.8, -1.5, 1.0, 14.75, mintAccentMat, true, true);
      addBox(0.42, 0.32, 0.28, -2.5, 1.2, 14.75, pharmacyCrossMat, false, false);
      addBox(0.48, 0.34, 0.08, -0.4, 1.21, 14.75, frameDarkMat, false, false);
      addBox(4.8, 2.25, 0.26, -1.5, 1.18, b.zMax - inOff - 0.14, cleanWhiteMat, false, true);
      for (let row = 0; row < 4; row++) {
        const sy = 0.58 + row * 0.48;
        addBox(4.65, 0.04, 0.3, -1.5, sy, b.zMax - inOff - 0.2, mintAccentMat, false, false);
        for (let col = 0; col < 8; col++) {
          const medMat = lp({ color: [0x2ea889, 0x3b7ec2, 0xe8f0ec, 0xe68a5c][(row + col) % 4], roughness: 0.68, metalness: 0.0 }, 0.1);
          addBox(0.32, 0.24, 0.16, -3.4 + col * 0.54, sy + 0.14, b.zMax - inOff - 0.22, medMat, false, false);
        }
      }
    }

    occluders.push({
      center: new THREE.Vector3(bCX, bH * 0.5, frontZ),
      radius: Math.max(bW, bD) * 0.55,
      materials: [frontWallMat, bRoofMat],
      opacity: 1,
    });

    // Flat roof, parapet & roof equipment (skipped on multi-story Panelák A/B — managed at y=10.5 with cutaway by apartmentsAndElevators.ts!)
    if (!isTallPanelak) {
      addBox(bW + 0.44, 0.2, bD + 0.44, bCX, bH + 0.1, bCZ, bRoofMat, true, true);
      addBox(bW + 0.36, 0.26, 0.16, bCX, bH + 0.33, b.zMin - 0.1, curbMat, true, true);
      addBox(bW + 0.36, 0.26, 0.16, bCX, bH + 0.33, b.zMax + 0.1, curbMat, true, true);
      addBox(0.16, 0.26, bD + 0.04, b.xMin - 0.1, bH + 0.33, bCZ, curbMat, true, true);
      addBox(0.16, 0.26, bD + 0.04, b.xMax + 0.1, bH + 0.33, bCZ, curbMat, true, true);
      addBox(bW + 0.42, 0.05, 0.22, bCX, bH + 0.485, b.zMin - 0.1, metalZincMat, false, false);
      addBox(bW + 0.42, 0.05, 0.22, bCX, bH + 0.485, b.zMax + 0.1, metalZincMat, false, false);
      addBox(0.22, 0.05, bD - 0.02, b.xMin - 0.1, bH + 0.485, bCZ, metalZincMat, false, false);
      addBox(0.22, 0.05, bD - 0.02, b.xMax + 0.1, bH + 0.485, bCZ, metalZincMat, false, false);
      addRoofEquipment(bCX, bH + 0.2, bCZ, bW, bi);
    }

    // Rainwater downspouts at building front corners + red Czech enamel house number plaque
    const pipeH = isTallPanelak ? 10.6 : bH + 0.2;
    addDownspout(b.xMin + 0.12, pipeH, frontZ + frontSign * (bT * 0.5 + 0.08));
    addDownspout(b.xMax - 0.12, pipeH, frontZ + frontSign * (bT * 0.5 + 0.08));
    addHouseNumber(
      b.doorXCenter - (b.doorOpeningHalfWidth + 0.46),
      2.18,
      frontZ + frontSign * (bT * 0.5 + 0.06),
      frontRotY,
      houseNumberById[b.id] ?? '101'
    );

    // Shop-specific geometric plain-color striped awning + crisp Czech fascia signboard
    if (isShop) {
      const cfg =
        b.kind === 'potraviny'
          ? { title: 'POTRAVINY', sub: 'NON-STOP • SMÍŠENÉ ZBOŽÍ', bg: '#1e633c', fg: '#f4fff2', acc: '#99edaa', c1: 0x2d7d52, c2: 0xf2efe7 }
          : b.kind === 'pekarna'
            ? { title: 'PEKÁRNA', sub: 'ČERSTVÉ PEČIVO • KÁVA', bg: '#7e3c14', fg: '#fff6db', acc: '#f5b856', c1: 0xb8542a, c2: 0xf6ead4 }
            : { title: 'LÉKÁRNA', sub: 'U NÁMĚSTÍ • ZDRAVÍ', bg: '#186358', fg: '#eafffa', acc: '#72f0c5', c1: 0x218574, c2: 0xf0f7f5 };

      const slatMatA = lp({ color: cfg.c1, roughness: 0.85, metalness: 0.0 }, 0.12);
      const slatMatB = lp({ color: cfg.c2, roughness: 0.85, metalness: 0.0 }, 0.12);
      const awningGroup = new THREE.Group();
      awningGroup.position.set(bCX, b.doorHeight + 0.2, frontZ + frontSign * 0.65);
      awningGroup.rotation.x = frontSign * 0.18;
      const numSlats = 9;
      const slatW = (bW - 0.36) / numSlats;
      for (let si = 0; si < numSlats; si++) {
        const sx = -(bW - 0.36) * 0.5 + slatW * (si + 0.5);
        addBox(slatW, 0.11, 1.15, sx, 0, 0, si % 2 === 0 ? slatMatA : slatMatB, true, true, awningGroup);
      }
      group.add(awningGroup);
      // Matching front valance bar
      for (let si = 0; si < numSlats; si++) {
        const sx = bCX - (bW - 0.36) * 0.5 + slatW * (si + 0.5);
        addBox(slatW, 0.18, 0.04, sx, b.doorHeight + 0.08, frontZ + frontSign * 1.18, si % 2 === 0 ? slatMatA : slatMatB, false, false);
      }
      // Warm festoon bistro bulbs tucked beneath bakery & grocery awnings
      if (b.kind === 'pekarna' || b.kind === 'potraviny') {
        const bulbGeo = trackGeo(new THREE.OctahedronGeometry(0.05, 0));
        const bulbCount = 7;
        for (let bi3 = 0; bi3 < bulbCount; bi3++) {
          const u = (bi3 / (bulbCount - 1)) - 0.5;
          const bulb = new THREE.Mesh(bulbGeo, amberGlowMat);
          bulb.position.set(bCX + u * (bW - 0.9), b.doorHeight - 0.02, frontZ + frontSign * 1.16);
          group.add(bulb);
        }
      }

      const signTex = trackAniso(createShopSignTexture(cfg.title, cfg.sub, cfg.bg, cfg.fg, cfg.acc));
      const signMat = trackMat(new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.72, roughness: 0.36, flatShading: true }));
      const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.82, 0.12)), signMat);
      signBoard.position.set(bCX, bH + 0.08, frontZ + frontSign * (bT * 0.5 + 0.16));
      signBoard.rotation.y = frontRotY;
      group.add(signBoard);

      if (b.kind === 'lekarna') {
        addBox(0.18, 0.72, 0.12, b.xMax - 0.35, bH + 0.85, frontZ - 0.25, pharmacyCrossMat, false, false);
        addBox(0.72, 0.18, 0.12, b.xMax - 0.35, bH + 0.85, frontZ - 0.25, pharmacyCrossMat, false, false);
      }
    }
  }

  // Four detached brick garages use the exact same footprints as the gameplay collision map.
  const garageWallMat = lp({ color: 0xb5a58e, roughness: 0.9, metalness: 0.0 }, 0.06);
  const garageDoorMat = lp({ color: 0x56616a, roughness: 0.64, metalness: 0.2 }, 0.12);
  const garageRoofMat = lp({ color: 0x6e7478, roughness: 0.87, metalness: 0.04 }, 0.06);
  for (const garage of DISTRICT_GARAGES) {
    const side = 0.16;
    const frontZ = garage.z - garage.depth * 0.5;
    const backZ = garage.z + garage.depth * 0.5;
    const shutterH = garage.height - 0.52;
    addBox(garage.width, 0.12, garage.depth, garage.x, 0.06, garage.z, plinthMat, true, true);
    addBox(side, garage.height, garage.depth, garage.x - garage.width * 0.5 + side * 0.5, garage.height * 0.5, garage.z, garageWallMat, true, true);
    addBox(side, garage.height, garage.depth, garage.x + garage.width * 0.5 - side * 0.5, garage.height * 0.5, garage.z, garageWallMat, true, true);
    addBox(garage.width - side * 2, garage.height, side, garage.x, garage.height * 0.5, backZ - side * 0.5, garageWallMat, true, true);
    addBox(garage.width, 0.52, side, garage.x, garage.height - 0.26, frontZ + side * 0.5, garageWallMat, true, true);
    addBox(garage.width + 0.24, 0.18, garage.depth + 0.24, garage.x, garage.height + 0.09, garage.z, garageRoofMat, true, true);
    addBox(garage.width - 0.38, shutterH, 0.055, garage.x, shutterH * 0.5 + 0.08, frontZ - 0.03, garageDoorMat, true, true);
    for (let rib = 1; rib <= 5; rib++) {
      addBox(garage.width - 0.42, 0.035, 0.065, garage.x, 0.08 + rib * (shutterH / 6), frontZ - 0.065, metalZincMat, false, false);
    }
    addBox(1.42, 0.34, 0.06, garage.x, garage.height - 0.28, frontZ - 0.11, frameDarkMat, false, false);
    const garageSign = trackAniso(createShopSignTexture(`GARÁŽ ${garage.id.slice(-1).padStart(2, '0')}`, 'SERVISNÍ DVŮR', '#35434a', '#f5eee0', '#f2b84b'));
    const garageSignMat = trackMat(new THREE.MeshStandardMaterial({ map: garageSign, roughness: 0.64, flatShading: true }));
    addBox(1.42, 0.34, 0.06, garage.x, garage.height - 0.28, frontZ - 0.12, garageSignMat, false, false);
  }

  // --- 5. Realistic Street Furniture, MHD Bus Shelter, Recycling Station & Signage ---
  // Slatted hardwood benches with scrolled cast-iron legs
  const addBench = (x: number, z: number, rotY = 0) => {
    const bg = new THREE.Group();
    bg.name = 'StreetBench';
    bg.position.set(x, 0.04, z);
    bg.rotation.y = rotY;
    for (const sz of [-0.14, 0, 0.14]) {
      addBox(1.56, 0.045, 0.11, 0, 0.44, sz, woodMat, true, true, bg);
    }
    for (const sy of [0.62, 0.76]) {
      addBox(1.56, 0.1, 0.045, 0, sy, -0.2, woodMat, true, true, bg);
    }
    for (const lx of [-0.64, 0.64]) {
      addBox(0.08, 0.44, 0.42, lx, 0.22, 0, tPal.castIron, true, true, bg);
      addBox(0.08, 0.4, 0.07, lx, 0.62, -0.18, tPal.castIron, true, true, bg);
    }
    group.add(bg);
  };
  addBench(-3.5, -1.25, 0);
  addBench(4.5, -1.25, 0);
  addBench(3.4, 9.65, Math.PI);
  addBench(-6.4, 9.65, Math.PI);

  // MHD Bus Stop Shelter tucked cleanly back on north-east sidewalk (outside wide promenade & crosswalk)
  const busShelter = buildBusShelter(townRes, tPal);
  busShelter.position.set(14.5, 0.04, -1.95);
  group.add(busShelter);

  // Iconic Czech separated waste recycling station (cleanly north of cobblestone apron)
  const recycling = buildRecyclingBins(townRes, tPal);
  recycling.position.set(-20.4, 0.0, -10.95);
  group.add(recycling);
  for (const station of DISTRICT_RECYCLING_STATIONS) {
    const bins = buildRecyclingBins(townRes, tPal);
    bins.position.set(station.x, 0.0, station.z);
    group.add(bins);
  }

  // Orange Czech street postbox (Česká pošta) near Panelák A entrance & utility cabinet near Pekárna
  const postBox = buildPostBox(townRes, tPal);
  postBox.name = 'StreetMailbox';
  postBox.position.set(-12.2, 0.08, -2.55);
  group.add(postBox);

  const utilBox = buildUtilityCabinet(townRes, tPal);
  utilBox.position.set(12.2, 0.08, -2.75);
  group.add(utilBox);

  // Cast-iron trash bins beside benches
  for (const [tx, tz] of [
    [-2.45, -1.25],
    [5.55, -1.25],
    [2.35, 9.65],
  ]) {
    const trash = new THREE.Group();
    trash.name = 'StreetTrashCan';
    trash.position.set(tx, 0, tz);
    addBox(0.32, 0.64, 0.32, 0, 0.4, 0, plinthMat, true, true, trash);
    addBox(0.38, 0.08, 0.38, 0, 0.74, 0, frameDarkMat, true, true, trash);
    group.add(trash);
  }

  // Concrete flower planters framing shop entries & sidewalks (strictly clear of benches, bins & utility cabinet)
  for (const [px, pz, aut] of [
    [-3.15, -3.0, true],
    [4.1, -3.0, false],
    [13.85, -3.0, true],
    [-8.25, 10.12, false],
    [0.85, 10.12, true],
    [16.2, 10.1, false],
  ] as Array<[number, number, boolean]>) {
    const planter = buildPlanterBox(townRes, tPal, aut);
    planter.name = 'StreetPlanter';
    planter.position.set(px, 0.08, pz);
    group.add(planter);
  }

  // Soft grounded baked contact shadow & linear wall-base AO beneath buildings, curbs, props & parked cars
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = 64;
  aoCanvas.height = 64;
  const aoCtx = aoCanvas.getContext('2d')!;
  const aoGrad = aoCtx.createRadialGradient(32, 32, 6, 32, 32, 32);
  aoGrad.addColorStop(0, 'rgba(20, 14, 24, 0.72)');
  aoGrad.addColorStop(0.62, 'rgba(20, 14, 24, 0.34)');
  aoGrad.addColorStop(1, 'rgba(20, 14, 24, 0.0)');
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 64, 64);
  const aoTex = trackTex(new THREE.CanvasTexture(aoCanvas));
  aoTex.needsUpdate = true;
  const aoMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  aoMat.userData.ps1Skip = true;

  // Linear baked AO gradient strip for building walls & sidewalk curb edges
  const stripCanvas = document.createElement('canvas');
  stripCanvas.width = 16;
  stripCanvas.height = 64;
  const sCtx = stripCanvas.getContext('2d')!;
  const sGrad = sCtx.createLinearGradient(0, 0, 0, 64);
  sGrad.addColorStop(0, 'rgba(22, 16, 26, 0.44)');
  sGrad.addColorStop(0.45, 'rgba(22, 16, 26, 0.16)');
  sGrad.addColorStop(1, 'rgba(22, 16, 26, 0.0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 16, 64);
  const stripTex = trackTex(new THREE.CanvasTexture(stripCanvas));
  stripTex.needsUpdate = true;
  const stripAoMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: stripTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  stripAoMat.userData.ps1Skip = true;

  const addGroundAo = (x: number, y: number, z: number, sx: number, sz: number, rotY = 0) => {
    const plane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(sx, sz)), aoMat);
    plane.rotation.x = -Math.PI / 2;
    plane.rotation.z = rotY;
    // Lift transparent baked AO above the receiving plane by a small, consistent
    // world-space bias. The old 5mm offsets were close enough to shimmer on distant
    // orthographic views and low-precision mobile depth buffers.
    plane.position.set(x, y + 0.012, z);
    plane.renderOrder = 1;
    group.add(plane);
  };
  const addStripAo = (x: number, y: number, z: number, width: number, depth: number, rotY = 0) => {
    const plane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, depth)), stripAoMat);
    plane.rotation.x = -Math.PI / 2;
    plane.rotation.z = rotY;
    // Lift transparent baked AO above the receiving plane by a small, consistent
    // world-space bias. The old 5mm offsets were close enough to shimmer on distant
    // orthographic views and low-precision mobile depth buffers.
    plane.position.set(x, y + 0.012, z);
    plane.renderOrder = 1;
    group.add(plane);
  };

  // Baked AO crevice strips hugging all 7 buildings (0.089, above cobble 0.084) & street curbs (0.029, above asphalt 0.025)
  for (const b of COURSE.buildings) {
    const bW = b.xMax - b.xMin;
    const bCX = (b.xMin + b.xMax) * 0.5;
    const frontIsSouth = b.doorSide === 'south';
    const frontZ = frontIsSouth ? b.zMax : b.zMin;
    const frontSign = frontIsSouth ? 1 : -1;
    addStripAo(bCX, 0.089, frontZ + frontSign * 0.55, bW + 0.6, 1.1, frontIsSouth ? 0 : Math.PI);
  }
  for (const b of DISTRICT_PANELAKS) {
    addGroundAo(b.x, 0.006, b.z, b.width + 2.4, b.depth + 2.1);
  }
  addStripAo(0, 0.029, road.zMin + 0.45, roadLen, 0.9, 0);
  addStripAo(0, 0.029, road.zMax - 0.45, roadLen, 0.9, Math.PI);

  addGroundAo(14.5, 0.089, -1.95, 4.4, 2.2); // MHD bus shelter
  addGroundAo(-20.4, 0.012, -10.95, 4.6, 1.9); // recycling station on meadow
  addGroundAo(-12.2, 0.089, -2.55, 0.95, 0.95); // postbox
  addGroundAo(12.2, 0.089, -2.75, 1.5, 1.1); // utility cabinet
  for (const [bx, bz] of [[-3.5, -1.25], [4.5, -1.25], [3.4, 9.65], [-6.4, 9.65]]) {
    addGroundAo(bx, 0.089, bz, 2.15, 0.98); // benches
  }
  for (const [tx, tz] of [[-2.45, -1.25], [5.55, -1.25], [2.35, 9.65]]) {
    addGroundAo(tx, 0.089, tz, 0.85, 0.85); // trash bins
  }
  for (const [px, pz] of [
    [-3.15, -3.0],
    [4.1, -3.0],
    [13.85, -3.0],
    [-8.25, 10.12],
    [0.85, 10.12],
    [16.2, 10.1],
  ]) {
    addGroundAo(px, 0.089, pz, 2.2, 1.3);
  }
  for (const [gx, gz] of [
    [-15.45, -5.8], [-17.0, -1.35], [-3.5, -10.8], [4.5, -10.8], [12.6, -10.8],
    [22.6, -3.8], [-19.8, 11.4], [-6.0, 15.2], [3.5, 14.8], [17.6, 11.8],
  ]) {
    addGroundAo(gx, 0.089, gz, 2.6, 2.6); // tree canopies / trunks
  }

  // 4 parked European cars & compact delivery van in cobblestone parking bays (zero lane blockage!)
  const parked1 = buildParkedCar(townRes, tPal, 0x3b5875, false); // blue Škoda-style sedan
  parked1.name = 'ParkedCar';
  parked1.position.set(-19.6, 0.05, -6.2);
  parked1.rotation.y = Math.PI * 0.5;
  group.add(parked1);
  addGroundAo(-19.6, 0.06, -6.2, 2.55, 4.7);

  const parked2 = buildParkedCar(townRes, tPal, 0x8f332c, false); // dark crimson hatchback
  parked2.name = 'ParkedCar2';
  parked2.position.set(-22.1, 0.05, -6.2);
  parked2.rotation.y = Math.PI * 0.5;
  group.add(parked2);
  addGroundAo(-22.1, 0.06, -6.2, 2.55, 4.7);

  const parkedVan = buildParkedCar(townRes, tPal, 0xd9d6ce, true); // white bakery delivery van
  parkedVan.position.set(25.6, 0.05, -5.8);
  parkedVan.rotation.y = -Math.PI * 0.5;
  group.add(parkedVan);
  addGroundAo(25.6, 0.06, -5.8, 2.65, 5.1);

  const parked4 = buildParkedCar(townRes, tPal, 0x4b5c4d, false); // dark moss estate car
  parked4.name = 'ParkedCar4';
  parked4.position.set(20.2, 0.05, 13.8);
  parked4.rotation.y = 0;
  group.add(parked4);
  addGroundAo(20.2, 0.06, 13.8, 4.7, 2.55);

  // Dedicated off-street parking pockets; positions are shared with collision and GPS.
  for (const lot of DISTRICT_PARKING_LOTS) {
    addBox(lot.width, 0.05, lot.depth, lot.x, 0.025, lot.z, cobbleMat, false, true);
    const lotCars = DISTRICT_PARKED_CARS.filter((car) =>
      Math.abs(car.x - lot.x) < lot.width * 0.5 + 2.1 &&
      Math.abs(car.z - lot.z) < lot.depth * 0.5
    );
    for (const car of lotCars) {
      const parked = buildParkedCar(townRes, tPal, car.color, false);
      parked.position.set(car.x, 0.05, car.z);
      group.add(parked);
      addGroundAo(car.x, 0.06, car.z, 2.5, 1.8);
      addBox(0.07, 0.012, lot.depth - 0.42, car.x + 2.45, 0.056, lot.z, lanePaintMat, false, false);
    }
  }

  // Reuse a single lamp mesh set across all sidewalk-safe placements.
  const streetLampTemplate = createStreetLamp(propRes, pal);
  for (const lpItem of STREET_LAMP_PLACEMENTS) {
    const lamp = streetLampTemplate.clone(true);
    lamp.position.set(lpItem.x, 0.04, lpItem.z);
    lamp.rotation.y = lpItem.rotY;
    group.add(lamp);
  }

  // Golden-hour Lumen-style indirect bounce lights (subtle warm sunlit wall/road bounce + cool sky shadow fill)
  const roadBounceW = new THREE.PointLight(0xffb866, 3.4, 19, 1.6);
  roadBounceW.position.set(-6.0, 3.8, 4.0);
  group.add(roadBounceW);
  const roadBounceE = new THREE.PointLight(0xffb058, 3.6, 19, 1.6);
  roadBounceE.position.set(6.5, 3.8, 4.0);
  group.add(roadBounceE);
  const shadowSkyFill = new THREE.PointLight(0x88b4ff, 2.8, 24, 1.6);
  shadowSkyFill.position.set(-10.0, 5.5, 11.5);
  group.add(shadowSkyFill);

  // Colored storefront & wall-bounce spill lights
  const potravinySpill = new THREE.PointLight(0xffd28a, 3.8, 11.5, 1.65);
  potravinySpill.position.set(0.5, 2.4, -1.8);
  group.add(potravinySpill);

  const pekarnaSpill = new THREE.PointLight(0xffae52, 4.2, 12.0, 1.65);
  pekarnaSpill.position.set(8.5, 2.4, -1.8);
  group.add(pekarnaSpill);

  const lekarnaSpill = new THREE.PointLight(0x52f2b0, 3.5, 11.0, 1.65);
  lekarnaSpill.position.set(-1.5, 2.4, 9.0);
  group.add(lekarnaSpill);

  const busSpill = new THREE.PointLight(0xffba66, 2.9, 9.5, 1.65);
  busSpill.position.set(14.5, 2.4, -1.1);
  group.add(busSpill);

  const westParkFill = new THREE.PointLight(0x8ab8ff, 2.5, 13.0, 1.65);
  westParkFill.position.set(-20.8, 4.2, -5.6);
  group.add(westParkFill);

  // Decorative scattered fallen autumn leaves resting flush along sidewalk edges (y = 0.085, zero collision / zero z-fight)
  const groundLeafGeo = trackGeo(new THREE.PlaneGeometry(0.16, 0.11));
  const groundLeafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide })
  );
  const groundLeafCount = 84;
  const groundLeaves = new THREE.InstancedMesh(groundLeafGeo, groundLeafMat, groundLeafCount);
  groundLeaves.receiveShadow = true;
  const _glMat = new THREE.Matrix4();
  const _glPos = new THREE.Vector3();
  const _glQuat = new THREE.Quaternion();
  const _glEuler = new THREE.Euler();
  const _glScale = new THREE.Vector3();
  const _glColor = new THREE.Color();
  const glPalette = [0xc96426, 0xe09a32, 0xa84724, 0xd4842c, 0x8d4c26];
  for (let i = 0; i < groundLeafCount; i++) {
    const h1 = Math.abs(Math.sin(i * 17.13 + 0.5) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 53.71 + 1.9) * 24634.6345) % 1;
    const h3 = Math.abs(Math.sin(i * 31.49 + 3.2) * 19532.1234) % 1;
    const north = i % 2 === 0;
    const lx = (h1 - 0.5) * 34;
    const lz = north ? -0.45 - h2 * 1.4 : 7.85 + h2 * 1.4;
    _glPos.set(lx, 0.085 + (i % 3) * 0.0005, lz);
    _glEuler.set(-Math.PI / 2, 0, h3 * Math.PI * 2);
    _glQuat.setFromEuler(_glEuler);
    const sc = 0.7 + h3 * 0.75;
    _glScale.set(sc, sc, 1);
    _glMat.compose(_glPos, _glQuat, _glScale);
    groundLeaves.setMatrixAt(i, _glMat);
    _glColor.setHex(glPalette[i % glPalette.length]);
    groundLeaves.setColorAt(i, _glColor);
  }
  groundLeaves.instanceMatrix.needsUpdate = true;
  if (groundLeaves.instanceColor) groundLeaves.instanceColor.needsUpdate = true;
  groundLeaves.computeBoundingSphere();
  group.add(groundLeaves);

  // Realistic branched town trees with sidewalk cast-iron tree grates
  const treeSpots: Array<[number, number, number, 'green' | 'autumn' | 'conifer', boolean]> = [
    [-15.45, -5.8, 1.05, 'autumn', false],
    [-17.0, -1.35, 0.92, 'green', true],
    [-3.5, -10.8, 1.05, 'green', false],
    [4.5, -10.8, 1.18, 'autumn', false],
    [12.6, -10.8, 1.0, 'green', false],
    [22.6, -3.8, 1.1, 'autumn', false],
    [-19.8, 11.4, 1.08, 'green', false],
    [-6.0, 15.2, 0.95, 'autumn', false],
    [3.5, 14.8, 1.15, 'green', false],
    [17.6, 11.8, 1.02, 'conifer', false],
    ...DISTRICT_TREES.map((tree, i): [number, number, number, 'green' | 'autumn' | 'conifer', boolean] => [
      tree.x, tree.z, tree.scale, i % 2 === 0 ? 'green' : 'autumn', true,
    ]),
  ];
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz, sc, kind, grate] = treeSpots[i];
    const tree = buildRealisticTree(townRes, tPal, kind, i * 2.13 + 0.7, grate);
    tree.position.set(tx, 0, tz);
    tree.rotation.y = i * 1.1;
    tree.scale.setScalar(sc);
    group.add(tree);
  }

  // Repeatable paneláky on residential parcels: base, readable storeys, balconies,
  // lit windows, roof plant and a sheltered street-facing entrance on every block.
  const districtWindows = [0x29323a, 0x38434a, 0xffdf9a, 0xe7c985].map((color, i) =>
    lp({ color, emissive: i > 1 ? color : 0x000000, emissiveIntensity: i > 1 ? 0.58 : 0, roughness: 0.5, metalness: 0.08 }, 0.04)
  );
  const balconyMat = lp({ color: 0x858d8b, roughness: 0.74, metalness: 0.16 }, 0.08);
  const districtAccent = lp({ color: 0xc87345, roughness: 0.76 }, 0.12);
  for (const b of DISTRICT_PANELAKS) {
    const def = DISTRICT_BUILDING_DEFS.find((candidate) => candidate.id === b.id)!;
    const floorH = 2.45;
    const buildingH = b.floors * floorH + 0.25;
    const frontIsSouth = def.doorSide === 'south';
    const faceZ = frontIsSouth ? def.zMax : def.zMin;
    const faceSign = frontIsSouth ? 1 : -1;
    const wallT = def.wallThickness;
    const doorHalf = def.doorOpeningHalfWidth;
    const wall = lp({ color: b.color, roughness: 0.92, metalness: 0.0 }, 0.11);
    const backZ = frontIsSouth ? def.zMin : def.zMax;
    // Four wall runs leave the entrance physically open for the animated sliding doors.
    addBox(wallT, buildingH, b.depth, def.xMin + wallT * 0.5, buildingH * 0.5, b.z, wall, true, true);
    addBox(wallT, buildingH, b.depth, def.xMax - wallT * 0.5, buildingH * 0.5, b.z, wall, true, true);
    addBox(b.width, buildingH, wallT, b.x, buildingH * 0.5, backZ, wall, true, true);
    const sideWallW = b.width * 0.5 - doorHalf;
    addBox(sideWallW, buildingH, wallT, b.x - b.width * 0.25 - doorHalf * 0.5, buildingH * 0.5, faceZ, wall, true, true);
    addBox(sideWallW, buildingH, wallT, b.x + b.width * 0.25 + doorHalf * 0.5, buildingH * 0.5, faceZ, wall, true, true);
    addBox(doorHalf * 2, buildingH - def.doorHeight, wallT, b.x, (buildingH + def.doorHeight) * 0.5, faceZ, wall, true, true);
    addBox(b.width - wallT * 2, 0.12, b.depth - wallT * 2, b.x, 0.0, b.z, tPal.concrete, false, true);
    addBox(b.width + 0.45, 0.28, b.depth + 0.42, b.x, buildingH + 0.14, b.z, tPal.concreteDark, true, true);
    addBox(b.width + 0.25, 0.17, b.depth + 0.22, b.x, 0.12, b.z, tPal.castIron, true, true);
    // Broad pastel stairwell bay on the entrance façade.
    addBox(1.25, buildingH - 0.55, 0.11, b.x, (buildingH - 0.55) * 0.5 + 0.27, faceZ + faceSign * 0.06, districtAccent, false, true);
    for (let floor = 0; floor < b.floors; floor++) {
      const y = 0.78 + floor * floorH;
      addBox(b.width + 0.16, 0.1, b.depth + 0.14, b.x, y + 0.48, b.z, tPal.concreteDark, false, true);
      for (let col = 0; col < 4; col++) {
        const wx = b.x - b.width * 0.37 + col * b.width * 0.247;
        const lit = ((floor * 13 + col * 7 + b.seed) % 6) < 2;
        const winMat = districtWindows[lit ? 2 + ((floor + col) % 2) : (floor + col) % 2];
        addBox(1.05, 1.1, 0.075, wx, y, faceZ + faceSign * 0.09, winMat, false, true);
        addBox(1.05, 1.1, 0.075, wx, y, backZ - faceSign * 0.09, winMat, false, true);
        if (floor > 0 && col % 2 === 0) {
          addBox(1.32, 0.12, 0.76, wx, y - 0.63, faceZ + faceSign * 0.39, tPal.concreteDark, true, true);
          addBox(1.3, 0.62, 0.075, wx, y - 0.31, faceZ + faceSign * 0.75, balconyMat, true, true);
        }
      }
      // Narrow side windows keep the return façades from reading as blank slabs.
      for (let col = 0; col < 2; col++) {
        const wz = b.z - b.depth * 0.26 + col * b.depth * 0.52;
        const mat = districtWindows[((floor + col + b.seed) % 5) === 0 ? 2 : 1];
        addBox(0.075, 0.95, 1.0, b.x + b.width * 0.5 + 0.06, y, wz, mat, false, true);
        addBox(0.075, 0.95, 1.0, b.x - b.width * 0.5 - 0.06, y, wz, mat, false, true);
      }
    }
    addBox(2.12, 0.12, 0.12, b.x, def.doorHeight + 0.11, faceZ + faceSign * 0.09, frameDarkMat, false, false);
    addBox(0.1, def.doorHeight, 0.12, b.x - 1.02, def.doorHeight * 0.5, faceZ + faceSign * 0.09, frameDarkMat, false, false);
    addBox(0.1, def.doorHeight, 0.12, b.x + 1.02, def.doorHeight * 0.5, faceZ + faceSign * 0.09, frameDarkMat, false, false);
    addBox(2.6, 0.18, 1.5, b.x, 2.3, faceZ + faceSign * 0.74, tPal.concreteDark, true, true);
    addBox(0.12, 1.48, 0.12, b.x - 1.14, 0.74, faceZ + faceSign * 0.75, frameDarkMat, true, true);
    addBox(0.12, 1.48, 0.12, b.x + 1.14, 0.74, faceZ + faceSign * 0.75, frameDarkMat, true, true);
    const lobbyBackZ = backZ + faceSign * 0.72;
    addBox(1.65, 2.02, 0.09, b.x, 1.12, lobbyBackZ, frameDarkMat, false, false);
    addBox(0.72, 1.76, 0.045, b.x - 0.43, 1.12, lobbyBackZ + faceSign * 0.06, districtWindows[1], false, false);
    addBox(0.72, 1.76, 0.045, b.x + 0.43, 1.12, lobbyBackZ + faceSign * 0.06, districtWindows[1], false, false);
    addBox(0.32, 0.46, 0.08, b.x + 1.55, 1.35, lobbyBackZ, tPal.steelDark, false, false);
    addBox(0.08, 0.1, 0.045, b.x + 1.55, 1.43, lobbyBackZ + faceSign * 0.05, tPal.amberGlow, false, false);
    const districtStatusMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.0, flatShading: true }));
    addBox(0.82, 0.07, 0.08, b.x, def.doorHeight + 0.32, faceZ + faceSign * 0.16, districtStatusMat, false, false);
    const leafW = doorHalf;
    const leafH = def.doorHeight - 0.08;
    const leafZ = faceZ - faceSign * (wallT * 0.5 + 0.05);
    const makeLeaf = (side: -1 | 1) => {
      const leaf = new THREE.Group();
      leaf.position.set(b.x + side * leafW * 0.5, leafH * 0.5, leafZ);
      addBox(leafW - 0.08, leafH - 0.08, 0.045, 0, 0, 0, districtWindows[0], false, false, leaf);
      addBox(0.055, leafH - 0.08, 0.055, side * (leafW * 0.5 - 0.055), 0, 0, frameDarkMat, false, false, leaf);
      group.add(leaf);
      return leaf;
    };
    const leafL = makeLeaf(-1);
    const leafR = makeLeaf(1);
    buildingDoors.push({ def, leafL, leafR, leafW, statusMat: districtStatusMat, openAmount: 0 });
    // Stairwell roof access and compact ventilation plant.
    addBox(2.2, 1.05, 2.0, b.x + b.width * 0.22, buildingH + 0.76, b.z, wall, true, true);
    addBox(0.65, 0.42, 0.65, b.x - b.width * 0.25, buildingH + 0.48, b.z - b.depth * 0.2, tPal.steelDark, false, true);
  }

  // Additional city fabric: distinct building typologies in the new outer districts.
  // These structures have matching solid colliders in DISTRICT_CITY_BUILDING_DEFS.
  const cityWindowMats = [
    lp({ color: 0x344653, roughness: 0.3, metalness: 0.2 }, 0.14),
    lp({ color: 0x6d8791, roughness: 0.28, metalness: 0.18 }, 0.16),
    lp({ color: 0xf3d49a, emissive: 0xf3b65e, emissiveIntensity: 0.48, roughness: 0.32 }, 0.12),
  ];
  const cityRoofMat = lp({ color: 0x505962, roughness: 0.88, metalness: 0.06 }, 0.05);
  const cityBaseMat = lp({ color: 0x686b69, roughness: 0.91, metalness: 0.02 }, 0.05);
  const cityAccentMats = [
    lp({ color: 0x8b9b8e, roughness: 0.78 }, 0.08),
    lp({ color: 0xb87951, roughness: 0.78 }, 0.1),
    lp({ color: 0x668d9a, roughness: 0.7 }, 0.12),
  ];

  for (const building of DISTRICT_CITY_BUILDINGS) {
    const { x, z, width, depth, floors, kind, color, seed } = building;
    const floorHeight = 2.7;
    const bodyHeight = floors * floorHeight;
    const frontZ = z + depth * 0.5 + 0.045;
    const wallMat = lp({ color, roughness: 0.9, metalness: 0.015 }, 0.07);
    const accentMat = cityAccentMats[seed % cityAccentMats.length];
    const isFamilyHome = kind === 'rodinny_dum';
    const isGarage = kind === 'garazovy_blok';
    const isIndustrial = kind === 'dilna' || kind === 'hala';

    addBox(width, bodyHeight, depth, x, bodyHeight * 0.5, z, wallMat, true, true);
    addBox(width + 0.3, 0.22, depth + 0.3, x, 0.11, z, cityBaseMat, true, true);

    if (isFamilyHome) {
      // Two visible sloped roof planes and a ridge make the detached houses read differently from paneláky.
      const roofLeft = addBox(width + 0.5, 0.2, depth * 0.72, x, bodyHeight + 0.95, z - depth * 0.22, cityRoofMat, true, true);
      roofLeft.rotation.x = -0.62;
      const roofRight = addBox(width + 0.5, 0.2, depth * 0.72, x, bodyHeight + 0.95, z + depth * 0.22, cityRoofMat, true, true);
      roofRight.rotation.x = 0.62;
      addBox(width + 0.58, 0.16, 0.22, x, bodyHeight + 1.65, z, cityRoofMat, true, true);
      addBox(0.58, 0.95, 0.58, x + width * 0.23, bodyHeight + 0.58, z - depth * 0.12, cityBaseMat, true, true);
    } else {
      addBox(width + 0.42, 0.28, depth + 0.42, x, bodyHeight + 0.14, z, cityRoofMat, true, true);
      if (kind === 'skola' || kind === 'kancelare' || kind === 'ordinace') {
        // Flat-roof civic buildings receive a small rooftop plant room.
        addBox(Math.min(3.2, width * 0.28), 0.9, Math.min(2.6, depth * 0.34), x - width * 0.22, bodyHeight + 0.72, z - depth * 0.12, cityBaseMat, true, true);
      }
    }

    // Front elevation: windows are laid out by floor and by the actual building width.
    const columns = Math.max(2, Math.floor(width / (kind === 'skola' ? 2.8 : 2.35)));
    const windowWidth = Math.min(1.35, (width - 1.4) / columns * 0.58);
    for (let floor = 0; floor < floors; floor++) {
      const windowY = 0.95 + floor * floorHeight;
      for (let column = 0; column < columns; column++) {
        const windowX = x - width * 0.39 + (column / Math.max(1, columns - 1)) * width * 0.78;
        const lit = ((seed + floor * 11 + column * 7) % 6) === 0;
        const windowMat = lit ? cityWindowMats[2] : cityWindowMats[(floor + column) % 2];
        if (!isGarage && !isIndustrial) {
          addBox(windowWidth, 1.15, 0.075, windowX, windowY, frontZ, windowMat, false, false);
          addBox(windowWidth + 0.08, 0.08, 0.12, windowX, windowY - 0.62, frontZ + 0.025, cityBaseMat, false, false);
        } else if (isIndustrial && floor === 0 && column % 2 === 0) {
          addBox(windowWidth * 0.82, 0.62, 0.075, windowX, 1.65, frontZ, cityWindowMats[0], false, false);
        }
      }
    }

    if (isGarage) {
      const doorCount = 3;
      for (let door = 0; door < doorCount; door++) {
        const doorX = x - width * 0.31 + door * width * 0.31;
        addBox(width * 0.24, 2.15, 0.09, doorX, 1.12, frontZ + 0.04, cityWindowMats[0], false, false);
        for (let rib = 0; rib < 5; rib++) {
          addBox(width * 0.22, 0.035, 0.11, doorX, 0.35 + rib * 0.36, frontZ + 0.095, cityBaseMat, false, false);
        }
      }
    } else {
      // Distinct entry portal, shallow canopy and façade marker for public-facing buildings.
      addBox(1.15, 2.15, 0.1, x, 1.12, frontZ + 0.055, cityWindowMats[0], false, false);
      addBox(2.0, 0.16, 0.95, x, 2.28, frontZ + 0.42, cityBaseMat, true, true);
      if (kind !== 'rodinny_dum') {
        addBox(Math.max(2.0, width * 0.55), 0.46, 0.09, x, bodyHeight * 0.72, frontZ + 0.06, accentMat, false, false);
      }
    }

    if (kind === 'skola') {
      // School wing and a modest front entrance canopy.
      addBox(width * 0.72, 0.16, 1.35, x, 2.48, frontZ + 0.66, accentMat, true, true);
      addBox(0.18, 2.6, 0.18, x - width * 0.39, 1.3, frontZ + 0.62, cityBaseMat, true, true);
      addBox(0.18, 2.6, 0.18, x + width * 0.39, 1.3, frontZ + 0.62, cityBaseMat, true, true);
    }
    if (isIndustrial) {
      addBox(width * 0.4, 2.5, 0.1, x, 1.28, frontZ + 0.06, cityBaseMat, false, false);
      addBox(0.65, 0.55, 0.65, x + width * 0.28, bodyHeight + 0.6, z - depth * 0.2, tPal.steelGalv, false, true);
    }
  }

  // --- 6. Full 360° Realistic Surrounding Czech Town Horizon Skyline ---
  const horizonTown = buildHorizonTown(townRes, tPal);
  group.add(horizonTown);

  // --- 7. Minimal Interactive Stations (unchanged exact coordinates) ---
  const buttonMat = trackMat(
    patchPbrMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.45,
        roughness: 0.38,
        flatShading: true,
      }),
      { heightFog: true, rimStrength: 0.45, rimPower: 2.5, rimTint: 0xffe08a }
    )
  );
  addBox(0.32, 1.25, 0.22, -7.8, 0.625, -3.1, frameDarkMat, true, true);
  const buttonCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.16)), buttonMat);
  buttonCap.position.set(-7.8, 0.96, -3.04);
  group.add(buttonCap);

  const leverTipMat = trackMat(
    patchPbrMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.45,
        roughness: 0.38,
        flatShading: true,
      }),
      { heightFog: true, rimStrength: 0.45, rimPower: 2.5, rimTint: 0xffe08a }
    )
  );
  // Grounded steel pedestal for the Pekárna bell/lever station
  addBox(0.18, 0.96, 0.16, 8.5, 0.52, -6.7, frameDarkMat, true, true);
  addBox(0.38, 0.06, 0.34, 8.5, 0.09, -6.7, plinthMat, true, true);
  addBox(0.4, 0.52, 0.22, 8.5, 1.15, -6.7, frameDarkMat, true, true);
  const leverPivot = new THREE.Group();
  leverPivot.position.set(8.5, 1.15, -6.58);
  addBox(0.05, 0.36, 0.05, 0, 0.16, 0, pal.steelMid, true, true, leverPivot);
  addBox(0.14, 0.1, 0.1, 0, 0.33, 0, leverTipMat, false, false, leverPivot);
  group.add(leverPivot);

  // Sidewalk top is at y=0.08 -> crate height 0.50 rests flush at center y=0.33
  const crateWoodMat = lp({ color: 0xb0794a, roughness: 0.86, metalness: 0.0 }, 0.32);
  const pickupHomePos = new THREE.Vector3(-1.4, 0.33, -2.8);
  const pickupCrate = new THREE.Group();
  pickupCrate.position.copy(pickupHomePos);
  addBox(0.54, 0.5, 0.54, 0, 0, 0, crateWoodMat, true, true, pickupCrate);
  addBox(0.56, 0.06, 0.12, 0, 0.24, 0, pal.amber, false, false, pickupCrate);
  group.add(pickupCrate);

  const primaryDoor = buildingDoors[0];
  return {
    group,
    doorPivot: new THREE.Group(),
    leverPivot,
    dummyPivot: new THREE.Group(),
    buttonCap,
    buttonMat,
    leverTipMat,
    pickupCrate,
    pickupHomePos,
    buildingDoorL: primaryDoor.leafL,
    buildingDoorR: primaryDoor.leafR,
    buildingDoorStatusMat: primaryDoor.statusMat,
    buildingDoors,
    buildingInteriorLights,
    occluders,
    disposables: { geometries, materials, textures },
  };
}
