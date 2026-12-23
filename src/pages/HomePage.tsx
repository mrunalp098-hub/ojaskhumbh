import { HeroSection } from '../sections/HeroSection';
import { TrustStripSection } from '../sections/TrustStripSection';
import { ExperienceSection } from '../sections/ExperienceSection';
import { DestinationsSection } from '../sections/DestinationsSection';
import { PlanVisitSection } from '../sections/PlanVisitSection';
import { FinalCtaSection } from '../sections/FinalCtaSection';

export function HomePage() {
  return (
    <>
      <HeroSection />
      <TrustStripSection />
      <ExperienceSection />
      <DestinationsSection />
      <PlanVisitSection />
      <FinalCtaSection />
    </>
  );
}
