import type {
  CustosPadrao,
  DiagnosticAnswers,
  DiagnosticConfidence,
  DiagnosticRuleVersion,
  LegalSource,
  RiskFieldKey,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import type { DocumentLegalizationPlanSummary } from '../documentLegalizationCatalog';

/**
 * Normaliza respostas booleanas Sim/Não: null/undefined/false NUNCA contam como Sim.
 */
export function isYes(val: boolean | null | undefined): boolean {
  return val === true;
}

const MERCOSUL_NATIONALITY_KEYWORDS = [
  'brasil',
  'brasileir',
  'argentin',
  'bolivian',
  'bolivia',
  'colombian',
  'colombia',
  'equatorian',
  'equador',
  'ecuador',
  'paraguai',
  'paraguay',
  'peruan',
  'peru',
  'uruguai',
  'uruguay',
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Verifica elegibilidade ao Acordo de Residência Mercosul (Subcategoria 15 SERMIG):
 * nacionalidade brasileira OU segunda nacionalidade de Estado Parte/Associado do Acordo.
 */
export function isMercosulEligibleNationality(answers: DiagnosticAnswers): boolean {
  if (isYes(answers.nacionalidadeBrasileira)) return true;
  if (!isYes(answers.possuiSegundaNacionalidade)) return false;
  const second = normalizeText(answers.segundaNacionalidadeQual || '');
  if (!second) return false;
  return MERCOSUL_NATIONALITY_KEYWORDS.some((kw) => second.includes(kw));
}

export const VIABILITY_WEIGHTS = {
  ELEGIBILIDADE_LEGAL: 25,
  PRONTIDAO_DOCUMENTAL: 20,
  CAPACIDADE_FINANCEIRA: 15,
  HISTORICO_RISCOS: 15,
  PRAZO: 10,
  ESTABILIDADE_DEFINITIVA: 10,
  VIABILIDADE_FAMILIAR: 5,
} as const;

export interface ViabilityDimension {
  nome: string;
  pontos: number;
  maximo: number;
  observacao: string;
}

export interface DiagnosticCandidate {
  visa: VisaCategory;
  nota: number;
  notaBase: number;
  ajustesAplicados: { regraCodigo: string; motivo: string; delta: number }[];
  motivo: string;
  caminho: string;
  alertas: string[];
}

export interface DiagnosticDiscarded {
  codigo: string;
  nomePortugues: string;
  motivo: string;
}

export interface RiskFlagDetail {
  campo: RiskFieldKey;
  pergunta: string;
  severidade: 'Alta' | 'Média';
  orientacao: string;
}

export interface ContradictionItem {
  codigo: string;
  titulo: string;
  descricao: string;
  perguntaEsclarecimento: string;
  fixLabel?: string;
  fixPatch?: Partial<DiagnosticAnswers>;
}

export interface ActionPlanItem {
  id: string;
  titulo: string;
  detalhe: string;
  prioridade: number;
  validadeDias: number;
  orgao: string;
  bloco: 'facaAgora' | 'em30Dias' | 'antesProtocolo';
}

export interface CostEstimateSummary {
  honorariosSobConsulta: boolean;
  honorariosTextoConsulta: string;
  honorariosMotivosVariacao: string[];
  honorariosMinBrl: number;
  honorariosMaxBrl: number;
  taxasOficiaisBrlMin: number;
  taxasOficiaisBrlMax: number;
  taxasOficiaisClpMin: number;
  taxasOficiaisClpMax: number;
  totalMinBrl: number;
  totalMaxBrl: number;
  totalMinClp: number;
  totalMaxClp: number;
  taxaCambioBrlClp: number;
  taxaCambioUsdBrl: number;
  avisoEstimativa: string;
  itensDetalhados: { label: string; valorTexto: string }[];
}

export interface TimelineRangeSummary {
  preparacaoDocumental: string;
  protocoloSermig: string;
  respostaSermig: string;
  observacaoLegal: string;
}

export interface ChecklistReadinessItem {
  id: string;
  nomeDocumento: string;
  categoriaDoc: string;
  obrigatorio: boolean;
  validadeDias: number;
  exigeApostila: boolean;
  exigeTraducao: boolean;
  ordemPrioridadeEmissao: number;
  statusInicial: 'Já possui' | 'Pendente' | 'Crítico / Validade curta';
}

export interface ComparisonRow {
  criterio: string;
  principal: string;
  mercosul: string;
  terceiraOpcao: string;
}

export interface ComparisonColumnMeta {
  papel: string;
  codigo: string;
  nomePortugues: string;
  nota: number;
  isPrincipal: boolean;
  isMercosul: boolean;
}

export interface FamilyPersonDiagnostic {
  nome: string;
  papel: 'Titular' | 'Dependente';
  parentesco: string;
  subcategoriaIndicada: string;
  observacao: string;
  documentosEspecificos: string[];
}

export interface DiagnosticResult {
  dadosInsuficientes: boolean;
  mensagemDadosInsuficientes?: string;
  recomendada: DiagnosticCandidate | null;
  top3: DiagnosticCandidate[];
  comparativoMercosul: {
    principal: DiagnosticCandidate | null;
    mercosul: DiagnosticCandidate;
    segundaOpcao?: DiagnosticCandidate | null;
    terceiraOpcao: DiagnosticCandidate | null;
    colunas?: [ComparisonColumnMeta, ComparisonColumnMeta, ComparisonColumnMeta];
    diferencasChave: string[];
    linhasFixas: ComparisonRow[];
  };
  descartadas: DiagnosticDiscarded[];
  alertas: string[];
  alertaRiscoAlto: string | null;
  flagsRisco: RiskFlagDetail[];
  flagsRevisaoConsultor: { campo: RiskFieldKey; label: string }[];
  caminho: string;
  situacaoResidenciaAtual?: 'Prorrogação' | 'Residência Definitiva em análise' | null;
  perguntasComplementares: string[];
  preChecklist: VisaRequirement[];
  checklistProntidao: {
    itens: ChecklistReadinessItem[];
    percentualInicial: number;
    semaforo: 'Verde' | 'Amarelo' | 'Vermelho';
  };
  planoAcao: {
    facaAgora: ActionPlanItem[];
    em30Dias: ActionPlanItem[];
    antesProtocolo: ActionPlanItem[];
  };
  custosEstimados: CostEstimateSummary;
  cronogramaFaixas: TimelineRangeSummary;
  diagnosticoPorPessoa: FamilyPersonDiagnostic[];
  planoLegalizacaoDocumentos: DocumentLegalizationPlanSummary;
  viabilidade: {
    dimensoes: ViabilityDimension[];
    total: number;
    veredito: 'Viável' | 'Viável com ressalvas' | 'Viável após ajustes' | 'Inviável no momento';
  };
  confianca: DiagnosticConfidence;
  fatoresConfianca: string[];
  contradicoes: ContradictionItem[];
  informacoesQueMudariamResultado: string[];
  versaoRegras: {
    id: string;
    versao: string;
    dataPublicacao: string;
  };
  notasPorSubcategoria: {
    codigo: string;
    nomePortugues: string;
    notaBase: number;
    ajustes: number;
    notaFinal: number;
    motivo: string;
  }[];
  explicacaoCliente: string[];
  explicacaoConsultor: string[];
  regrasAcionadas: string[];
  fontesLegais: LegalSource[];
  avisoOrientativo: string;
}

export interface EngineOptions {
  ruleVersion?: DiagnosticRuleVersion | null;
  custosPadrao?: CustosPadrao | null;
  honorariosMinBrl?: number;
  honorariosMaxBrl?: number;
  taxaCambioBrlClp?: number;
  taxaCambioUsdBrl?: number;
}

export const TURISTA_EXIT_ALERT =
  'ELEGÍVEL — Requer saída do Chile para protocolar do exterior (não permitido solicitar como turista de dentro do Chile)';
