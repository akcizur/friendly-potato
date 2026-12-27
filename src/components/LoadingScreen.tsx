import React, { useEffect, useState } from 'react';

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

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ ready, onFinished }) => {
  const [progress, setProgress] = useState(14);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (ready) {
      setProgress(100);
      const tFade = window.setTimeout(() => setFading(true), 240);
      const tDone = window.setTimeout(() => onFinished(), 620);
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
      role="status"
      aria-live="polite"
      aria-label="Načítání aplikace Movement Animset Clone"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#11100e] text-[#eee8dc] font-mono transition-opacity duration-400 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-[440px] border border-[#ebe4d6]/30 bg-[#161411] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
        <div className="mb-1 flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[#a69f92]">
          <span>MOVEMENT-RIG v2</span>
          <span className="tabular-nums text-[#f2a22a]">{Math.round(progress)}%</span>
        </div>

        <h1 className="mb-5 text-[22px] font-bold tracking-tight text-[#fcf9f2]">
          SÍDLIŠTĚ · STUDIO
        </h1>

        <div className="mb-3 h-[10px] w-full overflow-hidden border border-[#ebe4d6]/25 bg-[#0c0b09]">
          <div
            className="h-full bg-[#f2a22a] transition-[width] duration-150 ease-out"
            style={{ width: `${Math.min(100, Math.round(progress))}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[12px] text-[#c7bfb0]">
          <span>{STAGE_LABELS[stageIndex]}</span>
          <span className="text-[#8e877a]">g = 9.81 m/s²</span>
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
