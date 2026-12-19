import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { COLLECTIONS, FacilityCategory, type AccommodationType } from '../types/database';
import { OperationType, db, handleFirestoreError } from './firebase';

export interface SeedSponsorCategory {
  slug: string;
  name: { en: string };
  sortOrder: number;
}

export interface SeedDestination {
  slug: string;
  name: { en: string };
  description: { en: string };
  latitude: null;
  longitude: null;
  category: string;
  imageUrl: string | null;
  isVerified: false;
  sourceUrl: null;
  isPublished: true;
}

export interface SeedFacility {
  id: string;
  category: FacilityCategory;
  name: { en: string };
  description: { en: string };
  latitude: null;
  longitude: null;
  address: null;
  phone: null;
  accommodationType?: AccommodationType | null;
  area?: string | null;
  priceRange?: null;
  bookingUrl?: null;
  isVerified: false;
  sourceUrl: null;
  isPublished: true;
}

/**
 * Sample sponsor categories requested by the brief.
 * No sponsor records are seeded.
 */
export const SEED_SPONSOR_CATEGORIES: readonly SeedSponsorCategory[] = [
  { slug: 'title-partners', name: { en: 'Title Partners' }, sortOrder: 1 },
  { slug: 'associate-partners', name: { en: 'Associate Partners' }, sortOrder: 2 },
  { slug: 'technology-partners', name: { en: 'Technology Partners' }, sortOrder: 3 },
  { slug: 'hospitality-partners', name: { en: 'Hospitality Partners' }, sortOrder: 4 },
  { slug: 'community-csr-partners', name: { en: 'Community & CSR Partners' }, sortOrder: 5 },
  {
    slug: 'knowledge-institutional-partners',
    name: { en: 'Knowledge & Institutional Partners' },
    sortOrder: 6,
  },
];

/**
 * Sample destination records (English descriptions only, coordinates intentionally NULL).
 * No events, sponsors, statistics, or visitor records are seeded.
 */
export const SEED_DESTINATIONS: readonly SeedDestination[] = [
  {
    slug: 'ramkund',
    name: { en: 'Ramkund' },
    description: {
      en: 'The spiritual heart of the Godavari in Nashik, revered for its timeless bathing rituals and atmospheric dawn and dusk prayers.',
    },
    latitude: null,
    longitude: null,
    category: 'Sacred Ghat',
    imageUrl: '/src/assets/images/hero_godavari_dawn_1797678615641.jpg',
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
  {
    slug: 'trimbakeshwar-jyotirlinga',
    name: { en: 'Trimbakeshwar Jyotirlinga' },
    description: {
      en: "An ancient carved black-basalt temple set against the misty Sahyadri peaks, celebrated as one of India's twelve sacred Jyotirlingas.",
    },
    latitude: null,
    longitude: null,
    category: 'Temple',
    imageUrl: '/src/assets/images/destination_trimbakeshwar_1797678616551.jpg',
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
  {
    slug: 'panchavati',
    name: { en: 'Panchavati' },
    description: {
      en: 'A serene historic quarter shaded by sacred banyan trees, dotted with storied shrines and stone courtyards tied to the Ramayana.',
    },
    latitude: null,
    longitude: null,
    category: 'Heritage Quarter',
    imageUrl: '/src/assets/images/living_culture_courtyard_1797678616458.jpg',
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
  {
    slug: 'kushavarta-kund',
    name: { en: 'Kushavarta Kund' },
    description: {
      en: 'A tranquil stone-stepped sacred tank surrounded by carved colonnades, deeply honored as the symbolic origin of the Godavari stream.',
    },
    latitude: null,
    longitude: null,
    category: 'Sacred Tank',
    imageUrl: '/src/assets/images/sacred_ghat_tank_1797678616977.jpg',
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
  {
    slug: 'godavari-ghats',
    name: { en: 'Godavari Ghats' },
    description: {
      en: 'Miles of historic riverside steps connecting ancient temples, vibrant floral offerings, and glowing evening aarti along the river.',
    },
    latitude: null,
    longitude: null,
    category: 'Riverfront',
    imageUrl: '/src/assets/images/cta_aarti_dusk_1797678617245.jpg',
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
];

/**
 * Sample demo facilities only (5 items, all flagged isVerified: false).
 * No coordinates, phone numbers, prices, or booking links are invented.
 * No emergency contacts are seeded.
 */
export const SEED_SAMPLE_FACILITIES: readonly SeedFacility[] = [
  {
    id: 'sample-hospital-demo',
    category: FacilityCategory.HOSPITAL,
    name: { en: 'Sample Hospital (demo)' },
    description: { en: 'Demonstration placeholder for a verified medical facility listing.' },
    latitude: null,
    longitude: null,
    address: null,
    phone: null,
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
  {
    id: 'sample-information-centre-demo',
    category: FacilityCategory.INFORMATION_CENTRE,
    name: { en: 'Sample Visitor Information Centre (demo)' },
    description: { en: 'Demonstration placeholder for an official visitor help desk.' },
    latitude: null,
    longitude: null,
    address: null,
    phone: null,
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
  {
    id: 'sample-drinking-water-demo',
    category: FacilityCategory.DRINKING_WATER,
    name: { en: 'Sample Drinking Water Station (demo)' },
    description: { en: 'Demonstration placeholder for a public drinking water station.' },
    latitude: null,
    longitude: null,
    address: null,
    phone: null,
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
  {
    id: 'sample-dharamshala-demo',
    category: FacilityCategory.ACCOMMODATION,
    name: { en: 'Sample Dharamshala (demo)' },
    description: { en: 'Demonstration placeholder for a pilgrim dharamshala accommodation.' },
    latitude: null,
    longitude: null,
    address: null,
    phone: null,
    accommodationType: 'dharamshala',
    area: 'Panchavati',
    priceRange: null,
    bookingUrl: null,
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
  {
    id: 'sample-guest-house-demo',
    category: FacilityCategory.ACCOMMODATION,
    name: { en: 'Sample Guest House (demo)' },
    description: { en: 'Demonstration placeholder for a guest house listing.' },
    latitude: null,
    longitude: null,
    address: null,
    phone: null,
    accommodationType: 'guest_house',
    area: 'Trimbakeshwar',
    priceRange: null,
    bookingUrl: null,
    isVerified: false,
    sourceUrl: null,
    isPublished: true,
  },
];

/**
 * Admin-only idempotent seed utility. Never called automatically on page mount.
 * Requires an authenticated admin account.
 */
export async function seedInitialCatalogContent(): Promise<{ seeded: boolean }> {
  const sentinelRef = doc(db, COLLECTIONS.SPONSOR_CATEGORIES, SEED_SPONSOR_CATEGORIES[0].slug);
  try {
    const existingSentinel = await getDoc(sentinelRef);
    if (existingSentinel.exists()) {
      return { seeded: false };
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();

    for (const category of SEED_SPONSOR_CATEGORIES) {
      batch.set(doc(db, COLLECTIONS.SPONSOR_CATEGORIES, category.slug), {
        ...category,
        createdAt: now,
      });
    }

    for (const destination of SEED_DESTINATIONS) {
      batch.set(doc(db, COLLECTIONS.DESTINATIONS, destination.slug), {
        ...destination,
        createdAt: now,
      });
    }

    for (const facility of SEED_SAMPLE_FACILITIES) {
      batch.set(doc(db, COLLECTIONS.FACILITIES, facility.id), {
        ...facility,
        createdAt: now,
      });
    }

    await batch.commit();
    return { seeded: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedInitialCatalogContent');
  }
}
