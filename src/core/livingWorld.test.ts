import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialLivingWorld, stepLivingWorld } from './livingWorld';

test('living world spawns exact requested entity counts', () => {
  const world = createInitialLivingWorld();
  assert.equal(world.npcs.length, 11, 'expected 11 NPCs including the newspaper seller');
  assert.equal(world.npcs.filter((n) => n.hasDog).length, 2, 'expected 2 NPCs with dogs');
  assert.equal(world.dogs.length, 2, 'expected 2 dogs');
  assert.equal(world.cars.length, 4, 'expected 4 cars');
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
  const byStyle = Object.fromEntries(world.cars.map((car) => [car.bodyStyle, car]));

  assert.equal(world.cars.length, 4);
  assert.equal(byStyle.skoda_105?.label, 'Škoda 105 L (slonová kost)');
  assert.equal(byStyle.favorit?.label, 'Škoda Favorit 136 L (modrý)');
  assert.equal(byStyle.vb_120?.label, 'Škoda 120 L · VB');
  assert.equal(byStyle.tatra_815?.label, 'Tatra 815 S1 (oranžová)');

  const truck = byStyle.tatra_815!;
  assert.equal(truck.length, 8.1);
  assert.equal(truck.width, 2.5);
  assert.equal(truck.mass, 10800);
  assert.ok(truck.cruiseSpeed < byStyle.skoda_105!.cruiseSpeed, 'heavy truck should cruise slower than the 105');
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
