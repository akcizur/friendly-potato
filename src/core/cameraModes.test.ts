import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCameraViewMode } from './cameraModes';

test('keeps the three supported camera modes', () => {
  assert.equal(normalizeCameraViewMode('iso'), 'iso');
  assert.equal(normalizeCameraViewMode('third'), 'third');
  assert.equal(normalizeCameraViewMode('first'), 'first');
});

test('migrates legacy specialist views to the universal third-person camera', () => {
  for (const legacy of ['orbit', 'follow', 'shoulder', 'dolly', 'freefly']) {
    assert.equal(normalizeCameraViewMode(legacy), 'third');
  }
});

test('unknown or invalid saved camera values fail safely to third-person', () => {
  assert.equal(normalizeCameraViewMode(undefined), 'third');
  assert.equal(normalizeCameraViewMode(null), 'third');
  assert.equal(normalizeCameraViewMode('invalid'), 'third');
  assert.equal(normalizeCameraViewMode(42), 'third');
});
