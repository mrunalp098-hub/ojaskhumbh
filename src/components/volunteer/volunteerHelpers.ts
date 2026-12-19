import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../../i18n/languages';
import {
  ORG_TYPE_IDS,
  VOLUNTEER_OPPORTUNITY_IDS,
  VOLUNTEER_SKILL_IDS,
} from '../../lib/formOptions';
import type { TagOption } from '../forms';

export function useVolunteerTagOptions() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage ?? 'en';

  const skillOptions = useMemo<TagOption[]>(
    () =>
      VOLUNTEER_SKILL_IDS.map((id) => ({
        value: id,
        label: t(`volunteerRegister.skills.${id}`),
      })),
    [t, lang],
  );

  const opportunityOptions = useMemo<TagOption[]>(
    () =>
      VOLUNTEER_OPPORTUNITY_IDS.map((id) => ({
        value: id,
        label: t(`volunteerPage.opportunities.${id}.title`),
      })),
    [t, lang],
  );

  const languageOptions = useMemo<TagOption[]>(
    () =>
      LANGUAGES.map((entry) => ({
        value: entry.code,
        label: entry.nativeName,
      })),
    [],
  );

  const orgTypeOptions = useMemo<TagOption[]>(
    () =>
      ORG_TYPE_IDS.map((id) => ({
        value: id,
        label: t(`volunteerRegister.orgTypes.${id}`),
      })),
    [t, lang],
  );

  return { skillOptions, opportunityOptions, languageOptions, orgTypeOptions };
}
