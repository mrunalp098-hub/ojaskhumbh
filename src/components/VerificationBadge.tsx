import { BadgeCheck, ExternalLink, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isSafeExternalUrl } from '../utils/localize';

export interface VerificationBadgeProps {
  isVerified?: boolean;
  sourceUrl?: string | null;
  className?: string;
}

export function VerificationBadge({
  isVerified = false,
  sourceUrl,
  className = '',
}: VerificationBadgeProps) {
  const { t } = useTranslation();
  const safeSource = isSafeExternalUrl(sourceUrl) ? sourceUrl : null;

  if (isVerified) {
    return (
      <span
        className={`inline-flex flex-wrap items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 px-2.5 py-0.5 font-sans text-xs font-medium text-brand-deep ${className}`}
      >
        <BadgeCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-gold" />
        <span>{t('badges.verified')}</span>
        {safeSource && (
          <a
            href={safeSource}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-saffron focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            <span>{t('badges.source')}</span>
            <ExternalLink aria-hidden="true" className="h-3 w-3 shrink-0" />
          </a>
        )}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-hairline bg-ivory px-2.5 py-0.5 font-sans text-xs font-medium text-ink-muted ${className}`}
    >
      <Info aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
      <span>{t('badges.sampleData')}</span>
    </span>
  );
}
