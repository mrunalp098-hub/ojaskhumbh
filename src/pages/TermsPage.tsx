import { useTranslation } from 'react-i18next';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';

const TERMS_SECTIONS = [
  'acceptance',
  'information',
  'submissions',
  'emergency',
  'liability',
  'contact',
] as const;

export function TermsPage() {
  const { t } = useTranslation();

  return (
    <section className="bg-ivory py-24 sm:py-32">
      <Container size="narrow" className="space-y-12">
        <SectionHeading
          as="h1"
          eyebrow={t('legal.terms.eyebrow')}
          title={t('legal.terms.title')}
          subtitle={t('legal.terms.updated')}
        />

        <div className="rounded-lg border border-warning bg-white px-5 py-4 text-sm leading-relaxed text-ink">
          <p className="font-medium text-warning">{t('legal.placeholderNoticeTitle')}</p>
          <p className="mt-1 text-ink-muted">{t('legal.controllerPlaceholder')}</p>
        </div>

        <p className="text-base leading-[1.8] text-ink-muted">{t('legal.terms.intro')}</p>

        <div className="space-y-10">
          {TERMS_SECTIONS.map((section) => (
            <article key={section} className="border-t border-hairline pt-7">
              <h2 className="font-serif text-2xl font-medium text-brand-deep">
                {t(`legal.terms.sections.${section}.title`)}
              </h2>
              <p className="mt-3 text-sm leading-[1.85] text-ink-muted sm:text-[15px]">
                {t(`legal.terms.sections.${section}.body`)}
              </p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
