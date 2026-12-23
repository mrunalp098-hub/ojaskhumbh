import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BadgeCheck, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { fetchPublicVolunteerId } from '../lib/platformRepository';
import type { VolunteerIdPublic } from '../types/platform';

/**
 * Public QR Verification Page (/verify/:id).
 * Displays STRICTLY: name, organization, status, and validity. Zero phone/email/address.
 */
export function VerifyVolunteerPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const [record, setRecord] = useState<VolunteerIdPublic | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const apiRes = await fetch(`/api/platform/verify/${encodeURIComponent(id)}`);
        if (apiRes.ok) {
          const json = (await apiRes.json()) as VolunteerIdPublic;
          if (active) {
            setRecord(json);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fallback to direct Firestore public read
      }
      try {
        const fbRecord = await fetchPublicVolunteerId(id);
        if (active) setRecord(fbRecord);
      } catch {
        if (active) setRecord(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <section className="bg-ivory py-32">
      <Container size="narrow">
        <div className="mx-auto max-w-md rounded-lg border border-hairline bg-white p-8">
          {loading ? (
            <p className="text-center text-sm text-ink-muted">{t('common.loading')}</p>
          ) : record ? (
            <>
              <div className="flex items-center gap-3 border-b border-hairline pb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-success bg-success text-white">
                  <BadgeCheck className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-success">
                    {record.status === 'active' ? t('verifyPage.verified') : record.status}
                  </p>
                  <h1 className="font-serif text-2xl font-semibold text-ink">
                    {record.fullName}
                  </h1>
                </div>
              </div>

              <dl className="mt-5 space-y-4 text-sm">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    {t('volunteerId.idNumber')}
                  </dt>
                  <dd className="mt-1 font-mono font-semibold text-brand">
                    {record.volunteerCode}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    {t('volunteerId.organization')}
                  </dt>
                  <dd className="mt-1 font-medium text-ink">{record.organizationName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    {t('volunteerId.validUntil')}
                  </dt>
                  <dd className="mt-1 font-medium text-ink">{record.validUntil}</dd>
                </div>
              </dl>

              <p className="mt-6 rounded-lg border border-hairline bg-ivory p-3 text-xs text-ink-muted">
                {t('verifyPage.privacyNote')}
              </p>
            </>
          ) : (
            <div className="text-center">
              <ShieldAlert className="mx-auto h-10 w-10 text-danger" aria-hidden="true" />
              <h1 className="mt-3 font-serif text-2xl font-semibold text-ink">
                {t('verifyPage.notFoundTitle')}
              </h1>
              <p className="mt-2 text-sm text-ink-muted">{t('verifyPage.notFoundBody')}</p>
            </div>
          )}

          <div className="mt-6 text-center">
            <Button to="/" variant="secondary" size="sm">
              {t('nav.home')}
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}
