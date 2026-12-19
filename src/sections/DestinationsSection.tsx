import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DESTINATION_ITEMS } from '../data/siteConfig';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { ImageCard } from '../components/ImageCard';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';

export function DestinationsSection() {
  const { t } = useTranslation();

  const [featuredDestination, secondDestination, ...secondaryDestinations] = DESTINATION_ITEMS;

  return (
    <section
      id="destinations"
      aria-labelledby="destinations-heading"
      className="bg-white py-20 sm:py-28 lg:py-32 border-t border-hairline/70"
    >
      <Container>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between mb-14 sm:mb-16">
          <Reveal>
            <SectionHeading
              id="destinations-heading"
              eyebrow={t('discover.eyebrow')}
              title={t('discover.title')}
              subtitle={t('discover.subtitle')}
            />
          </Reveal>

          <Reveal delay={0.1} className="shrink-0">
            <Button to="/discover" variant="secondary" size="md">
              <span>{t('discover.sectionCta')}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Button>
          </Reveal>
        </div>

        {/* Row 1: Featured Ramkund + Trimbakeshwar Jyotirlinga */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8 items-stretch">
          {featuredDestination && (
            <Reveal className="lg:col-span-2 min-w-0">
              <ImageCard
                image={featuredDestination.image}
                imageAlt={t(featuredDestination.imageAltKey)}
                imagePosition={featuredDestination.imagePosition}
                title={t(featuredDestination.nameKey)}
                location={t(featuredDestination.locationKey)}
                description={t(featuredDestination.descriptionKey)}
                linkLabel={t('discover.cardCta')}
                to={featuredDestination.to}
                featured
                imageHeightClass="aspect-[16/10] lg:aspect-auto lg:h-[360px]"
              />
            </Reveal>
          )}
          {secondDestination && (
            <Reveal delay={0.08} className="lg:col-span-1 min-w-0">
              <ImageCard
                image={secondDestination.image}
                imageAlt={t(secondDestination.imageAltKey)}
                imagePosition={secondDestination.imagePosition}
                title={t(secondDestination.nameKey)}
                location={t(secondDestination.locationKey)}
                description={t(secondDestination.descriptionKey)}
                linkLabel={t('discover.cardCta')}
                to={secondDestination.to}
                imageHeightClass="aspect-[4/3] lg:aspect-auto lg:h-[360px]"
              />
            </Reveal>
          )}
        </div>

        {/* Row 2: Panchavati + Kushavarta Kund + Godavari Ghats */}
        <div className="mt-6 lg:mt-8 grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8 items-stretch">
          {secondaryDestinations.map((destination, idx) => (
            <Reveal key={destination.id} delay={0.06 * (idx + 1)} className="min-w-0">
              <ImageCard
                image={destination.image}
                imageAlt={t(destination.imageAltKey)}
                imagePosition={destination.imagePosition}
                title={t(destination.nameKey)}
                location={t(destination.locationKey)}
                description={t(destination.descriptionKey)}
                linkLabel={t('discover.cardCta')}
                to={destination.to}
              />
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
