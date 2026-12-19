import { useMemo, useState } from 'react';
import { BookOpen, Flame, HeartHandshake, Landmark, Search, Sparkles, Waves } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';

const GUIDE_SECTIONS = [
  { id: 'history', icon: BookOpen },
  { id: 'akhadas', icon: Flame },
  { id: 'rituals', icon: Waves },
  { id: 'temples', icon: Landmark },
  { id: 'etiquette', icon: HeartHandshake },
  { id: 'traditions', icon: Sparkles },
] as const;

const GLOSSARY_KEYS = [
  'snan',
  'ghat',
  'akhada',
  'darshan',
  'prasad',
  'aarti',
  'parikrama',
  'kund',
  'mandap',
  'dharamshala',
] as const;

export function CulturalGuidePage() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  const filteredTerms = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return GLOSSARY_KEYS.filter((key) => {
      if (!needle) return true;
      const term = t(`guidePage.glossary.${key}.term`).toLowerCase();
      const meaning = t(`guidePage.glossary.${key}.meaning`).toLowerCase();
      return term.includes(needle) || meaning.includes(needle);
    });
  }, [query, t]);

  return (
    <div className="bg-ivory pt-28 pb-20 sm:pt-36 sm:pb-28">
      <Container>
        <SectionHeading
          as="h1"
          eyebrow={t('guidePage.eyebrow')}
          title={t('guidePage.title')}
          subtitle={t('guidePage.subtitle')}
        />

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {GUIDE_SECTIONS.map(({ id, icon: Icon }) => (
            <section
              key={id}
              id={id}
              className="rounded-2xl border border-hairline bg-white p-6 scroll-mt-28"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ivory text-saffron">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-serif text-xl font-medium text-brand-deep">
                {t(`guidePage.sections.${id}.title`)}
              </h2>
              <p className="mt-2.5 font-sans text-sm leading-relaxed text-ink-muted">
                {t(`guidePage.sections.${id}.body`)}
              </p>
            </section>
          ))}
        </div>

        {/* Searchable Glossary */}
        <section id="glossary" className="mt-16 border-t border-hairline pt-12 scroll-mt-28">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-serif text-3xl font-medium text-brand-deep">
                {t('guidePage.glossaryTitle')}
              </h2>
              <p className="mt-2 font-sans text-sm text-ink-muted">
                {t('guidePage.glossarySubtitle')}
              </p>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-subtle"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('guidePage.glossarySearchPlaceholder')}
                aria-label={t('guidePage.glossarySearchPlaceholder')}
                className="w-full rounded-full border border-hairline bg-white py-2 pr-4 pl-10 font-sans text-sm text-brand-deep placeholder:text-ink-subtle focus:border-saffron focus:outline-none"
              />
            </div>
          </div>

          {filteredTerms.length === 0 ? (
            <p className="mt-8 font-sans text-sm text-ink-muted">{t('guidePage.glossaryNoResults')}</p>
          ) : (
            <dl className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTerms.map((key) => (
                <div key={key} className="rounded-2xl border border-hairline bg-white p-5">
                  <dt className="font-serif text-lg font-medium text-brand-deep">
                    {t(`guidePage.glossary.${key}.term`)}
                  </dt>
                  <dd className="mt-1.5 font-sans text-sm leading-relaxed text-ink-muted">
                    {t(`guidePage.glossary.${key}.meaning`)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </Container>
    </div>
  );
}
