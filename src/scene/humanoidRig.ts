import * as THREE from 'three';
import { patchPbrMaterial } from './shaderEnhancements';

export interface HumanoidRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  clavicleL: THREE.Group;
  clavicleR: THREE.Group;
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  handL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  handR: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  footL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  footR: THREE.Group;
  carrySocket: THREE.Group;
  scarfTail?: THREE.Group;
  packFlap?: THREE.Group;
  packGroup?: THREE.Group;
  baseHipsY: number;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  textures: THREE.Texture[];
}

/**
 * Helper to create a crisp low-poly beveled extruded box profile.
 */
function makeBeveledBlock(
  w: number,
  h: number,
  d: number,
  bevel = 0.016
): THREE.ExtrudeGeometry {
  const hw = Math.max(0.01, w * 0.5 - bevel);
  const hh = Math.max(0.01, h * 0.5 - bevel);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted stylized low-poly hero protagonist (~1.79m, crisp flat-shaded silhouettes):
 * - Tapered beveled petrol-blue utility anorak with navy yoke, warm mustard-ochre scarf (with animated tail),
 *   folded hood, pocket flaps, brushed steel zipper, and chunky commuter daypack with brass latch & animated flap.
 * - Sculpted 6-7 sided tapered trousers, dark leather belt with steel buckle, rolled cuffs, cream socks,
 *   and angular retro sneakers with gum outsole seated strictly at y = 0.000m.
 * - Chiseled octagonal head with angular jawline, wedge nose, expressive brows/eyes/glints, ears,
 *   and bold layered swept low-poly hair crest.
 *
 * Right-handed local convention: +X right, +Y up, -Z forward.
 */
export function createHumanoidRig(): HumanoidRig {
  const root = new THREE.Group();
  root.name = 'HumanoidCharacter';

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

  const heroRim = { rimStrength: 0.26, rimPower: 3.0, heightFog: true };
  const makeLp = (params: THREE.MeshStandardMaterialParameters, rim = heroRim) =>
    trackMat(patchPbrMaterial(new THREE.MeshStandardMaterial({ flatShading: true, ...params }), rim));
  const makePhys = (params: THREE.MeshPhysicalMaterialParameters, rim = heroRim) =>
    trackMat(patchPbrMaterial(new THREE.MeshPhysicalMaterial({ flatShading: true, ...params }), rim));

  // Crisp physically tuned low-poly hero palette (fabric sheen, leather & buckle clearcoat, soft skin warmth)
  const skinMat = makePhys({
    color: 0xf0be97,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.24,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xffbfa3),
  });
  const lipMat = makeLp({ color: 0xc97b68, roughness: 0.68, metalness: 0.0 });
  const hairMat = makePhys({
    color: 0x3b261b,
    roughness: 0.74,
    metalness: 0.02,
    sheen: 0.18,
    sheenColor: new THREE.Color(0x9a704f),
  });
  const hairHiMat = makePhys({
    color: 0x5c3e2b,
    roughness: 0.72,
    metalness: 0.02,
    sheen: 0.22,
    sheenColor: new THREE.Color(0xc49568),
  });
  const scleraMat = makePhys(
    { color: 0xf6f8fb, roughness: 0.22, metalness: 0.0, clearcoat: 0.7, clearcoatRoughness: 0.14 },
    { rimStrength: 0.08, rimPower: 3.1, heightFog: true }
  );
  const irisMat = makePhys(
    { color: 0x1e334a, roughness: 0.16, metalness: 0.05, clearcoat: 0.85, clearcoatRoughness: 0.08 },
    { rimStrength: 0.06, rimPower: 3.1, heightFog: true }
  );
  const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));

  // Hero outerwear: woven fabric sheen on petrol anorak, mustard scarf & trousers; clearcoat on leather & metal
  const jacketMat = makePhys({
    color: 0x3a7ca8,
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.34,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0x88c2e6),
  });
  const jacketTrimMat = makePhys({
    color: 0x1f3b57,
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.25,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x5278a0),
  });
  const scarfMat = makePhys({
    color: 0xe8a43c,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.55,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color(0xffdfa1),
  });
  const scarfStripeMat = makePhys({
    color: 0xc76e2a,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.42,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(0xf5b172),
  });
  const knitMat = makePhys({
    color: 0xf0eee6,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.48,
    sheenRoughness: 0.9,
    sheenColor: new THREE.Color(0xfffaf0),
  });
  const packMat = makePhys({
    color: 0x6b4c38,
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.2,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xa67c5c),
  });
  const packTrimMat = makePhys({
    color: 0x3d2c21,
    roughness: 0.62,
    metalness: 0.04,
    clearcoat: 0.26,
    clearcoatRoughness: 0.42,
  });
  const pantsMat = makePhys({
    color: 0x323f52,
    roughness: 0.82,
    metalness: 0.0,
    sheen: 0.24,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0x697c94),
  });
  const leatherMat = makePhys({
    color: 0x5a361e,
    roughness: 0.46,
    metalness: 0.04,
    clearcoat: 0.42,
    clearcoatRoughness: 0.34,
  });
  const metalMat = makePhys({
    color: 0xdce4ee,
    roughness: 0.24,
    metalness: 0.86,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
  });
  const brassMat = makePhys({
    color: 0xe8ba58,
    roughness: 0.28,
    metalness: 0.82,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });

  // Retro street sneakers with crisp solid-color panels & matte gum outsole
  const shoeUpperMat = makePhys({
    color: 0xf2f5f8,
    roughness: 0.52,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.48,
  });
  const shoeAccentMat = makePhys({
    color: 0x24527e,
    roughness: 0.48,
    metalness: 0.04,
    clearcoat: 0.32,
    clearcoatRoughness: 0.38,
  });
  const shoeMidsoleMat = makeLp({ color: 0xf7f5ef, roughness: 0.86, metalness: 0.0 });
  const shoeGumMat = makeLp({ color: 0x7b5230, roughness: 0.92, metalness: 0.0 });

  const cast = (mesh: THREE.Mesh, shadow = true) => {
    if (shadow) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    return mesh;
  };

  // Exact vertical stack to ground:
  // hips (0.96) + hip.y (-0.04) + knee.y (-0.435) + foot.y (-0.425) + soleBottom (-0.060) = 0.000
  const baseHipsY = 0.96;
  const hips = new THREE.Group();
  hips.name = 'Hips';
  hips.position.set(0, baseHipsY, 0);
  root.add(hips);

  // Faceted chamfered pelvis / tailored seat
  const pelvisGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.132, 0.148, 8));
  const pelvis = cast(new THREE.Mesh(pelvisGeo, pantsMat));
  pelvis.scale.set(1.14, 1.0, 0.78);
  pelvis.position.set(0, 0.015, 0);
  hips.add(pelvis);

  // Chunky leather belt + belt loops + brass buckle
  const belt = cast(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.146, 0.046, 8)), leatherMat),
    false
  );
  belt.position.set(0, 0.068, 0);
  belt.scale.set(1.12, 1, 0.78);
  hips.add(belt);

  const buckle = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.06, 0.04, 0.022, 0.005)), brassMat),
    false
  );
  buckle.position.set(0, 0.068, -0.118);
  hips.add(buckle);

  // Spine (waist / flared lower utility jacket hem)
  const spine = new THREE.Group();
  spine.name = 'Spine';
  spine.position.set(0, 0.1, 0);
  hips.add(spine);

  const waistPts = [
    new THREE.Vector2(0.15, -0.024),
    new THREE.Vector2(0.145, 0.04),
    new THREE.Vector2(0.132, 0.125),
    new THREE.Vector2(0.142, 0.188),
  ];
  const abdomen = cast(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(waistPts, 8)), jacketMat));
  abdomen.scale.set(1.12, 1, 0.8);
  abdomen.rotation.y = Math.PI / 8;
  spine.add(abdomen);

  // Flared hem band
  const hem = cast(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.148, 0.156, 0.036, 8)), jacketTrimMat),
    false
  );
  hem.position.set(0, -0.012, 0);
  hem.scale.set(1.12, 1, 0.8);
  hem.rotation.y = Math.PI / 8;
  spine.add(hem);

  // Chunky angled hand-warmer pockets
  const pocketGeo = trackGeo(makeBeveledBlock(0.03, 0.088, 0.072, 0.006));
  for (const sx of [-1, 1] as const) {
    const pocket = cast(new THREE.Mesh(pocketGeo, jacketTrimMat), false);
    pocket.position.set(sx * 0.126, 0.046, -0.066);
    pocket.rotation.y = sx * 0.56;
    pocket.rotation.x = 0.18;
    spine.add(pocket);
  }

  // Chest (heroic broad tapered stylized upper torso)
  const chest = new THREE.Group();
  chest.name = 'Chest';
  chest.position.set(0, 0.175, 0);
  spine.add(chest);

  const torsoPts = [
    new THREE.Vector2(0.01, -0.004),
    new THREE.Vector2(0.136, 0.004),
    new THREE.Vector2(0.162, 0.095),
    new THREE.Vector2(0.194, 0.215),
    new THREE.Vector2(0.172, 0.288),
    new THREE.Vector2(0.094, 0.312),
    new THREE.Vector2(0.01, 0.318),
  ];
  const torso = cast(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(torsoPts, 8)), jacketMat));
  torso.scale.set(1.16, 1.0, 0.74);
  torso.rotation.y = Math.PI / 8;
  chest.add(torso);

  // Crisp contrasting dark navy shoulder yoke panel
  const yokeGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.205, 0.088, 8));
  const yoke = cast(new THREE.Mesh(yokeGeo, jacketTrimMat), false);
  yoke.position.set(0, 0.246, 0);
  yoke.scale.set(1.12, 1, 0.72);
  yoke.rotation.y = Math.PI / 8;
  chest.add(yoke);

  // Storm placket, steel zipper & ochre pull tab
  const placket = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.032, 0.305, 0.022, 0.004)), jacketTrimMat),
    false
  );
  placket.position.set(0, 0.148, -0.132);
  chest.add(placket);

  const zipper = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.008, 0.285, 0.022)), metalMat), false);
  zipper.position.set(0, 0.145, -0.136);
  chest.add(zipper);

  const zipPull = cast(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.03, 0.014)), scarfMat),
    false
  );
  zipPull.position.set(0, 0.254, -0.144);
  chest.add(zipPull);

  // Angled chest utility flap pocket with ochre piping
  const chestPocket = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.082, 0.024, 0.022, 0.004)), scarfMat),
    false
  );
  chestPocket.position.set(-0.088, 0.194, -0.126);
  chestPocket.rotation.y = 0.26;
  chest.add(chestPocket);

  // Cream knit turtleneck collar peek
  const shirtNeck = cast(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.078, 0.048, 8)), knitMat),
    false
  );
  shirtNeck.position.set(0, 0.296, -0.008);
  chest.add(shirtNeck);

  // Cozy chunky low-poly mustard-ochre wrapped scarf + dangling animated tail!
  const scarfRing = cast(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.104, 0.038, 5, 8)), scarfMat)
  );
  scarfRing.position.set(0, 0.295, -0.002);
  scarfRing.rotation.x = Math.PI * 0.48;
  scarfRing.scale.set(1.06, 0.92, 1.0);
  chest.add(scarfRing);

  const scarfStripe = cast(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.108, 0.012, 4, 8)), scarfStripeMat),
    false
  );
  scarfStripe.position.set(0, 0.282, -0.006);
  scarfStripe.rotation.x = Math.PI * 0.48;
  scarfStripe.scale.set(1.06, 0.92, 1.0);
  chest.add(scarfStripe);

  // Front tucked scarf flap
  const scarfFront = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.068, 0.11, 0.026, 0.006)), scarfMat),
    false
  );
  scarfFront.position.set(0.048, 0.225, -0.132);
  scarfFront.rotation.z = -0.14;
  scarfFront.rotation.x = -0.12;
  chest.add(scarfFront);

  // Animated trailing scarf tail (secondary sway on back-left shoulder)
  const scarfTail = new THREE.Group();
  scarfTail.name = 'ScarfTail';
  scarfTail.position.set(-0.072, 0.292, 0.095);
  const tailSeg1 = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.072, 0.15, 0.024, 0.005)), scarfMat),
    false
  );
  tailSeg1.position.set(0, -0.07, 0.032);
  tailSeg1.rotation.x = 0.28;
  tailSeg1.rotation.z = -0.12;
  scarfTail.add(tailSeg1);
  const tailBand = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.074, 0.028, 0.028, 0.004)), scarfStripeMat),
    false
  );
  tailBand.position.set(-0.012, -0.14, 0.056);
  tailBand.rotation.x = 0.28;
  tailBand.rotation.z = -0.12;
  scarfTail.add(tailBand);
  chest.add(scarfTail);

  // Sculpted low-poly commuter backpack (strong iconic silhouette from 3RD & ISO!)
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.132, 0.184);

  const packBody = cast(new THREE.Mesh(trackGeo(makeBeveledBlock(0.255, 0.34, 0.14, 0.024)), packMat));
  packGroup.add(packBody);

  // Lower reinforced suede base
  const packBase = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.26, 0.088, 0.146, 0.012)), packTrimMat),
    false
  );
  packBase.position.set(0, -0.13, 0);
  packGroup.add(packBase);

  // Top rolled sleeping pad / leather strap roll for crisp adventurous low-poly vibe
  const bedRoll = cast(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.24, 7)), jacketTrimMat)
  );
  bedRoll.rotation.z = Math.PI / 2;
  bedRoll.position.set(0, 0.19, 0.0);
  packGroup.add(bedRoll);
  for (const sx of [-0.075, 0.075]) {
    const rollStrap = cast(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.022, 7)), leatherMat),
      false
    );
    rollStrap.rotation.z = Math.PI / 2;
    rollStrap.position.set(sx, 0.19, 0);
    packGroup.add(rollStrap);
  }

  // Animated rear pouch flap + brass latch
  const packFlap = new THREE.Group();
  packFlap.name = 'PackFlap';
  packFlap.position.set(0, 0.11, 0.072);
  const flapMesh = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.215, 0.145, 0.036, 0.008)), packTrimMat),
    false
  );
  flapMesh.position.set(0, -0.068, 0.008);
  packFlap.add(flapMesh);

  const packLatch = cast(
    new THREE.Mesh(trackGeo(makeBeveledBlock(0.046, 0.032, 0.02, 0.004)), brassMat),
    false
  );
  packLatch.position.set(0, -0.132, 0.024);
  packFlap.add(packLatch);
  packGroup.add(packFlap);

  // Backpack straps wrapping cleanly over shoulders
  const strapGeo = trackGeo(makeBeveledBlock(0.042, 0.29, 0.024, 0.004));
  const strapTopGeo = trackGeo(makeBeveledBlock(0.042, 0.028, 0.25, 0.004));
  for (const sx of [-1, 1] as const) {
    const strap = cast(new THREE.Mesh(strapGeo, packTrimMat), false);
    strap.position.set(sx * 0.104, 0.156, -0.122);
    strap.rotation.x = 0.08;
    chest.add(strap);

    const strapTop = cast(new THREE.Mesh(strapTopGeo, packTrimMat), false);
    strapTop.position.set(sx * 0.104, 0.298, 0.008);
    chest.add(strapTop);
  }
  chest.add(packGroup);

  // Neck & sculpted chiseled low-poly head
  const neck = new THREE.Group();
  neck.name = 'Neck';
  neck.position.set(0, 0.308, 0);
  chest.add(neck);

  const neckCyl = cast(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.054, 0.064, 0.11, 6)), skinMat),
    false
  );
  neckCyl.position.set(0, 0.048, -0.004);
  neck.add(neckCyl);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.095, 0);
  neck.add(head);

  // Chiseled octagonal stylized cranium with strong jawline & cheekbones
  const craniumPts = [
    new THREE.Vector2(0.01, -0.006),
    new THREE.Vector2(0.048, 0.008),
    new THREE.Vector2(0.082, 0.052),
    new THREE.Vector2(0.098, 0.106),
    new THREE.Vector2(0.102, 0.156),
    new THREE.Vector2(0.094, 0.205),
    new THREE.Vector2(0.062, 0.238),
    new THREE.Vector2(0.01, 0.246),
  ];
  const headMesh = cast(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(craniumPts, 8)), skinMat));
  headMesh.scale.set(0.95, 1.0, 1.06);
  headMesh.rotation.y = Math.PI / 8;
  head.add(headMesh);

  // Crisp low-poly wedge nose
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.02, 0.058, 4));
  const nose = cast(new THREE.Mesh(noseGeo, skinMat), false);
  nose.position.set(0, 0.102, -0.108);
  nose.rotation.x = -0.35;
  nose.rotation.y = Math.PI / 4;
  nose.scale.set(0.75, 1.0, 1.1);
  head.add(nose);

  // Angular low-poly ears
  const earGeo = trackGeo(new THREE.OctahedronGeometry(0.025, 0));
  for (const sx of [-1, 1] as const) {
    const ear = cast(new THREE.Mesh(earGeo, skinMat), false);
    ear.position.set(sx * 0.096, 0.118, -0.004);
    ear.scale.set(0.45, 1.18, 0.85);
    head.add(ear);
  }

  // Expressive faceted eyes + glints + bold angled brows
  const eyeWhiteGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.024, 0.014));
  const irisGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.018, 0.012));
  const glintGeo = trackGeo(new THREE.BoxGeometry(0.006, 0.006, 0.008));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.012, 0.016));
  for (const sx of [-1, 1] as const) {
    const ew = cast(new THREE.Mesh(eyeWhiteGeo, scleraMat), false);
    ew.position.set(sx * 0.034, 0.128, -0.094);
    ew.rotation.y = -sx * 0.2;
    head.add(ew);

    const ir = cast(new THREE.Mesh(irisGeo, irisMat), false);
    ir.position.set(sx * 0.033, 0.128, -0.1);
    ir.rotation.y = -sx * 0.2;
    head.add(ir);

    const gl = new THREE.Mesh(glintGeo, glintMat);
    gl.position.set(sx * 0.037, 0.133, -0.105);
    head.add(gl);

    const br = cast(new THREE.Mesh(browGeo, hairMat), false);
    br.rotation.z = -sx * 0.12;
    br.rotation.y = -sx * 0.2;
    br.position.set(sx * 0.035, 0.151, -0.098);
    head.add(br);
  }

  // Crisp subtle low-poly mouth wedge
  const mouth = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.034, 0.008, 0.012)), lipMat), false);
  mouth.position.set(0, 0.068, -0.094);
  head.add(mouth);

  // Bold sculpted stylized low-poly hair (multi-chunk angular spikes/sweeps catching rim light!)
  const hairCrown = cast(new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.118, 0)), hairMat));
  hairCrown.position.set(0, 0.188, 0.012);
  hairCrown.scale.set(0.98, 0.86, 1.15);
  hairCrown.rotation.x = 0.22;
  head.add(hairCrown);

  const hairBack = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.102, 0.072, 0.145, 7)), hairMat));
  hairBack.position.set(0, 0.128, 0.048);
  hairBack.rotation.x = 0.18;
  hairBack.scale.set(1.02, 1.0, 0.85);
  head.add(hairBack);

  // Swept geometric bangs & crest wedges
  const crestGeo = trackGeo(new THREE.ConeGeometry(0.046, 0.145, 5));
  const crestMain = cast(new THREE.Mesh(crestGeo, hairHiMat), false);
  crestMain.position.set(0.024, 0.232, -0.064);
  crestMain.rotation.set(-1.12, 0.25, -0.32);
  crestMain.scale.set(1.25, 1.0, 0.72);
  head.add(crestMain);

  const crestSide = cast(new THREE.Mesh(crestGeo, hairMat), false);
  crestSide.position.set(-0.048, 0.214, -0.074);
  crestSide.rotation.set(-1.26, -0.22, 0.36);
  crestSide.scale.set(0.95, 0.85, 0.62);
  head.add(crestSide);

  const sideburnGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.068, 0.044));
  for (const sx of [-1, 1] as const) {
    const sb = cast(new THREE.Mesh(sideburnGeo, hairMat), false);
    sb.position.set(sx * 0.088, 0.144, -0.012);
    head.add(sb);
  }

  // Carry socket forward of chest (-Z) for Pick Up crate interaction
  const carrySocket = new THREE.Group();
  carrySocket.name = 'CarrySocket';
  carrySocket.position.set(0, 0.04, -0.44);
  chest.add(carrySocket);

  // Shared Arm geometries (faceted tapered 7-sided sleeves + ribbed cuffs + angular sculpted hands)
  const shoulderCapGeo = trackGeo(new THREE.IcosahedronGeometry(0.074, 0));
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.046, 0.25, 7));
  const elbowPatchGeo = trackGeo(new THREE.OctahedronGeometry(0.05, 0));
  const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.039, 0.225, 7));
  const sleeveCuffGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.041, 0.044, 7));
  const watchBandGeo = trackGeo(new THREE.CylinderGeometry(0.039, 0.039, 0.022, 7));
  const watchFaceGeo = trackGeo(makeBeveledBlock(0.026, 0.022, 0.016, 0.003));
  const wristGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.038, 6));
  const palmGeo = trackGeo(makeBeveledBlock(0.052, 0.064, 0.032, 0.008));
  const fingersGeo = trackGeo(makeBeveledBlock(0.056, 0.046, 0.026, 0.006));
  const thumbGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.013, 0.04, 5));

  const buildArm = (side: -1 | 1) => {
    const label = side < 0 ? 'L' : 'R';

    const clavicle = new THREE.Group();
    clavicle.name = `Clavicle_${label}`;
    clavicle.position.set(side * 0.066, 0.26, 0);
    chest.add(clavicle);

    const shoulder = new THREE.Group();
    shoulder.name = `Shoulder_${label}`;
    shoulder.position.set(side * 0.154, -0.014, 0);
    clavicle.add(shoulder);

    shoulder.add(cast(new THREE.Mesh(shoulderCapGeo, jacketTrimMat), false));

    const upperArm = cast(new THREE.Mesh(upperArmGeo, jacketMat));
    upperArm.position.set(0, -0.142, 0);
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.name = `Elbow_${label}`;
    elbow.position.set(0, -0.285, 0);
    shoulder.add(elbow);

    elbow.add(cast(new THREE.Mesh(elbowPatchGeo, jacketTrimMat), false));

    const forearm = cast(new THREE.Mesh(forearmGeo, jacketMat));
    forearm.position.set(0, -0.112, 0);
    elbow.add(forearm);

    // Ribbed cuff at wrist
    const cuff = cast(new THREE.Mesh(sleeveCuffGeo, jacketTrimMat), false);
    cuff.position.set(0, -0.214, 0);
    elbow.add(cuff);

    // Crisp wristwatch on left wrist
    if (side < 0) {
      const watch = cast(new THREE.Mesh(watchBandGeo, leatherMat), false);
      watch.position.set(0, -0.236, 0);
      elbow.add(watch);
      const face = cast(new THREE.Mesh(watchFaceGeo, metalMat), false);
      face.position.set(-0.028, -0.236, -0.012);
      elbow.add(face);
    }

    const hand = new THREE.Group();
    hand.name = `Hand_${label}`;
    hand.position.set(0, -0.252, 0);
    elbow.add(hand);

    hand.add(cast(new THREE.Mesh(wristGeo, skinMat), false));

    const palm = cast(new THREE.Mesh(palmGeo, skinMat), false);
    palm.position.set(0, -0.036, 0);
    hand.add(palm);

    const fingers = cast(new THREE.Mesh(fingersGeo, skinMat), false);
    fingers.position.set(0, -0.082, -0.008);
    fingers.rotation.x = 0.24;
    hand.add(fingers);

    const thumb = cast(new THREE.Mesh(thumbGeo, skinMat), false);
    thumb.position.set(-side * 0.034, -0.036, -0.014);
    thumb.rotation.z = side * 0.36;
    hand.add(thumb);

    return { clavicle, shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Shared Leg geometries (faceted tailored trousers + angular knee dart + chunky low-poly sneakers!)
  const hipBallGeo = trackGeo(new THREE.IcosahedronGeometry(0.08, 0));
  const thighPts = [
    new THREE.Vector2(0.06, -0.43),
    new THREE.Vector2(0.072, -0.28),
    new THREE.Vector2(0.086, -0.11),
    new THREE.Vector2(0.088, 0.01),
  ];
  const thighGeo = trackGeo(new THREE.LatheGeometry(thighPts, 7));
  const kneeBallGeo = trackGeo(new THREE.OctahedronGeometry(0.062, 0));
  const calfPts = [
    new THREE.Vector2(0.05, -0.398),
    new THREE.Vector2(0.055, -0.295),
    new THREE.Vector2(0.068, -0.165),
    new THREE.Vector2(0.066, -0.08),
    new THREE.Vector2(0.058, 0.0),
  ];
  const calfGeo = trackGeo(new THREE.LatheGeometry(calfPts, 7));
  const pantCuffGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.038, 7));
  const sockGeo = trackGeo(new THREE.CylinderGeometry(0.043, 0.043, 0.042, 6));
  const ankleBallGeo = trackGeo(new THREE.OctahedronGeometry(0.044, 0));
  const heelGeo = trackGeo(makeBeveledBlock(0.1, 0.052, 0.116, 0.008));
  const toeGeo = trackGeo(makeBeveledBlock(0.104, 0.038, 0.132, 0.01));
  const stripeGeo = trackGeo(new THREE.BoxGeometry(0.108, 0.018, 0.088));
  const heelTabGeo = trackGeo(new THREE.BoxGeometry(0.076, 0.024, 0.022));
  const midsoleGeo = trackGeo(makeBeveledBlock(0.108, 0.014, 0.24, 0.003));
  const outsoleGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.008, 0.242));

  const buildLeg = (side: -1 | 1) => {
    const label = side < 0 ? 'L' : 'R';
    const hip = new THREE.Group();
    hip.name = `Hip_${label}`;
    hip.position.set(side * 0.112, -0.04, 0);
    hips.add(hip);

    hip.add(cast(new THREE.Mesh(hipBallGeo, pantsMat), false));

    const thigh = cast(new THREE.Mesh(thighGeo, pantsMat));
    thigh.scale.set(0.98, 1.0, 1.05);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.name = `Knee_${label}`;
    knee.position.set(0, -0.435, 0);
    hip.add(knee);

    knee.add(cast(new THREE.Mesh(kneeBallGeo, pantsMat), false));

    const calf = cast(new THREE.Mesh(calfGeo, pantsMat));
    calf.scale.set(0.96, 1.0, 1.06);
    knee.add(calf);

    const pantCuff = cast(new THREE.Mesh(pantCuffGeo, jacketTrimMat), false);
    pantCuff.position.set(0, -0.388, 0);
    knee.add(pantCuff);

    const sock = cast(new THREE.Mesh(sockGeo, knitMat), false);
    sock.position.set(0, -0.415, 0);
    knee.add(sock);

    const foot = new THREE.Group();
    foot.name = `Foot_${label}`;
    foot.position.set(0, -0.425, 0);
    knee.add(foot);

    foot.add(cast(new THREE.Mesh(ankleBallGeo, shoeUpperMat), false));

    const heel = cast(new THREE.Mesh(heelGeo, shoeUpperMat));
    heel.position.set(0, -0.02, 0.012);
    foot.add(heel);

    const toe = cast(new THREE.Mesh(toeGeo, shoeUpperMat));
    toe.position.set(0, -0.027, -0.098);
    toe.rotation.x = 0.06;
    foot.add(toe);

    const sideStripe = cast(new THREE.Mesh(stripeGeo, shoeAccentMat), false);
    sideStripe.position.set(0, -0.022, -0.036);
    sideStripe.rotation.x = -0.08;
    foot.add(sideStripe);

    const heelTab = cast(new THREE.Mesh(heelTabGeo, scarfMat), false);
    heelTab.position.set(0, -0.008, 0.064);
    foot.add(heelTab);

    // Midsole (-0.045, height 0.014 -> bottom -0.052) + gum outsole (-0.056, height 0.008 -> bottom -0.060m EXACT!)
    const midsole = cast(new THREE.Mesh(midsoleGeo, shoeMidsoleMat), false);
    midsole.position.set(0, -0.045, -0.048);
    foot.add(midsole);

    const outsole = cast(new THREE.Mesh(outsoleGeo, shoeGumMat), false);
    outsole.position.set(0, -0.056, -0.048);
    foot.add(outsole);

    return { hip, knee, foot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    hips,
    spine,
    chest,
    neck,
    head,
    clavicleL: leftArm.clavicle,
    clavicleR: rightArm.clavicle,
    shoulderL: leftArm.shoulder,
    elbowL: leftArm.elbow,
    handL: leftArm.hand,
    shoulderR: rightArm.shoulder,
    elbowR: rightArm.elbow,
    handR: rightArm.hand,
    hipL: leftLeg.hip,
    kneeL: leftLeg.knee,
    footL: leftLeg.foot,
    hipR: rightLeg.hip,
    kneeR: rightLeg.knee,
    footR: rightLeg.foot,
    carrySocket,
    scarfTail,
    packFlap,
    packGroup,
    baseHipsY,
    materials,
    geometries,
    textures,
  };
}
