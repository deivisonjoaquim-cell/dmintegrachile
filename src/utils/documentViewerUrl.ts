/**
 * Helpers for safely previewing and downloading case documents stored either as
 * persistent Firestore Data URLs (`data:image/...`, `data:application/pdf;base64,...`)
 * or server HTTP URLs (`/uploads/...`, `https://...`).
 *
 * Modern Chromium/Safari block `<iframe src="data:application/pdf;base64,...">`
 * and top-level navigation to `data:` URLs. Converting PDF Data URLs to a scoped
 * `blob:` URL guarantees reliable preview and download for consultants and clients.
 */
import { useEffect, useState } from 'react';
import type { CaseDocument } from '../types/domain';

export function isPreviewableImageUrl(
  url?: string | null,
  mimeType?: string | null,
  fileName?: string | null,
): boolean {
  const cleanUrl = (url || '').trim().toLowerCase();
  const cleanMime = (mimeType || '').trim().toLowerCase();
  const cleanName = (fileName || '').trim().toLowerCase();

  if (cleanMime.startsWith('image/')) return true;
  if (cleanUrl.startsWith('data:image/')) return true;
  if (/\.(png|jpe?g|webp|gif|bmp|avif)(\?|#|$)/i.test(cleanUrl)) return true;
  if (/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(cleanName)) return true;
  return false;
}

export function isPreviewableImageDoc(
  doc?: Pick<CaseDocument, 'arquivoUrl' | 'arquivoMimeType' | 'arquivoNome'> | null,
): boolean {
  if (!doc) return false;
  return isPreviewableImageUrl(doc.arquivoUrl, doc.arquivoMimeType, doc.arquivoNome);
}

export function isPdfDocumentUrl(
  url?: string | null,
  mimeType?: string | null,
  fileName?: string | null,
): boolean {
  const cleanUrl = (url || '').trim().toLowerCase();
  const cleanMime = (mimeType || '').trim().toLowerCase();
  const cleanName = (fileName || '').trim().toLowerCase();

  if (cleanMime === 'application/pdf') return true;
  if (cleanUrl.startsWith('data:application/pdf')) return true;
  if (/\.pdf(\?|#|$)/i.test(cleanUrl)) return true;
  if (/\.pdf$/i.test(cleanName)) return true;
  return false;
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  const match = /^data:([^;,]+)?(?:;charset=[^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) return null;

  const mime = match[1] || 'application/octet-stream';
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || '';

  try {
    if (isBase64) {
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    }
    return new Blob([decodeURIComponent(payload)], { type: mime });
  } catch {
    return null;
  }
}

export function inferDownloadFilename(
  doc: Pick<CaseDocument, 'arquivoNome' | 'arquivoMimeType' | 'arquivoUrl' | 'nomeDocumento'>,
  fallbackBase = 'documento',
): string {
  const rawName = (doc.arquivoNome || '').trim();
  const isImage = isPreviewableImageUrl(doc.arquivoUrl, doc.arquivoMimeType, rawName);
  const isPdf = isPdfDocumentUrl(doc.arquivoUrl, doc.arquivoMimeType, rawName);

  if (rawName && /\.[a-z0-9]{2,5}$/i.test(rawName)) {
    return rawName;
  }

  const base = (rawName || doc.nomeDocumento || fallbackBase)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || fallbackBase;

  if (isPdf) return `${base}.pdf`;
  if (isImage) {
    const mime = (doc.arquivoMimeType || '').toLowerCase();
    const url = (doc.arquivoUrl || '').toLowerCase();
    if (mime.includes('png') || url.startsWith('data:image/png')) return `${base}.png`;
    if (mime.includes('webp') || url.startsWith('data:image/webp')) return `${base}.webp`;
    return `${base}.jpg`;
  }
  return `${base}.pdf`;
}

/**
 * React hook that converts `data:application/pdf;base64,...` (or any non-image Data URL)
 * into a temporary browser `blob:` Object URL so `<iframe>` renders reliably in Chrome,
 * Edge, Firefox, and Safari, automatically revoking the URL on change/unmount.
 */
export function useResolvedDocumentPreviewUrl(rawUrl?: string | null): string | null {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(rawUrl || null);

  useEffect(() => {
    if (!rawUrl) {
      setResolvedUrl(null);
      return;
    }

    // Images render directly from data:image/... without blob allocation
    if (!rawUrl.startsWith('data:') || rawUrl.startsWith('data:image/')) {
      setResolvedUrl(rawUrl);
      return;
    }

    const blob = dataUrlToBlob(rawUrl);
    if (!blob || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      setResolvedUrl(rawUrl);
      return;
    }

    const blobUrl = URL.createObjectURL(blob);
    setResolvedUrl(blobUrl);

    return () => {
      URL.revokeObjectURL(blobUrl);
    };
  }, [rawUrl]);

  return resolvedUrl;
}

/**
 * Triggers a clean browser file download for both `data:` URLs and HTTP/HTTPS URLs
 * without triggering Chrome's blocked top-frame data URL navigation error.
 */
export function triggerDocumentDownload(url: string, filename: string): void {
  if (typeof document === 'undefined' || !url) return;

  if (url.startsWith('data:')) {
    const blob = dataUrlToBlob(url);
    if (blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15_000);
      return;
    }
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  if (!url.startsWith('data:') && !url.startsWith('blob:')) {
    a.target = '_blank';
  }
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
