import { useCallback, useEffect, useState } from 'react';
import { Bus, Car, Compass, Plane, Repeat, Train, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FacilityCategory, type Facility } from '../types/database';
import { getPublishedFacilities } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import { getLocalizedText } from '../utils/localize';
import { Button } from '../components/Button';
import { CategoryIcon } from '../components/CategoryIcon';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import { VerificationBadge } from '../components/VerificationBadge';

interface TransportSectionConfig {
  id: 'airport' | 'railway' | 'bus' | 'shuttles' | 'parking' | 'local';
  icon: LucideIcon;
}

const TRANSPORT_SECTIONS: readonly TransportSectionConfig[] = [
  { id: 'airport', icon: Plane },
  { id: 'railway', icon: Train },
  { id: 'bus', icon: Bus },
  { id: 'shuttles', icon: Repeat },
  { id: 'parking', icon: Car },
  { id: 'local', icon: Compass },
];

export function TransportPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [hubs, setHubs] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [transportHubs, parking] = await Promise.all([
        getPublishedFacilities(FacilityCategory.TRANSPORT_HUB),
        getPublishedFacilities(FacilityCategory.PARKING),
      ]);
      setHubs([...transportHubs, ...parking]);
    } catch {
      setError(true);
      setHubs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            as="h1"
            eyebrow={t('transportPage.eyebrow')}
            title={t('transportPage.title')}
            subtitle={t('transportPage.subtitle')}
          />
          <Button to="/map" variant="secondary" size="md">
            {t('discoverPage.openMap')}
          </Button>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TRANSPORT_SECTIONS.map(({ id, icon: Icon }) => (
            <section
              key={id}
              id={id}
              className="flex flex-col rounded-2xl border border-hairline bg-white p-6 scroll-mt-28"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ivory text-brand-deep">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <span className="rounded-full border border-hairline bg-ivory px-2.5 py-0.5 font-sans text-xs font-medium text-ink-muted">
                  {t('badges.comingSoon')}
                </span>
              </div>
              <h2 className="mt-4 font-serif text-xl font-medium text-brand-deep">
                {t(`transportPage.sections.${id}.title`)}
              </h2>
              <p className="mt-2 font-sans text-sm leading-relaxed text-ink-muted">
                {t(`transportPage.sections.${id}.body`)}
              </p>
            </section>
          ))}
        </div>

        <section className="mt-14 border-t border-hairline pt-10">
          <h2 className="font-serif text-2xl font-medium text-brand-deep">
            {t('transportPage.listedHubsTitle')}
          </h2>

          {loading ? (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="h-24 animate-pulse rounded-2xl border border-hairline bg-white" />
              <div className="h-24 animate-pulse rounded-2xl border border-hairline bg-white" />
            </div>
          ) : error ? (
            <div className="mt-6 rounded-2xl border border-hairline bg-white p-6 text-center">
              <p className="font-sans text-sm text-ink-muted">{t('transportPage.errorBody')}</p>
              <Button type="button" variant="secondary" size="sm" onClick={load} className="mt-4">
                {t('common.retry')}
              </Button>
            </div>
          ) : hubs.length === 0 ? (
            <p className="mt-4 font-sans text-sm text-ink-subtle">
              {t('transportPage.listedHubsEmpty')}
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              {hubs.map((hub) => (
                <article key={hub.id} className="rounded-2xl border border-hairline bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CategoryIcon category={hub.category} className="h-4 w-4 text-saffron" />
                      <h3 className="font-serif text-lg font-medium text-brand-deep">
                        {getLocalizedText(hub.name, language, hub.id)}
                      </h3>
                    </div>
                    <VerificationBadge isVerified={hub.isVerified} sourceUrl={hub.sourceUrl} />
                  </div>
                  <p className="mt-2 font-sans text-sm text-ink-muted">
                    {getLocalizedText(hub.description, language, '')}
                  </p>
                  {hub.address && (
                    <p className="mt-1.5 font-sans text-xs text-ink-subtle">{hub.address}</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </Container>
    </div>
  );
}
