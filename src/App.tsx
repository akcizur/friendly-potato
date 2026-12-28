import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatorView } from './components/AnimatorView';
import { CatalogView } from './components/CatalogView';
import { PackageView } from './components/PackageView';
import { ChecklistView } from './components/ChecklistView';
import { SettingsView } from './components/SettingsView';
import { SegmentedBar } from './components/SegmentedBar';
import { SubtitleOverlay } from './components/SubtitleOverlay';
import { KeybindModal } from './components/KeybindModal';
import { CommandPalette, type CommandItem } from './components/CommandPalette';
import { OnboardingTour } from './components/OnboardingTour';
import { StoryTakesView } from './components/StoryTakesView';
import { LoadingScreen } from './components/LoadingScreen';
import { InventoryDrawer } from './components/InventoryDrawer';
import { EquipmentDrawer } from './components/EquipmentDrawer';
import { CraftingDrawer } from './components/CraftingDrawer';
import { QuickSlotBar, type GameplayPanel } from './components/QuickSlotBar';
import { SandboxViewport } from './scene/SandboxViewport';
import { proceduralAudio } from './scene/audio';
import {
  applySuitPreset,
  assignQuickSlot,
  computeEquipmentStats,
  craftRecipe,
  createInitialInventoryState,
  equipItem,
  findNearestWorldObject,
  interactWithWorldObject,
  loadInventoryState,
  saveInventoryState,
  unequipSlot,
  useInventoryItem,
  type EquipmentSlotId,
  type InventoryState,
  type SuitPreset,
} from './core/inventory';
import { eventBus } from './core/eventBus';
import { normalizeCameraViewMode } from './core/cameraModes';
import { ANIMATION_CLIPS } from './core/catalog';
import { ENVIRONMENT_PRESETS, getEnvironmentPreset } from './core/environmentPresets';
import {
  DEFAULT_A11Y_SETTINGS,
  DEFAULT_AUDIO_MIXER,
  loadVersioned,
  saveVersioned,
  STORAGE_KEYS,
  type AccessibilitySettings,
  type AudioMixerSettings,
} from './core/persistence';
import { DEFAULT_STORY_TAKES, type StoryTake } from './core/storyTakes';
import { computeSubtitleDurationMs } from './dialogue/subtitleQueue';
import {
  buildHudSnapshot,
  createInitialState,
  resetState,
  triggerClipPreview,
} from './core/locomotion';
import { DEFAULT_TRANSITION_CONFIG, type MotionBlurQuality } from './core/cameraTransition';
import { downloadUnityPackageZip } from './core/unityPackage';
import {
  loadGamepadBindings,
  loadKeyBindings,
  saveGamepadBindings,
  saveKeyBindings,
  type GamepadBindings,
  type KeyBindings,
} from './core/keyBindings';
import {
  createUndoRedo,
  pushUndoState,
  redoState,
  undoState,
  type UndoRedoState,
} from './core/undoRedo';
import {
  createEmptyTouchInput,
  detectGamepadProfile,
  detectInitialInputDevice,
  GamepadPoller,
  getGamepadProfileLabel,
  getInputGlyphs,
  shouldSuppressMouseAfterTouch,
  type GamepadProfile,
  type InputDevice,
  type TouchInputState,
} from './core/inputSystem';
import {
  DEFAULT_BLEND_LAYER,
  DEFAULT_CAMERA_SETTINGS,
  DEFAULT_CONFIG,
  DEFAULT_MOUSE_LOOK,
  DEFAULT_PLAYBACK_SETTINGS,
  DEFAULT_POST_EFFECTS,
  DEFAULT_SUBTITLE_SETTINGS,
  type BlendLayerConfig,
  type CustomClipOverride,
  type EnvironmentPresetId,
  type GameMode,
  type HudSnapshot,
  type LocomotionState,
  type MouseLookSettings,
  type MovementConfig,
  type PerfMetrics,
  type PlaybackSettings,
  type PlayMode,
  type PostEffectSettings,
  type StudioCameraSettings,
  type StudioDrawer,
  type SubtitleCue,
  type SubtitleSettings,
} from './core/types';

const CONFIG_KEY = 'maclone_config_v3';
const CAMERA_SETTINGS_KEY = 'maclone_cam_settings_v1';
const CHECKLIST_KEY = 'maclone_checklist_v1';
const ENV_PRESET_KEY = 'maclone_env_preset_v1';
const TIME_OF_DAY_KEY = 'maclone_time_of_day_v1';
const POST_EFFECTS_KEY = 'maclone_post_effects_v1';
const SUBTITLE_SETTINGS_KEY = 'maclone_subtitles_v1';
const MOUSE_LOOK_KEY = 'maclone_mouse_look_v1';
const CLIP_OVERRIDES_KEY = 'maclone_clip_overrides_v1';

interface StudioSnapshot {
  envPresetId: EnvironmentPresetId;
  timeOfDay: number;
  playback: PlaybackSettings;
  blendLayer: BlendLayerConfig;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

function loadEnvPreset(): EnvironmentPresetId {
  try {
    const raw = localStorage.getItem(ENV_PRESET_KEY);
    if (
      raw === 'golden_hour' ||
      raw === 'overcast' ||
      raw === 'neon_night' ||
      raw === 'studio_softbox' ||
      raw === 'midday_desert' ||
      raw === 'dusk_blue_hour' ||
      raw === 'dust_storm'
    ) {
      return raw;
    }
    return 'golden_hour';
  } catch {
    return 'golden_hour';
  }
}

function loadTimeOfDay(): number {
  try {
    const raw = localStorage.getItem(TIME_OF_DAY_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n >= 0 && n <= 24 ? n : 17.4;
  } catch {
    return 17.4;
  }
}

function loadClipOverrides(): CustomClipOverride[] {
  try {
    const raw = localStorage.getItem(CLIP_OVERRIDES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as CustomClipOverride[]) : [];
  } catch {
    return [];
  }
}

function loadConfig(): MovementConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function loadCameraSettings(): StudioCameraSettings {
  try {
    const raw = localStorage.getItem(CAMERA_SETTINGS_KEY);
    if (!raw) return DEFAULT_CAMERA_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<StudioCameraSettings>;
    return {
      isoProjection: parsed.isoProjection === 'fake' ? 'fake' : 'true',
      showGizmos: typeof parsed.showGizmos === 'boolean' ? parsed.showGizmos : DEFAULT_CAMERA_SETTINGS.showGizmos,
      timeScale:
        typeof parsed.timeScale === 'number' && [0.25, 0.5, 1.0].includes(parsed.timeScale)
          ? parsed.timeScale
          : DEFAULT_CAMERA_SETTINGS.timeScale,
      transition: {
        ...DEFAULT_TRANSITION_CONFIG,
        ...(parsed.transition ?? {}),
      },
    };
  } catch {
    return DEFAULT_CAMERA_SETTINGS;
  }
}

function loadChecklist(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CHECKLIST_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getInitialGameMode(): GameMode {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'playing';
  }
  return 'title';
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

const MENU_DRAWER_TABS: Array<{
  id: Exclude<StudioDrawer, 'none'>;
  label: string;
  dosName: string;
  tag: string;
  keyHint: string;
}> = [
  { id: 'settings', label: 'Nastavení', dosName: 'nastavení.cfg', tag: '--CFG-->', keyHint: '1' },
  { id: 'animator', label: 'Animator', dosName: 'animator.sys', tag: '--RIG-->', keyHint: '2' },
  { id: 'catalog', label: 'Animace', dosName: 'animace.lib', tag: '>ADRESÁŘ<', keyHint: '3' },
  { id: 'story', label: 'Scénář', dosName: 'scénář.seq', tag: '--TAKE-->', keyHint: '4' },
  { id: 'package', label: 'Balíček', dosName: 'balíček.zip', tag: '--PACK-->', keyHint: '5' },
  { id: 'checklist', label: 'Checklist', dosName: 'checklist.txt', tag: '--LIST-->', keyHint: '6' },
];

const CZ_DAYS = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];

function useLiveClock(): { time: string; date: string } {
  const format = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const yyyy = now.getFullYear();
    const mo = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return {
      time: `${hh}:${mm}`,
      date: `${CZ_DAYS[now.getDay()]} ${yyyy}.${mo}.${dd}`,
    };
  };
  const [clock, setClock] = useState(format);
  useEffect(() => {
    const id = window.setInterval(() => setClock(format()), 30000);
    return () => window.clearInterval(id);
  }, []);
  return clock;
}

export default function App() {
  const [gameMode, setGameMode] = useState<GameMode>(getInitialGameMode);
  const [playMode, setPlayMode] = useState<PlayMode>('game');
  const [menuDrawer, setMenuDrawer] = useState<StudioDrawer>('none');
  const [gameplayPanel, setGameplayPanel] = useState<GameplayPanel>('none');
  const [inventory, setInventory] = useState<InventoryState>(loadInventoryState);
  const inventoryRef = useRef<InventoryState>(inventory);
  const [vehicleActive, setVehicleActive] = useState(false);
  const [config, setConfig] = useState<MovementConfig>(loadConfig);
  const [cameraSettings, setCameraSettings] = useState<StudioCameraSettings>(loadCameraSettings);
  const [blurTier, setBlurTier] = useState<MotionBlurQuality>('Full');
  const [checklist, setChecklist] = useState<Record<string, boolean>>(loadChecklist);
  const [downloading, setDownloading] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [showLoading, setShowLoading] = useState(true);
  const lastPauseEdgeAtRef = useRef(0);
  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);
  const finishLoading = useCallback(() => {
    setShowLoading(false);
  }, []);
  useEffect(() => {
    if (sceneReady) return;
    // Safety fallback so loading screen can never hang even under constrained WebGL environments
    const fallback = window.setTimeout(() => setSceneReady(true), 1800);
    return () => window.clearTimeout(fallback);
  }, [sceneReady]);
  const [muted, setMuted] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const [menuIndex, setMenuIndex] = useState(0);
  const [inputDevice, setInputDevice] = useState<InputDevice>(detectInitialInputDevice);
  const [gamepadProfile, setGamepadProfile] = useState<GamepadProfile>('generic');
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [deviceToast, setDeviceToast] = useState<string | null>(null);

  // Pillar 1–6 studio state
  const [envPresetId, setEnvPresetId] = useState<EnvironmentPresetId>(loadEnvPreset);
  const [timeOfDay, setTimeOfDay] = useState<number>(loadTimeOfDay);
  const [postEffects, setPostEffects] = useState<PostEffectSettings>(() =>
    loadJson(POST_EFFECTS_KEY, DEFAULT_POST_EFFECTS)
  );
  const [subtitleSettings, setSubtitleSettings] = useState<SubtitleSettings>(() =>
    loadJson(SUBTITLE_SETTINGS_KEY, DEFAULT_SUBTITLE_SETTINGS)
  );
  const [subtitleCue, setSubtitleCue] = useState<SubtitleCue | null>(null);
  const [mouseLook, setMouseLook] = useState<MouseLookSettings>(() =>
    loadJson(MOUSE_LOOK_KEY, DEFAULT_MOUSE_LOOK)
  );
  const [keyBindings, setKeyBindings] = useState<KeyBindings>(loadKeyBindings);
  const [gamepadBindings, setGamepadBindings] = useState<GamepadBindings>(loadGamepadBindings);
  const [keybindModalOpen, setKeybindModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [audioMixer, setAudioMixer] = useState<AudioMixerSettings>(() =>
    loadVersioned(STORAGE_KEYS.AUDIO_MIXER, 1, DEFAULT_AUDIO_MIXER)
  );
  const [a11y, setA11y] = useState<AccessibilitySettings>(() =>
    loadVersioned(STORAGE_KEYS.A11Y, 1, DEFAULT_A11Y_SETTINGS)
  );
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [storyTakes, setStoryTakes] = useState<StoryTake[]>(() => {
    const saved = loadVersioned(STORAGE_KEYS.STORY_TAKES, 1, DEFAULT_STORY_TAKES);
    if (!Array.isArray(saved)) return DEFAULT_STORY_TAKES;
    return saved.map((take) => ({
      ...take,
      steps: Array.isArray(take.steps)
        ? take.steps.map((step) => ({
            ...step,
            cameraMode: normalizeCameraViewMode(step.cameraMode),
          }))
        : [],
    }));
  });
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);
  const takeTimersRef = useRef<number[]>([]);
  const [customClipOverrides, setCustomClipOverrides] = useState<CustomClipOverride[]>(loadClipOverrides);
  const [clipMirror, setClipMirror] = useState(false);
  const [playback, setPlayback] = useState<PlaybackSettings>(DEFAULT_PLAYBACK_SETTINGS);
  const [blendLayer, setBlendLayer] = useState<BlendLayerConfig>(DEFAULT_BLEND_LAYER);
  const [perfMetrics, setPerfMetrics] = useState<PerfMetrics>({
    fps: 60,
    frameMs: 16.6,
    drawCalls: 0,
    triangles: 0,
    memoryMb: null,
  });
  const [history, setHistory] = useState<UndoRedoState<StudioSnapshot>>(() =>
    createUndoRedo<StudioSnapshot>({
      envPresetId: loadEnvPreset(),
      timeOfDay: loadTimeOfDay(),
      playback: DEFAULT_PLAYBACK_SETTINGS,
      blendLayer: DEFAULT_BLEND_LAYER,
    })
  );

  const simRef = useRef<LocomotionState>(createInitialState());
  const configRef = useRef<MovementConfig>(config);
  const cameraSettingsRef = useRef<StudioCameraSettings>(cameraSettings);
  const gamepadPollerRef = useRef<GamepadPoller>(new GamepadPoller());
  const touchInputRef = useRef<TouchInputState>(createEmptyTouchInput());
  const inputDeviceRef = useRef<InputDevice>(inputDevice);
  const lastTouchMsRef = useRef<number>(0);
  const lastMousePosRef = useRef<{ x: number; y: number } | null>(null);
  const deviceToastTimerRef = useRef<number | null>(null);
  const subtitleTimerRef = useRef<number | null>(null);
  const subtitleIdRef = useRef<number>(1);
  const exportGlbTriggerRef = useRef<(() => Promise<void>) | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => buildHudSnapshot(simRef.current));

  const showDeviceToast = useCallback((msg: string) => {
    setDeviceToast(msg);
    if (deviceToastTimerRef.current) window.clearTimeout(deviceToastTimerRef.current);
    deviceToastTimerRef.current = window.setTimeout(() => setDeviceToast(null), 2200);
  }, []);

  const showSubtitleCue = useCallback(
    (payload: { speaker?: string; text: string; priority?: 'normal' | 'urgent'; durationMs?: number }) => {
      const durationMs = payload.durationMs ?? computeSubtitleDurationMs(payload.text);
      const cue: SubtitleCue = {
        id: subtitleIdRef.current++,
        speaker: payload.speaker,
        text: payload.text,
        startedAt: performance.now(),
        durationMs,
      };
      setSubtitleCue(cue);
      proceduralAudio.playVoiceCue(payload.text);
      if (subtitleTimerRef.current) window.clearTimeout(subtitleTimerRef.current);
      subtitleTimerRef.current = window.setTimeout(() => {
        setSubtitleCue((curr) => (curr?.id === cue.id ? null : curr));
      }, durationMs);
    },
    []
  );

  const switchInputDevice = useCallback(
    (next: InputDevice, gpProfile?: GamepadProfile, gpId?: string | null) => {
      if (gpProfile) {
        setGamepadProfile((prev) => (prev === gpProfile ? prev : gpProfile));
      }
      if (gpId !== undefined) {
        setGamepadName(gpId);
      }
      if (inputDeviceRef.current !== next) {
        inputDeviceRef.current = next;
        setInputDevice(next);
        const label =
          next === 'gamepad'
            ? `Gamepad (${getGamepadProfileLabel(gpProfile ?? 'generic')})`
            : next === 'touch'
              ? 'Dotykové ovládání'
              : 'Klávesnice a myš';
        showDeviceToast(`Vstup: ${label}`);
      }
    },
    [showDeviceToast]
  );

  const handleGamepadActivity = useCallback(
    (profile: GamepadProfile, name: string | null) => {
      setGamepadConnected(true);
      switchInputDevice('gamepad', profile, name);
    },
    [switchInputDevice]
  );

  // Mirror state machine & active input device to document.body.dataset
  useEffect(() => {
    document.body.dataset.state = gameMode === 'victory' ? 'gameover' : gameMode;
    document.body.dataset.playMode = playMode;
  }, [gameMode, playMode]);

  useEffect(() => {
    inputDeviceRef.current = inputDevice;
    document.body.dataset.inputDevice = inputDevice;
    document.body.dataset.gamepadProfile = gamepadProfile;
  }, [inputDevice, gamepadProfile]);

  useEffect(() => {
    proceduralAudio.setMixer(audioMixer);
    saveVersioned(STORAGE_KEYS.AUDIO_MIXER, 1, audioMixer);
  }, [audioMixer]);

  useEffect(() => {
    document.documentElement.dataset.highContrast = a11y.highContrast ? 'true' : 'false';
    document.documentElement.dataset.reducedEffects = a11y.reducedEffects ? 'true' : 'false';
    saveVersioned(STORAGE_KEYS.A11Y, 1, a11y);
  }, [a11y]);

  useEffect(() => {
    saveVersioned(STORAGE_KEYS.STORY_TAKES, 1, storyTakes);
  }, [storyTakes]);

  useEffect(() => {
    inventoryRef.current = inventory;
    saveInventoryState(inventory);
  }, [inventory]);

  useEffect(() => {
    if (gameMode !== 'playing' || playMode !== 'game') return;
    const id = window.setInterval(() => {
      const moving = Math.hypot(simRef.current.vx, simRef.current.vz) > 0.6;
      setInventory((prev) => {
        const vitals = prev.vitals;
        const nextVitals = {
          ...vitals,
          hunger: Math.min(100, vitals.hunger + 0.35),
          thirst: Math.min(100, vitals.thirst + 0.5),
          energy: Math.max(0, Math.min(100, vitals.energy + (moving ? -0.5 : 0.25))),
          boredom: Math.max(0, Math.min(100, vitals.boredom + (moving ? -0.7 : 0.4))),
        };
        const next = { ...prev, vitals: nextVitals };
        inventoryRef.current = next;
        return next;
      });
    }, 10_000);
    return () => window.clearInterval(id);
  }, [gameMode, playMode]);

  const equipStats = useMemo(() => computeEquipmentStats(inventory), [inventory]);

  useEffect(() => {
    const offDialogue = eventBus.on('dialogue:line', (payload) => {
      showSubtitleCue(payload);
    });
    const offToast = eventBus.on('ui:toast', ({ message }) => {
      showDeviceToast(message);
    });
    const offAudio = eventBus.on('audio:ui', ({ kind }) => {
      proceduralAudio.playUiSound(kind);
    });
    return () => {
      offDialogue();
      offToast();
      offAudio();
    };
  }, [showSubtitleCue, showDeviceToast]);

  useEffect(() => {
    return () => {
      if (deviceToastTimerRef.current) window.clearTimeout(deviceToastTimerRef.current);
      if (subtitleTimerRef.current) window.clearTimeout(subtitleTimerRef.current);
      for (const id of takeTimersRef.current) window.clearTimeout(id);
    };
  }, []);

  useEffect(() => {
    configRef.current = config;
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    cameraSettingsRef.current = cameraSettings;
    try {
      localStorage.setItem(CAMERA_SETTINGS_KEY, JSON.stringify(cameraSettings));
    } catch {
      // ignore storage quota errors
    }
  }, [cameraSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklist));
    } catch {
      // ignore storage quota errors
    }
  }, [checklist]);

  useEffect(() => {
    try {
      localStorage.setItem(ENV_PRESET_KEY, envPresetId);
    } catch {
      // ignore
    }
  }, [envPresetId]);

  useEffect(() => {
    try {
      localStorage.setItem(TIME_OF_DAY_KEY, String(timeOfDay));
    } catch {
      // ignore
    }
  }, [timeOfDay]);

  useEffect(() => {
    try {
      localStorage.setItem(POST_EFFECTS_KEY, JSON.stringify(postEffects));
    } catch {
      // ignore
    }
  }, [postEffects]);

  useEffect(() => {
    try {
      localStorage.setItem(SUBTITLE_SETTINGS_KEY, JSON.stringify(subtitleSettings));
    } catch {
      // ignore
    }
  }, [subtitleSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(MOUSE_LOOK_KEY, JSON.stringify(mouseLook));
    } catch {
      // ignore
    }
  }, [mouseLook]);

  useEffect(() => {
    try {
      localStorage.setItem(CLIP_OVERRIDES_KEY, JSON.stringify(customClipOverrides));
    } catch {
      // ignore
    }
  }, [customClipOverrides]);

  const applyStudioSnapshot = useCallback((snap: StudioSnapshot) => {
    setEnvPresetId(snap.envPresetId);
    setTimeOfDay(snap.timeOfDay);
    setPlayback(snap.playback);
    setBlendLayer(snap.blendLayer);
  }, []);

  const commitHistory = useCallback((next: StudioSnapshot) => {
    setHistory((h) => pushUndoState(h, next));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const next = undoState(h);
      applyStudioSnapshot(next.present);
      showDeviceToast('Vráceno zpět (Undo)');
      return next;
    });
  }, [applyStudioSnapshot, showDeviceToast]);

  const handleRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = redoState(h);
      applyStudioSnapshot(next.present);
      showDeviceToast('Zopakováno (Redo)');
      return next;
    });
  }, [applyStudioSnapshot, showDeviceToast]);

  const handleChangeEnvPreset = useCallback(
    (id: EnvironmentPresetId) => {
      const preset = getEnvironmentPreset(id);
      setEnvPresetId(id);
      setTimeOfDay(preset.defaultTimeOfDay);
      commitHistory({
        envPresetId: id,
        timeOfDay: preset.defaultTimeOfDay,
        playback,
        blendLayer,
      });
      showDeviceToast(`Prostředí: ${preset.label}`);
    },
    [blendLayer, commitHistory, playback, showDeviceToast]
  );

  const handleChangeTimeOfDay = useCallback(
    (hours: number) => {
      setTimeOfDay(hours);
      commitHistory({ envPresetId, timeOfDay: hours, playback, blendLayer });
    },
    [blendLayer, commitHistory, envPresetId, playback]
  );

  const handleUpdatePlayback = useCallback(
    (patch: Partial<PlaybackSettings>) => {
      setPlayback((prev) => {
        const next = { ...prev, ...patch };
        commitHistory({ envPresetId, timeOfDay, playback: next, blendLayer });
        return next;
      });
    },
    [blendLayer, commitHistory, envPresetId, timeOfDay]
  );

  const handleUpdateBlendLayer = useCallback(
    (patch: Partial<BlendLayerConfig>) => {
      setBlendLayer((prev) => {
        const next = { ...prev, ...patch };
        commitHistory({ envPresetId, timeOfDay, playback, blendLayer: next });
        return next;
      });
    },
    [commitHistory, envPresetId, playback, timeOfDay]
  );

  const handleUpdatePostEffects = useCallback((patch: Partial<PostEffectSettings>) => {
    setPostEffects((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateSubtitleSettings = useCallback((patch: Partial<SubtitleSettings>) => {
    setSubtitleSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handlePreviewSubtitle = useCallback(() => {
    showSubtitleCue({
      speaker: 'Průvodce',
      text: 'Vítejte na českém sídlišti. Prozkoumejte stanoviště nebo přepněte světelné presety.',
    });
  }, [showSubtitleCue]);

  const handleUpdateMouseLook = useCallback((patch: Partial<MouseLookSettings>) => {
    setMouseLook((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangeKeys = useCallback((next: KeyBindings) => {
    setKeyBindings(next);
    saveKeyBindings(next);
  }, []);

  const handleChangeGamepad = useCallback((next: GamepadBindings) => {
    setGamepadBindings(next);
    saveGamepadBindings(next);
  }, []);

  const handleUpdateAudioMixer = useCallback((patch: Partial<AudioMixerSettings>) => {
    proceduralAudio.unlock();
    setAudioMixer((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateA11y = useCallback((patch: Partial<AccessibilitySettings>) => {
    setA11y((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleStopTake = useCallback(() => {
    for (const id of takeTimersRef.current) window.clearTimeout(id);
    takeTimersRef.current = [];
    setActiveTakeId(null);
    showDeviceToast('Přehrávání take zastaveno');
  }, [showDeviceToast]);

  const handlePlayTake = useCallback(
    (take: StoryTake) => {
      proceduralAudio.unlock();
      for (const id of takeTimersRef.current) window.clearTimeout(id);
      takeTimersRef.current = [];
      setActiveTakeId(take.id);
      setPlayMode('game');
      setMenuDrawer('none');
      setGameMode('playing');

      let delayMs = 0;
      take.steps.forEach((step, idx) => {
        const timerId = window.setTimeout(() => {
          if (step.envPresetId) {
            const p = getEnvironmentPreset(step.envPresetId);
            setEnvPresetId(step.envPresetId);
            setTimeOfDay(p.defaultTimeOfDay);
          }
          eventBus.emit('camera:change', { mode: normalizeCameraViewMode(step.cameraMode) });
          triggerClipPreview(simRef.current, step.clipId, configRef.current);
          setHud(buildHudSnapshot(simRef.current));
          if (step.dialogue.trim()) {
            showSubtitleCue({
              speaker: step.speaker,
              text: step.dialogue,
              priority: 'urgent',
              durationMs: Math.max(1200, step.durationSec * 1000 - 150),
            });
          }
          eventBus.emit('story:take', { takeId: take.id, stepIndex: idx, label: step.label });
        }, delayMs);
        takeTimersRef.current.push(timerId);
        delayMs += Math.max(1200, step.durationSec * 1000);
      });

      const endId = window.setTimeout(() => {
        setActiveTakeId(null);
        showDeviceToast(`Take „${take.name}“ dokončen`);
      }, delayMs + 200);
      takeTimersRef.current.push(endId);
    },
    [showDeviceToast, showSubtitleCue]
  );

  const handleExportGlb = useCallback(async () => {
    if (!exportGlbTriggerRef.current) {
      showDeviceToast('3D scéna není připravena pro export GLB');
      return;
    }
    try {
      await exportGlbTriggerRef.current();
      showDeviceToast('Exportován model .GLB');
    } catch {
      showDeviceToast('Export GLB selhal');
    }
  }, [showDeviceToast]);

  const handleStartMode = useCallback(
    (mode: PlayMode) => {
      proceduralAudio.unlock();
      if (gameMode === 'victory') {
        resetState(simRef.current);
        setResetToken((n) => n + 1);
        setHud(buildHudSnapshot(simRef.current));
      }
      setPlayMode(mode);
      setMenuDrawer('none');
      setGameplayPanel('none');
      setGameMode('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [gameMode]
  );

  const handleReturnToMenu = useCallback(() => {
    setMenuDrawer('none');
    setGameplayPanel('none');
    setGameMode('title');
  }, []);

  const handleRestart = useCallback(() => {
    proceduralAudio.unlock();
    resetState(simRef.current);
    setResetToken((n) => n + 1);
    setMenuDrawer('none');
    setGameplayPanel('none');
    setGameMode('playing');
    setHud(buildHudSnapshot(simRef.current));
  }, []);

  const handleTogglePause = useCallback(() => {
    const now = performance.now();
    if (now - lastPauseEdgeAtRef.current < 220) return;
    lastPauseEdgeAtRef.current = now;
    setMenuDrawer('none');
    setGameplayPanel('none');
    setGameMode((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
  }, []);

  const handleToggleGameplayPanel = useCallback((panel: Exclude<GameplayPanel, 'none'>) => {
    proceduralAudio.unlock();
    proceduralAudio.playUiSound('click');
    setGameplayPanel((prev) => (prev === panel ? 'none' : panel));
  }, []);

  const handleUseItem = useCallback(
    (itemId: string) => {
      proceduralAudio.unlock();
      const res = useInventoryItem(inventoryRef.current, itemId);
      inventoryRef.current = res.next;
      setInventory(res.next);
      proceduralAudio.playUiSound(res.ok ? 'confirm' : res.tone === 'error' ? 'error' : 'click');
      showDeviceToast(res.message);
      if (res.subtitle) showSubtitleCue({ text: res.subtitle });
    },
    [showDeviceToast, showSubtitleCue]
  );

  const handleEquipItem = useCallback(
    (itemId: string) => {
      proceduralAudio.unlock();
      const res = equipItem(inventoryRef.current, itemId);
      inventoryRef.current = res.next;
      setInventory(res.next);
      proceduralAudio.playUiSound(res.ok ? 'confirm' : 'error');
      showDeviceToast(res.message);
    },
    [showDeviceToast]
  );

  const handleUnequipSlot = useCallback(
    (slot: EquipmentSlotId) => {
      proceduralAudio.unlock();
      const res = unequipSlot(inventoryRef.current, slot);
      inventoryRef.current = res.next;
      setInventory(res.next);
      if (res.ok) proceduralAudio.playUiSound('swipe');
      showDeviceToast(res.message);
    },
    [showDeviceToast]
  );

  const handleApplySuit = useCallback(
    (preset: SuitPreset) => {
      proceduralAudio.unlock();
      const res = applySuitPreset(inventoryRef.current, preset);
      inventoryRef.current = res.next;
      setInventory(res.next);
      proceduralAudio.playUiSound('confirm');
      showDeviceToast(res.message);
    },
    [showDeviceToast]
  );

  const handleSaveCustomSuit = useCallback(
    (name: string) => {
      const currentSlots = Object.values(inventoryRef.current.equipment).filter(
        (id): id is string => Boolean(id)
      );
      if (currentSlots.length === 0) return;
      const preset: SuitPreset = {
        id: `custom_${Date.now()}`,
        name,
        slots: currentSlots,
        custom: true,
      };
      const next: InventoryState = {
        ...inventoryRef.current,
        customSuits: [...inventoryRef.current.customSuits, preset],
      };
      inventoryRef.current = next;
      setInventory(next);
      proceduralAudio.playUiSound('confirm');
      showDeviceToast(`Uložena sada: ${name}`);
    },
    [showDeviceToast]
  );

  const handleDeleteCustomSuit = useCallback(
    (presetId: string) => {
      const next: InventoryState = {
        ...inventoryRef.current,
        customSuits: inventoryRef.current.customSuits.filter((s) => s.id !== presetId),
      };
      inventoryRef.current = next;
      setInventory(next);
      proceduralAudio.playUiSound('swipe');
      showDeviceToast('Sada odstraněna');
    },
    [showDeviceToast]
  );

  const handleCraftRecipe = useCallback(
    (recipeId: string) => {
      proceduralAudio.unlock();
      const res = craftRecipe(inventoryRef.current, recipeId);
      inventoryRef.current = res.next;
      setInventory(res.next);
      proceduralAudio.playUiSound(res.ok ? 'confirm' : 'error');
      showDeviceToast(res.message);
      if (res.subtitle) showSubtitleCue({ text: res.subtitle });
    },
    [showDeviceToast, showSubtitleCue]
  );

  const handleAssignQuickSlot = useCallback(
    (slotIdx: number, itemId: string | null) => {
      const next = assignQuickSlot(inventoryRef.current, slotIdx, itemId);
      inventoryRef.current = next;
      setInventory(next);
      proceduralAudio.playUiSound('click');
      if (itemId) {
        showDeviceToast(`Rychlý slot ${slotIdx + 1} nastaven`);
      }
    },
    [showDeviceToast]
  );

  const handleUseQuickSlot = useCallback(
    (slotIdx: number) => {
      const itemId = inventoryRef.current.quickSlots[slotIdx];
      if (!itemId) return;
      handleUseItem(itemId);
    },
    [handleUseItem]
  );

  const handleInteractWorldObject = useCallback(
    (objectId: string): { burstColor?: number } | void => {
      proceduralAudio.unlock();
      const res = interactWithWorldObject(inventoryRef.current, objectId);
      inventoryRef.current = res.next;
      setInventory(res.next);
      proceduralAudio.playUiSound(res.ok ? 'confirm' : 'error');
      showDeviceToast(res.message);
      if (res.subtitle) showSubtitleCue({ text: res.subtitle });
      if (res.openCrafting) {
        setGameplayPanel('crafting');
      }
      return res.burstColor !== undefined ? { burstColor: res.burstColor } : undefined;
    },
    [showDeviceToast, showSubtitleCue]
  );

  const handleTriggerNearestInteract = useCallback(() => {
    const nearest = findNearestWorldObject(simRef.current.x, simRef.current.z, 0.35);
    if (nearest) {
      handleInteractWorldObject(nearest.id);
    } else {
      showDeviceToast('V okolí není žádný interaktivní objekt');
    }
  }, [handleInteractWorldObject, showDeviceToast]);

  const handleResetInventory = useCallback(() => {
    const fresh = createInitialInventoryState();
    inventoryRef.current = fresh;
    setInventory(fresh);
    proceduralAudio.playUiSound('swipe');
    showDeviceToast('Inventář a svět resetovány');
  }, [showDeviceToast]);

  const handleToggleMute = useCallback(() => {
    proceduralAudio.unlock();
    setMuted(proceduralAudio.toggleMute());
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<MovementConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateCameraSettings = useCallback((patch: Partial<StudioCameraSettings>) => {
    setCameraSettings((prev) => ({
      ...prev,
      ...patch,
      transition: patch.transition ? { ...prev.transition, ...patch.transition } : prev.transition,
    }));
  }, []);

  const handleDownloadZip = useCallback(async () => {
    setDownloading(true);
    try {
      await downloadUnityPackageZip(configRef.current);
    } finally {
      setDownloading(false);
    }
  }, []);

  const handlePlayIn3D = useCallback((clipId: string, mirror?: boolean, speed?: number) => {
    proceduralAudio.unlock();
    if (typeof mirror === 'boolean') setClipMirror(mirror);
    if (typeof speed === 'number') {
      setPlayback((prev) => ({ ...prev, speed, playing: true }));
    }
    triggerClipPreview(simRef.current, clipId, configRef.current);
    setHud(buildHudSnapshot(simRef.current));
    setPlayMode('game');
    setMenuDrawer('none');
    setGameMode('playing');
  }, []);

  const handleTriggerClip = useCallback((clipId: string) => {
    proceduralAudio.unlock();
    triggerClipPreview(simRef.current, clipId, configRef.current);
    setHud(buildHudSnapshot(simRef.current));
  }, []);

  const handleToggleChecklist = useCallback((id: string) => {
    setChecklist((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleResetChecklist = useCallback(() => {
    setChecklist({});
  }, []);

  const handleOpenMenuDrawer = useCallback((drawer: Exclude<StudioDrawer, 'none'>) => {
    proceduralAudio.unlock();
    setMenuDrawer((prev) => (prev === drawer ? 'none' : drawer));
  }, []);

  const handleAllStationsCompleted = useCallback(() => {
    setMenuDrawer('none');
    setGameMode('victory');
    setHud(buildHudSnapshot(simRef.current));
  }, []);

  const executeMenuIndex = useCallback(
    (idx: number) => {
      switch (idx) {
        case 0:
          handleStartMode('game');
          break;
        case 1:
          handleStartMode('build');
          break;
        case 2:
          handleOpenMenuDrawer('settings');
          break;
        case 3:
          handleOpenMenuDrawer('animator');
          break;
        case 4:
          handleOpenMenuDrawer('catalog');
          break;
        case 5:
          handleOpenMenuDrawer('story');
          break;
        case 6:
          handleOpenMenuDrawer('package');
          break;
        case 7:
          handleOpenMenuDrawer('checklist');
          break;
        case 8:
          void handleDownloadZip();
          break;
      }
    },
    [handleStartMode, handleOpenMenuDrawer, handleDownloadZip]
  );

  // Global keyboard shortcuts (editing drawers strictly scoped to Main Menu!)
  useEffect(() => {
    const MENU_ITEM_COUNT = 9;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }

      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        if (e.key === 'Escape' && gameMode === 'title') {
          setMenuDrawer('none');
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
          return;
        }
        if (lower === 'y' || (lower === 'z' && e.shiftKey)) {
          e.preventDefault();
          handleRedo();
          return;
        }
      }

      if (commandPaletteOpen) {
        if (e.key === 'Escape') setCommandPaletteOpen(false);
        return;
      }

      if (keybindModalOpen) {
        if (e.key === 'Escape') {
          setKeybindModalOpen(false);
        }
        return;
      }

      if (gameMode === 'title') {
        if (e.key === 'Escape' && menuDrawer !== 'none') {
          e.preventDefault();
          setMenuDrawer('none');
          return;
        }
        if (menuDrawer === 'none') {
          if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
            e.preventDefault();
            setMenuIndex((prev) => (prev + 1) % MENU_ITEM_COUNT);
            return;
          }
          if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
            e.preventDefault();
            setMenuIndex((prev) => (prev - 1 + MENU_ITEM_COUNT) % MENU_ITEM_COUNT);
            return;
          }
          if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            executeMenuIndex(menuIndex);
            return;
          }
        }
        if (e.key === '1') handleOpenMenuDrawer('settings');
        if (e.key === '2') handleOpenMenuDrawer('animator');
        if (e.key === '3') handleOpenMenuDrawer('catalog');
        if (e.key === '4') handleOpenMenuDrawer('story');
        if (e.key === '5') handleOpenMenuDrawer('package');
        if (e.key === '6') handleOpenMenuDrawer('checklist');
        if (e.key === 'm' || e.key === 'M') handleToggleMute();
        return;
      }

      if (e.key === 'Escape') {
        if (gameMode === 'playing' && gameplayPanel !== 'none') {
          e.preventDefault();
          setGameplayPanel('none');
          return;
        }
        if (gameMode === 'playing' || gameMode === 'paused') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        if (gameMode === 'playing' || gameMode === 'paused') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (gameMode === 'playing' && playMode === 'game' && menuDrawer === 'none') {
        if (e.code === 'KeyI') {
          e.preventDefault();
          handleToggleGameplayPanel('inventory');
          return;
        }
        if (e.code === 'Tab') {
          e.preventDefault();
          handleToggleGameplayPanel('equipment');
          return;
        }
        if (e.code === 'KeyC') {
          e.preventDefault();
          handleToggleGameplayPanel('crafting');
          return;
        }
        if (e.code.startsWith('Digit') && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const digit = Number(e.code.slice(5));
          if (digit >= 1 && digit <= 9) {
            e.preventDefault();
            handleUseQuickSlot(digit - 1);
            return;
          }
        }
      }

      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
        return;
      }

      if (
        gameMode === 'playing' &&
        playMode === 'game' &&
        gameplayPanel === 'none' &&
        !vehicleActive &&
        (e.key === 'r' || e.key === 'R')
      ) {
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameMode,
    playMode,
    menuDrawer,
    gameplayPanel,
    vehicleActive,
    menuIndex,
    keybindModalOpen,
    commandPaletteOpen,
    executeMenuIndex,
    handleOpenMenuDrawer,
    handleToggleGameplayPanel,
    handleUseQuickSlot,
    handleTogglePause,
    handleToggleMute,
    handleRestart,
    handleUndo,
    handleRedo,
  ]);

  // Global automatic input device detection (Keyboard/Mouse vs Touch vs Gamepad connect/disconnect)
  useEffect(() => {
    const onKeyDetect = () => {
      switchInputDevice('kbm');
    };
    const onPointerDownDetect = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        lastTouchMsRef.current = performance.now();
        switchInputDevice('touch');
      } else if (e.pointerType === 'mouse' && !shouldSuppressMouseAfterTouch(performance.now(), lastTouchMsRef.current)) {
        switchInputDevice('kbm');
      }
    };
    const onPointerMoveDetect = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        lastTouchMsRef.current = performance.now();
        switchInputDevice('touch');
      } else if (e.pointerType === 'mouse' && !shouldSuppressMouseAfterTouch(performance.now(), lastTouchMsRef.current)) {
        const last = lastMousePosRef.current;
        if (!last) {
          lastMousePosRef.current = { x: e.clientX, y: e.clientY };
          return;
        }
        if (Math.hypot(e.clientX - last.x, e.clientY - last.y) >= 8) {
          lastMousePosRef.current = { x: e.clientX, y: e.clientY };
          switchInputDevice('kbm');
        }
      }
    };
    const onTouchStartDetect = () => {
      lastTouchMsRef.current = performance.now();
      switchInputDevice('touch');
    };
    const onWheelDetect = () => {
      if (!shouldSuppressMouseAfterTouch(performance.now(), lastTouchMsRef.current)) {
        switchInputDevice('kbm');
      }
    };
    const onGpConnect = (e: GamepadEvent) => {
      const prof = detectGamepadProfile(e.gamepad.id);
      setGamepadConnected(true);
      setGamepadProfile(prof);
      setGamepadName(e.gamepad.id);
      showDeviceToast(`Gamepad připojen (${getGamepadProfileLabel(prof)})`);
    };
    const onGpDisconnect = () => {
      setGamepadConnected(false);
      setGamepadName(null);
      if (inputDeviceRef.current === 'gamepad') {
        switchInputDevice(detectInitialInputDevice());
      } else {
        showDeviceToast('Gamepad odpojen');
      }
    };

    window.addEventListener('keydown', onKeyDetect, { passive: true });
    window.addEventListener('pointerdown', onPointerDownDetect, { passive: true });
    window.addEventListener('pointermove', onPointerMoveDetect, { passive: true });
    window.addEventListener('touchstart', onTouchStartDetect, { passive: true });
    window.addEventListener('wheel', onWheelDetect, { passive: true });
    window.addEventListener('gamepadconnected', onGpConnect);
    window.addEventListener('gamepaddisconnected', onGpDisconnect);
    return () => {
      window.removeEventListener('keydown', onKeyDetect);
      window.removeEventListener('pointerdown', onPointerDownDetect);
      window.removeEventListener('pointermove', onPointerMoveDetect);
      window.removeEventListener('touchstart', onTouchStartDetect);
      window.removeEventListener('wheel', onWheelDetect);
      window.removeEventListener('gamepadconnected', onGpConnect);
      window.removeEventListener('gamepaddisconnected', onGpDisconnect);
    };
  }, [switchInputDevice, showDeviceToast]);

  // Gamepad polling while in Title / Paused / Victory (during Playing, SandboxViewport polls once per frame)
  useEffect(() => {
    if (gameMode === 'playing') return;
    let rafId = 0;
    const poll = () => {
      const gp = gamepadPollerRef.current.pollBrowser();
      if (gp.active) {
        handleGamepadActivity(gp.profile, gp.id);
      }
      if (gp.connected) {
        if (gp.edges.mutePressed) {
          handleToggleMute();
        }
        if (gameMode === 'title') {
          if (menuDrawer === 'none') {
            if (gp.edges.navDownPressed) {
              setMenuIndex((prev) => (prev + 1) % 9);
            } else if (gp.edges.navUpPressed) {
              setMenuIndex((prev) => (prev - 1 + 9) % 9);
            } else if (gp.edges.pausePressed) {
              handleStartMode('game');
            } else if (gp.edges.confirmPressed) {
              executeMenuIndex(menuIndex);
            } else if (gp.edges.tabNextPressed) {
              setMenuDrawer(MENU_DRAWER_TABS[0].id);
            } else if (gp.edges.tabPrevPressed) {
              setMenuDrawer(MENU_DRAWER_TABS[MENU_DRAWER_TABS.length - 1].id);
            }
          } else {
            if (gp.edges.backPressed || gp.edges.pausePressed) {
              setMenuDrawer('none');
            } else if (gp.edges.tabNextPressed || gp.edges.tabPrevPressed) {
              const curIdx = MENU_DRAWER_TABS.findIndex((t) => t.id === menuDrawer);
              const dir = gp.edges.tabNextPressed ? 1 : -1;
              const nextIdx = (curIdx + dir + MENU_DRAWER_TABS.length) % MENU_DRAWER_TABS.length;
              setMenuDrawer(MENU_DRAWER_TABS[nextIdx].id);
            }
          }
        } else if (gameMode === 'paused') {
          if (gp.edges.confirmPressed || gp.edges.pausePressed || gp.edges.backPressed) {
            handleTogglePause();
          } else if (gp.edges.mutePressed) {
            handleReturnToMenu();
          }
        } else if (gameMode === 'victory') {
          if (gp.edges.confirmPressed || gp.edges.pausePressed) {
            handleRestart();
          } else if (gp.edges.backPressed) {
            handleReturnToMenu();
          }
        }
      }
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [
    gameMode,
    menuDrawer,
    menuIndex,
    executeMenuIndex,
    handleGamepadActivity,
    handleToggleMute,
    handleStartMode,
    handleTogglePause,
    handleRestart,
    handleReturnToMenu,
  ]);

  const checklistDone = Object.values(checklist).filter(Boolean).length;
  const activeDrawer = gameMode === 'title' ? menuDrawer : 'none';
  const glyphs = getInputGlyphs(inputDevice, gamepadProfile);
  const shortDeviceTag = inputDevice === 'gamepad' ? 'PAD' : inputDevice === 'touch' ? 'TCH' : 'KBM';
  const liveClock = useLiveClock();
  const dosPath = hud.isIndoor ? 'C:\\RIG\\FPW_INTERIER' : 'C:\\RIG\\ISO_STUDIO';

  const menuEntries: Array<{
    idx: number;
    label: string;
    tag: string;
    dataAttr?: Record<string, string>;
    onClick: () => void;
    disabled?: boolean;
  }> = [
    {
      idx: 0,
      label: 'SPUSTIT HRU',
      tag: '--START->',
      dataAttr: { 'data-start': 'true' },
      onClick: () => handleStartMode('game'),
    },
    {
      idx: 1,
      label: 'REŽIM STAVBY',
      tag: '--BUILD->',
      dataAttr: { 'data-start-build': 'true' },
      onClick: () => handleStartMode('build'),
    },
    ...MENU_DRAWER_TABS.map((tab, i) => ({
      idx: i + 2,
      label: tab.label.toUpperCase(),
      tag: tab.tag,
      dataAttr: { 'data-menu-tab': tab.id },
      onClick: () => handleOpenMenuDrawer(tab.id),
    })),
    {
      idx: 8,
      label: downloading ? 'PŘIPRAVUJI ZIP…' : 'EXPORT ZIP',
      tag: '--ZIP-->',
      onClick: () => void handleDownloadZip(),
      disabled: downloading,
    },
  ];

  const paletteCommands: CommandItem[] = [
    { id: 'cmd-play', group: 'Režim', label: 'Hrát ve 3D scéně', shortcut: 'Enter', onSelect: () => handleStartMode('game') },
    { id: 'cmd-build', group: 'Režim', label: 'Režim stavby gridu', onSelect: () => handleStartMode('build') },
    { id: 'cmd-inv', group: 'Inventář', label: 'Otevřít Inventář', shortcut: 'I', onSelect: () => { handleStartMode('game'); setGameplayPanel('inventory'); } },
    { id: 'cmd-equip', group: 'Inventář', label: 'Otevřít Výbavu a obleky', shortcut: 'Tab', onSelect: () => { handleStartMode('game'); setGameplayPanel('equipment'); } },
    { id: 'cmd-craft', group: 'Inventář', label: 'Otevřít Výrobu (Pracovní stůl)', shortcut: 'C', onSelect: () => { handleStartMode('game'); setGameplayPanel('crafting'); } },
    { id: 'cmd-menu', group: 'Režim', label: 'Hlavní menu', onSelect: handleReturnToMenu },
    { id: 'cmd-mute', group: 'Zvuk', label: muted ? 'Zapnout zvuk' : 'Ztlumit zvuk', shortcut: 'M', onSelect: handleToggleMute },
    { id: 'cmd-hc', group: 'Přístupnost', label: a11y.highContrast ? 'Vypnout vysoký kontrast' : 'Zapnout vysoký kontrast', onSelect: () => handleUpdateA11y({ highContrast: !a11y.highContrast }) },
    { id: 'cmd-rfx', group: 'Přístupnost', label: a11y.reducedEffects ? 'Obnovit plné efekty' : 'Omezit pohybové efekty', onSelect: () => handleUpdateA11y({ reducedEffects: !a11y.reducedEffects }) },
    { id: 'cmd-tour', group: 'Nápověda', label: 'Spustit 3-krokového průvodce', onSelect: () => setOnboardingOpen(true) },
    { id: 'cmd-sub', group: 'Titulky', label: 'Ukázkový filmový titulek (L)', onSelect: handlePreviewSubtitle },
    { id: 'cmd-keys', group: 'Ovládání', label: 'Přemapování kláves a gamepadu', onSelect: () => setKeybindModalOpen(true) },
    ...MENU_DRAWER_TABS.map((t) => ({
      id: `drawer-${t.id}`,
      group: 'Panel',
      label: `Otevřít ${t.label}`,
      shortcut: t.keyHint,
      onSelect: () => {
        setGameMode('title');
        setMenuDrawer(t.id);
      },
    })),
    ...ENVIRONMENT_PRESETS.map((p) => ({
      id: `env-${p.id}`,
      group: 'Prostředí',
      label: p.label,
      hint: p.description,
      onSelect: () => handleChangeEnvPreset(p.id),
    })),
    ...(
      [
        ['iso', 'Izometrická (ISO)'],
        ['third', 'Třetí osoba (3RD)'],
        ['first', 'První osoba (1ST)'],
      ] as const
    ).map(([mode, label]) => ({
      id: `cam-${mode}`,
      group: 'Kamera',
      label,
      onSelect: () => eventBus.emit('camera:change', { mode }),
    })),
    ...ANIMATION_CLIPS.slice(0, 12).map((c) => ({
      id: `clip-${c.id}`,
      group: 'Animace',
      label: c.czechLabel,
      hint: c.name,
      onSelect: () => handlePlayIn3D(c.id),
    })),
  ];

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#11100e] text-[#eee8dc] font-mono"
      data-ui-theme="pixel"
      data-game-mode={gameMode}
      data-play-mode={playMode}
      data-active-drawer={activeDrawer}
      data-input-device={inputDevice}
    >
      {/* Always-live full-bleed 3D gameplay canvas */}
      <SandboxViewport
        simRef={simRef}
        configRef={configRef}
        cameraSettings={cameraSettings}
        cameraSettingsRef={cameraSettingsRef}
        hud={hud}
        onHudUpdate={setHud}
        gameMode={gameMode}
        playMode={playMode}
        studioDrawer={activeDrawer}
        inputDevice={inputDevice}
        gamepadProfile={gamepadProfile}
        gamepadPollerRef={gamepadPollerRef}
        touchInputRef={touchInputRef}
        onGamepadActivity={handleGamepadActivity}
        onTogglePause={handleTogglePause}
        onToggleMute={handleToggleMute}
        onBlurTierChange={setBlurTier}
        onAllStationsCompleted={handleAllStationsCompleted}
        resetToken={resetToken}
        envPresetId={envPresetId}
        timeOfDay={timeOfDay}
        postEffects={postEffects}
        playback={playback}
        blendLayer={blendLayer}
        mouseLook={mouseLook}
        keyBindings={keyBindings}
        gamepadBindings={gamepadBindings}
        clipMirror={clipMirror}
        perfMetrics={perfMetrics}
        onPerfUpdate={setPerfMetrics}
        onSubtitleCue={showSubtitleCue}
        exportGlbTriggerRef={exportGlbTriggerRef}
        reducedEffects={a11y.reducedEffects}
        onSceneReady={handleSceneReady}
        inventoryState={inventory}
        equipStats={equipStats}
        gameplayOverlayOpen={gameplayPanel !== 'none'}
        dialogueActive={subtitleCue !== null}
        onInteractWorldObject={handleInteractWorldObject}
        onVehicleActiveChange={setVehicleActive}
        onCombatDamage={(dmg) => {
          setInventory((prev) => {
            const nextHp = Math.max(10, prev.vitals.hp - dmg);
            const next = { ...prev, vitals: { ...prev.vitals, hp: nextHp } };
            inventoryRef.current = next;
            return next;
          });
        }}
      />

      {/* VHS / CRT TERMINAL MAIN MENU */}
      {gameMode === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col overflow-y-auto bg-[#030503] text-[#e9f2e7]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(30,48,31,0.12),transparent_68%)]"
          />

          {/* Compact terminal controls */}
          <div className="relative z-10 flex items-start justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
            <div className="font-mono text-[9px] leading-relaxed tracking-[0.18em] text-[#9cae9a] sm:text-[10px]">
              <div>FRIENDLY POTATO · SYSTEM TERMINAL</div>
              <div className="mt-0.5 text-[#e5f1e2]">
                SYSTEM STATUS: {sceneReady ? 'READY' : 'INITIALIZING'}
              </div>
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
              <span
                className="crt-utility-pill inline-flex h-8 items-center rounded-full px-3 text-[9px] tracking-wider sm:text-[10px]"
                title="Aktivní vstupní zařízení"
                aria-label={'Aktivní zařízení: ' + glyphs.deviceLabel}
              >
                {shortDeviceTag} · {glyphs.deviceLabel.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Otevřít paletu příkazů"
                className="crt-utility-pill inline-flex h-8 items-center rounded-full px-3 text-[9px] tracking-wider sm:text-[10px]"
              >
                CTRL+K
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Zapnout zvuk' : 'Vypnout zvuk'}
                className="crt-utility-pill inline-flex h-8 items-center rounded-full px-3 text-[9px] tracking-wider sm:text-[10px]"
              >
                {muted ? 'SFX OFF' : 'SFX ON'}
              </button>
            </div>
          </div>

          {/* Main terminal content */}
          <div className="relative z-10 mx-auto flex min-h-0 w-full flex-1 items-center px-5 py-8 sm:px-8 sm:py-10">
            <section
              data-pixel-ui="main-menu"
              className="pointer-events-auto mx-auto w-full max-w-[800px] font-mono"
              aria-label="Hlavní menu"
            >
              <header className="mb-7">
                <div className="crt-phosphor-title text-[clamp(20px,3.2vw,34px)] font-bold leading-tight tracking-[0.04em]">
                  &gt; VHS://MENU.EXE
                </div>
                <div className="mt-2 text-[9px] tracking-[0.2em] text-[#8e9b89] sm:text-[10px]">
                  FRIENDLY POTATO / INTERACTIVE BUILD {liveClock.time}
                </div>
              </header>

              <div className="mb-5 text-center text-[10px] tracking-[0.22em] text-[#dce8d9] crt-phosphor-soft sm:text-xs">
                ───────────── MENU ─────────────
              </div>

              <nav className="space-y-1.5" aria-label="Hlavní menu">
                {menuEntries.map((item) => {
                  const active = menuIndex === item.idx;
                  return (
                    <button
                      key={item.idx}
                      type="button"
                      disabled={item.disabled}
                      aria-current={active ? 'true' : undefined}
                      onMouseEnter={() => setMenuIndex(item.idx)}
                      onFocus={() => setMenuIndex(item.idx)}
                      onClick={item.onClick}
                      {...(item.dataAttr ?? {})}
                      className={'crt-menu-option flex w-full items-center gap-3 rounded-full px-4 text-left text-[clamp(17px,2.8vw,28px)] tracking-[0.045em] transition-colors duration-100 sm:px-5 ' + (item.idx === 0 ? 'min-h-[64px] sm:min-h-[76px]' : 'min-h-[50px] sm:min-h-[56px]') + ' ' + (active ? 'nc-selected' : '')}
                    >
                      <span className="w-4 shrink-0 text-center">{active ? '›' : ''}</span>
                      <span className={'min-w-0 flex-1 truncate ' + (item.idx === 0 ? 'text-[clamp(34px,5.6vw,56px)] leading-none' : '')}>{item.label}</span>
                      <span className="shrink-0 text-[9px] tracking-wider opacity-65">
                        {item.disabled ? 'WAIT' : item.tag.replace(/[<>]/g, '')}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div className="mt-4 text-center text-[9px] tracking-[0.12em] text-[#aeb9aa] crt-phosphor-soft sm:text-[10px]">
                SELECT: [↑] [↓] KEY&nbsp; | &nbsp;SET: [ENTER] KEY&nbsp; | &nbsp;BACK: [ESC] KEY
              </div>

              <div
                data-pixel-ui="terminal-log"
                className="crt-terminal-log mt-6 min-h-[144px] px-3 py-3 text-[10px] leading-[1.8] sm:px-4 sm:py-3.5 sm:text-[12px]"
                role="log"
                aria-live="polite"
                aria-label="Systémové zprávy"
              >
                <div>SCENE INITIALIZATION: <span>{sceneReady ? 'OK' : 'WAIT'}</span></div>
                <div>
                  INPUT DEVICE: {glyphs.deviceLabel.toUpperCase()} · AUDIO: {muted ? 'OFF' : 'ON'}
                </div>
                <div>
                  WORLD STATE: {hud.isIndoor ? 'INTERIOR' : 'EXTERIOR'} · TASKS: {hud.completedCount}/{hud.totalStations}
                </div>
                <div className="mt-3 text-[#dce8d9]">Napiš HELP pro seznam příkazů.</div>
              </div>

              <div className="mt-7 flex items-center justify-between gap-4 text-[10px] tracking-[0.12em] text-[#dce8d9] sm:text-xs">
                <span className="crt-phosphor-soft">
                  C:\VHS&gt;<span className="crt-cursor ml-1.5" aria-hidden="true" />
                </span>
                <span className="text-right text-[#8e9b89]">{liveClock.date}</span>
              </div>
              <div className="mt-2 text-[8px] tracking-[0.16em] text-[#788276] sm:text-[9px]">
                HISTORY: [↑] [↓] IN LINE · ESC = MENU
              </div>
            </section>
          </div>

          <div aria-hidden="true" className="crt-screen-edge pointer-events-none fixed bottom-[4.5%] left-0 right-0 z-10" />
        </div>
      )}

      {/* DRAWER MODAL (Settings, Animator, Catalog, Package, Checklist) */}
      {gameMode === 'title' && menuDrawer !== 'none' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#090807]/78 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Nastavení a nástroje hlavního menu"
        >
          <div className="nc-window relative flex max-h-[calc(100vh-44px)] w-[min(1220px,96vw)] flex-col">
            <span className="absolute -top-[10px] right-5 bg-[#161411] px-2 text-[11px] font-semibold tracking-wider text-[#fcf9f2] tabular-nums">
              {liveClock.time}
            </span>

            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#ebe4d6]/25 bg-[#12110e] px-3 sm:px-4 pt-1.5 pb-1">
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {MENU_DRAWER_TABS.map((tab) => {
                  const active = menuDrawer === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMenuDrawer(tab.id)}
                      className={`px-3.5 py-2 text-[12px] whitespace-nowrap shrink-0 transition-colors duration-100 ${
                        active
                          ? 'nc-selected'
                          : 'text-[#dcd5c8] hover:bg-[#f2a22a]/14 hover:text-[#fcf9f2]'
                      }`}
                    >
                      <span className={active ? 'mr-1.5 opacity-75' : 'mr-1.5 text-[#787166]'}>{tab.keyHint}</span>
                      {active ? tab.dosName : tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setMenuDrawer('none')}
                aria-label="Zavřít panel a vrátit se do hlavního menu"
                className="keycap-red my-1 px-3.5 py-1.5 text-[11px] whitespace-nowrap shrink-0"
              >
                ESC
              </button>
            </div>

            <div className="hud-scroll flex-1 overflow-y-auto p-5 sm:p-6">
              {menuDrawer === 'settings' && (
                <SettingsView
                  config={config}
                  onUpdateConfig={handleUpdateConfig}
                  cameraSettings={cameraSettings}
                  onUpdateCameraSettings={handleUpdateCameraSettings}
                  envPresetId={envPresetId}
                  onChangeEnvPreset={handleChangeEnvPreset}
                  timeOfDay={timeOfDay}
                  onChangeTimeOfDay={handleChangeTimeOfDay}
                  postEffects={postEffects}
                  onUpdatePostEffects={handleUpdatePostEffects}
                  subtitleSettings={subtitleSettings}
                  onUpdateSubtitleSettings={handleUpdateSubtitleSettings}
                  onPreviewSubtitle={handlePreviewSubtitle}
                  mouseLook={mouseLook}
                  onUpdateMouseLook={handleUpdateMouseLook}
                  onOpenKeybinds={() => setKeybindModalOpen(true)}
                  blurTier={blurTier}
                  inputDevice={inputDevice}
                  gamepadProfile={gamepadProfile}
                  gamepadConnected={gamepadConnected}
                  gamepadName={gamepadName}
                  audioMixer={audioMixer}
                  onUpdateAudioMixer={handleUpdateAudioMixer}
                  a11y={a11y}
                  onUpdateA11y={handleUpdateA11y}
                  onOpenOnboarding={() => {
                    setMenuDrawer('none');
                    setOnboardingOpen(true);
                  }}
                  onOpenCommandPalette={() => setCommandPaletteOpen(true)}
                />
              )}

              {menuDrawer === 'animator' && (
                <AnimatorView
                  hud={hud}
                  config={config}
                  playback={playback}
                  onUpdatePlayback={handleUpdatePlayback}
                  blendLayer={blendLayer}
                  onUpdateBlendLayer={handleUpdateBlendLayer}
                  canUndo={history.past.length > 0}
                  canRedo={history.future.length > 0}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onTriggerClip={handleTriggerClip}
                  onOpenSceneWithClip={handlePlayIn3D}
                />
              )}

              {menuDrawer === 'catalog' && (
                <CatalogView
                  activeClipId={hud.activeClipId}
                  customOverrides={customClipOverrides}
                  onUpdateOverrides={setCustomClipOverrides}
                  onPlayIn3D={handlePlayIn3D}
                  onExportGlb={handleExportGlb}
                  onNotify={showDeviceToast}
                />
              )}

              {menuDrawer === 'story' && (
                <StoryTakesView
                  takes={storyTakes}
                  activeTakeId={activeTakeId}
                  onUpdateTakes={setStoryTakes}
                  onPlayTake={handlePlayTake}
                  onStopTake={handleStopTake}
                  onNotify={showDeviceToast}
                />
              )}

              {menuDrawer === 'package' && (
                <PackageView
                  config={config}
                  onUpdateConfig={handleUpdateConfig}
                  onDownloadZip={handleDownloadZip}
                  downloading={downloading}
                />
              )}

              {menuDrawer === 'checklist' && (
                <ChecklistView
                  checkedIds={checklist}
                  onToggle={handleToggleChecklist}
                  onReset={handleResetChecklist}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-GAME MECHANICAL KEYCAP UTILITY BUTTONS */}
      {gameMode === 'playing' && (
        <div className="pointer-events-none fixed top-3.5 right-3.5 z-30 flex items-center gap-1.5 text-[11px]">
          <div
            className="nc-panel hidden h-9 items-center px-3 text-[11px] tracking-wider text-[#eee8dc] sm:inline-flex"
            title={`Aktivní vstup: ${glyphs.deviceLabel} (automatické přepínání)`}
            aria-label={`Aktivní zařízení: ${glyphs.deviceLabel}`}
          >
            {shortDeviceTag}
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              handleToggleMute();
            }}
            title={muted ? 'Zapnout zvuk (M)' : 'Vypnout zvuk (M)'}
            aria-label={muted ? 'Zapnout zvuk' : 'Vypnout zvuk'}
            className={`pointer-events-auto h-9 px-3 text-[11px] ${muted ? 'keycap-amber' : 'keycap'}`}
          >
            {muted ? 'MUTE' : 'SFX'}
          </button>
          {playMode === 'game' && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                handleRestart();
              }}
              title="Resetovat postavu (R)"
              aria-label="Resetovat hru"
              className="keycap pointer-events-auto h-9 px-3 text-[11px]"
            >
              RST
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              handleTogglePause();
            }}
            title="Pauza / Hlavní menu (P / Esc)"
            aria-label="Pauza"
            className="keycap-red pointer-events-auto h-9 px-3.5 text-[11px]"
          >
            ESC
          </button>
        </div>
      )}

      {/* IN-GAME QUICK SLOTS, INVENTORY, EQUIPMENT & CRAFTING */}
      {gameMode === 'playing' && playMode === 'game' && (
        <>
          {!vehicleActive && (
            <QuickSlotBar
              inventory={inventory}
              stats={equipStats}
              activePanel={gameplayPanel}
              onTogglePanel={handleToggleGameplayPanel}
              onUseQuickSlot={handleUseQuickSlot}
              onAssignQuickSlot={handleAssignQuickSlot}
              onInteract={handleTriggerNearestInteract}
            />
          )}
          <InventoryDrawer
            open={gameplayPanel === 'inventory'}
            onClose={() => setGameplayPanel('none')}
            inventory={inventory}
            stats={equipStats}
            onUseItem={handleUseItem}
            onEquipItem={handleEquipItem}
            onAssignQuickSlot={(idx, itemId) => handleAssignQuickSlot(idx, itemId)}
            onResetWorldAndInventory={handleResetInventory}
          />
          <EquipmentDrawer
            open={gameplayPanel === 'equipment'}
            onClose={() => setGameplayPanel('none')}
            inventory={inventory}
            stats={equipStats}
            onEquipItem={handleEquipItem}
            onUnequipSlot={handleUnequipSlot}
            onApplySuit={handleApplySuit}
            onSaveCustomSuit={handleSaveCustomSuit}
            onDeleteCustomSuit={handleDeleteCustomSuit}
          />
          <CraftingDrawer
            open={gameplayPanel === 'crafting'}
            onClose={() => setGameplayPanel('none')}
            inventory={inventory}
            onCraft={handleCraftRecipe}
          />
        </>
      )}

      {/* Transient status notice when input device switches */}
      {deviceToast && (
        <div
          className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2"
          role="status"
          aria-live="polite"
        >
          <div className="nc-panel border-[#f2a22a]/70 px-3.5 py-1.5 text-xs font-semibold text-[#f2a22a]">
            {deviceToast}
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {gameMode === 'paused' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090807]/74 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pauza"
        >
          <div className="nc-window relative w-full max-w-[380px] p-5 text-left">
            <span className="absolute -top-[10px] right-4 bg-[#161411] px-2 text-[11px] font-semibold tracking-wider text-[#fcf9f2] tabular-nums">
              {liveClock.time}
            </span>
            <div className="border-b border-[#ebe4d6]/20 pb-3">
              <h2 className="text-lg font-bold tracking-wider text-[#fcf9f2]">Pauza</h2>
              <p className="mt-1 text-xs text-[#a69f92]">
                {playMode === 'build'
                  ? 'Režim stavby gridu je pozastaven.'
                  : 'Nastavení a nástroje najdete v hlavním menu.'}
              </p>
            </div>

            <div className="my-4 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#a69f92]">Úkoly</span>
                <SegmentedBar value={hud.completedCount} max={hud.totalStations} segments={12} tone="amber" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#a69f92]">Seznam</span>
                <SegmentedBar value={checklistDone} max={9} segments={12} tone="white" />
              </div>
              <div className="flex justify-between border-t border-[#ebe4d6]/12 pt-2.5">
                <span className="text-[#a69f92]">Čas</span>
                <span className="font-semibold text-[#fcf9f2]">{formatTime(hud.courseTimer)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-[#ebe4d6]/20 pt-4 text-xs">
              <button
                type="button"
                onClick={() => setGameMode('playing')}
                className="keycap-red flex w-full items-center justify-between px-3.5 py-2.5 text-left"
              >
                <span>pokračovat.exe</span>
                <span className="text-[10px] opacity-90">ENTER</span>
              </button>
              {playMode === 'game' && (
                <button
                  type="button"
                  onClick={handleRestart}
                  className="keycap flex w-full items-center justify-between px-3.5 py-2.5 text-left"
                >
                  <span>restart.bat</span>
                  <span className="text-[10px] opacity-75">R</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleReturnToMenu}
                className="crt-btn w-full px-3.5 py-2.5 text-left font-semibold"
              >
                hlavní_menu.dir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY MODAL */}
      {gameMode === 'victory' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090807]/78 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Trasa dokončena"
        >
          <div className="nc-window relative w-full max-w-[404px] p-5 text-left">
            <span className="absolute -top-[10px] right-4 bg-[#161411] px-2 text-[11px] font-bold tracking-wider text-[#78d892] tabular-nums">
              {hud.completedCount}/{hud.totalStations} HOTOVO
            </span>
            <div className="border-b border-[#ebe4d6]/20 pb-3">
              <h2 className="text-lg font-bold tracking-wider text-[#fcf9f2]">Trasa dokončena</h2>
              <div className="mt-2.5">
                <SegmentedBar value={hud.completedCount} max={hud.totalStations} segments={18} tone="amber" />
              </div>
            </div>

            <div className="my-4 space-y-2 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#a69f92]">Čas</span>
                <span className="font-semibold text-[#fcf9f2]">{formatTime(hud.courseTimer)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#a69f92]">Stanoviště</span>
                <span className="font-semibold text-[#78d892]">
                  {hud.completedCount}/{hud.totalStations}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#a69f92]">Údery</span>
                <span className="font-semibold text-[#fcf9f2]">{hud.hitCount}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-[#ebe4d6]/20 pt-4 text-xs">
              <button
                type="button"
                data-start="true"
                onClick={handleRestart}
                className="keycap-red flex w-full items-center justify-between px-3.5 py-2.5 text-left"
              >
                <span>hrát_znovu.exe</span>
                <span className="text-[10px] opacity-90">ENTER</span>
              </button>
              <button
                type="button"
                onClick={() => setGameMode('playing')}
                className="keycap w-full px-3.5 py-2.5 text-left"
              >
                pokračovat_volně
              </button>
              <button
                type="button"
                onClick={handleReturnToMenu}
                className="crt-btn w-full px-3.5 py-2.5 text-left font-semibold"
              >
                hlavní_menu.dir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinema-grade Film Subtitles (default size L, no solid box) */}
      <SubtitleOverlay
        cue={subtitleCue}
        settings={subtitleSettings}
        isTouch={inputDevice === 'touch'}
        bottomHintVisible={gameMode === 'playing' && activeDrawer === 'none'}
      />

      {/* Keyboard & Gamepad Remapping Modal */}
      <KeybindModal
        open={keybindModalOpen}
        onClose={() => setKeybindModalOpen(false)}
        keyBindings={keyBindings}
        gamepadBindings={gamepadBindings}
        onChangeKeys={handleChangeKeys}
        onChangeGamepad={handleChangeGamepad}
        onNotify={showDeviceToast}
      />

      {/* Fuzzy-search Command Palette (Ctrl+K) */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        commands={paletteCommands}
      />

      {/* 3-Step Czech Onboarding Tour */}
      <OnboardingTour
        open={onboardingOpen}
        onFinish={() => {
          setOnboardingOpen(false);
          setA11y((prev) => ({ ...prev, autoTourCompleted: true }));
        }}
        onPreviewSubtitle={handlePreviewSubtitle}
      />

      {/* Loading Screen -> Smoothly reveals the Main Menu */}
      {showLoading && (
        <LoadingScreen
          ready={sceneReady}
          onFinished={finishLoading}
        />
      )}
    </div>
  );
}
