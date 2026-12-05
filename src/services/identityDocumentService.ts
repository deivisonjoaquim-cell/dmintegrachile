import { handleFirestoreError, OperationType } from '../firebase';
import { sbDeleteDoc, sbListDocs, sbSubscribeTable, sbUpsertDoc } from '../lib/supabaseDb';
import type { IdentityDocumentType, UserIdentityDocument, UserRole } from '../types/domain';
import { registrarAuditoria } from '../utils/audit';
import { sanitizeFirestoreData } from '../utils/firestoreUtils';
import {
  buildIdentityDocumentFileName,
  sortIdentityDocsNewestFirst,
  validateIdentityDocumentPayload,
} from '../utils/identityDocumentScan';
import { makeId } from './firestoreService';
import { getDevE2eDataset, isDevE2eActive, subscribeDevE2eChanges } from '../utils/devE2eBridge';

export interface SaveUserIdentityDocumentInput {
  docType: IdentityDocumentType;
  title: string;
  documentNumber?: string;
  issuingCountry?: string;
  expirationDate?: string;
  notes?: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  sizeBytes: number;
  width?: number;
  height?: number;
  imageDataUrl: string;
  captureMethod: 'camera' | 'upload';
  enhancedScan?: boolean;
  fileName?: string;
}

export interface UpdateUserIdentityDocumentMetadataInput {
  docType: IdentityDocumentType;
  title: string;
  documentNumber?: string;
  issuingCountry?: string;
  expirationDate?: string;
  notes?: string;
}

function getIdentityCollectionPath(uid: string): string {
  return `userIdentityDocuments/${uid}`;
}

export async function listUserIdentityDocuments(uid: string): Promise<UserIdentityDocument[]> {
  if (!uid) return [];
  if (import.meta.env.DEV && isDevE2eActive()) {
    const items = ((getDevE2eDataset().identityDocuments || []) as UserIdentityDocument[]).filter(
      (d) => d.ownerUid === uid,
    );
    return sortIdentityDocsNewestFirst(items);
  }
  const colPath = getIdentityCollectionPath(uid);
  try {
    const items = await sbListDocs<UserIdentityDocument>('userIdentityDocuments', [
      { column: 'owner_uid', value: uid },
    ]);
    return sortIdentityDocsNewestFirst(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export function subscribeUserIdentityDocuments(
  uid: string,
  onData: (docs: UserIdentityDocument[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!uid) {
    onData([]);
    return () => undefined;
  }
  if (import.meta.env.DEV && isDevE2eActive()) {
    const emit = () => {
      const items = ((getDevE2eDataset().identityDocuments || []) as UserIdentityDocument[]).filter(
        (d) => d.ownerUid === uid,
      );
      onData(sortIdentityDocsNewestFirst(items));
    };
    emit();
    return subscribeDevE2eChanges(emit);
  }
  const colPath = getIdentityCollectionPath(uid);
  return sbSubscribeTable<UserIdentityDocument>(
    'userIdentityDocuments',
    [{ column: 'owner_uid', value: uid }],
    (items) => {
      onData(sortIdentityDocsNewestFirst(items));
    },
    (error) => {
      console.warn(
        `[Portal] Falha na assinatura de ${colPath}:`,
        error instanceof Error ? error.message : String(error),
      );
      if (onError) {
        onError(error);
      }
    },
  );
}

export async function saveUserIdentityDocument(
  uid: string,
  input: SaveUserIdentityDocumentInput,
  actorRole: UserRole = 'cliente',
): Promise<UserIdentityDocument> {
  const nowIso = new Date().toISOString();
  const docId = makeId('iddoc');
  const title = input.title.trim();
  const fileName =
    input.fileName?.trim() ||
    buildIdentityDocumentFileName(input.docType, title, input.mimeType);

  const validation = validateIdentityDocumentPayload({
    id: docId,
    ownerUid: uid,
    docType: input.docType,
    title,
    documentNumber: input.documentNumber,
    issuingCountry: input.issuingCountry,
    expirationDate: input.expirationDate,
    notes: input.notes,
    fileName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    imageDataUrl: input.imageDataUrl,
    captureMethod: input.captureMethod,
  });

  if (!validation.valid) {
    throw new Error(validation.error || 'Dados do documento de identificação inválidos.');
  }

  const payload: UserIdentityDocument = sanitizeFirestoreData({
    id: docId,
    ownerUid: uid,
    docType: input.docType,
    title,
    documentNumber: input.documentNumber?.trim() || undefined,
    issuingCountry: input.issuingCountry?.trim() || undefined,
    expirationDate: input.expirationDate?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    fileName,
    mimeType: input.mimeType,
    sizeBytes: Math.round(input.sizeBytes),
    width: typeof input.width === 'number' ? Math.round(input.width) : undefined,
    height: typeof input.height === 'number' ? Math.round(input.height) : undefined,
    imageDataUrl: input.imageDataUrl,
    storageBackend: 'supabase_profile' as const,
    captureMethod: input.captureMethod,
    enhancedScan: Boolean(input.enhancedScan),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const docPath = `${getIdentityCollectionPath(uid)}/${docId}`;
  try {
    await sbUpsertDoc('userIdentityDocuments', docId, payload as unknown as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  await registrarAuditoria(
    'CRIAR_DOCUMENTO_IDENTIDADE_PERFIL',
    'userIdentityDocuments',
    docId,
    input.docType,
    null,
    {
      docType: payload.docType,
      title: payload.title,
      captureMethod: payload.captureMethod,
      sizeBytes: payload.sizeBytes,
    },
    actorRole,
  );

  return payload;
}

export async function updateUserIdentityDocumentMetadata(
  uid: string,
  existingDoc: UserIdentityDocument,
  patch: UpdateUserIdentityDocumentMetadataInput,
  actorRole: UserRole = 'cliente',
): Promise<void> {
  const nowIso = new Date().toISOString();
  const title = patch.title.trim();

  const validation = validateIdentityDocumentPayload({
    id: existingDoc.id,
    ownerUid: existingDoc.ownerUid,
    docType: patch.docType,
    title,
    documentNumber: patch.documentNumber,
    issuingCountry: patch.issuingCountry,
    expirationDate: patch.expirationDate,
    notes: patch.notes,
    fileName: existingDoc.fileName,
    mimeType: existingDoc.mimeType,
    sizeBytes: existingDoc.sizeBytes,
    imageDataUrl: existingDoc.imageDataUrl,
    captureMethod: existingDoc.captureMethod,
  });

  if (!validation.valid) {
    throw new Error(validation.error || 'Metadados inválidos.');
  }

  const nextDoc: UserIdentityDocument = sanitizeFirestoreData({
    id: existingDoc.id,
    ownerUid: existingDoc.ownerUid,
    docType: patch.docType,
    title,
    documentNumber: patch.documentNumber?.trim() || undefined,
    issuingCountry: patch.issuingCountry?.trim() || undefined,
    expirationDate: patch.expirationDate?.trim() || undefined,
    notes: patch.notes?.trim() || undefined,
    fileName: existingDoc.fileName,
    mimeType: existingDoc.mimeType,
    sizeBytes: existingDoc.sizeBytes,
    width: existingDoc.width,
    height: existingDoc.height,
    imageDataUrl: existingDoc.imageDataUrl,
    storageBackend: existingDoc.storageBackend || 'supabase_profile',
    captureMethod: existingDoc.captureMethod,
    enhancedScan: existingDoc.enhancedScan,
    createdAt: existingDoc.createdAt,
    updatedAt: nowIso,
  });

  const docPath = `${getIdentityCollectionPath(uid)}/${existingDoc.id}`;
  try {
    await sbUpsertDoc('userIdentityDocuments', existingDoc.id, nextDoc as unknown as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }

  await registrarAuditoria(
    'ATUALIZAR_DOCUMENTO_IDENTIDADE_PERFIL',
    'userIdentityDocuments',
    existingDoc.id,
    patch.docType,
    { title: existingDoc.title, docType: existingDoc.docType },
    { title, docType: patch.docType },
    actorRole,
  );
}

export async function deleteUserIdentityDocument(
  uid: string,
  docId: string,
  actorRole: UserRole = 'cliente',
): Promise<void> {
  const docPath = `${getIdentityCollectionPath(uid)}/${docId}`;
  try {
    await sbDeleteDoc('userIdentityDocuments', docId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }

  await registrarAuditoria(
    'EXCLUIR_DOCUMENTO_IDENTIDADE_PERFIL',
    'userIdentityDocuments',
    docId,
    'registro',
    docId,
    null,
    actorRole,
  );
}
