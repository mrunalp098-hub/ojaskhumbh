import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Crosshair,
  Hospital,
  Loader2,
  Phone,
  SearchCheck,
  Share2,
  Shield,
  UserSearch,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EmergencyContact } from '../types/database';
import { getPublishedEmergencyContacts } from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import { formatTelHref, getLocalizedText } from '../utils/localize';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import { VerificationBadge } from '../components/VerificationBadge';

interface DeviceCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export function SafetyPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [coords, setCoords] = useState<DeviceCoordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const items = await getPublishedEmergencyContacts();
      setContacts(items);
    } catch {
      setError(true);
      setContacts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleGetLocation = () => {
    setLocationError(null);
    setCopied(false);
    if (!navigator.geolocation) {
      setLocationError(t('safetyPage.locationUnsupported'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
        setLocating(false);
      },
      () => {
        setLocationError(t('safetyPage.locationDenied'));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const formattedCoords = coords
    ? `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`
    : '';

  const handleCopyCoords = async () => {
    if (!formattedCoords) return;
    try {
      await navigator.clipboard.writeText(formattedCoords);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard permissions
      setCopied(false);
    }
  };

  const handleShareCoords = async () => {
    if (!formattedCoords) return;
    const text = t('safetyPage.shareText', { coords: formattedCoords });
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // User cancelled or share failed; fall back to copy
      }
    }
    await handleCopyCoords();
  };

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container size="narrow">
        {/* Persistent high-contrast disclaimer banner */}
        <div
          role="alert"
          className="mb-8 flex items-start gap-3 rounded-2xl border-2 border-brand-deep bg-brand-deep px-5 py-4 text-white"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <p className="font-sans text-sm sm:text-base font-medium leading-relaxed">
            {t('safetyPage.persistentBanner')}
          </p>
        </div>

        <SectionHeading
          as="h1"
          eyebrow={t('safetyPage.eyebrow')}
          title={t('safetyPage.title')}
          subtitle={t('safetyPage.subtitle')}
        />

        {/* Official Emergency Contacts from DB */}
        <section className="mt-10 rounded-2xl border border-hairline bg-white p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-medium text-brand-deep">
            {t('safetyPage.contactsTitle')}
          </h2>

          {loading ? (
            <div className="mt-5 space-y-3">
              <div className="h-14 animate-pulse rounded-xl bg-ivory" />
              <div className="h-14 animate-pulse rounded-xl bg-ivory" />
            </div>
          ) : error ? (
            <div className="mt-5 rounded-xl border border-hairline bg-ivory p-5 text-center">
              <p className="font-sans text-sm text-ink-muted">{t('safetyPage.contactsError')}</p>
              <Button type="button" variant="secondary" size="sm" onClick={load} className="mt-3">
                {t('common.retry')}
              </Button>
            </div>
          ) : contacts.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-hairline bg-ivory/75 p-6 text-center">
              <Phone aria-hidden="true" className="mx-auto h-6 w-6 text-ink-subtle" />
              <p className="mt-3 font-serif text-lg font-medium text-brand-deep">
                {t('safetyPage.contactsPlaceholder')}
              </p>
              <p className="mt-1 font-sans text-xs text-ink-muted">
                {t('safetyPage.contactsEmptyNote')}
              </p>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-hairline">
              {contacts.map((contact) => {
                const telHref = formatTelHref(contact.phone);
                return (
                  <li
                    key={contact.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-sans text-sm font-semibold text-brand-deep">
                        {getLocalizedText(contact.label, language, contact.id)}
                      </p>
                      <div className="mt-1">
                        <VerificationBadge
                          isVerified={contact.isVerified}
                          sourceUrl={contact.sourceUrl}
                        />
                      </div>
                    </div>
                    {telHref ? (
                      <a
                        href={telHref}
                        className="inline-flex items-center gap-2 rounded-full bg-brand-deep px-4 py-2 font-sans text-sm font-semibold text-white hover:bg-brand"
                      >
                        <Phone aria-hidden="true" className="h-4 w-4" />
                        <span>{contact.phone}</span>
                      </a>
                    ) : (
                      <span className="font-sans text-sm font-semibold text-brand-deep">
                        {contact.phone}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Share My Location Tool */}
        <section className="mt-8 rounded-2xl border border-hairline bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-serif text-2xl font-medium text-brand-deep">
                {t('safetyPage.shareLocationTitle')}
              </h2>
              <p className="mt-2 max-w-xl font-sans text-sm leading-relaxed text-ink-muted">
                {t('safetyPage.shareLocationBody')}
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleGetLocation}
              disabled={locating}
              className="shrink-0"
            >
              {locating ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Crosshair aria-hidden="true" className="h-4 w-4" />
              )}
              <span>{locating ? t('safetyPage.locating') : t('safetyPage.shareLocationButton')}</span>
            </Button>
          </div>

          {locationError && (
            <p role="alert" className="mt-4 font-sans text-sm text-red-700">
              {locationError}
            </p>
          )}

          {coords && (
            <div className="mt-5 rounded-xl border border-gold/40 bg-ivory p-4">
              <p className="font-sans text-xs font-semibold tracking-wider text-saffron uppercase">
                {t('safetyPage.coordinatesLabel')}
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-brand-deep">
                {formattedCoords}
              </p>
              <p className="mt-1 font-sans text-xs text-ink-subtle">
                {t('safetyPage.accuracyNote', { meters: coords.accuracy })}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyCoords}
                  className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-4 py-1.5 font-sans text-xs font-semibold text-brand-deep hover:border-gold"
                >
                  {copied ? (
                    <Check aria-hidden="true" className="h-3.5 w-3.5 text-green-700" />
                  ) : (
                    <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? t('common.copied') : t('common.copy')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareCoords}
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-deep px-4 py-1.5 font-sans text-xs font-semibold text-white hover:bg-brand"
                >
                  <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{t('common.share')}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* High-contrast service cards */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-hairline bg-white p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-800">
              <Shield aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-serif text-xl font-medium text-brand-deep">
              {t('safetyPage.cards.police.title')}
            </h3>
            <p className="mt-2 font-sans text-sm text-ink-muted">
              {t('safetyPage.cards.police.body')}
            </p>
          </div>

          <div className="flex flex-col rounded-2xl border border-hairline bg-white p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-700">
              <Hospital aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-serif text-xl font-medium text-brand-deep">
              {t('safetyPage.cards.medical.title')}
            </h3>
            <p className="mt-2 flex-1 font-sans text-sm text-ink-muted">
              {t('safetyPage.cards.medical.body')}
            </p>
            <Button to="/map?category=hospital" variant="secondary" size="sm" className="mt-4 w-fit">
              {t('safetyPage.cards.medical.action')}
            </Button>
          </div>

          <div className="flex flex-col rounded-2xl border border-hairline bg-white p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-50 text-saffron">
              <SearchCheck aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-serif text-xl font-medium text-brand-deep">
              {t('safetyPage.cards.lostFound.title')}
            </h3>
            <p className="mt-2 flex-1 font-sans text-sm text-ink-muted">
              {t('safetyPage.cards.lostFound.body')}
            </p>
            <Button to="/safety/request" variant="secondary" size="sm" className="mt-4 w-fit">
              {t('safetyPage.cards.lostFound.action')}
            </Button>
          </div>

          <div className="flex flex-col rounded-2xl border border-hairline bg-white p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-50 text-brand-deep">
              <UserSearch aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="mt-4 font-serif text-xl font-medium text-brand-deep">
              {t('safetyPage.cards.missingPerson.title')}
            </h3>
            <p className="mt-2 flex-1 font-sans text-sm text-ink-muted">
              {t('safetyPage.cards.missingPerson.body')}
            </p>
            <Button to="/safety/request" variant="secondary" size="sm" className="mt-4 w-fit">
              {t('safetyPage.cards.missingPerson.action')}
            </Button>
          </div>
        </div>
      </Container>
    </div>
  );
}
