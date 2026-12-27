import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  age: number;
  life: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  gravity: number;
}

const POOL_SIZE = 72;
const _mat = new THREE.Matrix4();
const _hiddenMat = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -10, 0),
  new THREE.Quaternion(),
  new THREE.Vector3(0, 0, 0)
);
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export class ParticlePool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshBasicMaterial;
  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;
  private activeCount = 0;

  constructor() {
    this.geometry = new THREE.IcosahedronGeometry(0.058, 0);
    this.material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.material.userData.ps1Skip = true;
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, POOL_SIZE);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;

    for (let i = 0; i < POOL_SIZE; i++) {
      this.slots.push({
        active: false,
        age: 0,
        life: 0.4,
        px: 0,
        py: -10,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        gravity: 4,
      });
      this.mesh.setMatrixAt(i, _hiddenMat);
      _color.setHex(0xf3e4c9);
      this.mesh.setColorAt(i, _color);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    speed = 2.0,
    life = 0.45,
    size = 1.0,
    gravity = 5.5
  ): void {
    _color.setHex(hexColor);
    // Warm sunlit dust & sparks catch a gentle HDR boost for soft bloom
    if (gravity < 2.2) {
      _color.multiplyScalar(1.32);
    }
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % POOL_SIZE;
      const slot = this.slots[idx];
      if (!slot.active) this.activeCount += 1;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.75);
      slot.active = true;
      slot.age = 0;
      slot.life = life * (0.75 + Math.random() * 0.5);
      slot.px = x + (Math.random() - 0.5) * 0.16;
      slot.py = y + Math.random() * 0.08;
      slot.pz = z + (Math.random() - 0.5) * 0.16;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = speed * (0.4 + Math.random() * 0.72);
      slot.vz = Math.sin(angle) * spd;
      slot.size = size * (0.68 + Math.random() * 0.68);
      slot.gravity = gravity;
      this.mesh.setColorAt(idx, _color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    if (this.activeCount === 0) return;
    const drag = Math.exp(-2.4 * dt);
    let dirty = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      dirty = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        this.activeCount -= 1;
        this.mesh.setMatrixAt(i, _hiddenMat);
        continue;
      }
      s.vx *= drag;
      s.vz *= drag;
      s.vy -= s.gravity * dt;
      s.px += s.vx * dt;
      s.py += s.vy * dt;
      s.pz += s.vz * dt;
      if (s.py < 0.03) {
        s.py = 0.03;
        s.vy *= -0.22;
        s.vx *= 0.6;
        s.vz *= 0.6;
      }
      const t = s.age / s.life;
      // Soft swell-in then shrink-out envelope for puffs and sparks
      const env = t < 0.18 ? 0.55 + (t / 0.18) * 0.55 : Math.max(0, 1 - (t - 0.18) / 0.82) * 1.1;
      const sc = s.size * env;
      _pos.set(s.px, s.py, s.pz);
      _scale.set(sc, sc * (0.86 + 0.14 * env), sc);
      _mat.compose(_pos, _quat, _scale);
      this.mesh.setMatrixAt(i, _mat);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
