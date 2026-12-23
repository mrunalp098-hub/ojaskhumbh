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

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">
          {PLAN_STAGES.map((stage, idx) => (
            <Reveal key={stage.id} delay={0.08 * idx} className="min-w-0">
              <Link
                to={stage.to}
                className="group flex h-full min-w-0 flex-col rounded-lg border border-hairline border-t-[3px] border-t-brand bg-white p-6 transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-saffron hover:border-t-saffron focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif text-3xl sm:text-[2.25rem] font-normal text-saffron tabular-nums transition-transform duration-300 group-hover:translate-x-0.5">
                    {formatTwoDigitIndex(idx + 1)}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-ink-muted transition-all duration-300 group-hover:translate-x-1 group-hover:text-saffron-hover"
                    aria-hidden="true"
                  />
                </div>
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
