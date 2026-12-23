import type { Case, DocumentStep } from '../../../types/domain';

export type CaseTab =
  | 'resumo'
  | 'dependentes'
  | 'documentos'
  | 'financeiro'
  | 'agenda'
  | 'comunicacao'
  | 'relocation'
  | 'historico';

export const DOCUMENT_STEPS: DocumentStep[] = [
  '1 Aguardando Envio',
  '2 Recebido/Triagem',
  '3 Em Conferência',
  '4 Pendência/Reprovado',
  '5 Pronto para Apostila/Tradução',
  '6 Aprovado para Protocolo',
];

export const SERMIG_STATUSES: Case['statusSermig'][] = [
  'Não protocolado',
  'Em trâmite',
  'Requerimento de documentos',
  'Aprovado',
  'Rejeitado',
  'Em recurso',
];

export const RELOCATION_DEFAULT_ITEMS = [
  '[Relocation] Baixar Estampado Electrónico no portal SERMIG',
  '[Pós-Aprovação] Conferir entrada no Chile e agendar Cédula (RUT)',
  '[Relocation] Agendar e emitir Cédula de Identidade no Registro Civil',
  '[Relocation] Ativar ClaveÚnica (Registro Civil / ChileAtiende)',
  '[Relocation] Obter RUT provisório / abrir conta bancária no Chile',
  '[Relocation] Conectar com imobiliária/parceiro para contrato de locação',
];

export interface CsvClientPreviewRow {
  rowNum: number;
  nomeCompleto: string;
  email: string;
  whatsapp: string;
  cpf: string;
  status: 'valido' | 'duplicado' | 'invalido';
  motivo?: string;
}

export interface CaseOverrideModalState {
  targetStage: number;
  reasons: string[];
  justificativa: string;
}
