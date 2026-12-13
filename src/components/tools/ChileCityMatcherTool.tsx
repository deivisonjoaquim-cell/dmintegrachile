import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Compass,
  Download,
  Landmark,
  Map,
  MapPin,
  MessageCircle,
  Mountain,
  ShieldCheck,
  Waves,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type {
  ExtendedToolId,
  LeadMagnetDossierPayload,
} from '../../utils/breakthroughToolsEngine';
import {
  CHILE_CITY_PROFILES,
  formatBrl,
  formatClpCompact,
  formatUf,
} from '../../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  type CityLifestylePreference,
  type CityPriorityPreference,
  matchIdealChileCities,
  type SimpleHouseholdProfile,
} from '../../utils/relocationToolsEngine';
import type { ToolsSharedProfile } from '../../utils/toolsSharedProfile';

interface ChileCityMatcherToolProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf?: (payload: LeadMagnetDossierPayload) => void;
  sharedProfile?: ToolsSharedProfile;
  onUpdateProfile?: (patch: Partial<ToolsSharedProfile>) => void;
  onSelectTool?: (toolId: ExtendedToolId) => void;
}

export const ChileCityMatcherTool: React.FC<ChileCityMatcherToolProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
  sharedProfile,
  onUpdateProfile,
  onSelectTool,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [monthlyBudgetBrl, setMonthlyBudgetBrl] = useState<number>(
    Math.min(22000, Math.max(4500, sharedProfile?.monthlyIncomeBrl ?? 9500)),
  );
  const [household, setHousehold] = useState<SimpleHouseholdProfile>(
    sharedProfile?.household ?? 'casal',
  );
  const [lifestyle, setLifestyle] = useState<CityLifestylePreference>('metropole');
  const [priority, setPriority] = useState<CityPriorityPreference>('seguranca');

  useEffect(() => {
    if (sharedProfile?.household && sharedProfile.household !== household) {
      setHousehold(sharedProfile.household);
    }
    if (sharedProfile?.monthlyIncomeBrl) {
      const clamped = Math.min(22000, Math.max(4500, sharedProfile.monthlyIncomeBrl));
      if (clamped !== monthlyBudgetBrl) {
        setMonthlyBudgetBrl(clamped);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedProfile?.household, sharedProfile?.monthlyIncomeBrl]);

  const handleBudgetChange = (value: number) => {
    setMonthlyBudgetBrl(value);
    onUpdateProfile?.({ monthlyIncomeBrl: value });
  };

  const handleHouseholdChange = (nextHousehold: SimpleHouseholdProfile) => {
    setHousehold(nextHousehold);
    onUpdateProfile?.({ household: nextHousehold });
  };

  const rankedCities = useMemo(
    () =>
      matchIdealChileCities({
        monthlyBudgetBrl,
        household,
        lifestyle,
        priority,
        exchangeRateBrlClp: rate.brlToClp,
        ufRateClp: rate.ufClp,
      }),
    [monthlyBudgetBrl, household, lifestyle, priority, rate.brlToClp, rate.ufClp],
  );

  const top3 = rankedCities.slice(0, 3);
  const runnerUps = rankedCities.slice(3, 6);

  const whatsappText = useMemo(() => {
    const names = top3
      .map((m, i) => `${i + 1}. ${m.city.shortName} (${formatBrl(m.monthlyBrl)}/mês)`)
      .join('\n');
    return [
      'Olá, equipe D&M Integra Chile! Fiz o Descobridor de Cidade Ideal no site:',
      `• Orçamento mensal: ${formatBrl(monthlyBudgetBrl)}`,
      `• Perfil: ${household === 'solo' ? '1 pessoa' : household === 'casal' ? 'Casal' : 'Família com filhos'}`,
      '• Minhas Top 3 cidades no Chile:',
      names,
      'Quero planejar meu visto e minha mudança para uma dessas cidades.',
    ].join('\n');
  }, [top3, monthlyBudgetBrl, household]);

  const lifestyleOptions: Array<{
    id: CityLifestylePreference;
    labelPt: string;
    labelEs: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'metropole', labelPt: 'Metrópole & Carreira', labelEs: 'Metrópoli y Carrera', icon: Building2 },
    { id: 'litoral', labelPt: 'Praia & Qualidade', labelEs: 'Costa y Calidad', icon: Waves },
    { id: 'natureza_sul', labelPt: 'Sul, Lagos & Natureza', labelEs: 'Sur y Naturaleza', icon: Mountain },
    { id: 'custo_beneficio', labelPt: 'Custo-Benefício', labelEs: 'Costo-Beneficio', icon: Compass },
  ];

  const priorityOptions: Array<{ id: CityPriorityPreference; labelPt: string; labelEs: string }> = [
    { id: 'seguranca', labelPt: 'Segurança & Caminhabilidade', labelEs: 'Seguridad y Caminabilidad' },
    { id: 'economia', labelPt: 'Menor Custo em R$', labelEs: 'Menor Costo Mensual' },
    { id: 'trabalho', labelPt: 'Mercado de Trabalho', labelEs: 'Mercado Laboral' },
    { id: 'familia_escolas', labelPt: 'Escolas & Família', labelEs: 'Colegios y Familia' },
  ];

  return (
    <div
      data-testid="tool-city-matcher"
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left 5 Columns: Profile Sliders & Preferences */}
      <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {isEsCL ? '06. Descubridor de Ciudad Ideal' : '06. Descobridor de Cidade Ideal'}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight">
            {isEsCL
              ? '¿Qué ciudad chilena encaja con tu presupuesto?'
              : 'Qual cidade do Chile combina com o seu momento?'}
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
            {isEsCL
              ? `Comparamos ${CHILE_CITY_PROFILES.length} localidades chilenas en las 16 regiones con alquiler, salud y cambio CLP/BRL en tiempo real.`
              : `Cruzamos ${CHILE_CITY_PROFILES.length} cidades chilenas reais nas 16 regiões com aluguel, rotina e câmbio CLP/BRL ao vivo para indicar onde seu orçamento rende melhor.`}
          </p>
        </div>

        {/* Monthly Budget Slider */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="city-matcher-budget"
              className="text-xs font-semibold text-[#0B1628] dark:text-slate-200"
            >
              {isEsCL ? 'Presupuesto mensual objetivo (en R$)' : 'Orçamento mensal desejado (em R$)'}
            </label>
            <span className="font-mono text-base font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
              {formatBrl(monthlyBudgetBrl)}/mês
            </span>
          </div>
          <input
            id="city-matcher-budget"
            type="range"
            min={4500}
            max={22000}
            step={500}
            value={monthlyBudgetBrl}
            onChange={(e) => handleBudgetChange(Number(e.target.value))}
            className="w-full accent-[#0F3D91] dark:accent-[#E5C77B] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
            <span>R$ 4.500</span>
            <span>R$ 12.000</span>
            <span>R$ 22.000</span>
          </div>
        </div>

        {/* Household */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {isEsCL ? 'Quiénes se mudan' : 'Composição da mudança'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'solo', pt: '1 pessoa', es: '1 persona' },
                { id: 'casal', pt: 'Casal', es: 'Pareja' },
                { id: 'familia', pt: 'Família + filhos', es: 'Familia + hijos' },
              ] as const
            ).map((opt) => {
              const active = household === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleHouseholdChange(opt.id)}
                  className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300 hover:border-[#94A3B8]'
                  }`}
                >
                  {isEsCL ? opt.es : opt.pt}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lifestyle */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {isEsCL ? 'Estilo de ciudad y clima' : 'Estilo de vida & região'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {lifestyleOptions.map((opt) => {
              const active = lifestyle === opt.id;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLifestyle(opt.id)}
                  className={`p-3 rounded-lg border text-left text-xs font-medium transition-colors flex items-center gap-2 ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white font-semibold'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300 hover:border-[#94A3B8]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0 text-[#0F3D91] dark:text-[#60A5FA]" />
                  <span className="leading-snug">{isEsCL ? opt.labelEs : opt.labelPt}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Top Priority */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {isEsCL ? 'Tu prioridad principal' : 'Sua prioridade nº 1'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {priorityOptions.map((opt) => {
              const active = priority === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPriority(opt.id)}
                  className={`px-3 py-2.5 rounded-lg border text-left text-xs font-medium transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white font-semibold'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300 hover:border-[#94A3B8]'
                  }`}
                >
                  <span>{isEsCL ? opt.labelEs : opt.labelPt}</span>
                  {active && <Check className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right 7 Columns: Top 3 Ranked Chilean Cities */}
      <div className="lg:col-span-7 space-y-5">
        <div className="space-y-4">
          {top3.map((match, idx) => {
            const isPrimary = idx === 0;
            return (
              <article
                key={match.city.id}
                data-testid={`city-match-rank-${idx + 1}`}
                className={`rounded-2xl border p-6 transition-colors ${
                  isPrimary
                    ? 'bg-[#070E1C] text-white border-[#C9A86A]/55 shadow-[0_20px_48px_-24px_rgba(7,14,28,0.45)]'
                    : 'bg-white dark:bg-[#0D1422] border-[#E5E7EB] dark:border-[#1E2E47] text-[#0B1628] dark:text-white'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-current/10">
                  <div className="space-y-1">
                    <p
                      className={`text-xs font-mono font-semibold ${
                        isPrimary ? 'text-[#E5C77B]' : 'text-[#0F3D91] dark:text-[#60A5FA]'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}. {match.city.region} · {match.city.shortTag}
                    </p>
                    <h3 className="font-display text-xl font-bold leading-snug flex items-center gap-2">
                      <MapPin
                        className={`w-4 h-4 shrink-0 ${
                          isPrimary ? 'text-[#E5C77B]' : 'text-[#0F3D91] dark:text-[#60A5FA]'
                        }`}
                        aria-hidden="true"
                      />
                      {match.city.name}
                    </h3>
                    <p
                      className={`text-xs font-semibold ${
                        match.budgetFit === 'confortavel'
                          ? isPrimary
                            ? 'text-emerald-300'
                            : 'text-emerald-700 dark:text-emerald-400'
                          : match.budgetFit === 'na_faixa'
                            ? isPrimary
                              ? 'text-[#E5C77B]'
                              : 'text-amber-700 dark:text-amber-400'
                            : isPrimary
                              ? 'text-rose-300'
                              : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {match.matchLabel} ·{' '}
                      {match.budgetDeltaBrl >= 0
                        ? `Folga de ${formatBrl(match.budgetDeltaBrl)}/mês`
                        : `${formatBrl(Math.abs(match.budgetDeltaBrl))}/mês acima do teto`}
                    </p>
                  </div>

                  <div className="sm:text-right shrink-0 space-y-0.5">
                    <p className="font-mono text-2xl font-bold tabular-nums leading-none">
                      {formatBrl(match.monthlyBrl)}
                      <span
                        className={`text-xs font-sans font-normal ${
                          isPrimary ? 'text-slate-300' : 'text-[#64748B] dark:text-slate-400'
                        }`}
                      >
                        /mês
                      </span>
                    </p>
                    <p
                      className={`font-mono text-xs tabular-nums ${
                        isPrimary ? 'text-slate-300' : 'text-[#475569] dark:text-slate-400'
                      }`}
                    >
                      ≈ {formatClpCompact(match.monthlyClp)} · {formatUf(match.monthlyUf)}
                    </p>
                    <p
                      className={`font-mono text-[11px] tabular-nums ${
                        isPrimary ? 'text-[#E5C77B]' : 'text-[#8C6D14] dark:text-[#C9A86A]'
                      }`}
                    >
                      {isEsCL ? 'Reserva de llegada:' : 'Reserva chegada:'}{' '}
                      {formatBrl(match.arrivalReserveBrl)}
                    </p>
                  </div>
                </div>

                <ul className="pt-4 space-y-1.5">
                  {match.reasons.map((reason) => (
                    <li
                      key={reason}
                      className={`flex items-start gap-2 text-xs leading-relaxed ${
                        isPrimary ? 'text-slate-200' : 'text-[#4B5563] dark:text-slate-300'
                      }`}
                    >
                      <ShieldCheck
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isPrimary ? 'text-[#E5C77B]' : 'text-[#0F3D91] dark:text-[#60A5FA]'
                        }`}
                      />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>

                {onSelectTool && (
                  <div className="pt-4 mt-4 border-t border-current/10 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProfile?.({ cityId: match.city.id, household });
                        onSelectTool('capital_total');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        isPrimary
                          ? 'bg-[#E5C77B] text-[#070E1C] hover:bg-[#F0D692]'
                          : 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] hover:opacity-90'
                      }`}
                    >
                      <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                      Simular Capital
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProfile?.({ cityId: match.city.id, household });
                        onSelectTool('mapa_chile');
                      }}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline whitespace-nowrap ${
                        isPrimary ? 'text-[#60A5FA]' : 'text-[#0F3D91] dark:text-[#60A5FA]'
                      }`}
                    >
                      <Map className="w-3.5 h-3.5" aria-hidden="true" />
                      Ver no Mapa
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* Runner-up compact table + Conversion Actions */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
              {isEsCL ? 'Otras 3 alternativas para tu perfil' : 'Outras 3 alternativas compatíveis'}
            </p>
            <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
              R$ 1 = CLP {rate.brlToClp.toFixed(2).replace('.', ',')}
            </p>
          </div>

          <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E2E47] text-xs">
            {runnerUps.map((m) => (
              <div key={m.city.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0B1628] dark:text-white truncate">
                    {m.city.shortName}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                    {m.city.region} · {m.city.shortTag}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-semibold text-[#0B1628] dark:text-white">
                      {formatBrl(m.monthlyBrl)}/mês
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      ≈ {formatClpCompact(m.monthlyClp)}
                    </p>
                  </div>
                  {onSelectTool && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProfile?.({ cityId: m.city.id, household });
                        onSelectTool('capital_total');
                      }}
                      className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                    >
                      Simular
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E47] flex flex-wrap items-center gap-3">
            {onRequestPdf && top3[0] && (
              <button
                type="button"
                onClick={() =>
                  onRequestPdf({
                    toolId: 'cidades',
                    toolTitle: 'Ranking Personalizado — Top 3 Cidades Ideais no Chile',
                    headline: `Melhor encaixe para ${formatBrl(monthlyBudgetBrl)}/mês: ${top3[0].city.shortName}`,
                    subtitle: `Perfil ${household === 'solo' ? '1 pessoa' : household === 'casal' ? 'Casal' : 'Família com filhos'} · ${CHILE_CITY_PROFILES.length} cidades avaliadas nas 16 regiões com câmbio ao vivo.`,
                    recommendedRoute: 'Residência Temporária Mercosul',
                    leadTemperature: 'Morno',
                    kpis: top3.map((m, idx) => ({
                      label: `Top ${idx + 1} · ${m.city.shortName}`,
                      value: `${formatBrl(m.monthlyBrl)}/mês`,
                      sublabel: `Chegada: ${formatBrl(m.arrivalReserveBrl)}`,
                    })),
                    sections: [
                      {
                        title: 'Detalhamento do Seu Top 3 no Chile',
                        bullets: top3.map(
                          (m, idx) =>
                            `${idx + 1}. ${m.city.name} (${m.city.region}): ${formatBrl(m.monthlyBrl)}/mês (${formatClpCompact(m.monthlyClp)} · ${formatUf(m.monthlyUf)}) — ${m.reasons[0]}`,
                        ),
                      },
                    ],
                    consultantNotesSummary: `Descobridor de Cidades: orçamento ${formatBrl(monthlyBudgetBrl)}/mês, perfil ${household}, Top 3: ${top3.map((m) => m.city.shortName).join(', ')}.`,
                    whatsappSummary: whatsappText,
                    exchangeRateBrlClp: rate.brlToClp,
                    ufRateClp: rate.ufClp,
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {isEsCL ? 'Descargar Top 3 en PDF Gratis' : 'Baixar Top 3 em PDF Grátis'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className={`inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                onRequestPdf
                  ? 'border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44]'
                  : 'text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692]'
              }`}
            >
              {isEsCL ? 'Iniciar Diagnóstico' : 'Iniciar Diagnóstico'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <a
              href={buildWhatsAppUrl(whatsapp, whatsappText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
              {isEsCL ? 'Compartir Top 3 por WhatsApp' : 'Enviar meu Top 3 no WhatsApp'}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
