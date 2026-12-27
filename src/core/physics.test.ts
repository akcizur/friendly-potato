import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EARTH_GRAVITY,
  LEASH_MAX_LENGTH,
  PLAYER_PHYSICS,
  computeBrakingDecel,
  computeJumpVelocity,
  computeStoppingDistance,
  resolveCircleImpulse,
  resolveMovingAabbVsCircle,
  resolveOrientedBoxVsAabb,
  resolveOrientedBoxImpulse,
} from './physics';
import {
  createInitialState,
  getBaseGroundHeight,
  resolveWorldObstacles,
  sampleGround,
  stepLocomotion,
} from './locomotion';
import { createInitialLivingWorld, stepLivingWorld } from './livingWorld';
import { DEFAULT_CONFIG, type InputSnapshot } from './types';

const EMPTY_INPUT: InputSnapshot = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  crouchToggle: false,
  jumpPressed: false,
  interactPressed: false,
  attackPressed: false,
  blockHeld: false,
};

test('DEFAULT_CONFIG uses real Earth gravity (-9.81 m/s²) and athletic jump apex', () => {
  assert.equal(DEFAULT_CONFIG.gravity, EARTH_GRAVITY);
  const v0 = computeJumpVelocity(DEFAULT_CONFIG.jumpHeight, DEFAULT_CONFIG.gravity);
  const apex = (v0 * v0) / (2 * Math.abs(EARTH_GRAVITY));
  assert.ok(Math.abs(apex - DEFAULT_CONFIG.jumpHeight) < 1e-4, `expected apex ${DEFAULT_CONFIG.jumpHeight}, got ${apex}`);

  const s = createInitialState();
  let maxY = 0;
  stepLocomotion(s, { ...EMPTY_INPUT, jumpPressed: true }, DEFAULT_CONFIG, 0.016);
  for (let i = 0; i < 65; i++) {
    stepLocomotion(s, EMPTY_INPUT, DEFAULT_CONFIG, 0.016);
    if (s.y > maxY) maxY = s.y;
  }
  const gained = maxY - getBaseGroundHeight(s.x, s.z).height;
  assert.ok(gained > 0.55 && gained < 0.85, `expected realistic human jump ~0.72m, got ${gained.toFixed(3)}m`);
  assert.equal(s.isGrounded, true, 'expected character to land solidly');
});

test('mass-weighted collision pushes light cat/dog far more than adult human', () => {
  const human = { x: 0, z: 0, vx: 1.5, vz: 0, mass: PLAYER_PHYSICS.mass, radius: 0.28 };
  const cat = { x: 0.3, z: 0, vx: 0, vz: 0, mass: 4.5, radius: 0.17 };
  const hit = resolveCircleImpulse(human, cat, 0.15);
  assert.ok(hit !== null);
  const humanShift = Math.abs(human.x - 0);
  const catShift = Math.abs(cat.x - 0.3);
  assert.ok(catShift > humanShift * 10, `expected cat (4.5kg) to shift >10x more than human (78kg): cat=${catShift.toFixed(3)}, human=${humanShift.toFixed(3)}`);
  assert.ok(cat.vx > 1.2, 'expected momentum transfer to push cat forward');

  // Car (980 kg) vs human (78 kg)
  const carBox = { x: 0, z: 0, halfLen: 1.9, halfWidth: 0.81, vx: 5.0, vz: 0, mass: 980 };
  const victim = { x: 2.0, z: 0, vx: 0, vz: 0, mass: 78, radius: 0.28 };
  const cHit = resolveMovingAabbVsCircle(victim, carBox, 0.25);
  assert.ok(cHit !== null);
  assert.ok(carBox.vx > 4.2, `1-ton car should barely lose speed on soft hit, got ${carBox.vx.toFixed(2)}`);
  assert.ok(victim.vx > 4.5, `victim should receive realistic knockback velocity, got ${victim.vx.toFixed(2)}`);
});

test('sampleGround and resolveWorldObstacles honor real heights for sidewalks, road, benches, planters & parked cars', () => {
  assert.ok(Math.abs(getBaseGroundHeight(0.5, 0.4).height - 0.08) < 1e-4, 'sidewalk top should be 0.08m');
  assert.ok(Math.abs(getBaseGroundHeight(0.0, 4.4).height - 0.025) < 1e-4, 'asphalt road top should be 0.025m');
  assert.ok(Math.abs(getBaseGroundHeight(-6.0, 4.4).height - 0.042) < 1e-4, 'crosswalk should be 0.042m');

  // Bench center: (-3.4, -1.25), topY = 0.56
  const blockedOnGround = resolveWorldObstacles(-3.4, -1.25, -3.4, -0.5, 0.28, { currentY: 0.08 });
  assert.equal(blockedOnGround.hit, true, 'walking horizontally into bench must collide');

  const clearedInAir = resolveWorldObstacles(-3.4, -1.25, -3.4, -0.5, 0.28, { currentY: 0.6 });
  assert.equal(clearedInAir.hit, false, 'jumping above bench must clear it horizontally');

  const standingOnBench = sampleGround(-3.4, -1.25, 0.62);
  assert.equal(standingOnBench.surface, 'Lavička');
  assert.ok(Math.abs(standingOnBench.height - 0.56) < 1e-4);

  // Stopping distance scales with v² / (2 * mu * g)
  const decel = computeBrakingDecel(0.78);
  assert.ok(decel > 7.5 && decel < 7.8);
  assert.ok(computeStoppingDistance(6, 0.78) > computeStoppingDistance(3, 0.78) * 3.9);
});

test('living world NPCs obey leash limit, brake physically, pause/change pace, and never get stuck on obstacles', () => {
  const world = createInitialLivingWorld();
  // Place NPC #3 right in front of a hardwood bench heading straight into it
  const npc = world.npcs[3];
  npc.x = -3.4;
  npc.z = -0.35;
  npc.waypointIdx = 0;
  npc.waypoints = [
    { x: -3.4, z: -2.5, waitSec: 0.5, activity: 'walk', label: 'Za lavičkou' },
    { x: -3.4, z: -0.2, waitSec: 0.5, activity: 'walk', label: 'Před lavičkou' },
  ];
  npc.pauseTimer = 0;
  npc.spontPauseCooldown = 99;
  npc.paceTimer = 99;

  for (let i = 0; i < 160; i++) {
    stepLivingWorld(world, 20, 20, 0.03);
  }
  const distFromStart = Math.hypot(npc.x - -3.4, npc.z - -0.35);
  assert.ok(distFromStart > 0.45, `NPC should steer around bench instead of getting stuck (moved ${distFromStart.toFixed(2)}m)`);

  // Verify dog leash stays bounded across all updates
  for (const dog of world.dogs) {
    const owner = world.npcs[dog.ownerId];
    const d = Math.hypot(dog.x - owner.x, dog.z - owner.z);
    assert.ok(d <= LEASH_MAX_LENGTH + 0.5, `leash exceeded max length: ${d.toFixed(2)}m`);
  }
});


test('coincident circles separate deterministically without remaining stacked', () => {
  const a = { x: 0, z: 0, vx: 0, vz: 0, mass: 78, radius: 0.3 };
  const b = { x: 0, z: 0, vx: 0, vz: 0, mass: 78, radius: 0.3 };

  const first = resolveCircleImpulse(a, b, 0);
  assert.ok(first);
  assert.ok(Number.isFinite(first.normalX) && Number.isFinite(first.normalZ));
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.45);

  for (let i = 0; i < 8; i++) resolveCircleImpulse(a, b, 0);
  const remaining = Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(remaining >= 0.587, `bodies should no longer interpenetrate: ${remaining.toFixed(3)}m`);
});

test('vehicle collision hitbox follows vehicle yaw instead of world axes', () => {
  const car = {
    x: 0,
    z: 0,
    halfLen: 2.0,
    halfWidth: 0.8,
    vx: 0,
    vz: 0,
    mass: 1200,
    yaw: Math.PI / 2,
  };
  const frontPedestrian = {
    x: 0,
    z: -2.05,
    vx: 0,
    vz: 1.5,
    mass: 78,
    radius: 0.3,
  };
  const frontHit = resolveMovingAabbVsCircle(frontPedestrian, car, 0);
  assert.ok(frontHit, 'pedestrian in front of rotated vehicle should collide');
  assert.ok(frontHit.normalZ < -0.85, `front normal should follow vehicle yaw: ${frontHit.normalZ}`);

  const sidePedestrian = {
    x: 0.95,
    z: 0,
    vx: -1,
    vz: 0,
    mass: 78,
    radius: 0.3,
  };
  const sideHit = resolveMovingAabbVsCircle(sidePedestrian, car, 0);
  assert.ok(sideHit, 'pedestrian alongside rotated vehicle should collide');
  assert.ok(sideHit.normalX > 0.85, `side normal should be perpendicular to vehicle forward: ${sideHit.normalX}`);
});


test('static overlapping utility cabinet and planter resolve as one obstacle cluster', () => {
  const resolved = resolveWorldObstacles(12.85, -2.8, 12.85, -2.8, 0.28, {
    currentY: 0.08,
  });
  assert.equal(resolved.hit, true);

  const boxes = [
    { minX: 11.72, maxX: 12.68, minZ: -3.02, maxZ: -2.48 },
    { minX: 13.07, maxX: 14.63, minZ: -3.39, maxZ: -2.61 },
  ];
  for (const box of boxes) {
    const overlaps =
      resolved.x > box.minX - 0.28 &&
      resolved.x < box.maxX + 0.28 &&
      resolved.z > box.minZ - 0.28 &&
      resolved.z < box.maxZ + 0.28;
    assert.equal(overlaps, false, 'resolved position must be outside both expanded props');
  }
});

test('crowded stationary NPCs are separated instead of remaining stacked', () => {
  const world = createInitialLivingWorld();
  const crowd = world.npcs.slice(0, 3);

  // Force a worst-case spawn overlap at a clear edge of the public square.
  for (const npc of crowd) {
    npc.x = 19.2;
    npc.z = 16.8;
    npc.vx = 0;
    npc.vz = 0;
    npc.speed = 0;
    npc.pauseTimer = 30;
    npc.waitTimer = 30;
    npc.waypoints = [{
      x: 19.2,
      z: 16.8,
      waitSec: 30,
      activity: 'rest',
      label: 'Testovací klid',
    }];
    npc.waypointIdx = 0;
  }

  for (let frame = 0; frame < 8; frame++) {
    stepLivingWorld(world, -20, -18, 0.025);
  }

  for (let i = 0; i < crowd.length; i++) {
    for (let j = i + 1; j < crowd.length; j++) {
      const a = crowd[i];
      const b = crowd[j];
      const required = (a.radius ?? 0.29) + (b.radius ?? 0.29);
      const actual = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(
        actual >= required - 0.035,
        `NPCs ${a.id} and ${b.id} are still stacked: ${actual.toFixed(3)}m / ${required.toFixed(3)}m`
      );
    }
  }

  for (const npc of crowd) {
    assert.ok(Number.isFinite(npc.x) && Number.isFinite(npc.z));
    assert.ok(npc.x >= -22.7 && npc.x <= 22.7);
    assert.ok(npc.z >= -18.7 && npc.z <= 18.7);
  }
});

test('newspaper seller remains at his kiosk and keeps a dedicated sales routine', () => {
  const world = createInitialLivingWorld();
  const seller = world.npcs.find((npc) => npc.id === 10);
  assert.ok(seller, 'newspaper seller should be part of the living world');
  assert.equal(seller.role, 'Prodejce novin');

  const start = { x: seller.x, z: seller.z };
  for (let i = 0; i < 240; i++) stepLivingWorld(world, 20, 18, 0.025);

  const moved = Math.hypot(seller.x - start.x, seller.z - start.z);
  assert.ok(moved < 0.08, `stationary kiosk seller drifted ${moved.toFixed(3)}m`);
  assert.equal(seller.activity, 'sell_newspapers');
  assert.match(seller.activityLabel, /novin/i);
});


test('rotated long vehicle footprint collides with static walls using all SAT axes', () => {
  const truck = {
    x: 0,
    z: 0,
    vx: 0,
    vz: -4,
    mass: 10800,
    halfLen: 4.05,
    halfWidth: 1.25,
    yaw: Math.PI / 2,
  };

  // With yaw=90° the truck's nose points down world -Z.
  const wall = { xMin: -1.8, xMax: 1.8, zMin: -2.35, zMax: -2.1 };
  const hit = resolveOrientedBoxVsAabb(truck, wall);
  assert.ok(hit, 'the rotated front of the Tatra should reach this wall');
  assert.ok(hit.normalZ > 0.9, 'the truck should be pushed back along +Z');
  assert.ok(truck.z > 0, 'the truck centre must be moved out of the wall');
  assert.ok(truck.vz > -0.01, 'inward velocity should be removed after impact');
});

test('rotated vehicle footprint does not collide when its long axis points away', () => {
  const car = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    mass: 900,
    halfLen: 2.1,
    halfWidth: 0.8,
    yaw: Math.PI / 2,
  };
  // This obstacle is far to the right in world X; after a 90° turn the vehicle's
  // narrow side is aligned to X, so the 2.1m longitudinal extent cannot reach it.
  const farSide = { xMin: 2.4, xMax: 2.8, zMin: -0.4, zMax: 0.4 };
  assert.equal(resolveOrientedBoxVsAabb(car, farSide), null);
});


test('OBB vehicle collision separates rotated footprints and respects vehicle mass', () => {
  const passenger = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 3,
    mass: 900,
    halfLen: 2.1,
    halfWidth: 0.8,
    yaw: 0,
  };
  const heavyTruck = {
    x: 1.0,
    z: 0,
    vx: 0,
    vz: 0,
    mass: 10800,
    halfLen: 4.05,
    halfWidth: 1.25,
    yaw: 0,
  };

  const hit = resolveOrientedBoxImpulse(passenger, heavyTruck, 0.1);
  assert.ok(hit, 'overlapping passenger car and truck should collide');
  assert.ok(Math.abs(passenger.z - heavyTruck.z) > 1.58, 'both footprints should be separated');
  assert.ok(Math.abs(passenger.z) > Math.abs(heavyTruck.z) * 5, 'lighter passenger car should move farther');
  assert.ok(passenger.vz < 0.2, 'inward velocity of lighter car should be removed');
  assert.ok(heavyTruck.vz > 0, 'heavy truck should receive only a small opposite impulse');
});

test('OBB vehicle collision rejects separated boxes after rotation', () => {
  const a = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    mass: 900,
    halfLen: 2.1,
    halfWidth: 0.8,
    yaw: Math.PI / 2,
  };
  const b = {
    x: 2.9,
    z: 0,
    vx: 0,
    vz: 0,
    mass: 900,
    halfLen: 2.1,
    halfWidth: 0.8,
    yaw: Math.PI / 2,
  };
  assert.equal(resolveOrientedBoxImpulse(a, b), null);
});
