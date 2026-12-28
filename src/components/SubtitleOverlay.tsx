import React, { useEffect, useState } from 'react';
import type { SubtitleCue, SubtitleSettings } from '../core/types';

interface SubtitleOverlayProps {
  cue: SubtitleCue | null;
  settings: SubtitleSettings;
  isTouch: boolean;
  bottomHintVisible: boolean;
}

const SIZE_VAR: Record<SubtitleSettings['size'], string> = {
  S: 'var(--subtitle-size-s)',
  M: 'var(--subtitle-size-m)',
  L: 'var(--subtitle-size-l)',
  XL: 'var(--subtitle-size-xl)',
};

export const SubtitleOverlay: React.FC<SubtitleOverlayProps> = ({
  cue,
  settings,
  isTouch,
  bottomHintVisible,
}) => {
  const [renderedCue, setRenderedCue] = useState<SubtitleCue | null>(cue);
  const [visible, setVisible] = useState<boolean>(Boolean(cue));
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!cue || !settings.enabled) {
      setVisible(false);
      const t = window.setTimeout(() => setRenderedCue(null), 190);
      return () => window.clearTimeout(t);
    }

    // Crossfade cleanly when cue changes
    if (renderedCue && renderedCue.id !== cue.id) {
      setVisible(false);
      const swap = window.setTimeout(() => {
        setRenderedCue(cue);
        setProgress(0);
        setVisible(true);
      }, 90);
      return () => window.clearTimeout(swap);
    }

    setRenderedCue(cue);
    setProgress(0);
    setVisible(true);
  }, [cue, settings.enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!renderedCue || !settings.karaoke || !settings.enabled) return;
    let raf = 0;
    const step = () => {
      const elapsed = performance.now() - renderedCue.startedAt;
      const pct = Math.max(0, Math.min(1, elapsed / Math.max(400, renderedCue.durationMs)));
      setProgress(pct);
      if (pct < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [renderedCue, settings.karaoke, settings.enabled]);

  if (!settings.enabled || !renderedCue) return null;

  // Automatic safe-zone shift above touch controls / bottom hint bar
  const bottomOffset = isTouch ? 'bottom-[142px]' : bottomHintVisible ? 'bottom-[68px]' : 'bottom-[9vh]';
  const backdropClass =
    settings.backdrop === 'on'
      ? 'film-subtitle-backdrop-on px-6 py-2.5'
      : settings.backdrop === 'subtle'
        ? 'film-subtitle-backdrop-subtle px-5 py-1.5'
        : 'px-2 py-0.5';

  const words = renderedCue.text.split(/\s+/).filter(Boolean);
  const activeWordCount = settings.karaoke ? Math.ceil(progress * words.length) : 0;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center transition-opacity duration-[180ms] ease-out motion-reduce:transition-none ${bottomOffset} ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      lang="cs"
      data-testid="subtitle-overlay"
      data-size={settings.size}
    >
      <div
        className={`max-w-[94vw] border border-[#eee8dc]/20 px-5 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.38)] sm:max-w-[min(920px,82vw)] sm:px-7 sm:py-4 ${backdropClass}`}
      >
        <p
          className="film-subtitle-text"
          style={{ fontSize: SIZE_VAR[settings.size] }}
        >
          {renderedCue.speaker && (
            <span className="mr-2 font-semibold text-[#ffbe4d]">
              {renderedCue.speaker}:
            </span>
          )}
          {settings.karaoke ? (
            words.map((w, i) => (
              <span
                key={`${renderedCue.id}-${i}`}
                className={
                  i < activeWordCount
                    ? 'border-b-2 border-[#dc4b38] text-[#fcf9f2]'
                    : 'text-[#f5f2ec]'
                }
              >
                {w}
                {i < words.length - 1 ? ' ' : ''}
              </span>
            ))
          ) : (
            <span>{renderedCue.text}</span>
          )}
        </p>
      </div>
    </div>
  );
};
