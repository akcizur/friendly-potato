import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { collectSceneLods, updateSceneLods } from './sceneWarmup';

test('collectSceneLods disables automatic updates and finds nested LOD nodes', () => {
  const scene = new THREE.Scene();
  const parent = new THREE.Group();
  const lod = new THREE.LOD();
  lod.addLevel(new THREE.Group(), 0);
  lod.addLevel(new THREE.Group(), 12);
  parent.add(lod);
  scene.add(parent);

  const collected = collectSceneLods(scene);
  assert.equal(collected.length, 1);
  assert.equal(collected[0], lod);
  assert.equal(lod.autoUpdate, false);
});

test('updateSceneLods selects the level for the active camera distance', () => {
  const scene = new THREE.Scene();
  const lod = new THREE.LOD();
  const near = new THREE.Group();
  const far = new THREE.Group();
  lod.addLevel(near, 0);
  lod.addLevel(far, 12);
  scene.add(lod);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  const lods = collectSceneLods(scene);
  updateSceneLods(lods, camera);
  assert.equal(near.visible, true);
  assert.equal(far.visible, false);

  camera.position.set(0, 0, 20);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  updateSceneLods(lods, camera);
  assert.equal(near.visible, false);
  assert.equal(far.visible, true);
});
