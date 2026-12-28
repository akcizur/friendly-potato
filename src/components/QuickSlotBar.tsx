import React, { useState } from 'react';
import { Backpack, Hammer, Shield } from 'lucide-react';
import { ITEMS, type ComputedEquipStats, type InventoryState } from '../core/inventory';
import { ItemIcon } from './ItemIcon';

export type GameplayPanel = 'none' | 'inventory' | 'equipment' | 'crafting';

interface QuickSlotBarProps {
  inventory: InventoryState;
  stats: ComputedEquipStats;
  activePanel: GameplayPanel;
  onTogglePanel: (panel: Exclude<GameplayPanel, 'none'>) => void;
  onUseQuickSlot: (index: number) => void;
  onAssignQuickSlot: (index: number, itemId: string | null) => void;
  onInteract: () => void;
}

export const QuickSlotBar: React.FC<QuickSlotBarProps> = ({
  inventory,
  stats,
  activePanel,
  onTogglePanel,
  onUseQuickSlot,
  onAssignQuickSlot,
  onInteract,
}) => {
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  return (
    <div data-pixel-ui="quick-slot-bar" className="pointer-events-none fixed inset-x-0 bottom-2.5 z-30 flex flex-col items-center gap-1.5 px-2">
      {/* Compact Vitals & Weight Strip */}
      <div className="nc-panel pointer-events-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3 py-1 text-[10.5px] tabular-nums">
        <div className="flex items-center gap-1.5">
          <span className="text-[#a69f92]">HP</span>
          <div className="h-1.5 w-14 bg-[#2a2622]">
            <div className="h-full bg-[#dc4b38]" style={{ width: `${Math.max(0, Math.min(100, inventory.vitals.hp))}%` }} />
          </div>
          <span className="w-7 text-right text-[#fcf9f2]">{Math.round(inventory.vitals.hp)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[#a69f92]">ENG</span>
          <div className="h-1.5 w-14 bg-[#2a2622]">
            <div className="h-full bg-[#f2a22a]" style={{ width: `${Math.max(0, Math.min(100, inventory.vitals.energy))}%` }} />
          </div>
          <span className="w-7 text-right text-[#fcf9f2]">{Math.round(inventory.vitals.energy)}</span>
        </div>
        <span className="hidden text-[#787166] sm:inline">·</span>
        <div className="flex items-center gap-1.5">
          <span className="text-[#a69f92]">Váha</span>
          <span className={stats.overloaded ? 'font-bold text-[#ef6350]' : 'text-[#fcf9f2]'}>
            {stats.totalWeight.toFixed(1)}/{stats.capacity.toFixed(0)} kg
          </span>
          {stats.overloaded && (
            <span className="font-bold tracking-wider text-[#ef6350]">PŘETÍŽENO</span>
          )}
        </div>
        {stats.armor > 0 && (
          <>
            <span className="hidden text-[#787166] sm:inline">·</span>
            <span className="text-[#9ec0dc]">Zbroj {stats.armor}</span>
          </>
        )}
      </div>

      {/* Quick Slots 1–9 + Action Keycaps */}
      <div className="pointer-events-auto flex max-w-full items-center gap-1.5">
        <div data-pixel-ui="quick-slot-list" className="nc-panel flex items-center gap-1 overflow-x-auto p-1">
          {inventory.quickSlots.map((itemId, idx) => {
            const def = itemId ? ITEMS[itemId] : null;
            const count = itemId ? inventory.items[itemId] ?? 0 : 0;
            const isOver = dragOverIdx === idx;
            const isTorchLit = itemId === 'torch' && inventory.vitals.torchLit;
            return (
              <button
                key={idx}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (itemId) onUseQuickSlot(idx);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onAssignQuickSlot(idx, null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverIdx(idx);
                }}
                onDragLeave={() => setDragOverIdx(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverIdx(null);
                  const dropped = e.dataTransfer.getData('text/mac-item');
                  if (dropped && ITEMS[dropped]) {
                    onAssignQuickSlot(idx, dropped);
                  }
                }}
                title={
                  def
                    ? `[${idx + 1}] ${def.name} (${count}×) — pravý klik odebere`
                    : `Rychlý slot ${idx + 1} — přetáhni předmět z inventáře`
                }
                aria-label={def ? `Rychlý slot ${idx + 1}: ${def.name}` : `Prázdný rychlý slot ${idx + 1}`}
                className={`relative flex h-10 w-10 shrink-0 items-center justify-center border transition-colors sm:h-11 sm:w-11 ${
                  isOver
                    ? 'border-[#f2a22a] bg-[#f2a22a]/20'
                    : isTorchLit
                      ? 'border-[#ffbe4d] bg-[#f2a22a]/18'
                      : def && count > 0
                        ? 'border-[#ebe4d6]/28 bg-[#171512] hover:border-[#f2a22a]'
                        : 'border-[#ebe4d6]/12 bg-[#0d0c0a] hover:border-[#ebe4d6]/30'
                }`}
              >
                <span className="absolute left-1 top-0.5 text-[8.5px] font-bold text-[#a69f92] tabular-nums">
                  {idx + 1}
                </span>
                {def && (
                  <div className={count > 0 ? 'opacity-100' : 'opacity-35'}>
                    <ItemIcon itemId={def.id} size={18} />
                  </div>
                )}
                {def && count > 0 && (
                  <span className="absolute bottom-0.5 right-1 text-[9px] font-bold text-[#fcf9f2] tabular-nums">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tactile Drawer & Interact Keycaps */}
        <div className="hidden items-center gap-1 md:flex">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePanel('inventory');
            }}
            className={`inline-flex h-11 items-center gap-1.5 px-2.5 text-[10.5px] ${
              activePanel === 'inventory' ? 'keycap-amber' : 'keycap'
            }`}
          >
            <Backpack size={13} />
            <span>I</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePanel('equipment');
            }}
            className={`inline-flex h-11 items-center gap-1.5 px-2.5 text-[10.5px] ${
              activePanel === 'equipment' ? 'keycap-amber' : 'keycap'
            }`}
          >
            <Shield size={13} />
            <span>TAB</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePanel('crafting');
            }}
            className={`inline-flex h-11 items-center gap-1.5 px-2.5 text-[10.5px] ${
              activePanel === 'crafting' ? 'keycap-amber' : 'keycap'
            }`}
          >
            <Hammer size={13} />
            <span>C</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            title="Interakce s nejbližším objektem (E)"
            className="keycap-red inline-flex h-11 items-center px-2.5 text-[10.5px]"
          >
            <span>E</span>
          </button>
        </div>

        {/* Compact mobile toggles */}
        <div className="flex items-center gap-1 md:hidden">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onTogglePanel('inventory')}
            aria-label="Inventář"
            className={`flex h-10 w-10 items-center justify-center ${
              activePanel === 'inventory' ? 'keycap-amber' : 'keycap'
            }`}
          >
            <Backpack size={14} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onTogglePanel('equipment')}
            aria-label="Výbava"
            className={`flex h-10 w-10 items-center justify-center ${
              activePanel === 'equipment' ? 'keycap-amber' : 'keycap'
            }`}
          >
            <Shield size={14} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onTogglePanel('crafting')}
            aria-label="Výroba"
            className={`flex h-10 w-10 items-center justify-center ${
              activePanel === 'crafting' ? 'keycap-amber' : 'keycap'
            }`}
          >
            <Hammer size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
