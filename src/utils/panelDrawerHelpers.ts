import type { Case, CaseDocument, Client } from '../types/domain';

export interface CaseDrawerDraft {
  titulo: string;
  statusSermig: Case['statusSermig'];
  etapaPipeline: number;
  prioridade: Case['prioridade'];
  tipoServico: Case['tipoServico'];
  visaCategoryId: string;
  consultorId: string;
  numeroPedidoSermig: string;
  dataProtocolo: string;
  prazoRequerimento: string;
  dataLimiteEntrada: string;
  dataVencimentoResidencia: string;
  observacoesInternas: string;
  notaDespacho: string;
}

export interface CaseDocumentSummary {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  completionPct: number;
}

/**
 * Calcula o resumo de completude documental de um caso para exibição rápida na gaveta lateral.
 */
export function summarizeCaseDocuments(docs: CaseDocument[]): CaseDocumentSummary {
  const total = docs.length;
  if (total === 0) {
    return { total: 0, approved: 0, pending: 0, rejected: 0, completionPct: 0 };
  }
  let approved = 0;
  let rejected = 0;
  let pending = 0;
  for (const d of docs) {
    if (d.status === 'Aprovado') approved += 1;
    else if (d.status === 'Reprovado') rejected += 1;
    else pending += 1;
  }
  const completionPct = Math.round((approved / total) * 100);
  return { total, approved, pending, rejected, completionPct };
}

/**
 * Monta o objeto Case atualizado a partir do formulário da gaveta lateral,
 * preservando campos existentes e anexando novo andamento SERMIG quando houver nota ou mudança de status.
 */
export function buildUpdatedCaseFromDrawer(
  baseCase: Case,
  draft: CaseDrawerDraft,
  authorName: string,
  nowIso: string = new Date().toISOString(),
): Case {
  const nextHistory = [...(baseCase.historicoStatusSermig || [])];
  const trimmedNote = draft.notaDespacho.trim();
  const statusChanged = draft.statusSermig !== baseCase.statusSermig;

  if (trimmedNote || statusChanged) {
    nextHistory.unshift({
      status: draft.statusSermig,
      data: nowIso,
      nota: trimmedNote || `Status atualizado para ${draft.statusSermig}`,
      autor: authorName.trim() || 'Consultor',
    });
  }

  return {
    ...baseCase,
    titulo: draft.titulo.trim() || baseCase.titulo,
    statusSermig: draft.statusSermig,
    etapaPipeline: Math.min(15, Math.max(1, Number(draft.etapaPipeline) || baseCase.etapaPipeline || 1)),
    prioridade: draft.prioridade,
    tipoServico: draft.tipoServico,
    visaCategoryId: draft.visaCategoryId.trim() || undefined,
    consultorId: draft.consultorId.trim() || undefined,
    numeroPedidoSermig: draft.numeroPedidoSermig.trim() || undefined,
    dataProtocolo: draft.dataProtocolo.trim() || undefined,
    prazoRequerimento: draft.prazoRequerimento.trim() || undefined,
    dataLimiteEntrada: draft.dataLimiteEntrada.trim() || undefined,
    dataVencimentoResidencia: draft.dataVencimentoResidencia.trim() || undefined,
    observacoesInternas: draft.observacoesInternas.trim() || undefined,
    historicoStatusSermig: nextHistory,
  };
}

/**
 * Monta o objeto Client atualizado a partir da gaveta lateral, garantindo sanitização de campos-chave.
 */
export function buildUpdatedClientFromDrawer(baseClient: Client, patch: Partial<Client>): Client {
  const nextPassaporteNumero =
    patch.passaporte !== undefined ? patch.passaporte.numero?.trim() || undefined : baseClient.passaporte?.numero;
  const mergedPassaporte =
    patch.passaporte !== undefined || baseClient.passaporte
      ? {
          ...(baseClient.passaporte || {}),
          ...(patch.passaporte || {}),
          numero: nextPassaporteNumero,
        }
      : undefined;

  const merged: Client = {
    ...baseClient,
    ...patch,
    nomeCompleto: (patch.nomeCompleto ?? baseClient.nomeCompleto).trim() || baseClient.nomeCompleto,
    email: (patch.email ?? baseClient.email).trim().toLowerCase() || baseClient.email,
    whatsapp: (patch.whatsapp ?? baseClient.whatsapp).trim(),
    cpf: patch.cpf !== undefined ? patch.cpf.trim() : baseClient.cpf,
    passaporte: mergedPassaporte,
    dataNascimento:
      patch.dataNascimento !== undefined ? patch.dataNascimento.trim() || undefined : baseClient.dataNascimento,
    observacoes: patch.observacoes !== undefined ? patch.observacoes.trim() || undefined : baseClient.observacoes,
  };
  return merged;
}
