import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import {
  ITEM_CATEGORIES,
  ITEMS,
  type ComputedEquipStats,
  type InventoryState,
  type ItemCategory,
} from '../core/inventory';
import { ItemIcon, rarityBorderClass, rarityColorClass, rarityDotBg, rarityLabel } from './ItemIcon';

interface InventoryDrawerProps {
  open: boolean;
  onClose: () => void;
  inventory: InventoryState;
  stats: ComputedEquipStats;
  onUseItem: (itemId: string) => void;
  onEquipItem: (itemId: string) => void;
  onAssignQuickSlot: (slotIdx: number, itemId: string) => void;
  onResetWorldAndInventory: () => void;
}

const CAT_LABEL: Record<ItemCategory, string> = {
  food: 'Jídlo',
  med: 'Léky',
  wear: 'Oděv',
  tool: 'Nástroje',
  material: 'Materiál',
  key: 'Klíče',
};

export const InventoryDrawer: React.FC<InventoryDrawerProps> = ({
  open,
  onClose,
  inventory,
  stats,
  onUseItem,
  onEquipItem,
  onAssignQuickSlot,
  onResetWorldAndInventory,
}) => {
  const [activeCat, setActiveCat] = useState<'all' | ItemCategory>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const visibleEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.entries(inventory.items)
      .filter(([id, count]) => {
        if (count <= 0) return false;
        const def = ITEMS[id];
        if (!def) return false;
        if (activeCat !== 'all' && def.cat !== activeCat) return false;
        if (q && !def.name.toLowerCase().includes(q) && !def.desc.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort(([idA], [idB]) => {
        const a = ITEMS[idA];
        const b = ITEMS[idB];
        if (!a || !b) return 0;
        if (a.cat !== b.cat) return a.cat.localeCompare(b.cat);
        return a.name.localeCompare(b.name, 'cs');
      });
  }, [inventory.items, activeCat, query]);

  const selectedDef = selectedId && (inventory.items[selectedId] ?? 0) > 0 ? ITEMS[selectedId] : null;
  const selectedCount = selectedDef ? inventory.items[selectedDef.id] ?? 0 : 0;
  const weightPct = Math.min(100, (stats.totalWeight / Math.max(1, stats.capacity)) * 100);
  const nearLimit = !stats.overloaded && weightPct >= 82;

  if (!open) return null;

  const handleAssignFirstFree = (itemId: string) => {
    const emptyIdx = inventory.quickSlots.findIndex((s) => s === null);
    onAssignQuickSlot(emptyIdx >= 0 ? emptyIdx : 0, itemId);
  };

  return (
    <aside
      className="nc-window ui-fade-in fixed right-3 top-[184px] bottom-[98px] z-40 flex w-[min(420px,calc(100vw-24px))] flex-col"
      role="dialog"
      aria-label="Inventář"
    >
      <span className="absolute -top-[10px] left-3 bg-[#161411] px-2 text-[10px] font-bold tracking-[0.14em] text-[#f2a22a]">
        INVENTÁŘ.INV
      </span>

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#ebe4d6]/20 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-[11px] tabular-nums">
          <span className="text-[#a69f92]">Položek:</span>
          <span className="font-semibold text-[#fcf9f2]">{visibleEntries.length}</span>
          <span className="text-[#787166]">·</span>
          <span className={stats.overloaded ? 'font-bold text-[#ef6350]' : 'text-[#eee8dc]'}>
            {stats.totalWeight.toFixed(1)}/{stats.capacity.toFixed(0)} kg
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít inventář"
            className="keycap-red inline-flex h-7 items-center gap-1 px-2 text-[10px]"
          >
            <X size={12} />
            <span>I / ESC</span>
          </button>
        </div>
      </div>

      {/* Weight gauge */}
      <div className="border-b border-[#ebe4d6]/16 bg-[#12110e] px-3.5 py-2">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider">
          <span className="text-[#a69f92]">Nosnost</span>
          <span
            className={`font-bold tabular-nums ${
              stats.overloaded
                ? 'text-[#ef6350]'
                : nearLimit
                  ? 'text-[#f2a22a]'
                  : 'text-[#78d892]'
            }`}
          >
            {stats.overloaded ? 'PŘETÍŽENO — nelze sprintovat' : nearLimit ? 'Blízko limitu' : 'V normě'}
          </span>
        </div>
        <div className="mt-1.5 h-2 w-full border border-[#ebe4d6]/20 bg-[#2a2622]">
          <div
            className={`h-full transition-[width] duration-150 ${
              stats.overloaded ? 'bg-[#dc4b38]' : nearLimit ? 'bg-[#f2a22a]' : 'bg-[#78d892]'
            }`}
            style={{ width: `${weightPct}%` }}
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[#ebe4d6]/16 px-2.5 py-2 hud-scroll">
        {ITEM_CATEGORIES.map((cat) => {
          const active = activeCat === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCat(cat.id)}
              className={`shrink-0 px-2 py-1 text-[10.5px] whitespace-nowrap transition-colors ${
                active
                  ? 'nc-selected'
                  : 'border border-[#ebe4d6]/16 text-[#dcd5c8] hover:border-[#f2a22a]/50 hover:text-[#fcf9f2]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="border-b border-[#ebe4d6]/16 px-3 py-2">
        <div className="relative flex items-center">
          <Search size={13} className="pointer-events-none absolute left-2.5 text-[#787166]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hledat předmět..."
            className="w-full border border-[#ebe4d6]/20 bg-[#0d0c0a] py-1.5 pl-8 pr-7 text-[11.5px] text-[#fcf9f2] placeholder-[#787166] focus:border-[#f2a22a] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Vymazat hledání"
              className="absolute right-2 text-[#787166] hover:text-[#fcf9f2]"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Item Grid */}
      <div className="hud-scroll flex-1 overflow-y-auto p-3">
        {visibleEntries.length === 0 ? (
          <div className="nc-box px-4 py-8 text-center text-[11.5px] text-[#a69f92]">
            Žádné předměty v této kategorii.
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {visibleEntries.map(([id, count]) => {
              const def = ITEMS[id];
              const isSelected = selectedDef?.id === id;
              const isTorchLit = id === 'torch' && inventory.vitals.torchLit;
              return (
                <button
                  key={id}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/mac-item', id);
                    e.dataTransfer.effectAllowed = 'copyMove';
                  }}
                  onClick={() => setSelectedId(id)}
                  onDoubleClick={() => onUseItem(id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onUseItem(id);
                  }}
                  title={`${def.name} (${count}×) — ${def.weight} kg\nDvojklik / pravý klik: použít`}
                  className={`group relative flex min-h-[82px] flex-col items-center justify-center border p-1.5 transition-colors ${
                    isSelected
                      ? 'border-[#f2a22a] bg-[#f2a22a]/16'
                      : `${rarityBorderClass(def.rarity)} bg-[#171512] hover:border-[#f2a22a]/70 hover:bg-[#1e1b17]`
                  }`}
                >
                  <span
                    className={`absolute left-1 top-1 h-1.5 w-1.5 ${rarityDotBg(def.rarity)}`}
                    aria-hidden="true"
                  />
                  {isTorchLit && (
                    <span className="absolute right-1 top-0.5 text-[8px] font-bold text-[#ffbe4d]">
                      ON
                    </span>
                  )}
                  <ItemIcon itemId={id} size={22} />
                  <span className="mt-1 line-clamp-2 w-full text-center text-[9px] leading-[1.12] text-[#dcd5c8]">
                    {def.name}
                  </span>
                  {count > 1 && (
                    <span className="absolute bottom-0.5 right-1 text-[9.5px] font-bold text-[#fcf9f2] tabular-nums">
                      ×{count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        <p className="mt-3 text-[10px] leading-relaxed text-[#787166]">
          Tažením přesuň předmět do lišty 1–9 nebo do slotů Výbavy. Dvojklik nebo pravý klik použije / nasadí.
        </p>
      </div>

      {/* Selected Item Detail Footer */}
      <div className="shrink-0 border-t border-[#ebe4d6]/25 bg-[#12110e] px-3.5 py-2.5">
        {selectedDef ? (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center border bg-[#171512] ${rarityBorderClass(selectedDef.rarity)}`}>
                  <ItemIcon itemId={selectedDef.id} size={20} />
                </div>
                <div className="min-w-0">
                  <div className={`truncate text-[12.5px] font-bold ${rarityColorClass(selectedDef.rarity)}`}>
                    {selectedDef.name}
                  </div>
                  <div className="text-[10px] text-[#a69f92] tabular-nums">
                    {CAT_LABEL[selectedDef.cat]} · {rarityLabel(selectedDef.rarity)} · {(selectedDef.weight * selectedCount).toFixed(2)} kg ({selectedCount}×)
                  </div>
                </div>
              </div>
            </div>
            <p className="text-[11px] leading-snug text-[#dcd5c8]">{selectedDef.desc}</p>
            {(selectedDef.stats || selectedDef.effect) && (
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] tabular-nums text-[#f2a22a]">
                {selectedDef.stats?.armor && <span>+{selectedDef.stats.armor} zbroj</span>}
                {selectedDef.stats?.capacity && <span>+{selectedDef.stats.capacity} kg nosnost</span>}
                {selectedDef.stats?.speed && (
                  <span>
                    {selectedDef.stats.speed > 0 ? '+' : ''}
                    {Math.round(selectedDef.stats.speed * 100)} % rychlost
                  </span>
                )}
                {selectedDef.effect?.hp && <span>+{selectedDef.effect.hp} HP</span>}
                {selectedDef.effect?.energy && <span>+{selectedDef.effect.energy} energie</span>}
              </div>
            )}
            <div className="flex items-center gap-2 pt-0.5">
              {selectedDef.cat === 'wear' ? (
                <button
                  type="button"
                  onClick={() => onEquipItem(selectedDef.id)}
                  className="keycap-amber flex-1 py-1.5 text-[10.5px]"
                >
                  Nasazení / Obléct
                </button>
              ) : (selectedDef.use || selectedDef.cat === 'tool') ? (
                <button
                  type="button"
                  onClick={() => onUseItem(selectedDef.id)}
                  className="keycap-amber flex-1 py-1.5 text-[10.5px]"
                >
                  {selectedDef.use === 'light'
                    ? inventory.vitals.torchLit
                      ? 'Zhasnout pochodeň'
                      : 'Zapálit pochodeň'
                    : 'Použít'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => handleAssignFirstFree(selectedDef.id)}
                className="crt-btn px-2.5 py-1.5 text-[10.5px]"
                title="Připnout do rychlé lišty 1–9"
              >
                + Do lišty
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="text-[#787166]">Vyber předmět pro detail</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="crt-btn inline-flex items-center gap-1 px-2 py-1 text-[10px] text-[#a69f92]"
              >
                <RotateCcw size={11} />
                <span>Reset světa</span>
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetWorldAndInventory();
                  }}
                  className="keycap-red px-2 py-1 text-[10px]"
                >
                  Potvrdit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="crt-btn px-2 py-1 text-[10px]"
                >
                  Zrušit
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
