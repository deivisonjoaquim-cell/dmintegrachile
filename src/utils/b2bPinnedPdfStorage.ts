import type {
  B2BProspectionAttachmentChunk,
  B2BProspectionAttachmentConfig,
} from '../types/domain';

export const MAX_B2B_PINNED_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
export const B2B_PDF_CHUNK_BASE64_SIZE = 500_000; // ~375 KB raw binary per chunk (well below Firestore 1 MiB limit)
export const MAX_B2B_PDF_CHUNKS = 32;

const IDB_NAME = 'dm_integra_b2b_assets_v1';
const IDB_STORE = 'pinned_pdf';
const IDB_KEY = 'default';
const ATTACH_PREF_KEY = 'dm_b2b_attach_pdf_enabled_v1';

export interface StoredPinnedPdfRecord {
  config: B2BProspectionAttachmentConfig;
  bytes: Uint8Array;
}

export function isValidPdfBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.byteLength < 5 || bytes.byteLength > MAX_B2B_PINNED_PDF_BYTES) {
    return false;
  }
  return (
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(clean, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function computePdfSha256Hex(bytes: Uint8Array): Promise<string | undefined> {
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return undefined;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const hashBuffer = await subtle.digest('SHA-256', copy.buffer);
    const hashBytes = new Uint8Array(hashBuffer);
    return Array.from(hashBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return undefined;
  }
}

export function buildPdfChunkId(chunkIndex: number): string {
  return `chunk_${String(chunkIndex).padStart(2, '0')}`;
}

export function splitPdfBytesToChunks(
  bytes: Uint8Array,
  versionId: string,
  createdAt = new Date().toISOString(),
): B2BProspectionAttachmentChunk[] {
  if (!isValidPdfBytes(bytes)) {
    throw new Error('Arquivo PDF inválido para persistência em nuvem.');
  }
  const safeVersion = versionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const fullBase64 = uint8ArrayToBase64(bytes);
  const chunks: B2BProspectionAttachmentChunk[] = [];
  let idx = 0;
  for (let offset = 0; offset < fullBase64.length; offset += B2B_PDF_CHUNK_BASE64_SIZE) {
    if (idx >= MAX_B2B_PDF_CHUNKS) {
      throw new Error('PDF excede o limite máximo de 10 MB para persistência em nuvem.');
    }
    chunks.push({
      id: buildPdfChunkId(idx),
      versionId: safeVersion,
      chunkIndex: idx,
      dataBase64: fullBase64.slice(offset, offset + B2B_PDF_CHUNK_BASE64_SIZE),
      createdAt,
    });
    idx += 1;
  }
  return chunks;
}

export function reassemblePdfBytesFromChunks(
  chunks: B2BProspectionAttachmentChunk[],
  expectedVersionId?: string,
  expectedChunkCount?: number,
): Uint8Array | null {
  if (!Array.isArray(chunks) || chunks.length === 0) return null;
  const filtered = expectedVersionId
    ? chunks.filter((c) => c.versionId === expectedVersionId)
    : chunks;
  if (filtered.length === 0) return null;
  if (
    typeof expectedChunkCount === 'number' &&
    expectedChunkCount > 0 &&
    filtered.length < expectedChunkCount
  ) {
    return null;
  }

  const ordered = [...filtered].sort((a, b) => a.chunkIndex - b.chunkIndex);
  for (let i = 0; i < ordered.length; i += 1) {
    if (ordered[i].chunkIndex !== i) return null;
  }

  try {
    const joined = ordered.map((c) => c.dataBase64).join('');
    const bytes = base64ToUint8Array(joined);
    return isValidPdfBytes(bytes) ? bytes : null;
  } catch {
    return null;
  }
}

export function getAttachPdfPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(ATTACH_PREF_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setAttachPdfPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ATTACH_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore restricted storage environments
  }
}

function openPinnedPdfDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function savePinnedPdfToLocalStore(record: StoredPinnedPdfRecord): Promise<void> {
  const database = await openPinnedPdfDb();
  if (!database) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const copy = new Uint8Array(record.bytes.byteLength);
      copy.set(record.bytes);
      store.put({ config: record.config, buffer: copy.buffer }, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Ignore IndexedDB quota/privacy errors
  } finally {
    database.close();
  }
}

export async function loadPinnedPdfFromLocalStore(): Promise<StoredPinnedPdfRecord | null> {
  const database = await openPinnedPdfDb();
  if (!database) return null;
  try {
    const raw = await new Promise<{ config?: B2BProspectionAttachmentConfig; buffer?: ArrayBuffer } | null>(
      (resolve) => {
        const tx = database.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(IDB_KEY);
        req.onsuccess = () =>
          resolve((req.result as { config?: B2BProspectionAttachmentConfig; buffer?: ArrayBuffer }) || null);
        req.onerror = () => resolve(null);
      },
    );
    if (!raw?.config || !raw.buffer) return null;
    const bytes = new Uint8Array(raw.buffer);
    if (!isValidPdfBytes(bytes)) return null;
    return { config: raw.config, bytes };
  } catch {
    return null;
  } finally {
    database.close();
  }
}

export async function clearPinnedPdfFromLocalStore(): Promise<void> {
  const database = await openPinnedPdfDb();
  if (!database) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // Ignore IndexedDB errors
  } finally {
    database.close();
  }
}
