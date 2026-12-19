import { HeroSection } from '../sections/HeroSection';
import { ExperienceSection } from '../sections/ExperienceSection';
import { DestinationsSection } from '../sections/DestinationsSection';
import { PlanVisitSection } from '../sections/PlanVisitSection';
import { FinalCtaSection } from '../sections/FinalCtaSection';

export function HomePage() {
  return (
    <>
      <HeroSection />
      <ExperienceSection />
      <DestinationsSection />
      <PlanVisitSection />
      <FinalCtaSection />
    </>
  );
}
