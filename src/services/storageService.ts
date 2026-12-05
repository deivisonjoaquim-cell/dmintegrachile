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

/**
 * Uploads a client immigration document directly to the built-in Express server
 * storage (zero cloud storage quota or paid service required), converting raster
 * images to WebP while preserving structured internal-review metadata tags.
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

  // Pré-processa imagens enviadas (JPG/PNG) automaticamente para WebP mantendo legibilidade documental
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

  params.onProgress?.(20);
  const uploadRes = await uploadFileToServer(preparedFile);
  const downloadUrl = uploadRes.url;
  params.onProgress?.(100);

  const backend: DocumentStorageBackend = downloadUrl.startsWith('data:')
    ? 'inline_data_url'
    : 'server_upload';

  return {
    downloadUrl,
    storagePath: undefined,
    storageBackend: backend,
    arquivoNome: uploadRes.filename || built.sanitizedFileName,
    arquivoMimeType: uploadRes.mimeType || effectiveMimeType,
    arquivoTamanhoBytes: uploadRes.size || preparedFile.size,
    metadataTags: built.metadataTags,
    reviewMetadata: {
      ...built.reviewMetadata,
      storagePath: undefined,
    },
    nextVersion,
    uploadedAt: nowIso,
    usedFallbackStorage: false,
  };
}
