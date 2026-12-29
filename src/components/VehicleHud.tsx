import React from 'react';
import {
  AlertTriangle,
  Camera,
  Car,
  Flag,
  Flame,
  Gauge,
  KeyRound,
  Lightbulb,
  Lock,
  Navigation,
  Power,
  Radio,
  RotateCcw,
  ShieldCheck,
  Unlock,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import {
  CITY_RACE_CHECKPOINTS,
  VEHICLE_SPECS,
  getSkillRank,
  type DriveMode,
  type VehicleId,
  type VehicleState,
  type VehicleSystemState,
} from '../core/vehicleSystem';
import type { CameraViewMode } from '../core/types';

export interface VehicleHudSnapshot {
  selectedId: VehicleId;
  activeId: VehicleId | null;
  controlMode: 'foot' | 'driving' | 'remote_rc';
  remoteOpen: boolean;
  pairedDistM: number;
  nearCarName: string | null;
  nearCarId: VehicleId | null;
  car: VehicleState;
  skills: VehicleSystemState['skills'];
}

interface VehicleHudProps {
  snap: VehicleHudSnapshot;
  cameraViewMode?: CameraViewMode;
  onCycleCamera?: () => void;
  onToggleRemote: () => void;
  onSelectVehicle: (id: VehicleId) => void;
  onEnterExitCar: () => void;
  onToggleLock: () => void;
  onToggleEngine: () => void;
  onCycleHeadlights: () => void;
  onToggleHazards: () => void;
  onHorn: () => void;
  onToggleRcMode: () => void;
  onSummonCar: () => void;
  onRepairCar: () => void;
  onToggleDriftAssist: () => void;
  onToggleAbs: () => void;
  onToggleTc: () => void;
  onResetToRoad: () => void;
  onStartMode: (mode: DriveMode) => void;
}

const GEAR_LABEL = (g: number) => (g === -1 ? 'R' : g === 0 ? 'N' : String(g));
const HEADLIGHT_LABEL = (h: number) => (h === 0 ? 'VYP' : h === 1 ? 'POTK' : 'DÁLK');
const VIEW_SHORT: Record<CameraViewMode, string> = {
  iso: 'ISO',
  third: '3RD',
  first: 'KOKPIT',
};

export const VehicleHud: React.FC<VehicleHudProps> = ({
  snap,
  cameraViewMode,
  onCycleCamera,
  onToggleRemote,
  onSelectVehicle,
  onEnterExitCar,
  onToggleLock,
  onToggleEngine,
  onCycleHeadlights,
  onToggleHazards,
  onHorn,
  onToggleRcMode,
  onSummonCar,
  onRepairCar,
  onToggleDriftAssist,
  onToggleAbs,
  onToggleTc,
  onResetToRoad,
  onStartMode,
}) => {
  const { car, skills, controlMode, remoteOpen } = snap;
  const spec = VEHICLE_SPECS.find((s) => s.id === car.id) ?? VEHICLE_SPECS[0];
  const rank = getSkillRank(skills.skillXp);
  const inCarOrRc = controlMode === 'driving' || controlMode === 'remote_rc';
  const rpmPct = Math.min(100, (car.rpm / 7200) * 100);
  const speedPct = Math.min(100, (car.speedKmh / spec.maxSpeedKmh) * 100);

  return (
    <>
      {/* Contextual Enter Car Prompt when walking close to a drivable car */}
      {controlMode === 'foot' && snap.nearCarName && (
        <div className="pointer-events-auto fixed bottom-[106px] left-1/2 z-30 -translate-x-1/2 font-mono">
          <button
            type="button"
            onClick={onEnterExitCar}
            className="keycap-amber inline-flex items-center gap-2 px-3.5 py-2 text-[11.5px] shadow-[0_10px_24px_rgba(0,0,0,0.55)]"
          >
            <Car size={14} />
            <span>[E] Nastoupit · {snap.nearCarName}</span>
          </button>
        </div>
      )}

      {/* Compact On-Foot Remote Key Fob Toggle Chip (above right side of bottom QuickSlotBar) */}
      {controlMode === 'foot' && !remoteOpen && (
        <button
          type="button"
          onClick={onToggleRemote}
          data-testid="btn-vehicle-remote"
          className="nc-panel pointer-events-auto fixed right-3.5 bottom-[96px] z-30 inline-flex items-center gap-2 px-3 py-1.5 font-mono text-[10.5px] transition-colors hover:border-[#f2a22a]"
          title="Dálkový ovladač vozidla & závody (klávesa U)"
        >
          <KeyRound size={13} className="text-[#f2a22a]" />
          <span className="font-bold text-[#fcf9f2]">{spec.shortName}</span>
          <span className="text-[#a69f92] tabular-nums">{snap.pairedDistM.toFixed(0)} m</span>
          <span className="border border-[#ebe4d6]/25 px-1 text-[9.5px] text-[#f2a22a]">U</span>
        </button>
      )}

      {/* Active Race / Drift Challenge Top Center Banner */}
      {(skills.mode === 'race' || skills.mode === 'drift') && inCarOrRc && (
        <div className="pointer-events-none fixed top-14 left-1/2 z-30 -translate-x-1/2 font-mono">
          {skills.raceCountdown > 0 ? (
            <div className="nc-window px-7 py-2.5 text-center">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#f2a22a]">
                {skills.mode === 'race' ? 'START ZÁVODU' : 'DRIFT VÝZVA'}
              </div>
              <div className="text-[34px] font-bold leading-none text-[#fcf9f2] tabular-nums">
                {Math.ceil(skills.raceCountdown)}
              </div>
            </div>
          ) : skills.mode === 'race' ? (
            <div className="nc-panel flex items-center gap-4 px-4 py-2 text-[11px] tabular-nums">
              <div className="flex items-center gap-1.5 text-[#78d892]">
                <Flag size={13} />
                <span className="font-bold">
                  KOLO {skills.raceLap}/{skills.raceTotalLaps}
                </span>
              </div>
              <div className="text-[#fcf9f2] font-bold">
                {skills.raceElapsed.toFixed(2)} s
              </div>
              <div className="text-[#a69f92]">
                Brána {skills.raceCheckpointIdx === 0 ? CITY_RACE_CHECKPOINTS.length : skills.raceCheckpointIdx}/{CITY_RACE_CHECKPOINTS.length}
              </div>
              {skills.raceBestLapMs !== null && (
                <div className="text-[#f2a22a]">
                  Nej {(skills.raceBestLapMs / 1000).toFixed(2)} s
                </div>
              )}
            </div>
          ) : (
            <div className="nc-panel flex items-center gap-4 px-4 py-2 text-[11px] tabular-nums">
              <span className="font-bold text-[#f2a22a]">DRIFT {Math.ceil(skills.driftChallengeTimeLeft)} s</span>
              <span className="font-bold text-[#fcf9f2]">
                {Math.round(skills.driftChallengeScore)} bodů
              </span>
              <span className="text-[#a69f92]">Rekord {Math.round(skills.driftChallengeBest)}</span>
            </div>
          )}
        </div>
      )}

      {/* Race / Drift Finish Card */}
      {inCarOrRc && (skills.raceFinished || skills.driftChallengeFinished) && (
        <div className="nc-window pointer-events-auto fixed top-1/2 left-1/2 z-40 w-[330px] -translate-x-1/2 -translate-y-1/2 p-5 text-center font-mono">
          <div className="text-[10px] font-bold tracking-[0.2em] text-[#f2a22a]">
            {skills.raceFinished ? 'CÍL OKRUHOVÉHO ZÁVODU' : 'DRIFT VÝZVA DOKONČENA'}
          </div>
          {skills.raceFinished ? (
            <>
              <div className="mt-2 text-[28px] font-bold text-[#fcf9f2] tabular-nums">
                {skills.raceElapsed.toFixed(2)} s
              </div>
              <div className="mt-1 text-[12px] font-bold text-[#78d892]">
                Medaile: {skills.raceMedal === 'gold' ? 'ZLATÁ' : skills.raceMedal === 'silver' ? 'STŘÍBRNÁ' : 'BRONZOVÁ'}
              </div>
            </>
          ) : (
            <>
              <div className="mt-2 text-[28px] font-bold text-[#fcf9f2] tabular-nums">
                {Math.round(skills.driftChallengeScore)} bodů
              </div>
              <div className="mt-1 text-[11px] text-[#a69f92] tabular-nums">
                Nejlepší rekord: {Math.round(skills.driftChallengeBest)}
              </div>
            </>
          )}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => onStartMode(skills.mode === 'drift' ? 'drift' : 'race')}
              className="keycap-amber flex-1 py-2 text-[11px]"
            >
              Znovu
            </button>
            <button
              type="button"
              onClick={() => onStartMode('city')}
              className="crt-btn flex-1 py-2 text-[11px]"
            >
              Volná jízda
            </button>
          </div>
        </div>
      )}

      {/* Live Drift Combo / Skill Badge Float */}
      {inCarOrRc && (skills.driftComboScore > 15 || skills.recentBadge) && (
        <div className="pointer-events-none fixed bottom-[132px] left-1/2 z-30 -translate-x-1/2 text-center font-mono">
          {skills.driftComboScore > 15 ? (
            <div className="nc-panel border-[#f2a22a] px-4 py-1.5 tabular-nums">
              <span className="text-[11px] font-bold text-[#f2a22a]">
                DRIFT ×{skills.driftComboMult}
              </span>
              <span className="ml-2 text-[15px] font-bold text-[#fcf9f2]">
                +{Math.round(skills.driftComboScore)}
              </span>
              <span className="ml-2 text-[10px] text-[#a69f92]">
                {Math.round(skills.driftComboMeters)} m
              </span>
            </div>
          ) : skills.recentBadge ? (
            <div className="nc-panel border-[#78d892]/70 px-3.5 py-1 text-[11px] font-bold text-[#78d892] tabular-nums">
              {skills.recentBadge.label} +{skills.recentBadge.points} XP
            </div>
          ) : null}
        </div>
      )}

      {/* In-Car / RC Bottom Instrument Cluster */}
      {inCarOrRc && (
        <div
          className="nc-window pointer-events-auto fixed bottom-3 left-1/2 z-30 flex w-[min(780px,calc(100vw-24px))] -translate-x-1/2 flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 font-mono"
          role="region"
          aria-label="Přístrojová deska vozidla"
        >
          <span className="absolute -top-[9px] left-3 bg-[#161411] px-2 text-[9.5px] font-bold tracking-[0.16em] text-[#f2a22a]">
            {controlMode === 'remote_rc' ? `RC DÁLKOVÉ · ${spec.name.toUpperCase()}` : `${spec.name.toUpperCase()} · ${spec.plate}`}
          </span>

          {/* Speed + Gear */}
          <div className="flex items-center gap-3 tabular-nums">
            <div className="flex h-12 w-12 items-center justify-center border border-[#f2a22a]/70 bg-[#0f0d0a] text-[22px] font-bold text-[#f2a22a]">
              {GEAR_LABEL(car.gear)}
            </div>
            <div className="min-w-[82px]">
              <div className="text-[24px] font-bold leading-none text-[#fcf9f2]">
                {Math.round(car.speedKmh)}
              </div>
              <div className="mt-0.5 text-[9.5px] uppercase tracking-wider text-[#a69f92]">
                km/h · {car.gear === -1 ? 'ZPÁTEČKA' : car.gear === 0 ? 'NEUTRÁL' : spec.drivetrain}
              </div>
            </div>
          </div>

          {/* RPM, Speed, Nitro Bars */}
          <div className="min-w-[165px] flex-1 space-y-1.5 tabular-nums">
            <div className="flex items-center gap-2">
              <span className="w-8 text-[9.5px] text-[#a69f92]">RPM</span>
              <div className="h-2 flex-1 border border-[#ebe4d6]/20 bg-[#221e1a]">
                <div
                  className={`h-full ${rpmPct > 84 ? 'bg-[#ef6350]' : 'bg-[#f2a22a]'}`}
                  style={{ width: `${rpmPct}%` }}
                />
              </div>
              <span className="w-10 text-right text-[9.5px] text-[#dcd5c8]">
                {Math.round(car.rpm)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-8 text-[9.5px] text-[#a69f92]">NOS</span>
              <div className="h-1.5 flex-1 border border-[#ebe4d6]/20 bg-[#221e1a]">
                <div className="h-full bg-[#58e2ff]" style={{ width: `${car.boostCharge}%` }} />
              </div>
              <span className="w-10 text-right text-[9.5px] text-[#78d892]">
                {Math.round(car.condition)}%
              </span>
            </div>
            <div className="flex items-center gap-2 text-[9px] text-[#a69f92]">
              <span>MAX {Math.round(speedPct)}%</span>
              <span>·</span>
              <span className="text-[#fcf9f2]">{rank.rank}</span>
              <span>({Math.round(skills.skillXp)} XP)</span>
            </div>
          </div>

          {/* Quick Controls */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={onToggleDriftAssist}
              className={`px-2 py-1 text-[9.5px] border ${car.driftAssist ? 'border-[#f2a22a] bg-[#f2a22a]/20 text-[#f2a22a]' : 'border-[#ebe4d6]/20 text-[#a69f92]'}`}
              title="Drift asistent (menší přilnavost zadku)"
            >
              DRF
            </button>
            <button
              type="button"
              onClick={onToggleAbs}
              className={`px-2 py-1 text-[9.5px] border ${car.absEnabled ? 'border-[#78d892]/70 text-[#78d892]' : 'border-[#ebe4d6]/20 text-[#a69f92]'}`}
            >
              ABS
            </button>
            <button
              type="button"
              onClick={onToggleTc}
              className={`px-2 py-1 text-[9.5px] border ${car.tcEnabled ? 'border-[#78d892]/70 text-[#78d892]' : 'border-[#ebe4d6]/20 text-[#a69f92]'}`}
            >
              TC
            </button>
            <button
              type="button"
              onClick={onCycleHeadlights}
              className="crt-btn px-2 py-1 text-[9.5px]"
              title="Světla (L)"
            >
              L:{HEADLIGHT_LABEL(car.headlights)}
            </button>
            <button
              type="button"
              onClick={onToggleHazards}
              className={`crt-btn px-2 py-1 text-[9.5px] ${car.hazards ? 'border-[#f2a22a] text-[#f2a22a]' : ''}`}
              title="Výstražná (H)"
            >
              H
            </button>
            <button
              type="button"
              onClick={onHorn}
              className="crt-btn px-2 py-1 text-[9.5px]"
              title="Klakson (K)"
            >
              K
            </button>
            {onCycleCamera && cameraViewMode && (
              <button
                type="button"
                onClick={onCycleCamera}
                className="crt-btn inline-flex items-center gap-1 px-2 py-1 text-[9.5px] text-[#58e2ff]"
                title="Přepnout kameru jízdy (V)"
              >
                <Camera size={11} />
                <span>{VIEW_SHORT[cameraViewMode]}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onResetToRoad}
              className="crt-btn px-2 py-1 text-[9.5px]"
              title="Vrátit na silnici (R)"
            >
              <RotateCcw size={11} />
            </button>
            <button
              type="button"
              onClick={onToggleRemote}
              className="crt-btn px-2 py-1 text-[9.5px] text-[#f2a22a]"
              title="Dálkový ovladač & závody (U)"
            >
              U
            </button>
            <button
              type="button"
              onClick={onEnterExitCar}
              className="keycap-red px-2.5 py-1 text-[10px]"
              title={controlMode === 'remote_rc' ? 'Ukončit RC (E)' : 'Vystoupit (E)'}
            >
              {controlMode === 'remote_rc' ? 'RC STOP' : '[E] VEN'}
            </button>
          </div>
        </div>
      )}

      {/* AUTO-REMOTE.SYS Key Fob & City Race Interface */}
      {remoteOpen && (
        <aside
          className="nc-window ui-fade-in fixed right-3 top-[122px] bottom-[74px] z-40 flex w-[min(352px,calc(100vw-24px))] flex-col !bg-[#161411] font-mono"
          role="dialog"
          aria-label="Dálkový ovladač vozidla"
        >
          <span className="absolute -top-[10px] left-3 bg-[#161411] px-2 text-[10px] font-bold tracking-[0.14em] text-[#f2a22a]">
            AUTO-REMOTE.SYS
          </span>

          <div className="flex items-center justify-between border-b border-[#ebe4d6]/20 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[#dcd5c8]">
              <Radio size={13} className="text-[#f2a22a]" />
              <span>Klíčenka · {spec.plate}</span>
            </div>
            <button
              type="button"
              onClick={onToggleRemote}
              className="keycap-red inline-flex h-7 items-center gap-1 px-2 text-[10px]"
            >
              <X size={12} />
              <span>U / ESC</span>
            </button>
          </div>

          <div className="hud-scroll flex-1 space-y-2.5 overflow-y-auto p-3">
            {/* Vehicle Selector */}
            <section>
              <div className="mb-1 text-[9.5px] uppercase tracking-wider text-[#a69f92]">
                Spárované vozidlo
              </div>
              <div className="space-y-1">
                {VEHICLE_SPECS.map((s) => {
                  const selected = s.id === snap.selectedId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectVehicle(s.id)}
                      className={`w-full border px-2.5 py-1.5 text-left transition-colors ${
                        selected
                          ? 'border-[#f2a22a] bg-[#f2a22a]/16 text-[#fcf9f2]'
                          : 'border-[#ebe4d6]/16 bg-[#12110e] text-[#dcd5c8] hover:border-[#ebe4d6]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10.5px] font-bold">
                        <span>{s.name}</span>
                        <span className="text-[9px] text-[#f2a22a]">
                          {s.drivetrain} · {s.enginePowerKw} kW
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Remote Actions Grid */}
            <section className="border-t border-[#ebe4d6]/16 pt-2">
              <div className="mb-1 text-[9.5px] uppercase tracking-wider text-[#a69f92]">
                Dálkové ovládání
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <button type="button" onClick={onSummonCar} className="crt-btn flex items-center gap-1.5 px-2 py-1.5">
                  <Navigation size={12} className="text-[#f2a22a]" />
                  <span>Přivolat vůz</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleRcMode}
                  className={`crt-btn flex items-center gap-1.5 px-2 py-1.5 ${controlMode === 'remote_rc' ? 'border-[#58e2ff] text-[#58e2ff]' : ''}`}
                >
                  <Radio size={12} />
                  <span>{controlMode === 'remote_rc' ? 'Ukončit RC' : 'RC ovládání'}</span>
                </button>
                <button type="button" onClick={onToggleLock} className="crt-btn flex items-center gap-1.5 px-2 py-1.5">
                  {car.locked ? <Lock size={12} className="text-[#ef6350]" /> : <Unlock size={12} className="text-[#78d892]" />}
                  <span>{car.locked ? 'Odemknout' : 'Zamknout'}</span>
                </button>
                <button type="button" onClick={onToggleEngine} className="crt-btn flex items-center gap-1.5 px-2 py-1.5">
                  <Power size={12} className={car.engineOn ? 'text-[#78d892]' : 'text-[#a69f92]'} />
                  <span>{car.engineOn ? 'Vypnout motor' : 'Start motor'}</span>
                </button>
                <button type="button" onClick={onCycleHeadlights} className="crt-btn flex items-center gap-1.5 px-2 py-1.5">
                  <Lightbulb size={12} className="text-[#f2a22a]" />
                  <span>Světla: {HEADLIGHT_LABEL(car.headlights)}</span>
                </button>
                <button type="button" onClick={onToggleHazards} className="crt-btn flex items-center gap-1.5 px-2 py-1.5">
                  <AlertTriangle size={12} className={car.hazards ? 'text-[#f2a22a]' : 'text-[#a69f92]'} />
                  <span>Výstražná</span>
                </button>
                <button type="button" onClick={onHorn} className="crt-btn flex items-center gap-1.5 px-2 py-1.5">
                  <Volume2 size={12} />
                  <span>Klakson</span>
                </button>
                <button type="button" onClick={onRepairCar} className="crt-btn flex items-center gap-1.5 px-2 py-1.5">
                  <Wrench size={12} className="text-[#78d892]" />
                  <span>Opravit + NOS</span>
                </button>
              </div>
            </section>

            {/* City Modes & Race Launcher */}
            <section className="border-t border-[#ebe4d6]/16 pt-3">
              <div className="mb-1.5 text-[10px] uppercase tracking-wider text-[#a69f92]">
                Režimy jízdy městem
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => onStartMode('race')}
                  className="keycap-amber flex w-full items-center justify-between px-3 py-2 text-[11px]"
                >
                  <span className="inline-flex items-center gap-1.5"><Flag size={13} /> Okruhový závod (2 kola)</span>
                  <span className="text-[9.5px] opacity-80">START</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartMode('drift')}
                  className="crt-btn flex w-full items-center justify-between px-3 py-2 text-[11px]"
                >
                  <span className="inline-flex items-center gap-1.5"><Flame size={13} className="text-[#f2a22a]" /> Drift výzva (60 s)</span>
                  <span className="text-[9.5px] text-[#a69f92] tabular-nums">Nej {Math.round(skills.driftChallengeBest)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartMode('city')}
                  className="crt-btn flex w-full items-center justify-between px-3 py-2 text-[11px]"
                >
                  <span className="inline-flex items-center gap-1.5"><Gauge size={13} /> Volná jízda městem</span>
                  <span className="text-[9.5px] text-[#78d892]">CITY</span>
                </button>
              </div>
            </section>

            {/* Driver Skill Stats */}
            <section className="border-t border-[#ebe4d6]/16 pt-3 text-[10.5px] tabular-nums">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[#a69f92] uppercase tracking-wider text-[10px]">
                  <ShieldCheck size={12} className="text-[#78d892]" /> Řidičský profil
                </span>
                <span className="font-bold text-[#f2a22a]">{rank.rank}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded border border-[#ebe4d6]/14 bg-[#12110e] p-2.5 text-[10px]">
                <div>Max rychlost: <strong className="text-[#fcf9f2]">{Math.round(skills.topSpeedKmh)} km/h</strong></div>
                <div>Nej drift: <strong className="text-[#fcf9f2]">{Math.round(skills.driftBestCombo)} b</strong></div>
                <div>Najeto: <strong className="text-[#fcf9f2]">{(skills.totalDistanceM / 1000).toFixed(2)} km</strong></div>
                <div>Nej kolo: <strong className="text-[#fcf9f2]">{skills.raceBestLapMs ? `${(skills.raceBestLapMs / 1000).toFixed(2)} s` : '—'}</strong></div>
              </div>
            </section>

            <p className="text-[9.5px] leading-relaxed text-[#787166]">
              W vpřed · S brzda / zpátečka po zastavení · A/D zatáčení · Space ruční brzda · Shift nitro · L světla · H výstražná · K klakson · R silnice · E nastoupit/vystoupit
            </p>
          </div>
        </aside>
      )}
    </>
  );
};
