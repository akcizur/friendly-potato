import React, { useState } from 'react';

interface OnboardingTourProps {
  open: boolean;
  onFinish: () => void;
  onPreviewSubtitle: () => void;
}

const STEPS = [
  {
    step: '1 / 3',
    title: 'Pohyb a interakce',
    body: 'Pohybujte se klávesami WASD nebo šipkami, podržte Shift pro sprint, Space pro skok a C pro podřep. U objektů na sídlišti použijte E k interakci.',
    keys: ['WASD', 'SHIFT', 'SPACE', 'E'],
  },
  {
    step: '2 / 3',
    title: 'Kamera a atmosféra',
    body: 'Klávesou V přepínáte tři režimy kamery: ISO pro přehled, 3RD pro běžné hraní a 1ST pro interiéry či kokpit. V režimu 3RD otáčíte kamerou tažením myši a přibližujete kolečkem; ISO se otáčí po 90° pomocí Z/X. Ctrl+K otevře paletu příkazů.',
    keys: ['V', 'Z / X', 'CTRL+K'],
  },
  {
    step: '3 / 3',
    title: 'Filmové titulky a zvuk',
    body: 'Dialogy se zobrazují jako filmové titulky bez pevného pozadí ve výchozí velikosti L (lze změnit na S/M/L/XL). V nastavení najdete 4kanálový audio mixer i export SRT/VTT.',
    keys: ['S / M / L / XL', 'MUTE (M)'],
  },
];

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  open,
  onFinish,
  onPreviewSubtitle,
}) => {
  const [idx, setIdx] = useState(0);
  if (!open) return null;

  const current = STEPS[idx];
  const isLast = idx === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center bg-[#090807]/58 p-5 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Rychlý průvodce"
      data-testid="onboarding-tour"
    >
      <div className="nc-window w-full max-w-[460px] p-5 font-mono ui-fade-in">
        <div className="flex items-center justify-between border-b border-[#ebe4d6]/20 pb-2.5">
          <span className="text-xs font-bold tracking-wider text-[#f2a22a]">
            Průvodce · {current.step}
          </span>
          <button
            type="button"
            onClick={() => {
              setIdx(0);
              onFinish();
            }}
            className="crt-btn px-2 py-1 text-[10.5px] text-[#a69f92]"
          >
            Přeskočit
          </button>
        </div>

        <h2 className="mt-4 text-base font-bold text-[#fcf9f2]">{current.title}</h2>
        <p className="mt-2 text-xs leading-relaxed text-[#dcd5c8]">{current.body}</p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {current.keys.map((k) => (
            <span key={k} className="keycap px-2.5 py-1 text-[10px]">
              {k}
            </span>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#ebe4d6]/16 pt-3.5">
          <div className="flex items-center gap-1.5">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 w-6 ${i === idx ? 'bg-[#f2a22a]' : 'bg-[#2a2622]'}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {isLast && (
              <button
                type="button"
                onClick={onPreviewSubtitle}
                className="keycap px-3 py-1.5 text-[10.5px]"
              >
                Test titulku
              </button>
            )}
            {idx > 0 && (
              <button
                type="button"
                onClick={() => setIdx((v) => Math.max(0, v - 1))}
                className="keycap px-3 py-1.5 text-[10.5px]"
              >
                Zpět
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  setIdx(0);
                  onFinish();
                } else {
                  setIdx((v) => v + 1);
                }
              }}
              className="keycap-red px-4 py-1.5 text-[11px]"
            >
              {isLast ? 'Rozumím' : 'Další'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
