export interface SampleItineraryDay {
  dayNumber: number;
  date: string;
  titleKey: string;
  descriptionKey: string;
  focusKey: string;
}

/**
 * Deterministic rule-based sample itinerary generator (demonstration only).
 * Returns translation keys instead of hardcoded copy so all 22 languages work seamlessly.
 */
export function buildSampleItinerary(input: {
  arrivalDate: string;
  departureDate: string;
  interests: readonly string[];
}): SampleItineraryDay[] {
  const start = new Date(`${input.arrivalDate}T00:00:00Z`);
  const end = new Date(`${input.departureDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return [];
  }

  const diffDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const totalDays = Math.min(Math.max(diffDays, 1), 7);

  const interestSet = new Set(input.interests);
  const templates: Array<{ titleKey: string; descriptionKey: string; focusKey: string }> = [
    {
      titleKey: 'onboarding.itinerary.slots.arrival.title',
      descriptionKey: 'onboarding.itinerary.slots.arrival.description',
      focusKey: 'onboarding.interests.ghats',
    },
  ];

  if (interestSet.has('temples')) {
    templates.push({
      titleKey: 'onboarding.itinerary.slots.temples.title',
      descriptionKey: 'onboarding.itinerary.slots.temples.description',
      focusKey: 'onboarding.interests.temples',
    });
  }
  if (interestSet.has('akhadas')) {
    templates.push({
      titleKey: 'onboarding.itinerary.slots.akhadas.title',
      descriptionKey: 'onboarding.itinerary.slots.akhadas.description',
      focusKey: 'onboarding.interests.akhadas',
    });
  }
  if (interestSet.has('culture') || interestSet.has('cuisine')) {
    templates.push({
      titleKey: 'onboarding.itinerary.slots.culture.title',
      descriptionKey: 'onboarding.itinerary.slots.culture.description',
      focusKey: 'onboarding.interests.culture',
    });
  }
  if (interestSet.has('heritage')) {
    templates.push({
      titleKey: 'onboarding.itinerary.slots.heritage.title',
      descriptionKey: 'onboarding.itinerary.slots.heritage.description',
      focusKey: 'onboarding.interests.heritage',
    });
  }
  if (interestSet.has('nature')) {
    templates.push({
      titleKey: 'onboarding.itinerary.slots.nature.title',
      descriptionKey: 'onboarding.itinerary.slots.nature.description',
      focusKey: 'onboarding.interests.nature',
    });
  }

  templates.push({
    titleKey: 'onboarding.itinerary.slots.departure.title',
    descriptionKey: 'onboarding.itinerary.slots.departure.description',
    focusKey: 'onboarding.interests.reflection',
  });

  const days: SampleItineraryDay[] = [];
  for (let i = 0; i < totalDays; i++) {
    const currentDate = new Date(start);
    currentDate.setUTCDate(start.getUTCDate() + i);
    const isoDate = currentDate.toISOString().slice(0, 10);

    let slot;
    if (i === 0) {
      slot = templates[0];
    } else if (i === totalDays - 1 && totalDays > 1) {
      slot = templates[templates.length - 1];
    } else {
      const middle = templates.slice(1, -1);
      slot = middle.length > 0 ? middle[(i - 1) % middle.length] : templates[0];
    }

    days.push({
      dayNumber: i + 1,
      date: isoDate,
      ...slot,
    });
  }

  return days;
}
