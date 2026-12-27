import * as THREE from 'three';
import {
  APARTMENT_DEFS,
  ELEVATOR_FLOOR_HEIGHT,
  getActiveCutawayFloor,
  type ApartmentDef,
  type ElevatorFloor,
  type ElevatorState,
  type ElevatorSystemState,
} from '../core/elevatorSystem';
import { COURSE } from '../core/locomotion';
import { patchPbrMaterial } from './shaderEnhancements';

interface ElevatorVisual {
  buildingId: string;
  cabGroup: THREE.Group;
  cabDoorL: THREE.Mesh;
  cabDoorR: THREE.Mesh;
  landingDoors: Array<{ leafL: THREE.Mesh; leafR: THREE.Mesh; indicatorMat: THREE.MeshStandardMaterial }>;
  callLedMat: THREE.MeshStandardMaterial;
  cabLightMat: THREE.MeshStandardMaterial;
  floorReadoutTex: THREE.CanvasTexture;
  floorReadoutCtx: CanvasRenderingContext2D;
  lastReadoutFloor: number;
  lastReadoutDir: number;
  upperFloors: THREE.Group[]; // index 0 -> floor 1, index 1 -> floor 2
  upperFrontCutaways: THREE.Group[]; // south facade + balconies hidden during open dollhouse cutaway
  roofGroup: THREE.Group | null;
  lowerRoofSlab: THREE.Mesh | null;
}

export interface ApartmentsAndElevatorsVisuals {
  root: THREE.Group;
  sync: (
    sys: ElevatorSystemState,
    playerX: number,
    playerY: number,
    playerZ: number,
    elapsed: number
  ) => void;
  dispose: () => void;
}

function drawFloorReadout(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  floor: number,
  dir: number
) {
  ctx.fillStyle = '#14120f';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#3a332a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 60);
  const arrow = dir > 0 ? '▲' : dir < 0 ? '▼' : '·';
  ctx.fillStyle = dir === 0 ? '#78d892' : '#f2a22a';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${arrow} ${floor}`, 64, 34);
  tex.needsUpdate = true;
}

export function createApartmentsAndElevatorsVisuals(
  initial: ElevatorSystemState
): ApartmentsAndElevatorsVisuals {
  const root = new THREE.Group();
  root.name = 'ApartmentsAndElevators';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const lp = (params: THREE.MeshStandardMaterialParameters, rim = 0.1) =>
    tMat(
      patchPbrMaterial(new THREE.MeshStandardMaterial({ flatShading: true, ...params }), {
        heightFog: true,
        rimStrength: rim,
        rimPower: 3.0,
      })
    );

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    parent: THREE.Object3D,
    cast = true,
    receive = true
  ) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  };

  // Shared materials for elevators & furnished apartments
  const steelFrameMat = lp({ color: 0x2b313a, roughness: 0.45, metalness: 0.65 }, 0.22);
  const steelDoorMat = lp({ color: 0xb6bec6, roughness: 0.34, metalness: 0.78 }, 0.28);
  const shaftDarkMat = lp({ color: 0x16191e, roughness: 0.92, metalness: 0.1 }, 0.0);
  const cabWallMat = lp({ color: 0xd9d1c2, roughness: 0.58, metalness: 0.12 }, 0.1);
  const handrailMat = lp({ color: 0xdfe4ea, roughness: 0.28, metalness: 0.85 }, 0.3);
  const concreteMat = lp({ color: 0x9aa0a6, roughness: 0.88, metalness: 0.04 }, 0.06);
  const railMat = lp({ color: 0x3b4450, roughness: 0.58, metalness: 0.5 }, 0.18);
  const woodFloorMat = lp({ color: 0xb88f64, roughness: 0.78, metalness: 0.0 }, 0.04);
  const woodDarkMat = lp({ color: 0x704d2e, roughness: 0.82, metalness: 0.0 }, 0.08);
  const innerPlasterMat = lp({ color: 0xece5d8, roughness: 0.9, metalness: 0.0 }, 0.02);
  const whiteMat = lp({ color: 0xf4f1ea, roughness: 0.72, metalness: 0.0 }, 0.06);
  const tvScreenMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x8cc8f8,
      emissive: 0x4b9ae0,
      emissiveIntensity: 1.15,
      roughness: 0.25,
      flatShading: true,
    })
  );
  const warmLampMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c8,
      emissive: 0xffb852,
      emissiveIntensity: 1.55,
      roughness: 0.2,
      flatShading: true,
    })
  );
  const winGlassMat = lp({ color: 0x35506b, roughness: 0.2, metalness: 0.3 }, 0.22);
  const winWarmMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4b0,
      emissive: 0xffb958,
      emissiveIntensity: 0.88,
      roughness: 0.28,
      flatShading: true,
    })
  );
  const kitchenTopMat = lp({ color: 0xd0d4d8, roughness: 0.45, metalness: 0.18 }, 0.1);
  const flowerLeafMat = lp({ color: 0x4d8a50, roughness: 0.86, metalness: 0.0 }, 0.1);
  const flowerRedMat = lp({ color: 0xd94b3d, roughness: 0.78, metalness: 0.0 }, 0.12);

  // Resident silhouette helper inside furnished apartments
  const residentMeshes: Array<{ group: THREE.Group; baseYaw: number; phase: number }> = [];
  const buildMiniResident = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    coatHex: number,
    yaw: number,
    phase: number
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    const coat = lp({ color: coatHex, roughness: 0.82 }, 0.15);
    const pants = lp({ color: 0x2a3038, roughness: 0.86 }, 0.1);
    const skin = lp({ color: 0xecbda0, roughness: 0.82 }, 0.1);
    addBox(0.11, 0.7, 0.12, -0.08, 0.35, 0, pants, g);
    addBox(0.11, 0.7, 0.12, 0.08, 0.35, 0, pants, g);
    addBox(0.32, 0.52, 0.2, 0, 0.94, 0, coat, g);
    const head = new THREE.Mesh(tGeo(new THREE.DodecahedronGeometry(0.12, 0)), skin);
    head.position.set(0, 1.38, 0);
    g.add(head);
    parent.add(g);
    residentMeshes.push({ group: g, baseYaw: yaw, phase });
  };

  // Furnish one apartment unit cleanly inside its exact ApartmentDef bounds
  const buildApartmentInterior = (parent: THREE.Group, apt: ApartmentDef, floorBaseY: number) => {
    const cx = (apt.xMin + apt.xMax) * 0.5;
    const cz = (apt.zMin + apt.zMax) * 0.5;
    const w = apt.xMax - apt.xMin;
    const d = apt.zMax - apt.zMin;
    const y0 = floorBaseY + 0.08;
    const isWest = apt.side === 'west';

    const accentMat = lp({ color: apt.accentColor, roughness: 0.84 }, 0.12);
    const rugMat = lp({ color: apt.rugColor, roughness: 0.92 }, 0.04);

    // Parquet flooring + woven rug
    addBox(w, 0.06, d, cx, floorBaseY + 0.04, cz, woodFloorMat, parent, false, true);
    addBox(Math.min(2.1, w * 0.65), 0.025, Math.min(2.3, d * 0.45), cx, y0 + 0.015, cz + 0.35, rugMat, parent, false, true);

    // Bed tucked against back-outer corner
    const bedX = isWest ? apt.xMin + 0.85 : apt.xMax - 0.85;
    const bedZ = apt.zMin + 1.05;
    addBox(1.3, 0.32, 1.85, bedX, y0 + 0.16, bedZ, woodDarkMat, parent);
    addBox(1.2, 0.16, 1.72, bedX, y0 + 0.38, bedZ, whiteMat, parent);
    addBox(1.2, 0.08, 1.08, bedX, y0 + 0.47, bedZ + 0.32, accentMat, parent);
    addBox(0.9, 0.12, 0.38, bedX, y0 + 0.5, bedZ - 0.58, whiteMat, parent);

    // Sofa + coffee table + glowing TV unit
    const sofaX = cx;
    const sofaZ = apt.zMax - 1.15;
    addBox(1.65, 0.42, 0.68, sofaX, y0 + 0.21, sofaZ, accentMat, parent);
    addBox(1.65, 0.42, 0.18, sofaX, y0 + 0.56, sofaZ + 0.28, accentMat, parent);
    addBox(0.88, 0.32, 0.52, sofaX, y0 + 0.16, sofaZ - 0.92, woodDarkMat, parent);

    // TV console facing sofa
    addBox(1.05, 0.48, 0.38, sofaX, y0 + 0.24, sofaZ - 1.9, woodDarkMat, parent);
    addBox(0.86, 0.5, 0.05, sofaX, y0 + 0.72, sofaZ - 1.92, tvScreenMat, parent, false, false);

    // Compact kitchen counter OR study desk against opposite side wall
    const sideX = isWest ? apt.xMax - 0.42 : apt.xMin + 0.42;
    if (apt.style === 'study') {
      addBox(0.68, 0.72, 1.35, sideX, y0 + 0.36, apt.zMin + 1.5, woodDarkMat, parent);
      addBox(0.08, 0.42, 0.58, sideX, y0 + 0.95, apt.zMin + 1.5, tvScreenMat, parent, false, false);
    } else {
      addBox(0.62, 0.82, 1.65, sideX, y0 + 0.41, apt.zMin + 1.45, whiteMat, parent);
      addBox(0.66, 0.06, 1.7, sideX, y0 + 0.84, apt.zMin + 1.45, kitchenTopMat, parent);
    }

    // Warm standing floor lamp in corner
    const lampX = isWest ? apt.xMin + 0.36 : apt.xMax - 0.36;
    const lampZ = apt.zMax - 0.52;
    const pole = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.025, 0.04, 1.5, 6)), steelFrameMat);
    pole.position.set(lampX, y0 + 0.75, lampZ);
    parent.add(pole);
    const shade = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.26, 8)), warmLampMat);
    shade.position.set(lampX, y0 + 1.52, lampZ);
    parent.add(shade);

    // Interior dividing wall framing the elevator landing doorway
    const divX = isWest ? apt.xMax + 0.05 : apt.xMin - 0.05;
    addBox(0.12, 2.9, d * 0.48, divX, floorBaseY + 1.48, apt.zMin + d * 0.24, innerPlasterMat, parent, false, true);
    addBox(0.12, 2.9, d * 0.24, divX, floorBaseY + 1.48, apt.zMax - d * 0.12, innerPlasterMat, parent, false, true);
    addBox(0.16, 2.15, 0.08, divX, floorBaseY + 1.08, apt.zMin + d * 0.5, steelFrameMat, parent, false, false);

    // Subtle resident figure relaxing inside their flat!
    buildMiniResident(
      parent,
      apt.homeX,
      y0,
      apt.homeZ,
      apt.accentColor,
      isWest ? Math.PI * 0.4 : -Math.PI * 0.4,
      apt.ownerNpcId * 1.4
    );
  };

  const visualMap = new Map<string, ElevatorVisual>();

  const buildOnePanelakSystem = (el: ElevatorState) => {
    const bDef = COURSE.buildings.find((b) => b.id === el.buildingId);
    if (!bDef) return;

    const bW = bDef.xMax - bDef.xMin;
    const bD = bDef.zMax - bDef.zMin;
    const bCX = (bDef.xMin + bDef.xMax) * 0.5;
    const bCZ = (bDef.zMin + bDef.zMax) * 0.5;
    const isHeroNorth = el.buildingId === 'panelak_a' || el.buildingId === 'panelak_b';
    const facadeHex = el.buildingId === 'panelak_a' ? 0xd0c5b2 : el.buildingId === 'panelak_b' ? 0xbcc7c8 : el.buildingId === 'panelak_c' ? 0xb2c2b4 : 0xd4b69b;
    const facadeMat = lp({ color: facadeHex, roughness: 0.88, metalness: 0.0 }, 0.08);
    const bandMat = lp({ color: 0x8b867d, roughness: 0.9, metalness: 0.0 }, 0.04);

    // Digital readout canvas shared by elevator header
    const rCanvas = document.createElement('canvas');
    rCanvas.width = 128;
    rCanvas.height = 64;
    const rCtx = rCanvas.getContext('2d')!;
    const rTex = new THREE.CanvasTexture(rCanvas);
    rTex.colorSpace = THREE.SRGBColorSpace;
    textures.push(rTex);
    drawFloorReadout(rCtx, rTex, 0, 0);
    const readoutMat = tMat(
      new THREE.MeshBasicMaterial({ map: rTex })
    );

    const callLedMat = tMat(
      new THREE.MeshStandardMaterial({
        color: 0xf2a22a,
        emissive: 0xd97706,
        emissiveIntensity: 1.6,
        roughness: 0.25,
        flatShading: true,
      })
    );
    const cabLightMat = tMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff5dc,
        emissive: 0xffd585,
        emissiveIntensity: 1.8,
        roughness: 0.2,
        flatShading: true,
      })
    );

    // --- A. Illuminated Moving Elevator Cab ---
    const cabGroup = new THREE.Group();
    cabGroup.position.set(el.x, el.cabY, el.z);
    // Cab floor, roof, back & sides
    addBox(el.halfW * 2, 0.09, el.halfD * 2, 0, 0.06, 0, steelFrameMat, cabGroup, false, true);
    addBox(el.halfW * 2, 0.1, el.halfD * 2, 0, 2.52, 0, steelFrameMat, cabGroup, false, false);
    addBox(el.halfW * 2, 2.45, 0.08, 0, 1.3, -el.frontSign * (el.halfD - 0.04), cabWallMat, cabGroup, false, true);
    addBox(0.08, 2.45, el.halfD * 2, -el.halfW + 0.04, 1.3, 0, cabWallMat, cabGroup, false, true);
    addBox(0.08, 2.45, el.halfD * 2, el.halfW - 0.04, 1.3, 0, cabWallMat, cabGroup, false, true);
    // Warm ceiling fixture inside cab + safety handrail
    addBox(1.1, 0.04, 0.55, 0, 2.44, 0, cabLightMat, cabGroup, false, false);
    addBox(1.3, 0.045, 0.05, 0, 1.02, -el.frontSign * (el.halfD - 0.14), handrailMat, cabGroup, false, false);
    // Cab sliding steel double doors
    const cabDoorZ = el.frontSign * (el.halfD - 0.05);
    const cabDoorL = addBox(0.84, 2.26, 0.04, -0.43, 1.24, cabDoorZ, steelDoorMat, cabGroup, false, true);
    const cabDoorR = addBox(0.84, 2.26, 0.04, 0.43, 1.24, cabDoorZ, steelDoorMat, cabGroup, false, true);
    root.add(cabGroup);

    // --- B. Shaft Enclosure & Ground-Floor Lobby Portal + Call Button ---
    const shaftH = isHeroNorth ? ELEVATOR_FLOOR_HEIGHT * 3 + 0.5 : 3.4;
    addBox(el.halfW * 2 + 0.24, shaftH, 0.12, el.x, shaftH * 0.5, el.z - el.frontSign * (el.halfD + 0.08), shaftDarkMat, root, false, false);
    addBox(0.12, shaftH, el.halfD * 2 + 0.12, el.x - el.halfW - 0.08, shaftH * 0.5, el.z, shaftDarkMat, root, false, false);
    addBox(0.12, shaftH, el.halfD * 2 + 0.12, el.x + el.halfW + 0.08, shaftH * 0.5, el.z, shaftDarkMat, root, false, false);

    // Landing portals & sliding double doors for floor 0 (all 4 buildings) + floors 1 & 2 (hero north buildings)
    const landingDoors: ElevatorVisual['landingDoors'] = [];
    const maxLandings = isHeroNorth ? 3 : 1;
    for (let f = 0; f < 3; f++) {
      const fy = f * ELEVATOR_FLOOR_HEIGHT;
      const indMat = tMat(
        new THREE.MeshStandardMaterial({
          color: f === 0 ? 0x78d892 : 0xf2a22a,
          emissive: f === 0 ? 0x208048 : 0xb46210,
          emissiveIntensity: 1.4,
          roughness: 0.25,
          flatShading: true,
        })
      );
      if (f < maxLandings) {
        const doorZ = el.doorZ + el.frontSign * 0.08;
        // Steel frame around opening
        addBox(0.16, 2.38, 0.18, el.x - el.halfW - 0.04, fy + 1.24, doorZ, steelFrameMat, root, false, true);
        addBox(0.16, 2.38, 0.18, el.x + el.halfW + 0.04, fy + 1.24, doorZ, steelFrameMat, root, false, true);
        addBox(el.halfW * 2 + 0.24, 0.18, 0.2, el.x, fy + 2.48, doorZ, steelFrameMat, root, false, true);
        // Digital readout screen above elevator door
        const screen = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(0.68, 0.34)), readoutMat);
        screen.position.set(el.x, fy + 2.74, doorZ + el.frontSign * 0.11);
        if (el.frontSign < 0) screen.rotation.y = Math.PI;
        root.add(screen);
        // Call button panel beside door
        addBox(0.18, 0.42, 0.08, el.x + el.halfW + 0.26, fy + 1.25, doorZ + el.frontSign * 0.08, steelFrameMat, root, false, false);
        addBox(0.08, 0.08, 0.06, el.x + el.halfW + 0.26, fy + 1.28, doorZ + el.frontSign * 0.13, f === 0 ? callLedMat : indMat, root, false, false);

        const leafL = addBox(0.84, 2.24, 0.045, el.x - 0.43, fy + 1.18, doorZ, steelDoorMat, root, false, true);
        const leafR = addBox(0.84, 2.24, 0.045, el.x + 0.43, fy + 1.18, doorZ, steelDoorMat, root, false, true);
        landingDoors.push({ leafL, leafR, indicatorMat: indMat });
      } else {
        // Placeholder unseen meshes for lower south paneláky so indices align
        const dummyL = new THREE.Mesh();
        const dummyR = new THREE.Mesh();
        landingDoors.push({ leafL: dummyL, leafR: dummyR, indicatorMat: indMat });
      }
    }

    // --- C. Multi-Story Upper Apartment Floors (Hero Panelák A & B!) ---
    const upperFloors: THREE.Group[] = [];
    const upperFrontCutaways: THREE.Group[] = [];
    let roofGroup: THREE.Group | null = null;
    if (isHeroNorth) {
      const apts = APARTMENT_DEFS.filter((a) => a.buildingId === el.buildingId);
      for (const fl of [1, 2] as const) {
        const fg = new THREE.Group();
        fg.name = `${el.buildingId}_Floor_${fl}`;
        const frontCutaway = new THREE.Group();
        frontCutaway.name = `${el.buildingId}_Floor_${fl}_FrontCutaway`;
        fg.add(frontCutaway);
        const fy = fl * ELEVATOR_FLOOR_HEIGHT;
        const fH = ELEVATOR_FLOOR_HEIGHT;

        // Concrete structural slab band + elevator landing hallway floor
        addBox(bW + 0.26, 0.16, bD + 0.26, bCX, fy + 0.0, bCZ, bandMat, fg, true, true);
        // Exterior walls (back + left + right stay visible for dollhouse framing)
        addBox(bW, fH - 0.12, 0.22, bCX, fy + fH * 0.5, bDef.zMin, facadeMat, fg, true, true);
        addBox(0.22, fH - 0.12, bD, bDef.xMin, fy + fH * 0.5, bCZ, facadeMat, fg, true, true);
        addBox(0.22, fH - 0.12, bD, bDef.xMax, fy + fH * 0.5, bCZ, facadeMat, fg, true, true);
        // Front south facade + balconies (placed in frontCutaway so P1/P2 shows open furnished rooms!)
        addBox(bW, 1.05, 0.22, bCX, fy + 0.58, bDef.zMax, facadeMat, frontCutaway, true, true);
        addBox(bW, 0.65, 0.22, bCX, fy + fH - 0.34, bDef.zMax, facadeMat, frontCutaway, true, true);
        for (const wx of [bDef.xMin + 1.85, bDef.xMax - 1.85]) {
          addBox(1.82, 1.65, 0.06, wx, fy + 1.92, bDef.zMax + 0.08, (wx + fl) % 2 === 0 ? winWarmMat : winGlassMat, frontCutaway, false, false);
          addBox(0.08, 1.72, 0.14, wx, fy + 1.92, bDef.zMax + 0.1, steelFrameMat, frontCutaway, false, false);
          // South-facing Czech recessed balcony with railing & flower box!
          addBox(2.25, 0.14, 0.95, wx, fy + 0.08, bDef.zMax + 0.55, concreteMat, frontCutaway, true, true);
          addBox(2.25, 0.06, 0.06, wx, fy + 1.04, bDef.zMax + 0.98, railMat, frontCutaway, true, false);
          for (const rx of [-1.05, -0.35, 0.35, 1.05]) {
            addBox(0.05, 0.96, 0.05, wx + rx, fy + 0.56, bDef.zMax + 0.98, railMat, frontCutaway, false, false);
          }
          addBox(1.05, 0.18, 0.22, wx, fy + 0.98, bDef.zMax + 0.95, woodDarkMat, frontCutaway, false, false);
          addBox(0.92, 0.16, 0.18, wx, fy + 1.12, bDef.zMax + 0.95, flowerLeafMat, frontCutaway, false, false);
          addBox(0.24, 0.12, 0.12, wx - 0.24, fy + 1.2, bDef.zMax + 0.95, flowerRedMat, frontCutaway, false, false);
          addBox(0.24, 0.12, 0.12, wx + 0.24, fy + 1.2, bDef.zMax + 0.95, flowerRedMat, frontCutaway, false, false);
        }

        // Front central mullions flanking stairwell window
        addBox(0.55, 1.75, 0.22, bDef.xMin + 0.35, fy + 1.92, bDef.zMax, facadeMat, frontCutaway, true, true);
        addBox(0.55, 1.75, 0.22, bDef.xMax - 0.35, fy + 1.92, bDef.zMax, facadeMat, frontCutaway, true, true);
        addBox(1.2, 1.65, 0.06, bCX, fy + 1.92, bDef.zMax + 0.08, winWarmMat, frontCutaway, false, false);

        // Populate every furnished NPC apartment belonging to this floor!
        const floorApts = apts.filter((a) => a.floor === fl);
        for (const apt of floorApts) {
          buildApartmentInterior(fg, apt, fy);
        }

        root.add(fg);
        upperFloors.push(fg);
        upperFrontCutaways.push(frontCutaway);
      }

      // Rooftop cap + concrete parapet + iconic Czech panelák elevator machine room penthouse
      roofGroup = new THREE.Group();
      const ry = ELEVATOR_FLOOR_HEIGHT * 3;
      addBox(bW + 0.44, 0.24, bD + 0.44, bCX, ry + 0.12, bCZ, concreteMat, roofGroup, true, true);
      addBox(bW + 0.4, 0.32, 0.18, bCX, ry + 0.4, bDef.zMin - 0.08, bandMat, roofGroup, true, true);
      addBox(bW + 0.4, 0.32, 0.18, bCX, ry + 0.4, bDef.zMax + 0.08, bandMat, roofGroup, true, true);
      addBox(0.18, 0.32, bD + 0.04, bDef.xMin - 0.08, ry + 0.4, bCZ, bandMat, roofGroup, true, true);
      addBox(0.18, 0.32, bD + 0.04, bDef.xMax + 0.08, ry + 0.4, bCZ, bandMat, roofGroup, true, true);
      // Elevator machine room penthouse right above the shaft!
      addBox(2.5, 2.05, 2.4, el.x, ry + 1.24, el.z, facadeMat, roofGroup, true, true);
      addBox(2.72, 0.18, 2.62, el.x, ry + 2.32, el.z, concreteMat, roofGroup, true, true);
      addBox(0.9, 0.55, 0.08, el.x, ry + 1.65, el.z + 1.22, steelFrameMat, roofGroup, false, false);
      root.add(roofGroup);
    }

    visualMap.set(el.buildingId, {
      buildingId: el.buildingId,
      cabGroup,
      cabDoorL,
      cabDoorR,
      landingDoors,
      callLedMat,
      cabLightMat,
      floorReadoutTex: rTex,
      floorReadoutCtx: rCtx,
      lastReadoutFloor: -1,
      lastReadoutDir: 99,
      upperFloors,
      upperFrontCutaways,
      roofGroup,
      lowerRoofSlab: null,
    });
  };

  for (const el of Object.values(initial.elevators)) {
    buildOnePanelakSystem(el);
  }

  return {
    root,
    sync(sys, playerX, playerY, playerZ, elapsed) {
      for (const el of Object.values(sys.elevators)) {
        const v = visualMap.get(el.buildingId);
        if (!v) continue;

        // Vertical cab travel
        v.cabGroup.position.set(el.x, el.cabY, el.z);
        const cabSlide = el.doorOpen * 0.78;
        v.cabDoorL.position.x = -0.43 - cabSlide;
        v.cabDoorR.position.x = 0.43 + cabSlide;

        // Per-floor landing doors synced to physics
        for (let f = 0; f < v.landingDoors.length; f++) {
          const ld = v.landingDoors[f];
          const open = el.landingDoorOpen[f] ?? 0;
          const slide = open * 0.78;
          ld.leafL.position.x = el.x - 0.43 - slide;
          ld.leafR.position.x = el.x + 0.43 + slide;
          const isCabHere = el.currentFloor === f && el.phase !== 'moving';
          ld.indicatorMat.color.setHex(isCabHere ? 0x78d892 : 0xf2a22a);
          ld.indicatorMat.emissive.setHex(isCabHere ? 0x208048 : 0xb46210);
        }

        const isOpen = el.doorOpen > 0.2;
        v.callLedMat.color.setHex(isOpen ? 0x78d892 : 0xf2a22a);
        v.callLedMat.emissive.setHex(isOpen ? 0x16a34a : 0xd97706);

        if (v.lastReadoutFloor !== el.currentFloor || v.lastReadoutDir !== el.direction) {
          v.lastReadoutFloor = el.currentFloor;
          v.lastReadoutDir = el.direction;
          drawFloorReadout(v.floorReadoutCtx, v.floorReadoutTex, el.currentFloor, el.direction);
        }

        // Smart isometric dollhouse cutaway: reveal active floor cleanly inside Panelák A & B!
        if (v.upperFloors.length > 0) {
          const bDef = COURSE.buildings.find((b) => b.id === el.buildingId);
          const cutFloor: ElevatorFloor | null =
            sys.inspectFloorOverride !== null
              ? sys.inspectFloorOverride.floor
              : bDef
                ? getActiveCutawayFloor(sys, el.buildingId, playerX, playerY, playerZ, bDef.xMin, bDef.xMax, bDef.zMin, bDef.zMax)
                : null;
          if (cutFloor === null) {
            v.upperFloors[0].visible = true;
            v.upperFloors[1].visible = true;
            v.upperFrontCutaways[0].visible = true;
            v.upperFrontCutaways[1].visible = true;
            if (v.roofGroup) v.roofGroup.visible = true;
          } else {
            v.upperFloors[0].visible = cutFloor >= 1;
            v.upperFloors[1].visible = cutFloor >= 2;
            // Drop front facade wall & balconies on the inspected floor so furnished apartments read cleanly!
            v.upperFrontCutaways[0].visible = cutFloor > 1;
            v.upperFrontCutaways[1].visible = cutFloor > 2;
            if (v.roofGroup) v.roofGroup.visible = false;
          }
        }
      }

      // Gentle alive idle sway for residents inside the furnished apartments
      for (const r of residentMeshes) {
        r.group.rotation.y = r.baseYaw + Math.sin(elapsed * 0.9 + r.phase) * 0.14;
      }
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
