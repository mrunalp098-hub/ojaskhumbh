import { useEffect, useState } from 'react';
import { ArrowRight, Building2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Sponsor, SponsorCategory } from '../types/database';
import { SPONSOR_CATEGORY_SLUGS } from '../lib/formOptions';
import {
  getConfirmedVisibleSponsors,
  getSponsorCategories,
} from '../lib/repository';
import { useLanguage } from '../i18n/useLanguage';
import { Button } from '../components/Button';
import { Container } from '../components/Container';
import { Reveal } from '../components/Reveal';

interface DisplayCategory {
  slug: string;
  label: string;
}

export function PartnersPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [categories, setCategories] = useState<SponsorCategory[]>([]);
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [cats, sp] = await Promise.all([
          getSponsorCategories(),
          getConfirmedVisibleSponsors(),
        ]);
        if (!active) return;
        setCategories(cats);
        setSponsors(sp);
      } catch {
        // Gracefully show canonical categories with placeholder tiles when catalog is empty or offline.
        if (!active) return;
        setCategories([]);
        setSponsors([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const displayCategories: DisplayCategory[] =
    categories.length > 0
      ? categories.map((cat) => ({
          slug: cat.slug,
          label:
            cat.name[language] ??
            cat.name.en ??
            t(`partnersPage.categories.${cat.slug}`, { defaultValue: cat.slug }),
        }))
      : SPONSOR_CATEGORY_SLUGS.map((slug) => ({
          slug,
          label: t(`partnersPage.categories.${slug}`),
        }));

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container>
        <Reveal>
          <div className="max-w-3xl">
            <div className="mb-5 flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-8 shrink-0 bg-gold" />
              <span className="font-sans text-xs font-medium tracking-[0.16em] text-saffron uppercase">
                {t('partnersPage.eyebrow')}
              </span>
            </div>

            <h1 className="font-serif text-[clamp(2.2rem,4.2vw,3.6rem)] font-medium leading-[1.1] tracking-[-0.015em] text-brand-deep">
              {t('partnersPage.title')}
            </h1>

            <p className="mt-6 max-w-2xl font-sans text-base sm:text-lg leading-[1.75] text-ink-muted">
              {t('partnersPage.subtitle')}
            </p>

            <div className="mt-9">
              <Button to="/partners/inquire" variant="primary" size="lg">
                <span>{t('partnersPage.cta')}</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Reveal>

        <div className="mt-16 border-t border-hairline pt-12 sm:mt-20">
          <p className="mb-10 font-sans text-sm text-ink-subtle">
            {t('partnersPage.categoriesNote')}
          </p>

          <div className="space-y-14">
            {displayCategories.map((category) => {
              const categorySponsors = sponsors.filter(
                (item) => item.categoryId === category.slug && item.isConfirmed && item.isVisible,
              );

              return (
                <section key={category.slug} id={category.slug} className="scroll-mt-28">
                  <div className="mb-6 flex items-center gap-3">
                    <span aria-hidden="true" className="h-px w-6 bg-gold" />
                    <h2 className="font-serif text-2xl font-medium text-brand-deep">
                      {category.label}
                    </h2>
                  </div>

                  {loading ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="h-32 animate-pulse rounded-2xl border border-hairline bg-white/70" />
                      <div className="h-32 animate-pulse rounded-2xl border border-hairline bg-white/70" />
                    </div>
                  ) : categorySponsors.length > 0 ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                      {categorySponsors.map((sponsor, idx) => {
                        const content = (
                          <div className="flex h-32 flex-col items-center justify-center rounded-2xl border border-hairline bg-white p-6 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-gold hover:shadow-sm">
                            {sponsor.logoUrl ? (
                              <img
                                src={sponsor.logoUrl}
                                alt={sponsor.name}
                                className="max-h-14 max-w-full object-contain"
                                loading="lazy"
                              />
                            ) : (
                              <Building2 aria-hidden="true" className="h-7 w-7 text-brand/60" />
                            )}
                            <span className="mt-2.5 font-sans text-xs font-medium text-brand-deep">
                              {sponsor.name}
                            </span>
                          </div>
                        );

                        return sponsor.websiteUrl ? (
                          <a
                            key={`${category.slug}-${idx}`}
                            href={sponsor.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron rounded-2xl"
                          >
                            {content}
                          </a>
                        ) : (
                          <div key={`${category.slug}-${idx}`}>{content}</div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex h-32 max-w-sm flex-col items-center justify-center rounded-2xl border border-dashed border-hairline bg-white/70 px-6 text-center">
                      <Building2 aria-hidden="true" className="h-6 w-6 text-ink-subtle/60" />
                      <span className="mt-2.5 font-sans text-sm font-medium text-ink-subtle">
                        {t('partnersPage.placeholderTile')}
                      </span>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </Container>
    </div>
  );
}
