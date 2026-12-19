import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { Reveal } from '../components/Reveal';

export interface PageHighlight {
  id: string;
  titleKey: string;
  detailKey: string;
}

interface ComingSoonPageProps {
  eyebrowKey?: string;
  titleKey: string;
  descriptionKey: string;
  highlights?: readonly PageHighlight[];
  showComingSoonNotice?: boolean;
  actions?: ReactNode;
}

export function ComingSoonPage({
  eyebrowKey,
  titleKey,
  descriptionKey,
  highlights,
  showComingSoonNotice = true,
  actions,
}: ComingSoonPageProps) {
  const { t } = useTranslation();

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container>
        <Reveal>
          <div className="max-w-3xl">
            {(eyebrowKey || showComingSoonNotice) && (
              <div className="mb-5 flex flex-wrap items-center gap-3 text-xs font-medium tracking-[0.16em] uppercase">
                <span aria-hidden="true" className="h-px w-8 shrink-0 bg-gold" />
                {eyebrowKey && <span className="text-saffron break-words">{t(eyebrowKey)}</span>}
                {eyebrowKey && showComingSoonNotice && (
                  <span aria-hidden="true" className="text-ink-subtle/60">
                    {t('common.separator')}
                  </span>
                )}
                {showComingSoonNotice && (
                  <span className="text-ink-subtle break-words">{t('common.comingSoon')}</span>
                )}
              </div>
            )}

            <h1 className="font-serif text-[clamp(2.1rem,4vw,3.4rem)] font-medium leading-[1.12] tracking-[-0.015em] text-brand-deep break-words">
              {t(titleKey)}
            </h1>

            <p className="mt-6 max-w-2xl font-sans text-base sm:text-lg leading-[1.75] text-ink-muted break-words">
              {t(descriptionKey)}
            </p>

            {showComingSoonNotice && (
              <p className="mt-5 font-sans text-sm text-ink-subtle break-words">
                {t('common.inPreparation')}
              </p>
            )}

            <div className="mt-9 flex flex-wrap items-center gap-4">
              {actions}
              <Button to="/" variant="secondary" size="md">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.backHome')}</span>
              </Button>
            </div>
          </div>
        </Reveal>

        {highlights && highlights.length > 0 && (
          <section
            aria-label={t('common.sectionPreview')}
            className="mt-16 sm:mt-20 border-t border-hairline pt-12 sm:pt-14"
          >
            <h2 className="mb-10 font-sans text-xs font-medium tracking-[0.16em] text-ink-subtle uppercase">
              {t('common.sectionPreview')}
            </h2>

            <div className="grid grid-cols-1 gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {highlights.map((item, idx) => (
                <Reveal key={item.id} delay={0.05 * idx}>
                  <article
                    id={item.id}
                    className="scroll-mt-28 border-t border-hairline pt-6"
                  >
                    <h3 className="font-serif text-xl sm:text-[1.35rem] font-medium text-brand-deep">
                      {t(item.titleKey)}
                    </h3>
                    <p className="mt-3 font-sans text-sm sm:text-[15px] leading-[1.7] text-ink-muted">
                      {t(item.detailKey)}
                    </p>
                  </article>
                </Reveal>
              ))}
            </div>
          </section>
        )}
      </Container>
    </div>
  );
}
