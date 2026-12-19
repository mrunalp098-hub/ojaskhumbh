import { useTranslation } from 'react-i18next';
import { Container } from '../components/Container';
import { SectionHeading } from '../components/SectionHeading';
import { OjasAiChat } from '../components/ai/OjasAiChat';

export function OjasAiPage() {
  const { t } = useTranslation();

  return (
    <section className="bg-ivory pt-24 pb-12 sm:pt-28 sm:pb-16">
      <Container size="narrow">
        <SectionHeading
          as="h1"
          eyebrow={t('ai.eyebrow')}
          title={t('ai.title')}
          subtitle={t('ai.subtitle')}
          className="mb-6 sm:mb-7"
        />
        <OjasAiChat mode="page" />
      </Container>
    </section>
  );
}
