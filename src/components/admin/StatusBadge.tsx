export type StatusTone = 'neutral' | 'amber' | 'blue' | 'emerald' | 'red' | 'brand' | 'saffron';

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-stone-100 text-stone-700 border-stone-200',
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  blue: 'bg-sky-50 text-sky-900 border-sky-200',
  emerald: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  red: 'bg-red-50 text-red-900 border-red-200',
  brand: 'bg-brand/10 text-brand border-brand/20',
  saffron: 'bg-saffron/10 text-saffron border-saffron/25',
};

const STATUS_MAP: Record<string, { label: string; tone: StatusTone }> = {
  pending: { label: 'Pending', tone: 'amber' },
  under_review: { label: 'Under Review', tone: 'blue' },
  approved: { label: 'Approved', tone: 'emerald' },
  rejected: { label: 'Rejected', tone: 'red' },
  new: { label: 'New', tone: 'amber' },
  contacted: { label: 'Contacted', tone: 'blue' },
  in_discussion: { label: 'In Discussion', tone: 'brand' },
  confirmed: { label: 'Confirmed', tone: 'emerald' },
  declined: { label: 'Declined', tone: 'red' },
  closed: { label: 'Closed', tone: 'neutral' },
  open: { label: 'Open', tone: 'amber' },
  in_progress: { label: 'In Progress', tone: 'blue' },
  resolved: { label: 'Resolved', tone: 'emerald' },
  accepted: { label: 'Accepted', tone: 'emerald' },
  revoked: { label: 'Revoked', tone: 'red' },
  admin: { label: 'Admin', tone: 'brand' },
  moderator: { label: 'Moderator', tone: 'saffron' },
  user: { label: 'User', tone: 'neutral' },
  missing_person: { label: 'Missing Person', tone: 'red' },
  lost_found: { label: 'Lost & Found', tone: 'amber' },
  support: { label: 'Support', tone: 'blue' },
  other: { label: 'Other', tone: 'neutral' },
  college: { label: 'College', tone: 'brand' },
  corporate: { label: 'Corporate', tone: 'blue' },
  company: { label: 'Corporate', tone: 'blue' },
  individual: { label: 'Individual', tone: 'saffron' },
};

export function formatEnumLabel(value: string): string {
  const mapped = STATUS_MAP[value];
  if (mapped) return mapped.label;
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function StatusBadge({
  value,
  tone,
  label,
}: {
  value: string;
  tone?: StatusTone;
  label?: string;
}) {
  const meta = STATUS_MAP[value.toLowerCase()];
  const resolvedTone = tone ?? meta?.tone ?? 'neutral';
  const resolvedLabel = label ?? meta?.label ?? formatEnumLabel(value);

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${TONE_CLASSES[resolvedTone]}`}
    >
      {resolvedLabel}
    </span>
  );
}

export function PublishBadge({ isPublished }: { isPublished: boolean }) {
  return (
    <StatusBadge
      value={isPublished ? 'published' : 'draft'}
      tone={isPublished ? 'emerald' : 'neutral'}
      label={isPublished ? 'Published' : 'Draft'}
    />
  );
}

export function VerifiedBadge({
  isVerified,
  sourceUrl,
}: {
  isVerified: boolean;
  sourceUrl?: string | null;
}) {
  if (!isVerified) {
    return <StatusBadge value="sample" tone="amber" label="Unverified" />;
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <StatusBadge value="verified" tone="emerald" label="Verified" />
      {sourceUrl && (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] font-medium text-brand underline decoration-brand/40 hover:decoration-brand"
        >
          Source
        </a>
      )}
    </span>
  );
}
