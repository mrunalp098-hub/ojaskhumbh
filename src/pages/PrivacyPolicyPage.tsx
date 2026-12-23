import { useTranslation } from 'react-i18next';
import { Container } from '../components/Container';
import { DataDeletionForm } from '../components/DataDeletionForm';
import { SectionHeading } from '../components/SectionHeading';

import { PLATFORM_CONFIG } from '../data/siteConfig';

const PRIVACY_SECTIONS = [
  'collected',
  'purpose',
  'access',
  'retention',
  'processors',
  'rights',
] as const;

export function PrivacyPolicyPage() {
  const { t } = useTranslation();

  return (
    <section className="bg-ivory py-24 sm:py-32">
      <Container size="narrow" className="space-y-12">
        <SectionHeading
          as="h1"
          eyebrow={t('legal.privacy.eyebrow')}
          title={t('legal.privacy.title')}
          subtitle={t('legal.privacy.updated')}
        />

        <div className="grid grid-cols-1 gap-4 rounded-lg border border-hairline bg-white p-5 text-xs text-ink sm:grid-cols-3">
          <div>
            <p className="font-semibold uppercase tracking-wider text-ink-muted">Policy Version</p>
            <p className="mt-1 font-mono text-sm font-semibold text-brand-deep">{PLATFORM_CONFIG.policyVersion}</p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-ink-muted">Data Retention</p>
            <p className="mt-1 font-semibold text-ink">{PLATFORM_CONFIG.dataRetentionDays} days (default)</p>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wider text-ink-muted">Target Region</p>
            <p className="mt-1 font-mono text-sm font-semibold text-brand-deep">{PLATFORM_CONFIG.deploymentRegion} (Mumbai)</p>
          </div>
          <p className="sm:col-span-3 border-t border-hairline pt-3 text-ink-muted">
            Sub-processors / integrations: Firebase (Auth, Firestore, Storage, Functions), Google Maps / Mapbox (mapping), and server-side Gemini API (OJAS AI). Sensitive emergency contact and accessibility needs are restricted strictly to authorized administrators and safety workflows.
          </p>
        </div>

        <div className="rounded-lg border border-warning bg-white px-5 py-4 text-sm leading-relaxed text-ink">
          <p className="font-medium text-warning">{t('legal.placeholderNoticeTitle')}</p>
          <p className="mt-1 text-ink-muted">{t('legal.controllerPlaceholder')}</p>
        </div>

        <p className="text-base leading-[1.8] text-ink-muted">{t('legal.privacy.intro')}</p>

        <div className="space-y-10">
          {PRIVACY_SECTIONS.map((section) => (
            <article key={section} className="border-t border-hairline pt-7">
              <h2 className="font-serif text-2xl font-medium text-brand-deep">
                {t(`legal.privacy.sections.${section}.title`)}
              </h2>
              <p className="mt-3 text-sm leading-[1.85] text-ink-muted sm:text-[15px]">
                {t(`legal.privacy.sections.${section}.body`)}
              </p>
            </article>
          ))}
        </div>

        <div id="deletion-request" className="border-t border-hairline pt-10">
          <DataDeletionForm />
        </div>
      </Container>
    </section>
  );
}
