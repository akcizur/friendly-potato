import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APARTMENT_DEFS,
  ELEVATOR_FLOOR_HEIGHT,
  callElevator,
  createInitialElevatorSystem,
  findNearestElevator,
  getApartmentForNpc,
  stepElevatorSystem,
} from './elevatorSystem';

test('elevator opens doors, travels smoothly to floor 2, chimes on arrival, and returns', () => {
  const sys = createInitialElevatorSystem();
  const el = sys.elevators.panelak_a;
  assert.equal(el.currentFloor, 0);
  assert.equal(el.phase, 'idle_closed');

  const callEvts = callElevator(sys, 'panelak_a', 2);
  assert.equal(callEvts[0]?.tag, 'ElevatorChime');
  assert.equal(el.targetFloor, 2);

  let arrived = false;
  for (let i = 0; i < 200; i++) {
    const evts = stepElevatorSystem(sys, 0.04);
    if (evts.some((e) => e.tag === 'ElevatorArrive' && e.floor === 2)) {
      arrived = true;
      break;
    }
  }
  assert.ok(arrived, 'elevator must arrive at floor 2');
  assert.ok(Math.abs(el.cabY - 2 * ELEVATOR_FLOOR_HEIGHT) < 0.05);

  // Let door finish opening
  for (let i = 0; i < 40; i++) stepElevatorSystem(sys, 0.04);
  assert.equal(el.phase, 'idle_open');
  assert.ok(el.doorOpen > 0.95);
  assert.ok(el.landingDoorOpen[2] > 0.9);
  assert.ok(el.landingDoorOpen[0] < 0.05);

  // Call back down to ground floor
  callElevator(sys, 'panelak_a', 0);
  for (let i = 0; i < 260; i++) stepElevatorSystem(sys, 0.04);
  assert.equal(el.currentFloor, 0);
  assert.ok(el.cabY < 0.05);
});

test('NPC apartments map cleanly inside panelak exterior bounds', () => {
  assert.ok(APARTMENT_DEFS.length >= 6);
  const petrApt = getApartmentForNpc(0);
  assert.ok(petrApt);
  assert.equal(petrApt?.buildingId, 'panelak_a');
  assert.equal(petrApt?.floor, 1);

  const sys = createInitialElevatorSystem();
  const near = findNearestElevator(sys, sys.elevators.panelak_a.waitX, 0, sys.elevators.panelak_a.waitZ);
  assert.ok(near);
  assert.equal(near?.elevator.buildingId, 'panelak_a');
  assert.equal(near?.insideCab, false);
});
