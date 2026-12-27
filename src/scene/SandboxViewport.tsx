import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  DEFAULT_BLEND_LAYER,
  DEFAULT_MOUSE_LOOK,
  DEFAULT_PLAYBACK_SETTINGS,
  DEFAULT_POST_EFFECTS,
  GAIT_LABELS_CS,
  type BlendLayerConfig,
  type CameraViewMode,
  type EnvironmentPresetId,
  type GameMode,
  type HudSnapshot,
  type InputSnapshot,
  type LocomotionState,
  type MouseLookSettings,
  type MovementConfig,
  type PerfMetrics,
  type PlaybackSettings,
  type PlayMode,
  type PostEffectSettings,
  type StudioCameraSettings,
  type StudioDrawer,
} from '../core/types';
import {
  computeSunFromTimeOfDay,
  getEnvironmentPreset,
} from '../core/environmentPresets';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_KEY_BINDINGS,
  type GamepadBindings,
  type KeyBindings,
} from '../core/keyBindings';
import {
  buildHudSnapshot,
  COURSE,
  getBaseGroundHeight,
  getIsometricYawRadians,
  isBuildingDoorAutoOpen,
  ISOMETRIC_ANGLES,
  screenInputToWorld,
  stepLocomotion,
  triggerInteractable,
  wrapIsoAngleIndex,
} from '../core/locomotion';
import {
  BUILD_ITEMS,
  clampOrthoSize,
  clampPanOffset,
  computeManhattanBeltPath,
  computeZoomToCursorDelta,
  ISO_ORTHO_SIZE_DEFAULT,
  ISO_PROJECTIONS,
  isCellOccupied,
  isOccluderBlockingHero,
  snapToGrid,
  type BuildItemKind,
  type CameraBookmark,
  type GridCell,
  type PlacedBuilding,
  type RectObstacle,
} from '../core/isometricGrid';
import {
  CameraTransitionEngine,
  smoothstep01,
  type MotionBlurQuality,
} from '../core/cameraTransition';
import { ANIMATION_CLIP_MAP } from '../core/catalog';
import { buildDemoCourse } from './demoCourse';
import { createLivingWorldVisuals } from './livingWorldMeshes';
import {
  createInitialLivingWorld,
  findNearestLivingTarget,
  handleLivingPunch,
  resolveLivingWorldCollisions,
  stepLivingWorld,
  triggerLivingInteraction,
  type LivingInteractTarget,
  type LivingPlayerRef,
  type LivingWorldState,
} from '../core/livingWorld';
import { createFactoryBuilderVisuals } from './factoryBuilder';
import { createHumanoidRig } from './humanoidRig';
import { createWearableAttachments } from './wearables';
import { createWorldInteractableMeshes } from './worldInteractables';
import { updateHumanoidPose } from './poseAnimator';
import { createContactShadowTexture } from './textures';
import { createDuskAtmosphere } from './atmosphere';
import { createPostPipeline } from './postProcessing';
import { applyAtmospherePreset, updateAtmosphericUniforms } from './shaderEnhancements';
import { createOnionSkinTrail } from './onionSkin';
import { exportObjectToGlb } from './exportGlb';
import { ParticlePool } from './particles';
import { proceduralAudio } from './audio';
import { eventBus } from '../core/eventBus';
import {
  findNearestWorldObject,
  getWorldObjectPrompt,
  WORLD_OBJECT_DEFS,
  type ComputedEquipStats,
  type InventoryState,
  type WorldObjectDef,
} from '../core/inventory';
import {
  GamepadPoller,
  getInputGlyphs,
  triggerGamepadRumble,
  type GamepadProfile,
  type InputDevice,
  type TouchInputState,
} from '../core/inputSystem';
import { TouchControls } from '../components/TouchControls';
import { SegmentedBar } from '../components/SegmentedBar';
import { PerfChip } from '../components/PerfChip';
import { VehicleHud, type VehicleHudSnapshot } from '../components/VehicleHud';
import {
  computeVehicleExitSpot,
  createVehicleSystem,
  findNearestDrivableVehicle,
  getVehicleSpec,
  resetVehicleToRoad,
  startDriveChallenge,
  stepVehicleSystem,
  type DriveMode,
  type VehicleId,
  type VehicleSystemState,
} from '../core/vehicleSystem';
import {
  checkVehicleHitNpcs,
  createCombatSystem,
  setPlayerBlocking,
  stepCombatSystem,
  triggerPlayerAttack,
  type CombatSystemState,
} from '../core/combatRagdoll';
import { createDrivableCarsVisuals } from './drivableCars';
import { ElevatorHud, type ElevatorHudSnapshot } from '../components/ElevatorHud';
import {
  callElevator,
  createInitialElevatorSystem,
  findNearestElevator,
  isPointInsideElevatorCab,
  stepElevatorSystem,
  type ElevatorFloor,
  type ElevatorSystemState,
} from '../core/elevatorSystem';
import { createApartmentsAndElevatorsVisuals } from './apartmentsAndElevators';

interface SandboxViewportProps {
  simRef: React.MutableRefObject<LocomotionState>;
  configRef: React.MutableRefObject<MovementConfig>;
  cameraSettings: StudioCameraSettings;
  cameraSettingsRef: React.MutableRefObject<StudioCameraSettings>;
  hud: HudSnapshot;
  onHudUpdate: (snap: HudSnapshot) => void;
  gameMode: GameMode;
  playMode: PlayMode;
  studioDrawer: StudioDrawer;
  inputDevice: InputDevice;
  gamepadProfile: GamepadProfile;
  gamepadPollerRef: React.MutableRefObject<GamepadPoller>;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  onGamepadActivity: (profile: GamepadProfile, name: string | null) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onBlurTierChange?: (tier: MotionBlurQuality) => void;
  onAllStationsCompleted: () => void;
  resetToken: number;
  envPresetId?: EnvironmentPresetId;
  timeOfDay?: number;
  postEffects?: PostEffectSettings;
  playback?: PlaybackSettings;
  blendLayer?: BlendLayerConfig;
  mouseLook?: MouseLookSettings;
  keyBindings?: KeyBindings;
  gamepadBindings?: GamepadBindings;
  clipMirror?: boolean;
  perfMetrics?: PerfMetrics;
  onPerfUpdate?: (m: PerfMetrics) => void;
  onSubtitleCue?: (cue: { speaker?: string; text: string }) => void;
  exportGlbTriggerRef?: React.MutableRefObject<(() => Promise<void>) | null>;
  reducedEffects?: boolean;
  onSceneReady?: () => void;
  inventoryState?: InventoryState;
  equipStats?: ComputedEquipStats;
  gameplayOverlayOpen?: boolean;
  onInteractWorldObject?: (objectId: string) => { burstColor?: number } | void;
  onVehicleActiveChange?: (active: boolean) => void;
  onCombatDamage?: (damage: number) => void;
}

const STATE_LABELS: Record<string, string> = {
  Locomotion: 'Lokomoce',
  CrouchBlend: 'Podřep',
  Jump: 'Skok',
  Fall: 'Pád',
  Land: 'Dopad',
  Slide: 'Skluz',
  ClimbLedge: 'Výšvih na římsu',
  GetUp: 'Vstávání',
  Interact: 'Interakce',
  Attack: 'Útok',
  Block: 'Kryt',
  HitReact: 'Zásah',
  Knockdown: 'Sražení',
  Death: 'Vyřazen',
};

const STATIC_BUILD_OBSTACLES: RectObstacle[] = [
  ...COURSE.buildings.map((b) => ({
    xMin: b.xMin - 0.5,
    xMax: b.xMax + 0.5,
    zMin: b.zMin - 0.5,
    zMax: b.zMax + 0.5,
  })),
  {
    xMin: -50,
    xMax: 50,
    zMin: COURSE.road.zMin,
    zMax: COURSE.road.zMax,
  },
];

const BOOKMARKS_STORAGE_KEY = 'mac_iso_bookmarks_v1';

// Scratch vectors & raycaster outside render loop (zero GC)
const _desiredTarget = new THREE.Vector3();
const _currentTarget = new THREE.Vector3();
const _carryWorldPos = new THREE.Vector3();
const _arrowDir = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _ndcVec = new THREE.Vector2();
const _hitVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _snapRight = new THREE.Vector3();
const _snapUp = new THREE.Vector3();
const VIEW_MODE_LABELS: Record<CameraViewMode, string> = {
  iso: 'Kamera: Izometrická (ISO)',
  third: 'Kamera: Třetí osoba (3RD)',
  first: 'Kamera: První osoba (1ST)',
  orbit: 'Kamera: Orbit kolem postavy',
  follow: 'Kamera: Dynamické sledování',
  shoulder: 'Kamera: Přes rameno',
  dolly: 'Kamera: Filmový dolly nájezd',
  freefly: 'Kamera: Volný průlet',
};

const _snapTarget = new THREE.Vector3();
const _thirdCamGoal = new THREE.Vector3();
const _thirdCamPos = new THREE.Vector3();
const _thirdLookTarget = new THREE.Vector3();
const _liveSunDir = new THREE.Vector3(16.5, 7.6, 13.2).normalize();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();

const ISO_DISTANCE = 32;

function dampAngleRad(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function loadBookmarks(): Record<number, CameraBookmark> {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, CameraBookmark>;
  } catch {
    return {};
  }
}

export const SandboxViewport: React.FC<SandboxViewportProps> = ({
  simRef,
  configRef,
  cameraSettings,
  cameraSettingsRef,
  hud,
  onHudUpdate,
  gameMode,
  playMode,
  studioDrawer,
  inputDevice,
  gamepadProfile,
  gamepadPollerRef,
  touchInputRef,
  onGamepadActivity,
  onTogglePause,
  onToggleMute,
  onBlurTierChange,
  onAllStationsCompleted,
  resetToken,
  envPresetId = 'golden_hour',
  timeOfDay = 17.4,
  postEffects = DEFAULT_POST_EFFECTS,
  playback = DEFAULT_PLAYBACK_SETTINGS,
  blendLayer = DEFAULT_BLEND_LAYER,
  mouseLook = DEFAULT_MOUSE_LOOK,
  keyBindings = DEFAULT_KEY_BINDINGS,
  gamepadBindings = DEFAULT_GAMEPAD_BINDINGS,
  clipMirror = false,
  perfMetrics,
  onPerfUpdate,
  onSubtitleCue,
  exportGlbTriggerRef,
  reducedEffects = false,
  onSceneReady,
  inventoryState,
  equipStats,
  gameplayOverlayOpen = false,
  onInteractWorldObject,
  onVehicleActiveChange,
  onCombatDamage,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [isoAngleIndex, setIsoAngleIndex] = useState<0 | 1 | 2 | 3>(0);
  const [cameraViewMode, setCameraViewMode] = useState<CameraViewMode>('iso');
  const [orthoSizeDisplay, setOrthoSizeDisplay] = useState<number>(ISO_ORTHO_SIZE_DEFAULT);
  const [contextLost, setContextLost] = useState(false);

  // Factory 2.5D build mode state (active only when launched as playMode === 'build' from Main Menu)
  const buildMode = playMode === 'build' && gameMode === 'playing' && studioDrawer === 'none';
  const [buildItem, setBuildItem] = useState<BuildItemKind>('assembler');
  const [buildRotation, setBuildRotation] = useState<0 | 1 | 2 | 3>(0);
  const [placedBuildings, setPlacedBuildings] = useState<PlacedBuilding[]>([]);
  const [hoverCell, setHoverCell] = useState<GridCell | null>(null);
  const [bookmarks, setBookmarks] = useState<Record<number, CameraBookmark>>(() =>
    typeof window !== 'undefined' ? loadBookmarks() : {}
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [nearLivingTarget, setNearLivingTarget] = useState<LivingInteractTarget | null>(null);
  const [nearWorldObj, setNearWorldObj] = useState<WorldObjectDef | null>(null);

  const isoAngleIndexRef = useRef<0 | 1 | 2 | 3>(isoAngleIndex);
  const cameraViewModeRef = useRef<CameraViewMode>('iso');
  const lastOutdoorViewRef = useRef<CameraViewMode>('iso');
  const pendingViewSyncRef = useRef<{ next: CameraViewMode; prev: CameraViewMode } | null>(null);
  const targetOrthoSizeRef = useRef<number>(ISO_ORTHO_SIZE_DEFAULT);
  const panOffsetRef = useRef<GridCell>({ x: 0, z: 0 });
  const targetPanOffsetRef = useRef<GridCell>({ x: 0, z: 0 });
  const lastBlurTierRef = useRef<MotionBlurQuality>('Full');
  const gameModeRef = useRef<GameMode>(gameMode);
  const playModeRef = useRef<PlayMode>(playMode);
  const studioDrawerRef = useRef<StudioDrawer>(studioDrawer);
  const inputDeviceRef = useRef<InputDevice>(inputDevice);
  const buildModeRef = useRef<boolean>(buildMode);
  const buildItemRef = useRef<BuildItemKind>(buildItem);
  const buildRotationRef = useRef<0 | 1 | 2 | 3>(buildRotation);
  const placedBuildingsRef = useRef<PlacedBuilding[]>(placedBuildings);
  const nextBuildingIdRef = useRef<number>(1);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onBlurTierChangeRef = useRef(onBlurTierChange);
  const onAllCompletedRef = useRef(onAllStationsCompleted);
  const onGamepadActivityRef = useRef(onGamepadActivity);
  const onTogglePauseRef = useRef(onTogglePause);
  const onToggleMuteRef = useRef(onToggleMute);
  const envPresetIdRef = useRef<EnvironmentPresetId>(envPresetId);
  const timeOfDayRef = useRef<number>(timeOfDay);
  const postEffectsRef = useRef<PostEffectSettings>(postEffects);
  const playbackRef = useRef<PlaybackSettings>(playback);
  const blendLayerRef = useRef<BlendLayerConfig>(blendLayer);
  const mouseLookRef = useRef<MouseLookSettings>(mouseLook);
  const keyBindingsRef = useRef<KeyBindings>(keyBindings);
  const gamepadBindingsRef = useRef<GamepadBindings>(gamepadBindings);
  const clipMirrorRef = useRef<boolean>(clipMirror);
  const onPerfUpdateRef = useRef(onPerfUpdate);
  const onSubtitleCueRef = useRef(onSubtitleCue);
  const reducedEffectsRef = useRef<boolean>(reducedEffects);
  const inventoryStateRef = useRef<InventoryState | undefined>(inventoryState);
  const equipStatsRef = useRef<ComputedEquipStats | undefined>(equipStats);
  const gameplayOverlayOpenRef = useRef<boolean>(gameplayOverlayOpen);
  const onInteractWorldObjectRef = useRef(onInteractWorldObject);
  const onVehicleActiveChangeRef = useRef(onVehicleActiveChange);
  const onCombatDamageRef = useRef(onCombatDamage);
  const victoryFiredRef = useRef(false);
  const lastEventIdRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const livingWorldRef = useRef<LivingWorldState | null>(null);
  const vehicleSysRef = useRef<VehicleSystemState>(createVehicleSystem());
  const combatSysRef = useRef<CombatSystemState | null>(null);
  const [vehicleHudSnap, setVehicleHudSnap] = useState<VehicleHudSnapshot>(() => {
    const vs = vehicleSysRef.current;
    return {
      selectedId: vs.selectedId,
      activeId: vs.activeId,
      controlMode: vs.controlMode,
      remoteOpen: vs.remoteOpen,
      pairedDistM: 0,
      nearCarName: null,
      nearCarId: null,
      car: { ...vs.vehicles[vs.selectedId] },
      skills: { ...vs.skills },
    };
  });
  const [combatBadge, setCombatBadge] = useState<{ label: string; hp?: number; streak: number; ko: number } | null>(null);
  const elevatorSysRef = useRef<ElevatorSystemState>(createInitialElevatorSystem());
  const elevatorActionRef = useRef<{
    callFloor: (buildingId: string, floor: ElevatorFloor) => void;
    setCutaway: (floor: ElevatorFloor | null) => void;
    dismissPanel: () => void;
  }>({
    callFloor: () => {},
    setCutaway: () => {},
    dismissPanel: () => {},
  });
  const [elevatorHudSnap, setElevatorHudSnap] = useState<ElevatorHudSnapshot>({
    active: false,
    buildingId: 'panelak_a',
    buildingName: 'Panelák A',
    currentFloor: 0,
    displayFloor: 0,
    direction: 0,
    phase: 'idle_closed',
    targetFloor: null,
    playerInsideCab: false,
    showCutawayToggle: false,
    inspectFloorOverride: null,
  });
  const particlesRef = useRef<ParticlePool | null>(null);
  const nearLivingTargetRef = useRef<LivingInteractTarget | null>(null);
  const nearLivingKeyRef = useRef<string>('');
  const nearWorldObjRef = useRef<WorldObjectDef | null>(null);
  const nearWorldObjIdRef = useRef<string>('');
  const promptBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const pendingActionRef = useRef<{ jump: boolean; interact: boolean; attack: boolean; crouch: boolean }>({
    jump: false,
    interact: false,
    attack: false,
    crouch: false,
  });
  const vehicleActionRef = useRef<{
    toggleRemote: () => void;
    selectVehicle: (id: VehicleId) => void;
    enterExit: () => void;
    toggleLock: () => void;
    toggleEngine: () => void;
    cycleHeadlights: () => void;
    toggleHazards: () => void;
    horn: () => void;
    toggleRc: () => void;
    summon: () => void;
    repair: () => void;
    toggleDriftAssist: () => void;
    toggleAbs: () => void;
    toggleTc: () => void;
    resetToRoad: () => void;
    startMode: (mode: DriveMode) => void;
  }>({
    toggleRemote: () => {},
    selectVehicle: () => {},
    enterExit: () => {},
    toggleLock: () => {},
    toggleEngine: () => {},
    cycleHeadlights: () => {},
    toggleHazards: () => {},
    horn: () => {},
    toggleRc: () => {},
    summon: () => {},
    repair: () => {},
    toggleDriftAssist: () => {},
    toggleAbs: () => {},
    toggleTc: () => {},
    resetToRoad: () => {},
    startMode: () => {},
  });

  const showToastRef = useRef<(msg: string) => void>(() => {});
  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3000);
  };
  showToastRef.current = showToast;

  useEffect(() => {
    isoAngleIndexRef.current = isoAngleIndex;
    document.body.dataset.isoAngle = String(isoAngleIndex);
  }, [isoAngleIndex]);
  useEffect(() => {
    cameraViewModeRef.current = cameraViewMode;
    document.body.dataset.viewMode = cameraViewMode === 'first' ? 'fpw' : cameraViewMode;
  }, [cameraViewMode]);
  useEffect(() => {
    document.body.dataset.isoProjection = cameraSettings.isoProjection;
  }, [cameraSettings.isoProjection]);
  useEffect(() => {
    buildModeRef.current = buildMode;
    document.body.dataset.buildMode = buildMode ? 'true' : 'false';
    if (!buildMode) {
      setHoverCell(null);
    }
  }, [buildMode]);
  useEffect(() => {
    buildItemRef.current = buildItem;
  }, [buildItem]);
  useEffect(() => {
    buildRotationRef.current = buildRotation;
  }, [buildRotation]);
  useEffect(() => {
    placedBuildingsRef.current = placedBuildings;
    document.body.dataset.placedCount = String(placedBuildings.length);
  }, [placedBuildings]);
  useEffect(() => {
    gameModeRef.current = gameMode;
    if (gameMode === 'playing') {
      pressedKeysRef.current.clear();
    } else if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore pointer lock restrictions
      }
    }
  }, [gameMode]);
  useEffect(() => {
    playModeRef.current = playMode;
    pressedKeysRef.current.clear();
    targetPanOffsetRef.current = { x: 0, z: 0 };
  }, [playMode]);
  useEffect(() => {
    studioDrawerRef.current = studioDrawer;
    if (studioDrawer !== 'none') {
      pressedKeysRef.current.clear();
    }
  }, [studioDrawer]);
  useEffect(() => {
    inputDeviceRef.current = inputDevice;
  }, [inputDevice]);
  useEffect(() => {
    onHudUpdateRef.current = onHudUpdate;
  }, [onHudUpdate]);
  useEffect(() => {
    onBlurTierChangeRef.current = onBlurTierChange;
  }, [onBlurTierChange]);
  useEffect(() => {
    onAllCompletedRef.current = onAllStationsCompleted;
  }, [onAllStationsCompleted]);
  useEffect(() => {
    onGamepadActivityRef.current = onGamepadActivity;
  }, [onGamepadActivity]);
  useEffect(() => {
    onTogglePauseRef.current = onTogglePause;
  }, [onTogglePause]);
  useEffect(() => {
    onToggleMuteRef.current = onToggleMute;
  }, [onToggleMute]);
  useEffect(() => {
    onVehicleActiveChangeRef.current = onVehicleActiveChange;
  }, [onVehicleActiveChange]);
  useEffect(() => {
    onCombatDamageRef.current = onCombatDamage;
  }, [onCombatDamage]);
  useEffect(() => {
    envPresetIdRef.current = envPresetId;
  }, [envPresetId]);
  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
  }, [timeOfDay]);
  useEffect(() => {
    postEffectsRef.current = postEffects;
  }, [postEffects]);
  useEffect(() => {
    playbackRef.current = playback;
  }, [playback]);
  useEffect(() => {
    blendLayerRef.current = blendLayer;
  }, [blendLayer]);
  useEffect(() => {
    mouseLookRef.current = mouseLook;
  }, [mouseLook]);
  useEffect(() => {
    keyBindingsRef.current = keyBindings;
  }, [keyBindings]);
  useEffect(() => {
    gamepadBindingsRef.current = gamepadBindings;
  }, [gamepadBindings]);
  useEffect(() => {
    clipMirrorRef.current = clipMirror;
  }, [clipMirror]);
  useEffect(() => {
    onPerfUpdateRef.current = onPerfUpdate;
  }, [onPerfUpdate]);
  useEffect(() => {
    onSubtitleCueRef.current = onSubtitleCue;
  }, [onSubtitleCue]);
  useEffect(() => {
    reducedEffectsRef.current = reducedEffects;
  }, [reducedEffects]);
  useEffect(() => {
    inventoryStateRef.current = inventoryState;
  }, [inventoryState]);
  useEffect(() => {
    equipStatsRef.current = equipStats;
  }, [equipStats]);
  useEffect(() => {
    gameplayOverlayOpenRef.current = gameplayOverlayOpen;
    if (gameplayOverlayOpen) {
      pressedKeysRef.current.clear();
    }
  }, [gameplayOverlayOpen]);
  useEffect(() => {
    onInteractWorldObjectRef.current = onInteractWorldObject;
  }, [onInteractWorldObject]);

  // Reset victory flag when user triggers Restart
  useEffect(() => {
    if (resetToken > 0) {
      victoryFiredRef.current = false;
      lastEventIdRef.current = 0;
      pressedKeysRef.current.clear();
      targetPanOffsetRef.current = { x: 0, z: 0 };
    }
  }, [resetToken]);

  const handleSaveBookmark = (slot: 1 | 2 | 3 | 4) => {
    const bm: CameraBookmark = {
      slot,
      panX: Math.round(targetPanOffsetRef.current.x * 100) / 100,
      panZ: Math.round(targetPanOffsetRef.current.z * 100) / 100,
      isoAngle: isoAngleIndexRef.current,
      orthoSize: Math.round(targetOrthoSizeRef.current * 10) / 10,
    };
    setBookmarks((prev) => {
      const next = { ...prev, [slot]: bm };
      try {
        window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    showToast(`Záložka kamery ${slot} uložena`);
  };

  const handleRecallBookmark = (slot: 1 | 2 | 3 | 4) => {
    const bm = bookmarks[slot];
    if (!bm) {
      showToast(`Záložka ${slot} je prázdná (Ctrl+${slot} uložit)`);
      return;
    }
    targetPanOffsetRef.current = clampPanOffset(bm.panX, bm.panZ);
    setIsoAngleIndex(bm.isoAngle);
    targetOrthoSizeRef.current = clampOrthoSize(bm.orthoSize);
    setOrthoSizeDisplay(clampOrthoSize(bm.orthoSize));
    showToast(`Záložka kamery ${slot} načtena`);
  };

  const handleFocusHome = () => {
    targetPanOffsetRef.current = { x: 0, z: 0 };
    targetOrthoSizeRef.current = ISO_ORTHO_SIZE_DEFAULT;
    setOrthoSizeDisplay(ISO_ORTHO_SIZE_DEFAULT);
    showToast('Kamera zaměřena na postavu');
  };

  const switchCameraView = (next: CameraViewMode, announce = true) => {
    const prev = cameraViewModeRef.current;
    if (next === prev) return;
    pendingViewSyncRef.current = { next, prev };
    cameraViewModeRef.current = next;
    setCameraViewMode(next);
    // Remember manual 3RD / 1ST choice indoors and outdoors so it persists smoothly
    lastOutdoorViewRef.current = next;
    if (next === 'iso' && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore pointer lock restrictions
      }
    }
    if (announce) {
      showToast(VIEW_MODE_LABELS[next]);
    }
  };

  useEffect(() => {
    return eventBus.on('camera:change', ({ mode }) => {
      switchCameraView(mode, true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cycleCameraViewRef = useRef<() => void>(() => {});
  const cycleCameraView = () => {
    const order: CameraViewMode[] = ['iso', 'third', 'first', 'orbit', 'follow', 'shoulder', 'dolly', 'freefly'];
    const cur = cameraViewModeRef.current;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    switchCameraView(next, true);
  };
  cycleCameraViewRef.current = cycleCameraView;

  // Global camera/build keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (studioDrawerRef.current !== 'none') return;

      // Bookmarks: Ctrl+1..4 save only in Build mode; Alt+1..4 recall read-only
      if (e.ctrlKey && buildModeRef.current && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleSaveBookmark(Number(e.key) as 1 | 2 | 3 | 4);
        return;
      }
      if (e.altKey && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleRecallBookmark(Number(e.key) as 1 | 2 | 3 | 4);
        return;
      }

      if ((e.code === 'KeyV' || e.key === 'v' || e.key === 'V') && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat) {
        if (gameModeRef.current === 'playing' && !buildModeRef.current) {
          e.preventDefault();
          cycleCameraView();
        }
        return;
      }

      if (e.key === 'z' || e.key === 'Z' || e.code === 'BracketLeft') {
        if (cameraViewModeRef.current !== 'iso' && gameModeRef.current === 'playing') return;
        setIsoAngleIndex((prev) => wrapIsoAngleIndex(prev - 1));
        return;
      }
      if (e.key === 'x' || e.key === 'X' || e.code === 'BracketRight') {
        if (cameraViewModeRef.current !== 'iso' && gameModeRef.current === 'playing') return;
        setIsoAngleIndex((prev) => wrapIsoAngleIndex(prev + 1));
        return;
      }
      if (e.code === 'Home') {
        e.preventDefault();
        handleFocusHome();
        return;
      }
      if (gameModeRef.current !== 'playing') return;

      if ((e.key === 'r' || e.key === 'R') && buildModeRef.current) {
        e.preventDefault();
        setBuildRotation((prev) => wrapIsoAngleIndex(prev + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookmarks]);

  // Mount Three.js renderer & scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth || 1280;
    const height = container.clientHeight || window.innerHeight || 720;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('data-testid', 'sandbox-canvas');

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    const scene = new THREE.Scene();
    // Luminous Czech autumn golden-hour aerial haze (clean foreground, warm amber-rose distance)
    const bgHex = 0x8f746b;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(0x91756b, 0.0062);

    // Clean standalone golden-hour PMREM IBL scene with crisp warm-key vs cool-sky contrast
    const pmrem = new THREE.PMREMGenerator(renderer);
    const giScene = new THREE.Scene();
    giScene.background = new THREE.Color(0x466692);
    const giSunGeo = new THREE.PlaneGeometry(18, 12);
    const giSunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.25, 1.0), side: THREE.DoubleSide });
    const giSunPanel = new THREE.Mesh(giSunGeo, giSunMat);
    giSunPanel.position.set(16.5, 7.6, 13.2);
    giSunPanel.lookAt(0, 0, 0);
    giScene.add(giSunPanel);
    const giSkyGeo = new THREE.PlaneGeometry(26, 26);
    const giSkyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.58, 0.92, 1.72), side: THREE.DoubleSide });
    const giSkyPanel = new THREE.Mesh(giSkyGeo, giSkyMat);
    giSkyPanel.position.set(-14, 12, -14);
    giSkyPanel.lookAt(0, 0, 0);
    giScene.add(giSkyPanel);
    const giHorizonGeo = new THREE.CylinderGeometry(30, 30, 14, 16, 1, true);
    const giHorizonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.98, 0.65, 0.42), side: THREE.BackSide });
    const giHorizon = new THREE.Mesh(giHorizonGeo, giHorizonMat);
    giHorizon.position.y = 1.5;
    giScene.add(giHorizon);
    const giGroundGeo = new THREE.PlaneGeometry(60, 60);
    const giGroundMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.52, 0.33, 0.22), side: THREE.DoubleSide });
    const giGround = new THREE.Mesh(giGroundGeo, giGroundMat);
    giGround.rotation.x = -Math.PI / 2;
    giGround.position.y = -4;
    giScene.add(giGround);
    const envTex = pmrem.fromScene(giScene, 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.6;
    giSunGeo.dispose();
    giSunMat.dispose();
    giSkyGeo.dispose();
    giSkyMat.dispose();
    giHorizonGeo.dispose();
    giHorizonMat.dispose();
    giGroundGeo.dispose();
    giGroundMat.dispose();
    pmrem.dispose();

    let currentOrthoSize = targetOrthoSizeRef.current;
    let currentElevation = ISO_PROJECTIONS[cameraSettingsRef.current.isoProjection].elevationRad;
    let currentIsoYaw = getIsometricYawRadians(isoAngleIndexRef.current);
    let lastSnappedIndex = isoAngleIndexRef.current;
    let lastPromptsHidden = false;
    const promptCache = new Map<string, { sx: number; sy: number; near: boolean; visible: boolean }>();
    const datasetCache = {
      blurTier: '',
      blurIntensity: '',
      avgFrameMs: '',
      isoTransitioning: '',
      snapCount: '',
      orthoSize: '',
    };
    const setDatasetIfChanged = (key: keyof typeof datasetCache, val: string) => {
      if (datasetCache[key] !== val) {
        datasetCache[key] = val;
        document.body.dataset[key] = val;
      }
    };
    const transitionEngine = new CameraTransitionEngine(currentIsoYaw);

    const aspect = width / Math.max(1, height);
    // Tighter near/far planes improve depth precision for isometric distance 32
    const camera = new THREE.OrthographicCamera(
      -currentOrthoSize * aspect,
      currentOrthoSize * aspect,
      currentOrthoSize,
      -currentOrthoSize,
      2,
      96
    );
    // Perspective camera (near 0.16 doubles 24-bit depth precision to prevent z-fighting flicker)
    const fpwCamera = new THREE.PerspectiveCamera(72, aspect, 0.16, 96);
    fpwCamera.rotation.order = 'YXZ';

    // Reusable pose buffers keep camera mode changes continuous without per-frame allocations.
    const cameraModeFromPosition = new THREE.Vector3();
    const cameraModeFromQuaternion = new THREE.Quaternion();
    const cameraModeTargetPosition = new THREE.Vector3();
    const cameraModeTargetQuaternion = new THREE.Quaternion();
    let cameraModeTransitionActive = false;
    let cameraModeTransitionElapsed = 0;
    let cameraModeTransitionDuration = 0.28;
    let cameraModeTransitionTarget: CameraViewMode = 'iso';

    const applyProjection = (size: number) => {
      const cw = container.clientWidth || window.innerWidth || 1280;
      const ch = container.clientHeight || window.innerHeight || 720;
      const asp = cw / Math.max(1, ch);
      camera.left = -size * asp;
      camera.right = size * asp;
      camera.top = size;
      camera.bottom = -size;
      camera.updateProjectionMatrix();
      fpwCamera.aspect = asp;
      fpwCamera.updateProjectionMatrix();
    };

    const raycastGround = (clientX: number, clientY: number, out: THREE.Vector3): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      _ndcVec.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndcVec.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      camera.updateMatrixWorld(true);
      _raycaster.setFromCamera(_ndcVec, camera);
      return _raycaster.ray.intersectPlane(_groundPlane, out) !== null;
    };

    _currentTarget.set(0.0, 1.35, -1.6);
    camera.position.set(
      _currentTarget.x + Math.sin(currentIsoYaw) * Math.cos(currentElevation) * ISO_DISTANCE,
      _currentTarget.y + Math.sin(currentElevation) * ISO_DISTANCE,
      _currentTarget.z + Math.cos(currentIsoYaw) * Math.cos(currentElevation) * ISO_DISTANCE
    );
    camera.lookAt(_currentTarget);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // Crisp golden-hour 3-point lighting rig with rich warm/cool separation
    const hemi = new THREE.HemisphereLight(0x9fcaff, 0x8d5a3b, 0.98);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffbb63, 2.95);
    keyLight.position.set(16.5, 8.6, 13.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 56;
    const sd = 19;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.03;
    keyLight.shadow.radius = 2.4;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0x6eaeff, 1.08);
    rimLight.position.set(-12, 7.8, -13);
    scene.add(rimLight);

    // Warm tungsten doorway bounce light spilling out from Panelák A South entrance
    const doorwayLumenLight = new THREE.PointLight(0xffa63d, 9.0, 14.5, 1.45);
    doorwayLumenLight.position.set(COURSE.building.doorXCenter, 2.1, COURSE.building.zMax + 1.0);
    scene.add(doorwayLumenLight);

    const atmosphere = createDuskAtmosphere();
    scene.add(atmosphere.group);

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const course = buildDemoCourse(maxAniso);
    scene.add(course.group);

    const livingWorld = createInitialLivingWorld();
    livingWorldRef.current = livingWorld;
    const livingVisuals = createLivingWorldVisuals(livingWorld);
    livingVisuals.sync(livingWorld);
    scene.add(livingVisuals.root);

    const combatSys = createCombatSystem(livingWorld);
    combatSysRef.current = combatSys;

    const vehicleSys = vehicleSysRef.current;
    const drivableCars = createDrivableCarsVisuals(vehicleSys);
    scene.add(drivableCars.root);

    const elevatorSys = elevatorSysRef.current;
    const aptVisuals = createApartmentsAndElevatorsVisuals(elevatorSys);
    scene.add(aptVisuals.root);
    let elevatorPanelDismissedFor = '';

    const syncElevatorHudNow = () => {
      const s = simRef.current;
      const nearHit = findNearestElevator(elevatorSys, s.x, s.y, s.z, 3.2);
      const near = nearHit?.elevator ?? null;
      const inside = elevatorSys.playerRidingBuildingId
        ? elevatorSys.elevators[elevatorSys.playerRidingBuildingId]
        : near && isPointInsideElevatorCab(near, s.x, s.z)
          ? near
          : null;
      const activeEl = inside ?? (near && near.buildingId !== elevatorPanelDismissedFor ? near : null);
      if (!near && !inside) elevatorPanelDismissedFor = '';
      const nearTallPanelak =
        Boolean(inside) ||
        (s.x > -24 && s.x < 24 && s.z > -16 && s.z < 12) ||
        elevatorSys.inspectFloorOverride !== null;
      const el = activeEl ?? elevatorSys.elevators.panelak_a;
      const bName = COURSE.buildings.find((b) => b.id === el.buildingId)?.name ?? el.buildingId;
      setElevatorHudSnap({
        active: Boolean(activeEl) && vehicleSys.controlMode === 'foot',
        buildingId: el.buildingId,
        buildingName: bName,
        currentFloor: el.currentFloor,
        displayFloor: Math.max(0, Math.min(2, Math.round(el.cabY / 3.5))),
        direction: el.direction,
        phase: el.phase,
        targetFloor: el.targetFloor,
        playerInsideCab: Boolean(inside),
        showCutawayToggle: nearTallPanelak && vehicleSys.controlMode === 'foot',
        inspectFloorOverride:
          elevatorSys.inspectFloorOverride && elevatorSys.inspectFloorOverride.buildingId === el.buildingId
            ? elevatorSys.inspectFloorOverride.floor
            : null,
      });
    };

    elevatorActionRef.current = {
      callFloor: (buildingId, floor) => {
        const s = simRef.current;
        const el = elevatorSys.elevators[buildingId];
        if (!el) return;
        const inside = isPointInsideElevatorCab(el, s.x, s.z);
        if (inside) {
          elevatorSys.playerRidingBuildingId = buildingId;
        }
        callElevator(elevatorSys, buildingId, floor);
        proceduralAudio.playUiSound('click');
        showToastRef.current(`Výtah → ${floor === 0 ? 'Přízemí' : `${floor}. patro`}`);
        syncElevatorHudNow();
      },
      setCutaway: (floor) => {
        const s = simRef.current;
        const nearHit = findNearestElevator(elevatorSys, s.x, s.y, s.z, 3.2);
        const targetBuildingId =
          elevatorSys.playerRidingBuildingId ??
          nearHit?.elevator.buildingId ??
          (s.x > 6 ? 'panelak_b' : 'panelak_a');
        elevatorSys.inspectFloorOverride = floor === null ? null : { buildingId: targetBuildingId, floor };
        proceduralAudio.playUiSound('click');
        syncElevatorHudNow();
      },
      dismissPanel: () => {
        const s = simRef.current;
        const nearHit = findNearestElevator(elevatorSys, s.x, s.y, s.z, 3.2);
        if (nearHit) elevatorPanelDismissedFor = nearHit.elevator.buildingId;
        syncElevatorHudNow();
      },
    };

    const syncVehicleHudNow = () => {
      const s = simRef.current;
      const pairedCar = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
      const near = vehicleSys.controlMode === 'foot' ? findNearestDrivableVehicle(vehicleSys, s.x, s.z, 4.4) : null;
      setVehicleHudSnap({
        selectedId: vehicleSys.selectedId,
        activeId: vehicleSys.activeId,
        controlMode: vehicleSys.controlMode,
        remoteOpen: vehicleSys.remoteOpen,
        pairedDistM: Math.hypot(pairedCar.x - s.x, pairedCar.z - s.z),
        nearCarName: near ? near.spec.name : null,
        nearCarId: near ? near.spec.id : null,
        car: { ...pairedCar },
        skills: { ...vehicleSys.skills },
      });
      onVehicleActiveChangeRef.current?.(vehicleSys.controlMode !== 'foot');
    };

    vehicleActionRef.current = {
      toggleRemote: () => {
        vehicleSys.remoteOpen = !vehicleSys.remoteOpen;
        proceduralAudio.playUiSound('click');
        syncVehicleHudNow();
      },
      selectVehicle: (id) => {
        vehicleSys.selectedId = id;
        const v = vehicleSys.vehicles[id];
        v.remoteSignalFlash = 0.7;
        proceduralAudio.playCarEvent('CarUnlock');
        showToastRef.current(`Spárováno: ${getVehicleSpec(id).name}`);
        syncVehicleHudNow();
      },
      enterExit: () => {
        const s = simRef.current;
        if (vehicleSys.controlMode === 'remote_rc') {
          vehicleSys.controlMode = 'foot';
          vehicleSys.activeId = null;
          proceduralAudio.playCarEvent('CarDoorClose');
          showToastRef.current('RC ovládání ukončeno');
          syncVehicleHudNow();
          return;
        }
        if (vehicleSys.controlMode === 'driving' && vehicleSys.activeId) {
          const v = vehicleSys.vehicles[vehicleSys.activeId];
          const exit = computeVehicleExitSpot(v);
          s.x = exit.x;
          s.z = exit.z;
          s.vx = 0;
          s.vz = 0;
          vehicleSys.controlMode = 'foot';
          vehicleSys.activeId = null;
          proceduralAudio.playCarEvent('CarDoorClose');
          proceduralAudio.updateEngine(0, 0, false, false);
          showToastRef.current('Vystoupil jsi z vozu');
          syncVehicleHudNow();
          return;
        }
        const near = findNearestDrivableVehicle(vehicleSys, s.x, s.z, 4.4);
        if (!near) return;
        if (near.vehicle.locked) {
          near.vehicle.locked = false;
          near.vehicle.remoteSignalFlash = 0.6;
          proceduralAudio.playCarEvent('CarUnlock');
        }
        vehicleSys.selectedId = near.spec.id;
        vehicleSys.activeId = near.spec.id;
        vehicleSys.controlMode = 'driving';
        vehicleSys.remoteOpen = false;
        near.vehicle.engineOn = true;
        near.vehicle.summonTarget = null;
        proceduralAudio.playCarEvent('CarDoorOpen');
        proceduralAudio.playCarEvent('CarEngineStart');
        showToastRef.current(`Řídíš: ${near.spec.name} · [E] vystoupit`);
        syncVehicleHudNow();
      },
      toggleLock: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.locked = !v.locked;
        v.remoteSignalFlash = 0.8;
        proceduralAudio.playCarEvent(v.locked ? 'CarLock' : 'CarUnlock');
        showToastRef.current(v.locked ? 'Vůz zamčen' : 'Vůz odemčen');
        syncVehicleHudNow();
      },
      toggleEngine: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.engineOn = !v.engineOn;
        v.remoteSignalFlash = 0.5;
        proceduralAudio.playCarEvent(v.engineOn ? 'CarEngineStart' : 'CarDoorClose');
        showToastRef.current(v.engineOn ? 'Motor nastartován' : 'Motor vypnut');
        syncVehicleHudNow();
      },
      cycleHeadlights: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.headlights = ((v.headlights + 1) % 3) as 0 | 1 | 2;
        proceduralAudio.playUiSound('click');
        showToastRef.current(v.headlights === 0 ? 'Světla: vypnuto' : v.headlights === 1 ? 'Světla: potkávací' : 'Světla: dálková');
        syncVehicleHudNow();
      },
      toggleHazards: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.hazards = !v.hazards;
        proceduralAudio.playUiSound('click');
        syncVehicleHudNow();
      },
      horn: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.remoteSignalFlash = 0.45;
        proceduralAudio.playCarEvent('CarHorn');
        showToastRef.current('BEEP! BEEP!');
      },
      toggleRc: () => {
        if (vehicleSys.controlMode === 'remote_rc') {
          vehicleSys.controlMode = 'foot';
          vehicleSys.activeId = null;
          proceduralAudio.updateEngine(0, 0, false, false);
          showToastRef.current('RC ovládání ukončeno');
        } else {
          const v = vehicleSys.vehicles[vehicleSys.selectedId];
          v.engineOn = true;
          v.locked = false;
          vehicleSys.activeId = v.id;
          vehicleSys.controlMode = 'remote_rc';
          vehicleSys.remoteOpen = false;
          proceduralAudio.playCarEvent('CarEngineStart');
          showToastRef.current(`RC režim aktivní · ${getVehicleSpec(v.id).name}`);
        }
        syncVehicleHudNow();
      },
      summon: () => {
        const s = simRef.current;
        const v = vehicleSys.vehicles[vehicleSys.selectedId];
        v.summonTarget = { x: s.x, z: Math.min(6.2, Math.max(2.6, s.z + 2.8)) };
        v.engineOn = true;
        v.locked = false;
        v.hazards = true;
        proceduralAudio.playCarEvent('CarUnlock');
        showToastRef.current(`${getVehicleSpec(v.id).name} míří k tobě!`);
        syncVehicleHudNow();
      },
      repair: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.condition = 100;
        v.boostCharge = 100;
        proceduralAudio.playCarEvent('CarRepaired');
        particles.spawnBurst(v.x, v.y + 0.9, v.z, 14, 0x78d892, 2.2, 0.45, 0.9, 2.6);
        showToastRef.current('Vůz opraven a nitro doplněno!');
        syncVehicleHudNow();
      },
      toggleDriftAssist: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.driftAssist = !v.driftAssist;
        proceduralAudio.playUiSound('click');
        syncVehicleHudNow();
      },
      toggleAbs: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.absEnabled = !v.absEnabled;
        proceduralAudio.playUiSound('click');
        syncVehicleHudNow();
      },
      toggleTc: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        v.tcEnabled = !v.tcEnabled;
        proceduralAudio.playUiSound('click');
        syncVehicleHudNow();
      },
      resetToRoad: () => {
        const v = vehicleSys.vehicles[vehicleSys.activeId ?? vehicleSys.selectedId];
        resetVehicleToRoad(v);
        proceduralAudio.playUiSound('confirm');
        showToastRef.current('Vůz vrácen na vozovku');
        syncVehicleHudNow();
      },
      startMode: (nextMode) => {
        const evts = startDriveChallenge(vehicleSys, nextMode);
        for (const e of evts) {
          proceduralAudio.playCarEvent(e.tag);
          if (e.text) showToastRef.current(e.text);
        }
        syncVehicleHudNow();
      },
    };

    // Reusable zero-GC player proxy for living-world collision resolution
    const livingPlayerProxy: LivingPlayerRef = {
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vz: 0,
      yaw: 0,
      isIndoor: false,
      cameraTrauma: 0,
      onKnockdown: () => {
        const s = simRef.current;
        if (s.activeState !== 'Knockdown') {
          s.previousState = s.activeState;
          s.activeState = 'Knockdown';
          s.stateTime = 0;
          s.activeClipId = null;
          s.activeClipDuration = 1.15;
          s.activeClipLoop = false;
          s.hitstopTimer = 0.08;
        }
      },
    };

    const factory = createFactoryBuilderVisuals();
    scene.add(factory.root);

    const rig = createHumanoidRig();
    scene.add(rig.root);

    const wearables = createWearableAttachments(rig);
    const worldObjVisuals = createWorldInteractableMeshes();
    scene.add(worldObjVisuals.root);
    let emberAccum = 0;

    const onionSkin = createOnionSkinTrail();
    scene.add(onionSkin.group);

    if (exportGlbTriggerRef) {
      exportGlbTriggerRef.current = async () => {
        await exportObjectToGlb(rig.root, 'movement-animset-character');
      };
    }

    // Keep crisp aliased geometry (antialias: false on renderer) with clean default texture filtering

    const particles = new ParticlePool();
    particlesRef.current = particles;
    scene.add(particles.mesh);

    const shadowTex = createContactShadowTexture();
    const contactShadowGeo = new THREE.CircleGeometry(0.64, 10);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    scene.add(contactShadow);

    const gizmoGroup = new THREE.Group();
    const sphereGizmoGeo = new THREE.SphereGeometry(0.2, 8, 6);
    const sphereGizmoMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
    });
    const sphereGizmo = new THREE.Mesh(sphereGizmoGeo, sphereGizmoMat);
    gizmoGroup.add(sphereGizmo);

    const arrowHelper = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0.08, 0),
      0.8,
      0xf59e0b,
      0.22,
      0.14
    );
    gizmoGroup.add(arrowHelper);
    scene.add(gizmoGroup);

    // Click-to-move ground target ring (warm amber concentric marker)
    const targetMarkerGroup = new THREE.Group();
    const targetRingOuterGeo = new THREE.RingGeometry(0.32, 0.42, 28);
    const targetRingInnerGeo = new THREE.RingGeometry(0.08, 0.14, 20);
    const targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xf2a22a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const targetRingOuter = new THREE.Mesh(targetRingOuterGeo, targetRingMat);
    targetRingOuter.rotation.x = -Math.PI / 2;
    const targetRingInner = new THREE.Mesh(targetRingInnerGeo, targetRingMat);
    targetRingInner.rotation.x = -Math.PI / 2;
    targetMarkerGroup.add(targetRingOuter, targetRingInner);
    targetMarkerGroup.visible = false;
    scene.add(targetMarkerGroup);

    const postPipeline = isSoftwareGl
      ? null
      : createPostPipeline(
          renderer,
          scene,
          camera,
          width,
          height,
          renderer.getPixelRatio(),
          [atmosphere.group, onionSkin.group, contactShadow, gizmoGroup, particles.mesh]
        );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer interaction state: MMB/RMB pan + build picking + L-shape belt drag + multi-touch pinch/pan + FPW look
    let isPanning = false;
    let panLastX = 0;
    let panLastY = 0;
    let hoverWorldX = 0;
    let hoverWorldZ = 0;
    let hasHoverWorld = false;
    let beltDragStart: GridCell | null = null;
    let lastReportedCellKey = '';
    let clickMoveTarget: { x: number; z: number; sprint: boolean; stuckTimer: number; lastDist: number } | null = null;
    let pendingClickStart: { x: number; y: number; shift: boolean; time: number } | null = null;
    let lastClickGoalTime = 0;
    const activeTouches = new Map<number, { x: number; y: number }>();
    let lastPinchDist: number | null = null;
    let lastTouchMid: { x: number; y: number } | null = null;
    let touchTapStart: { x: number; y: number; moved: boolean } | null = null;
    // Perspective camera look state (shared by 3RD chase & 1ST FPW views, indoors & outdoors)
    let wasIndoor = false;
    let fpwYaw = 0;
    let fpwPitch = -0.04;
    let thirdCamDist = 5.4;
    let thirdCamInitialized = false;
    let orbitYaw = 0.65;
    let orbitPitch = -0.34;
    let orbitDist = 6.2;
    let dollyAngle = 0;
    const freeflyPos = new THREE.Vector3(0, 4.5, 11);
    let freeflyInitialized = false;
    let isFpwDragging = false;
    let fpwDragLastX = 0;
    let fpwDragLastY = 0;
    let lastAppliedEnvKey = '';
    let currentExposure = 1.08;
    let perfAccum = 0;
    let perfFrames = 0;
    const isLookViewActive = () =>
      cameraViewModeRef.current !== 'iso' &&
      !buildModeRef.current &&
      gameModeRef.current === 'playing' &&
      studioDrawerRef.current === 'none';
    const releasePointerLockIfOwned = () => {
      try {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
      } catch {
        // ignore pointer lock restrictions in embedded frames
      }
    };
    const safeSetPointerCapture = (el: Element | null, pointerId: number) => {
      if (!el || typeof el.setPointerCapture !== 'function') return;
      try {
        if (document.pointerLockElement) return;
        el.setPointerCapture(pointerId);
      } catch {
        // ignore InvalidStateError / NotFoundError for inactive, synthetic, or pointer-locked pointers
      }
    };
    const safeReleasePointerCapture = (el: Element | null, pointerId: number) => {
      if (!el || typeof el.releasePointerCapture !== 'function') return;
      try {
        if (el.hasPointerCapture?.(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore if capture was never acquired or already released by browser
      }
    };

    const applyScreenPanDelta = (dxPx: number, dyPx: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const worldPerPx = (currentOrthoSize * 2) / Math.max(1, rect.height);
      const screenRightWorldX = Math.cos(currentIsoYaw);
      const screenRightWorldZ = -Math.sin(currentIsoYaw);
      const sinE = Math.max(0.35, Math.sin(currentElevation));
      const screenUpWorldX = -Math.sin(currentIsoYaw) / sinE;
      const screenUpWorldZ = -Math.cos(currentIsoYaw) / sinE;

      const nextPanX =
        targetPanOffsetRef.current.x - dxPx * worldPerPx * screenRightWorldX + dyPx * worldPerPx * screenUpWorldX;
      const nextPanZ =
        targetPanOffsetRef.current.z - dxPx * worldPerPx * screenRightWorldZ + dyPx * worldPerPx * screenUpWorldZ;
      targetPanOffsetRef.current = clampPanOffset(nextPanX, nextPanZ);
    };

    const getBuildTargetCell = (clientX: number, clientY: number, shiftFree: boolean): GridCell | null => {
      if (!raycastGround(clientX, clientY, _hitVec)) return null;
      if (shiftFree) {
        return { x: Math.round(_hitVec.x * 10) / 10, z: Math.round(_hitVec.z * 10) / 10 };
      }
      return snapToGrid(_hitVec.x, _hitVec.z, 1);
    };

    const removeBuildingAt = (x: number, z: number) => {
      const current = placedBuildingsRef.current;
      const idx = current.findIndex((b) => Math.abs(b.x - x) < 0.65 && Math.abs(b.z - z) < 0.65);
      if (idx >= 0) {
        const next = [...current];
        next.splice(idx, 1);
        setPlacedBuildings(next);
        proceduralAudio.playEvent('ButtonPressed');
      }
    };

    const placeBuildingAt = (cell: GridCell) => {
      const blocked = isCellOccupied(cell.x, cell.z, placedBuildingsRef.current, STATIC_BUILD_OBSTACLES);
      if (!blocked) {
        const newB: PlacedBuilding = {
          id: `b_${nextBuildingIdRef.current++}`,
          kind: buildItemRef.current,
          x: cell.x,
          z: cell.z,
          rotationIndex: buildRotationRef.current,
        };
        setPlacedBuildings((prev) => [...prev, newB]);
        proceduralAudio.playEvent('ItemAttached');
      } else {
        proceduralAudio.playEvent('PunchHit_L');
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      proceduralAudio.unlock();
      if (studioDrawerRef.current !== 'none') return;

      // Multi-touch gesture tracking (2-finger pinch zoom + pan; 1-finger tap/pan in Build mode)
      if (e.pointerType === 'touch') {
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        safeSetPointerCapture(renderer.domElement, e.pointerId);
        if (activeTouches.size === 2) {
          const pts = Array.from(activeTouches.values());
          lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          lastTouchMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
          touchTapStart = null;
        } else if (activeTouches.size === 1) {
          lastPinchDist = null;
          lastTouchMid = { x: e.clientX, y: e.clientY };
          touchTapStart = { x: e.clientX, y: e.clientY, moved: false };
        }
        return;
      }

      // In 3RD / 1ST perspective view, left/right drag (plus optional pointer lock) looks around
      if (isLookViewActive() && (e.button === 0 || e.button === 2)) {
        e.preventDefault();
        isFpwDragging = true;
        fpwDragLastX = e.clientX;
        fpwDragLastY = e.clientY;
        if (e.button === 0 && document.pointerLockElement !== renderer.domElement) {
          let lockAttempted = false;
          try {
            const maybePromise = renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
            lockAttempted = Boolean(maybePromise);
            maybePromise?.catch?.(() => {
              // iframe or browser cooldown may reject pointer lock; drag fallback still works seamlessly
            });
          } catch {
            // iframe may reject pointer lock; drag fallback still works seamlessly
          }
          if (!lockAttempted) {
            safeSetPointerCapture(renderer.domElement, e.pointerId);
          }
        } else {
          safeSetPointerCapture(renderer.domElement, e.pointerId);
        }
        return;
      }

      // Middle mouse OR right mouse (outside build mode) starts smooth camera pan
      if (e.button === 1 || (e.button === 2 && !buildModeRef.current)) {
        e.preventDefault();
        isPanning = true;
        panLastX = e.clientX;
        panLastY = e.clientY;
        safeSetPointerCapture(renderer.domElement, e.pointerId);
        return;
      }

      if (!buildModeRef.current) {
        if (e.button === 0 && gameModeRef.current === 'playing' && studioDrawerRef.current === 'none' && !gameplayOverlayOpenRef.current) {
          pendingClickStart = { x: e.clientX, y: e.clientY, shift: e.shiftKey, time: performance.now() };
        }
        return;
      }
      if (gameModeRef.current !== 'playing') return;

      const cell = getBuildTargetCell(e.clientX, e.clientY, e.shiftKey);
      if (!cell) return;

      if (e.button === 2) {
        e.preventDefault();
        removeBuildingAt(cell.x, cell.z);
        return;
      }

      if (e.button === 0) {
        if (buildItemRef.current === 'belt') {
          beltDragStart = snapToGrid(cell.x, cell.z, 1);
        } else {
          placeBuildingAt(cell);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouches.size === 2) {
          const pts = Array.from(activeTouches.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
          if (lastPinchDist !== null && dist > 12) {
            const nextSize = clampOrthoSize(targetOrthoSizeRef.current * (lastPinchDist / dist));
            targetOrthoSizeRef.current = nextSize;
            setOrthoSizeDisplay(Math.round(nextSize * 10) / 10);
          }
          if (lastTouchMid !== null) {
            applyScreenPanDelta(mid.x - lastTouchMid.x, mid.y - lastTouchMid.y);
          }
          lastPinchDist = dist;
          lastTouchMid = mid;
          return;
        }
        if (activeTouches.size === 1 && lastTouchMid !== null) {
          const dx = e.clientX - lastTouchMid.x;
          const dy = e.clientY - lastTouchMid.y;
          if (touchTapStart && Math.hypot(e.clientX - touchTapStart.x, e.clientY - touchTapStart.y) > 10) {
            touchTapStart.moved = true;
          }
          if (isLookViewActive()) {
            fpwYaw -= dx * 0.0055;
            const minP = cameraViewModeRef.current === 'third' ? -0.78 : -1.25;
            const maxP = cameraViewModeRef.current === 'third' ? 0.32 : 1.25;
            fpwPitch = Math.max(minP, Math.min(maxP, fpwPitch - dy * 0.0045));
          } else if (touchTapStart?.moved || !buildModeRef.current) {
            applyScreenPanDelta(dx, dy);
          }
          lastTouchMid = { x: e.clientX, y: e.clientY };
        }
        return;
      }

      // Perspective look via pointer lock OR click-drag fallback with sensitivity + acceleration curve
      if (isLookViewActive()) {
        const ml = mouseLookRef.current;
        const accelFactor = (delta: number) => {
          const mag = Math.abs(delta);
          return ml.acceleration > 0 ? 1 + Math.min(1.6, mag * 0.04) * ml.acceleration : 1;
        };
        const ySign = ml.invertY ? -1 : 1;
        const isOrbitLike = cameraViewModeRef.current === 'orbit';
        const minP = cameraViewModeRef.current === 'third' || cameraViewModeRef.current === 'shoulder' ? -0.78 : -1.25;
        const maxP = cameraViewModeRef.current === 'third' || cameraViewModeRef.current === 'shoulder' ? 0.32 : 1.25;
        if (document.pointerLockElement === renderer.domElement) {
          const dx = e.movementX * ml.sensitivity * accelFactor(e.movementX);
          const dy = e.movementY * ml.sensitivity * accelFactor(e.movementY) * ySign;
          if (isOrbitLike) {
            orbitYaw -= dx * 0.0032;
            orbitPitch = Math.max(-1.05, Math.min(0.18, orbitPitch - dy * 0.0028));
          } else {
            fpwYaw -= dx * 0.0028;
            fpwPitch = Math.max(minP, Math.min(maxP, fpwPitch - dy * 0.0024));
          }
          return;
        }
        if (isFpwDragging) {
          const rawDx = e.clientX - fpwDragLastX;
          const rawDy = e.clientY - fpwDragLastY;
          fpwDragLastX = e.clientX;
          fpwDragLastY = e.clientY;
          const dx = rawDx * ml.sensitivity * accelFactor(rawDx);
          const dy = rawDy * ml.sensitivity * accelFactor(rawDy) * ySign;
          if (isOrbitLike) {
            orbitYaw -= dx * 0.0056;
            orbitPitch = Math.max(-1.05, Math.min(0.18, orbitPitch - dy * 0.0046));
          } else {
            fpwYaw -= dx * 0.0048;
            fpwPitch = Math.max(minP, Math.min(maxP, fpwPitch - dy * 0.0042));
          }
          return;
        }
      }

      if (isPanning) {
        const dxPx = e.clientX - panLastX;
        const dyPx = e.clientY - panLastY;
        panLastX = e.clientX;
        panLastY = e.clientY;
        applyScreenPanDelta(dxPx, dyPx);
        return;
      }

      if (buildModeRef.current && raycastGround(e.clientX, e.clientY, _hitVec)) {
        hasHoverWorld = true;
        hoverWorldX = _hitVec.x;
        hoverWorldZ = _hitVec.z;
        const cell = e.shiftKey
          ? { x: Math.round(_hitVec.x * 10) / 10, z: Math.round(_hitVec.z * 10) / 10 }
          : snapToGrid(_hitVec.x, _hitVec.z, 1);
        const key = `${cell.x},${cell.z}`;
        if (key !== lastReportedCellKey) {
          lastReportedCellKey = key;
          setHoverCell(cell);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        if (
          activeTouches.size === 1 &&
          touchTapStart &&
          !touchTapStart.moved &&
          buildModeRef.current &&
          gameModeRef.current === 'playing'
        ) {
          const cell = getBuildTargetCell(e.clientX, e.clientY, false);
          if (cell) {
            placeBuildingAt(cell);
          }
        }
        activeTouches.delete(e.pointerId);
        if (activeTouches.size < 2) lastPinchDist = null;
        if (activeTouches.size === 0) {
          lastTouchMid = null;
          touchTapStart = null;
        }
        safeReleasePointerCapture(renderer.domElement, e.pointerId);
        return;
      }

      if (isFpwDragging && (e.button === 0 || e.button === 2)) {
        isFpwDragging = false;
        safeReleasePointerCapture(renderer.domElement, e.pointerId);
        return;
      }

      if (isPanning && (e.button === 1 || e.button === 2)) {
        isPanning = false;
        safeReleasePointerCapture(renderer.domElement, e.pointerId);
        return;
      }
      if (pendingClickStart && e.button === 0) {
        const start = pendingClickStart;
        pendingClickStart = null;
        const movedPx = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        if (
          movedPx < 8 &&
          !buildModeRef.current &&
          !isLookViewActive() &&
          gameModeRef.current === 'playing' &&
          studioDrawerRef.current === 'none' &&
          !gameplayOverlayOpenRef.current &&
          raycastGround(e.clientX, e.clientY, _hitVec)
        ) {
          const clampedX = Math.max(-22.2, Math.min(22.2, _hitVec.x));
          const clampedZ = Math.max(-18.2, Math.min(18.2, _hitVec.z));
          const dist = Math.hypot(clampedX - simRef.current.x, clampedZ - simRef.current.z);
          const now = performance.now();
          const isDbl = now - lastClickGoalTime < 340;
          lastClickGoalTime = now;
          if (dist > 0.25) {
            const sprint = start.shift || isDbl || dist > 5.5;
            clickMoveTarget = { x: clampedX, z: clampedZ, sprint, stuckTimer: 0, lastDist: dist };
            const gy = getBaseGroundHeight(clampedX, clampedZ).height;
            targetMarkerGroup.position.set(clampedX, gy + 0.032, clampedZ);
            targetMarkerGroup.visible = true;
            proceduralAudio.unlock();
            proceduralAudio.playUiSound('click');
          } else {
            clickMoveTarget = null;
            targetMarkerGroup.visible = false;
          }
        }
      }
      if (beltDragStart && e.button === 0 && buildModeRef.current) {
        const endCell = getBuildTargetCell(e.clientX, e.clientY, false) ?? beltDragStart;
        const path = computeManhattanBeltPath(beltDragStart, endCell, buildRotationRef.current);
        const additions: PlacedBuilding[] = [];
        const existing = placedBuildingsRef.current;
        for (const p of path) {
          if (!isCellOccupied(p.x, p.z, [...existing, ...additions], STATIC_BUILD_OBSTACLES)) {
            additions.push({
              id: `b_${nextBuildingIdRef.current++}`,
              kind: 'belt',
              x: p.x,
              z: p.z,
              rotationIndex: p.rotationIndex,
            });
          }
        }
        if (additions.length > 0) {
          setPlacedBuildings((prev) => [...prev, ...additions]);
          proceduralAudio.playEvent('LeverToggled');
        }
        beltDragStart = null;
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        activeTouches.delete(e.pointerId);
        lastPinchDist = null;
        lastTouchMid = null;
        touchTapStart = null;
      }
      isPanning = false;
      isFpwDragging = false;
      safeReleasePointerCapture(renderer.domElement, e.pointerId);
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (buildModeRef.current || isLookViewActive() || studioDrawerRef.current !== 'none') return;
      if (gameModeRef.current === 'playing' && !gameplayOverlayOpenRef.current) {
        // In gameplay, double-click sprints to the clicked destination instead of panning away
        if (raycastGround(e.clientX, e.clientY, _hitVec)) {
          const clampedX = Math.max(-22.2, Math.min(22.2, _hitVec.x));
          const clampedZ = Math.max(-18.2, Math.min(18.2, _hitVec.z));
          const dist = Math.hypot(clampedX - simRef.current.x, clampedZ - simRef.current.z);
          if (dist > 0.25) {
            clickMoveTarget = { x: clampedX, z: clampedZ, sprint: true, stuckTimer: 0, lastDist: dist };
            const gy = getBaseGroundHeight(clampedX, clampedZ).height;
            targetMarkerGroup.position.set(clampedX, gy + 0.032, clampedZ);
            targetMarkerGroup.visible = true;
          }
        }
        return;
      }
      if (raycastGround(e.clientX, e.clientY, _hitVec)) {
        const s = simRef.current;
        const targetX = _hitVec.x - s.x * 0.72;
        const targetZ = _hitVec.z - (s.z * 0.72 - 1.1);
        targetPanOffsetRef.current = clampPanOffset(targetX, targetZ);
        showToast('Kamera zaměřena na bod');
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (buildModeRef.current || isPanning || isFpwDragging || isLookViewActive()) {
        e.preventDefault();
      }
    };

    // Zoom-to-Cursor in ISO, chase-distance zoom in 3RD
    const onWheel = (e: WheelEvent) => {
      if (studioDrawerRef.current !== 'none') return;
      if ((cameraViewModeRef.current === 'first' || cameraViewModeRef.current === 'dolly') && !buildModeRef.current) return;
      if ((cameraViewModeRef.current === 'third' || cameraViewModeRef.current === 'shoulder' || cameraViewModeRef.current === 'follow') && !buildModeRef.current) {
        e.preventDefault();
        thirdCamDist = Math.max(2.2, Math.min(10.5, thirdCamDist + (e.deltaY > 0 ? 0.55 : -0.55)));
        return;
      }
      if (cameraViewModeRef.current === 'orbit' && !buildModeRef.current) {
        e.preventDefault();
        orbitDist = Math.max(2.6, Math.min(18, orbitDist + (e.deltaY > 0 ? 0.75 : -0.75)));
        return;
      }
      e.preventDefault();

      const hasBefore = raycastGround(e.clientX, e.clientY, _hitVec);
      const beforeX = _hitVec.x;
      const beforeZ = _hitVec.z;

      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      const nextSize = clampOrthoSize(targetOrthoSizeRef.current * factor);
      targetOrthoSizeRef.current = nextSize;
      // Instant projection probe for exact cursor world compensation
      const prevSize = currentOrthoSize;
      applyProjection(nextSize);
      if (hasBefore && raycastGround(e.clientX, e.clientY, _hitVec)) {
        const delta = computeZoomToCursorDelta(beforeX, beforeZ, _hitVec.x, _hitVec.z);
        targetPanOffsetRef.current = clampPanOffset(
          targetPanOffsetRef.current.x + delta.dx,
          targetPanOffsetRef.current.z + delta.dz
        );
      }
      applyProjection(prevSize);

      setOrthoSizeDisplay(Math.round(nextSize * 10) / 10);
    };

    // Keyboard input tracking on window
    const pressedKeys = pressedKeysRef.current;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      proceduralAudio.unlock();
      if (gameModeRef.current !== 'playing' || studioDrawerRef.current !== 'none' || gameplayOverlayOpenRef.current) return;

      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      const kb = keyBindingsRef.current;
      if (!pressedKeys.has(code)) {
        if (code === 'KeyU') {
          vehicleActionRef.current.toggleRemote();
          return;
        }
        if (code === 'KeyL') {
          vehicleActionRef.current.cycleHeadlights();
          return;
        }
        if (code === 'KeyH') {
          vehicleActionRef.current.toggleHazards();
          return;
        }
        if (code === 'KeyK') {
          vehicleActionRef.current.horn();
          return;
        }
        if (code === 'KeyR' && vehicleSysRef.current.controlMode !== 'foot') {
          vehicleActionRef.current.resetToRoad();
          return;
        }
        if (code === 'Escape' && vehicleSysRef.current.remoteOpen) {
          vehicleActionRef.current.toggleRemote();
          return;
        }
        if (code === kb.jump || code === 'Space') pendingActionRef.current.jump = true;
        if (code === kb.interact) pendingActionRef.current.interact = true;
        if (code === kb.attack) pendingActionRef.current.attack = true;
        if (code === kb.crouch) pendingActionRef.current.crouch = true;
      }
      pressedKeys.add(code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
    };
    const onBlur = () => {
      pressedKeys.clear();
      isPanning = false;
      isFpwDragging = false;
      beltDragStart = null;
      releasePointerLockIfOwned();
    };
    const onVisibility = () => {
      if (document.hidden) {
        pressedKeys.clear();
        isPanning = false;
        isFpwDragging = false;
        beltDragStart = null;
        releasePointerLockIfOwned();
      }
    };
    const onPointerUnlock = () => proceduralAudio.unlock();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerdown', onPointerUnlock, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('visibilitychange', onVisibility);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth || 1280;
      const h = container.clientHeight || window.innerHeight || 720;
      applyProjection(currentOrthoSize);
      renderer.setSize(w, h);
      postPipeline?.setSize(w, h, renderer.getPixelRatio());
    });
    ro.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let hudAccum = 0;
    let tourTime = 0;
    let lastIndoorActive = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function processEvents(s: LocomotionState) {
      if (s.events.length === 0) return;
      const newest = s.events[0];
      if (newest.id <= lastEventIdRef.current) return;
      lastEventIdRef.current = newest.id;
      const tag = newest.tag;
      proceduralAudio.playEvent(tag, s.surfaceName);
      const allowFx = !reducedEffectsRef.current;

      if (tag === 'PunchHit_L' || tag === 'PunchHit_R') {
        const hitX = s.x - Math.sin(s.yaw) * 0.85;
        const hitZ = s.z - Math.cos(s.yaw) * 0.85;
        if (allowFx) particles.spawnBurst(hitX, s.y + 1.15, hitZ, 12, 0xf59e0b, 2.8, 0.35, 1.0, 4.5);
        if (allowFx && inputDeviceRef.current === 'gamepad') triggerGamepadRumble(0.55, 110);
        const punchEvt = handleLivingPunch(livingWorld, hitX, hitZ);
        if (punchEvt) {
          proceduralAudio.playEvent(punchEvt.tag, s.surfaceName);
          if (allowFx) particles.spawnBurst(punchEvt.x, punchEvt.y, punchEvt.z, 10, 0xfbbf24, 2.4, 0.4, 0.9, 3.6);
          if (punchEvt.text) showToastRef.current(punchEvt.text);
        }
      } else if (tag === 'LandImpact') {
        if (allowFx) particles.spawnBurst(s.x, s.y + 0.05, s.z, 10, 0xdbe4ee, 2.1, 0.42, 1.25, 3.8);
        if (allowFx && inputDeviceRef.current === 'gamepad') triggerGamepadRumble(0.28, 70);
      } else if (tag === 'JumpTakeoff') {
        if (allowFx) particles.spawnBurst(s.x, s.y + 0.05, s.z, 6, 0xdbe4ee, 1.4, 0.34, 0.9, 3.2);
      } else if (tag === 'SlideStart') {
        if (allowFx) particles.spawnBurst(s.x, s.y + 0.06, s.z, 10, 0xcbd5e1, 1.8, 0.5, 1.15, 2.4);
      } else if (tag.startsWith('Footstep') || tag.startsWith('StairStep')) {
        if (allowFx) particles.spawnBurst(s.x, s.y + 0.04, s.z, 3, 0xdce4ed, 0.85, 0.28, 0.65, 2.2);
      } else if (tag === 'BodyImpactGround') {
        if (allowFx) particles.spawnBurst(s.x, s.y + 0.08, s.z, 14, 0xdbe4ee, 2.4, 0.5, 1.35, 4.2);
        if (inputDeviceRef.current === 'gamepad') triggerGamepadRumble(0.7, 160);
      } else if (tag === 'ButtonPressed' || tag === 'LeverToggled' || tag === 'ItemAttached' || tag.startsWith('DoorSwing')) {
        particles.spawnBurst(s.x - Math.sin(s.yaw) * 0.65, s.y + 0.95, s.z - Math.cos(s.yaw) * 0.65, 8, 0xf59e0b, 1.6, 0.38, 0.8, 2.5);
      }
    }

    function syncVisuals(dt: number, camDt: number) {
      const s = simRef.current;
      const cfg = configRef.current;
      const camCfg = cameraSettingsRef.current;
      const mode = gameModeRef.current;

      const indoorActive = s.isIndoor && mode !== 'title' && studioDrawerRef.current === 'none';
      proceduralAudio.setIndoor(indoorActive);

      // Sync camera mode automatically on entering/exiting buildings (users can still override anytime with V or buttons)
      if (indoorActive !== wasIndoor) {
        wasIndoor = indoorActive;
        if (indoorActive) {
          lastOutdoorViewRef.current = cameraViewModeRef.current;
          if (cameraViewModeRef.current === 'iso') {
            pendingViewSyncRef.current = { next: 'first', prev: 'iso' };
            cameraViewModeRef.current = 'first';
            setCameraViewMode('first');
            document.body.dataset.viewMode = 'fpw';
            showToastRef.current('Interiér · Pohled z první osoby (V = přepnout)');
            onSubtitleCueRef.current?.({ speaker: 'Prostředí', text: 'Vstoupili jste do interiéru. Stiskem V můžete kdykoli změnit úhel kamery.' });
          }
        } else {
          const restore = lastOutdoorViewRef.current;
          if (cameraViewModeRef.current !== restore) {
            pendingViewSyncRef.current = { next: restore, prev: cameraViewModeRef.current };
            cameraViewModeRef.current = restore;
            setCameraViewMode(restore);
            document.body.dataset.viewMode = restore === 'first' ? 'fpw' : restore;
          }
          if (restore === 'iso') {
            isFpwDragging = false;
            releasePointerLockIfOwned();
            showToastRef.current('Exteriér · Izometrická kamera (V = přepnout)');
            onSubtitleCueRef.current?.({ speaker: 'Prostředí', text: 'Jste zpět na sídlišti. Prozkoumejte světla, postavy i všechny režimy kamery.' });
          }
        }
      }

      const pendingSync = pendingViewSyncRef.current;
      if (pendingSync) {
        pendingViewSyncRef.current = null;

        // Snapshot the actually visible camera before switching projection rigs.
        const sourceCamera = pendingSync.prev === 'iso' ? camera : fpwCamera;
        cameraModeFromPosition.copy(sourceCamera.position);
        cameraModeFromQuaternion.copy(sourceCamera.quaternion);
        cameraModeTransitionElapsed = 0;
        cameraModeTransitionDuration = Math.max(
          0.16,
          Math.min(0.7, cameraSettingsRef.current.transition.duration || 0.28)
        );
        cameraModeTransitionTarget = pendingSync.next;
        cameraModeTransitionActive = true;

        if (pendingSync.next === 'iso') {
          isFpwDragging = false;
          releasePointerLockIfOwned();
        } else {
          if (pendingSync.prev === 'iso') {
            fpwYaw = s.yaw;
          }
          fpwPitch = pendingSync.next === 'third' ? -0.24 : -0.04;
          isPanning = false;
          thirdCamInitialized = false;
          if (pendingSync.next === 'orbit') {
            orbitYaw = s.yaw + 0.55;
            orbitPitch = -0.32;
          }
          if (pendingSync.next === 'freefly') {
            freeflyInitialized = false;
          }
        }
      }

      const effectiveView: CameraViewMode =
        mode === 'title' || studioDrawerRef.current !== 'none' || buildModeRef.current
          ? 'iso'
          : cameraViewModeRef.current;
      const isPerspectiveView = effectiveView !== 'iso';
      const isFirstPersonView = effectiveView === 'first';
      if (!document.body.dataset.viewMode) {
        document.body.dataset.viewMode = effectiveView === 'first' ? 'fpw' : effectiveView;
      }

      // Step living sídliště world + resolve player/NPC/pet/car collisions before syncing visuals
      stepLivingWorld(livingWorld, s.x, s.z, dt);
      if (mode === 'playing' && !buildModeRef.current && studioDrawerRef.current === 'none') {
        livingPlayerProxy.x = s.x;
        livingPlayerProxy.y = s.y;
        livingPlayerProxy.z = s.z;
        livingPlayerProxy.vx = s.vx;
        livingPlayerProxy.vz = s.vz;
        livingPlayerProxy.yaw = s.yaw;
        livingPlayerProxy.isIndoor = indoorActive;
        livingPlayerProxy.cameraTrauma = s.cameraTrauma;
        const colEvents = resolveLivingWorldCollisions(livingWorld, livingPlayerProxy, dt);
        s.x = livingPlayerProxy.x;
        s.z = livingPlayerProxy.z;
        s.vx = livingPlayerProxy.vx;
        s.vz = livingPlayerProxy.vz;
        s.cameraTrauma = livingPlayerProxy.cameraTrauma;
        for (let i = 0; i < colEvents.length; i++) {
          const evt = colEvents[i];
          proceduralAudio.playEvent(evt.tag);
          const color = evt.tag === 'CarHit' ? 0xfbbf24 : evt.tag === 'CarHonk' ? 0xf97316 : 0xdbe4ee;
          particles.spawnBurst(evt.x, evt.y, evt.z, evt.tag === 'CarHit' ? 14 : 6, color, 2.4, 0.42, 0.9, 3.6);
          if (evt.tag === 'CarHit' && inputDeviceRef.current === 'gamepad') {
            triggerGamepadRumble(0.8, 190);
          }
          if (evt.text) showToastRef.current(evt.text);
        }
      }
      livingVisuals.sync(livingWorld, combatSys);
      drivableCars.sync(vehicleSys, s.elapsed, camDt);
      aptVisuals.sync(elevatorSys, s.x, s.y, s.z, s.elapsed);

      // Track nearest living-world interactive target (NPC / dog / cat / car)
      const nextLiving =
        !indoorActive && !buildModeRef.current && mode === 'playing' && studioDrawerRef.current === 'none' && !s.nearestInteractableId
          ? findNearestLivingTarget(livingWorld, s.x, s.z)
          : null;
      const nextLivingKey = nextLiving ? `${nextLiving.kind}:${nextLiving.id}` : '';
      nearLivingTargetRef.current = nextLiving;
      if (nextLivingKey !== nearLivingKeyRef.current) {
        nearLivingKeyRef.current = nextLivingKey;
        setNearLivingTarget(nextLiving);
      }

      // Track nearest interactive big world object (chest / iron chest / door / campfire / rock / workbench)
      const nextWorldObj =
        !indoorActive && !buildModeRef.current && mode === 'playing' && studioDrawerRef.current === 'none' && !gameplayOverlayOpenRef.current
          ? findNearestWorldObject(s.x, s.z)
          : null;
      const nextWorldObjId = nextWorldObj ? nextWorldObj.id : '';
      nearWorldObjRef.current = nextWorldObj;
      if (nextWorldObjId !== nearWorldObjIdRef.current) {
        nearWorldObjIdRef.current = nextWorldObjId;
        setNearWorldObj(nextWorldObj);
      }

      // Sync visible 3D wearable equipment & hand torch
      const invNow = inventoryStateRef.current;
      if (invNow) {
        wearables.sync(invNow.equipment, invNow.vitals.torchLit);
        wearables.update(s.elapsed);
        worldObjVisuals.sync(invNow.world, s.elapsed, dt);
        if (invNow.world.campfireLit) {
          emberAccum += dt;
          if (emberAccum >= 0.24) {
            emberAccum = 0;
            const fireDef = WORLD_OBJECT_DEFS.find((d) => d.kind === 'campfire');
            if (fireDef) {
              particles.spawnBurst(fireDef.x, fireDef.y + 0.55, fireDef.z, 2, 0xff9d3a, 0.9, 0.65, 1.35, -0.8);
            }
          }
        }
      }

      const inCarSeat = vehicleSys.controlMode === 'driving';
      rig.root.position.set(s.x, s.y, s.z);
      rig.root.rotation.y = s.yaw;
      rig.root.visible = !isFirstPersonView && !inCarSeat;
      const mirrorPose = clipMirrorRef.current || blendLayerRef.current.mirror;
      updateHumanoidPose(rig, s, dt, { mirror: mirrorPose });
      onionSkin.update(
        rig,
        playbackRef.current.onionSkin && !isFirstPersonView && !reducedEffectsRef.current,
        camDt
      );

      contactShadow.visible = !isFirstPersonView;
      contactShadow.position.set(s.x, s.groundHeight + 0.022, s.z);
      const airScale = Math.max(0.4, 1 - (s.y - s.groundHeight) * 0.28);
      contactShadow.scale.set(airScale, airScale, 1);
      contactShadowMat.opacity = 0.72 * airScale;

      if (clickMoveTarget && mode === 'playing' && !buildModeRef.current) {
        targetMarkerGroup.visible = true;
        const pulse = 1 + Math.sin(s.elapsed * 5.2) * 0.1;
        targetRingOuter.scale.set(pulse, pulse, 1);
        targetRingMat.opacity = 0.65 + Math.sin(s.elapsed * 5.2) * 0.22;
      } else {
        targetMarkerGroup.visible = false;
      }

      course.doorPivot.rotation.y = -s.doorOpenAmount * (Math.PI * 0.52);

      // Update environment preset + real-time time-of-day sun/sky/fog/grading
      const activePreset = getEnvironmentPreset(envPresetIdRef.current);
      const sunState = computeSunFromTimeOfDay(timeOfDayRef.current, activePreset);
      _liveSunDir.set(sunState.dir[0], sunState.dir[1], sunState.dir[2]).normalize();
      const envKey = `${activePreset.id}:${timeOfDayRef.current.toFixed(1)}`;
      if (envKey !== lastAppliedEnvKey) {
        lastAppliedEnvKey = envKey;
        const dayBoost = activePreset.id === 'studio_softbox' ? 1 : 0.42 + sunState.dayFactor * 0.58;
        keyLight.color.set(activePreset.keyColor);
        keyLight.intensity = activePreset.keyIntensity * dayBoost;
        hemi.color.set(activePreset.hemiSky);
        hemi.groundColor.set(activePreset.hemiGround);
        hemi.intensity = activePreset.hemiIntensity * (activePreset.id === 'neon_night' ? 1 : 0.65 + sunState.dayFactor * 0.35);
        rimLight.color.set(activePreset.rimColorWarm);
        rimLight.intensity = activePreset.rimIntensity;
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.set(activePreset.fogColor);
          scene.fog.density = activePreset.fogDensity * (indoorActive ? 0.4 : 1);
        }
        if (scene.background instanceof THREE.Color) {
          scene.background.set(activePreset.fogColor);
        }
        scene.environmentIntensity = activePreset.envIntensity;
        applyAtmospherePreset(activePreset);
        atmosphere.applyPreset(activePreset, _liveSunDir);
        proceduralAudio.setEnvPreset(activePreset.id);
      }

      // Smooth eye adaptation toward preset * user exposure & tonemap mode
      const pf = postEffectsRef.current;
      renderer.toneMapping =
        pf.tonemap === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
      const targetExposure = activePreset.exposure * pf.exposure * (indoorActive ? 1.06 : 1.0);
      currentExposure += (targetExposure - currentExposure) * (1 - Math.exp(-3.5 * camDt));
      renderer.toneMappingExposure = currentExposure;

      lastIndoorActive = indoorActive;
      atmosphere.update(s.elapsed, indoorActive);
      updateAtmosphericUniforms(_liveSunDir, indoorActive, !isPerspectiveView, activePreset.fogDensity);
      const sprintSpeed = Math.hypot(s.vx, s.vz);
      const sprintFactor = Math.max(
        0,
        Math.min(1, (sprintSpeed - cfg.walkSpeed * 1.1) / Math.max(1, cfg.runSpeed - cfg.walkSpeed))
      );
      postPipeline?.applySettings(
        activePreset,
        reducedEffectsRef.current ? { ...pf, motionBlur: false, dof: false } : pf,
        reducedEffectsRef.current ? 0 : sprintFactor,
        !reducedEffectsRef.current && (effectiveView === 'dolly' || effectiveView === 'orbit')
      );
      doorwayLumenLight.intensity =
        (activePreset.id === 'neon_night' ? 13.5 : 8.2) + Math.sin(s.elapsed * 0.9) * 0.4;

      // Animate automatic sliding double doors using single shared helper for player & NPCs
      for (let i = 0; i < course.buildingDoors.length; i++) {
        const door = course.buildingDoors[i];
        const b = door.def;
        let shouldOpen = isBuildingDoorAutoOpen(b, s.x, s.z, 3.8);
        if (!shouldOpen) {
          for (let n = 0; n < livingWorld.npcs.length; n++) {
            const npc = livingWorld.npcs[n];
            if (isBuildingDoorAutoOpen(b, npc.x, npc.z, 2.9)) {
              shouldOpen = true;
              break;
            }
          }
        }
        const targetOpen = shouldOpen ? 1 : 0;
        door.openAmount += (targetOpen - door.openAmount) * (1 - Math.exp(-11.0 * dt));
        const slide = door.openAmount * (door.leafW + 0.04);
        door.leafL.position.x = b.doorXCenter - door.leafW * 0.5 - slide;
        door.leafR.position.x = b.doorXCenter + door.leafW * 0.5 + slide;
        const openNow = door.openAmount > 0.25;
        door.statusMat.color.setHex(openNow ? 0x10b981 : 0xf59e0b);
        door.statusMat.emissive.setHex(openNow ? 0x059669 : 0xd97706);
      }

      course.leverPivot.rotation.x = -0.55 + s.leverAngle * 1.1;
      course.dummyPivot.rotation.x = -s.dummyHitTilt;
      course.buttonCap.position.y = 0.96 - s.buttonPressedAmount * 0.03;
      course.buttonMat.color.setHex(s.buttonPressedAmount > 0.5 ? 0x10b981 : 0xf59e0b);
      course.buttonMat.emissive.setHex(s.buttonPressedAmount > 0.5 ? 0x059669 : 0xb45309);
      course.leverTipMat.color.setHex(s.leverAngle > 0.5 ? 0x10b981 : 0xf59e0b);
      course.leverTipMat.emissive.setHex(s.leverAngle > 0.5 ? 0x059669 : 0xb45309);

      if (s.cubePickedUp) {
        rig.root.updateMatrixWorld(true);
        rig.carrySocket.getWorldPosition(_carryWorldPos);
        course.pickupCrate.position.lerp(_carryWorldPos, 1 - Math.exp(-16 * dt));
        course.pickupCrate.rotation.y = s.yaw;
      } else {
        course.pickupCrate.position.lerp(course.pickupHomePos, 1 - Math.exp(-10 * dt));
        course.pickupCrate.rotation.y = 0;
      }

      const showG = camCfg.showGizmos && mode !== 'title' && !isFirstPersonView;
      gizmoGroup.visible = showG;
      if (showG) {
        sphereGizmo.position.set(s.x, s.y + 0.1 - cfg.rayLength, s.z);
        const rScale = cfg.sphereRadius / 0.2;
        sphereGizmo.scale.set(rScale, rScale, rScale);
        sphereGizmoMat.color.setHex(s.isGrounded ? 0x10b981 : 0xf59e0b);

        const speedMag = Math.hypot(s.vx, s.vz);
        arrowHelper.position.set(s.x, s.y + 0.08, s.z);
        if (speedMag > 0.15) {
          _arrowDir.set(s.vx / speedMag, 0, s.vz / speedMag);
          arrowHelper.setDirection(_arrowDir);
          arrowHelper.setLength(Math.min(2.0, 0.45 + speedMag * 0.28), 0.22, 0.14);
          arrowHelper.visible = true;
        } else {
          arrowHelper.visible = false;
        }
      }

      // Sync placed factory buildings & animated belt arrows
      factory.syncPlaced(placedBuildingsRef.current);
      factory.animate(s.elapsed);

      // Update build ghost preview & L-shape Manhattan belt drag preview
      const showBuild = buildModeRef.current && mode === 'playing' && studioDrawerRef.current === 'none';
      if (showBuild && hasHoverWorld) {
        const shiftFree = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');
        const gx = shiftFree ? Math.round(hoverWorldX * 10) / 10 : Math.round(hoverWorldX);
        const gz = shiftFree ? Math.round(hoverWorldZ * 10) / 10 : Math.round(hoverWorldZ);

        if (beltDragStart && buildItemRef.current === 'belt') {
          const endCell = snapToGrid(hoverWorldX, hoverWorldZ, 1);
          const path = computeManhattanBeltPath(beltDragStart, endCell, buildRotationRef.current);
          const flags = path.map((p) => !isCellOccupied(p.x, p.z, placedBuildingsRef.current, STATIC_BUILD_OBSTACLES));
          factory.syncGhost('belt', gx, gz, buildRotationRef.current, true, false);
          factory.overlayGroup.visible = true;
          factory.overlayGroup.position.set(endCell.x, 0, endCell.z);
          factory.syncBeltPreview(path, flags, true);
        } else {
          const valid = !isCellOccupied(gx, gz, placedBuildingsRef.current, STATIC_BUILD_OBSTACLES);
          factory.syncGhost(buildItemRef.current, gx, gz, buildRotationRef.current, valid, true);
          factory.syncBeltPreview([], [], false);
        }
      } else {
        factory.syncGhost(buildItemRef.current, 0, 0, buildRotationRef.current, true, false);
        factory.syncBeltPreview([], [], false);
      }

      // Smooth 2.5D isometric camera damping + quaternion Slerp 90° snap transition (uses camDt so slow-mo never drags camera)
      const desiredAngleIdx = isoAngleIndexRef.current;
      const targetYaw = getIsometricYawRadians(desiredAngleIdx);
      const targetElev = ISO_PROJECTIONS[camCfg.isoProjection].elevationRad;
      currentElevation += (targetElev - currentElevation) * (1 - Math.exp(-8 * camDt));

      if (desiredAngleIdx !== lastSnappedIndex) {
        lastSnappedIndex = desiredAngleIdx;
        transitionEngine.snapToYaw(targetYaw);
      }

      const transResult = transitionEngine.update(camDt, camCfg.transition);

      const panDamp = 1 - Math.exp(-9 * camDt);
      panOffsetRef.current.x += (targetPanOffsetRef.current.x - panOffsetRef.current.x) * panDamp;
      panOffsetRef.current.z += (targetPanOffsetRef.current.z - panOffsetRef.current.z) * panDamp;

      if (mode === 'title') {
        tourTime += camDt * 0.25;
        currentIsoYaw = transitionEngine.transitioning
          ? transResult.yawRad
          : dampAngleRad(currentIsoYaw, transResult.yawRad + Math.sin(tourTime) * 0.14, 3.2, camDt);
        const shiftLeft = studioDrawerRef.current === 'none' ? 2.15 : 0;
        const rightX = Math.cos(currentIsoYaw);
        const rightZ = -Math.sin(currentIsoYaw);
        _desiredTarget.set(-rightX * shiftLeft, 0.9, -1.6 - rightZ * shiftLeft);
      } else {
        currentIsoYaw = transResult.yawRad;
        const focusCar =
          vehicleSys.controlMode !== 'foot' && vehicleSys.activeId
            ? vehicleSys.vehicles[vehicleSys.activeId]
            : null;
        const focusX = focusCar ? focusCar.x : s.x;
        const focusY = focusCar ? focusCar.y + 0.6 : s.y;
        const focusZ = focusCar ? focusCar.z : s.z;
        const breathX = focusCar ? 0 : Math.sin(s.elapsed * 0.48) * 0.045;
        const breathZ = focusCar ? 0 : Math.cos(s.elapsed * 0.37) * 0.035;
        _desiredTarget.set(
          focusX * (focusCar ? 0.94 : 0.72) + panOffsetRef.current.x + breathX,
          focusY + 0.85,
          focusZ * (focusCar ? 0.94 : 0.72) - 1.1 + panOffsetRef.current.z + breathZ
        );
      }

      const blurStrength = transResult.blurActive ? transResult.blurIntensity : 0;
      if (transResult.tier !== lastBlurTierRef.current) {
        lastBlurTierRef.current = transResult.tier;
        onBlurTierChangeRef.current?.(transResult.tier);
      }
      setDatasetIfChanged('blurTier', transResult.tier);
      setDatasetIfChanged('blurIntensity', blurStrength.toFixed(2));
      setDatasetIfChanged('avgFrameMs', transitionEngine.avgFrameMs.toFixed(0));
      setDatasetIfChanged('isoTransitioning', transitionEngine.transitioning ? 'true' : 'false');
      setDatasetIfChanged('snapCount', String(transitionEngine.snapCount));

      const targetDamp = 1 - Math.exp(-8.5 * camDt);
      _currentTarget.lerp(_desiredTarget, targetDamp);

      const nextOrtho = currentOrthoSize + (targetOrthoSizeRef.current - currentOrthoSize) * (1 - Math.exp(-10 * camDt));
      if (Math.abs(nextOrtho - currentOrthoSize) > 0.002) {
        currentOrthoSize = nextOrtho;
        applyProjection(currentOrthoSize);
      }
      setDatasetIfChanged('orthoSize', currentOrthoSize.toFixed(1));

      // Silky-smooth continuous isometric camera follow (zero chunky pixel-jump shuttering!)
      const cosE = Math.cos(currentElevation);
      const sinE = Math.sin(currentElevation);
      _snapTarget.copy(_currentTarget);

      camera.position.set(
        _snapTarget.x + Math.sin(currentIsoYaw) * cosE * ISO_DISTANCE,
        _snapTarget.y + sinE * ISO_DISTANCE,
        _snapTarget.z + Math.cos(currentIsoYaw) * cosE * ISO_DISTANCE
      );
      camera.lookAt(_snapTarget);

      if (s.cameraTrauma > 0.005 && mode === 'playing') {
        const shake = s.cameraTrauma * s.cameraTrauma;
        camera.rotation.z += Math.sin(s.elapsed * 43) * shake * 0.022;
        camera.position.y += Math.cos(s.elapsed * 37) * shake * 0.06;
      }

      // Snap directional shadow camera target to exact shadow-map texel step for zero shadow swimming
      if (keyLight.castShadow) {
        const texelSize = (sd * 2) / keyLight.shadow.mapSize.x;
        const snapX = Math.round(_currentTarget.x / texelSize) * texelSize;
        const snapZ = Math.round(_currentTarget.z / texelSize) * texelSize;
        keyLight.target.position.set(snapX, 0, snapZ);
        keyLight.position.set(
          snapX + _liveSunDir.x * 26,
          Math.max(5.5, _liveSunDir.y * 26),
          snapZ + _liveSunDir.z * 26
        );
      }

      camera.updateMatrixWorld(true);

      // Smoothly enter the orthographic rig from the previous camera pose.
      if (cameraModeTransitionActive && cameraModeTransitionTarget === 'iso') {
        cameraModeTransitionElapsed += camDt;
        const t = smoothstep01(Math.min(1, cameraModeTransitionElapsed / cameraModeTransitionDuration));
        cameraModeTargetPosition.copy(camera.position);
        cameraModeTargetQuaternion.copy(camera.quaternion);
        camera.position.lerpVectors(cameraModeFromPosition, cameraModeTargetPosition, t);
        camera.quaternion.slerpQuaternions(cameraModeFromQuaternion, cameraModeTargetQuaternion, t);
        camera.updateMatrixWorld(true);
        if (t >= 1) cameraModeTransitionActive = false;
      }

      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

      // Active vehicle target so ALL 8 camera views (ISO, 1ST Cockpit, 3RD, Follow, Shoulder, Orbit, Dolly, Fly) work smoothly for driving & RC!
      const activeCamCar =
        vehicleSys.controlMode !== 'foot' && vehicleSys.activeId
          ? vehicleSys.vehicles[vehicleSys.activeId]
          : null;
      const carFx = activeCamCar ? Math.cos(activeCamCar.yaw) : 0;
      const carFz = activeCamCar ? -Math.sin(activeCamCar.yaw) : 0;
      const carRx = activeCamCar ? Math.sin(activeCamCar.yaw) : 1;
      const carRz = activeCamCar ? Math.cos(activeCamCar.yaw) : 0;
      const focusTargetX = activeCamCar ? activeCamCar.x : s.x;
      const focusTargetY = activeCamCar ? activeCamCar.y : s.y;
      const focusTargetZ = activeCamCar ? activeCamCar.z : s.z;

      // Subtle dynamic FOV punch while sprinting OR accelerating a car in perspective views
      if (isPerspectiveView) {
        const moveSpeed = activeCamCar ? Math.abs(activeCamCar.speedMs) : Math.hypot(s.vx, s.vz);
        const speedRatio = activeCamCar
          ? Math.min(1, moveSpeed / 30)
          : Math.min(1, Math.max(0, (moveSpeed - cfg.walkSpeed * 0.85) / Math.max(1, cfg.runSpeed - cfg.walkSpeed * 0.5)));
        const targetFov = 72 + speedRatio * (activeCamCar ? 12.0 : 5.2);
        if (Math.abs(targetFov - fpwCamera.fov) > 0.04) {
          fpwCamera.fov += (targetFov - fpwCamera.fov) * (1 - Math.exp(-7 * camDt));
          fpwCamera.updateProjectionMatrix();
        }
      }

      // Position PerspectiveCamera in 1ST (eye-level FPW / Cockpit) or 3RD / Follow / Shoulder / Orbit / Dolly / Freefly
      if (isFirstPersonView) {
        const traumaShake = s.cameraTrauma > 0.005 && mode === 'playing' ? s.cameraTrauma * s.cameraTrauma : 0;
        if (activeCamCar) {
          // Cockpit windshield eye position looking cleanly down the road along car.yaw
          fpwCamera.position.set(
            activeCamCar.x + carFx * 0.14,
            activeCamCar.y + 1.36 + Math.cos(s.elapsed * 37) * traumaShake * 0.03,
            activeCamCar.z + carFz * 0.14
          );
          fpwCamera.lookAt(
            activeCamCar.x + carFx * 16,
            activeCamCar.y + 1.18 - activeCamCar.pitch * 3.5,
            activeCamCar.z + carFz * 16
          );
          fpwCamera.rotation.z += -activeCamCar.roll * 0.55;
        } else {
          const speedMag = Math.hypot(s.vx, s.vz);
          const bobAmp = s.isGrounded ? Math.min(1, speedMag / Math.max(0.5, cfg.runSpeed)) : 0;
          const headBob = bobAmp * Math.sin(s.cyclePhase * Math.PI * 4) * 0.036;
          const eyeH = s.isCrouching ? 1.12 : 1.62;
          fpwCamera.position.set(
            s.x,
            s.y + eyeH + headBob + Math.cos(s.elapsed * 37) * traumaShake * 0.035,
            s.z
          );
          fpwCamera.rotation.set(
            fpwPitch,
            fpwYaw,
            Math.sin(s.elapsed * 43) * traumaShake * 0.018,
            'YXZ'
          );
        }
        fpwCamera.updateMatrixWorld(true);
      } else if (effectiveView === 'third') {
        if (activeCamCar) {
          const chaseDist = Math.max(5.6, Math.min(9.5, thirdCamDist * 1.18));
          const chaseH = 2.45;
          _thirdLookTarget.set(
            activeCamCar.x + carFx * 2.4,
            activeCamCar.y + 1.05,
            activeCamCar.z + carFz * 2.4
          );
          _thirdCamGoal.set(
            activeCamCar.x - carFx * chaseDist,
            activeCamCar.y + chaseH,
            activeCamCar.z - carFz * chaseDist
          );
          if (!thirdCamInitialized) {
            _thirdCamPos.copy(_thirdCamGoal);
            thirdCamInitialized = true;
          } else {
            _thirdCamPos.lerp(_thirdCamGoal, 1 - Math.exp(-8.5 * camDt));
          }
          const traumaShake = s.cameraTrauma > 0.005 && mode === 'playing' ? s.cameraTrauma * s.cameraTrauma : 0;
          fpwCamera.position.set(
            _thirdCamPos.x + Math.sin(s.elapsed * 43) * traumaShake * 0.05,
            _thirdCamPos.y + Math.cos(s.elapsed * 37) * traumaShake * 0.05,
            _thirdCamPos.z
          );
          fpwCamera.lookAt(_thirdLookTarget);
          fpwCamera.updateMatrixWorld(true);
        } else {
          const clampedPitch = Math.max(-0.78, Math.min(0.32, fpwPitch));
          const targetY = s.y + (s.isCrouching ? 1.0 : 1.42);
          const horizDist = thirdCamDist * Math.cos(clampedPitch);
          const rawY = targetY - Math.sin(clampedPitch) * thirdCamDist;
          const minCamY = s.groundHeight + 0.65;
          const maxCamY = indoorActive ? 2.85 : 18.0;
          _thirdLookTarget.set(s.x, targetY, s.z);
          const rawGoalX = s.x + Math.sin(fpwYaw) * horizDist;
          const rawGoalY = Math.max(minCamY, Math.min(maxCamY, rawY));
          const rawGoalZ = s.z + Math.cos(fpwYaw) * horizDist;
          let clampedX = rawGoalX;
          let clampedY = rawGoalY;
          let clampedZ = rawGoalZ;
          const activeBldg = indoorActive
            ? COURSE.buildings.find(
                (b) => s.x >= b.xMin && s.x <= b.xMax && s.z >= b.zMin && s.z <= b.zMax
              ) ?? null
            : null;
          if (activeBldg) {
            const pad = 0.28;
            clampedX = Math.max(activeBldg.xMin + pad, Math.min(activeBldg.xMax - pad, clampedX));
            clampedZ = Math.max(activeBldg.zMin + pad, Math.min(activeBldg.zMax - pad, clampedZ));
            clampedY = Math.min(activeBldg.height - 0.35, clampedY);
          } else {
            const steps = 16;
            const wallPad = 0.28;
            for (let st = 1; st <= steps; st++) {
              const u = st / steps;
              const px = s.x + (rawGoalX - s.x) * u;
              const py = targetY + (rawGoalY - targetY) * u;
              const pz = s.z + (rawGoalZ - s.z) * u;
              let blocked = false;
              for (let bi = 0; bi < COURSE.buildings.length; bi++) {
                const b = COURSE.buildings[bi];
                if (
                  px > b.xMin - wallPad &&
                  px < b.xMax + wallPad &&
                  pz > b.zMin - wallPad &&
                  pz < b.zMax + wallPad &&
                  py < b.height + 0.35
                ) {
                  blocked = true;
                  break;
                }
              }
              if (blocked) {
                const safeU = Math.max(0.18, (st - 1) / steps);
                clampedX = s.x + (rawGoalX - s.x) * safeU;
                clampedY = Math.max(minCamY, targetY + (rawGoalY - targetY) * safeU);
                clampedZ = s.z + (rawGoalZ - s.z) * safeU;
                break;
              }
            }
          }
          _thirdCamGoal.set(clampedX, clampedY, clampedZ);
          if (!thirdCamInitialized) {
            _thirdCamPos.copy(_thirdCamGoal);
            thirdCamInitialized = true;
          } else {
            _thirdCamPos.lerp(_thirdCamGoal, 1 - Math.exp(-14 * camDt));
          }
          const traumaShake = s.cameraTrauma > 0.005 && mode === 'playing' ? s.cameraTrauma * s.cameraTrauma : 0;
          fpwCamera.position.set(
            _thirdCamPos.x + Math.sin(s.elapsed * 43) * traumaShake * 0.05,
            _thirdCamPos.y + Math.cos(s.elapsed * 37) * traumaShake * 0.05,
            _thirdCamPos.z
          );
          fpwCamera.lookAt(_thirdLookTarget);
          fpwCamera.updateMatrixWorld(true);
        }
      } else if (effectiveView === 'follow') {
        if (activeCamCar) {
          const dist = 6.8;
          _thirdLookTarget.set(activeCamCar.x + carFx * 3.0, activeCamCar.y + 0.9, activeCamCar.z + carFz * 3.0);
          _thirdCamGoal.set(
            activeCamCar.x - carFx * dist,
            activeCamCar.y + 2.75,
            activeCamCar.z - carFz * dist
          );
        } else {
          const speedMag = Math.hypot(s.vx, s.vz);
          if (speedMag > 0.35) {
            const moveHeading = Math.atan2(s.vx, s.vz) + Math.PI;
            fpwYaw = dampAngleRad(fpwYaw, moveHeading, 4.2, camDt);
          }
          const targetY = s.y + 1.48;
          const dist = Math.max(3.6, thirdCamDist);
          _thirdLookTarget.set(s.x, targetY, s.z);
          _thirdCamGoal.set(
            s.x + Math.sin(fpwYaw) * dist,
            Math.max(s.groundHeight + 1.15, targetY + 1.45),
            s.z + Math.cos(fpwYaw) * dist
          );
        }
        if (!thirdCamInitialized) {
          _thirdCamPos.copy(_thirdCamGoal);
          thirdCamInitialized = true;
        } else {
          _thirdCamPos.lerp(_thirdCamGoal, 1 - Math.exp(-9 * camDt));
        }
        fpwCamera.position.copy(_thirdCamPos);
        fpwCamera.lookAt(_thirdLookTarget);
        fpwCamera.updateMatrixWorld(true);
      } else if (effectiveView === 'shoulder') {
        if (activeCamCar) {
          // Dramatic low rear-quarter wheel / bumper action camera
          _thirdLookTarget.set(activeCamCar.x + carFx * 3.4, activeCamCar.y + 0.72, activeCamCar.z + carFz * 3.4);
          _thirdCamGoal.set(
            activeCamCar.x - carFx * 4.4 + carRx * 1.95,
            activeCamCar.y + 1.38,
            activeCamCar.z - carFz * 4.4 + carRz * 1.95
          );
        } else {
          const dist = Math.min(3.2, Math.max(2.0, thirdCamDist * 0.46));
          const sideOffset = 0.62;
          const clampedPitch = Math.max(-0.52, Math.min(0.32, fpwPitch));
          const targetY = s.y + (s.isCrouching ? 1.12 : 1.52);
          const rightX = Math.cos(fpwYaw);
          const rightZ = -Math.sin(fpwYaw);
          _thirdLookTarget.set(
            s.x + rightX * sideOffset * 0.65 - Math.sin(fpwYaw) * 2.4,
            targetY - Math.sin(clampedPitch) * 1.1,
            s.z + rightZ * sideOffset * 0.65 - Math.cos(fpwYaw) * 2.4
          );
          _thirdCamGoal.set(
            s.x + rightX * sideOffset + Math.sin(fpwYaw) * dist,
            Math.max(s.groundHeight + 0.85, targetY - Math.sin(clampedPitch) * dist * 0.65),
            s.z + rightZ * sideOffset + Math.cos(fpwYaw) * dist
          );
        }
        if (!thirdCamInitialized) {
          _thirdCamPos.copy(_thirdCamGoal);
          thirdCamInitialized = true;
        } else {
          _thirdCamPos.lerp(_thirdCamGoal, 1 - Math.exp(-18 * camDt));
        }
        fpwCamera.position.copy(_thirdCamPos);
        fpwCamera.lookAt(_thirdLookTarget);
        fpwCamera.updateMatrixWorld(true);
      } else if (effectiveView === 'orbit') {
        const targetY = focusTargetY + (activeCamCar ? 0.95 : 1.25);
        const effDist = activeCamCar ? Math.max(6.2, orbitDist) : orbitDist;
        const horiz = effDist * Math.cos(orbitPitch);
        let cx = focusTargetX + Math.sin(orbitYaw) * horiz;
        let cy = Math.max(0.85, targetY - Math.sin(orbitPitch) * effDist);
        let cz = focusTargetZ + Math.cos(orbitYaw) * horiz;
        // Pull orbit camera cleanly in front of any building wall along the ray
        for (let st = 1; st <= 12; st++) {
          const u = st / 12;
          const px = focusTargetX + (cx - focusTargetX) * u;
          const py = targetY + (cy - targetY) * u;
          const pz = focusTargetZ + (cz - focusTargetZ) * u;
          let hit = false;
          for (let bi = 0; bi < COURSE.buildings.length; bi++) {
            const b = COURSE.buildings[bi];
            if (px > b.xMin - 0.45 && px < b.xMax + 0.45 && pz > b.zMin - 0.45 && pz < b.zMax + 0.45 && py < b.height + 0.8) {
              hit = true;
              break;
            }
          }
          if (hit) {
            const safeU = Math.max(0.28, (st - 1) / 12);
            cx = focusTargetX + (cx - focusTargetX) * safeU;
            cy = Math.max(1.1, targetY + (cy - targetY) * safeU);
            cz = focusTargetZ + (cz - focusTargetZ) * safeU;
            break;
          }
        }
        _thirdLookTarget.set(focusTargetX, targetY, focusTargetZ);
        fpwCamera.position.set(cx, cy, cz);
        fpwCamera.lookAt(_thirdLookTarget);
        fpwCamera.updateMatrixWorld(true);
      } else if (effectiveView === 'dolly') {
        dollyAngle += camDt * 0.24;
        const targetY = focusTargetY + (activeCamCar ? 0.92 : 1.22);
        let cx: number;
        let cy: number;
        let cz: number;
        if (activeCamCar) {
          // Cinematic street-corridor tracking dolly that sweeps around the car without entering buildings
          const sweepX = Math.cos(dollyAngle) * 7.6;
          const sweepZ = Math.sin(dollyAngle) * 3.1;
          cx = focusTargetX + sweepX;
          cy = Math.max(1.65, targetY + 1.55 + Math.sin(dollyAngle * 0.8) * 0.55);
          cz = Math.max(COURSE.road.zMin - 0.6, Math.min(COURSE.road.zMax + 0.6, focusTargetZ + sweepZ));
        } else {
          const dollyR = 7.2 + Math.sin(dollyAngle * 0.5) * 1.4;
          cx = focusTargetX + Math.sin(dollyAngle) * dollyR;
          cy = Math.max(1.2, targetY + 1.85 + Math.sin(dollyAngle * 0.7) * 0.75);
          cz = focusTargetZ + Math.cos(dollyAngle) * dollyR;
        }
        // Prevent building wall clipping in dolly view too
        for (let st = 1; st <= 12; st++) {
          const u = st / 12;
          const px = focusTargetX + (cx - focusTargetX) * u;
          const py = targetY + (cy - targetY) * u;
          const pz = focusTargetZ + (cz - focusTargetZ) * u;
          let hit = false;
          for (let bi = 0; bi < COURSE.buildings.length; bi++) {
            const b = COURSE.buildings[bi];
            if (px > b.xMin - 0.45 && px < b.xMax + 0.45 && pz > b.zMin - 0.45 && pz < b.zMax + 0.45 && py < b.height + 0.8) {
              hit = true;
              break;
            }
          }
          if (hit) {
            const safeU = Math.max(0.32, (st - 1) / 12);
            cx = focusTargetX + (cx - focusTargetX) * safeU;
            cy = Math.max(1.4, targetY + (cy - targetY) * safeU);
            cz = focusTargetZ + (cz - focusTargetZ) * safeU;
            break;
          }
        }
        _thirdLookTarget.set(focusTargetX, targetY, focusTargetZ);
        fpwCamera.position.set(cx, cy, cz);
        fpwCamera.lookAt(_thirdLookTarget);
        fpwCamera.updateMatrixWorld(true);
      } else if (effectiveView === 'freefly') {
        if (!freeflyInitialized) {
          freeflyPos.set(focusTargetX + Math.sin(fpwYaw) * 6.5, focusTargetY + 3.2, focusTargetZ + Math.cos(fpwYaw) * 6.5);
          freeflyInitialized = true;
        }
        fpwCamera.position.copy(freeflyPos);
        fpwCamera.rotation.set(fpwPitch, fpwYaw, 0, 'YXZ');
        fpwCamera.updateMatrixWorld(true);
      }

      // Smoothly enter perspective views (1ST / 3RD / Follow / Shoulder / Orbit / Dolly / Freefly).
      if (cameraModeTransitionActive && cameraModeTransitionTarget !== 'iso') {
        cameraModeTransitionElapsed += camDt;
        const t = smoothstep01(Math.min(1, cameraModeTransitionElapsed / cameraModeTransitionDuration));
        cameraModeTargetPosition.copy(fpwCamera.position);
        cameraModeTargetQuaternion.copy(fpwCamera.quaternion);
        fpwCamera.position.lerpVectors(cameraModeFromPosition, cameraModeTargetPosition, t);
        fpwCamera.quaternion.slerpQuaternions(cameraModeFromQuaternion, cameraModeTargetQuaternion, t);
        fpwCamera.updateMatrixWorld(true);
        if (t >= 1) cameraModeTransitionActive = false;
      }

      // Occlusion fade: keep walls & ceiling 100% opaque while indoors (or in 1ST/3RD perspective)
      for (let i = 0; i < course.occluders.length; i++) {
        const occ = course.occluders[i];
        const blocking =
          !indoorActive &&
          effectiveView === 'iso' &&
          mode !== 'title' &&
          isOccluderBlockingHero(
            camera.position.x,
            camera.position.y,
            camera.position.z,
            s.x,
            s.y + 1.0,
            s.z,
            occ.center.x,
            occ.center.y,
            occ.center.z,
            occ.radius
          );
        const goal = blocking ? 0.22 : 1.0;
        if (indoorActive || effectiveView !== 'iso' || Math.abs(goal - occ.opacity) < 0.004) {
          if (occ.opacity === goal) continue;
          occ.opacity = goal;
        } else {
          occ.opacity += (goal - occ.opacity) * (1 - Math.exp(-12 * camDt));
        }
        const isFaded = occ.opacity < 0.985;
        for (let m = 0; m < occ.materials.length; m++) {
          const mat = occ.materials[m];
          if (mat.transparent !== isFaded) {
            mat.transparent = isFaded;
            mat.depthWrite = !isFaded;
            mat.needsUpdate = true;
          }
          mat.opacity = isFaded ? occ.opacity : 1.0;
        }
      }

      // Project world-space (E) interaction buttons for both course stations & interactive world objects
      const hidePrompts =
        mode !== 'playing' ||
        studioDrawerRef.current !== 'none' ||
        gameplayOverlayOpenRef.current ||
        buildModeRef.current ||
        isFirstPersonView;
      if (hidePrompts) {
        if (!lastPromptsHidden) {
          lastPromptsHidden = true;
          const allPromptIds = [
            ...s.interactables.map((it) => it.id),
            ...WORLD_OBJECT_DEFS.map((wo) => wo.id),
          ];
          for (let i = 0; i < allPromptIds.length; i++) {
            const id = allPromptIds[i];
            const el = promptBtnRefs.current[id];
            if (!el) continue;
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            const prev = promptCache.get(id);
            if (prev) prev.visible = false;
          }
        }
        return;
      }
      lastPromptsHidden = false;

      const projCam = isPerspectiveView ? fpwCamera : camera;
      const cw = renderer.domElement.clientWidth || container?.clientWidth || 1280;
      const ch = renderer.domElement.clientHeight || container?.clientHeight || 720;
      const projectPromptItem = (
        id: string,
        wx: number,
        wy: number,
        wz: number,
        isNear: boolean
      ) => {
        const el = promptBtnRefs.current[id];
        if (!el) return;
        _projVec.set(wx, wy, wz);
        const distToCam = projCam.position.distanceTo(_projVec);
        _projVec.project(projCam);
        const onScreen =
          distToCam >= 2.2 &&
          _projVec.z >= -1 &&
          _projVec.z <= 1 &&
          Math.abs(_projVec.x) <= 0.92 &&
          Math.abs(_projVec.y) <= 0.88;

        let cached = promptCache.get(id);
        if (!cached) {
          cached = { sx: -9999, sy: -9999, near: false, visible: false };
          promptCache.set(id, cached);
        }

        if (!onScreen) {
          if (cached.visible) {
            cached.visible = false;
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          }
          return;
        }
        const sx = (_projVec.x * 0.5 + 0.5) * cw;
        const sy = (-_projVec.y * 0.5 + 0.5) * ch;
        if (
          !cached.visible ||
          Math.abs(sx - cached.sx) > 0.4 ||
          Math.abs(sy - cached.sy) > 0.4
        ) {
          cached.sx = sx;
          cached.sy = sy;
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
        if (!cached.visible || cached.near !== isNear) {
          cached.visible = true;
          cached.near = isNear;
          el.style.opacity = isNear ? '1' : '0.88';
          el.style.pointerEvents = 'auto';
          el.style.zIndex = isNear ? '16' : '11';
          el.dataset.near = isNear ? 'true' : 'false';
        }
      };

      const PROXIMITY_SHOW_DIST = 4.4;
      for (let i = 0; i < s.interactables.length; i++) {
        const item = s.interactables[i];
        const dist = Math.hypot(item.x - s.x, item.z - s.z);
        const isNear = s.nearestInteractableId === item.id;
        if (isNear || dist <= PROXIMITY_SHOW_DIST) {
          projectPromptItem(item.id, item.x, item.y + item.anchorY, item.z, isNear);
        } else {
          const el = promptBtnRefs.current[item.id];
          if (el) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            const prev = promptCache.get(item.id);
            if (prev) prev.visible = false;
          }
        }
      }
      for (let i = 0; i < WORLD_OBJECT_DEFS.length; i++) {
        const wo = WORLD_OBJECT_DEFS[i];
        const dist = Math.hypot(wo.x - s.x, wo.z - s.z);
        const isNear = nearWorldObjRef.current?.id === wo.id;
        if (isNear || dist <= PROXIMITY_SHOW_DIST) {
          projectPromptItem(wo.id, wo.x, wo.y + wo.anchorY, wo.z, isNear);
        } else {
          const el = promptBtnRefs.current[wo.id];
          if (el) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            const prev = promptCache.get(wo.id);
            if (prev) prev.visible = false;
          }
        }
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      const mode = gameModeRef.current;
      const pb = playbackRef.current;
      const simSpeed = pb.playing ? pb.speed : 0;
      const dt = mode === 'paused' ? 0 : rawDt * cameraSettingsRef.current.timeScale * simSpeed;
      lastTime = now;

      if (mode === 'title') {
        simRef.current.elapsed += rawDt;
        particles.update(rawDt);
        syncVisuals(rawDt, rawDt);
      } else if (mode === 'paused') {
        syncVisuals(0.016, rawDt);
      } else {
        const allowInput = mode === 'playing' && studioDrawerRef.current === 'none' && !gameplayOverlayOpenRef.current;
        const gp = gamepadPollerRef.current.pollBrowser();
        if (gp.active) {
          onGamepadActivityRef.current(gp.profile, gp.id);
        }

        if (allowInput && gp.connected) {
          if (gp.edges.pausePressed) {
            if (mode === 'playing' && !buildModeRef.current) {
              cycleCameraViewRef.current();
            } else {
              onTogglePauseRef.current();
            }
          }
          if (gp.edges.mutePressed) {
            onToggleMuteRef.current();
          }
          if (gp.edges.camLeftPressed && cameraViewModeRef.current === 'iso') {
            setIsoAngleIndex((prev) => wrapIsoAngleIndex(prev - 1));
          }
          if (gp.edges.camRightPressed && cameraViewModeRef.current === 'iso') {
            setIsoAngleIndex((prev) => wrapIsoAngleIndex(prev + 1));
          }
          if (gp.edges.resetCamPressed) {
            if (cameraViewModeRef.current !== 'iso') {
              fpwPitch = cameraViewModeRef.current === 'third' || cameraViewModeRef.current === 'shoulder' ? -0.24 : -0.04;
            } else {
              handleFocusHome();
            }
          }
          if (cameraViewModeRef.current === 'orbit') {
            if (Math.abs(gp.panX) > 0.01) orbitYaw -= gp.panX * 2.4 * rawDt;
            if (Math.abs(gp.panY) > 0.01) orbitPitch = Math.max(-1.05, Math.min(0.18, orbitPitch + gp.panY * 1.75 * rawDt));
          } else if (cameraViewModeRef.current !== 'iso') {
            const minP = cameraViewModeRef.current === 'third' || cameraViewModeRef.current === 'shoulder' ? -0.78 : -1.25;
            const maxP = cameraViewModeRef.current === 'third' || cameraViewModeRef.current === 'shoulder' ? 0.32 : 1.25;
            if (Math.abs(gp.panX) > 0.01) fpwYaw -= gp.panX * 2.4 * rawDt;
            if (Math.abs(gp.panY) > 0.01) fpwPitch = Math.max(minP, Math.min(maxP, fpwPitch + gp.panY * 1.75 * rawDt));
          } else if (Math.abs(gp.zoomDelta) > 0.01) {
            const nextSize = clampOrthoSize(targetOrthoSizeRef.current * (1 + gp.zoomDelta * 1.45 * rawDt));
            if (Math.abs(nextSize - targetOrthoSizeRef.current) > 0.005) {
              targetOrthoSizeRef.current = nextSize;
              if (hudAccum >= 0.08) {
                setOrthoSizeDisplay(Math.round(nextSize * 10) / 10);
              }
            }
          }
        }

        const kb = keyBindingsRef.current;

        // Smooth keyboard yaw look with custom camLeft / camRight in perspective views
        if (allowInput && cameraViewModeRef.current !== 'iso' && !buildModeRef.current) {
          const turnDir = (pressedKeys.has(kb.camLeft) ? 1 : 0) - (pressedKeys.has(kb.camRight) ? 1 : 0);
          if (turnDir !== 0) {
            if (cameraViewModeRef.current === 'orbit') {
              orbitYaw += turnDir * 2.1 * rawDt;
            } else {
              fpwYaw += turnDir * 2.25 * rawDt;
            }
          }
        }

        const kbdX = allowInput
          ? (pressedKeys.has(kb.moveRight) || pressedKeys.has('ArrowRight') ? 1 : 0) -
            (pressedKeys.has(kb.moveLeft) || pressedKeys.has('ArrowLeft') ? 1 : 0)
          : 0;
        const kbdY = allowInput
          ? (pressedKeys.has(kb.moveForward) || pressedKeys.has('ArrowUp') ? 1 : 0) -
            (pressedKeys.has(kb.moveBackward) || pressedKeys.has('ArrowDown') ? 1 : 0)
          : 0;

        // Detached Free-Fly camera movement when cameraViewMode === 'freefly'
        if (allowInput && cameraViewModeRef.current === 'freefly' && !buildModeRef.current) {
          const flySpeed = (pressedKeys.has(kb.sprint) || pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight') ? 14 : 6.5) * rawDt;
          fpwCamera.getWorldDirection(_camForward);
          _camRight.crossVectors(_camForward, fpwCamera.up).normalize();
          if (kbdY !== 0) freeflyPos.addScaledVector(_camForward, kbdY * flySpeed);
          if (kbdX !== 0) freeflyPos.addScaledVector(_camRight, kbdX * flySpeed);
          if (pressedKeys.has('Space')) freeflyPos.y += flySpeed;
          if (pressedKeys.has(kb.crouch)) freeflyPos.y = Math.max(0.8, freeflyPos.y - flySpeed);
        }

        const touchIn = touchInputRef.current;
        const kbdMag = cameraViewModeRef.current === 'freefly' ? 0 : Math.hypot(kbdX, kbdY);
        const touchMag = allowInput ? Math.hypot(touchIn.moveX, touchIn.moveY) : 0;
        const gpMag = allowInput ? gp.moveMagnitude : 0;

        let screenX = kbdX;
        let screenY = kbdY;
        if (gpMag >= touchMag && gpMag > kbdMag) {
          screenX = gp.moveX;
          screenY = gp.moveY;
        } else if (touchMag > kbdMag) {
          screenX = touchIn.moveX;
          screenY = touchIn.moveY;
        }

        // In Build Mode, WASD / Left Stick / Touch Joystick pans the factory camera cleanly
        if (buildModeRef.current && (screenX !== 0 || screenY !== 0)) {
          const panSpeed = Math.max(4, currentOrthoSize * 1.15);
          const mapped = screenInputToWorld(screenX, screenY, currentIsoYaw);
          targetPanOffsetRef.current = clampPanOffset(
            targetPanOffsetRef.current.x + mapped.moveX * panSpeed * rawDt,
            targetPanOffsetRef.current.z - mapped.moveZ * panSpeed * rawDt
          );
          stepLocomotion(
            simRef.current,
            {
              moveX: 0,
              moveZ: 0,
              sprint: false,
              crouchToggle: false,
              jumpPressed: false,
              interactPressed: false,
              attackPressed: false,
              blockHeld: false,
            },
            configRef.current,
            dt
          );
        } else {
          const moveYaw = cameraViewModeRef.current === 'iso' ? currentIsoYaw : fpwYaw;
          let mapped =
            screenX !== 0 || screenY !== 0
              ? screenInputToWorld(screenX, screenY, moveYaw)
              : { moveX: 0, moveZ: 0 };
          let clickSprint = false;

          // Manual keyboard / gamepad / touch input cancels click-to-move immediately
          if (!allowInput || screenX !== 0 || screenY !== 0 || cameraViewModeRef.current === 'freefly') {
            if (clickMoveTarget && (screenX !== 0 || screenY !== 0 || cameraViewModeRef.current === 'freefly')) {
              clickMoveTarget = null;
              targetMarkerGroup.visible = false;
            }
          } else if (clickMoveTarget) {
            const dx = clickMoveTarget.x - simRef.current.x;
            const dz = clickMoveTarget.z - simRef.current.z;
            const dist = Math.hypot(dx, dz);
            if (dist <= 0.28) {
              clickMoveTarget = null;
              targetMarkerGroup.visible = false;
            } else {
              if (clickMoveTarget.lastDist - dist < 0.008) {
                clickMoveTarget.stuckTimer += dt;
              } else {
                clickMoveTarget.stuckTimer = 0;
              }
              clickMoveTarget.lastDist = dist;
              if (clickMoveTarget.stuckTimer > 0.7) {
                clickMoveTarget = null;
                targetMarkerGroup.visible = false;
              } else {
                mapped = { moveX: dx / dist, moveZ: -dz / dist };
                clickSprint = clickMoveTarget.sprint && dist > 0.9;
              }
            }
          }

          const rawInteractPressed =
            allowInput && (pendingActionRef.current.interact || touchIn.interactPressed || gp.edges.interactPressed);
          let stationInteractPressed = rawInteractPressed;

          // Handle vehicle enter/exit or driving control mode
          if (rawInteractPressed && vehicleSys.controlMode !== 'foot') {
            stationInteractPressed = false;
            vehicleActionRef.current.enterExit();
            pendingActionRef.current.interact = false;
            touchIn.interactPressed = false;
          } else if (rawInteractPressed && findNearestDrivableVehicle(vehicleSys, simRef.current.x, simRef.current.z, 4.2)) {
            stationInteractPressed = false;
            vehicleActionRef.current.enterExit();
            pendingActionRef.current.interact = false;
            touchIn.interactPressed = false;
          }

          if (vehicleSys.controlMode !== 'foot' && vehicleSys.activeId) {
            const thr = allowInput && (pressedKeys.has(kb.moveForward) || pressedKeys.has('ArrowUp')) ? 1 : Math.max(0, screenY);
            const brk = allowInput && (pressedKeys.has(kb.moveBackward) || pressedKeys.has('ArrowDown')) ? 1 : Math.max(0, -screenY);
            const str =
              allowInput && (pressedKeys.has(kb.moveLeft) || pressedKeys.has('ArrowLeft'))
                ? 1
                : allowInput && (pressedKeys.has(kb.moveRight) || pressedKeys.has('ArrowRight'))
                  ? -1
                  : -screenX;
            const hb = allowInput && (pressedKeys.has('Space') || pressedKeys.has(kb.jump));
            const boost =
              allowInput &&
              (pressedKeys.has(kb.sprint) || pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight') || gp.sprint);

            const vEvts = stepVehicleSystem(
              vehicleSys,
              { throttle: thr, brake: brk, steer: str, handbrake: hb, boost },
              rawDt,
              livingWorld
            );
            const activeCar = vehicleSys.vehicles[vehicleSys.activeId];
            proceduralAudio.updateEngine(activeCar.rpm, activeCar.throttle, activeCar.boosting, activeCar.engineOn);
            for (const ve of vEvts) {
              proceduralAudio.playCarEvent(ve.tag, ve.intensity);
              if (ve.tag === 'CarCrash') {
                simRef.current.cameraTrauma = Math.min(1, simRef.current.cameraTrauma + (ve.intensity ?? 0.5) * 0.65);
                particles.spawnBurst(ve.x, ve.y, ve.z, 10, 0xfbbf24, 3.0, 0.35, 0.85, 4.2);
              }
              if (ve.text) showToastRef.current(ve.text);
            }
            // Oriented bumper/hood collision launching realistic articulated NPC ragdolls!
            const carSpec = getVehicleSpec(activeCar.id);
            const carRagEvts = checkVehicleHitNpcs(
              combatSys,
              livingWorld,
              activeCar.x,
              activeCar.z,
              activeCar.vx,
              activeCar.vz,
              carSpec.length * 0.5,
              carSpec.width * 0.5,
              activeCar.yaw
            );
            for (const re of carRagEvts) {
              proceduralAudio.playCombatEvent(re.tag, re.intensity);
              particles.spawnBurst(re.x, re.y, re.z, 14, 0xef6350, 3.2, 0.45, 0.9, 3.5);
              simRef.current.cameraTrauma = Math.min(1, simRef.current.cameraTrauma + 0.5);
              if (re.text) showToastRef.current(re.text);
            }
            if (vehicleSys.controlMode === 'driving') {
              simRef.current.x = activeCar.x;
              simRef.current.z = activeCar.z;
              simRef.current.y = 0.04;
              simRef.current.vx = activeCar.vx;
              simRef.current.vz = activeCar.vz;
              simRef.current.yaw = Math.atan2(Math.cos(activeCar.yaw), -Math.sin(activeCar.yaw));
            }
            pendingActionRef.current.crouch = false;
            pendingActionRef.current.jump = false;
            pendingActionRef.current.interact = false;
            pendingActionRef.current.attack = false;
            touchIn.crouchToggle = false;
            touchIn.jumpPressed = false;
            touchIn.interactPressed = false;
            touchIn.attackPressed = false;
          } else {
            // Step parked/summoning vehicles smoothly even when player is on foot
            const vEvts = stepVehicleSystem(
              vehicleSys,
              { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false },
              rawDt,
              livingWorld
            );
            for (const ve of vEvts) {
              proceduralAudio.playCarEvent(ve.tag, ve.intensity);
              if (ve.text) showToastRef.current(ve.text);
            }
            // Autonomous summoning cars can also physically knock NPCs into ragdoll if moving briskly!
            for (const vKey of Object.keys(vehicleSys.vehicles) as VehicleId[]) {
              const sv = vehicleSys.vehicles[vKey];
              if (Math.hypot(sv.vx, sv.vz) > 2.2) {
                const svSpec = getVehicleSpec(sv.id);
                const sHits = checkVehicleHitNpcs(
                  combatSys,
                  livingWorld,
                  sv.x,
                  sv.z,
                  sv.vx,
                  sv.vz,
                  svSpec.length * 0.5,
                  svSpec.width * 0.5,
                  sv.yaw
                );
                for (const re of sHits) {
                  proceduralAudio.playCombatEvent(re.tag, re.intensity);
                  particles.spawnBurst(re.x, re.y, re.z, 12, 0xef6350, 3.0, 0.4, 0.85, 3.2);
                }
              }
            }
            proceduralAudio.updateEngine(0, 0, false, false);

            if (stationInteractPressed && nearWorldObjRef.current && onInteractWorldObjectRef.current) {
              const wo = nearWorldObjRef.current;
              const dWorld = Math.hypot(wo.x - simRef.current.x, wo.z - simRef.current.z);
              const stItem = simRef.current.nearestInteractableId
                ? simRef.current.interactables.find((it) => it.id === simRef.current.nearestInteractableId)
                : null;
              const dStation = stItem ? Math.hypot(stItem.x - simRef.current.x, stItem.z - simRef.current.z) : Infinity;
              if (dWorld <= dStation + 0.15) {
                stationInteractPressed = false;
                proceduralAudio.unlock();
                const res = onInteractWorldObjectRef.current(wo.id);
                if (res?.burstColor) {
                  particles.spawnBurst(wo.x, wo.y + 0.65, wo.z, 12, res.burstColor, 2.3, 0.45, 0.9, 2.8);
                }
              }
            }
            if (stationInteractPressed && !simRef.current.nearestInteractableId && nearLivingTargetRef.current) {
              stationInteractPressed = false;
              const evt = triggerLivingInteraction(
                livingWorld,
                nearLivingTargetRef.current,
                simRef.current.x,
                simRef.current.z
              );
              if (evt) {
                proceduralAudio.unlock();
                proceduralAudio.playEvent(evt.tag);
                const color = evt.tag === 'CarHonk' ? 0xf59e0b : 0xfef08a;
                particles.spawnBurst(evt.x, evt.y, evt.z, 8, color, 1.9, 0.45, 0.85, 2.2);
                if (evt.text) {
                  showToastRef.current(evt.text);
                  onSubtitleCueRef.current?.({ speaker: 'Sídliště', text: evt.text });
                }
              }
            }

            const attackTriggered =
              allowInput && (pendingActionRef.current.attack || touchIn.attackPressed || gp.edges.attackPressed);
            const blockActive = allowInput && (pressedKeys.has(kb.block) || touchIn.blockHeld || gp.blockHeld);
            setPlayerBlocking(combatSys, blockActive);
            if (attackTriggered) {
              const heavyKick = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');
              const res = triggerPlayerAttack(
                combatSys,
                livingWorld,
                simRef.current.x,
                simRef.current.y,
                simRef.current.z,
                simRef.current.yaw,
                heavyKick
              );
              for (const ce of res.events) {
                proceduralAudio.playCombatEvent(ce.tag, ce.intensity);
                const color = ce.tag === 'FightKo' ? 0xef6350 : ce.tag === 'FightUppercut' ? 0xf2a22a : 0xfef08a;
                particles.spawnBurst(ce.x, ce.y, ce.z, ce.tag === 'FightKo' ? 18 : 10, color, 2.8, 0.4, 0.9, 3.2);
                if (ce.tag === 'FightKo' || ce.tag === 'FightUppercut') {
                  simRef.current.cameraTrauma = Math.min(1, simRef.current.cameraTrauma + 0.45);
                }
                if (ce.text) showToastRef.current(ce.text);
              }
            }

            const eqSt = equipStatsRef.current;
            const speedMul = eqSt ? eqSt.speedMultiplier : 1;
            const canSprintNow = eqSt ? eqSt.canSprint : true;

            const input: InputSnapshot = {
              moveX: cameraViewModeRef.current === 'freefly' ? 0 : mapped.moveX,
              moveZ: cameraViewModeRef.current === 'freefly' ? 0 : mapped.moveZ,
              sprint:
                allowInput &&
                canSprintNow &&
                (pressedKeys.has(kb.sprint) ||
                  pressedKeys.has('ShiftLeft') ||
                  pressedKeys.has('ShiftRight') ||
                  touchIn.sprint ||
                  gp.sprint ||
                  clickSprint),
              crouchToggle: allowInput && (pendingActionRef.current.crouch || touchIn.crouchToggle || gp.edges.crouchToggle),
              jumpPressed: allowInput && (pendingActionRef.current.jump || touchIn.jumpPressed || gp.edges.jumpPressed),
              interactPressed: stationInteractPressed,
              attackPressed: attackTriggered,
              blockHeld: blockActive,
            };
            pendingActionRef.current.crouch = false;
            pendingActionRef.current.jump = false;
            pendingActionRef.current.interact = false;
            pendingActionRef.current.attack = false;
            touchIn.crouchToggle = false;
            touchIn.jumpPressed = false;
            touchIn.interactPressed = false;
            touchIn.attackPressed = false;

            stepLocomotion(
              simRef.current,
              input,
              {
                ...configRef.current,
                walkSpeed: configRef.current.walkSpeed * speedMul,
                runSpeed: configRef.current.runSpeed * speedMul,
                crouchSpeed: configRef.current.crouchSpeed * speedMul,
                applyRootMotion: pb.rootMotionEnabled,
              },
              dt
            );
            if (cameraViewModeRef.current === 'first') {
              simRef.current.yaw = fpwYaw;
            }
          }

          // Step NPC combat AI, parry detection & articulated ragdoll physics every frame!
          const combatEvts = stepCombatSystem(
            combatSys,
            livingWorld,
            simRef.current.x,
            simRef.current.y,
            simRef.current.z,
            rawDt,
            vehicleSys.controlMode !== 'driving',
            (dmg, kx, kz) => {
              simRef.current.x += kx;
              simRef.current.z += kz;
              simRef.current.cameraTrauma = Math.min(1, simRef.current.cameraTrauma + 0.32);
              onCombatDamageRef.current?.(dmg);
            }
          );
          for (const ce of combatEvts) {
            proceduralAudio.playCombatEvent(ce.tag, ce.intensity);
            if (ce.tag === 'FightParry') {
              particles.spawnBurst(ce.x, ce.y, ce.z, 14, 0x58e2ff, 3.0, 0.38, 0.9, 2.5);
            }
            if (ce.text) showToastRef.current(ce.text);
          }
        }

        processEvents(simRef.current);
        particles.update(rawDt);
        syncVisuals(dt || 0.016, rawDt);

        if (
          mode === 'playing' &&
          !victoryFiredRef.current &&
          simRef.current.completedStationIds.length >= simRef.current.interactables.length
        ) {
          victoryFiredRef.current = true;
          proceduralAudio.playVictory();
          onAllCompletedRef.current();
        }

          // Step multi-floor animated elevators & smoothly carry riding player vertically
          const elevEvts = stepElevatorSystem(elevatorSys, rawDt);
          for (const ee of elevEvts) {
            if (ee.tag === 'ElevatorArrive') {
              proceduralAudio.playElevatorChime();
              if (ee.text) showToastRef.current(ee.text);
            } else if (ee.tag === 'ElevatorDoorOpen' || ee.tag === 'ElevatorDoorClose') {
              proceduralAudio.playEvent('ElevatorDoor');
            }
          }
          if (elevatorSys.playerRidingBuildingId) {
            const rideEl = elevatorSys.elevators[elevatorSys.playerRidingBuildingId];
            if (rideEl) {
              simRef.current.y = rideEl.cabY;
              simRef.current.groundHeight = rideEl.cabY;
              simRef.current.vy = 0;
              if (rideEl.phase === 'idle_open' && !isPointInsideElevatorCab(rideEl, simRef.current.x, simRef.current.z)) {
                elevatorSys.playerRidingBuildingId = null;
              }
            }
          }
          if (simRef.current.y > 0.5 && !elevatorSys.playerRidingBuildingId) {
            const insideTall = COURSE.buildings.find(
              (bd) => (bd.id === 'panelak_a' || bd.id === 'panelak_b') && simRef.current.x >= bd.xMin && simRef.current.x <= bd.xMax && simRef.current.z >= bd.zMin && simRef.current.z <= bd.zMax
            );
            if (insideTall) {
              simRef.current.x = Math.max(insideTall.xMin + 0.5, Math.min(insideTall.xMax - 0.5, simRef.current.x));
              simRef.current.z = Math.max(insideTall.zMin + 0.5, Math.min(insideTall.zMax - 0.5, simRef.current.z));
            }
          }

          hudAccum += rawDt;
          if (hudAccum >= 0.1) {
            hudAccum = 0;
            onHudUpdateRef.current(buildHudSnapshot(simRef.current));
            syncVehicleHudNow();
            syncElevatorHudNow();
          const activeFighter = livingWorld.npcs.find((n) => combatSys.npcs[n.id]?.aggressorActive || combatSys.npcs[n.id]?.state === 'ragdoll');
          if (activeFighter) {
            const cn = combatSys.npcs[activeFighter.id];
            setCombatBadge({
              label: `${activeFighter.name} (${cn.state === 'ragdoll' ? 'RAGDOLL' : cn.state === 'ko' ? 'KO' : cn.state === 'stagger' ? 'OMRÁČEN' : 'BOJ'})`,
              hp: cn.hp,
              streak: combatSys.player.hitStreak,
              ko: combatSys.player.koCount,
            });
          } else if (combatSys.player.koCount > 0 && combatSys.player.hitStreak > 0) {
            setCombatBadge({
              label: combatSys.player.lastMoveLabel || 'BOJ',
              streak: combatSys.player.hitStreak,
              ko: combatSys.player.koCount,
            });
          } else {
            setCombatBadge(null);
          }
        }
      }

      const renderCamera =
        cameraViewModeRef.current !== 'iso' &&
        !buildModeRef.current &&
        gameModeRef.current !== 'title' &&
        studioDrawerRef.current === 'none'
          ? fpwCamera
          : camera;
      if (postPipeline) {
        postPipeline.render(renderCamera, lastIndoorActive, simRef.current.elapsed);
      } else {
        renderer.render(scene, renderCamera);
      }

      perfAccum += rawDt;
      perfFrames += 1;
      if (perfAccum >= 0.5 && onPerfUpdateRef.current) {
        const avgMs = (perfAccum / Math.max(1, perfFrames)) * 1000;
        const fps = Math.round(1000 / Math.max(1, avgMs));
        const memInfo = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        const pfNow = postEffectsRef.current;
        const activePasses: string[] = [];
        if (postPipeline) {
          if (pfNow.ssao) activePasses.push('SSAO');
          if (pfNow.bloom) activePasses.push('Bloom');
          if (pfNow.dof && !reducedEffectsRef.current) activePasses.push('DoF');
          if (pfNow.motionBlur && !reducedEffectsRef.current) activePasses.push('MotionBlur');
          if (pfNow.chromaticAberration) activePasses.push('CA');
          if (pfNow.vignette) activePasses.push('Vinětace');
          if (pfNow.grain) activePasses.push('Zrno');
          activePasses.push(pfNow.tonemap.toUpperCase());
        } else {
          activePasses.push('Direct WebGL');
        }
        onPerfUpdateRef.current({
          fps: Math.min(240, fps),
          frameMs: avgMs,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          memoryMb: memInfo ? memInfo.usedJSHeapSize / (1024 * 1024) : null,
          activePasses,
        });
        perfAccum = 0;
        perfFrames = 0;
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    syncVisuals(0.016, 0.016);
    onHudUpdateRef.current(buildHudSnapshot(simRef.current));
    if (postPipeline) {
      postPipeline.render(camera, lastIndoorActive, simRef.current.elapsed);
    } else {
      renderer.render(scene, camera);
    }
    onSceneReady?.();
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerdown', onPointerUnlock);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      releasePointerLockIfOwned();
      postPipeline?.dispose();
      onionSkin.dispose();
      if (exportGlbTriggerRef) {
        exportGlbTriggerRef.current = null;
      }
      particles.dispose();
      factory.dispose();
      livingVisuals.dispose();
      drivableCars.dispose();
      aptVisuals.dispose();
      proceduralAudio.updateEngine(0, 0, false, false);
      wearables.dispose();
      worldObjVisuals.dispose();
      rig.geometries.forEach((g) => g.dispose());
      rig.materials.forEach((m) => m.dispose());
      rig.textures.forEach((t) => t.dispose());
      course.disposables.geometries.forEach((g) => g.dispose());
      course.disposables.materials.forEach((m) => m.dispose());
      course.disposables.textures.forEach((t) => t.dispose());
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      shadowTex.dispose();
      sphereGizmoGeo.dispose();
      sphereGizmoMat.dispose();
      targetRingOuterGeo.dispose();
      targetRingInnerGeo.dispose();
      targetRingMat.dispose();
      envTex.dispose();
      atmosphere.dispose();
      livingWorldRef.current = null;
      particlesRef.current = null;
      renderer.dispose();
    };
  }, [simRef, configRef, cameraSettingsRef]);

  const handleInteractStation = (itemId: string) => {
    proceduralAudio.unlock();
    const target = simRef.current.interactables.find((i) => i.id === itemId);
    triggerInteractable(simRef.current, itemId, configRef.current);
    onHudUpdate(buildHudSnapshot(simRef.current));
    if (target) {
      onSubtitleCueRef.current?.({
        speaker: 'Stanoviště',
        text: `${target.label} — ${target.actionLabel}.`,
      });
    }
  };

  const handleInteractLiving = () => {
    const world = livingWorldRef.current;
    const target = nearLivingTargetRef.current;
    if (!world || !target) return;
    proceduralAudio.unlock();
    const evt = triggerLivingInteraction(world, target, simRef.current.x, simRef.current.z);
    if (evt) {
      proceduralAudio.playEvent(evt.tag);
      const color = evt.tag === 'CarHonk' ? 0xf59e0b : 0xfef08a;
      particlesRef.current?.spawnBurst(evt.x, evt.y, evt.z, 8, color, 1.9, 0.45, 0.85, 2.2);
      if (evt.text) {
        showToastRef.current(evt.text);
        onSubtitleCueRef.current?.({ speaker: target.label, text: evt.text });
      }
    }
  };

  const activeClipMeta = hud.activeClipId ? ANIMATION_CLIP_MAP.get(hud.activeClipId) : null;
  const worldInteractables = simRef.current.interactables;
  const showGameplayHud = gameMode === 'playing' && studioDrawer === 'none';
  const glyphs = getInputGlyphs(inputDevice, gamepadProfile);

  return (
    <div className="fixed inset-0 h-screen w-screen overflow-hidden bg-[#11100e]">
      <div ref={mountRef} className="h-full w-full touch-none" />

      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0d0c0a]/95 text-[#eee8dc]">
          <div className="nc-window px-7 py-6 text-center font-mono">
            <h2 className="text-base font-bold tracking-wider text-[#ef6350]">
              WebGL kontext přerušen
            </h2>
            <p className="mt-1.5 text-xs text-[#a69f92]">
              Obnovte stránku pro znovunačtení 3D scény.
            </p>
          </div>
        </div>
      )}

      {/* World-space clickable (E) interaction buttons styled as tactile beige/red keycaps */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-label="Interakční body ve scéně">
        {worldInteractables.map((item) => {
          const isNear = hud.nearestInteractable?.id === item.id;
          const isDone = hud.completedStationIds.includes(item.id);
          const tag = isDone && !isNear
            ? 'OK'
            : inputDevice === 'touch'
              ? 'TAP'
              : glyphs.interactShort;
          return (
            <button
              key={item.id}
              type="button"
              ref={(el) => {
                promptBtnRefs.current[item.id] = el;
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                handleInteractStation(item.id);
              }}
              className={`absolute top-0 left-0 inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[11px] whitespace-nowrap shadow-[0_6px_16px_rgba(0,0,0,0.4)] transition-colors ${
                isNear
                  ? 'border-[#ffbe4d] bg-[#f2a22a] text-[#161108] font-bold'
                  : isDone
                    ? 'border-[#78d892]/75 bg-[#12110e]/92 text-[#78d892]'
                    : 'border-[#ebe4d6]/55 bg-[#12110e]/90 text-[#eee8dc] hover:border-[#f2a22a]'
              }`}
              style={{ opacity: 0 }}
            >
              <span
                className={`px-1.5 py-0.5 text-[10px] font-bold ${
                  isNear
                    ? 'keycap-red'
                    : isDone
                      ? 'bg-[#78d892] text-[#102014]'
                      : 'keycap'
                }`}
              >
                {tag}
              </span>
              <span>{isNear ? item.actionLabel : item.label}</span>
            </button>
          );
        })}
        {WORLD_OBJECT_DEFS.map((wo) => {
          const isNear = nearWorldObj?.id === wo.id;
          const actionText = inventoryState ? getWorldObjectPrompt(wo, inventoryState.world) : wo.actionLabel;
          const tag = inputDevice === 'touch' ? 'TAP' : glyphs.interactShort;
          return (
            <button
              key={wo.id}
              type="button"
              ref={(el) => {
                promptBtnRefs.current[wo.id] = el;
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                proceduralAudio.unlock();
                const res = onInteractWorldObject?.(wo.id);
                if (res?.burstColor) {
                  particlesRef.current?.spawnBurst(wo.x, wo.y + 0.65, wo.z, 12, res.burstColor, 2.3, 0.45, 0.9, 2.8);
                }
              }}
              className={`absolute top-0 left-0 inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[11px] whitespace-nowrap shadow-[0_6px_16px_rgba(0,0,0,0.4)] transition-colors ${
                isNear
                  ? 'border-[#ffbe4d] bg-[#f2a22a] text-[#161108] font-bold'
                  : 'border-[#ebe4d6]/55 bg-[#12110e]/90 text-[#eee8dc] hover:border-[#f2a22a]'
              }`}
              style={{ opacity: 0 }}
            >
              <span className={`px-1.5 py-0.5 text-[10px] font-bold ${isNear ? 'keycap-red' : 'keycap'}`}>
                {tag}
              </span>
              <span>{isNear ? actionText : wo.label}</span>
            </button>
          );
        })}
      </div>

      {/* Top-Left Refined Warm-Obsidian Telemetry HUD */}
      {showGameplayHud && (
        <div data-pixel-ui="world-hud" className="pointer-events-none absolute top-3.5 left-3.5 z-20 flex flex-col gap-1.5">
          <div className="nc-window relative min-w-[274px] max-w-[324px] font-mono text-[11px] leading-snug">
            {/* Inline timer on top hairline */}
            <span className="absolute -top-[9px] right-3 bg-[#161411] px-1.5 text-[11px] font-semibold text-[#fcf9f2] tabular-nums">
              {formatTime(hud.courseTimer)}
            </span>

            {/* Header state row */}
            <div className="flex items-center justify-between gap-2 border-b border-[#ebe4d6]/22 px-3 pb-2 pt-2.5">
              <span className="bg-[#f2a22a] px-2 py-0.5 font-bold text-[#161108]">
                {buildMode ? 'stavba.exe' : `${(STATE_LABELS[hud.activeState] ?? hud.activeState).toLowerCase()}.exe`}
              </span>
              <span className="truncate text-[10.5px] text-[#dcd5c8] tabular-nums">
                {buildMode && hoverCell
                  ? `X:${hoverCell.x.toFixed(0)} Z:${hoverCell.z.toFixed(0)}`
                  : activeClipMeta
                    ? activeClipMeta.name
                    : GAIT_LABELS_CS[hud.gaitPhase ?? 'idle']}
              </span>
            </div>

            {/* Segmented block meters + numeric readouts */}
            <div className="space-y-2 border-b border-[#ebe4d6]/20 px-3 py-2.5 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#dcd5c8]">Úkoly</span>
                <div className="flex items-center gap-2">
                  <SegmentedBar value={hud.completedCount} max={hud.totalStations} segments={12} tone="amber" heightClass="h-[10px]" />
                  <span className="w-7 text-right text-[10.5px] font-semibold text-[#fcf9f2]">{hud.completedCount}/{hud.totalStations}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#dcd5c8]">Tah</span>
                <div className="flex items-center gap-2">
                  <SegmentedBar value={hud.worldSpeedMs} max={7.0} segments={12} tone="white" heightClass="h-[10px]" />
                  <span className="w-7 text-right text-[10.5px] font-semibold text-[#fcf9f2]">{hud.worldSpeedMs.toFixed(1)}</span>
                </div>
              </div>
              <div data-pixel-ui="hud-debug" className="grid grid-cols-3 gap-x-2 border-t border-[#ebe4d6]/12 pt-2 text-[10px]">
                <div>
                  <span className="text-[#8e877a]">Zem </span>
                  <span className={hud.isGrounded ? 'font-bold text-[#78d892]' : 'font-bold text-[#f2a22a]'}>
                    {hud.isGrounded ? 'Ano' : 'Ne'}
                  </span>
                </div>
                <div>
                  <span className="text-[#8e877a]">Y </span>
                  <span className="text-[#fcf9f2]">{hud.elevation.toFixed(2)}m</span>
                </div>
                <div>
                  <span className="text-[#8e877a]">SZ </span>
                  <span className="text-[#fcf9f2]">{orthoSizeDisplay.toFixed(1)}</span>
                </div>
              </div>
            </div>

            {/* Bottom path line */}
            <div data-pixel-ui="hud-footer" className="flex items-center justify-between gap-2 px-3 py-1.5 text-[10px] text-[#dcd5c8]">
              <span className="truncate">
                {hud.isIndoor
                  ? 'C:\\RIG\\FPW_INTERIER'
                  : `C:\\RIG\\${hud.surfaceName.toUpperCase().replace(/\s+/g, '_')}`}
              </span>
              <span className="shrink-0 text-[#8e877a] tabular-nums">
                {placedBuildings.length > 0
                  ? `OBJ ${placedBuildings.length}`
                  : `${ISO_PROJECTIONS[cameraSettings.isoProjection].elevationDeg.toFixed(0)}°`}
              </span>
            </div>
          </div>

          {hud.lastEventTag && (
            <div className="nc-panel inline-flex w-fit items-center gap-1.5 px-2.5 py-1 font-mono text-[10px]">
              <span className="text-[#8e877a]">EVT</span>
              <span className="font-semibold text-[#f2a22a]">{hud.lastEventTag}</span>
            </div>
          )}

          {toastMsg && (
            <div className="nc-panel inline-flex w-fit items-center gap-1.5 border-[#f2a22a]/70 px-3 py-1 font-mono text-[10.5px] font-semibold text-[#f2a22a]">
              {toastMsg}
            </div>
          )}
        </div>
      )}

      {/* Refined Minimal First-Person reticle in 1ST view */}
      {showGameplayHud && cameraViewMode === 'first' && !buildMode && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
            <rect x="11" y="3" width="2" height="5" fill="#f2a22a" />
            <rect x="11" y="16" width="2" height="5" fill="#f2a22a" />
            <rect x="3" y="11" width="5" height="2" fill="#f2a22a" />
            <rect x="16" y="11" width="5" height="2" fill="#f2a22a" />
            <rect x="11" y="11" width="2" height="2" fill="#fcf9f2" />
          </svg>
        </div>
      )}

      {/* Top-right Always-Accessible Camera Mode Switcher + Perf Chip */}
      {showGameplayHud && (
        <div data-pixel-ui="camera-tools" className="pointer-events-none absolute top-[60px] right-3.5 z-20 flex flex-col items-end gap-1.5">
          {perfMetrics && <div data-pixel-ui="perf-chip"><PerfChip metrics={perfMetrics} /></div>}

          {!buildMode && (
            <div
              data-pixel-ui="camera-switcher"
              className="pointer-events-auto flex flex-wrap justify-end items-center gap-1 border border-[#ebe4d6]/25 bg-[#161411]/94 p-1 font-mono shadow-[0_10px_24px_rgba(0,0,0,0.46)]"
              aria-label="Přepínání kamery (klávesa V)"
            >
              <span className="hidden px-1.5 text-[9px] font-bold tracking-[0.12em] text-[#a69f92] select-none sm:inline">
                KAMERA
              </span>
              {(
                [
                  { id: 'iso', label: 'ISO' },
                  { id: 'third', label: '3RD' },
                  { id: 'first', label: '1ST' },
                  { id: 'orbit', label: 'ORB' },
                  { id: 'follow', label: 'FOL' },
                  { id: 'shoulder', label: 'RAM' },
                  { id: 'dolly', label: 'DLY' },
                  { id: 'freefly', label: 'FLY' },
                ] as Array<{ id: CameraViewMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  tabIndex={-1}
                  data-testid={`cam-btn-${m.id}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    switchCameraView(m.id, true);
                  }}
                  title={`${VIEW_MODE_LABELS[m.id]} (klávesa V)`}
                  aria-pressed={cameraViewMode === m.id}
                  className={`h-7 px-2 text-[10px] font-bold uppercase ${
                    cameraViewMode === m.id ? 'keycap-amber' : 'keycap'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {cameraViewMode === 'iso' || buildMode ? (
            <div className="pointer-events-auto flex items-center gap-1 border border-[#ebe4d6]/25 bg-[#161411]/94 p-1 shadow-[0_10px_24px_rgba(0,0,0,0.46)]">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleFocusHome();
                }}
                title="Zaměřit zpět na postavu (Home)"
                aria-label="Zaměřit zpět na postavu"
                className="keycap h-8 px-2.5 text-[10px]"
              >
                HOME
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setIsoAngleIndex((prev) => wrapIsoAngleIndex(prev - 1));
                }}
                title="Otočit kameru o 90° vlevo (Z)"
                aria-label="Otočit kameru o 90° vlevo"
                className="keycap h-8 w-8 text-xs"
              >
                &lt;
              </button>

              <div
                className="flex h-8 min-w-[78px] flex-col items-center justify-center border border-[#ebe4d6]/18 bg-[#0d0c0a] px-2 leading-none select-none"
                aria-label="Izometrická kamera — otočení o 90°"
              >
                <span className="text-[11px] font-bold text-[#fcf9f2] tabular-nums">
                  {ISOMETRIC_ANGLES[isoAngleIndex].label} {ISOMETRIC_ANGLES[isoAngleIndex].compass}
                </span>
                <span className="mt-0.5 text-[8px] font-semibold tracking-wider text-[#f2a22a]">ISO Z/X</span>
              </div>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setIsoAngleIndex((prev) => wrapIsoAngleIndex(prev + 1));
                }}
                title="Otočit kameru o 90° vpravo (X)"
                aria-label="Otočit kameru o 90° vpravo"
                className="keycap h-8 w-8 text-xs"
              >
                &gt;
              </button>
            </div>
          ) : (
            <button
              type="button"
              tabIndex={-1}
              data-testid="cam-quick-toggle"
              onClick={(e) => {
                e.currentTarget.blur();
                switchCameraView(cameraViewMode === 'third' ? 'first' : 'third', true);
              }}
              title="Rychle přepnout mezi 3RD a 1ST pohledem (klávesa V)"
              className="nc-panel pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-[#fcf9f2] hover:border-[#f2a22a]"
            >
              <span className="bg-[#f2a22a] px-1.5 py-0.5 font-bold text-[#161108]">
                {cameraViewMode === 'third' ? '3RD → 1ST' : cameraViewMode === 'first' ? '1ST → 3RD' : `${cameraViewMode.toUpperCase()} → 3RD`}
              </span>
              <span className="text-[#dcd5c8]">{hud.isIndoor ? 'Interiér' : 'Myš · Z/X'}</span>
            </button>
          )}

          {/* Tactile Keycap Build Palette */}
          {buildMode && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-1 border border-[#ebe4d6]/25 bg-[#161411]/94 p-1 font-mono text-[10px] shadow-[0_10px_24px_rgba(0,0,0,0.46)]">
              {BUILD_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setBuildItem(item.id);
                  }}
                  className={`h-8 px-2.5 whitespace-nowrap ${
                    buildItem === item.id ? 'keycap-amber' : 'keycap'
                  }`}
                >
                  {item.shortLabel}
                </button>
              ))}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setBuildRotation((prev) => wrapIsoAngleIndex(prev + 1));
                }}
                title="Otočit náhled o 90° (R)"
                className="keycap h-8 px-2.5"
              >
                R:{buildRotation * 90}°
              </button>
              {placedBuildings.length > 0 && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setPlacedBuildings([]);
                  }}
                  title="Vymazat postavené objekty"
                  className="keycap-red h-8 px-2.5"
                >
                  DEL
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Contextual Center-Top Prompt */}
      {showGameplayHud && !buildMode && !gameplayOverlayOpen && (nearWorldObj || hud.nearestInteractable || nearLivingTarget) && (
        <div className="pointer-events-none absolute top-3.5 left-1/2 z-20 -translate-x-1/2">
          {nearWorldObj ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                proceduralAudio.unlock();
                const res = onInteractWorldObject?.(nearWorldObj.id);
                if (res?.burstColor) {
                  particlesRef.current?.spawnBurst(nearWorldObj.x, nearWorldObj.y + 0.65, nearWorldObj.z, 12, res.burstColor, 2.3, 0.45, 0.9, 2.8);
                }
              }}
              className="nc-window pointer-events-auto inline-flex items-center gap-2.5 px-3.5 py-2 font-mono text-xs text-[#fcf9f2] transition-colors hover:border-[#f2a22a]"
            >
              <span className="keycap-red px-2 py-0.5 text-[10.5px]">
                {inputDevice === 'touch' ? 'TAP' : glyphs.interactShort}
              </span>
              <span className="font-bold text-[#f2a22a] whitespace-nowrap">
                {inventoryState ? getWorldObjectPrompt(nearWorldObj, inventoryState.world) : nearWorldObj.actionLabel}
              </span>
              <span aria-hidden="true" className="text-[#787166]">·</span>
              <span className="text-[#eee8dc] whitespace-nowrap">{nearWorldObj.label}</span>
            </button>
          ) : hud.nearestInteractable ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                handleInteractStation(hud.nearestInteractable!.id);
              }}
              className="nc-window pointer-events-auto inline-flex items-center gap-2.5 px-3.5 py-2 font-mono text-xs text-[#fcf9f2] transition-colors hover:border-[#f2a22a]"
            >
              <span className="keycap-red px-2 py-0.5 text-[10.5px]">
                {inputDevice === 'touch' ? 'TAP' : glyphs.interactShort}
              </span>
              <span className="font-bold text-[#f2a22a] whitespace-nowrap">
                {hud.nearestInteractable.actionLabel}
              </span>
              <span aria-hidden="true" className="text-[#787166]">·</span>
              <span className="text-[#eee8dc] whitespace-nowrap">{hud.nearestInteractable.label}</span>
            </button>
          ) : nearLivingTarget ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                handleInteractLiving();
              }}
              className="nc-window pointer-events-auto inline-flex items-center gap-2.5 px-3.5 py-2 font-mono text-xs text-[#fcf9f2] transition-colors hover:border-[#f2a22a]"
            >
              <span className="keycap-red px-2 py-0.5 text-[10.5px]">
                {inputDevice === 'touch' ? 'TAP' : glyphs.interactShort}
              </span>
              <span className="font-bold text-[#f2a22a] whitespace-nowrap">
                {nearLivingTarget.actionLabel}
              </span>
              <span aria-hidden="true" className="text-[#787166]">·</span>
              <span className="text-[#eee8dc] whitespace-nowrap">{nearLivingTarget.label}</span>
            </button>
          ) : null}
        </div>
      )}

      {/* Multi-Touch Virtual Joystick & Retro Mechanical Numpad Action Buttons */}
      <TouchControls
        touchInputRef={touchInputRef}
        visible={showGameplayHud && inputDevice === 'touch'}
        buildMode={buildMode}
        isCrouching={hud.isCrouching}
        hasNearInteractable={Boolean(hud.nearestInteractable || nearLivingTarget)}
      />

      {/* Elevator Floor Panel & Apartment Cutaway Selector */}
      {showGameplayHud && !buildMode && (
        <ElevatorHud
          snap={elevatorHudSnap}
          onCallFloor={(bId, floor) => elevatorActionRef.current.callFloor(bId, floor)}
          onSetCutaway={(floor) => elevatorActionRef.current.setCutaway(floor)}
          onClose={() => elevatorActionRef.current.dismissPanel()}
        />
      )}

      {/* Vehicle Remote, In/Out Prompt, In-Car Dashboard & Race Mode HUD */}
      {showGameplayHud && !buildMode && (
        <VehicleHud
          snap={vehicleHudSnap}
          cameraViewMode={cameraViewMode}
          onCycleCamera={cycleCameraView}
          onToggleRemote={() => vehicleActionRef.current.toggleRemote()}
          onSelectVehicle={(id) => vehicleActionRef.current.selectVehicle(id)}
          onEnterExitCar={() => vehicleActionRef.current.enterExit()}
          onToggleLock={() => vehicleActionRef.current.toggleLock()}
          onToggleEngine={() => vehicleActionRef.current.toggleEngine()}
          onCycleHeadlights={() => vehicleActionRef.current.cycleHeadlights()}
          onToggleHazards={() => vehicleActionRef.current.toggleHazards()}
          onHorn={() => vehicleActionRef.current.horn()}
          onToggleRcMode={() => vehicleActionRef.current.toggleRc()}
          onSummonCar={() => vehicleActionRef.current.summon()}
          onRepairCar={() => vehicleActionRef.current.repair()}
          onToggleDriftAssist={() => vehicleActionRef.current.toggleDriftAssist()}
          onToggleAbs={() => vehicleActionRef.current.toggleAbs()}
          onToggleTc={() => vehicleActionRef.current.toggleTc()}
          onResetToRoad={() => vehicleActionRef.current.resetToRoad()}
          onStartMode={(m) => vehicleActionRef.current.startMode(m)}
        />
      )}

      {/* Active Fight / NPC Ragdoll Combat Indicator */}
      {showGameplayHud && combatBadge && !buildMode && (
        <div className="pointer-events-none fixed top-[148px] left-1/2 z-30 -translate-x-1/2 font-mono">
          <div className="nc-panel border-[#dc4b38]/80 px-3.5 py-1.5 text-[10.5px] tabular-nums">
            <div className="flex items-center gap-3">
              <span className="font-bold text-[#ef6350]">{combatBadge.label}</span>
              <span className="text-[#f2a22a]">Combo ×{combatBadge.streak}</span>
              <span className="text-[#a69f92]">KO {combatBadge.ko}</span>
            </div>
            {combatBadge.hp !== undefined && (
              <div className="mt-1 h-1.5 w-44 border border-[#ebe4d6]/20 bg-[#231d1b]">
                <div className="h-full bg-[#ef6350]" style={{ width: `${Math.max(0, Math.min(100, combatBadge.hp))}%` }} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Minimal Bottom Hint Strip (hidden when quick-slot dock takes bottom center) */}
      {showGameplayHud && !inventoryState && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex w-[min(1080px,96vw)] -translate-x-1/2 flex-col items-center">
          <div className="nc-panel border-[#ebe4d6]/38 px-4 py-1.5 text-center font-mono text-[10.5px] tracking-wide text-[#eee8dc]">
            {buildMode
              ? glyphs.hintBuild
              : cameraViewMode !== 'iso'
                ? inputDevice === 'gamepad'
                  ? `${cameraViewMode.toUpperCase()} · LS pohyb · RS rozhlížení · R3 vyrovnat · V kamera`
                  : inputDevice === 'touch'
                    ? `${cameraViewMode.toUpperCase()} · Joystick pohyb · Táhnutí rozhlížení · V kamera`
                    : cameraViewMode === 'freefly'
                      ? 'FLY · WASD let · Space/C výška · Shift zrychlení · Myš rozhlížení · V kamera'
                      : `${cameraViewMode.toUpperCase()} · WASD pohyb · Shift běh · Myš rozhlížení · Z/X otočit · V kamera${cameraViewMode === 'third' || cameraViewMode === 'orbit' || cameraViewMode === 'follow' || cameraViewMode === 'shoulder' ? ' · Kolečko zoom' : ''}`
                : `${glyphs.hintGameplay} · V kamera`}
          </div>
        </div>
      )}
    </div>
  );
};
