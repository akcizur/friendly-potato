import React from 'react';
import {
  Apple,
  Axe,
  Backpack,
  Bandage,
  Beef,
  Box,
  Crosshair,
  Droplets,
  Flame,
  Footprints,
  Hand,
  HardHat,
  KeyRound,
  Layers,
  Leaf,
  Mountain,
  Pickaxe,
  Shield,
  Shirt,
  Sprout,
  Stethoscope,
  TreePine,
  Wrench,
} from 'lucide-react';
import type { ItemRarity } from '../core/inventory';

export function rarityColorClass(rarity: ItemRarity): string {
  switch (rarity) {
    case 'uncommon':
      return 'text-[#78d892]';
    case 'rare':
      return 'text-[#6bb8f5]';
    case 'epic':
      return 'text-[#d49bf5]';
    default:
      return 'text-[#ebe4d6]';
  }
}

export function rarityDotBg(rarity: ItemRarity): string {
  switch (rarity) {
    case 'uncommon':
      return 'bg-[#78d892]';
    case 'rare':
      return 'bg-[#6bb8f5]';
    case 'epic':
      return 'bg-[#d49bf5]';
    default:
      return 'bg-[#a69f92]';
  }
}

export function rarityBorderClass(rarity: ItemRarity): string {
  switch (rarity) {
    case 'uncommon':
      return 'border-[#78d892]/40';
    case 'rare':
      return 'border-[#6bb8f5]/45';
    case 'epic':
      return 'border-[#d49bf5]/45';
    default:
      return 'border-[#ebe4d6]/15';
  }
}

export function rarityLabel(rarity: ItemRarity): string {
  switch (rarity) {
    case 'uncommon':
      return 'Neobvyklý';
    case 'rare':
      return 'Vzácný';
    case 'epic':
      return 'Epický';
    default:
      return 'Běžný';
  }
}

interface ItemIconProps {
  itemId: string;
  size?: number;
  className?: string;
}

export const ItemIcon: React.FC<ItemIconProps> = ({ itemId, size = 20, className = '' }) => {
  const props = { size, strokeWidth: 1.85, className };
  switch (itemId) {
    case 'bread':
      return <Beef {...props} className={`text-[#e0a862] ${className}`} />;
    case 'apple':
      return <Apple {...props} className={`text-[#e26d5a] ${className}`} />;
    case 'water':
      return <Droplets {...props} className={`text-[#6bb8f5] ${className}`} />;
    case 'bandage':
      return <Bandage {...props} className={`text-[#ebe4d6] ${className}`} />;
    case 'medkit':
      return <Stethoscope {...props} className={`text-[#78d892] ${className}`} />;
    case 'wood':
      return <TreePine {...props} className={`text-[#c28e59] ${className}`} />;
    case 'iron':
      return <Mountain {...props} className={`text-[#b4bec8] ${className}`} />;
    case 'cloth':
      return <Layers {...props} className={`text-[#d9cbb3] ${className}`} />;
    case 'leather':
      return <Box {...props} className={`text-[#b57a4a] ${className}`} />;
    case 'herb':
      return <Sprout {...props} className={`text-[#82cc7e] ${className}`} />;
    case 'key_iron':
      return <KeyRound {...props} className={`text-[#f2a22a] ${className}`} />;
    case 'hat_straw':
      return <Leaf {...props} className={`text-[#d6b35f] ${className}`} />;
    case 'hat_iron':
      return <HardHat {...props} className={`text-[#b9c4cf] ${className}`} />;
    case 'shirt_cloth':
      return <Shirt {...props} className={`text-[#cfc4b0] ${className}`} />;
    case 'armor_iron':
      return <Shield {...props} className={`text-[#9ec0dc] ${className}`} />;
    case 'gloves_cloth':
      return <Hand {...props} className={`text-[#d9cbb3] ${className}`} />;
    case 'gloves_leather':
      return <Hand {...props} className={`text-[#c48752] ${className}`} />;
    case 'pants_cloth':
      return <Crosshair {...props} className={`text-[#8ca0b3] ${className}`} />;
    case 'boots_leather':
      return <Footprints {...props} className={`text-[#b57a4a] ${className}`} />;
    case 'backpack':
      return <Backpack {...props} className={`text-[#c99557] ${className}`} />;
    case 'axe':
      return <Axe {...props} className={`text-[#cbd2d9] ${className}`} />;
    case 'pickaxe':
      return <Pickaxe {...props} className={`text-[#f2a22a] ${className}`} />;
    case 'torch':
      return <Flame {...props} className={`text-[#ff8f3a] ${className}`} />;
    default:
      return <Wrench {...props} className={`text-[#a69f92] ${className}`} />;
  }
};
