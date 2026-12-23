export const IMAGES = {
  heroGodavariDawn: '/src/assets/images/nashik_ramkund_blue_hour_1797779080125-1600.webp',
  experienceAkhadas: '/src/assets/images/nashik_kumbh_courtyard_dusk_1797779082566-1600.webp',
  livingCultureCourtyard: '/src/assets/images/panchavati_nashik_heritage_1797779082205-1600.webp',
  trimbakeshwar: '/assets/aistudio/Trimbakeshwar_Temple_633ecaf5.jpg',
  sacredGhatTank: '/assets/aistudio/Brahmagiri_Parvat_7da23ac0.jpg',
  ramkundPhoto: '/assets/aistudio/Nashik_9e985945.jpg',
  godavariGhatsPhoto: '/assets/aistudio/_nashik_49e8516b.jpg',
  ctaAartiDusk: '/src/assets/images/godavari_maha_aarti_nashik_1797779082396-1600.webp',
} as const;

/**
 * Editable institutional configuration.
 * Keep officialBenefitsApproved, backgroundVerificationEnabled, and maskedContactConfigured
 * strictly false until corresponding official approvals/integrations are active.
 */
export const PLATFORM_CONFIG = {
  platformStatus: 'Pilot platform for Simhastha Kumbh 2027',
  policyVersion: '2027.1',
  dataRetentionDays: 365,
  deploymentRegion: 'asia-south1',
  logoSlot: {
    enabled: false,
    imageUrl: '',
    label: 'Partner / Authority Logo',
  },
  officialBenefitsApproved: false,
  backgroundVerificationEnabled: false,
  maskedContactConfigured: false,
  staffSessionTimeoutMs: 30 * 60 * 1000,
} as const;

export function getResponsiveSrcSet(src: string): string | undefined {
  if (src.endsWith('-1600.webp')) {
    const small = src.replace(/-1600\.webp$/, '-800.webp');
    return `${small} 800w, ${src} 1600w`;
  }
  return undefined;
}

export interface NavItem {
  id: string;
  labelKey: string;
  to: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'home', labelKey: 'nav.home', to: '/' },
  { id: 'discover', labelKey: 'nav.discover', to: '/discover' },
  { id: 'experiences', labelKey: 'nav.experiences', to: '/experiences' },
  { id: 'plan', labelKey: 'nav.planYourVisit', to: '/plan-your-visit' },
  { id: 'volunteer', labelKey: 'nav.volunteer', to: '/volunteer' },
  { id: 'partners', labelKey: 'nav.partners', to: '/partners' },
  { id: 'about', labelKey: 'nav.about', to: '/about' },
];

export interface TrustStripItem {
  id: string;
  labelKey: string;
  detailKey: string;
  icon: 'building' | 'shield' | 'globe' | 'check';
}

export const TRUST_STRIP_ITEMS: readonly TrustStripItem[] = [
  {
    id: 'orgs',
    labelKey: 'trustStrip.orgs.label',
    detailKey: 'trustStrip.orgs.detail',
    icon: 'building',
  },
  {
    id: 'volunteers',
    labelKey: 'trustStrip.volunteers.label',
    detailKey: 'trustStrip.volunteers.detail',
    icon: 'shield',
  },
  {
    id: 'languages',
    labelKey: 'trustStrip.languages.label',
    detailKey: 'trustStrip.languages.detail',
    icon: 'globe',
  },
  {
    id: 'sources',
    labelKey: 'trustStrip.sources.label',
    detailKey: 'trustStrip.sources.detail',
    icon: 'check',
  },
];

export interface ExperienceItem {
  id: 'ghats' | 'akhadas' | 'culture';
  indexKey: string;
  labelKey: string;
  titleKey: string;
  descriptionKey: string;
  imageAltKey: string;
  image: string;
  imagePosition: string;
  to: string;
}

export const EXPERIENCE_ITEMS: readonly ExperienceItem[] = [
  {
    id: 'ghats',
    indexKey: 'experience.items.ghats.index',
    labelKey: 'experience.items.ghats.label',
    titleKey: 'experience.items.ghats.title',
    descriptionKey: 'experience.items.ghats.description',
    imageAltKey: 'experience.items.ghats.imageAlt',
    image: IMAGES.ramkundPhoto,
    imagePosition: 'object-center',
    to: '/experiences#ghats',
  },
  {
    id: 'akhadas',
    indexKey: 'experience.items.akhadas.index',
    labelKey: 'experience.items.akhadas.label',
    titleKey: 'experience.items.akhadas.title',
    descriptionKey: 'experience.items.akhadas.description',
    imageAltKey: 'experience.items.akhadas.imageAlt',
    image: IMAGES.experienceAkhadas,
    imagePosition: 'object-top',
    to: '/experiences#akhadas',
  },
  {
    id: 'culture',
    indexKey: 'experience.items.culture.index',
    labelKey: 'experience.items.culture.label',
    titleKey: 'experience.items.culture.title',
    descriptionKey: 'experience.items.culture.description',
    imageAltKey: 'experience.items.culture.imageAlt',
    image: IMAGES.livingCultureCourtyard,
    imagePosition: 'object-center',
    to: '/experiences#culture',
  },
];

export interface DestinationItem {
  id: 'ramkund' | 'trimbakeshwar' | 'panchavati' | 'kushavarta' | 'godavari';
  nameKey: string;
  locationKey: string;
  descriptionKey: string;
  imageAltKey: string;
  image: string;
  imagePosition: string;
  featured?: boolean;
  to: string;
}

export const DESTINATION_ITEMS: readonly DestinationItem[] = [
  {
    id: 'ramkund',
    nameKey: 'discover.items.ramkund.name',
    locationKey: 'discover.items.ramkund.location',
    descriptionKey: 'discover.items.ramkund.description',
    imageAltKey: 'discover.items.ramkund.imageAlt',
    image: IMAGES.ramkundPhoto,
    imagePosition: 'object-center',
    featured: true,
    to: '/discover#ramkund',
  },
  {
    id: 'trimbakeshwar',
    nameKey: 'discover.items.trimbakeshwar.name',
    locationKey: 'discover.items.trimbakeshwar.location',
    descriptionKey: 'discover.items.trimbakeshwar.description',
    imageAltKey: 'discover.items.trimbakeshwar.imageAlt',
    image: IMAGES.trimbakeshwar,
    imagePosition: 'object-center',
    to: '/discover#trimbakeshwar',
  },
  {
    id: 'panchavati',
    nameKey: 'discover.items.panchavati.name',
    locationKey: 'discover.items.panchavati.location',
    descriptionKey: 'discover.items.panchavati.description',
    imageAltKey: 'discover.items.panchavati.imageAlt',
    image: IMAGES.livingCultureCourtyard,
    imagePosition: 'object-top',
    to: '/discover#panchavati',
  },
  {
    id: 'kushavarta',
    nameKey: 'discover.items.kushavarta.name',
    locationKey: 'discover.items.kushavarta.location',
    descriptionKey: 'discover.items.kushavarta.description',
    imageAltKey: 'discover.items.kushavarta.imageAlt',
    image: IMAGES.sacredGhatTank,
    imagePosition: 'object-[50%_75%]',
    to: '/discover#kushavarta',
  },
  {
    id: 'godavari',
    nameKey: 'discover.items.godavari.name',
    locationKey: 'discover.items.godavari.location',
    descriptionKey: 'discover.items.godavari.description',
    imageAltKey: 'discover.items.godavari.imageAlt',
    image: IMAGES.godavariGhatsPhoto,
    imagePosition: 'object-[50%_70%]',
    to: '/discover#godavari',
  },
];

export interface PlanStage {
  id: 'prepare' | 'stay' | 'explore' | 'assistance';
  numberKey: string;
  titleKey: string;
  descriptionKey: string;
  to: string;
}

export const PLAN_STAGES: readonly PlanStage[] = [
  {
    id: 'prepare',
    numberKey: 'plan.stages.prepare.number',
    titleKey: 'plan.stages.prepare.title',
    descriptionKey: 'plan.stages.prepare.description',
    to: '/plan-your-visit/start',
  },
  {
    id: 'stay',
    numberKey: 'plan.stages.stay.number',
    titleKey: 'plan.stages.stay.title',
    descriptionKey: 'plan.stages.stay.description',
    to: '/plan-your-visit/stay',
  },
  {
    id: 'explore',
    numberKey: 'plan.stages.explore.number',
    titleKey: 'plan.stages.explore.title',
    descriptionKey: 'plan.stages.explore.description',
    to: '/discover',
  },
  {
    id: 'assistance',
    numberKey: 'plan.stages.assistance.number',
    titleKey: 'plan.stages.assistance.title',
    descriptionKey: 'plan.stages.assistance.description',
    to: '/assistance/request',
  },
];

export interface FooterLinkItem {
  labelKey: string;
  to: string;
}

export interface FooterColumn {
  id: string;
  titleKey: string;
  links: readonly FooterLinkItem[];
}

export const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    id: 'discover',
    titleKey: 'footer.columns.discover.title',
    links: [
      { labelKey: 'footer.columns.discover.links.aboutKumbh', to: '/about#mission' },
      { labelKey: 'footer.columns.discover.links.destinations', to: '/discover' },
      { labelKey: 'footer.columns.discover.links.experiences', to: '/experiences' },
      { labelKey: 'footer.columns.discover.links.events', to: '/events' },
    ],
  },
  {
    id: 'plan',
    titleKey: 'footer.columns.plan.title',
    links: [
      { labelKey: 'footer.columns.plan.links.travelGuide', to: '/plan-your-visit/start' },
      { labelKey: 'footer.columns.plan.links.accommodation', to: '/plan-your-visit/stay' },
      { labelKey: 'footer.columns.plan.links.transportation', to: '/plan-your-visit/transport' },
      { labelKey: 'footer.columns.plan.links.visitorAssistance', to: '/assistance/request' },
    ],
  },
  {
    id: 'involved',
    titleKey: 'footer.columns.involved.title',
    links: [
      { labelKey: 'footer.columns.involved.links.volunteer', to: '/volunteer/onboarding' },
      { labelKey: 'footer.columns.involved.links.college', to: '/org/register' },
      { labelKey: 'footer.columns.involved.links.corporate', to: '/org' },
      { labelKey: 'footer.columns.involved.links.partner', to: '/partners' },
    ],
  },
  {
    id: 'support',
    titleKey: 'footer.columns.support.title',
    links: [
      { labelKey: 'footer.columns.support.links.ojasAi', to: '/ai' },
      { labelKey: 'footer.columns.support.links.faqs', to: '/about#faqs' },
      { labelKey: 'footer.columns.support.links.emergency', to: '/safety' },
      { labelKey: 'footer.columns.support.links.contact', to: '/about#contact' },
    ],
  },
];

export const ALL_VALID_ROUTES: readonly string[] = [
  '/',
  '/discover',
  '/map',
  '/ai',
  '/events',
  '/experiences',
  '/experiences/guide',
  '/plan-your-visit',
  '/plan-your-visit/start',
  '/plan-your-visit/stay',
  '/plan-your-visit/transport',
  '/assistance/request',
  '/assistance/track',
  '/safety',
  '/safety/request',
  '/volunteer',
  '/volunteer/register',
  '/volunteer/onboarding',
  '/volunteer/dashboard',
  '/volunteer/track',
  '/org',
  '/org/register',
  '/partners',
  '/partners/inquire',
  '/about',
  '/privacy',
  '/terms',
  '/cookies',
];

export function getBaseRoute(path: string): string {
  const [base] = path.split('#');
  return base || '/';
}

export function resolveTranslationKey(
  dictionary: Record<string, unknown>,
  key: string,
): string | null {
  const segments = key.split('.');
  let current: unknown = dictionary;
  for (const segment of segments) {
    if (current && typeof current === 'object' && segment in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[segment];
    } else {
      return null;
    }
  }
  return typeof current === 'string' && current.trim().length > 0 ? current : null;
}

export function isRouteActive(currentPathname: string, itemPath: string): boolean {
  const baseTarget = getBaseRoute(itemPath);
  if (baseTarget === '/') {
    return currentPathname === '/';
  }
  return currentPathname === baseTarget || currentPathname.startsWith(`${baseTarget}/`);
}
