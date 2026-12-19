import { useState } from 'react';
import { ArrowRight, Landmark } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EXPERIENCE_ITEMS, type ExperienceItem } from '../data/siteConfig';
import { useLanguage } from '../i18n';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';

function ExperienceRow({
  item,
  index,
  reverse,
}: {
  item: ExperienceItem;
  index: number;
  reverse: boolean;
}) {
  const { t } = useTranslation();
  const { formatTwoDigitIndex } = useLanguage();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <Reveal>
      <article className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16">
        <div
          className={`lg:col-span-7 ${reverse ? 'lg:order-2' : 'lg:order-1'}`}
        >
          <div className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-ivory-warm border border-hairline/80 shadow-[0_24px_60px_-32px_rgba(41,19,77,0.28)]">
            {!imageFailed ? (
              <img
                src={item.image}
                alt={t(item.imageAltKey)}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className={`h-full w-full object-cover ${item.imagePosition} transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]`}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-brand-deep via-brand to-saffron/70 p-8 text-white/90">
                <Landmark className="h-10 w-10 stroke-[1.5]" aria-hidden="true" />
                <span className="font-serif text-xl">{t(item.titleKey)}</span>
              </div>
            )}
          </div>
        </div>

        <div
          className={`min-w-0 lg:col-span-5 ${reverse ? 'lg:order-1 lg:pr-6' : 'lg:order-2 lg:pl-6'}`}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium tracking-[0.14em] uppercase">
            <span className="font-serif text-sm tracking-normal text-saffron tabular-nums">
              {formatTwoDigitIndex(index)}
            </span>
            <span aria-hidden="true" className="h-px w-6 shrink-0 bg-gold" />
            <span className="text-ink-subtle break-words">{t(item.labelKey)}</span>
          </div>

          <h3 className="mt-4 font-serif text-[clamp(1.75rem,2.7vw,2.4rem)] font-medium leading-[1.16] text-brand-deep break-words">
            {t(item.titleKey)}
          </h3>

          <p className="mt-5 font-sans text-[15px] sm:text-base leading-[1.75] text-ink-muted break-words">
            {t(item.descriptionKey)}
          </p>

          <div className="mt-8">
            <Button to={item.to} variant="secondary" size="md">
              <span>{t('experience.exploreCta')}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </article>
    </Reveal>
  );
}

export function ExperienceSection() {
  const { t } = useTranslation();

  return (
    <section
      id="experience-kumbh"
      aria-labelledby="experience-heading"
      className="bg-ivory py-20 sm:py-28 lg:py-32 scroll-mt-16"
    >
      <Container>
        <Reveal>
          <SectionHeading
            id="experience-heading"
            eyebrow={t('experience.eyebrow')}
            title={t('experience.title')}
            subtitle={t('experience.subtitle')}
            className="mb-16 sm:mb-20 lg:mb-24"
          />
        </Reveal>

        <div className="space-y-20 sm:space-y-24 lg:space-y-32">
          {EXPERIENCE_ITEMS.map((item, idx) => (
            <ExperienceRow key={item.id} item={item} index={idx + 1} reverse={idx % 2 === 1} />
          ))}
        </div>
      </Container>
    </section>
  );
}
