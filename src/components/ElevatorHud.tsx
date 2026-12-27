import React from 'react';
import { ArrowDown, ArrowUp, Building2, Layers, X } from 'lucide-react';
import { getApartmentsInBuilding, type ElevatorFloor, type ElevatorPhase } from '../core/elevatorSystem';

export interface ElevatorHudSnapshot {
  active: boolean;
  buildingId: string;
  buildingName: string;
  currentFloor: ElevatorFloor;
  displayFloor: number;
  direction: -1 | 0 | 1;
  phase: ElevatorPhase;
  targetFloor: ElevatorFloor | null;
  playerInsideCab: boolean;
  showCutawayToggle: boolean;
  inspectFloorOverride: ElevatorFloor | null;
}

interface ElevatorHudProps {
  snap: ElevatorHudSnapshot;
  onCallFloor: (buildingId: string, floor: ElevatorFloor) => void;
  onSetCutaway: (floor: ElevatorFloor | null) => void;
  onClose?: () => void;
}

const PHASE_LABEL: Record<ElevatorPhase, string> = {
  idle_closed: 'ZAVŘENO',
  opening: 'OTEVÍRÁ SE',
  idle_open: 'OTEVŘENO',
  closing: 'ZAVÍRÁ SE',
  moving: 'V JÍZDĚ',
};

const FLOOR_LABELS: Record<ElevatorFloor, string> = {
  0: 'Přízemí',
  1: '1. patro',
  2: '2. patro',
};

export const ElevatorHud: React.FC<ElevatorHudProps> = ({
  snap,
  onCallFloor,
  onSetCutaway,
  onClose,
}) => {
  const apts = getApartmentsInBuilding(snap.buildingId);

  return (
    <>
      {/* Compact Apartment Cutaway Toggle (visible near Panelák A/B or while riding) */}
      {snap.showCutawayToggle && (
        <div
          className="nc-panel pointer-events-auto fixed left-3.5 bottom-[96px] z-30 flex items-center gap-1 !bg-[#161411] px-2.5 py-1.5 font-mono text-[10px]"
          aria-label="Řez patry bytů"
        >
          <Layers size={12} className="mr-1 text-[#f2a22a]" />
          <span className="mr-1 font-bold text-[#dcd5c8]">BYTY</span>
          {([null, 0, 1, 2] as Array<ElevatorFloor | null>).map((f) => {
            const active = snap.inspectFloorOverride === f;
            return (
              <button
                key={f === null ? 'all' : f}
                type="button"
                onClick={() => onSetCutaway(f)}
                className={`border px-1.5 py-0.5 text-[9.5px] transition-colors ${
                  active
                    ? 'border-[#f2a22a] bg-[#f2a22a]/20 font-bold text-[#fcf9f2]'
                    : 'border-[#ebe4d6]/20 text-[#a69f92] hover:border-[#ebe4d6]/50'
                }`}
              >
                {f === null ? 'Vše' : `P${f}`}
              </button>
            );
          })}
        </div>
      )}

      {/* Compact Animated Elevator Control Panel */}
      {snap.active && (
        <div
          className="nc-window pointer-events-auto fixed left-3.5 top-1/2 z-30 w-[236px] -translate-y-1/2 !bg-[#161411] p-3 font-mono"
          role="dialog"
          aria-label={`Výtah ${snap.buildingName}`}
        >
          <span className="absolute -top-[9px] left-2.5 bg-[#161411] px-1.5 text-[9.5px] font-bold tracking-[0.14em] text-[#f2a22a]">
            VÝTAH · {snap.buildingName.toUpperCase()}
          </span>

          <div className="mb-2 flex items-center justify-between border-b border-[#ebe4d6]/16 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center border border-[#f2a22a]/70 bg-[#0d0b08] text-[15px] font-bold text-[#f2a22a] tabular-nums">
                {snap.displayFloor}
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1 text-[10.5px] font-bold text-[#fcf9f2]">
                  {snap.direction === 1 && <ArrowUp size={11} className="text-[#78d892]" />}
                  {snap.direction === -1 && <ArrowDown size={11} className="text-[#f2a22a]" />}
                  <span>{PHASE_LABEL[snap.phase]}</span>
                </div>
                <div className="text-[9px] text-[#a69f92]">
                  {snap.playerInsideCab ? 'Uvnitř kabiny' : 'Přivolávací panel'}
                </div>
              </div>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-[#a69f92] hover:text-[#fcf9f2]"
                aria-label="Zavřít panel výtahu"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {([2, 1, 0] as ElevatorFloor[]).map((floor) => {
              const floorApts = apts.filter((a) => a.floor === floor);
              const isHere = snap.currentFloor === floor && snap.phase === 'idle_open';
              const isTarget = snap.targetFloor === floor;
              return (
                <button
                  key={floor}
                  type="button"
                  onClick={() => onCallFloor(snap.buildingId, floor)}
                  className={`flex w-full items-start justify-between border px-2.5 py-1.5 text-left transition-colors ${
                    isHere
                      ? 'border-[#78d892] bg-[#78d892]/14 text-[#fcf9f2]'
                      : isTarget
                        ? 'border-[#f2a22a] bg-[#f2a22a]/16 text-[#fcf9f2]'
                        : 'border-[#ebe4d6]/20 bg-[#12100d] text-[#dcd5c8] hover:border-[#f2a22a]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-bold">
                      <Building2 size={11} className={isHere ? 'text-[#78d892]' : 'text-[#f2a22a]'} />
                      <span>{floor} · {FLOOR_LABELS[floor]}</span>
                    </div>
                    {floorApts.length > 0 && (
                      <div className="mt-0.5 truncate text-[9px] text-[#a69f92]">
                        {floorApts.map((a) => `${a.unitLabel} ${a.ownerName}`).join(' · ')}
                      </div>
                    )}
                  </div>
                  <span className="ml-2 shrink-0 text-[9px] font-bold text-[#f2a22a]">
                    {isHere ? 'TU' : isTarget ? 'JEDE' : 'JET'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};
