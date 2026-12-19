import { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, Copy, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../Button';

interface FormSuccessCardProps {
  title: string;
  description: string;
  referenceId: string;
  showTrackLink?: boolean;
  onReset?: () => void;
  children?: React.ReactNode;
}

export function FormSuccessCard({
  title,
  description,
  referenceId,
  showTrackLink = false,
  onReset,
  children,
}: FormSuccessCardProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referenceId);
      setCopied(true);
    } catch {
      // Fallback for restricted iframe clipboard contexts
      const temp = document.createElement('textarea');
      temp.value = referenceId;
      temp.setAttribute('readonly', '');
      temp.style.position = 'absolute';
      temp.style.left = '-9999px';
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand('copy');
        setCopied(true);
      } catch {
        setCopied(false);
      }
      document.body.removeChild(temp);
    }
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      ref={cardRef}
      role="status"
      aria-live="polite"
      className="scroll-mt-28 rounded-2xl border border-hairline bg-white p-7 sm:p-10 shadow-xs"
    >
      <div className="flex flex-col items-start gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/8 text-brand">
          <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
        </div>

        <h2 className="font-serif text-2xl sm:text-3xl font-medium text-brand-deep">
          {title}
        </h2>

        <p className="max-w-2xl font-sans text-sm sm:text-base leading-relaxed text-ink-muted">
          {description}
        </p>

        <div className="mt-2 flex w-full max-w-md flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/40 bg-ivory px-4 py-3.5">
          <div>
            <p className="font-sans text-[11px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
              {t('forms.referenceIdLabel')}
            </p>
            <p
              data-testid="reference-id"
              className="mt-0.5 font-mono text-base sm:text-lg font-semibold text-brand-deep select-all"
            >
              {referenceId}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={handleCopy}>
            {copied ? (
              <>
                <Check aria-hidden="true" className="h-3.5 w-3.5 text-saffron" />
                <span>{t('forms.copied')}</span>
              </>
            ) : (
              <>
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{t('forms.copyReference')}</span>
              </>
            )}
          </Button>
        </div>

        {children}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {showTrackLink && (
            <Button to={`/volunteer/track?ref=${encodeURIComponent(referenceId)}`} variant="primary" size="md">
              <span>{t('forms.trackApplication')}</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Button>
          )}
          {onReset && (
            <Button variant="secondary" size="md" onClick={onReset}>
              {t('forms.submitAnother')}
            </Button>
          )}
          <Button to="/" variant="ghost" size="md">
            {t('common.backHome')}
          </Button>
        </div>
      </div>
    </div>
  );
}
