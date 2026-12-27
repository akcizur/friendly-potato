import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  shortcut?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  commands: CommandItem[];
}

function fuzzyScore(query: string, target: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const t = target.toLowerCase();
  const idx = t.indexOf(q);
  if (idx >= 0) return 100 - idx;
  let qi = 0;
  let score = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) {
      score += 2;
      qi++;
    }
  }
  return qi === q.length ? score : 0;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose, commands }) => {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const scored = commands
      .map((cmd) => ({
        cmd,
        score: Math.max(
          fuzzyScore(query, cmd.label),
          fuzzyScore(query, `${cmd.group} ${cmd.hint ?? ''}`)
        ),
      }))
      .filter((x) => x.score > 0);
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 28).map((x) => x.cmd);
  }, [commands, query]);

  useEffect(() => {
    if (selectedIdx >= filtered.length) setSelectedIdx(0);
  }, [filtered.length, selectedIdx]);

  if (!open) return null;

  const runItem = (item?: CommandItem) => {
    if (!item) return;
    onClose();
    item.onSelect();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-[#090807]/76 px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Paleta příkazů"
      onClick={onClose}
    >
      <div
        className="nc-window flex w-full max-w-[580px] flex-col font-mono ui-fade-in"
        onClick={(e) => e.stopPropagation()}
        data-testid="command-palette"
      >
        <div className="flex items-center gap-2 border-b border-[#ebe4d6]/24 px-4 py-3">
          <span className="text-xs font-bold text-[#f2a22a]">Ctrl+K</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIdx((i) =>
                  filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
                );
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runItem(filtered[selectedIdx]);
              }
            }}
            placeholder="Hledat akci, kameru, preset, klip..."
            aria-label="Hledat v paletě příkazů"
            className="w-full bg-transparent text-sm text-[#fcf9f2] placeholder:text-[#787166] focus:outline-none"
          />
          <button type="button" onClick={onClose} className="keycap px-2 py-1 text-[10px]">
            ESC
          </button>
        </div>

        <div className="hud-scroll max-h-[52vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#a69f92]">
              Žádný příkaz neodpovídá hledání „{query}“.
            </div>
          ) : (
            <ul className="space-y-0.5" role="listbox" aria-label="Dostupné příkazy">
              {filtered.map((item, idx) => {
                const active = idx === selectedIdx;
                return (
                  <li key={item.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={() => runItem(item)}
                      className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors ${
                        active
                          ? 'nc-selected'
                          : 'text-[#eee8dc] hover:bg-[#f2a22a]/12 hover:text-[#fcf9f2]'
                      }`}
                    >
                      <div className="min-w-0 truncate">
                        <span
                          className={`mr-2 text-[10px] font-semibold ${
                            active ? 'text-[#2d200b]' : 'text-[#f2a22a]'
                          }`}
                        >
                          {item.group}
                        </span>
                        <span className="font-semibold">{item.label}</span>
                        {item.hint && (
                          <span
                            className={`ml-2 text-[10.5px] ${
                              active ? 'text-[#2d200b]/80' : 'text-[#a69f92]'
                            }`}
                          >
                            {item.hint}
                          </span>
                        )}
                      </div>
                      {item.shortcut && (
                        <span
                          className={`shrink-0 px-1.5 py-0.5 text-[10px] font-bold ${
                            active ? 'bg-[#161108]/16 text-[#161108]' : 'bg-[#0d0c0a] text-[#dcd5c8]'
                          }`}
                        >
                          {item.shortcut}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
