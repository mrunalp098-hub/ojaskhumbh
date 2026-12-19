import {
  BedDouble,
  Car,
  Compass,
  Droplets,
  Flame,
  Hospital,
  Info,
  Landmark,
  Shield,
  Train,
  Utensils,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { FacilityCategory } from '../types/database';

export type MapMarkerCategory = FacilityCategory | 'destination';

export interface CategoryMeta {
  icon: LucideIcon;
  bgClass: string;
  textClass: string;
  pinColor: string;
}

export const CATEGORY_META: Record<MapMarkerCategory, CategoryMeta> = {
  destination: {
    icon: Compass,
    bgClass: 'bg-brand-deep/10',
    textClass: 'text-brand-deep',
    pinColor: '#29134d',
  },
  [FacilityCategory.HOSPITAL]: {
    icon: Hospital,
    bgClass: 'bg-red-50',
    textClass: 'text-red-700',
    pinColor: '#b91c1c',
  },
  [FacilityCategory.POLICE]: {
    icon: Shield,
    bgClass: 'bg-blue-50',
    textClass: 'text-blue-800',
    pinColor: '#1e40af',
  },
  [FacilityCategory.PARKING]: {
    icon: Car,
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    pinColor: '#334155',
  },
  [FacilityCategory.TOILET]: {
    icon: Info,
    bgClass: 'bg-teal-50',
    textClass: 'text-teal-800',
    pinColor: '#0f766e',
  },
  [FacilityCategory.FOOD]: {
    icon: Utensils,
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    pinColor: '#b45309',
  },
  [FacilityCategory.DRINKING_WATER]: {
    icon: Droplets,
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-700',
    pinColor: '#0369a1',
  },
  [FacilityCategory.TRANSPORT_HUB]: {
    icon: Train,
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    pinColor: '#3730a3',
  },
  [FacilityCategory.ACCOMMODATION]: {
    icon: BedDouble,
    bgClass: 'bg-purple-50',
    textClass: 'text-brand',
    pinColor: '#3b1f6b',
  },
  [FacilityCategory.INFORMATION_CENTRE]: {
    icon: Info,
    bgClass: 'bg-orange-50',
    textClass: 'text-saffron',
    pinColor: '#c95f1d',
  },
  [FacilityCategory.GHAT]: {
    icon: Waves,
    bgClass: 'bg-cyan-50',
    textClass: 'text-cyan-800',
    pinColor: '#155e75',
  },
  [FacilityCategory.TEMPLE]: {
    icon: Landmark,
    bgClass: 'bg-yellow-50',
    textClass: 'text-amber-900',
    pinColor: '#b8924a',
  },
  [FacilityCategory.AKHADA]: {
    icon: Flame,
    bgClass: 'bg-orange-100',
    textClass: 'text-orange-900',
    pinColor: '#9a3412',
  },
};

export const ALL_FACILITY_CATEGORIES: readonly FacilityCategory[] = [
  FacilityCategory.HOSPITAL,
  FacilityCategory.POLICE,
  FacilityCategory.PARKING,
  FacilityCategory.TOILET,
  FacilityCategory.FOOD,
  FacilityCategory.DRINKING_WATER,
  FacilityCategory.TRANSPORT_HUB,
  FacilityCategory.ACCOMMODATION,
  FacilityCategory.INFORMATION_CENTRE,
  FacilityCategory.GHAT,
  FacilityCategory.TEMPLE,
  FacilityCategory.AKHADA,
];

export function CategoryIcon({
  category,
  className = 'h-4 w-4',
}: {
  category: MapMarkerCategory;
  className?: string;
}) {
  const Icon = CATEGORY_META[category]?.icon ?? Info;
  return <Icon aria-hidden="true" className={className} />;
}
