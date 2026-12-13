import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  CalendarPlus,
  Check,
  ClipboardCheck,
  Copy,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { DefinitivaEligibilityCalculator } from '../portal/DefinitivaEligibilityCalculator';
import {
  FALLBACK_CHILE_INDICATORS,
  fetchChileEconomicIndicators,
  formatIndicatorsUpdatedLabel,
  type ChileEconomicIndicators,
} from '../../services/chileIndicatorsService';
import { UiButton } from '../ui/DesignSystem';
import { makeId, saveDocumentAudited } from '../../services/firestoreService';
import type {
  Case,
  CurrencyCode,
  Deadline,
  EmpresaConfig,
  UserRole,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import { daysUntilDate, formatCurrency, formatDateBR, toIsoDate } from '../../utils/formatters';

interface PainelFerramentasProps {
  role: UserRole;
  empresa: EmpresaConfig;
  cases: Case[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  onRefresh: () => Promise<void>;
}

type ToolTab = 'prazos' | 'definitiva' | 'moedas' | 'checklist';

type DeadlineRuleKey =
  | 'estampado_90d'
  | 'pdi_cedula_30d'
  | 'prorrogacao_definitiva'
  | 'certidao_br_90d'
  | 'turismo_90d';

const DEADLINE_RULES: {
  key: DeadlineRuleKey;
  titulo: string;
  tipo: Deadline['tipo'];
  descricao: string;
  dias: number;
  modo: 'adicionar' | 'anteceder';
}[] = [
  {
    key: 'estampado_90d',
    titulo: 'Estampado Electrónico SERMIG (90 dias)',
    tipo: 'Entrada no Chile 90d',
    descricao: 'Prazo corrido após notificação de aprovação / pagamento de taxas para emitir e baixar o Estampado.',
    dias: 90,
    modo: 'adicionar',
  },
  {
    key: 'pdi_cedula_30d',
    titulo: 'Emissão da Cédula de Identidade / RUT (30 dias)',
    tipo: 'Vencimento Cédula',
    descricao: 'Prazo corrido após entrada no Chile ou obtenção do Estampado para agendar a emissão da Cédula (RUT) no Registro Civil.',
    dias: 30,
    modo: 'adicionar',
  },
  {
    key: 'prorrogacao_definitiva',
    titulo: 'Janela de Residência Definitiva / Prorrogação',
    tipo: 'Janela Prorrogação',
    descricao: 'Abertura da janela legal 90 dias antes do vencimento da Residência Temporal vigente (limite seguro: 10 dias antes).',
    dias: 90,
    modo: 'anteceder',
  },
  {
    key: 'certidao_br_90d',
    titulo: 'Validade de Antecedentes / Certidões Brasileiras (90 dias)',
    tipo: 'Validade Documento',
    descricao: 'Janela prática de aceitação no protocolo SERMIG contada da emissão da certidão no Brasil.',
    dias: 90,
    modo: 'adicionar',
  },
  {
    key: 'turismo_90d',
    titulo: 'Permanência como Turista no Chile (90 dias)',
    tipo: 'Prazo Legal 6 Meses SERMIG',
    descricao: 'Data limite inicial do visto de permanência transitória antes da necessidade de prorrogação (+90d pagos) ou saída.',
    dias: 90,
    modo: 'adicionar',
  },
];

export const PainelFerramentas: React.FC<PainelFerramentasProps> = ({
  role,
  empresa,
  cases,
  visaCategories,
  visaRequirements,
  onRefresh,
}) => {
  const [tab, setTab] = useState<ToolTab>('prazos');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // 1) Calculadora de Prazos Migratórios
  const [ruleKey, setRuleKey] = useState<DeadlineRuleKey>('estampado_90d');
  const [baseDate, setBaseDate] = useState<string>(() => toIsoDate(new Date()));
  const [linkCaseId, setLinkCaseId] = useState<string>('');
  const [savingDeadline, setSavingDeadline] = useState(false);

  // 2) Conversor & Simulador Multi-Moeda (sincronizado com cotações automáticas)
  const defaultBrlClp = FALLBACK_CHILE_INDICATORS.brlToClp;
  const defaultUsdBrl = FALLBACK_CHILE_INDICATORS.usdBrl;
  const [indicators, setIndicators] = useState<ChileEconomicIndicators>(FALLBACK_CHILE_INDICATORS);
  const [loadingRates, setLoadingRates] = useState<boolean>(false);
  const [convAmount, setConvAmount] = useState<number>(1000);
  const [convCurrency, setConvCurrency] = useState<CurrencyCode | 'EUR' | 'UF' | 'UTM'>('BRL');
  const [rateBrlClp, setRateBrlClp] = useState<number>(defaultBrlClp);
  const [rateUsdBrl, setRateUsdBrl] = useState<number>(defaultUsdBrl);
  const [simType, setSimType] = useState<'mercosul' | 'temporal' | 'definitiva'>('mercosul');
  const [simAdults, setSimAdults] = useState<number>(1);
  const [simMinors, setSimMinors] = useState<number>(0);
  const [simHonorariosBrl, setSimHonorariosBrl] = useState<number>(empresa.honorariosPadraoMinBrl || 2800);

  useEffect(() => {
    let active = true;
    setLoadingRates(true);
    fetchChileEconomicIndicators(false)
      .then((live) => {
        if (!active) return;
        setIndicators(live);
        setRateBrlClp(live.brlToClp);
        setRateUsdBrl(live.usdBrl);
      })
      .finally(() => {
        if (active) setLoadingRates(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRefreshRates = async () => {
    if (loadingRates) return;
    setLoadingRates(true);
    try {
      const live = await fetchChileEconomicIndicators(true);
      setIndicators(live);
      setRateBrlClp(live.brlToClp);
      setRateUsdBrl(live.usdBrl);
      setFeedback(
        live.isLive
          ? `Indicadores atualizados: R$ 1 = CLP ${live.brlToClp.toFixed(2).replace('.', ',')} · 1 UF = CLP ${live.ufClp.toLocaleString('pt-BR')} · 1 UTM = CLP ${live.utmClp.toLocaleString('pt-BR')} · US$ 1 = R$ ${live.usdBrl.toFixed(2).replace('.', ',')}.`
          : 'Não foi possível consultar o mercado agora — mantida a referência base dez/2026.',
      );
    } finally {
      setLoadingRates(false);
    }
  };

  // 3) Simulador de Checklist por Subcategoria
  const activeVisas = useMemo(() => visaCategories.filter((v) => v.ativo), [visaCategories]);
  const [selectedVisaId, setSelectedVisaId] = useState<string>(() => activeVisas[0]?.id || 'visa_15_mercosul');
  const [chkDependents, setChkDependents] = useState<number>(0);
  const [chkLocation, setChkLocation] = useState<'brasil' | 'chile'>('brasil');

  const activeCases = useMemo(() => cases.filter((c) => !c.arquivado), [cases]);

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
  };

  // Cálculo da data alvo
  const deadlineCalc = useMemo(() => {
    const rule = DEADLINE_RULES.find((r) => r.key === ruleKey) || DEADLINE_RULES[0];
    const parsed = new Date(`${baseDate}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return { rule, targetIso: '', safeIso: '', daysLeft: null as number | null };
    }
    const ms = parsed.getTime();
    const targetDate = new Date(
      rule.modo === 'adicionar' ? ms + rule.dias * 86400000 : ms - rule.dias * 86400000,
    );
    const safeDate =
      rule.modo === 'anteceder'
        ? new Date(ms - 10 * 86400000)
        : new Date(targetDate.getTime() - 10 * 86400000);
    const targetIso = toIsoDate(targetDate);
    const safeIso = toIsoDate(safeDate);
    return {
      rule,
      targetIso,
      safeIso,
      daysLeft: daysUntilDate(targetIso),
    };
  }, [ruleKey, baseDate]);

  const handleSaveDeadlineToCase = async () => {
    if (!linkCaseId || !deadlineCalc.targetIso) return;
    setSavingDeadline(true);
    try {
      const c = cases.find((x) => x.id === linkCaseId);
      const id = makeId('dl');
      const dl: Deadline = {
        id,
        caseId: linkCaseId,
        clientId: c?.clientId,
        titulo: deadlineCalc.rule.titulo,
        tipo: deadlineCalc.rule.tipo,
        dataLimite: deadlineCalc.targetIso,
        concluido: false,
      };
      await saveDocumentAudited(
        'deadlines',
        id,
        dl as unknown as Record<string, unknown>,
        true,
        role,
        'prazo_calculadora',
      );
      setFeedback(`Prazo "${dl.titulo}" salvo no caso "${c?.titulo || linkCaseId}".`);
      await onRefresh();
    } finally {
      setSavingDeadline(false);
    }
  };

  // Conversões financeiras (6 unidades bidirecionais: BRL, CLP, USD, EUR, UF, UTM)
  const convertedValues = useMemo(() => {
    const safeClp = Math.max(1, rateBrlClp);
    const safeUsd = Math.max(0.1, rateUsdBrl);
    const safeEurBrl = Math.max(0.1, indicators.eurBrl || 6.2);
    const safeUfClp = Math.max(1, indicators.ufClp || 41534);
    const safeUtmClp = Math.max(1, indicators.utmClp || 72802);

    const brl =
      convCurrency === 'BRL'
        ? convAmount
        : convCurrency === 'USD'
          ? convAmount * safeUsd
          : convCurrency === 'EUR'
            ? convAmount * safeEurBrl
            : convCurrency === 'UF'
              ? (convAmount * safeUfClp) / safeClp
              : convCurrency === 'UTM'
                ? (convAmount * safeUtmClp) / safeClp
                : convAmount / safeClp;
    const clp = Math.round(brl * safeClp);
    return {
      BRL: brl,
      USD: brl / safeUsd,
      EUR: brl / safeEurBrl,
      CLP: clp,
      UF: clp / safeUfClp,
      UTM: clp / safeUtmClp,
    };
  }, [convAmount, convCurrency, rateBrlClp, rateUsdBrl, indicators.eurBrl, indicators.ufClp, indicators.utmClp]);

  const costSimulation = useMemo(() => {
    const adults = Math.max(1, simAdults);
    const minors = Math.max(0, simMinors);
    const pessoas = adults + minors;
    const taxasSermigUnitUsd =
      simType === 'mercosul'
        ? empresa.custosPadrao?.taxaSermigMercosulUsd ?? 90
        : simType === 'definitiva'
          ? empresa.custosPadrao?.taxaSermigDefinitivaUsd ?? 100
          : empresa.custosPadrao?.taxaSermigTemporalUsd ?? 90;
    // Ley Nº 21.325 Art. 40: menores de 18 anos são isentos da taxa de visto SERMIG
    const sermigUsd = taxasSermigUnitUsd * adults;
    const sermigBrl = sermigUsd * rateUsdBrl;
    const docsPerPerson = 3;
    const apostilaUnitBrl = empresa.custosPadrao?.apostilaCnjBrl ?? 165;
    const traducaoUnitBrl = empresa.custosPadrao?.traducaoJuramentadaBrl ?? 180;
    const apostilasBrl = apostilaUnitBrl * docsPerPerson * pessoas;
    // Decreto Nº 5.852/2006 (Acordo Mercosul): dispensa tradução juramentada de certidões em português
    const traducoesBrl = simType === 'mercosul' ? 0 : traducaoUnitBrl * docsPerPerson * pessoas;
    const cedulaUnitClp = empresa.custosPadrao?.cedulaIdentidadeClp ?? 4270;
    const cedulasClp = cedulaUnitClp * pessoas;
    const cedulasBrl = cedulasClp / Math.max(1, rateBrlClp);
    const totalTerceirosBrl = sermigBrl + apostilasBrl + traducoesBrl + cedulasBrl;
    const totalGeralBrl = totalTerceirosBrl + simHonorariosBrl;
    return {
      adults,
      minors,
      pessoas,
      sermigUsd,
      sermigBrl,
      apostilasBrl,
      traducoesBrl,
      cedulasClp,
      cedulasBrl,
      totalTerceirosBrl,
      totalGeralBrl,
      totalGeralClp: Math.round(totalGeralBrl * rateBrlClp),
      totalGeralUsd: totalGeralBrl / Math.max(0.1, rateUsdBrl),
    };
  }, [simType, simAdults, simMinors, simHonorariosBrl, rateBrlClp, rateUsdBrl, empresa.custosPadrao]);

  const checklistSimulation = useMemo(() => {
    const visa = activeVisas.find((v) => v.id === selectedVisaId) || activeVisas[0];
    const reqs = visaRequirements
      .filter((r) => r.visaCategoryId === visa?.id)
      .sort((a, b) => a.ordemPrioridadeEmissao - b.ordemPrioridadeEmissao);
    return { visa, reqs };
  }, [activeVisas, selectedVisaId, visaRequirements]);

  const checklistFormattedText = useMemo(() => {
    if (!checklistSimulation.visa) return '';
    const lines = [
      `Checklist Documental — ${checklistSimulation.visa.codigo} ${checklistSimulation.visa.nomePortugues}`,
      `Estrutura: 1 Titular${chkDependents > 0 ? ` + ${chkDependents} Dependente(s)` : ''} · Local: ${chkLocation === 'brasil' ? 'Solicitação do Brasil' : 'Solicitação dentro do Chile'}`,
      '',
      ...checklistSimulation.reqs.map((r, i) => {
        const flags = [
          r.obrigatorio ? 'Obrigatório' : 'Complementar',
          r.exigeApostila ? 'Apostilar (CNJ)' : null,
          r.exigeTraducao ? 'Traduzir (ES)' : null,
          r.validadeDias > 0 ? `Validade ${r.validadeDias}d` : null,
        ]
          .filter(Boolean)
          .join(' · ');
        return `${i + 1}. ${r.nomeDocumento} [${flags}]`;
      }),
    ];
    return lines.join('\n');
  }, [checklistSimulation, chkDependents, chkLocation]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Ferramentas da Consultoria</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Calculadoras operacionais exclusivas para prazos migratórios Chile/BR, câmbio multi-moeda e simulação de checklist
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#162238] rounded-lg border border-slate-200 dark:border-[#1E2E47]">
          {(
            [
              { id: 'prazos', label: 'Prazos Migratórios', icon: <CalendarPlus className="w-3.5 h-3.5" /> },
              { id: 'definitiva', label: 'Elegibilidade Definitiva', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
              { id: 'moedas', label: 'Câmbio & Custos', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
              { id: 'checklist', label: 'Simulador Checklist', icon: <ClipboardCheck className="w-3.5 h-3.5" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id ? 'bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline">
            Fechar
          </button>
        </div>
      )}

      {/* 1. Calculadora de Prazos Migratórios */}
      {tab === 'prazos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[var(--color-surface)] border border-slate-200 dark:border-[#1E2E47] card-radius p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[var(--color-primary)]" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Calculadora de Prazos Chile / SERMIG</h2>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Regra / Marco Migratório</label>
                <select
                  value={ruleKey}
                  onChange={(e) => setRuleKey(e.target.value as DeadlineRuleKey)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-medium"
                >
                  {DEADLINE_RULES.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.titulo}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{deadlineCalc.rule.descricao}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {deadlineCalc.rule.modo === 'anteceder'
                    ? 'Data de Vencimento da Residência Atual'
                    : 'Data de Referência (Emissão / Entrada / Notificação)'}
                </label>
                <input
                  type="date"
                  value={baseDate}
                  onChange={(e) => setBaseDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] p-4">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {deadlineCalc.rule.modo === 'anteceder' ? 'Abertura da Janela Legal' : 'Data Limite Calculada'}
                </p>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                  {deadlineCalc.targetIso ? formatDateBR(deadlineCalc.targetIso) : '—'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
                  {deadlineCalc.daysLeft === null
                    ? '—'
                    : deadlineCalc.daysLeft < 0
                      ? `Passou há ${Math.abs(deadlineCalc.daysLeft)} dia(s)`
                      : `Faltam ${deadlineCalc.daysLeft} dia(s)`}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] p-4">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Margem Operacional Recomendada</p>
                <p className="text-xl font-bold text-[var(--color-primary)] mt-1 tabular-nums">
                  {deadlineCalc.safeIso ? formatDateBR(deadlineCalc.safeIso) : '—'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">10 dias de folga preventiva antes do limite</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[var(--color-surface)] border border-slate-200 dark:border-[#1E2E47] card-radius p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Registrar Prazo Direto no Caso</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Vincule o prazo calculado diretamente a um caso ativo para acionar alertas automáticos na Central de Urgências.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Selecionar Caso Ativo</label>
              <select
                value={linkCaseId}
                onChange={(e) => setLinkCaseId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
              >
                <option value="">Escolha um caso...</option>
                {activeCases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titulo}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <UiButton
                type="button"
                variant="primary"
                size="sm"
                disabled={!linkCaseId || !deadlineCalc.targetIso || savingDeadline}
                onClick={() => void handleSaveDeadlineToCase()}
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                {savingDeadline ? 'Salvando...' : 'Salvar Prazo no Caso'}
              </UiButton>
              <UiButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  copyText(
                    'prazo_calc',
                    `${deadlineCalc.rule.titulo}: data de referência ${formatDateBR(baseDate)} -> limite ${formatDateBR(deadlineCalc.targetIso)} (margem preventiva: ${formatDateBR(deadlineCalc.safeIso)}).`,
                  )
                }
              >
                {copiedId === 'prazo_calc' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'prazo_calc' ? 'Copiado!' : 'Copiar para WhatsApp'}
              </UiButton>
            </div>
          </div>
        </div>
      )}

      {/* 2. Conversor Multi-Moeda & Simulador de Custos */}
      {tab === 'moedas' && (
        <div className="space-y-4">
          <div className="bg-[var(--color-surface)] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-600 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {indicators.isLive ? 'Indicadores Oficiais Chile–Brasil' : 'Referência base dez/2026'}
                </span>
                <span className="font-mono tabular-nums">
                  R$ 1 = CLP {rateBrlClp.toFixed(2).replace('.', ',')} · US$ 1 = R$ {rateUsdBrl.toFixed(2).replace('.', ',')} · € 1 = CLP {indicators.eurClp.toLocaleString('pt-BR')}
                </span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                  1 UF = CLP {indicators.ufClp.toLocaleString('pt-BR')} · 1 UTM = CLP {indicators.utmClp.toLocaleString('pt-BR')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>IMM Chile: CLP {indicators.immClp.toLocaleString('pt-BR')}</span>
                <span>·</span>
                <span>Sal. Mín. BR: R$ {indicators.salarioMinimoBrl.toLocaleString('pt-BR')}</span>
                {indicators.tpmPct !== null && (
                  <>
                    <span>·</span>
                    <span>TPM Chile: {indicators.tpmPct.toFixed(2).replace('.', ',')}%</span>
                  </>
                )}
                {indicators.ipcPct !== null && (
                  <>
                    <span>·</span>
                    <span>IPC mês: {indicators.ipcPct > 0 ? '+' : ''}{indicators.ipcPct.toFixed(2).replace('.', ',')}%</span>
                  </>
                )}
                {indicators.isLive && (
                  <>
                    <span>·</span>
                    <span className="font-sans">Atualizado {formatIndicatorsUpdatedLabel(indicators.updatedAt)}</span>
                  </>
                )}
              </div>
            </div>
            <UiButton
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingRates}
              onClick={() => void handleRefreshRates()}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingRates ? 'animate-spin' : ''}`} />
              {loadingRates ? 'Atualizando...' : 'Atualizar índices'}
            </UiButton>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[var(--color-surface)] border border-slate-200 dark:border-slate-800 card-radius p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Conversor 6 Unidades (BRL · CLP · USD · EUR · UF · UTM)</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Valor</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={convAmount}
                  onChange={(e) => setConvAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Unidade Base</label>
                <select
                  value={convCurrency}
                  onChange={(e) => setConvCurrency(e.target.value as CurrencyCode | 'EUR' | 'UF' | 'UTM')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                >
                  <option value="BRL">BRL (Real)</option>
                  <option value="CLP">CLP (Peso Chileno)</option>
                  <option value="USD">USD (Dólar)</option>
                  <option value="EUR">EUR (Euro)</option>
                  <option value="UF">UF (Contratos/Aluguel)</option>
                  <option value="UTM">UTM (Multas SERMIG / SII)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Cotação 1 BRL em CLP</label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={rateBrlClp}
                  onChange={(e) => setRateBrlClp(Number(e.target.value) || defaultBrlClp)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">Cotação 1 USD em BRL</label>
                <input
                  type="number"
                  min={0.5}
                  step="0.01"
                  value={rateUsdBrl}
                  onChange={(e) => setRateUsdBrl(Number(e.target.value) || defaultUsdBrl)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {(['BRL', 'CLP', 'USD'] as const).map((cur) => (
                <div key={cur} className="px-4 py-2.5 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{cur}</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(convertedValues[cur], cur)}
                  </span>
                </div>
              ))}
              <div className="px-4 py-2.5 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">EUR (Euro)</span>
                <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  € {convertedValues.EUR.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">UF (Aluguéis/Saúde)</span>
                <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {convertedValues.UF.toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  UF
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/60">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">UTM (Multas SERMIG / SII)</span>
                <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {convertedValues.UTM.toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  UTM
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[var(--color-surface)] border border-slate-200 dark:border-[#1E2E47] card-radius p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Estimador Rápido de Custos Familiares</h2>
              <UiButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  copyText(
                    'sim_custos',
                    `Estimativa Referencial (${costSimulation.adults} adulto(s)${costSimulation.minors > 0 ? ` + ${costSimulation.minors} menor(es) isento(s) no SERMIG` : ''} · ${simType.toUpperCase()}):\n- Taxas SERMIG (${costSimulation.adults} adulto(s)): ${formatCurrency(costSimulation.sermigUsd, 'USD')} (~${formatCurrency(costSimulation.sermigBrl, 'BRL')})\n- Apostilamentos CNJ (est.): ${formatCurrency(costSimulation.apostilasBrl, 'BRL')}\n- Traduções Juramentadas: ${simType === 'mercosul' ? 'Isento (Acordo Mercosul)' : formatCurrency(costSimulation.traducoesBrl, 'BRL')}\n- Cédulas Registro Civil (${costSimulation.pessoas}x): ${formatCurrency(costSimulation.cedulasClp, 'CLP')}\n- Honorários consultoria: ${formatCurrency(simHonorariosBrl, 'BRL')}\nTotal aproximado: ${formatCurrency(costSimulation.totalGeralBrl, 'BRL')} (${formatCurrency(costSimulation.totalGeralClp, 'CLP')}).\n*Valores referenciais sujeitos à análise do caso.`,
                  )
                }
              >
                {copiedId === 'sim_custos' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'sim_custos' ? 'Resumo Copiado!' : 'Copiar Resumo WhatsApp'}
              </UiButton>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Enquadramento</label>
                <select
                  value={simType}
                  onChange={(e) => setSimType(e.target.value as 'mercosul' | 'temporal' | 'definitiva')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 text-xs"
                >
                  <option value="mercosul">Mercosul</option>
                  <option value="temporal">Temporal Geral</option>
                  <option value="definitiva">Definitiva</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Adultos</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={simAdults}
                  onChange={(e) => setSimAdults(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Menores (&lt;18)</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={simMinors}
                  onChange={(e) => setSimMinors(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Honorários (BRL)</label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={simHonorariosBrl}
                  onChange={(e) => setSimHonorariosBrl(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-[#1E2E47] border border-slate-200 dark:border-[#1E2E47] rounded-xl text-xs">
              <div className="px-4 py-2.5 flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">
                  Taxas SERMIG ({costSimulation.adults} adulto{costSimulation.adults > 1 ? 's' : ''}
                  {costSimulation.minors > 0 ? ` · ${costSimulation.minors} menor(es) isento(s) — Ley 21.325 Art. 40` : ''})
                </span>
                <span className="font-semibold tabular-nums shrink-0">
                  {formatCurrency(costSimulation.sermigUsd, 'USD')} ({formatCurrency(costSimulation.sermigBrl, 'BRL')})
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Apostilas CNJ estimadas (~3 docs × {costSimulation.pessoas} pessoa{costSimulation.pessoas > 1 ? 's' : ''})</span>
                <span className="font-semibold tabular-nums shrink-0">{formatCurrency(costSimulation.apostilasBrl, 'BRL')}</span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">
                  {simType === 'mercosul'
                    ? 'Traduções Juramentadas (dispensada no Acordo Mercosul — Dec. 5.852/2006)'
                    : 'Traduções Juramentadas estimadas'}
                </span>
                <span className={`font-semibold tabular-nums shrink-0 ${simType === 'mercosul' ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                  {simType === 'mercosul' ? 'Isento (R$ 0)' : formatCurrency(costSimulation.traducoesBrl, 'BRL')}
                </span>
              </div>
              <div className="px-4 py-2.5 flex justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Cédulas de Identidade Chile ({costSimulation.pessoas}x)</span>
                <span className="font-semibold tabular-nums shrink-0">{formatCurrency(costSimulation.cedulasClp, 'CLP')}</span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-2 bg-slate-50 dark:bg-[#111C30] font-bold text-slate-900 dark:text-slate-100">
                <span>Total Estimado (Taxas + Terceiros + Honorários)</span>
                <span className="tabular-nums text-[var(--color-primary)] shrink-0">
                  {formatCurrency(costSimulation.totalGeralBrl, 'BRL')} · {formatCurrency(costSimulation.totalGeralClp, 'CLP')}
                </span>
              </div>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* 3. Simulador de Checklist Documental */}
      {tab === 'checklist' && (
        <div className="bg-[var(--color-surface)] border border-slate-200 dark:border-[#1E2E47] card-radius p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Subcategoria / Visto</label>
                <select
                  value={selectedVisaId}
                  onChange={(e) => setSelectedVisaId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
                >
                  {activeVisas.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.codigo} - {v.nomePortugues}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Dependentes</label>
                <input
                  type="number"
                  min={0}
                  max={8}
                  value={chkDependents}
                  onChange={(e) => setChkDependents(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Onde iniciará</label>
                <select
                  value={chkLocation}
                  onChange={(e) => setChkLocation(e.target.value as 'brasil' | 'chile')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
                >
                  <option value="brasil">Do Brasil (Consular/Online)</option>
                  <option value="chile">Já no Chile</option>
                </select>
              </div>
            </div>
            <UiButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => copyText('chk_sim', checklistFormattedText)}
            >
              {copiedId === 'chk_sim' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'chk_sim' ? 'Checklist Copiado!' : 'Copiar Checklist'}
            </UiButton>
          </div>

          {checklistSimulation.visa && (
            <div className="space-y-3">
              <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-[#1E2E47] pb-3">
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {checklistSimulation.visa.codigo} — {checklistSimulation.visa.nomePortugues}
                </span>
                <span aria-hidden="true">·</span>
                <span>Dentro do Chile: {checklistSimulation.visa.permiteDentroChile}</span>
                <span aria-hidden="true">·</span>
                <span>Vigência: {checklistSimulation.visa.vigenciaMeses} meses</span>
                <span aria-hidden="true">·</span>
                <span>{checklistSimulation.reqs.length} documento(s) base por titular</span>
              </div>

              {checklistSimulation.reqs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  Nenhum requisito específico cadastrado para esta subcategoria ainda. Cadastre na aba Base Legal &amp; Vistos.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 dark:border-[#1E2E47] text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2 pr-3 font-semibold">Ordem</th>
                        <th className="py-2 pr-3 font-semibold">Documento</th>
                        <th className="py-2 pr-3 font-semibold">Categoria</th>
                        <th className="py-2 pr-3 font-semibold">Exigências</th>
                        <th className="py-2 text-right font-semibold">Validade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1E2E47]">
                      {checklistSimulation.reqs.map((req) => (
                        <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-[#162238]">
                          <td className="py-2.5 pr-3 tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                            {String(req.ordemPrioridadeEmissao).padStart(2, '0')}
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">{req.nomeDocumento}</td>
                          <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{req.categoriaDoc}</td>
                          <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                            {[
                              req.obrigatorio ? 'Obrigatório' : 'Opcional',
                              req.exigeApostila ? 'Apostila' : null,
                              req.exigeTraducao ? 'Tradução ES' : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                            {req.validadeDias > 0 ? `${req.validadeDias} dias` : 'Sem vencimento'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. Calculadora de Elegibilidade à Residência Definitiva (Ley 21.325 / DS 296) */}
      {tab === 'definitiva' && (
        <DefinitivaEligibilityCalculator />
      )}
    </div>
  );
};
