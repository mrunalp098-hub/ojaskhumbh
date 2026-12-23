import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './components/Button';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import type { PageHighlight } from './pages/ComingSoonPage';
import { MaintenancePage } from './pages/MaintenancePage';

// Lazy-loaded public routes (keeps initial homepage bundle small)
const ComingSoonPage = lazy(() =>
  import('./pages/ComingSoonPage').then((m) => ({ default: m.ComingSoonPage })),
);
const VolunteerPage = lazy(() =>
  import('./pages/VolunteerPage').then((m) => ({ default: m.VolunteerPage })),
);
const VolunteerRegisterPage = lazy(() =>
  import('./pages/VolunteerRegisterPage').then((m) => ({ default: m.VolunteerRegisterPage })),
);
const VolunteerTrackPage = lazy(() =>
  import('./pages/VolunteerTrackPage').then((m) => ({ default: m.VolunteerTrackPage })),
);
const PartnersPage = lazy(() =>
  import('./pages/PartnersPage').then((m) => ({ default: m.PartnersPage })),
);
const PartnerInquirePage = lazy(() =>
  import('./pages/PartnerInquirePage').then((m) => ({ default: m.PartnerInquirePage })),
);
const VisitorOnboardingPage = lazy(() =>
  import('./pages/VisitorOnboardingPage').then((m) => ({ default: m.VisitorOnboardingPage })),
);
const SafetyRequestPage = lazy(() =>
  import('./pages/SafetyRequestPage').then((m) => ({ default: m.SafetyRequestPage })),
);
const DiscoverPage = lazy(() =>
  import('./pages/DiscoverPage').then((m) => ({ default: m.DiscoverPage })),
);
const DestinationDetailPage = lazy(() =>
  import('./pages/DestinationDetailPage').then((m) => ({ default: m.DestinationDetailPage })),
);
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })));
const StayPage = lazy(() => import('./pages/StayPage').then((m) => ({ default: m.StayPage })));
const TransportPage = lazy(() =>
  import('./pages/TransportPage').then((m) => ({ default: m.TransportPage })),
);
const EventsPage = lazy(() =>
  import('./pages/EventsPage').then((m) => ({ default: m.EventsPage })),
);
const EventDetailPage = lazy(() =>
  import('./pages/EventDetailPage').then((m) => ({ default: m.EventDetailPage })),
);
const CulturalGuidePage = lazy(() =>
  import('./pages/CulturalGuidePage').then((m) => ({ default: m.CulturalGuidePage })),
);
const SafetyPage = lazy(() =>
  import('./pages/SafetyPage').then((m) => ({ default: m.SafetyPage })),
);
const OjasAiPage = lazy(() =>
  import('./pages/OjasAiPage').then((m) => ({ default: m.OjasAiPage })),
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
);
const TermsPage = lazy(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })),
);
const CookieNoticePage = lazy(() =>
  import('./pages/CookieNoticePage').then((m) => ({ default: m.CookieNoticePage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const OrgRegisterPage = lazy(() =>
  import('./pages/OrgRegisterPage').then((m) => ({ default: m.OrgRegisterPage })),
);
const OrgDashboardPage = lazy(() =>
  import('./pages/OrgDashboardPage').then((m) => ({ default: m.OrgDashboardPage })),
);
const VolunteerOnboardingPage = lazy(() =>
  import('./pages/VolunteerOnboardingPage').then((m) => ({ default: m.VolunteerOnboardingPage })),
);
const VolunteerDashboardPage = lazy(() =>
  import('./pages/VolunteerDashboardPage').then((m) => ({ default: m.VolunteerDashboardPage })),
);
const VerifyVolunteerPage = lazy(() =>
  import('./pages/VerifyVolunteerPage').then((m) => ({ default: m.VerifyVolunteerPage })),
);
const VisitorAssistancePage = lazy(() =>
  import('./pages/VisitorAssistancePage').then((m) => ({ default: m.VisitorAssistancePage })),
);
const VisitorAssistanceTrackPage = lazy(() =>
  import('./pages/VisitorAssistanceTrackPage').then((m) => ({
    default: m.VisitorAssistanceTrackPage,
  })),
);

// Lazy-loaded admin routes (isolates Recharts & admin code from public visitors)
const AdminGuard = lazy(() =>
  import('./components/admin/AdminGuard').then((m) => ({ default: m.AdminGuard })),
);
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })),
);
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })),
);
const AdminVisitorsPage = lazy(() =>
  import('./pages/admin/AdminVisitorsPage').then((m) => ({ default: m.AdminVisitorsPage })),
);
const AdminVolunteersPage = lazy(() =>
  import('./pages/admin/AdminVolunteersPage').then((m) => ({ default: m.AdminVolunteersPage })),
);
const AdminSponsorsPage = lazy(() =>
  import('./pages/admin/AdminSponsorsPage').then((m) => ({ default: m.AdminSponsorsPage })),
);
const AdminContentPage = lazy(() =>
  import('./pages/admin/AdminContentPage').then((m) => ({ default: m.AdminContentPage })),
);
const AdminSupportPage = lazy(() =>
  import('./pages/admin/AdminSupportPage').then((m) => ({ default: m.AdminSupportPage })),
);
const AdminAnalyticsPage = lazy(() =>
  import('./pages/admin/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage })),
);
const AdminTeamPage = lazy(() =>
  import('./pages/admin/AdminTeamPage').then((m) => ({ default: m.AdminTeamPage })),
);
const AdminAuditPage = lazy(() =>
  import('./pages/admin/AdminAuditPage').then((m) => ({ default: m.AdminAuditPage })),
);
const AdminOperationsPage = lazy(() =>
  import('./pages/admin/AdminOperationsPage').then((m) => ({ default: m.AdminOperationsPage })),
);

const IS_MAINTENANCE_MODE =
  String(import.meta.env.VITE_MAINTENANCE_MODE ?? '').toLowerCase() === 'true';

const EXPERIENCE_HIGHLIGHTS: readonly PageHighlight[] = [
  { id: 'ghats', titleKey: 'pages.experiences.highlights.ghats.title', detailKey: 'pages.experiences.highlights.ghats.detail' },
  { id: 'akhadas', titleKey: 'pages.experiences.highlights.akhadas.title', detailKey: 'pages.experiences.highlights.akhadas.detail' },
  { id: 'culture', titleKey: 'pages.experiences.highlights.culture.title', detailKey: 'pages.experiences.highlights.culture.detail' },
];

const PLAN_HIGHLIGHTS: readonly PageHighlight[] = [
  { id: 'prepare', titleKey: 'pages.plan.highlights.prepare.title', detailKey: 'pages.plan.highlights.prepare.detail' },
  { id: 'stay', titleKey: 'pages.plan.highlights.stay.title', detailKey: 'pages.plan.highlights.stay.detail' },
  { id: 'transportation', titleKey: 'pages.plan.highlights.transportation.title', detailKey: 'pages.plan.highlights.transportation.detail' },
  { id: 'assistance', titleKey: 'pages.plan.highlights.assistance.title', detailKey: 'pages.plan.highlights.assistance.detail' },
];

const ABOUT_HIGHLIGHTS: readonly PageHighlight[] = [
  { id: 'mission', titleKey: 'pages.about.highlights.mission.title', detailKey: 'pages.about.highlights.mission.detail' },
  { id: 'safeguarding', titleKey: 'safeguarding.title', detailKey: 'safeguarding.subtitle' },
  { id: 'faqs', titleKey: 'pages.about.highlights.faqs.title', detailKey: 'pages.about.highlights.faqs.detail' },
  { id: 'contact', titleKey: 'pages.about.highlights.contact.title', detailKey: 'pages.about.highlights.contact.detail' },
];

function PlanVisitActions() {
  const { t } = useTranslation();
  return (
    <>
      <Button to="/plan-your-visit/start" variant="primary" size="md">
        {t('planActions.startOnboarding')}
      </Button>
      <Button to="/plan-your-visit/stay" variant="secondary" size="md">
        {t('planActions.stay')}
      </Button>
      <Button to="/plan-your-visit/transport" variant="secondary" size="md">
        {t('planActions.transport')}
      </Button>
      <Button to="/map" variant="secondary" size="md">
        {t('planActions.map')}
      </Button>
      <Button to="/safety" variant="secondary" size="md">
        {t('planActions.safety')}
      </Button>
      <Button to="/safety/request" variant="secondary" size="md">
        {t('planActions.safetyRequest')}
      </Button>
    </>
  );
}

function ExperiencesActions() {
  const { t } = useTranslation();
  return (
    <Button to="/experiences/guide" variant="primary" size="md">
      {t('experienceActions.guide')}
    </Button>
  );
}

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] items-center justify-center bg-ivory"
    >
      <Loader2 className="h-6 w-6 animate-spin text-brand" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

const ROUTE_SEO_KEYS: Record<string, string> = {
  '/': 'home',
  '/discover': 'discover',
  '/map': 'map',
  '/ai': 'ai',
  '/events': 'events',
  '/experiences': 'experiences',
  '/experiences/guide': 'guide',
  '/plan-your-visit': 'plan',
  '/plan-your-visit/start': 'onboarding',
  '/plan-your-visit/stay': 'stay',
  '/plan-your-visit/transport': 'transport',
  '/assistance/request': 'assistanceRequest',
  '/assistance/track': 'assistanceRequest',
  '/safety': 'safety',
  '/safety/request': 'safetyRequest',
  '/volunteer': 'volunteer',
  '/volunteer/register': 'volunteerRegister',
  '/volunteer/onboarding': 'volunteerOnboarding',
  '/volunteer/dashboard': 'volunteerDashboard',
  '/volunteer/track': 'volunteerTrack',
  '/org': 'orgDashboard',
  '/org/register': 'orgRegister',
  '/partners': 'partners',
  '/partners/inquire': 'partnerInquire',
  '/about': 'about',
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/cookies': 'cookies',
};

function setMetaContent(selector: string, content: string) {
  const el = document.querySelector(selector);
  if (el) el.setAttribute('content', content);
}

function DocumentMetaSync() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const isAdmin = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  useEffect(() => {
    const robots = document.querySelector('meta[name="robots"]');
    if (isAdmin) {
      document.title = 'OjasKumbh 360 Admin Dashboard';
      if (robots) robots.setAttribute('content', 'noindex, nofollow');
      return;
    }

    if (robots) robots.setAttribute('content', 'index, follow');

    const normalizedPath =
      location.pathname.length > 1 && location.pathname.endsWith('/')
        ? location.pathname.slice(0, -1)
        : location.pathname;

    let seoKey = ROUTE_SEO_KEYS[normalizedPath];
    if (!seoKey) {
      if (normalizedPath.startsWith('/discover/')) seoKey = 'discover';
      else if (normalizedPath.startsWith('/events/')) seoKey = 'events';
      else if (normalizedPath.startsWith('/verify/')) seoKey = 'verifyVolunteer';
    }

    const brandTitle = t('brand.fullTitle');
    const title = seoKey ? `${t(`seo.${seoKey}.title`)} | ${t('brand.name')}` : brandTitle;
    const description = seoKey ? t(`seo.${seoKey}.description`) : t('meta.description');
    const canonicalUrl = `${window.location.origin}${location.pathname}`;

    document.title = seoKey === 'home' ? brandTitle : title;
    setMetaContent('meta[name="description"]', description);
    setMetaContent('meta[property="og:title"]', seoKey === 'home' ? brandTitle : title);
    setMetaContent('meta[property="og:description"]', description);
    setMetaContent('meta[property="og:url"]', canonicalUrl);
    setMetaContent('meta[name="twitter:title"]', seoKey === 'home' ? brandTitle : title);
    setMetaContent('meta[name="twitter:description"]', description);

    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) canonicalLink.setAttribute('href', canonicalUrl);

    if (i18n.resolvedLanguage) {
      document.documentElement.lang = i18n.resolvedLanguage;
      setMetaContent('meta[property="og:locale"]', i18n.resolvedLanguage);
    }
  }, [t, i18n.resolvedLanguage, location.pathname, isAdmin]);

  return null;
}

function AdminRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminGuard><AdminLayout><AdminOverviewPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/operations" element={<AdminGuard adminOnly><AdminLayout><AdminOperationsPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/volunteers" element={<AdminGuard><AdminLayout><AdminVolunteersPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/visitors" element={<AdminGuard adminOnly><AdminLayout><AdminVisitorsPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/sponsors" element={<AdminGuard adminOnly><AdminLayout><AdminSponsorsPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/content" element={<AdminGuard adminOnly><AdminLayout><AdminContentPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/support" element={<AdminGuard adminOnly><AdminLayout><AdminSupportPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/analytics" element={<AdminGuard adminOnly><AdminLayout><AdminAnalyticsPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/team" element={<AdminGuard adminOnly><AdminLayout><AdminTeamPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/audit" element={<AdminGuard adminOnly><AdminLayout><AdminAuditPage /></AdminLayout></AdminGuard>} />
        <Route path="/admin/*" element={<AdminGuard><AdminLayout><AdminOverviewPage /></AdminLayout></AdminGuard>} />
      </Routes>
    </Suspense>
  );
}

function AppShell() {
  const location = useLocation();
  const isAdmin = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  if (isAdmin) {
    return (
      <>
        <DocumentMetaSync />
        <AdminRoutes />
      </>
    );
  }

  if (IS_MAINTENANCE_MODE) {
    return (
      <>
        <DocumentMetaSync />
        <MaintenancePage />
      </>
    );
  }

  return (
    <>
      <DocumentMetaSync />
      <Layout>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/discover/:slug" element={<DestinationDetailPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/ai" element={<OjasAiPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:slug" element={<EventDetailPage />} />
            <Route
              path="/experiences"
              element={
                <ComingSoonPage
                  eyebrowKey="pages.experiences.eyebrow"
                  titleKey="pages.experiences.title"
                  descriptionKey="pages.experiences.description"
                  highlights={EXPERIENCE_HIGHLIGHTS}
                  actions={<ExperiencesActions />}
                />
              }
            />
            <Route path="/experiences/guide" element={<CulturalGuidePage />} />
            <Route
              path="/plan-your-visit"
              element={
                <ComingSoonPage
                  eyebrowKey="pages.plan.eyebrow"
                  titleKey="pages.plan.title"
                  descriptionKey="pages.plan.description"
                  highlights={PLAN_HIGHLIGHTS}
                  actions={<PlanVisitActions />}
                />
              }
            />
            <Route path="/plan-your-visit/start" element={<VisitorOnboardingPage />} />
            <Route path="/plan-your-visit/stay" element={<StayPage />} />
            <Route path="/plan-your-visit/transport" element={<TransportPage />} />
            <Route path="/assistance/request" element={<VisitorAssistancePage />} />
            <Route path="/assistance/track" element={<VisitorAssistanceTrackPage />} />
            <Route path="/safety" element={<SafetyPage />} />
            <Route path="/safety/request" element={<SafetyRequestPage />} />
            <Route path="/volunteer" element={<VolunteerPage />} />
            <Route path="/volunteer/register" element={<VolunteerRegisterPage />} />
            <Route path="/volunteer/onboarding" element={<VolunteerOnboardingPage />} />
            <Route path="/volunteer/dashboard" element={<VolunteerDashboardPage />} />
            <Route path="/volunteer/track" element={<VolunteerTrackPage />} />
            <Route path="/verify/:id" element={<VerifyVolunteerPage />} />
            <Route path="/org" element={<OrgDashboardPage />} />
            <Route path="/org/register" element={<OrgRegisterPage />} />
            <Route path="/partners" element={<PartnersPage />} />
            <Route path="/partners/inquire" element={<PartnerInquirePage />} />
            <Route
              path="/about"
              element={
                <ComingSoonPage
                  eyebrowKey="pages.about.eyebrow"
                  titleKey="pages.about.title"
                  descriptionKey="pages.about.description"
                  highlights={ABOUT_HIGHLIGHTS}
                />
              }
            />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/cookies" element={<CookieNoticePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </Layout>
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </MotionConfig>
  );
}
