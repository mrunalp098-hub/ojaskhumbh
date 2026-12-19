import { useState } from 'react';
import { ArrowDown, ArrowRight, Sunrise } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { IMAGES } from '../data/siteConfig';
import { Button } from '../components/Button';
import { Container } from '../components/Container';

export function HeroSection() {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const [imageFailed, setImageFailed] = useState(false);

  const initialProps = shouldReduceMotion ? false : { opacity: 0, y: 18 };
  const animateProps = { opacity: 1, y: 0 };

  function handleScrollDown() {
    const nextSection = document.getElementById('experience-kumbh');
    if (nextSection) {
      nextSection.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    }
  }

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative flex min-h-[100svh] w-full flex-col justify-end overflow-hidden bg-brand-deep"
    >
      {/* Background Photograph */}
      <div className="absolute inset-0">
        {!imageFailed ? (
          <img
            src={IMAGES.heroGodavariDawn}
            alt={t('hero.imageAlt')}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-deep via-brand to-saffron/70">
            <Sunrise className="h-20 w-20 text-gold-light/40" aria-hidden="true" />
          </div>
        )}

        {/* Measured Contrast Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-brand-deep/75 via-brand-deep/15 to-brand-deep/30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-brand-deep/80 via-brand-deep/25 to-transparent"
        />
      </div>

      {/* Hero Content */}
      <Container size="wide" className="relative z-10 pt-32 pb-28 sm:pb-24 lg:pb-28">
        <div className="max-w-3xl">
          <motion.div
            initial={initialProps}
            animate={animateProps}
            transition={{ duration: 0.7, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="mb-6 flex items-center gap-3.5"
          >
            <span aria-hidden="true" className="h-px w-8 bg-gold-light" />
            <p className="font-sans text-[11px] sm:text-xs font-medium tracking-[0.2em] text-gold-light uppercase">
              {t('hero.label')}
            </p>
          </motion.div>

          <motion.h1
            id="hero-heading"
            initial={initialProps}
            animate={animateProps}
            transition={{ duration: 0.8, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="font-serif text-[clamp(2.5rem,5.4vw,4.75rem)] font-medium leading-[1.08] tracking-[-0.02em] text-white"
          >
            {t('hero.title')}
          </motion.h1>

          <motion.p
            initial={initialProps}
            animate={animateProps}
            transition={{ duration: 0.8, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 max-w-2xl font-sans text-base sm:text-lg leading-[1.7] text-white/90"
          >
            {t('hero.description')}
          </motion.p>

          <motion.div
            initial={initialProps}
            animate={animateProps}
            transition={{ duration: 0.8, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <Button to="/experiences" variant="primary" size="lg">
              <span>{t('hero.primaryCta')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button to="/plan-your-visit" variant="outlineLight" size="lg">
              {t('hero.secondaryCta')}
            </Button>
          </motion.div>
        </div>
      </Container>

      {/* Subtle Scroll Indicator */}
      <motion.button
        type="button"
        onClick={handleScrollDown}
        aria-label={t('a11y.scrollToExplore')}
        initial={shouldReduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.55 }}
        className="absolute bottom-7 left-1/2 z-10 inline-flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full border border-white/30 bg-brand-deep/25 text-white/85 backdrop-blur-xs transition-colors duration-200 hover:border-gold-light hover:text-white cursor-pointer"
      >
        <motion.span
          animate={shouldReduceMotion ? undefined : { y: [0, 4, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="inline-flex"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </motion.span>
      </motion.button>
    </section>
  );
}
