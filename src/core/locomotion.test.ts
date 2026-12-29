import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBlendWeights,
  ALL_BUILDING_DEFS,
  COURSE,
  DISTRICT_PANELAKS,
  DISTRICT_BUILDING_DEFS,
  DISTRICT_CITY_BUILDINGS,
  DISTRICT_CITY_BUILDING_DEFS,
  DISTRICT_GARAGES,
  DISTRICT_PARKED_CARS,
  DISTRICT_PARKING_LOTS,
  DISTRICT_TRAFFIC_ROUTES,
  DISTRICT_RECYCLING_STATIONS,
  DISTRICT_STREET_LAMPS,
  DISTRICT_STREETS,
  DISTRICT_TREES,
  STREET_LAMP_PLACEMENTS,
  createInitialState,
  getIsometricYawRadians,
  isInsideBuilding,
  sampleGround,
  resolveWorldObstacles,
  screenInputToWorld,
  stepLocomotion,
  triggerClipPreview,
  triggerInteractable,
  wrapIsoAngleIndex,
  WORLD_BOUND_X,
  WORLD_BOUND_Z,
} from './locomotion';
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

test('computeBlendWeights returns 100% idle at origin', () => {
  const w = computeBlendWeights(0, 0);
  assert.equal(w.idle, 1);
  assert.equal(w.walkFwd, 0);
  assert.equal(w.runFwd, 0);
});

test('computeBlendWeights balances forward walk and full run thresholds', () => {
  const walk = computeBlendWeights(0, 0.4);
  assert.equal(walk.idle, 0);
  assert.equal(walk.walkFwd, 1);
  assert.equal(walk.runFwd, 0);

  const run = computeBlendWeights(0, 1.0);
  assert.equal(run.walkFwd, 0);
  assert.equal(run.runFwd, 1);

  const diag = computeBlendWeights(1, 1);
  assert.ok(diag.runFwd > 0.4 && diag.runRight > 0.4);
});

test('sídliště layout has strictly single-story buildings including 3 enterable shops', () => {
  assert.ok(COURSE.buildings.length >= 6);
  for (const b of COURSE.buildings) {
    assert.ok(b.height <= 3.6, `expected single-story building height for ${b.name}, got ${b.height}`);
  }
  const shops = COURSE.buildings.filter((b) => b.kind !== 'panelak');
  assert.equal(shops.length, 3);
  assert.ok(shops.every((s) => s.enterable));
});

test('sampleGround detects road, crosswalks, sidewalks, shops, panel house, and grass', () => {
  assert.equal(sampleGround(0.5, 0.4).surface, 'Chodník');
  assert.equal(sampleGround(-6.0, 4.4).surface, 'Přechod');
  assert.equal(sampleGround(6.0, 4.4).surface, 'Přechod');
  assert.equal(sampleGround(0.0, 4.4).surface, 'Silnice');
  assert.equal(sampleGround(-26.0, -4.0).surface, 'Obytná ulice');

  assert.equal(sampleGround(-9.5, -6.0).surface, 'Panelák A');
  assert.equal(sampleGround(0.5, -5.5).surface, 'Potraviny');
  assert.equal(sampleGround(8.5, -5.5).surface, 'Pekárna');
  assert.equal(sampleGround(-1.5, 12.5).surface, 'Lékárna');
});

test('expanded city has a four-times-larger playable area and a connected mixed-use street grid', () => {
  assert.equal(WORLD_BOUND_X, 108);
  assert.equal(WORLD_BOUND_Z, 84);
  assert.equal(DISTRICT_STREETS.horizontal.length, 8);
  assert.equal(DISTRICT_STREETS.vertical.length, 8);
  assert.equal(DISTRICT_TRAFFIC_ROUTES.length, 16);
  assert.equal(DISTRICT_CITY_BUILDINGS.length, 12);
  assert.equal(DISTRICT_CITY_BUILDING_DEFS.length, 12);
  assert.deepEqual(
    new Set(DISTRICT_CITY_BUILDINGS.map((building) => building.kind)),
    new Set(['rodinny_dum', 'kancelare', 'skola', 'obchod', 'garazovy_blok', 'dilna', 'ordinace'])
  );
  for (const building of DISTRICT_CITY_BUILDINGS) {
    const def = DISTRICT_CITY_BUILDING_DEFS.find((candidate) => candidate.id === building.id)!;
    assert.equal(def.enterable, false, 'outer city buildings use solid perimeter collision until interiors are authored');
    assert.equal(
      resolveWorldObstacles(building.x, building.z, building.x, building.z, 0.3).hit,
      true,
      `${building.name} blocks the player instead of being decorative scenery`
    );
    assert.equal(sampleGround(building.x, building.z).surface, building.name);
  }

  assert.equal(DISTRICT_PANELAKS.length, 10);
  assert.ok(DISTRICT_PANELAKS.every((building) => building.floors >= 4));
  assert.equal(DISTRICT_RECYCLING_STATIONS.length, 6);
  assert.ok(STREET_LAMP_PLACEMENTS.length >= 40, 'lamps cover the avenue and both axes of the residential grid');
  const building = DISTRICT_PANELAKS[0];
  const buildingDef = DISTRICT_BUILDING_DEFS[0];
  const sideWallX = building.x - building.width * 0.5 + 0.2;
  assert.equal(resolveWorldObstacles(sideWallX, building.z, sideWallX, building.z, 0.3).hit, true);
  assert.ok(buildingDef.enterable, 'panelak doors use the shared enterable building model');
  const doorZ = buildingDef.doorSide === 'south' ? buildingDef.zMax : buildingDef.zMin;
  const outsideZ = doorZ + (buildingDef.doorSide === 'south' ? 1.2 : -1.2);
  const insideZ = doorZ - (buildingDef.doorSide === 'south' ? 0.02 : -0.02);
  assert.equal(resolveWorldObstacles(building.x, insideZ, building.x, outsideZ, 0.3).hit, true, 'closed door blocks entry');
  assert.equal(resolveWorldObstacles(building.x, insideZ, building.x, outsideZ, 0.3, { allowOpenDoorFor: () => true }).hit, false, 'proximity-open door allows entry');
  assert.ok(isInsideBuilding(building.x, insideZ), 'entered district lobby is detected as indoors');
  for (const def of DISTRICT_BUILDING_DEFS) {
    const doorZ = def.doorSide === 'south' ? def.zMax : def.zMin;
    const outsideZ = doorZ + (def.doorSide === 'south' ? 1.2 : -1.2);
    const insideZ = doorZ - (def.doorSide === 'south' ? 0.02 : -0.02);
    assert.equal(
      resolveWorldObstacles(def.doorXCenter, insideZ, def.doorXCenter, outsideZ, 0.3, {
        allowOpenDoorFor: (candidate) => candidate.id === def.id,
      }).hit,
      false,
      `${def.name} has a usable shared entrance opening`
    );
    assert.equal(isInsideBuilding(def.doorXCenter, insideZ), true, `${def.name} lobby is recognized as indoors`);
  }
  assert.equal(sampleGround(0, DISTRICT_STREETS.horizontal[0]).surface, 'Obytná ulice');
  assert.ok(DISTRICT_TRAFFIC_ROUTES.filter((route) => route.axis === 'x').every((route) => route.min <= -50 && route.max >= 50), 'east/west traffic spans the district');
  assert.ok(DISTRICT_TRAFFIC_ROUTES.filter((route) => route.axis === 'z').every((route) => route.min <= -40 && route.max >= 40), 'north/south traffic spans the district');
  assert.ok(DISTRICT_TRAFFIC_ROUTES.filter((route) => route.axis === 'x').every((route) => route.crossings.length === DISTRICT_STREETS.vertical.length), 'east/west routes have all connector crossings');
  assert.ok(DISTRICT_TRAFFIC_ROUTES.filter((route) => route.axis === 'z').every((route) => route.crossings.length === DISTRICT_STREETS.horizontal.length + 1), 'north/south routes cross all local roads and the avenue');
  for (const station of DISTRICT_RECYCLING_STATIONS) {
    for (const building of ALL_BUILDING_DEFS) {
      const gapX = Math.max(0, building.xMin - (station.x + 0.98), (station.x - 0.98) - building.xMax);
      const gapZ = Math.max(0, building.zMin - (station.z + 0.56), (station.z - 0.56) - building.zMax);
      assert.ok(Math.hypot(gapX, gapZ) > 0.25, `recycling station at ${station.x},${station.z} clears ${building.name} and its entrance apron`);
    }
  }
  assert.equal(DISTRICT_PARKING_LOTS.length, 2);
  assert.equal(DISTRICT_PARKED_CARS.length, 4);
  assert.equal(sampleGround(-45.5, 12.5).surface, 'Parkoviště');
});

test('street grid, sidewalks, trees and recycling points keep clear of every building and traffic lane', () => {
  const streetHalfExtent = DISTRICT_STREETS.width * 0.5 + DISTRICT_STREETS.sidewalkWidth;
  for (const building of ALL_BUILDING_DEFS) {
    const cx = (building.xMin + building.xMax) * 0.5;
    const cz = (building.zMin + building.zMax) * 0.5;
    const halfW = (building.xMax - building.xMin) * 0.5;
    const halfD = (building.zMax - building.zMin) * 0.5;
    assert.ok(Math.abs(cx) + halfW < WORLD_BOUND_X, `${building.name} remains inside east/west map bounds`);
    assert.ok(Math.abs(cz) + halfD < WORLD_BOUND_Z, `${building.name} remains inside north/south map bounds`);
    for (const streetZ of DISTRICT_STREETS.horizontal) {
      assert.ok(Math.abs(cz - streetZ) >= halfD + streetHalfExtent, `${building.name} clears horizontal street ${streetZ}`);
    }
    for (const streetX of DISTRICT_STREETS.vertical) {
      assert.ok(Math.abs(cx - streetX) >= halfW + streetHalfExtent, `${building.name} clears vertical street ${streetX}`);
    }
    const intersectsAvenue = building.zMin < COURSE.road.zMax && building.zMax > COURSE.road.zMin;
    assert.equal(intersectsAvenue, false, `${building.name} does not overlap the main avenue`);
  }

  for (const tree of DISTRICT_TREES) {
    assert.ok(DISTRICT_STREETS.horizontal.every((streetZ) => Math.abs(tree.z - streetZ) > DISTRICT_STREETS.width * 0.5 + 0.3), `tree at ${tree.x},${tree.z} clears road lanes`);
    assert.ok(DISTRICT_STREETS.vertical.every((streetX) => Math.abs(tree.x - streetX) > DISTRICT_STREETS.width * 0.5 + 0.3), `tree at ${tree.x},${tree.z} clears road lanes`);
    for (const building of ALL_BUILDING_DEFS) {
      const gapX = Math.max(0, building.xMin - tree.x, tree.x - building.xMax);
      const gapZ = Math.max(0, building.zMin - tree.z, tree.z - building.zMax);
      assert.ok(Math.hypot(gapX, gapZ) > tree.scale * 1.65, `tree at ${tree.x},${tree.z} clears ${building.name}`);
    }
  }
  for (const lamp of DISTRICT_STREET_LAMPS) {
    assert.ok(DISTRICT_STREETS.horizontal.every((streetZ) => Math.abs(lamp.z - streetZ) > DISTRICT_STREETS.width * 0.5 + 0.18), `lamp at ${lamp.x},${lamp.z} clears horizontal traffic`);
    assert.ok(DISTRICT_STREETS.vertical.every((streetX) => Math.abs(lamp.x - streetX) > DISTRICT_STREETS.width * 0.5 + 0.18), `lamp at ${lamp.x},${lamp.z} clears vertical traffic`);
  }
  for (const station of DISTRICT_RECYCLING_STATIONS) {
    assert.ok(DISTRICT_STREETS.horizontal.every((streetZ) => Math.abs(station.z - streetZ) > DISTRICT_STREETS.width * 0.5 + 0.56), `recycling station at ${station.x},${station.z} clears horizontal traffic`);
    assert.ok(DISTRICT_STREETS.vertical.every((streetX) => Math.abs(station.x - streetX) > DISTRICT_STREETS.width * 0.5 + 0.98), `recycling station at ${station.x},${station.z} clears vertical traffic`);
  }
  for (const lot of DISTRICT_PARKING_LOTS) {
    assert.ok(DISTRICT_STREETS.horizontal.every((streetZ) => Math.abs(lot.z - streetZ) > lot.depth * 0.5 + streetHalfExtent), `${lot.id} clears street and sidewalk`);
    assert.ok(DISTRICT_STREETS.vertical.every((streetX) => Math.abs(lot.x - streetX) > lot.width * 0.5 + streetHalfExtent), `${lot.id} clears cross street`);
  }
  for (const car of DISTRICT_PARKED_CARS) {
    assert.ok(DISTRICT_PARKING_LOTS.some((lot) =>
      Math.abs(car.x - lot.x) < lot.width * 0.5 && Math.abs(car.z - lot.z) < lot.depth * 0.5
    ), `${car.id} is inside a marked off-street lot`);
  }
  for (const garage of DISTRICT_GARAGES) {
    const garageHalfW = garage.width * 0.5;
    const garageHalfD = garage.depth * 0.5;
    assert.ok(DISTRICT_STREETS.horizontal.every((streetZ) => Math.abs(garage.z - streetZ) >= garageHalfD + streetHalfExtent), `${garage.id} clears street and sidewalk`);
    assert.ok(DISTRICT_STREETS.vertical.every((streetX) => Math.abs(garage.x - streetX) >= garageHalfW + streetHalfExtent), `${garage.id} clears cross street`);
    assert.ok(ALL_BUILDING_DEFS.every((building) =>
      garage.x + garageHalfW <= building.xMin || garage.x - garageHalfW >= building.xMax ||
      garage.z + garageHalfD <= building.zMin || garage.z - garageHalfD >= building.zMax
    ), `${garage.id} does not overlap a building`);
  }
});

test('stepLocomotion handles jump -> fall -> land -> locomotion cycle across frame rates', () => {
  for (const dt of [0.004, 0.008, 0.016, 0.02, 0.033]) {
    const state = createInitialState();
    const seenStates = new Set<string>();

    stepLocomotion(state, { ...EMPTY_INPUT, jumpPressed: true }, DEFAULT_CONFIG, dt);
    assert.equal(state.activeState, 'Jump', `dt=${dt}: expected Jump on takeoff`);
    assert.equal(state.isGrounded, false, `dt=${dt}: expected airborne on takeoff`);
    assert.equal(state.lastEventTag, 'JumpTakeoff');

    const totalSteps = Math.ceil(1.6 / dt);
    for (let i = 0; i < totalSteps; i++) {
      stepLocomotion(state, EMPTY_INPUT, DEFAULT_CONFIG, dt);
      seenStates.add(state.activeState);
    }

    assert.ok(seenStates.has('Fall'), `dt=${dt}: expected to enter Fall state`);
    assert.ok(seenStates.has('Land'), `dt=${dt}: expected to enter Land state`);
    assert.equal(state.isGrounded, true, `dt=${dt}: expected grounded after landing`);
    assert.equal(state.activeState, 'Locomotion', `dt=${dt}: expected clean return to Locomotion`);
    assert.ok(state.events.some((e) => e.tag === 'LandImpact'), `dt=${dt}: expected LandImpact event`);
  }
});

test('stepLocomotion toggles crouch and updates speed ratio correctly', () => {
  const state = createInitialState();
  stepLocomotion(state, { ...EMPTY_INPUT, crouchToggle: true }, DEFAULT_CONFIG, 0.016);
  assert.equal(state.isCrouching, true);
  assert.equal(state.activeState, 'CrouchBlend');

  for (let i = 0; i < 30; i++) {
    stepLocomotion(state, { ...EMPTY_INPUT, moveZ: 1 }, DEFAULT_CONFIG, 0.03);
  }
  assert.ok(state.speedParam > 0.15 && state.speedParam < 0.35);
  assert.ok(state.z < 0.3);
});

test('triggerClipPreview transitions into combat Death and wakes via GetUp', () => {
  const state = createInitialState();
  triggerClipPreview(state, 'death', DEFAULT_CONFIG);
  assert.equal(state.activeState, 'Death');
  assert.equal(state.lastEventTag, 'CharacterDefeated');

  stepLocomotion(state, { ...EMPTY_INPUT, jumpPressed: true }, DEFAULT_CONFIG, 0.016);
  assert.equal(state.activeState, 'GetUp');
});

test('interactables trigger matching states and track unique completion IDs', () => {
  const state = createInitialState();
  assert.equal(state.interactables.length, 3);

  triggerInteractable(state, 'button_console', DEFAULT_CONFIG);
  triggerInteractable(state, 'button_console', DEFAULT_CONFIG);
  assert.equal(state.activeState, 'Interact');
  assert.equal(state.completedStationIds.length, 1);

  triggerInteractable(state, 'pickup_crate', DEFAULT_CONFIG);
  assert.equal(state.cubePickedUp, true);
  assert.equal(state.completedStationIds.length, 2);

  triggerInteractable(state, 'lever_station', DEFAULT_CONFIG);
  assert.equal(state.completedStationIds.length, 3);
});

test('enterable shops and Panelák A open sliding doors automatically and switch isIndoor', () => {
  const shop = COURSE.buildings.find((b) => b.id === 'shop_potraviny')!;
  assert.equal(isInsideBuilding(shop.doorXCenter, shop.zMin + 2), true);
  assert.equal(isInsideBuilding(shop.doorXCenter, shop.zMax + 2), false);

  const state = createInitialState();
  state.x = shop.doorXCenter;
  state.z = shop.zMax + 1.8;
  for (let i = 0; i < 30; i++) {
    stepLocomotion(state, EMPTY_INPUT, DEFAULT_CONFIG, 0.04);
  }
  assert.ok(state.buildingDoorOpenAmount > 0.85);

  for (let i = 0; i < 45; i++) {
    stepLocomotion(state, { ...EMPTY_INPUT, moveZ: 1 }, DEFAULT_CONFIG, 0.04);
  }
  assert.equal(state.isIndoor, true);
  assert.equal(state.surfaceName, 'Potraviny');

  // Walk back out onto sidewalk (30 frames @ sprint lands cleanly on sidewalk in front of Potraviny)
  for (let i = 0; i < 30; i++) {
    stepLocomotion(state, { ...EMPTY_INPUT, moveZ: -1, sprint: true }, DEFAULT_CONFIG, 0.04);
  }
  assert.equal(state.isIndoor, false);
  assert.equal(state.surfaceName, 'Chodník');
});

test('isometric angle helpers wrap across 4 90-degree views and map WASD camera-relatively', () => {
  assert.equal(wrapIsoAngleIndex(0), 0);
  assert.equal(wrapIsoAngleIndex(4), 0);
  assert.equal(wrapIsoAngleIndex(-1), 3);
  assert.equal(wrapIsoAngleIndex(5), 1);

  const yaw0 = getIsometricYawRadians(0);
  const yaw1 = getIsometricYawRadians(1);
  assert.ok(Math.abs(yaw1 - yaw0 - Math.PI / 2) < 1e-6);

  const fwd0 = screenInputToWorld(0, 1, 0);
  assert.ok(Math.abs(fwd0.moveX) < 1e-6 && Math.abs(fwd0.moveZ - 1) < 1e-6);
  const right0 = screenInputToWorld(1, 0, 0);
  assert.ok(Math.abs(right0.moveX - 1) < 1e-6 && Math.abs(right0.moveZ) < 1e-6);
});
