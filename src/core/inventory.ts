import { loadVersioned, saveVersioned } from './persistence';

export type ItemCategory = 'food' | 'med' | 'wear' | 'tool' | 'material' | 'key';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic';

export type EquipmentSlotId = 'head' | 'torso' | 'legs' | 'feet' | 'hands' | 'back';

export type ItemUseKind = 'eat' | 'drink' | 'heal' | 'light';

export interface ItemStats {
  armor?: number;
  speed?: number; // multiplier delta, e.g. -0.1 or +0.05
  capacity?: number; // bonus kg capacity
}

export interface ItemEffect {
  hp?: number;
  energy?: number;
  hunger?: number;
  thirst?: number;
}

export interface ItemDefinition {
  id: string;
  name: string;
  cat: ItemCategory;
  rarity: ItemRarity;
  weight: number;
  stack: number;
  slot?: EquipmentSlotId;
  use?: ItemUseKind;
  effect?: ItemEffect;
  stats?: ItemStats;
  desc: string;
}

export interface RecipeDefinition {
  id: string;
  out: string;
  outCount?: number;
  inputs: Record<string, number>;
  station: 'table';
}

export interface SuitPreset {
  id: string;
  name: string;
  slots: string[];
  custom?: boolean;
}

export type WorldObjectKind = 'chest' | 'chest_iron' | 'door' | 'campfire' | 'rock' | 'crafting';

export interface WorldObjectDef {
  id: string;
  kind: WorldObjectKind;
  label: string;
  actionLabel: string;
  x: number;
  y: number; // ground surface elevation (sidewalk = 0.08)
  z: number;
  anchorY: number;
  radius: number;
  /** Half extents for solid collision box (null if passable/walk-around or dynamic gate) */
  colliderHalfW: number;
  colliderHalfD: number;
  height: number;
  rotationY?: number;
}

export interface WorldObjectRuntimeState {
  chestLooted: boolean;
  ironChestLooted: boolean;
  doorOpen: boolean;
  campfireLit: boolean;
  rockMined: boolean;
}

export interface PlayerVitals {
  hp: number; // 0..100
  energy: number; // 0..100
  hunger: number; // 0..100, hunger need
  thirst: number; // 0..100, thirst need
  boredom: number; // 0..100, higher is more bored
  torchLit: boolean;
}

export interface InventoryState {
  items: Record<string, number>;
  equipment: Record<EquipmentSlotId, string | null>;
  quickSlots: Array<string | null>; // length 9
  customSuits: SuitPreset[];
  maxBaseWeight: number;
  world: WorldObjectRuntimeState;
  vitals: PlayerVitals;
}

export interface ComputedEquipStats {
  armor: number;
  speedMultiplier: number; // combines armor/boots bonuses + overload penalty
  capacity: number;
  totalWeight: number;
  overloaded: boolean;
  canSprint: boolean;
}

export const EQUIPMENT_SLOTS: ReadonlyArray<{ id: EquipmentSlotId; label: string }> = [
  { id: 'head', label: 'Hlava' },
  { id: 'torso', label: 'Trup' },
  { id: 'legs', label: 'Nohy' },
  { id: 'feet', label: 'Boty' },
  { id: 'hands', label: 'Ruce' },
  { id: 'back', label: 'Záda' },
];

export const ITEM_CATEGORIES: ReadonlyArray<{ id: 'all' | ItemCategory; label: string }> = [
  { id: 'all', label: 'Vše' },
  { id: 'food', label: 'Jídlo' },
  { id: 'med', label: 'Léky' },
  { id: 'wear', label: 'Oděv' },
  { id: 'tool', label: 'Nástroje' },
  { id: 'material', label: 'Materiál' },
  { id: 'key', label: 'Klíče' },
];

export const ITEMS: Readonly<Record<string, ItemDefinition>> = {
  // Jídlo
  bread: {
    id: 'bread',
    name: 'Chléb',
    cat: 'food',
    rarity: 'common',
    weight: 0.4,
    stack: 10,
    use: 'eat',
    effect: { energy: 15, hunger: 24 },
    desc: 'Jednoduchý bochník chleba z pekárny. Zasytí a doplní energii.',
  },
  apple: {
    id: 'apple',
    name: 'Jablko',
    cat: 'food',
    rarity: 'common',
    weight: 0.2,
    stack: 20,
    use: 'eat',
    effect: { energy: 8, hunger: 13, thirst: 5 },
    desc: 'Čerstvé jablko ze sadu.',
  },
  water: {
    id: 'water',
    name: 'Voda',
    cat: 'food',
    rarity: 'common',
    weight: 0.5,
    stack: 10,
    use: 'drink',
    effect: { energy: 10, thirst: 30 },
    desc: 'Láhev pitné vody.',
  },
  // Léky
  bandage: {
    id: 'bandage',
    name: 'Obvaz',
    cat: 'med',
    rarity: 'common',
    weight: 0.1,
    stack: 20,
    use: 'heal',
    effect: { hp: 25 },
    desc: 'Základní obvaz na rány.',
  },
  medkit: {
    id: 'medkit',
    name: 'Lékárnička',
    cat: 'med',
    rarity: 'uncommon',
    weight: 0.6,
    stack: 5,
    use: 'heal',
    effect: { hp: 75 },
    desc: 'Pokročilá lékárnička z lékárny.',
  },
  // Materiály
  wood: {
    id: 'wood',
    name: 'Dřevo',
    cat: 'material',
    rarity: 'common',
    weight: 0.8,
    stack: 50,
    desc: 'Kus opracovaného dřeva.',
  },
  iron: {
    id: 'iron',
    name: 'Železo',
    cat: 'material',
    rarity: 'common',
    weight: 1.5,
    stack: 30,
    desc: 'Železná ruda připravená ke kování.',
  },
  cloth: {
    id: 'cloth',
    name: 'Tkanina',
    cat: 'material',
    rarity: 'common',
    weight: 0.1,
    stack: 50,
    desc: 'Kus pevné látky.',
  },
  leather: {
    id: 'leather',
    name: 'Kůže',
    cat: 'material',
    rarity: 'uncommon',
    weight: 0.3,
    stack: 30,
    desc: 'Vyčiněná hovězí kůže.',
  },
  herb: {
    id: 'herb',
    name: 'Bylina',
    cat: 'material',
    rarity: 'common',
    weight: 0.05,
    stack: 99,
    desc: 'Léčivá bylina ze sídlištní zeleně.',
  },
  // Klíče
  key_iron: {
    id: 'key_iron',
    name: 'Železný klíč',
    cat: 'key',
    rarity: 'rare',
    weight: 0.05,
    stack: 1,
    desc: 'Těžký klíč k zamčené železné truhle.',
  },
  // Nositelné — oděvy
  hat_straw: {
    id: 'hat_straw',
    name: 'Slaměný klobouk',
    cat: 'wear',
    slot: 'head',
    rarity: 'common',
    weight: 0.3,
    stack: 1,
    desc: 'Lehký klobouk chránící před sluncem.',
  },
  hat_iron: {
    id: 'hat_iron',
    name: 'Železná helma',
    cat: 'wear',
    slot: 'head',
    rarity: 'uncommon',
    weight: 2.0,
    stack: 1,
    stats: { armor: 5 },
    desc: 'Ochranná ocelová helma.',
  },
  shirt_cloth: {
    id: 'shirt_cloth',
    name: 'Lněná košile',
    cat: 'wear',
    slot: 'torso',
    rarity: 'common',
    weight: 0.5,
    stack: 1,
    desc: 'Jednoduchá lněná vesta přes bundu.',
  },
  armor_iron: {
    id: 'armor_iron',
    name: 'Železná zbroj',
    cat: 'wear',
    slot: 'torso',
    rarity: 'rare',
    weight: 8.0,
    stack: 1,
    stats: { armor: 15, speed: -0.1 },
    desc: 'Těžký kyrys s nárameníky. Zpomaluje pohyb.',
  },
  gloves_cloth: {
    id: 'gloves_cloth',
    name: 'Látkové rukavice',
    cat: 'wear',
    slot: 'hands',
    rarity: 'common',
    weight: 0.2,
    stack: 1,
    desc: 'Běžné pracovní rukavice.',
  },
  gloves_leather: {
    id: 'gloves_leather',
    name: 'Kožené rukavice',
    cat: 'wear',
    slot: 'hands',
    rarity: 'uncommon',
    weight: 0.3,
    stack: 1,
    stats: { armor: 2 },
    desc: 'Odolné kožené rukavice.',
  },
  pants_cloth: {
    id: 'pants_cloth',
    name: 'Látkové kalhoty',
    cat: 'wear',
    slot: 'legs',
    rarity: 'common',
    weight: 0.6,
    stack: 1,
    desc: 'Pohodlné pracovní kalhoty s chrániči.',
  },
  boots_leather: {
    id: 'boots_leather',
    name: 'Kožené boty',
    cat: 'wear',
    slot: 'feet',
    rarity: 'uncommon',
    weight: 1.2,
    stack: 1,
    stats: { speed: 0.05 },
    desc: 'Pevné kožené boty pro jistější došlap (+5 % rychlost).',
  },
  backpack: {
    id: 'backpack',
    name: 'Batoh',
    cat: 'wear',
    slot: 'back',
    rarity: 'common',
    weight: 1.0,
    stack: 1,
    stats: { capacity: 20 },
    desc: 'Expediční batoh. Přidává +20 kg nosnosti.',
  },
  // Nástroje
  axe: {
    id: 'axe',
    name: 'Sekera',
    cat: 'tool',
    rarity: 'common',
    weight: 2.5,
    stack: 1,
    desc: 'Sekera na zpracování dřeva.',
  },
  pickaxe: {
    id: 'pickaxe',
    name: 'Krumpáč',
    cat: 'tool',
    rarity: 'common',
    weight: 2.5,
    stack: 1,
    desc: 'Krumpáč potřebný k těžbě železné rudy.',
  },
  torch: {
    id: 'torch',
    name: 'Pochodeň',
    cat: 'tool',
    rarity: 'common',
    weight: 0.4,
    stack: 1,
    use: 'light',
    desc: 'Zapálí hřejivé světlo v ruce postavy.',
  },
};

export const RECIPES: ReadonlyArray<RecipeDefinition> = [
  { id: 'r_bread', out: 'bread', inputs: { wood: 1, herb: 1 }, station: 'table' },
  { id: 'r_band', out: 'bandage', inputs: { cloth: 2, herb: 1 }, station: 'table' },
  { id: 'r_medkit', out: 'medkit', inputs: { cloth: 5, herb: 3, leather: 1 }, station: 'table' },
  { id: 'r_hat', out: 'hat_straw', inputs: { herb: 5 }, station: 'table' },
  { id: 'r_gloves', out: 'gloves_cloth', inputs: { cloth: 3 }, station: 'table' },
  { id: 'r_boots', out: 'boots_leather', inputs: { leather: 4, cloth: 1 }, station: 'table' },
  { id: 'r_armor', out: 'armor_iron', inputs: { iron: 10, leather: 3 }, station: 'table' },
  { id: 'r_axe', out: 'axe', inputs: { wood: 3, iron: 2 }, station: 'table' },
  { id: 'r_pick', out: 'pickaxe', inputs: { wood: 2, iron: 3 }, station: 'table' },
  { id: 'r_helmet', out: 'hat_iron', inputs: { iron: 6 }, station: 'table' },
];

export const DEFAULT_SUIT_PRESETS: ReadonlyArray<SuitPreset> = [
  { id: 'civil', name: 'Civil', slots: ['shirt_cloth', 'pants_cloth', 'boots_leather'] },
  {
    id: 'worker',
    name: 'Pracovní',
    slots: ['hat_straw', 'shirt_cloth', 'pants_cloth', 'gloves_cloth', 'boots_leather', 'backpack'],
  },
  {
    id: 'fighter',
    name: 'Bojová',
    slots: ['hat_iron', 'armor_iron', 'pants_cloth', 'gloves_leather', 'boots_leather'],
  },
];

/**
 * Six interactive big world objects placed in open walkable spots on the Czech sídliště
 * (verified collision-free against buildings, doors, benches, lamps, and planters).
 */
export const WORLD_OBJECT_DEFS: ReadonlyArray<WorldObjectDef> = [
  {
    id: 'world_chest',
    kind: 'chest',
    label: 'Dřevěná truhla',
    actionLabel: 'Otevřít truhlu',
    x: 2.35,
    y: 0.08,
    z: -2.45,
    anchorY: 1.05,
    radius: 2.1,
    colliderHalfW: 0.46,
    colliderHalfD: 0.32,
    height: 0.72,
    rotationY: 0,
  },
  {
    id: 'world_workbench',
    kind: 'crafting',
    label: 'Pracovní stůl',
    actionLabel: 'Vyrábět',
    x: 6.45,
    y: 0.08,
    z: -2.45,
    anchorY: 1.38,
    radius: 2.25,
    colliderHalfW: 0.74,
    colliderHalfD: 0.42,
    height: 0.96,
    rotationY: 0,
  },
  {
    id: 'world_iron_chest',
    kind: 'chest_iron',
    label: 'Železná truhla',
    actionLabel: 'Odemknout',
    x: -5.55,
    y: 0.08,
    z: -2.45,
    anchorY: 1.08,
    radius: 2.1,
    colliderHalfW: 0.46,
    colliderHalfD: 0.32,
    height: 0.74,
    rotationY: 0,
  },
  {
    id: 'world_door',
    kind: 'door',
    label: 'Dvorní branka',
    actionLabel: 'Otevřít branku',
    x: 4.5,
    y: 0.0,
    z: -4.25,
    anchorY: 2.25,
    radius: 2.4,
    colliderHalfW: 0.92,
    colliderHalfD: 0.14,
    height: 2.05,
    rotationY: 0,
  },
  {
    id: 'world_campfire',
    kind: 'campfire',
    label: 'Ohniště',
    actionLabel: 'Zapálit oheň',
    x: -8.65,
    y: 0.08,
    z: -0.65,
    anchorY: 0.95,
    radius: 2.2,
    colliderHalfW: 0.48,
    colliderHalfD: 0.48,
    height: 0.46,
    rotationY: 0,
  },
  {
    id: 'world_rock',
    kind: 'rock',
    label: 'Železná ruda',
    actionLabel: 'Těžit rudu',
    x: 10.15,
    y: 0.08,
    z: -1.55,
    anchorY: 1.32,
    radius: 2.35,
    colliderHalfW: 0.62,
    colliderHalfD: 0.54,
    height: 1.02,
    rotationY: 0.35,
  },
];

export const INVENTORY_STORAGE_KEY = 'maclone_inventory_v1';

export function createInitialInventoryState(): InventoryState {
  return {
    items: {
      bread: 2,
      apple: 3,
      water: 2,
      bandage: 1,
      wood: 8,
      iron: 4,
      cloth: 6,
      leather: 2,
      herb: 5,
      key_iron: 1,
      torch: 1,
      shirt_cloth: 1,
      pants_cloth: 1,
      boots_leather: 1,
      hat_straw: 1,
      gloves_cloth: 1,
      backpack: 1,
    },
    equipment: {
      head: null,
      torso: null,
      legs: null,
      feet: null,
      hands: null,
      back: 'backpack',
    },
    quickSlots: ['bread', 'apple', 'water', 'bandage', 'torch', null, null, null, null],
    customSuits: [],
    maxBaseWeight: 50,
    world: {
      chestLooted: false,
      ironChestLooted: false,
      doorOpen: false,
      campfireLit: false,
      rockMined: false,
    },
    vitals: {
      hp: 85,
      energy: 78,
      hunger: 18,
      thirst: 12,
      boredom: 12,
      torchLit: false,
    },
  };
}

export function loadInventoryState(): InventoryState {
  const fallback = createInitialInventoryState();
  const loaded = loadVersioned<InventoryState>(INVENTORY_STORAGE_KEY, 1, fallback);
  return {
    items: { ...(loaded.items ?? fallback.items) },
    equipment: { ...fallback.equipment, ...(loaded.equipment ?? {}) },
    quickSlots:
      Array.isArray(loaded.quickSlots) && loaded.quickSlots.length === 9
        ? loaded.quickSlots.map((x) => (typeof x === 'string' && ITEMS[x] ? x : null))
        : [...fallback.quickSlots],
    customSuits: Array.isArray(loaded.customSuits) ? loaded.customSuits : [],
    maxBaseWeight: typeof loaded.maxBaseWeight === 'number' ? loaded.maxBaseWeight : 50,
    world: { ...fallback.world, ...(loaded.world ?? {}) },
    vitals: {
      ...fallback.vitals,
      ...(loaded.vitals ?? {}),
      hunger: typeof loaded.vitals?.hunger === 'number' ? loaded.vitals.hunger : fallback.vitals.hunger,
      thirst: typeof loaded.vitals?.thirst === 'number' ? loaded.vitals.thirst : fallback.vitals.thirst,
      boredom: typeof loaded.vitals?.boredom === 'number' ? loaded.vitals.boredom : fallback.vitals.boredom,
    },
  };
}

export function saveInventoryState(state: InventoryState): void {
  saveVersioned(INVENTORY_STORAGE_KEY, 1, state);
}

export function getItemCount(state: InventoryState, id: string): number {
  return state.items[id] ?? 0;
}

export function hasItemOrEquipped(state: InventoryState, id: string): boolean {
  if ((state.items[id] ?? 0) > 0) return true;
  return Object.values(state.equipment).includes(id);
}

export function computeEquipmentStats(state: InventoryState): ComputedEquipStats {
  let totalWeight = 0;
  for (const [id, count] of Object.entries(state.items)) {
    const def = ITEMS[id];
    if (def && count > 0) totalWeight += def.weight * count;
  }

  let capacity = state.maxBaseWeight;
  let armor = 0;
  let speedBonus = 0;

  for (const eqId of Object.values(state.equipment)) {
    if (!eqId) continue;
    const def = ITEMS[eqId];
    if (!def) continue;
    totalWeight += def.weight;
    if (def.stats?.capacity) capacity += def.stats.capacity;
    if (def.stats?.armor) armor += def.stats.armor;
    if (def.stats?.speed) speedBonus += def.stats.speed;
  }

  const overloaded = totalWeight > capacity;
  const speedMultiplier = Math.max(0.55, (1 + speedBonus) * (overloaded ? 0.67 : 1));
  return {
    armor,
    speedMultiplier,
    capacity,
    totalWeight,
    overloaded,
    canSprint: !overloaded,
  };
}

export function addItem(state: InventoryState, id: string, count = 1): InventoryState {
  if (!ITEMS[id] || count <= 0) return state;
  return {
    ...state,
    items: {
      ...state.items,
      [id]: (state.items[id] ?? 0) + count,
    },
  };
}

export function removeItem(state: InventoryState, id: string, count = 1): InventoryState | null {
  const cur = state.items[id] ?? 0;
  if (cur < count) return null;
  const nextItems = { ...state.items };
  if (cur - count <= 0) {
    delete nextItems[id];
  } else {
    nextItems[id] = cur - count;
  }
  return {
    ...state,
    items: nextItems,
  };
}

export function equipItem(
  state: InventoryState,
  id: string
): { next: InventoryState; ok: boolean; message: string; tone: 'success' | 'error' } {
  const def = ITEMS[id];
  if (!def || def.cat !== 'wear' || !def.slot) {
    return { next: state, ok: false, message: 'Tento předmět nelze obléct', tone: 'error' };
  }
  if ((state.items[id] ?? 0) < 1) {
    return { next: state, ok: false, message: 'Předmět není v inventáři', tone: 'error' };
  }

  const removed = removeItem(state, id, 1);
  if (!removed) return { next: state, ok: false, message: 'Předmět není v inventáři', tone: 'error' };

  const prevEquipped = state.equipment[def.slot];
  const withReturned = prevEquipped ? addItem(removed, prevEquipped, 1) : removed;
  return {
    next: {
      ...withReturned,
      equipment: {
        ...withReturned.equipment,
        [def.slot]: id,
      },
    },
    ok: true,
    message: `Nasazeno: ${def.name}`,
    tone: 'success',
  };
}

export function unequipSlot(
  state: InventoryState,
  slot: EquipmentSlotId
): { next: InventoryState; ok: boolean; message: string } {
  const prev = state.equipment[slot];
  if (!prev) return { next: state, ok: false, message: 'Slot je prázdný' };
  const def = ITEMS[prev];
  const next = addItem(
    {
      ...state,
      equipment: {
        ...state.equipment,
        [slot]: null,
      },
    },
    prev,
    1
  );
  return {
    next,
    ok: true,
    message: `Sundáno: ${def?.name ?? prev}`,
  };
}

export function useInventoryItem(
  state: InventoryState,
  id: string
): {
  next: InventoryState;
  ok: boolean;
  message: string;
  subtitle?: string;
  tone: 'success' | 'error' | 'info';
} {
  const def = ITEMS[id];
  if (!def) return { next: state, ok: false, message: 'Neznámý předmět', tone: 'error' };

  if (def.cat === 'wear') {
    const res = equipItem(state, id);
    return { next: res.next, ok: res.ok, message: res.message, tone: res.tone };
  }

  if (def.use === 'eat' || def.use === 'drink') {
    const removed = removeItem(state, id, 1);
    if (!removed) return { next: state, ok: false, message: 'Došlo', tone: 'error' };
    const energyDelta = def.effect?.energy ?? 10;
    const nextEnergy = Math.min(100, removed.vitals.energy + energyDelta);
    const nextHunger = Math.max(0, removed.vitals.hunger - (def.effect?.hunger ?? 0));
    const nextThirst = Math.max(0, removed.vitals.thirst - (def.effect?.thirst ?? 0));
    return {
      next: {
        ...removed,
        vitals: { ...removed.vitals, energy: nextEnergy, hunger: nextHunger, thirst: nextThirst },
      },
      ok: true,
      message: `Použito: ${def.name}`,
      subtitle: `${def.name} — energie ${Math.round(nextEnergy)} %, hlad ${Math.round(nextHunger)} %, žízeň ${Math.round(nextThirst)} %.`,
      tone: 'success',
    };
  }

  if (def.use === 'heal') {
    const removed = removeItem(state, id, 1);
    if (!removed) return { next: state, ok: false, message: 'Došlo', tone: 'error' };
    const delta = def.effect?.hp ?? 25;
    const nextHp = Math.min(100, removed.vitals.hp + delta);
    return {
      next: {
        ...removed,
        vitals: { ...removed.vitals, hp: nextHp },
      },
      ok: true,
      message: `Použito: ${def.name} (+${delta} HP)`,
      subtitle: `Použit ${def.name}. Zdraví obnoveno na ${nextHp} %.`,
      tone: 'success',
    };
  }

  if (def.use === 'light') {
    const nextLit = !state.vitals.torchLit;
    return {
      next: {
        ...state,
        vitals: { ...state.vitals, torchLit: nextLit },
      },
      ok: true,
      message: nextLit ? 'Pochodeň zapálena' : 'Pochodeň zhasnuta',
      subtitle: nextLit ? 'Pochodeň osvětluje okolí.' : 'Pochodeň uložena.',
      tone: 'success',
    };
  }

  if (def.cat === 'tool') {
    return {
      next: state,
      ok: true,
      message: `Nástroj připraven: ${def.name}`,
      tone: 'info',
    };
  }

  return {
    next: state,
    ok: false,
    message: `${def.name}: ${def.desc}`,
    tone: 'info',
  };
}

export function applySuitPreset(
  state: InventoryState,
  preset: SuitPreset
): { next: InventoryState; message: string } {
  let curr = state;
  // Return all currently equipped items to inventory first
  for (const slot of Object.keys(curr.equipment) as EquipmentSlotId[]) {
    if (curr.equipment[slot]) {
      curr = unequipSlot(curr, slot).next;
    }
  }
  // Equip preset items (adding if missing so preset demo is effortless)
  for (const itemId of preset.slots) {
    const def = ITEMS[itemId];
    if (!def || def.cat !== 'wear' || !def.slot) continue;
    if ((curr.items[itemId] ?? 0) < 1) {
      curr = addItem(curr, itemId, 1);
    }
    curr = equipItem(curr, itemId).next;
  }
  return {
    next: curr,
    message: `Načten outfit: ${preset.name}`,
  };
}

export function canCraftRecipe(state: InventoryState, recipe: RecipeDefinition): boolean {
  for (const [inputId, need] of Object.entries(recipe.inputs)) {
    if ((state.items[inputId] ?? 0) < need) return false;
  }
  return true;
}

export function craftRecipe(
  state: InventoryState,
  recipeId: string
): { next: InventoryState; ok: boolean; message: string; subtitle?: string } {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { next: state, ok: false, message: 'Recept nenalezen' };
  if (!canCraftRecipe(state, recipe)) {
    return { next: state, ok: false, message: 'Chybí suroviny' };
  }
  let curr: InventoryState = state;
  for (const [inputId, need] of Object.entries(recipe.inputs)) {
    const removed = removeItem(curr, inputId, need);
    if (!removed) return { next: state, ok: false, message: 'Chybí suroviny' };
    curr = removed;
  }
  const count = recipe.outCount ?? 1;
  curr = addItem(curr, recipe.out, count);
  const outName = ITEMS[recipe.out]?.name ?? recipe.out;
  return {
    next: curr,
    ok: true,
    message: `Vyrobeno: ${outName}`,
    subtitle: `Vyrobeno: ${outName}.`,
  };
}

export function assignQuickSlot(
  state: InventoryState,
  index: number,
  itemId: string | null
): InventoryState {
  if (index < 0 || index >= 9) return state;
  if (itemId !== null && !ITEMS[itemId]) return state;
  const nextSlots = [...state.quickSlots];
  nextSlots[index] = itemId;
  return {
    ...state,
    quickSlots: nextSlots,
  };
}

export function getWorldObjectPrompt(
  def: WorldObjectDef,
  world: WorldObjectRuntimeState
): string {
  switch (def.kind) {
    case 'chest':
      return world.chestLooted ? 'Truhla (prázdná)' : 'Otevřít truhlu';
    case 'chest_iron':
      return world.ironChestLooted ? 'Železná truhla (prázdná)' : 'Odemknout klíčem';
    case 'door':
      return world.doorOpen ? 'Zavřít branku' : 'Otevřít branku';
    case 'campfire':
      return world.campfireLit ? 'Uhasit oheň' : 'Zapálit oheň';
    case 'rock':
      return world.rockMined ? 'Ruda vytěžena' : 'Těžit rudu';
    case 'crafting':
      return 'Otevřít výrobu';
  }
}

export function interactWithWorldObject(
  state: InventoryState,
  objectId: string
): {
  next: InventoryState;
  ok: boolean;
  openCrafting?: boolean;
  message: string;
  subtitle?: string;
  tone: 'success' | 'error' | 'info';
  burstColor?: number;
} {
  const def = WORLD_OBJECT_DEFS.find((o) => o.id === objectId);
  if (!def) return { next: state, ok: false, message: 'Objekt nenalezen', tone: 'error' };

  switch (def.kind) {
    case 'chest': {
      if (state.world.chestLooted) {
        return { next: state, ok: false, message: 'Truhla je už prázdná', tone: 'info' };
      }
      let next = addItem(state, 'wood', 5);
      next = addItem(next, 'iron', 3);
      next = addItem(next, 'cloth', 2);
      next = { ...next, world: { ...next.world, chestLooted: true } };
      return {
        next,
        ok: true,
        message: '+5× Dřevo, +3× Železo, +2× Tkanina',
        subtitle: 'V dřevěné truhle jsi našel suroviny.',
        tone: 'success',
        burstColor: 0xf2a22a,
      };
    }
    case 'chest_iron': {
      if (state.world.ironChestLooted) {
        return { next: state, ok: false, message: 'Železná truhla je prázdná', tone: 'info' };
      }
      if ((state.items.key_iron ?? 0) < 1) {
        return {
          next: state,
          ok: false,
          message: 'Potřebuješ železný klíč',
          subtitle: 'Truhla je zamčená. Potřebuješ železný klíč.',
          tone: 'error',
        };
      }
      const afterKey = removeItem(state, 'key_iron', 1) ?? state;
      let next = addItem(afterKey, 'armor_iron', 1);
      next = addItem(next, 'medkit', 1);
      next = { ...next, world: { ...next.world, ironChestLooted: true } };
      return {
        next,
        ok: true,
        message: '+1× Železná zbroj, +1× Lékárnička',
        subtitle: 'Železná truhla se otevřela. Nalezl jsi zbroj a lékárničku.',
        tone: 'success',
        burstColor: 0x78d892,
      };
    }
    case 'door': {
      const open = !state.world.doorOpen;
      return {
        next: { ...state, world: { ...state.world, doorOpen: open } },
        ok: true,
        message: open ? 'Dvorní branka otevřena' : 'Dvorní branka zavřena',
        tone: 'info',
        burstColor: 0xebe4d6,
      };
    }
    case 'campfire': {
      const lit = !state.world.campfireLit;
      return {
        next: { ...state, world: { ...state.world, campfireLit: lit } },
        ok: true,
        message: lit ? 'Ohniště zapáleno' : 'Ohniště uhašeno',
        subtitle: lit ? 'Oheň zapálen. Příjemné teplo a světlo.' : 'Oheň uhašen.',
        tone: 'success',
        burstColor: lit ? 0xff7b29 : 0xa69f92,
      };
    }
    case 'rock': {
      if (state.world.rockMined) {
        return { next: state, ok: false, message: 'Ruda je už vytěžená', tone: 'info' };
      }
      if (!hasItemOrEquipped(state, 'pickaxe')) {
        return {
          next: state,
          ok: false,
          message: 'Potřebuješ krumpáč (vyrob na pracovním stole)',
          subtitle: 'K těžbě železné rudy potřebuješ krumpáč.',
          tone: 'error',
        };
      }
      let next = addItem(state, 'iron', 5);
      next = addItem(next, 'wood', 2);
      next = { ...next, world: { ...next.world, rockMined: true } };
      return {
        next,
        ok: true,
        message: '+5× Železo, +2× Dřevo',
        subtitle: 'Vytěžil jsi železnou rudu.',
        tone: 'success',
        burstColor: 0xffbe4d,
      };
    }
    case 'crafting': {
      return {
        next: state,
        ok: true,
        openCrafting: true,
        message: 'Pracovní stůl otevřen',
        tone: 'info',
      };
    }
  }
}

export function findNearestWorldObject(
  x: number,
  z: number,
  rangeOffset = 0
): WorldObjectDef | null {
  let best: WorldObjectDef | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < WORLD_OBJECT_DEFS.length; i++) {
    const def = WORLD_OBJECT_DEFS[i];
    const d = Math.hypot(def.x - x, def.z - z);
    if (d <= def.radius + rangeOffset && d < bestDist) {
      bestDist = d;
      best = def;
    }
  }
  return best;
}
