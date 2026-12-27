import React, { useMemo, useState } from 'react';
import { ANIMATION_CLIPS } from '../core/catalog';
import type { AnimationCategory, AnimationClipMeta, CustomClipOverride } from '../core/types';

interface CatalogViewProps {
  activeClipId: string | null;
  customOverrides: CustomClipOverride[];
  onUpdateOverrides: (next: CustomClipOverride[]) => void;
  onPlayIn3D: (clipId: string, mirror?: boolean, speed?: number) => void;
  onExportGlb: () => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES: Array<'Vše' | AnimationCategory> = [
  'Vše',
  'Lokomoce',
  'Terén',
  'Interakce',
  'Souboj',
];

interface ResolvedClip extends AnimationClipMeta {
  speedMultiplier: number;
  mirror: boolean;
  isDuplicate: boolean;
  baseClipId: string;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  activeClipId,
  customOverrides,
  onUpdateOverrides,
  onPlayIn3D,
  onExportGlb,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'Vše' | AnimationCategory>('Vše');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const overrideMap = useMemo(() => {
    const m = new Map<string, CustomClipOverride>();
    for (const o of customOverrides) m.set(o.id, o);
    return m;
  }, [customOverrides]);

  const allClips: ResolvedClip[] = useMemo(() => {
    const base: ResolvedClip[] = ANIMATION_CLIPS.map((c) => {
      const ov = overrideMap.get(c.id);
      return {
        ...c,
        name: ov?.name ?? c.name,
        czechLabel: ov?.czechLabel ?? c.czechLabel,
        loopTime: ov?.loopTime ?? c.loopTime,
        speedMultiplier: ov?.speedMultiplier ?? 1.0,
        mirror: ov?.mirror ?? false,
        isDuplicate: false,
        baseClipId: c.id,
      };
    });
    const duplicates: ResolvedClip[] = customOverrides
      .filter((o) => o.isDuplicate && o.baseClipId)
      .map((o) => {
        const src = ANIMATION_CLIPS.find((c) => c.id === o.baseClipId) ?? ANIMATION_CLIPS[0];
        return {
          ...src,
          id: o.id,
          name: o.name ?? `${src.name}_Copy`,
          czechLabel: o.czechLabel ?? `${src.czechLabel} (kopie)`,
          loopTime: o.loopTime ?? src.loopTime,
          speedMultiplier: o.speedMultiplier ?? 1.0,
          mirror: o.mirror ?? false,
          isDuplicate: true,
          baseClipId: src.id,
        };
      });
    return [...base, ...duplicates];
  }, [customOverrides, overrideMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allClips.filter((clip) => {
      if (filter !== 'Vše' && clip.category !== filter) return false;
      if (!q) return true;
      return (
        clip.name.toLowerCase().includes(q) ||
        clip.czechLabel.toLowerCase().includes(q) ||
        clip.description.toLowerCase().includes(q)
      );
    });
  }, [allClips, filter, query]);

  const upsertOverride = (id: string, patch: Partial<CustomClipOverride>) => {
    const existing = customOverrides.find((o) => o.id === id);
    if (existing) {
      onUpdateOverrides(customOverrides.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    } else {
      onUpdateOverrides([...customOverrides, { id, ...patch }]);
    }
  };

  const handleDuplicate = (clip: ResolvedClip) => {
    const copyId = `${clip.baseClipId}_dup_${Date.now().toString(36).slice(-4)}`;
    onUpdateOverrides([
      ...customOverrides,
      {
        id: copyId,
        baseClipId: clip.baseClipId,
        name: `${clip.name}_Copy`,
        czechLabel: `${clip.czechLabel} (kopie)`,
        loopTime: clip.loopTime,
        speedMultiplier: clip.speedMultiplier,
        mirror: clip.mirror,
        isDuplicate: true,
      },
    ]);
    onNotify(`Duplikován klip: ${clip.czechLabel}`);
  };

  const handleDeleteDuplicate = (id: string) => {
    onUpdateOverrides(customOverrides.filter((o) => o.id !== id));
    onNotify('Duplikát odstraněn');
  };

  const commitRename = (clip: ResolvedClip) => {
    const trimmed = draftName.trim();
    if (trimmed.length < 2) {
      setNameError('Název musí mít alespoň 2 znaky.');
      return;
    }
    if (trimmed.length > 48) {
      setNameError('Maximální délka je 48 znaků.');
      return;
    }
    upsertOverride(clip.id, { czechLabel: trimmed });
    setEditingId(null);
    setNameError(null);
    onNotify(`Přejmenováno na „${trimmed}“`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(allClips, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'movement-animset-library.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('Knihovna klipů exportována do JSON');
  };

  return (
    <div className="space-y-5 font-mono text-[#eee8dc]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#ebe4d6]/20 pb-3.5 md:flex-row md:items-end">
        <div>
          <h2 className="text-base font-bold tracking-wider text-[#fcf9f2]">
            Knihovna humanoidních animací
          </h2>
          <p className="mt-1 max-w-[65ch] text-xs text-[#a69f92]">
            {allClips.length} klipů ve 4 kategoriích. Přejmenování, duplikace, loop, rychlost, zrcadlení i export JSON/GLB.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExportJson} className="keycap h-9 px-3 text-[11px]">
            Export JSON
          </button>
          <button type="button" onClick={onExportGlb} className="keycap-amber h-9 px-3 text-[11px]">
            Export GLB
          </button>
          {customOverrides.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onUpdateOverrides([]);
                onNotify('Úpravy klipů obnoveny');
              }}
              className="crt-btn h-9 px-2.5 text-[10.5px] text-[#ef6350]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center border border-[#ebe4d6]/22 bg-[#0d0c0a]">
          {CATEGORIES.map((cat, idx) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                idx > 0 ? 'border-l border-[#ebe4d6]/22' : ''
              } ${filter === cat ? 'nc-selected' : 'text-[#dcd5c8] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'}`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hledat klip..."
            aria-label="Hledat klip animace"
            className="w-52 border border-[#ebe4d6]/28 bg-[#0d0c0a] px-3 py-1.5 text-xs text-[#fcf9f2] placeholder:text-[#787166] transition-colors focus:border-[#f2a22a] focus:outline-none"
          />
          <span className="text-xs tabular-nums text-[#a69f92]">
            {filtered.length}/{allClips.length}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="nc-box p-12 text-center">
          <p className="text-xs font-semibold text-[#fcf9f2]">Žádný klip neodpovídá filtru.</p>
          <button
            type="button"
            onClick={() => {
              setFilter('Vše');
              setQuery('');
            }}
            className="keycap mt-4 px-3.5 py-2 text-xs"
          >
            Zobrazit vše
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((clip) => {
            const isCurrent = activeClipId === clip.baseClipId || activeClipId === clip.id;
            const isEditing = editingId === clip.id;
            return (
              <article
                key={clip.id}
                className={`flex flex-col justify-between border p-4 transition-colors ${
                  isCurrent
                    ? 'border-[#f2a22a]/80 bg-[#f2a22a]/8'
                    : 'border-[#ebe4d6]/16 bg-[#13120f] hover:border-[#ebe4d6]/40'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#a69f92]">
                    <div>
                      <span className="font-semibold text-[#f2a22a]">{clip.category}</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#787166]">·</span>
                      <span className="tabular-nums">{(clip.duration / clip.speedMultiplier).toFixed(2)}s</span>
                      {clip.isDuplicate && (
                        <span className="ml-1.5 bg-[#f2a22a]/16 px-1 py-0.5 text-[9px] text-[#f2a22a]">
                          KOPIE
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(clip.id);
                          setDraftName(clip.czechLabel);
                          setNameError(null);
                        }}
                        title="Přejmenovat klip"
                        className="crt-btn px-1.5 py-0.5 text-[9.5px]"
                      >
                        Přejm.
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(clip)}
                        title="Duplikovat klip"
                        className="crt-btn px-1.5 py-0.5 text-[9.5px]"
                      >
                        Dupl.
                      </button>
                      {clip.isDuplicate && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDuplicate(clip.id)}
                          title="Odstranit kopii"
                          className="crt-btn px-1.5 py-0.5 text-[9.5px] text-[#ef6350]"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className={`mt-2 text-sm font-bold ${isCurrent ? 'text-[#f2a22a]' : 'text-[#fcf9f2]'}`}>
                    {clip.name}
                  </h3>

                  {isEditing ? (
                    <div className="mt-1.5">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={draftName}
                          autoFocus
                          onChange={(e) => {
                            setDraftName(e.target.value);
                            setNameError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(clip);
                            if (e.key === 'Escape') {
                              setEditingId(null);
                              setNameError(null);
                            }
                          }}
                          className="w-full border border-[#f2a22a] bg-[#0d0c0a] px-2 py-1 text-xs text-[#fcf9f2]"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(clip)}
                          className="keycap-amber px-2 py-1 text-[10px]"
                        >
                          OK
                        </button>
                      </div>
                      {nameError && <p className="mt-1 text-[10px] text-[#ef6350]">{nameError}</p>}
                    </div>
                  ) : (
                    <p className="mt-0.5 text-xs font-medium text-[#eee8dc]">{clip.czechLabel}</p>
                  )}

                  <p className="mt-2 text-[11px] leading-relaxed text-[#a69f92]">
                    {clip.description}
                  </p>
                </div>

                {/* Per-clip quick tuning */}
                <div className="mt-3.5 space-y-2 border-t border-[#ebe4d6]/12 pt-3">
                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                    <button
                      type="button"
                      onClick={() => upsertOverride(clip.id, { loopTime: !clip.loopTime })}
                      className={`border px-2 py-0.5 font-semibold ${
                        clip.loopTime
                          ? 'border-[#78d892]/60 bg-[#78d892]/12 text-[#78d892]'
                          : 'border-[#ebe4d6]/20 text-[#a69f92]'
                      }`}
                    >
                      Loop: {clip.loopTime ? 'Zap' : 'Vyp'}
                    </button>
                    <button
                      type="button"
                      onClick={() => upsertOverride(clip.id, { mirror: !clip.mirror })}
                      className={`border px-2 py-0.5 font-semibold ${
                        clip.mirror
                          ? 'border-[#f2a22a]/70 bg-[#f2a22a]/14 text-[#f2a22a]'
                          : 'border-[#ebe4d6]/20 text-[#a69f92]'
                      }`}
                    >
                      Zrcadlo: {clip.mirror ? 'Zap' : 'Vyp'}
                    </button>
                    <select
                      aria-label="Rychlost klipu"
                      value={clip.speedMultiplier}
                      onChange={(e) =>
                        upsertOverride(clip.id, { speedMultiplier: parseFloat(e.target.value) })
                      }
                      className="border border-[#ebe4d6]/20 bg-[#0d0c0a] px-1.5 py-0.5 text-[10px] text-[#fcf9f2] tabular-nums"
                    >
                      {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((v) => (
                        <option key={v} value={v}>
                          {v}×
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="text-[10.5px] text-[#8e877a]">
                      Humanoid · Bake: {clip.bakeIntoPosePosition ? 'Zap' : 'Vyp'}
                    </div>
                    <button
                      type="button"
                      onClick={() => onPlayIn3D(clip.baseClipId, clip.mirror, clip.speedMultiplier)}
                      className="keycap-red px-3 py-1.5 text-[10.5px] whitespace-nowrap shrink-0"
                    >
                      Spustit
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

