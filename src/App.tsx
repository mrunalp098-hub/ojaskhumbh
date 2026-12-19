import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Button } from './components/Button';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ComingSoonPage, type PageHighlight } from './pages/ComingSoonPage';
import { VolunteerPage } from './pages/VolunteerPage';
import { VolunteerRegisterPage } from './pages/VolunteerRegisterPage';
import { VolunteerTrackPage } from './pages/VolunteerTrackPage';
import { PartnersPage } from './pages/PartnersPage';
import { PartnerInquirePage } from './pages/PartnerInquirePage';
import { VisitorOnboardingPage } from './pages/VisitorOnboardingPage';
import { SafetyRequestPage } from './pages/SafetyRequestPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { DestinationDetailPage } from './pages/DestinationDetailPage';
import { MapPage } from './pages/MapPage';
import { StayPage } from './pages/StayPage';
import { TransportPage } from './pages/TransportPage';
import { EventsPage } from './pages/EventsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { CulturalGuidePage } from './pages/CulturalGuidePage';
import { SafetyPage } from './pages/SafetyPage';
import { OjasAiPage } from './pages/OjasAiPage';
import { AdminGuard } from './components/admin/AdminGuard';
import { AdminLayout } from './components/admin/AdminLayout';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminVisitorsPage } from './pages/admin/AdminVisitorsPage';
import { AdminVolunteersPage } from './pages/admin/AdminVolunteersPage';
import { AdminSponsorsPage } from './pages/admin/AdminSponsorsPage';
import { AdminContentPage } from './pages/admin/AdminContentPage';
import { AdminSupportPage } from './pages/admin/AdminSupportPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminTeamPage } from './pages/admin/AdminTeamPage';
import { AdminAuditPage } from './pages/admin/AdminAuditPage';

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

const ABOUT_HIGHLIGHTS: readonly PageHighlight[] = [
  { id: 'mission', titleKey: 'pages.about.highlights.mission.title', detailKey: 'pages.about.highlights.mission.detail' },
  { id: 'faqs', titleKey: 'pages.about.highlights.faqs.title', detailKey: 'pages.about.highlights.faqs.detail' },
  { id: 'contact', titleKey: 'pages.about.highlights.contact.title', detailKey: 'pages.about.highlights.contact.detail' },
];

function DocumentMetaSync() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const isAdmin = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  useEffect(() => {
    if (isAdmin) {
      document.title = 'OJAS 360 Admin Dashboard';
      return;
    }
    document.title = t('brand.fullTitle');
    const description = t('meta.description');

    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', description);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', t('brand.fullTitle'));

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);
  }, [t, i18n.resolvedLanguage, isAdmin]);

  return null;
}

function AdminRoutes() {
  return (
    <Routes>
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route
        path="/admin"
        element={
          <AdminGuard>
            <AdminLayout>
              <AdminOverviewPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/volunteers"
        element={
          <AdminGuard>
            <AdminLayout>
              <AdminVolunteersPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/visitors"
        element={
          <AdminGuard adminOnly>
            <AdminLayout>
              <AdminVisitorsPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/sponsors"
        element={
          <AdminGuard adminOnly>
            <AdminLayout>
              <AdminSponsorsPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/content"
        element={
          <AdminGuard adminOnly>
            <AdminLayout>
              <AdminContentPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/support"
        element={
          <AdminGuard adminOnly>
            <AdminLayout>
              <AdminSupportPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/analytics"
        element={
          <AdminGuard adminOnly>
            <AdminLayout>
              <AdminAnalyticsPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/team"
        element={
          <AdminGuard adminOnly>
            <AdminLayout>
              <AdminTeamPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/audit"
        element={
          <AdminGuard adminOnly>
            <AdminLayout>
              <AdminAuditPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
      <Route
        path="/admin/*"
        element={
          <AdminGuard>
            <AdminLayout>
              <AdminOverviewPage />
            </AdminLayout>
          </AdminGuard>
        }
      />
    </Routes>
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

  return (
    <>
      <DocumentMetaSync />
      <Layout>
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
          <Route path="/safety" element={<SafetyPage />} />
          <Route path="/safety/request" element={<SafetyRequestPage />} />
          <Route path="/volunteer" element={<VolunteerPage />} />
          <Route path="/volunteer/register" element={<VolunteerRegisterPage />} />
          <Route path="/volunteer/track" element={<VolunteerTrackPage />} />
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
          <Route
            path="/privacy"
            element={
              <ComingSoonPage
                eyebrowKey="pages.privacy.eyebrow"
                titleKey="pages.privacy.title"
                descriptionKey="pages.privacy.description"
              />
            }
          />
          <Route
            path="/terms"
            element={
              <ComingSoonPage
                eyebrowKey="pages.terms.eyebrow"
                titleKey="pages.terms.title"
                descriptionKey="pages.terms.description"
              />
            }
          />
          <Route
            path="*"
            element={
              <ComingSoonPage
                titleKey="errors.notFoundTitle"
                descriptionKey="errors.notFoundDescription"
                showComingSoonNotice={false}
              />
            }
          />
        </Routes>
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
