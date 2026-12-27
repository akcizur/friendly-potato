/**
 * Articulated NPC ragdoll physics & upgraded melee fight / combo system.
 * Pure TypeScript (zero Three.js imports) — fully testable in Node.
 */

import type { LivingWorldState, NpcEntity } from './livingWorld';
import { COURSE } from './locomotion';

export type NpcCombatState =
  | 'calm'
  | 'alert'
  | 'circle'
  | 'windup'
  | 'strike'
  | 'stagger'
  | 'ragdoll'
  | 'getup'
  | 'ko';

export interface LimbSpring {
  angle: number;
  vel: number;
}

export interface NpcRagdollPose {
  // World root tumble state (used directly when in ragdoll / getup)
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitch: number; // body tilt forward/back (rad, PI/2 ≈ lying flat on face, -PI/2 ≈ lying on back)
  pitchVel: number;
  roll: number; // body tilt sideways (rad)
  rollVel: number;
  yawSpin: number;
  yawSpinVel: number;
  // Articulated joint spring states (rad)
  headPitch: LimbSpring;
  headRoll: LimbSpring;
  torsoPitch: LimbSpring;
  torsoTwist: LimbSpring;
  lShoulderX: LimbSpring;
  lElbowX: LimbSpring;
  rShoulderX: LimbSpring;
  rElbowX: LimbSpring;
  lHipX: LimbSpring;
  lKneeX: LimbSpring;
  rHipX: LimbSpring;
  rKneeX: LimbSpring;
  restTimer: number;
  getupBlend: number; // 0 = full ragdoll, 1 = standing
  bounceCount: number;
}

export interface NpcCombatEntity {
  npcId: number;
  name: string;
  hp: number;
  maxHp: number;
  stamina: number;
  state: NpcCombatState;
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  aggressorActive: boolean;
  ragdollBlend: number; // 0 = normal walk, 1 = pure ragdoll
  ragdoll: NpcRagdollPose;
  lastHitLabel: string;
}

export interface PlayerCombatState {
  comboStep: 0 | 1 | 2 | 3; // 0 = idle, 1 = jab, 2 = cross/hook, 3 = finisher uppercut
  comboWindow: number; // time left to chain next hit
  attackActiveTimer: number;
  attackCooldown: number;
  hitstopTimer: number; // micro-freeze frames on heavy hit / KO
  parryWindow: number; // active right after pressing block
  blocking: boolean;
  stamina: number;
  maxStamina: number;
  hitStreak: number;
  koCount: number;
  lastMoveLabel: string;
  damageFlash: number;
}

export interface CombatSystemState {
  npcs: Record<number, NpcCombatEntity>;
  player: PlayerCombatState;
  totalDamageDealt: number;
  totalParries: number;
  totalRagdolls: number;
}

export interface CombatEvent {
  tag:
    | 'FightJab'
    | 'FightHook'
    | 'FightUppercut'
    | 'FightParry'
    | 'FightNpcHitPlayer'
    | 'FightRagdollLaunch'
    | 'FightRagdollThud'
    | 'FightKo'
    | 'FightBlock';
  x: number;
  y: number;
  z: number;
  damage?: number;
  intensity?: number;
  text?: string;
}

function spring(angle = 0): LimbSpring {
  return { angle, vel: 0 };
}

function stepSpring(s: LimbSpring, target: number, stiffness: number, damping: number, dt: number): void {
  const acc = stiffness * (target - s.angle) - damping * s.vel;
  s.vel += acc * dt;
  s.angle += s.vel * dt;
}

function makeRagdollPose(npc: NpcEntity): NpcRagdollPose {
  return {
    x: npc.x,
    y: npc.y ?? 0,
    z: npc.z,
    vx: 0,
    vy: 0,
    vz: 0,
    pitch: 0,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    yawSpin: npc.yaw,
    yawSpinVel: 0,
    headPitch: spring(),
    headRoll: spring(),
    torsoPitch: spring(),
    torsoTwist: spring(),
    lShoulderX: spring(),
    lElbowX: spring(-0.2),
    rShoulderX: spring(),
    rElbowX: spring(-0.2),
    lHipX: spring(),
    lKneeX: spring(),
    rHipX: spring(),
    rKneeX: spring(),
    restTimer: 0,
    getupBlend: 1,
    bounceCount: 0,
  };
}

export function createCombatSystem(world: LivingWorldState): CombatSystemState {
  const npcs: Record<number, NpcCombatEntity> = {};
  for (const npc of world.npcs) {
    npcs[npc.id] = {
      npcId: npc.id,
      name: npc.name,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      state: 'calm',
      stateTimer: 0,
      attackCooldown: 0.9,
      hitFlash: 0,
      aggressorActive: false,
      ragdollBlend: 0,
      ragdoll: makeRagdollPose(npc),
      lastHitLabel: '',
    };
  }
  return {
    npcs,
    player: {
      comboStep: 0,
      comboWindow: 0,
      attackActiveTimer: 0,
      attackCooldown: 0,
      hitstopTimer: 0,
      parryWindow: 0,
      blocking: false,
      stamina: 100,
      maxStamina: 100,
      hitStreak: 0,
      koCount: 0,
      lastMoveLabel: '',
      damageFlash: 0,
    },
    totalDamageDealt: 0,
    totalParries: 0,
    totalRagdolls: 0,
  };
}

/** Launch an NPC into full articulated ragdoll physics with a directional impulse! */
export function launchNpcRagdoll(
  combat: CombatSystemState,
  npc: NpcEntity,
  impX: number,
  impY: number,
  impZ: number,
  spinHint = 1,
  markKo = false
): CombatEvent {
  let c = combat.npcs[npc.id];
  if (!c) {
    c = {
      npcId: npc.id,
      name: npc.name,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      state: 'calm',
      stateTimer: 0,
      attackCooldown: 0.9,
      hitFlash: 0,
      aggressorActive: true,
      ragdollBlend: 0,
      ragdoll: makeRagdollPose(npc),
      lastHitLabel: '',
    };
    combat.npcs[npc.id] = c;
  }

  const r = c.ragdoll;
  r.x = npc.x;
  r.y = Math.max(0.08, npc.y ?? 0);
  r.z = npc.z;
  r.vx = impX;
  r.vy = Math.max(1.8, impY);
  r.vz = impZ;

  const mag = Math.hypot(impX, impZ);
  // Tumble backwards away from blow direction
  const fx = Math.sin(npc.yaw);
  const fz = Math.cos(npc.yaw);
  const dotForward = mag > 0.1 ? (impX * fx + impZ * fz) / mag : -1;
  r.pitchVel = (dotForward >= 0 ? 1 : -1) * Math.min(9.5, 4.2 + mag * 0.65);
  r.rollVel = (spinHint >= 0 ? 1 : -1) * Math.min(7.5, 1.8 + mag * 0.35);
  r.yawSpin = npc.yaw;
  r.yawSpinVel = spinHint * Math.min(8.0, 2.2 + mag * 0.4);

  // Flail limbs wildly on initial impact
  r.headPitch.vel = -r.pitchVel * 1.4;
  r.headRoll.vel = r.rollVel * 1.3;
  r.torsoPitch.vel = -r.pitchVel * 0.8;
  r.torsoTwist.vel = r.yawSpinVel * 0.9;
  r.lShoulderX.vel = -9.5 - mag * 0.4;
  r.rShoulderX.vel = -7.5 - mag * 0.3;
  r.lElbowX.vel = -6.0;
  r.rElbowX.vel = -5.0;
  r.lHipX.vel = -6.5 * Math.sign(r.pitchVel || 1);
  r.rHipX.vel = 5.2 * Math.sign(r.pitchVel || 1);
  r.lKneeX.vel = 6.5;
  r.rKneeX.vel = 4.5;
  r.restTimer = 0;
  r.getupBlend = 0;
  r.bounceCount = 0;

  c.ragdollBlend = 1;
  c.state = markKo ? 'ko' : 'ragdoll';
  c.stateTimer = markKo ? 5.2 : 2.35;
  c.hitFlash = 0.28;
  c.aggressorActive = !markKo;
  combat.totalRagdolls += 1;

  return {
    tag: markKo ? 'FightKo' : 'FightRagdollLaunch',
    x: npc.x,
    y: r.y + 1.0,
    z: npc.z,
    intensity: Math.min(1, mag / 10),
    text: markKo ? `KO! ${npc.name}` : `Ragdoll · ${npc.name}`,
  };
}

/**
 * Trigger a player melee combo strike (Jab -> Cross/Hook -> Finisher Uppercut) or Heavy Kick!
 * Works smoothly against nearby living NPCs in front of the player.
 */
export function triggerPlayerAttack(
  combat: CombatSystemState,
  world: LivingWorldState,
  px: number,
  py: number,
  pz: number,
  pYaw: number,
  heavy = false
): { hit: boolean; events: CombatEvent[]; knockbackYaw?: number } {
  const events: CombatEvent[] = [];
  const p = combat.player;
  if (p.attackCooldown > 0.01) return { hit: false, events };

  // Advance 3-hit combo chain
  const nextStep: 1 | 2 | 3 = heavy
    ? 3
    : p.comboWindow > 0 && p.comboStep === 1
      ? 2
      : p.comboWindow > 0 && p.comboStep === 2
        ? 3
        : 1;

  p.comboStep = nextStep;
  p.comboWindow = nextStep === 3 ? 0.0 : 0.92;
  p.attackActiveTimer = nextStep === 3 ? 0.28 : 0.18;
  p.attackCooldown = nextStep === 3 ? 0.44 : heavy ? 0.5 : 0.24;
  p.stamina = Math.max(0, p.stamina - (nextStep === 3 ? 18 : heavy ? 22 : 9));

  const moveLabel =
    heavy ? 'Těžký kop' : nextStep === 1 ? 'Levý jab' : nextStep === 2 ? 'Pravý hák' : 'Zvedák KO!';
  p.lastMoveLabel = moveLabel;

  const fx = Math.sin(pYaw);
  const fz = Math.cos(pYaw);
  const reach = nextStep === 3 || heavy ? 2.55 : 2.15;

  // Find closest NPC inside generous forward melee arc, strongly preferring targets ahead of the player
  let targetNpc: NpcEntity | null = null;
  let bestScore = Infinity;
  for (const npc of world.npcs) {
    const c = combat.npcs[npc.id];
    if (c && (c.state === 'ko' || c.state === 'ragdoll')) continue;
    const dx = npc.x - px;
    const dz = npc.z - pz;
    const dist = Math.hypot(dx, dz);
    if (dist > reach) continue;
    const dot = dist > 0.05 ? (dx * fx + dz * fz) / dist : 1;
    if (dot < 0.2 && dist > 0.95) continue;
    const score = dist + (1 - dot) * 1.25;
    if (score < bestScore) {
      bestScore = score;
      targetNpc = npc;
    }
  }

  if (!targetNpc) {
    return { hit: false, events };
  }

  const c = combat.npcs[targetNpc.id];
  if (!c) return { hit: false, events };

  // Bonus damage if NPC was staggered / parried!
  const counterMult = c.state === 'stagger' ? 1.55 : 1.0;
  const baseDmg = heavy ? 34 : nextStep === 1 ? 16 : nextStep === 2 ? 22 : 38;
  const dmg = Math.round(baseDmg * counterMult);
  c.hp = Math.max(0, c.hp - dmg);
  c.hitFlash = 0.24;
  c.aggressorActive = true;
  c.lastHitLabel = counterMult > 1.1 ? `PROTIÚDER -${dmg}` : `${moveLabel} -${dmg}`;
  combat.totalDamageDealt += dmg;
  p.hitStreak += 1;

  const dx = targetNpc.x - px;
  const dz = targetNpc.z - pz;
  const len = Math.max(0.01, Math.hypot(dx, dz));
  const dirX = dx / len;
  const dirZ = dz / len;

  const isKo = c.hp <= 0;
  const shouldRagdoll = isKo || nextStep === 3 || heavy || (c.state === 'stagger' && c.stateTimer > 0.8);

  if (shouldRagdoll) {
    const force = isKo ? 8.6 : heavy ? 7.8 : 7.0;
    const lift = isKo ? 4.8 : nextStep === 3 ? 5.2 : 3.6;
    p.hitstopTimer = isKo ? 0.08 : 0.048;
    if (isKo) p.koCount += 1;
    const ragEvt = launchNpcRagdoll(
      combat,
      targetNpc,
      dirX * force,
      lift,
      dirZ * force,
      nextStep === 2 ? -1 : 1,
      isKo
    );
    events.push({
      tag: nextStep === 3 || heavy ? 'FightUppercut' : 'FightHook',
      x: targetNpc.x,
      y: py + 1.25,
      z: targetNpc.z,
      damage: dmg,
      intensity: 1,
      text: isKo ? `KO! ${targetNpc.name} (-${dmg})` : `${moveLabel} (-${dmg})`,
    });
    events.push(ragEvt);
  } else {
    c.state = 'stagger';
    c.stateTimer = nextStep === 2 ? 0.65 : 0.42;
    targetNpc.x += dirX * 0.28;
    targetNpc.z += dirZ * 0.28;
    targetNpc.bumpTimer = 0.45;
    p.hitstopTimer = 0.024;
    events.push({
      tag: nextStep === 1 ? 'FightJab' : 'FightHook',
      x: targetNpc.x,
      y: py + 1.2,
      z: targetNpc.z,
      damage: dmg,
      intensity: nextStep === 2 ? 0.72 : 0.48,
      text: `${moveLabel} (-${dmg})`,
    });
  }

  return { hit: true, events, knockbackYaw: Math.atan2(dirX, dirZ) };
}

/** Step player block/parry stance state. */
export function setPlayerBlocking(combat: CombatSystemState, blocking: boolean): void {
  const p = combat.player;
  if (blocking && !p.blocking) {
    p.parryWindow = 0.24; // tight rewarding parry window!
  }
  p.blocking = blocking;
}

/** Clamp joint angle & cancel velocity when hitting an anatomical limit. */
function clampJoint(s: LimbSpring, minA: number, maxA: number): void {
  if (s.angle < minA) {
    s.angle = minA;
    if (s.vel < 0) s.vel *= -0.18;
  } else if (s.angle > maxA) {
    s.angle = maxA;
    if (s.vel > 0) s.vel *= -0.18;
  }
}

/** Hit an NPC from a moving drivable vehicle -> instant dramatic oriented ragdoll launch! */
export function checkVehicleHitNpcs(
  combat: CombatSystemState,
  world: LivingWorldState,
  carX: number,
  carZ: number,
  carVx: number,
  carVz: number,
  carHalfLen: number,
  carHalfWidth: number,
  carYaw?: number
): CombatEvent[] {
  const events: CombatEvent[] = [];
  const carSpeed = Math.hypot(carVx, carVz);
  if (carSpeed < 2.0) return events;

  const useObb = typeof carYaw === 'number';
  const cosY = useObb ? Math.cos(carYaw) : 1;
  const sinY = useObb ? Math.sin(carYaw) : 0;
  // Car local +X forward is (cosY, -sinY), local +Z right is (sinY, cosY)
  const fx = cosY;
  const fz = -sinY;
  const rx = sinY;
  const rz = cosY;
  const pad = 0.42;

  for (const npc of world.npcs) {
    const c = combat.npcs[npc.id];
    if (c && (c.state === 'ragdoll' || c.state === 'ko')) continue;
    const dx = npc.x - carX;
    const dz = npc.z - carZ;

    let hit = false;
    if (useObb) {
      const localLong = dx * fx + dz * fz;
      const localLat = dx * rx + dz * rz;
      hit = Math.abs(localLong) <= carHalfLen + pad && Math.abs(localLat) <= carHalfWidth + pad;
    } else {
      const hitRadius = Math.max(carHalfLen, carHalfWidth) * 0.72 + 0.55;
      hit = Math.hypot(dx, dz) < hitRadius;
    }

    if (hit) {
      const dist = Math.hypot(dx, dz);
      const len = Math.max(0.01, dist);
      const nx = dx / len;
      const nz = dz / len;
      const speedDir = Math.max(0.01, carSpeed);
      // Roll diagonally off bumper/hood with realistic lateral deflection
      const crossSide = dx * carVz - dz * carVx >= 0 ? 1 : -1;
      const sideX = -carVz / speedDir;
      const sideZ = carVx / speedDir;
      const launch = Math.min(14.5, Math.max(5.8, carSpeed * 1.18));
      const dmg = Math.min(72, Math.round(carSpeed * 4.0));
      if (c) c.hp = Math.max(0, c.hp - dmg);
      const isKo = c ? c.hp <= 0 : false;
      events.push(
        launchNpcRagdoll(
          combat,
          npc,
          nx * launch * 0.35 + carVx * 0.78 + sideX * crossSide * Math.min(4.2, carSpeed * 0.32),
          Math.min(6.8, 3.0 + carSpeed * 0.3),
          nz * launch * 0.35 + carVz * 0.78 + sideZ * crossSide * Math.min(4.2, carSpeed * 0.32),
          crossSide,
          isKo
        )
      );
    }
  }
  return events;
}

/**
 * Step all NPC combat AI, articulated ragdoll physics, ground bounces, wall clamping,
 * and smooth get-up recovery.
 */
export function stepCombatSystem(
  combat: CombatSystemState,
  world: LivingWorldState,
  px: number,
  py: number,
  pz: number,
  dt: number,
  playerVulnerable: boolean,
  onPlayerDamage?: (damage: number, knockX: number, knockZ: number) => void
): CombatEvent[] {
  const events: CombatEvent[] = [];
  if (dt <= 0) return events;

  const p = combat.player;
  if (p.hitstopTimer > 0) {
    p.hitstopTimer = Math.max(0, p.hitstopTimer - dt);
    return events;
  }
  if (p.comboWindow > 0) p.comboWindow = Math.max(0, p.comboWindow - dt);
  if (p.attackActiveTimer > 0) p.attackActiveTimer = Math.max(0, p.attackActiveTimer - dt);
  if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  if (p.parryWindow > 0) p.parryWindow = Math.max(0, p.parryWindow - dt);
  if (p.damageFlash > 0) p.damageFlash = Math.max(0, p.damageFlash - dt);
  p.stamina = Math.min(p.maxStamina, p.stamina + (p.blocking ? 9 : 22) * dt);

  for (const npc of world.npcs) {
    const c = combat.npcs[npc.id];
    if (!c) continue;
    if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
    if (c.attackCooldown > 0) c.attackCooldown = Math.max(0, c.attackCooldown - dt);

    const r = c.ragdoll;

    if (c.state === 'ragdoll' || c.state === 'ko') {
      c.stateTimer -= dt;
      c.ragdollBlend = Math.min(1, c.ragdollBlend + dt * 14);

      // Gravity + drag
      r.vy -= 17.5 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.pitch += r.pitchVel * dt;
      r.roll += r.rollVel * dt;
      r.yawSpin += r.yawSpinVel * dt;

      // Building wall collision bounce for flying ragdoll bodies
      for (const b of COURSE.buildings) {
        if (r.x > b.xMin - 0.35 && r.x < b.xMax + 0.35 && r.z > b.zMin - 0.35 && r.z < b.zMax + 0.35) {
          const dl = r.x - (b.xMin - 0.35);
          const dr = b.xMax + 0.35 - r.x;
          const dtz = r.z - (b.zMin - 0.35);
          const db = b.zMax + 0.35 - r.z;
          const m = Math.min(dl, dr, dtz, db);
          if (m === dl) { r.x = b.xMin - 0.35; r.vx = -Math.abs(r.vx) * 0.45; }
          else if (m === dr) { r.x = b.xMax + 0.35; r.vx = Math.abs(r.vx) * 0.45; }
          else if (m === dtz) { r.z = b.zMin - 0.35; r.vz = -Math.abs(r.vz) * 0.45; }
          else { r.z = b.zMax + 0.35; r.vz = Math.abs(r.vz) * 0.45; }
          r.pitchVel *= -0.5;
        }
      }

      // Ground contact (pelvis sits naturally at ~0.16m above asphalt with zero sinking)
      const groundY = 0.16;
      const speedHoriz = Math.hypot(r.vx, r.vz);

      // Bowling-pin chain reaction: airborne ragdoll knocks into standing NPCs!
      if (speedHoriz > 2.8) {
        for (const other of world.npcs) {
          if (other.id === npc.id) continue;
          const oc = combat.npcs[other.id];
          if (!oc || oc.state === 'ragdoll' || oc.state === 'ko') continue;
          const ox = other.x - r.x;
          const oz = other.z - r.z;
          const odist = Math.hypot(ox, oz);
          if (odist < 0.92) {
            const olen = Math.max(0.01, odist);
            const push = Math.min(6.2, speedHoriz * 0.72);
            events.push(
              launchNpcRagdoll(
                combat,
                other,
                (ox / olen) * push,
                2.4 + push * 0.18,
                (oz / olen) * push,
                ox * r.vz - oz * r.vx >= 0 ? 1 : -1,
                false
              )
            );
            r.vx *= 0.52;
            r.vz *= 0.52;
          }
        }
      }

      if (r.y <= groundY) {
        if (r.vy < -2.4 && r.bounceCount < 3) {
          const impact = Math.min(1, Math.abs(r.vy) / 10);
          events.push({
            tag: 'FightRagdollThud',
            x: r.x,
            y: groundY,
            z: r.z,
            intensity: impact,
          });
          r.vy = -r.vy * 0.3;
          r.pitchVel *= 0.6;
          r.rollVel *= 0.62;
          // Secondary shockwave whip through limbs on pavement slam
          r.headPitch.vel += (r.pitch >= 0 ? -1 : 1) * impact * 7.5;
          r.lElbowX.vel -= impact * 5.0;
          r.rElbowX.vel -= impact * 4.5;
          r.lKneeX.vel += impact * 4.8;
          r.rKneeX.vel += impact * 3.6;
          r.bounceCount += 1;
        } else {
          r.y = groundY;
          r.vy = 0;
        }
        // High asphalt sliding friction + natural body roll settle
        const damp = Math.exp(-5.6 * dt);
        r.vx *= damp;
        r.vz *= damp;
        r.yawSpinVel *= damp;

        const faceDown = r.pitch >= 0;
        const targetFlat = faceDown ? Math.PI * 0.5 : -Math.PI * 0.5;
        const targetRoll = (npc.id % 2 === 0 ? 1 : -1) * 0.08;
        r.pitchVel += (26 * (targetFlat - r.pitch) - 7.8 * r.pitchVel) * dt;
        r.rollVel += (20 * (targetRoll - r.roll) - 7.0 * r.rollVel) * dt;
        if (Math.hypot(r.vx, r.vz) < 0.25) r.restTimer += dt;
      }

      // Gravity-projected articulated multi-limb spring dynamics + anatomical joint limits
      const onFloor = r.y <= groundY + 0.06;
      const faceDown = r.pitch >= 0;
      const sideSign = npc.id % 2 === 0 ? 1 : -1;
      const sinP = Math.sin(r.pitch);
      const k = onFloor ? 20 : 9.5;
      const d = onFloor ? 5.8 : 1.9;

      // Head naturally turns to cheek on ground, snaps opposite to tumble in air
      stepSpring(r.headPitch, onFloor ? (faceDown ? -0.18 : 0.22) : -sinP * 0.42, k, d, dt);
      stepSpring(r.headRoll, onFloor ? sideSign * 0.48 : r.rollVel * 0.08, k, d, dt);
      stepSpring(r.torsoPitch, onFloor ? 0.0 : sinP * 0.22, k, d, dt);
      stepSpring(r.torsoTwist, onFloor ? sideSign * 0.14 : r.yawSpinVel * 0.06, k, d, dt);

      // Arms sprawl asymmetrically so NPCs look authentically limp rather than stiff boards
      stepSpring(r.lShoulderX, onFloor ? (faceDown ? -2.25 : -0.65) : -1.9 - sinP * 0.4, k, d, dt);
      stepSpring(r.rShoulderX, onFloor ? (faceDown ? -1.42 : -0.28) : -1.4 + sinP * 0.35, k, d, dt);
      stepSpring(r.lElbowX, onFloor ? (faceDown ? -0.95 : -0.42) : -0.78, k, d, dt);
      stepSpring(r.rElbowX, onFloor ? (faceDown ? -0.62 : -0.58) : -0.62, k, d, dt);

      // Legs bend organically at hip & knee (natural sprawl)
      stepSpring(r.lHipX, onFloor ? (faceDown ? -0.05 : -0.24) : -0.48, k, d, dt);
      stepSpring(r.rHipX, onFloor ? (faceDown ? -0.12 : 0.04) : 0.32, k, d, dt);
      stepSpring(r.lKneeX, onFloor ? (faceDown ? 0.38 : 0.56) : 0.92, k, d, dt);
      stepSpring(r.rKneeX, onFloor ? (faceDown ? 0.16 : 0.28) : 0.64, k, d, dt);

      // Enforce realistic anatomical joint limits (no backwards elbows or knees!)
      clampJoint(r.headPitch, -0.75, 0.72);
      clampJoint(r.headRoll, -0.65, 0.65);
      clampJoint(r.torsoPitch, -0.55, 0.62);
      clampJoint(r.torsoTwist, -0.55, 0.55);
      clampJoint(r.lShoulderX, -2.95, 0.95);
      clampJoint(r.rShoulderX, -2.95, 0.95);
      clampJoint(r.lElbowX, -2.25, -0.05);
      clampJoint(r.rElbowX, -2.25, -0.05);
      clampJoint(r.lHipX, -1.65, 0.65);
      clampJoint(r.rHipX, -1.65, 0.65);
      clampJoint(r.lKneeX, 0.02, 2.15);
      clampJoint(r.rKneeX, 0.02, 2.15);

      // Sync NPC logical anchor to ragdoll position so player & camera track correctly
      npc.x = r.x;
      npc.y = r.y;
      npc.z = r.z;
      npc.speed = 0;

      // Get up after resting (KO revives gently with 100% HP after ~5s so town stays alive!)
      if (c.stateTimer <= 0 && (onFloor || r.restTimer > 0.3)) {
        if (c.state === 'ko') {
          c.hp = c.maxHp;
          c.aggressorActive = false;
        }
        c.state = 'getup';
        c.stateTimer = 0.95;
        r.getupBlend = 0;
      }
      continue;
    }

    if (c.state === 'getup') {
      c.stateTimer -= dt;
      const u = Math.min(1, 1 - c.stateTimer / 0.95);
      // Smooth ease-in-out rise: roll -> push-up -> kneel -> stand
      const ease = u * u * (3 - 2 * u);
      r.getupBlend = ease;
      c.ragdollBlend = 1 - ease;
      r.pitch *= 1 - Math.min(1, dt * 6.5);
      r.roll *= 1 - Math.min(1, dt * 6.5);
      r.y = 0.16 * (1 - ease);
      npc.y = r.y;
      npc.speed = 0;
      const pushPhase = Math.sin(u * Math.PI);
      stepSpring(r.torsoPitch, pushPhase * 0.42, 24, 6, dt);
      stepSpring(r.headPitch, -pushPhase * 0.18, 24, 6, dt);
      stepSpring(r.headRoll, 0, 24, 6, dt);
      stepSpring(r.torsoTwist, 0, 24, 6, dt);
      stepSpring(r.lShoulderX, -pushPhase * 0.95, 24, 6, dt);
      stepSpring(r.rShoulderX, -pushPhase * 0.95, 24, 6, dt);
      stepSpring(r.lElbowX, -pushPhase * 0.65 - 0.15, 24, 6, dt);
      stepSpring(r.rElbowX, -pushPhase * 0.65 - 0.15, 24, 6, dt);
      stepSpring(r.lHipX, -pushPhase * 0.68, 24, 6, dt);
      stepSpring(r.rHipX, -pushPhase * 0.35, 24, 6, dt);
      stepSpring(r.lKneeX, pushPhase * 1.15, 24, 6, dt);
      stepSpring(r.rKneeX, pushPhase * 0.68, 24, 6, dt);
      if (c.stateTimer <= 0) {
        c.ragdollBlend = 0;
        r.pitch = 0;
        r.roll = 0;
        r.y = 0;
        npc.y = 0;
        c.state = c.aggressorActive ? 'circle' : 'calm';
        c.stateTimer = 1.2;
      }
      continue;
    }

    // Normal calm / fighting AI states
    c.ragdollBlend = Math.max(0, c.ragdollBlend - dt * 6);
    if (!c.aggressorActive) {
      c.state = 'calm';
      // Slow passive regen when calm
      c.hp = Math.min(c.maxHp, c.hp + 2.5 * dt);
      continue;
    }

    const dx = px - npc.x;
    const dz = pz - npc.z;
    const dist = Math.hypot(dx, dz);
    const toPlayerYaw = Math.atan2(dx, dz);

    // Lose aggro if player runs far away (> 14m)
    if (dist > 14.0 || Math.abs(py - (npc.y ?? 0)) > 2.4) {
      c.aggressorActive = false;
      c.state = 'calm';
      continue;
    }

    if (c.state === 'stagger') {
      c.stateTimer -= dt;
      npc.speed = 0;
      npc.yaw = toPlayerYaw;
      if (c.stateTimer <= 0) {
        c.state = 'circle';
        c.stateTimer = 0.65;
      }
      continue;
    }

    if (c.state === 'windup') {
      c.stateTimer -= dt;
      npc.yaw = toPlayerYaw;
      npc.speed = 0;
      if (c.stateTimer <= 0) {
        c.state = 'strike';
        c.stateTimer = 0.22;
        if (dist <= 2.15 && playerVulnerable) {
          if (p.parryWindow > 0) {
            // Perfect Parry!
            c.state = 'stagger';
            c.stateTimer = 1.35;
            combat.totalParries += 1;
            p.hitstopTimer = 0.055;
            p.lastMoveLabel = 'PARRY!';
            events.push({
              tag: 'FightParry',
              x: px,
              y: py + 1.25,
              z: pz,
              text: `PARRY! ${npc.name} omráčen`,
            });
          } else if (p.blocking) {
            p.stamina = Math.max(0, p.stamina - 12);
            events.push({
              tag: 'FightBlock',
              x: px,
              y: py + 1.15,
              z: pz,
              damage: 3,
              text: 'Vyblokováno',
            });
            onPlayerDamage?.(3, -Math.sin(toPlayerYaw) * 0.2, -Math.cos(toPlayerYaw) * 0.2);
          } else {
            p.damageFlash = 0.24;
            p.hitStreak = 0;
            const dmg = 9;
            events.push({
              tag: 'FightNpcHitPlayer',
              x: px,
              y: py + 1.2,
              z: pz,
              damage: dmg,
              text: `${npc.name} zasadil úder (-${dmg} HP)`,
            });
            onPlayerDamage?.(dmg, Math.sin(toPlayerYaw) * 0.55, Math.cos(toPlayerYaw) * 0.55);
          }
        }
      }
      continue;
    }

    if (c.state === 'strike') {
      c.stateTimer -= dt;
      if (c.stateTimer <= 0) {
        c.state = 'circle';
        c.attackCooldown = 1.35;
      }
      continue;
    }

    // Approach or circle player ready to fight
    npc.yaw = toPlayerYaw;
    if (dist > 1.75) {
      const chase = 2.65;
      const len = Math.max(0.01, dist);
      npc.x += (dx / len) * chase * dt;
      npc.z += (dz / len) * chase * dt;
      npc.speed = chase;
      npc.walkPhase += dt * 7.2;
    } else {
      // Strafe gently waiting for attack window
      const sx = -dz / Math.max(0.01, dist);
      const sz = dx / Math.max(0.01, dist);
      npc.x += sx * 0.65 * dt;
      npc.z += sz * 0.65 * dt;
      npc.speed = 0.65;
      if (c.attackCooldown <= 0) {
        c.state = 'windup';
        c.stateTimer = 0.42; // clear readable windup so player can parry!
      }
    }
  }

  return events;
}
