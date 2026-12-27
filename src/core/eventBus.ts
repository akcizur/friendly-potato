import type {
  AnimatorStateId,
  CameraViewMode,
  EnvironmentPresetId,
} from './types';

export interface AppEventMap {
  'dialogue:line': {
    speaker?: string;
    text: string;
    priority?: 'normal' | 'urgent';
    durationMs?: number;
  };
  'anim:state': {
    state: AnimatorStateId;
    clipId: string | null;
  };
  'env:change': {
    presetId: EnvironmentPresetId;
    timeOfDay: number;
  };
  'camera:change': {
    mode: CameraViewMode;
  };
  'ui:toast': {
    message: string;
    tone?: 'info' | 'success' | 'warn';
  };
  'story:take': {
    takeId: string;
    stepIndex: number;
    label: string;
  };
  'audio:ui': {
    kind: 'click' | 'confirm' | 'error' | 'swipe';
  };
}

export type AppEventName = keyof AppEventMap;
type Listener<K extends AppEventName> = (payload: AppEventMap[K]) => void;

export class EventBus {
  private listeners = new Map<AppEventName, Set<Listener<AppEventName>>>();

  public on<K extends AppEventName>(event: K, listener: Listener<K>): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    const fn = listener as unknown as Listener<AppEventName>;
    bucket.add(fn);
    return () => {
      bucket?.delete(fn);
    };
  }

  public emit<K extends AppEventName>(event: K, payload: AppEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const listener of bucket) {
      try {
        listener(payload);
      } catch {
        // Keep other subscribers isolated from listener failures
      }
    }
  }

  public clear(): void {
    this.listeners.clear();
  }
}

export const eventBus = new EventBus();
