import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminNoticeBanner,
  AdminPageHeader,
} from '../../components/admin/AdminStateViews';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../../components/admin/DataTable';
import { DetailDrawer, DrawerField } from '../../components/admin/DetailDrawer';
import { LocalizedFieldsEditor } from '../../components/admin/LocalizedFieldsEditor';
import { StatusBadge } from '../../components/admin/StatusBadge';
import {
  adminDeleteRecord,
  adminSaveSponsor,
  adminSaveSponsorCategory,
  adminUpdateInquiry,
  listPartnershipInquiries,
  listSponsorCategories,
  listSponsors,
  type WithDocId,
} from '../../lib/adminRepository';
import { uploadSponsorLogo } from '../../lib/adminStorage';
import {
  COLLECTIONS,
  PartnershipStatus,
  type LocalizedTextMap,
  type PartnershipInquiry,
  type Sponsor,
  type SponsorCategory,
} from '../../types/database';
import { formatDateTime, formatShortDate, toSlug } from '../../utils/adminUtils';

type SponsorTab = 'inquiries' | 'categories' | 'sponsors';

const INQUIRY_STATUSES: PartnershipStatus[] = [
  PartnershipStatus.NEW,
  PartnershipStatus.UNDER_REVIEW,
  PartnershipStatus.CONTACTED,
  PartnershipStatus.IN_DISCUSSION,
  PartnershipStatus.CONFIRMED,
  PartnershipStatus.DECLINED,
  PartnershipStatus.CLOSED,
];

export function AdminSponsorsPage() {
  const [tab, setTab] = useState<SponsorTab>('inquiries');
  const [inquiries, setInquiries] = useState<WithDocId<PartnershipInquiry>[]>([]);
  const [categories, setCategories] = useState<WithDocId<SponsorCategory>[]>([]);
  const [sponsors, setSponsors] = useState<WithDocId<Sponsor>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Inquiry drawer
  const [activeInquiry, setActiveInquiry] = useState<WithDocId<PartnershipInquiry> | null>(null);
  const [inqStatus, setInqStatus] = useState<PartnershipStatus>(PartnershipStatus.NEW);
  const [inqNotes, setInqNotes] = useState('');

  // Category drawer
  const [catDrawerOpen, setCatDrawerOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<WithDocId<SponsorCategory> | null>(null);
  const [catSlug, setCatSlug] = useState('');
  const [catName, setCatName] = useState<LocalizedTextMap>({ en: '' });
  const [catSortOrder, setCatSortOrder] = useState(0);

  // Sponsor drawer
  const [sponsorDrawerOpen, setSponsorDrawerOpen] = useState(false);
  const [editingSponsor, setEditingSponsor] = useState<WithDocId<Sponsor> | null>(null);
  const [spName, setSpName] = useState('');
  const [spCategoryId, setSpCategoryId] = useState('');
  const [spWebsite, setSpWebsite] = useState('');
  const [spLogoUrl, setSpLogoUrl] = useState('');
  const [spConfirmed, setSpConfirmed] = useState(false);
  const [spVisible, setSpVisible] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{ col: string; id: string; label: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [inq, cats, sp] = await Promise.all([
        listPartnershipInquiries(),
        listSponsorCategories(),
        listSponsors(),
      ]);
      setInquiries(inq);
      setCategories(cats);
      setSponsors(sp);
    } catch {
      setError('Unable to load sponsors and partnership records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveInquiry = async () => {
    if (!activeInquiry) return;
    setSaving(true);
    setFeedback(null);
    try {
      await adminUpdateInquiry(activeInquiry, inqStatus, inqNotes);
      setInquiries((prev) =>
        prev.map((i) =>
          i._docId === activeInquiry._docId
            ? { ...i, status: inqStatus, adminNotes: inqNotes.trim() || null }
            : i,
        ),
      );
      setActiveInquiry((prev) =>
        prev ? { ...prev, status: inqStatus, adminNotes: inqNotes.trim() || null } : null,
      );
      setFeedback(`Updated inquiry ${activeInquiry.referenceId}.`);
    } catch {
      setError('Failed to update partnership inquiry.');
    } finally {
      setSaving(false);
    }
  };

  const openCatEditor = (cat: WithDocId<SponsorCategory> | null) => {
    setEditingCat(cat);
    setCatSlug(cat?.slug ?? '');
    setCatName(cat?.name ?? { en: '' });
    setCatSortOrder(cat?.sortOrder ?? categories.length);
    setCatDrawerOpen(true);
  };

  const handleSaveCategory = async () => {
    const slug = (editingCat?.slug ?? toSlug(catSlug || catName.en || '')).trim();
    if (!slug || !catName.en?.trim()) {
      setError('Category slug and English name are required.');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await adminSaveSponsorCategory(slug, { name: catName, sortOrder: catSortOrder }, !editingCat);
      setCatDrawerOpen(false);
      setFeedback(`Saved sponsor category "${catName.en}".`);
      await loadData();
    } catch {
      setError('Failed to save sponsor category.');
    } finally {
      setSaving(false);
    }
  };

  const handleMoveCategory = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const a = categories[index];
    const b = categories[targetIdx];
    try {
      await Promise.all([
        adminSaveSponsorCategory(a.slug, { name: a.name, sortOrder: b.sortOrder }, false),
        adminSaveSponsorCategory(b.slug, { name: b.name, sortOrder: a.sortOrder }, false),
      ]);
      await loadData();
    } catch {
      setError('Failed to reorder categories.');
    }
  };

  const openSponsorEditor = (sp: WithDocId<Sponsor> | null) => {
    setEditingSponsor(sp);
    setSpName(sp?.name ?? '');
    setSpCategoryId(sp?.categoryId ?? categories[0]?.slug ?? '');
    setSpWebsite(sp?.websiteUrl ?? '');
    setSpLogoUrl(sp?.logoUrl ?? '');
    setSpConfirmed(sp?.isConfirmed ?? false);
    setSpVisible(sp?.isVisible ?? false);
    setSponsorDrawerOpen(true);
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setError(null);
    try {
      const url = await uploadSponsorLogo(file);
      setSpLogoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveSponsor = async () => {
    if (!spName.trim() || !spCategoryId.trim()) {
      setError('Organization name and category are required.');
      return;
    }
    if (spWebsite.trim() && !/^https:\/\/[^\s]+$/.test(spWebsite.trim())) {
      setError('Website URL must start with https://');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await adminSaveSponsor(editingSponsor?._docId ?? null, {
        name: spName.trim(),
        categoryId: spCategoryId.trim(),
        websiteUrl: spWebsite.trim() || null,
        logoUrl: spLogoUrl.trim() || null,
        isConfirmed: spConfirmed,
        isVisible: spConfirmed ? spVisible : false,
      });
      setSponsorDrawerOpen(false);
      setFeedback(`Saved sponsor "${spName.trim()}".`);
      await loadData();
    } catch {
      setError('Failed to save sponsor record.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await adminDeleteRecord(deleteTarget.col, deleteTarget.id, deleteTarget.label);
      setFeedback(`Deleted "${deleteTarget.label}".`);
      setDeleteTarget(null);
      await loadData();
    } catch {
      setError('Failed to delete record.');
    } finally {
      setSaving(false);
    }
  };

  const inquiryColumns: DataTableColumn<WithDocId<PartnershipInquiry>>[] = [
    { key: 'referenceId', label: 'Ref', sortValue: (i) => i.referenceId, render: (i) => <span className="font-mono text-xs text-ink-muted">{i.referenceId}</span> },
    {
      key: 'organizationName',
      label: 'Organization',
      sortValue: (i) => i.organizationName,
      render: (i) => (
        <div>
          <p className="font-medium text-ink">{i.organizationName}</p>
          <p className="text-xs text-ink-subtle">{i.contactPerson} &bull; {i.organizationType}</p>
        </div>
      ),
    },
    { key: 'category', label: 'Category', sortValue: (i) => i.partnershipCategory, render: (i) => i.partnershipCategory },
    { key: 'status', label: 'Status', sortValue: (i) => i.status, render: (i) => <StatusBadge value={i.status} /> },
    { key: 'createdAt', label: 'Date', render: (i) => <span className="text-xs text-ink-subtle">{formatShortDate(i.createdAt)}</span> },
  ];

  const sponsorColumns: DataTableColumn<WithDocId<Sponsor>>[] = [
    {
      key: 'name',
      label: 'Organization',
      sortValue: (s) => s.name,
      render: (s) => (
        <div className="flex items-center gap-3">
          {s.logoUrl ? (
            <img src={s.logoUrl} alt="" className="h-8 w-8 rounded border border-hairline bg-white object-contain p-0.5" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded border border-hairline bg-ivory text-[10px] font-semibold text-ink-subtle">
              {s.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-medium text-ink">{s.name}</p>
            <p className="text-xs text-ink-subtle">{categories.find((c) => c.slug === s.categoryId)?.name.en ?? s.categoryId}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'isConfirmed',
      label: 'Confirmed',
      render: (s) => <StatusBadge value={s.isConfirmed ? 'confirmed' : 'pending'} label={s.isConfirmed ? 'Confirmed' : 'Unconfirmed'} />,
    },
    {
      key: 'isVisible',
      label: 'Public Visibility',
      render: (s) => (
        <StatusBadge
          value={s.isVisible && s.isConfirmed ? 'published' : 'draft'}
          tone={s.isVisible && s.isConfirmed ? 'emerald' : 'neutral'}
          label={s.isVisible && s.isConfirmed ? 'Visible' : 'Hidden'}
        />
      ),
    },
    {
      key: 'actions',
      label: '',
      render: (s) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDeleteTarget({ col: COLLECTIONS.SPONSORS, id: s._docId, label: s.name });
          }}
          aria-label={`Delete ${s.name}`}
          className="rounded p-1.5 text-ink-subtle hover:bg-red-50 hover:text-red-700"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Sponsors & Partnerships"
        description="Review partnership inquiries, manage localized sponsor categories, and publish confirmed sponsors."
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-ivory-warm"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
            {tab === 'categories' && (
              <button
                type="button"
                onClick={() => openCatEditor(null)}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-deep"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Category
              </button>
            )}
            {tab === 'sponsors' && (
              <button
                type="button"
                onClick={() => openSponsorEditor(null)}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-deep"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Confirmed Sponsor
              </button>
            )}
          </>
        }
      />

      {feedback && (
        <AdminNoticeBanner tone="brand" icon={<Check className="h-4 w-4" />}>
          {feedback}
        </AdminNoticeBanner>
      )}
      {error && (
        <AdminNoticeBanner tone="red" icon={<AlertTriangle className="h-4 w-4" />}>
          {error}
        </AdminNoticeBanner>
      )}

      <div className="flex flex-wrap gap-2 border-b border-hairline pb-3" role="tablist">
        {(
          [
            { id: 'inquiries', label: 'Partnership Inquiries', count: inquiries.length },
            { id: 'categories', label: 'Sponsor Categories', count: categories.length },
            { id: 'sponsors', label: 'Confirmed Sponsors', count: sponsors.length },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === t.id
                ? 'bg-brand text-white'
                : 'border border-hairline bg-white text-ink-muted hover:bg-ivory-warm'
            }`}
          >
            {t.label}
            <span className={tab === t.id ? 'text-white/80' : 'text-ink-subtle'}>{t.count}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <AdminLoadingState label="Loading sponsors & inquiries..." />
      ) : tab === 'inquiries' ? (
        <DataTable
          rows={inquiries}
          columns={inquiryColumns}
          rowKey={(i) => i._docId}
          onRowClick={(i) => {
            setActiveInquiry(i);
            setInqStatus(i.status);
            setInqNotes(i.adminNotes ?? '');
          }}
          emptyTitle="No partnership inquiries yet"
          emptyDescription="Incoming sponsor and institutional inquiries will appear here."
        />
      ) : tab === 'categories' ? (
        <div className="divide-y divide-hairline rounded-xl border border-hairline bg-white">
          {categories.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-ink-subtle">No sponsor categories created yet.</p>
          ) : (
            categories.map((cat, idx) => (
              <div key={cat.slug} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{cat.name.en || cat.slug}</p>
                  <p className="font-mono text-[11px] text-ink-subtle">slug: {cat.slug} &bull; order: {cat.sortOrder}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void handleMoveCategory(idx, -1)}
                    aria-label="Move up"
                    className="rounded border border-hairline p-1.5 text-ink-muted hover:bg-ivory-warm disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === categories.length - 1}
                    onClick={() => void handleMoveCategory(idx, 1)}
                    aria-label="Move down"
                    className="rounded border border-hairline p-1.5 text-ink-muted hover:bg-ivory-warm disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openCatEditor(cat)}
                    className="rounded-md border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-ivory-warm"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <AdminNoticeBanner tone="amber" icon={<AlertTriangle className="h-4 w-4" />}>
            <strong>Only add organizations that have officially confirmed their partnership.</strong> Unconfirmed entries stay hidden from the public Partners page.
          </AdminNoticeBanner>
          <DataTable
            rows={sponsors}
            columns={sponsorColumns}
            rowKey={(s) => s._docId}
            onRowClick={openSponsorEditor}
            emptyTitle="No confirmed sponsors yet"
            emptyDescription="Public partner listings remain empty until officially confirmed organizations are added."
          />
        </div>
      )}

      {/* Inquiry Drawer */}
      <DetailDrawer
        open={Boolean(activeInquiry)}
        onClose={() => setActiveInquiry(null)}
        title={activeInquiry?.organizationName ?? ''}
        subtitle={activeInquiry ? `${activeInquiry.referenceId} • Submitted ${formatDateTime(activeInquiry.createdAt)}` : undefined}
        badge={activeInquiry ? <StatusBadge value={activeInquiry.status} /> : undefined}
      >
        {activeInquiry && (
          <div className="space-y-5">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DrawerField label="Contact Person" value={activeInquiry.contactPerson} />
              <DrawerField label="Designation" value={activeInquiry.designation} />
              <DrawerField label="Email" value={activeInquiry.email} />
              <DrawerField label="Phone" value={activeInquiry.phone} />
              <DrawerField label="Type" value={activeInquiry.organizationType} />
              <DrawerField label="Category" value={activeInquiry.partnershipCategory} />
              <div className="sm:col-span-2">
                <DrawerField label="Proposed Contribution" value={activeInquiry.proposedContribution || '—'} />
              </div>
              <div className="sm:col-span-2">
                <DrawerField
                  label="Message"
                  value={<p className="whitespace-pre-wrap rounded-lg border border-hairline bg-ivory/50 p-3 text-xs leading-relaxed">{activeInquiry.message}</p>}
                />
              </div>
            </dl>

            <div className="space-y-3 border-t border-hairline pt-4">
              <label htmlFor="inq-status" className="block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                Pipeline Status
              </label>
              <select
                id="inq-status"
                value={inqStatus}
                onChange={(e) => setInqStatus(e.target.value as PartnershipStatus)}
                className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm"
              >
                {INQUIRY_STATUSES.map((s) => (
                  <option key={s} value={s}>{s.replace('_', ' ')}</option>
                ))}
              </select>
              <label htmlFor="inq-notes" className="block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                Internal Notes
              </label>
              <textarea
                id="inq-notes"
                rows={3}
                value={inqNotes}
                onChange={(e) => setInqNotes(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveInquiry()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Inquiry Update
              </button>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Category Drawer */}
      <DetailDrawer
        open={catDrawerOpen}
        onClose={() => setCatDrawerOpen(false)}
        title={editingCat ? 'Edit Sponsor Category' : 'Add Sponsor Category'}
        wide
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Slug</label>
              <input
                type="text"
                disabled={Boolean(editingCat)}
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="hospitality-partners"
                className="w-full rounded-lg border border-hairline px-3 py-2 text-sm disabled:bg-ivory-warm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Sort Order</label>
              <input
                type="number"
                value={catSortOrder}
                onChange={(e) => setCatSortOrder(Number(e.target.value))}
                className="w-full rounded-lg border border-hairline px-3 py-2 text-sm"
              />
            </div>
          </div>
          <LocalizedFieldsEditor
            fields={[
              { key: 'catName', label: 'Category Name', value: catName, onChange: setCatName, requiredEn: true },
            ]}
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveCategory()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Category
          </button>
        </div>
      </DetailDrawer>

      {/* Sponsor Drawer */}
      <DetailDrawer
        open={sponsorDrawerOpen}
        onClose={() => setSponsorDrawerOpen(false)}
        title={editingSponsor ? 'Edit Sponsor' : 'Add Confirmed Sponsor'}
      >
        <div className="space-y-4">
          <AdminNoticeBanner tone="amber" icon={<AlertTriangle className="h-4 w-4" />}>
            Only add organizations that have officially confirmed their partnership.
          </AdminNoticeBanner>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Organization Name *</label>
            <input
              type="text"
              value={spName}
              onChange={(e) => setSpName(e.target.value)}
              className="w-full rounded-lg border border-hairline px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Category *</label>
            <select
              value={spCategoryId}
              onChange={(e) => setSpCategoryId(e.target.value)}
              className="w-full rounded-lg border border-hairline px-3 py-2 text-sm"
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name.en || c.slug}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Website URL (https://)</label>
            <input
              type="url"
              value={spWebsite}
              onChange={(e) => setSpWebsite(e.target.value)}
              placeholder="https://example.org"
              className="w-full rounded-lg border border-hairline px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Logo (PNG/JPEG/SVG/WebP, max 2 MB)</label>
            <div className="flex items-center gap-3">
              {spLogoUrl && (
                <img src={spLogoUrl} alt="" className="h-12 w-12 rounded-lg border border-hairline object-contain p-1" />
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-ivory-warm">
                {uploadingLogo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => void handleLogoUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={spConfirmed}
              onChange={(e) => setSpConfirmed(e.target.checked)}
              className="h-4 w-4 rounded border-hairline text-brand"
            />
            Officially confirmed partnership
          </label>
          <label className="flex items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              disabled={!spConfirmed}
              checked={spConfirmed && spVisible}
              onChange={(e) => setSpVisible(e.target.checked)}
              className="h-4 w-4 rounded border-hairline text-brand disabled:opacity-40"
            />
            Visible on public Partners page
          </label>
          <button
            type="button"
            disabled={saving || uploadingLogo}
            onClick={() => void handleSaveSponsor()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Sponsor
          </button>
        </div>
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        loading={saving}
        title="Delete Sponsor Record?"
        description={`Are you sure you want to permanently remove "${deleteTarget?.label}"?`}
        confirmLabel="Delete"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
