import * as THREE from 'three';
import { WORLD_OBJECT_DEFS, type WorldObjectRuntimeState } from '../core/inventory';
import { patchPbrMaterial } from './shaderEnhancements';

export interface WorldInteractableMeshes {
  root: THREE.Group;
  sync: (state: WorldObjectRuntimeState, elapsed: number, dt: number) => void;
  dispose: () => void;
}

/**
 * Builds the 6 interactive composite multi-part 3D world objects on the Czech sídliště:
 * - Wooden Chest (hinged lid opens when looted, gold glint inside)
 * - Iron Strongbox Chest (riveted steel, brass lock plate, hinged lid)
 * - Courtyard Gate / Door (twin posts, swinging planked gate leaf)
 * - Campfire (stone ring, crossed firewood, animated flames + flickering PointLight)
 * - Iron Ore Vein Rock (basalt boulder with sparkling metallic ore chunks that shrink when mined)
 * - Crafting Workbench (heavy timber bench, vice screw, hammer & blueprint sheet)
 */
export function createWorldInteractableMeshes(): WorldInteractableMeshes {
  const root = new THREE.Group();
  root.name = 'InteractiveWorldObjects';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const propRim = { rimStrength: 0.16, rimPower: 3.1, heightFog: true };
  const makeStd = (params: THREE.MeshStandardMaterialParameters) =>
    trackMat(patchPbrMaterial(new THREE.MeshStandardMaterial({ flatShading: true, ...params }), propRim));
  const makePhys = (params: THREE.MeshPhysicalMaterialParameters) =>
    trackMat(patchPbrMaterial(new THREE.MeshPhysicalMaterial({ flatShading: true, ...params }), propRim));

  const cast = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  const woodWarmMat = makeStd({ color: 0x8a5a32, roughness: 0.86, metalness: 0.02 });
  const woodDarkMat = makeStd({ color: 0x523620, roughness: 0.9, metalness: 0.02 });
  const woodTopMat = makeStd({ color: 0xa67446, roughness: 0.8, metalness: 0.0 });
  const ironMat = makePhys({ color: 0x3b424d, roughness: 0.4, metalness: 0.82 });
  const steelLightMat = makePhys({ color: 0x7d8896, roughness: 0.28, metalness: 0.88 });
  const brassMat = makePhys({ color: 0xe3b44c, roughness: 0.26, metalness: 0.88 });
  const stoneMat = makeStd({ color: 0x706c66, roughness: 0.94, metalness: 0.02 });
  const basaltMat = makeStd({ color: 0x4b4c52, roughness: 0.9, metalness: 0.08 });
  const paperMat = makeStd({ color: 0xebe2ce, roughness: 0.92, metalness: 0.0 });
  const ashMat = makeStd({ color: 0x2d2926, roughness: 0.98, metalness: 0.0 });
  const emberMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff6b24 }));
  const flameOuterMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xff6e21, transparent: true, opacity: 0.88 })
  );
  const flameInnerMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe680 }));
  const goldGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf7be4a }));

  // Animation refs
  let chestLidPivot: THREE.Group | null = null;
  let ironLidPivot: THREE.Group | null = null;
  let doorLeafPivot: THREE.Group | null = null;
  let chestGoldGlow: THREE.Mesh | null = null;
  let ironLockMesh: THREE.Mesh | null = null;
  let campfireFlameGroup: THREE.Group | null = null;
  let campfireLight: THREE.PointLight | null = null;
  let campfireEmbers: THREE.Mesh | null = null;
  let oreVeinsGroup: THREE.Group | null = null;

  let chestAngle = 0;
  let ironAngle = 0;
  let doorAngle = 0;
  let oreScale = 1;

  for (const def of WORLD_OBJECT_DEFS) {
    const group = new THREE.Group();
    group.name = def.id;
    group.position.set(def.x, def.y, def.z);
    if (def.rotationY) group.rotation.y = def.rotationY;

    if (def.kind === 'chest' || def.kind === 'chest_iron') {
      const isIron = def.kind === 'chest_iron';
      const bodyMat = isIron ? ironMat : woodWarmMat;
      const trimMat = isIron ? steelLightMat : woodDarkMat;

      // Base body
      const body = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.44, 0.56)), bodyMat));
      body.position.y = 0.22;
      group.add(body);

      // Corner reinforcing straps
      for (const sx of [-0.36, 0.36]) {
        const band = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.46, 0.59)), isIron ? brassMat : ironMat));
        band.position.set(sx, 0.23, 0);
        group.add(band);
      }
      const trimPlinth = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.06, 0.6)), trimMat));
      trimPlinth.position.y = 0.03;
      group.add(trimPlinth);

      // Interior warm glint when opened
      const inner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.06, 0.44)), goldGlowMat);
      inner.position.y = 0.41;
      group.add(inner);
      if (!isIron) chestGoldGlow = inner;

      // Hinged lid
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.44, -0.28);
      const lidBox = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.16, 0.58)), bodyMat));
      lidBox.position.set(0, 0.08, 0.28);
      lidPivot.add(lidBox);
      const lidCap = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.88, 8, 1, false, 0, Math.PI)), trimMat));
      lidCap.rotation.z = Math.PI / 2;
      lidCap.position.set(0, 0.16, 0.28);
      lidPivot.add(lidCap);
      const clasp = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.06)), brassMat));
      clasp.position.set(0, 0.0, 0.58);
      lidPivot.add(clasp);
      if (isIron) {
        ironLockMesh = clasp;
        ironLidPivot = lidPivot;
      } else {
        chestLidPivot = lidPivot;
      }
      group.add(lidPivot);
    } else if (def.kind === 'door') {
      // Twin gateposts with stone caps bridging the alley gap between Potraviny & Pekárna
      for (const sx of [-0.95, 0.95]) {
        const post = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.08, 0.2)), woodDarkMat));
        post.position.set(sx, 1.04, 0);
        group.add(post);
        const cap = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.09, 0.26)), stoneMat));
        cap.position.set(sx, 2.12, 0);
        group.add(cap);
      }
      // Top cross lintel (slightly deeper than posts to avoid z-fighting)
      const lintel = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.14, 0.23)), woodDarkMat));
      lintel.position.set(0, 1.98, 0);
      group.add(lintel);

      // Swinging gate leaf hinged on left post
      const pivot = new THREE.Group();
      pivot.position.set(-0.86, 0, 0);
      const leaf = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 1.72, 0.09)), woodWarmMat));
      leaf.position.set(0.86, 0.92, 0);
      pivot.add(leaf);
      const brace = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.09, 0.12)), woodDarkMat));
      brace.position.set(0.86, 0.92, 0);
      brace.rotation.z = 0.42;
      pivot.add(brace);
      for (const hy of [0.46, 1.42]) {
        const strap = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.07, 0.14)), ironMat));
        strap.position.set(0.28, hy, 0);
        pivot.add(strap);
      }
      const handle = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.16)), brassMat));
      handle.position.set(1.56, 0.96, 0.04);
      pivot.add(handle);
      group.add(pivot);
      doorLeafPivot = pivot;
    } else if (def.kind === 'campfire') {
      // Ash bed
      const ash = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.05, 8)), ashMat));
      ash.position.y = 0.025;
      group.add(ash);
      // Ring of 8 fieldstones
      const stoneGeo = trackGeo(new THREE.DodecahedronGeometry(0.115, 0));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const st = cast(new THREE.Mesh(stoneGeo, stoneMat));
        st.position.set(Math.cos(a) * 0.44, 0.075, Math.sin(a) * 0.44);
        st.scale.set(1.1, 0.72, 0.95);
        st.rotation.y = a + 0.3;
        group.add(st);
      }
      // Crossed firewood logs
      const logGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.068, 0.56, 6));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI;
        const log = cast(new THREE.Mesh(logGeo, woodDarkMat));
        log.position.y = 0.095 + i * 0.028;
        log.rotation.z = Math.PI / 2 - 0.16;
        log.rotation.y = a;
        group.add(log);
      }
      // Embers disc (glows when lit)
      const emb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 7)), emberMat);
      emb.position.y = 0.06;
      emb.visible = false;
      group.add(emb);
      campfireEmbers = emb;

      // Multi-tongue flame group + flickering point light
      const fg = new THREE.Group();
      fg.position.y = 0.11;
      const fMain = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.2, 0.58, 6)), flameOuterMat);
      fMain.position.y = 0.28;
      fg.add(fMain);
      const fCore = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.36, 5)), flameInnerMat);
      fCore.position.y = 0.2;
      fg.add(fCore);
      const fSide = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.34, 5)), flameOuterMat);
      fSide.position.set(0.11, 0.18, 0.06);
      fSide.rotation.z = -0.22;
      fg.add(fSide);
      fg.visible = false;
      group.add(fg);
      campfireFlameGroup = fg;

      const light = new THREE.PointLight(0xff8a36, 0, 11.5, 1.4);
      light.position.set(0, 0.85, 0);
      group.add(light);
      campfireLight = light;
    } else if (def.kind === 'rock') {
      // Craggy basalt boulder
      const baseRock = cast(new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.56, 0)), basaltMat));
      baseRock.position.y = 0.38;
      baseRock.scale.set(1.18, 0.82, 0.96);
      group.add(baseRock);
      const sideRock = cast(new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.34, 0)), stoneMat));
      sideRock.position.set(-0.38, 0.22, 0.24);
      sideRock.scale.set(1.1, 0.72, 1.0);
      group.add(sideRock);

      // Sparkling iron ore crystal veins (recede when mined)
      const veins = new THREE.Group();
      const veinGeo = trackGeo(new THREE.OctahedronGeometry(0.13, 0));
      const veinPositions: Array<[number, number, number]> = [
        [0.14, 0.62, 0.22],
        [-0.22, 0.56, 0.18],
        [0.34, 0.42, -0.14],
        [0.0, 0.72, -0.12],
        [-0.36, 0.42, -0.2],
      ];
      for (const [vx, vy, vz] of veinPositions) {
        const v = cast(new THREE.Mesh(veinGeo, steelLightMat));
        v.position.set(vx, vy, vz);
        v.rotation.set(vx * 2, vz * 3, vy);
        veins.add(v);
      }
      group.add(veins);
      oreVeinsGroup = veins;
    } else if (def.kind === 'crafting') {
      // Heavy joiner's workbench
      const top = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.44, 0.09, 0.78)), woodTopMat));
      top.position.y = 0.84;
      group.add(top);
      // 4 sturdy legs
      const legGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.82, 0.11));
      for (const sx of [-0.62, 0.62]) {
        for (const sz of [-0.29, 0.29]) {
          const leg = cast(new THREE.Mesh(legGeo, woodDarkMat));
          leg.position.set(sx, 0.41, sz);
          group.add(leg);
        }
      }
      // Lower shelf
      const shelf = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.05, 0.56)), woodWarmMat));
      shelf.position.y = 0.24;
      group.add(shelf);
      // Front steel vise
      const vise = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.14)), ironMat));
      vise.position.set(-0.46, 0.79, 0.42);
      group.add(vise);
      const viseHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 6)), steelLightMat);
      viseHandle.rotation.z = Math.PI / 2;
      viseHandle.position.set(-0.46, 0.79, 0.51);
      group.add(viseHandle);
      // Blueprint paper + hammer prop on benchtop
      const blueprint = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.01, 0.34)), paperMat);
      blueprint.position.set(0.22, 0.892, 0.04);
      blueprint.rotation.y = -0.14;
      group.add(blueprint);
      const hShaft = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6)), woodDarkMat));
      hShaft.rotation.z = Math.PI / 2 - 0.1;
      hShaft.rotation.y = 0.52;
      hShaft.position.set(-0.28, 0.905, -0.06);
      group.add(hShaft);
      const hHead = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.065, 0.14)), ironMat));
      hHead.position.set(-0.14, 0.915, 0.02);
      hHead.rotation.y = 0.52;
      group.add(hHead);
    }

    root.add(group);
  }

  const sync = (state: WorldObjectRuntimeState, elapsed: number, dt: number) => {
    const k = 1 - Math.exp(-8 * Math.min(0.05, dt || 0.016));

    const targetChest = state.chestLooted ? -1.42 : 0;
    chestAngle += (targetChest - chestAngle) * k;
    if (chestLidPivot) chestLidPivot.rotation.x = chestAngle;
    if (chestGoldGlow) chestGoldGlow.visible = !state.chestLooted;

    const targetIron = state.ironChestLooted ? -1.42 : 0;
    ironAngle += (targetIron - ironAngle) * k;
    if (ironLidPivot) ironLidPivot.rotation.x = ironAngle;
    if (ironLockMesh) ironLockMesh.visible = !state.ironChestLooted;

    const targetDoor = state.doorOpen ? -Math.PI * 0.52 : 0;
    doorAngle += (targetDoor - doorAngle) * k;
    if (doorLeafPivot) doorLeafPivot.rotation.y = doorAngle;

    const targetOre = state.rockMined ? 0.08 : 1;
    oreScale += (targetOre - oreScale) * k;
    if (oreVeinsGroup) {
      oreVeinsGroup.scale.setScalar(oreScale);
      oreVeinsGroup.visible = oreScale > 0.12;
    }

    if (campfireFlameGroup && campfireLight && campfireEmbers) {
      campfireFlameGroup.visible = state.campfireLit;
      campfireEmbers.visible = state.campfireLit;
      if (state.campfireLit) {
        const flick = 0.88 + Math.sin(elapsed * 16.2) * 0.12 + Math.cos(elapsed * 9.8) * 0.08;
        campfireFlameGroup.scale.set(
          0.95 + Math.sin(elapsed * 12.1) * 0.08,
          flick * 1.12,
          0.95 + Math.cos(elapsed * 14.3) * 0.08
        );
        campfireLight.intensity = 9.0 + Math.sin(elapsed * 17.5) * 1.8 + Math.cos(elapsed * 26.2) * 0.7;
      } else {
        campfireLight.intensity = 0;
      }
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { root, sync, dispose };
}
