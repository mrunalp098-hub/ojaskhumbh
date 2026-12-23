import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  AlertTriangle,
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
import { DetailDrawer } from '../../components/admin/DetailDrawer';
import { FacilitiesCsvImportModal } from '../../components/admin/FacilitiesCsvImportModal';
import { LocalizedFieldsEditor } from '../../components/admin/LocalizedFieldsEditor';
import { PublishBadge, VerifiedBadge } from '../../components/admin/StatusBadge';
import { TranslationsManagerPanel } from '../../components/admin/TranslationsManagerPanel';
import {
  adminDeleteRecord,
  adminSaveAnnouncement,
  adminSaveCulturalGuide,
  adminSaveDestination,
  adminSaveEmergencyContact,
  adminSaveEvent,
  adminSaveFacility,
  adminSaveFaq,
  listAnnouncements,
  listCulturalGuides,
  listDestinations,
  listEmergencyContacts,
  listEvents,
  listFacilities,
  listFaqs,
  listTranslations,
  type WithDocId,
} from '../../lib/adminRepository';
import { uploadDestinationImage } from '../../lib/adminStorage';
import {
  COLLECTIONS,
  FacilityCategory,
  type Announcement,
  type CulturalGuideEntry,
  type Destination,
  type EmergencyContact,
  type EventRecord,
  type Facility,
  type FaqEntry,
  type LocalizedTextMap,
  type TranslationEntry,
} from '../../types/database';
import { formatShortDate, toDateMs, toSlug } from '../../utils/adminUtils';

type ContentTab =
  | 'destinations'
  | 'events'
  | 'facilities'
  | 'emergency'
  | 'announcements'
  | 'faqs'
  | 'guides'
  | 'translations';

function toDateInputValue(val: unknown): string {
  const ms = toDateMs(val);
  if (!ms) return '';
  return new Date(ms).toISOString().slice(0, 16);
}

function fromDateTimeInput(val: string): Timestamp | null {
  if (!val) return null;
  const ms = Date.parse(val);
  if (Number.isNaN(ms)) return null;
  return Timestamp.fromMillis(ms);
}

function parseOptionalNumber(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function AdminContentPage() {
  const [tab, setTab] = useState<ContentTab>('destinations');
  const [destinations, setDestinations] = useState<WithDocId<Destination>[]>([]);
  const [events, setEvents] = useState<WithDocId<EventRecord>[]>([]);
  const [facilities, setFacilities] = useState<WithDocId<Facility>[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<WithDocId<EmergencyContact>[]>([]);
  const [announcements, setAnnouncements] = useState<WithDocId<Announcement>[]>([]);
  const [faqs, setFaqs] = useState<WithDocId<FaqEntry>[]>([]);
  const [guides, setGuides] = useState<WithDocId<CulturalGuideEntry>[]>([]);
  const [translations, setTranslations] = useState<WithDocId<TranslationEntry>[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ col: string; id: string; label: string } | null>(null);

  // Generic Drawer state per entity
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Shared editor state
  const [slugOrId, setSlugOrId] = useState('');
  const [primaryText, setPrimaryText] = useState<LocalizedTextMap>({ en: '' });
  const [secondaryText, setSecondaryText] = useState<LocalizedTextMap>({ en: '' });
  const [categoryField, setCategoryField] = useState('');
  const [locationField, setLocationField] = useState('');
  const [addressField, setAddressField] = useState('');
  const [phoneField, setPhoneField] = useState('');
  const [latField, setLatField] = useState('');
  const [lngField, setLngField] = useState('');
  const [imageUrlField, setImageUrlField] = useState('');
  const [startDateField, setStartDateField] = useState('');
  const [endDateField, setEndDateField] = useState('');
  const [sortOrderField, setSortOrderField] = useState(0);
  const [isOfficialField, setIsOfficialField] = useState(false);
  const [isVerifiedField, setIsVerifiedField] = useState(false);
  const [sourceUrlField, setSourceUrlField] = useState('');
  const [isPublishedField, setIsPublishedField] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, ev, f, em, ann, fq, gd, tr] = await Promise.all([
        listDestinations(),
        listEvents(),
        listFacilities(),
        listEmergencyContacts(),
        listAnnouncements(),
        listFaqs(),
        listCulturalGuides(),
        listTranslations(),
      ]);
      setDestinations(d);
      setEvents(ev);
      setFacilities(f);
      setEmergencyContacts(em);
      setAnnouncements(ann);
      setFaqs(fq);
      setGuides(gd);
      setTranslations(tr);
    } catch {
      setError('Unable to load content collections.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetEditor = () => {
    setEditingId(null);
    setSlugOrId('');
    setPrimaryText({ en: '' });
    setSecondaryText({ en: '' });
    setCategoryField(tab === 'facilities' ? FacilityCategory.HOSPITAL : '');
    setLocationField('');
    setAddressField('');
    setPhoneField('');
    setLatField('');
    setLngField('');
    setImageUrlField('');
    setStartDateField('');
    setEndDateField('');
    setSortOrderField(0);
    setIsOfficialField(false);
    setIsVerifiedField(false);
    setSourceUrlField('');
    setIsPublishedField(false);
    setError(null);
  };

  const openNewEditor = () => {
    resetEditor();
    setDrawerOpen(true);
  };

  const openDestination = (d: WithDocId<Destination>) => {
    resetEditor();
    setEditingId(d.slug);
    setSlugOrId(d.slug);
    setPrimaryText(d.name ?? { en: '' });
    setSecondaryText(d.description ?? { en: '' });
    setCategoryField(d.category ?? '');
    setAddressField(d.address ?? '');
    setLatField(d.latitude !== null && d.latitude !== undefined ? String(d.latitude) : '');
    setLngField(d.longitude !== null && d.longitude !== undefined ? String(d.longitude) : '');
    setImageUrlField(d.imageUrl ?? '');
    setIsVerifiedField(Boolean(d.isVerified));
    setSourceUrlField(d.sourceUrl ?? '');
    setIsPublishedField(d.isPublished);
    setDrawerOpen(true);
  };

  const openEvent = (ev: WithDocId<EventRecord>) => {
    resetEditor();
    setEditingId(ev.slug);
    setSlugOrId(ev.slug);
    setPrimaryText(ev.title ?? { en: '' });
    setSecondaryText(ev.description ?? { en: '' });
    setLocationField(ev.location ?? '');
    setStartDateField(toDateInputValue(ev.startDate));
    setEndDateField(toDateInputValue(ev.endDate));
    setIsOfficialField(ev.isOfficial);
    setIsVerifiedField(Boolean(ev.isVerified));
    setSourceUrlField(ev.sourceUrl ?? '');
    setIsPublishedField(ev.isPublished);
    setDrawerOpen(true);
  };

  const openFacility = (f: WithDocId<Facility>) => {
    resetEditor();
    setEditingId(f.id);
    setSlugOrId(f.id);
    setCategoryField(f.category);
    setPrimaryText(f.name ?? { en: '' });
    setSecondaryText(f.description ?? { en: '' });
    setAddressField(f.address ?? '');
    setPhoneField(f.phone ?? '');
    setLatField(f.latitude !== null && f.latitude !== undefined ? String(f.latitude) : '');
    setLngField(f.longitude !== null && f.longitude !== undefined ? String(f.longitude) : '');
    setIsVerifiedField(f.isVerified);
    setSourceUrlField(f.sourceUrl ?? '');
    setIsPublishedField(f.isPublished);
    setDrawerOpen(true);
  };

  const openEmergency = (em: WithDocId<EmergencyContact>) => {
    resetEditor();
    setEditingId(em.id);
    setSlugOrId(em.id);
    setPrimaryText(em.label ?? { en: '' });
    setPhoneField(em.phone);
    setSortOrderField(em.sortOrder);
    setIsVerifiedField(em.isVerified);
    setSourceUrlField(em.sourceUrl ?? '');
    setIsPublishedField(em.isPublished);
    setDrawerOpen(true);
  };

  const openAnnouncement = (ann: WithDocId<Announcement>) => {
    resetEditor();
    setEditingId(ann._docId);
    setPrimaryText(ann.title ?? { en: '' });
    setSecondaryText(ann.body ?? { en: '' });
    setStartDateField(toDateInputValue(ann.publishedAt));
    setIsPublishedField(ann.isPublished);
    setDrawerOpen(true);
  };

  const openFaq = (faq: WithDocId<FaqEntry>) => {
    resetEditor();
    setEditingId(faq._docId);
    setPrimaryText(faq.question ?? { en: '' });
    setSecondaryText(faq.answer ?? { en: '' });
    setCategoryField(faq.category ?? '');
    setSortOrderField(faq.sortOrder);
    setIsPublishedField(faq.isPublished);
    setDrawerOpen(true);
  };

  const openGuide = (g: WithDocId<CulturalGuideEntry>) => {
    resetEditor();
    setEditingId(g._docId);
    setPrimaryText(g.title ?? { en: '' });
    setSecondaryText(g.body ?? { en: '' });
    setCategoryField(g.section ?? '');
    setSortOrderField(g.sortOrder);
    setIsPublishedField(g.isPublished);
    setDrawerOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const url = await uploadDestinationImage(file);
      setImageUrlField(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    setFeedback(null);

    if (!primaryText.en?.trim()) {
      setError('English primary text is required.');
      return;
    }

    const srcUrl = sourceUrlField.trim();
    if (srcUrl && !/^https:\/\/[^\s]+$/.test(srcUrl)) {
      setError('Source URL must start with https://');
      return;
    }

    if ((tab === 'facilities' && isVerifiedField) || (tab === 'events' && isOfficialField)) {
      if (!srcUrl) {
        setError('A verified https:// source URL is required when marking an item as official or verified.');
        return;
      }
    }

    setSaving(true);
    try {
      const isNew = !editingId;
      const derivedId = (editingId ?? toSlug(slugOrId || primaryText.en)).trim();

      if (tab === 'destinations') {
        await adminSaveDestination(
          derivedId,
          {
            name: primaryText,
            description: secondaryText,
            category: categoryField || null,
            address: addressField || null,
            latitude: parseOptionalNumber(latField),
            longitude: parseOptionalNumber(lngField),
            imageUrl: imageUrlField || null,
            isVerified: isVerifiedField,
            sourceUrl: srcUrl || null,
            isPublished: isPublishedField,
          },
          isNew,
        );
      } else if (tab === 'events') {
        await adminSaveEvent(
          derivedId,
          {
            title: primaryText,
            description: secondaryText,
            location: locationField || null,
            startDate: fromDateTimeInput(startDateField),
            endDate: fromDateTimeInput(endDateField),
            isOfficial: isOfficialField,
            isVerified: isVerifiedField,
            sourceUrl: srcUrl || null,
            isPublished: isPublishedField,
          },
          isNew,
        );
      } else if (tab === 'facilities') {
        await adminSaveFacility(
          derivedId,
          {
            category: (categoryField || FacilityCategory.INFORMATION_CENTRE) as FacilityCategory,
            name: primaryText,
            description: secondaryText,
            address: addressField || null,
            phone: phoneField || null,
            latitude: parseOptionalNumber(latField),
            longitude: parseOptionalNumber(lngField),
            isVerified: isVerifiedField,
            sourceUrl: srcUrl || null,
            isPublished: isPublishedField,
          },
          isNew,
        );
      } else if (tab === 'emergency') {
        if (!phoneField.trim()) {
          setError('Phone number is required for emergency contacts.');
          setSaving(false);
          return;
        }
        await adminSaveEmergencyContact(
          derivedId,
          {
            label: primaryText,
            phone: phoneField.trim(),
            sortOrder: sortOrderField,
            isVerified: isVerifiedField,
            sourceUrl: srcUrl || null,
            isPublished: isPublishedField,
          },
          isNew,
        );
      } else if (tab === 'announcements') {
        await adminSaveAnnouncement(editingId, {
          title: primaryText,
          body: secondaryText,
          isPublished: isPublishedField,
          publishedAt: fromDateTimeInput(startDateField),
        });
      } else if (tab === 'faqs') {
        await adminSaveFaq(editingId, {
          question: primaryText,
          answer: secondaryText,
          category: categoryField || null,
          sortOrder: sortOrderField,
          isPublished: isPublishedField,
        });
      } else if (tab === 'guides') {
        await adminSaveCulturalGuide(editingId, {
          title: primaryText,
          body: secondaryText,
          section: categoryField || null,
          sortOrder: sortOrderField,
          isPublished: isPublishedField,
        });
      }

      setDrawerOpen(false);
      setFeedback(`Saved "${primaryText.en}". Audit log recorded.`);
      await loadData();
    } catch {
      setError('Failed to save content. Check required fields and Firestore rules.');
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

  const deleteBtn = (col: string, id: string, label: string) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setDeleteTarget({ col, id, label });
      }}
      aria-label={`Delete ${label}`}
      className="rounded p-1.5 text-ink-subtle hover:bg-red-50 hover:text-red-700"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );

  const tabs: { id: ContentTab; label: string; count?: number }[] = [
    { id: 'destinations', label: 'Destinations', count: destinations.length },
    { id: 'events', label: 'Events & Snan Dates', count: events.length },
    { id: 'facilities', label: 'Facilities', count: facilities.length },
    { id: 'emergency', label: 'Emergency Contacts', count: emergencyContacts.length },
    { id: 'announcements', label: 'Announcements', count: announcements.length },
    { id: 'faqs', label: 'FAQs', count: faqs.length },
    { id: 'guides', label: 'Cultural Guides', count: guides.length },
    { id: 'translations', label: 'Translations Manager' },
  ];

  const destinationCols: DataTableColumn<WithDocId<Destination>>[] = [
    { key: 'name', label: 'Destination', sortValue: (d) => d.name.en ?? d.slug, render: (d) => <div><p className="font-medium">{d.name.en || d.slug}</p><p className="font-mono text-[11px] text-ink-subtle">{d.slug}</p></div> },
    { key: 'category', label: 'Category', render: (d) => d.category || '—' },
    { key: 'verified', label: 'Verification', render: (d) => <VerifiedBadge isVerified={Boolean(d.isVerified)} sourceUrl={d.sourceUrl} /> },
    { key: 'status', label: 'Status', render: (d) => <PublishBadge isPublished={d.isPublished} /> },
    { key: 'del', label: '', render: (d) => deleteBtn(COLLECTIONS.DESTINATIONS, d._docId, d.name.en || d.slug) },
  ];

  const eventCols: DataTableColumn<WithDocId<EventRecord>>[] = [
    { key: 'title', label: 'Event', sortValue: (e) => e.title.en ?? e.slug, render: (e) => <div><p className="font-medium">{e.title.en || e.slug}</p><p className="text-xs text-ink-subtle">{e.location || 'Location TBD'}</p></div> },
    { key: 'date', label: 'Start Date', render: (e) => <span className="text-xs text-ink-muted">{formatShortDate(e.startDate)}</span> },
    { key: 'official', label: 'Official', render: (e) => <VerifiedBadge isVerified={e.isOfficial} sourceUrl={e.sourceUrl} /> },
    { key: 'status', label: 'Status', render: (e) => <PublishBadge isPublished={e.isPublished} /> },
    { key: 'del', label: '', render: (e) => deleteBtn(COLLECTIONS.EVENTS, e._docId, e.title.en || e.slug) },
  ];

  const facilityCols: DataTableColumn<WithDocId<Facility>>[] = [
    { key: 'name', label: 'Facility', sortValue: (f) => f.name.en ?? f.id, render: (f) => <div><p className="font-medium">{f.name.en || f.id}</p><p className="text-xs text-ink-subtle">{f.category}</p></div> },
    { key: 'phone', label: 'Phone', render: (f) => <span className="font-mono text-xs text-ink-muted">{f.phone || '—'}</span> },
    { key: 'verified', label: 'Verification', render: (f) => <VerifiedBadge isVerified={f.isVerified} sourceUrl={f.sourceUrl} /> },
    { key: 'status', label: 'Status', render: (f) => <PublishBadge isPublished={f.isPublished} /> },
    { key: 'del', label: '', render: (f) => deleteBtn(COLLECTIONS.FACILITIES, f._docId, f.name.en || f.id) },
  ];

  const emergencyCols: DataTableColumn<WithDocId<EmergencyContact>>[] = [
    { key: 'label', label: 'Label', sortValue: (c) => c.sortOrder, render: (c) => c.label.en || c.id },
    { key: 'phone', label: 'Phone', render: (c) => <span className="font-mono font-medium">{c.phone}</span> },
    { key: 'verified', label: 'Verification', render: (c) => <VerifiedBadge isVerified={c.isVerified} sourceUrl={c.sourceUrl} /> },
    { key: 'status', label: 'Status', render: (c) => <PublishBadge isPublished={c.isPublished} /> },
    { key: 'del', label: '', render: (c) => deleteBtn(COLLECTIONS.EMERGENCY_CONTACTS, c._docId, c.label.en || c.id) },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Content & Localization"
        description="Manage visitor-facing content across all 22 languages, verify official sources, and review translation coverage."
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-ivory-warm"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            {tab === 'facilities' && (
              <button
                type="button"
                onClick={() => setCsvModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-brand/30 bg-white px-3.5 py-2 text-xs font-medium text-brand hover:bg-brand/[0.04]"
              >
                <Upload className="h-3.5 w-3.5" />
                Bulk Import CSV
              </button>
            )}
            {tab !== 'translations' && (
              <button
                type="button"
                onClick={openNewEditor}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-deep"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Entry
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
      {error && !drawerOpen && (
        <AdminNoticeBanner tone="red" icon={<AlertTriangle className="h-4 w-4" />}>
          {error}
        </AdminNoticeBanner>
      )}

      <div className="flex flex-wrap gap-2 border-b border-hairline pb-3" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              tab === t.id
                ? 'bg-brand text-white'
                : 'border border-hairline bg-white text-ink-muted hover:bg-ivory-warm'
            }`}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={tab === t.id ? 'text-white/80' : 'text-ink-subtle'}>{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <AdminLoadingState label="Loading content..." />
      ) : tab === 'destinations' ? (
        <DataTable rows={destinations} columns={destinationCols} rowKey={(d) => d._docId} onRowClick={openDestination} />
      ) : tab === 'events' ? (
        <DataTable rows={events} columns={eventCols} rowKey={(e) => e._docId} onRowClick={openEvent} />
      ) : tab === 'facilities' ? (
        <DataTable rows={facilities} columns={facilityCols} rowKey={(f) => f._docId} onRowClick={openFacility} />
      ) : tab === 'emergency' ? (
        <div className="space-y-4">
          <AdminNoticeBanner tone="amber" icon={<AlertTriangle className="h-4 w-4" />}>
            Verify every emergency number directly with official government or district authority sources before publishing.
          </AdminNoticeBanner>
          <DataTable rows={emergencyContacts} columns={emergencyCols} rowKey={(c) => c._docId} onRowClick={openEmergency} />
        </div>
      ) : tab === 'announcements' ? (
        <DataTable
          rows={announcements}
          rowKey={(a) => a._docId}
          onRowClick={openAnnouncement}
          columns={[
            { key: 'title', label: 'Announcement', render: (a) => a.title.en || 'Untitled' },
            { key: 'publishedAt', label: 'Scheduled / Published', render: (a) => formatShortDate(a.publishedAt) },
            { key: 'status', label: 'Status', render: (a) => <PublishBadge isPublished={a.isPublished} /> },
            { key: 'del', label: '', render: (a) => deleteBtn(COLLECTIONS.ANNOUNCEMENTS, a._docId, a.title.en || 'Announcement') },
          ]}
        />
      ) : tab === 'faqs' ? (
        <DataTable
          rows={faqs}
          rowKey={(f) => f._docId}
          onRowClick={openFaq}
          columns={[
            { key: 'question', label: 'Question', render: (f) => f.question.en || 'Untitled' },
            { key: 'category', label: 'Category', render: (f) => f.category || 'General' },
            { key: 'sortOrder', label: 'Order', render: (f) => f.sortOrder },
            { key: 'status', label: 'Status', render: (f) => <PublishBadge isPublished={f.isPublished} /> },
            { key: 'del', label: '', render: (f) => deleteBtn(COLLECTIONS.FAQS, f._docId, f.question.en || 'FAQ') },
          ]}
        />
      ) : tab === 'guides' ? (
        <DataTable
          rows={guides}
          rowKey={(g) => g._docId}
          onRowClick={openGuide}
          columns={[
            { key: 'title', label: 'Guide Section', render: (g) => g.title.en || 'Untitled' },
            { key: 'section', label: 'Group', render: (g) => g.section || 'General' },
            { key: 'sortOrder', label: 'Order', render: (g) => g.sortOrder },
            { key: 'status', label: 'Status', render: (g) => <PublishBadge isPublished={g.isPublished} /> },
            { key: 'del', label: '', render: (g) => deleteBtn(COLLECTIONS.CULTURAL_GUIDES, g._docId, g.title.en || 'Guide') },
          ]}
        />
      ) : (
        <TranslationsManagerPanel overrides={translations} onOverrideSaved={() => void loadData()} />
      )}

      {/* Editor Drawer */}
      <DetailDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? `Edit ${tab.slice(0, -1)}` : `New ${tab.slice(0, -1)}`}
        wide
      >
        <div className="space-y-5">
          {error && (
            <AdminNoticeBanner tone="red" icon={<AlertTriangle className="h-4 w-4" />}>
              {error}
            </AdminNoticeBanner>
          )}

          {(tab === 'destinations' || tab === 'events' || tab === 'facilities' || tab === 'emergency') && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                {tab === 'destinations' || tab === 'events' ? 'Slug (auto-generated if blank)' : 'Document ID (auto-generated if blank)'}
              </label>
              <input
                type="text"
                disabled={Boolean(editingId)}
                value={slugOrId}
                onChange={(e) => setSlugOrId(e.target.value)}
                className="w-full rounded-lg border border-hairline px-3 py-2 font-mono text-xs disabled:bg-ivory-warm"
              />
            </div>
          )}

          {tab === 'facilities' && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Category *</label>
              <select
                value={categoryField}
                onChange={(e) => setCategoryField(e.target.value)}
                className="w-full rounded-lg border border-hairline px-3 py-2 text-sm"
              >
                {Object.values(FacilityCategory).map((c) => (
                  <option key={c} value={c}>{c.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
          )}

          {(tab === 'destinations' || tab === 'faqs' || tab === 'guides') && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                {tab === 'guides' ? 'Section' : 'Category'}
              </label>
              <input
                type="text"
                value={categoryField}
                onChange={(e) => setCategoryField(e.target.value)}
                className="w-full rounded-lg border border-hairline px-3 py-2 text-sm"
              />
            </div>
          )}

          {tab === 'events' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Location</label>
                <input type="text" value={locationField} onChange={(e) => setLocationField(e.target.value)} className="w-full rounded-lg border border-hairline px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Start Date/Time</label>
                <input type="datetime-local" value={startDateField} onChange={(e) => setStartDateField(e.target.value)} className="w-full rounded-lg border border-hairline px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">End Date/Time</label>
                <input type="datetime-local" value={endDateField} onChange={(e) => setEndDateField(e.target.value)} className="w-full rounded-lg border border-hairline px-3 py-2 text-xs" />
              </div>
            </div>
          )}

          {tab === 'announcements' && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Schedule / Publish Date</label>
              <input type="datetime-local" value={startDateField} onChange={(e) => setStartDateField(e.target.value)} className="w-full rounded-lg border border-hairline px-3 py-2 text-sm" />
            </div>
          )}

          {(tab === 'destinations' || tab === 'facilities') && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Latitude</label>
                <input type="text" value={latField} onChange={(e) => setLatField(e.target.value)} placeholder="19.9975" className="w-full rounded-lg border border-hairline px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Longitude</label>
                <input type="text" value={lngField} onChange={(e) => setLngField(e.target.value)} placeholder="73.7898" className="w-full rounded-lg border border-hairline px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Address</label>
                <input type="text" value={addressField} onChange={(e) => setAddressField(e.target.value)} className="w-full rounded-lg border border-hairline px-3 py-2 text-sm" />
              </div>
            </div>
          )}

          {(tab === 'facilities' || tab === 'emergency') && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                Phone Number {tab === 'emergency' ? '*' : ''}
              </label>
              <input type="text" value={phoneField} onChange={(e) => setPhoneField(e.target.value)} className="w-full rounded-lg border border-hairline px-3 py-2 font-mono text-sm" />
            </div>
          )}

          {(tab === 'emergency' || tab === 'faqs' || tab === 'guides') && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Sort Order</label>
              <input type="number" value={sortOrderField} onChange={(e) => setSortOrderField(Number(e.target.value))} className="w-32 rounded-lg border border-hairline px-3 py-2 text-sm" />
            </div>
          )}

          {tab === 'destinations' && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Cover Image (PNG/JPEG/WebP, max 5 MB)</label>
              <div className="flex items-center gap-3">
                {imageUrlField && <img src={imageUrlField} alt="" className="h-14 w-20 rounded-lg border border-hairline object-cover" />}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-white px-3 py-2 text-xs font-medium text-ink hover:bg-ivory-warm">
                  {uploadingImage ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {uploadingImage ? 'Uploading...' : 'Upload Image'}
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleImageUpload(e)} className="sr-only" />
                </label>
              </div>
            </div>
          )}

          <LocalizedFieldsEditor
            fields={
              tab === 'emergency'
                ? [{ key: 'label', label: 'Contact Label', value: primaryText, onChange: setPrimaryText, requiredEn: true }]
                : [
                    {
                      key: 'primary',
                      label: tab === 'faqs' ? 'Question' : tab === 'destinations' || tab === 'facilities' ? 'Name' : 'Title',
                      value: primaryText,
                      onChange: setPrimaryText,
                      requiredEn: true,
                    },
                    {
                      key: 'secondary',
                      label: tab === 'faqs' ? 'Answer' : tab === 'announcements' || tab === 'guides' ? 'Body' : 'Description',
                      value: secondaryText,
                      onChange: setSecondaryText,
                      multiline: true,
                    },
                  ]
            }
          />

          {(tab === 'destinations' || tab === 'events' || tab === 'facilities' || tab === 'emergency') && (
            <div className="space-y-3 rounded-lg border border-hairline bg-ivory/40 p-4">
              {tab === 'events' && (
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={isOfficialField} onChange={(e) => setIsOfficialField(e.target.checked)} className="h-4 w-4 rounded border-hairline text-brand" />
                  Official event / Snan date (requires https:// source URL)
                </label>
              )}
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={isVerifiedField} onChange={(e) => setIsVerifiedField(e.target.checked)} className="h-4 w-4 rounded border-hairline text-brand" />
                Verified against official source{tab === 'facilities' ? ' (requires https:// source URL)' : ''}
              </label>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-subtle">Source URL (https://)</label>
                <input
                  type="url"
                  value={sourceUrlField}
                  onChange={(e) => setSourceUrlField(e.target.value)}
                  placeholder="https://official-source.gov.in"
                  className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <label className="flex items-center gap-2.5 text-sm font-medium text-ink">
            <input type="checkbox" checked={isPublishedField} onChange={(e) => setIsPublishedField(e.target.checked)} className="h-4 w-4 rounded border-hairline text-brand" />
            Published (visible on the public OjasKumbh 360 website)
          </label>

          <button
            type="button"
            disabled={saving || uploadingImage}
            onClick={() => void handleSave()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Changes
          </button>
        </div>
      </DetailDrawer>

      <FacilitiesCsvImportModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        onImported={(count) => {
          setFeedback(`Imported ${count} valid facility record(s). Audit log recorded.`);
          void loadData();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        loading={saving}
        title="Delete Content Record?"
        description={`Are you sure you want to permanently remove "${deleteTarget?.label}"? This action is recorded in the audit log.`}
        confirmLabel="Delete"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {!loading && error && tab === 'translations' && (
        <AdminErrorState message={error} onRetry={() => void loadData()} />
      )}
    </div>
  );
}
