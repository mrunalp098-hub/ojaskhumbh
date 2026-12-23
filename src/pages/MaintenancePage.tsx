import { Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Container } from '../components/Container';

export function MaintenancePage() {
  const { t } = useTranslation();

  return (
    <main className="flex min-h-screen items-center bg-ivory px-6 py-24 text-center">
      <Container size="narrow">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold/40 bg-white text-brand">
          <Clock className="h-7 w-7 stroke-[1.5]" aria-hidden="true" />
        </div>
        <p className="mt-6 font-sans text-xs font-medium tracking-[0.2em] text-saffron uppercase">
          {t('brand.name')}
        </p>
        <h1 className="mt-3 font-serif text-4xl font-medium tracking-tight text-brand-deep sm:text-5xl">
          {t('maintenance.title')}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-ink-muted">
          {t('maintenance.description')}
        </p>
      </Container>
    </main>
  );
}
