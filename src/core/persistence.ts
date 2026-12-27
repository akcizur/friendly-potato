export interface VersionedEnvelope<T> {
  version: number;
  updatedAt: string;
  data: T;
}

export interface MigrationMap<T> {
  [fromVersion: number]: (data: unknown) => unknown;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore storage access restrictions
  }
  return null;
}

/**
 * Loads a versioned JSON payload from storage, applying sequential migrations
 * when an older schema version is detected, and falling back safely on corrupt data.
 */
export function loadVersioned<T>(
  key: string,
  targetVersion: number,
  fallback: T,
  migrations?: MigrationMap<T>,
  storage: StorageLike | null = getBrowserStorage()
): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === 'object' &&
      'version' in parsed &&
      'data' in parsed &&
      typeof (parsed as VersionedEnvelope<unknown>).version === 'number'
    ) {
      let currentVersion = (parsed as VersionedEnvelope<unknown>).version;
      let currentData: unknown = (parsed as VersionedEnvelope<unknown>).data;
      let guard = 0;
      while (currentVersion < targetVersion && guard < 16) {
        const migrate = migrations?.[currentVersion];
        if (!migrate) break;
        currentData = migrate(currentData);
        currentVersion += 1;
        guard += 1;
      }
      if (
        fallback &&
        typeof fallback === 'object' &&
        !Array.isArray(fallback) &&
        currentData &&
        typeof currentData === 'object' &&
        !Array.isArray(currentData)
      ) {
        return { ...fallback, ...(currentData as Partial<T>) };
      }
      return currentData as T;
    }

    // Legacy unversioned object fallback
    if (
      fallback &&
      typeof fallback === 'object' &&
      !Array.isArray(fallback) &&
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
    ) {
      return { ...fallback, ...(parsed as Partial<T>) };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveVersioned<T>(
  key: string,
  version: number,
  data: T,
  storage: StorageLike | null = getBrowserStorage()
): boolean {
  if (!storage) return false;
  try {
    const envelope: VersionedEnvelope<T> = {
      version,
      updatedAt: new Date().toISOString(),
      data,
    };
    storage.setItem(key, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export interface AudioMixerSettings {
  master: number; // 0..1
  ambient: number; // 0..1
  sfx: number; // 0..1
  voice: number; // 0..1
  ambientMuted: boolean;
  sfxMuted: boolean;
  voiceMuted: boolean;
  voiceOverMode: 'off' | 'beep' | 'tts';
}

export const DEFAULT_AUDIO_MIXER: AudioMixerSettings = {
  master: 0.85,
  ambient: 0.65,
  sfx: 0.85,
  voice: 0.75,
  ambientMuted: false,
  sfxMuted: false,
  voiceMuted: false,
  voiceOverMode: 'beep',
};

export interface AccessibilitySettings {
  highContrast: boolean;
  reducedEffects: boolean;
  autoTourCompleted: boolean;
  optInTelemetry: boolean;
}

export const DEFAULT_A11Y_SETTINGS: AccessibilitySettings = {
  highContrast: false,
  reducedEffects: false,
  autoTourCompleted: false,
  optInTelemetry: false,
};

export const STORAGE_KEYS = {
  AUDIO_MIXER: 'maclone_audio_mixer_v1',
  A11Y: 'maclone_a11y_v1',
  STORY_TAKES: 'maclone_story_takes_v1',
} as const;
