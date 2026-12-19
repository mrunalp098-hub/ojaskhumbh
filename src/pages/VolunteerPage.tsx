import {
  ArrowRight,
  Building2,
  Compass,
  Globe,
  HeartHandshake,
  Info,
  Languages,
  Leaf,
  Laptop,
  MapPin,
  Sparkles,
  Stethoscope,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';
import { VOLUNTEER_OPPORTUNITY_IDS, type VolunteerOpportunityId } from '../lib/formOptions';

const OPPORTUNITY_ICONS: Record<VolunteerOpportunityId, LucideIcon> = {
  internationalVisitorAssistance: Globe,
  touristGuidanceHospitality: Compass,
  crowdAssistancePublicGuidance: Users,
  informationDeskManagement: Info,
  languageTranslation: Languages,
  medicalSupportCoordination: Stethoscope,
  digitalTechnicalSupport: Laptop,
  environmentalAwarenessCleanliness: Leaf,
  culturalEventAssistance: Sparkles,
  communitySupport: HeartHandshake,
};

export function VolunteerPage() {
  const { t } = useTranslation();

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container>
        <Reveal>
          <div className="max-w-3xl">
            <div className="mb-5 flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-8 shrink-0 bg-gold" />
              <span className="font-sans text-xs font-medium tracking-[0.16em] text-saffron uppercase">
                {t('volunteerPage.eyebrow')}
              </span>
            </div>

            <h1 className="font-serif text-[clamp(2.2rem,4.2vw,3.6rem)] font-medium leading-[1.1] tracking-[-0.015em] text-brand-deep">
              {t('volunteerPage.title')}
            </h1>

            <p className="mt-6 max-w-2xl font-sans text-base sm:text-lg leading-[1.75] text-ink-muted">
              {t('volunteerPage.subtitle')}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Button to="/volunteer/register" variant="primary" size="lg">
                <span>{t('volunteerPage.registerCta')}</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Button>
              <Button to="/volunteer/track" variant="secondary" size="lg">
                <span>{t('volunteerPage.trackCta')}</span>
              </Button>
            </div>
          </div>
        </Reveal>

        <section className="mt-20 border-t border-hairline pt-14 sm:mt-24 sm:pt-16">
          <SectionHeading
            eyebrow={t('volunteerPage.opportunitiesEyebrow')}
            title={t('volunteerPage.opportunitiesTitle')}
            subtitle={t('volunteerPage.opportunitiesSubtitle')}
          />

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {VOLUNTEER_OPPORTUNITY_IDS.map((id, idx) => {
              const Icon = OPPORTUNITY_ICONS[id];
              return (
                <Reveal key={id} delay={0.04 * (idx % 6)}>
                  <article className="flex h-full flex-col rounded-2xl border border-hairline bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-gold/60 hover:shadow-sm">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/7 text-brand">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 font-serif text-xl font-medium text-brand-deep">
                      {t(`volunteerPage.opportunities.${id}.title`)}
                    </h3>
                    <p className="mt-2.5 font-sans text-sm leading-relaxed text-ink-muted">
                      {t(`volunteerPage.opportunities.${id}.description`)}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </section>

        <section className="mt-16 rounded-2xl border border-hairline bg-white p-7 sm:p-10">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div id="college" className="scroll-mt-28">
              <div className="flex items-center gap-2.5 text-brand">
                <MapPin aria-hidden="true" className="h-4 w-4 text-saffron" />
                <h3 className="font-serif text-lg font-medium text-brand-deep">
                  {t('volunteerRegister.paths.college.title')}
                </h3>
              </div>
              <p className="mt-2 font-sans text-sm leading-relaxed text-ink-muted">
                {t('volunteerRegister.paths.college.description')}
              </p>
            </div>

            <div id="corporate" className="scroll-mt-28">
              <div className="flex items-center gap-2.5 text-brand">
                <Building2 aria-hidden="true" className="h-4 w-4 text-saffron" />
                <h3 className="font-serif text-lg font-medium text-brand-deep">
                  {t('volunteerRegister.paths.corporate.title')}
                </h3>
              </div>
              <p className="mt-2 font-sans text-sm leading-relaxed text-ink-muted">
                {t('volunteerRegister.paths.corporate.description')}
              </p>
            </div>

            <div id="individual" className="scroll-mt-28">
              <div className="flex items-center gap-2.5 text-brand">
                <HeartHandshake aria-hidden="true" className="h-4 w-4 text-saffron" />
                <h3 className="font-serif text-lg font-medium text-brand-deep">
                  {t('volunteerRegister.paths.individual.title')}
                </h3>
              </div>
              <p className="mt-2 font-sans text-sm leading-relaxed text-ink-muted">
                {t('volunteerRegister.paths.individual.description')}
              </p>
            </div>
          </div>

          <p className="mt-8 border-t border-hairline pt-6 font-sans text-xs leading-relaxed text-ink-subtle">
            {t('volunteerRegister.noteNoBenefits')}
          </p>
        </section>
      </Container>
    </div>
  );
}
