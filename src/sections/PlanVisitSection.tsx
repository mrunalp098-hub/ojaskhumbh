import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PLAN_STAGES } from '../data/siteConfig';
import { useLanguage } from '../i18n';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';

export function PlanVisitSection() {
  const { t } = useTranslation();
  const { formatTwoDigitIndex } = useLanguage();

  return (
    <section
      id="plan-your-visit"
      aria-labelledby="plan-heading"
      className="bg-ivory py-20 sm:py-28 lg:py-32 border-t border-hairline/70"
    >
      <Container>
        <Reveal>
          <SectionHeading
            id="plan-heading"
            eyebrow={t('plan.eyebrow')}
            title={t('plan.title')}
            subtitle={t('plan.subtitle')}
            align="center"
            className="mb-16 sm:mb-20"
          />
        </Reveal>

        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {PLAN_STAGES.map((stage, idx) => (
            <Reveal key={stage.id} delay={0.07 * idx} className="min-w-0">
              <Link
                to={stage.to}
                className="group flex h-full min-w-0 flex-col border-t-2 border-hairline pt-7 transition-colors duration-300 hover:border-saffron focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron"
              >
                <span className="font-serif text-3xl sm:text-[2.25rem] font-normal text-gold transition-colors duration-300 group-hover:text-saffron tabular-nums">
                  {formatTwoDigitIndex(idx + 1)}
                </span>
                <h3 className="mt-5 font-serif text-xl sm:text-[1.35rem] font-medium leading-[1.25] text-brand-deep break-words">
                  {t(stage.titleKey)}
                </h3>
                <p className="mt-3 font-sans text-sm sm:text-[15px] leading-[1.68] text-ink-muted break-words">
                  {t(stage.descriptionKey)}
                </p>
              </Link>
            </Reveal>
          ))}
        </div>

        <Reveal delay={0.18} className="mt-14 sm:mt-16 flex justify-center">
          <Button to="/plan-your-visit" variant="primary" size="lg">
            <span>{t('plan.cta')}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Button>
        </Reveal>
      </Container>
    </section>
  );
}
