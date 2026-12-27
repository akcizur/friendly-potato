import type { CameraViewMode, EnvironmentPresetId } from './types';
import type { SubtitleTimelineEntry } from '../dialogue/subtitleQueue';

export interface StoryTakeStep {
  id: string;
  label: string;
  clipId: string;
  cameraMode: CameraViewMode;
  envPresetId?: EnvironmentPresetId;
  speaker?: string;
  dialogue: string;
  durationSec: number;
}

export interface StoryTake {
  id: string;
  name: string;
  description: string;
  steps: StoryTakeStep[];
}

export const DEFAULT_STORY_TAKES: StoryTake[] = [
  {
    id: 'take_sidliste_intro',
    name: 'Prohlídka sídliště (Intro)',
    description: 'Úvodní filmový průlet: představení postavy, chůze, sprint a pohled z ramene.',
    steps: [
      {
        id: 's1',
        label: 'Úvodní postoj',
        clipId: 'idle',
        cameraMode: 'dolly',
        envPresetId: 'golden_hour',
        speaker: 'Režie',
        dialogue: 'Záběr jedna: zlatá hodinka na českém sídlišti. Postava čeká na první povel.',
        durationSec: 4.2,
      },
      {
        id: 's2',
        label: 'Klidná chůze',
        clipId: 'walk_fwd',
        cameraMode: 'shoulder',
        speaker: 'Průvodce',
        dialogue: 'Plynulý přechod do chůze vpřed s root-motion synchronizací došlapu.',
        durationSec: 4.0,
      },
      {
        id: 's3',
        label: 'Dynamický sprint',
        clipId: 'run_fwd',
        cameraMode: 'follow',
        envPresetId: 'dusk_blue_hour',
        speaker: 'Režie',
        dialogue: 'Přepínáme do modré hodiny a zrychlujeme na sprint.',
        durationSec: 3.8,
      },
      {
        id: 's4',
        label: 'Akční finále',
        clipId: 'punch_r',
        cameraMode: 'orbit',
        speaker: 'Kameraman',
        dialogue: 'Orbitální nájezd a závěrečný úder. Klapka!',
        durationSec: 3.5,
      },
    ],
  },
  {
    id: 'take_storm_test',
    name: 'Noční a bouřkový test',
    description: 'Ověření čitelnosti siluety a titulků v náročných atmosférických presety.',
    steps: [
      {
        id: 't1',
        label: 'Prašná bouře',
        clipId: 'crouch_idle',
        cameraMode: 'third',
        envPresetId: 'dust_storm',
        speaker: 'Technik',
        dialogue: 'Test kontrastu v prašné bouři — filmové titulky velikosti L zůstávají čitelné.',
        durationSec: 4.4,
      },
      {
        id: 't2',
        label: 'Neonová noc',
        clipId: 'block_idle',
        cameraMode: 'orbit',
        envPresetId: 'neon_night',
        speaker: 'Technik',
        dialogue: 'Přepnutí na neonovou noc: rim světla krásně vykreslují okraje postavy.',
        durationSec: 4.2,
      },
      {
        id: 't3',
        label: 'Studio softbox',
        clipId: 'jump_start',
        cameraMode: 'iso',
        envPresetId: 'studio_softbox',
        speaker: 'Režie',
        dialogue: 'Návrat do čistého studia pro kontrolu siluety skoku.',
        durationSec: 3.4,
      },
    ],
  },
];

export function buildTimelineFromTake(take: StoryTake): SubtitleTimelineEntry[] {
  let cursorMs = 0;
  return take.steps
    .filter((s) => s.dialogue.trim().length > 0)
    .map((step) => {
      const startMs = cursorMs;
      const durMs = Math.max(1200, Math.round(step.durationSec * 1000));
      cursorMs += durMs;
      return {
        startMs,
        endMs: startMs + durMs,
        speaker: step.speaker,
        text: step.dialogue,
      };
    });
}
