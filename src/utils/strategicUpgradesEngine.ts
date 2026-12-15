import type {
  CaseDocument,
  Client,
  Dependent,
  DiagnosticAnswers,
  FinancialRecord,
  Lead,
} from '../types/domain';
import { getEffectiveFinancialStatus } from './financeUtils';

// =============================================================================
// 1. Comparador "Qual Visto Combina Comigo?" (Quiz de 45s)
// =============================================================================
export type VisaQuizRouteId =
  | 'mercosul'
  | 'trabalho'
  | 'rentista'
  | 'nomade_servicos'
  | 'estudante';

export interface VisaQuizAnswers {
  isMercosulCitizen: boolean;
  mainGoal: 'morar_trabalhar' | 'trabalho_remoto' | 'aposentadoria_renda' | 'estudar' | 'empreender';
  hasChileJobOffer: boolean;
  monthlyPassiveOrRemoteBrl: number;
  currentLocation: 'brasil' | 'chile_turista';
  bringingFamily: boolean;
  /** Optional Art. 69 Ley 21.325 exception: spouse/partner/parent/child who is Chilean or Definitive Resident */
  hasChileanFamilyTie?: boolean;
}

export interface VisaQuizComparisonOption {
  id: VisaQuizRouteId;
  name: string;
  badge: string;
  fitScore: number; // 0..100
  recommended: boolean;
  estimatedMonthsLabel: string;
  officialFeeUsd: number;
  estimatedTotalBrl: number;
  estimatedTotalClp: number;
  allowsWork: string;
  locationRule: string;
  pros: string[];
  cautions: string[];
  summary: string;
}

export function evaluateVisaQuizComparison(
  answers: VisaQuizAnswers,
  rates: { brlToClp: number; usdBrl: number },
): VisaQuizComparisonOption[] {
  const safeBrlToClp = rates.brlToClp > 50 ? rates.brlToClp : 180.05;
  const safeUsdBrl = rates.usdBrl > 2 ? rates.usdBrl : 5.76;
  const familyMultiplier = answers.bringingFamily ? 1.45 : 1;
  const hasFamilyException = Boolean(answers.hasChileanFamilyTie);
  // Reciprocidade Brasil-Chile (Art. 40 Ley 21.325): US$ 90/adulto para brasileiros (menores de 18 isentos)
  const reciprocityFeeUsd = answers.isMercosulCitizen ? 90 : 250;

  const buildOption = (
    id: VisaQuizRouteId,
    name: string,
    badge: string,
    score: number,
    estimatedMonthsLabel: string,
    officialFeeUsd: number,
    prepDocsBrl: number,
    allowsWork: string,
    locationRule: string,
    pros: string[],
    cautions: string[],
    summary: string,
  ): VisaQuizComparisonOption => {
    const clamped = Math.max(15, Math.min(99, Math.round(score)));
    const totalBrl = Math.round((officialFeeUsd * safeUsdBrl + prepDocsBrl) * familyMultiplier);
    return {
      id,
      name,
      badge,
      fitScore: clamped,
      recommended: false,
      estimatedMonthsLabel,
      officialFeeUsd,
      estimatedTotalBrl: totalBrl,
      estimatedTotalClp: Math.round(totalBrl * safeBrlToClp),
      allowsWork,
      locationRule,
      pros,
      cautions,
      summary,
    };
  };

  // Mercosul (Acuerdo Residencia Mercosur — Art. 70 / D.S. 177/2022 Subcat. 15)
  let mercosulScore = answers.isMercosulCitizen ? 88 : 15;
  if (answers.isMercosulCitizen && answers.currentLocation === 'brasil') mercosulScore += 8;
  if (answers.isMercosulCitizen && answers.currentLocation === 'chile_turista') {
    mercosulScore += hasFamilyException ? 2 : -18;
  }
  if (answers.mainGoal === 'morar_trabalhar' || answers.mainGoal === 'empreender') mercosulScore += 4;

  // Trabalho (Actividades Lícitas Remuneradas — D.S. 177/2022 Subcat. 02)
  let trabalhoScore = answers.hasChileJobOffer ? 86 : 38;
  if (answers.mainGoal === 'morar_trabalhar') trabalhoScore += 8;
  if (answers.currentLocation === 'brasil') trabalhoScore += 4;

  // Rentista / Jubilado (D.S. 177/2022 Subcat. 11)
  let rentistaScore = answers.mainGoal === 'aposentadoria_renda' ? 84 : 42;
  if (answers.monthlyPassiveOrRemoteBrl >= 7500) rentistaScore += 12;
  else if (answers.monthlyPassiveOrRemoteBrl < 4500) rentistaScore -= 20;

  // Trabalho Remoto / Mercosul Digital
  let nomadeScore = answers.mainGoal === 'trabalho_remoto' ? 80 : 40;
  if (answers.monthlyPassiveOrRemoteBrl >= 6500) nomadeScore += 10;
  if (answers.isMercosulCitizen) nomadeScore += 4;

  // Estudante (D.S. 177/2022 Subcat. 03)
  const estudanteScore = answers.mainGoal === 'estudar' ? 92 : 25;

  const insideChileFamilyNote =
    answers.currentLocation === 'chile_turista' && hasFamilyException
      ? 'Exceção Art. 69 Ley 21.325: vínculo familiar direto com chileno/residente definitivo permite protocolar de dentro do Chile (Reunificação Familiar).'
      : 'Protocolo obrigatório fora do Chile (do Brasil) na 1ª solicitação (Art. 69 Ley 21.325)';

  const options: VisaQuizComparisonOption[] = [
    buildOption(
      'mercosul',
      'Residência Temporária Mercosul',
      'Mais versátil para brasileiros',
      mercosulScore,
      '3 a 6 meses (média estimada; até 8 meses em cenários com exigências)',
      reciprocityFeeUsd,
      450,
      'Sim — trabalho formal, autônomo ou empresa própria',
      insideChileFamilyNote,
      [
        'Dispensa contrato prévio de trabalho ou comprovação de renda fixa elevada',
        'Dispensa tradução juramentada de certidões brasileiras no SERMIG (Decreto Nº 5.852/2006)',
        'Caminho direto para Residência Definitiva após 24 meses (ou 12 meses com vínculo chileno)',
      ],
      answers.currentLocation === 'chile_turista'
        ? hasFamilyException
          ? [
              'Com vínculo familiar chileno, avalie Reunificação Familiar (Subcat. 01) para protocolar legalmente de dentro do Chile',
            ]
          : ['Regra Ley 21.325 Art. 69 exige protocolar estando fora do Chile (sem exceção familiar)']
        : ['Antecedentes criminais PF vencem em 60 dias — emitir e apostilar na ordem certa'],
      'Rota padrão ouro para cidadãos brasileiros pela flexibilidade profissional e dispensa de tradução no SERMIG.',
    ),
    buildOption(
      'trabalho',
      'Visto por Oferta de Trabalho',
      'Vínculo com empregador chileno',
      trabalhoScore,
      '3 a 5 meses',
      reciprocityFeeUsd,
      620,
      'Sim — vínculo inicial com contrato chileno registrado',
      insideChileFamilyNote,
      [
        'Ideal para quem já possui proposta formal de empresa no Chile',
        'Permite incluir cônjuge e filhos como dependentes no mesmo processo',
      ],
      [
        'Exige contrato redigido com cláusulas migratórias oficiais (D.S. Nº 177/2022)',
        'Empresa contratante precisa estar regularizada no SII chileno',
      ],
      'Indicado para profissionais relocados ou contratados por empresas estabelecidas no Chile.',
    ),
    buildOption(
      'rentista',
      'Visto Rentista / Aposentado',
      'Renda passiva ou aposentadoria',
      rentistaScore,
      '4 a 6 meses',
      reciprocityFeeUsd,
      920,
      'Sim — após emissão do RUT, além da renda comprovada',
      'Protocolo do Brasil com comprovação contínua de rendimentos apostilados e traduzidos',
      [
        'Excelente para aposentados, investidores e titulares de renda de imóveis/dividendos',
        'Estabilidade migratória para famílias e planejamento patrimonial (Subcat. 11)',
      ],
      [
        'Requer extratos, declarações de IR e comprovantes apostilados e traduzidos ao espanhol',
        'Renda mensal precisa cobrir titular + dependentes conforme critério SERMIG',
      ],
      'Rota estruturada para quem tem renda passiva previsível ou benefício previdenciário.',
    ),
    buildOption(
      'nomade_servicos',
      'Trabalho Remoto / Nômade Digital',
      'Renda em R$ ou USD',
      nomadeScore,
      '3 a 6 meses (média estimada; até 8 meses em cenários com exigências)',
      reciprocityFeeUsd,
      480,
      'Sim — prestação de serviços internacionais e trabalho local',
      insideChileFamilyNote,
      [
        'Para cidadãos brasileiros, o Acordo Mercosul costuma oferecer maior flexibilidade do que um visto específico de trabalho remoto/nômade',
        'Mantém renda em Real/Dólar e aproveita isenção de 3 anos sobre renda estrangeira (Art. 3º DL 824)',
      ],
      [
        'Planejar residência fiscal (Saída Definitiva / Acordo Brasil–Chile Decreto Nº 4.852/2003)',
      ],
      'Para cidadãos brasileiros, o Acordo Mercosul costuma oferecer maior flexibilidade do que um visto específico de trabalho remoto/nômade, permitindo atuar tanto remotamente quanto no mercado local.',
    ),
    buildOption(
      'estudante',
      'Residência para Estudantes',
      'Graduação, pós ou intercâmbio',
      estudanteScore,
      '2 a 4 meses',
      answers.isMercosulCitizen ? 90 : 150,
      540,
      'Parcial — até 30h/semana com autorização compatível',
      'Protocolo do exterior mediante carta de matrícula reconhecida pelo Estado chileno',
      [
        'Análise focada na instituição de ensino reconhecida pelo MINEDUC',
        'Possibilidade de migrar para categoria laboral/Mercosul após conclusão',
      ],
      [
        'Exige comprovação de sustento financeiro durante o período acadêmico',
        'Tempo como estudante não habilita diretamente à Definitiva (D.S. Nº 296/2022)',
      ],
      'Voltado para quem ingressará em universidade, mestrado, doutorado ou curso reconhecido.',
    ),
  ];

  options.sort((a, b) => b.fitScore - a.fitScore);
  if (options.length > 0) {
    options[0].recommended = true;
  }
  return options;
}

// =============================================================================
// 2. Link de Diagnóstico Compartilhável + Continuidade
// =============================================================================
export interface SharedDiagnosticPayload {
  v: 1;
  code: string;
  nome?: string;
  cidadeUf?: string;
  localizacao: DiagnosticAnswers['localizacao'];
  objetivo: DiagnosticAnswers['objetivo'];
  composicaoFamiliar: DiagnosticAnswers['composicaoFamiliar'];
  quantidadeDependentes: number;
  prazoPretendido: DiagnosticAnswers['prazoPretendido'];
  nacionalidadeBrasileira: boolean;
  passaporteStatus: DiagnosticAnswers['passaporteStatus'];
  vinculoFamiliarChile: boolean;
  possuiOfertaTrabalhoFormal: boolean;
  possuiRendaPassiva: boolean;
  possuiMatriculaReconhecida: boolean;
  faixaRendaMensalUsd: DiagnosticAnswers['faixaRendaMensalUsd'];
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildShortDiagnosticCode(seedText: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `DM-${(hash >>> 0).toString(36).toUpperCase().slice(0, 6).padStart(6, '0')}`;
}

export function encodeDiagnosticShareToken(answers: Partial<DiagnosticAnswers>): {
  token: string;
  code: string;
} {
  const summaryKey = `${answers.nome || ''}|${answers.localizacao || ''}|${answers.objetivo || ''}|${answers.composicaoFamiliar || ''}`;
  const code = buildShortDiagnosticCode(summaryKey);
  const payload: SharedDiagnosticPayload = {
    v: 1,
    code,
    nome: (answers.nome || '').slice(0, 60),
    cidadeUf: (answers.cidadeUf || '').slice(0, 50),
    localizacao: answers.localizacao || 'No Brasil',
    objetivo: answers.objetivo || 'explorar',
    composicaoFamiliar: answers.composicaoFamiliar || 'individual',
    quantidadeDependentes: Math.max(0, Math.min(8, Number(answers.quantidadeDependentes) || 0)),
    prazoPretendido: answers.prazoPretendido || '1 a 3 meses',
    nacionalidadeBrasileira: answers.nacionalidadeBrasileira !== false,
    passaporteStatus: answers.passaporteStatus || 'valido',
    vinculoFamiliarChile: Boolean(answers.vinculoFamiliarChile),
    possuiOfertaTrabalhoFormal: Boolean(answers.possuiOfertaTrabalhoFormal),
    possuiRendaPassiva: Boolean(answers.possuiRendaPassiva),
    possuiMatriculaReconhecida: Boolean(answers.possuiMatriculaReconhecida),
    faixaRendaMensalUsd: answers.faixaRendaMensalUsd || '1000_2500',
  };
  return {
    token: toBase64Url(JSON.stringify(payload)),
    code,
  };
}

export function decodeDiagnosticShareToken(token: string): SharedDiagnosticPayload | null {
  if (!token || token.length > 2048) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(token.trim())) as Partial<SharedDiagnosticPayload>;
    if (!parsed || parsed.v !== 1 || typeof parsed.code !== 'string') return null;
    return {
      v: 1,
      code: parsed.code.slice(0, 16),
      nome: typeof parsed.nome === 'string' ? parsed.nome.slice(0, 60) : '',
      cidadeUf: typeof parsed.cidadeUf === 'string' ? parsed.cidadeUf.slice(0, 50) : '',
      localizacao: parsed.localizacao || 'No Brasil',
      objetivo: parsed.objetivo || 'explorar',
      composicaoFamiliar: parsed.composicaoFamiliar || 'individual',
      quantidadeDependentes: Math.max(0, Math.min(8, Number(parsed.quantidadeDependentes) || 0)),
      prazoPretendido: parsed.prazoPretendido || '1 a 3 meses',
      nacionalidadeBrasileira: parsed.nacionalidadeBrasileira !== false,
      passaporteStatus: parsed.passaporteStatus || 'valido',
      vinculoFamiliarChile: Boolean(parsed.vinculoFamiliarChile),
      possuiOfertaTrabalhoFormal: Boolean(parsed.possuiOfertaTrabalhoFormal),
      possuiRendaPassiva: Boolean(parsed.possuiRendaPassiva),
      possuiMatriculaReconhecida: Boolean(parsed.possuiMatriculaReconhecida),
      faixaRendaMensalUsd: parsed.faixaRendaMensalUsd || '1000_2500',
    };
  } catch {
    return null;
  }
}

// =============================================================================
// 3. Calculadora de Custo Familiar (Titular + Cônjuge + Filhos · Fonasa vs Isapre)
// =============================================================================
export interface FamilyBudgetInput {
  adultsCount: number; // 1 ou 2
  childrenCount: number; // 0..5
  healthSystem: 'fonasa' | 'isapre';
  schoolTier: 'publica' | 'subvencionada' | 'privada';
  baseMonthlyCityClp: number;
  brlToClp: number;
  reserveMonths: number;
}

export interface FamilyBudgetBreakdown {
  totalMembers: number;
  monthlyHealthClp: number;
  monthlySchoolClp: number;
  monthlyFoodExtraClp: number;
  monthlyHousingAdjustmentClp: number;
  monthlyFamilyExtraClp: number;
  monthlyTotalClp: number;
  monthlyTotalBrl: number;
  arrivalFamilyReserveClp: number;
  arrivalFamilyReserveBrl: number;
  visaAndDocsExtraBrl: number;
}

export function computeFamilyRelocationBudget(input: FamilyBudgetInput): FamilyBudgetBreakdown {
  const adults = Math.max(1, Math.min(2, Math.round(input.adultsCount)));
  const children = Math.max(0, Math.min(5, Math.round(input.childrenCount)));
  const totalMembers = adults + children;
  const safeRate = input.brlToClp > 50 ? input.brlToClp : 180.05;
  const reserveMonths = Math.max(1, Math.min(12, Math.round(input.reserveMonths)));

  // Saúde no Chile: Fonasa (estimativa plano/copagamentos) vs Isapre (planos privados em UF)
  const healthPerAdultClp = input.healthSystem === 'isapre' ? 145000 : 48000;
  const healthPerChildClp = input.healthSystem === 'isapre' ? 92000 : 22000;
  const monthlyHealthClp = adults * healthPerAdultClp + children * healthPerChildClp;

  // Educação por filho (mensalidade média em CLP)
  const schoolPerChildClp =
    input.schoolTier === 'privada'
      ? 360000
      : input.schoolTier === 'subvencionada'
        ? 110000
        : 25000; // uniforme/materiais escola pública
  const monthlySchoolClp = children * schoolPerChildClp;

  // Alimentação e transporte adicional por dependente
  const extraDependents = Math.max(0, totalMembers - 1);
  const monthlyFoodExtraClp = Math.round(extraDependents * 165000);
  const monthlyHousingAdjustmentClp =
    children >= 2 ? 240000 : children === 1 ? 130000 : adults === 2 ? 75000 : 0;

  const monthlyFamilyExtraClp =
    monthlyHealthClp + monthlySchoolClp + monthlyFoodExtraClp + monthlyHousingAdjustmentClp;
  const monthlyTotalClp = Math.round(input.baseMonthlyCityClp + monthlyFamilyExtraClp);
  const monthlyTotalBrl = Math.round(monthlyTotalClp / safeRate);

  const arrivalFamilyReserveClp = monthlyTotalClp * reserveMonths;
  const arrivalFamilyReserveBrl = Math.round(arrivalFamilyReserveClp / safeRate);
  const visaAndDocsExtraBrl = extraDependents * 1450;

  return {
    totalMembers,
    monthlyHealthClp,
    monthlySchoolClp,
    monthlyFoodExtraClp,
    monthlyHousingAdjustmentClp,
    monthlyFamilyExtraClp,
    monthlyTotalClp,
    monthlyTotalBrl,
    arrivalFamilyReserveClp,
    arrivalFamilyReserveBrl,
    visaAndDocsExtraBrl,
  };
}

// =============================================================================
// 4. Pré-validação Inteligente de Documentos antes do Envio (Portal do Cliente)
// =============================================================================
export interface DocumentPreValidationResult {
  canUpload: boolean;
  severity: 'ok' | 'warning' | 'blocker';
  checks: Array<{
    id: string;
    label: string;
    status: 'ok' | 'warning' | 'blocker';
    detail: string;
  }>;
}

const SERMIG_MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function preValidateClientDocumentUpload(params: {
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  issueDateIso?: string;
  validityDays?: number;
  docName?: string;
  nowMs?: number;
}): DocumentPreValidationResult {
  const checks: DocumentPreValidationResult['checks'] = [];
  const lowerName = (params.fileName || '').toLowerCase();
  const mime = (params.mimeType || '').toLowerCase();
  const hasAllowedExt = /\.(pdf|jpe?g|png|webp)$/i.test(lowerName);
  const formatValid = ALLOWED_UPLOAD_MIMES.has(mime) || hasAllowedExt;
  const isSermigPhoto = /fotografia|foto\s*(digital|3x4|carnet|frontal|recente|padr[aã]o|sermig)|retrato/i.test(
    params.docName || '',
  );
  const isPdf = lowerName.endsWith('.pdf') || mime === 'application/pdf';
  const isJpeg = /\.jpe?g$/i.test(lowerName) || mime === 'image/jpeg' || mime === 'image/jpg';
  const maxBytes = isSermigPhoto ? 2 * 1024 * 1024 : SERMIG_MAX_BYTES;
  const maxLabel = isSermigPhoto ? '2 MB' : '5 MB';

  if (isSermigPhoto) {
    checks.push({
      id: 'format',
      label: 'Formato exigido pelo SERMIG (Fotografia)',
      status: isJpeg ? 'ok' : isPdf ? 'blocker' : formatValid ? 'ok' : 'blocker',
      detail: isJpeg
        ? 'Foto em JPG colorido padronizada para protocolo direto no SERMIG.'
        : isPdf
          ? 'Para fotografia SERMIG, envie uma imagem (JPG/PNG) — o sistema ajusta automaticamente para JPG 600×750 com fundo branco.'
          : formatValid
            ? 'Imagem aceita — será convertida automaticamente para JPG 600×750 (4:5) com fundo branco padrão SERMIG.'
            : 'Formato não aceito. Envie uma fotografia em JPG ou PNG.',
    });
  } else {
    checks.push({
      id: 'format',
      label: 'Formato aceito pelo SERMIG',
      status: formatValid ? 'ok' : 'blocker',
      detail: formatValid
        ? isPdf
          ? 'PDF A4 detectado — formato oficial ideal para protocolo direto no SERMIG.'
          : 'Imagem detectada — convertida automaticamente para PDF A4 colorido padrão SERMIG antes do envio.'
        : 'Formato não aceito. Converta para PDF, JPG ou PNG antes de enviar.',
    });
  }

  if (params.fileSizeBytes <= 0) {
    checks.push({
      id: 'size',
      label: `Tamanho do arquivo (limite SERMIG ${maxLabel})`,
      status: 'blocker',
      detail: 'Arquivo vazio ou corrompido (0 bytes). Selecione outro arquivo.',
    });
  } else if (params.fileSizeBytes > maxBytes) {
    const mb = (params.fileSizeBytes / (1024 * 1024)).toFixed(2);
    checks.push({
      id: 'size',
      label: `Tamanho do arquivo (limite SERMIG ${maxLabel})`,
      status: 'blocker',
      detail: `Arquivo com ${mb} MB ultrapassa o limite oficial de ${maxLabel} do SERMIG. Comprima ou reduza a resolução antes de enviar.`,
    });
  } else if (!isSermigPhoto && params.fileSizeBytes > 3.8 * 1024 * 1024) {
    const mb = (params.fileSizeBytes / (1024 * 1024)).toFixed(2);
    checks.push({
      id: 'size',
      label: `Tamanho do arquivo (limite SERMIG ${maxLabel})`,
      status: 'warning',
      detail: `Arquivo com ${mb} MB está próximo do teto de ${maxLabel}. Se possível, mantenha abaixo de 3,5 MB.`,
    });
  } else {
    const kb = Math.max(1, Math.round(params.fileSizeBytes / 1024));
    checks.push({
      id: 'size',
      label: `Tamanho do arquivo (limite SERMIG ${maxLabel})`,
      status: 'ok',
      detail: `${kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb} KB`} — dentro do limite de ${maxLabel}.`,
    });
  }

  // Regra crítica dos 60 dias para certidões/antecedentes
  const isSixtyDaySensitive =
    (params.validityDays && params.validityDays <= 90) ||
    /antecedent|certid|criminal|nascimento|casamento|polícia federal/i.test(params.docName || '');
  const effectiveValidity = params.validityDays || (isSixtyDaySensitive ? 60 : 0);

  if (params.issueDateIso && /^\d{4}-\d{2}-\d{2}$/.test(params.issueDateIso) && effectiveValidity > 0) {
    const issuedMs = Date.parse(`${params.issueDateIso}T00:00:00Z`);
    const now = params.nowMs ?? Date.now();
    if (Number.isFinite(issuedMs)) {
      const ageDays = Math.floor((now - issuedMs) / 86400000);
      const remainingDays = effectiveValidity - ageDays;
      if (ageDays < -1) {
        checks.push({
          id: 'validity',
          label: `Janela de validade (${effectiveValidity} dias)`,
          status: 'blocker',
          detail: 'A data de emissão informada está no futuro. Confira a data exata no documento.',
        });
      } else if (remainingDays <= 0) {
        checks.push({
          id: 'validity',
          label: `Janela de validade (${effectiveValidity} dias)`,
          status: 'blocker',
          detail: `Documento emitido há ${ageDays} dias (vencido há ${Math.abs(remainingDays)} dias). Emita uma nova via antes do protocolo.`,
        });
      } else if (remainingDays <= 15) {
        checks.push({
          id: 'validity',
          label: `Janela de validade (${effectiveValidity} dias)`,
          status: 'warning',
          detail: `Restam apenas ${remainingDays} dia(s) de validade. Envie somente se o protocolo estiver iminente ou confirme com seu consultor.`,
        });
      } else {
        checks.push({
          id: 'validity',
          label: `Janela de validade (${effectiveValidity} dias)`,
          status: 'ok',
          detail: `Emitido há ${Math.max(0, ageDays)} dia(s) · restam ${remainingDays} dias de validade segura.`,
        });
      }
    }
  } else if (isSixtyDaySensitive) {
    checks.push({
      id: 'validity',
      label: 'Data de emissão (regra crítica de 60 dias)',
      status: 'warning',
      detail: 'Informe a data de emissão do documento para checarmos automaticamente o prazo de validade.',
    });
  }

  const hasBlocker = checks.some((c) => c.status === 'blocker');
  const hasWarning = checks.some((c) => c.status === 'warning');

  return {
    canUpload: !hasBlocker,
    severity: hasBlocker ? 'blocker' : hasWarning ? 'warning' : 'ok',
    checks,
  };
}

// =============================================================================
// 5. Resumo Familiar Consolidado no Portal do Cliente
// =============================================================================
export interface FamilyMemberPortalSummary {
  id: string;
  nome: string;
  papel: string;
  totalDocs: number;
  approvedDocs: number;
  pendingDocs: number;
  rejectedOrExpiredDocs: number;
  progressPct: number;
}

export function buildFamilyPortalSummary(
  client: Client | null,
  dependents: Dependent[],
  docs: CaseDocument[],
): FamilyMemberPortalSummary[] {
  const members: FamilyMemberPortalSummary[] = [];

  const summarize = (id: string, nome: string, papel: string, matchFn: (d: CaseDocument) => boolean) => {
    const memberDocs = docs.filter(matchFn);
    const approved = memberDocs.filter((d) => d.status === 'Aprovado').length;
    const rejectedOrExpired = memberDocs.filter((d) => d.status === 'Reprovado' || d.status === 'Vencido').length;
    const pending = memberDocs.length - approved;
    const progressPct = memberDocs.length > 0 ? Math.round((approved / memberDocs.length) * 100) : 0;
    members.push({
      id,
      nome,
      papel,
      totalDocs: memberDocs.length,
      approvedDocs: approved,
      pendingDocs: pending,
      rejectedOrExpiredDocs: rejectedOrExpired,
      progressPct,
    });
  };

  if (client) {
    summarize(
      client.id,
      client.nomeCompleto || 'Titular',
      'Titular',
      (d) => !d.pessoa || d.pessoa.toLowerCase() === 'titular' || d.pessoa.toLowerCase() === (client.nomeCompleto || '').toLowerCase(),
    );
  }

  for (const dep of dependents) {
    const depNameLower = (dep.nomeCompleto || '').toLowerCase();
    summarize(
      dep.id,
      dep.nomeCompleto,
      dep.parentesco || 'Dependente',
      (d) =>
        (d.pessoa || '').toLowerCase() === depNameLower ||
        (d.pessoa || '').toLowerCase().includes((dep.parentesco || '').toLowerCase()),
    );
  }

  return members;
}

// =============================================================================
// 6. Lead Scoring Automático & SLA de Primeiro Contato (Painel · Aba Hoje)
// =============================================================================
export interface LeadSlaAlertItem {
  leadId: string;
  nome: string;
  whatsapp: string;
  origem: string;
  score: number; // 0..100
  temperature: 'Quente' | 'Morno' | 'Frio';
  hoursWaiting: number;
  slaBreached: boolean; // > 2h sem resposta
  recommendedRoute: string;
  contextualWhatsAppMessage: string;
}

export function computeLeadSlaAlerts(
  leads: Lead[],
  options?: { nowMs?: number; slaThresholdHours?: number },
): LeadSlaAlertItem[] {
  const now = options?.nowMs ?? Date.now();
  const threshold = options?.slaThresholdHours ?? 2;

  const openStatuses = new Set<Lead['statusFunil']>(['Novo', 'Contatado', 'Diagnóstico Agendado']);
  const results: LeadSlaAlertItem[] = [];

  for (const lead of leads) {
    if (!openStatuses.has(lead.statusFunil)) continue;

    const createdMs = Date.parse(lead.createdAt || '');
    const hoursWaiting = Number.isFinite(createdMs)
      ? Math.max(0, Number(((now - createdMs) / 3600000).toFixed(1)))
      : 0;

    let score = 45;
    const temp = (lead.temperatura || '').toLowerCase();
    if (temp === 'quente') score += 30;
    else if (temp === 'morno') score += 15;

    const originAndInterest = `${lead.origem || ''} ${lead.interesse || ''}`.toLowerCase();
    if (originAndInterest.includes('ferramenta') || originAndInterest.includes('pdf') || originAndInterest.includes('dossi')) {
      score += 15;
    } else if (originAndInterest.includes('diagn')) {
      score += 12;
    }

    if (lead.whatsapp && lead.whatsapp.replace(/\D/g, '').length >= 10) score += 8;
    if (lead.prioridade === 'Alta' || lead.prioridade === 'Urgente') score += 10;
    if (typeof lead.notaViabilidade === 'number' && lead.notaViabilidade >= 75) score += 6;

    const finalScore = Math.min(100, Math.max(10, score));
    const temperature: LeadSlaAlertItem['temperature'] =
      finalScore >= 75 ? 'Quente' : finalScore >= 55 ? 'Morno' : 'Frio';
    const slaBreached =
      hoursWaiting >= threshold && lead.statusFunil === 'Novo' && !lead.primeiroContatoEm;
    const route = lead.subcategoriaSugerida || lead.interesse || 'Residência Temporária no Chile';
    const firstName = (lead.nome || 'Olá').split(' ')[0];

    const contextualWhatsAppMessage = `Olá ${firstName}! Aqui é a equipe da D&M Integra Chile. Recebemos seu registro via ${lead.origem || 'nosso site'} sobre ${route} e já analisamos os primeiros pontos do seu perfil. Podemos conversar 5 minutinhos para validar sua melhor rota?`;

    results.push({
      leadId: lead.id,
      nome: lead.nome || 'Lead sem nome',
      whatsapp: lead.whatsapp || '',
      origem: lead.origem || 'Site',
      score: finalScore,
      temperature,
      hoursWaiting,
      slaBreached,
      recommendedRoute: route,
      contextualWhatsAppMessage,
    });
  }

  return results.sort((a, b) => {
    if (a.slaBreached !== b.slaBreached) return a.slaBreached ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    return b.hoursWaiting - a.hoursWaiting;
  });
}

// =============================================================================
// 7. Painel de Margem & Previsão de Receita (30 / 60 / 90 dias · R$ & CLP)
// =============================================================================
export interface RevenueForecastBucket {
  horizonDays: 30 | 60 | 90;
  label: string;
  expectedBrl: number;
  expectedClp: number;
  count: number;
}

export interface RevenueForecastSummary {
  overdueBrl: number;
  overdueClp: number;
  overdueCount: number;
  receivedThisMonthBrl: number;
  buckets: RevenueForecastBucket[];
  totalNext90DaysBrl: number;
  totalNext90DaysClp: number;
  collectionEfficiencyPct: number;
}

export function computeRevenueForecast306090(
  records: FinancialRecord[],
  rates: { brlToClp: number; usdBrl: number },
  nowMs: number = Date.now(),
): RevenueForecastSummary {
  const safeBrlToClp = rates.brlToClp > 50 ? rates.brlToClp : 180.05;
  const safeUsdBrl = rates.usdBrl > 2 ? rates.usdBrl : 5.76;
  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const currentMonthKey = todayIso.slice(0, 7);

  const toBrl = (valor: number, moeda?: string): number => {
    const v = Number(valor) || 0;
    if (moeda === 'CLP') return v / safeBrlToClp;
    if (moeda === 'USD') return v * safeUsdBrl;
    return v;
  };

  let overdueBrl = 0;
  let overdueCount = 0;
  let receivedThisMonthBrl = 0;
  let totalPaidBrl = 0;
  let totalBilledBrl = 0;

  const bucketMap: Record<30 | 60 | 90, { brl: number; count: number }> = {
    30: { brl: 0, count: 0 },
    60: { brl: 0, count: 0 },
    90: { brl: 0, count: 0 },
  };

  for (const rec of records) {
    const { effectiveStatus } = getEffectiveFinancialStatus(rec, todayIso);
    const brl = toBrl(rec.valor, rec.moeda);
    totalBilledBrl += brl;

    if (effectiveStatus === 'Pago') {
      totalPaidBrl += brl;
      const payMonth = (rec.dataPagamento || rec.vencimento || '').slice(0, 7);
      if (payMonth === currentMonthKey) {
        receivedThisMonthBrl += brl;
      }
      continue;
    }

    if (effectiveStatus === 'Atrasado') {
      overdueBrl += brl;
      overdueCount += 1;
      continue;
    }

    // Pendente — projeta nos horizontes 30/60/90 dias
    const dueMs = Date.parse(`${(rec.vencimento || '').slice(0, 10)}T00:00:00Z`);
    if (!Number.isFinite(dueMs)) continue;
    const diffDays = Math.ceil((dueMs - nowMs) / 86400000);
    if (diffDays <= 30) {
      bucketMap[30].brl += brl;
      bucketMap[30].count += 1;
    }
    if (diffDays <= 60) {
      bucketMap[60].brl += brl;
      bucketMap[60].count += 1;
    }
    if (diffDays <= 90) {
      bucketMap[90].brl += brl;
      bucketMap[90].count += 1;
    }
  }

  const buckets: RevenueForecastBucket[] = ([30, 60, 90] as const).map((days) => {
    const brl = Math.round(bucketMap[days].brl);
    return {
      horizonDays: days,
      label: `Próximos ${days} dias`,
      expectedBrl: brl,
      expectedClp: Math.round(brl * safeBrlToClp),
      count: bucketMap[days].count,
    };
  });

  const totalNext90DaysBrl = buckets[2].expectedBrl;
  const collectionEfficiencyPct =
    totalBilledBrl > 0 ? Math.round((totalPaidBrl / totalBilledBrl) * 100) : 100;

  return {
    overdueBrl: Math.round(overdueBrl),
    overdueClp: Math.round(overdueBrl * safeBrlToClp),
    overdueCount,
    receivedThisMonthBrl: Math.round(receivedThisMonthBrl),
    buckets,
    totalNext90DaysBrl,
    totalNext90DaysClp: Math.round(totalNext90DaysBrl * safeBrlToClp),
    collectionEfficiencyPct,
  };
}

// =============================================================================
// 8. Guia Interativo dos Primeiros 90 Dias no Chile (Pós-Estampado)
// =============================================================================
export interface First90DaysStep {
  id: string;
  windowLabel: string;
  title: string;
  agency: string;
  summary: string;
  actionTip: string;
  criticalDeadlineDays?: number;
}

export const CHILE_FIRST_90_DAYS_STEPS: First90DaysStep[] = [
  {
    id: 'estampado_download',
    windowLabel: 'Dia 0 · Pré-embarque / Chegada',
    title: 'Baixar e conferir Estampado Eletrônico (EE)',
    agency: 'SERMIG (Portal de Trámites Digitales)',
    summary: 'Confira grafia do nome, número do passaporte, categoria de residência e validade antes do embarque ou logo após a aprovação.',
    actionTip: 'Salve o PDF offline no celular e leve 1 via impressa na mala de mão.',
  },
  {
    id: 'pdi_registro',
    windowLabel: 'Dias 1 a 30 · Obrigatório por Lei',
    title: 'Registrar Visto na PDI (Policía de Investigaciones)',
    agency: 'PDI Chile (Certificado de Registro de Visa)',
    summary: 'Registro obrigatório dentro de 30 dias corridos após a entrada no Chile com o Estampado (ou após emissão se já estiver no país).',
    actionTip: 'Agende online antes de viajar — o certificado da PDI é pré-requisito para tirar o RUT.',
    criticalDeadlineDays: 30,
  },
  {
    id: 'registro_civil_rut',
    windowLabel: 'Dias 7 a 30 · Identidade Chilena',
    title: 'Solicitar Cédula de Identidade para Estrangeiros (RUT)',
    agency: 'Servicio de Registro Civil e Identificación',
    summary: 'Com o Estampado + Certificado PDI, compareça ao Registro Civil para biometria, foto e solicitação da cédula com número de RUT definitivo.',
    actionTip: 'Guarde o comprovante com número provisório; a retirada física ocorre normalmente em 15 a 30 dias úteis.',
    criticalDeadlineDays: 30,
  },
  {
    id: 'clave_unica',
    windowLabel: 'Dias 20 a 45 · Identidade Digital',
    title: 'Ativar ClaveÚnica do Governo do Chile',
    agency: 'Registro Civil / ChileAtiende',
    summary: 'Senha única estatal indispensável para renovar residência no SERMIG, declarar impostos (SII), acessar Fonasa e emitir certidões digitais.',
    actionTip: 'Peça o código de ativação no mesmo atendimento de retirada da cédula (RUT).',
  },
  {
    id: 'banco_chip_saude',
    windowLabel: 'Dias 30 a 60 · Vida Prática',
    title: 'Abrir Conta Bancária, Chip Local e Afiliação Saúde',
    agency: 'BancoEstado (CuentaRUT) / Bancos Privados · Fonasa / Isapre',
    summary: 'Com a cédula física em mãos, abra sua conta em CLP (CuentaRUT ou conta corrente), vincule seu RUT ao chip móvel e escolha entre Fonasa ou Isapre.',
    actionTip: 'Verifique na aba Parceiros do Portal corretores de saúde e bancos com atendimento a brasileiros.',
  },
  {
    id: 'domicilio_escola_impostos',
    windowLabel: 'Dias 60 a 90 · Estabilização',
    title: 'Comprovante de Domicílio, SII e Controle para Definitiva',
    agency: 'SII · Junta de Vecinos · Planejamento SERMIG',
    summary: 'Regularize contrato de aluguel definitivo, acompanhe a regra de permanência física no Chile e marque no calendário a janela da Residência Definitiva.',
    actionTip: 'Guarde comprovantes de cotizações/renda desde o 1º mês para facilitar a Residência Definitiva.',
  },
];
