export type ElevatorFloor = 0 | 1 | 2;

export type ElevatorPhase =
  | 'idle_closed'
  | 'opening'
  | 'idle_open'
  | 'closing'
  | 'moving';

export interface ApartmentDef {
  id: string;
  buildingId: string;
  floor: 1 | 2;
  side: 'west' | 'east';
  unitLabel: string;
  ownerNpcId: number;
  ownerName: string;
  /** Bounds strictly inside the building exterior walls */
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  /** Cozy stand/rest point inside the apartment */
  homeX: number;
  homeZ: number;
  accentColor: number;
  rugColor: number;
  style: 'living' | 'study' | 'cozy' | 'family';
}

export interface ElevatorState {
  buildingId: string;
  buildingName: string;
  /** Shaft center in world XZ */
  x: number;
  z: number;
  /** Front door plane facing the lobby / landing */
  doorZ: number;
  /** +1 if door opens toward +Z (north buildings), -1 toward -Z (south buildings) */
  frontSign: 1 | -1;
  /** Cab floor interior half-extents */
  halfW: number;
  halfD: number;
  /** Waiting pad position right outside the elevator door */
  waitX: number;
  waitZ: number;
  floors: number;
  /** Continuous vertical cab elevation in meters (0, 3.5, 7.0) */
  cabY: number;
  currentFloor: ElevatorFloor;
  targetFloor: ElevatorFloor;
  queue: ElevatorFloor[];
  phase: ElevatorPhase;
  /** 0 = closed, 1 = fully open */
  doorOpen: number;
  /** Per-floor landing door open amount (0..1) */
  landingDoorOpen: [number, number, number];
  dwellTimer: number;
  chimeFlash: number;
  direction: -1 | 0 | 1;
}

export interface ElevatorEvent {
  tag: 'ElevatorChime' | 'ElevatorDoorOpen' | 'ElevatorDoorClose' | 'ElevatorArrive';
  buildingId: string;
  floor: ElevatorFloor;
  x: number;
  y: number;
  z: number;
  text?: string;
}

export interface ElevatorSystemState {
  elevators: Record<string, ElevatorState>;
  /** Building ID the player is currently riding inside (or null) */
  playerRidingBuildingId: string | null;
  /** Optional cutaway inspection override (null = auto based on player Y) */
  inspectFloorOverride: { buildingId: string; floor: ElevatorFloor } | null;
}

export const ELEVATOR_FLOOR_HEIGHT = 3.5;
export const ELEVATOR_SPEED = 2.6; // m/s smooth realistic residential lift
export const ELEVATOR_DOOR_SPEED = 2.1; // ~0.48s open/close
export const ELEVATOR_DWELL_SEC = 3.2;

export const APARTMENT_DEFS: readonly ApartmentDef[] = [
  // Panelák A (-14.5..-4.5, -9.5..-3.5) — 4 furnished apartments across 2 upper floors
  {
    id: 'a_101',
    buildingId: 'panelak_a',
    floor: 1,
    side: 'west',
    unitLabel: 'Byt 101',
    ownerNpcId: 0,
    ownerName: 'Petr & Rex',
    xMin: -14.2,
    xMax: -10.75,
    zMin: -9.15,
    zMax: -3.85,
    homeX: -12.4,
    homeZ: -5.9,
    accentColor: 0x3b6e52,
    rugColor: 0x9c4d3e,
    style: 'living',
  },
  {
    id: 'a_102',
    buildingId: 'panelak_a',
    floor: 1,
    side: 'east',
    unitLabel: 'Byt 102',
    ownerNpcId: 2,
    ownerName: 'Paní Nováková',
    xMin: -8.25,
    xMax: -4.8,
    zMin: -9.15,
    zMax: -3.85,
    homeX: -6.5,
    homeZ: -5.9,
    accentColor: 0x7c5a8c,
    rugColor: 0xb08b5a,
    style: 'cozy',
  },
  {
    id: 'a_201',
    buildingId: 'panelak_a',
    floor: 2,
    side: 'west',
    unitLabel: 'Byt 201',
    ownerNpcId: 3,
    ownerName: 'Tomáš',
    xMin: -14.2,
    xMax: -10.75,
    zMin: -9.15,
    zMax: -3.85,
    homeX: -12.4,
    homeZ: -5.9,
    accentColor: 0x34648c,
    rugColor: 0x4b5c6e,
    style: 'study',
  },
  {
    id: 'a_202',
    buildingId: 'panelak_a',
    floor: 2,
    side: 'east',
    unitLabel: 'Byt 202',
    ownerNpcId: 5,
    ownerName: 'Karel',
    xMin: -8.25,
    xMax: -4.8,
    zMin: -9.15,
    zMax: -3.85,
    homeX: -6.5,
    homeZ: -5.9,
    accentColor: 0xb5692b,
    rugColor: 0x6b5642,
    style: 'family',
  },
  // Panelák B (13.5..21.5, -9.5..-3.5) — 2 furnished upper apartments
  {
    id: 'b_103',
    buildingId: 'panelak_b',
    floor: 1,
    side: 'west',
    unitLabel: 'Byt 103',
    ownerNpcId: 4,
    ownerName: 'Eva',
    xMin: 13.8,
    xMax: 16.45,
    zMin: -9.15,
    zMax: -3.85,
    homeX: 15.1,
    homeZ: -5.9,
    accentColor: 0xa67438,
    rugColor: 0x8a5244,
    style: 'cozy',
  },
  {
    id: 'b_203',
    buildingId: 'panelak_b',
    floor: 2,
    side: 'east',
    unitLabel: 'Byt 203',
    ownerNpcId: 1,
    ownerName: 'Alena & Punťa',
    xMin: 18.55,
    xMax: 21.2,
    zMin: -9.15,
    zMax: -3.85,
    homeX: 19.8,
    homeZ: -5.9,
    accentColor: 0x8f433e,
    rugColor: 0x5c7361,
    style: 'living',
  },
];

export function getApartmentForNpc(npcId: number): ApartmentDef | null {
  return APARTMENT_DEFS.find((a) => a.ownerNpcId === npcId) ?? null;
}

export function getApartmentsInBuilding(buildingId: string): ApartmentDef[] {
  return APARTMENT_DEFS.filter((a) => a.buildingId === buildingId);
}

export function getFloorY(floor: number): number {
  return floor * ELEVATOR_FLOOR_HEIGHT;
}

export function createInitialElevatorSystem(): ElevatorSystemState {
  const mk = (
    buildingId: string,
    buildingName: string,
    x: number,
    z: number,
    frontSign: 1 | -1,
    initialFloor: ElevatorFloor = 0
  ): ElevatorState => ({
    buildingId,
    buildingName,
    x,
    z,
    doorZ: z + frontSign * 0.85,
    frontSign,
    halfW: 0.92,
    halfD: 0.8,
    waitX: x,
    waitZ: z + frontSign * 1.72,
    floors: 3,
    cabY: getFloorY(initialFloor),
    currentFloor: initialFloor,
    targetFloor: initialFloor,
    queue: [],
    phase: 'idle_closed',
    doorOpen: 0,
    landingDoorOpen: [0, 0, 0],
    dwellTimer: 0,
    chimeFlash: 0,
    direction: 0,
  });

  return {
    elevators: {
      panelak_a: mk('panelak_a', 'Panelák A', -9.5, -8.55, 1, 0),
      panelak_b: mk('panelak_b', 'Panelák B', 17.5, -8.55, 1, 0),
      panelak_c: mk('panelak_c', 'Panelák C', -12.5, 15.65, -1, 0),
      panelak_d: mk('panelak_d', 'Panelák D', 10.5, 15.65, -1, 0),
    },
    playerRidingBuildingId: null,
    inspectFloorOverride: null,
  };
}

/** Requests an elevator to travel to `floor` (or re-open doors if already there). */
export function callElevator(
  sys: ElevatorSystemState,
  buildingId: string,
  floor: ElevatorFloor
): ElevatorEvent[] {
  const el = sys.elevators[buildingId];
  if (!el) return [];
  const clamped = Math.max(0, Math.min(el.floors - 1, floor)) as ElevatorFloor;
  if (el.currentFloor === clamped && (el.phase === 'idle_closed' || el.phase === 'closing')) {
    el.phase = 'opening';
    el.targetFloor = clamped;
    el.dwellTimer = ELEVATOR_DWELL_SEC;
    return [
      {
        tag: 'ElevatorDoorOpen',
        buildingId,
        floor: clamped,
        x: el.x,
        y: el.cabY + 1.4,
        z: el.doorZ,
        text: `${el.buildingName}: výtah otevírá dveře (${clamped === 0 ? 'přízemí' : `${clamped}. patro`})`,
      },
    ];
  }
  if (el.currentFloor === clamped && el.phase === 'idle_open') {
    el.dwellTimer = ELEVATOR_DWELL_SEC;
    return [];
  }
  if (el.targetFloor !== clamped && !el.queue.includes(clamped)) {
    if (el.phase === 'idle_closed' || el.phase === 'idle_open') {
      el.targetFloor = clamped;
      el.phase = el.phase === 'idle_open' ? 'closing' : 'moving';
      el.direction = clamped > el.currentFloor ? 1 : -1;
    } else {
      el.queue.push(clamped);
    }
  }
  return [
    {
      tag: 'ElevatorChime',
      buildingId,
      floor: clamped,
      x: el.x,
      y: el.cabY + 1.6,
      z: el.doorZ,
      text: `${el.buildingName}: výtah jede do ${clamped === 0 ? 'přízemí' : `${clamped}. patra`}`,
    },
  ];
}

export function stepElevatorSystem(
  sys: ElevatorSystemState,
  rawDt: number
): ElevatorEvent[] {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return [];
  const events: ElevatorEvent[] = [];

  for (const el of Object.values(sys.elevators)) {
    if (el.chimeFlash > 0) el.chimeFlash = Math.max(0, el.chimeFlash - dt);

    switch (el.phase) {
      case 'idle_closed': {
        el.direction = 0;
        if (el.queue.length > 0) {
          const next = el.queue.shift()!;
          el.targetFloor = next;
          if (next === el.currentFloor) {
            el.phase = 'opening';
          } else {
            el.phase = 'moving';
            el.direction = next > el.currentFloor ? 1 : -1;
          }
        }
        break;
      }

      case 'opening': {
        el.doorOpen = Math.min(1, el.doorOpen + ELEVATOR_DOOR_SPEED * dt);
        if (el.doorOpen >= 1) {
          el.phase = 'idle_open';
          el.dwellTimer = ELEVATOR_DWELL_SEC;
        }
        break;
      }

      case 'idle_open': {
        el.dwellTimer -= dt;
        if (el.dwellTimer <= 0) {
          el.phase = 'closing';
          events.push({
            tag: 'ElevatorDoorClose',
            buildingId: el.buildingId,
            floor: el.currentFloor,
            x: el.x,
            y: el.cabY + 1.4,
            z: el.doorZ,
          });
        }
        break;
      }

      case 'closing': {
        el.doorOpen = Math.max(0, el.doorOpen - ELEVATOR_DOOR_SPEED * dt);
        if (el.doorOpen <= 0) {
          if (el.targetFloor !== el.currentFloor) {
            el.phase = 'moving';
            el.direction = el.targetFloor > el.currentFloor ? 1 : -1;
          } else if (el.queue.length > 0) {
            const next = el.queue.shift()!;
            el.targetFloor = next;
            if (next === el.currentFloor) {
              el.phase = 'opening';
            } else {
              el.phase = 'moving';
              el.direction = next > el.currentFloor ? 1 : -1;
            }
          } else {
            el.phase = 'idle_closed';
            el.direction = 0;
          }
        }
        break;
      }

      case 'moving': {
        const destY = getFloorY(el.targetFloor);
        const diff = destY - el.cabY;
        const absDiff = Math.abs(diff);
        // Smooth residential elevator ease-out landing curve
        const speedFactor = Math.min(1, Math.max(0.28, absDiff / 1.1));
        const step = ELEVATOR_SPEED * speedFactor * dt;
        if (absDiff <= step + 0.01) {
          el.cabY = destY;
          el.currentFloor = el.targetFloor;
          el.direction = 0;
          el.phase = 'opening';
          el.chimeFlash = 1.0;
          events.push({
            tag: 'ElevatorArrive',
            buildingId: el.buildingId,
            floor: el.currentFloor,
            x: el.x,
            y: el.cabY + 1.6,
            z: el.doorZ,
            text: `${el.buildingName}: ${el.currentFloor === 0 ? 'Přízemí' : `${el.currentFloor}. patro`}`,
          });
        } else {
          el.cabY += Math.sign(diff) * step;
          el.currentFloor = Math.round(el.cabY / ELEVATOR_FLOOR_HEIGHT) as ElevatorFloor;
        }
        break;
      }
    }

    // Sync landing doors with the active cab floor (other floors strictly closed!)
    for (let f = 0; f < 3; f++) {
      const target =
        el.phase !== 'moving' && el.currentFloor === f ? el.doorOpen : 0;
      el.landingDoorOpen[f] += (target - el.landingDoorOpen[f]) * Math.min(1, dt * 12);
    }
  }

  return events;
}

export function isPointInsideElevatorCab(
  el: ElevatorState,
  x: number,
  z: number,
  pad = 0.05
): boolean {
  return (
    Math.abs(x - el.x) <= el.halfW - pad &&
    Math.abs(z - el.z) <= el.halfD - pad
  );
}

export function findNearestElevator(
  sys: ElevatorSystemState,
  x: number,
  y: number,
  z: number,
  maxDist = 3.2
): { elevator: ElevatorState; floor: ElevatorFloor; insideCab: boolean; dist: number } | null {
  let best: { elevator: ElevatorState; floor: ElevatorFloor; insideCab: boolean; dist: number } | null = null;
  for (const el of Object.values(sys.elevators)) {
    const insideCab = isPointInsideElevatorCab(el, x, z, -0.05);
    const dx = x - el.waitX;
    const dz = z - el.waitZ;
    const dist = insideCab ? 0 : Math.hypot(dx, dz);
    if (dist <= maxDist) {
      const floor = Math.max(0, Math.min(2, Math.round(y / ELEVATOR_FLOOR_HEIGHT))) as ElevatorFloor;
      if (!best || dist < best.dist) {
        best = { elevator: el, floor, insideCab, dist };
      }
    }
  }
  return best;
}

/**
 * Computes which floor should be shown with cutaway inside a building
 * so upper floors and roof never occlude the player or inspected apartment.
 */
export function getActiveCutawayFloor(
  sys: ElevatorSystemState,
  buildingId: string,
  playerX: number,
  playerY: number,
  playerZ: number,
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number
): ElevatorFloor | null {
  if (sys.inspectFloorOverride && sys.inspectFloorOverride.buildingId === buildingId) {
    return sys.inspectFloorOverride.floor;
  }
  const insideXZ = playerX >= xMin && playerX <= xMax && playerZ >= zMin && playerZ <= zMax;
  if (insideXZ || sys.playerRidingBuildingId === buildingId) {
    return Math.max(0, Math.min(2, Math.round(playerY / ELEVATOR_FLOOR_HEIGHT))) as ElevatorFloor;
  }
  return null;
}
