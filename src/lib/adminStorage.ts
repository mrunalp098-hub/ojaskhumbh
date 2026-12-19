import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase';
import { validateSponsorLogoFile } from './validation';

const ALLOWED_DEST_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const MAX_DEST_IMAGE_BYTES = 5 * 1024 * 1024;

function sanitizeFilename(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(0, 64) || 'upload';
}

export async function uploadSponsorLogo(file: File): Promise<string> {
  if (!validateSponsorLogoFile({ type: file.type, size: file.size })) {
    throw new Error('Logo must be a PNG, JPEG, SVG, or WebP file up to 2 MB.');
  }
  const safeName = sanitizeFilename(file.name);
  const objectRef = ref(storage, `sponsor-logos/${globalThis.crypto.randomUUID()}-${safeName}`);
  await uploadBytes(objectRef, file, { contentType: file.type });
  return getDownloadURL(objectRef);
}

export async function uploadDestinationImage(file: File): Promise<string> {
  if (!ALLOWED_DEST_IMAGE_TYPES.has(file.type.toLowerCase()) || file.size === 0 || file.size > MAX_DEST_IMAGE_BYTES) {
    throw new Error('Image must be a PNG, JPEG, or WebP file up to 5 MB.');
  }
  const safeName = sanitizeFilename(file.name);
  const objectRef = ref(storage, `destinations/${globalThis.crypto.randomUUID()}-${safeName}`);
  await uploadBytes(objectRef, file, { contentType: file.type });
  return getDownloadURL(objectRef);
}
