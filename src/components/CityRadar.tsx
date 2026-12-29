import React from 'react';
import {
  ALL_BUILDING_DEFS,
  COURSE,
  DISTRICT_GARAGES,
  DISTRICT_PARKED_CARS,
  DISTRICT_PARKING_LOTS,
  DISTRICT_RECYCLING_STATIONS,
  DISTRICT_STREETS,
  DISTRICT_TREES,
  WORLD_BOUND_X,
  WORLD_BOUND_Z,
} from '../core/locomotion';

interface MapMarker {
  x: number;
  z: number;
}

interface CityRadarProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  npcs: readonly MapMarker[];
  cars: readonly MapMarker[];
  waypoint: MapMarker | null;
  onSetWaypoint: (point: MapMarker) => void;
}

const MAP_SIZE = 200;
const MAP_CENTER = MAP_SIZE * 0.5;
const MAP_RADIUS = 92;
const RANGE_METERS = 40;
const METERS_TO_PIXELS = MAP_RADIUS / RANGE_METERS;

function pointOnMap(x: number, z: number, playerX: number, playerZ: number) {
  return {
    x: MAP_CENTER + (x - playerX) * METERS_TO_PIXELS,
    y: MAP_CENTER + (z - playerZ) * METERS_TO_PIXELS,
  };
}

export const CityRadar: React.FC<CityRadarProps> = ({
  playerX,
  playerZ,
  playerYaw,
  npcs,
  cars,
  waypoint,
  onSetWaypoint,
}) => {
  const setWaypointFromClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const map = event.currentTarget.querySelector('svg');
    if (!map) return;
    const bounds = map.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    const mapX = ((event.clientX - bounds.left) / bounds.width) * MAP_SIZE;
    const mapY = ((event.clientY - bounds.top) / bounds.height) * MAP_SIZE;
    const dx = (mapX - MAP_CENTER) / METERS_TO_PIXELS;
    const dz = (mapY - MAP_CENTER) / METERS_TO_PIXELS;
    if (Math.hypot(dx, dz) > RANGE_METERS) return;
    onSetWaypoint({
      x: Math.max(-WORLD_BOUND_X, Math.min(WORLD_BOUND_X, playerX + dx)),
      z: Math.max(-WORLD_BOUND_Z, Math.min(WORLD_BOUND_Z, playerZ + dz)),
    });
  };

  const waypointDelta = waypoint
    ? { x: waypoint.x - playerX, z: waypoint.z - playerZ }
    : null;
  const waypointDistance = waypointDelta ? Math.hypot(waypointDelta.x, waypointDelta.z) : 0;
  const waypointMapPoint = waypointDelta
    ? (() => {
        const scale = Math.min(1, (RANGE_METERS - 2) / Math.max(0.001, waypointDistance));
        return pointOnMap(playerX + waypointDelta.x * scale, playerZ + waypointDelta.z * scale, playerX, playerZ);
      })()
    : null;

  return (
    <div
      data-pixel-ui="city-radar"
      className="pointer-events-auto absolute top-[124px] right-3.5 z-20 flex w-28 flex-col items-center gap-1 font-mono sm:w-36 md:w-40"
    >
      <button
        type="button"
        onClick={setWaypointFromClick}
        aria-label="Kruhová GPS mapa. Kliknutím nastav cíl."
        title="Kruhová GPS mapa · kliknutím nastav cíl"
        className="relative aspect-square w-full rounded-full border border-[#dce8d9]/60 bg-[#080c0b]/90 p-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.5)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f2a22a]"
      >
        <svg viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`} className="block h-full w-full rounded-full" role="img" aria-hidden="true">
          <defs>
            <clipPath id="city-radar-clip">
              <circle cx={MAP_CENTER} cy={MAP_CENTER} r={MAP_RADIUS} />
            </clipPath>
            <radialGradient id="city-radar-fade">
              <stop offset="0%" stopColor="#15201d" stopOpacity="0.92" />
              <stop offset="76%" stopColor="#101714" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#090d0c" stopOpacity="1" />
            </radialGradient>
          </defs>
          <circle cx={MAP_CENTER} cy={MAP_CENTER} r={MAP_RADIUS} fill="url(#city-radar-fade)" />
          <g clipPath="url(#city-radar-clip)">
            {DISTRICT_STREETS.horizontal.map((streetZ) => {
              const edge = DISTRICT_STREETS.width * METERS_TO_PIXELS * 0.5;
              const y = pointOnMap(0, streetZ, playerX, playerZ).y;
              return <rect key={`h-road-${streetZ}`} x="0" y={y - edge} width={MAP_SIZE} height={edge * 2} fill="#69716d" opacity="0.72" />;
            })}
            {DISTRICT_STREETS.vertical.map((streetX) => {
              const edge = DISTRICT_STREETS.width * METERS_TO_PIXELS * 0.5;
              const x = pointOnMap(streetX, 0, playerX, playerZ).x;
              return <rect key={`v-road-${streetX}`} x={x - edge} y="0" width={edge * 2} height={MAP_SIZE} fill="#69716d" opacity="0.72" />;
            })}
            <rect
              x="0"
              y={pointOnMap(0, COURSE.road.zMin, playerX, playerZ).y}
              width={MAP_SIZE}
              height={(COURSE.road.zMax - COURSE.road.zMin) * METERS_TO_PIXELS}
              fill="#69716d"
              opacity="0.9"
            />
            {DISTRICT_STREETS.horizontal.flatMap((streetZ) => [
              ...DISTRICT_STREETS.vertical.flatMap((streetX) =>
                Array.from({ length: 5 }, (_, stripe) => {
                  const p = pointOnMap(streetX + (stripe - 2) * 0.42, streetZ, playerX, playerZ);
                  return <rect key={`district-crossing-${streetX}-${streetZ}-${stripe}`} x={p.x - 0.32} y={p.y - (DISTRICT_STREETS.width - 0.55) * METERS_TO_PIXELS * 0.5} width="0.64" height={(DISTRICT_STREETS.width - 0.55) * METERS_TO_PIXELS} fill="#f1eee5" opacity="0.92" />;
                })
              ),
            ])}
            {COURSE.road.crosswalkXs.flatMap((crossingX) =>
              Array.from({ length: 5 }, (_, stripe) => {
                const p = pointOnMap(crossingX + (stripe - 2) * 0.42, COURSE.road.centerZ, playerX, playerZ);
                return <rect key={`avenue-crossing-${crossingX}-${stripe}`} x={p.x - 0.32} y={p.y - COURSE.road.width * METERS_TO_PIXELS * 0.5} width="0.64" height={COURSE.road.width * METERS_TO_PIXELS} fill="#f1eee5" opacity="0.92" />;
              })
            )}
            {DISTRICT_STREETS.vertical.flatMap((streetX) =>
              Array.from({ length: 5 }, (_, stripe) => {
                const p = pointOnMap(streetX, COURSE.road.centerZ + (stripe - 2) * 0.42, playerX, playerZ);
                return <rect key={`avenue-connector-crossing-${streetX}-${stripe}`} x={p.x - DISTRICT_STREETS.width * METERS_TO_PIXELS * 0.5} y={p.y - 0.32} width={DISTRICT_STREETS.width * METERS_TO_PIXELS} height="0.64" fill="#f1eee5" opacity="0.92" />;
              })
            )}
            {ALL_BUILDING_DEFS.map((building) => {
              const topLeft = pointOnMap(building.xMin, building.zMin, playerX, playerZ);
              const bottomRight = pointOnMap(building.xMax, building.zMax, playerX, playerZ);
              const isResidential = building.kind === 'panelak' || building.kind === 'rodinny_dum';
              const isCommercial = ['potraviny', 'pekarna', 'lekarna', 'obchod'].includes(building.kind);
              const buildingFill = isResidential ? '#829390' : isCommercial ? '#c08e53' : '#748ea0';
              const doorZ = building.doorSide === 'south' ? building.zMax : building.zMin;
              const door = pointOnMap(building.doorXCenter, doorZ, playerX, playerZ);
              return (
                <g key={building.id}>
                  <rect
                    x={topLeft.x}
                    y={topLeft.y}
                    width={Math.max(3, bottomRight.x - topLeft.x)}
                    height={Math.max(3, bottomRight.y - topLeft.y)}
                    rx="2"
                    fill={buildingFill}
                    stroke="#d7dfd8"
                    strokeWidth="1"
                    opacity="0.92"
                  />
                  {building.enterable && <circle cx={door.x} cy={door.y} r="2.1" fill="#ffd36c" />}
                </g>
              );
            })}
            {DISTRICT_GARAGES.map((garage) => {
              const p = pointOnMap(garage.x, garage.z, playerX, playerZ);
              const width = garage.width * METERS_TO_PIXELS;
              const height = garage.depth * METERS_TO_PIXELS;
              return <rect key={garage.id} x={p.x - width * 0.5} y={p.y - height * 0.5} width={width} height={height} rx="1" fill="#74624f" stroke="#d5c5a6" strokeWidth="1" />;
            })}
            {DISTRICT_PARKING_LOTS.map((lot) => {
              const p = pointOnMap(lot.x, lot.z, playerX, playerZ);
              const width = lot.width * METERS_TO_PIXELS;
              const height = lot.depth * METERS_TO_PIXELS;
              return <rect key={lot.id} x={p.x - width * 0.5} y={p.y - height * 0.5} width={width} height={height} fill="#777d80" stroke="#d7d9d3" strokeWidth="0.7" opacity="0.9" />;
            })}
            {DISTRICT_PARKED_CARS.map((car) => {
              const p = pointOnMap(car.x, car.z, playerX, playerZ);
              return <rect key={car.id} x={p.x - 4.2} y={p.y - 2.0} width="8.4" height="4" rx="0.8" fill="#aab5bd" stroke="#e9eee9" strokeWidth="0.7" />;
            })}
            {DISTRICT_TREES.map((tree, index) => {
              const p = pointOnMap(tree.x, tree.z, playerX, playerZ);
              return <circle key={`tree-${index}`} cx={p.x} cy={p.y} r="2.2" fill="#71a970" stroke="#d0e7bb" strokeWidth="0.7" />;
            })}
            {DISTRICT_RECYCLING_STATIONS.map((station, index) => {
              const p = pointOnMap(station.x, station.z, playerX, playerZ);
              return <rect key={`recycling-${index}`} x={p.x - 2.2} y={p.y - 2.2} width="4.4" height="4.4" rx="0.7" fill="#62c893" stroke="#d4f1df" strokeWidth="0.7" />;
            })}
            {cars.map((car, index) => {
              const p = pointOnMap(car.x, car.z, playerX, playerZ);
              if (Math.hypot(p.x - MAP_CENTER, p.y - MAP_CENTER) > MAP_RADIUS) return null;
              return <rect key={`car-${index}`} x={p.x - 4.2} y={p.y - 2.1} width="8.4" height="4.2" rx="1" fill="#ec6b52" stroke="#fee1d6" strokeWidth="0.7" />;
            })}
            {npcs.map((npc, index) => {
              const p = pointOnMap(npc.x, npc.z, playerX, playerZ);
              if (Math.hypot(p.x - MAP_CENTER, p.y - MAP_CENTER) > MAP_RADIUS) return null;
              return <circle key={`npc-${index}`} cx={p.x} cy={p.y} r="1.8" fill="#f2bd61" stroke="#241d14" strokeWidth="0.6" />;
            })}
            {waypointMapPoint && (
              <g>
                <line x1={MAP_CENTER} y1={MAP_CENTER} x2={waypointMapPoint.x} y2={waypointMapPoint.y} stroke="#f2a22a" strokeWidth="1.7" strokeDasharray="4 3" />
                <circle cx={waypointMapPoint.x} cy={waypointMapPoint.y} r="4.4" fill="#f2a22a" stroke="#fff0c8" strokeWidth="1.2" />
              </g>
            )}
            <g transform={`rotate(${-playerYaw * 180 / Math.PI} ${MAP_CENTER} ${MAP_CENTER})`}>
              <path d={`M ${MAP_CENTER} ${MAP_CENTER - 8} L ${MAP_CENTER - 5.2} ${MAP_CENTER + 5.2} L ${MAP_CENTER} ${MAP_CENTER + 2.4} L ${MAP_CENTER + 5.2} ${MAP_CENTER + 5.2} Z`} fill="#f5f7ec" stroke="#101614" strokeWidth="1.6" />
            </g>
          </g>
          <circle cx={MAP_CENTER} cy={MAP_CENTER} r={MAP_RADIUS} fill="none" stroke="#dce8d9" strokeOpacity="0.72" strokeWidth="1.2" />
          <path d={`M ${MAP_CENTER} 5 L ${MAP_CENTER - 3.2} 12 L ${MAP_CENTER + 3.2} 12 Z`} fill="#f2a22a" />
          <text x={MAP_CENTER} y="20" textAnchor="middle" fill="#f4f3e8" fontSize="8" fontWeight="700">N</text>
        </svg>
      </button>
      <div className="rounded-sm border border-[#dce8d9]/30 bg-[#080c0b]/90 px-1.5 py-0.5 text-center text-[8px] leading-tight text-[#dce8d9] tabular-nums sm:text-[9px]">
        GPS X {playerX.toFixed(1)} · Z {playerZ.toFixed(1)}
        {waypointDelta && <div className="text-[#f2bd61]">CÍL {waypointDistance.toFixed(0)} m</div>}
      </div>
    </div>
  );
};
