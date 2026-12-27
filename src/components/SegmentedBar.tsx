import React from 'react';

interface SegmentedBarProps {
  value: number;
  max: number;
  segments?: number;
  tone?: 'amber' | 'white' | 'green';
  heightClass?: string;
}

export const SegmentedBar: React.FC<SegmentedBarProps> = ({
  value,
  max,
  segments = 14,
  tone = 'amber',
  heightClass = 'h-[11px]',
}) => {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.max(0, Math.min(1, value / safeMax));
  const filledCount = Math.round(clamped * segments);
  const fillClass =
    tone === 'white'
      ? 'bg-[#e8e2d5]'
      : tone === 'green'
        ? 'bg-[#78d892]'
        : 'bg-[#f2a22a]';

  return (
    <span className="inline-flex items-center gap-[2px]" aria-hidden="true">
      {Array.from({ length: segments }).map((_, i) => (
        <span
          key={i}
          className={`inline-block w-[6px] ${heightClass} transition-colors duration-150 ${
            i < filledCount ? fillClass : 'bg-[#2a2622]'
          }`}
        />
      ))}
    </span>
  );
};
