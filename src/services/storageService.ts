import { getSupabaseClient, isSupabaseConfigured, supabaseConfigSummary } from '../lib/supabase';
import type {
  CaseDocument,
  CaseDocumentReviewMetadata,
  DocumentStorageBackend,
} from '../types/domain';
import {
  buildDocumentReviewMetadata,
  validateClientUploadFile,
} from '../utils/documentUploadMetadata';
import { convertRasterImageFileToWebp, uploadFileToServer } from './firestoreService';

export const SUPABASE_PUBLIC_BUCKET = supabaseConfigSummary.publicBucket;
export const SUPABASE_PRIVATE_BUCKET = supabaseConfigSummary.privateBucket;

export interface SecureClientDocumentUploadResult {
  downloadUrl: string;
  storagePath?: string;
  storageBackend: DocumentStorageBackend;
  arquivoNome: string;
  arquivoMimeType: string;
  arquivoTamanhoBytes: number;
  metadataTags: string[];
  reviewMetadata: CaseDocumentReviewMetadata;
  nextVersion: number;
  uploadedAt: string;
  usedFallbackStorage: boolean;
}

export interface PublicMediaUploadResult {
  publicUrl: string;
  storagePath: string;
  bucket: string;
  mimeType: string;
  sizeBytes: number;
}

function sanitizeStorageFileName(rawName: string): string {
  return rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 120);
}

/**
 * Envia uma mídia pública (logo, favicon, banner, foto de equipe/parceiro) para
 * o bucket público `public-media` no Supabase Storage.
 */
export async function uploadPublicMediaToSupabaseStorage(
  file: File,
  folder = 'media',
): Promise<PublicMediaUploadResult | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return null;

  const cleanFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '') || 'media';
  const safeName = sanitizeStorageFileName(file.name || 'asset.webp');
  const storagePath = `${cleanFolder}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safeName}`;

  const { error } = await client.storage
    .from(SUPABASE_PUBLIC_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: true,
      cacheControl: '31536000',
    });

  if (error) {
    throw new Error(`Supabase Storage (public-media): ${error.message}`);
  }

  const { data } = client.storage.from(SUPABASE_PUBLIC_BUCKET).getPublicUrl(storagePath);
  if (!data?.publicUrl) {
    throw new Error('Não foi possível obter a URL pública do arquivo no Supabase Storage.');
  }

  return {
    publicUrl: data.publicUrl,
    storagePath,
    bucket: SUPABASE_PUBLIC_BUCKET,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
  };
}

/**
 * Gera uma URL assinada temporária para leitura segura de documentos salvos no
 * bucket privado `private-documents` do Supabase Storage.
 */
export async function resolvePrivateDocumentSignedUrl(
  storagePath?: string | null,
  fallbackUrl?: string | null,
  expiresInSeconds = 3600,
): Promise<string> {
  if (storagePath && isSupabaseConfigured()) {
    const client = getSupabaseClient();
    if (client) {
      const { data, error } = await client.storage
        .from(SUPABASE_PRIVATE_BUCKET)
        .createSignedUrl(storagePath, expiresInSeconds);
      if (!error && data?.signedUrl) {
        return data.signedUrl;
      }
    }
  }
  return fallbackUrl || '';
}

/**
 * Remove um objeto armazenado no Supabase Storage (quando o documento é excluído).
 */
export async function removeSupabaseStorageFile(
  storagePath?: string | null,
  bucket: string = SUPABASE_PRIVATE_BUCKET,
): Promise<void> {
  if (!storagePath || !isSupabaseConfigured()) return;
  const client = getSupabaseClient();
  if (!client) return;
  await client.storage.from(bucket).remove([storagePath]).catch(() => undefined);
}

/**
 * Envia um documento migratório do cliente para o bucket privado `private-documents`
 * do Supabase Storage com geração de URL assinada e metadados de revisão interna.
 * Caso o Supabase Storage não esteja configurado no ambiente local, aplica fallback
 * seguro para upload no servidor Express mantendo todos os metadados preservados.
 */
export async function uploadClientDocumentSecure(params: {
  file: File;
  docItem: CaseDocument;
  uploadedByUid: string;
  uploadedByEmail: string;
  onProgress?: (percent: number) => void;
}): Promise<SecureClientDocumentUploadResult> {
  const validation = validateClientUploadFile({
    name: params.file.name,
    type: params.file.type,
    size: params.file.size,
  });

  if (!validation.valid) {
    throw new Error(validation.error || 'Arquivo inválido para envio.');
  }

  const preparedFile =
    validation.mimeType === 'application/pdf'
      ? params.file
      : await convertRasterImageFileToWebp(params.file, 1600, 0.85);
  const effectiveMimeType =
    preparedFile.type === 'image/webp' ? 'image/webp' : validation.mimeType;

  const nextVersion = params.docItem.arquivoUrl
    ? Math.max(1, params.docItem.versao || 1) + 1
    : Math.max(1, params.docItem.versao || 1);
  const nowIso = new Date().toISOString();

  const built = buildDocumentReviewMetadata({
    doc: params.docItem,
    file: {
      name: preparedFile.name,
      type: effectiveMimeType,
      size: preparedFile.size,
    },
    mimeType: effectiveMimeType,
    nextVersion,
    uploadedByUid: params.uploadedByUid,
    uploadedByEmail: params.uploadedByEmail,
    nowIso,
  });

  params.onProgress?.(12);

  const client = getSupabaseClient();
  if (client && isSupabaseConfigured()) {
    try {
      params.onProgress?.(35);
      const { error: uploadErr } = await client.storage
        .from(SUPABASE_PRIVATE_BUCKET)
        .upload(built.storagePath, preparedFile, {
          contentType: effectiveMimeType,
          upsert: true,
        });

      if (uploadErr) {
        throw new Error(uploadErr.message);
      }

      params.onProgress?.(78);
      const { data: signedData, error: signErr } = await client.storage
        .from(SUPABASE_PRIVATE_BUCKET)
        .createSignedUrl(built.storagePath, 60 * 60 * 24 * 7);

      if (signErr || !signedData?.signedUrl) {
        throw new Error(signErr?.message || 'Não foi possível gerar URL assinada no Supabase Storage.');
      }

      params.onProgress?.(100);

      return {
        downloadUrl: signedData.signedUrl,
        storagePath: built.storagePath,
        storageBackend: 'supabase_storage',
        arquivoNome: built.sanitizedFileName,
        arquivoMimeType: effectiveMimeType,
        arquivoTamanhoBytes: preparedFile.size,
        metadataTags: built.metadataTags,
        reviewMetadata: built.reviewMetadata,
        nextVersion,
        uploadedAt: nowIso,
        usedFallbackStorage: false,
      };
    } catch (storageErr) {
      console.warn(
        '[StorageService] Supabase Storage indisponível para este upload; aplicando fallback seguro:',
        storageErr instanceof Error ? storageErr.message : String(storageErr),
      );
    }
  }

  params.onProgress?.(45);
  const fallbackRes = await uploadFileToServer(preparedFile);
  const fallbackUrl = fallbackRes.url;
  params.onProgress?.(100);

  const backend: DocumentStorageBackend = fallbackUrl.startsWith('data:')
    ? 'inline_data_url'
    : 'server_upload';

  return {
    downloadUrl: fallbackUrl,
    storagePath: undefined,
    storageBackend: backend,
    arquivoNome: fallbackRes.filename || built.sanitizedFileName,
    arquivoMimeType: fallbackRes.mimeType || effectiveMimeType,
    arquivoTamanhoBytes: fallbackRes.size || preparedFile.size,
    metadataTags: built.metadataTags,
    reviewMetadata: {
      ...built.reviewMetadata,
      storagePath: undefined,
    },
    nextVersion,
    uploadedAt: nowIso,
    usedFallbackStorage: true,
  };
}
