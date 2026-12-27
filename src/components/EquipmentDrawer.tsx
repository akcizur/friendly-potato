import React, { useState } from 'react';
import { Shield, Trash2, X } from 'lucide-react';
import {
  DEFAULT_SUIT_PRESETS,
  EQUIPMENT_SLOTS,
  ITEMS,
  type ComputedEquipStats,
  type EquipmentSlotId,
  type InventoryState,
  type SuitPreset,
} from '../core/inventory';
import { ItemIcon, rarityBorderClass, rarityColorClass } from './ItemIcon';

interface EquipmentDrawerProps {
  open: boolean;
  onClose: () => void;
  inventory: InventoryState;
  stats: ComputedEquipStats;
  onEquipItem: (itemId: string) => void;
  onUnequipSlot: (slot: EquipmentSlotId) => void;
  onApplySuit: (preset: SuitPreset) => void;
  onSaveCustomSuit: (name: string) => void;
  onDeleteCustomSuit: (presetId: string) => void;
}

export const EquipmentDrawer: React.FC<EquipmentDrawerProps> = ({
  open,
  onClose,
  inventory,
  stats,
  onEquipItem,
  onUnequipSlot,
  onApplySuit,
  onSaveCustomSuit,
  onDeleteCustomSuit,
}) => {
  const [suitName, setSuitName] = useState('');
  const [dragOverSlot, setDragOverSlot] = useState<EquipmentSlotId | null>(null);

  if (!open) return null;

  const allPresets = [...DEFAULT_SUIT_PRESETS, ...inventory.customSuits];
  const equippedIds = Object.values(inventory.equipment).filter((v): v is string => Boolean(v));
  const speedPct = Math.round(stats.speedMultiplier * 100);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = suitName.trim();
    if (!trimmed) return;
    onSaveCustomSuit(trimmed);
    setSuitName('');
  };

  return (
    <aside
      className="nc-window ui-fade-in fixed left-3 top-[228px] bottom-[98px] z-40 flex w-[min(368px,calc(100vw-24px))] flex-col"
      role="dialog"
      aria-label="Výbava a obleky"
    >
      <span className="absolute -top-[10px] left-3 bg-[#161411] px-2 text-[10px] font-bold tracking-[0.14em] text-[#f2a22a]">
        VÝBAVA.SYS
      </span>

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#ebe4d6]/20 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-[11px] text-[#dcd5c8]">
          <Shield size={13} className="text-[#f2a22a]" />
          <span>Oblečené sloty ({equippedIds.length}/6)</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zavřít výbavu"
          className="keycap-red inline-flex h-7 items-center gap-1 px-2 text-[10px]"
        >
          <X size={12} />
          <span>TAB / ESC</span>
        </button>
      </div>

      {/* Live Aggregated Stats */}
      <div className="grid grid-cols-3 border-b border-[#ebe4d6]/16 bg-[#12110e] text-center tabular-nums">
        <div className="border-r border-[#ebe4d6]/12 px-2 py-2">
          <div className="text-[9.5px] uppercase tracking-wider text-[#a69f92]">Zbroj</div>
          <div className="mt-0.5 text-[14px] font-bold text-[#9ec0dc]">{stats.armor}</div>
        </div>
        <div className="border-r border-[#ebe4d6]/12 px-2 py-2">
          <div className="text-[9.5px] uppercase tracking-wider text-[#a69f92]">Nosnost</div>
          <div className={`mt-0.5 text-[14px] font-bold ${stats.overloaded ? 'text-[#ef6350]' : 'text-[#fcf9f2]'}`}>
            {stats.capacity} kg
          </div>
        </div>
        <div className="px-2 py-2">
          <div className="text-[9.5px] uppercase tracking-wider text-[#a69f92]">Rychlost</div>
          <div
            className={`mt-0.5 text-[14px] font-bold ${
              speedPct < 90 ? 'text-[#ef6350]' : speedPct > 100 ? 'text-[#78d892]' : 'text-[#fcf9f2]'
            }`}
          >
            {speedPct} %
          </div>
        </div>
      </div>

      <div className="hud-scroll flex-1 space-y-4 overflow-y-auto p-3.5">
        {/* 6 Equipment Slots */}
        <section>
          <div className="mb-2 text-[10px] uppercase tracking-wider text-[#a69f92]">
            Aktivní výstroj (klik sundá · sem přetáhni z inventáře)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {EQUIPMENT_SLOTS.map(({ id, label }) => {
              const eqId = inventory.equipment[id];
              const def = eqId ? ITEMS[eqId] : null;
              const isOver = dragOverSlot === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (eqId) onUnequipSlot(id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverSlot(id);
                  }}
                  onDragLeave={() => setDragOverSlot(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverSlot(null);
                    const dropped = e.dataTransfer.getData('text/mac-item');
                    if (dropped) onEquipItem(dropped);
                  }}
                  className={`flex min-h-[60px] items-center gap-2.5 border p-2 text-left transition-colors ${
                    isOver
                      ? 'border-[#f2a22a] bg-[#f2a22a]/20'
                      : def
                        ? `${rarityBorderClass(def.rarity)} bg-[#171512] hover:border-[#f2a22a]/70`
                        : 'border-dashed border-[#ebe4d6]/20 bg-[#0d0c0a] hover:border-[#ebe4d6]/40'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#ebe4d6]/12 bg-[#12110e]">
                    {def ? (
                      <ItemIcon itemId={def.id} size={20} />
                    ) : (
                      <span className="text-[10px] text-[#787166]">—</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[9.5px] uppercase tracking-wider text-[#a69f92]">{label}</div>
                    {def ? (
                      <div className={`truncate text-[11px] font-semibold ${rarityColorClass(def.rarity)}`}>
                        {def.name}
                      </div>
                    ) : (
                      <div className="text-[10.5px] text-[#787166]">Prázdné</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Suit Presets */}
        <section className="border-t border-[#ebe4d6]/16 pt-3.5">
          <div className="mb-2 text-[10px] uppercase tracking-wider text-[#a69f92]">
            Sady oblečení (změní 3D postavu)
          </div>
          <div className="space-y-1.5">
            {allPresets.map((preset) => (
              <div key={preset.id} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onApplySuit(preset)}
                  className="crt-btn flex flex-1 items-center justify-between px-3 py-2 text-left text-[11.5px]"
                >
                  <span className="font-semibold text-[#fcf9f2]">{preset.name}</span>
                  <span className="text-[10px] text-[#a69f92] tabular-nums">
                    {preset.custom ? 'Vlastní · ' : ''}
                    {preset.slots.length} ks
                  </span>
                </button>
                {preset.custom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomSuit(preset.id)}
                    aria-label={`Smazat sadu ${preset.name}`}
                    className="crt-btn flex h-[36px] w-9 items-center justify-center text-[#a69f92] hover:border-[#dc4b38] hover:text-[#ef6350]"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Save Custom Suit Inline Form (no window.prompt!) */}
        <section className="border-t border-[#ebe4d6]/16 pt-3.5">
          <label htmlFor="custom-suit-name" className="mb-1.5 block text-[10px] uppercase tracking-wider text-[#a69f92]">
            Uložit aktuální outfit jako sadu
          </label>
          <form onSubmit={handleSave} className="flex gap-1.5">
            <input
              id="custom-suit-name"
              type="text"
              maxLength={24}
              value={suitName}
              onChange={(e) => setSuitName(e.target.value)}
              placeholder="Název sady (např. Průzkum)"
              className="min-w-0 flex-1 border border-[#ebe4d6]/20 bg-[#0d0c0a] px-2.5 py-1.5 text-[11.5px] text-[#fcf9f2] placeholder-[#787166] focus:border-[#f2a22a] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!suitName.trim() || equippedIds.length === 0}
              className="keycap-amber px-3 py-1.5 text-[10.5px] disabled:opacity-40"
            >
              Uložit
            </button>
          </form>
          {equippedIds.length === 0 && (
            <p className="mt-1 text-[10px] text-[#787166]">
              Nejdřív obleč aspoň jednu část výbavy.
            </p>
          )}
        </section>
      </div>
    </aside>
  );
};
