import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICT_STREETS, DISTRICT_TRAFFIC_ROUTES, findBuildingAt } from './locomotion';
import { createInitialLivingWorld, getTrafficSignalState, getTrafficTurnIntent, isOnTrafficLane, stepLivingWorld } from './livingWorld';

test('traffic-lane detection covers the avenue and all eight residential road axes', () => {
  assert.equal(isOnTrafficLane(0, 4.4), true, 'main avenue carriageway is detected');
  assert.equal(isOnTrafficLane(0, 8.0), false, 'sidewalk beyond the avenue is not a traffic lane');
  for (const route of DISTRICT_TRAFFIC_ROUTES) {
    const along = (route.min + route.max) * 0.5;
    const x = route.axis === 'x' ? along : route.center;
    const z = route.axis === 'x' ? route.center : along;
    assert.equal(isOnTrafficLane(x, z), true, `${route.id} centre is a road lane`);
    const outsideAcross = route.center + DISTRICT_STREETS.width * 0.5 + 0.45;
    const outsideX = route.axis === 'x' ? along : outsideAcross;
    const outsideZ = route.axis === 'x' ? outsideAcross : along;
    assert.equal(isOnTrafficLane(outsideX, outsideZ), false, `${route.id} sidewalk is not a road lane`);
  }
});

test('world seed deterministically changes ambient population placement and initial time', () => {
  const first = createInitialLivingWorld('CRT-09');
  const same = createInitialLivingWorld('CRT-09');
  const different = createInitialLivingWorld('0042-A');
  assert.equal(first.timeOfDayHours, same.timeOfDayHours);
  assert.deepEqual(first.pigeons.map((p) => [p.x, p.z]), same.pigeons.map((p) => [p.x, p.z]));
  assert.notDeepEqual(first.pigeons.map((p) => [p.x, p.z]), different.pigeons.map((p) => [p.x, p.z]));
  assert.notEqual(first.timeOfDayHours, different.timeOfDayHours);
});

test('traffic signals alternate axes with amber and all-red clearance intervals', () => {
  assert.equal(getTrafficSignalState('x', 0), 'green');
  assert.equal(getTrafficSignalState('z', 0), 'red');
  assert.equal(getTrafficSignalState('x', 10), 'amber');
  assert.equal(getTrafficSignalState('z', 10), 'red');
  assert.equal(getTrafficSignalState('x', 12), 'red');
  assert.equal(getTrafficSignalState('z', 12), 'red');
  assert.equal(getTrafficSignalState('x', 13), 'red');
  assert.equal(getTrafficSignalState('z', 13), 'green');
  assert.equal(getTrafficSignalState('z', 23), 'amber');
  assert.equal(getTrafficSignalState('z', 25), 'red');
  assert.equal(getTrafficSignalState('x', 28), 'green');
});

test('deterministic turn intents always select a connected perpendicular road', () => {
  for (const route of DISTRICT_TRAFFIC_ROUTES) {
    const alongValues = route.axis === 'x' ? [-34, -26, 26, 34] : [...DISTRICT_STREETS.horizontal, 4.4];
    for (const along of alongValues) {
      const junctionX = route.axis === 'x' ? along : route.center;
      const junctionZ = route.axis === 'x' ? route.center : along;
      for (let carId = 0; carId < 40; carId++) {
        const intent = getTrafficTurnIntent(carId, route.axis, 1, junctionX, junctionZ);
        if (intent) assert.notEqual(intent.toAxis, route.axis);
      }
    }
  }
});

test('traffic vehicles take a smooth connected turn and adopt the outgoing lane', () => {
  const world = createInitialLivingWorld();
  const candidates = world.cars.filter((car) => car.routeAxis === 'x' && car.routeId);
  let selected: (typeof candidates)[number] | null = null;
  let junctionX = 0;
  let junctionZ = 0;
  let outgoing: ReturnType<typeof getTrafficTurnIntent> = null;

  for (const car of candidates) {
    const route = DISTRICT_TRAFFIC_ROUTES.find((r) => r.id === car.routeId)!;
    for (const crossingX of DISTRICT_STREETS.vertical) {
      const intent = getTrafficTurnIntent(car.id, 'x', car.dir, crossingX, route.center);
      if (intent) {
        selected = car;
        junctionX = crossingX;
        junctionZ = route.center;
        outgoing = intent;
        break;
      }
    }
    if (selected) break;
  }
  assert.ok(selected && outgoing, 'at least one seeded car has a deterministic junction turn');
  const car = selected!;
  const route = DISTRICT_TRAFFIC_ROUTES.find((r) => r.id === car.routeId)!;
  world.cars.splice(0, world.cars.length, car);
  world.npcs.length = 0;
  world.dogs.length = 0;
  world.cats.length = 0;
  world.pigeons.length = 0;
  world.trafficSignalTime = 0;
  car.x = junctionX - car.dir * 1.82;
  car.z = route.center + (car.dir === 1 ? route.positiveLaneOffset : route.negativeLaneOffset);
  car.speed = car.cruiseSpeed;

  for (let frame = 0; frame < 70; frame++) stepLivingWorld(world, -100, -100, 0.04);

  assert.equal(car.turnCount, 1, 'vehicle completes exactly one selected turn');
  assert.equal(car.routeAxis, outgoing!.toAxis, 'vehicle is now on the perpendicular street');
  assert.equal(car.dir, outgoing!.toDir, 'vehicle adopts the outgoing direction');
  assert.equal(car.turnState, undefined, 'turn state is cleared after the curve');
  assert.equal(car.headingYaw, undefined, 'normal route heading resumes after the turn');
  assert.ok(isOnTrafficLane(car.x, car.z), 'the vehicle ends inside the connected road network');
});

test('red signals hold north/south traffic before the stop line', () => {
  const world = createInitialLivingWorld();
  const car = world.cars.find((candidate) => candidate.routeId === 'residential_west_outer' && candidate.dir === 1)!;
  world.npcs.length = 0;
  world.dogs.length = 0;
  world.cats.length = 0;
  world.pigeons.length = 0;
  world.trafficSignalTime = 0;
  car.x = -33.2;
  car.z = -29.5 - 5.0;
  car.speed = car.cruiseSpeed;
  const stopZ = car.z;
  for (let i = 0; i < 80; i++) stepLivingWorld(world, -100, -100, 0.04);
  assert.equal(car.braking, true);
  assert.ok(car.z < -29.5, 'vehicle stays before the junction while its signal is red');
  assert.ok(car.z > stopZ - 1.0, 'vehicle brakes without crossing the stop line');
});

test('living world spawns exact requested entity counts', () => {
  const world = createInitialLivingWorld();
  assert.equal(world.npcs.length, 15, 'expected original residents plus four neighborhood routines');
  assert.equal(world.npcs.filter((n) => n.hasDog).length, 2, 'expected 2 NPCs with dogs');
  assert.equal(world.dogs.length, 2, 'expected 2 dogs');
  assert.equal(world.cars.length, 36, 'expected 4 avenue cars plus two-way traffic on all 16 mapped residential streets');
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
  const avenueCars = world.cars.filter((car) => car.routeId === undefined);
  const byStyle = Object.fromEntries(avenueCars.map((car) => [car.bodyStyle, car]));

  assert.equal(world.cars.length, 36);
  assert.equal(byStyle.skoda_105?.label, 'Škoda 105 L (slonová kost)');
  assert.equal(byStyle.favorit?.label, 'Škoda Favorit 136 L (modrý)');
  assert.equal(byStyle.vb_120?.label, 'Škoda 120 L · VB');
  assert.equal(byStyle.tatra_815?.label, 'Tatra 815 S1 (oranžová)');

  const truck = byStyle.tatra_815!;
  assert.equal(truck.length, 8.1);
  assert.equal(truck.width, 2.5);
  assert.equal(truck.mass, 10800);
  assert.ok(truck.cruiseSpeed < byStyle.skoda_105!.cruiseSpeed, 'heavy truck should cruise slower than the 105');
  for (const route of DISTRICT_TRAFFIC_ROUTES) {
    const routeCars = world.cars.filter((car) => car.routeId === route.id);
    assert.equal(routeCars.length, 2, `${route.id} has one vehicle in each direction`);
    assert.deepEqual(routeCars.map((car) => car.dir).sort(), [-1, 1], `${route.id} is two-way`);
    for (const car of routeCars) {
      const expectedAcross = route.center + (car.dir === 1 ? route.positiveLaneOffset : route.negativeLaneOffset);
      const actualAcross = route.axis === 'x' ? car.z : car.x;
      const actualAlong = route.axis === 'x' ? car.x : car.z;
      assert.ok(Math.abs(actualAcross - expectedAcross) < 1e-6, `${car.label} keeps its right-hand lane`);
      assert.ok(actualAlong >= route.min && actualAlong <= route.max, `${car.label} remains inside its route bounds`);
      assert.ok(Math.abs(actualAcross - route.center) < DISTRICT_STREETS.width * 0.5, `${car.label} stays inside the carriageway`);
    }
  }
  assert.ok(world.npcs.some((npc) => npc.name === 'Marek' && npc.waypoints.some((waypoint) => waypoint.activity === 'sweep')));
});

test('north/south residential traffic yields at a zebra crossing and keeps its vertical route axis', () => {
  const world = createInitialLivingWorld();
  const car = world.cars.find((candidate) => candidate.routeId === 'residential_west_outer' && candidate.dir === 1)!;
  car.x = -33.2; car.z = -36.5; car.speed = car.cruiseSpeed;
  const startZ = car.z;
  for (let i = 0; i < 10; i++) stepLivingWorld(world, -34, -29.5, 0.04);
  assert.equal(car.braking, true);
  assert.ok(car.speed < car.cruiseSpeed);
  assert.ok(car.z > startZ);
  assert.equal(car.x, -33.2);
});

test('a resident leaves a district panelák, visits recycling, and returns through its door', () => {
  const world = createInitialLivingWorld();
  const resident = world.npcs.find((npc) => npc.name === 'Bohumila');
  assert.ok(resident);
  assert.equal(findBuildingAt(resident.x, resident.z)?.id, 'panelak_d5', 'resident starts at home inside the district panelák');
  let reachedRecycling = false;
  let returnedHome = false;
  for (let i = 0; i < 2_400; i++) {
    stepLivingWorld(world, 20, 12, 0.04);
    if (resident.activityLabel.includes('Třídí odpad')) reachedRecycling = true;
    if (reachedRecycling && findBuildingAt(resident.x, resident.z)?.id === 'panelak_d5' && resident.activityLabel.includes('Odpočívá doma')) {
      returnedHome = true;
      break;
    }
  }
  assert.equal(reachedRecycling, true, 'resident reaches the recycling station on the same sidewalk');
  assert.equal(
    returnedHome,
    true,
    `resident returns through panelak_d5 entrance (x=${resident.x.toFixed(2)}, z=${resident.z.toFixed(2)}, waypoint=${resident.waypointIdx}, label=${resident.activityLabel})`
  );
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
