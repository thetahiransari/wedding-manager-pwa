import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Storage } from '@google-cloud/storage';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../data/uploads');
const GCS_BUCKET = (process.env.GCS_BUCKET || '').trim();

let storageClient = null;
if (GCS_BUCKET) {
  storageClient = new Storage();
} else {
  fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
}

export const mediaMode = GCS_BUCKET ? 'gcs' : 'local';

function safeFileName(name) {
  return String(name || `photo-${Date.now()}.jpg`)
    .replace(/[^\w.\-]/g, '_')
    .slice(-100);
}

export async function uploadPhotoBuffer({ buffer, mimeType, originalName, eventTag }) {
  const folder = String(eventTag || 'General').replace(/[^a-zA-Z0-9_-]/g, '');
  const objectName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeFileName(originalName)}`;

  if (GCS_BUCKET && storageClient) {
    const bucket = storageClient.bucket(GCS_BUCKET);
    const file = bucket.file(objectName);
    await file.save(buffer, {
      contentType: mimeType || 'image/jpeg',
      resumable: false,
      metadata: {
        cacheControl: 'public, max-age=31536000',
      },
    });
    const publicBase = process.env.GCS_PUBLIC_BASE_URL || `https://storage.googleapis.com/${GCS_BUCKET}`;
    return {
      url: `${publicBase}/${objectName}`,
      objectKey: objectName,
      fileName: safeFileName(originalName),
    };
  }

  // Local fallback for dev without GCS_BUCKET
  const localPath = path.join(LOCAL_UPLOADS_DIR, objectName);
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, buffer);
  return {
    url: `/uploads/${objectName}`,
    objectKey: objectName,
    fileName: safeFileName(originalName),
  };
}

export async function deletePhotoObject(objectKey) {
  if (!objectKey) return;
  try {
    if (GCS_BUCKET && storageClient) {
      await storageClient.bucket(GCS_BUCKET).file(objectKey).delete({ ignoreNotFound: true });
      return;
    }
    const localPath = path.join(LOCAL_UPLOADS_DIR, objectKey);
    if (fs.existsSync(localPath)) fs.unlinkSync(localPath);
  } catch (err) {
    console.warn('[media] delete warning:', err.message);
  }
}

export { LOCAL_UPLOADS_DIR };
