import React from 'react';
import { RELEASE_CHECKLIST } from '../core/catalog';
import { SegmentedBar } from './SegmentedBar';

interface ChecklistViewProps {
  checkedIds: Record<string, boolean>;
  onToggle: (id: string) => void;
  onReset: () => void;
}

export const ChecklistView: React.FC<ChecklistViewProps> = ({
  checkedIds,
  onToggle,
  onReset,
}) => {
  const total = RELEASE_CHECKLIST.length;
  const doneCount = RELEASE_CHECKLIST.filter((item) => checkedIds[item.id]).length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const groups = Array.from(new Set(RELEASE_CHECKLIST.map((i) => i.group)));

  return (
    <div className="space-y-5 font-mono text-[#eee8dc]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#ebe4d6]/20 pb-3.5 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-base font-bold tracking-wider text-[#fcf9f2]">
            Kontrolní seznam před vydáním
          </h2>
          <p className="mt-1 max-w-[60ch] text-xs text-[#a69f92]">
            Ověřte každý bod před zabalením Unity balíčku. Stav se automaticky ukládá.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="keycap px-3.5 py-2 text-[11px] whitespace-nowrap shrink-0"
        >
          RST seznam
        </button>
      </div>

      <div className="nc-box p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#fcf9f2]">Postup</span>
            <SegmentedBar value={doneCount} max={total} segments={20} tone="amber" heightClass="h-[12px]" />
          </div>
          <span className="font-semibold tabular-nums text-[#fcf9f2]">
            {doneCount} / {total} ({pct}%)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {groups.map((group, gIdx) => (
          <section key={group} className="nc-box p-5">
            <h3 className="mb-3 border-b border-[#ebe4d6]/14 pb-2 text-xs font-bold tracking-wider text-[#f2a22a]">
              {String(gIdx + 1).padStart(2, '0')}. {group}
            </h3>
            <ul className="divide-y divide-[#ebe4d6]/10">
              {RELEASE_CHECKLIST.filter((item) => item.group === group).map((item) => {
                const checked = Boolean(checkedIds[item.id]);
                return (
                  <li key={item.id}>
                    <label className="flex cursor-pointer items-start gap-3 py-2.5 text-xs transition-colors hover:text-[#fcf9f2]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggle(item.id)}
                        className="sr-only"
                      />
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-[10px] font-bold transition-colors ${
                          checked
                            ? 'bg-[#f2a22a] text-[#161108]'
                            : 'border border-[#ebe4d6]/38 bg-[#0d0c0a] text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                      <span className={checked ? 'text-[#8e877a] line-through' : 'text-[#eee8dc]'}>
                        {item.label}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
};
