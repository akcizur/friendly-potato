import * as THREE from 'three';

/**
 * Finds every LOD node once at scene startup and switches off renderer-managed
 * updates so the active camera can be applied explicitly before each render.
 */
export function collectSceneLods(scene: THREE.Scene): THREE.LOD[] {
  const lods: THREE.LOD[] = [];
  scene.traverse((object) => {
    if ((object as THREE.LOD).isLOD) {
      const lod = object as THREE.LOD;
      lod.autoUpdate = false;
      lods.push(lod);
    }
  });
  return lods;
}

/** Apply LOD thresholds to the camera that will actually render this frame. */
export function updateSceneLods(lods: readonly THREE.LOD[], camera: THREE.Camera): void {
  camera.updateMatrixWorld(true);
  for (let i = 0; i < lods.length; i++) {
    lods[i].update(camera);
  }
}

/**
 * Compile and draw each camera family into a tiny off-screen target before the
 * loading screen is dismissed. This primes shader programs and GPU texture
 * uploads without flashing warm-up frames into the visible canvas.
 */
export async function warmupSceneViews(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  cameras: readonly THREE.Camera[],
  lods: readonly THREE.LOD[],
  shouldCancel?: () => boolean
): Promise<void> {
  const size = 32;
  const target = new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: true,
    stencilBuffer: false,
  });
  target.texture.generateMipmaps = false;

  const previousTarget = renderer.getRenderTarget();
  const previousViewport = renderer.getViewport(new THREE.Vector4());
  const previousScissor = renderer.getScissor(new THREE.Vector4());
  const previousScissorTest = renderer.getScissorTest();
  const previousAutoClear = renderer.autoClear;

  try {
    scene.updateMatrixWorld(true);
    renderer.setRenderTarget(target);
    renderer.setViewport(0, 0, size, size);
    renderer.setScissorTest(false);
    renderer.autoClear = true;

    const compileAsync = (
      renderer as THREE.WebGLRenderer & {
        compileAsync?: (targetScene: THREE.Scene, targetCamera: THREE.Camera) => Promise<void>;
      }
    ).compileAsync;

    for (let i = 0; i < cameras.length; i++) {
      if (shouldCancel?.()) break;
      const camera = cameras[i];
      camera.updateMatrixWorld(true);
      for (let j = 0; j < lods.length; j++) {
        lods[j].update(camera);
      }

      if (compileAsync) {
        await compileAsync.call(renderer, scene, camera);
      } else {
        renderer.compile(scene, camera);
      }
      if (shouldCancel?.()) break;

      renderer.setRenderTarget(target);
      renderer.setViewport(0, 0, size, size);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
    }
  } finally {
    if (!shouldCancel?.()) {
      renderer.setRenderTarget(previousTarget);
      renderer.setViewport(previousViewport);
      renderer.setScissor(previousScissor);
      renderer.setScissorTest(previousScissorTest);
      renderer.autoClear = previousAutoClear;
      renderer.info.reset();
    }
    target.dispose();
  }
}
