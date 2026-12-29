import { BUILDING_DOOR_AUTO_OPEN_RADIUS, COURSE, DISTRICT_STREETS, DISTRICT_TRAFFIC_ROUTES, WORLD_BOUND_X, findBuildingAt, getBaseGroundHeight, isBuildingDoorAutoOpen, isPositionClear, resolveWorldObstacles, type DistrictTrafficRoute } from './locomotion';
import {
  CAR_SPECS_BY_ID,
  CAT_SPEC,
  DOG_SPECS_BY_ID,
  EARTH_GRAVITY,
  LEASH_MAX_LENGTH,
  NPC_SPECS_BY_ID,
  PIGEON_SPEC,
  PLAYER_PHYSICS,
  computeBrakingDecel,
  resolveCircleImpulse,
  resolveMovingAabbVsCircle,
} from './physics';

/**
 * Pure TypeScript simulation for the living Czech sídliště:
 * - 15 NPCs with daily routines (shopping, dog walking, post, maintenance, recycling, cleaning, stroller access)
 * - 2 leashed dogs attached to 2 NPC owners
 * - 4 avenue vehicles + 16 local-street vehicles with lane discipline, crossing yield and junction priority
 * - 3 roaming/resting cats
 * - 12 pigeons in 3 flocks that peck, strut calmly to clear spots, and scatter into flight when startled
 */

export type NpcActivity =
  | 'walk'
  | 'shop'
  | 'rest'
  | 'chat'
  | 'dog_walk'
  | 'sell_newspapers'
  | 'phone'
  | 'read'
  | 'inspect'
  | 'wait'
  | 'sweep'
  | 'smoke'
  | 'feed_pigeons'
  | 'greet';

export interface RoutineWaypoint {
  x: number;
  z: number;
  waitSec: number;
  activity: NpcActivity;
  label: string;
}

export interface NpcEntity {
  id: number;
  name: string;
  role: string;
  hasDog: boolean;
  coatColor: number;
  pantsColor: number;
  hairColor: number;
  hatColor: number | null;
  x: number;
  y?: number;
  z: number;
  vx?: number;
  vz?: number;
  mass?: number;
  radius?: number;
  height?: number;
  yaw: number;
  speed: number;
  walkSpeed: number;
  walkPhase: number;
  waypointIdx: number;
  waitTimer: number;
  activity: NpcActivity;
  activityLabel: string;
  waypoints: RoutineWaypoint[];
  pauseTimer?: number;
  waveTimer?: number;
  bumpTimer?: number;
  talkIndex?: number;
  lookTargetX?: number;
  lookTargetZ?: number;
  /** Dynamic pace multiplier (0.58 slow stroll .. 1.42 brisk hurry) */
  paceScale?: number;
  /** Countdown until next dynamic pace / direction change */
  paceTimer?: number;
  /** Countdown until next spontaneous pause allowed */
  spontPauseCooldown?: number;
  /** Direction of route progression (+1 forward, -1 reversed dynamically) */
  routeDir?: 1 | -1;
  /** Organic gentle heading sway phase */
  steerDriftPhase?: number;
  /** Anti-stuck accumulator when blocked by static obstacle collision */
  stuckTimer?: number;
  /** Active lateral detour side (+1 right, -1 left) around obstacle */
  detourSign?: 1 | -1;
  /** Remaining duration to hold active detour steering */
  detourTimer?: number;
  /** Current floor elevation (0 = street/lobby, 1/2 = apartment floor) */
  floor?: 0 | 1 | 2;
  /** Building ID if currently indoors */
  insideBuildingId?: string | null;
  /** Wider collision envelope and attached pushchair for accessible pedestrian routes. */
  hasStroller?: boolean;
}

export interface DogEntity {
  id: number;
  ownerId: number;
  name: string;
  bodyColor: number;
  accentColor: number;
  x: number;
  y?: number;
  z: number;
  vx?: number;
  vz?: number;
  mass?: number;
  radius?: number;
  height?: number;
  yaw: number;
  walkPhase: number;
  tailPhase: number;
  speed: number;
  petTimer?: number;
}

export type TrafficCarStyle = 'skoda_105' | 'favorit' | 'vb_120' | 'tatra_815';

export interface TrafficTurnState {
  progress: number;
  duration: number;
  p0X: number; p0Z: number;
  p1X: number; p1Z: number;
  p2X: number; p2Z: number;
  p3X: number; p3Z: number;
  toAxis: 'x' | 'z';
  toDir: 1 | -1;
  toRouteId?: string;
  toRouteMin: number;
  toRouteMax: number;
}

export interface CarEntity {
  id: number;
  bodyStyle: TrafficCarStyle;
  label: string;
  bodyColor: number;
  x: number;
  y?: number;
  z: number;
  dir: 1 | -1; // +1 toward the positive route axis, -1 toward the negative axis
  routeId?: string;
  routeAxis?: 'x' | 'z';
  routeMin?: number;
  routeMax?: number;
  turnState?: TrafficTurnState;
  headingYaw?: number;
  velocityX?: number;
  velocityZ?: number;
  turnCount?: number;
  speed: number;
  prevSpeed?: number;
  cruiseSpeed: number;
  wheelRot: number;
  braking: boolean;
  length: number;
  width?: number;
  height?: number;
  mass?: number;
  wheelRadius?: number;
  pitch?: number;
  pitchVel?: number;
  honkFlash?: number;
  bouncePhase?: number;
}

export type CatState = 'sit' | 'walk' | 'nap';

export interface CatEntity {
  id: number;
  name: string;
  coatColor: number;
  accentColor: number;
  homeX: number;
  homeZ: number;
  x: number;
  y?: number;
  z: number;
  vx?: number;
  vz?: number;
  mass?: number;
  radius?: number;
  height?: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  state: CatState;
  stateTimer: number;
  walkPhase: number;
  tailPhase: number;
  petTimer?: number;
}

export type PigeonState = 'peck' | 'strut' | 'fly';

export interface PigeonEntity {
  id: number;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  mass?: number;
  radius?: number;
  height?: number;
  yaw: number;
  state: PigeonState;
  stateTimer: number;
  wingPhase: number;
  peckPhase: number;
  orbitAngle: number;
  orbitRadius: number;
  targetHeight: number;
  targetX?: number;
  targetZ?: number;
  fleeDx?: number;
  fleeDz?: number;
  bankAngle?: number;
  tint: number;
}

export interface LivingWorldEvent {
  tag: 'NpcGreet' | 'BumpSoft' | 'CarHonk' | 'DogBark' | 'CatMeow' | 'CarHit';
  text?: string;
  x: number;
  y: number;
  z: number;
}

type TrafficAxis = 'x' | 'z';

function getCarAxis(car: CarEntity): TrafficAxis {
  if (car.routeAxis) return car.routeAxis;
  if (car.routeId) return DISTRICT_TRAFFIC_ROUTES.find((route) => route.id === car.routeId)?.axis ?? 'x';
  return 'x';
}
function getCarAlong(car: CarEntity): number { return getCarAxis(car) === 'x' ? car.x : car.z; }
function getCarAcross(car: CarEntity): number { return getCarAxis(car) === 'x' ? car.z : car.x; }
function getCarYaw(car: CarEntity): number {
  if (car.headingYaw !== undefined) return car.headingYaw;
  const axis = getCarAxis(car);
  if (axis === 'x') return car.dir === 1 ? 0 : Math.PI;
  return car.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
}
function getCarVelocity(car: CarEntity): { vx:number; vz:number } {
  if (car.velocityX !== undefined && car.velocityZ !== undefined) return { vx: car.velocityX, vz: car.velocityZ };
  const velocity = car.dir * car.speed;
  return getCarAxis(car) === 'x' ? {vx:velocity,vz:0} : {vx:0,vz:velocity};
}
function getRouteKey(car: CarEntity): string { return car.routeId ?? 'main_avenue'; }

/** Two-phase vehicle signal with amber and all-red clearance intervals (28 s cycle). */
export type TrafficSignalState = 'red' | 'amber' | 'green';
export function getTrafficSignalState(axis: TrafficAxis, rawTime: number): TrafficSignalState {
  const cycle = ((rawTime % 28) + 28) % 28;
  if (axis === 'x') {
    if (cycle < 9.5) return 'green';
    if (cycle < 12) return 'amber';
    return 'red';
  }
  if (cycle >= 13 && cycle < 22.5) return 'green';
  if (cycle >= 22.5 && cycle < 25) return 'amber';
  return 'red';
}

/** Deterministic 25% turn choice. The result always points to a connected perpendicular road. */
export function getTrafficTurnIntent(
  carId: number,
  fromAxis: TrafficAxis,
  fromDir: 1 | -1,
  junctionX: number,
  junctionZ: number
): { toAxis: TrafficAxis; toDir: 1 | -1 } | null {
  const hash = (
    Math.imul(carId + 7, 73856093) ^
    Math.imul(Math.round(junctionX * 10) + 91, 19349663) ^
    Math.imul(Math.round(junctionZ * 10) + 47, 83492791)
  ) >>> 0;
  if (hash % 4 !== 0) return null;
  const turnRight = ((hash >>> 3) & 1) === 0;
  const toAxis: TrafficAxis = fromAxis === 'x' ? 'z' : 'x';
  const toDir: 1 | -1 = fromAxis === 'x'
    ? (turnRight ? fromDir : (fromDir === 1 ? -1 : 1))
    : (turnRight ? (fromDir === 1 ? -1 : 1) : fromDir);
  const targetCenter = fromAxis === 'x' ? junctionX : junctionZ;
  const connected = toAxis === 'z'
    ? DISTRICT_TRAFFIC_ROUTES.some((route) => route.axis === 'z' && Math.abs(route.center - targetCenter) < 0.01)
    : (Math.abs(targetCenter - COURSE.road.centerZ) < 0.01 ||
      DISTRICT_TRAFFIC_ROUTES.some((route) => route.axis === 'x' && Math.abs(route.center - targetCenter) < 0.01));
  return connected ? { toAxis, toDir } : null;
}

function createTrafficTurnState(
  car: CarEntity,
  axis: TrafficAxis,
  center: number,
  junctionAlong: number,
  intent: { toAxis: TrafficAxis; toDir: 1 | -1 }
): TrafficTurnState | null {
  const junctionX = axis === 'x' ? junctionAlong : center;
  const junctionZ = axis === 'x' ? center : junctionAlong;
  let toRoute: DistrictTrafficRoute | undefined;
  let toRouteMin = -ROAD_WRAP_X;
  let toRouteMax = ROAD_WRAP_X;
  let toRouteId: string | undefined;
  let targetAcross: number;

  if (intent.toAxis === 'z') {
    toRoute = DISTRICT_TRAFFIC_ROUTES.find((route) => route.axis === 'z' && Math.abs(route.center - junctionX) < 0.01);
    if (!toRoute) return null;
    toRouteId = toRoute.id;
    toRouteMin = toRoute.min;
    toRouteMax = toRoute.max;
    targetAcross = toRoute.center + (intent.toDir === 1 ? toRoute.positiveLaneOffset : toRoute.negativeLaneOffset);
  } else {
    toRoute = DISTRICT_TRAFFIC_ROUTES.find((route) => route.axis === 'x' && Math.abs(route.center - junctionZ) < 0.01);
    if (toRoute) {
      toRouteId = toRoute.id;
      toRouteMin = toRoute.min;
      toRouteMax = toRoute.max;
      targetAcross = toRoute.center + (intent.toDir === 1 ? toRoute.positiveLaneOffset : toRoute.negativeLaneOffset);
    } else if (Math.abs(junctionZ - COURSE.road.centerZ) < 0.01) {
      targetAcross = junctionZ + (intent.toDir === 1 ? 1.4 : -1.4);
    } else {
      return null;
    }
  }

  const turnRadius = 1.85;
  const p0X = axis === 'x' ? junctionX - car.dir * turnRadius : car.x;
  const p0Z = axis === 'x' ? car.z : junctionZ - car.dir * turnRadius;
  const p3X = intent.toAxis === 'z' ? targetAcross : junctionX + intent.toDir * turnRadius;
  const p3Z = intent.toAxis === 'z' ? junctionZ + intent.toDir * turnRadius : targetAcross;
  const inX = axis === 'x' ? car.dir : 0;
  const inZ = axis === 'z' ? car.dir : 0;
  const outX = intent.toAxis === 'x' ? intent.toDir : 0;
  const outZ = intent.toAxis === 'z' ? intent.toDir : 0;
  const handle = turnRadius * 0.82;
  return {
    progress: 0,
    duration: Math.max(0.82, (Math.PI * 0.5 * turnRadius) / Math.max(2, car.speed)),
    p0X, p0Z,
    p1X: p0X + inX * handle,
    p1Z: p0Z + inZ * handle,
    p2X: p3X - outX * handle,
    p2Z: p3Z - outZ * handle,
    p3X, p3Z,
    toAxis: intent.toAxis,
    toDir: intent.toDir,
    toRouteId,
    toRouteMin,
    toRouteMax,
  };
}

function advanceTrafficTurn(car: CarEntity, dt: number): void {
  const turn = car.turnState;
  if (!turn) return;
  turn.progress = Math.min(1, turn.progress + dt / turn.duration);
  const t = turn.progress;
  const u = 1 - t;
  const u2 = u * u;
  const t2 = t * t;
  car.x = u2 * u * turn.p0X + 3 * u2 * t * turn.p1X + 3 * u * t2 * turn.p2X + t2 * t * turn.p3X;
  car.z = u2 * u * turn.p0Z + 3 * u2 * t * turn.p1Z + 3 * u * t2 * turn.p2Z + t2 * t * turn.p3Z;
  const tangentX = 3 * u2 * (turn.p1X - turn.p0X) + 6 * u * t * (turn.p2X - turn.p1X) + 3 * t2 * (turn.p3X - turn.p2X);
  const tangentZ = 3 * u2 * (turn.p1Z - turn.p0Z) + 6 * u * t * (turn.p2Z - turn.p1Z) + 3 * t2 * (turn.p3Z - turn.p2Z);
  const tangentLength = Math.max(0.001, Math.hypot(tangentX, tangentZ));
  const directionX = tangentX / tangentLength;
  const directionZ = tangentZ / tangentLength;
  car.velocityX = directionX * car.speed;
  car.velocityZ = directionZ * car.speed;
  car.headingYaw = -Math.atan2(directionZ, directionX);
  if (turn.progress >= 1) {
    car.x = turn.p3X;
    car.z = turn.p3Z;
    car.routeAxis = turn.toAxis;
    car.dir = turn.toDir;
    car.routeId = turn.toRouteId;
    car.routeMin = turn.toRouteMin;
    car.routeMax = turn.toRouteMax;
    car.turnCount = (car.turnCount ?? 0) + 1;
    delete car.turnState;
    delete car.headingYaw;
    delete car.velocityX;
    delete car.velocityZ;
  }
}

/** True only while a point occupies a mapped vehicle carriageway (main or residential). */
export function isOnTrafficLane(x: number, z: number): boolean {
  const avenue = Math.abs(z - COURSE.road.centerZ) <= COURSE.road.width * 0.5 && Math.abs(x) <= WORLD_BOUND_X;
  if (avenue) return true;
  return DISTRICT_TRAFFIC_ROUTES.some((route) => {
    const along = route.axis === 'x' ? x : z;
    const across = route.axis === 'x' ? z : x;
    return along >= route.min && along <= route.max && Math.abs(across - route.center) <= DISTRICT_STREETS.width * 0.5;
  });
}

function hashSeedCode(code: string): number {
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 2147483646) + 1;
}

export type LivingTargetKind = 'npc' | 'dog' | 'cat' | 'car';

export interface LivingInteractTarget {
  kind: LivingTargetKind;
  id: number;
  label: string;
  actionLabel: string;
  x: number;
  y: number;
  z: number;
  dist: number;
}

export interface LivingPlayerRef {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  isIndoor: boolean;
  cameraTrauma: number;
  onKnockdown?: () => void;
}

export interface LivingWorldState {
  timeOfDayHours: number; // starts around 18:10 dusk, ticks slowly
  trafficSignalTime: number;
  npcs: NpcEntity[];
  dogs: DogEntity[];
  cars: CarEntity[];
  cats: CatEntity[];
  pigeons: PigeonEntity[];
  bumpCooldown?: number;
  carHitCooldown?: number;
}

const ROAD_EAST_LANE_Z = 5.8;
const ROAD_WEST_LANE_Z = 3.0;
const ROAD_WRAP_X = WORLD_BOUND_X - 2;
const CROSSWALK_XS = COURSE.road.crosswalkXs;

function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function dampAngle(cur: number, target: number, lambda: number, dt: number): number {
  const diff = wrapAngle(target - cur);
  return cur + diff * (1 - Math.exp(-lambda * dt));
}

function seededRand(seed: { v: number }): number {
  seed.v = (seed.v * 16807) % 2147483647;
  return (seed.v - 1) / 2147483646;
}

export function createInitialLivingWorld(seedCode = '0042-A'): LivingWorldState {
  const worldSeed = hashSeedCode(seedCode);
  const npcs: NpcEntity[] = [
    // 1. Dog owner #1 — Petr (Panelák A lobby <-> clear North promenade <-> West crosswalk <-> South promenade)
    {
      id: 0,
      name: 'Petr',
      role: 'Pejskař',
      hasDog: true,
      coatColor: 0x3b5944,
      pantsColor: 0x262c34,
      hairColor: 0x4b3626,
      hatColor: 0x2b3440,
      x: -11.8,
      z: -0.25,
      yaw: Math.PI / 2,
      speed: 0,
      walkSpeed: 1.35,
      walkPhase: 0.2,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'dog_walk',
      activityLabel: 'Venčí psa',
      waypoints: [
        { x: -13.0, z: -0.25, waitSec: 1.6, activity: 'dog_walk', label: 'Venčí psa na promenádě' },
        { x: -6.0, z: -0.25, waitSec: 0.6, activity: 'dog_walk', label: 'Čeká u západního přechodu' },
        { x: -6.0, z: 8.45, waitSec: 0.4, activity: 'dog_walk', label: 'Přechází silnici' },
        { x: -13.5, z: 8.45, waitSec: 2.0, activity: 'dog_walk', label: 'Venčí psa u Paneláku C' },
        { x: -6.0, z: 8.45, waitSec: 0.5, activity: 'dog_walk', label: 'Vrací se přes přechod' },
        { x: -6.0, z: -0.25, waitSec: 0.4, activity: 'dog_walk', label: 'Směřuje k Paneláku A' },
        { x: -9.5, z: -0.25, waitSec: 0.2, activity: 'dog_walk', label: 'Jde domů do Paneláku A' },
        { x: -9.5, z: -6.4, waitSec: 3.0, activity: 'rest', label: 'U výtahu v Paneláku A' },
        { x: -9.5, z: -0.25, waitSec: 0.2, activity: 'dog_walk', label: 'Vychází z Paneláku A' },
      ],
    },
    // 2. Dog owner #2 — Alena (Panelák B <-> clear North promenade <-> East crosswalk <-> South promenade)
    {
      id: 1,
      name: 'Alena',
      role: 'Pejskařka',
      hasDog: true,
      coatColor: 0x8f433e,
      pantsColor: 0x2b313a,
      hairColor: 0x6c452d,
      hatColor: null,
      x: 2.2,
      z: -0.25,
      yaw: Math.PI / 2,
      speed: 0,
      walkSpeed: 1.25,
      walkPhase: 1.1,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'dog_walk',
      activityLabel: 'Venčí psa',
      waypoints: [
        { x: 0.5, z: -0.25, waitSec: 1.2, activity: 'dog_walk', label: 'Venčí psa před Potravinami' },
        { x: 8.5, z: -0.25, waitSec: 1.4, activity: 'dog_walk', label: 'Venčí psa před Pekárnou' },
        { x: 17.5, z: -0.25, waitSec: 1.0, activity: 'dog_walk', label: 'Jde k Paneláku B' },
        { x: 17.5, z: -6.3, waitSec: 2.6, activity: 'rest', label: 'U výtahu v Paneláku B' },
        { x: 17.5, z: -0.25, waitSec: 0.4, activity: 'dog_walk', label: 'Vychází z Paneláku B' },
        { x: 6.0, z: -0.25, waitSec: 0.5, activity: 'dog_walk', label: 'Jde k východnímu přechodu' },
        { x: 6.0, z: 8.45, waitSec: 0.8, activity: 'dog_walk', label: 'Venčí psa na jihu' },
        { x: 12.8, z: 8.45, waitSec: 1.8, activity: 'dog_walk', label: 'Odpočívá se psem' },
        { x: 6.0, z: 8.45, waitSec: 0.4, activity: 'dog_walk', label: 'Vrací se přes přechod' },
        { x: 6.0, z: -0.25, waitSec: 0.3, activity: 'dog_walk', label: 'Zpět na sever' },
      ],
    },
    // 3. Pensioner — Paní Nováková (actually enters Potraviny, Pekárna & Lékárna through automatic doors!)
    {
      id: 2,
      name: 'Paní Nováková',
      role: 'Důchodkyně',
      hasDog: false,
      coatColor: 0x5d4f6e,
      pantsColor: 0x3a3f47,
      hairColor: 0xc2c8cf,
      hatColor: 0x736285,
      x: 0.5,
      z: -0.25,
      yaw: Math.PI,
      speed: 0,
      walkSpeed: 0.98,
      walkPhase: 0.5,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'shop',
      activityLabel: 'Jde do Potravin',
      waypoints: [
        { x: 0.5, z: -0.25, waitSec: 0.4, activity: 'walk', label: 'Před Potravinami' },
        { x: 0.5, z: -5.8, waitSec: 3.8, activity: 'shop', label: 'Nakupuje uvnitř Potravin' },
        { x: 0.5, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Vychází z Potravin' },
        { x: 8.5, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Jde do Pekárny' },
        { x: 8.5, z: -5.6, waitSec: 3.4, activity: 'shop', label: 'Vybírá pečivo v Pekárně' },
        { x: 8.5, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Vychází z Pekárny' },
        { x: 6.0, z: -0.25, waitSec: 0.4, activity: 'walk', label: 'Jde k přechodu' },
        { x: 6.0, z: 8.45, waitSec: 0.4, activity: 'walk', label: 'Přechází silnici' },
        { x: -1.5, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Jde do Lékárny' },
        { x: -1.5, z: 12.6, waitSec: 3.5, activity: 'shop', label: 'Vyzvedává léky v Lékárně' },
        { x: -1.5, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Vychází z Lékárny' },
        { x: 10.8, z: 8.45, waitSec: 3.2, activity: 'feed_pigeons', label: 'Krmi holuby u parku' },
        { x: 6.0, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Vrací se přes přechod' },
        { x: 6.0, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Zpět na sever' },
      ],
    },
    // 4. Student — Tomáš (Panelák A <-> West crosswalk <-> Lékárna <-> Panelák C)
    {
      id: 3,
      name: 'Tomáš',
      role: 'Student',
      hasDog: false,
      coatColor: 0x2f5f87,
      pantsColor: 0x1e242c,
      hairColor: 0x2a211b,
      hatColor: null,
      x: -9.5,
      z: -2.0,
      yaw: 0,
      speed: 0,
      walkSpeed: 1.72,
      walkPhase: 2.0,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'walk',
      activityLabel: 'Vychází z Paneláku A',
      waypoints: [
        { x: -9.5, z: -6.3, waitSec: 2.8, activity: 'phone', label: 'Kontroluje telefon u výtahu' },
        { x: -9.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Vychází z Paneláku A' },
        { x: -6.0, z: -0.25, waitSec: 0.4, activity: 'walk', label: 'Jde na přechod' },
        { x: -6.0, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Přechází silnici' },
        { x: -1.5, z: 8.45, waitSec: 0.4, activity: 'walk', label: 'Jde k Lékárně' },
        { x: -1.5, z: 12.2, waitSec: 2.5, activity: 'shop', label: 'V Lékárně' },
        { x: -1.5, z: 8.45, waitSec: 0.2, activity: 'walk', label: 'Zpět na promenádu' },
        { x: -12.5, z: 8.45, waitSec: 2.2, activity: 'chat', label: 'Čeká u Paneláku C' },
        { x: -6.0, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Vrací se domů' },
        { x: -6.0, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Zpět přes přechod' },
      ],
    },
    // 5. Resident — Eva (Panelák B <-> Pekárna <-> Potraviny)
    {
      id: 4,
      name: 'Eva',
      role: 'Obyvatelka',
      hasDog: false,
      coatColor: 0xb07c3d,
      pantsColor: 0x353b45,
      hairColor: 0x8c5a32,
      hatColor: null,
      x: 15.6,
      z: -0.25,
      yaw: -Math.PI / 2,
      speed: 0,
      walkSpeed: 1.35,
      walkPhase: 0.9,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'walk',
      activityLabel: 'Jde do Pekárny',
      waypoints: [
        { x: 17.5, z: -0.25, waitSec: 0.6, activity: 'walk', label: 'U Paneláku B' },
        { x: 17.5, z: -6.3, waitSec: 2.8, activity: 'rest', label: 'U výtahu v Paneláku B' },
        { x: 17.5, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Jde na nákup' },
        { x: 8.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Před Pekárnou' },
        { x: 8.5, z: -5.4, waitSec: 3.2, activity: 'shop', label: 'Nakupuje v Pekárně' },
        { x: 8.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Jde do Potravin' },
        { x: 0.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Před Potravinami' },
        { x: 0.5, z: -5.6, waitSec: 3.2, activity: 'shop', label: 'Nakupuje v Potravinách' },
        { x: 0.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Vrací se domů' },
      ],
    },
    // 6. Worker — Karel (Panelák C <-> West crosswalk <-> Potraviny <-> Panelák A)
    {
      id: 5,
      name: 'Karel',
      role: 'Dělník',
      hasDog: false,
      coatColor: 0xc26e29,
      pantsColor: 0x2d333d,
      hairColor: 0x3c2e22,
      hatColor: 0x454d59,
      x: -10.8,
      z: 8.45,
      yaw: Math.PI / 2,
      speed: 0,
      walkSpeed: 1.5,
      walkPhase: 1.7,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'walk',
      activityLabel: 'Jde na nákup',
      waypoints: [
        { x: -12.5, z: 8.45, waitSec: 2.8, activity: 'smoke', label: 'Krátká kuřácká pauza u vchodu' },
        { x: -6.0, z: 8.45, waitSec: 0.4, activity: 'walk', label: 'Jde k přechodu' },
        { x: -6.0, z: -0.25, waitSec: 0.4, activity: 'walk', label: 'Přechází silnici' },
        { x: 0.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Jde do Potravin' },
        { x: 0.5, z: -5.8, waitSec: 3.4, activity: 'shop', label: 'Kupuje svačinu' },
        { x: 0.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Jde k Paneláku A' },
        { x: -9.5, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Vchází do Paneláku A' },
        { x: -9.5, z: -6.2, waitSec: 3.0, activity: 'rest', label: 'U výtahu v Paneláku A' },
        { x: -9.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Vrací se domů' },
        { x: -6.0, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Jde k přechodu' },
        { x: -6.0, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Přechází silnici' },
      ],
    },
    // 7. Baker — Jana (works between Pekárna interior, sidewalk & Potraviny)
    {
      id: 6,
      name: 'Jana',
      role: 'Pekařka',
      hasDog: false,
      coatColor: 0xd4cfc4,
      pantsColor: 0x3d434c,
      hairColor: 0x5c3c24,
      hatColor: 0xe6e2d8,
      x: 8.5,
      z: -5.4,
      yaw: 0,
      speed: 0,
      walkSpeed: 1.25,
      walkPhase: 0.3,
      waypointIdx: 0,
      waitTimer: 2.0,
      activity: 'shop',
      activityLabel: 'Pracuje v Pekárně',
      waypoints: [
        { x: 8.5, z: -5.4, waitSec: 4.0, activity: 'shop', label: 'Obsluhuje v Pekárně' },
        { x: 8.5, z: -0.25, waitSec: 1.6, activity: 'chat', label: 'Větrá před Pekárnou' },
        { x: 0.5, z: -0.25, waitSec: 0.4, activity: 'walk', label: 'Jde pro mléko do Potravin' },
        { x: 0.5, z: -5.5, waitSec: 2.8, activity: 'shop', label: 'V Potravinách' },
        { x: 0.5, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Vrací se do Pekárny' },
        { x: 8.5, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Zpět do Pekárny' },
      ],
    },
    // 8. Postman — Martin (cleanly delivers mail inside ALL 4 panelák lobbies!)
    {
      id: 7,
      name: 'Martin',
      role: 'Pošták',
      hasDog: false,
      coatColor: 0x2f4d78,
      pantsColor: 0x252d3a,
      hairColor: 0x453528,
      hatColor: 0x21395c,
      x: 10.5,
      z: 8.45,
      yaw: -Math.PI / 2,
      speed: 0,
      walkSpeed: 1.6,
      walkPhase: 2.5,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'walk',
      activityLabel: 'Roznáší poštu',
      waypoints: [
        { x: 10.5, z: 12.6, waitSec: 2.4, activity: 'read', label: 'Kontroluje dopisy (Panelák D)' },
        { x: 10.5, z: 8.45, waitSec: 0.2, activity: 'walk', label: 'Jde na přechod' },
        { x: 6.0, z: 8.45, waitSec: 0.3, activity: 'wait', label: 'Čeká u přechodu a rozhlíží se' },
        { x: 6.0, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Přechází silnici' },
        { x: 17.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Jde do Paneláku B' },
        { x: 17.5, z: -5.6, waitSec: 2.4, activity: 'read', label: 'Třídí dopisy (Panelák B)' },
        { x: 17.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Pokračuje k Paneláku A' },
        { x: -9.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Jde do Paneláku A' },
        { x: -9.5, z: -5.6, waitSec: 2.4, activity: 'read', label: 'Kontroluje poštu (Panelák A)' },
        { x: -9.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Jde na jih' },
        { x: -6.0, z: -0.25, waitSec: 0.3, activity: 'wait', label: 'Čeká u přechodu a rozhlíží se' },
        { x: -6.0, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Přechází silnici' },
        { x: -12.5, z: 8.45, waitSec: 0.2, activity: 'walk', label: 'Jde do Paneláku C' },
        { x: -12.5, z: 12.6, waitSec: 2.4, activity: 'read', label: 'Třídí dopisy (Panelák C)' },
        { x: -12.5, z: 8.45, waitSec: 0.2, activity: 'walk', label: 'Jde k Paneláku D' },
      ],
    },
    // 9. Pharmacist — Lucie (works inside Lékárna, visits Pekárna for coffee)
    {
      id: 8,
      name: 'Lucie',
      role: 'Lékárnice',
      hasDog: false,
      coatColor: 0x458078,
      pantsColor: 0x333a44,
      hairColor: 0x302420,
      hatColor: null,
      x: -1.5,
      z: 12.4,
      yaw: Math.PI,
      speed: 0,
      walkSpeed: 1.32,
      walkPhase: 0.8,
      waypointIdx: 0,
      waitTimer: 2.5,
      activity: 'shop',
      activityLabel: 'V Lékárně',
      waypoints: [
        { x: -1.5, z: 12.4, waitSec: 4.0, activity: 'shop', label: 'Obsluhuje v Lékárně' },
        { x: -1.5, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Jde na kávu do Pekárny' },
        { x: -6.0, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Jde na přechod' },
        { x: -6.0, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Přechází silnici' },
        { x: 8.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Před Pekárnou' },
        { x: 8.5, z: -5.4, waitSec: 3.0, activity: 'shop', label: 'Kupuje kávu v Pekárně' },
        { x: 8.5, z: -0.25, waitSec: 0.2, activity: 'walk', label: 'Vrací se do Lékárny' },
        { x: 6.0, z: -0.25, waitSec: 0.3, activity: 'walk', label: 'Jde na přechod' },
        { x: 6.0, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Přechází silnici' },
        { x: -1.5, z: 8.45, waitSec: 0.3, activity: 'walk', label: 'Zpět do Lékárny' },
      ],
    },
    // 10. Caretaker — Josef (patrols clear North promenade & bus stop cleanly)
    {
      id: 9,
      name: 'Josef',
      role: 'Údržbář',
      hasDog: false,
      coatColor: 0x5c6642,
      pantsColor: 0x2d302c,
      hairColor: 0x8f9499,
      hatColor: 0x485233,
      x: -1.2,
      z: -0.25,
      yaw: Math.PI / 2,
      speed: 0,
      walkSpeed: 1.15,
      walkPhase: 1.4,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'walk',
      activityLabel: 'Obchůzka sídliště',
      waypoints: [
        { x: -13.2, z: -0.25, waitSec: 2.6, activity: 'inspect', label: 'Kontroluje osvětlení u A' },
        { x: -3.5, z: -0.25, waitSec: 2.6, activity: 'inspect', label: 'Kontroluje lavičku' },
        { x: 4.5, z: -0.25, waitSec: 3.2, activity: 'sweep', label: 'Zametá chodník před Pekárnou' },
        { x: 14.5, z: -0.25, waitSec: 2.8, activity: 'inspect', label: 'Kontroluje zastávku MHD' },
      ],
    },
    // 11. Newspaper seller — a fixed kiosk routine with subtle hand-to-hand gestures.
    {
      id: 10,
      name: 'Pan Dvořák',
      role: 'Prodejce novin',
      hasDog: false,
      coatColor: 0x6a4934,
      pantsColor: 0x34383d,
      hairColor: 0x665848,
      hatColor: 0x252b32,
      x: -20.8,
      z: -0.4,
      yaw: Math.PI,
      speed: 0,
      walkSpeed: 0.85,
      walkPhase: 0.4,
      waypointIdx: 0,
      waitTimer: 2.0,
      activity: 'sell_newspapers',
      activityLabel: 'Prodává noviny',
      waypoints: [
        { x: -20.8, z: -0.4, waitSec: 4.0, activity: 'sell_newspapers', label: 'Prodává noviny u stánku' },
      ],
    },
    // 12. Resident — Bohumila walks between a panelák entrance and the separated recycling station.
    {
      id: 11,
      name: 'Bohumila',
      role: 'Obyvatelka',
      hasDog: false,
      coatColor: 0x7d596f,
      pantsColor: 0x39404a,
      hairColor: 0x92745d,
      hatColor: 0x6a5565,
      x: -9,
      z: -37.5,
      yaw: -Math.PI / 2,
      speed: 0,
      walkSpeed: 1.08,
      walkPhase: 1.8,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'walk',
      activityLabel: 'Vychází z paneláku',
      waypoints: [
        { x: -9, z: -37.5, waitSec: 2.0, activity: 'rest', label: 'Odpočívá doma v paneláku' },
        { x: -9, z: -32.4, waitSec: 0.4, activity: 'walk', label: 'Vychází z paneláku' },
        { x: -1.5, z: -32.4, waitSec: 0.3, activity: 'walk', label: 'Jde po chodníku ke kontejnerům' },
        { x: -1.5, z: -32.4, waitSec: 4.0, activity: 'inspect', label: 'Třídí odpad u kontejnerů' },
        { x: -9, z: -32.4, waitSec: 0.4, activity: 'walk', label: 'Vrací se domů po chodníku' },
        { x: -9, z: -37.5, waitSec: 2.0, activity: 'rest', label: 'Odpočívá doma v paneláku' },
      ],
    },
    {
      id: 12,
      name: 'Růžena',
      role: 'Obyvatelka',
      hasDog: false,
      coatColor: 0x6a718b,
      pantsColor: 0x393e47,
      hairColor: 0x725440,
      hatColor: null,
      x: -44,
      z: 31.75,
      yaw: Math.PI / 2,
      speed: 0,
      walkSpeed: 1.12,
      walkPhase: 2.4,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'walk',
      activityLabel: 'Jde k recyklačním kontejnerům',
      waypoints: [
        { x: -40.2, z: 31.75, waitSec: 1.2, activity: 'inspect', label: 'Kontroluje recyklační stanoviště' },
        { x: -44, z: 31.75, waitSec: 2.6, activity: 'rest', label: 'Odpočívá před panelákem' },
      ],
    },
    {
      id: 13,
      name: 'Marek',
      role: 'Pracovník úklidu',
      hasDog: false,
      coatColor: 0x536e54,
      pantsColor: 0x343b3c,
      hairColor: 0x4c3b30,
      hatColor: 0x374c3d,
      x: 44,
      z: 31.75,
      yaw: Math.PI / 2,
      speed: 0,
      walkSpeed: 1.18,
      walkPhase: 0.7,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'walk',
      activityLabel: 'Uklízí chodník u paneláků',
      waypoints: [
        { x: 40.6, z: 31.75, waitSec: 3.2, activity: 'sweep', label: 'Zametá chodník u kontejnerů' },
        { x: 44, z: 31.75, waitSec: 1.0, activity: 'inspect', label: 'Kontroluje chodník u domu' },
      ],
    },
    {
      id: 14,
      name: 'Klára',
      role: 'Maminka s kočárkem',
      hasDog: false,
      hasStroller: true,
      coatColor: 0x9b5b67,
      pantsColor: 0x38414b,
      hairColor: 0x5a3729,
      hatColor: null,
      x: -9,
      z: 37,
      yaw: Math.PI,
      speed: 0,
      walkSpeed: 1.05,
      walkPhase: 1.1,
      waypointIdx: 1,
      waitTimer: 0,
      activity: 'rest',
      activityLabel: 'Doma v Paneláku 9',
      waypoints: [
        { x: -9, z: 37, waitSec: 2.2, activity: 'rest', label: 'Doma v Paneláku 9' },
        { x: -9, z: 31.8, waitSec: 0.5, activity: 'walk', label: 'Vychází na bezbariérový chodník' },
        { x: -2.4, z: 32.0, waitSec: 0.5, activity: 'walk', label: 'Jde s kočárkem k recyklaci' },
        { x: -2.4, z: 32.0, waitSec: 3.2, activity: 'inspect', label: 'Třídí odpad u kontejnerů' },
        { x: -9, z: 31.8, waitSec: 0.4, activity: 'walk', label: 'Vrací se s kočárkem domů' },
        { x: -9, z: 37, waitSec: 2.0, activity: 'rest', label: 'Doma v Paneláku 9' },
      ],
    },
  ];

  // 2 dogs paired with NPC #0 (Petr) and NPC #1 (Alena)
  const dogs: DogEntity[] = [
    {
      id: 0,
      ownerId: 0,
      name: 'Rex',
      bodyColor: 0x9b6b3e,
      accentColor: 0x4a2f1a,
      x: npcs[0].x + 0.9,
      z: npcs[0].z + 0.45,
      yaw: npcs[0].yaw,
      walkPhase: 0,
      tailPhase: 0,
      speed: 0,
    },
    {
      id: 1,
      ownerId: 1,
      name: 'Punťa',
      bodyColor: 0xd9cbb8,
      accentColor: 0x3b332d,
      x: npcs[1].x + 0.85,
      z: npcs[1].z - 0.45,
      yaw: npcs[1].yaw,
      walkPhase: 1.2,
      tailPhase: 2.1,
      speed: 0,
    },
  ];

  const avenueCars: CarEntity[] = [
    { id:0,bodyStyle:'skoda_105',label:'Škoda 105 L (slonová kost)',bodyColor:0xc9c5b8,x:-18,z:ROAD_EAST_LANE_Z,dir:1,speed:4.2,cruiseSpeed:4.4,wheelRot:0,braking:false,length:4.2,width:1.61,height:1.4,mass:885,wheelRadius:0.29 },
    { id:1,bodyStyle:'favorit',label:'Škoda Favorit 136 L (modrý)',bodyColor:0x2c5c8a,x:10,z:ROAD_EAST_LANE_Z,dir:1,speed:4.5,cruiseSpeed:4.6,wheelRot:0,braking:false,length:3.815,width:1.62,height:1.43,mass:900,wheelRadius:0.29 },
    { id:2,bodyStyle:'vb_120',label:'Škoda 120 L · VB',bodyColor:0xe7e0cf,x:16,z:ROAD_WEST_LANE_Z,dir:-1,speed:4.0,cruiseSpeed:4.1,wheelRot:0,braking:false,length:4.2,width:1.61,height:1.4,mass:930,wheelRadius:0.29 },
    { id:3,bodyStyle:'tatra_815',label:'Tatra 815 S1 (oranžová)',bodyColor:0xb66e35,x:-12,z:ROAD_WEST_LANE_Z,dir:-1,speed:2.8,cruiseSpeed:3.0,wheelRot:0,braking:false,length:8.1,width:2.5,height:3.25,mass:10800,wheelRadius:0.46 },
  ];
  const residentialCars: CarEntity[] = DISTRICT_TRAFFIC_ROUTES.flatMap((route, routeIndex) =>
    ([1,-1] as const).map((dir, directionIndex) => {
      const offset = dir === 1 ? route.positiveLaneOffset : route.negativeLaneOffset;
      const along = dir === 1 ? route.min + 5.5 : route.max - 5.5;
      const across = route.center + offset;
      const horizontal = route.axis === 'x';
      const bodyStyle = (routeIndex + directionIndex) % 3 === 1 ? 'favorit' : 'skoda_105';
      const colors = [0x9e5746,0x54775a,0x9b9d98,0xa9774e,0x667c91,0xb17a4f,0x6f8466,0x9b6860];
      return {
        id:4+routeIndex*2+directionIndex, bodyStyle,
        label:`${bodyStyle === 'favorit' ? 'Škoda Favorit' : 'Škoda 105'} · ${route.id.replace('residential_','').replaceAll('_',' ')} · ${dir === 1 ? 'směr +' : 'směr −'}`,
        bodyColor:colors[routeIndex],
        x:horizontal?along:across,z:horizontal?across:along,dir,
        routeId:route.id,routeAxis:route.axis,routeMin:route.min,routeMax:route.max,
        speed:3+(routeIndex%3)*0.16,cruiseSpeed:3.35+(routeIndex%3)*0.18,
        wheelRot:0,braking:false,length:bodyStyle==='favorit'?3.815:4.2,
        width:1.62,height:1.42,mass:900,wheelRadius:0.29,
      } satisfies CarEntity;
    })
  );
  const cars: CarEntity[] = [...avenueCars,...residentialCars];

  // 3 roaming/resting cats around the courtyard and shops
  const cats: CatEntity[] = [
    {
      id: 0,
      name: 'Micka',
      coatColor: 0xc47b3a,
      accentColor: 0xefe3d0,
      homeX: 6.2,
      homeZ: -2.0,
      x: 6.2,
      z: -2.0,
      yaw: 0.6,
      targetX: 7.4,
      targetZ: -1.5,
      state: 'sit',
      stateTimer: 4.0,
      walkPhase: 0,
      tailPhase: 0.4,
    },
    {
      id: 1,
      name: 'Mourek',
      coatColor: 0x26292e,
      accentColor: 0xebeef2,
      homeX: -4.9,
      homeZ: -2.1,
      x: -4.9,
      z: -2.1,
      yaw: -0.9,
      targetX: -3.9,
      targetZ: -1.9,
      state: 'walk',
      stateTimer: 3.2,
      walkPhase: 1.0,
      tailPhase: 1.9,
    },
    {
      id: 2,
      name: 'Šedivák',
      coatColor: 0x767d87,
      accentColor: 0x454b54,
      homeX: 2.8,
      homeZ: 9.5,
      x: 2.8,
      z: 9.5,
      yaw: 2.2,
      targetX: 4.1,
      targetZ: 9.2,
      state: 'nap',
      stateTimer: 5.5,
      walkPhase: 0.2,
      tailPhase: 3.1,
    },
  ];

  // 12 pigeons gathered in 3 flocks of 4 around clear sidewalk/plaza areas
  const seed = { v: worldSeed };
  const flockCenters = [
    { x: -1.2, z: -0.1 }, // clear plaza in front of Potraviny
    { x: 9.8, z: -0.2 },  // clear plaza in front of Pekárna
    { x: -9.5, z: 8.6 },  // clear south sidewalk near Panelák C
  ];
  const pigeons: PigeonEntity[] = [];
  for (let i = 0; i < 12; i++) {
    const fc = flockCenters[Math.floor(i / 4)];
    let px = fc.x;
    let pz = fc.z;
    let angle = seededRand(seed) * Math.PI * 2;
    for (let tries = 0; tries < 10; tries++) {
      angle = seededRand(seed) * Math.PI * 2;
      const dist = 0.35 + seededRand(seed) * 1.15;
      const cx = fc.x + Math.cos(angle) * dist;
      const cz = fc.z + Math.sin(angle) * dist;
      if (isPositionClear(cx, cz, 0.25, true)) {
        px = cx;
        pz = cz;
        break;
      }
    }
    pigeons.push({
      id: i,
      homeX: fc.x,
      homeZ: fc.z,
      x: px,
      y: 0,
      z: pz,
      yaw: seededRand(seed) * Math.PI * 2,
      state: i % 3 === 0 ? 'strut' : 'peck',
      stateTimer: 1.5 + seededRand(seed) * 3.0,
      wingPhase: seededRand(seed) * Math.PI * 2,
      peckPhase: seededRand(seed) * Math.PI * 2,
      orbitAngle: angle,
      orbitRadius: 2.2 + seededRand(seed) * 1.8,
      targetHeight: 2.6 + seededRand(seed) * 1.8,
      targetX: px,
      targetZ: pz,
      tint: i % 2 === 0 ? 0x828c99 : 0x6f7885,
    });
  }

  // Assign exact physical mass, radius, height, velocity & ground elevation to every model
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const spec = NPC_SPECS_BY_ID[npc.id] ?? { mass: 75, radius: 0.29, height: 1.75 };
    npc.mass = spec.mass;
    npc.radius = spec.radius;
    npc.height = spec.height;
    npc.vx = 0;
    npc.vz = 0;
    npc.y = getBaseGroundHeight(npc.x, npc.z).height;
    npc.paceScale = 0.85 + ((npc.id * 37) % 30) / 100;
    npc.paceTimer = 3.0 + (npc.id % 5) * 1.4;
    npc.spontPauseCooldown = 4.5 + (npc.id % 6) * 2.1;
    npc.routeDir = 1;
    npc.steerDriftPhase = npc.id * 1.7;
    npc.stuckTimer = 0;
    npc.detourSign = npc.id % 2 === 0 ? 1 : -1;
    npc.detourTimer = 0;
  }
  for (let i = 0; i < dogs.length; i++) {
    const dog = dogs[i];
    const spec = DOG_SPECS_BY_ID[dog.id] ?? { mass: 20, radius: 0.22, height: 0.55 };
    dog.mass = spec.mass;
    dog.radius = spec.radius;
    dog.height = spec.height;
    dog.vx = 0;
    dog.vz = 0;
    dog.y = getBaseGroundHeight(dog.x, dog.z).height;
  }
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    const spec = CAR_SPECS_BY_ID[car.id] ?? {
      mass: 1000,
      width: 1.62,
      height: 1.42,
      wheelRadius: 0.3,
      maxBrakeMu: 0.78,
    };
    car.mass = spec.mass;
    car.width = spec.width;
    car.height = spec.height;
    car.wheelRadius = spec.wheelRadius;
    car.prevSpeed = car.speed;
    car.pitch = 0;
    car.pitchVel = 0;
    car.y = 0.025; // asphalt surface elevation
  }
  for (let i = 0; i < cats.length; i++) {
    const cat = cats[i];
    cat.mass = CAT_SPEC.mass;
    cat.radius = CAT_SPEC.radius;
    cat.height = CAT_SPEC.height;
    cat.vx = 0;
    cat.vz = 0;
    cat.y = getBaseGroundHeight(cat.x, cat.z).height;
  }
  for (let i = 0; i < pigeons.length; i++) {
    const p = pigeons[i];
    p.mass = PIGEON_SPEC.mass;
    p.radius = PIGEON_SPEC.radius;
    p.height = PIGEON_SPEC.height;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.y = getBaseGroundHeight(p.x, p.z).height;
  }

  return {
    timeOfDayHours: 18.25 + (worldSeed % 3600) / 2400,
    trafficSignalTime: 0,
    npcs,
    dogs,
    cars,
    cats,
    pigeons,
  };
}

/**
 * Steps the entire living sídliště simulation forward by dt seconds.
 */
export function stepLivingWorld(
  world: LivingWorldState,
  playerX: number,
  playerZ: number,
  rawDt: number
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return;

  // Gentle simulated clock progression (1 game minute per ~4 real seconds).
  world.timeOfDayHours = (world.timeOfDayHours + dt / 240) % 24;
  world.trafficSignalTime = (world.trafficSignalTime + dt) % 28;

  const isCarThreateningCrosswalk = (px:number,pz:number,tx:number,tz:number):CarEntity|null => {
    for (const car of world.cars) {
      const axis=getCarAxis(car);
      const route=car.routeId?DISTRICT_TRAFFIC_ROUTES.find((candidate)=>candidate.id===car.routeId)??null:null;
      const center=route?.center??COURSE.road.centerZ;
      const half=(route?DISTRICT_STREETS.width:COURSE.road.width)*0.5;
      const crossings=route?.crossings??CROSSWALK_XS;
      const pAlong=axis==='x'?px:pz, tAlong=axis==='x'?tx:tz;
      const pAcross=axis==='x'?pz:px, tAcross=axis==='x'?tz:tx;
      if ((pAcross-center)*(tAcross-center)>=0) continue;
      const crossing=crossings.find(value=>Math.abs(pAlong-value)<2.5&&Math.abs(tAlong-value)<2.5);
      if (crossing===undefined) continue;
      const carAlong=getCarAlong(car),carAcross=getCarAcross(car);
      if(Math.abs(carAcross-center)>half+0.5||car.speed<=1.2)continue;
      const ahead=(crossing-carAlong)*car.dir;
      if(ahead>-car.length*0.65&&ahead<6.8)return car;
    }
    return null;
  };

  // --- 1. Step 10 NPCs with dynamic walking brain (inertia, curb wait, crowd/car/player avoidance) ---
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.waveTimer && npc.waveTimer > 0) npc.waveTimer = Math.max(0, npc.waveTimer - dt);
    if (npc.bumpTimer && npc.bumpTimer > 0) npc.bumpTimer = Math.max(0, npc.bumpTimer - dt);
    if (npc.pauseTimer && npc.pauseTimer > 0) {
      npc.pauseTimer = Math.max(0, npc.pauseTimer - dt);
      npc.speed += (0 - npc.speed) * (1 - Math.exp(-8.0 * dt));
      if (npc.lookTargetX !== undefined && npc.lookTargetZ !== undefined) {
        const ldx = npc.lookTargetX - npc.x;
        const ldz = npc.lookTargetZ - npc.z;
        if (Math.hypot(ldx, ldz) > 0.05) {
          npc.yaw = dampAngle(npc.yaw, Math.atan2(ldx, ldz), 7.5, dt);
        }
      }
      continue;
    }

    const wp = npc.waypoints[npc.waypointIdx];
    const targetBuilding = findBuildingAt(wp.x, wp.z);
    const rDir = npc.routeDir ?? 1;
    const nextWp = npc.waypoints[(npc.waypointIdx + rDir + npc.waypoints.length) % npc.waypoints.length];
    const dx = wp.x - npc.x;
    const dz = wp.z - npc.z;
    const dist = Math.hypot(dx, dz);

    // Dynamic spontaneous pause / pace / direction-change brain (never pauses on road or during obstacle detour!)
    const onRoadNow = isOnTrafficLane(npc.x, npc.z);
    const detourActive = (npc.detourTimer ?? 0) > 0;
    npc.paceTimer = (npc.paceTimer ?? 4.0) - dt;
    if (npc.paceTimer <= 0) {
      const h = Math.abs(Math.sin(world.timeOfDayHours * 371.3 + npc.id * 13.7 + npc.waypointIdx * 4.1));
      if (h < 0.32) {
        npc.paceScale = 0.62 + h * 0.45; // slow relaxed stroll
      } else if (h < 0.72) {
        npc.paceScale = 0.92 + (h - 0.32) * 0.38; // natural pace
      } else {
        npc.paceScale = 1.2 + (h - 0.72) * 0.75; // brisk hurry
      }
      npc.paceTimer = 3.2 + h * 4.5;
    }

    npc.spontPauseCooldown = (npc.spontPauseCooldown ?? 8.0) - dt;
    if (!onRoadNow && !detourActive && dist > 1.4 && npc.spontPauseCooldown <= 0) {
      const r = Math.abs(Math.sin(world.timeOfDayHours * 613.1 + npc.id * 7.9 + npc.walkPhase));
      npc.spontPauseCooldown = 7.5 + r * 9.5;
      if (r > 0.38) {
        npc.pauseTimer = 1.6 + r * 3.2;
        npc.activity = 'rest';
        npc.activityLabel = r > 0.72 ? 'Rozhlíží se kolem' : r > 0.55 ? 'Zastavil se na chvilku' : 'Prohlíží si výlohu';
        if (Math.hypot(playerX - npc.x, playerZ - npc.z) < 4.5) {
          npc.lookTargetX = playerX;
          npc.lookTargetZ = playerZ;
        } else {
          const glanceAngle = npc.yaw + (r > 0.65 ? 1.15 : -1.15);
          npc.lookTargetX = npc.x + Math.sin(glanceAngle) * 3.0;
          npc.lookTargetZ = npc.z + Math.cos(glanceAngle) * 3.0;
        }
        continue;
      }
    }

    const threat = isCarThreateningCrosswalk(npc.x,npc.z,wp.x,wp.z);
    if(threat){
      npc.speed += (0-npc.speed)*(1-Math.exp(-9.0*dt));
      npc.activity='walk';
      npc.activityLabel='Čeká na volný přechod';
      npc.yaw=dampAngle(npc.yaw,Math.atan2(threat.x-npc.x,threat.z-npc.z),6.0,dt);
      continue;
    }

    if (dist < 0.34) {
      npc.speed += (0 - npc.speed) * (1 - Math.exp(-7.5 * dt));
      npc.activity = wp.activity;
      npc.activityLabel = wp.label;
      if (npc.waitTimer <= 0) {
        npc.waitTimer = wp.waitSec;
      } else {
        npc.waitTimer -= dt;
        if (npc.waitTimer <= 0) {
          const len = npc.waypoints.length;
          npc.waypointIdx = (npc.waypointIdx + (npc.routeDir ?? 1) + len) % len;
        }
      }
      // Dynamic idle gaze: look toward shopfront, chatting neighbor, or nearby player
      const playerDist = Math.hypot(playerX - npc.x, playerZ - npc.z);
      if (playerDist < 3.4 && (wp.activity === 'chat' || wp.activity === 'rest')) {
        npc.yaw = dampAngle(npc.yaw, Math.atan2(playerX - npc.x, playerZ - npc.z), 2.8, dt);
      } else if (wp.activity === 'shop') {
        const shopYaw = wp.z < 4.4 ? Math.PI : 0;
        npc.yaw = dampAngle(npc.yaw, shopYaw, 3.2, dt);
      } else if (nextWp) {
        npc.yaw = dampAngle(npc.yaw, Math.atan2(nextWp.x - npc.x, nextWp.z - npc.z), 1.8, dt);
      }
    } else {
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const rightX = -dirZ;
      const rightZ = dirX;

      // Subtle organic path curvature + active tangent detour steering around obstacles
      npc.steerDriftPhase = (npc.steerDriftPhase ?? 0) + dt * 1.1;
      if ((npc.detourTimer ?? 0) > 0) {
        npc.detourTimer = Math.max(0, (npc.detourTimer ?? 0) - dt);
      }
      const detourPush = (npc.detourTimer ?? 0) > 0 ? (npc.detourSign ?? 1) * 1.48 : 0;
      const organicDrift = onRoadNow || detourPush !== 0 ? 0 : Math.sin(npc.steerDriftPhase) * 0.14 * Math.min(1, dist / 2.2);
      let avoidRight = organicDrift + detourPush;
      let pushX = 0;
      let pushZ = 0;
      let speedScale = 1.0;
      const goalFade = Math.min(1, Math.max(0.22, (dist - 0.25) / 1.2));

      // Dynamic NPC <-> NPC avoidance (right-hand European passing + gentle yielding)
      for (let j = 0; j < world.npcs.length; j++) {
        if (j === i) continue;
        const other = world.npcs[j];
        const ox = other.x - npc.x;
        const oz = other.z - npc.z;
        const od = Math.hypot(ox, oz);
        if (od <= 0.001 || od > 2.8) continue;

        const ahead = ox * dirX + oz * dirZ;
        const lat = ox * rightX + oz * rightZ;

        if (ahead > -0.25 && ahead < 2.65 && Math.abs(lat) < 1.28) {
          const proximity = 1 - Math.max(0, ahead) / 2.65;
          const lateralWeight = 1 - Math.abs(lat) / 1.28;
          const passSide = Math.abs(lat) > 0.16 ? (lat > 0 ? -1 : 1) : 1;
          const strength = (0.5 + proximity * 1.5) * (0.45 + lateralWeight * 0.95);
          avoidRight += passSide * strength * goalFade;

          if (ahead > 0.12 && ahead < 1.2 && Math.abs(lat) < 0.56) {
            const yieldFactor = other.speed < 0.15 ? 0.65 : npc.id % 2 === 0 ? 0.55 : 0.85;
            speedScale = Math.min(speedScale, yieldFactor);
          }
        }

        if (od < 1.18) {
          const cushion = ((1.18 - od) / 1.18) * 1.05 * goalFade;
          pushX -= (ox / od) * cushion;
          pushZ -= (oz / od) * cushion;
        }
      }

      // Dynamic NPC <-> player sidestep avoidance so NPCs politely walk around the player
      const plx = playerX - npc.x;
      const plz = playerZ - npc.z;
      const pld = Math.hypot(plx, plz);
      if (pld > 0.01 && pld < 2.15) {
        const ahead = plx * dirX + plz * dirZ;
        const lat = plx * rightX + plz * rightZ;
        if (ahead > -0.1 && ahead < 2.0 && Math.abs(lat) < 1.1) {
          const passSide = lat >= 0 ? -1 : 1;
          avoidRight += passSide * (1 - pld / 2.15) * 1.35 * goalFade;
        }
        if (pld < 0.95) {
          const push = ((0.95 - pld) / 0.95) * 1.15;
          pushX -= (plx / pld) * push;
          pushZ -= (plz / pld) * push;
        }
      }

      // Dynamic car avoidance if a car happens to be near an NPC on the road
      for (let c = 0; c < world.cars.length; c++) {
        const car = world.cars[c];
        const rx = npc.x - car.x;
        const rz = npc.z - car.z;
        const trafficHalfWidth = (car.width ?? 1.62) * 0.5;
        if (
          Math.abs(rx) < car.length * 0.65 + 1.1 &&
          Math.abs(rz) < trafficHalfWidth + (npc.radius ?? 0.29) + 0.65
        ) {
          const escapeZ = rz >= 0 ? 1 : -1;
          pushZ += escapeZ * 2.2;
          speedScale = Math.min(speedScale, 0.72);
        }
      }

      avoidRight = Math.max(-1.85, Math.min(1.85, avoidRight));
      let steerX = dirX + rightX * avoidRight + pushX;
      let steerZ = dirZ + rightZ * avoidRight + pushZ;
      const steerLen = Math.hypot(steerX, steerZ);
      if (steerLen > 0.001) {
        steerX /= steerLen;
        steerZ /= steerLen;
      } else {
        steerX = dirX;
        steerZ = dirZ;
      }

      // When the active waypoint is indoors, crowd avoidance must not slide the NPC
      // sideways along the facade. Inside the doorway approach zone, steer directly
      // through the opening; the shared collision solver still enforces the walls.
      if (targetBuilding && findBuildingAt(npc.x, npc.z)?.id !== targetBuilding.id) {
        const doorZ = targetBuilding.doorSide === 'south' ? targetBuilding.zMax : targetBuilding.zMin;
        const doorDistance = Math.hypot(npc.x - targetBuilding.doorXCenter, npc.z - doorZ);
        if (doorDistance < 2.4) {
          const approachX = targetBuilding.doorXCenter - npc.x;
          const approachZ = wp.z - npc.z;
          const approachLen = Math.hypot(approachX, approachZ) || 1;
          steerX = approachX / approachLen;
          steerZ = approachZ / approachLen;
          pushX = 0;
          pushZ = 0;
          speedScale = 1;
          npc.detourTimer = 0;
        }
      }

      const desiredYaw = Math.atan2(steerX, steerZ);
      const yawDiff = Math.abs(wrapAngle(desiredYaw - npc.yaw));
      // Natural slow-down when making sharp turns instead of sliding sideways
      const turnFactor = Math.max(0.45, Math.min(1.0, Math.cos(yawDiff * 0.65)));
      const arriveFactor = Math.min(1.0, Math.max(0.45, dist / 1.1));
      const dynPace = npc.paceScale ?? 1.0;
      const targetSpeed = npc.walkSpeed * dynPace * speedScale * turnFactor * arriveFactor;
      const accelLambda = targetSpeed > npc.speed ? 4.4 : 6.8;
      npc.speed += (targetSpeed - npc.speed) * (1 - Math.exp(-accelLambda * dt));

      const prevX = npc.x;
      const prevZ = npc.z;
      const step = Math.min(dist, npc.speed * dt);
      const npcRadius = npc.radius ?? 0.29;
      const npcDoorOpts = {
        includeCrate: true,
        allowOpenDoorFor: (b: (typeof COURSE.buildings)[number]) =>
          b.id === targetBuilding?.id || isBuildingDoorAutoOpen(b, npc.x, npc.z, BUILDING_DOOR_AUTO_OPEN_RADIUS),
      };
      // Predictive look-ahead probe so NPCs smoothly steer AROUND benches, planters, poles & corners before colliding
      const probe = resolveWorldObstacles(
        npc.x + steerX * Math.max(0.45, step * 4.0),
        npc.z + steerZ * Math.max(0.45, step * 4.0),
        prevX,
        prevZ,
        npcRadius,
        npcDoorOpts
      );
      if (probe.hit && (npc.detourTimer ?? 0) <= 0.05) {
        // Test which side (left vs right tangent) is clearer around the obstacle
        const tryR = resolveWorldObstacles(npc.x + rightX * 0.72, npc.z + rightZ * 0.72, prevX, prevZ, npcRadius, npcDoorOpts);
        const tryL = resolveWorldObstacles(npc.x - rightX * 0.72, npc.z - rightZ * 0.72, prevX, prevZ, npcRadius, npcDoorOpts);
        npc.detourSign = !tryR.hit && tryL.hit ? 1 : !tryL.hit && tryR.hit ? -1 : (npc.detourSign ?? 1);
        npc.detourTimer = 0.65;
      }

      const solved = resolveWorldObstacles(
        npc.x + steerX * step,
        npc.z + steerZ * step,
        prevX,
        prevZ,
        npcRadius,
        npcDoorOpts
      );
      let nextX = solved.x;
      let nextZ = solved.z;
      let doorwayAssist = false;
      if (targetBuilding) {
        const doorZ = targetBuilding.doorSide === 'south' ? targetBuilding.zMax : targetBuilding.zMin;
        const inwardSign = targetBuilding.doorSide === 'south' ? -1 : 1;
        const atDoor = Math.abs(npc.z - doorZ) < 0.9 && Math.abs(npc.x - targetBuilding.doorXCenter) < targetBuilding.doorOpeningHalfWidth - npcRadius * 0.35;
        if (atDoor) {
          // Keep the crossing inside the clear doorway aperture if a local crowd
          // detour or the wall solver jitters on the threshold.
          nextX = npc.x + Math.max(-step, Math.min(step, targetBuilding.doorXCenter - npc.x));
          nextZ = npc.z + inwardSign * step;
          doorwayAssist = true;
        }
      }
      npc.x = nextX;
      npc.z = nextZ;
      const movedDist = Math.hypot(npc.x - prevX, npc.z - prevZ);

      // Anti-stuck guarantee: if blocked or barely progressing, slide laterally and reroute if still stuck
      if (!doorwayAssist && (solved.hit || (step > 0.01 && movedDist < step * 0.28))) {
        npc.stuckTimer = (npc.stuckTimer ?? 0) + dt;
        const sideSign = npc.detourSign ?? 1;
        const slideStep = Math.max(0.01, step * 0.92);
        const slid = resolveWorldObstacles(
          npc.x + rightX * sideSign * slideStep,
          npc.z + rightZ * sideSign * slideStep,
          npc.x,
          npc.z,
          npcRadius,
          npcDoorOpts
        );
        npc.x = slid.x;
        npc.z = slid.z;
        npc.detourTimer = Math.max(npc.detourTimer ?? 0, 0.75);

        if ((npc.stuckTimer ?? 0) > 0.65 && (npc.stuckTimer ?? 0) < 0.72) {
          npc.detourSign = sideSign === 1 ? -1 : 1;
          npc.detourTimer = 0.95;
        } else if ((npc.stuckTimer ?? 0) >= 1.5) {
          const len = npc.waypoints.length;
          npc.waypointIdx = (npc.waypointIdx + 1) % len;
          npc.stuckTimer = 0;
          npc.detourTimer = 0;
        }
      } else {
        npc.stuckTimer = Math.max(0, (npc.stuckTimer ?? 0) - dt * 1.5);
      }

      npc.activity = npc.hasDog ? 'dog_walk' : 'walk';
      npc.activityLabel = dynPace > 1.15 ? 'Spěchá' : dynPace < 0.78 ? 'Jde zvolna' : wp.label;
      const actualMoveYaw = solved.hit && movedDist > 0.004
        ? Math.atan2(npc.x - prevX, npc.z - prevZ)
        : desiredYaw;
      npc.yaw = dampAngle(npc.yaw, actualMoveYaw, 6.8, dt);
      npc.walkPhase += dt * Math.max(0.1, movedDist / Math.max(dt, 0.001)) * 5.2;
      npc.vx = (npc.x - prevX) / Math.max(dt, 0.001);
      npc.vz = (npc.z - prevZ) / Math.max(dt, 0.001);
    }
    const bInside = findBuildingAt(npc.x, npc.z, 0.15);
    npc.insideBuildingId = bInside ? bInside.id : null;
    npc.floor = npc.floor ?? 0;
    npc.y = getBaseGroundHeight(npc.x, npc.z).height;
  }

  // Iterative mass- & size-weighted NPC separation. A single pairwise pass is
  // insufficient in a crowd: resolving A/B can push B back into C (and vice versa).
  // Alternate crowd separation with static-prop clamping so nobody is left embedded
  // in another NPC or pushed through a bench/wall while the group settles.
  const crowdIterations = 4;
  for (let pass = 0; pass < crowdIterations; pass++) {
    const doorwayUsers = new Set<number>();
    for (const npc of world.npcs) {
      const activeWaypoint = npc.waypoints[npc.waypointIdx];
      const targetBuilding = activeWaypoint ? findBuildingAt(activeWaypoint.x, activeWaypoint.z) : null;
      if (!targetBuilding || findBuildingAt(npc.x, npc.z)?.id === targetBuilding.id) continue;
      const doorZ = targetBuilding.doorSide === 'south' ? targetBuilding.zMax : targetBuilding.zMin;
      if (Math.hypot(npc.x - targetBuilding.doorXCenter, npc.z - doorZ) < 1.5) doorwayUsers.add(npc.id);
    }
    for (let i = 0; i < world.npcs.length; i++) {
      for (let j = i + 1; j < world.npcs.length; j++) {
        const a = world.npcs[i];
        const b = world.npcs[j];
        if (doorwayUsers.has(a.id) || doorwayUsers.has(b.id)) continue;
        const bA = {
          x: a.x,
          z: a.z,
          vx: a.vx ?? 0,
          vz: a.vz ?? 0,
          mass: a.mass ?? 75,
          radius: a.radius ?? 0.29,
        };
        const bB = {
          x: b.x,
          z: b.z,
          vx: b.vx ?? 0,
          vz: b.vz ?? 0,
          mass: b.mass ?? 75,
          radius: b.radius ?? 0.29,
        };
        const hit = resolveCircleImpulse(bA, bB, 0.08);
        if (hit) {
          a.x = bA.x;
          a.z = bA.z;
          a.vx = bA.vx;
          a.vz = bA.vz;
          b.x = bB.x;
          b.z = bB.z;
          b.vx = bB.vx;
          b.vz = bB.vz;
        }
      }
    }

    // Re-clamp each pass, not just at the end: static geometry must win over
    // crowd separation, and the next pass will then resolve any new contacts.
    for (let i = 0; i < world.npcs.length; i++) {
      const npc = world.npcs[i];
      const r = npc.radius ?? 0.29;
      const activeWaypoint = npc.waypoints[npc.waypointIdx];
      const targetBuilding = activeWaypoint ? findBuildingAt(activeWaypoint.x, activeWaypoint.z) : null;
      const solved = resolveWorldObstacles(npc.x, npc.z, npc.x, npc.z, r, {
        includeCrate: true,
        allowOpenDoorFor: (building) =>
          building.id === targetBuilding?.id ||
          isBuildingDoorAutoOpen(building, npc.x, npc.z, BUILDING_DOOR_AUTO_OPEN_RADIUS),
      });
      npc.x = solved.x;
      npc.z = solved.z;
      npc.y = getBaseGroundHeight(npc.x, npc.z).height;
    }
  }

  // --- 2. Step 2 leashed dogs with mass-weighted elastic leash constraint & collisions ---
  for (let i = 0; i < world.dogs.length; i++) {
    const dog = world.dogs[i];
    const owner = world.npcs[dog.ownerId];
    if (!owner) continue;

    // Desired trot spot slightly ahead and to the side of owner
    const fwdX = Math.sin(owner.yaw);
    const fwdZ = Math.cos(owner.yaw);
    const rightX = Math.cos(owner.yaw);
    const rightZ = -Math.sin(owner.yaw);
    const side = i === 0 ? 1 : -1;
    const goalX = owner.x + fwdX * 0.85 + rightX * (0.65 * side);
    const goalZ = owner.z + fwdZ * 0.85 + rightZ * (0.65 * side);

    const prevX = dog.x;
    const prevZ = dog.z;
    const dx = goalX - dog.x;
    const dz = goalZ - dog.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.08) {
      const move = Math.min(dist, Math.max(owner.walkSpeed * 1.25, dist * 2.5) * dt);
      const solved = resolveWorldObstacles(
        dog.x + (dx / dist) * move,
        dog.z + (dz / dist) * move,
        dog.x,
        dog.z,
        dog.radius ?? 0.22,
        {
          includeCrate: true,
          allowOpenDoorFor: (b) => isBuildingDoorAutoOpen(b, owner.x, owner.z, BUILDING_DOOR_AUTO_OPEN_RADIUS),
        }
      );
      dog.x = solved.x;
      dog.z = solved.z;
      dog.speed = move / Math.max(dt, 0.001);
      dog.yaw = dampAngle(dog.yaw, Math.atan2(dx, dz), 9.0, dt);
      dog.walkPhase += dt * (4.0 + dog.speed * 5.5);
    } else {
      dog.speed = 0;
      dog.yaw = dampAngle(dog.yaw, owner.yaw, 5.0, dt);
    }

    // Physical leash max-length constraint (pulls dog & owner proportionally to inverse masses!)
    const lx = dog.x - owner.x;
    const lz = dog.z - owner.z;
    const lDist = Math.hypot(lx, lz);
    if (lDist > LEASH_MAX_LENGTH) {
      const invDog = 1 / (dog.mass ?? 20);
      const invOwn = 1 / (owner.mass ?? 75);
      const invSum = invDog + invOwn;
      const stretch = lDist - LEASH_MAX_LENGTH;
      const lnx = lx / lDist;
      const lnz = lz / lDist;
      dog.x -= lnx * stretch * (invDog / invSum);
      dog.z -= lnz * stretch * (invDog / invSum);
      owner.x += lnx * stretch * (invOwn / invSum);
      owner.z += lnz * stretch * (invOwn / invSum);
    }

    // Mass-weighted Dog <-> NPC collisions
    for (let n = 0; n < world.npcs.length; n++) {
      const npc = world.npcs[n];
      const bDog = { x: dog.x, z: dog.z, vx: dog.vx ?? 0, vz: dog.vz ?? 0, mass: dog.mass ?? 20, radius: dog.radius ?? 0.22 };
      const bNpc = { x: npc.x, z: npc.z, vx: npc.vx ?? 0, vz: npc.vz ?? 0, mass: npc.mass ?? 75, radius: npc.radius ?? 0.29 };
      if (resolveCircleImpulse(bDog, bNpc, 0.14)) {
        dog.x = bDog.x; dog.z = bDog.z; dog.vx = bDog.vx; dog.vz = bDog.vz;
        npc.x = bNpc.x; npc.z = bNpc.z; npc.vx = bNpc.vx; npc.vz = bNpc.vz;
      }
    }
    const dogSolved = resolveWorldObstacles(dog.x, dog.z, dog.x, dog.z, dog.radius ?? 0.22, {
      includeCrate: true,
      allowOpenDoorFor: (b) => isBuildingDoorAutoOpen(b, owner.x, owner.z, BUILDING_DOOR_AUTO_OPEN_RADIUS),
    });
    dog.x = dogSolved.x;
    dog.z = dogSolved.z;
    dog.vx = (dog.x - prevX) / Math.max(dt, 0.001);
    dog.vz = (dog.z - prevZ) / Math.max(dt, 0.001);
    dog.y = getBaseGroundHeight(dog.x, dog.z).height;

    dog.tailPhase += dt * ((dog.petTimer && dog.petTimer > 0) ? 22.0 : dog.speed > 0.2 ? 12.0 : 5.5);
    if (dog.petTimer && dog.petTimer > 0) dog.petTimer = Math.max(0, dog.petTimer - dt);
  }

  // Dog <-> Dog mass-weighted collision
  for (let i = 0; i < world.dogs.length; i++) {
    for (let j = i + 1; j < world.dogs.length; j++) {
      const a = world.dogs[i];
      const b = world.dogs[j];
      const bA = { x: a.x, z: a.z, vx: a.vx ?? 0, vz: a.vz ?? 0, mass: a.mass ?? 20, radius: a.radius ?? 0.22 };
      const bB = { x: b.x, z: b.z, vx: b.vx ?? 0, vz: b.vz ?? 0, mass: b.mass ?? 20, radius: b.radius ?? 0.22 };
      if (resolveCircleImpulse(bA, bB, 0.16)) {
        a.x = bA.x; a.z = bA.z; b.x = bB.x; b.z = bB.z;
      }
    }
  }

  // Cooldowns for player collisions
  if (world.bumpCooldown && world.bumpCooldown > 0) {
    world.bumpCooldown = Math.max(0, world.bumpCooldown - dt);
  }
  if (world.carHitCooldown && world.carHitCooldown > 0) {
    world.carHitCooldown = Math.max(0, world.carHitCooldown - dt);
  }

  // --- 3. Signal-controlled avenue and residential traffic with connected junction turns.
  for (let i = 0; i < world.cars.length; i++) {
    const car = world.cars[i];
    if (car.honkFlash && car.honkFlash > 0) car.honkFlash = Math.max(0, car.honkFlash - dt);
    if (car.bouncePhase && car.bouncePhase > 0) car.bouncePhase = Math.max(0, car.bouncePhase - dt * 5.5);

    const axis = getCarAxis(car);
    const route = car.routeId ? DISTRICT_TRAFFIC_ROUTES.find((candidate) => candidate.id === car.routeId) ?? null : null;
    const along = getCarAlong(car);
    const across = getCarAcross(car);
    const min = car.routeMin ?? route?.min ?? -ROAD_WRAP_X;
    const max = car.routeMax ?? route?.max ?? ROAD_WRAP_X;
    const center = route?.center ?? COURSE.road.centerZ;
    const laneHalf = (car.width ?? 1.62) * 0.5;
    const spec = CAR_SPECS_BY_ID[car.id] ?? {
      mass: car.mass ?? 1000, width: car.width ?? 1.62, height: car.height ?? 1.42,
      wheelRadius: car.wheelRadius ?? 0.3, maxBrakeMu: 0.78,
    };
    const decel = computeBrakingDecel(spec.maxBrakeMu);
    const accel = 2.6 + (980 / Math.max(700, spec.mass)) * 0.9;
    const wasTurning = Boolean(car.turnState);
    const previous = car.speed;
    let brake = false;
    let emergency = false;
    let gapAllowed: number | null = null;
    let beganTurn = false;

    if (wasTurning) {
      car.braking = false;
      car.speed = Math.min(Math.max(1.7, car.cruiseSpeed * 0.68), car.speed + accel * dt * 0.6);
      advanceTrafficTurn(car, dt);
    } else {
      const aheadOf = (x: number, z: number) => {
        const a = axis === 'x' ? x : z;
        const c = axis === 'x' ? z : x;
        return { ahead: (a - along) * car.dir, lane: Math.abs(c - across) };
      };
      const checkActor = (x: number, z: number, radius: number, range: number) => {
        const actor = aheadOf(x, z);
        if (actor.ahead > 0.45 && actor.ahead < car.length * 0.5 + range && actor.lane < laneHalf + radius + 0.3) {
          brake = true;
          if (actor.ahead < car.length * 0.5 + 1.05) emergency = true;
        }
      };
      checkActor(playerX, playerZ, PLAYER_PHYSICS.radius, 4.4);
      if (!brake) for (const npc of world.npcs) { checkActor(npc.x, npc.z, npc.radius ?? 0.29, 4.2); if (brake) break; }
      if (!brake) for (const dog of world.dogs) { checkActor(dog.x, dog.z, dog.radius ?? 0.22, 3.6); if (brake) break; }
      if (!brake) for (const cat of world.cats) { checkActor(cat.x, cat.z, cat.radius ?? 0.17, 3.2); if (brake) break; }

      const crossings = route?.crossings ?? CROSSWALK_XS;
      const roadHalf = (route ? DISTRICT_STREETS.width : COURSE.road.width) * 0.5;
      if (!brake) {
        for (const crossing of crossings) {
          const ahead = (crossing - along) * car.dir;
          if (ahead <= 0.8 || ahead >= 7.2) continue;
          const inside = (x: number, z: number) => {
            const a = axis === 'x' ? x : z;
            const c = axis === 'x' ? z : x;
            return Math.abs(a - crossing) < 2.15 && Math.abs(c - center) < roadHalf + 0.8;
          };
          if (inside(playerX, playerZ) ||
            world.npcs.some((n) => inside(n.x, n.z)) ||
            world.dogs.some((d) => inside(d.x, d.z))) {
            brake = true;
            if (ahead < 2.4) emergency = true;
            break;
          }
        }
      }

      const signalCrossings = axis === 'x' ? DISTRICT_STREETS.vertical : crossings;
      let nextSignal: { crossing: number; ahead: number } | null = null;
      for (const crossing of signalCrossings) {
        const ahead = (crossing - along) * car.dir;
        if (ahead > 0.25 && ahead < 12 && (!nextSignal || ahead < nextSignal.ahead)) {
          nextSignal = { crossing, ahead };
        }
      }
      if (!brake && nextSignal) {
        const signal = getTrafficSignalState(axis, world.trafficSignalTime);
        const stoppingDistance = (car.speed * car.speed) / (2 * decel) + car.length * 0.5 + 1.7;
        if (signal === 'red' || (signal === 'amber' && nextSignal.ahead > stoppingDistance)) {
          if (nextSignal.ahead <= Math.max(9, stoppingDistance + 1.2)) {
            brake = true;
            if (nextSignal.ahead < stoppingDistance + 0.45) emergency = true;
          }
        }
      }

      if (!brake && axis === 'z' && route) {
        for (const crossingZ of crossings) {
          const ahead = (crossingZ - along) * car.dir;
          if (ahead <= 0.6 || ahead >= 7.5) continue;
          const conflict = world.cars.some((other) => {
            if (other.id === car.id || other.turnState || getCarAxis(other) !== 'x' || other.speed < 0.35) return false;
            const otherRoute = other.routeId ? DISTRICT_TRAFFIC_ROUTES.find((c) => c.id === other.routeId) ?? null : null;
            const otherCenter = otherRoute?.center ?? COURSE.road.centerZ;
            return Math.abs(otherCenter - crossingZ) < 0.1 &&
              Math.abs(other.x - route.center) < other.length * 0.5 + 3.2 &&
              Math.abs(other.z - crossingZ) < 2;
          });
          if (conflict) { brake = true; if (ahead < 2.2) emergency = true; break; }
        }
      }

      const span = Math.max(1, max - min);
      const wrapped = (from: number, to: number) => {
        let d = (to - from) * car.dir;
        if (d < -span * 0.5) d += span;
        if (d > span * 0.5) d -= span;
        return d;
      };
      for (let j = 0; j < world.cars.length; j++) {
        if (j === i) continue;
        const other = world.cars[j];
        if (other.turnState || getCarAxis(other) !== axis || getRouteKey(other) !== getRouteKey(car) ||
          other.dir !== car.dir || Math.abs(getCarAcross(other) - across) > 1.45) continue;
        const minGap = (car.length + other.length) * 0.5 + 2.2;
        const distance = wrapped(along, getCarAlong(other));
        if (distance > 0 && distance < minGap + 6) {
          brake = true;
          if (distance <= minGap) { emergency = true; gapAllowed = distance - minGap; }
        }
      }

      car.braking = brake;
      if (brake) car.speed = Math.max(0, car.speed - decel * (emergency ? 1.15 : 0.72) * dt);
      else car.speed = Math.min(car.cruiseSpeed, car.speed + accel * dt);
      if (emergency && gapAllowed !== null && gapAllowed <= 0) car.speed = 0;

      if (!brake && nextSignal && nextSignal.ahead <= 2.05 &&
        getTrafficSignalState(axis, world.trafficSignalTime) === 'green') {
        const junctionX = axis === 'x' ? nextSignal.crossing : center;
        const junctionZ = axis === 'x' ? center : nextSignal.crossing;
        const intent = getTrafficTurnIntent(car.id, axis, car.dir, junctionX, junctionZ);
        if (intent) {
          const turn = createTrafficTurnState(car, axis, center, nextSignal.crossing, intent);
          if (turn) {
            car.turnState = turn;
            car.x = turn.p0X;
            car.z = turn.p0Z;
            beganTurn = true;
            car.braking = false;
            car.speed = Math.min(car.speed, Math.max(1.7, car.cruiseSpeed * 0.68));
          }
        }
      }

      if (car.turnState) advanceTrafficTurn(car, dt);
      else {
        const movement = car.dir * car.speed * dt;
        if (axis === 'x') car.x += movement;
        else car.z += movement;
        car.velocityX = undefined;
        car.velocityZ = undefined;
        car.headingYaw = undefined;
      }
    }

    const acceleration = (car.speed - previous) / Math.max(dt, 0.001);
    const targetPitch = Math.max(-0.048, Math.min(0.036, acceleration * 0.0055));
    car.pitchVel = (car.pitchVel ?? 0) + (36 * (targetPitch - (car.pitch ?? 0)) - 7.5 * (car.pitchVel ?? 0)) * dt;
    car.pitch = (car.pitch ?? 0) + car.pitchVel * dt;
    car.prevSpeed = previous;
    car.wheelRot += (car.speed * dt) / (car.wheelRadius ?? 0.3);
    car.y = 0.025;

    const velocity = getCarVelocity(car);
    const carYaw = getCarYaw(car);
    const box = {
      x: car.x, z: car.z,
      halfLen: car.length * 0.5, halfWidth: laneHalf,
      vx: velocity.vx, vz: velocity.vz,
      mass: car.mass ?? spec.mass, yaw: carYaw,
    };
    for (const npc of world.npcs) {
      const body = { x: npc.x, z: npc.z, vx: npc.vx ?? 0, vz: npc.vz ?? 0, mass: npc.mass ?? 75, radius: npc.radius ?? 0.29 };
      if (resolveMovingAabbVsCircle(body, box, 0.18)) {
        npc.x = body.x; npc.z = body.z; npc.vx = body.vx; npc.vz = body.vz; npc.bumpTimer = 0.65;
        const forwardX = Math.cos(carYaw);
        const forwardZ = -Math.sin(carYaw);
        car.speed = Math.max(0, box.vx * forwardX + box.vz * forwardZ);
      }
    }
    for (const dog of world.dogs) {
      const body = { x: dog.x, z: dog.z, vx: dog.vx ?? 0, vz: dog.vz ?? 0, mass: dog.mass ?? 20, radius: dog.radius ?? 0.22 };
      if (resolveMovingAabbVsCircle(body, box, 0.22)) { dog.x = body.x; dog.z = body.z; dog.vx = body.vx; dog.vz = body.vz; }
    }
    for (const cat of world.cats) {
      const body = { x: cat.x, z: cat.z, vx: cat.vx ?? 0, vz: cat.vz ?? 0, mass: cat.mass ?? 4.5, radius: cat.radius ?? 0.17 };
      if (resolveMovingAabbVsCircle(body, box, 0.25)) { cat.x = body.x; cat.z = body.z; cat.vx = body.vx; cat.vz = body.vz; }
    }

    if (!wasTurning && !beganTurn && !car.turnState) {
      const next = getCarAlong(car);
      const blocked = (target: number) => world.cars.some((other) =>
        other.id !== car.id && !other.turnState && getCarAxis(other) === axis &&
        getRouteKey(other) === getRouteKey(car) && other.dir === car.dir &&
        Math.abs(getCarAcross(other) - across) <= 1.45 &&
        Math.abs(getCarAlong(other) - target) < 8.5
      );
      if (car.dir === 1 && next > max) {
        if (!blocked(min)) { if (axis === 'x') car.x = min; else car.z = min; }
        else car.speed = 0;
      } else if (car.dir === -1 && next < min) {
        if (!blocked(max)) { if (axis === 'x') car.x = max; else car.z = max; }
        else car.speed = 0;
      }
    }
  }

  // --- 4. Step 3 cats (sit, nap, gentle prowl around clear home anchor with full collision) ---
  for (let i = 0; i < world.cats.length; i++) {
    const cat = world.cats[i];
    if (cat.petTimer && cat.petTimer > 0) cat.petTimer = Math.max(0, cat.petTimer - dt);
    cat.stateTimer -= dt;
    cat.tailPhase += dt * ((cat.petTimer && cat.petTimer > 0) ? 10.0 : cat.state === 'walk' ? 4.2 : 2.1);

    if (cat.state === 'walk') {
      const dx = cat.targetX - cat.x;
      const dz = cat.targetZ - cat.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.14 || cat.stateTimer <= 0) {
        cat.state = (i + Math.floor(world.timeOfDayHours * 10)) % 2 === 0 ? 'sit' : 'nap';
        cat.stateTimer = 3.5 + (i % 3) * 1.4;
      } else {
        const s = Math.min(d, 0.72 * dt);
        const solved = resolveWorldObstacles(
          cat.x + (dx / d) * s,
          cat.z + (dz / d) * s,
          cat.x,
          cat.z,
          0.22,
          { includeCrate: true }
        );
        cat.x = solved.x;
        cat.z = solved.z;
        if (solved.hit) {
          // Hit an obstacle — calmly rest instead of pushing against wall
          cat.state = 'sit';
          cat.stateTimer = 2.0;
        } else {
          cat.yaw = dampAngle(cat.yaw, Math.atan2(dx, dz), 6.5, dt);
          cat.walkPhase += dt * 7.5;
        }
      }
    } else if (cat.stateTimer <= 0) {
      let chosenX = cat.homeX;
      let chosenZ = cat.homeZ;
      for (let attempt = 0; attempt < 8; attempt++) {
        const a = cat.tailPhase * 1.7 + i * 2.1 + attempt * 0.9;
        const tx = cat.homeX + Math.cos(a) * 1.5;
        const tz = cat.homeZ + Math.sin(a) * 0.75;
        if (isPositionClear(tx, tz, 0.28, true)) {
          chosenX = tx;
          chosenZ = tz;
          break;
        }
      }
      cat.targetX = chosenX;
      cat.targetZ = chosenZ;
      cat.state = 'walk';
      cat.stateTimer = 4.2;
    }

    // Mass-weighted Cat <-> NPC / Dog / Cat collisions
    for (let n = 0; n < world.npcs.length; n++) {
      const npc = world.npcs[n];
      const bCat = { x: cat.x, z: cat.z, vx: cat.vx ?? 0, vz: cat.vz ?? 0, mass: cat.mass ?? 4.5, radius: cat.radius ?? 0.17 };
      const bNpc = { x: npc.x, z: npc.z, vx: npc.vx ?? 0, vz: npc.vz ?? 0, mass: npc.mass ?? 75, radius: npc.radius ?? 0.29 };
      if (resolveCircleImpulse(bCat, bNpc, 0.12)) {
        cat.x = bCat.x; cat.z = bCat.z; cat.vx = bCat.vx; cat.vz = bCat.vz;
        npc.x = bNpc.x; npc.z = bNpc.z;
      }
    }
    for (let d = 0; d < world.dogs.length; d++) {
      const dog = world.dogs[d];
      const bCat = { x: cat.x, z: cat.z, vx: cat.vx ?? 0, vz: cat.vz ?? 0, mass: cat.mass ?? 4.5, radius: cat.radius ?? 0.17 };
      const bDog = { x: dog.x, z: dog.z, vx: dog.vx ?? 0, vz: dog.vz ?? 0, mass: dog.mass ?? 20, radius: dog.radius ?? 0.22 };
      if (resolveCircleImpulse(bCat, bDog, 0.16)) {
        cat.x = bCat.x; cat.z = bCat.z; dog.x = bDog.x; dog.z = bDog.z;
      }
    }
    const cs = resolveWorldObstacles(cat.x, cat.z, cat.x, cat.z, cat.radius ?? 0.17, { includeCrate: true });
    cat.x = cs.x;
    cat.z = cs.z;
    cat.y = getBaseGroundHeight(cat.x, cat.z).height;
  }

  // Cat <-> Cat separation
  for (let i = 0; i < world.cats.length; i++) {
    for (let j = i + 1; j < world.cats.length; j++) {
      const a = world.cats[i];
      const b = world.cats[j];
      const bA = { x: a.x, z: a.z, vx: a.vx ?? 0, vz: a.vz ?? 0, mass: a.mass ?? 4.5, radius: a.radius ?? 0.17 };
      const bB = { x: b.x, z: b.z, vx: b.vx ?? 0, vz: b.vz ?? 0, mass: b.mass ?? 4.5, radius: b.radius ?? 0.17 };
      if (resolveCircleImpulse(bA, bB, 0.14)) {
        a.x = bA.x; a.z = bA.z; b.x = bB.x; b.z = bB.z;
      }
    }
  }

  // Final crowd settle after dogs, traffic and cats have all applied impulses.
  // This prevents a late animal/vehicle contact from re-stacking pedestrians.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < world.npcs.length; i++) {
      for (let j = i + 1; j < world.npcs.length; j++) {
        const a = world.npcs[i];
        const b = world.npcs[j];
        const bA = {
          x: a.x, z: a.z, vx: a.vx ?? 0, vz: a.vz ?? 0,
          mass: a.mass ?? 75, radius: a.radius ?? 0.29,
        };
        const bB = {
          x: b.x, z: b.z, vx: b.vx ?? 0, vz: b.vz ?? 0,
          mass: b.mass ?? 75, radius: b.radius ?? 0.29,
        };
        if (resolveCircleImpulse(bA, bB, 0.06)) {
          a.x = bA.x; a.z = bA.z; a.vx = bA.vx; a.vz = bA.vz;
          b.x = bB.x; b.z = bB.z; b.vx = bB.vx; b.vz = bB.vz;
        }
      }
    }
    for (const npc of world.npcs) {
      const activeWaypoint = npc.waypoints[npc.waypointIdx];
      const targetBuilding = activeWaypoint ? findBuildingAt(activeWaypoint.x, activeWaypoint.z) : null;
      const solved = resolveWorldObstacles(
        npc.x,
        npc.z,
        npc.x,
        npc.z,
        npc.radius ?? 0.29,
        {
          includeCrate: true,
          allowOpenDoorFor: (building) =>
            building.id === targetBuilding?.id ||
            isBuildingDoorAutoOpen(building, npc.x, npc.z, BUILDING_DOOR_AUTO_OPEN_RADIUS),
        }
      );
      npc.x = solved.x;
      npc.z = solved.z;
      npc.y = getBaseGroundHeight(npc.x, npc.z).height;
    }
  }

  // --- 5. Step 12 pigeons (realistic flock AI: multi-threat scatter, chain startle, bank turns, separation) ---
  const pickClearPigeonSpot = (homeX: number, homeZ: number, seedAngle: number): { x: number; z: number } => {
    for (let attempt = 0; attempt < 14; attempt++) {
      const a = seedAngle + attempt * 0.78;
      const r = 0.55 + ((attempt * 0.39) % 1.45);
      const tx = homeX + Math.cos(a) * r;
      const tz = homeZ + Math.sin(a) * r;
      // Avoid every shared carriageway, including north/south connector streets.
      if (isOnTrafficLane(tx, tz)) continue;
      if (isPositionClear(tx, tz, 0.28, true)) {
        return { x: tx, z: tz };
      }
    }
    return { x: homeX, z: homeZ };
  };

  // Detect fresh startle triggers (player, dogs, fast cars, close NPCs) + chain-scatter nearby flockmates
  const startledFlags = new Uint8Array(world.pigeons.length);
  const fleeDirX = new Float32Array(world.pigeons.length);
  const fleeDirZ = new Float32Array(world.pigeons.length);
  for (let i = 0; i < world.pigeons.length; i++) {
    const p = world.pigeons[i];
    let threatX = 0;
    let threatZ = 0;
    let triggered = false;

    const pdx = p.x - playerX;
    const pdz = p.z - playerZ;
    const pd = Math.hypot(pdx, pdz);
    if (pd < 2.65) {
      triggered = true;
      threatX += pd > 0.01 ? pdx / pd : 1;
      threatZ += pd > 0.01 ? pdz / pd : 0;
    }

    for (let d = 0; d < world.dogs.length; d++) {
      const dx = p.x - world.dogs[d].x;
      const dz = p.z - world.dogs[d].z;
      const dd = Math.hypot(dx, dz);
      if (dd < 2.45) {
        triggered = true;
        threatX += dd > 0.01 ? dx / dd : 0;
        threatZ += dd > 0.01 ? dz / dd : 1;
      }
    }

    for (let c = 0; c < world.cars.length; c++) {
      const car = world.cars[c];
      if (car.speed < 0.8) continue;
      const cx = p.x - car.x;
      const cz = p.z - car.z;
      if (Math.abs(cx) < car.length * 0.6 + 2.2 && Math.abs(cz) < 2.3) {
        triggered = true;
        threatZ += cz >= 0 ? 1.2 : -1.2;
      }
    }

    for (let n = 0; n < world.npcs.length; n++) {
      const npc = world.npcs[n];
      if (npc.speed < 0.5) continue;
      const nx = p.x - npc.x;
      const nz = p.z - npc.z;
      const nd = Math.hypot(nx, nz);
      if (nd < 1.35) {
        triggered = true;
        threatX += nd > 0.01 ? nx / nd : 1;
        threatZ += nd > 0.01 ? nz / nd : 0;
      }
    }

    if (triggered) {
      startledFlags[i] = 1;
      const tl = Math.hypot(threatX, threatZ) || 1;
      fleeDirX[i] = threatX / tl;
      fleeDirZ[i] = threatZ / tl;
    }
  }

  // Flock chain reaction: startled pigeon spooks nearby flockmates within 1.8m
  for (let i = 0; i < world.pigeons.length; i++) {
    if (!startledFlags[i]) continue;
    const src = world.pigeons[i];
    for (let j = 0; j < world.pigeons.length; j++) {
      if (startledFlags[j]) continue;
      const mate = world.pigeons[j];
      if (Math.hypot(mate.x - src.x, mate.z - src.z) < 1.85) {
        startledFlags[j] = 1;
        fleeDirX[j] = fleeDirX[i];
        fleeDirZ[j] = fleeDirZ[i];
      }
    }
  }

  for (let i = 0; i < world.pigeons.length; i++) {
    const p = world.pigeons[i];
    if (startledFlags[i] && p.state !== 'fly') {
      p.state = 'fly';
      p.stateTimer = 3.0 + (i % 4) * 0.55;
      p.fleeDx = fleeDirX[i];
      p.fleeDz = fleeDirZ[i];
      p.targetHeight = 3.6 + (i % 3) * 0.75;
      const landSpot = pickClearPigeonSpot(p.homeX, p.homeZ, p.orbitAngle + i * 1.15);
      p.targetX = landSpot.x;
      p.targetZ = landSpot.z;
    }

    if (p.state === 'fly') {
      p.stateTimer -= dt;
      p.orbitAngle += dt * (1.15 + (i % 3) * 0.16);
      p.wingPhase += dt * 24.0;
      const descending = p.stateTimer <= 1.15;
      const gx = descending
        ? (p.targetX ?? p.homeX)
        : p.homeX + (p.fleeDx ?? 0) * 1.6 + Math.cos(p.orbitAngle) * p.orbitRadius;
      const gz = descending
        ? (p.targetZ ?? p.homeZ)
        : p.homeZ + (p.fleeDz ?? 0) * 1.4 + Math.sin(p.orbitAngle) * p.orbitRadius;
      const landGroundY = getBaseGroundHeight(p.x, p.z).height;
      const gy = descending ? landGroundY : p.targetHeight;
      const dx = gx - p.x;
      const dz = gz - p.z;
      const horizD = Math.hypot(dx, dz);

      // Horizontal aerodynamic thrust & drag
      p.vx = (p.vx ?? 0) + (dx * 3.2 - (p.vx ?? 0) * 2.4) * dt;
      p.vz = (p.vz ?? 0) + (dz * 3.2 - (p.vz ?? 0) * 2.4) * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      // Vertical physics: real Earth gravity (-9.81 m/s²) opposed by aerodynamic wing lift
      const heightErr = gy - p.y;
      const desiredLift = descending
        ? Math.max(0.2, Math.min(11.8, -EARTH_GRAVITY + heightErr * 3.2 - (p.vy ?? 0) * 3.0))
        : Math.max(4.0, Math.min(20.0, -EARTH_GRAVITY + heightErr * 6.5 - (p.vy ?? 0) * 3.4));
      p.vy = (p.vy ?? 0) + (EARTH_GRAVITY + desiredLift) * dt;
      p.y += p.vy * dt;

      if (p.y < landGroundY) {
        p.y = landGroundY;
        p.vy = 0;
      }

      if (horizD > 0.08) {
        const targetYaw = Math.atan2(dx, dz);
        const turnErr = wrapAngle(targetYaw - p.yaw);
        p.bankAngle = (p.bankAngle ?? 0) + (Math.max(-0.48, Math.min(0.48, -turnErr * 0.65)) - (p.bankAngle ?? 0)) * (1 - Math.exp(-6.0 * dt));
        p.yaw = dampAngle(p.yaw, targetYaw, 6.2, dt);
      }
      if (p.stateTimer <= 0 && p.y <= landGroundY + 0.12) {
        const solved = resolveWorldObstacles(p.x, p.z, p.x, p.z, p.radius ?? 0.12, { includeCrate: true });
        p.x = solved.x;
        p.z = solved.z;
        p.y = getBaseGroundHeight(p.x, p.z).height;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        p.bankAngle = 0;
        p.state = 'peck';
        p.stateTimer = 2.0 + (i % 4) * 0.7;
      }
    } else {
      p.y = getBaseGroundHeight(p.x, p.z).height;
      p.vy = 0;
      p.bankAngle = 0;
      p.stateTimer -= dt;
      p.peckPhase += dt * (p.state === 'peck' ? 6.8 : 8.5);

      if (p.state === 'strut') {
        const tx = p.targetX ?? p.homeX;
        const tz = p.targetZ ?? p.homeZ;
        const dx = tx - p.x;
        const dz = tz - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.14 || p.stateTimer <= 0) {
          p.state = 'peck';
          p.stateTimer = 1.8 + (i % 4) * 0.65;
        } else {
          const step = Math.min(dist, 0.52 * dt);
          const previousX = p.x;
          const previousZ = p.z;
          const solved = resolveWorldObstacles(
            p.x + (dx / dist) * step,
            p.z + (dz / dist) * step,
            p.x,
            p.z,
            0.2,
            { includeCrate: true }
          );
          p.x = solved.x;
          p.z = solved.z;
          if (solved.hit || isOnTrafficLane(p.x, p.z)) {
            p.x = previousX;
            p.z = previousZ;
            const safe = pickClearPigeonSpot(p.homeX, p.homeZ, p.peckPhase + i * 1.4);
            p.targetX = safe.x;
            p.targetZ = safe.z;
            p.state = 'peck';
            p.stateTimer = 1.5;
          } else {
            p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 5.6, dt);
          }
        }
      } else if (p.stateTimer <= 0) {
        const nextSpot = pickClearPigeonSpot(p.homeX, p.homeZ, p.peckPhase + i * 1.6);
        p.targetX = nextSpot.x;
        p.targetZ = nextSpot.z;
        p.state = 'strut';
        p.stateTimer = 1.8 + (i % 3) * 0.65;
      }
    }
  }

  // Keep grounded pigeons cleanly separated so they never overlap into a single blob
  for (let i = 0; i < world.pigeons.length; i++) {
    const a = world.pigeons[i];
    if (a.state === 'fly') continue;
    for (let j = i + 1; j < world.pigeons.length; j++) {
      const b = world.pigeons[j];
      if (b.state === 'fly') continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      const minSep = 0.34;
      if (d > 0.001 && d < minSep) {
        const push = (minSep - d) * 0.45;
        const nx = dx / d;
        const nz = dz / d;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;
      }
    }
  }
}

export function findNearestNpc(
  world: LivingWorldState,
  x: number,
  z: number,
  maxDist = 3.2
): NpcEntity | null {
  let best: NpcEntity | null = null;
  let bestD = maxDist;
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    const d = Math.hypot(npc.x - x, npc.z - z);
    if (d < bestD) {
      bestD = d;
      best = npc;
    }
  }
  return best;
}

export function formatWorldClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const NPC_DIALOGUES: Record<number, string[]> = {
  0: [
    'Petr: „Rex zase táhne na přechod, v tom dešti se mu domů nechce!“',
    'Petr: „Dobrý večer! Jestli jdeš do Pekárny, mají ještě teplé rohlíky.“',
  ],
  1: [
    'Alena: „Punťa je dneska nějaký rozdivočelý, asi cítí změnu tlaku.“',
    'Alena: „Pozor na kaluže na silnici, auta tu občas šplíchají.“',
  ],
  2: [
    'Paní Nováková: „Ach, za mých mladých let svítily lampy ještě jasněji.“',
    'Paní Nováková: „Mléko v Potravinách zdražilo, no co se dá dělat…“',
  ],
  3: [
    'Tomáš: „Čau! Nestíhám tramvaj, jen skáču do Lékárny pro kapky.“',
    'Tomáš: „Tohle sídliště má večer fakt zvláštní atmosféru, viď?“',
  ],
  4: [
    'Eva: „Ahoj! Koupila jsem poslední makovec, snad to doma stačí.“',
    'Eva: „Zase začalo drobně mrholit, radši pojď pod střechu.“',
  ],
  5: [
    'Karel: „Těbůh, sousede! Po šichtě to nejlepší — klid a čerstvý chleba.“',
    'Karel: „Ta žlutá stodvacítka pořád jezdí jako hodinky!“',
  ],
  6: [
    'Jana: „Dobrý večer! Ráno v pět už pečeme první várku housek.“',
    'Jana: „Venku se krásně ochladilo, vůně pečiva je cítit až na roh.“',
  ],
  7: [
    'Martin: „Doručuju dopisy i za deště… no jo, pošta musí chodit!“',
    'Martin: „V Paneláku D zase nefunguje zvonek u třetího patra.“',
  ],
  8: [
    'Lucie: „Zavíráme za chvilku, kdybys něco potřeboval do Lékárny.“',
    'Lucie: „Mňau, Micka zase sedí u výlohy a čeká na pohlazení.“',
  ],
  9: [
    'Josef: „Hlídám lampy na dvoře, ta u přechodu dneska lehce poblikává.“',
    'Josef: „Když je mokro, dávej bacha na skluz u chodníku!“',
  ],
};

const NPC_BUMP_LINES = [
  '„Pardon!“',
  '„Jé, dávej bacha, sousede!“',
  '„Au, moje taška!“',
  '„Klidně, jen ne do louže!“',
  '„Těbůh, spěcháš někam?“',
];

const NPC_PUNCH_LINES = [
  '„Hej! Co to děláš?!“',
  '„Klid, sousede, bez rukou!“',
  '„Zavolejte někdo údržbáře!“',
  '„Au! To nebylo hezký!“',
];

/**
 * Resolves solid physical collisions between the player character, NPCs, dogs,
 * cats, and cars. Returns any triggered audio/toast events for feedback.
 */
export function resolveLivingWorldCollisions(
  world: LivingWorldState,
  player: LivingPlayerRef,
  dt: number
): LivingWorldEvent[] {
  const events: LivingWorldEvent[] = [];
  if (player.isIndoor) return events;

  const pSpeed = Math.hypot(player.vx, player.vz);

  // 1. Player <-> NPC mass-weighted solid cylinder collision + momentum transfer
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    const bP = {
      x: player.x,
      z: player.z,
      vx: player.vx,
      vz: player.vz,
      mass: PLAYER_PHYSICS.mass,
      radius: PLAYER_PHYSICS.radius,
    };
    const bN = {
      x: npc.x,
      z: npc.z,
      vx: npc.vx ?? 0,
      vz: npc.vz ?? 0,
      mass: npc.mass ?? 75,
      radius: npc.radius ?? 0.29,
    };
    const hit = resolveCircleImpulse(bP, bN, 0.14);
    if (hit) {
      player.x = bP.x;
      player.z = bP.z;
      player.vx = bP.vx;
      player.vz = bP.vz;
      npc.x = bN.x;
      npc.z = bN.z;
      npc.vx = bN.vx;
      npc.vz = bN.vz;

      if ((world.bumpCooldown ?? 0) <= 0 && (pSpeed > 1.6 || npc.speed > 0.3 || hit.impactSpeed > 1.2)) {
        world.bumpCooldown = 1.25;
        npc.pauseTimer = Math.max(npc.pauseTimer ?? 0, 1.35);
        npc.bumpTimer = 0.55;
        npc.lookTargetX = player.x;
        npc.lookTargetZ = player.z;
        const line = NPC_BUMP_LINES[(i + Math.floor(world.timeOfDayHours * 100)) % NPC_BUMP_LINES.length];
        events.push({
          tag: 'BumpSoft',
          text: `${npc.name}: ${line}`,
          x: npc.x,
          y: 1.2,
          z: npc.z,
        });
      }
    }
  }

  // 2. Player <-> Dog mass-weighted collision (dog 16–28 kg yields more than 78 kg player)
  for (let i = 0; i < world.dogs.length; i++) {
    const dog = world.dogs[i];
    if (player.y > (dog.height ?? 0.6) + 0.12) continue;
    const bP = { x: player.x, z: player.z, vx: player.vx, vz: player.vz, mass: PLAYER_PHYSICS.mass, radius: PLAYER_PHYSICS.radius };
    const bD = { x: dog.x, z: dog.z, vx: dog.vx ?? 0, vz: dog.vz ?? 0, mass: dog.mass ?? 20, radius: dog.radius ?? 0.22 };
    if (resolveCircleImpulse(bP, bD, 0.18)) {
      player.x = bP.x; player.z = bP.z; player.vx = bP.vx; player.vz = bP.vz;
      dog.x = bD.x; dog.z = bD.z; dog.vx = bD.vx; dog.vz = bD.vz;
    }
  }

  // 3. Player <-> Cat mass-weighted collision (cat 4.5 kg yields ~95% against 78 kg adult)
  for (let i = 0; i < world.cats.length; i++) {
    const cat = world.cats[i];
    if (player.y > (cat.height ?? 0.28) + 0.14) continue;
    const bP = { x: player.x, z: player.z, vx: player.vx, vz: player.vz, mass: PLAYER_PHYSICS.mass, radius: PLAYER_PHYSICS.radius };
    const bC = { x: cat.x, z: cat.z, vx: cat.vx ?? 0, vz: cat.vz ?? 0, mass: cat.mass ?? 4.5, radius: cat.radius ?? 0.17 };
    if (resolveCircleImpulse(bP, bC, 0.15)) {
      player.x = bP.x; player.z = bP.z; player.vx = bP.vx; player.vz = bP.vz;
      cat.x = bC.x; cat.z = bC.z; cat.vx = bC.vx; cat.vz = bC.vz;
    }
  }

  // 4. Player <-> Car solid mass-weighted AABB collision (890–1220 kg vehicle vs 78 kg player)
  for (let i = 0; i < world.cars.length; i++) {
    const car = world.cars[i];
    const carTop = (car.y ?? 0.025) + (car.height ?? 1.42);
    // All 4 cars are grounded solid vehicles (jump clear above roof height to hop onto/over roof)
    if (player.y > carTop - 0.16) continue;

    const carVelocity = getCarVelocity(car);
    const carBox = {
      x: car.x, z: car.z,
      halfLen: car.length * 0.5, halfWidth: (car.width ?? 1.62) * 0.5,
      vx: carVelocity.vx, vz: carVelocity.vz,
      mass: car.mass ?? 1000, yaw: getCarYaw(car),
    };
    const bP = {
      x: player.x,
      z: player.z,
      vx: player.vx,
      vz: player.vz,
      mass: PLAYER_PHYSICS.mass,
      radius: PLAYER_PHYSICS.radius,
    };
    const hit = resolveMovingAabbVsCircle(bP, carBox, 0.25);
    if (!hit) continue;

    const movingHard = car.speed >= 2.2;
    player.x = bP.x;
    player.z = bP.z;
    // Clamp knockback speed safely while preserving directional mass-impulse feel
    player.vx = Math.max(-7.5, Math.min(7.5, bP.vx));
    player.vz = Math.max(-6.0, Math.min(6.0, bP.vz));

    if (movingHard && (world.carHitCooldown ?? 0) <= 0) {
      world.carHitCooldown = 1.4;
      const wasFast = car.speed >= 3.4;
      // Apply realistic brake impulse without teleport-stopping a 1-ton car
      const spec = CAR_SPECS_BY_ID[car.id] ?? { mass: 1000, width: 1.62, height: 1.42, wheelRadius: 0.3, maxBrakeMu: 0.78 };
      car.speed = Math.max(0, car.speed - computeBrakingDecel(spec.maxBrakeMu) * 0.22);
      car.braking = true;
      car.honkFlash = 0.9;
      car.bouncePhase = Math.PI * 1.4;
      car.pitchVel = (car.pitchVel ?? 0) - 0.55;
      player.cameraTrauma = Math.min(1, player.cameraTrauma + (wasFast ? 0.75 : 0.45));
      if (wasFast && player.onKnockdown) {
        player.onKnockdown();
      }
      events.push({
        tag: 'CarHit',
        text: `${car.label}: TÚÚT! Brzdí!`,
        x: player.x,
        y: 0.9,
        z: player.z,
      });
    } else if (dt > 0 && car.speed < 0.5 && (world.carHitCooldown ?? 0) <= 0) {
      const axis = getCarAxis(car);
      const frontDelta = axis === 'x' ? (player.x - car.x) * car.dir : (player.z - car.z) * car.dir;
      const laneDelta = axis === 'x' ? Math.abs(player.z - car.z) : Math.abs(player.x - car.x);
      const frontHit = frontDelta > car.length * 0.35;
      if (frontHit && laneDelta < 1.1) {
        world.carHitCooldown = 2.6;
        car.honkFlash = 0.45;
        events.push({
          tag: 'CarHonk',
          text: `${car.label}: „Túút, uhni prosím z cesty!“`,
          x: car.x,
          y: 0.9,
          z: car.z,
        });
      }
    }
  }

  // Final solid safety clamp so NPC bumps or car knockback NEVER shove entities into walls, benches, or cars!
  // Match stepLocomotion's open-door predicate so approaching a doorway isn't re-blocked after stepLocomotion opens it.
  const playerSolved = resolveWorldObstacles(player.x, player.z, player.x, player.z, PLAYER_PHYSICS.radius, {
    currentY: player.y,
    allowOpenDoorFor: (b) => {
      const doorZ = b.doorSide === 'south' ? b.zMax : b.zMin;
      return Math.hypot(player.x - b.doorXCenter, player.z - doorZ) < BUILDING_DOOR_AUTO_OPEN_RADIUS;
    },
  });
  player.x = playerSolved.x;
  player.z = playerSolved.z;

  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    const targetBuilding = npc.waypoints[npc.waypointIdx]
      ? findBuildingAt(npc.waypoints[npc.waypointIdx].x, npc.waypoints[npc.waypointIdx].z)
      : null;
    const s = resolveWorldObstacles(npc.x, npc.z, npc.x, npc.z, npc.radius ?? 0.29, {
      includeCrate: true,
      allowOpenDoorFor: (b) =>
        b.id === targetBuilding?.id || isBuildingDoorAutoOpen(b, npc.x, npc.z, BUILDING_DOOR_AUTO_OPEN_RADIUS),
    });
    npc.x = s.x;
    npc.z = s.z;
    if (targetBuilding) {
      const doorZ = targetBuilding.doorSide === 'south' ? targetBuilding.zMax : targetBuilding.zMin;
      const inwardSign = targetBuilding.doorSide === 'south' ? -1 : 1;
      const inside = findBuildingAt(npc.x, npc.z)?.id === targetBuilding.id;
      if (
        Math.abs(npc.z - doorZ) < 0.42 &&
        Math.abs(npc.x - targetBuilding.doorXCenter) < targetBuilding.doorOpeningHalfWidth - (npc.radius ?? 0.29) * 0.35
      ) {
        npc.x += Math.max(-0.06, Math.min(0.06, targetBuilding.doorXCenter - npc.x));
        npc.z += (inside ? -inwardSign : inwardSign) * 0.06;
      }
    }
    npc.y = getBaseGroundHeight(npc.x, npc.z).height;
  }
  for (let i = 0; i < world.dogs.length; i++) {
    const dog = world.dogs[i];
    const owner = world.npcs[dog.ownerId];
    const s = resolveWorldObstacles(dog.x, dog.z, dog.x, dog.z, dog.radius ?? 0.22, {
      includeCrate: true,
      allowOpenDoorFor: (b) => isBuildingDoorAutoOpen(b, owner ? owner.x : dog.x, owner ? owner.z : dog.z, BUILDING_DOOR_AUTO_OPEN_RADIUS),
    });
    dog.x = s.x;
    dog.z = s.z;
    dog.y = getBaseGroundHeight(dog.x, dog.z).height;
  }
  for (let i = 0; i < world.cats.length; i++) {
    const cat = world.cats[i];
    const s = resolveWorldObstacles(cat.x, cat.z, cat.x, cat.z, cat.radius ?? 0.17, { includeCrate: true });
    cat.x = s.x;
    cat.z = s.z;
    cat.y = getBaseGroundHeight(cat.x, cat.z).height;
  }

  return events;
}

/**
 * Finds the nearest interactive living-world entity (NPC, dog, cat, or grounded car).
 */
export function findNearestLivingTarget(
  world: LivingWorldState,
  x: number,
  z: number
): LivingInteractTarget | null {
  let best: LivingInteractTarget | null = null;
  let bestD = 999;

  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    const d = Math.hypot(npc.x - x, npc.z - z);
    if (d < 2.6 && d < bestD) {
      bestD = d;
      best = {
        kind: 'npc',
        id: npc.id,
        label: `${npc.name} (${npc.role})`,
        actionLabel: 'Promluvit',
        x: npc.x,
        y: 1.95,
        z: npc.z,
        dist: d,
      };
    }
  }

  for (let i = 0; i < world.dogs.length; i++) {
    const dog = world.dogs[i];
    const d = Math.hypot(dog.x - x, dog.z - z);
    if (d < 2.15 && d < bestD) {
      bestD = d;
      best = {
        kind: 'dog',
        id: dog.id,
        label: dog.name,
        actionLabel: 'Pohladit',
        x: dog.x,
        y: 1.1,
        z: dog.z,
        dist: d,
      };
    }
  }

  for (let i = 0; i < world.cats.length; i++) {
    const cat = world.cats[i];
    const d = Math.hypot(cat.x - x, cat.z - z);
    if (d < 2.1 && d < bestD) {
      bestD = d;
      best = {
        kind: 'cat',
        id: cat.id,
        label: cat.name,
        actionLabel: 'Pohladit',
        x: cat.x,
        y: 0.9,
        z: cat.z,
        dist: d,
      };
    }
  }

  for (let i = 0; i < world.cars.length; i++) {
    const car = world.cars[i];
    const d = Math.hypot(car.x - x, car.z - z);
    if (d < 3.1 && car.speed < 2.0 && d < bestD) {
      bestD = d;
      best = {
        kind: 'car',
        id: car.id,
        label: car.label,
        actionLabel: 'Zatroubit',
        x: car.x,
        y: 1.95,
        z: car.z,
        dist: d,
      };
    }
  }

  return best;
}

/**
 * Triggers a friendly interaction with a living-world entity (talk, pet, honk).
 */
export function triggerLivingInteraction(
  world: LivingWorldState,
  target: LivingInteractTarget,
  playerX: number,
  playerZ: number
): LivingWorldEvent | null {
  if (target.kind === 'npc') {
    const npc = world.npcs[target.id];
    if (!npc) return null;
    npc.pauseTimer = 3.2;
    npc.waveTimer = 1.6;
    npc.lookTargetX = playerX;
    npc.lookTargetZ = playerZ;
    const lines = NPC_DIALOGUES[npc.id] ?? [`${npc.name}: „Ahoj sousede!“`];
    const idx = (npc.talkIndex ?? 0) % lines.length;
    npc.talkIndex = idx + 1;
    return {
      tag: 'NpcGreet',
      text: lines[idx],
      x: npc.x,
      y: 1.5,
      z: npc.z,
    };
  }

  if (target.kind === 'dog') {
    const dog = world.dogs[target.id];
    if (!dog) return null;
    dog.petTimer = 1.6;
    return {
      tag: 'DogBark',
      text: `${dog.name} radostně vrtí ocasem! „Haf!“`,
      x: dog.x,
      y: 0.7,
      z: dog.z,
    };
  }

  if (target.kind === 'cat') {
    const cat = world.cats[target.id];
    if (!cat) return null;
    cat.petTimer = 1.8;
    cat.state = 'sit';
    cat.stateTimer = 3.0;
    return {
      tag: 'CatMeow',
      text: `${cat.name} spokojeně vrní… „Mňau!“`,
      x: cat.x,
      y: 0.5,
      z: cat.z,
    };
  }

  if (target.kind === 'car') {
    const car = world.cars[target.id];
    if (!car) return null;
    car.honkFlash = 0.65;
    car.bouncePhase = Math.PI;
    return {
      tag: 'CarHonk',
      text: `${car.label}: „TÚÚT TÚÚT!“`,
      x: car.x,
      y: 1.0,
      z: car.z,
    };
  }

  return null;
}

/**
 * Triggers startled NPC / car reactions when the player punches near them.
 */
export function handleLivingPunch(
  world: LivingWorldState,
  hitX: number,
  hitZ: number
): LivingWorldEvent | null {
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (Math.hypot(npc.x - hitX, npc.z - hitZ) < 1.35) {
      npc.pauseTimer = 2.0;
      npc.bumpTimer = 0.9;
      npc.lookTargetX = hitX;
      npc.lookTargetZ = hitZ;
      const dx = npc.x - hitX;
      const dz = npc.z - hitZ;
      const d = Math.max(0.01, Math.hypot(dx, dz));
      const punched = resolveWorldObstacles(
        npc.x + (dx / d) * 0.42,
        npc.z + (dz / d) * 0.42,
        npc.x,
        npc.z,
        0.3,
        { includeCrate: true }
      );
      npc.x = punched.x;
      npc.z = punched.z;
      const line = NPC_PUNCH_LINES[i % NPC_PUNCH_LINES.length];
      return {
        tag: 'BumpSoft',
        text: `${npc.name}: ${line}`,
        x: npc.x,
        y: 1.25,
        z: npc.z,
      };
    }
  }
  for (let i = 0; i < world.cars.length; i++) {
    const car = world.cars[i];
    if (Math.abs(hitX - car.x) < car.length * 0.5 + 0.8 && Math.abs(hitZ - car.z) < 1.55) {
      car.honkFlash = 0.8;
      car.bouncePhase = Math.PI * 1.2;
      return {
        tag: 'CarHonk',
        text: `${car.label}: Alarm! „TÚÚT!“`,
        x: car.x,
        y: 0.9,
        z: car.z,
      };
    }
  }
  return null;
}
