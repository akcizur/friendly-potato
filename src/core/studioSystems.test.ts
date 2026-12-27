import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from './eventBus';
import { loadVersioned, saveVersioned, type StorageLike } from './persistence';
import { ENVIRONMENT_PRESETS, getEnvironmentPreset } from './environmentPresets';
import {
  computeSubtitleDurationMs,
  enqueueSubtitle,
  exportSubtitlesAsSrt,
  exportSubtitlesAsVtt,
} from '../dialogue/subtitleQueue';
import { buildTimelineFromTake, DEFAULT_STORY_TAKES } from './storyTakes';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('EventBus delivers typed events and isolates listener failures', () => {
  const bus = new EventBus();
  const seen: string[] = [];
  const off1 = bus.on('ui:toast', () => {
    throw new Error('boom');
  });
  bus.on('ui:toast', (p) => seen.push(p.message));
  bus.emit('ui:toast', { message: 'Ahoj' });
  off1();
  bus.emit('ui:toast', { message: 'Svete' });
  assert.deepEqual(seen, ['Ahoj', 'Svete']);
});

test('loadVersioned runs migrations sequentially and handles corrupt JSON safely', () => {
  const store = makeMemoryStorage();
  saveVersioned('cfg', 1, { volume: 0.5 }, store);
  const migrated = loadVersioned(
    'cfg',
    2,
    { master: 0.85, muted: false },
    {
      1: (old) => ({ master: (old as { volume: number }).volume, muted: true }),
    },
    store
  );
  assert.equal(migrated.master, 0.5);
  assert.equal(migrated.muted, true);

  store.setItem('broken', '{not valid json');
  assert.deepEqual(loadVersioned('broken', 1, { ok: true }, undefined, store), { ok: true });
});

test('ENVIRONMENT_PRESETS includes all 7 presets including dusk_blue_hour and dust_storm', () => {
  const ids = ENVIRONMENT_PRESETS.map((p) => p.id);
  assert.equal(ENVIRONMENT_PRESETS.length, 7);
  for (const required of [
    'golden_hour',
    'overcast',
    'neon_night',
    'studio_softbox',
    'midday_desert',
    'dusk_blue_hour',
    'dust_storm',
  ] as const) {
    assert.ok(ids.includes(required), `Missing preset ${required}`);
    assert.ok(getEnvironmentPreset(required).fogDensity > 0);
  }
});

test('subtitleQueue handles duration bounds, urgent preemption, and SRT/VTT export', () => {
  assert.ok(computeSubtitleDurationMs('Ahoj') >= 1200);
  assert.ok(computeSubtitleDurationMs('x'.repeat(200)) <= 6000);

  const q1 = enqueueSubtitle([], {
    id: 1,
    text: 'První věta',
    priority: 'normal',
    durationMs: 2000,
  });
  assert.equal(q1.nextActive?.id, 1);

  const q2 = enqueueSubtitle([q1.nextActive!], {
    id: 2,
    text: 'Pozor!',
    priority: 'urgent',
    durationMs: 1800,
  });
  assert.equal(q2.preempted, true);
  assert.equal(q2.nextActive?.id, 2);

  const timeline = buildTimelineFromTake(DEFAULT_STORY_TAKES[0]);
  assert.ok(timeline.length >= 3);
  const srt = exportSubtitlesAsSrt(timeline);
  const vtt = exportSubtitlesAsVtt(timeline);
  assert.ok(srt.includes('00:00:00,000 -->'));
  assert.ok(vtt.startsWith('WEBVTT'));
  assert.ok(vtt.includes('00:00:00.000 -->'));
});
