import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItem,
  applySuitPreset,
  canCraftRecipe,
  computeEquipmentStats,
  craftRecipe,
  createInitialInventoryState,
  DEFAULT_SUIT_PRESETS,
  equipItem,
  interactWithWorldObject,
  RECIPES,
  unequipSlot,
  useInventoryItem,
} from './inventory';

test('backpack expands carrying capacity from 50 to 70 kg and detects overload', () => {
  const s0 = createInitialInventoryState();
  const withPack = computeEquipmentStats(s0);
  assert.equal(withPack.capacity, 70);
  assert.equal(withPack.overloaded, false);
  assert.equal(withPack.canSprint, true);

  const withoutPack = unequipSlot(s0, 'back').next;
  assert.equal(computeEquipmentStats(withoutPack).capacity, 50);

  const heavy = addItem(withoutPack, 'iron', 40); // +60 kg
  const heavyStats = computeEquipmentStats(heavy);
  assert.equal(heavyStats.overloaded, true);
  assert.equal(heavyStats.canSprint, false);
  assert.ok(heavyStats.speedMultiplier < 1);
});

test('equipping and unequipping wearable gear swaps inventory items cleanly', () => {
  const s0 = createInitialInventoryState();
  const eq = equipItem(s0, 'hat_straw');
  assert.equal(eq.ok, true);
  assert.equal(eq.next.equipment.head, 'hat_straw');
  assert.equal(eq.next.items.hat_straw ?? 0, 0);

  const un = unequipSlot(eq.next, 'head');
  assert.equal(un.ok, true);
  assert.equal(un.next.equipment.head, null);
  assert.equal(un.next.items.hat_straw, 1);
});

test('crafting consumes inputs and produces target item', () => {
  const s0 = createInitialInventoryState();
  const pickRecipe = RECIPES.find((r) => r.id === 'r_pick')!;
  assert.equal(canCraftRecipe(s0, pickRecipe), true);

  const res = craftRecipe(s0, 'r_pick');
  assert.equal(res.ok, true);
  assert.equal(res.next.items.pickaxe, 1);
  assert.equal(res.next.items.wood, s0.items.wood - 2);
  assert.equal(res.next.items.iron, s0.items.iron - 3);
});

test('world interactions gate iron chest on key and ore rock on pickaxe', () => {
  const s0 = createInitialInventoryState();
  const chestRes = interactWithWorldObject(s0, 'world_chest');
  assert.equal(chestRes.ok, true);
  assert.equal(chestRes.next.world.chestLooted, true);

  const rockNoPick = interactWithWorldObject(s0, 'world_rock');
  assert.equal(rockNoPick.ok, false);

  const crafted = craftRecipe(s0, 'r_pick').next;
  const rockWithPick = interactWithWorldObject(crafted, 'world_rock');
  assert.equal(rockWithPick.ok, true);
  assert.equal(rockWithPick.next.world.rockMined, true);

  const ironRes = interactWithWorldObject(rockWithPick.next, 'world_iron_chest');
  assert.equal(ironRes.ok, true);
  assert.equal(ironRes.next.items.armor_iron, 1);
  assert.equal(ironRes.next.items.medkit, 1);
  assert.equal(ironRes.next.items.key_iron ?? 0, 0);
});

test('consuming food and applying suit presets update vitals and equipment', () => {
  const s0 = createInitialInventoryState();
  const ate = useInventoryItem(s0, 'bread');
  assert.equal(ate.ok, true);
  assert.equal(ate.next.vitals.energy, Math.min(100, s0.vitals.energy + 15));

  const fighter = DEFAULT_SUIT_PRESETS.find((p) => p.id === 'fighter')!;
  const suited = applySuitPreset(ate.next, fighter).next;
  assert.equal(suited.equipment.head, 'hat_iron');
  assert.equal(suited.equipment.torso, 'armor_iron');
  assert.ok(computeEquipmentStats(suited).armor >= 20);
});
