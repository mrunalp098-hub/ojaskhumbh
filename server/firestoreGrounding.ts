import fs from 'node:fs';
import path from 'node:path';
import type { GroundingData } from './ojasAiCore.ts';

interface FirestoreFieldValue {
  stringValue?: string;
  booleanValue?: boolean;
  timestampValue?: string;
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

interface CachedRawDocs {
  expiresAt: number;
  destDocs: FirestoreDocument[];
  eventDocs: FirestoreDocument[];
  facDocs: FirestoreDocument[];
}

const CACHE_TTL_MS = 60_000;
let cachedRaw: CachedRawDocs | null = null;

function readConfig(): { projectId: string; databaseId: string } | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (!raw.projectId || !raw.firestoreDatabaseId) return null;
    return { projectId: raw.projectId, databaseId: raw.firestoreDatabaseId };
  } catch {
    return null;
  }
}

function getLocalizedFromField(
  field: FirestoreFieldValue | undefined,
  language: string,
): string {
  const fields = field?.mapValue?.fields;
  if (!fields) return '';
  return (
    fields[language]?.stringValue ||
    fields.en?.stringValue ||
    Object.values(fields).find((v) => typeof v.stringValue === 'string')?.stringValue ||
    ''
  );
}

async function fetchCollection(
  baseUrl: string,
  collectionName: string,
  pageSize = 30,
): Promise<FirestoreDocument[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${baseUrl}/${collectionName}?pageSize=${pageSize}`, {
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { documents?: FirestoreDocument[] };
    return Array.isArray(json.documents) ? json.documents : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetches publicly readable Firestore content to ground OJAS AI responses:
 * - published destinations
 * - published events strictly where isOfficial === true
 * - published facilities strictly where isVerified === true
 */
export async function fetchGroundingData(language = 'en'): Promise<GroundingData> {
  const now = Date.now();
  let raw = cachedRaw && cachedRaw.expiresAt > now ? cachedRaw : null;

  if (!raw) {
    const config = readConfig();
    if (!config) {
      return { destinations: [], officialEvents: [], verifiedFacilities: [] };
    }

    const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId,
    )}/databases/${encodeURIComponent(config.databaseId)}/documents`;

    const [destDocs, eventDocs, facDocs] = await Promise.all([
      fetchCollection(baseUrl, 'destinations', 25),
      fetchCollection(baseUrl, 'events', 25),
      fetchCollection(baseUrl, 'facilities', 50),
    ]);

    raw = {
      expiresAt: now + CACHE_TTL_MS,
      destDocs,
      eventDocs,
      facDocs,
    };
    cachedRaw = raw;
  }

  const destinations = raw.destDocs
    .filter((d) => d.fields?.isPublished?.booleanValue === true)
    .map((d) => ({
      slug: d.fields?.slug?.stringValue ?? '',
      name: getLocalizedFromField(d.fields?.name, language),
      description: getLocalizedFromField(d.fields?.description, language),
      category: d.fields?.category?.stringValue,
    }))
    .filter((d) => d.slug && d.name);

  const officialEvents = raw.eventDocs
    .filter(
      (d) =>
        d.fields?.isPublished?.booleanValue === true &&
        d.fields?.isOfficial?.booleanValue === true,
    )
    .map((d) => ({
      slug: d.fields?.slug?.stringValue ?? '',
      title: getLocalizedFromField(d.fields?.title, language),
      startDate: d.fields?.startDate?.timestampValue,
      sourceUrl: d.fields?.sourceUrl?.stringValue,
    }))
    .filter((e) => e.slug && e.title);

  const verifiedFacilities = raw.facDocs
    .filter(
      (d) =>
        d.fields?.isPublished?.booleanValue === true &&
        d.fields?.isVerified?.booleanValue === true,
    )
    .map((d) => ({
      id: d.fields?.id?.stringValue ?? '',
      category: d.fields?.category?.stringValue ?? 'information_centre',
      name: getLocalizedFromField(d.fields?.name, language),
      address: d.fields?.address?.stringValue,
    }))
    .filter((f) => f.id && f.name);

  return { destinations, officialEvents, verifiedFacilities };
}
