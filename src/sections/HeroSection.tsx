import { useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Sunrise } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { IMAGES, PLATFORM_CONFIG, getResponsiveSrcSet } from '../data/siteConfig';
import { Button } from '../components/Button';
import { Container } from '../components/Container';

export function HeroSection() {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const [imageFailed, setImageFailed] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['-6%', '10%']);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.9], [1, 0.82]);
  const contentY = useTransform(scrollYProgress, [0, 0.9], [0, -24]);

  const initialProps = shouldReduceMotion ? false : { opacity: 0, y: 24 };
  const animateProps = { opacity: 1, y: 0 };

  function handleScrollDown() {
    const nextSection = document.getElementById('trust-strip');
    if (nextSection) {
      nextSection.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    }
  }

  return (
    <section
      ref={sectionRef}
      aria-labelledby="hero-heading"
      className="relative flex min-h-[84svh] w-full flex-col justify-end overflow-hidden bg-brand pt-[72px]"
    >
      {/* Background Photograph with scroll parallax & gentle entrance zoom (NO gradient) */}
      <motion.div
        style={shouldReduceMotion ? undefined : { y: bgY }}
        className="absolute -inset-y-24 inset-x-0 will-change-transform"
      >
        {!imageFailed ? (
          <motion.img
            src={IMAGES.heroGodavariDawn}
            srcSet={getResponsiveSrcSet(IMAGES.heroGodavariDawn)}
            sizes="100vw"
            alt={t('hero.imageAlt')}
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            initial={shouldReduceMotion ? false : { scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
            className="h-full w-full object-cover object-center will-change-transform"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-brand">
            <Sunrise className="h-20 w-20 text-ivory" aria-hidden="true" />
          </div>
        )}

        {/* Single uniform solid dark navy-black overlay at fixed opacity */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#061529]/60"
        />
      </motion.div>

      {/* Hero Content */}
      <motion.div
        style={shouldReduceMotion ? undefined : { opacity: contentOpacity, y: contentY }}
        className="relative z-10"
      >
        <Container size="wide" className="py-20 sm:py-24 lg:py-28">
          <div className="max-w-3xl">
            <motion.div
              initial={initialProps}
              animate={animateProps}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="mb-5 flex flex-wrap items-center gap-3"
            >
              <span className="inline-flex items-center rounded-lg border border-white/40 bg-brand px-3 py-1 font-sans text-xs font-medium text-white">
                {PLATFORM_CONFIG.platformStatus}
              </span>
              <span
                aria-hidden="true"
                className="inline-block h-0.5 w-8 origin-left bg-saffron"
              />
              <p className="font-sans text-xs font-medium tracking-[0.14em] text-ivory uppercase">
                {t('hero.label')}
              </p>
            </motion.div>

            <motion.h1
              id="hero-heading"
              initial={initialProps}
              animate={animateProps}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="font-serif text-[clamp(2.4rem,5vw,4.4rem)] font-semibold leading-[1.1] tracking-[-0.015em] text-white"
            >
              {t('hero.title')}
            </motion.h1>

            <motion.p
              initial={initialProps}
              animate={animateProps}
              transition={{ duration: 0.65, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 max-w-2xl font-sans text-base sm:text-lg leading-[1.7] text-ivory"
            >
              {t('hero.description')}
            </motion.p>

            <motion.div
              initial={initialProps}
              animate={animateProps}
              transition={{ duration: 0.65, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Button to="/assistance/request" variant="primary" size="lg">
                <span>{t('institutional.requestAssistanceCta')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button to="/org/register" variant="outlineLight" size="lg">
                {t('institutional.registerOrg')}
              </Button>
              <Button to="/volunteer/onboarding" variant="primaryLight" size="lg">
                {t('institutional.becomeVolunteerCta')}
              </Button>
            </motion.div>
          </div>
        </Container>
      </motion.div>

      {/* Solid Animated Scroll Indicator */}
      <motion.button
        type="button"
        onClick={handleScrollDown}
        aria-label={t('a11y.scrollToExplore')}
        animate={shouldReduceMotion ? undefined : { y: [0, 6, 0] }}
        transition={
          shouldReduceMotion
            ? undefined
            : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
        }
        className="absolute bottom-6 right-6 z-10 hidden h-10 w-10 items-center justify-center rounded-lg border border-white/40 bg-brand text-white transition-colors hover:border-saffron hover:bg-saffron hover:text-ink sm:inline-flex cursor-pointer"
      >
        <ArrowDown className="h-4 w-4" aria-hidden="true" />
      </motion.button>
    </section>
  );
}
