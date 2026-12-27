import React, { useState } from 'react';
import { ANIMATION_CLIPS } from '../core/catalog';
import { ENVIRONMENT_PRESETS } from '../core/environmentPresets';
import {
  buildTimelineFromTake,
  type StoryTake,
  type StoryTakeStep,
} from '../core/storyTakes';
import {
  downloadTextFile,
  exportSubtitlesAsSrt,
  exportSubtitlesAsVtt,
} from '../dialogue/subtitleQueue';
import type { CameraViewMode, EnvironmentPresetId } from '../core/types';
import { ConfirmModal } from './ConfirmModal';

interface StoryTakesViewProps {
  takes: StoryTake[];
  activeTakeId: string | null;
  onUpdateTakes: (next: StoryTake[]) => void;
  onPlayTake: (take: StoryTake) => void;
  onStopTake: () => void;
  onNotify: (msg: string) => void;
}

const CAMERA_MODES: Array<{ id: CameraViewMode; label: string }> = [
  { id: 'iso', label: 'ISO' },
  { id: 'third', label: '3RD' },
  { id: 'first', label: '1ST' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'follow', label: 'Follow' },
  { id: 'shoulder', label: 'Rameno' },
  { id: 'dolly', label: 'Dolly' },
  { id: 'freefly', label: 'Free-Fly' },
];

export const StoryTakesView: React.FC<StoryTakesViewProps> = ({
  takes,
  activeTakeId,
  onUpdateTakes,
  onPlayTake,
  onStopTake,
  onNotify,
}) => {
  const [selectedId, setSelectedId] = useState<string>(takes[0]?.id ?? '');
  const [newName, setNewName] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const selectedTake = takes.find((t) => t.id === selectedId) ?? takes[0] ?? null;

  const handleCreateTake = () => {
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      onNotify('Zadejte název take (alespoň 2 znaky).');
      return;
    }
    const created: StoryTake = {
      id: `take_${Date.now().toString(36)}`,
      name: trimmed,
      description: 'Vlastní scénářová sekvence pohybů, kamery a filmových titulků.',
      steps: [
        {
          id: `st_${Date.now().toString(36)}`,
          label: 'Nový krok',
          clipId: 'walk_fwd',
          cameraMode: 'shoulder',
          envPresetId: 'golden_hour',
          speaker: 'Vypravěč',
          dialogue: 'Nový záběr připraven k přehrání.',
          durationSec: 3.5,
        },
      ],
    };
    onUpdateTakes([...takes, created]);
    setSelectedId(created.id);
    setNewName('');
    onNotify(`Vytvořen take „${trimmed}“`);
  };

  const updateStep = (takeId: string, stepId: string, patch: Partial<StoryTakeStep>) => {
    onUpdateTakes(
      takes.map((t) =>
        t.id === takeId
          ? {
              ...t,
              steps: t.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
            }
          : t
      )
    );
  };

  const addStep = (takeId: string) => {
    onUpdateTakes(
      takes.map((t) =>
        t.id === takeId
          ? {
              ...t,
              steps: [
                ...t.steps,
                {
                  id: `st_${Date.now().toString(36)}_${t.steps.length}`,
                  label: `Krok ${t.steps.length + 1}`,
                  clipId: 'run_fwd',
                  cameraMode: 'follow',
                  speaker: 'Režie',
                  dialogue: 'Další pohybový záběr.',
                  durationSec: 3.5,
                },
              ],
            }
          : t
      )
    );
  };

  const removeStep = (takeId: string, stepId: string) => {
    onUpdateTakes(
      takes.map((t) =>
        t.id === takeId ? { ...t, steps: t.steps.filter((s) => s.id !== stepId) } : t
      )
    );
  };

  const handleExport = (format: 'srt' | 'vtt') => {
    if (!selectedTake) return;
    const entries = buildTimelineFromTake(selectedTake);
    if (entries.length === 0) {
      onNotify('Take neobsahuje žádné titulky k exportu.');
      return;
    }
    const slug = selectedTake.id.replace(/[^a-z0-9_-]/gi, '_');
    if (format === 'srt') {
      downloadTextFile(`${slug}.srt`, exportSubtitlesAsSrt(entries), 'text/plain;charset=utf-8');
      onNotify('Exportováno jako SRT');
    } else {
      downloadTextFile(`${slug}.vtt`, exportSubtitlesAsVtt(entries), 'text/vtt;charset=utf-8');
      onNotify('Exportováno jako WebVTT');
    }
  };

  return (
    <div className="space-y-5 font-mono text-[#eee8dc]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#ebe4d6]/20 pb-3.5">
        <div>
          <h2 className="text-base font-bold tracking-wider text-[#fcf9f2]">
            Scénář a záznamy „Take“
          </h2>
          <p className="mt-1 max-w-[65ch] text-xs text-[#a69f92]">
            Sekvence pohybových stavů, kamery, světelných presetů a filmových titulků. Připraveno pro opakované přehrání i export SRT/VTT.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!selectedTake}
            onClick={() => handleExport('srt')}
            className="keycap h-9 px-3 text-[11px] disabled:opacity-40"
          >
            Export SRT
          </button>
          <button
            type="button"
            disabled={!selectedTake}
            onClick={() => handleExport('vtt')}
            className="keycap h-9 px-3 text-[11px] disabled:opacity-40"
          >
            Export VTT
          </button>
          {activeTakeId && (
            <button type="button" onClick={onStopTake} className="keycap-red h-9 px-3 text-[11px]">
              Zastavit přehrávání
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left list of takes */}
        <section className="nc-box space-y-3 p-4 lg:col-span-4">
          <div className="border-b border-[#ebe4d6]/14 pb-2 text-xs font-bold tracking-wider text-[#f2a22a]">
            01. Uložené takes ({takes.length})
          </div>

          <div className="space-y-1.5">
            {takes.map((take) => {
              const active = take.id === selectedTake?.id;
              const playing = take.id === activeTakeId;
              const totalSec = take.steps.reduce((acc, s) => acc + s.durationSec, 0);
              return (
                <div
                  key={take.id}
                  className={`border p-3 text-xs transition-colors ${
                    active
                      ? 'border-[#f2a22a] bg-[#f2a22a]/10'
                      : 'border-[#ebe4d6]/16 bg-[#13120f] hover:border-[#ebe4d6]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(take.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#fcf9f2]">{take.name}</span>
                      {playing && (
                        <span className="text-[10px] font-bold text-[#78d892]">HRAJE</span>
                      )}
                    </div>
                    <div className="mt-1 text-[10.5px] text-[#a69f92] tabular-nums">
                      {take.steps.length} kroků · {totalSec.toFixed(1)} s
                    </div>
                  </button>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPlayTake(take)}
                      className="keycap-amber px-2.5 py-1 text-[10px]"
                    >
                      Přehrát
                    </button>
                    {takes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(take.id)}
                        className="crt-btn px-2 py-1 text-[10px] text-[#ef6350]"
                      >
                        Smazat
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-[#ebe4d6]/14 pt-3">
            <label className="block text-[10.5px] text-[#a69f92]">Nový take</label>
            <div className="mt-1.5 flex gap-1.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateTake()}
                placeholder="Název záběru..."
                className="w-full border border-[#ebe4d6]/25 bg-[#0d0c0a] px-2.5 py-1.5 text-xs text-[#fcf9f2]"
              />
              <button
                type="button"
                onClick={handleCreateTake}
                className="keycap px-3 py-1.5 text-[10.5px] whitespace-nowrap"
              >
                + Přidat
              </button>
            </div>
          </div>
        </section>

        {/* Right step editor */}
        <section className="nc-box space-y-3 p-4 lg:col-span-8">
          {!selectedTake ? (
            <div className="p-8 text-center text-xs text-[#a69f92]">
              Vyberte nebo vytvořte scénářový take.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebe4d6]/14 pb-2.5">
                <div>
                  <h3 className="text-xs font-bold tracking-wider text-[#f2a22a]">
                    02. Časová osa: {selectedTake.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#a69f92]">{selectedTake.description}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => addStep(selectedTake.id)}
                    className="keycap px-3 py-1.5 text-[10.5px]"
                  >
                    + Krok
                  </button>
                  <button
                    type="button"
                    onClick={() => onPlayTake(selectedTake)}
                    className="keycap-red px-3.5 py-1.5 text-[10.5px]"
                  >
                    Přehrát take
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {selectedTake.steps.map((step, idx) => (
                  <div
                    key={step.id}
                    className="border border-[#ebe4d6]/16 bg-[#13120f] p-3.5 text-xs"
                  >
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="font-bold text-[#fcf9f2]">
                        {idx + 1}. {step.label}
                      </span>
                      {selectedTake.steps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStep(selectedTake.id, step.id)}
                          className="crt-btn px-2 py-0.5 text-[10px] text-[#ef6350]"
                        >
                          Odebrat
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                      <label className="flex flex-col gap-1 text-[10px] text-[#a69f92]">
                        <span>Klip</span>
                        <select
                          value={step.clipId}
                          onChange={(e) =>
                            updateStep(selectedTake.id, step.id, { clipId: e.target.value })
                          }
                          className="border border-[#ebe4d6]/22 bg-[#0d0c0a] px-2 py-1 text-[11px] text-[#fcf9f2]"
                        >
                          {ANIMATION_CLIPS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.czechLabel}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-[10px] text-[#a69f92]">
                        <span>Kamera</span>
                        <select
                          value={step.cameraMode}
                          onChange={(e) =>
                            updateStep(selectedTake.id, step.id, {
                              cameraMode: e.target.value as CameraViewMode,
                            })
                          }
                          className="border border-[#ebe4d6]/22 bg-[#0d0c0a] px-2 py-1 text-[11px] text-[#fcf9f2]"
                        >
                          {CAMERA_MODES.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-[10px] text-[#a69f92]">
                        <span>Prostředí</span>
                        <select
                          value={step.envPresetId ?? ''}
                          onChange={(e) =>
                            updateStep(selectedTake.id, step.id, {
                              envPresetId: (e.target.value || undefined) as
                                | EnvironmentPresetId
                                | undefined,
                            })
                          }
                          className="border border-[#ebe4d6]/22 bg-[#0d0c0a] px-2 py-1 text-[11px] text-[#fcf9f2]"
                        >
                          <option value="">Ponechat aktuální</option>
                          {ENVIRONMENT_PRESETS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-[10px] text-[#a69f92]">
                        <span>Trvání (s)</span>
                        <input
                          type="number"
                          min={1.2}
                          max={12}
                          step={0.2}
                          value={step.durationSec}
                          onChange={(e) =>
                            updateStep(selectedTake.id, step.id, {
                              durationSec: Math.max(1.2, Math.min(12, parseFloat(e.target.value) || 3)),
                            })
                          }
                          className="border border-[#ebe4d6]/22 bg-[#0d0c0a] px-2 py-1 text-[11px] text-[#fcf9f2] tabular-nums"
                        />
                      </label>
                    </div>

                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                      <label className="flex flex-col gap-1 text-[10px] text-[#a69f92]">
                        <span>Mluvčí</span>
                        <input
                          type="text"
                          value={step.speaker ?? ''}
                          onChange={(e) =>
                            updateStep(selectedTake.id, step.id, { speaker: e.target.value })
                          }
                          className="border border-[#ebe4d6]/22 bg-[#0d0c0a] px-2 py-1 text-[11px] text-[#fcf9f2]"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[10px] text-[#a69f92] sm:col-span-3">
                        <span>Titulek / dialog</span>
                        <input
                          type="text"
                          value={step.dialogue}
                          onChange={(e) =>
                            updateStep(selectedTake.id, step.id, { dialogue: e.target.value })
                          }
                          className="border border-[#ebe4d6]/22 bg-[#0d0c0a] px-2 py-1 text-[11px] text-[#fcf9f2]"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <ConfirmModal
        open={Boolean(pendingDeleteId)}
        title="Smazat záznam take?"
        message="Tato akce trvale odstraní vybraný scénářový take a všechny jeho kroky."
        confirmLabel="Smazat"
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          if (pendingDeleteId) {
            const next = takes.filter((t) => t.id !== pendingDeleteId);
            onUpdateTakes(next);
            if (selectedId === pendingDeleteId) setSelectedId(next[0]?.id ?? '');
            onNotify('Take odstraněn');
          }
          setPendingDeleteId(null);
        }}
      />
    </div>
  );
};
