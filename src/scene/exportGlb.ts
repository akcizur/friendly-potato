import type * as THREE from 'three';

/**
 * Lazy-loads Three.js GLTFExporter and downloads the given Object3D as a binary .glb file.
 */
export async function exportObjectToGlb(
  object: THREE.Object3D,
  filename: string
): Promise<boolean> {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const exporter = new GLTFExporter();
  return new Promise<boolean>((resolve, reject) => {
    exporter.parse(
      object,
      (result) => {
        try {
          const isArrayBuffer = result instanceof ArrayBuffer;
          const blob = isArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = isArrayBuffer ? `${filename}.glb` : `${filename}.gltf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          resolve(true);
        } catch (err) {
          reject(err);
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}
