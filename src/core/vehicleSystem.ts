/**
 * Core realistic vehicle driving physics, remote control key-fob logic,
 * city driving loop, race circuit checkpoints, drift challenge & skills scoring.
 * Pure TypeScript (zero Three.js/DOM imports) so everything is testable in Node.
 */

import { COURSE, DISTRICT_PANELAKS, DISTRICT_STREETS, WORLD_PROP_BOXES } from './locomotion';
import type { LivingWorldState } from './livingWorld';
import { resolveOrientedBoxVsAabb, resolveOrientedBoxImpulse } from './physics';

export type VehicleId = 'skoda_rs' | 'favorit_gt' | 'lada_drift' | 'tatra_815';
export type VehicleBodyStyle = 'skoda_105' | 'favorit' | 'vb_120' | 'tatra_815';
export type DrivetrainType = 'RWD' | 'FWD' | 'AWD';
export type DriveMode = 'city' | 'race' | 'drift';
export type HeadlightLevel = 0 | 1 | 2; // 0 = off, 1 = low, 2 = high
export type SkillRank = 'Začátečník' | 'Řidič' | 'Pilot' | 'Legenda';

export interface VehicleSpec {
  id: VehicleId;
  bodyStyle: VehicleBodyStyle;
  name: string;
  shortName: string;
  plate: string;
  drivetrain: DrivetrainType;
  bodyColor: number;
  stripeColor: number;
  rimColor: number;
  isWagon: boolean;
  hasSpoiler: boolean;
  hasRoofScoop: boolean;
  length: number;
  width: number;
  wheelbase: number;
  wheelRadius: number;
  mass: number; // kg
  enginePowerKw: number;
  maxTorqueNm: number;
  maxSpeedKmh: number;
  maxSteerDeg: number;
  gripFront: number; // cornering stiffness factor
  gripRear: number;
  dragCoeff: number;
  brakeForceN: number;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number; // radians, 0 = +X, PI/2 = -Z (using standard sin/cos: vx = cos(yaw), vz = -sin(yaw)? WAIT: keep Three.js right-handed rotation.y: forward = (cos(yaw), -sin(yaw)))
  desc: string;
}

/**
 * Coordinate convention (exact match to Three.js rotation.y where local nose is +X):
 * - Local +X rotated around Y by `yaw` gives world forward vector: (cos(yaw), -sin(yaw)).
 * - Local +Z rotated around Y by `yaw` gives world right vector:   (sin(yaw),  cos(yaw)).
 * - Turning LEFT (counter-clockwise from above) increases `yaw`.
 */
export const VEHICLE_SPECS: readonly VehicleSpec[] = [
  {
    // Stable internal id retained for previously saved garage selections.
    id: 'skoda_rs',
    bodyStyle: 'skoda_105',
    name: 'Škoda 105 L',
    shortName: '105 L',
    plate: '1A2 1050',
    drivetrain: 'RWD',
    bodyColor: 0xc9c5b8,
    stripeColor: 0x9a9385,
    rimColor: 0xc2c0b9,
    isWagon: false,
    hasSpoiler: false,
    hasRoofScoop: false,
    length: 4.20,
    width: 1.61,
    wheelbase: 2.40,
    wheelRadius: 0.29,
    mass: 885,
    enginePowerKw: 33,
    maxTorqueNm: 92,
    maxSpeedKmh: 130,
    maxSteerDeg: 34,
    gripFront: 0.94,
    gripRear: 0.91,
    dragCoeff: 0.43,
    brakeForceN: 9800,
    spawnX: -8.5,
    spawnZ: 5.8,
    spawnYaw: 0,
    desc: 'Civilní zadomotorová Škoda 105 L z osmdesátých let. Úzká kola, kulatá světla a chromované nárazníky.',
  },
  {
    id: 'favorit_gt',
    bodyStyle: 'favorit',
    name: 'Škoda Favorit 136 L',
    shortName: 'Favorit',
    plate: '2S4 8810',
    drivetrain: 'FWD',
    bodyColor: 0x2c5c8a,
    stripeColor: 0xf2a22a,
    rimColor: 0xd8dee6,
    isWagon: false,
    hasSpoiler: false,
    hasRoofScoop: false,
    length: 3.815,
    width: 1.62,
    wheelbase: 2.45,
    wheelRadius: 0.29,
    mass: 900,
    enginePowerKw: 50,
    maxTorqueNm: 105,
    maxSpeedKmh: 145,
    maxSteerDeg: 36,
    gripFront: 1.08,
    gripRear: 1.03,
    dragCoeff: 0.36,
    brakeForceN: 10400,
    spawnX: -24.5,
    spawnZ: 3.0,
    spawnYaw: 0,
    desc: 'Pětidveřový československý hatchback s hranatou karoserií, černými nárazníky a předním pohonem.',
  },
  {
    id: 'lada_drift',
    bodyStyle: 'vb_120',
    name: 'Škoda 120 L · VB',
    shortName: 'VB 120',
    plate: 'VB 12-34',
    drivetrain: 'RWD',
    bodyColor: 0xe7e0cf,
    stripeColor: 0xd5b52f,
    rimColor: 0xc8c6bc,
    isWagon: false,
    hasSpoiler: false,
    hasRoofScoop: false,
    length: 4.20,
    width: 1.61,
    wheelbase: 2.40,
    wheelRadius: 0.29,
    mass: 930,
    enginePowerKw: 34,
    maxTorqueNm: 96,
    maxSpeedKmh: 125,
    maxSteerDeg: 33,
    gripFront: 0.92,
    gripRear: 0.90,
    dragCoeff: 0.44,
    brakeForceN: 9900,
    spawnX: 28.0,
    spawnZ: 3.0,
    spawnYaw: Math.PI,
    desc: 'Dobový služební vůz Veřejné bezpečnosti: světlá karoserie, žluté služební pole a modrý střešní maják.',
  },
  {
    id: 'tatra_815',
    bodyStyle: 'tatra_815',
    name: 'Tatra 815 S1',
    shortName: 'Tatra 815',
    plate: 'TAT 815',
    drivetrain: 'AWD',
    bodyColor: 0xb66e35,
    stripeColor: 0x8c969d,
    rimColor: 0x777e84,
    isWagon: false,
    hasSpoiler: false,
    hasRoofScoop: false,
    length: 8.1,
    width: 2.5,
    wheelbase: 4.6,
    wheelRadius: 0.46,
    mass: 10800,
    enginePowerKw: 230,
    maxTorqueNm: 1050,
    maxSpeedKmh: 88,
    maxSteerDeg: 26,
    gripFront: 0.96,
    gripRear: 0.92,
    dragCoeff: 0.86,
    brakeForceN: 42000,
    spawnX: 43.5,
    spawnZ: 4.4,
    spawnYaw: Math.PI,
    desc: 'Třínápravová Tatra 815 S1 s vysokou kabinou, rezervou za kabinou a ocelovou sklápěcí korbou.',
  },
];

// Spawn older cars on distinct clear stretches; heavy truck uses the east boulevard.
export function getVehicleSpawnPose(spec: VehicleSpec): { x: number; z: number; yaw: number } {
  if (spec.id === 'favorit_gt') return { x: -24.5, z: 3.0, yaw: 0 };
  if (spec.id === 'tatra_815') return { x: 43.5, z: 4.4, yaw: Math.PI };
  return { x: spec.spawnX, z: spec.spawnZ, yaw: spec.spawnYaw };
}

export const CITY_DRIVE_BOUNDS = {
  minX: -54,
  maxX: 54,
  minZ: -42,
  maxZ: 42,
} as const;

export const CITY_RING_ROAD = {
  southZ: 4.4, // main avenue center
  northZ: -29.5, // outer north residential street
  westX: -34.0, // west residential street
  eastX: 34.0, // east residential street
  laneWidth: DISTRICT_STREETS.width,
} as const;

export interface RaceCheckpoint {
  index: number;
  x: number;
  z: number;
  yaw: number; // gate normal direction (forward direction of travel)
  radius: number;
  label: string;
}

/** 10-gate city ring circuit running counter-clockwise around the expanded sídliště. */
export const CITY_RACE_CHECKPOINTS: readonly RaceCheckpoint[] = [
  { index: 0, x: 2.0, z: 4.4, yaw: 0, radius: 4.8, label: 'Start / Cíl' },
  { index: 1, x: 22.0, z: 4.4, yaw: 0, radius: 4.8, label: 'Východní rovinka' },
  { index: 2, x: 34.0, z: -2.0, yaw: Math.PI * 0.5, radius: 5.4, label: 'Zatáčka u dodávky' },
  { index: 3, x: 34.0, z: -15.5, yaw: Math.PI * 0.5, radius: 5.4, label: 'Severovýchodní oblouk' },
  { index: 4, x: 21.0, z: -29.5, yaw: Math.PI, radius: 5.2, label: 'Za Panelákem B' },
  { index: 5, x: 2.0, z: -29.5, yaw: Math.PI, radius: 5.2, label: 'Za garážemi' },
  { index: 6, x: -20.0, z: -29.5, yaw: Math.PI, radius: 5.2, label: 'Severozápadní šikana' },
  { index: 7, x: -34.0, z: -13.0, yaw: -Math.PI * 0.5, radius: 5.4, label: 'Západní bulvár' },
  { index: 8, x: -34.0, z: 0.5, yaw: -Math.PI * 0.5, radius: 5.4, label: 'Nájezd k parku' },
  { index: 9, x: -19.0, z: 4.4, yaw: 0, radius: 5.0, label: 'Cílová rovinka' },
];

export const GEAR_RATIOS: readonly number[] = [-3.2, 0, 3.35, 2.08, 1.42, 1.06, 0.84]; // index 0 = R, 1 = N, 2..6 = 1..5
export const FINAL_DRIVE = 3.85;

export interface VehicleState {
  id: VehicleId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number; // world m/s
  vz: number; // world m/s
  speedMs: number; // signed forward speed m/s
  speedKmh: number;
  lateralSpeedMs: number;
  angularVel: number; // rad/s
  steerAngle: number; // radians (front wheels)
  wheelSpin: number; // radians
  rpm: number; // 850..7200
  gear: number; // -1 = R, 0 = N, 1..5
  throttle: number; // 0..1
  brake: number; // 0..1
  handbrake: boolean;
  boosting: boolean;
  boostCharge: number; // 0..100
  engineOn: boolean;
  locked: boolean;
  headlights: HeadlightLevel;
  hazards: boolean;
  hornActive: boolean;
  driftAssist: boolean; // true = easier drift/low TC
  absEnabled: boolean;
  tcEnabled: boolean;
  condition: number; // 0..100
  slipAngle: number; // radians
  isDrifting: boolean;
  surface: 'asphalt' | 'sidewalk' | 'grass';
  pitch: number; // suspension squat/dive rad
  pitchVel: number;
  roll: number; // body lean rad
  rollVel: number;
  remoteSignalFlash: number; // seconds remaining
  summonTarget: { x: number; z: number } | null;
  damageFlash: number;
  lastImpactSpeed: number;
}

export interface DrivingSkillsState {
  driftComboScore: number;
  driftComboMult: number;
  driftComboTimer: number;
  driftComboMeters: number;
  driftBestCombo: number;
  totalDriftScore: number;
  totalDistanceM: number;
  topSpeedKmh: number;
  nearMissCount: number;
  cleanCornerCount: number;
  skillXp: number;
  nearMissCooldown: number;
  recentBadge: { label: string; points: number; timer: number } | null;
  // Race / Drift Challenge tracking
  mode: DriveMode;
  raceActive: boolean;
  raceCountdown: number; // >0 = 3..2..1 countdown
  raceElapsed: number;
  raceLap: number; // 1..raceTotalLaps
  raceTotalLaps: number;
  raceCheckpointIdx: number;
  raceCurrentLapStart: number;
  raceLastLapMs: number | null;
  raceBestLapMs: number | null;
  raceFinished: boolean;
  raceMedal: 'gold' | 'silver' | 'bronze' | 'none';
  driftChallengeTimeLeft: number;
  driftChallengeScore: number;
  driftChallengeBest: number;
  driftChallengeFinished: boolean;
}

export interface VehicleSystemState {
  vehicles: Record<VehicleId, VehicleState>;
  selectedId: VehicleId; // paired to remote key fob
  activeId: VehicleId | null; // player currently driving OR RC controlling
  controlMode: 'foot' | 'driving' | 'remote_rc';
  remoteOpen: boolean;
  skills: DrivingSkillsState;
  flashTimer: number; // shared blinker clock
}

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1 (also reverse when stopped)
  steer: number; // -1 (right) .. +1 (left)
  handbrake: boolean;
  boost: boolean;
}

export interface VehicleEvent {
  tag:
    | 'CarDoorOpen'
    | 'CarDoorClose'
    | 'CarLock'
    | 'CarUnlock'
    | 'CarHorn'
    | 'CarGearShift'
    | 'CarCrash'
    | 'CarCheckpoint'
    | 'CarLap'
    | 'CarRaceFinish'
    | 'CarSkillBadge'
    | 'CarSummonArrived'
    | 'CarRepaired'
    | 'CarEngineStart'
    | 'CarEngineStop';
  intensity?: number;
  text?: string;
  x: number;
  y: number;
  z: number;
}

const STATS_STORAGE_KEY = 'mac.vehicle.stats.v1';

interface PersistedVehicleStats {
  bestLapMs: number | null;
  driftChallengeBest: number;
  driftBestCombo: number;
  topSpeedKmh: number;
  skillXp: number;
  totalDistanceM: number;
}

export function loadVehicleStats(): PersistedVehicleStats {
  const empty: PersistedVehicleStats = {
    bestLapMs: null,
    driftChallengeBest: 0,
    driftBestCombo: 0,
    topSpeedKmh: 0,
    skillXp: 0,
    totalDistanceM: 0,
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedVehicleStats>;
    return {
      bestLapMs: typeof parsed.bestLapMs === 'number' ? parsed.bestLapMs : null,
      driftChallengeBest: typeof parsed.driftChallengeBest === 'number' ? parsed.driftChallengeBest : 0,
      driftBestCombo: typeof parsed.driftBestCombo === 'number' ? parsed.driftBestCombo : 0,
      topSpeedKmh: typeof parsed.topSpeedKmh === 'number' ? parsed.topSpeedKmh : 0,
      skillXp: typeof parsed.skillXp === 'number' ? parsed.skillXp : 0,
      totalDistanceM: typeof parsed.totalDistanceM === 'number' ? parsed.totalDistanceM : 0,
    };
  } catch {
    return empty;
  }
}

export function saveVehicleStats(skills: DrivingSkillsState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedVehicleStats = {
      bestLapMs: skills.raceBestLapMs,
      driftChallengeBest: Math.round(skills.driftChallengeBest),
      driftBestCombo: Math.round(skills.driftBestCombo),
      topSpeedKmh: Math.round(skills.topSpeedKmh),
      skillXp: Math.round(skills.skillXp),
      totalDistanceM: Math.round(skills.totalDistanceM),
    };
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function getSkillRank(xp: number): { rank: SkillRank; nextXp: number; progress: number } {
  if (xp < 1200) return { rank: 'Začátečník', nextXp: 1200, progress: xp / 1200 };
  if (xp < 4000) return { rank: 'Řidič', nextXp: 4000, progress: (xp - 1200) / 2800 };
  if (xp < 9500) return { rank: 'Pilot', nextXp: 9500, progress: (xp - 4000) / 5500 };
  return { rank: 'Legenda', nextXp: 9500, progress: 1 };
}

export function getVehicleSpec(id: VehicleId): VehicleSpec {
  return VEHICLE_SPECS.find((s) => s.id === id) ?? VEHICLE_SPECS[0];
}

export function getVehicleForward(yaw: number): { fx: number; fz: number; rx: number; rz: number } {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  return {
    fx: cosY,
    fz: -sinY,
    rx: sinY,
    rz: cosY,
  };
}

export function createVehicleState(spec: VehicleSpec): VehicleState {
  const pose = getVehicleSpawnPose(spec);
  return {
    id: spec.id,
    x: pose.x,
    y: 0.025,
    z: pose.z,
    yaw: pose.yaw,
    vx: 0,
    vz: 0,
    speedMs: 0,
    speedKmh: 0,
    lateralSpeedMs: 0,
    angularVel: 0,
    steerAngle: 0,
    wheelSpin: 0,
    rpm: 900,
    gear: 1,
    throttle: 0,
    brake: 0,
    handbrake: false,
    boosting: false,
    boostCharge: 100,
    engineOn: true,
    locked: false,
    headlights: 1,
    hazards: false,
    hornActive: false,
    driftAssist: spec.id === 'lada_drift',
    absEnabled: true,
    tcEnabled: spec.id === 'favorit_gt',
    condition: 100,
    slipAngle: 0,
    isDrifting: false,
    surface: 'asphalt',
    pitch: 0,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    remoteSignalFlash: 0,
    summonTarget: null,
    damageFlash: 0,
    lastImpactSpeed: 0,
  };
}

export function createVehicleSystem(): VehicleSystemState {
  const saved = loadVehicleStats();
  const vehicles = {} as Record<VehicleId, VehicleState>;
  for (const spec of VEHICLE_SPECS) {
    vehicles[spec.id] = createVehicleState(spec);
  }
  return {
    vehicles,
    selectedId: 'skoda_rs',
    activeId: null,
    controlMode: 'foot',
    remoteOpen: false,
    flashTimer: 0,
    skills: {
      driftComboScore: 0,
      driftComboMult: 1,
      driftComboTimer: 0,
      driftComboMeters: 0,
      driftBestCombo: saved.driftBestCombo,
      totalDriftScore: 0,
      totalDistanceM: saved.totalDistanceM,
      topSpeedKmh: saved.topSpeedKmh,
      nearMissCount: 0,
      cleanCornerCount: 0,
      skillXp: saved.skillXp,
      nearMissCooldown: 0,
      recentBadge: null,
      mode: 'city',
      raceActive: false,
      raceCountdown: 0,
      raceElapsed: 0,
      raceLap: 1,
      raceTotalLaps: 2,
      raceCheckpointIdx: 0,
      raceCurrentLapStart: 0,
      raceLastLapMs: null,
      raceBestLapMs: saved.bestLapMs,
      raceFinished: false,
      raceMedal: 'none',
      driftChallengeTimeLeft: 60,
      driftChallengeScore: 0,
      driftChallengeBest: saved.driftChallengeBest,
      driftChallengeFinished: false,
    },
  };
}

/** Determine whether (x,z) sits on asphalt road (main avenue OR ring loop), sidewalk, or grass. */
export function sampleDriveSurface(x: number, z: number): 'asphalt' | 'sidewalk' | 'grass' {
  const half = DISTRICT_STREETS.width * 0.5;
  if (DISTRICT_STREETS.horizontal.some((streetZ) => Math.abs(z - streetZ) <= half)) return 'asphalt';
  if (DISTRICT_STREETS.vertical.some((streetX) => Math.abs(x - streetX) <= half)) return 'asphalt';
  if (
    DISTRICT_STREETS.horizontal.some((streetZ) => Math.abs(z - streetZ) <= half + DISTRICT_STREETS.sidewalkWidth + 0.1) ||
    DISTRICT_STREETS.vertical.some((streetX) => Math.abs(x - streetX) <= half + DISTRICT_STREETS.sidewalkWidth + 0.1)
  ) return 'sidewalk';
  const mainRoadHalf = COURSE.road.width * 0.5 + 0.6;
  if (Math.abs(z - COURSE.road.centerZ) <= mainRoadHalf && Math.abs(x) <= 72) {
    return 'asphalt';
  }
  const r = CITY_RING_ROAD;
  const hw = r.laneWidth * 0.5 + 0.4;
  // North ring road
  if (Math.abs(z - r.northZ) <= hw && x >= r.westX - hw && x <= r.eastX + hw) {
    return 'asphalt';
  }
  // West & east connectors
  if (
    (Math.abs(x - r.westX) <= hw || Math.abs(x - r.eastX) <= hw) &&
    z >= r.northZ - hw &&
    z <= COURSE.road.centerZ + hw
  ) {
    return 'asphalt';
  }
  if (
    (z >= COURSE.sidewalkNorth.zMin && z <= COURSE.sidewalkNorth.zMax) ||
    (z >= COURSE.sidewalkSouth.zMin && z <= COURSE.sidewalkSouth.zMax)
  ) {
    return 'sidewalk';
  }
  return 'grass';
}

export function findNearestDrivableVehicle(
  sys: VehicleSystemState,
  px: number,
  pz: number,
  maxDist = 4.2
): { vehicle: VehicleState; spec: VehicleSpec; dist: number } | null {
  let best: { vehicle: VehicleState; spec: VehicleSpec; dist: number } | null = null;
  for (const spec of VEHICLE_SPECS) {
    const v = sys.vehicles[spec.id];
    const dist = Math.hypot(v.x - px, v.z - pz);
    if (dist <= maxDist && (!best || dist < best.dist)) {
      best = { vehicle: v, spec, dist };
    }
  }
  return best;
}

/** Find a safe exit door point beside the driver's side, avoiding walls & props. */
export function computeVehicleExitSpot(v: VehicleState): { x: number; z: number } {
  const { rx, rz, fx, fz } = getVehicleForward(v.yaw);
  const candidates = [
    { x: v.x - rx * 1.65, z: v.z - rz * 1.65 }, // left door (driver)
    { x: v.x + rx * 1.65, z: v.z + rz * 1.65 }, // right door
    { x: v.x - fx * 2.8, z: v.z - fz * 2.8 }, // behind bumper
    { x: v.x + fx * 2.8, z: v.z + fz * 2.8 }, // in front
  ];
  for (const c of candidates) {
    let blocked = false;
    for (const b of COURSE.buildings) {
      if (c.x > b.xMin - 0.5 && c.x < b.xMax + 0.5 && c.z > b.zMin - 0.5 && c.z < b.zMax + 0.5) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      return {
        x: Math.max(CITY_DRIVE_BOUNDS.minX + 1, Math.min(CITY_DRIVE_BOUNDS.maxX - 1, c.x)),
        z: Math.max(CITY_DRIVE_BOUNDS.minZ + 1, Math.min(CITY_DRIVE_BOUNDS.maxZ - 1, c.z)),
      };
    }
  }
  return { x: v.x - rx * 1.6, z: v.z - rz * 1.6 };
}

/** Put a car upright & cleanly back onto the nearest asphalt road lane. */
export function resetVehicleToRoad(v: VehicleState): void {
  const distMain = Math.abs(v.z - COURSE.road.centerZ);
  const distNorth = Math.abs(v.z - CITY_RING_ROAD.northZ);
  if (distNorth < distMain) {
    v.z = CITY_RING_ROAD.northZ;
    v.x = Math.max(CITY_RING_ROAD.westX + 3, Math.min(CITY_RING_ROAD.eastX - 3, v.x));
    v.yaw = Math.PI;
  } else {
    v.z = COURSE.road.centerZ;
    v.x = Math.max(CITY_RING_ROAD.westX + 3, Math.min(CITY_RING_ROAD.eastX - 3, v.x));
    v.yaw = 0;
  }
  v.vx = 0;
  v.vz = 0;
  v.speedMs = 0;
  v.speedKmh = 0;
  v.lateralSpeedMs = 0;
  v.angularVel = 0;
  v.steerAngle = 0;
  v.slipAngle = 0;
  v.isDrifting = false;
  v.summonTarget = null;
}

/** Start a city race or drift challenge cleanly from the Start/Finish grid! */
export function startDriveChallenge(sys: VehicleSystemState, mode: DriveMode): VehicleEvent[] {
  const v = sys.vehicles[sys.activeId ?? sys.selectedId];
  sys.skills.mode = mode;
  sys.skills.recentBadge = null;
  sys.skills.driftComboScore = 0;
  sys.skills.driftComboMult = 1;
  sys.skills.driftComboTimer = 0;
  sys.skills.driftComboMeters = 0;

  if (mode === 'city') {
    sys.skills.raceActive = false;
    sys.skills.raceFinished = false;
    sys.skills.raceCountdown = 0;
    sys.skills.driftChallengeFinished = false;
    return [{ tag: 'CarCheckpoint', text: 'Volná jízda městem aktivní', x: v.x, y: v.y + 1, z: v.z }];
  }

  // Place selected car on start grid facing east along main avenue
  v.x = -2.5;
  v.z = COURSE.road.centerZ;
  v.yaw = 0;
  v.vx = 0;
  v.vz = 0;
  v.speedMs = 0;
  v.speedKmh = 0;
  v.angularVel = 0;
  v.steerAngle = 0;
  v.engineOn = true;
  v.locked = false;
  v.boostCharge = 100;
  v.condition = 100;
  v.summonTarget = null;
  sys.activeId = v.id;
  sys.controlMode = 'driving';
  sys.remoteOpen = false;

  if (mode === 'race') {
    sys.skills.raceActive = true;
    sys.skills.raceFinished = false;
    sys.skills.raceCountdown = 3.0;
    sys.skills.raceElapsed = 0;
    sys.skills.raceLap = 1;
    sys.skills.raceTotalLaps = 2;
    sys.skills.raceCheckpointIdx = 1; // pass gate 1 first after start line
    sys.skills.raceCurrentLapStart = 0;
    sys.skills.raceLastLapMs = null;
    sys.skills.raceMedal = 'none';
    sys.skills.driftChallengeFinished = false;
    return [{ tag: 'CarEngineStart', text: 'Okruhový závod: 2 kola městem!', x: v.x, y: v.y + 1, z: v.z }];
  }

  // Drift challenge mode
  sys.skills.raceActive = false;
  sys.skills.raceFinished = false;
  sys.skills.raceCountdown = 2.0;
  sys.skills.driftChallengeTimeLeft = 60.0;
  sys.skills.driftChallengeScore = 0;
  sys.skills.driftChallengeFinished = false;
  v.driftAssist = true;
  return [{ tag: 'CarEngineStart', text: 'Drift výzva: 60 s na maximum bodů!', x: v.x, y: v.y + 1, z: v.z }];
}

function awardSkill(sys: VehicleSystemState, label: string, points: number): VehicleEvent {
  sys.skills.skillXp += points;
  sys.skills.recentBadge = { label, points, timer: 2.2 };
  const v = sys.vehicles[sys.activeId ?? sys.selectedId];
  return { tag: 'CarSkillBadge', text: `${label} +${points} XP`, x: v.x, y: v.y + 1.4, z: v.z };
}

function resolveCarAabbPush(
  v: VehicleState,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  halfLen: number,
  halfWidth: number
): { collided: boolean; impactSpeed: number } {
  const body = {
    x: v.x,
    z: v.z,
    vx: v.vx,
    vz: v.vz,
    mass: 1000,
    halfLen,
    halfWidth,
    yaw: v.yaw,
  };
  const hit = resolveOrientedBoxVsAabb(body, {
    xMin: minX,
    xMax: maxX,
    zMin: minZ,
    zMax: maxZ,
  });
  if (!hit) return { collided: false, impactSpeed: 0 };

  // Resolve once, then copy the corrected pose and normal velocity back to the car.
  v.x = body.x;
  v.z = body.z;
  v.vx = body.vx;
  v.vz = body.vz;
  return { collided: true, impactSpeed: hit.impactSpeed };
}

/**
 * Step all drivable vehicles, autonomous summon driving, physics, collisions,
 * drift/skill scoring, and race checkpoints.
 */
export function stepVehicleSystem(
  sys: VehicleSystemState,
  input: VehicleInput,
  dt: number,
  livingWorld?: LivingWorldState
): VehicleEvent[] {
  const events: VehicleEvent[] = [];
  if (dt <= 0) return events;

  sys.flashTimer = (sys.flashTimer + dt) % 1.0;

  // Countdown tick
  if (sys.skills.raceCountdown > 0) {
    sys.skills.raceCountdown = Math.max(0, sys.skills.raceCountdown - dt);
  }
  if (sys.skills.nearMissCooldown > 0) {
    sys.skills.nearMissCooldown = Math.max(0, sys.skills.nearMissCooldown - dt);
  }
  if (sys.skills.recentBadge) {
    sys.skills.recentBadge.timer -= dt;
    if (sys.skills.recentBadge.timer <= 0) sys.skills.recentBadge = null;
  }

  const inputLocked =
    sys.skills.raceCountdown > 0 && (sys.skills.mode === 'race' || sys.skills.mode === 'drift');

  for (const spec of VEHICLE_SPECS) {
    const v = sys.vehicles[spec.id];
    if (v.remoteSignalFlash > 0) v.remoteSignalFlash = Math.max(0, v.remoteSignalFlash - dt);
    if (v.damageFlash > 0) v.damageFlash = Math.max(0, v.damageFlash - dt);

    const isControlled =
      sys.activeId === v.id && (sys.controlMode === 'driving' || sys.controlMode === 'remote_rc');

    let thr = 0;
    let brk = 0;
    let steerCmd = 0;
    let hb = false;
    let boostCmd = false;

    if (isControlled && !inputLocked) {
      thr = Math.max(0, Math.min(1, input.throttle));
      brk = Math.max(0, Math.min(1, input.brake));
      steerCmd = Math.max(-1, Math.min(1, input.steer));
      hb = input.handbrake;
      boostCmd = input.boost;
      v.summonTarget = null;
    } else if (v.summonTarget) {
      // Autonomous remote summon driver!
      const dx = v.summonTarget.x - v.x;
      const dz = v.summonTarget.z - v.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2) {
        v.summonTarget = null;
        v.hazards = false;
        hb = true;
        events.push({
          tag: 'CarSummonArrived',
          text: `${spec.name} přistaven!`,
          x: v.x,
          y: v.y + 1,
          z: v.z,
        });
      } else {
        v.engineOn = true;
        v.hazards = true;
        const targetYaw = Math.atan2(-dz, dx);
        let diff = targetYaw - v.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steerCmd = Math.max(-1, Math.min(1, diff * 1.9));
        if (Math.abs(diff) > 1.0 && dist < 8) {
          thr = 0.25;
        } else {
          thr = dist > 9 ? 0.52 : 0.34;
        }
        if (v.speedKmh > 30) {
          thr = 0;
          brk = 0.35;
        }
      }
    } else {
      // Parked / coasting smoothly to stop
      hb = Math.hypot(v.vx, v.vz) < 1.2;
      if (!hb) brk = 0.4;
    }

    if (!v.engineOn) {
      thr = 0;
      boostCmd = false;
    }

    v.throttle = thr;
    v.brake = brk;
    v.handbrake = hb;

    // Surface friction
    v.surface = sampleDriveSurface(v.x, v.z);
    const surfaceGrip = v.surface === 'asphalt' ? 1.0 : v.surface === 'sidewalk' ? 0.84 : 0.62;
    const surfaceRollDrag = v.surface === 'asphalt' ? 0.015 : v.surface === 'sidewalk' ? 0.024 : 0.055;

    const { fx, fz, rx, rz } = getVehicleForward(v.yaw);
    let vLong = v.vx * fx + v.vz * fz; // signed forward speed
    let vLat = v.vx * rx + v.vz * rz; // signed sideways speed (positive = sliding right)

    // Speed-sensitive steering angle with smooth actuator
    const maxSteerRad = (spec.maxSteerDeg * Math.PI) / 180;
    const highSpeedScale = 1 / (1 + Math.abs(vLong) * 0.048);
    const targetSteer = steerCmd * maxSteerRad * Math.max(0.32, highSpeedScale);
    v.steerAngle += (targetSteer - v.steerAngle) * (1 - Math.exp(-11 * dt));

    // Boost / Turbo nitro
    v.boosting = boostCmd && v.boostCharge > 2 && thr > 0.1 && v.engineOn;
    if (v.boosting) {
      v.boostCharge = Math.max(0, v.boostCharge - 30 * dt);
    } else if (v.isDrifting) {
      v.boostCharge = Math.min(100, v.boostCharge + 18 * dt);
    } else {
      v.boostCharge = Math.min(100, v.boostCharge + 4.5 * dt);
    }

    // Automatic 5-speed gearbox with reverse
    const prevGear = v.gear;
    const maxSpeedMs = (spec.maxSpeedKmh * (v.boosting ? 1.18 : 1.0)) / 3.6;
    const conditionScale = 0.68 + 0.32 * (v.condition / 100);
    if (vLong < -0.5 && brk > 0.1) {
      v.gear = -1;
    } else if (Math.abs(vLong) < 0.25 && brk > 0.15 && thr < 0.05) {
      v.gear = -1;
    } else if (vLong >= -0.3 && !(v.gear === -1 && brk > 0.1 && thr < 0.05)) {
      const absKmh = Math.max(0, vLong * 3.6);
      const gearThresholds = [0, 32, 62, 95, 128];
      let nextG = 1;
      for (let g = 1; g < gearThresholds.length; g++) {
        if (absKmh > gearThresholds[g]) nextG = g + 1;
      }
      // hysteresis
      if (v.gear > 0 && nextG < v.gear && absKmh > gearThresholds[v.gear - 1] - 9) {
        nextG = v.gear;
      }
      v.gear = Math.min(5, nextG);
    }
    if (prevGear !== v.gear && isControlled && Math.abs(vLong) > 1.5 && v.gear > 0 && prevGear > 0) {
      events.push({ tag: 'CarGearShift', x: v.x, y: v.y + 0.8, z: v.z });
    }

    // Engine RPM curve
    const ratioIdx = v.gear === -1 ? 0 : Math.min(6, v.gear + 1);
    const gearRatio = Math.abs(GEAR_RATIOS[ratioIdx] || 1.0);
    const wheelRpm = (Math.abs(vLong) / Math.max(0.2, spec.wheelRadius)) * (60 / (Math.PI * 2));
    const targetRpm = v.engineOn
      ? Math.max(850, Math.min(7200, 880 + wheelRpm * gearRatio * FINAL_DRIVE * 0.42 + thr * 680 + (v.boosting ? 720 : 0)))
      : 0;
    v.rpm += (targetRpm - v.rpm) * (1 - Math.exp(-10 * dt));

    // Longitudinal forces
    let driveForce = 0;
    if (v.gear === -1 && brk > 0.05 && v.engineOn) {
      // Reverse uses the actual reverse gear ratio and final drive. The previous
      // flat torque multiplier produced only a few hundred newtons, so cars
      // barely moved backwards and heavier vehicles could not reverse at all.
      const revLimit = spec.id === 'tatra_815' ? 4.2 : 6.5; // ~15 km/h truck, ~23 km/h cars
      const revFade = vLong < -revLimit ? 0 : 1 - Math.max(0, (-vLong - revLimit + 1.5) / 1.5);
      const reverseWheelForce = spec.maxTorqueNm * Math.abs(GEAR_RATIOS[0]) * FINAL_DRIVE / Math.max(0.2, spec.wheelRadius);
      const reverseForce = Math.min(spec.maxTorqueNm * 44, reverseWheelForce * 0.72);
      driveForce = -brk * reverseForce * conditionScale * surfaceGrip * revFade;
    } else if (thr > 0.01 && v.engineOn) {
      // Realistic torque curve peaking mid-RPM
      const rpmNorm = Math.max(0, Math.min(1, (v.rpm - 850) / 6200));
      const torqueCurve = 0.78 + Math.sin(rpmNorm * Math.PI * 0.92) * 0.44;
      const baseDrive = (spec.enginePowerKw * 1000) / Math.max(10.5, Math.abs(vLong) + 4.5);
      const gearBoost = v.gear === 1 ? 1.32 : v.gear === 2 ? 1.16 : 1.0;
      driveForce =
        Math.min(spec.maxTorqueNm * 44, baseDrive * torqueCurve * gearBoost) *
        thr *
        conditionScale *
        surfaceGrip *
        (v.boosting ? 1.48 : 1.0);
      if (vLong > maxSpeedMs) driveForce *= 0.1;
    }

    // Service brakes (when pressing S while moving forward, or W while reversing)
    let brakeForce = 0;
    const brakingForward = vLong > 0.5 && brk > 0.05;
    const brakingReverse = vLong < -0.5 && thr > 0.05;
    if (brakingForward) {
      brakeForce = -spec.brakeForceN * brk * (v.absEnabled ? 1.0 : 0.88) * surfaceGrip;
      driveForce = 0;
    } else if (brakingReverse) {
      brakeForce = spec.brakeForceN * thr * surfaceGrip;
      driveForce = 0;
    }
    if (hb) {
      const hbDecel = Math.min(Math.abs(vLong) * spec.mass * 12, spec.brakeForceN * 0.78 * surfaceGrip);
      brakeForce += vLong > 0 ? -hbDecel : hbDecel;
    }

    // Aerodynamic drag & rolling resistance
    const aeroDrag = -0.5 * 1.225 * spec.dragCoeff * 2.1 * vLong * Math.abs(vLong);
    const rollDrag = -vLong * surfaceRollDrag * spec.mass * 9.81 * 0.14;
    const engineBrake = thr < 0.05 && brk < 0.05 ? -vLong * 220 : 0;

    const accelLong = (driveForce + brakeForce + aeroDrag + rollDrag + engineBrake) / spec.mass;
    vLong += accelLong * dt;
    if (Math.abs(vLong) < 0.06 && thr < 0.05 && (brk < 0.05 || hb)) {
      vLong = 0;
    }

    // Lateral tire grip & realistic drift / yaw dynamics
    const rearGripFactor =
      (hb ? 0.28 : 1.0) *
      (v.driftAssist ? 0.66 : 1.0) *
      (v.tcEnabled && !hb ? 1.18 : 1.0) *
      (spec.drivetrain === 'RWD' && thr > 0.65 && Math.abs(v.steerAngle) > 0.12 ? 0.76 : 1.0);

    const effectiveLatGrip = ((spec.gripFront + spec.gripRear * rearGripFactor) * 0.5) * surfaceGrip;
    const speedMag = Math.abs(vLong);

    // Steering yaw rate (bicycle approximation enhanced for smooth arcade-sim feel)
    const dirSign = vLong >= -0.05 ? 1 : -1;
    const bikeYawRate = (vLong / spec.wheelbase) * Math.tan(v.steerAngle);
    const oversteerBoost =
      (hb || v.driftAssist || (spec.drivetrain === 'RWD' && thr > 0.55)) && speedMag > 3.5
        ? Math.sign(v.steerAngle) * Math.min(1.45, Math.abs(v.steerAngle) * speedMag * 0.18) * dirSign
        : 0;
    const targetAngVel = bikeYawRate * (speedMag > 2 ? 1.08 : 0.92) + oversteerBoost;
    v.angularVel += (targetAngVel - v.angularVel) * (1 - Math.exp(-(hb ? 5.2 : 9.0) * dt));

    // Clamp angular velocity gently
    v.angularVel = Math.max(-3.6, Math.min(3.6, v.angularVel));
    if (speedMag < 0.25) v.angularVel = 0;

    // Lateral damping: lower when drifting/handbrake so rear slides out smoothly!
    const latKill = (hb ? 1.8 : v.driftAssist ? 2.6 : 5.4) * effectiveLatGrip;
    vLat += (-vLat * latKill - vLong * v.angularVel * (hb ? 0.28 : v.driftAssist ? 0.22 : 0.08)) * dt;
    // Slight damping to prevent runaway lateral speed
    vLat = Math.max(-18, Math.min(18, vLat));

    v.yaw += v.angularVel * dt;
    const nf = getVehicleForward(v.yaw);
    v.vx = nf.fx * vLong + nf.rx * vLat;
    v.vz = nf.fz * vLong + nf.rz * vLat;
    v.x += v.vx * dt;
    v.z += v.vz * dt;

    // Slip angle & drift detection
    v.slipAngle = speedMag > 1.8 ? Math.atan2(vLat, Math.max(0.5, Math.abs(vLong))) : 0;
    v.isDrifting = speedMag > 5.0 && Math.abs(v.slipAngle) > 0.21;
    v.speedMs = vLong;
    v.speedKmh = Math.abs(vLong) * 3.6;
    v.lateralSpeedMs = vLat;
    v.wheelSpin += (vLong * dt) / spec.wheelRadius;

    // Suspension pitch & roll spring-dampers
    const targetPitch = Math.max(-0.06, Math.min(0.048, accelLong * 0.0046));
    const targetRoll = Math.max(-0.068, Math.min(0.068, -v.angularVel * vLong * 0.0052));
    v.pitchVel += (42 * (targetPitch - v.pitch) - 7.8 * v.pitchVel) * dt;
    v.pitch += v.pitchVel * dt;
    v.rollVel += (38 * (targetRoll - v.roll) - 7.2 * v.rollVel) * dt;
    v.roll += v.rollVel * dt;

    // Full rotated vehicle footprint against static walls and props. The Tatra
    // uses its 8.1 × 2.5m rectangle instead of the old width-only circle.
    const carHalfLength = spec.length * 0.5;
    const carHalfWidth = spec.width * 0.5;
    let maxImpact = 0;

    for (let pass = 0; pass < 3; pass++) {
      let collided = false;
      for (const b of COURSE.buildings) {
        const hit = resolveCarAabbPush(
          v, b.xMin, b.xMax, b.zMin, b.zMax, carHalfLength, carHalfWidth
        );
        collided ||= hit.collided;
        maxImpact = Math.max(maxImpact, hit.impactSpeed);
      }
      for (const b of DISTRICT_PANELAKS) {
        const hit = resolveCarAabbPush(
          v, b.x - b.width * 0.5, b.x + b.width * 0.5, b.z - b.depth * 0.5, b.z + b.depth * 0.5, carHalfLength, carHalfWidth
        );
        collided ||= hit.collided;
        maxImpact = Math.max(maxImpact, hit.impactSpeed);
      }
      for (const box of WORLD_PROP_BOXES) {
        // Only collide solid big props (garages, parked cars, planters, shelter, utility cabinet).
        if ((box.topY ?? 1) < 0.45) continue;
        const hit = resolveCarAabbPush(
          v, box.xMin, box.xMax, box.zMin, box.zMax, carHalfLength, carHalfWidth
        );
        collided ||= hit.collided;
        maxImpact = Math.max(maxImpact, hit.impactSpeed);
      }
      if (!collided) break;
    }

    // Static contacts can remove the forward or lateral component; refresh HUD/AI
    // speed values immediately instead of exposing one stale frame after impact.
    const postStaticForward = getVehicleForward(v.yaw);
    v.speedMs = v.vx * postStaticForward.fx + v.vz * postStaticForward.fz;
    v.lateralSpeedMs = v.vx * postStaticForward.rx + v.vz * postStaticForward.rz;
    v.speedKmh = Math.abs(v.speedMs) * 3.6;
    v.slipAngle =
      Math.abs(v.speedMs) > 1.8
        ? Math.atan2(v.lateralSpeedMs, Math.max(0.5, Math.abs(v.speedMs)))
        : 0;
    v.isDrifting = Math.abs(v.speedMs) > 5.0 && Math.abs(v.slipAngle) > 0.21;

    // Vehicle-to-vehicle contact uses both rotated footprints and their real masses.
    if (livingWorld) {
      for (const tc of livingWorld.cars) {
        const dx = v.x - tc.x;
        const dz = v.z - tc.z;
        const trafficSpec = {
          x: tc.x,
          z: tc.z,
          vx: tc.dir * tc.speed,
          vz: 0,
          mass: tc.mass ?? 1000,
          halfLen: tc.length * 0.5,
          halfWidth: (tc.width ?? 1.62) * 0.5,
          yaw: tc.dir === 1 ? 0 : Math.PI,
        };
        const playerCar = {
          x: v.x,
          z: v.z,
          vx: v.vx,
          vz: v.vz,
          mass: spec.mass,
          halfLen: carHalfLength,
          halfWidth: carHalfWidth,
          yaw: v.yaw,
        };
        const hit = resolveOrientedBoxImpulse(playerCar, trafficSpec, 0.1);
        if (hit) {
          v.x = playerCar.x;
          v.z = playerCar.z;
          v.vx = playerCar.vx;
          v.vz = playerCar.vz;
          tc.x = trafficSpec.x;
          tc.z = trafficSpec.z;
          tc.speed = Math.max(0, trafficSpec.vx * tc.dir);
          tc.honkFlash = 0.7;
          maxImpact = Math.max(maxImpact, hit.impactSpeed);

          const forward = getVehicleForward(v.yaw);
          v.speedMs = v.vx * forward.fx + v.vz * forward.fz;
          v.lateralSpeedMs = v.vx * forward.rx + v.vz * forward.rz;
          v.speedKmh = Math.abs(v.speedMs) * 3.6;
        } else if (isControlled && sys.skills.nearMissCooldown <= 0 && v.speedKmh > 38) {
          // Near-miss bonus considers distance between vehicle centres.
          const dist = Math.hypot(dx, dz);
          if (dist < (spec.length + tc.length) * 0.5 + 2.8 && dist > (spec.length + tc.length) * 0.5 + 1.0) {
            sys.skills.nearMissCount += 1;
            sys.skills.nearMissCooldown = 1.6;
            events.push(awardSkill(sys, 'Těsné míjení', 120));
          }
        }
      }
    }

    // City outer perimeter clamp
    if (v.x < CITY_DRIVE_BOUNDS.minX) {
      v.x = CITY_DRIVE_BOUNDS.minX;
      maxImpact = Math.max(maxImpact, Math.abs(v.vx));
      v.vx = Math.abs(v.vx) * 0.25;
    } else if (v.x > CITY_DRIVE_BOUNDS.maxX) {
      v.x = CITY_DRIVE_BOUNDS.maxX;
      maxImpact = Math.max(maxImpact, Math.abs(v.vx));
      v.vx = -Math.abs(v.vx) * 0.25;
    }
    if (v.z < CITY_DRIVE_BOUNDS.minZ) {
      v.z = CITY_DRIVE_BOUNDS.minZ;
      maxImpact = Math.max(maxImpact, Math.abs(v.vz));
      v.vz = Math.abs(v.vz) * 0.25;
    } else if (v.z > CITY_DRIVE_BOUNDS.maxZ) {
      v.z = CITY_DRIVE_BOUNDS.maxZ;
      maxImpact = Math.max(maxImpact, Math.abs(v.vz));
      v.vz = -Math.abs(v.vz) * 0.25;
    }

    if (maxImpact > 2.2) {
      const dmg = Math.min(18, (maxImpact - 1.8) * 1.65);
      v.condition = Math.max(15, v.condition - dmg);
      v.damageFlash = 0.28;
      v.lastImpactSpeed = maxImpact;
      if (isControlled) {
        // Hard crash cancels active drift combo
        if (maxImpact > 5.0 && sys.skills.driftComboScore > 0) {
          sys.skills.driftComboScore = 0;
          sys.skills.driftComboMult = 1;
          sys.skills.driftComboTimer = 0;
        }
        events.push({
          tag: 'CarCrash',
          intensity: Math.min(1, maxImpact / 14),
          x: v.x,
          y: v.y + 0.8,
          z: v.z,
        });
      }
    }

    // Driving skills & stats tracking for the actively controlled car
    if (isControlled) {
      const stepDist = Math.hypot(v.vx, v.vz) * dt;
      sys.skills.totalDistanceM += stepDist;
      if (v.speedKmh > sys.skills.topSpeedKmh) {
        sys.skills.topSpeedKmh = v.speedKmh;
      }

      if (v.isDrifting) {
        const slipWeight = Math.min(2.2, Math.abs(v.slipAngle) * 2.2);
        const speedWeight = Math.min(2.0, v.speedKmh / 48);
        sys.skills.driftComboMeters += stepDist;
        sys.skills.driftComboScore += stepDist * 14 * slipWeight * speedWeight;
        sys.skills.driftComboTimer = 1.6;
        sys.skills.driftComboMult = Math.min(
          4,
          1 + Math.floor(sys.skills.driftComboScore / 220)
        );
      } else if (sys.skills.driftComboTimer > 0) {
        sys.skills.driftComboTimer -= dt;
        if (sys.skills.driftComboTimer <= 0 && sys.skills.driftComboScore > 0) {
          const banked = Math.round(sys.skills.driftComboScore * sys.skills.driftComboMult);
          sys.skills.totalDriftScore += banked;
          sys.skills.driftBestCombo = Math.max(sys.skills.driftBestCombo, banked);
          if (sys.skills.mode === 'drift' && !sys.skills.driftChallengeFinished) {
            sys.skills.driftChallengeScore += banked;
          }
          events.push(awardSkill(sys, `Drift ${Math.round(sys.skills.driftComboMeters)} m`, banked));
          sys.skills.driftComboScore = 0;
          sys.skills.driftComboMult = 1;
          sys.skills.driftComboMeters = 0;
          saveVehicleStats(sys.skills);
        }
      }

      // Race checkpoint progression
      if (sys.skills.mode === 'race' && sys.skills.raceActive && !sys.skills.raceFinished && sys.skills.raceCountdown <= 0) {
        sys.skills.raceElapsed += dt;
        const cp = CITY_RACE_CHECKPOINTS[sys.skills.raceCheckpointIdx];
        if (cp && Math.hypot(v.x - cp.x, v.z - cp.z) <= cp.radius) {
          if (sys.skills.raceCheckpointIdx === 0) {
            // Crossed Finish Line!
            const lapMs = Math.round((sys.skills.raceElapsed - sys.skills.raceCurrentLapStart) * 1000);
            sys.skills.raceLastLapMs = lapMs;
            if (sys.skills.raceBestLapMs === null || lapMs < sys.skills.raceBestLapMs) {
              sys.skills.raceBestLapMs = lapMs;
            }
            sys.skills.raceCurrentLapStart = sys.skills.raceElapsed;
            if (sys.skills.raceLap >= sys.skills.raceTotalLaps) {
              sys.skills.raceFinished = true;
              sys.skills.raceActive = false;
              const t = sys.skills.raceElapsed;
              sys.skills.raceMedal = t <= 36 ? 'gold' : t <= 48 ? 'silver' : 'bronze';
              const bonus = sys.skills.raceMedal === 'gold' ? 900 : sys.skills.raceMedal === 'silver' ? 600 : 350;
              sys.skills.skillXp += bonus;
              saveVehicleStats(sys.skills);
              events.push({
                tag: 'CarRaceFinish',
                text: `Cíl! Čas ${t.toFixed(2)} s (+${bonus} XP)`,
                x: v.x,
                y: v.y + 1.5,
                z: v.z,
              });
            } else {
              sys.skills.raceLap += 1;
              sys.skills.raceCheckpointIdx = 1;
              events.push({
                tag: 'CarLap',
                text: `Kolo ${sys.skills.raceLap}/${sys.skills.raceTotalLaps} · ${(lapMs / 1000).toFixed(2)} s`,
                x: v.x,
                y: v.y + 1.5,
                z: v.z,
              });
            }
          } else {
            sys.skills.raceCheckpointIdx = (sys.skills.raceCheckpointIdx + 1) % CITY_RACE_CHECKPOINTS.length;
            events.push({
              tag: 'CarCheckpoint',
              text: `${cp.label}`,
              x: v.x,
              y: v.y + 1.2,
              z: v.z,
            });
          }
        }
      }

      // Drift challenge timer
      if (sys.skills.mode === 'drift' && !sys.skills.driftChallengeFinished && sys.skills.raceCountdown <= 0) {
        sys.skills.driftChallengeTimeLeft = Math.max(0, sys.skills.driftChallengeTimeLeft - dt);
        if (sys.skills.driftChallengeTimeLeft <= 0) {
          // Bank active combo automatically
          if (sys.skills.driftComboScore > 0) {
            const banked = Math.round(sys.skills.driftComboScore * sys.skills.driftComboMult);
            sys.skills.driftChallengeScore += banked;
            sys.skills.driftComboScore = 0;
          }
          sys.skills.driftChallengeFinished = true;
          sys.skills.driftChallengeBest = Math.max(
            sys.skills.driftChallengeBest,
            sys.skills.driftChallengeScore
          );
          const xp = Math.max(200, Math.round(sys.skills.driftChallengeScore * 0.25));
          sys.skills.skillXp += xp;
          saveVehicleStats(sys.skills);
          events.push({
            tag: 'CarRaceFinish',
            text: `Drift výzva hotová! ${Math.round(sys.skills.driftChallengeScore)} bodů`,
            x: v.x,
            y: v.y + 1.5,
            z: v.z,
          });
        }
      }
    }
  }

  return events;
}
