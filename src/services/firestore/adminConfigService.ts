import { collection, doc, limit, query, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type { BancarioConfig, EmpresaConfig, UserProfile } from '../../types/domain';
import { registrarAuditoria } from '../../utils/audit';
import { safeGetDoc, safeGetDocs } from '../../utils/firestoreQuotaGuard';
import { validateBancarioConfigPayload, validateEmpresaConfigPayload } from '../../utils/firestoreUtils';
import { executeValidatedAdminWrite } from '../adminSecurityService';

export async function fetchUsersList(): Promise<UserProfile[]> {
  try {
    const snap = await safeGetDocs(query(collection(db, 'users'), limit(150)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchBancarioConfigAdmin(): Promise<BancarioConfig> {
  try {
    const snap = await safeGetDoc(doc(db, 'config', 'bancario'));
    if (!snap.exists()) {
      return { dados_bancarios_br: '', dados_bancarios_cl: '', dados_wise: '' };
    }
    return snap.data() as BancarioConfig;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'config/bancario');
  }
}

export async function saveBancarioConfigAdmin(data: BancarioConfig, antes: BancarioConfig): Promise<void> {
  const validated = validateBancarioConfigPayload(data);
  await executeValidatedAdminWrite('config/bancario', OperationType.WRITE, async () => {
    await setDoc(doc(db, 'config', 'bancario'), validated);
  });
  await registrarAuditoria('Atualizar', 'config', 'bancario', 'dados_bancarios', antes, validated, 'admin');
}

export async function saveEmpresaConfigAdmin(data: EmpresaConfig, antes: EmpresaConfig): Promise<void> {
  const validated = validateEmpresaConfigPayload(data);
  await executeValidatedAdminWrite('config/empresa', OperationType.WRITE, async () => {
    await setDoc(doc(db, 'config', 'empresa'), validated);
  });
  await registrarAuditoria('Atualizar', 'config', 'empresa', 'configuracao_geral', antes, validated, 'admin');
}
