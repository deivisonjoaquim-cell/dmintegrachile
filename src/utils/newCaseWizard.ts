import type {
  Case,
  CaseDocument,
  Client,
  Dependent,
  PaidConsultancyModality,
  VisaCategory,
  VisaRequirement,
} from '../types/domain';
import type { CaseTemplateOption } from '../data/seeds';
import { gerarCronogramaEmissao } from './caseMetrics';
import { addDaysToIsoDate, suggestCaseTitle, type SelectOptionItem } from './panelFieldCatalog';

export type CaseWizardStep = 1 | 2 | 3;

export type ImmigrationSituationOption =
  | 'No Brasil / Exterior'
  | 'Turista no Chile'
  | 'Residente Temporal no Chile'
  | 'Em outro país';

export type FamilyCompositionOption = 'Individual (Titular)' | 'Casal' | 'Família com filhos';

export type ImmigrationRoutePresetId =
  | 'mercosul'
  | 'trabalho'
  | 'definitiva'
  | 'familia'
  | 'estudos'
  | 'aposentado'
  | 'nomade';

export interface NewCaseWizardDraft {
  // Etapa 1: Cliente & Contexto Migratório
  clientId: string;
  situacaoAtual: ImmigrationSituationOption;
  rotaPresetId: ImmigrationRoutePresetId;
  composicaoFamiliar: FamilyCompositionOption;
  incluirDependentesNoChecklist: boolean;

  // Etapa 2: Rota SERMIG, Modalidade & Título
  templateId: string;
  tipoServico: Case['tipoServico'];
  visaCategoryId: string;
  modalidadeConsultoria: PaidConsultancyModality;
  titulo: string;
  tituloManual: boolean;

  // Etapa 3: Operação, Prazos & Automações
  prioridade: Case['prioridade'];
  etapaPipeline: number;
  statusSermig: Case['statusSermig'];
  consultorId: string;
  dataAlvoProtocolo: string;
  observacoesInternas: string;
  gerarChecklistPadrao: boolean;
  criarTarefasIniciais: boolean;
  criarPrazoSugerido: boolean;
  liberarPortalCaso: boolean;
}

export const SITUACAO_MIGRATORIA_OPTIONS: SelectOptionItem[] = [
  { value: 'No Brasil / Exterior', label: 'No Brasil / Exterior' },
  { value: 'Turista no Chile', label: 'Turista no Chile' },
  { value: 'Residente Temporal no Chile', label: 'Residente Temporal no Chile' },
  { value: 'Em outro país', label: 'Em outro país' },
];

export const COMPOSICAO_FAMILIAR_OPTIONS: SelectOptionItem[] = [
  { value: 'Individual (Titular)', label: 'Individual (Titular)' },
  { value: 'Casal', label: 'Casal' },
  { value: 'Família com filhos', label: 'Família com filhos' },
];

export interface ImmigrationRoutePreset {
  id: ImmigrationRoutePresetId;
  label: string;
  hint: string;
  tipoServico: Case['tipoServico'];
  preferredTemplateId: string;
  preferredVisaCategoryId: string;
  defaultPriority: Case['prioridade'];
  defaultStage: number;
}

export const IMMIGRATION_ROUTE_PRESETS: ImmigrationRoutePreset[] = [
  {
    id: 'mercosul',
    label: 'Acordo Mercosul',
    hint: 'Residência Temporal (Cód. 15)',
    tipoServico: 'Residência Temporal',
    preferredTemplateId: 'tpl_mercosul',
    preferredVisaCategoryId: 'visa_15_mercosul',
    defaultPriority: 'Média',
    defaultStage: 2,
  },
  {
    id: 'trabalho',
    label: 'Trabalho Formal',
    hint: 'Contrato em empresa chilena',
    tipoServico: 'Residência Temporal',
    preferredTemplateId: 'tpl_trabalho',
    preferredVisaCategoryId: 'visa_02_trabalho',
    defaultPriority: 'Alta',
    defaultStage: 2,
  },
  {
    id: 'definitiva',
    label: 'Residência Definitiva',
    hint: 'Transição após 24 meses',
    tipoServico: 'Residência Definitiva',
    preferredTemplateId: 'tpl_definitiva',
    preferredVisaCategoryId: 'fluxo_definitiva',
    defaultPriority: 'Alta',
    defaultStage: 3,
  },
  {
    id: 'familia',
    label: 'Reunificação Familiar',
    hint: 'Vínculo com chileno ou residente',
    tipoServico: 'Residência Temporal',
    preferredTemplateId: 'tpl_reunificacao',
    preferredVisaCategoryId: 'visa_01_reunificacao',
    defaultPriority: 'Média',
    defaultStage: 2,
  },
  {
    id: 'estudos',
    label: 'Estudos / Pós',
    hint: 'Matrícula em instituição chilena',
    tipoServico: 'Residência Temporal',
    preferredTemplateId: 'tpl_mercosul',
    preferredVisaCategoryId: 'visa_05_estudante',
    defaultPriority: 'Média',
    defaultStage: 2,
  },
  {
    id: 'aposentado',
    label: 'Aposentado / Renda',
    hint: 'Jubilado ou rentista',
    tipoServico: 'Residência Temporal',
    preferredTemplateId: 'tpl_mercosul',
    preferredVisaCategoryId: 'visa_08_aposentado',
    defaultPriority: 'Média',
    defaultStage: 2,
  },
  {
    id: 'nomade',
    label: 'Relocation / Remoto',
    hint: 'Mudança planejada ou remoto',
    tipoServico: 'Relocation Completo',
    preferredTemplateId: 'tpl_mercosul',
    preferredVisaCategoryId: 'visa_15_mercosul',
    defaultPriority: 'Média',
    defaultStage: 2,
  },
];

export const ESTRATEGIA_INICIAL_PRESETS: SelectOptionItem[] = [
  {
    value: 'Protocolo SERMIG fora do Chile (exterior), com Antecedentes PF emitidos por último para respeitar validade de 60 dias.',
    label: 'Protocolo no exterior · Regra 60d PF',
  },
  {
    value: 'Conferir documentação apostilada e traduzida antes de avançar para a etapa de protocolo no portal SERMIG.',
    label: 'Conferência Apostila + Tradução',
  },
  {
    value: 'Processo com dependentes familiares vinculados — alinhar certidões de casamento/nascimento apostiladas em conjunto.',
    label: 'Dossiê familiar em conjunto',
  },
  {
    value: 'Acompanhar janela legal de solicitação de Residência Definitiva e histórico de entradas/saídas do Chile.',
    label: 'Janela de Residência Definitiva',
  },
];

export function createInitialNewCaseWizardDraft(params: {
  defaultClientId?: string;
  defaultConsultorId?: string;
  defaultModality?: PaidConsultancyModality;
  todayIso?: string;
}): NewCaseWizardDraft {
  const today = params.todayIso || new Date().toISOString().slice(0, 10);
  return {
    clientId: params.defaultClientId || '',
    situacaoAtual: 'No Brasil / Exterior',
    rotaPresetId: 'mercosul',
    composicaoFamiliar: 'Individual (Titular)',
    incluirDependentesNoChecklist: true,

    templateId: 'tpl_mercosul',
    tipoServico: 'Residência Temporal',
    visaCategoryId: 'visa_15_mercosul',
    modalidadeConsultoria: params.defaultModality || 'completa',
    titulo: '',
    tituloManual: false,

    prioridade: 'Média',
    etapaPipeline: 2,
    statusSermig: 'Não protocolado',
    consultorId: params.defaultConsultorId || '',
    dataAlvoProtocolo: addDaysToIsoDate(today, 45, today),
    observacoesInternas: '',
    gerarChecklistPadrao: true,
    criarTarefasIniciais: true,
    criarPrazoSugerido: true,
    liberarPortalCaso: true,
  };
}

/**
 * Resolve padrões inteligentes de template, serviço e visto quando o usuário clica em um chip de rota.
 */
export function resolveCasePresetDefaults(
  presetId: ImmigrationRoutePresetId,
  templates: CaseTemplateOption[],
  visaCategories: VisaCategory[],
): {
  templateId: string;
  tipoServico: Case['tipoServico'];
  visaCategoryId: string;
  prioridade: Case['prioridade'];
  etapaPipeline: number;
  prazoSugeridoDias: number;
} {
  const preset = IMMIGRATION_ROUTE_PRESETS.find((p) => p.id === presetId) || IMMIGRATION_ROUTE_PRESETS[0];
  const matchedTemplate =
    templates.find((t) => t.id === preset.preferredTemplateId) ||
    templates.find((t) => t.tipoServico === preset.tipoServico) ||
    templates[0];

  const matchedVisa =
    visaCategories.find((v) => v.id === preset.preferredVisaCategoryId) ||
    (matchedTemplate ? visaCategories.find((v) => v.id === matchedTemplate.visaCategoryId) : undefined) ||
    visaCategories[0];

  return {
    templateId: matchedTemplate?.id || preset.preferredTemplateId,
    tipoServico: preset.tipoServico,
    visaCategoryId: matchedVisa?.id || preset.preferredVisaCategoryId,
    prioridade: preset.defaultPriority,
    etapaPipeline: matchedTemplate?.etapaInicial || preset.defaultStage,
    prazoSugeridoDias: matchedTemplate?.prazoSugeridoDias || 45,
  };
}

/**
 * Valida cada etapa do Assistente de Novo Caso retornando erros por campo.
 */
export function validateNewCaseWizardStep(
  step: CaseWizardStep,
  draft: NewCaseWizardDraft,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (step === 1) {
    if (!draft.clientId.trim()) {
      errors.clientId = 'Selecione o cliente titular para abrir o processo.';
    }
  }

  if (step === 2) {
    if (!draft.titulo.trim() || draft.titulo.trim().length < 4) {
      errors.titulo = 'Informe um título descritivo com pelo menos 4 caracteres.';
    }
    if (!draft.tipoServico) {
      errors.tipoServico = 'Selecione o tipo de serviço migratório.';
    }
  }

  if (step === 3) {
    if (draft.etapaPipeline < 1 || draft.etapaPipeline > 15) {
      errors.etapaPipeline = 'A etapa inicial do pipeline deve estar entre 1 e 15.';
    }
    if (draft.criarPrazoSugerido && draft.dataAlvoProtocolo && !/^\d{4}-\d{2}-\d{2}$/.test(draft.dataAlvoProtocolo)) {
      errors.dataAlvoProtocolo = 'Informe uma data válida no formato AAAA-MM-DD.';
    }
  }

  return errors;
}

/**
 * Gera sugestão de título consistente com cliente, serviço e subcategoria de visto.
 */
export function buildWizardSuggestedTitle(
  clientName: string | undefined,
  tipoServico: Case['tipoServico'],
  visaCategory?: VisaCategory,
): string {
  return suggestCaseTitle(clientName || 'Cliente', tipoServico, visaCategory?.nomePortugues);
}

/**
 * Monta o documento `Case` pronto para persistência no Firestore respeitando regras e campos obrigatórios.
 */
export function buildNewCasePayloadFromWizard(params: {
  caseId: string;
  draft: NewCaseWizardDraft;
  client: Client;
  authorName: string;
  nowIso?: string;
}): Case {
  const nowIso = params.nowIso || new Date().toISOString();
  const { draft, client, caseId, authorName } = params;

  const contextLines: string[] = [
    `Situação na abertura: ${draft.situacaoAtual}`,
    `Composição familiar: ${draft.composicaoFamiliar}`,
  ];
  if (draft.observacoesInternas.trim()) {
    contextLines.push(draft.observacoesInternas.trim());
  }

  const clampedStage = Math.min(15, Math.max(1, Math.round(Number(draft.etapaPipeline) || 2)));

  return {
    id: caseId,
    titulo: draft.titulo.trim(),
    clientId: client.id,
    consultorId: draft.consultorId.trim() || undefined,
    tipoServico: draft.tipoServico,
    visaCategoryId: draft.visaCategoryId.trim() || undefined,
    etapaPipeline: clampedStage,
    statusSermig: draft.statusSermig,
    portalLiberado: Boolean(draft.liberarPortalCaso && client.portalLiberado),
    modalidadeConsultoria: draft.modalidadeConsultoria,
    relatorioViabilidadeLiberado: false,
    prioridade: draft.prioridade,
    observacoesInternas: contextLines.join(' · '),
    historicoStatusSermig: [
      {
        status: draft.statusSermig,
        data: nowIso,
        nota: `Caso aberto via Assistente Guiado (${draft.situacaoAtual} · ${draft.composicaoFamiliar}).`,
        autor: authorName.trim() || 'Consultor',
      },
    ],
    createdAt: nowIso,
  };
}

/**
 * Constrói os itens iniciais de checklist documental (titular + dependentes opcionais) com cronograma reverso.
 */
export function buildInitialCaseChecklistItems(params: {
  caseId: string;
  clientId: string;
  visaCategoryId: string;
  visaRequirements: VisaRequirement[];
  dependents: Dependent[];
  targetProtocolDate: string;
  includeDependents: boolean;
  makeDocId: () => string;
}): CaseDocument[] {
  const {
    caseId,
    clientId,
    visaCategoryId,
    visaRequirements,
    dependents,
    targetProtocolDate,
    includeDependents,
    makeDocId,
  } = params;

  const baseReqs = visaRequirements.filter(
    (r) => r.visaCategoryId === (visaCategoryId || 'visa_15_mercosul'),
  );
  if (baseReqs.length === 0) return [];

  const titularSchedule = gerarCronogramaEmissao(baseReqs, targetProtocolDate);
  const depReqs = visaRequirements.filter((r) => r.visaCategoryId === 'fluxo_dependente');
  const depSchedule = depReqs.length > 0 ? gerarCronogramaEmissao(depReqs, targetProtocolDate) : titularSchedule;

  const people = includeDependents
    ? ['Titular', ...dependents.map((d) => d.nomeCompleto)]
    : ['Titular'];

  const items: CaseDocument[] = [];
  for (const pessoa of people) {
    const schedule = pessoa === 'Titular' ? titularSchedule : depSchedule;
    for (const entry of schedule) {
      items.push({
        id: makeDocId(),
        caseId,
        clientId,
        pessoa,
        visaRequirementId: entry.requirement.id,
        nomeDocumento: entry.requirement.nomeDocumento,
        categoriaDoc: entry.requirement.categoriaDoc,
        etapaEsteira: '1 Aguardando Envio',
        ordemEmissao: entry.ordem,
        prazoSugeridoEmissao: entry.dataSugeridaIso,
        status: 'Pendente',
        validadeDias: entry.requirement.validadeDias,
        apostilado: false,
        traduzido: false,
        exigeApostila: entry.requirement.exigeApostila,
        exigeTraducao: entry.requirement.exigeTraducao,
        obrigatorio: entry.requirement.obrigatorio,
        peso: entry.requirement.peso,
        versao: 1,
      });
    }
  }

  return items;
}
