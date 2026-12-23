import { Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { Container } from '../components/Container';

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <section className="flex min-h-[70vh] items-center bg-ivory py-24 sm:py-32">
      <Container size="narrow" className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-hairline bg-white text-brand">
          <Compass className="h-7 w-7 stroke-[1.5]" aria-hidden="true" />
        </div>
        <p className="mt-6 font-sans text-xs font-medium tracking-[0.2em] text-saffron uppercase">
          404
        </p>
        <h1 className="mt-3 font-serif text-4xl font-medium tracking-tight text-brand-deep sm:text-5xl">
          {t('errors.notFoundTitle')}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-ink-muted">
          {t('errors.notFoundDescription')}
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          <Button to="/" variant="primary" size="md">
            {t('common.backHome')}
          </Button>
          <Button to="/discover" variant="secondary" size="md">
            {t('nav.discover')}
          </Button>
        </div>
      </Container>
    </section>
  );
}
