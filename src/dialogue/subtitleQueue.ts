export type SubtitlePriority = 'normal' | 'urgent';

export interface SubtitleQueueItem {
  id: number;
  speaker?: string;
  text: string;
  priority: SubtitlePriority;
  durationMs: number;
}

export interface SubtitleTimelineEntry {
  startMs: number;
  endMs: number;
  speaker?: string;
  text: string;
}

/**
 * Computes natural film subtitle hold time (1.2s .. 6.0s) based on Czech text length.
 */
export function computeSubtitleDurationMs(text: string): number {
  const len = text.trim().length;
  return Math.max(1200, Math.min(6000, len * 62 + 1200));
}

/**
 * Priority queue helper: urgent lines preempt the current line and jump to front.
 */
export function enqueueSubtitle(
  queue: SubtitleQueueItem[],
  item: SubtitleQueueItem
): { nextActive: SubtitleQueueItem | null; rest: SubtitleQueueItem[]; preempted: boolean } {
  if (item.priority === 'urgent') {
    return {
      nextActive: item,
      rest: queue.filter((q) => q.id !== item.id),
      preempted: true,
    };
  }
  return {
    nextActive: queue.length === 0 ? item : queue[0],
    rest: queue.length === 0 ? [] : [...queue.slice(1), item],
    preempted: false,
  };
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

function pad3(n: number): string {
  return String(Math.floor(n)).padStart(3, '0');
}

function formatTimestamp(ms: number, sep: ',' | '.'): string {
  const clamped = Math.max(0, Math.floor(ms));
  const hours = Math.floor(clamped / 3600000);
  const minutes = Math.floor((clamped % 3600000) / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);
  const millis = clamped % 1000;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}${sep}${pad3(millis)}`;
}

export function exportSubtitlesAsSrt(entries: SubtitleTimelineEntry[]): string {
  return entries
    .map((entry, idx) => {
      const line = entry.speaker ? `${entry.speaker}: ${entry.text}` : entry.text;
      return `${idx + 1}\n${formatTimestamp(entry.startMs, ',')} --> ${formatTimestamp(
        entry.endMs,
        ','
      )}\n${line}`;
    })
    .join('\n\n');
}

export function exportSubtitlesAsVtt(entries: SubtitleTimelineEntry[]): string {
  const body = entries
    .map((entry) => {
      const line = entry.speaker ? `${entry.speaker}: ${entry.text}` : entry.text;
      return `${formatTimestamp(entry.startMs, '.')} --> ${formatTimestamp(
        entry.endMs,
        '.'
      )}\n${line}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
