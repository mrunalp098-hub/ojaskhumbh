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
    <article className="group grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16">
      <Reveal
        direction={reverse ? 'right' : 'left'}
        distance={32}
        className={`lg:col-span-7 ${reverse ? 'lg:order-2' : 'lg:order-1'}`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-hairline bg-ivory transition-colors duration-300 group-hover:border-saffron">
          {!imageFailed ? (
            <img
              src={item.image}
              alt={t(item.imageAltKey)}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${item.imagePosition}`}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-brand p-8 text-white">
              <Landmark className="h-10 w-10 stroke-[1.5]" aria-hidden="true" />
              <span className="font-serif text-xl">{t(item.titleKey)}</span>
            </div>
          )}
        </div>
      </Reveal>

      <Reveal
        direction={reverse ? 'left' : 'right'}
        distance={28}
        delay={0.08}
        className={`min-w-0 lg:col-span-5 ${reverse ? 'lg:order-1 lg:pr-6' : 'lg:order-2 lg:pl-6'}`}
      >
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium tracking-[0.14em] uppercase">
          <span className="font-serif text-sm tracking-normal text-warning tabular-nums">
            {formatTwoDigitIndex(index)}
          </span>
          <span
            aria-hidden="true"
            className="h-0.5 w-6 shrink-0 bg-saffron transition-all duration-300 group-hover:w-12"
          />
          <span className="text-ink-muted break-words">{t(item.labelKey)}</span>
        </div>

        <h3 className="mt-4 font-serif text-[clamp(1.75rem,2.7vw,2.3rem)] font-semibold leading-[1.18] text-brand break-words">
          {t(item.titleKey)}
        </h3>

        <p className="mt-4 font-sans text-[15px] sm:text-base leading-[1.75] text-ink-muted break-words">
          {t(item.descriptionKey)}
        </p>

        <div className="mt-7">
          <Button to={item.to} variant="secondary" size="md">
            <span>{t('experience.exploreCta')}</span>
            <ArrowRight
              className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Button>
        </div>
      </Reveal>
    </article>
  );
}

export function ExperienceSection() {
  const { t } = useTranslation();

  return (
    <section
      id="experience-kumbh"
      aria-labelledby="experience-heading"
      className="border-b border-hairline bg-ivory py-20 sm:py-24 scroll-mt-16"
    >
      <Container>
        <Reveal>
          <SectionHeading
            id="experience-heading"
            eyebrow={t('experience.eyebrow')}
            title={t('experience.title')}
            subtitle={t('experience.subtitle')}
            className="mb-14 sm:mb-20"
          />
        </Reveal>

        <div className="space-y-16 sm:space-y-24">
          {EXPERIENCE_ITEMS.map((item, idx) => (
            <ExperienceRow key={item.id} item={item} index={idx + 1} reverse={idx % 2 === 1} />
          ))}
        </div>
      </Container>
    </section>
  );
}
