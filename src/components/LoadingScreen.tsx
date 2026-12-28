import React, { useEffect, useRef, useState } from 'react';

interface LoadingScreenProps {
  ready: boolean;
  onFinished: () => void;
}

const STAGE_LABELS = [
  'Inicializuji WebGL scénu…',
  'Načítám fyziku, gravitaci a kolize…',
  'Sestavuji sídliště a NPC…',
  'Připravuji kamery a světla…',
  'Připraveno',
];
const MIN_VISIBLE_MS = 1100;
const FADE_MS = 280;

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ ready, onFinished }) => {
  const [progress, setProgress] = useState(14);
  const [fading, setFading] = useState(false);
  const mountedAtRef = useRef(Date.now());

  useEffect(() => {
    if (ready) {
      setProgress(100);
      let tDone = 0;
      const tFade = window.setTimeout(() => {
        setFading(true);
        tDone = window.setTimeout(onFinished, FADE_MS);
      }, Math.max(0, MIN_VISIBLE_MS - (Date.now() - mountedAtRef.current)));
      return () => {
        window.clearTimeout(tFade);
        window.clearTimeout(tDone);
      };
    }

    const interval = window.setInterval(() => {
      setProgress((prev) => (prev < 86 ? prev + Math.max(2, (86 - prev) * 0.18) : prev));
    }, 90);
    return () => window.clearInterval(interval);
  }, [ready, onFinished]);

  const stageIndex =
    progress >= 99 ? 4 : progress >= 72 ? 3 : progress >= 48 ? 2 : progress >= 26 ? 1 : 0;

  return (
    <div
      data-testid="loading-screen"
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      aria-labelledby="loading-screen-title"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#080b0a]/95 px-4 text-[#eee8dc] font-mono backdrop-blur-sm transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-[440px] border border-[#dce8d9]/60 bg-[#101613] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.72)] sm:p-7">
        <div className="mb-3 flex items-center justify-between gap-4 text-[11px] uppercase tracking-[0.18em] text-[#aeb9aa]">
          <span>FRIENDLY POTATO · BOOT</span>
          <span className="shrink-0 text-[26px] font-bold leading-none tabular-nums text-[#f2a22a]">{Math.round(progress)}%</span>
        </div>

        <h1 id="loading-screen-title" className="mb-5 text-[22px] font-bold tracking-tight text-[#fcf9f2]">
          SÍDLIŠTĚ · STUDIO
        </h1>

        <div
          className="mb-3 h-[14px] w-full overflow-hidden border border-[#dce8d9]/50 bg-[#070a09] p-[2px]"
          role="progressbar"
          aria-label="Průběh načítání"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div
            className="h-full bg-[#f2a22a] shadow-[0_0_12px_rgba(242,162,42,0.75)] transition-[width] duration-150 ease-out"
            style={{ width: `${Math.min(100, Math.round(progress))}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-3 text-[12px] text-[#d3d9ce]">
          <span>{STAGE_LABELS[stageIndex]}</span>
          <span className="shrink-0 text-[#9daa99]">{Math.round(progress)} / 100</span>
        </div>

        <div className="mt-5 border-t border-[#ebe4d6]/16 pt-3 text-[11px] text-[#8e877a]">
          Klávesa <span className="text-[#fcf9f2]">V</span> /{' '}
          <span className="text-[#fcf9f2]">Start</span> přepíná kamery ·{' '}
          <span className="text-[#fcf9f2]">U</span> auto &amp; závody
        </div>
      </div>
    </div>
  );
};
