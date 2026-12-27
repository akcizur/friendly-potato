import { DEFAULT_TRANSITION_CONFIG, type CameraTransitionConfig } from './cameraTransition';
import type { IsoProjectionMode } from './isometricGrid';

export type GameMode = 'title' | 'playing' | 'paused' | 'victory';

export type PlayMode = 'game' | 'build';

export type StudioDrawer = 'none' | 'settings' | 'animator' | 'catalog' | 'story' | 'package' | 'checklist';

export interface StudioCameraSettings {
  isoProjection: IsoProjectionMode;
  transition: CameraTransitionConfig;
  showGizmos: boolean;
  timeScale: number;
}

export const DEFAULT_CAMERA_SETTINGS: StudioCameraSettings = {
  isoProjection: 'true',
  transition: DEFAULT_TRANSITION_CONFIG,
  showGizmos: true,
  timeScale: 1.0,
};

export type AnimationCategory = 'Lokomoce' | 'Terén' | 'Interakce' | 'Souboj';

export type AnimatorStateId =
  | 'Locomotion'
  | 'CrouchBlend'
  | 'Jump'
  | 'Fall'
  | 'Land'
  | 'Slide'
  | 'ClimbLedge'
  | 'GetUp'
  | 'Interact'
  | 'Attack'
  | 'Block'
  | 'HitReact'
  | 'Knockdown'
  | 'Death';

export interface MovementConfig {
  walkSpeed: number;
  runSpeed: number;
  crouchSpeed: number;
  rotationSpeed: number;
  gravity: number;
  jumpHeight: number;
  rayLength: number;
  sphereRadius: number;
  interactRange: number;
  applyRootMotion: boolean;
  transitionDuration: number;
  packageName: string;
  packageVersion: string;
  displayName: string;
  authorName: string;
  unityVersion: string;
}

export const DEFAULT_CONFIG: MovementConfig = {
  walkSpeed: 2.75,
  runSpeed: 6.2,
  crouchSpeed: 1.55,
  rotationSpeed: 14.0,
  gravity: -9.81,
  jumpHeight: 0.72,
  rayLength: 0.25,
  sphereRadius: 0.2,
  interactRange: 2.0,
  applyRootMotion: true,
  transitionDuration: 0.15,
  packageName: 'com.yourstudio.movementanimsetclone',
  packageVersion: '1.0.0',
  displayName: 'Movement Animset Clone',
  authorName: 'Your Studio',
  unityVersion: '2021.3',
};

export interface AnimationClipMeta {
  id: string;
  name: string;
  czechLabel: string;
  category: AnimationCategory;
  duration: number;
  loopTime: boolean;
  bakeIntoPosePosition: boolean;
  bakeIntoPoseRotation: boolean;
  rootMotionDefault: boolean;
  blendNode?: { x: number; y: number };
  stateTarget: AnimatorStateId;
  description: string;
  events: Array<{ time: number; tag: string }>;
}

export interface BlendWeights {
  idle: number;
  walkFwd: number;
  walkBack: number;
  walkLeft: number;
  walkRight: number;
  runFwd: number;
  runBack: number;
  runLeft: number;
  runRight: number;
}

export interface InputSnapshot {
  moveX: number; // -1..1 (A/D)
  moveZ: number; // -1..1 (S/W, +1 forward)
  sprint: boolean;
  crouchToggle: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  attackPressed: boolean;
  blockHeld: boolean;
}

export type InteractableKind =
  | 'button'
  | 'lever'
  | 'door'
  | 'pickup'
  | 'ledge'
  | 'slide'
  | 'combat'
  | 'knockdown';

export interface InteractableItem {
  id: string;
  kind: InteractableKind;
  label: string;
  actionLabel: string;
  x: number;
  y: number;
  z: number;
  anchorY: number;
  radius: number;
  active: boolean;
  clipId: string;
}

export interface AnimationEventEntry {
  id: number;
  time: number;
  tag: string;
  source: string;
}

export interface LocomotionState {
  // World transform
  x: number;
  y: number;
  z: number;
  yaw: number; // radians, 0 faces -Z (toward demo obstacles)
  vx: number;
  vy: number;
  vz: number;
  lastRootDeltaX: number;
  lastRootDeltaZ: number;

  // Animator parameters (exact names from spec Section 4)
  speedParam: number; // 0..1 normalized
  directionParam: number; // -1..1
  moveXSmoothed: number; // -1..1
  moveYSmoothed: number; // -1..1
  isGrounded: boolean;
  isCrouching: boolean;
  groundHeight: number;
  surfaceName: string;

  // State machine
  activeState: AnimatorStateId;
  previousState: AnimatorStateId;
  stateTime: number;
  activeClipId: string | null;
  activeClipDuration: number;
  activeClipLoop: boolean;
  transitionTimer: number;
  cyclePhase: number; // 0..1 normalized walk/run stride cycle
  lastFootstepIndex: number;
  attackVariant: number; // alternates Punch L / R
  previewTimer: number; // keeps catalog locomotion preview playing cleanly until player moves
  elapsed: number;
  hitCount: number;
  blendWeights: BlendWeights;

  // World interactables
  interactables: InteractableItem[];
  nearestInteractableId: string | null;
  doorOpenAmount: number; // 0..1
  buildingDoorOpenAmount: number; // 0..1 (auto sliding double doors on enclosed building)
  isIndoor: boolean;
  leverAngle: number; // 0..1
  buttonPressedAmount: number; // 0..1
  dummyHitTilt: number; // radians recoil on punch
  dummyHitVel: number;
  cubePickedUp: boolean;
  pendingClimbMount: boolean;

  // Gameplay feel & course mastery
  coyoteTimer: number;
  jumpBufferTimer: number;
  hitstopTimer: number;
  cameraTrauma: number;
  completedStationIds: string[];
  courseTimer: number;

  // Real gait state machine (idle → chůze → klus → sprint → úkrok → otočka → zastavení)
  gaitPhase?: GaitPhase;
  gaitBlend?: number;
  prevTargetYaw?: number;
  turnTimer?: number;
  stopTimer?: number;
  lastMoveSpeed?: number;

  // Event relay log
  events: AnimationEventEntry[];
  nextEventId: number;
  lastEventTag: string | null;
  lastEventTime: number;
}

export interface HudSnapshot {
  activeState: AnimatorStateId;
  activeClipId: string | null;
  speedParam: number;
  worldSpeedMs: number;
  directionParam: number;
  moveX: number;
  moveY: number;
  isGrounded: boolean;
  isCrouching: boolean;
  surfaceName: string;
  elevation: number;
  gaitPhase?: GaitPhase;
  nearestInteractable: {
    id: string;
    label: string;
    actionLabel: string;
    kind: InteractableKind;
    active: boolean;
  } | null;
  lastEventTag: string | null;
  events: AnimationEventEntry[];
  blendWeights: BlendWeights;
  worldX: number;
  worldZ: number;
  doorOpen: boolean;
  buildingDoorOpen: boolean;
  isIndoor: boolean;
  leverOn: boolean;
  cubePickedUp: boolean;
  buttonActive: boolean;
  completedCount: number;
  totalStations: number;
  completedStationIds: string[];
  courseTimer: number;
  hitCount: number;
}

export type GaitPhase =
  | 'idle'
  | 'walk'
  | 'jog'
  | 'sprint'
  | 'sidestep'
  | 'turn_in_place'
  | 'stop';

export const GAIT_LABELS_CS: Record<GaitPhase, string> = {
  idle: 'Klid',
  walk: 'Chůze',
  jog: 'Klus',
  sprint: 'Sprint',
  sidestep: 'Úkrok',
  turn_in_place: 'Otočka',
  stop: 'Zastavení',
};

export type CameraViewMode = 'iso' | 'third' | 'first';

export type EnvironmentPresetId =
  | 'golden_hour'
  | 'overcast'
  | 'neon_night'
  | 'studio_softbox'
  | 'midday_desert'
  | 'dusk_blue_hour'
  | 'dust_storm';

export type TonemapMode = 'aces' | 'agx';

export type SubtitleSize = 'S' | 'M' | 'L' | 'XL';
export type SubtitleBackdrop = 'off' | 'subtle' | 'on';

export interface SubtitleSettings {
  enabled: boolean;
  size: SubtitleSize; // default 'L'
  backdrop: SubtitleBackdrop; // default 'subtle'
  karaoke: boolean; // default false
}

export const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  enabled: true,
  size: 'L',
  backdrop: 'subtle',
  karaoke: false,
};

export interface SubtitleCue {
  id: number;
  speaker?: string;
  text: string;
  durationMs: number;
  startedAt: number;
}

export interface PlaybackSettings {
  playing: boolean;
  speed: number; // 0.25 .. 2.0
  loop: boolean;
  onionSkin: boolean;
  rootMotionEnabled: boolean;
  scrubTime: number | null; // null = live, 0..1 = normalized scrubbed frame
}

export const DEFAULT_PLAYBACK_SETTINGS: PlaybackSettings = {
  playing: true,
  speed: 1.0,
  loop: true,
  onionSkin: false,
  rootMotionEnabled: true,
  scrubTime: null,
};

export type BlendModeKind = 'crossfade' | 'additive' | 'override';

export interface BlendLayerConfig {
  enabled: boolean;
  clipA: string;
  clipB: string;
  weight: number; // 0 = 100% A, 1 = 100% B
  mirror: boolean;
  mode?: BlendModeKind;
}

export const DEFAULT_BLEND_LAYER: BlendLayerConfig = {
  enabled: false,
  clipA: 'walk_fwd',
  clipB: 'run_fwd',
  weight: 0.5,
  mirror: false,
  mode: 'crossfade',
};

export interface PostEffectSettings {
  bloom: boolean;
  ssao: boolean;
  chromaticAberration: boolean;
  vignette: boolean;
  grain: boolean;
  dof: boolean;
  dofStrength: number; // 0..1 tilt-shift miniature effect strength
  motionBlur: boolean;
  tonemap: TonemapMode;
  exposure: number; // multiplier 0.6..1.5
}

export const DEFAULT_POST_EFFECTS: PostEffectSettings = {
  bloom: true,
  ssao: true,
  chromaticAberration: false,
  vignette: true,
  grain: true,
  dof: true,
  dofStrength: 0.78,
  motionBlur: true,
  tonemap: 'aces',
  exposure: 1.0,
};

export interface MouseLookSettings {
  sensitivity: number; // 0.25 .. 2.5
  acceleration: number; // 0.0 .. 1.0
  invertY: boolean;
}

export const DEFAULT_MOUSE_LOOK: MouseLookSettings = {
  sensitivity: 1.0,
  acceleration: 0.25,
  invertY: false,
};

export interface CustomClipOverride {
  id: string;
  baseClipId?: string;
  name?: string;
  czechLabel?: string;
  loopTime?: boolean;
  speedMultiplier?: number;
  mirror?: boolean;
  retargetProfile?: string;
  isDuplicate?: boolean;
}

export interface PerfMetrics {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  memoryMb: number | null;
  activePasses?: string[];
}

export interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warn';
}

