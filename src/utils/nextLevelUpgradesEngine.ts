import type { CaseDocument, Lead } from '../types/domain';

// =============================================================================
// 1. Simulador de Residência Fiscal & Saída Definitiva (Brasil ↔ Chile · DL 824)
// =============================================================================
export type TaxIncomeSource = 'remoto_brasil' | 'remoto_exterior' | 'emprego_chile' | 'renda_passiva_br' | 'misto';

export interface TaxResidencyInput {
  daysInChilePerYear: number; // 0..365
  yearsLivingInChile: number; // 0..10
  monthlyIncomeBrl: number;
  incomeSource: TaxIncomeSource;
  filedSaidaDefinitivaBr: boolean;
  hasAssetsInBrazil: boolean;
  brlToClp: number;
}

export interface TaxResidencyResult {
  isChileTaxResident: boolean;
  residencyTriggerReason: 'dias_183' | 'domicilio_chile' | 'nao_residente';
  residencyTriggerLabel: string;
  qualifiesFor3YearForeignExemption: boolean;
  doubleTaxRiskLevel: 'baixo' | 'moderado' | 'alto';
  doubleTaxRiskLabel: string;
  monthlyIncomeClp: number;
  annualIncomeBrl: number;
  estimatedEffectiveTaxBand: string;
  keyLegalBasis: string[];
  recommendedActions: string[];
  summaryText: string;
}

export function evaluateBrazilChileTaxResidency(input: TaxResidencyInput): TaxResidencyResult {
  const safeDays = Math.max(0, Math.min(365, Math.round(Number(input.daysInChilePerYear) || 0)));
  const safeYears = Math.max(0, Math.min(15, Number(input.yearsLivingInChile) || 0));
  const safeIncomeBrl = Math.max(0, Number(input.monthlyIncomeBrl) || 0);
  const safeRate = input.brlToClp > 50 ? input.brlToClp : 180.05;

  // Regra chilena (Art. 8º Nº 8 Código Tributário): > 183 dias em 12 meses OU domicílio estabelecido no Chile
  const residencyTriggerReason: TaxResidencyResult['residencyTriggerReason'] =
    safeDays > 183 ? 'dias_183' : safeYears >= 1 ? 'domicilio_chile' : 'nao_residente';
  const isChileTaxResident = residencyTriggerReason !== 'nao_residente';
  const residencyTriggerLabel =
    residencyTriggerReason === 'dias_183'
      ? `Sim (${safeDays}d/ano · >183d)`
      : residencyTriggerReason === 'domicilio_chile'
        ? `Sim (Domicílio · ${safeYears} ano(s))`
        : `Não (${safeDays}d/ano · <183d)`;

  // Art. 3º da Ley sobre Impuesto a la Renta (DL 824): estrangeiros têm 3 anos pagando imposto no Chile
  // apenas sobre rendas de fonte chilena (rendas de fonte estrangeira ficam isentas nos 3 primeiros anos)
  const hasForeignIncome =
    input.incomeSource === 'remoto_brasil' ||
    input.incomeSource === 'remoto_exterior' ||
    input.incomeSource === 'renda_passiva_br' ||
    input.incomeSource === 'misto';

  const qualifiesFor3YearForeignExemption = safeYears < 3 && hasForeignIncome;

  let doubleTaxRiskLevel: TaxResidencyResult['doubleTaxRiskLevel'] = 'baixo';
  if (isChileTaxResident && !input.filedSaidaDefinitivaBr) {
    doubleTaxRiskLevel =
      input.incomeSource === 'emprego_chile' || input.incomeSource === 'misto' || safeYears >= 3
        ? 'alto'
        : 'moderado';
  } else if (!isChileTaxResident && input.filedSaidaDefinitivaBr) {
    doubleTaxRiskLevel = 'moderado';
  }

  const doubleTaxRiskLabel =
    doubleTaxRiskLevel === 'alto'
      ? 'Risco Alto de Bitributação / Malha Fina'
      : doubleTaxRiskLevel === 'moderado'
        ? 'Atenção Tributária Necessária'
        : 'Cenário Estruturado (Risco Baixo)';

  let estimatedEffectiveTaxBand = '0% a 4% no Chile (faixa isenta ou inicial)';
  if (input.incomeSource === 'emprego_chile' || safeYears >= 3 || input.incomeSource === 'misto') {
    const monthlyClp = safeIncomeBrl * safeRate;
    if (monthlyClp < 920_000) {
      estimatedEffectiveTaxBand = 'Isento no Chile (abaixo de ~13,5 UTM/mês)';
    } else if (monthlyClp < 2_500_000) {
      estimatedEffectiveTaxBand = 'Alíquota efetiva estimada de 2% a 7% (Impuesto Único / Global Complementario)';
    } else if (monthlyClp < 5_000_000) {
      estimatedEffectiveTaxBand = 'Alíquota efetiva estimada de 8% a 16% (Global Complementario SII)';
    } else {
      estimatedEffectiveTaxBand = 'Alíquota efetiva estimada de 17% a 28% (planejamento societário/previdenciário recomendado)';
    }
  } else if (qualifiesFor3YearForeignExemption) {
    estimatedEffectiveTaxBand = '0% no Chile sobre renda estrangeira nos 3 primeiros anos (Art. 3º LIR)';
  }

  const keyLegalBasis: string[] = [
    'Código Tributário do Chile (Art. 8º Nº 8): residência fiscal a partir de 183 dias em 12 meses ou constituição de domicílio no país.',
    'Convenção Brasil–Chile para Evitar a Dupla Tributação (Decreto nº 4.852/2003).',
  ];
  if (qualifiesFor3YearForeignExemption) {
    keyLegalBasis.push(
      'Ley sobre Impuesto a la Renta (DL 824, Art. 3º inc. 2º): nos 3 primeiros anos no Chile, estrangeiros tributam apenas rendas de fonte chilena (prorrogável em casos específicos).',
    );
  }
  if (!input.filedSaidaDefinitivaBr && isChileTaxResident) {
    keyLegalBasis.push(
      'IN RFB nº 208/2002 (Receita Federal): Comunicação e Declaração de Saída Definitiva evitam dupla residência fiscal Brasil–Chile.',
    );
  }

  const recommendedActions: string[] = [];
  if (isChileTaxResident && !input.filedSaidaDefinitivaBr) {
    recommendedActions.push(
      'Avaliar com contador Brasil–Chile a entrega da Comunicação de Saída Definitiva (CSDP) até o último dia de fevereiro do ano seguinte à mudança.',
    );
  }
  if (qualifiesFor3YearForeignExemption) {
    recommendedActions.push(
      `Aproveite a janela legal dos 3 primeiros anos (Art. 3º DL 824): mantenha contratos e extratos comprovando que a fonte pagadora é externa ao Chile.`,
    );
  } else if (safeYears >= 3 && hasForeignIncome) {
    recommendedActions.push(
      'Após 3 anos de domicílio no Chile, rendas mundiais passam a entrar na Operación Renta (SII em abril) — use os créditos do Acordo Brasil–Chile para abater imposto já pago.',
    );
  }
  if (input.hasAssetsInBrazil && input.filedSaidaDefinitivaBr) {
    recommendedActions.push(
      'Comunique bancos e corretoras no Brasil sobre a condição de Não Residente (Conta CDE / regras de rendimentos de aluguel ou aplicações).',
    );
  }
  recommendedActions.push(
    'Ative sua Clave Tributária no SII (sii.cl) assim que emitir o RUT e guarde comprovantes de transferência internacional (Wise/remessa).',
  );

  const summaryText = qualifiesFor3YearForeignExemption
    ? `Com ${safeDays} dias/ano e ${safeYears} ano(s) no Chile, você pode enquadrar rendas externas na isenção legal dos 3 primeiros anos (Art. 3º DL 824), exigindo alinhamento de Saída Definitiva no Brasil.`
    : residencyTriggerReason === 'dias_183'
      ? `Com ${safeDays} dias/ano no Chile (>183 dias), configura-se residência fiscal chilena (SII). Alinhar o Acordo Brasil–Chile e a Saída Definitiva reduz risco de bitributação.`
      : residencyTriggerReason === 'domicilio_chile'
        ? `Mesmo com ${safeDays} dias/ano, a manutenção de domicílio no Chile (${safeYears} ano(s)) configura vínculo fiscal no SII (Art. 8º CT). Alinhe a Saída Definitiva e o Acordo Brasil–Chile.`
        : `Com até ${safeDays} dias/ano e menos de 1 ano de domicílio no Chile, você ainda não atinge o gatilho automático de residência fiscal chilena.`;

  return {
    isChileTaxResident,
    residencyTriggerReason,
    residencyTriggerLabel,
    qualifiesFor3YearForeignExemption,
    doubleTaxRiskLevel,
    doubleTaxRiskLabel,
    monthlyIncomeClp: Math.round(safeIncomeBrl * safeRate),
    annualIncomeBrl: Math.round(safeIncomeBrl * 12),
    estimatedEffectiveTaxBand,
    keyLegalBasis,
    recommendedActions,
    summaryText,
  };
}

// =============================================================================
// 2. Calculadora de Elegibilidade à Residência Definitiva (Ley 21.325 / DS 296)
// =============================================================================
export type DefinitivaVisaCategory =
  | 'mercosul'
  | 'vinculo_chileno'
  | 'trabalho_contrato'
  | 'rentista_aposentado'
  | 'estudante';

export interface DefinitivaEligibilityInput {
  category: DefinitivaVisaCategory;
  estampadoDateIso: string; // YYYY-MM-DD
  daysOutsideChile: number;
  hasContinuousIncomeProof: boolean;
  nowMs?: number;
}

export interface DefinitivaEligibilityResult {
  requiredMonths: number;
  qualifiesDirectly: boolean;
  windowOpensIso: string; // 90 dias antes do vencimento
  windowClosesIso: string; // 10 dias antes do vencimento
  targetCompletionIso: string;
  daysUntilWindowOpens: number;
  progressPct: number;
  status: 'elegivel_agora' | 'em_andamento' | 'atencao_ausencias' | 'trocar_subcategoria';
  statusLabel: string;
  maxRecommendedAbsenceDays: number;
  absenceWarning: string | null;
  guidanceNotes: string[];
}

function addMonthsIso(isoDate: string, months: number): Date {
  const base = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return new Date();
  const next = new Date(base.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

function formatDateIsoUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function evaluateDefinitivaEligibility(
  input: DefinitivaEligibilityInput,
): DefinitivaEligibilityResult {
  const nowMs = input.nowMs ?? Date.now();
  const safeAbsence = Math.max(0, Math.round(Number(input.daysOutsideChile) || 0));

  // Regra Ley 21.325 / Decreto Supremo 296:
  // - Vínculo familiar com chileno ou residente definitivo: 12 meses
  // - Mercosul / Trabalho / Rentista: regra geral 24 meses (podendo variar por suficiência/vínculo)
  // - Estudante: não habilita diretamente à Definitiva (precisa migrar para subcategoria habilitante)
  const requiredMonths =
    input.category === 'vinculo_chileno'
      ? 12
      : input.category === 'estudante'
        ? 24
        : 24;

  const qualifiesDirectly = input.category !== 'estudante';
  const startDate = new Date(`${(input.estampadoDateIso || '').slice(0, 10)}T00:00:00Z`);
  const validStart = Number.isNaN(startDate.getTime()) ? new Date(nowMs) : startDate;
  const targetDate = addMonthsIso(formatDateIsoUtc(validStart), requiredMonths);

  // Janela oficial SERMIG: entre 90 dias e 10 dias antes de completar o prazo/vencimento
  const windowOpensDate = new Date(targetDate.getTime() - 90 * 86_400_000);
  const windowClosesDate = new Date(targetDate.getTime() - 10 * 86_400_000);

  const totalSpanMs = Math.max(86_400_000, targetDate.getTime() - validStart.getTime());
  const elapsedMs = Math.max(0, nowMs - validStart.getTime());
  const progressPct = Math.min(100, Math.max(0, Math.round((elapsedMs / totalSpanMs) * 100)));
  const daysUntilWindowOpens = Math.ceil((windowOpensDate.getTime() - nowMs) / 86_400_000);

  // DS 296: ausência > 60 dias (em 12m) ou > 180 dias (em 24m) pode exigir prorrogação para até 36/48 meses
  const maxRecommendedAbsenceDays = requiredMonths === 12 ? 60 : 180;
  const absenceExceeded = safeAbsence > maxRecommendedAbsenceDays;

  let status: DefinitivaEligibilityResult['status'] = 'em_andamento';
  let statusLabel = 'Contagem de prazo em andamento';

  if (!qualifiesDirectly) {
    status = 'trocar_subcategoria';
    statusLabel = 'Migrar subcategoria antes da Definitiva';
  } else if (absenceExceeded) {
    status = 'atencao_ausencias';
    statusLabel = 'Atenção: dias fora do Chile acima do limite ideal';
  } else if (nowMs >= windowOpensDate.getTime() && nowMs <= targetDate.getTime()) {
    status = 'elegivel_agora';
    statusLabel = 'Janela oficial SERMIG aberta (90 a 10 dias)';
  } else if (nowMs > targetDate.getTime()) {
    status = 'elegivel_agora';
    statusLabel = 'Prazo completo — verificar status de vigência/prorrogação';
  }

  const absenceWarning = absenceExceeded
    ? `Você informou ${safeAbsence} dia(s) fora do Chile (acima da referência segura de ${maxRecommendedAbsenceDays} dias). O SERMIG pode elevar o tempo exigido para 36 meses conforme o DS 296.`
    : null;

  const guidanceNotes: string[] = [
    `Subcategoria analisada exige ${requiredMonths} meses de residência temporária (DS 296 / Ley 21.325).`,
    'O pedido de Residência Definitiva deve ser protocolado no portal SERMIG com ClaveÚnica entre 90 e 10 dias antes do vencimento.',
  ];

  if (!qualifiesDirectly) {
    guidanceNotes.unshift(
      'A Residência para Estudantes não dá acesso direto à Definitiva: ao concluir ou conseguir contrato/Mercosul, faça a troca de subcategoria.',
    );
  }
  if (!input.hasContinuousIncomeProof) {
    guidanceNotes.push(
      'Organize comprovantes de renda estável (cotizações AFP/Fonasa, liquidaciones de sueldo, SII ou extratos) — é o critério mais auditado na Definitiva.',
    );
  }

  return {
    requiredMonths,
    qualifiesDirectly,
    windowOpensIso: formatDateIsoUtc(windowOpensDate),
    windowClosesIso: formatDateIsoUtc(windowClosesDate),
    targetCompletionIso: formatDateIsoUtc(targetDate),
    daysUntilWindowOpens,
    progressPct,
    status,
    statusLabel,
    maxRecommendedAbsenceDays,
    absenceWarning,
    guidanceNotes,
  };
}

// =============================================================================
// 3. Cadência Comercial WhatsApp (D+0, D+1, D+3, D+7, D+14) para Leads
// =============================================================================
export interface LeadFollowUpScript {
  id: 'd0_boas_vindas' | 'd1_proposta' | 'd3_objecao_prazo' | 'd7_familia_custos' | 'd14_reativacao';
  dayLabel: string;
  title: string;
  goal: string;
  message: string;
}

export function buildLeadFollowUpCadence(
  lead: Pick<Lead, 'nome' | 'subcategoriaSugerida' | 'interesse' | 'statusFunil' | 'origem'>,
  companyName = 'D&M Integra Chile',
): LeadFollowUpScript[] {
  const firstName = (lead.nome || 'Olá').trim().split(/\s+/)[0] || 'Olá';
  const route = lead.subcategoriaSugerida || lead.interesse || 'Residência Temporária no Chile';

  return [
    {
      id: 'd0_boas_vindas',
      dayLabel: 'D+0 · 1º Contato',
      title: 'Acolhimento imediato + validação de rota',
      goal: 'Responder dentro do SLA de 2h com contexto personalizado',
      message: `Olá ${firstName}! Tudo bem? Aqui é a equipe da ${companyName}. Recebemos seu registro sobre ${route} e já avaliamos os pontos iniciais do seu perfil. Você prefere que eu te explique por áudio aqui ou agendamos uma conversa rápida de 15 minutos?`,
    },
    {
      id: 'd1_proposta',
      dayLabel: 'D+1 · Direcionamento',
      title: 'Checklist inicial e modalidades de assessoria',
      goal: 'Mostrar valor técnico e diferenciar Orientativa vs. Completa',
      message: `${firstName}, passando para te ajudar no planejamento de ${route}. Para evitar retrabalho com certidões de 60 dias e apostilamento, trabalhamos em duas modalidades: Consultoria Orientativa (acompanhamento e conferência documental) e Completa (cuidamos de todo o protocolo SERMIG até o RUT). Posso te enviar a simulação de prazos e valores para o seu caso?`,
    },
    {
      id: 'd3_objecao_prazo',
      dayLabel: 'D+3 · Quebra de Objeção',
      title: 'Alerta sobre ordem correta dos documentos',
      goal: 'Destravar leads que acham que ainda está cedo para começar',
      message: `Oi ${firstName}! Um ponto importante que sempre alertamos quem planeja ir ao Chile via ${route}: o erro mais caro é emitir antecedentes e apostilar fora da ordem correta, porque o SERMIG exige validade de 60 dias no protocolo. Se quiser, montamos seu cronograma reverso da data do embarque para você economizar tempo e taxas.`,
    },
    {
      id: 'd7_familia_custos',
      dayLabel: 'D+7 · Custo & Família',
      title: 'Envio das ferramentas de custo familiar e cidades',
      goal: 'Reengajar com utilidade prática sem pressão de venda',
      message: `Olá ${firstName}, tudo certo por aí? Liberamos no nosso site o Simulador de Custo Familiar no Chile (com câmbio BRL/CLP ao vivo, saúde Fonasa/Isapre e reserva de chegada) para ajudar na decisão da cidade e do orçamento. Se tiver alguma dúvida específica sobre visto, moradia ou dependentes, é só me chamar aqui!`,
    },
    {
      id: 'd14_reativacao',
      dayLabel: 'D+14 · Reativação',
      title: 'Check-in leve para confirmar janela de mudança',
      goal: 'Qualificar se o projeto segue ativo neste trimestre ou ficou para depois',
      message: `Oi ${firstName}! Passando rapidinho para saber como estão os planos para o Chile (${route}). Você pretende avançar com o processo nos próximos 60 dias ou prefere que eu deixe seu dossiê salvo para retomarmos mais para frente?`,
    },
  ];
}

// =============================================================================
// 4. Guia de Cartório & Tradutor (Filtro Inteligente de Documentos Pendentes)
// =============================================================================
export interface CartorioGuideItem {
  id: string;
  ordem: number;
  nomeDocumento: string;
  pessoa: string;
  precisaApostila: boolean;
  precisaTraducao: boolean;
  validadeDias: number;
  status: CaseDocument['status'];
  instruction: string;
}

export function buildCartorioPreparationGuide(docs: CaseDocument[]): {
  items: CartorioGuideItem[];
  apostilaCount: number;
  traducaoCount: number;
  shortValidityCount: number;
} {
  const pendingDocs = [...docs]
    .filter((d) => d.status !== 'Aprovado')
    .sort((a, b) => (a.ordemEmissao || 99) - (b.ordemEmissao || 99));

  const items: CartorioGuideItem[] = pendingDocs.map((d) => {
    const needsApostila = Boolean(d.exigeApostila);
    const needsTraducao = Boolean(d.exigeTraducao);
    const validadeDias = Number(d.validadeDias) || 0;

    let instruction = 'Digitalizar colorido em PDF legível (máx. 5 MB).';
    if (needsApostila && needsTraducao) {
      instruction = '1) Emitir via atualizada → 2) Apostilar em cartório (Haia) → 3) Tradução juramentada para espanhol.';
    } else if (needsApostila) {
      instruction = 'Emitir documento oficial e aplicar Apostila de Haia em cartório habilitado (CNJ).';
    } else if (needsTraducao) {
      instruction = 'Providenciar tradução juramentada para espanhol mantendo a formatação oficial.';
    }

    if (validadeDias > 0 && validadeDias <= 60) {
      instruction = `[REGRA CRÍTICA ${validadeDias} DIAS] Emitir apenas quando a consultoria confirmar o protocolo. ${instruction}`;
    }

    return {
      id: d.id,
      ordem: d.ordemEmissao || 0,
      nomeDocumento: d.nomeDocumento,
      pessoa: d.pessoa || 'Titular',
      precisaApostila: needsApostila,
      precisaTraducao: needsTraducao,
      validadeDias,
      status: d.status,
      instruction,
    };
  });

  return {
    items,
    apostilaCount: items.filter((i) => i.precisaApostila).length,
    traducaoCount: items.filter((i) => i.precisaTraducao).length,
    shortValidityCount: items.filter((i) => i.validadeDias > 0 && i.validadeDias <= 60).length,
  };
}
