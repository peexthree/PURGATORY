import type { ClearanceTier } from '@/db/types';
import { PURGATORY_TIER_ICONS } from './icons';

export const TIER_STYLES: Record<
  ClearanceTier,
  {
    text: string;
    border: string;
    bg: string;
    pipBg: string;
    shortCode: string;
  }
> = {
  GHOST: {
    text: 'text-[#f5c451]',
    border: 'border-[#f5c451]/70',
    bg: 'bg-[#f5c451]/14',
    pipBg: 'bg-[#f5c451]',
    shortCode: 'G',
  },
  SHADOW: {
    text: 'text-[#67e8f9]',
    border: 'border-[#67e8f9]/60',
    bg: 'bg-[#67e8f9]/12',
    pipBg: 'bg-[#67e8f9]',
    shortCode: 'S',
  },
  COVERT: {
    text: 'text-[#a7f3d0]',
    border: 'border-[#a7f3d0]/60',
    bg: 'bg-[#a7f3d0]/10',
    pipBg: 'bg-[#a7f3d0]',
    shortCode: 'C',
  },
  EXPOSED: {
    text: 'text-[#fb923c]',
    border: 'border-[#fb923c]/60',
    bg: 'bg-[#fb923c]/12',
    pipBg: 'bg-[#fb923c]',
    shortCode: 'E',
  },
  BURNED: {
    text: 'text-[#e13b45]',
    border: 'border-[#e13b45]/75',
    bg: 'bg-[#e13b45]/16',
    pipBg: 'bg-[#e13b45]',
    shortCode: 'B',
  },
};

export function TierIcon({
  tier,
  size = 18,
  className = '',
}: {
  tier: ClearanceTier;
  size?: number;
  className?: string;
}) {
  const Icon = PURGATORY_TIER_ICONS[tier];
  return <Icon size={size} className={className} />;
}
