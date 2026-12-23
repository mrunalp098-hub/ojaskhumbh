import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PLATFORM_CONFIG } from '../data/siteConfig';

export function SafeguardingNotice({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();

  const rules = [
    t('safeguarding.rules.age'),
    t('safeguarding.rules.locations'),
    t('safeguarding.rules.group'),
    t('safeguarding.rules.noMoney'),
    t('safeguarding.rules.report'),
  ];

  return (
    <div
      role="note"
      className={`rounded-lg border border-hairline bg-ivory ${compact ? 'p-4' : 'p-6'}`}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand bg-brand text-white">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-lg font-semibold text-brand">
            {t('safeguarding.title')}
          </h3>
          <ul className="mt-2 space-y-1.5 font-sans text-xs sm:text-sm leading-relaxed text-ink">
            {rules.map((rule) => (
              <li key={rule} className="flex items-start gap-2">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-saffron" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
          {!PLATFORM_CONFIG.officialBenefitsApproved && (
            <p className="mt-3 flex items-start gap-2 rounded-lg border border-warning bg-white px-3 py-2 font-sans text-xs text-warning">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('safeguarding.noBenefitsNotice')}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
