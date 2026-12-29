/**
 * Pure rigid-body, gravity, friction, and mass/size-weighted collision utilities.
 * Shared across player locomotion, NPCs, dogs, cats, pigeons, and vehicles so every
 * model obeys consistent physical mass, dimensions, gravity, and momentum conservation.
 */

export const EARTH_GRAVITY = -9.81; // m/s² (1.0× standard Earth gravity)
export const GRAVITY_ABS = 9.81;

export const SURFACE_FRICTION = {
  asphalt: 0.78,
  sidewalk: 0.85,
  crosswalk: 0.80,
  grass: 0.65,
  indoor: 0.82,
  prop: 0.76,
} as const;

export const PLAYER_PHYSICS = {
  mass: 78, // kg (average adult)
  radius: 0.28, // m (shoulder/torso capsule radius)
  height: 1.78, // m
  maxStepHeight: 0.18, // m (curbs & steps auto-step cleanly; benches require jumping)
} as const;

export interface Body2D {
  x: number;
  z: number;
  vx: number;
  vz: number;
  mass: number;
  radius: number;
}

export interface MovingBox2D {
  x: number;
  z: number;
  halfLen: number; // X half-extent
  halfWidth: number; // Z half-extent
  vx: number;
  vz: number;
  mass: number;
  /** Rotation around world Y. Local +X is the vehicle forward axis. */
  yaw?: number;
}

export interface EntityPhysicalSpec {
  mass: number; // kg
  radius: number; // m
  height: number; // m
}

export const NPC_SPECS_BY_ID: Record<number, EntityPhysicalSpec> = {
  0: { mass: 84, radius: 0.30, height: 1.81 }, // Petr (Pejskař)
  1: { mass: 64, radius: 0.28, height: 1.69 }, // Alena (Pejskařka)
  2: { mass: 62, radius: 0.27, height: 1.64 }, // Paní Nováková (Důchodkyně)
  3: { mass: 72, radius: 0.28, height: 1.80 }, // Tomáš (Student)
  4: { mass: 67, radius: 0.28, height: 1.70 }, // Eva (Obyvatelka)
  5: { mass: 94, radius: 0.32, height: 1.84 }, // Karel (Dělník)
  6: { mass: 66, radius: 0.28, height: 1.68 }, // Jana (Pekařka)
  7: { mass: 82, radius: 0.30, height: 1.79 }, // Martin (Pošták)
  8: { mass: 61, radius: 0.27, height: 1.67 }, // Lucie (Lékárnice)
  9: { mass: 88, radius: 0.31, height: 1.76 }, // Josef (Údržbář)
  10: { mass: 74, radius: 0.29, height: 1.73 }, // Pan Dvořák (Prodejce novin)
  14: { mass: 69, radius: 0.39, height: 1.70 }, // Klára, širší obálka pohybu s kočárkem
};

export const DOG_SPECS_BY_ID: Record<number, EntityPhysicalSpec> = {
  0: { mass: 28, radius: 0.25, height: 0.62 }, // Rex (větší pes)
  1: { mass: 16, radius: 0.21, height: 0.48 }, // Punťa (střední pes)
};

export const CAT_SPEC: EntityPhysicalSpec = {
  mass: 4.5, // kg
  radius: 0.17, // m
  height: 0.28, // m
};

export const PIGEON_SPEC: EntityPhysicalSpec = {
  mass: 0.35, // kg
  radius: 0.12, // m
  height: 0.20, // m
};

export const CAR_SPECS_BY_ID: Record<
  number,
  { mass: number; width: number; height: number; wheelRadius: number; maxBrakeMu: number }
> = {
  0: { mass: 885, width: 1.61, height: 1.40, wheelRadius: 0.29, maxBrakeMu: 0.75 }, // Škoda 105 L
  1: { mass: 900, width: 1.62, height: 1.43, wheelRadius: 0.29, maxBrakeMu: 0.80 }, // Škoda Favorit
  2: { mass: 930, width: 1.61, height: 1.40, wheelRadius: 0.29, maxBrakeMu: 0.75 }, // Škoda 120 L · VB
  3: { mass: 10800, width: 2.50, height: 3.25, wheelRadius: 0.46, maxBrakeMu: 0.62 }, // Tatra 815 S1
};

export const LEASH_MAX_LENGTH = 1.65; // m
export const LEASH_SPRING_STIFFNESS = 18.0; // N/m normalized proxy

/** Exact kinematic vertical takeoff velocity for target jump height under gravity. */
export function computeJumpVelocity(jumpHeight: number, gravity = EARTH_GRAVITY): number {
  const g = Math.max(0.5, Math.abs(gravity));
  return Math.sqrt(Math.max(0.05, jumpHeight) * 2 * g);
}

/** Realistic Coulomb friction deceleration (a = mu * g). */
export function computeBrakingDecel(frictionMu: number = SURFACE_FRICTION.asphalt, gravity: number = EARTH_GRAVITY): number {
  return Math.max(0.5, frictionMu * Math.abs(gravity));
}

/** Minimum stopping distance at speed v with friction mu (d = v² / (2a)). */
export function computeStoppingDistance(
  speed: number,
  frictionMu: number = SURFACE_FRICTION.asphalt,
  gravity: number = EARTH_GRAVITY
): number {
  const a = computeBrakingDecel(frictionMu, gravity);
  return (speed * speed) / (2 * a);
}

/** Friction coefficient for a named surface from sampleGround(). */
export function getFrictionForSurface(surfaceName: string): number {
  const s = surfaceName.toLowerCase();
  if (s.includes('silnice') || s.includes('parkoviště')) return SURFACE_FRICTION.asphalt;
  if (s.includes('přechod')) return SURFACE_FRICTION.crosswalk;
  if (s.includes('chodník')) return SURFACE_FRICTION.sidewalk;
  if (s.includes('zeleň')) return SURFACE_FRICTION.grass;
  if (
    s.includes('lavička') ||
    s.includes('květináč') ||
    s.includes('bedna') ||
    s.includes('kapota') ||
    s.includes('střecha') ||
    s.includes('rozvaděč')
  ) {
    return SURFACE_FRICTION.prop;
  }
  return SURFACE_FRICTION.indoor;
}

/**
 * Resolves positional overlap + inelastic velocity impulse between two circular bodies
 * strictly proportional to their inverse masses (1 / mass).
 * Returns collision metrics if contact occurred, otherwise null.
 */
export function resolveCircleImpulse(
  a: Body2D,
  b: Body2D,
  restitution = 0.14
): { overlap: number; normalX: number; normalZ: number; impactSpeed: number } | null {
  const radiusA = Number.isFinite(a.radius) ? Math.max(0, a.radius) : 0;
  const radiusB = Number.isFinite(b.radius) ? Math.max(0, b.radius) : 0;
  const minDist = radiusA + radiusB;
  if (minDist <= 0) return null;

  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) return null;

  const dist = Math.sqrt(distSq);
  let nx: number;
  let nz: number;
  if (dist > 1e-4) {
    nx = dx / dist;
    nz = dz / dist;
  } else {
    // At exact coincidence use relative motion for a stable, reproducible separation
    // direction. The old fixed +X normal caused groups of overlapping bodies to stack
    // on the same axis and remain interlocked after a single correction pass.
    const rvx = b.vx - a.vx;
    const rvz = b.vz - a.vz;
    const rv = Math.hypot(rvx, rvz);
    if (rv > 1e-4) {
      nx = -rvz / rv;
      nz = rvx / rv;
    } else {
      const seed = Math.sin((a.x + b.x + 1.7) * 127.1 + (a.z + b.z + 0.9) * 311.7);
      const angle = seed * Math.PI;
      nx = Math.cos(angle);
      nz = Math.sin(angle);
    }
  }

  const overlap = minDist - dist;
  const invA = a.mass > 0 && Number.isFinite(a.mass) ? 1 / a.mass : 0;
  const invB = b.mass > 0 && Number.isFinite(b.mass) ? 1 / b.mass : 0;
  const invSum = invA + invB;
  if (invSum <= 0) return null;

  // A small slop and partial correction prevent visible jitter in dense pedestrian groups.
  const correction = Math.max(0, overlap - 0.012) * 0.86;
  const shareA = invA / invSum;
  const shareB = invB / invSum;
  a.x -= nx * correction * shareA;
  a.z -= nz * correction * shareA;
  b.x += nx * correction * shareB;
  b.z += nz * correction * shareB;

  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const velAlongNormal = rvx * nx + rvz * nz;
  if (velAlongNormal >= 0) {
    return { overlap, normalX: nx, normalZ: nz, impactSpeed: 0 };
  }

  const j = (-(1 + Math.max(0, restitution)) * velAlongNormal) / invSum;
  const impulseX = j * nx;
  const impulseZ = j * nz;
  a.vx -= impulseX * invA;
  a.vz -= impulseZ * invA;
  b.vx += impulseX * invB;
  b.vz += impulseZ * invB;

  return { overlap, normalX: nx, normalZ: nz, impactSpeed: -velAlongNormal };
}
/**
 * Resolves solid collision between a circular body (human/dog/cat/pigeon) and a moving
 * axis-aligned box (car/van) using exact inverse-mass impulse transfer.
 */
export function resolveMovingAabbVsCircle(
  circle: Body2D,
  box: MovingBox2D,
  restitution = 0.22
): { normalX: number; normalZ: number; impactSpeed: number; penX: number; penZ: number } | null {
  const halfLen = Math.max(0, box.halfLen);
  const halfWidth = Math.max(0, box.halfWidth);
  const radius = Math.max(0, circle.radius);
  if (radius <= 0 || (halfLen <= 0 && halfWidth <= 0)) return null;

  const yaw = Number.isFinite(box.yaw) ? (box.yaw as number) : 0;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const dx = circle.x - box.x;
  const dz = circle.z - box.z;

  // Transform the circle center into the vehicle's local longitudinal/lateral frame.
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  const closestX = Math.max(-halfLen, Math.min(halfLen, localX));
  const closestZ = Math.max(-halfWidth, Math.min(halfWidth, localZ));
  const diffX = localX - closestX;
  const diffZ = localZ - closestZ;
  const distSq = diffX * diffX + diffZ * diffZ;
  if (distSq >= radius * radius && distSq > 1e-8) return null;

  let localNx = 0;
  let localNz = 0;
  let penetration = 0;
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    localNx = diffX / dist;
    localNz = diffZ / dist;
    penetration = radius - dist;
  } else {
    // Circle center is inside the box: eject through the nearest face.
    const toXFace = halfLen - Math.abs(localX);
    const toZFace = halfWidth - Math.abs(localZ);
    if (toXFace <= toZFace) {
      localNx = localX >= 0 ? 1 : -1;
      penetration = radius + Math.max(0, toXFace);
    } else {
      localNz = localZ >= 0 ? 1 : -1;
      penetration = radius + Math.max(0, toZFace);
    }
  }

  // Transform the local contact normal back to world space.
  const nx = localNx * cos + localNz * sin;
  const nz = -localNx * sin + localNz * cos;
  const invC = circle.mass > 0 && Number.isFinite(circle.mass) ? 1 / circle.mass : 0;
  const invB = box.mass > 0 && Number.isFinite(box.mass) ? 1 / box.mass : 0;
  const invSum = invC + invB;
  if (invSum <= 0) return null;

  const correction = Math.max(0, penetration - 0.01) * 0.88;
  const shareC = invC / invSum;
  const shareB = invB / invSum;
  circle.x += nx * correction * shareC;
  circle.z += nz * correction * shareC;
  box.x -= nx * correction * shareB;
  box.z -= nz * correction * shareB;

  const rvx = circle.vx - box.vx;
  const rvz = circle.vz - box.vz;
  const vn = rvx * nx + rvz * nz;
  let impactSpeed = 0;
  if (vn < 0) {
    impactSpeed = -vn;
    const j = (-(1 + Math.max(0, restitution)) * vn) / invSum;
    circle.vx += j * nx * invC;
    circle.vz += j * nz * invC;
    box.vx -= j * nx * invB;
    box.vz -= j * nz * invB;
  }

  return {
    normalX: nx,
    normalZ: nz,
    impactSpeed,
    penX: penetration,
    penZ: penetration,
  };
}


export interface StaticAabb2D {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/**
 * Separates a rotated vehicle OBB from a static world AABB using the four SAT
 * axes (world X/Z plus the vehicle's forward/right axes). This keeps long
 * vehicles such as a Tatra from passing through a wall just because their
 * centre point is still outside its box.
 */
export function resolveOrientedBoxVsAabb(
  body: MovingBox2D,
  obstacle: StaticAabb2D,
  slop = 0.012
): { overlap: number; normalX: number; normalZ: number; impactSpeed: number } | null {
  const halfLen = Math.max(0, body.halfLen);
  const halfWidth = Math.max(0, body.halfWidth);
  if (halfLen <= 0 || halfWidth <= 0) return null;

  const yaw = Number.isFinite(body.yaw) ? (body.yaw as number) : 0;
  const forwardX = Math.cos(yaw);
  const forwardZ = -Math.sin(yaw);
  const rightX = Math.sin(yaw);
  const rightZ = Math.cos(yaw);

  const obstacleX = (obstacle.xMin + obstacle.xMax) * 0.5;
  const obstacleZ = (obstacle.zMin + obstacle.zMax) * 0.5;
  const obstacleHalfX = Math.max(0, (obstacle.xMax - obstacle.xMin) * 0.5);
  const obstacleHalfZ = Math.max(0, (obstacle.zMax - obstacle.zMin) * 0.5);
  const centerX = body.x - obstacleX;
  const centerZ = body.z - obstacleZ;

  const axes = [
    { x: 1, z: 0 },
    { x: 0, z: 1 },
    { x: forwardX, z: forwardZ },
    { x: rightX, z: rightZ },
  ];

  let minOverlap = Infinity;
  let normalX = 0;
  let normalZ = 0;

  for (const axis of axes) {
    const distance = centerX * axis.x + centerZ * axis.z;
    const vehicleRadius =
      halfLen * Math.abs(forwardX * axis.x + forwardZ * axis.z) +
      halfWidth * Math.abs(rightX * axis.x + rightZ * axis.z);
    const obstacleRadius =
      obstacleHalfX * Math.abs(axis.x) + obstacleHalfZ * Math.abs(axis.z);
    const overlap = vehicleRadius + obstacleRadius - Math.abs(distance);
    if (overlap <= 0) return null;

    if (overlap < minOverlap) {
      minOverlap = overlap;
      let sign = Math.sign(distance);
      if (sign === 0) {
        const velocityOnAxis = body.vx * axis.x + body.vz * axis.z;
        sign = velocityOnAxis > 0 ? -1 : velocityOnAxis < 0 ? 1 : 1;
      }
      normalX = axis.x * sign;
      normalZ = axis.z * sign;
    }
  }

  if (!Number.isFinite(minOverlap)) return null;

  const correction = minOverlap + Math.max(0, slop);
  body.x += normalX * correction;
  body.z += normalZ * correction;

  const velocityIntoObstacle = body.vx * normalX + body.vz * normalZ;
  const impactSpeed = velocityIntoObstacle < 0 ? -velocityIntoObstacle : 0;
  if (velocityIntoObstacle < 0) {
    // Remove only the inward normal component. Preserve tangential motion.
    body.vx -= velocityIntoObstacle * normalX * 1.08;
    body.vz -= velocityIntoObstacle * normalZ * 1.08;
  }

  return { overlap: minOverlap, normalX, normalZ, impactSpeed };
}


/**
 * Mass-weighted collision between two rotated rectangular vehicle footprints.
 * Uses SAT on both bodies' local axes, then applies positional correction and
 * a normal impulse while preserving tangential velocity for natural side slides.
 */
export function resolveOrientedBoxImpulse(
  a: MovingBox2D,
  b: MovingBox2D,
  restitution = 0.12
): { overlap: number; normalX: number; normalZ: number; impactSpeed: number } | null {
  if (
    !Number.isFinite(a.x) || !Number.isFinite(a.z) ||
    !Number.isFinite(b.x) || !Number.isFinite(b.z)
  ) return null;

  const halfLenA = Math.max(0, a.halfLen);
  const halfWidthA = Math.max(0, a.halfWidth);
  const halfLenB = Math.max(0, b.halfLen);
  const halfWidthB = Math.max(0, b.halfWidth);
  if (!halfLenA || !halfWidthA || !halfLenB || !halfWidthB) return null;

  const yawA = Number.isFinite(a.yaw) ? (a.yaw as number) : 0;
  const yawB = Number.isFinite(b.yaw) ? (b.yaw as number) : 0;
  const fA = { x: Math.cos(yawA), z: -Math.sin(yawA) };
  const rA = { x: Math.sin(yawA), z: Math.cos(yawA) };
  const fB = { x: Math.cos(yawB), z: -Math.sin(yawB) };
  const rB = { x: Math.sin(yawB), z: Math.cos(yawB) };
  const axes = [fA, rA, fB, rB];
  const dx = b.x - a.x;
  const dz = b.z - a.z;

  let minOverlap = Infinity;
  let normalX = 0;
  let normalZ = 0;
  for (const axis of axes) {
    const dist = dx * axis.x + dz * axis.z;
    const radiusA =
      halfLenA * Math.abs(fA.x * axis.x + fA.z * axis.z) +
      halfWidthA * Math.abs(rA.x * axis.x + rA.z * axis.z);
    const radiusB =
      halfLenB * Math.abs(fB.x * axis.x + fB.z * axis.z) +
      halfWidthB * Math.abs(rB.x * axis.x + rB.z * axis.z);
    const overlap = radiusA + radiusB - Math.abs(dist);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      let sign = Math.sign(dist);
      if (sign === 0) {
        const relativeVelocity = (b.vx - a.vx) * axis.x + (b.vz - a.vz) * axis.z;
        sign = relativeVelocity > 0 ? -1 : 1;
      }
      normalX = axis.x * sign;
      normalZ = axis.z * sign;
    }
  }

  if (!Number.isFinite(minOverlap)) return null;
  const invA = a.mass > 0 && Number.isFinite(a.mass) ? 1 / a.mass : 0;
  const invB = b.mass > 0 && Number.isFinite(b.mass) ? 1 / b.mass : 0;
  const invSum = invA + invB;
  if (invSum <= 0) return null;

  const correction = Math.max(0, minOverlap - 0.012) * 0.84;
  const shareA = invA / invSum;
  const shareB = invB / invSum;
  a.x -= normalX * correction * shareA;
  a.z -= normalZ * correction * shareA;
  b.x += normalX * correction * shareB;
  b.z += normalZ * correction * shareB;

  const relativeNormalSpeed =
    (b.vx - a.vx) * normalX + (b.vz - a.vz) * normalZ;
  let impactSpeed = 0;
  if (relativeNormalSpeed < 0) {
    impactSpeed = -relativeNormalSpeed;
    const impulse = (-(1 + Math.max(0, restitution)) * relativeNormalSpeed) / invSum;
    a.vx -= impulse * normalX * invA;
    a.vz -= impulse * normalZ * invA;
    b.vx += impulse * normalX * invB;
    b.vz += impulse * normalZ * invB;
  }

  return { overlap: minOverlap, normalX, normalZ, impactSpeed };
}
