import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { BadgeCheck, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { VolunteerIdPublic } from '../../types/platform';

export function DigitalVolunteerIdCard({ idCard }: { idCard: VolunteerIdPublic }) {
  const { t } = useTranslation();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const verifyPath = `/verify/${encodeURIComponent(idCard.volunteerCode)}`;

  useEffect(() => {
    let active = true;
    const targetUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${verifyPath}`
        : `https://ojas360.example${verifyPath}`;

    void QRCode.toDataURL(targetUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#1F2328', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [verifyPath]);

  const statusColor =
    idCard.status === 'active'
      ? 'border-success bg-success text-white'
      : 'border-danger bg-danger text-white';

  return (
    <article className="overflow-hidden rounded-lg border border-brand bg-white">
      <div className="flex items-center justify-between border-b border-brand bg-brand px-5 py-3 text-white">
        <div className="flex items-center gap-2">
          <BadgeCheck className="h-5 w-5" aria-hidden="true" />
          <span className="font-sans text-xs font-semibold tracking-wider uppercase">
            {t('volunteerId.cardHeader')}
          </span>
        </div>
        <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold uppercase ${statusColor}`}>
          {idCard.status}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-[1fr_140px] sm:items-center">
        <div className="space-y-3">
          <div>
            <p className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
              {t('volunteerId.name')}
            </p>
            <p className="font-serif text-xl font-semibold text-ink">{idCard.fullName}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
              {t('volunteerId.organization')}
            </p>
            <p className="text-sm font-medium text-ink">{idCard.organizationName}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-hairline pt-3">
            <div>
              <p className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                {t('volunteerId.idNumber')}
              </p>
              <p className="font-mono text-xs font-semibold text-brand">{idCard.volunteerCode}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                {t('volunteerId.validUntil')}
              </p>
              <p className="text-xs font-medium text-ink">{idCard.validUntil}</p>
            </div>
          </div>
          <Link
            to={verifyPath}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline"
          >
            <span>{t('volunteerId.openPublicLink')}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex flex-col items-center justify-center rounded-lg border border-hairline bg-ivory p-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={t('volunteerId.qrAlt', { code: idCard.volunteerCode })}
              className="h-28 w-28 rounded-lg border border-hairline bg-white p-1"
            />
          ) : (
            <div className="flex h-28 w-28 items-center justify-center rounded-lg border border-hairline bg-white text-[11px] text-ink-muted">
              QR
            </div>
          )}
          <span className="mt-2 text-center text-[10px] font-medium text-ink-muted">
            {t('volunteerId.scanToVerify')}
          </span>
        </div>
      </div>
    </article>
  );
}
