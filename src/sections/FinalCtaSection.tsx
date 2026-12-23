import { useRef, useState } from 'react';
import { ArrowRight, Flame } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { IMAGES, getResponsiveSrcSet } from '../data/siteConfig';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { Reveal } from '../components/Reveal';

export function FinalCtaSection() {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();
  const [imageFailed, setImageFailed] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ['-7%', '7%']);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="final-cta-heading"
      className="relative flex min-h-[500px] w-full items-center overflow-hidden bg-brand"
    >
      <motion.div
        style={shouldReduceMotion ? undefined : { y: bgY }}
        className="absolute -inset-y-20 inset-x-0 will-change-transform"
      >
        {!imageFailed ? (
          <img
            src={IMAGES.ctaAartiDusk}
            srcSet={getResponsiveSrcSet(IMAGES.ctaAartiDusk)}
            sizes="100vw"
            alt={t('finalCta.imageAlt')}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-brand">
            <Flame className="h-16 w-16 text-ivory" aria-hidden="true" />
          </div>
        )}

        {/* Uniform solid midnight navy overlay (no gradient) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#061529]/75"
        />
      </motion.div>

      <Container size="narrow" className="relative z-10 py-20 text-center">
        <Reveal>
          <div className="mb-5 flex items-center justify-center gap-3">
            <motion.span
              aria-hidden="true"
              initial={shouldReduceMotion ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="h-0.5 w-10 origin-right bg-saffron"
            />
            <span className="font-sans text-xs font-medium tracking-[0.16em] text-ivory uppercase">
              {t('finalCta.eyebrow')}
            </span>
            <motion.span
              aria-hidden="true"
              initial={shouldReduceMotion ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="h-0.5 w-10 origin-left bg-saffron"
            />
          </div>

          <h2
            id="final-cta-heading"
            className="font-serif text-[clamp(2rem,4vw,3.2rem)] font-semibold leading-[1.15] text-white"
          >
            {t('finalCta.title')}
          </h2>

          <p className="mx-auto mt-6 max-w-xl font-sans text-base sm:text-lg leading-[1.7] text-ivory">
            {t('finalCta.description')}
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button to="/assistance/request" variant="primary" size="lg">
              <span>{t('finalCta.button')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button to="/org/register" variant="outlineLight" size="lg">
              {t('institutional.registerOrg')}
            </Button>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
