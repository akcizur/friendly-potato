import * as THREE from 'three';
import { COURSE } from '../core/locomotion';

import type { EnvironmentPreset } from '../core/environmentPresets';

export interface DuskAtmosphere {
  group: THREE.Group;
  applyPreset: (preset: EnvironmentPreset, sunDir: THREE.Vector3) => void;
  update: (elapsed: number, indoorActive: boolean) => void;
  dispose: () => void;
}

const LAMP_PLACEMENTS = [
  { x: -12.5, z: 1.0, rotY: 0 },
  { x: -6.0, z: 1.0, rotY: 0 },
  { x: 6.0, z: 1.0, rotY: 0 },
  { x: 14.0, z: 1.0, rotY: 0 },
  { x: -11.5, z: 7.8, rotY: Math.PI },
  { x: -4.2, z: 7.8, rotY: Math.PI },
  { x: 3.1, z: 7.8, rotY: Math.PI },
  { x: 12.5, z: 7.8, rotY: Math.PI },
] as const;

const PUDDLE_PLACEMENTS = [
  { x: -7.5, z: 3.4, sx: 4.6, sz: 2.2, tint: 0xffaa4c },
  { x: 0.4, z: 4.6, sx: 5.2, sz: 2.5, tint: 0x8fb8ff },
  { x: 6.8, z: 3.2, sx: 4.2, sz: 2.0, tint: 0xffa84d },
  { x: -2.4, z: 0.2, sx: 3.4, sz: 1.8, tint: 0xffb866 },
  { x: 3.6, z: 6.4, sx: 4.0, sz: 1.9, tint: 0x83b0f5 },
  { x: 11.4, z: 5.0, sx: 4.8, sz: 2.2, tint: 0xffa64a },
] as const;

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uGroundHaze;
  uniform vec3 uHorizon;
  uniform vec3 uMid;
  uniform vec3 uUpper;
  uniform vec3 uZenith;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShadow;
  uniform vec3 uSunHalo;
  uniform vec3 uSunDir;
  uniform float uStars;
  varying vec3 vWorldDir;

  float skyHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float skyNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = skyHash(i);
    float b = skyHash(i + vec2(1.0, 0.0));
    float c = skyHash(i + vec2(0.0, 1.0));
    float d = skyHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -1.0, 1.0);
    float hu = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

    vec3 col = mix(uGroundHaze, uHorizon, smoothstep(-0.12, 0.05, h));
    col = mix(col, uMid, smoothstep(0.05, 0.22, h));
    col = mix(col, uUpper, smoothstep(0.19, 0.50, h));
    col = mix(col, uZenith, smoothstep(0.48, 0.94, h));

    vec3 sunDir = normalize(uSunDir);
    float sDot = max(0.0, dot(dir, sunDir));
    float sunHaloWide = pow(sDot, 3.8) * (0.36 * (1.0 - uStars * 0.65));
    float sunHaloTight = pow(sDot, 26.0) * (0.58 * (1.0 - uStars * 0.5));
    float sunDisc = smoothstep(0.9969, 0.9983, sDot) * (1.0 - uStars * 0.85);
    float horizonBand = smoothstep(-0.08, 0.14, h) * (1.0 - smoothstep(0.22, 0.58, h));
    col += uSunHalo * (sunHaloWide * (0.65 + 0.35 * horizonBand));
    col += mix(uSunHalo, vec3(1.0, 0.92, 0.72), 0.55) * sunHaloTight;
    col = mix(col, vec3(1.0, 0.96, 0.86), sunDisc);

    // Subtle cool anti-solar sky tint opposite the sun
    vec3 antiDir = normalize(vec3(-sunDir.x, max(0.2, sunDir.y * 0.5), -sunDir.z));
    float antiDot = max(0.0, dot(dir, antiDir));
    col = mix(col, mix(uUpper, uMid, 0.35), pow(antiDot, 2.5) * (1.0 - smoothstep(0.02, 0.45, h)) * 0.32);

    // Crisp twinkling night stars for Neonová noc / dusk presets
    if (uStars > 0.01 && dir.y > 0.04) {
      vec2 starGrid = floor(dir.xz / (dir.y + 0.18) * 120.0);
      float st = skyHash(starGrid);
      float twinkle = 0.65 + 0.35 * sin(uTime * 1.9 + st * 90.0);
      float starMask = smoothstep(0.986, 0.998, st) * smoothstep(0.04, 0.35, dir.y);
      col += vec3(0.92, 0.94, 1.0) * starMask * twinkle * uStars * 1.2;
    }

    // Drifting sunlit cumulus/cirrus cloud ribbons
    if (dir.y > 0.01) {
      vec2 cloudUv = dir.xz / (dir.y + 0.28) * 1.15 + vec2(uTime * 0.009, uTime * 0.004);
      float c1 = skyNoise(cloudUv);
      float c2 = skyNoise(cloudUv * 2.2 - vec2(uTime * 0.006, 0.0));
      float clouds = smoothstep(0.45, 0.77, c1 * 0.65 + c2 * 0.35);
      float cloudFade = smoothstep(0.01, 0.20, dir.y) * smoothstep(0.94, 0.44, dir.y);
      vec3 cloudCol = mix(uCloudShadow, uCloudLit, clamp(0.28 + pow(sDot, 2.1) * 0.88, 0.0, 1.0));
      col = mix(col, cloudCol, clouds * cloudFade * 0.62);
    }

    col += uHorizon * (1.0 - smoothstep(0.42, 0.62, hu)) * 0.08;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CONE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalV = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CONE_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uColorTop;
  uniform vec3 uColorBot;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uPhase;

  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  void main() {
    vec3 V = normalize(vViewPos);
    float ndv = abs(dot(normalize(vNormalV), V));
    float edgeFade = pow(ndv, 1.75);

    float vert = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.64, vUv.y);
    float topBoost = pow(vUv.y, 1.25);

    float mist = 0.94 + 0.06 * sin(vUv.y * 8.5 - uTime * 0.65 + uPhase);
    float breath = 0.97 + 0.03 * sin(uTime * 1.1 + uPhase * 2.3);

    vec3 col = mix(uColorBot, uColorTop, topBoost);
    float alpha = edgeFade * vert * mist * breath * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

const SHAFT_FRAG = /* glsl */ `
  precision highp float;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  void main() {
    vec3 V = normalize(vViewPos);
    float ndv = abs(dot(normalize(vNormalV), V));
    float edgeFade = pow(ndv, 2.4);
    float vert = smoothstep(0.0, 0.30, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
    float shimmer = 0.88 + 0.12 * sin(uTime * 0.35 + uPhase + vUv.y * 4.0);
    vec3 col = mix(vec3(1.0, 0.74, 0.36), vec3(1.0, 0.88, 0.60), vUv.y);
    gl_FragColor = vec4(col, edgeFade * vert * shimmer * uOpacity);
  }
`;

const POOL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const POOL_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    float falloff = smoothstep(1.0, 0.06, d);
    falloff *= falloff;
    gl_FragColor = vec4(uColor, falloff * uOpacity);
  }
`;

const PUDDLE_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uTint;
  uniform float uTime;
  uniform float uPhase;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float wobble = 0.09 * sin(p.x * 4.5 + uPhase) + 0.07 * cos(p.y * 5.2 - uPhase * 1.3);
    float d = length(p * vec2(1.0, 1.05)) + wobble;
    float shape = smoothstep(0.95, 0.56, d);

    float breeze = 0.5 + 0.5 * sin(p.x * 6.0 + p.y * 4.0 + uTime * 1.2 + uPhase);
    float ripple = 0.5 + 0.5 * sin(length(p) * 14.0 - uTime * 1.75 + uPhase * 2.1);
    vec3 skyReflect = mix(vec3(0.46, 0.54, 0.72), vec3(1.0, 0.76, 0.44), 0.56 + 0.22 * breeze + 0.12 * ripple);
    vec3 col = mix(skyReflect, uTint, 0.42);
    float alpha = shape * (0.20 + 0.06 * ripple) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

const MIST_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uPhase;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float radial = smoothstep(1.0, 0.14, length(p * vec2(0.85, 1.35)));
    float wave = 0.65 + 0.35 * sin(vUv.x * 7.0 + uTime * 0.2 + uPhase);
    float alpha = radial * radial * wave * uOpacity;
    gl_FragColor = vec4(vec3(0.96, 0.72, 0.46), alpha);
  }
`;

const MOTE_VERT = /* glsl */ `
  attribute float aPhase;
  attribute float aScale;
  uniform float uTime;
  varying float vAlpha;
  varying float vTint;

  void main() {
    vec3 pos = position;
    pos.y += mod(uTime * (0.12 + aScale * 0.08) + aPhase * 3.0, 4.6) - 0.6;
    pos.x += sin(uTime * 0.55 + aPhase * 6.28) * 0.52;
    pos.z += cos(uTime * 0.42 + aPhase * 4.71) * 0.52;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = 1.9 + aScale * 1.8;

    float hFade = smoothstep(0.0, 0.85, pos.y) * smoothstep(5.5, 3.0, pos.y);
    float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase * 17.0);
    vAlpha = hFade * twinkle;
    vTint = fract(aPhase * 3.7);
  }
`;

const MOTE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vTint;

  void main() {
    vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
    float d = length(p);
    float mask = smoothstep(1.0, 0.12, d);
    vec3 gold = vec3(1.0, 0.84, 0.46);
    vec3 peach = vec3(1.0, 0.68, 0.42);
    vec3 col = mix(gold, peach, step(0.62, vTint));
    gl_FragColor = vec4(col, mask * vAlpha * uOpacity);
  }
`;

/**
 * Builds the Czech autumn golden-hour atmosphere (zero post-processing filters):
 * - Procedural golden-hour sky dome with low blazing sun, Mie corona & sunlit clouds
 * - Soft slanted diagonal golden sunbeam shafts sweeping across the avenue
 * - Warm Lumen-style indirect bounce pools hugging sidewalks, storefronts & lamps
 * - Sun-warmed horizon mist wisps & floating golden pollen/dust motes
 */
export function createDuskAtmosphere(): DuskAtmosphere {
  const group = new THREE.Group();
  group.name = 'GoldenHourAtmosphere';

  const disposables: {
    geos: THREE.BufferGeometry[];
    mats: THREE.Material[];
  } = { geos: [], mats: [] };

  // 1. Golden-hour sky dome aligned with directional sun
  const skyGeo = new THREE.SphereGeometry(72, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uGroundHaze: { value: new THREE.Color('#735752') },
      uHorizon: { value: new THREE.Color('#faa357') },
      uMid: { value: new THREE.Color('#c78c80') },
      uUpper: { value: new THREE.Color('#4773b8') },
      uZenith: { value: new THREE.Color('#21407d') },
      uCloudLit: { value: new THREE.Color('#ffd18a') },
      uCloudShadow: { value: new THREE.Color('#807085') },
      uSunHalo: { value: new THREE.Color('#ff9938') },
      uSunDir: { value: new THREE.Vector3(16.5, 7.6, 13.2).normalize() },
      uStars: { value: 0.0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  skyMat.userData.ps1Skip = true;
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -10;
  group.add(skyMesh);
  disposables.geos.push(skyGeo);
  disposables.mats.push(skyMat);

  // 2. Diagonal golden sunbeam shafts drifting between the paneláky & street lamps
  const shaftGeo = new THREE.CylinderGeometry(1.15, 2.85, 16, 10, 1, true);
  const shaftMats: THREE.ShaderMaterial[] = [];
  const shaftUp = new THREE.Vector3(0, 1, 0);
  const shaftSunDir = new THREE.Vector3(16.5, 7.6, 13.2).normalize();
  const shaftQuat = new THREE.Quaternion().setFromUnitVectors(shaftUp, shaftSunDir);
  const shaftPlacements: Array<[number, number, number]> = [
    [-8.5, 5.2, 2.2],
    [1.8, 5.4, 1.5],
    [11.2, 5.2, 2.8],
    [-1.2, 5.6, 8.6],
  ];
  const shaftMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < shaftPlacements.length; i++) {
    const [sx, sy, sz] = shaftPlacements[i];
    const sMat = new THREE.ShaderMaterial({
      vertexShader: CONE_VERT,
      fragmentShader: SHAFT_FRAG,
      uniforms: {
        uOpacity: { value: 0.024 },
        uTime: { value: 0 },
        uPhase: { value: i * 1.65 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    sMat.userData.ps1Skip = true;
    const shaft = new THREE.Mesh(shaftGeo, sMat);
    shaft.position.set(sx, sy, sz);
    shaft.quaternion.copy(shaftQuat);
    shaft.renderOrder = 4;
    group.add(shaft);
    shaftMats.push(sMat);
    shaftMeshes.push(shaft);
    disposables.mats.push(sMat);
  }
  disposables.geos.push(shaftGeo);

  // 3. Softened streetlamp light cones + warm amber ground pools (balanced for late afternoon)
  const coneGeo = new THREE.ConeGeometry(2.55, 3.28, 12, 1, true);
  const poolGeo = new THREE.PlaneGeometry(5.8, 5.8);
  const coneMats: THREE.ShaderMaterial[] = [];
  const poolMats: THREE.ShaderMaterial[] = [];

  for (let i = 0; i < LAMP_PLACEMENTS.length; i++) {
    const lp = LAMP_PLACEMENTS[i];
    const bx = lp.x + Math.sin(lp.rotY) * 0.95;
    const bz = lp.z + Math.cos(lp.rotY) * 0.95;

    const cMat = new THREE.ShaderMaterial({
      vertexShader: CONE_VERT,
      fragmentShader: CONE_FRAG,
      uniforms: {
        uColorTop: { value: new THREE.Color(0xffe8b8) },
        uColorBot: { value: new THREE.Color(0xffaa4a) },
        uOpacity: { value: 0.14 },
        uTime: { value: 0 },
        uPhase: { value: i * 1.13 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    cMat.userData.ps1Skip = true;
    const cone = new THREE.Mesh(coneGeo, cMat);
    cone.position.set(bx, 1.66, bz);
    cone.renderOrder = 4;
    group.add(cone);
    coneMats.push(cMat);
    disposables.mats.push(cMat);

    const pMat = new THREE.ShaderMaterial({
      vertexShader: POOL_VERT,
      fragmentShader: POOL_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(0xffb554) },
        uOpacity: { value: 0.12 },
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      blending: THREE.AdditiveBlending,
    });
    pMat.userData.ps1Skip = true;
    const pool = new THREE.Mesh(poolGeo, pMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(bx, 0.088, bz);
    pool.renderOrder = 2;
    group.add(pool);
    poolMats.push(pMat);
    disposables.mats.push(pMat);
  }
  disposables.geos.push(coneGeo, poolGeo);

  // 4. Baked Lumen-style warm sunlit bounce pools spilling across shopfronts & north sidewalk
  const bounceGeo = new THREE.PlaneGeometry(8.5, 4.6);
  const bounceSpots: Array<[number, number, number, number]> = [
    [-9.5, -2.1, 0xffc070, 0.16],
    [0.5, -2.1, 0xffcc82, 0.18],
    [8.5, -2.1, 0xffb35c, 0.2],
    [-1.5, 9.2, 0x7de8be, 0.14],
  ];
  for (const [bx, bz, tint, op] of bounceSpots) {
    const bMat = new THREE.ShaderMaterial({
      vertexShader: POOL_VERT,
      fragmentShader: POOL_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(tint) },
        uOpacity: { value: op * 0.8 },
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      blending: THREE.AdditiveBlending,
    });
    bMat.userData.ps1Skip = true;
    const mesh = new THREE.Mesh(bounceGeo, bMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(bx, 0.098, bz);
    mesh.renderOrder = 2;
    group.add(mesh);
    poolMats.push(bMat);
    disposables.mats.push(bMat);
  }
  disposables.geos.push(bounceGeo);

  // 5. Cozy doorway light spill outside Panelák A main entrance
  const doorConeGeo = new THREE.ConeGeometry(2.35, 2.75, 10, 1, true);
  const doorConeMat = new THREE.ShaderMaterial({
    vertexShader: CONE_VERT,
    fragmentShader: CONE_FRAG,
    uniforms: {
      uColorTop: { value: new THREE.Color(0xfff0c8) },
      uColorBot: { value: new THREE.Color(0xffa947) },
      uOpacity: { value: 0.16 },
      uTime: { value: 0 },
      uPhase: { value: 4.2 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  doorConeMat.userData.ps1Skip = true;
  const doorCone = new THREE.Mesh(doorConeGeo, doorConeMat);
  doorCone.position.set(COURSE.building.doorXCenter, 1.38, COURSE.building.zMax + 0.85);
  doorCone.rotation.x = 0.22;
  doorCone.renderOrder = 4;
  group.add(doorCone);
  coneMats.push(doorConeMat);
  disposables.geos.push(doorConeGeo);
  disposables.mats.push(doorConeMat);

  // 6. Subtle warm golden-reflective wet-asphalt patches
  const puddleGeo = new THREE.PlaneGeometry(1, 1);
  const puddleMats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < PUDDLE_PLACEMENTS.length; i++) {
    const pd = PUDDLE_PLACEMENTS[i];
    const pdMat = new THREE.ShaderMaterial({
      vertexShader: POOL_VERT,
      fragmentShader: PUDDLE_FRAG,
      uniforms: {
        uTint: { value: new THREE.Color(pd.tint) },
        uTime: { value: 0 },
        uPhase: { value: i * 1.47 + 0.5 },
        uOpacity: { value: 0.45 },
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      blending: THREE.AdditiveBlending,
    });
    pdMat.userData.ps1Skip = true;
    const mesh = new THREE.Mesh(puddleGeo, pdMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pd.x, 0.050, pd.z);
    mesh.scale.set(pd.sx, pd.sz, 1);
    mesh.renderOrder = 3;
    group.add(mesh);
    puddleMats.push(pdMat);
    disposables.mats.push(pdMat);
  }
  disposables.geos.push(puddleGeo);

  // 7. Sun-warmed golden horizon mist wisps hugging the curb
  const mistGeo = new THREE.PlaneGeometry(15, 6.0);
  const mistMats: THREE.ShaderMaterial[] = [];
  const mistMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const mMat = new THREE.ShaderMaterial({
      vertexShader: POOL_VERT,
      fragmentShader: MIST_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: i * 1.9 },
        uOpacity: { value: 0.06 },
      },
      transparent: true,
      depthWrite: false,
    });
    mMat.userData.ps1Skip = true;
    const mMesh = new THREE.Mesh(mistGeo, mMat);
    mMesh.rotation.x = -Math.PI / 2;
    mMesh.position.set(-14 + i * 9.5, 0.36 + (i % 2) * 0.18, 4.2 + (i % 2 === 0 ? -1.4 : 1.6));
    mMesh.renderOrder = 4;
    group.add(mMesh);
    mistMats.push(mMat);
    mistMeshes.push(mMesh);
    disposables.mats.push(mMat);
  }
  disposables.geos.push(mistGeo);

  // 8. Lush sunlit golden dust & pollen motes floating through the sunbeams
  const moteCount = 150;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  const moteScale = new Float32Array(moteCount);

  for (let i = 0; i < moteCount; i++) {
    const h1 = Math.abs(Math.sin(i * 12.9898 + 1.7) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 78.233 + 3.1) * 24634.6345) % 1;
    const h3 = Math.abs(Math.sin(i * 39.425 + 5.4) * 19532.1234) % 1;
    motePos[i * 3] = (h1 - 0.5) * 40;
    motePos[i * 3 + 1] = 0.45 + h2 * 4.2;
    motePos[i * 3 + 2] = -9 + h3 * 26;
    motePhase[i] = (h1 + h2 + h3) % 1;
    moteScale[i] = 0.45 + h3 * 1.05;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
  moteGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScale, 1));

  const moteMat = new THREE.ShaderMaterial({
    vertexShader: MOTE_VERT,
    fragmentShader: MOTE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.72 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  moteMat.userData.ps1Skip = true;
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.renderOrder = 5;
  group.add(motes);
  disposables.geos.push(moteGeo);
  disposables.mats.push(moteMat);

  // 9. Gently tumbling golden-hour autumn leaves drifting across the street (zero-GC InstancedMesh)
  const leafCount = 36;
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.09);
  leafShape.quadraticCurveTo(0.085, -0.02, 0.055, 0.075);
  leafShape.lineTo(0, 0.11);
  leafShape.lineTo(-0.055, 0.075);
  leafShape.quadraticCurveTo(-0.085, -0.02, 0, -0.09);
  const leafGeo = new THREE.ShapeGeometry(leafShape);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  leafMat.userData.ps1Skip = true;
  const leavesMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leavesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  leavesMesh.frustumCulled = false;
  leavesMesh.renderOrder = 3;

  const leafBaseX = new Float32Array(leafCount);
  const leafBaseZ = new Float32Array(leafCount);
  const leafPhase = new Float32Array(leafCount);
  const leafSpeed = new Float32Array(leafCount);
  const leafScale = new Float32Array(leafCount);
  const leafColor = new THREE.Color();
  const leafPalette = [0xc96426, 0xe09a32, 0xa84724, 0xd97d2b];
  for (let i = 0; i < leafCount; i++) {
    const h1 = Math.abs(Math.sin(i * 19.31 + 0.7) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 63.77 + 2.3) * 24634.6345) % 1;
    const h3 = Math.abs(Math.sin(i * 41.19 + 4.1) * 19532.1234) % 1;
    leafBaseX[i] = (h1 - 0.5) * 40;
    leafBaseZ[i] = -6 + h2 * 19;
    leafPhase[i] = (h1 + h3) * Math.PI * 2;
    leafSpeed[i] = 0.24 + h3 * 0.26;
    leafScale[i] = 0.75 + h1 * 0.7;
    leafColor.setHex(leafPalette[i % leafPalette.length]);
    leavesMesh.setColorAt(i, leafColor);
  }
  if (leavesMesh.instanceColor) leavesMesh.instanceColor.needsUpdate = true;
  group.add(leavesMesh);
  disposables.geos.push(leafGeo);
  disposables.mats.push(leafMat);

  const _leafMat4 = new THREE.Matrix4();
  const _leafPos = new THREE.Vector3();
  const _leafEuler = new THREE.Euler();
  const _leafQuat = new THREE.Quaternion();
  const _leafScale = new THREE.Vector3();

  // 10. Distant soaring golden-hour bird silhouettes wheeling high above the paneláky
  const birdCount = 7;
  const birdMat = new THREE.MeshBasicMaterial({
    color: 0x3a2e34,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  birdMat.userData.ps1Skip = true;
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0.16, 0.48, 0.04, -0.06, 0, 0, -0.14], 3)
  );
  wingGeo.computeVertexNormals();
  const birdsGroup = new THREE.Group();
  birdsGroup.name = 'SkyBirds';
  const birdHandles: Array<{
    root: THREE.Group;
    left: THREE.Mesh;
    right: THREE.Mesh;
    angle: number;
    radiusX: number;
    radiusZ: number;
    height: number;
    speed: number;
    phase: number;
  }> = [];
  for (let i = 0; i < birdCount; i++) {
    const bRoot = new THREE.Group();
    const wR = new THREE.Mesh(wingGeo, birdMat);
    const wL = new THREE.Mesh(wingGeo, birdMat);
    wL.scale.x = -1;
    bRoot.add(wL, wR);
    birdsGroup.add(bRoot);
    birdHandles.push({
      root: bRoot,
      left: wL,
      right: wR,
      angle: i * 0.92,
      radiusX: 18 + (i % 3) * 5.5,
      radiusZ: 14 + ((i + 1) % 3) * 4.5,
      height: 15.5 + (i % 4) * 1.4,
      speed: 0.12 + (i % 3) * 0.025,
      phase: i * 1.37,
    });
  }
  group.add(birdsGroup);
  disposables.geos.push(wingGeo);
  disposables.mats.push(birdMat);

  let activeGodRays = 0.036;
  let activeLampStrength = 0.55;
  let activePuddleOpacity = 0.44;
  let activeDustOpacity = 0.68;

  return {
    group,
    applyPreset(preset: EnvironmentPreset, sunDir: THREE.Vector3) {
      skyMat.uniforms.uGroundHaze.value.set(preset.skyGroundHaze);
      skyMat.uniforms.uHorizon.value.set(preset.skyHorizon);
      skyMat.uniforms.uMid.value.set(preset.skyMid);
      skyMat.uniforms.uUpper.value.set(preset.skyUpper);
      skyMat.uniforms.uZenith.value.set(preset.skyZenith);
      skyMat.uniforms.uCloudLit.value.set(preset.skyCloudLit);
      skyMat.uniforms.uCloudShadow.value.set(preset.skyCloudShadow);
      skyMat.uniforms.uSunHalo.value.set(preset.skySunHalo);
      skyMat.uniforms.uSunDir.value.copy(sunDir).normalize();
      skyMat.uniforms.uStars.value = preset.skyStars;

      shaftQuat.setFromUnitVectors(shaftUp, skyMat.uniforms.uSunDir.value);
      for (let i = 0; i < shaftMeshes.length; i++) {
        shaftMeshes[i].quaternion.copy(shaftQuat);
      }

      activeGodRays = preset.godRaysOpacity;
      activeLampStrength = preset.lampStrength;
      activePuddleOpacity = preset.puddleOpacity;
      activeDustOpacity = preset.dustOpacity;
    },
    update(elapsed: number, indoorActive: boolean) {
      skyMat.uniforms.uTime.value = elapsed;
      moteMat.uniforms.uTime.value = elapsed;
      const extVis = !indoorActive;

      skyMesh.visible = extVis;
      motes.visible = extVis && activeDustOpacity > 0.02;
      leavesMesh.visible = extVis;
      birdsGroup.visible = extVis;

      for (let i = 0; i < shaftMats.length; i++) {
        shaftMats[i].uniforms.uTime.value = elapsed;
        shaftMats[i].uniforms.uOpacity.value = extVis ? activeGodRays : 0.0;
        shaftMeshes[i].visible = extVis && activeGodRays > 0.002;
      }
      for (let i = 0; i < coneMats.length; i++) {
        coneMats[i].uniforms.uTime.value = elapsed;
        const base = i === coneMats.length - 1 ? 0.12 : 0.10;
        coneMats[i].uniforms.uOpacity.value = extVis ? base * activeLampStrength : 0.0;
      }
      for (let i = 0; i < poolMats.length; i++) {
        const base = i < LAMP_PLACEMENTS.length ? 0.12 : 0.14;
        poolMats[i].uniforms.uOpacity.value = extVis ? base * activeLampStrength : 0.0;
      }
      for (let i = 0; i < puddleMats.length; i++) {
        puddleMats[i].uniforms.uTime.value = elapsed;
        puddleMats[i].uniforms.uOpacity.value = extVis ? activePuddleOpacity * 0.85 : 0.0;
      }
      for (let i = 0; i < mistMats.length; i++) {
        mistMats[i].uniforms.uTime.value = elapsed;
        mistMats[i].uniforms.uOpacity.value = extVis ? 0.042 : 0.0;
        mistMeshes[i].visible = extVis;
        mistMeshes[i].position.x = -14 + i * 9.5 + Math.sin(elapsed * 0.12 + i * 1.7) * 2.4;
      }
      moteMat.uniforms.uOpacity.value = extVis ? activeDustOpacity : 0.0;

      if (extVis) {
        for (let i = 0; i < leafCount; i++) {
          const ph = leafPhase[i];
          const sp = leafSpeed[i];
          const tFall = (elapsed * sp + ph) % 4.8;
          const ly = 4.6 - tFall;
          const drift = elapsed * (0.45 + sp * 0.6) + ph;
          const lx = (((leafBaseX[i] - drift) + 22) % 44 + 44) % 44 - 22;
          const lz = leafBaseZ[i] + Math.sin(elapsed * 0.9 + ph) * 0.75;
          _leafPos.set(lx, Math.max(0.09, ly), lz);
          _leafEuler.set(
            elapsed * 1.9 + ph,
            elapsed * 1.15 + ph * 0.7,
            Math.sin(elapsed * 2.6 + ph) * 0.8
          );
          _leafQuat.setFromEuler(_leafEuler);
          const sc = leafScale[i];
          _leafScale.set(sc, sc, sc);
          _leafMat4.compose(_leafPos, _leafQuat, _leafScale);
          leavesMesh.setMatrixAt(i, _leafMat4);
        }
        leavesMesh.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < birdHandles.length; i++) {
          const b = birdHandles[i];
          const a = b.angle + elapsed * b.speed;
          const bx = Math.cos(a) * b.radiusX;
          const bz = Math.sin(a) * b.radiusZ - 6;
          const by = b.height + Math.sin(elapsed * 0.65 + b.phase) * 0.55;
          b.root.position.set(bx, by, bz);
          b.root.rotation.y = Math.atan2(-Math.sin(a) * b.radiusX, Math.cos(a) * b.radiusZ);
          const flap = Math.sin(elapsed * 5.2 + b.phase) * 0.42 + 0.12;
          b.left.rotation.z = flap;
          b.right.rotation.z = -flap;
        }
      }
    },
    dispose() {
      disposables.geos.forEach((g) => g.dispose());
      disposables.mats.forEach((m) => m.dispose());
    },
  };
}
