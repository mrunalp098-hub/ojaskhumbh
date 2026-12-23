import { Building2, CheckCircle2, Globe2, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { TRUST_STRIP_ITEMS, type TrustStripItem } from '../data/siteConfig';
import { Container } from '../components/Container';

function TrustIcon({ icon }: { icon: TrustStripItem['icon'] }) {
  const cls = 'h-5 w-5 shrink-0 text-brand transition-colors duration-200 group-hover:text-ink';
  switch (icon) {
    case 'building':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'globe':
      return <Globe2 className={cls} aria-hidden="true" />;
    case 'check':
      return <CheckCircle2 className={cls} aria-hidden="true" />;
  }
}

export function TrustStripSection() {
  const { t } = useTranslation();
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="trust-strip"
      aria-label={t('trustStrip.ariaLabel')}
      className="border-b border-hairline bg-white py-7"
    >
      <Container size="wide">
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_STRIP_ITEMS.map((item, idx) => (
            <motion.li
              key={item.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.01 }}
              transition={{
                duration: 0.5,
                delay: idx * 0.08,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="group flex items-start gap-3 rounded-lg border border-hairline bg-ivory px-4 py-4 transition-all duration-200 ease-out hover:-translate-y-1 hover:border-saffron hover:bg-white"
            >
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-white transition-colors duration-200 group-hover:border-saffron group-hover:bg-saffron">
                <TrustIcon icon={item.icon} />
              </div>
              <div className="min-w-0">
                <p className="font-sans text-sm font-semibold text-ink">{t(item.labelKey)}</p>
                <p className="mt-0.5 font-sans text-xs leading-relaxed text-ink-muted">
                  {t(item.detailKey)}
                </p>
              </div>
            </motion.li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
