import React, { useMemo, useState } from 'react';
import { Hammer, Search, X } from 'lucide-react';
import {
  ITEMS,
  RECIPES,
  canCraftRecipe,
  type InventoryState,
} from '../core/inventory';
import { ItemIcon, rarityBorderClass, rarityColorClass } from './ItemIcon';

interface CraftingDrawerProps {
  open: boolean;
  onClose: () => void;
  inventory: InventoryState;
  onCraft: (recipeId: string) => void;
}

export const CraftingDrawer: React.FC<CraftingDrawerProps> = ({
  open,
  onClose,
  inventory,
  onCraft,
}) => {
  const [query, setQuery] = useState('');
  const [onlyCraftable, setOnlyCraftable] = useState(false);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RECIPES.filter((recipe) => {
      const outDef = ITEMS[recipe.out];
      if (!outDef) return false;
      if (onlyCraftable && !canCraftRecipe(inventory, recipe)) return false;
      if (q && !outDef.name.toLowerCase().includes(q) && !outDef.desc.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [inventory, query, onlyCraftable]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090807]/62 p-4 pb-[100px]"
      role="dialog"
      aria-modal="true"
      aria-label="Výroba na pracovním stole"
      onClick={onClose}
    >
      <div
        className="nc-window ui-fade-in relative flex max-h-[calc(100vh-140px)] w-[min(680px,96vw)] flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="absolute -top-[10px] left-4 bg-[#161411] px-2 text-[10px] font-bold tracking-[0.14em] text-[#f2a22a]">
          VÝROBA.TBL
        </span>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#ebe4d6]/20 px-4 py-3">
          <div className="flex items-center gap-2">
            <Hammer size={15} className="text-[#f2a22a]" />
            <h2 className="text-[13px] font-bold tracking-wider text-[#fcf9f2]">
              Pracovní stůl
            </h2>
            <span className="text-[10.5px] text-[#a69f92] tabular-nums">
              · {RECIPES.filter((r) => canCraftRecipe(inventory, r)).length}/{RECIPES.length} dostupných
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít výrobu"
            className="keycap-red inline-flex h-7 items-center gap-1 px-2.5 text-[10px]"
          >
            <X size={12} />
            <span>C / ESC</span>
          </button>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#ebe4d6]/16 bg-[#12110e] px-4 py-2.5">
          <div className="relative flex min-w-[180px] flex-1 items-center">
            <Search size={13} className="pointer-events-none absolute left-2.5 text-[#787166]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Hledat recept..."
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
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#dcd5c8]">
            <input
              type="checkbox"
              checked={onlyCraftable}
              onChange={(e) => setOnlyCraftable(e.target.checked)}
              className="crt-check h-3.5 w-3.5"
            />
            <span>Jen vyrobitelné</span>
          </label>
        </div>

        {/* Recipes List */}
        <div className="hud-scroll flex-1 overflow-y-auto p-3.5">
          {list.length === 0 ? (
            <div className="nc-box px-4 py-10 text-center text-[11.5px] text-[#a69f92]">
              Žádný odpovídající recept.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {list.map((recipe) => {
                const outDef = ITEMS[recipe.out];
                const can = canCraftRecipe(inventory, recipe);
                const inputs = Object.entries(recipe.inputs);
                return (
                  <div
                    key={recipe.id}
                    className={`flex flex-col justify-between gap-2.5 border p-3 transition-colors ${
                      can
                        ? 'border-[#78d892]/35 bg-[#171512]'
                        : 'border-[#ebe4d6]/14 bg-[#12110e]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center border bg-[#0d0c0a] ${rarityBorderClass(
                          outDef.rarity
                        )}`}
                      >
                        <ItemIcon itemId={outDef.id} size={22} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className={`truncate text-[12px] font-bold ${rarityColorClass(outDef.rarity)}`}>
                          {outDef.name}
                          {(recipe.outCount ?? 1) > 1 ? ` ×${recipe.outCount}` : ''}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-snug text-[#a69f92]">
                          {outDef.desc}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-[#ebe4d6]/10 pt-2 text-[10.5px] tabular-nums">
                      {inputs.map(([inId, need]) => {
                        const have = inventory.items[inId] ?? 0;
                        const ok = have >= need;
                        return (
                          <span
                            key={inId}
                            className={ok ? 'text-[#78d892]' : 'text-[#ef6350]'}
                          >
                            {ITEMS[inId]?.name ?? inId}: {have}/{need}
                          </span>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={!can}
                      onClick={() => onCraft(recipe.id)}
                      className={`w-full py-1.5 text-[11px] font-bold ${
                        can
                          ? 'keycap-amber'
                          : 'cursor-not-allowed border border-[#ebe4d6]/14 bg-[#171512] text-[#787166]'
                      }`}
                    >
                      {can ? 'Vyrobit' : 'Chybí suroviny'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
