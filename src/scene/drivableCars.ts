import * as THREE from 'three';
import {
  CITY_RACE_CHECKPOINTS,
  CITY_RING_ROAD,
  VEHICLE_SPECS,
  type VehicleId,
  type VehicleSpec,
  type VehicleSystemState,
} from '../core/vehicleSystem';
import { COURSE } from '../core/locomotion';
import { patchPbrMaterial } from './shaderEnhancements';
import { createBitmapPaletteTexture } from './bitmapMaterials';

interface DrivableCarVisual {
  id: VehicleId;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheels: THREE.Group[]; // pivot group (rotation.y = steerAngle)
  spinWheels: THREE.Object3D[]; // mesh group (rotation.z = -wheelSpin)
  brakeLightMat: THREE.MeshStandardMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  reverseLightMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  headlightSpots: THREE.SpotLight[];
  blinkerMat: THREE.MeshStandardMaterial;
  headlightPool: THREE.Mesh;
  headlightPoolMat: THREE.MeshBasicMaterial;
  boostFlameL: THREE.Mesh;
  boostFlameR: THREE.Mesh;
  beaconRing: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  roofBeaconMaterials: THREE.MeshStandardMaterial[];
  lastSkidPos: THREE.Vector3;
}

export interface DrivableCarsVisuals {
  root: THREE.Group;
  roadGroup: THREE.Group;
  raceGroup: THREE.Group;
  sync: (sys: VehicleSystemState, elapsed: number, dt: number) => void;
  getCarPosition: (id: VehicleId, out: THREE.Vector3) => void;
  dispose: () => void;
}

const MAX_SKIDS = 240;

function makeChamferBox(w: number, h: number, d: number, bevel = 0.018): THREE.ExtrudeGeometry {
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
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function makeHeadlightBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 64, 128, 64);
  g.addColorStop(0.0, 'rgba(255, 240, 195, 0.72)');
  g.addColorStop(0.35, 'rgba(255, 224, 150, 0.34)');
  g.addColorStop(0.75, 'rgba(255, 200, 120, 0.08)');
  g.addColorStop(1.0, 'rgba(255, 200, 120, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.lineTo(128, 2);
  ctx.lineTo(128, 126);
  ctx.lineTo(0, 88);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCheckerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const sq = 16;
  for (let y = 0; y < 256 / sq; y++) {
    for (let x = 0; x < 64 / sq; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f4f0e4' : '#1b1916';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildSkoda105BodyGeo(length: number, width: number): THREE.ExtrudeGeometry {
  const hl = length * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hl + 0.08, 0.27);
  shape.lineTo(hl - 0.06, 0.27);
  shape.lineTo(hl + 0.02, 0.43);
  shape.lineTo(hl - 0.04, 0.73);
  shape.lineTo(hl - 0.26, 0.82);
  shape.lineTo(-hl + 0.38, 0.82);
  shape.lineTo(-hl + 0.10, 0.72);
  shape.closePath();
  const depth = width - 0.12;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildSkoda105CabinGeo(length: number, width: number): THREE.ExtrudeGeometry {
  const hl = length * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hl * 0.50, 0.80);
  shape.lineTo(hl * 0.36, 0.80);
  shape.lineTo(hl * 0.16, 1.31);
  shape.lineTo(-hl * 0.34, 1.31);
  shape.lineTo(-hl * 0.47, 1.12);
  shape.closePath();
  const depth = width - 0.25;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildFavoritCabinGeo(length: number, width: number): THREE.ExtrudeGeometry {
  const hl = length * 0.5;
  const shape = new THREE.Shape();
  // Tall rear hatch and sloped windscreen give the Favorit its compact 5-door profile.
  shape.moveTo(-hl * 0.80, 0.80);
  shape.lineTo(hl * 0.35, 0.80);
  shape.lineTo(hl * 0.14, 1.31);
  shape.lineTo(-hl * 0.58, 1.31);
  shape.lineTo(-hl * 0.80, 1.10);
  shape.closePath();
  const depth = width - 0.25;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildBodyGeo(length: number, width: number): THREE.ExtrudeGeometry {
  const hl = length * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hl + 0.08, 0.25);
  s.lineTo(hl - 0.08, 0.25);
  s.lineTo(hl + 0.05, 0.48);
  s.lineTo(hl - 0.02, 0.72);
  s.lineTo(hl - 0.16, 0.80);
  s.lineTo(hl * 0.44, 0.83);
  s.lineTo(-hl * 0.88, 0.83);
  s.lineTo(-hl + 0.02, 0.76);
  s.lineTo(-hl - 0.04, 0.50);
  s.closePath();
  const d = width - 0.14;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildCabinGeo(length: number, width: number): THREE.ExtrudeGeometry {
  const hl = length * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hl * 0.78, 0.81);
  s.lineTo(hl * 0.42, 0.81);
  s.lineTo(hl * 0.10, 1.32);
  s.lineTo(-hl * 0.48, 1.32);
  s.closePath();
  const d = width - 0.26;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildRoofGeo(length: number, width: number): THREE.ExtrudeGeometry {
  const hl = length * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hl * 0.54, 1.30);
  s.lineTo(hl * 0.14, 1.30);
  s.lineTo(hl * 0.08, 1.39);
  s.lineTo(-hl * 0.48, 1.39);
  s.closePath();
  const d = width - 0.18;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createDrivableCarsVisuals(initial: VehicleSystemState): DrivableCarsVisuals {
  const root = new THREE.Group();
  root.name = 'DrivableVehiclesSystem';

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

  const vbMarkTexture = createBitmapPaletteTexture(
    'vb-police',
    (ctx, p) => {
      ctx.fillStyle = p.warning;
      ctx.fillRect(0, 0, 64, 32);
      ctx.fillStyle = p.ink;
      ctx.fillRect(1, 1, 62, 30);
      ctx.fillStyle = p.warning;
      ctx.fillRect(3, 3, 58, 26);
      ctx.fillStyle = p.ink;
      ctx.font = 'bold 22px monospace';
      ctx.fillText('VB', 12, 24);
    },
    { width: 64, height: 32 }
  );
  textures.push(vbMarkTexture);
  const vbMarkMat = tMat(
    new THREE.MeshBasicMaterial({
      map: vbMarkTexture,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const carRim = { rimStrength: 0.26, rimPower: 2.8, heightFog: true };
  const lp = (params: THREE.MeshStandardMaterialParameters) =>
    tMat(patchPbrMaterial(new THREE.MeshStandardMaterial({ flatShading: true, ...params }), carRim));

  const tireMat = lp({ color: 0x1d2026, roughness: 0.92, metalness: 0.0 });
  const trimMat = lp({ color: 0x262b33, roughness: 0.78, metalness: 0.12 });
  const chromeMat = lp({ color: 0xdfe4ea, roughness: 0.25, metalness: 0.85 });
  const plateMat = lp({ color: 0xf4f1e8, roughness: 0.75 });
  const plateBlueMat = lp({ color: 0x1d57a8, roughness: 0.65 });
  const glassMat = tMat(
    patchPbrMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0x193149,
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        flatShading: true,
      }),
      carRim
    )
  );
  const flameMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const contactShadowMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x0b0907,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );

  const beamTex = makeHeadlightBeamTexture();
  textures.push(beamTex);
  const beamGeo = tGeo(new THREE.PlaneGeometry(5.6, 2.7));
  beamGeo.rotateX(-Math.PI / 2);

  // --- 1. Expanded City Ring Road connecting main avenue into full drivable loop ---
  const roadGroup = new THREE.Group();
  roadGroup.name = 'CityRingRoad';
  const asphaltMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a4049,
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const linePaintMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6dfd0,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const curbMat = lp({ color: 0x9c968a, roughness: 0.92 });

  const rr = CITY_RING_ROAD;
  const northLen = rr.eastX - rr.westX + rr.laneWidth;
  const sideLen = COURSE.road.centerZ - rr.northZ + rr.laneWidth;
  const sideMidZ = (COURSE.road.centerZ + rr.northZ) * 0.5;

  // North road behind garages
  const northAsphalt = new THREE.Mesh(tGeo(new THREE.BoxGeometry(northLen, 0.04, rr.laneWidth)), asphaltMat);
  northAsphalt.position.set(0, 0.008, rr.northZ);
  northAsphalt.receiveShadow = true;
  roadGroup.add(northAsphalt);

  // West & East connector avenues
  for (const sx of [rr.westX, rr.eastX]) {
    const sideAsphalt = new THREE.Mesh(tGeo(new THREE.BoxGeometry(rr.laneWidth, 0.04, sideLen)), asphaltMat);
    sideAsphalt.position.set(sx, 0.008, sideMidZ);
    sideAsphalt.receiveShadow = true;
    roadGroup.add(sideAsphalt);
    // Dashed center line
    for (let z = rr.northZ + 4; z < COURSE.road.centerZ - 3; z += 3.8) {
      const dash = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.14, 0.01, 1.8)), linePaintMat);
      dash.position.set(sx, 0.031, z);
      roadGroup.add(dash);
    }
    // Outer low barrier curbs (safety guide rails on bends)
    const railX = sx < 0 ? sx - rr.laneWidth * 0.5 - 0.16 : sx + rr.laneWidth * 0.5 + 0.16;
    const curb = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.28, 0.22, sideLen + 0.4)), curbMat);
    curb.position.set(railX, 0.11, sideMidZ);
    curb.receiveShadow = true;
    roadGroup.add(curb);
  }
  for (let x = rr.westX + 4; x < rr.eastX - 3; x += 4.0) {
    const dash = new THREE.Mesh(tGeo(new THREE.BoxGeometry(2.0, 0.01, 0.14)), linePaintMat);
    dash.position.set(x, 0.031, rr.northZ);
    roadGroup.add(dash);
  }
  const northCurb = new THREE.Mesh(tGeo(new THREE.BoxGeometry(northLen + 0.4, 0.22, 0.28)), curbMat);
  northCurb.position.set(0, 0.11, rr.northZ - rr.laneWidth * 0.5 - 0.16);
  roadGroup.add(northCurb);

  // Start / Finish checkered line on main avenue (x = 2.0, z = 4.4)
  const checkerTex = makeCheckerTexture();
  textures.push(checkerTex);
  const startLineMat = tMat(
    new THREE.MeshBasicMaterial({
      map: checkerTex,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  const startLine = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(1.15, COURSE.road.width - 0.5)), startLineMat);
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(2.0, 0.039, COURSE.road.centerZ);
  roadGroup.add(startLine);

  root.add(roadGroup);

  // --- 2. Race Checkpoints (visible in Race mode) ---
  const raceGroup = new THREE.Group();
  raceGroup.name = 'CityRaceCheckpoints';
  const gateMeshes: Array<{ group: THREE.Group; mat: THREE.MeshBasicMaterial; index: number }> = [];
  const pylonGeo = tGeo(new THREE.BoxGeometry(0.28, 3.6, 0.28));
  const barGeo = tGeo(new THREE.BoxGeometry(0.32, 0.34, 6.2));
  const groundStripGeo = tGeo(new THREE.PlaneGeometry(0.75, 5.8));
  groundStripGeo.rotateX(-Math.PI / 2);

  for (const cp of CITY_RACE_CHECKPOINTS) {
    const g = new THREE.Group();
    g.position.set(cp.x, 0.03, cp.z);
    g.rotation.y = cp.yaw;
    const mat = tMat(
      new THREE.MeshBasicMaterial({
        color: cp.index === 0 ? 0x78d892 : 0xf2a22a,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    const pL = new THREE.Mesh(pylonGeo, mat);
    pL.position.set(0, 1.8, -3.0);
    g.add(pL);
    const pR = new THREE.Mesh(pylonGeo, mat);
    pR.position.set(0, 1.8, 3.0);
    g.add(pR);
    const topBar = new THREE.Mesh(barGeo, mat);
    topBar.position.set(0, 3.55, 0);
    g.add(topBar);
    const strip = new THREE.Mesh(groundStripGeo, mat);
    strip.position.set(0, 0.02, 0);
    g.add(strip);
    raceGroup.add(g);
    gateMeshes.push({ group: g, mat, index: cp.index });
  }
  raceGroup.visible = false;
  root.add(raceGroup);

  // --- 3. Tire skidmark InstancedMesh ring buffer ---
  const skidGeo = tGeo(new THREE.PlaneGeometry(0.26, 0.52));
  skidGeo.rotateX(-Math.PI / 2);
  const skidMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x111111,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    })
  );
  const skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
  skidMesh.frustumCulled = false;
  const _dummy = new THREE.Object3D();
  for (let i = 0; i < MAX_SKIDS; i++) {
    _dummy.position.set(0, -10, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    skidMesh.setMatrixAt(i, _dummy.matrix);
  }
  skidMesh.instanceMatrix.needsUpdate = true;
  root.add(skidMesh);
  let skidCursor = 0;
  let skidAccum = 0;

  // --- 4. Build 3 Composite Drivable Vehicles ---
  const carMap = new Map<VehicleId, DrivableCarVisual>();
  const wheelGeo = tGeo(new THREE.CylinderGeometry(0.29, 0.29, 0.22, 12));
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = tGeo(new THREE.CylinderGeometry(0.17, 0.17, 0.235, 8));
  rimGeo.rotateX(Math.PI / 2);
  const spokeGeo = tGeo(new THREE.BoxGeometry(0.28, 0.044, 0.242));
  const truckWheelGeo = tGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12));
  truckWheelGeo.rotateX(Math.PI / 2);
  const truckRimGeo = tGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.355, 10));
  truckRimGeo.rotateX(Math.PI / 2);
  const truckSpokeGeo = tGeo(new THREE.BoxGeometry(0.40, 0.055, 0.36));
  const flameGeo = tGeo(new THREE.ConeGeometry(0.14, 0.65, 6));
  flameGeo.rotateZ(Math.PI / 2);
  const beaconGeo = tGeo(new THREE.RingGeometry(2.3, 2.52, 28));
  beaconGeo.rotateX(-Math.PI / 2);

  const buildOne = (spec: VehicleSpec) => {
    const v = initial.vehicles[spec.id];
    const g = new THREE.Group();
    const bodyGroup = new THREE.Group();
    g.add(bodyGroup);

    const paintMat = lp({ color: spec.bodyColor, roughness: 0.36, metalness: 0.28 });
    const stripeMat = lp({ color: spec.stripeColor, roughness: 0.38, metalness: 0.2 });
    const rimMat = lp({ color: spec.rimColor, roughness: 0.32, metalness: 0.72 });
    const brakeLightMat = lp({ color: 0xff4038, emissive: 0x9a0909, emissiveIntensity: 0.06, roughness: 0.24 });
    const tailLightMat = lp({ color: 0xd52b32, emissive: 0x5c080d, emissiveIntensity: 0.08, roughness: 0.28 });
    const reverseLightMat = lp({ color: 0xf0f5ff, emissive: 0x819bbd, emissiveIntensity: 0.02, roughness: 0.22 });
    const headlightMat = lp({ color: 0xfff5dc, emissive: 0xffdca0, emissiveIntensity: 0.08, roughness: 0.2 });
    const blinkerMat = lp({ color: 0xffa629, emissive: 0xff8c00, emissiveIntensity: 0.0, roughness: 0.3 });

    const hl = spec.length * 0.5;
    const hw = spec.width * 0.5;

    // Grounded underbody contact shadow
    const shadow = new THREE.Mesh(
      tGeo(new THREE.PlaneGeometry(spec.length + 0.55, spec.width + 0.45)),
      contactShadowMat
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.025, 0);
    g.add(shadow);

    const isTruck = spec.bodyStyle === 'tatra_815';
    const isVb = spec.bodyStyle === 'vb_120';
    const roofBeaconMaterials: THREE.MeshStandardMaterial[] = [];

    if (isTruck) {
      // Tatra 815 6×6 chassis, forward cab, spare wheel and steel dump body.
      const chassis = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(spec.length * 0.94, 0.48, spec.width * 0.84)),
        trimMat
      );
      chassis.position.y = 0.58;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      bodyGroup.add(chassis);

      const bedFloor = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(4.05, 0.16, spec.width * 0.94)),
        stripeMat
      );
      bedFloor.position.set(-1.78, 1.10, 0);
      bedFloor.castShadow = true;
      bodyGroup.add(bedFloor);

      const bedSideL = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(4.05, 1.05, 0.10)),
        stripeMat
      );
      bedSideL.position.set(-1.78, 1.68, hw - 0.07);
      bedSideL.castShadow = true;
      bodyGroup.add(bedSideL);
      const bedSideR = bedSideL.clone();
      bedSideR.position.z = -hw + 0.07;
      bodyGroup.add(bedSideR);

      const bedRear = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.12, 1.05, spec.width * 0.94)),
        stripeMat
      );
      bedRear.position.set(-3.82, 1.68, 0);
      bodyGroup.add(bedRear);
      const bedFront = bedRear.clone();
      bedFront.position.x = 0.26;
      bodyGroup.add(bedFront);

      const cab = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(2.55, 2.12, spec.width * 0.91)),
        paintMat
      );
      cab.position.set(2.42, 1.67, 0);
      cab.castShadow = true;
      cab.receiveShadow = true;
      bodyGroup.add(cab);

      const hood = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.88, 0.58, spec.width * 0.90)),
        paintMat
      );
      hood.position.set(3.66, 1.13, 0);
      hood.castShadow = true;
      bodyGroup.add(hood);

      const windscreen = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.045, 0.82, spec.width * 0.78)),
        glassMat
      );
      windscreen.position.set(3.705, 2.25, 0);
      bodyGroup.add(windscreen);
      for (const side of [-1, 1] as const) {
        const sideGlass = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(1.35, 0.70, 0.035)),
          glassMat
        );
        sideGlass.position.set(2.36, 2.28, side * (hw * 0.93));
        bodyGroup.add(sideGlass);

        const mirror = new THREE.Mesh(
          tGeo(makeChamferBox(0.16, 0.11, 0.18, 0.018)),
          trimMat
        );
        mirror.position.set(3.06, 1.88, side * (hw + 0.20));
        bodyGroup.add(mirror);
      }

      const cabRoof = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(2.62, 0.13, spec.width * 0.94)),
        paintMat
      );
      cabRoof.position.set(2.40, 2.79, 0);
      cabRoof.castShadow = true;
      bodyGroup.add(cabRoof);

      // Period Tatra cab details: door seams, grab handles, access steps and bed ribs.
      for (const side of [-1, 1] as const) {
        const doorSeam = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.022, 0.90, 0.018)),
          trimMat
        );
        doorSeam.position.set(2.54, 1.66, side * (hw * 0.92 + 0.012));
        bodyGroup.add(doorSeam);

        const handle = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.15, 0.028, 0.026)),
          chromeMat
        );
        handle.position.set(2.77, 1.80, side * (hw * 0.92 + 0.023));
        bodyGroup.add(handle);

        const step = new THREE.Mesh(
          tGeo(makeChamferBox(0.92, 0.10, 0.14, 0.012)),
          trimMat
        );
        // A low external running board sits below the chassis side, not buried inside it.
        step.position.set(2.30, 0.37, side * (hw + 0.035));
        bodyGroup.add(step);

        for (let rib = 0; rib < 4; rib++) {
          const support = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.065, 0.96, 0.12)),
            trimMat
          );
          support.position.set(-3.05 + rib * 0.88, 1.68, side * (hw - 0.015));
          bodyGroup.add(support);
        }
      }

      const spare = new THREE.Mesh(truckWheelGeo, tireMat);
      spare.position.set(0.72, 1.58, 0);
      spare.rotation.y = Math.PI / 2;
      bodyGroup.add(spare);
      const spareHub = new THREE.Mesh(truckRimGeo, rimMat);
      spareHub.position.copy(spare.position);
      spareHub.rotation.copy(spare.rotation);
      bodyGroup.add(spareHub);

      const frontBumper = new THREE.Mesh(
        tGeo(makeChamferBox(0.24, 0.24, spec.width + 0.20, 0.025)),
        chromeMat
      );
      frontBumper.position.set(hl + 0.02, 0.48, 0);
      bodyGroup.add(frontBumper);
      const grille = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.06, 0.52, 1.08)),
        trimMat
      );
      grille.position.set(hl - 0.05, 1.20, 0);
      bodyGroup.add(grille);
      for (const side of [-1, 1] as const) {
        const lamp = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.08, 0.20, 0.32)),
          headlightMat
        );
        lamp.position.set(hl - 0.03, 0.83, side * 0.88);
        bodyGroup.add(lamp);
      }
      const frontPlate = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.05, 0.12, 0.52)),
        plateMat
      );
      frontPlate.position.set(hl + 0.08, 0.36, 0);
      bodyGroup.add(frontPlate);
    } else {
      const lowerGeo =
        spec.bodyStyle === 'skoda_105' || isVb
          ? buildSkoda105BodyGeo(spec.length, spec.width)
          : buildBodyGeo(spec.length, spec.width);
      const lower = new THREE.Mesh(tGeo(lowerGeo), paintMat);
      lower.castShadow = true;
      lower.receiveShadow = true;
      bodyGroup.add(lower);

      // Clear cabin glazing uses a separate profile for the upright 105 and the Favorit hatch.
      const cabinGeo =
        spec.bodyStyle === 'favorit'
          ? buildFavoritCabinGeo(spec.length, spec.width)
          : buildSkoda105CabinGeo(spec.length, spec.width);
      const cabin = new THREE.Mesh(tGeo(cabinGeo), glassMat);
      cabin.castShadow = false;
      bodyGroup.add(cabin);

      const roof = new THREE.Mesh(tGeo(buildRoofGeo(spec.length, spec.width)), paintMat);
      roof.castShadow = true;
      bodyGroup.add(roof);

      // Simple period-correct bumper and side rubbing strips; no racing stripes or aero kit.
      const bumperMaterial = spec.bodyStyle === 'skoda_105' || isVb ? chromeMat : trimMat;
      const frontBumper = new THREE.Mesh(
        tGeo(makeChamferBox(0.15, 0.14, spec.width + 0.10, 0.018)),
        bumperMaterial
      );
      frontBumper.position.set(hl - 0.01, 0.37, 0);
      bodyGroup.add(frontBumper);
      const rearBumper = new THREE.Mesh(
        tGeo(makeChamferBox(0.15, 0.14, spec.width + 0.10, 0.018)),
        bumperMaterial
      );
      rearBumper.position.set(-hl + 0.01, 0.37, 0);
      bodyGroup.add(rearBumper);

      const sideTrim = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(spec.length * 0.72, 0.045, 0.035)),
        bumperMaterial
      );
      for (const side of [-1, 1] as const) {
        sideTrim.position.set(0, 0.56, side * (hw + 0.012));
        bodyGroup.add(sideTrim.clone());

        for (const doorX of spec.bodyStyle === 'favorit' ? [0.34, -0.66] : [0.25]) {
          const seam = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.018, 0.40, 0.014)),
            trimMat
          );
          seam.position.set(doorX, 0.67, side * (hw + 0.020));
          bodyGroup.add(seam);

          const handle = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.12, 0.026, 0.018)),
            chromeMat
          );
          handle.position.set(doorX + 0.13, 0.80, side * (hw + 0.028));
          bodyGroup.add(handle);
        }
      }

      // Rear-engine cooling slots distinguish the 105/120 shell from the Favorit hatch.
      if (spec.bodyStyle === 'skoda_105' || isVb) {
        for (let slot = 0; slot < 5; slot++) {
          const vent = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.022, 0.014, spec.width * 0.34)),
            trimMat
          );
          vent.position.set(-hl + 0.035, 0.57 + slot * 0.034, 0);
          bodyGroup.add(vent);
        }
      } else {
        const rearWiper = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.035, 0.018, 0.58)),
          trimMat
        );
        rearWiper.position.set(-hl * 0.69 - 0.02, 1.08, 0);
        bodyGroup.add(rearWiper);
      }

      const grille = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.055, 0.16, spec.width * 0.36)),
        trimMat
      );
      grille.position.set(hl + 0.03, 0.57, 0);
      bodyGroup.add(grille);

      const frontPlate = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.04, 0.095, 0.43)),
        plateMat
      );
      frontPlate.position.set(hl + 0.062, 0.35, 0);
      bodyGroup.add(frontPlate);
      const rearPlate = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.04, 0.095, 0.43)),
        plateMat
      );
      rearPlate.position.set(-hl - 0.062, 0.35, 0);
      bodyGroup.add(rearPlate);

      for (const side of [-1, 1] as const) {
        const mirror = new THREE.Mesh(
          tGeo(makeChamferBox(0.12, 0.08, 0.13, 0.012)),
          trimMat
        );
        mirror.position.set(hl * 0.31, 0.92, side * (hw + 0.09));
        bodyGroup.add(mirror);

      }

      if (spec.bodyStyle === 'skoda_105') {
        // Round chrome-ringed headlamps characteristic of the 105 front panel.
        for (const side of [-1, 1] as const) {
          const lamp = new THREE.Mesh(
            tGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 12)),
            headlightMat
          );
          lamp.rotation.z = Math.PI / 2;
          lamp.position.set(hl + 0.045, 0.61, side * 0.48);
          bodyGroup.add(lamp);
          const indicator = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.055, 0.08, 0.13)),
            blinkerMat
          );
          indicator.position.set(hl + 0.035, 0.48, side * 0.66);
          bodyGroup.add(indicator);
        }
      } else {
        for (const side of [-1, 1] as const) {
          const lamp = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.08, 0.17, 0.27)),
            headlightMat
          );
          lamp.position.set(hl + 0.04, 0.60, side * (hw - 0.25));
          bodyGroup.add(lamp);
          const indicator = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.07, 0.08, 0.11)),
            blinkerMat
          );
          indicator.position.set(hl + 0.04, 0.50, side * (hw - 0.08));
          bodyGroup.add(indicator);
        }
      }

      if (isVb) {
        // Yellow service panels and high-contrast VB markings on both doors.
        const panel = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(1.55, 0.26, 0.035)),
          stripeMat
        );
        const badgeGeo = tGeo(new THREE.PlaneGeometry(0.46, 0.23));
        for (const side of [-1, 1] as const) {
          const doorPanel = panel.clone();
          doorPanel.position.set(-0.02, 0.64, side * (hw + 0.018));
          bodyGroup.add(doorPanel);
          const badge = new THREE.Mesh(badgeGeo, vbMarkMat);
          badge.position.set(-0.02, 0.65, side * (hw + 0.039));
          if (side < 0) badge.rotation.y = Math.PI;
          bodyGroup.add(badge);
        }

        // Period roof beacon: blue lens and a simple rotating-style light bar.
        const beaconBase = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.42, 0.045, 0.16)),
          trimMat
        );
        beaconBase.position.set(0.08, 1.40, 0);
        bodyGroup.add(beaconBase);
        const blueMat = lp({
          color: 0x2b6cb0,
          emissive: 0x1645bd,
          emissiveIntensity: 0.25,
          roughness: 0.24,
        });
        const redMat = lp({
          color: 0x9b3730,
          emissive: 0x8b1e2d,
          emissiveIntensity: 0.12,
          roughness: 0.26,
        });
        roofBeaconMaterials.push(blueMat, redMat);
        const blueLamp = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.095, 8, 6)), blueMat);
        blueLamp.position.set(-0.065, 1.49, 0);
        bodyGroup.add(blueLamp);
        const redLamp = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.095, 8, 6)), redMat);
        redLamp.position.set(0.205, 1.49, 0);
        bodyGroup.add(redLamp);
      }
    }

    // Rear lamp clusters: independent tail, brake, reverse and indicator lenses.
    // Local -X is the rear because every vehicle uses local +X as its nose.
    const rearLampY = isTruck ? 1.18 : 0.59;
    const rearLampZ = isTruck ? hw - 0.06 : hw - 0.24;
    for (const side of [-1, 1] as const) {
      const housing = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.11, 0.32, 0.25)),
        trimMat
      );
      housing.position.set(-hl - 0.025, rearLampY, side * rearLampZ);
      bodyGroup.add(housing);

      const tailLens = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.045, 0.105, 0.19)),
        tailLightMat
      );
      tailLens.position.set(-hl - 0.085, rearLampY + 0.095, side * rearLampZ);
      bodyGroup.add(tailLens);

      const brakeLens = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.045, 0.075, 0.19)),
        brakeLightMat
      );
      brakeLens.position.set(-hl - 0.088, rearLampY - 0.005, side * rearLampZ);
      bodyGroup.add(brakeLens);

      const reverseLens = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.045, 0.075, 0.19)),
        reverseLightMat
      );
      reverseLens.position.set(-hl - 0.088, rearLampY - 0.085, side * rearLampZ);
      bodyGroup.add(reverseLens);

      const rearIndicator = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.045, 0.15, 0.055)),
        blinkerMat
      );
      rearIndicator.position.set(-hl - 0.09, rearLampY, side * (rearLampZ + Math.sign(side) * 0.10));
      bodyGroup.add(rearIndicator);
    }

    // Real forward-facing spotlights illuminate the road and nearby geometry.
    // The soft ground decal remains as a subtle period-style beam cue.
    const headlightSpots: THREE.SpotLight[] = [];
    const frontLampY = isTruck ? 0.83 : 0.61;
    const frontLampZ = isTruck ? 0.88 : spec.bodyStyle === 'skoda_105' ? 0.48 : hw - 0.25;
    const headlightRange = isTruck ? 38 : 27;
    for (const side of [-1, 1] as const) {
      const spot = new THREE.SpotLight(0xffedc8, 0, headlightRange, Math.PI / 7, 0.68, 1.5);
      spot.position.set(hl + 0.12, frontLampY, side * frontLampZ);
      spot.castShadow = false;
      const target = new THREE.Object3D();
      target.position.set(hl + headlightRange * 0.72, 0.04, side * frontLampZ * 1.55);
      bodyGroup.add(spot);
      bodyGroup.add(target);
      spot.target = target;
      headlightSpots.push(spot);
    }

    // Twin chrome exhausts + boost flames
    const boostFlameL = new THREE.Mesh(flameGeo, flameMat);
    boostFlameL.position.set(-hl - 0.34, 0.28, -0.32);
    boostFlameL.visible = false;
    bodyGroup.add(boostFlameL);
    const boostFlameR = new THREE.Mesh(flameGeo, flameMat);
    boostFlameR.position.set(-hl - 0.34, 0.28, 0.32);
    boostFlameR.visible = false;
    bodyGroup.add(boostFlameR);
    for (const ez of [-0.32, 0.32]) {
      const pipe = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 8)), chromeMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(-hl - 0.06, 0.28, ez);
      bodyGroup.add(pipe);
    }

    // Ground headlight beam pool
    const headlightPoolMat = tMat(
      new THREE.MeshBasicMaterial({
        map: beamTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    const headlightPool = new THREE.Mesh(beamGeo, headlightPoolMat);
    headlightPool.position.set(hl + 2.8, 0.042, 0);
    g.add(headlightPool);

    // Subtle remote-paired ground beacon ring (only when paired/inactive on foot)
    const beaconMat = tMat(
      new THREE.MeshBasicMaterial({
        color: 0xf2a22a,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const beaconRing = new THREE.Mesh(beaconGeo, beaconMat);
    beaconRing.position.set(0, 0.05, 0);
    g.add(beaconRing);

    // Period passenger cars use two axles; the Tatra 815 gets three axles / six wheels.
    const frontWheels: THREE.Group[] = [];
    const spinWheels: THREE.Object3D[] = [];
    const axlePositions = isTruck
      ? [2.38, -1.28, -2.72]
      : [spec.wheelbase * 0.5, -spec.wheelbase * 0.5];
    const wz = hw + (isTruck ? 0.015 : 0.03);
    const activeWheelGeo = isTruck ? truckWheelGeo : wheelGeo;
    const activeRimGeo = isTruck ? truckRimGeo : rimGeo;
    const activeSpokeGeo = isTruck ? truckSpokeGeo : spokeGeo;

    for (let axle = 0; axle < axlePositions.length; axle++) {
      const x = axlePositions[axle];
      const isFront = axle === 0;
      for (const z of [wz, -wz]) {
        const steerPivot = new THREE.Group();
        steerPivot.position.set(x, spec.wheelRadius, z);
        const spinGroup = new THREE.Group();
        const tire = new THREE.Mesh(activeWheelGeo, tireMat);
        tire.castShadow = true;
        spinGroup.add(tire);
        const rim = new THREE.Mesh(activeRimGeo, rimMat);
        spinGroup.add(rim);
        for (let sa = 0; sa < 2; sa++) {
          const spoke = new THREE.Mesh(activeSpokeGeo, trimMat);
          spoke.rotation.z = sa * (Math.PI / 2);
          spinGroup.add(spoke);
        }
        steerPivot.add(spinGroup);
        g.add(steerPivot);
        if (isFront) frontWheels.push(steerPivot);
        spinWheels.push(spinGroup);
      }
    }

    g.position.set(v.x, v.y, v.z);
    g.rotation.y = v.yaw;
    root.add(g);
    carMap.set(spec.id, {
      id: spec.id,
      root: g,
      bodyGroup,
      frontWheels,
      spinWheels,
      brakeLightMat,
      tailLightMat,
      reverseLightMat,
      headlightMat,
      headlightSpots,
      blinkerMat,
      headlightPool,
      headlightPoolMat,
      boostFlameL,
      boostFlameR,
      beaconRing,
      beaconMat,
      roofBeaconMaterials,
      lastSkidPos: new THREE.Vector3(v.x, 0, v.z),
    });
  };

  for (const spec of VEHICLE_SPECS) buildOne(spec);

  return {
    root,
    roadGroup,
    raceGroup,
    getCarPosition(id, out) {
      const cv = carMap.get(id);
      if (cv) out.copy(cv.root.position);
    },
    sync(sys, elapsed, dt) {
      const blinkOn = Math.floor(sys.flashTimer * 2) % 2 === 0;

      // Race checkpoint visibility & highlight next gate
      const showRace = sys.skills.mode === 'race' && (sys.skills.raceActive || sys.skills.raceCountdown > 0);
      raceGroup.visible = showRace;
      if (showRace) {
        for (const g of gateMeshes) {
          const isNext = g.index === sys.skills.raceCheckpointIdx;
          g.mat.color.setHex(g.index === 0 ? 0x78d892 : isNext ? 0x58e2ff : 0xf2a22a);
          g.mat.opacity = isNext ? 0.85 : 0.24;
          g.group.visible = isNext || g.index === 0 || g.index === (sys.skills.raceCheckpointIdx + 1) % gateMeshes.length;
        }
      }

      skidAccum += dt;
      const emitSkid = skidAccum >= 0.04;
      if (emitSkid) skidAccum = 0;

      for (const spec of VEHICLE_SPECS) {
        const v = sys.vehicles[spec.id];
        const cv = carMap.get(spec.id);
        if (!cv) continue;

        cv.root.position.set(v.x, v.y, v.z);
        cv.root.rotation.y = v.yaw;
        cv.bodyGroup.rotation.z = v.pitch;
        cv.bodyGroup.rotation.x = v.roll;
        cv.bodyGroup.position.y = v.engineOn && v.speedKmh < 3 ? Math.sin(elapsed * 32) * 0.004 : 0;

        for (const fw of cv.frontWheels) fw.rotation.y = v.steerAngle;
        for (const sw of cv.spinWheels) sw.rotation.z = -v.wheelSpin;

        // Independent lamp states: headlights, running lamps, brake lamps and reverse lamps.
        const brkOn = (v.brake > 0.1 && v.gear !== -1) || v.handbrake;
        cv.brakeLightMat.emissiveIntensity = brkOn ? 3.4 : 0.025;
        cv.tailLightMat.emissiveIntensity = v.headlights > 0 ? 0.95 : 0.025;
        cv.reverseLightMat.emissiveIntensity = v.gear === -1 ? 3.0 : 0.015;
        cv.headlightMat.emissiveIntensity = v.headlights === 2 ? 3.1 : v.headlights === 1 ? 1.7 : 0.025;
        const beamIntensity = v.headlights === 2 ? 44 : v.headlights === 1 ? 20 : 0;
        for (const spot of cv.headlightSpots) spot.intensity = beamIntensity;
        cv.headlightPool.visible = v.headlights > 0;
        cv.headlightPoolMat.opacity = v.headlights === 2 ? 0.46 : 0.24;
        const hazOn = (v.hazards && blinkOn) || (v.remoteSignalFlash > 0 && Math.floor(v.remoteSignalFlash * 10) % 2 === 0);
        cv.blinkerMat.emissiveIntensity = hazOn ? 3.0 : 0.015;

        // Alternating red/blue period police roof beacon on the VB service car.
        const beaconFlash = Math.floor(elapsed * 6) % 2;
        for (let bi = 0; bi < cv.roofBeaconMaterials.length; bi++) {
          const lit = cv.roofBeaconMaterials.length === 1 || bi % 2 === beaconFlash;
          cv.roofBeaconMaterials[bi].emissiveIntensity = lit ? 2.7 : 0.08;
        }

        // Boost exhaust flames
        cv.boostFlameL.visible = v.boosting;
        cv.boostFlameR.visible = v.boosting;
        if (v.boosting) {
          const fs = 0.8 + Math.sin(elapsed * 55) * 0.25;
          cv.boostFlameL.scale.set(fs, 1, 1);
          cv.boostFlameR.scale.set(fs, 1, 1);
        }

        // Subtle beacon under paired vehicle while on foot
        const isPairedInactive = sys.controlMode === 'foot' && sys.selectedId === spec.id;
        cv.beaconRing.visible = isPairedInactive;
        if (isPairedInactive) {
          cv.beaconMat.opacity = 0.28 + Math.sin(elapsed * 3.0) * 0.12;
        }

        // Emit tire skid marks during real drift or hard handbrake
        if (emitSkid && (v.isDrifting || (v.handbrake && v.speedKmh > 14))) {
          const cosY = Math.cos(v.yaw);
          const sinY = Math.sin(v.yaw);
          const rearX = -spec.wheelbase * 0.5;
          const rz = spec.width * 0.5 + 0.03;
          for (const side of [-rz, rz]) {
            const wx = v.x + rearX * cosY + side * sinY;
            const wz = v.z - rearX * sinY + side * cosY;
            _dummy.position.set(wx, 0.036, wz);
            _dummy.rotation.set(0, v.yaw, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            skidMesh.setMatrixAt(skidCursor, _dummy.matrix);
            skidCursor = (skidCursor + 1) % MAX_SKIDS;
          }
          skidMesh.instanceMatrix.needsUpdate = true;
        }
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
