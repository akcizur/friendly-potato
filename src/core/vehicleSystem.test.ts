import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITY_RACE_CHECKPOINTS,
  VEHICLE_SPECS,
  createVehicleSystem,
  findNearestDrivableVehicle,
  resetVehicleToRoad,
  sampleDriveSurface,
  startDriveChallenge,
  stepVehicleSystem,
} from './vehicleSystem';

test('vehicle system spawns 3 drivable cars with distinct drivetrains and finds nearest vehicle', () => {
  const sys = createVehicleSystem();
  assert.equal(VEHICLE_SPECS.length, 3);
  const skoda = sys.vehicles.skoda_rs;
  const near = findNearestDrivableVehicle(sys, skoda.x + 1.2, skoda.z, 4.0);
  assert.ok(near, 'expected to find Škoda 130 RS nearby');
  assert.equal(near.spec.id, 'skoda_rs');
  assert.equal(sampleDriveSurface(skoda.x, skoda.z), 'asphalt');
  assert.equal(sampleDriveSurface(0, -21), 'asphalt'); // north ring road
  assert.equal(sampleDriveSurface(-36, -6), 'asphalt'); // west ring avenue
});

test('realistic driving accelerates, shifts gears, steers, and triggers handbrake drift scoring', () => {
  const sys = createVehicleSystem();
  const v = sys.vehicles.lada_drift;
  sys.activeId = v.id;
  sys.controlMode = 'driving';
  v.x = 0;
  v.z = 4.4;
  v.yaw = 0;

  for (let i = 0; i < 120; i++) {
    stepVehicleSystem(sys, { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: true }, 1 / 60);
  }
  assert.ok(v.speedKmh > 55, `expected strong acceleration, got ${v.speedKmh.toFixed(1)} km/h`);
  assert.ok(v.gear >= 2, `expected upshift >= gear 2, got ${v.gear}`);

  // Initiate handbrake turn -> should build real slip angle & drift combo points
  for (let i = 0; i < 65; i++) {
    stepVehicleSystem(sys, { throttle: 0.9, brake: 0, steer: 1, handbrake: i < 20, boost: false }, 1 / 60);
  }
  assert.ok(sys.skills.driftComboScore > 0 || sys.skills.totalDriftScore > 0, 'expected drift points accrued');
});

test('remote summon drives paired vehicle toward target and stops with event', () => {
  const sys = createVehicleSystem();
  const v = sys.vehicles.favorit_gt;
  v.x = -20;
  v.z = 4.4;
  v.yaw = 0;
  v.summonTarget = { x: -4, z: 4.4 };

  let arrived = false;
  for (let i = 0; i < 420; i++) {
    const evts = stepVehicleSystem(sys, { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, 1 / 60);
    if (evts.some((e) => e.tag === 'CarSummonArrived')) {
      arrived = true;
      break;
    }
  }
  assert.ok(arrived, 'expected autonomous summon to arrive');
  assert.ok(Math.abs(v.x - -4) < 3.0, `expected close arrival, got x=${v.x.toFixed(2)}`);
});

test('race circuit mode initializes countdown, checkpoints, and road reset cleanly', () => {
  const sys = createVehicleSystem();
  assert.equal(CITY_RACE_CHECKPOINTS.length, 10);
  startDriveChallenge(sys, 'race');
  assert.equal(sys.skills.mode, 'race');
  assert.equal(sys.skills.raceActive, true);
  assert.equal(sys.skills.raceCountdown, 3.0);
  assert.equal(sys.controlMode, 'driving');

  // Tick down countdown
  for (let i = 0; i < 200; i++) {
    stepVehicleSystem(sys, { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false }, 1 / 60);
  }
  assert.equal(sys.skills.raceCountdown, 0);
  assert.ok(sys.skills.raceElapsed > 0);

  // Move off-road and reset back onto nearest asphalt lane
  const v = sys.vehicles[sys.activeId!];
  v.x = 12;
  v.z = -24;
  resetVehicleToRoad(v);
  assert.equal(sampleDriveSurface(v.x, v.z), 'asphalt');
});
