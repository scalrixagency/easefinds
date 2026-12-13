import { supabaseClient } from '../lib/supabaseClient';
import { adminFetch } from './api';

export const PRODUCT_MEDIA_BUCKET = 'product-media';
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25MB
const DIRECT_JSON_UPLOAD_LIMIT = 2.2 * 1024 * 1024; // Keep well below Vercel 4.5MB limit after base64 expansion

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

export function inferMediaTypeFromFile(file: File): 'image' | 'video' | null {
  const mime = (file.type || '').toLowerCase();
  if (ALLOWED_IMAGE_MIMES.has(mime)) return 'image';
  if (ALLOWED_VIDEO_MIMES.has(mime)) return 'video';

  const lowerName = file.name.toLowerCase();
  if (/\.(jpe?g|png|webp|gif|avif)$/.test(lowerName)) return 'image';
  if (/\.(mp4|webm|mov)$/.test(lowerName)) return 'video';
  return null;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file for upload.'));
    reader.readAsDataURL(file);
  });
}

function sanitizeFilename(name: string): string {
  const extMatch = name.match(/\.[a-zA-Z0-9]+$/);
  const ext = extMatch ? extMatch[0].toLowerCase() : '.bin';
  const base = name
    .replace(/\.[a-zA-Z0-9]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'media'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`;
}

export async function uploadProductMediaFile(
  file: File,
  folder = 'products'
): Promise<{ publicUrl: string; mediaType: 'image' | 'video' }> {
  const mediaType = inferMediaTypeFromFile(file);
  if (!mediaType) {
    throw new Error(
      'Unsupported file format. Please upload JPG, PNG, WebP, GIF, MP4, or WebM.'
    );
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File must be smaller than 25 MB.');
  }

  // Path A: Small/standard images via authenticated admin API (uses Service Role -> guaranteed bucket & RLS)
  if (file.size <= DIRECT_JSON_UPLOAD_LIMIT) {
    try {
      const base64 = await readFileAsBase64(file);
      const res = await adminFetch<{ publicUrl: string }>('/api/admin/upload', {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
          folder,
          base64,
        }),
      });
      if (res.publicUrl) {
        return { publicUrl: res.publicUrl, mediaType };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const canFallback =
        msg.startsWith('Unexpected server response') ||
        msg.includes('Failed to fetch') ||
        msg.includes('503');
      if (!canFallback) {
        throw err;
      }
    }
  } else {
    // Path B: Large images / videos via signed Supabase Storage upload URL (bypasses serverless body cap)
    try {
      const signed = await adminFetch<{
        path: string;
        token: string;
        signedUrl: string;
        publicUrl: string;
      }>('/api/admin/upload-url', {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
          folder,
        }),
      });

      if (signed.path && signed.token && supabaseClient) {
        const { error: upErr } = await supabaseClient.storage
          .from(PRODUCT_MEDIA_BUCKET)
          .uploadToSignedUrl(signed.path, signed.token, file, {
            contentType:
              file.type || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
          });
        if (upErr) throw new Error(upErr.message);
        return { publicUrl: signed.publicUrl, mediaType };
      }

      if (signed.signedUrl) {
        const putRes = await fetch(signed.signedUrl, {
          method: 'PUT',
          headers: {
            'Content-Type':
              file.type || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
          },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error(`Storage upload failed (${putRes.status}).`);
        }
        return { publicUrl: signed.publicUrl, mediaType };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const canFallback =
        msg.startsWith('Unexpected server response') ||
        msg.includes('Failed to fetch') ||
        msg.includes('503');
      if (!canFallback) {
        throw err;
      }
    }
  }

  // Path C: Direct authenticated Supabase Storage client fallback
  if (!supabaseClient) {
    throw new Error('Supabase Storage client is not configured.');
  }

  const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, '') || 'products';
  const objectPath = `${safeFolder}/${sanitizeFilename(file.name)}`;

  const { error: uploadError } = await supabaseClient.storage
    .from(PRODUCT_MEDIA_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '31536000',
      contentType: file.type || undefined,
      upsert: true,
    });

  if (uploadError) {
    throw new Error(
      `${uploadError.message} — Make sure you ran supabase/migrations/006_admin_cms_and_storage.sql in Supabase SQL Editor.`
    );
  }

  const { data: urlData } = supabaseClient.storage
    .from(PRODUCT_MEDIA_BUCKET)
    .getPublicUrl(objectPath);

  if (!urlData?.publicUrl) {
    throw new Error('Uploaded file succeeded, but public URL could not be resolved.');
  }

  return { publicUrl: urlData.publicUrl, mediaType };
}
