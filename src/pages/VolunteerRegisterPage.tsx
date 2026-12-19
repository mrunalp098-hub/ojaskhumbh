import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, GraduationCap, HeartHandshake, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import { CollegeIndividualForm } from '../components/volunteer/CollegeIndividualForm';
import { CollegeGroupForm } from '../components/volunteer/CollegeGroupForm';
import { CorporateVolunteerForm } from '../components/volunteer/CorporateVolunteerForm';
import { IndividualVolunteerForm } from '../components/volunteer/IndividualVolunteerForm';

type VolunteerPath = 'college' | 'corporate' | 'individual';
type CollegeMode = 'individual' | 'group';

const PATH_ITEMS: ReadonlyArray<{
  id: VolunteerPath;
  icon: typeof GraduationCap;
}> = [
  { id: 'college', icon: GraduationCap },
  { id: 'corporate', icon: Building2 },
  { id: 'individual', icon: HeartHandshake },
];

export function VolunteerRegisterPage() {
  const { t } = useTranslation();
  const [selectedPath, setSelectedPath] = useState<VolunteerPath | null>(null);
  const [collegeMode, setCollegeMode] = useState<CollegeMode>('individual');

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container size="narrow">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <SectionHeading
            as="h1"
            eyebrow={t('volunteerRegister.eyebrow')}
            title={t('volunteerRegister.title')}
            subtitle={t('volunteerRegister.subtitle')}
          />
          <Button to="/volunteer/track" variant="ghost" size="sm" className="mt-2">
            <span>{t('volunteerPage.trackCta')}</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Button>
        </div>

        <p className="mt-5 rounded-xl border border-gold/30 bg-white px-4 py-3 font-sans text-xs sm:text-sm leading-relaxed text-ink-muted">
          {t('volunteerRegister.noteNoBenefits')}
        </p>

        <div
          role="radiogroup"
          aria-label={t('volunteerRegister.title')}
          className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          {PATH_ITEMS.map(({ id, icon: Icon }) => {
            const active = selectedPath === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedPath(id)}
                className={`flex flex-col items-start rounded-2xl border p-6 text-left transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
                  active
                    ? 'border-brand bg-brand text-white shadow-md'
                    : 'border-hairline bg-white text-brand-deep hover:border-gold hover:shadow-xs'
                }`}
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                    active ? 'bg-white/15 text-gold-light' : 'bg-brand/7 text-brand'
                  }`}
                >
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h3
                  className={`mt-4 font-serif text-xl font-medium ${
                    active ? 'text-white' : 'text-brand-deep'
                  }`}
                >
                  {t(`volunteerRegister.paths.${id}.title`)}
                </h3>
                <p
                  className={`mt-2 font-sans text-xs sm:text-sm leading-relaxed ${
                    active ? 'text-white/85' : 'text-ink-muted'
                  }`}
                >
                  {t(`volunteerRegister.paths.${id}.description`)}
                </p>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {selectedPath && (
            <motion.section
              key={selectedPath}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="mt-10 rounded-2xl border border-hairline bg-white p-6 sm:p-9 shadow-xs"
            >
              {selectedPath === 'college' && (
                <div>
                  <div className="mb-7">
                    <p className="mb-3 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-ink-subtle">
                      {t('volunteerRegister.collegeMode.label')}
                    </p>
                    <div
                      role="tablist"
                      aria-label={t('volunteerRegister.collegeMode.label')}
                      className="inline-flex flex-wrap gap-2 rounded-xl border border-hairline bg-ivory p-1.5"
                    >
                      {(['individual', 'group'] as const).map((mode) => {
                        const active = collegeMode === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setCollegeMode(mode)}
                            className={`rounded-lg px-4 py-2 font-sans text-sm font-medium transition-all cursor-pointer ${
                              active
                                ? 'bg-brand text-white shadow-xs'
                                : 'text-ink-muted hover:text-brand-deep'
                            }`}
                          >
                            {t(`volunteerRegister.collegeMode.${mode}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {collegeMode === 'individual' ? (
                    <CollegeIndividualForm />
                  ) : (
                    <CollegeGroupForm />
                  )}
                </div>
              )}

              {selectedPath === 'corporate' && <CorporateVolunteerForm />}

              {selectedPath === 'individual' && <IndividualVolunteerForm />}
            </motion.section>
          )}
        </AnimatePresence>
      </Container>
    </div>
  );
}
