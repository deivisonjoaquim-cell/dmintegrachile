import type {
  CaseDocument,
  CaseDocumentReviewMetadata,
  DocumentStorageBackend,
} from '../types/domain';
import {
  buildDocumentReviewMetadata,
  validateClientUploadFile,
} from '../utils/documentUploadMetadata';
import { detectSermigDocumentProfile } from '../utils/sermigDocumentStandardizer';
import { uploadFileToServer } from './firestoreService';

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
 * storage (zero cloud storage quota or paid service required), automatically
 * ensuring SERMIG compliance:
 * - Fotografia SERMIG -> preserved as 600x750 px color JPEG (.jpg) with white background
 * - Other documents uploaded as images -> converted automatically to crisp A4 PDF (.pdf)
 * - PDFs -> preserved directly as PDF (.pdf)
 */
export async function uploadClientDocumentSecure(params: {
  file: File;
  docItem: CaseDocument;
  uploadedByUid: string;
  uploadedByEmail: string;
  alreadyStandardized?: boolean;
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

  const sermigProfile = detectSermigDocumentProfile(params.docItem);
  let preparedFile = params.file;
  let effectiveMimeType = validation.mimeType;

  if (!params.alreadyStandardized && validation.mimeType !== 'application/pdf') {
    const { standardizeFileForSermigDocument } = await import('../utils/sermigDocumentProcessor');
    const std = await standardizeFileForSermigDocument(params.file, params.docItem);
    preparedFile = std.standardizedFile;
    effectiveMimeType = preparedFile.type || (sermigProfile === 'foto_sermig' ? 'image/jpeg' : 'application/pdf');
  } else if (sermigProfile === 'foto_sermig' && preparedFile.type === 'image/jpeg') {
    effectiveMimeType = 'image/jpeg';
  }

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
  const uploadRes = await uploadFileToServer(preparedFile, {
    preserveFormat: sermigProfile === 'foto_sermig' || effectiveMimeType === 'application/pdf',
    persistInline: true,
  });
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
