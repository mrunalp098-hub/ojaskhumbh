import { useState } from 'react';
import { ArrowRight, Flame } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { IMAGES } from '../data/siteConfig';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { Reveal } from '../components/Reveal';

export function FinalCtaSection() {
  const { t } = useTranslation();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <section
      aria-labelledby="final-cta-heading"
      className="relative flex min-h-[540px] sm:min-h-[600px] w-full items-center overflow-hidden bg-brand-deep"
    >
      <div className="absolute inset-0">
        {!imageFailed ? (
          <img
            src={IMAGES.ctaAartiDusk}
            alt={t('finalCta.imageAlt')}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-deep via-brand to-saffron/60">
            <Flame className="h-16 w-16 text-gold-light/40" aria-hidden="true" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-brand-deep/85 via-brand-deep/60 to-brand-deep/70"
        />
      </div>

      <Container size="narrow" className="relative z-10 py-24 text-center">
        <Reveal>
          <div className="mb-5 flex items-center justify-center gap-3">
            <span aria-hidden="true" className="h-px w-8 bg-gold-light" />
            <span className="font-sans text-xs font-medium tracking-[0.18em] text-gold-light uppercase">
              {t('finalCta.eyebrow')}
            </span>
            <span aria-hidden="true" className="h-px w-8 bg-gold-light" />
          </div>

          <h2
            id="final-cta-heading"
            className="font-serif text-[clamp(2.15rem,4vw,3.5rem)] font-medium leading-[1.12] tracking-[-0.015em] text-white"
          >
            {t('finalCta.title')}
          </h2>

          <p className="mx-auto mt-6 max-w-xl font-sans text-base sm:text-lg leading-[1.7] text-white/90">
            {t('finalCta.description')}
          </p>

          <div className="mt-10 flex justify-center">
            <Button to="/plan-your-visit" variant="primary" size="lg">
              <span>{t('finalCta.button')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
