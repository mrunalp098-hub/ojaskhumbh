import { useCallback, useEffect, useMemo, useState } from 'react';
import { BedDouble, ExternalLink, MapPin, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FacilityCategory, type AccommodationType, type Facility } from '../types/database';
import { getPublishedFacilities } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import { formatTelHref, getLocalizedText, isSafeExternalUrl } from '../utils/localize';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import { VerificationBadge } from '../components/VerificationBadge';

export function StayPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [stays, setStays] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [typeFilter, setTypeFilter] = useState<'all' | AccommodationType>('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [priceFilter, setPriceFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const items = await getPublishedFacilities(FacilityCategory.ACCOMMODATION);
      setStays(items);
    } catch {
      setError(true);
      setStays([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const areas = useMemo(() => {
    const set = new Set<string>();
    for (const item of stays) {
      if (item.area && item.area.trim()) set.add(item.area.trim());
    }
    return Array.from(set).sort();
  }, [stays]);

  const priceRanges = useMemo(() => {
    const set = new Set<string>();
    for (const item of stays) {
      if (item.priceRange && item.priceRange.trim()) set.add(item.priceRange.trim());
    }
    return Array.from(set).sort();
  }, [stays]);

  const filtered = useMemo(
    () =>
      stays.filter((item) => {
        if (typeFilter !== 'all' && item.accommodationType !== typeFilter) return false;
        if (areaFilter !== 'all' && item.area?.trim() !== areaFilter) return false;
        if (priceFilter !== 'all' && item.priceRange?.trim() !== priceFilter) return false;
        return true;
      }),
    [stays, typeFilter, areaFilter, priceFilter],
  );

  const typeLabel = (type?: AccommodationType | null) => {
    if (type === 'hotel') return t('stayPage.typeHotel');
    if (type === 'dharamshala') return t('stayPage.typeDharamshala');
    if (type === 'guest_house') return t('stayPage.typeGuestHouse');
    return t('categories.accommodation');
  };

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container>
        <SectionHeading
          as="h1"
          eyebrow={t('stayPage.eyebrow')}
          title={t('stayPage.title')}
          subtitle={t('stayPage.subtitle')}
        />

        {/* Filters */}
        <div className="mt-10 grid grid-cols-1 gap-4 rounded-2xl border border-hairline bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="stay-type" className="block font-sans text-xs font-semibold tracking-wider text-brand-deep uppercase">
              {t('stayPage.typeLabel')}
            </label>
            <select
              id="stay-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | AccommodationType)}
              className="mt-2 w-full rounded-xl border border-hairline bg-ivory px-3.5 py-2.5 font-sans text-sm text-brand-deep focus:border-saffron focus:outline-none"
            >
              <option value="all">{t('stayPage.typeAll')}</option>
              <option value="hotel">{t('stayPage.typeHotel')}</option>
              <option value="dharamshala">{t('stayPage.typeDharamshala')}</option>
              <option value="guest_house">{t('stayPage.typeGuestHouse')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="stay-area" className="block font-sans text-xs font-semibold tracking-wider text-brand-deep uppercase">
              {t('stayPage.areaLabel')}
            </label>
            <select
              id="stay-area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="mt-2 w-full rounded-xl border border-hairline bg-ivory px-3.5 py-2.5 font-sans text-sm text-brand-deep focus:border-saffron focus:outline-none"
            >
              <option value="all">{t('stayPage.areaAll')}</option>
              {areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          {priceRanges.length > 0 && (
            <div>
              <label htmlFor="stay-price" className="block font-sans text-xs font-semibold tracking-wider text-brand-deep uppercase">
                {t('stayPage.priceLabel')}
              </label>
              <select
                id="stay-price"
                value={priceFilter}
                onChange={(e) => setPriceFilter(e.target.value)}
                className="mt-2 w-full rounded-xl border border-hairline bg-ivory px-3.5 py-2.5 font-sans text-sm text-brand-deep focus:border-saffron focus:outline-none"
              >
                <option value="all">{t('stayPage.priceAll')}</option>
                {priceRanges.map((range) => (
                  <option key={range} value={range}>
                    {range}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Listings */}
        <div className="mt-10">
          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="h-52 animate-pulse rounded-2xl border border-hairline bg-white" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-hairline bg-white px-6 py-14 text-center">
              <p className="font-sans text-sm text-ink-muted">{t('stayPage.errorBody')}</p>
              <Button type="button" variant="secondary" size="sm" onClick={load} className="mt-5">
                {t('common.retry')}
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-hairline bg-white/80 px-6 py-16 text-center">
              <BedDouble aria-hidden="true" className="h-8 w-8 text-ink-subtle" />
              <h2 className="mt-4 font-serif text-2xl font-medium text-brand-deep">
                {t('stayPage.emptyTitle')}
              </h2>
              <p className="mt-2 max-w-md font-sans text-sm text-ink-muted">
                {t('stayPage.emptyBody')}
              </p>
              {(typeFilter !== 'all' || areaFilter !== 'all' || priceFilter !== 'all') && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setTypeFilter('all');
                    setAreaFilter('all');
                    setPriceFilter('all');
                  }}
                  className="mt-5"
                >
                  {t('common.clearFilters')}
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => {
                const name = getLocalizedText(item.name, language, item.id);
                const description = getLocalizedText(item.description, language, '');
                const verifiedPhone = item.isVerified && item.phone ? formatTelHref(item.phone) : null;
                const verifiedBooking =
                  item.isVerified && isSafeExternalUrl(item.bookingUrl) ? item.bookingUrl : null;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col rounded-2xl border border-hairline bg-white p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-sans text-xs font-medium tracking-[0.12em] text-saffron uppercase">
                        {typeLabel(item.accommodationType)}
                      </span>
                      <VerificationBadge isVerified={item.isVerified} sourceUrl={item.sourceUrl} />
                    </div>

                    <h2 className="mt-3 font-serif text-2xl font-medium text-brand-deep">{name}</h2>

                    {item.area && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 font-sans text-xs text-ink-subtle">
                        <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>{item.area}</span>
                      </p>
                    )}

                    {description && (
                      <p className="mt-3 flex-1 font-sans text-sm leading-relaxed text-ink-muted">
                        {description}
                      </p>
                    )}

                    {item.priceRange && (
                      <p className="mt-3 font-sans text-xs font-semibold text-brand-deep">
                        {t('stayPage.priceLabel')}: {item.priceRange}
                      </p>
                    )}

                    <div className="mt-5 border-t border-hairline pt-4">
                      {verifiedPhone || verifiedBooking ? (
                        <div className="flex flex-wrap items-center gap-2.5">
                          {verifiedPhone && (
                            <a
                              href={verifiedPhone}
                              className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-ivory px-3 py-1.5 font-sans text-xs font-medium text-brand-deep hover:border-gold"
                            >
                              <Phone aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>{item.phone}</span>
                            </a>
                          )}
                          {verifiedBooking && (
                            <a
                              href={verifiedBooking}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full bg-brand-deep px-3.5 py-1.5 font-sans text-xs font-medium text-white hover:bg-brand"
                            >
                              <span>{t('stayPage.bookingLink')}</span>
                              <ExternalLink aria-hidden="true" className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <p className="font-sans text-xs text-ink-subtle">
                          {t('stayPage.contactComingSoon')}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}
