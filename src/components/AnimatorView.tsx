import React, { useMemo, useRef, useState } from 'react';
import { ANIMATION_CLIPS } from '../core/catalog';
import { computeBlendWeights } from '../core/locomotion';
import type {
  AnimatorStateId,
  BlendLayerConfig,
  HudSnapshot,
  MovementConfig,
  PlaybackSettings,
} from '../core/types';
import { SegmentedBar } from './SegmentedBar';

interface AnimatorViewProps {
  hud: HudSnapshot;
  config: MovementConfig;
  playback: PlaybackSettings;
  onUpdatePlayback: (patch: Partial<PlaybackSettings>) => void;
  blendLayer: BlendLayerConfig;
  onUpdateBlendLayer: (patch: Partial<BlendLayerConfig>) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onTriggerClip: (clipId: string) => void;
  onOpenSceneWithClip: (clipId: string) => void;
}

const BLEND_NODES: Array<{ key: keyof ReturnType<typeof computeBlendWeights>; label: string; x: number; y: number }> = [
  { key: 'idle', label: 'Idle', x: 0, y: 0 },
  { key: 'walkFwd', label: 'Walk F', x: 0, y: 0.4 },
  { key: 'walkBack', label: 'Walk B', x: 0, y: -0.4 },
  { key: 'walkLeft', label: 'Walk L', x: -0.4, y: 0 },
  { key: 'walkRight', label: 'Walk R', x: 0.4, y: 0 },
  { key: 'runFwd', label: 'Run F', x: 0, y: 1.0 },
  { key: 'runBack', label: 'Run B', x: 0, y: -1.0 },
  { key: 'runLeft', label: 'Run L', x: -1.0, y: 0 },
  { key: 'runRight', label: 'Run R', x: 1.0, y: 0 },
];

const GRAPH_STATES: Array<{ id: AnimatorStateId; title: string; subtitle: string; x: number; y: number }> = [
  { id: 'Jump', title: 'Jump', subtitle: 'trigger Jump', x: 105, y: 60 },
  { id: 'Fall', title: 'Fall', subtitle: 'IsGrounded = false', x: 105, y: 160 },
  { id: 'Land', title: 'Land', subtitle: 'IsGrounded = true', x: 105, y: 260 },
  { id: 'Locomotion', title: 'Locomotion', subtitle: '2D Blend Tree', x: 350, y: 160 },
  { id: 'CrouchBlend', title: 'Crouch Blend', subtitle: 'IsCrouching = true', x: 595, y: 60 },
  { id: 'Interact', title: 'Interact', subtitle: 'trigger Interact', x: 595, y: 160 },
  { id: 'Attack', title: 'Attack', subtitle: 'trigger Attack', x: 595, y: 260 },
];

export const AnimatorView: React.FC<AnimatorViewProps> = ({
  hud,
  config,
  playback,
  onUpdatePlayback,
  blendLayer,
  onUpdateBlendLayer,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onTriggerClip,
  onOpenSceneWithClip,
}) => {
  const [padPos, setPadPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const padRef = useRef<SVGSVGElement | null>(null);

  const weights = useMemo(() => computeBlendWeights(padPos.x, padPos.y), [padPos]);
  const speed = Math.min(1, Math.hypot(padPos.x, padPos.y));

  const updateFromPointer = (clientX: number, clientY: number) => {
    const svg = padRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2.4 - 1.2;
    const ny = -(((clientY - rect.top) / rect.height) * 2.4 - 1.2);
    const clampedX = Math.max(-1, Math.min(1, nx));
    const clampedY = Math.max(-1, Math.min(1, ny));
    setPadPos({ x: clampedX, y: clampedY });
  };

  return (
    <div className="space-y-5 font-mono text-[#eee8dc]">
      <div className="flex flex-col justify-between gap-3 border-b border-[#ebe4d6]/20 pb-3.5 md:flex-row md:items-end">
        <div>
          <h2 className="text-base font-bold tracking-wider text-[#fcf9f2]">
            Animator Controller &amp; 2D Blend Tree
          </h2>
          <p className="mt-1 max-w-[66ch] text-xs text-[#a69f92]">
            Náhled <span className="text-[#f2a22a]">HumanoidLocomotion.controller</span>.
            Táhněte bodem pro váhy míchání nebo kliknutím na stav přejděte do scény.
          </p>
        </div>
        <div className="text-[11px] text-[#a69f92] whitespace-nowrap tabular-nums">
          <span>Transition: {config.transitionDuration.toFixed(2)}s</span>
          <span aria-hidden="true" className="mx-2 text-[#5a544b]">·</span>
          <span>HasExitTime: false</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Interactive 2D Freeform Directional Blend Tree */}
        <section className="nc-box p-5 lg:col-span-6">
          <div className="mb-3.5 flex items-center justify-between gap-4 border-b border-[#ebe4d6]/14 pb-2.5">
            <div>
              <h3 className="text-xs font-bold tracking-wider text-[#f2a22a]">01. 2D Blend Tree</h3>
              <p className="mt-0.5 text-[11px] text-[#a69f92]">X: Direction · Y: vpřed / vzad</p>
            </div>
            <button
              type="button"
              onClick={() => setPadPos({ x: 0, y: 0 })}
              className="keycap px-3 py-1.5 text-[11px] whitespace-nowrap"
            >
              0,0 RST
            </button>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[330px] select-none touch-none">
            <svg
              ref={padRef}
              viewBox="-1.25 -1.25 2.5 2.5"
              className="h-full w-full cursor-crosshair border border-[#ebe4d6]/25 bg-[#0d0c0a]"
              role="application"
              aria-label="2D Blend Tree ovladač"
              onPointerDown={(e) => {
                setDragging(true);
                try {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                } catch {
                  // ignore if pointer is no longer capturable
                }
                updateFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (dragging) updateFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
            >
              <circle cx="0" cy="0" r="0.4" fill="none" stroke="rgba(235,228,214,0.22)" strokeWidth="0.011" strokeDasharray="0.04 0.04" />
              <circle cx="0" cy="0" r="1.0" fill="none" stroke="rgba(235,228,214,0.45)" strokeWidth="0.011" />
              <line x1="-1.15" y1="0" x2="1.15" y2="0" stroke="rgba(235,228,214,0.16)" strokeWidth="0.01" />
              <line x1="0" y1="-1.15" x2="0" y2="1.15" stroke="rgba(235,228,214,0.16)" strokeWidth="0.01" />

              {BLEND_NODES.map((node) => {
                const w = weights[node.key];
                const svgX = node.x;
                const svgY = -node.y;
                const sz = 0.072 + w * 0.09;
                return (
                  <g key={node.key}>
                    {w > 0.02 && (
                      <line
                        x1={padPos.x}
                        y1={-padPos.y}
                        x2={svgX}
                        y2={svgY}
                        stroke="#f2a22a"
                        strokeOpacity={0.38 + w * 0.62}
                        strokeWidth={0.014}
                      />
                    )}
                    <rect
                      x={svgX - sz * 0.5}
                      y={svgY - sz * 0.5}
                      width={sz}
                      height={sz}
                      fill={w > 0.05 ? '#f2a22a' : '#171512'}
                      fillOpacity={0.45 + w * 0.55}
                      stroke={w > 0.05 ? '#ffbe4d' : 'rgba(235,228,214,0.52)'}
                      strokeWidth="0.012"
                    />
                    <text
                      x={svgX}
                      y={svgY + (node.y < -0.5 ? 0.17 : -0.11)}
                      textAnchor="middle"
                      fontSize="0.088"
                      fill={w > 0.05 ? '#fcf9f2' : '#9c9486'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {node.label}
                    </text>
                  </g>
                );
              })}

              <rect
                x={padPos.x - 0.055}
                y={-padPos.y - 0.055}
                width={0.11}
                height={0.11}
                fill="#fcf9f2"
                stroke="#161310"
                strokeWidth="0.02"
              />
            </svg>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
            {[
              ['Idle', 0, 0],
              ['Walk Fwd', 0, 0.4],
              ['Run Fwd', 0, 1.0],
              ['Walk L', -0.4, 0],
              ['Run R', 1.0, 0],
              ['Diag F/R', 0.7, 0.7],
              ['Walk Back', 0, -0.4],
            ].map(([label, x, y]) => (
              <button
                key={label as string}
                type="button"
                onClick={() => setPadPos({ x: x as number, y: y as number })}
                className="crt-btn px-2.5 py-1 text-[11px] whitespace-nowrap"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-2 border-t border-[#ebe4d6]/14 pt-3.5 text-[11px] tabular-nums sm:grid-cols-2">
            {BLEND_NODES.map((node) => {
              const pct = Math.round(weights[node.key] * 100);
              return (
                <div key={node.key} className="flex items-center justify-between gap-2">
                  <span className="text-[#a69f92]">{node.label}</span>
                  <div className="flex items-center gap-2">
                    <SegmentedBar value={weights[node.key]} max={1} segments={8} tone="amber" heightClass="h-[10px]" />
                    <span className="w-8 text-right font-medium text-[#fcf9f2]">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: State Machine Graph + Live Parameters */}
        <section className="flex flex-col gap-5 lg:col-span-6">
          <div className="nc-box p-5">
            <h3 className="text-xs font-bold tracking-wider text-[#f2a22a]">02. Stavy a přechody</h3>
            <p className="mb-3.5 mt-0.5 text-[11px] text-[#a69f92]">
              Kliknutím na stav přejdete do 3D scény s vybranou akcí.
            </p>

            <svg viewBox="0 0 700 320" className="w-full border border-[#ebe4d6]/25 bg-[#0d0c0a]">
              <defs>
                <marker id="sm-arrow-nc" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#b8b0a2" />
                </marker>
              </defs>

              <g stroke="rgba(235,228,214,0.42)" strokeWidth="1.25" fill="none" markerEnd="url(#sm-arrow-nc)">
                <path d="M 272 145 L 185 68" />
                <path d="M 105 89 L 105 129" />
                <path d="M 105 189 L 105 229" />
                <path d="M 183 252 L 270 175" />
                <path d="M 428 145 L 515 68" />
                <path d="M 428 160 L 515 160" />
                <path d="M 428 175 L 515 252" />
              </g>

              {GRAPH_STATES.map((st) => {
                const isActive = hud.activeState === st.id;
                const w = 156;
                const h = 58;
                const clipMap: Record<string, string> = {
                  Locomotion: 'walk_fwd',
                  CrouchBlend: 'crouch_walk',
                  Jump: 'jump_start',
                  Fall: 'fall_loop',
                  Land: 'jump_land',
                  Interact: 'open_door',
                  Attack: 'punch_r',
                };
                return (
                  <g
                    key={st.id}
                    transform={`translate(${st.x - w / 2}, ${st.y - h / 2})`}
                    className="cursor-pointer"
                    onClick={() => onOpenSceneWithClip(clipMap[st.id] ?? 'idle')}
                  >
                    <rect
                      width={w}
                      height={h}
                      rx={0}
                      fill={isActive ? '#f2a22a' : '#171512'}
                      stroke={isActive ? '#ffbe4d' : 'rgba(235,228,214,0.48)'}
                      strokeWidth={isActive ? 1.8 : 1.1}
                    />
                    <text
                      x={12}
                      y={24}
                      fontSize="13"
                      fontWeight="700"
                      fill={isActive ? '#161108' : '#fcf9f2'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {st.title}
                    </text>
                    <text
                      x={12}
                      y={43}
                      fontSize="10"
                      fill={isActive ? '#2d200b' : '#9c9486'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {st.subtitle}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="nc-box p-5">
            <h3 className="text-xs font-bold tracking-wider text-[#f2a22a]">03. Parametry</h3>
            <div className="mt-2.5 divide-y divide-[#ebe4d6]/12 text-xs tabular-nums">
              {[
                ['float', 'Speed', speed.toFixed(2), '0-1 normalizovaná rychlost'],
                ['float', 'Direction', padPos.x.toFixed(2), '-1..1 boční složka'],
                ['bool', 'IsGrounded', String(hud.isGrounded), 'GroundDetector.SphereCast'],
                ['bool', 'IsCrouching', String(hud.isCrouching), 'toggle klávesou C'],
              ].map(([type, name, val, desc]) => (
                <div key={name} className="grid grid-cols-12 items-center gap-2 py-2.5">
                  <span className="col-span-2 text-[#8e877a]">{type}</span>
                  <span className="col-span-4 font-semibold text-[#fcf9f2]">{name}</span>
                  <span className="col-span-2 font-semibold text-[#f2a22a]">{val}</span>
                  <span className="col-span-4 text-[11px] text-[#a69f92]">{desc}</span>
                </div>
              ))}
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2 border-t border-[#ebe4d6]/14 pt-3.5">
              {[
                ['Trigger Jump', 'jump_start'],
                ['Trigger Interact', 'open_door'],
                ['Trigger Attack', 'punch_l'],
              ].map(([label, clipId]) => (
                <button
                  key={clipId}
                  type="button"
                  onClick={() => onTriggerClip(clipId)}
                  className="keycap-red px-3.5 py-2 text-[11px] whitespace-nowrap"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Section 04: Playback Timeline Scrubber & Pose Blend Layer */}
      <section className="nc-box p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#ebe4d6]/14 pb-2.5">
          <div>
            <h3 className="text-xs font-bold tracking-wider text-[#f2a22a]">
              04. Časová osa, přehrávání a blendovací vrstva
            </h3>
            <p className="mt-0.5 text-[11px] text-[#a69f92]">
              Krokování po framech, onion-skin ghosting, root-motion a míchání dvou klipů podle váhy.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Zpět (Ctrl+Z)"
              className="keycap px-2.5 py-1 text-[10.5px] disabled:opacity-40"
            >
              Zpět
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Znovu (Ctrl+Y)"
              className="keycap px-2.5 py-1 text-[10.5px] disabled:opacity-40"
            >
              Znovu
            </button>
          </div>
        </div>

        {/* Transport & Timeline */}
        <div className="flex flex-col gap-3 border-b border-[#ebe4d6]/14 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdatePlayback({ playing: !playback.playing, scrubTime: null })}
              className={`h-8 px-3 text-[11px] font-bold ${playback.playing ? 'keycap-amber' : 'keycap-red'}`}
            >
              {playback.playing ? 'PAUSE' : 'PLAY'}
            </button>
            <button
              type="button"
              onClick={() => {
                const cur = playback.scrubTime ?? 0;
                onUpdatePlayback({ playing: false, scrubTime: Math.max(0, Math.round((cur - 1 / 30) * 1000) / 1000) });
              }}
              className="keycap h-8 px-2.5 text-[11px]"
              title="Předchozí snímek (-1f)"
            >
              −1f
            </button>
            <button
              type="button"
              onClick={() => {
                const cur = playback.scrubTime ?? 0;
                onUpdatePlayback({ playing: false, scrubTime: Math.min(1, Math.round((cur + 1 / 30) * 1000) / 1000) });
              }}
              className="keycap h-8 px-2.5 text-[11px]"
              title="Další snímek (+1f)"
            >
              +1f
            </button>

            <div className="flex border border-[#ebe4d6]/22 bg-[#0d0c0a]">
              {[0.25, 0.5, 1.0, 1.5, 2.0].map((sp, idx) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onUpdatePlayback({ speed: sp })}
                  className={`h-8 px-2.5 text-[10.5px] font-semibold tabular-nums transition-colors ${idx > 0 ? 'border-l border-[#ebe4d6]/22' : ''} ${
                    playback.speed === sp ? 'nc-selected' : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>

            <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#eee8dc]">
              <input
                type="checkbox"
                checked={playback.loop}
                onChange={(e) => onUpdatePlayback({ loop: e.target.checked })}
                className="crt-check h-3.5 w-3.5"
              />
              <span>Loop</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#eee8dc]">
              <input
                type="checkbox"
                checked={playback.onionSkin}
                onChange={(e) => onUpdatePlayback({ onionSkin: e.target.checked })}
                className="crt-check h-3.5 w-3.5"
              />
              <span>Onion-Skin</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#eee8dc]">
              <input
                type="checkbox"
                checked={playback.rootMotionEnabled}
                onChange={(e) => onUpdatePlayback({ rootMotionEnabled: e.target.checked })}
                className="crt-check h-3.5 w-3.5"
              />
              <span>Root Motion</span>
            </label>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-14 text-[10.5px] tabular-nums text-[#a69f92]">
              {Math.round((playback.scrubTime ?? 0) * 100)}%
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={playback.scrubTime ?? 0}
              aria-label="Časová osa animace"
              onChange={(e) =>
                onUpdatePlayback({ playing: false, scrubTime: parseFloat(e.target.value) })
              }
              className="studio-slider flex-1"
            />
            {playback.scrubTime !== null && (
              <button
                type="button"
                onClick={() => onUpdatePlayback({ scrubTime: null, playing: true })}
                className="crt-btn px-2 py-1 text-[10px] text-[#f2a22a]"
              >
                Živě
              </button>
            )}
          </div>
        </div>

        {/* Pose Blend Layer */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="flex items-center gap-3 md:col-span-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#fcf9f2]">
              <input
                type="checkbox"
                checked={blendLayer.enabled}
                onChange={(e) => onUpdateBlendLayer({ enabled: e.target.checked })}
                className="crt-check h-4 w-4"
              />
              <span>Aktivní blend</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#dcd5c8]">
              <input
                type="checkbox"
                checked={blendLayer.mirror}
                onChange={(e) => onUpdateBlendLayer({ mirror: e.target.checked })}
                className="crt-check h-3.5 w-3.5"
              />
              <span>Zrcadlit</span>
            </label>
          </div>

          <div className="md:col-span-3">
            <label className="flex flex-col gap-1 text-[10.5px] text-[#a69f92]">
              <span>Klip A</span>
              <select
                value={blendLayer.clipA}
                onChange={(e) => onUpdateBlendLayer({ clipA: e.target.value })}
                className="border border-[#ebe4d6]/25 bg-[#0d0c0a] px-2 py-1.5 text-xs text-[#fcf9f2]"
              >
                {ANIMATION_CLIPS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.czechLabel} ({c.name})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="md:col-span-3">
            <label className="flex flex-col gap-1 text-[10.5px] text-[#a69f92]">
              <span>Klip B</span>
              <select
                value={blendLayer.clipB}
                onChange={(e) => onUpdateBlendLayer({ clipB: e.target.value })}
                className="border border-[#ebe4d6]/25 bg-[#0d0c0a] px-2 py-1.5 text-xs text-[#fcf9f2]"
              >
                {ANIMATION_CLIPS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.czechLabel} ({c.name})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="md:col-span-3">
            <label className="flex flex-col gap-1 text-[10.5px] text-[#a69f92]">
              <span className="flex justify-between tabular-nums">
                <span>Váha B</span>
                <span className="font-bold text-[#f2a22a]">{Math.round(blendLayer.weight * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={blendLayer.weight}
                onChange={(e) => onUpdateBlendLayer({ weight: parseFloat(e.target.value) })}
                className="studio-slider mt-1"
              />
            </label>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#ebe4d6]/12 pt-3 text-[11px]">
          <span className="text-[#a69f92]">Režim přechodu vrstvy</span>
          <div className="flex border border-[#ebe4d6]/22 bg-[#0d0c0a]">
            {(
              [
                ['crossfade', 'Crossfade'],
                ['additive', 'Additive'],
                ['override', 'Override'],
              ] as const
            ).map(([mode, label], idx) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateBlendLayer({ mode })}
                className={`px-3 py-1 text-[10.5px] font-semibold transition-colors ${
                  idx > 0 ? 'border-l border-[#ebe4d6]/22' : ''
                } ${
                  (blendLayer.mode ?? 'crossfade') === mode
                    ? 'nc-selected'
                    : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
