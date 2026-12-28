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

test('vehicle system spawns period Škoda cars, VB service vehicle and Tatra 815', () => {
  const sys = createVehicleSystem();
  assert.equal(VEHICLE_SPECS.length, 4);
  const skoda = sys.vehicles.skoda_rs;
  const near = findNearestDrivableVehicle(sys, skoda.x + 1.2, skoda.z, 4.0);
  assert.ok(near, 'expected to find Škoda 130 RS nearby');
  assert.equal(near.spec.id, 'skoda_rs');
  assert.equal(near.spec.name, 'Škoda 105 L');
  assert.equal(near.spec.bodyStyle, 'skoda_105');
  assert.equal(VEHICLE_SPECS.find((spec) => spec.id === 'favorit_gt')?.bodyStyle, 'favorit');
  assert.equal(VEHICLE_SPECS.find((spec) => spec.id === 'lada_drift')?.name, 'Škoda 120 L · VB');
  assert.equal(VEHICLE_SPECS.find((spec) => spec.id === 'tatra_815')?.bodyStyle, 'tatra_815');
  const truck = sys.vehicles.tatra_815;
  assert.ok(truck.x > 40 && truck.speedKmh === 0, 'Tatra should spawn on the open east boulevard');
  assert.ok(VEHICLE_SPECS.find((spec) => spec.id === 'tatra_815')!.length > 8);
  assert.equal(sampleDriveSurface(skoda.x, skoda.z), 'asphalt');
  assert.equal(sampleDriveSurface(0, -29.5), 'asphalt'); // north ring road
  assert.equal(sampleDriveSurface(0, 21), 'asphalt'); // residential connector
  assert.equal(sampleDriveSurface(-26, 8), 'asphalt'); // residential connector
  assert.equal(sampleDriveSurface(-36, -6), 'asphalt'); // west ring avenue
});

test('realistic driving accelerates, shifts gears, steers, and triggers handbrake drift scoring', () => {
  const sys = createVehicleSystem();
  const v = sys.vehicles.favorit_gt;
  sys.activeId = v.id;
  sys.controlMode = 'driving';
  // Use the unobstructed west ring avenue so this unit test measures tire
  // slip/drift scoring, not contact with roadside buildings or parked props.
  v.x = -36;
  v.z = -6;
  v.yaw = -Math.PI / 2;
  v.driftAssist = true;
  v.tcEnabled = false;

  for (let i = 0; i < 120; i++) {
    stepVehicleSystem(sys, { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: true }, 1 / 60);
  }
  assert.ok(v.speedKmh > 25, `expected period car to accelerate, got ${v.speedKmh.toFixed(1)} km/h`);
  assert.ok(v.gear >= 2, `expected upshift >= gear 2, got ${v.gear}`);

  // Initiate handbrake turn -> should build real slip angle & drift combo points
  for (let i = 0; i < 65; i++) {
    stepVehicleSystem(sys, { throttle: 0.9, brake: 0, steer: 1, handbrake: i < 20, boost: false }, 1 / 60);
  }
  assert.ok(sys.skills.driftComboScore > 0 || sys.skills.totalDriftScore > 0, `expected drift points accrued; speed=${v.speedKmh.toFixed(1)}km/h slip=${v.slipAngle.toFixed(2)} yaw=${v.yaw.toFixed(2)} pos=${v.x.toFixed(1)},${v.z.toFixed(1)} damage=${v.condition.toFixed(0)}`);
});

test('reverse gear develops enough torque to move backwards and can return to forward drive', () => {
  const sys = createVehicleSystem();
  const v = sys.vehicles.favorit_gt;
  sys.activeId = v.id;
  sys.controlMode = 'driving';
  // Keep the car on the clear west ring road so this test isolates drivetrain behaviour.
  v.x = -36;
  v.z = -6;
  v.yaw = -Math.PI / 2;

  for (let i = 0; i < 180; i++) {
    stepVehicleSystem(sys, { throttle: 0, brake: 1, steer: 0, handbrake: false, boost: false }, 1 / 60);
  }

  assert.equal(v.gear, -1, 'holding the backward control from rest should engage reverse');
  assert.ok(v.speedMs < -5, `reverse should build useful signed speed, got ${v.speedMs.toFixed(2)} m/s`);
  assert.ok(v.speedKmh > 18, `reverse speed should be above walking pace, got ${v.speedKmh.toFixed(1)} km/h`);

  // Pressing forward while reversing must brake first, then select a forward gear.
  for (let i = 0; i < 240; i++) {
    stepVehicleSystem(sys, { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false }, 1 / 60);
  }

  assert.ok(v.gear >= 1, `forward input should leave reverse after stopping, got gear ${v.gear}`);
  assert.ok(v.speedMs > 0.5, `forward drive should resume after the direction change, got ${v.speedMs.toFixed(2)} m/s`);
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
