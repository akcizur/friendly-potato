import * as THREE from 'three';
import type { EquipmentSlotId } from '../core/inventory';
import type { HumanoidRig } from './humanoidRig';
import { patchPbrMaterial } from './shaderEnhancements';

export interface WearableAttachments {
  sync: (equipment: Record<EquipmentSlotId, string | null>, torchLit: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Attaches composite multi-part 3D wearable gear directly to the humanoid rig bones
 * so every locomotion, jump, crouch, climb, and combat animation drives the worn items.
 */
export function createWearableAttachments(rig: HumanoidRig): WearableAttachments {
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

  const rim = { rimStrength: 0.24, rimPower: 2.9, heightFog: true };
  const makeStd = (params: THREE.MeshStandardMaterialParameters) =>
    trackMat(patchPbrMaterial(new THREE.MeshStandardMaterial({ flatShading: true, ...params }), rim));
  const makePhys = (params: THREE.MeshPhysicalMaterialParameters) =>
    trackMat(patchPbrMaterial(new THREE.MeshPhysicalMaterial({ flatShading: true, ...params }), rim));

  const cast = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // --- Shared PBR materials with distinct roughness/metalness contrast ---
  const strawMat = makeStd({ color: 0xe2c37d, roughness: 0.92, metalness: 0.0 });
  const ribbonMat = makeStd({ color: 0x8f3426, roughness: 0.85, metalness: 0.0 });
  const ironMat = makePhys({
    color: 0x7b8594,
    roughness: 0.34,
    metalness: 0.84,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  });
  const ironDarkMat = makePhys({
    color: 0x454c57,
    roughness: 0.42,
    metalness: 0.78,
  });
  const brassMat = makePhys({
    color: 0xe5b856,
    roughness: 0.28,
    metalness: 0.86,
  });
  const linenMat = makeStd({ color: 0xdfd4bf, roughness: 0.9, metalness: 0.0 });
  const clothGloveMat = makeStd({ color: 0x9c9588, roughness: 0.92, metalness: 0.0 });
  const leatherDarkMat = makePhys({
    color: 0x4c2d19,
    roughness: 0.56,
    metalness: 0.04,
    clearcoat: 0.3,
    clearcoatRoughness: 0.42,
  });
  const bootSoleMat = makeStd({ color: 0x1d1916, roughness: 0.95, metalness: 0.0 });
  const patchMat = makeStd({ color: 0x625544, roughness: 0.88, metalness: 0.0 });

  // ==================== HEAD: STRAW HAT ====================
  const strawHat = new THREE.Group();
  strawHat.name = 'Wearable_HatStraw';
  strawHat.position.set(0, 0.228, 0.008);
  strawHat.rotation.x = -0.06;
  const brim = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.245, 0.258, 0.022, 12)), strawMat));
  strawHat.add(brim);
  const crown = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.118, 0.136, 0.105, 10)), strawMat));
  crown.position.y = 0.058;
  strawHat.add(crown);
  const hatBand = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.132, 0.138, 0.026, 10)), ribbonMat));
  hatBand.position.y = 0.024;
  strawHat.add(hatBand);
  strawHat.visible = false;
  rig.head.add(strawHat);

  // ==================== HEAD: IRON HELMET ====================
  const ironHelm = new THREE.Group();
  ironHelm.name = 'Wearable_HatIron';
  ironHelm.position.set(0, 0.195, 0.006);
  const domePts = [
    new THREE.Vector2(0.136, 0.0),
    new THREE.Vector2(0.142, 0.032),
    new THREE.Vector2(0.132, 0.088),
    new THREE.Vector2(0.095, 0.128),
    new THREE.Vector2(0.01, 0.142),
  ];
  const dome = cast(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(domePts, 10)), ironMat));
  ironHelm.add(dome);
  const helmRim = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.188, 0.032, 10)), ironDarkMat));
  helmRim.position.y = -0.002;
  ironHelm.add(helmRim);
  const helmCrest = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.044, 0.24)), brassMat));
  helmCrest.position.set(0, 0.112, 0);
  ironHelm.add(helmCrest);
  // Subtle riveted band dots
  const rivetGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.016, 0.016));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rv = new THREE.Mesh(rivetGeo, brassMat);
    rv.position.set(Math.sin(a) * 0.144, 0.022, Math.cos(a) * 0.144);
    ironHelm.add(rv);
  }
  ironHelm.visible = false;
  rig.head.add(ironHelm);

  // ==================== TORSO: LINEN VEST ====================
  const linenShirt = new THREE.Group();
  linenShirt.name = 'Wearable_ShirtCloth';
  const vestPanel = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.194, 0.168, 0.26, 8)), linenMat));
  vestPanel.position.set(0, 0.148, 0);
  vestPanel.scale.set(1.16, 1.0, 0.78);
  vestPanel.rotation.y = Math.PI / 8;
  linenShirt.add(vestPanel);
  for (const sy of [0.09, 0.16, 0.23]) {
    const btn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.018, 0.02)), patchMat);
    btn.position.set(0, sy, -0.15);
    linenShirt.add(btn);
  }
  linenShirt.visible = false;
  rig.chest.add(linenShirt);

  // ==================== TORSO: IRON ARMOR ====================
  const ironArmor = new THREE.Group();
  ironArmor.name = 'Wearable_ArmorIron';
  const cuirass = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.205, 0.175, 0.285, 8)), ironMat));
  cuirass.position.set(0, 0.148, 0);
  cuirass.scale.set(1.18, 1.0, 0.8);
  cuirass.rotation.y = Math.PI / 8;
  ironArmor.add(cuirass);
  const chestPlate = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.14, 0.045)), ironDarkMat));
  chestPlate.position.set(0, 0.19, -0.145);
  ironArmor.add(chestPlate);
  const emblem = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.055, 0.02)), brassMat));
  emblem.position.set(0, 0.19, -0.168);
  emblem.rotation.z = Math.PI / 4;
  ironArmor.add(emblem);
  // Pauldrons on left & right shoulders
  const pauldronGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.105, 0.095, 7));
  for (const sx of [-1, 1] as const) {
    const p = cast(new THREE.Mesh(pauldronGeo, ironMat));
    p.position.set(sx * 0.235, 0.255, 0);
    p.rotation.z = -sx * 0.35;
    ironArmor.add(p);
    const pTrim = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.018, 0.175)), brassMat));
    pTrim.position.set(sx * 0.242, 0.292, 0);
    pTrim.rotation.z = -sx * 0.35;
    ironArmor.add(pTrim);
  }
  ironArmor.visible = false;
  rig.chest.add(ironArmor);

  // ==================== LEGS: KNEE GUARDS (pants_cloth) ====================
  const legGuards: THREE.Group[] = [];
  for (const knee of [rig.kneeL, rig.kneeR]) {
    const g = new THREE.Group();
    const pad = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.118, 0.105, 0.068)), patchMat));
    pad.position.set(0, -0.015, -0.054);
    g.add(pad);
    const strap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.024, 7)), leatherDarkMat);
    strap.position.set(0, -0.015, 0);
    g.add(strap);
    g.visible = false;
    knee.add(g);
    legGuards.push(g);
  }

  // ==================== HANDS: GLOVES ====================
  const gloveGroups: Array<{ grp: THREE.Group; mats: THREE.MeshStandardMaterial[] }> = [];
  for (const hand of [rig.handL, rig.handR]) {
    const g = new THREE.Group();
    const gMat = makeStd({ color: 0x9c9588, roughness: 0.92, metalness: 0.0 });
    const cuffMat = makeStd({ color: 0x4c2d19, roughness: 0.65, metalness: 0.04 });
    const body = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.095, 0.052)), gMat));
    body.position.set(0, -0.052, -0.004);
    g.add(body);
    const cuff = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.041, 0.04, 7)), cuffMat));
    cuff.position.set(0, 0.008, 0);
    g.add(cuff);
    g.visible = false;
    hand.add(g);
    gloveGroups.push({ grp: g, mats: [gMat, cuffMat] });
  }

  // ==================== FEET: LEATHER BOOTS ====================
  const bootGroups: THREE.Group[] = [];
  for (const foot of [rig.footL, rig.footR]) {
    const g = new THREE.Group();
    const shaft = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.066, 0.062, 0.145, 7)), leatherDarkMat));
    shaft.position.set(0, 0.055, 0.0);
    g.add(shaft);
    const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.024, 0.018)), brassMat);
    buckle.position.set(0, 0.075, -0.064);
    g.add(buckle);
    const bootToe = cast(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.118, 0.054, 0.258)), leatherDarkMat));
    bootToe.position.set(0, -0.024, -0.05);
    g.add(bootToe);
    const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.122, 0.014, 0.264)), bootSoleMat);
    sole.position.set(0, -0.054, -0.05);
    g.add(sole);
    g.visible = false;
    foot.add(g);
    bootGroups.push(g);
  }

  // ==================== HAND TORCH (active when player lights torch) ====================
  const torchGroup = new THREE.Group();
  torchGroup.name = 'Wearable_Torch';
  torchGroup.position.set(0.02, -0.055, -0.06);
  torchGroup.rotation.x = Math.PI * 0.42;
  const torchStick = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.017, 0.42, 6)), leatherDarkMat));
  torchStick.position.y = 0.16;
  torchGroup.add(torchStick);
  const torchCup = cast(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.026, 0.06, 6)), ironDarkMat));
  torchCup.position.y = 0.37;
  torchGroup.add(torchCup);
  const flameOuterMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xff7b29, transparent: true, opacity: 0.9 })
  );
  const flameInnerMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffea8a })
  );
  const flameOuter = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.058, 0.18, 6)), flameOuterMat);
  flameOuter.position.y = 0.46;
  torchGroup.add(flameOuter);
  const flameInner = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.11, 5)), flameInnerMat);
  flameInner.position.y = 0.435;
  torchGroup.add(flameInner);
  const torchLight = new THREE.PointLight(0xff9b40, 6.5, 11.5, 1.4);
  torchLight.position.set(0, 0.52, 0);
  torchGroup.add(torchLight);
  torchGroup.visible = false;
  rig.handR.add(torchGroup);

  const sync = (equipment: Record<EquipmentSlotId, string | null>, torchLit: boolean) => {
    strawHat.visible = equipment.head === 'hat_straw';
    ironHelm.visible = equipment.head === 'hat_iron';
    linenShirt.visible = equipment.torso === 'shirt_cloth';
    ironArmor.visible = equipment.torso === 'armor_iron';
    for (const lg of legGuards) lg.visible = Boolean(equipment.legs);
    for (const bg of bootGroups) bg.visible = Boolean(equipment.feet);

    const hasGloves = Boolean(equipment.hands);
    const isLeather = equipment.hands === 'gloves_leather';
    for (const gg of gloveGroups) {
      gg.grp.visible = hasGloves;
      if (hasGloves) {
        gg.mats[0].color.setHex(isLeather ? 0x5c3720 : clothGloveMat.color.getHex());
        gg.mats[0].roughness = isLeather ? 0.58 : 0.92;
      }
    }

    if (rig.packGroup) {
      rig.packGroup.visible = equipment.back === 'backpack';
    }

    torchGroup.visible = torchLit;
  };

  const update = (elapsed: number) => {
    if (!torchGroup.visible) return;
    const flick = 0.88 + Math.sin(elapsed * 19.3) * 0.08 + Math.cos(elapsed * 11.7) * 0.05;
    flameOuter.scale.set(0.92 + Math.sin(elapsed * 15.1) * 0.1, flick * 1.06, 0.92 + Math.cos(elapsed * 13.7) * 0.1);
    flameInner.scale.setScalar(0.9 + Math.sin(elapsed * 23.0) * 0.12);
    torchLight.intensity = 6.2 + Math.sin(elapsed * 16.5) * 1.2 + Math.cos(elapsed * 29.0) * 0.5;
  };

  const dispose = () => {
    strawHat.removeFromParent();
    ironHelm.removeFromParent();
    linenShirt.removeFromParent();
    ironArmor.removeFromParent();
    for (const lg of legGuards) lg.removeFromParent();
    for (const gg of gloveGroups) gg.grp.removeFromParent();
    for (const bg of bootGroups) bg.removeFromParent();
    torchGroup.removeFromParent();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { sync, update, dispose };
}
