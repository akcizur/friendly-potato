import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

type Replacement = {
  targetName: string;
  filename: string;
  dimensions: [number, number, number];
};

const REPLACEMENTS: Replacement[] = [
  { targetName: 'MhdBusShelter', filename: 'Bus Stop.glb', dimensions: [4.1, 2.6, 1.8] },
  { targetName: 'ParkedCar', filename: 'Car.glb', dimensions: [3.65, 1.55, 1.62] },
  { targetName: 'ParkedCar2', filename: 'SUV.glb', dimensions: [3.8, 1.8, 1.75] },
  { targetName: 'ParkedCar4', filename: 'Sports Car.glb', dimensions: [3.65, 1.25, 1.68] },
  { targetName: 'ParkedVan', filename: 'Van.glb', dimensions: [4.1, 1.9, 1.75] },
  { targetName: 'StreetBench', filename: 'Bench.glb', dimensions: [1.65, 0.88, 0.62] },
  { targetName: 'StreetTrashCan', filename: 'Trash Can.glb', dimensions: [0.52, 0.82, 0.52] },
  { targetName: 'StreetMailbox', filename: 'Mailbox.glb', dimensions: [0.52, 1.45, 0.38] },
  { targetName: 'StreetPlanter', filename: 'StreetPlanter.glb', dimensions: [1.6, 0.9, 0.82] },
  { targetName: 'StreetTree', filename: 'Tree.glb', dimensions: [2.8, 4.2, 2.8] },
];

function normalizedModel(source: THREE.Object3D, dimensions: [number, number, number]): THREE.Group {
  const model = source.clone(true);
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const sx = dimensions[0] / Math.max(size.x, 0.001);
  const sy = dimensions[1] / Math.max(size.y, 0.001);
  const sz = dimensions[2] / Math.max(size.z, 0.001);
  const wrapper = new THREE.Group();
  wrapper.add(model);
  model.position.set(-center.x * sx, -bounds.min.y * sy, -center.z * sz);
  model.scale.set(sx, sy, sz);
  model.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  return wrapper;
}

/** Loads user-provided GLBs and swaps matching static town props in place. */
export function replaceTownModels(root: THREE.Group): () => void {
  let cancelled = false;
  const loader = new GLTFLoader();

  for (const replacement of REPLACEMENTS) {
    // Respect Vite's configured base path so GitHub Pages project sites load public GLBs correctly.
    const url = `${import.meta.env.BASE_URL}models/${encodeURIComponent(replacement.filename)}`;
    loader.load(url, ({ scene: source }) => {
      if (cancelled) return;
      const targets: THREE.Object3D[] = [];
      root.traverse((node) => {
        if (node.name === replacement.targetName) targets.push(node);
      });
      for (const target of targets) {
        const parent = target.parent;
        if (!parent) continue;
        const model = normalizedModel(source, replacement.dimensions);
        model.name = target.name;
        model.position.copy(target.position);
        model.quaternion.copy(target.quaternion);
        model.scale.multiply(target.scale);
        parent.add(model);
        parent.remove(target);
      }
    });
  }

  return () => { cancelled = true; };
}
