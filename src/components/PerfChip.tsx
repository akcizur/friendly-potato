import React, { useState } from 'react';
import type { PerfMetrics } from '../core/types';

interface PerfChipProps {
  metrics: PerfMetrics;
}

export const PerfChip: React.FC<PerfChipProps> = ({ metrics }) => {
  const [expanded, setExpanded] = useState(false);
  const fpsTone =
    metrics.fps >= 50 ? 'text-[#78d892]' : metrics.fps >= 30 ? 'text-[#f2a22a]' : 'text-[#ef6350]';

  return (
    <div className="pointer-events-auto relative font-mono text-[10.5px]">
      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => {
          e.currentTarget.blur();
          setExpanded((v) => !v);
        }}
        title="Přepnout detail výkonu scény"
        className="nc-panel inline-flex items-center gap-2 px-2.5 py-1.5 tabular-nums transition-colors hover:border-[#f2a22a]"
        data-testid="perf-chip"
      >
        <span className={`font-bold ${fpsTone}`}>{metrics.fps} FPS</span>
        <span className="text-[#787166]">|</span>
        <span className="text-[#dcd5c8]">{metrics.frameMs.toFixed(1)} ms</span>
      </button>

      {expanded && (
        <div className="nc-window absolute top-full right-0 mt-1.5 min-w-[186px] p-2.5 text-[10.5px] tabular-nums ui-fade-in">
          <div className="mb-1.5 flex items-center justify-between border-b border-[#ebe4d6]/16 pb-1">
            <span className="font-bold uppercase tracking-[0.1em] text-[#f2a22a]">Výkon</span>
            <span className="text-[#8e877a]">WebGL</span>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between gap-3">
              <span className="text-[#a69f92]">Snímky/s</span>
              <span className={`font-bold ${fpsTone}`}>{metrics.fps}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#a69f92]">Draw calls</span>
              <span className="text-[#fcf9f2]">{metrics.drawCalls}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#a69f92]">Trojúhelníky</span>
              <span className="text-[#fcf9f2]">{metrics.triangles.toLocaleString('cs-CZ')}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#a69f92]">JS paměť</span>
              <span className="text-[#fcf9f2]">
                {metrics.memoryMb !== null ? `${metrics.memoryMb.toFixed(0)} MB` : 'n/a'}
              </span>
            </div>
            {metrics.activePasses && metrics.activePasses.length > 0 && (
              <div className="border-t border-[#ebe4d6]/12 pt-1.5">
                <div className="text-[9.5px] text-[#a69f92]">Aktivní passes</div>
                <div className="mt-0.5 text-[10px] leading-snug text-[#f2a22a]">
                  {metrics.activePasses.join(' · ')}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
