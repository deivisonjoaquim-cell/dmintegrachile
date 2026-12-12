import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Landmark,
  MessageCircle,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type {
  ExtendedToolId,
  LeadMagnetDossierPayload,
} from '../../utils/breakthroughToolsEngine';
import { formatBrl, formatClpCompact } from '../../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  evaluateBrazilChileTaxResidency,
  type TaxIncomeSource,
} from '../../utils/nextLevelUpgradesEngine';
import type { ToolsSharedProfile } from '../../utils/toolsSharedProfile';

interface BrazilChileTaxResidencyToolProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf: (payload: LeadMagnetDossierPayload) => void;
  sharedProfile?: ToolsSharedProfile;
  onUpdateProfile?: (patch: Partial<ToolsSharedProfile>) => void;
  onSelectTool?: (toolId: ExtendedToolId) => void;
}

const INCOME_SOURCE_OPTIONS: Array<{ id: TaxIncomeSource; label: string; hint: string }> = [
  { id: 'remoto_brasil', label: 'Trabalho remoto / PJ Brasil', hint: 'Fatura no Brasil morando no Chile' },
  { id: 'remoto_exterior', label: 'Renda em USD / EUR', hint: 'Clientes nos EUA ou Europa' },
  { id: 'emprego_chile', label: 'Contrato em empresa no Chile', hint: 'Salário em CLP com AFP/Fonasa' },
  { id: 'renda_passiva_br', label: 'Aposentadoria / Aluguéis BR', hint: 'INSS, dividendos ou imóveis' },
  { id: 'misto', label: 'Misto (Brasil + Chile)', hint: 'Recebe nos dois países' },
];

export const BrazilChileTaxResidencyTool: React.FC<BrazilChileTaxResidencyToolProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
  sharedProfile,
  onUpdateProfile,
  onSelectTool,
}) => {
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const [daysInChilePerYear, setDaysInChilePerYear] = useState(280);
  const [yearsLivingInChile, setYearsLivingInChile] = useState(1);
  const [monthlyIncomeBrl, setMonthlyIncomeBrl] = useState(
    sharedProfile?.monthlyIncomeBrl ?? 14000,
  );
  const [incomeSource, setIncomeSource] = useState<TaxIncomeSource>('remoto_brasil');
  const [filedSaidaDefinitivaBr, setFiledSaidaDefinitivaBr] = useState(false);
  const [hasAssetsInBrazil, setHasAssetsInBrazil] = useState(true);

  useEffect(() => {
    if (sharedProfile?.monthlyIncomeBrl && sharedProfile.monthlyIncomeBrl !== monthlyIncomeBrl) {
      setMonthlyIncomeBrl(sharedProfile.monthlyIncomeBrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedProfile?.monthlyIncomeBrl]);

  const handleIncomeChange = (val: number) => {
    const safeVal = Math.max(0, val);
    setMonthlyIncomeBrl(safeVal);
    if (safeVal >= 1500) {
      onUpdateProfile?.({ monthlyIncomeBrl: safeVal });
    }
  };

  const result = useMemo(
    () =>
      evaluateBrazilChileTaxResidency({
        daysInChilePerYear,
        yearsLivingInChile,
        monthlyIncomeBrl,
        incomeSource,
        filedSaidaDefinitivaBr,
        hasAssetsInBrazil,
        brlToClp: rate.brlToClp,
      }),
    [
      daysInChilePerYear,
      yearsLivingInChile,
      monthlyIncomeBrl,
      incomeSource,
      filedSaidaDefinitivaBr,
      hasAssetsInBrazil,
      rate.brlToClp,
    ],
  );

  const waUrl = buildWhatsAppUrl(
    whatsapp,
    `Olá! Simulei minha Residência Fiscal Brasil–Chile (${daysInChilePerYear} dias/ano · ${result.residencyTriggerLabel} · ${result.doubleTaxRiskLabel}) e gostaria de conversar sobre meu visto e indicação de contador parceiro.`,
  );

  const handleExportPdf = () => {
    onRequestPdf({
      toolId: 'residencia_fiscal',
      toolTitle: 'Simulador de Residência Fiscal Brasil ↔ Chile (DL 824)',
      headline: result.doubleTaxRiskLabel,
      subtitle: result.summaryText,
      recommendedRoute: result.qualifiesFor3YearForeignExemption
        ? 'Isenção 3 Anos Renda Exterior (Art. 3º DL 824) + Planejamento CSDP'
        : 'Planejamento Acordo Brasil–Chile (Decreto 4.852/2003)',
      viabilityScore:
        result.doubleTaxRiskLevel === 'baixo'
          ? 92
          : result.doubleTaxRiskLevel === 'moderado'
            ? 74
            : 48,
      leadTemperature: result.doubleTaxRiskLevel === 'alto' ? 'Quente' : 'Morno',
      kpis: [
        {
          label: 'Residência Fiscal SII',
          value: result.residencyTriggerLabel,
          sublabel: `${daysInChilePerYear} dias/ano no Chile`,
        },
        {
          label: 'Isenção 3 Anos (DL 824)',
          value: result.qualifiesFor3YearForeignExemption ? 'Elegível' : 'Não aplicável',
          sublabel: `${yearsLivingInChile} ano(s) de permanência`,
        },
        {
          label: 'Renda Mensal Base',
          value: formatBrl(monthlyIncomeBrl),
          sublabel: `≈ ${formatClpCompact(result.monthlyIncomeClp)}`,
        },
      ],
      sections: [
        {
          title: 'Enquadramento e Faixa Estimada',
          bullets: [result.estimatedEffectiveTaxBand, result.summaryText],
        },
        {
          title: 'Plano de Ação Preventivo',
          bullets: result.recommendedActions,
        },
        {
          title: 'Base Legal de Referência',
          bullets: result.keyLegalBasis,
        },
      ],
      consultantNotesSummary: `Simulador Fiscal BR-CL: ${daysInChilePerYear}d/ano, ${yearsLivingInChile} ano(s), gatilho=${result.residencyTriggerReason}, fonte ${incomeSource}, renda ${formatBrl(monthlyIncomeBrl)}/mês, Saída Definitiva: ${filedSaidaDefinitivaBr ? 'Sim' : 'Não'}. Risco: ${result.doubleTaxRiskLevel}.`,
      whatsappSummary: `Olá! Fiz a simulação de Residência Fiscal Brasil–Chile (${daysInChilePerYear} dias/ano, renda ${formatBrl(monthlyIncomeBrl)}/mês) e deu "${result.doubleTaxRiskLabel}". Gostaria de alinhar minha imigração e indicação contábil Brasil–Chile.`,
      exchangeRateBrlClp: rate.brlToClp,
      ufRateClp: rate.ufClp,
    });
  };

  const in3YearWindow = yearsLivingInChile < 3;

  return (
    <div
      data-testid="tool-tax-residency"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* Left: Inputs */}
      <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B]">
            09. Planejamento Tributário Preventivo · DL 824 &amp; Decreto 4.852/2003
          </p>
          <h2 className="font-display text-xl font-bold text-[#0B1628] dark:text-white leading-snug">
            Residência Fiscal &amp; Saída Definitiva (Brasil ↔ Chile)
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
            Avalie o gatilho do SII (183 dias ou domicílio no Chile), a isenção legal dos 3
            primeiros anos para renda externa (Art. 3º DL 824) e o risco de bitributação.
          </p>
        </div>

        {/* 1. Origem da renda */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            1. De onde virá sua renda principal?
          </label>
          <div className="grid grid-cols-1 gap-2">
            {INCOME_SOURCE_OPTIONS.map((opt) => {
              const active = incomeSource === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIncomeSource(opt.id)}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13233E]'
                      : 'border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] hover:border-slate-300 dark:hover:border-[#2C3F5E]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#0B1628] dark:text-slate-100">
                    {opt.label}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">{opt.hint}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Dias no Chile por ano */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="tax-days-slider"
              className="font-semibold text-[#0B1628] dark:text-slate-200"
            >
              2. Dias previstos no Chile por ano
            </label>
            <span className="font-mono font-bold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
              {daysInChilePerYear} dias/ano
            </span>
          </div>
          <input
            id="tax-days-slider"
            type="range"
            min={30}
            max={365}
            step={5}
            value={daysInChilePerYear}
            onChange={(e) => setDaysInChilePerYear(Number(e.target.value))}
            className="w-full accent-[#0F3D91] dark:accent-[#E5C77B]"
          />
          <div className="flex justify-between text-[11px] text-[#64748B] dark:text-slate-400 font-mono tabular-nums">
            <span>30d</span>
            <span>Gatilho legal: 183d</span>
            <span>365d</span>
          </div>
        </div>

        {/* 3. Ano de permanência & Renda */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="tax-years-select"
              className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
            >
              3. Tempo morando no Chile
            </label>
            <select
              id="tax-years-select"
              value={yearsLivingInChile}
              onChange={(e) => setYearsLivingInChile(Number(e.target.value))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24344D] bg-white dark:bg-[#101A2B] text-xs font-medium text-[#0B1628] dark:text-slate-100"
            >
              <option value={0}>Ainda vou me mudar (Ano 0)</option>
              <option value={1}>1º ano no Chile</option>
              <option value={2}>2º ano no Chile</option>
              <option value={3}>3º ano ou mais (após isenção)</option>
              <option value={5}>5+ anos (Residente consolidado)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="tax-income-input"
              className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
            >
              4. Renda mensal (R$)
            </label>
            <input
              id="tax-income-input"
              type="number"
              min={2000}
              max={200000}
              step={1000}
              value={monthlyIncomeBrl}
              onChange={(e) => handleIncomeChange(Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24344D] bg-white dark:bg-[#101A2B] text-xs font-mono font-bold text-[#0B1628] dark:text-slate-100 tabular-nums"
            />
          </div>
        </div>

        {/* 5. Checkboxes Brasil */}
        <div className="space-y-2.5 pt-2 border-t border-[#E5E7EB] dark:border-[#1E2E47]">
          <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#0B1628] dark:text-slate-200">
            <input
              type="checkbox"
              checked={filedSaidaDefinitivaBr}
              onChange={(e) => setFiledSaidaDefinitivaBr(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 accent-[#0F3D91]"
            />
            <span>Já entreguei (ou pretendo entregar) a Saída Definitiva na Receita Federal</span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#0B1628] dark:text-slate-200">
            <input
              type="checkbox"
              checked={hasAssetsInBrazil}
              onChange={(e) => setHasAssetsInBrazil(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 accent-[#0F3D91]"
            />
            <span>Mantenho conta bancária, investimentos ou imóveis no Brasil</span>
          </label>
        </div>
      </div>

      {/* Right: Results */}
      <div className="lg:col-span-7 space-y-5">
        {/* Top dark summary banner */}
        <div className="rounded-2xl border border-[#1E2E47] bg-[#070E1C] text-white p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#E5C77B]">
                Diagnóstico Tributário Preventivo ·{' '}
                {result.isChileTaxResident ? 'Residente Fiscal SII' : 'Não Residente SII'}
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                {result.doubleTaxRiskLabel}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {result.summaryText}
              </p>
            </div>
            <div className="shrink-0 text-left sm:text-right">
              <p className="text-[11px] text-slate-400">Equivalente mensal</p>
              <p className="font-mono text-xl font-bold text-[#E5C77B] tabular-nums">
                {formatClpCompact(result.monthlyIncomeClp)}
              </p>
              <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                {formatBrl(result.annualIncomeBrl)} / ano
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/10">
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-400">Vínculo Fiscal SII (Art. 8º CT)</p>
              <p
                className="text-sm font-bold text-white font-mono tabular-nums"
                data-testid="tax-residency-trigger-label"
              >
                {result.residencyTriggerLabel}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-400">Isenção 3 anos (Art. 3º DL 824)</p>
              <p
                className={`text-sm font-bold ${
                  result.qualifiesFor3YearForeignExemption ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {result.qualifiesFor3YearForeignExemption
                  ? 'Elegível p/ renda externa'
                  : 'Tributação global / local'}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-400">Risco de Bitributação</p>
              <p
                className={`text-sm font-bold ${
                  result.doubleTaxRiskLevel === 'baixo'
                    ? 'text-emerald-400'
                    : result.doubleTaxRiskLevel === 'moderado'
                      ? 'text-amber-300'
                      : 'text-red-400'
                }`}
              >
                {result.doubleTaxRiskLevel === 'baixo'
                  ? 'Baixo'
                  : result.doubleTaxRiskLevel === 'moderado'
                    ? 'Moderado'
                    : 'Alto'}
              </p>
            </div>
          </div>

          {/* Visual 2-Stage Timeline: Years 1-3 vs Year 4+ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-white/10 text-xs">
            <div
              className={`border-t-2 pt-2.5 ${
                in3YearWindow ? 'border-[#E5C77B]' : 'border-white/15 opacity-60'
              }`}
            >
              <p className="font-mono text-[11px] font-semibold text-[#E5C77B]">
                ANOS 1 A 3 NO CHILE {in3YearWindow ? '· FASE ATUAL' : ''}
              </p>
              <p className="text-slate-200 font-semibold mt-0.5">
                Isenção de renda externa (Art. 3º DL 824)
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                Estrangeiros pagam imposto no Chile apenas sobre renda de fonte chilena nos 3
                primeiros anos (mediante documentação de origem).
              </p>
            </div>
            <div
              className={`border-t-2 pt-2.5 ${
                !in3YearWindow ? 'border-[#60A5FA]' : 'border-white/15 opacity-60'
              }`}
            >
              <p className="font-mono text-[11px] font-semibold text-[#60A5FA]">
                ANO 4+ NO CHILE {!in3YearWindow ? '· FASE ATUAL' : ''}
              </p>
              <p className="text-slate-200 font-semibold mt-0.5">
                Renda Mundial + Acordo BR–CL (Decreto 4.852/03)
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                Rendas mundiais entram na Operación Renta (SII em abril), usando créditos fiscais do
                tratado Brasil–Chile para evitar bitributação.
              </p>
            </div>
          </div>
        </div>

        {/* Faixa estimada + Ações práticas */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
          <div className="flex items-start gap-3 pb-4 border-b border-[#E5E7EB] dark:border-[#1E2E47]">
            <Landmark
              className="w-5 h-5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                Faixa tributária chilena estimada
              </p>
              <p className="text-sm font-bold text-[#0B1628] dark:text-white">
                {result.estimatedEffectiveTaxBand}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[#0B1628] dark:text-slate-200 flex items-center gap-1.5">
              <ShieldCheck
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              Plano de ação recomendado
            </h4>
            <ul className="space-y-2.5">
              {result.recommendedActions.map((act, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs text-[#334155] dark:text-slate-300 leading-relaxed"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E2E47] space-y-2">
            <p className="text-xs font-bold text-[#0B1628] dark:text-slate-200 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B]" aria-hidden="true" />
              Base legal consultada
            </p>
            <ul className="space-y-1.5 text-[11px] text-[#475569] dark:text-slate-400 leading-relaxed">
              {result.keyLegalBasis.map((law, idx) => (
                <li key={idx}>· {law}</li>
              ))}
            </ul>
          </div>

          <p className="text-[11px] text-[#64748B] dark:text-slate-400 flex items-start gap-1.5 pt-2">
            <AlertTriangle
              className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              Simulação orientativa de planejamento. A D&amp;M Integra Chile atua na assessoria de
              imigração e conecta você a contadores parceiros Brasil–Chile homologados para parecer
              fiscal individual.
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Baixar Resumo Fiscal PDF Grátis
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24344D] bg-[#F8FAFC] dark:bg-[#131D30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
            >
              <MessageCircle
                className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]"
                aria-hidden="true"
              />
              Validar no WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/parceiros')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
            >
              Ver contadores parceiros
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {onSelectTool && (
              <button
                type="button"
                onClick={() => onSelectTool('quiz_visto')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white whitespace-nowrap"
              >
                Rever visto ideal
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
