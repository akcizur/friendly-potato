import * as THREE from 'three';
import { createHumanoidRig, type HumanoidRig } from './humanoidRig';

const GHOST_COUNT = 3;
const SNAPSHOT_INTERVAL = 0.11;

export interface OnionSkinTrail {
  group: THREE.Group;
  update: (source: HumanoidRig, enabled: boolean, dt: number) => void;
  dispose: () => void;
}

interface PoseSnap {
  valid: boolean;
  pos: THREE.Vector3;
  yaw: number;
  hipsPos: THREE.Vector3;
  rots: THREE.Euler[];
}

function getJoints(rig: HumanoidRig): THREE.Object3D[] {
  return [
    rig.hips,
    rig.spine,
    rig.chest,
    rig.neck,
    rig.head,
    rig.clavicleL,
    rig.clavicleR,
    rig.shoulderL,
    rig.elbowL,
    rig.handL,
    rig.shoulderR,
    rig.elbowR,
    rig.handR,
    rig.hipL,
    rig.kneeL,
    rig.footL,
    rig.hipR,
    rig.kneeR,
    rig.footR,
  ];
}

export function createOnionSkinTrail(): OnionSkinTrail {
  const group = new THREE.Group();
  group.name = 'OnionSkinTrail';
  group.visible = false;

  const ghosts: Array<{ rig: HumanoidRig; joints: THREE.Object3D[]; mat: THREE.MeshBasicMaterial }> = [];
  const snapshots: PoseSnap[] = [];
  let accum = 0;

  for (let i = 0; i < GHOST_COUNT; i++) {
    const gRig = createHumanoidRig();
    const opacity = 0.28 - i * 0.075;
    const mat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xf2a22a : i === 1 ? 0xdc7a38 : 0x9b5a34,
      transparent: true,
      opacity,
      depthWrite: false,
      wireframe: false,
    });
    gRig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.material = mat;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      }
    });
    gRig.root.visible = false;
    group.add(gRig.root);
    const joints = getJoints(gRig);
    ghosts.push({ rig: gRig, joints, mat });
    snapshots.push({
      valid: false,
      pos: new THREE.Vector3(),
      yaw: 0,
      hipsPos: new THREE.Vector3(),
      rots: joints.map(() => new THREE.Euler()),
    });
  }

  return {
    group,
    update(source: HumanoidRig, enabled: boolean, dt: number) {
      group.visible = enabled;
      if (!enabled) {
        for (let i = 0; i < snapshots.length; i++) snapshots[i].valid = false;
        for (let i = 0; i < ghosts.length; i++) ghosts[i].rig.root.visible = false;
        accum = 0;
        return;
      }

      accum += dt;
      if (accum >= SNAPSHOT_INTERVAL) {
        accum = 0;
        // Shift history down
        for (let i = snapshots.length - 1; i > 0; i--) {
          const dst = snapshots[i];
          const src = snapshots[i - 1];
          dst.valid = src.valid;
          dst.pos.copy(src.pos);
          dst.yaw = src.yaw;
          dst.hipsPos.copy(src.hipsPos);
          for (let j = 0; j < src.rots.length; j++) {
            dst.rots[j].copy(src.rots[j]);
          }
        }
        const sJoints = getJoints(source);
        const head = snapshots[0];
        head.valid = true;
        head.pos.copy(source.root.position);
        head.yaw = source.root.rotation.y;
        head.hipsPos.copy(source.hips.position);
        for (let j = 0; j < sJoints.length; j++) {
          head.rots[j].copy(sJoints[j].rotation);
        }
      }

      for (let i = 0; i < ghosts.length; i++) {
        const snap = snapshots[i];
        const ghost = ghosts[i];
        ghost.rig.root.visible = snap.valid;
        if (!snap.valid) continue;
        ghost.rig.root.position.copy(snap.pos);
        ghost.rig.root.rotation.y = snap.yaw;
        ghost.rig.hips.position.copy(snap.hipsPos);
        for (let j = 0; j < ghost.joints.length; j++) {
          ghost.joints[j].rotation.copy(snap.rots[j]);
        }
      }
    },
    dispose() {
      for (const g of ghosts) {
        g.mat.dispose();
        g.rig.geometries.forEach((geo) => geo.dispose());
        g.rig.materials.forEach((m) => m.dispose());
        g.rig.textures.forEach((t) => t.dispose());
      }
    },
  };
}
