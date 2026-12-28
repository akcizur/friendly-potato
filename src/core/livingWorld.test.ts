import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICT_STREETS, DISTRICT_TRAFFIC_ROUTES, findBuildingAt } from './locomotion';
import { createInitialLivingWorld, stepLivingWorld } from './livingWorld';

test('living world spawns exact requested entity counts', () => {
  const world = createInitialLivingWorld();
  assert.equal(world.npcs.length, 15, 'expected original residents plus four neighborhood routines');
  assert.equal(world.npcs.filter((n) => n.hasDog).length, 2, 'expected 2 NPCs with dogs');
  assert.equal(world.dogs.length, 2, 'expected 2 dogs');
  assert.equal(world.cars.length, 8, 'expected 4 avenue cars plus 1 car on each residential street');
  assert.equal(world.cats.length, 3, 'expected 3 cats');
  assert.equal(world.pigeons.length, 12, 'expected 12 pigeons');
});

test('living world updates NPC routines, cars move, dogs follow owners, and pigeons take flight when startled', () => {
  const world = createInitialLivingWorld();
  const startCarX = world.cars[0].x;
  const startNpcX = world.npcs[0].x;
  const p0 = world.pigeons[0];

  // Move player right next to pigeon 0 so flock takes off
  for (let i = 0; i < 40; i++) {
    stepLivingWorld(world, p0.x, p0.z, 0.04);
  }

  assert.notEqual(world.cars[0].x, startCarX, 'expected car to drive along road');
  assert.notEqual(world.npcs[0].x, startNpcX, 'expected NPC to walk along routine');

  const owner0 = world.npcs[world.dogs[0].ownerId];
  const dogDist = Math.hypot(world.dogs[0].x - owner0.x, world.dogs[0].z - owner0.z);
  assert.ok(dogDist < 2.2, `expected dog to stay near owner on leash, got ${dogDist.toFixed(2)}`);

  assert.equal(p0.state, 'fly', 'expected startled pigeon to fly');
  assert.ok(p0.y > 0.5, `expected flying pigeon above ground, got y=${p0.y.toFixed(2)}`);
});

test('shopper NPC passes through an automatic shop door and reaches the interior', () => {
  const world = createInitialLivingWorld();
  const shopper = world.npcs.find((npc) => npc.name === 'Paní Nováková')!;
  let enteredGrocer = false;

  for (let frame = 0; frame < 450; frame++) {
    stepLivingWorld(world, -30, 30, 0.04);
    if (shopper.x > -2.0 && shopper.x < 3.0 && shopper.z < -4.0) enteredGrocer = true;
  }

  assert.equal(enteredGrocer, true, 'shopper should reach the interior waypoint through the sliding entrance');
});

test('cars yield when player stands in crosswalk ahead of them', () => {
  const world = createInitialLivingWorld();
  const car = world.cars[0]; // eastbound, lane z = 5.8
  car.x = -10.0;
  car.speed = car.cruiseSpeed;

  for (let i = 0; i < 30; i++) {
    stepLivingWorld(world, -6.0, 5.4, 0.04);
  }
  assert.equal(car.braking, true, 'expected car to brake for pedestrian in crosswalk');
  assert.ok(car.speed < car.cruiseSpeed * 0.5, 'expected car to slow down');
});


test('autonomous traffic uses period vehicle models and correct truck footprint', () => {
  const world = createInitialLivingWorld();
  const avenueCars = world.cars.filter((car) => car.routeMinX === undefined);
  const byStyle = Object.fromEntries(avenueCars.map((car) => [car.bodyStyle, car]));

  assert.equal(world.cars.length, 8);
  assert.equal(byStyle.skoda_105?.label, 'Škoda 105 L (slonová kost)');
  assert.equal(byStyle.favorit?.label, 'Škoda Favorit 136 L (modrý)');
  assert.equal(byStyle.vb_120?.label, 'Škoda 120 L · VB');
  assert.equal(byStyle.tatra_815?.label, 'Tatra 815 S1 (oranžová)');

  const truck = byStyle.tatra_815!;
  assert.equal(truck.length, 8.1);
  assert.equal(truck.width, 2.5);
  assert.equal(truck.mass, 10800);
  assert.ok(truck.cruiseSpeed < byStyle.skoda_105!.cruiseSpeed, 'heavy truck should cruise slower than the 105');
  assert.ok(world.cars.some((car) => car.routeId === DISTRICT_TRAFFIC_ROUTES[0].id), 'north residential street has traffic');
  for (const route of DISTRICT_TRAFFIC_ROUTES) {
    assert.ok(world.cars.some((car) => car.routeId === route.id), `${route.id} has traffic`);
  }
  for (const car of world.cars.filter((candidate) => candidate.routeId)) {
    const route = DISTRICT_TRAFFIC_ROUTES.find((candidate) => candidate.id === car.routeId)!;
    const expectedLane = route.centerZ + (car.dir === 1 ? route.eastLaneOffset : route.westLaneOffset);
    assert.ok(Math.abs(car.z - expectedLane) < 1e-6, `${car.label} stays in the right-hand lane for its direction`);
    assert.ok(Math.abs(car.z - route.centerZ) < DISTRICT_STREETS.width * 0.5, `${car.label} remains within the residential road`);
  }
  assert.ok(world.npcs.some((npc) => npc.name === 'Marek' && npc.waypoints.some((waypoint) => waypoint.activity === 'sweep')));
});

test('residential traffic yields at neighborhood junction crossings', () => {
  const world = createInitialLivingWorld();
  const car = world.cars.find((candidate) => candidate.routeMinX !== undefined)!;
  car.x = -40;
  car.speed = car.cruiseSpeed;
  for (let i = 0; i < 10; i++) stepLivingWorld(world, -34, car.z + 3, 0.04);
  assert.equal(car.braking, true);
  assert.ok(car.speed < car.cruiseSpeed);
});

test('a resident leaves a district panelák, visits recycling, and returns through its door', () => {
  const world = createInitialLivingWorld();
  const resident = world.npcs.find((npc) => npc.name === 'Bohumila');
  assert.ok(resident);
  assert.equal(findBuildingAt(resident.x, resident.z)?.id, 'panelak_d5', 'resident starts at home inside the district panelák');
  let reachedRecycling = false;
  let returnedHome = false;
  for (let i = 0; i < 1_200; i++) {
    stepLivingWorld(world, 20, 12, 0.04);
    if (resident.activityLabel.includes('Třídí odpad')) reachedRecycling = true;
    if (reachedRecycling && findBuildingAt(resident.x, resident.z)?.id === 'panelak_d5' && resident.activityLabel.includes('Odpočívá doma')) {
      returnedHome = true;
      break;
    }
  }
  assert.equal(reachedRecycling, true, 'resident reaches the recycling station on the same sidewalk');
  assert.equal(returnedHome, true, 'resident returns through the district panelák entrance');
});

test('a mother with a stroller follows the clear sidewalk from her panelák to recycling and home', () => {
  const world = createInitialLivingWorld();
  const mother = world.npcs.find((npc) => npc.hasStroller);
  assert.ok(mother, 'the district should contain a resident pushing a stroller');
  assert.equal(mother.role, 'Maminka s kočárkem');
  assert.equal(mother.radius, 0.39, 'the stroller route uses a wider pedestrian collision envelope');
  assert.equal(findBuildingAt(mother.x, mother.z)?.id, 'panelak_d9', 'mother starts inside her home');

  let reachedRecycling = false;
  let returnedHome = false;
  for (let frame = 0; frame < 1_800; frame++) {
    stepLivingWorld(world, 30, 30, 0.04);
    if (mother.activityLabel.includes('Třídí odpad')) reachedRecycling = true;
    if (reachedRecycling && findBuildingAt(mother.x, mother.z)?.id === 'panelak_d9' && mother.activityLabel.includes('Doma')) {
      returnedHome = true;
      break;
    }
  }
  assert.equal(reachedRecycling, true, 'mother reaches the nearby station along the sidewalk');
  assert.equal(returnedHome, true, 'mother comes back through the same automatic entrance');
});


test('NPC daily routes expose distinct contextual animation states', () => {
  const world = createInitialLivingWorld();
  const student = world.npcs.find((npc) => npc.role === 'Student');
  const postman = world.npcs.find((npc) => npc.role === 'Pošták');
  const maintenance = world.npcs.find((npc) => npc.role === 'Údržbář');
  const worker = world.npcs.find((npc) => npc.role === 'Dělník');
  const pensioner = world.npcs.find((npc) => npc.role === 'Důchodkyně');
  const seller = world.npcs.find((npc) => npc.role === 'Prodejce novin');

  assert.ok(student?.waypoints.some((waypoint) => waypoint.activity === 'phone'));
  assert.ok(postman?.waypoints.some((waypoint) => waypoint.activity === 'read'));
  assert.ok(maintenance?.waypoints.some((waypoint) => waypoint.activity === 'inspect'));
  assert.ok(maintenance?.waypoints.some((waypoint) => waypoint.activity === 'sweep'));
  assert.ok(worker?.waypoints.some((waypoint) => waypoint.activity === 'smoke'));
  assert.ok(pensioner?.waypoints.some((waypoint) => waypoint.activity === 'feed_pigeons'));
  assert.ok(postman?.waypoints.some((waypoint) => waypoint.activity === 'wait'));
  assert.equal(seller?.activity, 'sell_newspapers');
  assert.equal(seller?.speed, 0, 'newspaper seller stays at his kiosk');
});
