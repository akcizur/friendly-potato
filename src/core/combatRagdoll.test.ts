import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialLivingWorld } from './livingWorld';
import {
  checkVehicleHitNpcs,
  createCombatSystem,
  setPlayerBlocking,
  stepCombatSystem,
  triggerPlayerAttack,
} from './combatRagdoll';

test('3-hit melee combo chains jab -> hook -> uppercut and launches NPC ragdoll', () => {
  const world = createInitialLivingWorld();
  const combat = createCombatSystem(world);
  const npc = world.npcs[0];
  npc.x = 0;
  npc.z = 1.5;
  npc.yaw = Math.PI;

  const hit1 = triggerPlayerAttack(combat, world, 0, 0, 0, 0);
  assert.equal(hit1.hit, true);
  assert.equal(combat.player.comboStep, 1);

  for (let i = 0; i < 20; i++) stepCombatSystem(combat, world, 0, 0, 0, 1 / 60, true);
  const hit2 = triggerPlayerAttack(combat, world, 0, 0, 0, 0);
  assert.equal(hit2.hit, true);
  assert.equal(combat.player.comboStep, 2);

  for (let i = 0; i < 20; i++) stepCombatSystem(combat, world, 0, 0, 0, 1 / 60, true);
  const hit3 = triggerPlayerAttack(combat, world, 0, 0, 0, 0);
  assert.equal(hit3.hit, true);
  assert.equal(combat.player.comboStep, 3);
  assert.ok(['ragdoll', 'ko'].includes(combat.npcs[npc.id].state));

  // Ragdoll flies up & settles back onto ground then recovers cleanly
  for (let i = 0; i < 240; i++) {
    stepCombatSystem(combat, world, 0, 0, 0, 1 / 60, true);
  }
  assert.ok(combat.totalRagdolls >= 1);
  assert.ok(npc.y !== undefined && npc.y < 0.5, 'expected ragdoll to land back near ground');
});

test('high-speed car impact triggers instant NPC ragdoll launch and perfect parry staggers attacker', () => {
  const world = createInitialLivingWorld();
  const combat = createCombatSystem(world);
  const npc = world.npcs[1];
  npc.x = 4;
  npc.z = 4.4;

  const evts = checkVehicleHitNpcs(combat, world, 3.2, 4.4, 12, 0, 2.0, 0.85);
  assert.ok(evts.length >= 1);
  assert.equal(combat.npcs[npc.id].state, 'ragdoll');
  assert.ok(combat.npcs[npc.id].ragdoll.vx > 2, 'expected ragdoll launched forward by car');

  // Parry test on another NPC
  const npc2 = world.npcs[2];
  npc2.x = 0;
  npc2.z = 1.4;
  const c2 = combat.npcs[npc2.id];
  c2.aggressorActive = true;
  c2.state = 'windup';
  c2.stateTimer = 0.02;
  setPlayerBlocking(combat, true);
  const parryEvts = stepCombatSystem(combat, world, 0, 0, 0, 0.05, true);
  assert.ok(parryEvts.some((e) => e.tag === 'FightParry'));
  assert.equal(c2.state, 'stagger');
});
