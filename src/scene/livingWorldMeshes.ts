import * as THREE from 'three';
import { getTrafficSignalState, type LivingWorldState, type TrafficSignalState } from '../core/livingWorld';
import { COURSE, DISTRICT_STREETS } from '../core/locomotion';
import type { CombatSystemState } from '../core/combatRagdoll';
import { patchPbrMaterial } from './shaderEnhancements';
import { createBitmapPaletteMaterial, createBitmapPaletteTexture } from './bitmapMaterials';

interface NpcVisual {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightFoot: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  handAnchor: THREE.Object3D;
  coatMat: THREE.MeshStandardMaterial;
  blinkMeshes: THREE.Object3D[];
  strollerWheels?: THREE.Object3D[];
  baseBodyY: number;
  heightScale: number;
}

interface DogVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  legs: THREE.Group[];
  tail: THREE.Group;
  leashLine: THREE.Line;
  leashPosAttr: THREE.BufferAttribute;
}

interface CarVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  brakeLightMat: THREE.MeshStandardMaterial;
  headlightPoolMat: THREE.MeshBasicMaterial;
  roofBeaconMaterials: THREE.MeshStandardMaterial[];
}

interface CatVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  legs: THREE.Group[];
  tail: THREE.Group;
}

interface PigeonVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  legs: THREE.Mesh[];
}

export interface LivingWorldVisuals {
  root: THREE.Group;
  sync: (world: LivingWorldState, combat?: CombatSystemState) => void;
  dispose: () => void;
}

const _tmpHandWorld = new THREE.Vector3();
const LEASH_SEGS = 6;

/** Crisp chamfered low-poly block (bevelSegments: 1, flat-shaded facets). */
function makeChamferBox(w: number, h: number, d: number, bevel = 0.015): THREE.ExtrudeGeometry {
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

/**
 * Two-volume chamfered Czech vintage car geometry (Škoda 120 / Favorit / Lada / Kombi).
 * Faces local +X. Separating lower chassis, recessed glass greenhouse, and roof cap
 * completely eliminates z-fighting and buried side windows.
 */
function buildCarLowerBodyGeometry(length: number): THREE.ExtrudeGeometry {
  const hl = length * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hl + 0.08, 0.27);
  shape.lineTo(hl - 0.08, 0.27);
  shape.lineTo(hl + 0.04, 0.50);
  shape.lineTo(hl - 0.02, 0.72);
  shape.lineTo(hl - 0.14, 0.78);
  shape.lineTo(hl * 0.44, 0.81);
  shape.lineTo(-hl * 0.86, 0.81);
  shape.lineTo(-hl + 0.02, 0.76);
  shape.lineTo(-hl - 0.04, 0.52);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.77);
  geo.computeVertexNormals();
  return geo;
}

function getCarGreenhouseBounds(length: number, isWagon: boolean) {
  const hl = length * 0.5;
  return {
    frontBotX: hl * 0.44,
    frontTopX: hl * 0.14,
    rearBotX: isWagon ? -hl * 0.92 : -hl * 0.78,
    rearTopX: isWagon ? -hl * 0.82 : -hl * 0.46,
    yBot: 0.80,
    yTop: 1.33,
  };
}

function buildCarGreenhouseGeometry(length: number, isWagon: boolean): THREE.ExtrudeGeometry {
  const b = getCarGreenhouseBounds(length, isWagon);
  const shape = new THREE.Shape();
  shape.moveTo(b.rearBotX, b.yBot);
  shape.lineTo(b.frontBotX, b.yBot);
  shape.lineTo(b.frontTopX, b.yTop);
  shape.lineTo(b.rearTopX, b.yTop);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.44,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.72);
  geo.computeVertexNormals();
  return geo;
}

function buildCarRoofCapGeometry(length: number, isWagon: boolean): THREE.ExtrudeGeometry {
  const b = getCarGreenhouseBounds(length, isWagon);
  const shape = new THREE.Shape();
  shape.moveTo(b.rearTopX - 0.05, b.yTop - 0.01);
  shape.lineTo(b.frontTopX + 0.05, b.yTop - 0.01);
  shape.lineTo(b.frontTopX - 0.02, b.yTop + 0.075);
  shape.lineTo(b.rearTopX + 0.02, b.yTop + 0.075);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.52,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.76);
  geo.computeVertexNormals();
  return geo;
}

/** Soft warm radial-cone texture for calm, flicker-free car headlight ground pools. */
function makeHeadlightPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 64, 128, 64);
  g.addColorStop(0.0, 'rgba(255, 232, 178, 0.52)');
  g.addColorStop(0.32, 'rgba(255, 214, 140, 0.24)');
  g.addColorStop(0.75, 'rgba(255, 196, 110, 0.06)');
  g.addColorStop(1.0, 'rgba(255, 196, 110, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 42);
  ctx.lineTo(128, 4);
  ctx.lineTo(128, 124);
  ctx.lineTo(0, 86);
  ctx.closePath();
  ctx.fill();

  // Soft vertical edge feather via radial vignette
  ctx.globalCompositeOperation = 'destination-in';
  const rg = ctx.createRadialGradient(24, 64, 6, 56, 64, 72);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.65, 'rgba(255,255,255,0.65)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Low-poly swept pigeon wing extruded silhouette extending along local +X (mirror for -X). */
function buildWingGeo(side: -1 | 1): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.05);
  s.lineTo(side * 0.12, 0.045);
  s.lineTo(side * 0.24, -0.02);
  s.lineTo(side * 0.2, -0.075);
  s.lineTo(side * 0.09, -0.065);
  s.lineTo(0, -0.055);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.011, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stylized flat-shaded low-poly living Czech sídliště models & biomechanical animations:
 * - 10 full-height articulated NPCs (~1.68–1.80m) with faceted silhouettes, distinct hats/hair,
 *   scarves, bags, walking cane for Důchodkyně.
 * - 2 hexagonal faceted dogs with wedge snouts, distinct ears, collars & catenary leashes.
 * - 4 grounded two-volume Czech vintage cars (Škoda 120, Favorit, Lada, Kombi) with crisp clearcoat glass.
 * - 3 sleek faceted cats with arched backs, triangular ears & tufted tails.
 * - 12 chiseled pigeons with iridescent collars, fanned tails & folding swept wings.
 *
 * NOTE: All living world entities face local +Z (`yaw = atan2(dx, dz)`):
 *   hip/shoulder rotation.x < 0 => swings FORWARD (+Z)
 *   knee rotation.x >= 0         => bends BACKWARD (-Z)
 *   elbow rotation.x <= 0        => bends FORWARD/UP (+Z)
 *   spine rotation.x > 0         => leans FORWARD (+Z)
 *   foot rotation.x < 0          => toes UP (+Y dorsiflexion)
 */
export function createLivingWorldVisuals(initial: LivingWorldState): LivingWorldVisuals {
  const root = new THREE.Group();
  root.name = 'LivingWorld';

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

  const actorRim = { rimStrength: 0.2, rimPower: 3.1, heightFog: true };
  const carRim = { rimStrength: 0.24, rimPower: 2.9, heightFog: true };
  const lpMat = (params: THREE.MeshStandardMaterialParameters, rim = actorRim) =>
    tMat(patchPbrMaterial(new THREE.MeshStandardMaterial({ flatShading: true, ...params }), rim));

  // Crisp plain-color flat-shaded low-poly palette (NPCs, pets, cars, pigeons)
  const skinMat = lpMat({ color: 0xecbda0, roughness: 0.82, metalness: 0.0 });
  const skinShadeMat = lpMat({ color: 0xdca987, roughness: 0.84, metalness: 0.0 });
  const eyeMat = lpMat({ color: 0x161d26, roughness: 0.42 });
  const glintMat = tMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const scleraMat = lpMat({ color: 0xf4f6f9, roughness: 0.52 });
  const shoeMat = lpMat({ color: 0x2c333d, roughness: 0.82 });
  const soleMat = lpMat({ color: 0xe6e3d8, roughness: 0.9 });
  const bagMat = lpMat({ color: 0x825431, roughness: 0.78, metalness: 0.0 });
  const toteMat = lpMat({ color: 0xcfb994, roughness: 0.9, metalness: 0.0 });
  const brassMat = lpMat({ color: 0xe4b54a, roughness: 0.44, metalness: 0.55 });
  const caneMat = lpMat({ color: 0x624026, roughness: 0.76, metalness: 0.0 });
  const broomMat = lpMat({ color: 0x79502f, roughness: 0.84, metalness: 0.0 });
  const broomHeadMat = lpMat({ color: 0x9a8b68, roughness: 0.92, metalness: 0.0 });
  const cigaretteMat = lpMat({ color: 0xe7dfc9, roughness: 0.94, metalness: 0.0 });
  const emberMat = lpMat({ color: 0xd96b39, emissive: 0x7d2c12, emissiveIntensity: 0.28, roughness: 0.82 });
  const crumbMat = lpMat({ color: 0xc6a77a, roughness: 0.96, metalness: 0.0 });
  const scarfColors = [0xc9493b, 0xdda13d, 0x3b768c, 0x628055, 0x9b5a78];

  // Shared 64×96 indexed-colour newspaper bitmap used by the seller and kiosk.
  const newspaperTexture = createBitmapPaletteTexture(
    'newspaper',
    (ctx, p) => {
      ctx.fillStyle = p.paper;
      ctx.fillRect(0, 0, 64, 96);
      ctx.fillStyle = p.ink;
      ctx.fillRect(2, 2, 60, 12);
      ctx.fillStyle = p.highlight;
      ctx.font = 'bold 8px monospace';
      ctx.fillText('NOVINY', 6, 11);
      ctx.fillStyle = p.accent;
      ctx.fillRect(2, 16, 60, 3);
      ctx.fillStyle = p.shadow;
      ctx.fillRect(4, 23, 24, 16);
      ctx.fillStyle = p.mid;
      ctx.fillRect(6, 25, 20, 12);
      ctx.fillStyle = p.accent;
      ctx.fillRect(8, 28, 5, 5);
      ctx.fillStyle = p.ink;
      for (let row = 0; row < 7; row++) {
        const y = 44 + row * 6;
        ctx.fillRect(4, y, 25 + (row % 3) * 4, 2);
        ctx.fillRect(35, y, 24 - (row % 2) * 5, 2);
      }
      ctx.fillStyle = p.warning;
      ctx.fillRect(4, 88, 56, 4);
      ctx.fillStyle = p.ink;
      ctx.fillRect(7, 85, 20, 2);
      ctx.fillRect(34, 85, 23, 2);
    },
    { width: 64, height: 96 }
  );
  textures.push(newspaperTexture);
  const newspaperMat = tMat(
    createBitmapPaletteMaterial(newspaperTexture, {
      side: THREE.DoubleSide,
      roughness: 0.96,
    })
  );
  const newspaperPaperMat = lpMat({ color: 0xe7ddc5, roughness: 0.96, metalness: 0 });

  const kioskWoodMat = lpMat({ color: 0x5b4632, roughness: 0.9, metalness: 0 });
  const kioskTrimMat = lpMat({ color: 0x292c30, roughness: 0.78, metalness: 0.12 });
  const kioskAwningMat = lpMat({ color: 0x993c32, roughness: 0.86 });


  const tireMat = lpMat({ color: 0x22262d, roughness: 0.92, metalness: 0.0 }, carRim);
  const rimMat = lpMat({ color: 0xdbe2ea, roughness: 0.44, metalness: 0.52 }, carRim);
  const glassMat = tMat(
    patchPbrMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e3852,
        roughness: 0.14,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        flatShading: true,
      }),
      carRim
    )
  );
  const bumperMat = lpMat({ color: 0x2d333d, roughness: 0.78, metalness: 0.08 }, carRim);
  const archMat = lpMat({ color: 0x22272f, roughness: 0.84, metalness: 0.05 }, carRim);
  const grilleMat = lpMat({ color: 0x1a1e24, roughness: 0.82, metalness: 0.12 }, carRim);
  const plateMat = lpMat({ color: 0xf2f0e8, roughness: 0.78 }, carRim);
  const plateBandMat = lpMat({ color: 0x1e56a8, roughness: 0.72 }, carRim);
  const headlightMat = lpMat(
    {
      color: 0xfff8e0,
      emissive: 0xffd27a,
      emissiveIntensity: 1.65,
      roughness: 0.3,
    },
    { rimStrength: 0, rimPower: 2.8, heightFog: true }
  );

  const collarMat = lpMat({ color: 0xc24236, roughness: 0.78 });
  const noseMat = lpMat({ color: 0x211b19, roughness: 0.68 });
  const leashMat = tMat(new THREE.LineBasicMaterial({ color: 0x382a1e }));
  const beakMat = lpMat({ color: 0xeba438, roughness: 0.76 });
  const birdLegMat = lpMat({ color: 0xc96a60, roughness: 0.82 });
  const wingTipMat = lpMat({ color: 0x3c4654, roughness: 0.84 });
  const neckSheenMat = lpMat({ color: 0x4b8f82, roughness: 0.54, metalness: 0.18 });
  const chestLightMat = lpMat({ color: 0xa2acb9, roughness: 0.84 });
  const earInnerMat = lpMat({ color: 0xd99b9b, roughness: 0.86 });

  // --- 1. Build 10 stylized low-poly full-height articulated NPCs (~1.72m) ---
  const npcVisuals: NpcVisual[] = [];

  const pelvisGeo = tGeo(makeChamferBox(0.29, 0.15, 0.19, 0.025));
  const torsoPts = [
    new THREE.Vector2(0.01, -0.02),
    new THREE.Vector2(0.132, 0.0),
    new THREE.Vector2(0.148, 0.14),
    new THREE.Vector2(0.174, 0.33),
    new THREE.Vector2(0.152, 0.43),
    new THREE.Vector2(0.075, 0.455),
    new THREE.Vector2(0.01, 0.46),
  ];
  const torsoGeo = tGeo(new THREE.LatheGeometry(torsoPts, 8));
  const coatHemGeo = tGeo(new THREE.CylinderGeometry(0.146, 0.19, 0.25, 8));
  const lapelGeo = tGeo(new THREE.BoxGeometry(0.055, 0.22, 0.032));
  const beltGeo = tGeo(new THREE.CylinderGeometry(0.142, 0.142, 0.042, 8));
  const collarGeo = tGeo(new THREE.TorusGeometry(0.09, 0.032, 5, 8));
  const scarfTailGeo = tGeo(makeChamferBox(0.058, 0.18, 0.026, 0.008));
  const neckGeo = tGeo(new THREE.CylinderGeometry(0.046, 0.056, 0.095, 6));

  // Chiseled octagonal head with defined jawline
  const headPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.046, 0.012),
    new THREE.Vector2(0.078, 0.052),
    new THREE.Vector2(0.096, 0.112),
    new THREE.Vector2(0.096, 0.168),
    new THREE.Vector2(0.082, 0.214),
    new THREE.Vector2(0.01, 0.236),
  ];
  const headGeo = tGeo(new THREE.LatheGeometry(headPts, 8));
  const noseGeo = tGeo(new THREE.ConeGeometry(0.018, 0.046, 4));
  noseGeo.rotateX(Math.PI / 2);
  const earGeo = tGeo(new THREE.BoxGeometry(0.022, 0.048, 0.032));
  const eyeWhiteGeo = tGeo(new THREE.BoxGeometry(0.026, 0.02, 0.012));
  const eyePupilGeo = tGeo(new THREE.BoxGeometry(0.014, 0.016, 0.012));
  const eyeGlintGeo = tGeo(new THREE.BoxGeometry(0.005, 0.005, 0.004));
  const browGeo = tGeo(new THREE.BoxGeometry(0.032, 0.01, 0.012));
  const blinkMeshes: THREE.Object3D[] = [];

  // Hair & hat low-poly silhouettes
  const hairCapGeo = tGeo(new THREE.DodecahedronGeometry(0.11, 0));
  const hairQuiffGeo = tGeo(makeChamferBox(0.13, 0.068, 0.11, 0.015));
  const ponytailGeo = tGeo(new THREE.ConeGeometry(0.045, 0.16, 6));
  const bunGeo = tGeo(new THREE.IcosahedronGeometry(0.056, 0));
  const beanieGeo = tGeo(new THREE.CylinderGeometry(0.072, 0.108, 0.125, 8));
  const beanieRimGeo = tGeo(new THREE.TorusGeometry(0.1, 0.022, 5, 8));
  const pomGeo = tGeo(new THREE.IcosahedronGeometry(0.03, 0));
  const capBrimGeo = tGeo(makeChamferBox(0.13, 0.018, 0.095, 0.005));
  const beretGeo = tGeo(new THREE.CylinderGeometry(0.118, 0.092, 0.052, 8));

  // Tapered 6-sided faceted limbs + chunky low-poly footwear
  const upperArmGeo = tGeo(new THREE.CylinderGeometry(0.05, 0.042, 0.25, 6));
  const forearmGeo = tGeo(new THREE.CylinderGeometry(0.041, 0.032, 0.23, 6));
  const cuffGeo = tGeo(new THREE.CylinderGeometry(0.044, 0.042, 0.036, 6));
  const handGeo = tGeo(new THREE.DodecahedronGeometry(0.036, 0));
  const thighGeo = tGeo(new THREE.CylinderGeometry(0.072, 0.058, 0.38, 7));
  const calfGeo = tGeo(new THREE.CylinderGeometry(0.056, 0.042, 0.37, 7));
  const footUpperGeo = tGeo(makeChamferBox(0.096, 0.05, 0.195, 0.012));
  const footSoleGeo = tGeo(new THREE.BoxGeometry(0.102, 0.018, 0.205));
  const bagGeo = tGeo(makeChamferBox(0.125, 0.25, 0.23, 0.018));
  const bagFlapGeo = tGeo(makeChamferBox(0.135, 0.09, 0.235, 0.012));
  const strapGeo = tGeo(new THREE.BoxGeometry(0.03, 0.36, 0.018));
  const caneShaftGeo = tGeo(new THREE.CylinderGeometry(0.013, 0.01, 0.84, 5));
  const caneHandleGeo = tGeo(new THREE.BoxGeometry(0.026, 0.028, 0.12));
  const broomHeadGeo = tGeo(makeChamferBox(0.22, 0.07, 0.10, 0.01));
  const cigaretteGeo = tGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.105, 5));
  cigaretteGeo.rotateZ(Math.PI / 2);
  const cigaretteEmberGeo = tGeo(new THREE.SphereGeometry(0.009, 5, 4));
  const crumbGeo = tGeo(new THREE.IcosahedronGeometry(0.014, 0));
  const shoulderJointGeo = tGeo(new THREE.IcosahedronGeometry(0.056, 1));
  const elbowJointGeo = tGeo(new THREE.IcosahedronGeometry(0.044, 1));
  const hipJointGeo = tGeo(new THREE.IcosahedronGeometry(0.072, 1));
  const kneeJointGeo = tGeo(new THREE.IcosahedronGeometry(0.058, 1));

  for (let idx = 0; idx < initial.npcs.length; idx++) {
    const npc = initial.npcs[idx];
    const g = new THREE.Group();
    const heightScale =
      npc.role === 'Důchodkyně'
        ? 0.94
        : npc.role === 'Student'
          ? 0.98
          : npc.role === 'Pošták'
            ? 1.02
            : 0.96 + (idx % 3) * 0.025;

    const coatMat = lpMat({ color: npc.coatColor, roughness: 0.82 });
    const coatDarkMat = lpMat({ color: new THREE.Color(npc.coatColor).multiplyScalar(0.76), roughness: 0.86 });
    const pantsMat = lpMat({ color: npc.pantsColor, roughness: 0.88 });
    const hairMat = lpMat({ color: npc.hairColor, roughness: 0.84 });
    const scarfMat = lpMat({ color: scarfColors[idx % scarfColors.length], roughness: 0.86 });

    const body = new THREE.Group();
    body.scale.setScalar(heightScale);
    // Exact ground stack: hips(0.89) + hip(-0.04) + knee(-0.40) + foot(-0.39) + soleBottom(-0.060) = 0.000
    const baseBodyY = 0.89;
    body.position.set(0, baseBodyY, 0);
    g.add(body);

    const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
    pelvis.castShadow = true;
    body.add(pelvis);

    const longCoat = npc.role === 'Důchodkyně' || npc.role === 'Obyvatelka' || idx % 3 === 1;
    if (longCoat) {
      const hem = new THREE.Mesh(coatHemGeo, coatMat);
      hem.position.set(0, -0.055, 0);
      hem.scale.set(1.06, 1, 0.78);
      hem.castShadow = true;
      body.add(hem);
    }

    const torso = new THREE.Group();
    torso.position.set(0, 0.08, 0);
    body.add(torso);

    const chest = new THREE.Mesh(torsoGeo, coatMat);
    chest.scale.set(1.06, 1.0, 0.72);
    chest.castShadow = true;
    chest.receiveShadow = true;
    torso.add(chest);

    // Waist belt + lapels for crisp color-blocked silhouette
    const belt = new THREE.Mesh(beltGeo, coatDarkMat);
    belt.scale.set(1.06, 1, 0.74);
    belt.position.set(0, 0.04, 0);
    torso.add(belt);

    for (const sx of [-1, 1] as const) {
      const lapel = new THREE.Mesh(lapelGeo, coatDarkMat);
      lapel.position.set(sx * 0.052, 0.34, 0.112);
      lapel.rotation.z = sx * -0.22;
      lapel.rotation.x = -0.14;
      torso.add(lapel);
    }

    // Scarf collar + trailing scarf end
    const useScarf = idx % 2 === 0 || npc.role === 'Důchodkyně';
    const collar = new THREE.Mesh(collarGeo, useScarf ? scarfMat : coatDarkMat);
    collar.position.set(0, 0.44, 0.008);
    collar.rotation.x = Math.PI / 2 - 0.12;
    torso.add(collar);
    if (useScarf) {
      const st = new THREE.Mesh(scarfTailGeo, scarfMat);
      st.position.set(0.068, 0.36, 0.116);
      st.rotation.z = -0.18;
      st.rotation.x = -0.12;
      torso.add(st);
    }

    // Postman messenger bag or shopping tote
    if (npc.role === 'Pošták' || npc.role === 'Důchodkyně' || npc.role === 'Obyvatelka' || idx === 4) {
      const isPostal = npc.role === 'Pošták';
      const bMat = isPostal ? bagMat : toteMat;
      const bag = new THREE.Mesh(bagGeo, bMat);
      bag.position.set(-0.22, -0.02, -0.015);
      bag.rotation.z = 0.12;
      bag.castShadow = true;
      torso.add(bag);

      const flap = new THREE.Mesh(bagFlapGeo, isPostal ? coatDarkMat : bagMat);
      flap.position.set(-0.228, 0.075, -0.015);
      flap.rotation.z = 0.12;
      torso.add(flap);

      const latch = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.025, 0.028, 0.03)), brassMat);
      latch.position.set(-0.295, 0.038, 0.045);
      torso.add(latch);

      const strap = new THREE.Mesh(strapGeo, bagMat);
      strap.position.set(-0.135, 0.22, 0.085);
      strap.rotation.z = -0.36;
      torso.add(strap);
    }

    // Articulated chiseled head & neck (+Z facing)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.455, 0);
    torso.add(headPivot);

    const neck = new THREE.Mesh(neckGeo, skinShadeMat);
    neck.position.set(0, 0.04, 0);
    headPivot.add(neck);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(0, 0.075, 0);
    head.scale.set(0.92, 1, 1.02);
    head.castShadow = true;
    headPivot.add(head);

    const nose = new THREE.Mesh(noseGeo, skinShadeMat);
    nose.position.set(0, 0.172, 0.098);
    nose.rotation.x = 0.22;
    headPivot.add(nose);

    for (const sx of [-1, 1] as const) {
      const ear = new THREE.Mesh(earGeo, skinShadeMat);
      ear.position.set(sx * 0.092, 0.178, -0.005);
      ear.rotation.y = sx * -0.18;
      headPivot.add(ear);

      const ew = new THREE.Mesh(eyeWhiteGeo, scleraMat);
      ew.position.set(sx * 0.033, 0.194, 0.084);
      headPivot.add(ew);
      blinkMeshes.push(ew);
      const ep = new THREE.Mesh(eyePupilGeo, eyeMat);
      ep.position.set(sx * 0.033, 0.194, 0.089);
      headPivot.add(ep);
      blinkMeshes.push(ep);
      const eg = new THREE.Mesh(eyeGlintGeo, glintMat);
      eg.position.set(sx * 0.033 + 0.004, 0.199, 0.096);
      headPivot.add(eg);
      blinkMeshes.push(eg);

      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(sx * 0.033, 0.214, 0.086);
      brow.rotation.z = sx * -0.08;
      headPivot.add(brow);
    }

    if (npc.hatColor !== null) {
      const hatMat = lpMat({ color: npc.hatColor, roughness: 0.84 });
      if (npc.role === 'Důchodkyně') {
        const beret = new THREE.Mesh(beretGeo, hatMat);
        beret.position.set(0.008, 0.278, -0.01);
        beret.rotation.z = -0.14;
        beret.castShadow = true;
        headPivot.add(beret);
      } else {
        const beanie = new THREE.Mesh(beanieGeo, hatMat);
        beanie.position.set(0, 0.285, -0.004);
        beanie.scale.set(1.0, 1.0, 1.06);
        beanie.castShadow = true;
        headPivot.add(beanie);
        const rim = new THREE.Mesh(beanieRimGeo, hatMat);
        rim.position.set(0, 0.232, 0.0);
        rim.rotation.x = Math.PI / 2;
        headPivot.add(rim);
        if (npc.role === 'Pošták' || idx % 2 === 1) {
          const brim = new THREE.Mesh(capBrimGeo, hatMat);
          brim.position.set(0, 0.228, 0.098);
          brim.rotation.x = 0.16;
          headPivot.add(brim);
        } else {
          const pom = new THREE.Mesh(pomGeo, scarfMat);
          pom.position.set(0, 0.365, -0.015);
          headPivot.add(pom);
        }
      }
    } else {
      const hair = new THREE.Mesh(hairCapGeo, hairMat);
      hair.position.set(0, 0.252, -0.016);
      hair.scale.set(0.95, 0.86, 1.02);
      hair.castShadow = true;
      headPivot.add(hair);

      const style = idx % 3;
      if (style === 0) {
        const quiff = new THREE.Mesh(hairQuiffGeo, hairMat);
        quiff.position.set(0, 0.292, 0.048);
        quiff.rotation.x = -0.28;
        headPivot.add(quiff);
      } else if (style === 1) {
        const pt = new THREE.Mesh(ponytailGeo, hairMat);
        pt.position.set(0, 0.2, -0.135);
        pt.rotation.x = -0.58;
        headPivot.add(pt);
      } else {
        const bun = new THREE.Mesh(bunGeo, hairMat);
        bun.position.set(0, 0.255, -0.12);
        headPivot.add(bun);
      }
    }

    // Articulated arms (shoulder joint + upper arm + elbow ball + forearm + cuff + hand)
    const makeArm = (sx: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(sx * 0.205, 0.39, 0);
      torso.add(shoulder);

      const sBall = new THREE.Mesh(shoulderJointGeo, coatMat);
      sBall.castShadow = true;
      shoulder.add(sBall);

      const uArm = new THREE.Mesh(upperArmGeo, coatMat);
      uArm.position.set(0, -0.125, 0);
      uArm.castShadow = true;
      shoulder.add(uArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.255, 0);
      shoulder.add(elbow);

      const eBall = new THREE.Mesh(elbowJointGeo, coatMat);
      elbow.add(eBall);

      const fArm = new THREE.Mesh(forearmGeo, coatMat);
      fArm.position.set(0, -0.115, 0);
      fArm.castShadow = true;
      elbow.add(fArm);

      const cuff = new THREE.Mesh(cuffGeo, coatDarkMat);
      cuff.position.set(0, -0.205, 0);
      elbow.add(cuff);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(0, -0.238, 0);
      elbow.add(hand);

      const handAnchor = new THREE.Object3D();
      handAnchor.position.set(0, -0.245, 0.02);
      elbow.add(handAnchor);

      return { shoulder, elbow, handAnchor };
    };
    const armL = makeArm(-1);
    const armR = makeArm(1);

    // The newspaper seller holds a tiny printed broadsheet in his right hand.
    if (npc.role === 'Prodejce novin') {
      const paperGroup = new THREE.Group();
      paperGroup.position.set(0.005, -0.018, 0.045);
      paperGroup.rotation.set(-0.16, 0, -0.12);
      const foldedSheet = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.245, 0.325, 0.022)), newspaperPaperMat);
      paperGroup.add(foldedSheet);
      const paperCoverMat = tMat(newspaperMat.clone());
      paperCoverMat.polygonOffset = true;
      paperCoverMat.polygonOffsetFactor = -1;
      paperCoverMat.polygonOffsetUnits = -1;
      const cover = new THREE.Mesh(tGeo(new THREE.PlaneGeometry(0.225, 0.305)), paperCoverMat);
      cover.position.set(0, 0, 0.018);
      paperGroup.add(cover);
      armR.handAnchor.add(paperGroup);
    } else if (npc.role === 'Student') {
      // Small handheld phone with a cool emissive screen, held close to the chest.
      const phone = new THREE.Group();
      phone.position.set(0.005, -0.018, 0.035);
      phone.rotation.set(-0.12, 0, -0.08);
      const handset = new THREE.Mesh(
        tGeo(makeChamferBox(0.072, 0.125, 0.014, 0.008)),
        lpMat({ color: 0x202832, roughness: 0.38, metalness: 0.18 })
      );
      phone.add(handset);
      const screen = new THREE.Mesh(
        tGeo(new THREE.PlaneGeometry(0.056, 0.096)),
        lpMat({ color: 0x6abbd3, emissive: 0x277b9a, emissiveIntensity: 0.55, roughness: 0.3 })
      );
      screen.position.z = 0.008;
      phone.add(screen);
      armR.handAnchor.add(phone);
    } else if (npc.role === 'Pošták') {
      // A folded delivery envelope gives the postman a recognisable hand prop.
      const envelope = new THREE.Group();
      envelope.position.set(0.004, -0.024, 0.035);
      const paper = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.14, 0.10, 0.008)),
        lpMat({ color: 0xe9dfc9, roughness: 0.94 })
      );
      envelope.add(paper);
      const flap = new THREE.Mesh(
        tGeo(new THREE.PlaneGeometry(0.12, 0.035)),
        lpMat({ color: 0xb9a98c, roughness: 0.9, side: THREE.DoubleSide })
      );
      flap.position.set(0, 0.022, 0.005);
      envelope.add(flap);
      armR.handAnchor.add(envelope);
    }

    // Role-specific handheld props keep new situational idles readable.
    if (npc.role === 'Údržbář') {
      const broom = new THREE.Group();
      broom.position.set(0.005, -0.035, 0.035);
      broom.rotation.z = -0.16;
      const shaft = new THREE.Mesh(caneShaftGeo, broomMat);
      shaft.position.y = -0.28;
      broom.add(shaft);
      const bristles = new THREE.Mesh(broomHeadGeo, broomHeadMat);
      bristles.position.set(0, -0.70, 0.025);
      bristles.rotation.z = -0.08;
      broom.add(bristles);
      armR.handAnchor.add(broom);
    } else if (npc.role === 'Dělník') {
      const cigarette = new THREE.Group();
      cigarette.position.set(0.005, -0.01, 0.035);
      const stick = new THREE.Mesh(cigaretteGeo, cigaretteMat);
      cigarette.add(stick);
      const ember = new THREE.Mesh(cigaretteEmberGeo, emberMat);
      ember.position.x = 0.055;
      cigarette.add(ember);
      armR.handAnchor.add(cigarette);
    } else if (npc.role === 'Důchodkyně') {
      const crumbs = new THREE.Group();
      for (let crumb = 0; crumb < 4; crumb++) {
        const piece = new THREE.Mesh(crumbGeo, crumbMat);
        piece.position.set((crumb % 2) * 0.025 - 0.012, -0.045 - Math.floor(crumb / 2) * 0.022, 0.02);
        crumbs.add(piece);
      }
      armR.handAnchor.add(crumbs);
    }

    // Walking cane for Důchodkyně in right hand
    if (npc.role === 'Důchodkyně' && !npc.hasDog) {
      const cane = new THREE.Group();
      cane.position.set(0, -0.24, 0.02);
      cane.rotation.x = 0.16;
      const shaft = new THREE.Mesh(caneShaftGeo, caneMat);
      shaft.position.set(0, -0.4, 0);
      shaft.castShadow = true;
      cane.add(shaft);
      const handle = new THREE.Mesh(caneHandleGeo, caneMat);
      handle.position.set(0, 0.02, -0.04);
      cane.add(handle);
      armR.elbow.add(cane);
    }

    // Articulated legs (hip ball + thigh + knee ball + calf + ankle + chunky retro shoes)
    const makeLeg = (sx: number) => {
      const hip = new THREE.Group();
      hip.position.set(sx * 0.098, -0.04, 0);
      body.add(hip);

      const hBall = new THREE.Mesh(hipJointGeo, pantsMat);
      hip.add(hBall);

      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.set(0, -0.19, 0);
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.4, 0);
      hip.add(knee);

      const kBall = new THREE.Mesh(kneeJointGeo, pantsMat);
      knee.add(kBall);

      const calf = new THREE.Mesh(calfGeo, pantsMat);
      calf.position.set(0, -0.19, 0);
      calf.castShadow = true;
      knee.add(calf);

      const foot = new THREE.Group();
      foot.position.set(0, -0.39, 0);
      knee.add(foot);

      const shoe = new THREE.Mesh(footUpperGeo, shoeMat);
      shoe.position.set(0, -0.026, 0.038);
      foot.add(shoe);

      const sole = new THREE.Mesh(footSoleGeo, soleMat);
      sole.position.set(0, -0.051, 0.038);
      foot.add(sole);

      return { hip, knee, foot };
    };
    const legL = makeLeg(-1);
    const legR = makeLeg(1);

    const strollerWheels: THREE.Object3D[] = [];
    if (npc.hasStroller) {
      const stroller = new THREE.Group();
      stroller.position.set(0, 0, 0.72);
      const strollerFrameMat = lpMat({ color: 0x445149, roughness: 0.72, metalness: 0.2 });
      const strollerFabricMat = lpMat({ color: 0x4f7980, roughness: 0.9 });
      const strollerTrimMat = lpMat({ color: 0xe7d8b8, roughness: 0.86 });
      const strollerTireMat = lpMat({ color: 0x24282a, roughness: 0.91 });
      const strollerHubMat = lpMat({ color: 0xb9b8aa, roughness: 0.62, metalness: 0.24 });
      const strollerSeat = new THREE.Mesh(tGeo(makeChamferBox(0.46, 0.3, 0.4, 0.035)), strollerFabricMat);
      strollerSeat.position.set(0, 0.52, 0.18);
      strollerSeat.castShadow = true;
      stroller.add(strollerSeat);
      const strollerCanopy = new THREE.Mesh(tGeo(makeChamferBox(0.55, 0.15, 0.38, 0.025)), strollerTrimMat);
      strollerCanopy.position.set(0, 0.76, 0.27);
      strollerCanopy.rotation.x = -0.14;
      strollerCanopy.castShadow = true;
      stroller.add(strollerCanopy);
      const babyHead = new THREE.Mesh(tGeo(new THREE.DodecahedronGeometry(0.082, 0)), skinMat);
      babyHead.position.set(0, 0.58, 0.38);
      stroller.add(babyHead);
      const strollerHandle = new THREE.Mesh(tGeo(makeChamferBox(0.58, 0.055, 0.055, 0.012)), strollerFrameMat);
      strollerHandle.position.set(0, 0.92, -0.32);
      stroller.add(strollerHandle);
      for (const side of [-1, 1] as const) {
        const frameRail = new THREE.Mesh(tGeo(makeChamferBox(0.045, 0.48, 0.045, 0.008)), strollerFrameMat);
        frameRail.position.set(side * 0.22, 0.36, 0.02);
        frameRail.rotation.x = side * 0.12;
        stroller.add(frameRail);
        const wheel = new THREE.Group();
        wheel.position.set(side * 0.31, 0.15, 0.03);
        const tire = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.055, 8)), strollerTireMat);
        tire.rotation.z = Math.PI * 0.5;
        tire.castShadow = true;
        wheel.add(tire);
        const hub = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.065, 6)), strollerHubMat);
        hub.rotation.z = Math.PI * 0.5;
        wheel.add(hub);
        strollerWheels.push(wheel);
        stroller.add(wheel);
      }
      const strollerBasket = new THREE.Mesh(tGeo(makeChamferBox(0.38, 0.13, 0.3, 0.018)), strollerFabricMat);
      strollerBasket.position.set(0, 0.27, 0.15);
      stroller.add(strollerBasket);
      g.add(stroller);
    }

    root.add(g);
    npcVisuals.push({
      root: g,
      body,
      torso,
      headPivot,
      leftHip: legL.hip,
      leftKnee: legL.knee,
      leftFoot: legL.foot,
      rightHip: legR.hip,
      rightKnee: legR.knee,
      rightFoot: legR.foot,
      leftShoulder: armL.shoulder,
      leftElbow: armL.elbow,
      rightShoulder: armR.shoulder,
      rightElbow: armR.elbow,
      handAnchor: armR.handAnchor,
      coatMat,
      blinkMeshes,
      strollerWheels: strollerWheels.length > 0 ? strollerWheels : undefined,
      baseBodyY,
      heightScale,
    });
  }

  // --- 2. Period newspaper kiosk at the north-west promenade ---
  // Its footprint is mirrored by WORLD_PROP_BOXES in core/locomotion.ts.
  const newsKiosk = new THREE.Group();
  newsKiosk.name = 'NewspaperKiosk';
  const kioskBody = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(0.98, 1.28, 0.62)),
    kioskWoodMat
  );
  kioskBody.position.set(0, 0.72, 0);
  kioskBody.castShadow = true;
  kioskBody.receiveShadow = true;
  newsKiosk.add(kioskBody);

  const kioskBase = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(1.08, 0.12, 0.7)),
    kioskTrimMat
  );
  kioskBase.position.set(0, 0.12, 0);
  kioskBase.castShadow = true;
  newsKiosk.add(kioskBase);

  const kioskHeader = new THREE.Mesh(
    tGeo(new THREE.BoxGeometry(1.06, 0.22, 0.68)),
    kioskAwningMat
  );
  kioskHeader.position.set(0, 1.43, 0);
  kioskHeader.castShadow = true;
  newsKiosk.add(kioskHeader);

  // Keep the printed sign just clear of the header face; a tiny gap plus polygon
  // offset avoids depth-buffer flicker when the ISO camera moves across the kiosk.
  const kioskSignMat = tMat(newspaperMat.clone());
  kioskSignMat.polygonOffset = true;
  kioskSignMat.polygonOffsetFactor = -1;
  kioskSignMat.polygonOffsetUnits = -1;
  const kioskSign = new THREE.Mesh(
    tGeo(new THREE.PlaneGeometry(0.78, 0.17)),
    kioskSignMat
  );
  kioskSign.position.set(0, 1.43, 0.358);
  newsKiosk.add(kioskSign);

  // Visible stacks along the front counter; all pieces sit above the counter plane.
  for (let stack = 0; stack < 3; stack++) {
    const pile = new THREE.Mesh(
      tGeo(new THREE.BoxGeometry(0.20, 0.045, 0.24)),
      newspaperPaperMat
    );
    pile.position.set(-0.28 + stack * 0.28, 1.06 + (stack % 2) * 0.025, 0.34);
    pile.rotation.y = (stack - 1) * 0.08;
    newsKiosk.add(pile);
  }
  newsKiosk.position.set(-20.8, 0.08, -1.5);
  root.add(newsKiosk);

  // --- 3. Build 2 faceted low-poly dogs + curved sagging leashes ---
  const dogVisuals: DogVisual[] = [];
  const dogTorsoGeo = tGeo(new THREE.CylinderGeometry(0.105, 0.132, 0.44, 6));
  dogTorsoGeo.rotateX(Math.PI / 2);
  const dogChestGeo = tGeo(new THREE.DodecahedronGeometry(0.132, 0));
  const dogNeckGeo = tGeo(new THREE.CylinderGeometry(0.068, 0.088, 0.15, 6));
  const dogHeadGeo = tGeo(new THREE.DodecahedronGeometry(0.112, 0));
  const dogSnoutGeo = tGeo(new THREE.CylinderGeometry(0.038, 0.058, 0.145, 5));
  dogSnoutGeo.rotateX(Math.PI / 2);
  const dogFlopEarGeo = tGeo(makeChamferBox(0.044, 0.13, 0.068, 0.008));
  const dogPointEarGeo = tGeo(new THREE.ConeGeometry(0.044, 0.13, 4));
  const dogLegGeo = tGeo(new THREE.CylinderGeometry(0.034, 0.025, 0.25, 5));
  const dogPawGeo = tGeo(makeChamferBox(0.054, 0.036, 0.078, 0.008));
  const dogTailGeo = tGeo(new THREE.ConeGeometry(0.032, 0.26, 5));
  dogTailGeo.rotateX(-Math.PI / 2.6);
  const dogCollarGeo = tGeo(new THREE.TorusGeometry(0.08, 0.017, 4, 6));

  for (let dIdx = 0; dIdx < initial.dogs.length; dIdx++) {
    const dog = initial.dogs[dIdx];
    const g = new THREE.Group();
    const bodyMat = lpMat({ color: dog.bodyColor, roughness: 0.82 });
    const accentMat = lpMat({ color: dog.accentColor, roughness: 0.84 });

    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 0.34, 0);
    g.add(bodyGroup);

    const torso = new THREE.Mesh(dogTorsoGeo, bodyMat);
    torso.scale.set(0.95, 1.0, 1.05);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const chest = new THREE.Mesh(dogChestGeo, accentMat);
    chest.position.set(0, -0.005, 0.19);
    chest.scale.set(0.92, 1.02, 0.88);
    bodyGroup.add(chest);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.08, 0.24);
    bodyGroup.add(headPivot);

    const neck = new THREE.Mesh(dogNeckGeo, bodyMat);
    neck.position.set(0, 0.045, 0.035);
    neck.rotation.x = 0.55;
    headPivot.add(neck);

    const collar = new THREE.Mesh(dogCollarGeo, collarMat);
    collar.position.set(0, 0.036, 0.045);
    collar.rotation.x = 0.55;
    headPivot.add(collar);

    const tag = new THREE.Mesh(tGeo(new THREE.OctahedronGeometry(0.02, 0)), brassMat);
    tag.position.set(0, -0.022, 0.102);
    headPivot.add(tag);

    const head = new THREE.Mesh(dogHeadGeo, bodyMat);
    head.position.set(0, 0.105, 0.085);
    head.scale.set(0.94, 0.92, 1.08);
    head.castShadow = true;
    headPivot.add(head);

    const snout = new THREE.Mesh(dogSnoutGeo, accentMat);
    snout.position.set(0, 0.075, 0.195);
    headPivot.add(snout);

    const nose = new THREE.Mesh(tGeo(new THREE.OctahedronGeometry(0.024, 0)), noseMat);
    nose.position.set(0, 0.088, 0.268);
    headPivot.add(nose);

    const pointed = dIdx % 2 === 1;
    for (const sx of [-1, 1] as const) {
      const eye = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.02, 0.02, 0.015)), eyeMat);
      eye.position.set(sx * 0.052, 0.132, 0.16);
      headPivot.add(eye);

      if (pointed) {
        const ear = new THREE.Mesh(dogPointEarGeo, accentMat);
        ear.position.set(sx * 0.068, 0.215, 0.055);
        ear.rotation.z = -sx * 0.2;
        headPivot.add(ear);
      } else {
        const ear = new THREE.Mesh(dogFlopEarGeo, accentMat);
        ear.position.set(sx * 0.095, 0.12, 0.06);
        ear.rotation.z = sx * 0.34;
        ear.rotation.x = 0.18;
        headPivot.add(ear);
      }
    }

    const tail = new THREE.Group();
    tail.position.set(0, 0.07, -0.24);
    const tailMesh = new THREE.Mesh(dogTailGeo, accentMat);
    tailMesh.position.set(0, 0.1, -0.08);
    tail.add(tailMesh);
    bodyGroup.add(tail);

    const legs: THREE.Group[] = [];
    for (const [lx, lz] of [
      [-0.085, 0.19],
      [0.085, 0.19],
      [-0.085, -0.19],
      [0.085, -0.19],
    ]) {
      const lp = new THREE.Group();
      lp.position.set(lx, -0.05, lz);
      const lm = new THREE.Mesh(dogLegGeo, bodyMat);
      lm.position.y = -0.125;
      lm.castShadow = true;
      lp.add(lm);
      const paw = new THREE.Mesh(dogPawGeo, accentMat);
      paw.position.set(0, -0.268, 0.02);
      lp.add(paw);
      bodyGroup.add(lp);
      legs.push(lp);
    }

    const leashGeo = tGeo(new THREE.BufferGeometry());
    const leashPosAttr = new THREE.BufferAttribute(new Float32Array((LEASH_SEGS + 1) * 3), 3);
    leashGeo.setAttribute('position', leashPosAttr);
    const leashLine = new THREE.Line(leashGeo, leashMat);
    leashLine.frustumCulled = false;
    root.add(leashLine);

    root.add(g);
    dogVisuals.push({ root: g, bodyGroup, headPivot, legs, tail, leashLine, leashPosAttr });
  }

  // --- 3. Build 4 grounded two-volume Czech vintage cars with crisp zero-z-fight windows ---
  const carVisuals: CarVisual[] = [];
  const wheelGeo = tGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.21, 10));
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = tGeo(new THREE.CylinderGeometry(0.185, 0.185, 0.225, 8));
  rimGeo.rotateX(Math.PI / 2);
  const spokeGeo = tGeo(new THREE.BoxGeometry(0.32, 0.045, 0.232));
  const hubGeo = tGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.245, 6));
  hubGeo.rotateX(Math.PI / 2);
  const archGeo = tGeo(new THREE.BoxGeometry(0.76, 0.28, 0.12));
  const mirrorGeo = tGeo(makeChamferBox(0.12, 0.095, 0.17, 0.014));
  const headlightPoolGeo = tGeo(new THREE.PlaneGeometry(3.8, 2.3));
  headlightPoolGeo.rotateX(-Math.PI / 2);
  const headlightPoolTex = makeHeadlightPoolTexture();
  textures.push(headlightPoolTex);

  const addSlopedPillar = (
    parent: THREE.Group,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z: number,
    thickness: number,
    mat: THREE.Material
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const pLen = Math.hypot(dx, dy);
    const bar = new THREE.Mesh(tGeo(new THREE.BoxGeometry(thickness, pLen + 0.02, 0.036)), mat);
    bar.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, z);
    bar.rotation.z = -Math.atan2(dx, dy);
    parent.add(bar);
  };

  // Indexed-colour insignia for the period Veřejná bezpečnost service vehicle.
  const trafficVbBadgeTexture = createBitmapPaletteTexture(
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
  textures.push(trafficVbBadgeTexture);
  const trafficVbBadgeMat = tMat(
    createBitmapPaletteMaterial(trafficVbBadgeTexture, {
      side: THREE.DoubleSide,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const trafficTruckWheelGeo = tGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 12));
  trafficTruckWheelGeo.rotateX(Math.PI / 2);
  const trafficTruckRimGeo = tGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.35, 10));
  trafficTruckRimGeo.rotateX(Math.PI / 2);

  for (const car of initial.cars) {
    const g = new THREE.Group();
    g.name = `TrafficVehicle-${car.bodyStyle}`;
    const bodyGroup = new THREE.Group();
    g.add(bodyGroup);

    const isTruck = car.bodyStyle === 'tatra_815';
    const isFavorit = car.bodyStyle === 'favorit';
    const isVb = car.bodyStyle === 'vb_120';
    const isWagon = isFavorit;
    const paintMat = lpMat(
      { color: car.bodyColor, roughness: 0.48, metalness: 0.12 },
      carRim
    );
    const serviceYellowMat = lpMat({ color: 0xd5b52f, roughness: 0.68, metalness: 0.06 }, carRim);
    const truckBedMat = lpMat({ color: 0x7d7770, roughness: 0.86, metalness: 0.12 }, carRim);
    const truckDarkMat = lpMat({ color: 0x2d3034, roughness: 0.84, metalness: 0.08 }, carRim);
    const brakeLightMat = lpMat(
      {
        color: 0xff3b30,
        emissive: 0xcc1812,
        emissiveIntensity: 0.9,
        roughness: 0.16,
      },
      { rimStrength: 0, rimPower: 2.8, heightFog: true }
    );
    const headlightPoolMat = tMat(
      new THREE.MeshBasicMaterial({
        map: headlightPoolTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        blending: THREE.AdditiveBlending,
      })
    );
    headlightPoolMat.userData.ps1Skip = true;

    const roofBeaconMaterials: THREE.MeshStandardMaterial[] = [];
    const len = car.length;
    const width = car.width ?? 1.62;
    const hl = len * 0.5;
    const hw = width * 0.5;

    if (isTruck) {
      // Tatra 815 S1: 6×6 chassis, a high cab, visible spare wheel and steel dump bed.
      const chassis = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(len * 0.94, 0.46, width * 0.84)),
        truckDarkMat
      );
      chassis.position.y = 0.54;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      bodyGroup.add(chassis);

      const bedLength = 3.82;
      const bedCenterX = -1.72;
      const bedFloor = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(bedLength, 0.15, width * 0.94)),
        truckBedMat
      );
      bedFloor.position.set(bedCenterX, 1.03, 0);
      bedFloor.castShadow = true;
      bodyGroup.add(bedFloor);

      for (const side of [-1, 1] as const) {
        const rail = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(bedLength, 0.96, 0.10)),
          truckBedMat
        );
        rail.position.set(bedCenterX, 1.57, side * (hw - 0.08));
        rail.castShadow = true;
        bodyGroup.add(rail);
      }
      const rearGate = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.12, 0.96, width * 0.94)),
        truckBedMat
      );
      rearGate.position.set(-3.78, 1.57, 0);
      bodyGroup.add(rearGate);

      const frontBulkhead = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.12, 0.96, width * 0.94)),
        truckBedMat
      );
      frontBulkhead.position.set(0.30, 1.57, 0);
      bodyGroup.add(frontBulkhead);

      const cab = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(2.40, 1.92, width * 0.91)),
        paintMat
      );
      cab.position.set(2.35, 1.55, 0);
      cab.castShadow = true;
      cab.receiveShadow = true;
      bodyGroup.add(cab);

      const bonnet = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.76, 0.48, width * 0.90)),
        paintMat
      );
      bonnet.position.set(3.92, 1.17, 0);
      bonnet.castShadow = true;
      bodyGroup.add(bonnet);

      const windscreen = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.045, 0.78, width * 0.78)),
        glassMat
      );
      windscreen.position.set(3.575, 2.20, 0);
      bodyGroup.add(windscreen);
      for (const side of [-1, 1] as const) {
        const sideGlass = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(1.25, 0.72, 0.035)),
          glassMat
        );
        sideGlass.position.set(2.36, 2.18, side * (hw * 0.92));
        bodyGroup.add(sideGlass);
        const mirror = new THREE.Mesh(mirrorGeo, truckDarkMat);
        mirror.position.set(3.08, 1.88, side * (hw + 0.18));
        bodyGroup.add(mirror);
      }

      const cabRoof = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(2.48, 0.14, width * 0.94)),
        paintMat
      );
      cabRoof.position.set(2.34, 2.54, 0);
      bodyGroup.add(cabRoof);

      // Period Tatra cab details: pressed door seams, grab handles, steps and dump-bed ribs.
      for (const side of [-1, 1] as const) {
        const doorSeam = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.022, 0.86, 0.018)),
          truckDarkMat
        );
        doorSeam.position.set(2.55, 1.60, side * (hw * 0.92 + 0.012));
        bodyGroup.add(doorSeam);

        const handle = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.15, 0.028, 0.026)),
          rimMat
        );
        handle.position.set(2.77, 1.74, side * (hw * 0.92 + 0.023));
        bodyGroup.add(handle);

        const step = new THREE.Mesh(
          tGeo(makeChamferBox(0.92, 0.10, 0.14, 0.012)),
          truckDarkMat
        );
        // Keep the running board below and outside the chassis side so it remains visible.
        step.position.set(2.30, 0.37, side * (hw + 0.035));
        bodyGroup.add(step);

        for (let rib = 0; rib < 4; rib++) {
          const support = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.065, 0.94, 0.12)),
            truckDarkMat
          );
          support.position.set(-3.05 + rib * 0.88, 1.57, side * (hw - 0.08));
          bodyGroup.add(support);
        }
      }

      // Vertical spare wheel behind the cab.
      const spare = new THREE.Mesh(trafficTruckWheelGeo, tireMat);
      spare.position.set(0.58, 1.48, 0);
      spare.rotation.z = Math.PI / 2;
      bodyGroup.add(spare);
      const spareRim = new THREE.Mesh(trafficTruckRimGeo, rimMat);
      spareRim.position.copy(spare.position);
      spareRim.rotation.copy(spare.rotation);
      bodyGroup.add(spareRim);

      const bumper = new THREE.Mesh(
        tGeo(makeChamferBox(0.22, 0.22, width + 0.14, 0.025)),
        truckDarkMat
      );
      bumper.position.set(hl - 0.02, 0.46, 0);
      bodyGroup.add(bumper);
      const grille = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.06, 0.45, 1.05)),
        grilleMat
      );
      grille.position.set(hl - 0.12, 1.28, 0);
      bodyGroup.add(grille);
      for (const side of [-1, 1] as const) {
        const lamp = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.08, 0.20, 0.30)),
          headlightMat
        );
        lamp.position.set(hl - 0.10, 0.91, side * 0.91);
        bodyGroup.add(lamp);
        const rearLamp = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.10, 0.32, 0.18)),
          brakeLightMat
        );
        rearLamp.position.set(-hl + 0.02, 1.19, side * (hw - 0.05));
        bodyGroup.add(rearLamp);
      }

      const axleXs = [2.45, -1.08, -2.72];
      for (const x of axleXs) {
        for (const z of [-hw + 0.10, hw - 0.10]) {
          const wg = new THREE.Group();
          wg.position.set(x, 0.46, z);
          const tire = new THREE.Mesh(trafficTruckWheelGeo, tireMat);
          tire.castShadow = true;
          wg.add(tire);
          const rim = new THREE.Mesh(trafficTruckRimGeo, rimMat);
          wg.add(rim);
          const hub = new THREE.Mesh(hubGeo, rimMat);
          wg.add(hub);
          bodyGroup.add(wg);
          // The same wheel angle drives all six wheels without accumulating objects.
          (g.userData.trafficWheels ??= []).push(wg);
        }
      }
    } else {
      const gh = getCarGreenhouseBounds(len, isWagon);
      // Distinct two-volume passenger-car shells; the Favorit has the longer upright hatch.
      const lowerBody = new THREE.Mesh(tGeo(buildCarLowerBodyGeometry(len)), paintMat);
      lowerBody.castShadow = true;
      lowerBody.receiveShadow = true;
      bodyGroup.add(lowerBody);

      const greenhouse = new THREE.Mesh(
        tGeo(buildCarGreenhouseGeometry(len, isWagon)),
        glassMat
      );
      greenhouse.castShadow = false;
      greenhouse.receiveShadow = true;
      bodyGroup.add(greenhouse);

      const roofCap = new THREE.Mesh(
        tGeo(buildCarRoofCapGeometry(len, isWagon)),
        paintMat
      );
      roofCap.castShadow = true;
      bodyGroup.add(roofCap);

      for (const side of [-1, 1] as const) {
        addSlopedPillar(bodyGroup, gh.frontBotX, gh.yBot, gh.frontTopX, gh.yTop, side * 0.764, 0.068, paintMat);
        addSlopedPillar(bodyGroup, gh.rearBotX, gh.yBot, gh.rearTopX, gh.yTop, side * 0.764, 0.095, paintMat);
        const bPillarX = isFavorit ? -0.10 : -0.06;
        addSlopedPillar(bodyGroup, bPillarX, gh.yBot, bPillarX, gh.yTop, side * 0.764, 0.072, archMat);
        if (isFavorit) {
          const dPillarX = -hl * 0.48;
          addSlopedPillar(bodyGroup, dPillarX, gh.yBot, dPillarX, gh.yTop, side * 0.764, 0.072, archMat);
        }
        const sill = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(gh.frontBotX - gh.rearBotX, 0.032, 0.04)),
          archMat
        );
        sill.position.set((gh.frontBotX + gh.rearBotX) * 0.5, gh.yBot + 0.025, side * 0.764);
        bodyGroup.add(sill);
      }

      const bumperMat = isVb || car.bodyStyle === 'skoda_105' ? rimMat : archMat;
      const frontBumper = new THREE.Mesh(
        tGeo(makeChamferBox(0.18, 0.18, width + 0.06, 0.02)),
        bumperMat
      );
      frontBumper.position.set(hl - 0.02, 0.36, 0);
      bodyGroup.add(frontBumper);
      const rearBumper = new THREE.Mesh(
        tGeo(makeChamferBox(0.18, 0.18, width + 0.06, 0.02)),
        bumperMat
      );
      rearBumper.position.set(-hl + 0.02, 0.36, 0);
      bodyGroup.add(rearBumper);

      const sideTrim = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(len * 0.82, 0.055, 0.035)),
        bumperMat
      );
      for (const side of [-1, 1] as const) {
        const trim = sideTrim.clone();
        trim.position.set(0, 0.54, side * (width * 0.5 + 0.012));
        bodyGroup.add(trim);
        const mirror = new THREE.Mesh(mirrorGeo, bumperMat);
        mirror.position.set(gh.frontBotX - 0.22, 0.90, side * (width * 0.5 + 0.08));
        bodyGroup.add(mirror);

        // Door gaps and stamped handles give both period Škoda shells a less toy-like read.
        for (const doorX of isFavorit ? [0.34, -0.66] : [0.25]) {
          const seam = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.018, 0.40, 0.014)),
            archMat
          );
          seam.position.set(doorX, 0.67, side * (width * 0.5 + 0.011));
          bodyGroup.add(seam);

          const handle = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.12, 0.026, 0.018)),
            rimMat
          );
          handle.position.set(doorX + 0.13, 0.80, side * (width * 0.5 + 0.019));
          bodyGroup.add(handle);
        }

        const tailLamp = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.10, 0.17, 0.22)),
          brakeLightMat
        );
        tailLamp.position.set(-hl - 0.04, 0.58, side * (width * 0.5 - 0.24));
        bodyGroup.add(tailLamp);
      }

      // Rear-engine cooling slots on the 105/120 family, above the bumper and between tail lamps.
      if (!isFavorit) {
        for (let slot = 0; slot < 5; slot++) {
          const vent = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.026, 0.014, width * 0.34)),
            grilleMat
          );
          vent.position.set(-hl - 0.018, 0.57 + slot * 0.034, 0);
          bodyGroup.add(vent);
        }
      } else {
        // The Favorit hatch receives a rear-window wiper rather than the 105's engine vents.
        const rearWiper = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.035, 0.018, 0.58)),
          archMat
        );
        rearWiper.position.set(-hl * 0.80 - 0.045, 1.12, 0);
        rearWiper.rotation.y = Math.PI / 2;
        bodyGroup.add(rearWiper);
      }

      const grille = new THREE.Mesh(
        tGeo(new THREE.BoxGeometry(0.08, 0.16, width * 0.42)),
        grilleMat
      );
      grille.position.set(hl + 0.04, 0.58, 0);
      bodyGroup.add(grille);

      const frontPlate = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.05, 0.1, 0.44)), plateMat);
      frontPlate.position.set(hl + 0.08, 0.36, 0);
      bodyGroup.add(frontPlate);
      const rearPlate = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.05, 0.1, 0.44)), plateMat);
      rearPlate.position.set(-hl - 0.08, 0.36, 0);
      bodyGroup.add(rearPlate);

      for (const side of [-1, 1] as const) {
        if (car.bodyStyle === 'skoda_105') {
          const lamp = new THREE.Mesh(
            tGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 12)),
            headlightMat
          );
          lamp.rotation.z = Math.PI / 2;
          lamp.position.set(hl + 0.045, 0.61, side * 0.48);
          bodyGroup.add(lamp);
        } else {
          const lamp = new THREE.Mesh(
            tGeo(new THREE.BoxGeometry(0.08, 0.17, 0.25)),
            headlightMat
          );
          lamp.position.set(hl + 0.04, 0.60, side * (width * 0.5 - 0.25));
          bodyGroup.add(lamp);
        }
      }

      if (isVb) {
        const servicePanel = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(1.55, 0.25, 0.038)),
          serviceYellowMat
        );
        for (const side of [-1, 1] as const) {
          const panel = servicePanel.clone();
          panel.position.set(-0.02, 0.64, side * (width * 0.5 + 0.017));
          bodyGroup.add(panel);
          const badge = new THREE.Mesh(
            tGeo(new THREE.PlaneGeometry(0.42, 0.22)),
            trafficVbBadgeMat
          );
          badge.position.set(-0.02, 0.65, side * (width * 0.5 + 0.041));
          if (side < 0) badge.rotation.y = Math.PI;
          bodyGroup.add(badge);
        }
        const beaconBase = new THREE.Mesh(
          tGeo(new THREE.BoxGeometry(0.44, 0.05, 0.18)),
          archMat
        );
        beaconBase.position.set(0.04, 1.46, 0);
        bodyGroup.add(beaconBase);
        const blueMat = lpMat({
          color: 0x2b6cb0,
          emissive: 0x1645bd,
          emissiveIntensity: 0.25,
          roughness: 0.24,
        });
        const redMat = lpMat({
          color: 0x9b3730,
          emissive: 0x8b1e2d,
          emissiveIntensity: 0.12,
          roughness: 0.26,
        });
        roofBeaconMaterials.push(blueMat, redMat);
        const blue = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.095, 8, 6)), blueMat);
        blue.position.set(-0.10, 1.55, 0);
        bodyGroup.add(blue);
        const red = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.095, 8, 6)), redMat);
        red.position.set(0.17, 1.55, 0);
        bodyGroup.add(red);
      }
    }

    // Headlight pool: a single, depth-tested decal above the asphalt.
    const headlightPool = new THREE.Mesh(headlightPoolGeo, headlightPoolMat);
    headlightPool.position.set(hl + (isTruck ? 3.4 : 1.85), 0.052, 0);
    headlightPool.renderOrder = 2;
    g.add(headlightPool);

    const wheels: THREE.Object3D[] = isTruck
      ? (g.userData.trafficWheels as THREE.Object3D[])
      : [];

    if (!isTruck) {
      const wx = len * 0.31;
      for (const [x, z] of [
        [wx, width * 0.5 + 0.025],
        [wx, -width * 0.5 - 0.025],
        [-wx, width * 0.5 + 0.025],
        [-wx, -width * 0.5 - 0.025],
      ]) {
        const wheel = new THREE.Group();
        wheel.position.set(x, 0.30, z);
        const tire = new THREE.Mesh(wheelGeo, tireMat);
        tire.castShadow = true;
        wheel.add(tire);
        const rim = new THREE.Mesh(rimGeo, rimMat);
        wheel.add(rim);
        for (let sa = 0; sa < 2; sa++) {
          const spoke = new THREE.Mesh(spokeGeo, bumperMat);
          spoke.rotation.z = sa * (Math.PI / 2);
          wheel.add(spoke);
        }
        wheel.add(new THREE.Mesh(hubGeo, rimMat));
        bodyGroup.add(wheel);
        wheels.push(wheel);
      }
    }

    g.rotation.y = car.dir === 1 ? 0 : Math.PI;
    root.add(g);
    carVisuals.push({ root: g, bodyGroup, wheels, brakeLightMat, headlightPoolMat, roofBeaconMaterials });
  }

  // --- 4. Build 3 sleek low-poly cats ---
  const catVisuals: CatVisual[] = [];
  const catBodyGeo = tGeo(new THREE.CylinderGeometry(0.072, 0.088, 0.34, 6));
  catBodyGeo.rotateX(Math.PI / 2);
  const catChestGeo = tGeo(new THREE.DodecahedronGeometry(0.082, 0));
  const catHeadGeo = tGeo(new THREE.DodecahedronGeometry(0.088, 0));
  const catEarGeo = tGeo(new THREE.ConeGeometry(0.034, 0.078, 3));
  const catEarInGeo = tGeo(new THREE.ConeGeometry(0.018, 0.048, 3));
  const catLegGeo = tGeo(new THREE.CylinderGeometry(0.025, 0.019, 0.145, 5));
  const catTailGeo = tGeo(new THREE.CylinderGeometry(0.015, 0.024, 0.28, 5));
  catTailGeo.rotateX(Math.PI / 3.1);
  const catEyeColors = [0x8cd147, 0xe8b535, 0x62b8c9];

  for (let cIdx = 0; cIdx < initial.cats.length; cIdx++) {
    const cat = initial.cats[cIdx];
    const g = new THREE.Group();
    const coatMat = lpMat({ color: cat.coatColor, roughness: 0.84 });
    const accentMat = lpMat({ color: cat.accentColor, roughness: 0.84 });
    const catEyeMat = lpMat({ color: catEyeColors[cIdx % catEyeColors.length], roughness: 0.22 });

    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 0.2, 0);
    g.add(bodyGroup);

    const body = new THREE.Mesh(catBodyGeo, coatMat);
    body.castShadow = true;
    bodyGroup.add(body);

    const chest = new THREE.Mesh(catChestGeo, accentMat);
    chest.position.set(0, 0.01, 0.14);
    chest.scale.set(0.86, 0.96, 0.72);
    bodyGroup.add(chest);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.08, 0.17);
    bodyGroup.add(headPivot);

    const head = new THREE.Mesh(catHeadGeo, coatMat);
    head.scale.set(1.06, 0.92, 0.96);
    head.castShadow = true;
    headPivot.add(head);

    const snout = new THREE.Mesh(tGeo(makeChamferBox(0.056, 0.042, 0.056, 0.008)), accentMat);
    snout.position.set(0, -0.02, 0.07);
    headPivot.add(snout);

    const nose = new THREE.Mesh(tGeo(new THREE.OctahedronGeometry(0.012, 0)), earInnerMat);
    nose.position.set(0, -0.008, 0.098);
    headPivot.add(nose);

    for (const sx of [-1, 1] as const) {
      const ear = new THREE.Mesh(catEarGeo, accentMat);
      ear.position.set(sx * 0.054, 0.092, 0.01);
      ear.rotation.z = -sx * 0.18;
      headPivot.add(ear);

      const earIn = new THREE.Mesh(catEarInGeo, earInnerMat);
      earIn.position.set(sx * 0.053, 0.086, 0.024);
      earIn.rotation.z = -sx * 0.18;
      headPivot.add(earIn);

      const eye = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.02, 0.016, 0.012)), catEyeMat);
      eye.position.set(sx * 0.038, 0.022, 0.076);
      headPivot.add(eye);
      const pupil = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.007, 0.014, 0.013)), eyeMat);
      pupil.position.set(sx * 0.038, 0.022, 0.079);
      headPivot.add(pupil);
    }

    const tail = new THREE.Group();
    tail.position.set(0, 0.04, -0.17);
    const tailMesh = new THREE.Mesh(catTailGeo, accentMat);
    tailMesh.position.set(0, 0.085, -0.09);
    tail.add(tailMesh);
    bodyGroup.add(tail);

    const legs: THREE.Group[] = [];
    for (const [lx, lz] of [
      [-0.056, 0.12],
      [0.056, 0.12],
      [-0.056, -0.12],
      [0.056, -0.12],
    ]) {
      const lp = new THREE.Group();
      lp.position.set(lx, -0.05, lz);
      const lm = new THREE.Mesh(catLegGeo, accentMat);
      lm.position.y = -0.07;
      lm.castShadow = true;
      lp.add(lm);
      bodyGroup.add(lp);
      legs.push(lp);
    }

    root.add(g);
    catVisuals.push({ root: g, bodyGroup, headPivot, legs, tail });
  }

  // --- 5. Build 12 chiseled low-poly pigeons with fanned tail & swept folding wings ---
  const pigeonVisuals: PigeonVisual[] = [];
  const pBodyGeo = tGeo(new THREE.DodecahedronGeometry(0.095, 0));
  pBodyGeo.scale(0.84, 0.78, 1.38);
  const pBreastGeo = tGeo(new THREE.DodecahedronGeometry(0.068, 0));
  const pNeckGeo = tGeo(new THREE.CylinderGeometry(0.038, 0.058, 0.068, 6));
  const pTailGeo = tGeo(new THREE.ConeGeometry(0.074, 0.165, 3));
  pTailGeo.rotateX(-Math.PI / 2);
  pTailGeo.scale(1.32, 0.22, 1);
  const pHeadGeo = tGeo(new THREE.DodecahedronGeometry(0.048, 0));
  const pBeakGeo = tGeo(new THREE.ConeGeometry(0.015, 0.058, 4));
  pBeakGeo.rotateX(Math.PI / 2);
  const pWingLGeo = tGeo(buildWingGeo(-1));
  const pWingRGeo = tGeo(buildWingGeo(1));
  const pLegGeo = tGeo(new THREE.CylinderGeometry(0.009, 0.007, 0.065, 4));
  const pFootGeo = tGeo(new THREE.BoxGeometry(0.024, 0.008, 0.032));

  for (const p of initial.pigeons) {
    const g = new THREE.Group();
    const pMat = lpMat({ color: p.tint, roughness: 0.78 });

    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 0.11, 0);
    g.add(bodyGroup);

    const body = new THREE.Mesh(pBodyGeo, pMat);
    body.castShadow = true;
    bodyGroup.add(body);

    const breast = new THREE.Mesh(pBreastGeo, chestLightMat);
    breast.position.set(0, -0.008, 0.068);
    breast.scale.set(0.9, 0.9, 0.72);
    bodyGroup.add(breast);

    const neck = new THREE.Mesh(pNeckGeo, neckSheenMat);
    neck.position.set(0, 0.052, 0.08);
    neck.rotation.x = 0.25;
    bodyGroup.add(neck);

    const pTail = new THREE.Mesh(pTailGeo, wingTipMat);
    pTail.position.set(0, 0.005, -0.155);
    bodyGroup.add(pTail);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.072, 0.095);
    const head = new THREE.Mesh(pHeadGeo, wingTipMat);
    head.position.set(0, 0.026, 0.012);
    headPivot.add(head);
    const beak = new THREE.Mesh(pBeakGeo, beakMat);
    beak.position.set(0, 0.02, 0.076);
    headPivot.add(beak);
    for (const sx of [-1, 1] as const) {
      const eye = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.009, 0.009, 0.009)), eyeMat);
      eye.position.set(sx * 0.036, 0.034, 0.038);
      headPivot.add(eye);
    }
    bodyGroup.add(headPivot);

    const wingL = new THREE.Group();
    wingL.position.set(-0.068, 0.025, 0.02);
    const wlm = new THREE.Mesh(pWingLGeo, wingTipMat);
    wingL.add(wlm);
    bodyGroup.add(wingL);

    const wingR = new THREE.Group();
    wingR.position.set(0.068, 0.025, 0.02);
    const wrm = new THREE.Mesh(pWingRGeo, wingTipMat);
    wingR.add(wrm);
    bodyGroup.add(wingR);

    const legs: THREE.Mesh[] = [];
    for (const sx of [-0.032, 0.032]) {
      const leg = new THREE.Mesh(pLegGeo, birdLegMat);
      leg.position.set(sx, 0.032, 0);
      const foot = new THREE.Mesh(pFootGeo, birdLegMat);
      foot.position.set(0, -0.028, 0.01);
      leg.add(foot);
      g.add(leg);
      legs.push(leg);
    }

    root.add(g);
    pigeonVisuals.push({ root: g, bodyGroup, headPivot, wingL, wingR, legs });
  }

  // Traffic signal heads at every mapped junction (four grid rows plus the avenue).
  const signalVisuals: Array<{
    axis: 'x' | 'z';
    red: THREE.MeshStandardMaterial;
    amber: THREE.MeshStandardMaterial;
    green: THREE.MeshStandardMaterial;
  }> = [];
  const signalPoleGeo = tGeo(new THREE.CylinderGeometry(0.045, 0.06, 2.05, 6));
  const signalHeadGeo = tGeo(new THREE.BoxGeometry(0.34, 0.78, 0.26));
  const signalLampGeo = tGeo(new THREE.SphereGeometry(0.078, 8, 6));
  const signalPoleMat = lpMat({ color: 0x30363b, roughness: 0.82, metalness: 0.25 });
  const signalHeadMat = lpMat({ color: 0x111519, roughness: 0.72, metalness: 0.18 });
  const signalOff = { red: 0x3e1717, amber: 0x3a2a12, green: 0x143321 };
  const signalOn = { red: 0xff2929, amber: 0xffc247, green: 0x49ef87 };
  const signalMats = {
    x: {
      red: lpMat({ color: signalOff.red, emissive: signalOff.red, emissiveIntensity: 0.15, roughness: 0.35 }),
      amber: lpMat({ color: signalOff.amber, emissive: signalOff.amber, emissiveIntensity: 0.15, roughness: 0.35 }),
      green: lpMat({ color: signalOff.green, emissive: signalOff.green, emissiveIntensity: 0.15, roughness: 0.35 }),
    },
    z: {
      red: lpMat({ color: signalOff.red, emissive: signalOff.red, emissiveIntensity: 0.15, roughness: 0.35 }),
      amber: lpMat({ color: signalOff.amber, emissive: signalOff.amber, emissiveIntensity: 0.15, roughness: 0.35 }),
      green: lpMat({ color: signalOff.green, emissive: signalOff.green, emissiveIntensity: 0.15, roughness: 0.35 }),
    },
  };
  const addTrafficSignal = (junctionX: number, junctionZ: number, axis: 'x' | 'z') => {
    const post = new THREE.Group();
    post.name = `TrafficSignal-${axis}-${junctionX}-${junctionZ}`;
    const px = junctionX + (axis === 'x' ? -3.0 : 3.0);
    const pz = junctionZ - 3.0;
    const pole = new THREE.Mesh(signalPoleGeo, signalPoleMat);
    pole.position.set(px, 1.03, pz);
    pole.castShadow = true;
    post.add(pole);
    const head = new THREE.Mesh(signalHeadGeo, signalHeadMat);
    head.position.set(px, 2.18, pz);
    head.castShadow = true;
    post.add(head);
    const mats = signalMats[axis];
    const red = new THREE.Mesh(signalLampGeo, mats.red);
    const amber = new THREE.Mesh(signalLampGeo, mats.amber);
    const green = new THREE.Mesh(signalLampGeo, mats.green);
    red.position.set(px, 2.43, pz + 0.145);
    amber.position.set(px, 2.19, pz + 0.145);
    green.position.set(px, 1.95, pz + 0.145);
    post.add(red, amber, green);
    root.add(post);
    signalVisuals.push({ axis, ...mats });
  };
  for (const junctionX of DISTRICT_STREETS.vertical) {
    for (const junctionZ of [...DISTRICT_STREETS.horizontal, COURSE.road.centerZ]) {
      addTrafficSignal(junctionX, junctionZ, 'x');
      addTrafficSignal(junctionX, junctionZ, 'z');
    }
  }
  const applySignalMaterial = (material: THREE.MeshStandardMaterial, lit: boolean, color: number, offColor: number) => {
    material.color.setHex(lit ? color : offColor);
    material.emissive.setHex(lit ? color : offColor);
    material.emissiveIntensity = lit ? 1.8 : 0.13;
  };
  const syncSignals = (world: LivingWorldState) => {
    const states: Record<'x' | 'z', TrafficSignalState> = {
      x: getTrafficSignalState('x', world.trafficSignalTime),
      z: getTrafficSignalState('z', world.trafficSignalTime),
    };
    for (const signal of signalVisuals) {
      const state = states[signal.axis];
      applySignalMaterial(signal.red, state === 'red', signalOn.red, signalOff.red);
      applySignalMaterial(signal.amber, state === 'amber', signalOn.amber, signalOff.amber);
      applySignalMaterial(signal.green, state === 'green', signalOn.green, signalOff.green);
    }
  };
  syncSignals(initial);

  return {
    root,
    sync(world: LivingWorldState, combat?: CombatSystemState) {
      const t = world.timeOfDayHours * 3600;
      syncSignals(world);

      for (let i = 0; i < world.npcs.length; i++) {
        const npc = world.npcs[i];
        const v = npcVisuals[i];
        const combatNpc = combat?.npcs[npc.id];
        if (combatNpc && combatNpc.hitFlash > 0.02) {
          v.coatMat.emissive.setHex(0xff5a3d);
          v.coatMat.emissiveIntensity = Math.min(0.65, combatNpc.hitFlash * 2.2);
        } else if (v.coatMat.emissiveIntensity !== 0) {
          v.coatMat.emissive.setHex(0x000000);
          v.coatMat.emissiveIntensity = 0;
        }
        if (combatNpc && combatNpc.ragdollBlend > 0.02) {
          const r = combatNpc.ragdoll;
          const b = combatNpc.ragdollBlend;
          const effPitch = r.pitch * b;
          const effRoll = r.roll * b;
          // Exact pelvis-pivot clearance so limbs/torso rest cleanly above asphalt (zero sinking!)
          const uprightFactor = Math.abs(Math.cos(effPitch));
          const pelvisGroundY = 0.14 + (v.baseBodyY * v.heightScale - 0.14) * uprightFactor;
          const airOffset = Math.max(0, r.y - 0.16);
          v.root.position.set(r.x, airOffset, r.z);
          v.root.rotation.set(0, r.yawSpin, 0);
          v.body.position.y = Math.max(0.14, pelvisGroundY);
          v.body.rotation.set(effPitch, 0, effRoll);
          v.torso.rotation.set(r.torsoPitch.angle * b, r.torsoTwist.angle * b, 0);
          v.headPivot.rotation.set(r.headPitch.angle * b, 0, r.headRoll.angle * b);
          const armSpread = (npc.id % 2 === 0 ? 0.42 : 0.34) * b;
          v.leftShoulder.rotation.set(r.lShoulderX.angle * b, 0, -armSpread);
          v.leftElbow.rotation.set(r.lElbowX.angle * b, 0, 0);
          v.rightShoulder.rotation.set(r.rShoulderX.angle * b, 0, armSpread + 0.12 * b);
          v.rightElbow.rotation.set(r.rElbowX.angle * b, 0, 0);
          v.leftHip.rotation.set(r.lHipX.angle * b, 0, -0.16 * b);
          v.leftKnee.rotation.set(Math.max(0.02, r.lKneeX.angle) * b, 0, 0);
          v.leftFoot.rotation.set(0.22 * b, 0, 0);
          v.rightHip.rotation.set(r.rHipX.angle * b, 0, 0.16 * b);
          v.rightKnee.rotation.set(Math.max(0.02, r.rKneeX.angle) * b, 0, 0);
          v.rightFoot.rotation.set(0.18 * b, 0, 0);
          v.root.updateMatrixWorld(true);
          continue;
        }
        v.root.rotation.x = 0;
        if (combatNpc && (combatNpc.state === 'windup' || combatNpc.state === 'strike' || combatNpc.state === 'stagger')) {
          v.root.position.set(npc.x, npc.y ?? 0, npc.z);
          v.root.rotation.y = npc.yaw;
          v.root.rotation.z = combatNpc.state === 'stagger' ? Math.sin(t * 28) * 0.14 : 0;
          v.body.position.y = v.baseBodyY * v.heightScale - 0.04;
          v.body.rotation.set(0, 0, 0);
          if (combatNpc.state === 'windup') {
            v.torso.rotation.set(-0.18, -0.45, 0);
            v.rightShoulder.rotation.set(-1.35, 0, 0.45);
            v.rightElbow.rotation.set(-0.95, 0, 0);
            v.leftShoulder.rotation.set(-0.75, 0, -0.2);
            v.leftElbow.rotation.set(-1.1, 0, 0);
          } else if (combatNpc.state === 'strike') {
            v.torso.rotation.set(0.26, 0.48, 0);
            v.rightShoulder.rotation.set(-1.55, 0, -0.08);
            v.rightElbow.rotation.set(-0.12, 0, 0);
            v.leftShoulder.rotation.set(-0.45, 0, -0.28);
            v.leftElbow.rotation.set(-1.2, 0, 0);
          } else {
            v.torso.rotation.set(-0.22, 0, 0);
            v.rightShoulder.rotation.set(-0.45, 0, 0.35);
            v.leftShoulder.rotation.set(-0.45, 0, -0.35);
            v.rightElbow.rotation.set(-0.5, 0, 0);
            v.leftElbow.rotation.set(-0.5, 0, 0);
          }
          v.headPivot.rotation.set(combatNpc.state === 'stagger' ? -0.24 : 0.04, 0, 0);
          v.leftHip.rotation.set(-0.22, 0, 0);
          v.leftKnee.rotation.set(0.32, 0, 0);
          v.rightHip.rotation.set(0.22, 0, 0);
          v.rightKnee.rotation.set(0.28, 0, 0);
          v.root.updateMatrixWorld(true);
          continue;
        }
        // Deterministic eye blinks add life without random allocations or frame-rate dependence.
        const blinkPeriod = 3.2 + (i % 4) * 0.53;
        const blinkPhase = (t + i * 1.37) % blinkPeriod;
        const blink = blinkPhase < 0.17 ? Math.sin((blinkPhase / 0.17) * Math.PI) : 0;
        for (let eye = 0; eye < v.blinkMeshes.length; eye++) {
          v.blinkMeshes[eye].scale.y = 1 - blink * 0.94;
        }

        const bumpTimer = npc.bumpTimer ?? 0;
        const bumpBob = bumpTimer > 0 ? Math.sin(bumpTimer * 24) * 0.06 * bumpTimer : 0;
        const waving = Boolean(npc.waveTimer && npc.waveTimer > 0);
        const moving = npc.speed > 0.1;
        const ph = npc.walkPhase;
        const sinL = Math.sin(ph);
        const cosL = Math.cos(ph);
        const sinR = -sinL;
        const cosR = -cosL;
        const speedNorm = Math.min(1, npc.speed / Math.max(0.8, npc.walkSpeed));
        const breath = Math.sin(t * 2.1 + i * 1.3);

        v.root.position.set(npc.x, (npc.y ?? 0) + Math.max(0, bumpBob), npc.z);
        v.root.rotation.y = npc.yaw;
        v.root.rotation.z = bumpTimer > 0 ? Math.sin(bumpTimer * 26) * 0.12 : 0;
        if (v.strollerWheels) {
          const roll = moving ? -npc.walkPhase * 0.24 : 0;
          for (const wheel of v.strollerWheels) wheel.rotation.x = roll;
        }

        if (moving) {
          v.body.position.y = v.baseBodyY * v.heightScale + (-0.015 + Math.abs(cosL) * 0.032) * speedNorm;
          v.body.rotation.y = sinL * 0.095 * speedNorm;
          v.body.rotation.z = cosL * 0.028 * speedNorm;
          v.torso.rotation.y = -sinL * 0.14 * speedNorm;
          v.torso.rotation.x = 0.055 * speedNorm;
          v.headPivot.rotation.x = -0.04 * speedNorm;
          v.headPivot.rotation.y = sinL * 0.04 * speedNorm;

          const lHip = -sinL * 0.44 * speedNorm;
          const rHip = -sinR * 0.44 * speedNorm;
          const lKnee = (Math.max(0, cosL) * 0.72 + Math.max(0, -cosL) * Math.max(0, sinL) * 0.12 + 0.04) * speedNorm;
          const rKnee = (Math.max(0, cosR) * 0.72 + Math.max(0, -cosR) * Math.max(0, sinR) * 0.12 + 0.04) * speedNorm;

          v.leftHip.rotation.x = lHip;
          v.leftKnee.rotation.x = lKnee;
          v.leftFoot.rotation.x = -(lHip + lKnee) * 0.72 - sinL * 0.14 * speedNorm;

          v.rightHip.rotation.x = rHip;
          v.rightKnee.rotation.x = rKnee;
          v.rightFoot.rotation.x = -(rHip + rKnee) * 0.72 - sinR * 0.14 * speedNorm;

          v.leftShoulder.rotation.x = npc.hasStroller ? -0.48 + sinL * 0.04 : waving ? -2.35 + Math.sin((npc.waveTimer ?? 0) * 14) * 0.25 : sinL * 0.36 * speedNorm;
          v.leftShoulder.rotation.z = waving ? -0.35 : -0.08;
          v.leftElbow.rotation.x = npc.hasStroller ? -0.56 : waving ? -0.45 : -(0.24 + Math.max(0, sinL) * 0.28 * speedNorm);

          v.rightShoulder.rotation.x = npc.hasStroller
            ? -0.48 + sinR * 0.04
            : npc.hasDog
            ? -0.48 + sinR * 0.12 * speedNorm
            : waving
              ? -0.2
              : sinR * 0.36 * speedNorm;
          v.rightShoulder.rotation.z = 0.08;
          v.rightElbow.rotation.x = npc.hasStroller ? -0.56 : npc.hasDog ? -0.58 : -(0.24 + Math.max(0, sinR) * 0.28 * speedNorm);
        } else {
          v.body.position.y = v.baseBodyY * v.heightScale + breath * 0.006;
          v.body.rotation.y = 0;
          v.body.rotation.z = Math.sin(t * 0.7 + i) * 0.02;
          v.torso.rotation.y = 0;
          v.torso.rotation.x = breath * 0.015;
          v.headPivot.rotation.x = 0.02 + breath * 0.012;
          v.headPivot.rotation.y = Math.sin(t * 0.55 + i * 2.1) * 0.14;

          v.leftHip.rotation.x = -0.02;
          v.leftKnee.rotation.x = 0.04;
          v.leftFoot.rotation.x = -0.02;
          v.rightHip.rotation.x = 0.02;
          v.rightKnee.rotation.x = 0.02;
          v.rightFoot.rotation.x = -0.04;

          v.leftShoulder.rotation.x = npc.hasStroller ? -0.45 : waving ? -2.35 + Math.sin((npc.waveTimer ?? 0) * 14) * 0.28 : 0.02;
          v.leftShoulder.rotation.z = waving ? -0.35 : -0.08;
          v.leftElbow.rotation.x = npc.hasStroller ? -0.56 : waving ? -0.4 : -0.22;

          v.rightShoulder.rotation.x = npc.hasStroller ? -0.45 : npc.hasDog ? -0.48 : -0.02;
          v.rightShoulder.rotation.z = 0.08;
          v.rightElbow.rotation.x = npc.hasStroller ? -0.56 : npc.hasDog ? -0.55 : -0.22;

          // Situation-specific micro-actions layered over the shared breathing idle.
          // Each activity has its own rhythm so parked NPCs do not look duplicated.
          const gesture = Math.sin(t * 1.1 + i * 1.73);
          if (npc.activity === 'chat') {
            v.torso.rotation.y = gesture * 0.075;
            v.leftShoulder.rotation.x = -0.28 + Math.max(0, gesture) * 0.38;
            v.leftElbow.rotation.x = -0.32 - Math.max(0, gesture) * 0.24;
            v.headPivot.rotation.y += Math.sin(t * 0.72 + i) * 0.06;
          } else if (npc.activity === 'shop') {
            const reach = Math.max(0, Math.sin(t * 0.72 + i * 2.4));
            v.rightShoulder.rotation.x = -0.24 - reach * 0.58;
            v.rightElbow.rotation.x = -0.28 - reach * 0.52;
            v.torso.rotation.x = breath * 0.02 + reach * 0.035;
            v.headPivot.rotation.x = 0.04 + reach * 0.06;
          } else if (npc.activity === 'rest') {
            const shift = Math.sin(t * 0.46 + i * 1.9);
            v.body.rotation.z = shift * 0.032;
            v.leftShoulder.rotation.z = -0.08 - Math.max(0, shift) * 0.08;
            v.headPivot.rotation.x = 0.02 + Math.max(0, Math.sin(t * 0.31 + i)) * 0.075;
          } else if (npc.activity === 'sell_newspapers') {
            const offer = Math.max(0, Math.sin(t * 0.58 + i * 0.8));
            v.rightShoulder.rotation.x = -0.72 - offer * 0.12;
            v.rightShoulder.rotation.z = 0.14;
            v.rightElbow.rotation.x = -0.62 - offer * 0.08;
            v.leftShoulder.rotation.x = -0.08 - offer * 0.36;
            v.leftElbow.rotation.x = -0.22 - offer * 0.22;
            v.headPivot.rotation.x = 0.035 + Math.max(0, Math.sin(t * 0.35 + i)) * 0.09;
            v.torso.rotation.z = gesture * 0.018;
          } else if (npc.activity === 'phone') {
            // Student checks messages, thumb taps, then briefly looks back at the plaza.
            const tap = Math.max(0, Math.sin(t * 2.8 + i));
            v.rightShoulder.rotation.x = -0.52 - tap * 0.09;
            v.rightShoulder.rotation.z = 0.14;
            v.rightElbow.rotation.x = -0.98;
            v.headPivot.rotation.x = -0.12 + Math.sin(t * 0.72 + i) * 0.035;
            v.headPivot.rotation.y = Math.sin(t * 0.42 + i * 2.0) * 0.08;
            v.leftShoulder.rotation.x = -0.12;
            v.leftElbow.rotation.x = -0.34;
          } else if (npc.activity === 'read') {
            // Postman lowers his gaze to the envelope and sorts a letter with the left hand.
            const sort = Math.max(0, Math.sin(t * 0.9 + i * 1.2));
            v.rightShoulder.rotation.x = -0.62;
            v.rightElbow.rotation.x = -0.88;
            v.leftShoulder.rotation.x = -0.18 - sort * 0.16;
            v.leftElbow.rotation.x = -0.30 - sort * 0.18;
            v.headPivot.rotation.x = 0.16 + sort * 0.025;
            v.torso.rotation.x = 0.03;
          } else if (npc.activity === 'inspect') {
            // Maintenance rounds: lean in, inspect a fixture, then straighten and look around.
            const inspect = Math.max(0, Math.sin(t * 0.56 + i * 1.1));
            v.torso.rotation.x = 0.06 + inspect * 0.18;
            v.torso.rotation.y = Math.sin(t * 0.44 + i) * 0.045;
            v.leftShoulder.rotation.x = -0.28 - inspect * 0.38;
            v.leftElbow.rotation.x = -0.22 - inspect * 0.26;
            v.rightShoulder.rotation.x = -0.18 - inspect * 0.16;
            v.rightElbow.rotation.x = -0.42;
            v.headPivot.rotation.x = 0.08 + inspect * 0.08;
            v.headPivot.rotation.y = Math.sin(t * 0.36 + i * 2) * 0.18;
          } else if (npc.activity === 'wait') {
            // Waiting at a crossing: small weight shifts and deliberate left/right traffic checks.
            const shift = Math.sin(t * 0.62 + i * 1.5);
            v.body.rotation.z = shift * 0.026;
            v.torso.rotation.y = shift * 0.035;
            v.headPivot.rotation.y = Math.sin(t * 0.43 + i * 2.3) * 0.34;
            v.leftShoulder.rotation.x = -0.04;
            v.rightShoulder.rotation.x = -0.04;
            v.leftElbow.rotation.x = -0.18;
            v.rightElbow.rotation.x = -0.18;
            v.leftHip.rotation.x = shift * 0.025;
            v.rightHip.rotation.x = -shift * 0.025;
          } else if (npc.activity === 'sweep') {
            // The caretaker sweeps in a slow alternating arc while keeping both feet planted.
            const sweep = Math.sin(t * 1.65 + i * 0.7);
            v.torso.rotation.x = 0.035 + Math.max(0, sweep) * 0.07;
            v.torso.rotation.y = sweep * 0.12;
            v.rightShoulder.rotation.x = -0.42 - Math.max(0, sweep) * 0.24;
            v.rightShoulder.rotation.z = 0.22 + sweep * 0.07;
            v.rightElbow.rotation.x = -0.72 - Math.max(0, -sweep) * 0.26;
            v.leftShoulder.rotation.x = -0.16 + sweep * 0.12;
            v.leftElbow.rotation.x = -0.42;
            v.headPivot.rotation.y = -sweep * 0.12;
          } else if (npc.activity === 'smoke') {
            // A short worker break: hand to mouth, pause, then a small exhale/head lift.
            const puff = Math.max(0, Math.sin(t * 0.42 + i * 1.7));
            const inhale = Math.max(0, Math.sin(t * 0.72 + i * 1.2));
            v.rightShoulder.rotation.x = -0.86 - inhale * 0.09;
            v.rightShoulder.rotation.z = 0.18;
            v.rightElbow.rotation.x = -1.02;
            v.headPivot.rotation.x = -0.07 - puff * 0.045;
            v.headPivot.rotation.y = Math.sin(t * 0.26 + i) * 0.05;
            v.torso.rotation.x = breath * 0.018 - puff * 0.018;
            v.leftShoulder.rotation.x = -0.08;
            v.leftElbow.rotation.x = -0.22;
          } else if (npc.activity === 'feed_pigeons') {
            // The pensioner offers crumbs, watches the birds, and slowly retracts her hand.
            const sprinkle = Math.max(0, Math.sin(t * 0.68 + i * 0.8));
            v.torso.rotation.x = 0.025 + sprinkle * 0.055;
            v.rightShoulder.rotation.x = -0.18 - sprinkle * 0.38;
            v.rightShoulder.rotation.z = 0.10;
            v.rightElbow.rotation.x = -0.26 - sprinkle * 0.36;
            v.headPivot.rotation.x = 0.06 + sprinkle * 0.05;
            v.headPivot.rotation.y = Math.sin(t * 0.38 + i) * 0.16;
            v.leftShoulder.rotation.x = -0.04;
          } else if (npc.activity === 'greet') {
            const wave = Math.sin(t * 2.5 + i);
            v.leftShoulder.rotation.x = -1.85 + wave * 0.12;
            v.leftShoulder.rotation.z = -0.34;
            v.leftElbow.rotation.x = -0.48 - Math.max(0, wave) * 0.28;
            v.headPivot.rotation.y = Math.sin(t * 0.65 + i) * 0.14;
            v.torso.rotation.y = gesture * 0.035;
          }
        }
        v.root.updateMatrixWorld(true);
      }

      for (let i = 0; i < world.dogs.length; i++) {
        const dog = world.dogs[i];
        const v = dogVisuals[i];
        const ownerV = npcVisuals[dog.ownerId];
        const dogHop = dog.petTimer && dog.petTimer > 0 ? Math.abs(Math.sin(dog.petTimer * 13)) * 0.18 : 0;
        const moving = dog.speed > 0.15;
        const trotBob = moving ? Math.abs(Math.sin(dog.walkPhase)) * 0.028 : 0;
        v.root.position.set(dog.x, (dog.y ?? 0) + dogHop + trotBob, dog.z);
        v.root.rotation.y = dog.yaw;
        v.bodyGroup.rotation.x = moving ? Math.sin(dog.walkPhase * 2) * 0.04 : 0;
        v.headPivot.rotation.x = dog.petTimer && dog.petTimer > 0 ? -0.22 : Math.sin(t * 2.2 + i) * 0.05;
        v.headPivot.rotation.y = Math.sin(t * 1.1 + i * 2) * 0.14;

        const stride = moving ? Math.sin(dog.walkPhase) * 0.56 : dogHop > 0.03 ? 0.35 : 0;
        v.legs[0].rotation.x = -stride;
        v.legs[1].rotation.x = stride;
        v.legs[2].rotation.x = stride;
        v.legs[3].rotation.x = -stride;
        v.tail.rotation.y = Math.sin(dog.tailPhase) * (dog.petTimer && dog.petTimer > 0 ? 0.92 : 0.52);
        v.tail.rotation.x = dog.petTimer && dog.petTimer > 0 ? -0.35 : 0;

        if (ownerV) {
          ownerV.handAnchor.getWorldPosition(_tmpHandWorld);
          const colX = dog.x + Math.sin(dog.yaw) * 0.28;
          const colY = 0.44 + dogHop + trotBob;
          const colZ = dog.z + Math.cos(dog.yaw) * 0.28;
          for (let s = 0; s <= LEASH_SEGS; s++) {
            const u = s / LEASH_SEGS;
            const lx = _tmpHandWorld.x + (colX - _tmpHandWorld.x) * u;
            const lz = _tmpHandWorld.z + (colZ - _tmpHandWorld.z) * u;
            const sag = Math.sin(u * Math.PI) * 0.16;
            const ly = _tmpHandWorld.y + (colY - _tmpHandWorld.y) * u - sag;
            v.leashPosAttr.setXYZ(s, lx, ly, lz);
          }
          v.leashPosAttr.needsUpdate = true;
        }
      }

      for (let i = 0; i < world.cars.length; i++) {
        const car = world.cars[i];
        const v = carVisuals[i];
        const bounce = car.bouncePhase && car.bouncePhase > 0 ? Math.abs(Math.sin(car.bouncePhase * 2.2)) * 0.08 : 0;
        const idleVib = car.speed > 0.25 ? Math.sin(t * 24 + i * 1.7) * 0.004 : 0;
        v.root.position.set(car.x, (car.y ?? 0.025) + bounce, car.z);
        v.root.rotation.y = car.headingYaw ?? (car.routeAxis === 'z'
          ? (car.dir === 1 ? -Math.PI / 2 : Math.PI / 2)
          : (car.dir === 1 ? 0 : Math.PI));
        v.bodyGroup.position.y = idleVib;
        v.bodyGroup.rotation.z = car.pitch ?? (car.braking && car.speed > 0.3 ? -0.028 : 0);
        for (let w = 0; w < v.wheels.length; w++) {
          v.wheels[w].rotation.z = -car.wheelRot;
        }
        const honk = car.honkFlash && car.honkFlash > 0 ? 1 : 0;
        v.brakeLightMat.emissiveIntensity = Math.max(honk ? 2.6 : 0, car.braking ? 2.2 : 0.62);
        v.headlightPoolMat.opacity = honk ? 0.56 : car.braking ? 0.30 : 0.34;

        // Authentic red/blue flashing lightbar on the moving VB service car.
        const beaconFlash = Math.floor(t * 6) % 2;
        for (let b = 0; b < v.roofBeaconMaterials.length; b++) {
          const lit = b % 2 === beaconFlash;
          v.roofBeaconMaterials[b].emissiveIntensity = lit ? 2.8 : 0.08;
        }
      }

      for (let i = 0; i < world.cats.length; i++) {
        const cat = world.cats[i];
        const v = catVisuals[i];
        const catHop = cat.petTimer && cat.petTimer > 0 ? Math.abs(Math.sin(cat.petTimer * 10)) * 0.12 : 0;
        const walking = cat.state === 'walk';
        const nap = cat.state === 'nap';
        v.root.position.set(cat.x, (cat.y ?? 0) + catHop, cat.z);
        v.root.rotation.y = cat.yaw;
        v.bodyGroup.position.y = nap ? 0.11 : 0.2 + (walking ? Math.abs(Math.sin(cat.walkPhase)) * 0.014 : 0);
        v.headPivot.rotation.x = nap ? 0.28 : Math.sin(t * 1.4 + i) * 0.06;
        v.headPivot.rotation.y = nap ? 0.3 : Math.sin(t * 0.9 + i * 2) * 0.18;
        const stride = walking ? Math.sin(cat.walkPhase) * 0.48 : 0;
        v.legs[0].rotation.x = -stride;
        v.legs[1].rotation.x = stride;
        v.legs[2].rotation.x = stride;
        v.legs[3].rotation.x = -stride;
        v.tail.rotation.y = Math.sin(cat.tailPhase) * (cat.petTimer && cat.petTimer > 0 ? 0.85 : 0.42);
      }

      for (let i = 0; i < world.pigeons.length; i++) {
        const p = world.pigeons[i];
        const v = pigeonVisuals[i];
        v.root.position.set(p.x, p.y, p.z);
        v.root.rotation.y = p.yaw;
        if (p.state === 'fly') {
          const flap = Math.sin(p.wingPhase) * 0.85;
          v.bodyGroup.position.y = 0.11;
          v.bodyGroup.rotation.x = -0.15;
          v.bodyGroup.rotation.z = p.bankAngle ?? 0;
          v.wingL.rotation.set(0, 0, flap);
          v.wingR.rotation.set(0, 0, -flap);
          v.headPivot.position.z = 0.098;
          v.headPivot.rotation.x = -0.06;
          v.legs[0].visible = false;
          v.legs[1].visible = false;
        } else {
          const isStrut = p.state === 'strut';
          const isPeck = p.state === 'peck';
          const strutBob = isStrut ? Math.sin(p.peckPhase * 1.9) : 0;
          v.bodyGroup.position.y = 0.11 + (isStrut ? Math.abs(strutBob) * 0.01 : 0);
          v.bodyGroup.rotation.x = isPeck ? Math.max(0, Math.sin(p.peckPhase)) * 0.24 : 0;
          v.bodyGroup.rotation.z = isStrut ? Math.sin(p.peckPhase) * 0.045 : 0;
          // Fold swept wings neatly back along torso flanks when grounded
          v.wingL.rotation.set(0, -1.32, 0.16);
          v.wingR.rotation.set(0, 1.32, -0.16);
          // Classic pigeon head-bobbing while strutting & double-peck dip while feeding
          v.headPivot.position.z = 0.095 + (isStrut ? strutBob * 0.022 : 0);
          v.headPivot.rotation.x = isPeck
            ? Math.max(0, Math.sin(p.peckPhase * 1.6)) * 0.82
            : isStrut
              ? Math.max(0, strutBob) * 0.22
              : Math.sin(p.peckPhase * 0.6) * 0.08;
          v.legs[0].visible = true;
          v.legs[1].visible = true;
          const legSwing = isStrut ? Math.sin(p.peckPhase * 1.9) * 0.34 : 0;
          v.legs[0].rotation.x = legSwing;
          v.legs[1].rotation.x = -legSwing;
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
