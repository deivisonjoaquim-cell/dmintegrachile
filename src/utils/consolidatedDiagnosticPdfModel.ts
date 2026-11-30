import { PIPELINE_STAGES } from '../data/seeds';
import type {
  Case,
  CaseDocument,
  Client,
  Dependent,
  DiagnosticAnswers,
  EmpresaConfig,
  Lead,
  UserProfile,
  ViabilityAssessment,
} from '../types/domain';
import type { DiagnosticResult } from './diagnosticEngine';
import { formatDateBR, formatDateTimeBR, formatStandardDocFilename, toIsoDate } from './formatters';
import type { BasicDiagnosticSummary } from './portalAccess';

export interface ConsolidatedActionItem {
  titulo: string;
  orgao: string;
  validadeLabel: string;
  detalhe: string;
}

export interface ConsolidatedDiagnosticPdfInput {
  empresa: EmpresaConfig;
  userProfile?: Pick<UserProfile, 'nome' | 'email'> | null;
  client?: Client | null;
  dependents?: Dependent[];
  activeCase?: Case | null;
  lead?: Lead | null;
  result?: DiagnosticResult | null;
  basicSummary?: BasicDiagnosticSummary | null;
  assessments?: ViabilityAssessment[];
  docs?: CaseDocument[];
  generatedAtIso?: string;
}

export interface ConsolidatedDiagnosticPdfModel {
  documentTitle: string;
  protocolo: string;
  emitidoEm: string;
  versaoRegras: string;
  titular: {
    nome: string;
    email: string;
    whatsapp: string;
    documento: string;
    cidadeUf: string;
    profissao: string;
    grupoFamiliar: string;
  };
  diagnostico: {
    subcategoriaCodigo: string;
    subcategoriaNome: string;
    subcategoriaEspanhol?: string;
    notaViabilidade: number | null;
    veredito: string;
    confianca: string;
    permiteTrabalharLabel: string;
    permiteDentroChileLabel: string;
    levaDefinitivaLabel: string;
    statusSermig: string;
    etapaLabel: string;
    resumoExecutivo: string;
    caminhoOperacional?: string;
  };
  dimensoes: {
    nome: string;
    pontos: number;
    maximo: number;
    percentual: number;
    observacao: string;
  }[];
  parametrosTriagem: { label: string; value: string }[];
  alertas: string[];
  recomendacoes: {
    pontosFortes: string[];
    acoesImediatas: ConsolidatedActionItem[];
    acoes30Dias: ConsolidatedActionItem[];
    acoesAntesProtocolo: ConsolidatedActionItem[];
    roteiroFases: { fase: number; titulo: string; foco: string; resumo: string }[];
    cronograma: {
      preparacao: string;
      protocolo: string;
      resposta: string;
    } | null;
    alternativas: {
      codigo: string;
      nome: string;
      aderencia: number;
      permiteDentroChile: string;
    }[];
  };
  checklistDocumentos: {
    nome: string;
    detalhes: string;
    status: string;
  }[];
  pareceresConsultoria: {
    versao: number;
    notaGeral: number;
    autorNome: string;
    data: string;
    enquadramentoLegal: string;
    elegibilidadeRiscos?: string;
    fundamentacaoNormativa?: string;
    recomendacoes: string;
  }[];
  notaConsultor?: string;
  referenciasLegais: string[];
  avisoLegal: string;
}

const OBJECTIVE_LABELS: Record<string, string> = {
  explorar: 'Morar no Chile (Residência Geral / Mercosul)',
  morar_brasil_chile: 'Mudança do Brasil para o Chile',
  trabalhar: 'Trabalho formal com empresa no Chile',
  estudar: 'Estudos em instituição reconhecida no Chile',
  nomade_digital: 'Trabalho remoto / Nômade Digital',
  aposentado_rentista: 'Aposentado ou renda passiva',
  investir: 'Investimento ou empreendedorismo',
  familia: 'Reunificação familiar',
  dependente_titular: 'Dependente de titular residente',
  outro: 'Outro objetivo migratório',
};

const RENDA_LABELS: Record<string, string> = {
  abaixo_1000: 'Abaixo de US$ 1.000/mês',
  '1000_2500': 'US$ 1.000 a US$ 2.500/mês',
  acima_2500: 'Acima de US$ 2.500/mês',
};

function cleanText(val: unknown, fallback = '—'): string {
  if (val === null || val === undefined) return fallback;
  const text = String(val).trim();
  return text.length > 0 ? text : fallback;
}

function dedupeNonEmpty(items: Array<string | null | undefined>, max = 10): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = (raw || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

function extractTriageParameters(
  answers?: Partial<DiagnosticAnswers> | null,
  basicSummary?: BasicDiagnosticSummary | null,
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];

  if (answers) {
    if (answers.objetivo) {
      rows.push({
        label: 'Objetivo principal',
        value: OBJECTIVE_LABELS[answers.objetivo] || answers.objetivo.replace(/_/g, ' '),
      });
    }
    if (answers.localizacao) {
      rows.push({ label: 'Localização atual', value: answers.localizacao });
    }
    if (answers.prazoPretendido) {
      rows.push({ label: 'Horizonte de mudança', value: answers.prazoPretendido });
    }
    if (typeof answers.mesesResidenciaChile === 'number' && answers.mesesResidenciaChile > 0) {
      rows.push({ label: 'Tempo de residência no Chile', value: `${answers.mesesResidenciaChile} mês(es)` });
    }
    if (answers.nacionalidadeBrasileira !== null && answers.nacionalidadeBrasileira !== undefined) {
      rows.push({
        label: 'Nacionalidade',
        value: answers.nacionalidadeBrasileira
          ? 'Brasileira'
          : cleanText(answers.segundaNacionalidadeQual, 'Outra nacionalidade'),
      });
    }
    if (answers.passaporteStatus) {
      rows.push({
        label: 'Passaporte / documento de viagem',
        value: `${answers.passaporteStatus.replace(/_/g, ' ')}${
          answers.passaporteValidadeMeses ? ` (${answers.passaporteValidadeMeses} meses)` : ''
        }`,
      });
    }
    if (answers.vinculoFamiliarChile) {
      rows.push({
        label: 'Vínculo familiar no Chile',
        value: answers.vinculoTipo || (answers.vinculoFormalizado ? 'Vínculo formalizado' : 'Informado'),
      });
    }
    if (answers.faixaRendaMensalUsd) {
      rows.push({
        label: 'Faixa de renda mensal',
        value: RENDA_LABELS[answers.faixaRendaMensalUsd] || answers.faixaRendaMensalUsd,
      });
    }
    if (answers.familiaAcompanhante !== null && answers.familiaAcompanhante !== undefined) {
      rows.push({
        label: 'Composição familiar',
        value: answers.familiaAcompanhante
          ? `Titular + ${Math.max(1, answers.quantidadeDependentes || 1)} dependente(s)`
          : 'Aplicação individual',
      });
    }
    const risks = [
      answers.overstay ? 'Permanência excedida (overstay)' : null,
      answers.ordenAbandono ? 'Ordem de abandono' : null,
      answers.rejeicaoAnterior ? 'Rejeição anterior no SERMIG' : null,
      answers.antecedentesCriminais ? 'Antecedentes criminais declarados' : null,
    ].filter((r): r is string => Boolean(r));

    rows.push({
      label: 'Ocorrências declaradas na triagem',
      value: risks.length > 0 ? risks.join('; ') : 'Nenhuma ocorrência impeditiva declarada',
    });
    return rows;
  }

  if (basicSummary?.perfilResumo) {
    rows.push({ label: 'Objetivo principal', value: basicSummary.perfilResumo.objetivo });
    rows.push({ label: 'Localização atual', value: basicSummary.perfilResumo.localizacao });
    rows.push({ label: 'Horizonte de mudança', value: basicSummary.perfilResumo.prazo });
    rows.push({ label: 'Composição familiar', value: basicSummary.perfilResumo.familia });
  }

  return rows;
}

function buildDefaultMilestones(): { fase: number; titulo: string; foco: string; resumo: string }[] {
  return [
    {
      fase: 1,
      titulo: 'Enquadramento & Estratégia SERMIG',
      foco: 'Definição da subcategoria',
      resumo: 'Validação técnica da subcategoria elegível, composição familiar e eventuais restrições legais.',
    },
    {
      fase: 2,
      titulo: 'Emissão, Apostila de Haia & Tradução',
      foco: 'Regra crítica dos 60 dias',
      resumo: 'Sequenciamento correto das certidões brasileiras (como Antecedentes PF) para evitar vencimento antes do envio.',
    },
    {
      fase: 3,
      titulo: 'Protocolo Oficial no Portal SERMIG',
      foco: 'Acompanhamento de exigências',
      resumo: 'Envio digital completo do dossiê, monitoramento de subsanaciones e emissão do Estampado Electrónico.',
    },
    {
      fase: 4,
      titulo: 'Chegada & Emissão da Cédula (RUT)',
      foco: 'Registro Civil do Chile',
      resumo: 'Registro regular de ingresso com Estampado Electrónico e agendamento para emissão da Cédula chilena (RUT).',
    },
  ];
}

export function buildConsolidatedDiagnosticFilename(nome?: string | null, dateIso?: string): string {
  const safeDate = dateIso ? toIsoDate(new Date(dateIso)) : toIsoDate(new Date());
  return formatStandardDocFilename(
    cleanText(nome, 'CLIENTE'),
    'RESUMO_DIAGNOSTICO_MIGRATORIO',
    safeDate,
    'pdf',
  );
}

/**
 * Consolida os dados do diagnóstico migratório atual no Portal do Cliente
 * (triagem, motor de elegibilidade, resumo básico, caso ativo, documentos e pareceres)
 * em um modelo estruturado pronto para renderização via @react-pdf/renderer.
 */
export function buildConsolidatedDiagnosticSummary(
  input: ConsolidatedDiagnosticPdfInput,
): ConsolidatedDiagnosticPdfModel {
  const {
    empresa,
    userProfile,
    client,
    dependents = [],
    activeCase,
    lead,
    result,
    basicSummary,
    assessments = [],
    docs = [],
    generatedAtIso,
  } = input;

  const answers = lead?.respostasTriagem || null;
  const latestAssessment = assessments[0] || null;
  const nowDate = generatedAtIso ? new Date(generatedAtIso) : new Date();
  const emitidoEm = formatDateTimeBR(nowDate);

  const nome = cleanText(
    client?.nomeCompleto || lead?.nome || answers?.nome || basicSummary?.nome || userProfile?.nome,
    'Cliente D&M Integra Chile',
  );
  const email = cleanText(client?.email || lead?.email || answers?.email || userProfile?.email);
  const whatsapp = cleanText(client?.whatsapp || lead?.whatsapp || answers?.whatsapp);
  const passaporteNumero =
    typeof client?.passaporte?.numero === 'string' && client.passaporte.numero.trim()
      ? `Passaporte ${client.passaporte.numero.trim()}`
      : null;
  const documento = cleanText(client?.cpf || passaporteNumero, 'Não informado');
  const cidadeUf = cleanText(answers?.cidadeUf || lead?.cidadeUf || client?.enderecoCompleto, 'Não informado');
  const profissao = cleanText(client?.profissao, 'Não informada');

  const grupoFamiliar =
    dependents.length > 0
      ? `Titular + ${dependents.length} dependente(s): ${dependents.map((d) => d.nomeCompleto).join(', ')}`
      : basicSummary?.familiaResumo ||
        (answers?.familiaAcompanhante
          ? `Titular + ${Math.max(1, answers.quantidadeDependentes || 1)} dependente(s)`
          : 'Aplicação individual (titular)');

  const subcategoriaCodigo = cleanText(
    result?.recomendada?.visa.codigo || basicSummary?.subcategoriaCodigo || activeCase?.subcategoriaIa,
    'SERMIG',
  );
  const subcategoriaNome = cleanText(
    result?.recomendada?.visa.nomePortugues ||
      basicSummary?.subcategoriaNome ||
      lead?.subcategoriaSugerida ||
      activeCase?.titulo ||
      activeCase?.tipoServico,
    'Enquadramento sob análise técnica',
  );
  const subcategoriaEspanhol =
    result?.recomendada?.visa.nomeEspanhol || basicSummary?.subcategoriaEspanhol || undefined;

  const notaViabilidade =
    typeof result?.viabilidade?.total === 'number'
      ? Math.round(result.viabilidade.total)
      : typeof latestAssessment?.notaGeral === 'number'
        ? Math.round(latestAssessment.notaGeral)
        : typeof basicSummary?.notaViabilidade === 'number'
          ? Math.round(basicSummary.notaViabilidade)
          : typeof lead?.notaViabilidade === 'number'
            ? Math.round(lead.notaViabilidade)
            : typeof activeCase?.notaViabilidadeGeral === 'number'
              ? Math.round(activeCase.notaViabilidadeGeral)
              : null;

  const veredito = cleanText(
    result?.viabilidade?.veredito ||
      basicSummary?.veredito ||
      (notaViabilidade !== null
        ? notaViabilidade >= 75
          ? 'Perfil com alta aderência técnica'
          : notaViabilidade >= 50
            ? 'Perfil viável mediante planejamento técnico'
            : 'Perfil requer estratégia prévia com consultor'
        : 'Em avaliação pela consultoria'),
  );

  const confianca = cleanText(result?.confianca || basicSummary?.confianca || lead?.confianca, 'Em validação');

  const permiteTrabalhar = result?.recomendada?.visa.permiteTrabalhar ?? basicSummary?.permiteTrabalhar;
  const permiteTrabalharLabel =
    permiteTrabalhar === true
      ? 'Autoriza atividade remunerada'
      : permiteTrabalhar === false
        ? 'Restrito conforme subcategoria'
        : 'Conforme enquadramento SERMIG';

  const permiteDentro = result?.recomendada?.visa.permiteDentroChile || basicSummary?.permiteDentroChile;
  const permiteDentroChileLabel = permiteDentro ? `Pedido no Chile: ${permiteDentro}` : 'Regra geral: pedido do exterior';

  const levaDefinitiva = result?.recomendada?.visa.levaDefinitiva ?? basicSummary?.levaDefinitiva;
  const levaDefinitivaLabel =
    levaDefinitiva === true
      ? 'Elegível à Residência Definitiva'
      : levaDefinitiva === false
        ? 'Não converte diretamente'
        : 'Sujeito às regras da subcategoria';

  const currentStage = activeCase?.etapaPipeline || null;
  const stageMeta = currentStage ? PIPELINE_STAGES.find((st) => st.numero === currentStage) : null;
  const statusSermig = cleanText(activeCase?.statusSermig, 'Pré-protocolo / Diagnóstico');
  const etapaLabel = currentStage
    ? `Etapa ${currentStage} de 15${stageMeta ? ` — ${stageMeta.nome}` : ''}`
    : lead?.createdAt
      ? `Diagnóstico registrado em ${formatDateBR(lead.createdAt)}`
      : 'Diagnóstico migratório inicial';

  const resumoExecutivo = cleanText(
    latestAssessment?.enquadramentoLegal ||
      result?.recomendada?.motivo ||
      basicSummary?.resumoBasico ||
      result?.mensagemDadosInsuficientes,
    'Resumo consolidado gerado a partir dos dados cadastrais e do diagnóstico migratório atual no Portal do Cliente.',
  );

  const caminhoOperacional = result?.caminho ? result.caminho.trim() : undefined;

  const dimensoes =
    result?.viabilidade?.dimensoes && result.viabilidade.dimensoes.length > 0
      ? result.viabilidade.dimensoes.map((d) => ({
          nome: d.nome,
          pontos: Math.round(d.pontos),
          maximo: Math.round(d.maximo),
          percentual: d.maximo > 0 ? Math.min(100, Math.max(0, Math.round((d.pontos / d.maximo) * 100))) : 0,
          observacao: d.observacao,
        }))
      : basicSummary?.dimensoes || [];

  const parametrosTriagem = extractTriageParameters(answers, basicSummary);

  const alertas = dedupeNonEmpty([
    ...(result?.alertas || []),
    ...(result?.contradicoes || []).map((c) => `${c.titulo}: ${c.perguntaEsclarecimento}`),
    ...(result?.flagsRevisaoConsultor || []).map((f) => `Revisão com consultor: ${f.label}`),
    ...(lead?.flagsRisco || []),
    ...(basicSummary?.pontosAtencao || []),
    basicSummary?.alertaGeral,
  ]);

  const hasBasicHighlights = Boolean(basicSummary?.pontosFortes && basicSummary.pontosFortes.length > 0);
  const pontosFortes = dedupeNonEmpty(
    [
      ...(basicSummary?.pontosFortes || []),
      result?.recomendada?.motivo,
      ...(result?.explicacaoCliente || []),
      !hasBasicHighlights && permiteTrabalhar === true
        ? 'A subcategoria indicada permite trabalhar regularmente no Chile.'
        : null,
      !hasBasicHighlights && levaDefinitiva === true
        ? 'Rota compatível com futura solicitação de Residência Definitiva dentro da janela legal.'
        : null,
    ],
    4,
  );

  const mapActionItems = (
    items?: Array<{ titulo: string; orgao: string; validadeDias: number; detalhe: string }>,
  ): ConsolidatedActionItem[] =>
    (items || []).map((item) => ({
      titulo: item.titulo,
      orgao: item.orgao,
      validadeLabel: item.validadeDias > 0 ? `Validade: ${item.validadeDias} dias` : 'Sem vencimento curto',
      detalhe: item.detalhe,
    }));

  const acoesImediatas = mapActionItems(result?.planoAcao?.facaAgora);
  const acoes30Dias = mapActionItems(result?.planoAcao?.em30Dias);
  const acoesAntesProtocolo = mapActionItems(result?.planoAcao?.antesProtocolo);

  const roteiroFases =
    basicSummary?.roteiroMacro && basicSummary.roteiroMacro.length > 0
      ? basicSummary.roteiroMacro
      : buildDefaultMilestones();

  const cronograma = result?.cronogramaFaixas
    ? {
        preparacao: result.cronogramaFaixas.preparacaoDocumental,
        protocolo: result.cronogramaFaixas.protocoloSermig,
        resposta: result.cronogramaFaixas.respostaSermig,
      }
    : null;

  const alternativas =
    result?.top3 && result.top3.length > 1
      ? result.top3
          .slice(1, 3)
          .filter((c) => Boolean(c?.visa))
          .map((c) => ({
            codigo: c.visa.codigo,
            nome: c.visa.nomePortugues,
            aderencia: Math.round(c.nota),
            permiteDentroChile: c.visa.permiteDentroChile,
          }))
      : basicSummary?.alternativasMapeadas || [];

  const checklistDocumentos: { nome: string; detalhes: string; status: string }[] =
    docs.length > 0
      ? [...docs]
          .sort((a, b) => a.ordemEmissao - b.ordemEmissao)
          .slice(0, 14)
          .map((d) => ({
            nome: `${d.nomeDocumento}${d.pessoa && d.pessoa !== 'Titular' ? ` (${d.pessoa})` : ''}`,
            detalhes: [
              d.obrigatorio ? 'Obrigatório' : 'Complementar',
              d.exigeApostila ? (d.apostilado ? 'Apostila OK' : 'Exige Apostila de Haia') : null,
              d.exigeTraducao ? (d.traduzido ? 'Tradução OK' : 'Exige Tradução') : null,
            ]
              .filter(Boolean)
              .join(' · '),
            status: d.status,
          }))
      : (result?.checklistProntidao?.itens || []).slice(0, 14).map((item) => ({
          nome: item.nomeDocumento,
          detalhes: [
            item.obrigatorio ? 'Obrigatório' : 'Opcional',
            item.exigeApostila ? 'Apostila de Haia' : null,
            item.exigeTraducao ? 'Tradução oficial' : null,
          ]
            .filter(Boolean)
            .join(' · '),
          status: item.statusInicial,
        }));

  const pareceresConsultoria = assessments.map((ass) => ({
    versao: ass.versao,
    notaGeral: Math.round(ass.notaGeral || 0),
    autorNome: cleanText(ass.autorNome, empresa.responsavel_tecnico || 'Equipe Técnica'),
    data: formatDateBR(ass.createdAt),
    enquadramentoLegal: cleanText(ass.enquadramentoLegal),
    elegibilidadeRiscos: ass.elegibilidadeRiscos?.trim() || undefined,
    fundamentacaoNormativa: ass.fundamentacaoNormativa?.trim() || undefined,
    recomendacoes: cleanText(ass.recomendacoes),
  }));

  const notaConsultor = activeCase?.parecerConsultor?.trim() || lead?.notas?.trim() || undefined;

  const referenciasLegais = dedupeNonEmpty(
    [
      ...(result?.fontesLegais || []).map((f) => `${f.titulo}${f.orgaoEmissor ? ` (${f.orgaoEmissor})` : ''}`),
      ...assessments.map((a) => a.fundamentacaoNormativa),
      'Lei Nº 21.325 (Ley de Migración y Extranjería — Chile)',
      'Decreto Supremo Nº 177/2022 (Subcategorias de Residência Temporal)',
    ],
    6,
  );

  const protocolo = cleanText(activeCase?.numeroPedidoSermig || activeCase?.id || lead?.id || client?.id, 'DIAGNOSTICO');
  const versaoRegras = cleanText(result?.versaoRegras?.versao || lead?.versaoRegras, 'Base SERMIG 2026');

  return {
    documentTitle: `Resumo Consolidado do Diagnóstico Migratório — ${nome}`,
    protocolo,
    emitidoEm,
    versaoRegras,
    titular: {
      nome,
      email,
      whatsapp,
      documento,
      cidadeUf,
      profissao,
      grupoFamiliar,
    },
    diagnostico: {
      subcategoriaCodigo,
      subcategoriaNome,
      subcategoriaEspanhol,
      notaViabilidade,
      veredito,
      confianca,
      permiteTrabalharLabel,
      permiteDentroChileLabel,
      levaDefinitivaLabel,
      statusSermig,
      etapaLabel,
      resumoExecutivo,
      caminhoOperacional,
    },
    dimensoes,
    parametrosTriagem,
    alertas,
    recomendacoes: {
      pontosFortes,
      acoesImediatas,
      acoes30Dias,
      acoesAntesProtocolo,
      roteiroFases,
      cronograma,
      alternativas,
    },
    checklistDocumentos,
    pareceresConsultoria,
    notaConsultor,
    referenciasLegais,
    avisoLegal: cleanText(
      empresa.avisoLegal,
      'Este resumo consolidado tem caráter orientativo com base nos dados declarados e na normativa vigente do SERMIG, não substituindo decisão do órgão migratório chileno.',
    ),
  };
}
