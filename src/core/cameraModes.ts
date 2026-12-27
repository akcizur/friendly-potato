import type { CameraViewMode } from './types';

/**
 * Collapse the former specialist camera presets into the three supported views.
 * Mouse orbit/zoom remains an interaction of the 3RD camera, not a separate mode.
 */
export function normalizeCameraViewMode(value: unknown): CameraViewMode {
  switch (value) {
    case 'iso':
      return 'iso';
    case 'first':
      return 'first';
    case 'third':
    case 'orbit':
    case 'follow':
    case 'shoulder':
    case 'dolly':
    case 'freefly':
    default:
      return 'third';
  }
}
