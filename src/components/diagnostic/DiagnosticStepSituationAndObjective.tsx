import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  GraduationCap,
  Laptop,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { SafeDateInput } from '../shared/SafeDateInput';
import { useLanguage } from '../../contexts/LanguageContext';
import type { DiagnosticAnswers, DiagnosticLocation, DiagnosticObjective } from '../../types/domain';
import { calculateDependentAge } from '../../utils/dependentDocumentRules';
import { isMercosulEligibleNationality } from '../../utils/diagnosticEngine';
import { getDiagnosticStepsCopy } from '../../utils/diagnosticoStepsI18n';

interface ResidentSubcatOption {
  codigo: string;
  label: string;
  levaDefinitiva: boolean;
}

interface DiagnosticStepSituationAndObjectiveProps {
  answers: DiagnosticAnswers;
  residentSubcatOptions: ResidentSubcatOption[];
  updateAnswers: (patch: Partial<DiagnosticAnswers>) => void;
}

const LOCATION_VALUES: ReadonlyArray<DiagnosticLocation> = [
  'No Brasil',
  'No Chile como turista',
  'No Chile com residência',
  'Em outro país',
];

const PRIMARY_OBJECTIVES: ReadonlyArray<{
  value: DiagnosticObjective;
  icon: React.FC<{ className?: string }>;
}> = [
  { value: 'explorar', icon: Compass },
  { value: 'trabalho_formal', icon: Briefcase },
  { value: 'nomade_digital', icon: Laptop },
  { value: 'empreender_investir', icon: Building2 },
  { value: 'estudar', icon: GraduationCap },
  { value: 'aposentado_renda', icon: Wallet },
];

const SECONDARY_OBJECTIVE_VALUES: ReadonlyArray<DiagnosticObjective> = [
  'servicos_90d',
  'dependente_titular',
  'ex_titular_definitiva',
  'negocios_multipla_entrada',
  'acordo_internacional',
  'tratamento_medico',
  'religioso',
  'temporada',
  'humanitario',
];

const InlineYesNo: React.FC<{
  label: string;
  hint?: string;
  yesLabel: string;
  noLabel: string;
  value: boolean | null | undefined;
  onChange: (val: boolean) => void;
}> = ({ label, hint, yesLabel, noLabel, value, onChange }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0">
    <div className="min-w-0">
      <p className="text-xs font-semibold text-[#0B1628] dark:text-white leading-snug">{label}</p>
      {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{hint}</p>}
    </div>
    <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] p-0.5 shrink-0 self-start sm:self-center">
      {[
        { label: yesLabel, val: true },
        { label: noLabel, val: false },
      ].map((opt) => {
        const active = value === opt.val;
        return (
          <button
            key={opt.label}
            type="button"
            onClick={() => onChange(opt.val)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              active
                ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162238]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);

export const DiagnosticStepSituationAndObjective: React.FC<DiagnosticStepSituationAndObjectiveProps> = ({
  answers,
  residentSubcatOptions,
  updateAnswers,
}) => {
  const { locale } = useLanguage();
  const stepsCopy = getDiagnosticStepsCopy(locale);
  const t = stepsCopy.step2;
  const tc = stepsCopy.common;

  const isSecondaryObjective =
    answers.objetivo !== '' && SECONDARY_OBJECTIVE_VALUES.includes(answers.objetivo);
  const [showMoreObjectives, setShowMoreObjectives] = useState<boolean>(isSecondaryObjective);
  const [showOptionalProfile, setShowOptionalProfile] = useState<boolean>(false);

  const selectedResidentSubcat = useMemo(
    () => residentSubcatOptions.find((o) => o.codigo === answers.residenteSubcategoriaAtual),
    [residentSubcatOptions, answers.residenteSubcategoriaAtual],
  );

  const mercosulViaSegundaNac = useMemo(
    () => answers.nacionalidadeBrasileira === false && isMercosulEligibleNationality(answers),
    [answers],
  );

  const filledOptionalCount = useMemo(() => {
    let count = 0;
    if (answers.dataNascimentoTitular) count += 1;
    if (answers.faixaEtaria && answers.faixaEtaria !== 'maior_18') count += 1;
    if (answers.estadoCivilTitular) count += 1;
    if (answers.possuiSegundaNacionalidade) count += 1;
    if (answers.entradaRecenteChileTurista) count += 1;
    if (answers.modalidadeTrabalho) count += 1;
    if (answers.escolaridadeNivel) count += 1;
    if (answers.profissaoRegulamentada !== undefined && answers.profissaoRegulamentada !== null) count += 1;
    if (answers.reservaFinanceiraFaixa) count += 1;
    return count;
  }, [answers]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">
          {t.heading}
        </h2>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          {t.subtitle}
        </p>
      </div>

      {/* 2.1 Localização atual */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-white">{t.locationLabel}</p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {t.locationHint}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label={t.locationAria}>
          {LOCATION_VALUES.map((val) => {
            const opt = t.locations[val];
            const selected = answers.localizacao === val;
            return (
              <button
                key={val}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateAnswers({ localizacao: val })}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  selected
                    ? 'border-[#0B1628] dark:border-[#60A5FA] bg-[#F7F8FA] dark:bg-[#111C30]'
                    : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220] hover:border-[#CBD5E1] dark:hover:border-[#334155]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0B1628] dark:text-white">{opt.title}</span>
                  {selected && <Check className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{opt.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* Detalhamento condicional: Residente no Chile */}
        {answers.localizacao === 'No Chile com residência' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                {t.residentDetailsTitle}
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.residentDetailsWindow}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-subcat">
                  {t.residentSubcatLabel}
                </label>
                <select
                  id="diag-res-subcat"
                  value={answers.residenteSubcategoriaAtual || ''}
                  onChange={(e) => updateAnswers({ residenteSubcategoriaAtual: e.target.value || undefined })}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="">{t.residentSubcatPlaceholder}</option>
                  {residentSubcatOptions.map((opt) => (
                    <option key={opt.codigo} value={opt.codigo}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {selectedResidentSubcat && !selectedResidentSubcat.levaDefinitiva && (
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                    {t.residentNoDefinitivaWarn}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-meses-res">
                  {t.residentMonthsLabel}
                </label>
                <input
                  id="diag-meses-res"
                  type="number"
                  min={0}
                  max={240}
                  value={answers.mesesResidenciaChile ?? 0}
                  onChange={(e) => updateAnswers({ mesesResidenciaChile: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-venc-data">
                  {t.residentExpiryDateLabel}
                </label>
                <SafeDateInput
                  id="diag-res-venc-data"
                  value={answers.residenteDataVencimento || ''}
                  onChange={(val) => {
                    const patch: Partial<DiagnosticAnswers> = {
                      residenteDataVencimento: val || undefined,
                    };
                    if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
                      const targetMs = Date.parse(`${val}T12:00:00Z`);
                      if (Number.isFinite(targetMs)) {
                        const daysLeft = Math.round((targetMs - Date.now()) / 86400000);
                        patch.residenteVenceEmDias =
                          daysLeft <= 0
                            ? 'vencida'
                            : daysLeft < 10
                              ? 'menos_10'
                              : daysLeft <= 90
                                ? 'entre_90_e_10'
                                : 'mais_90';
                      }
                    }
                    updateAnswers(patch);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-mono tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-vence">
                  {t.residentTimeToExpiryLabel}
                </label>
                <select
                  id="diag-res-vence"
                  value={answers.residenteVenceEmDias || ''}
                  onChange={(e) =>
                    updateAnswers({
                      residenteVenceEmDias: (e.target.value || undefined) as DiagnosticAnswers['residenteVenceEmDias'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="">{tc.selectPlaceholder}</option>
                  <option value="mais_90">{t.residentExpiryMore90}</option>
                  <option value="entre_90_e_10">{t.residentExpiry90to10}</option>
                  <option value="menos_10">{t.residentExpiryLess10}</option>
                  <option value="vencida">{t.residentExpiryExpired}</option>
                </select>
              </div>

              {(answers.mesesResidenciaChile ?? 0) >= 12 && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-fora">
                    {t.residentMonthsOutLabel}
                  </label>
                  <input
                    id="diag-res-fora"
                    type="number"
                    min={0}
                    max={12}
                    value={answers.residenteMesesForaUltimoAno ?? 0}
                    onChange={(e) => updateAnswers({ residenteMesesForaUltimoAno: Number(e.target.value) })}
                    className="w-full sm:w-44 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Detalhamento condicional: Turista no Chile */}
        {answers.localizacao === 'No Chile como turista' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                {t.touristTitle}
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.touristWindow}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-entrada-turista">
                  {t.touristEntryDateLabel}
                </label>
                <SafeDateInput
                  id="diag-entrada-turista"
                  value={answers.dataEntradaChileTurista || ''}
                  onChange={(val) => {
                    const patch: Partial<DiagnosticAnswers> = {
                      dataEntradaChileTurista: val || undefined,
                    };
                    if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
                      const entryMs = Date.parse(`${val}T12:00:00Z`);
                      if (Number.isFinite(entryMs)) {
                        const elapsed = Math.max(0, Math.floor((Date.now() - entryMs) / 86400000));
                        patch.diasTuristaNoChile =
                          elapsed <= 74
                            ? 'ate_74'
                            : elapsed <= 90
                              ? 'entre_75_90'
                              : elapsed <= 180
                                ? 'entre_91_180'
                                : 'mais_180';
                      }
                    }
                    updateAnswers(patch);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-mono tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-dias-turista">
                  {t.touristTimeLabel}
                </label>
                <select
                  id="diag-dias-turista"
                  value={answers.diasTuristaNoChile || ''}
                  onChange={(e) =>
                    updateAnswers({
                      diasTuristaNoChile: (e.target.value || undefined) as DiagnosticAnswers['diasTuristaNoChile'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="">{tc.selectPlaceholder}</option>
                  <option value="ate_74">{t.touristUpTo74}</option>
                  <option value="entre_75_90">{t.tourist75to90}</option>
                  <option value="entre_91_180">{t.tourist91to180}</option>
                  <option value="mais_180">{t.touristOver180}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-prorrog-tur">
                  {t.touristExtendedLabel}
                </label>
                <select
                  id="diag-prorrog-tur"
                  value={
                    answers.jaProrrogouTurismo === true
                      ? 'sim'
                      : answers.jaProrrogouTurismo === false
                        ? 'nao'
                        : ''
                  }
                  onChange={(e) =>
                    updateAnswers({
                      jaProrrogouTurismo:
                        e.target.value === 'sim' ? true : e.target.value === 'nao' ? false : null,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="">{tc.selectPlaceholder}</option>
                  <option value="nao">{t.touristExtendedNo}</option>
                  <option value="sim">{t.touristExtendedYes}</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2.2 Objetivo principal */}
      <div className="space-y-2.5 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
            {t.objectiveLabel}
          </p>
          <button
            type="button"
            onClick={() => setShowMoreObjectives((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
          >
            {showMoreObjectives ? t.hideMoreObjectives : t.showMoreObjectives}
            {showMoreObjectives ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" role="radiogroup" aria-label={t.objectiveAria}>
          {PRIMARY_OBJECTIVES.map((item) => {
            const Icon = item.icon;
            const copy = t.objectives[item.value];
            const selected = answers.objetivo === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateAnswers({ objetivo: item.value })}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  selected
                    ? 'border-[#0B1628] dark:border-[#60A5FA] bg-[#F7F8FA] dark:bg-[#111C30]'
                    : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220] hover:border-[#CBD5E1] dark:hover:border-[#334155]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      selected ? 'text-[#0F3D91] dark:text-[#60A5FA]' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  {selected && <Check className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />}
                </div>
                <p className="text-xs font-semibold text-[#0B1628] dark:text-white mt-2 leading-snug">
                  {copy.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {copy.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {showMoreObjectives && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            {SECONDARY_OBJECTIVE_VALUES.map((val) => {
              const copy = t.objectives[val];
              const selected = answers.objetivo === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => updateAnswers({ objetivo: val })}
                  className={`px-3 py-2.5 rounded-lg border text-left transition-colors ${
                    selected
                      ? 'border-[#0B1628] dark:border-[#60A5FA] bg-[#F7F8FA] dark:bg-[#111C30]'
                      : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220] hover:border-[#CBD5E1] dark:hover:border-[#334155]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-[#0B1628] dark:text-white leading-snug">
                      {copy.title}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{copy.subtitle}</p>
                </button>
              );
            })}
          </div>
        )}

        {/* Perguntas condicionais do objetivo selecionado */}
        {(answers.objetivo === 'trabalho_formal' || answers.objetivo === 'servicos_90d') && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            <InlineYesNo
              label={t.jobOfferLabel}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.possuiOfertaTrabalhoFormal}
              onChange={(val) => updateAnswers({ possuiOfertaTrabalhoFormal: val })}
            />
            {answers.possuiOfertaTrabalhoFormal && (
              <InlineYesNo
                label={t.jobContractNotarizedLabel}
                hint={t.jobContractNotarizedHint}
                yesLabel={tc.yes}
                noLabel={tc.no}
                value={answers.contratoNotariadoEmpresaChilena ?? null}
                onChange={(val) => updateAnswers({ contratoNotariadoEmpresaChilena: val })}
              />
            )}
          </div>
        )}

        {answers.objetivo === 'estudar' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label={t.studyEnrollmentLabel}
              hint={t.studyEnrollmentHint}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.possuiMatriculaReconhecida}
              onChange={(val) => updateAnswers({ possuiMatriculaReconhecida: val })}
            />
          </div>
        )}

        {answers.objetivo === 'aposentado_renda' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3">
            <InlineYesNo
              label={t.passiveIncomeLabel}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.possuiRendaPassiva}
              onChange={(val) => updateAnswers({ possuiRendaPassiva: val })}
            />
            <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-renda">
                {t.passiveIncomeRangeLabel}
              </label>
              <select
                id="diag-renda"
                value={answers.faixaRendaMensalUsd}
                onChange={(e) =>
                  updateAnswers({
                    faixaRendaMensalUsd: e.target.value as DiagnosticAnswers['faixaRendaMensalUsd'],
                  })
                }
                className="w-full sm:w-72 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
              >
                <option value="abaixo_1000">{t.incomeBelow1000}</option>
                <option value="1000_2500">{t.income1000to2500}</option>
                <option value="acima_2500">{t.incomeAbove2500}</option>
              </select>
            </div>
          </div>
        )}

        {answers.objetivo === 'empreender_investir' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            <InlineYesNo
              label={t.capitalOriginLabel}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.possuiCapitalComprovadoOrigem}
              onChange={(val) => updateAnswers({ possuiCapitalComprovadoOrigem: val })}
            />
            {answers.possuiCapitalComprovadoOrigem && (
              <InlineYesNo
                label={t.investOver500kLabel}
                hint={t.investOver500kHint}
                yesLabel={tc.yes}
                noLabel={tc.no}
                value={answers.investimentoAcima500kUsd ?? null}
                onChange={(val) => updateAnswers({ investimentoAcima500kUsd: val })}
              />
            )}
          </div>
        )}

        {answers.objetivo === 'tratamento_medico' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label={t.medicalCertLabel}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.possuiCertificadoMedicoChile ?? null}
              onChange={(val) => updateAnswers({ possuiCertificadoMedicoChile: val })}
            />
          </div>
        )}

        {answers.objetivo === 'religioso' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label={t.religiousLetterLabel}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.possuiRespaldoEntidadeReligiosa ?? null}
              onChange={(val) => updateAnswers({ possuiRespaldoEntidadeReligiosa: val })}
            />
          </div>
        )}

        {answers.objetivo === 'temporada' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label={t.seasonalContractLabel}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.possuiContratoSazonal ?? null}
              onChange={(val) => updateAnswers({ possuiContratoSazonal: val })}
            />
          </div>
        )}

        {answers.objetivo === 'humanitario' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <label className="block text-xs font-semibold text-[#0B1628] dark:text-white mb-1.5" htmlFor="diag-hum-tipo">
              {t.humanitarianLabel}
            </label>
            <select
              id="diag-hum-tipo"
              value={answers.motivoHumanitarioTipo || ''}
              onChange={(e) =>
                updateAnswers({
                  motivoHumanitarioTipo: (e.target.value || undefined) as DiagnosticAnswers['motivoHumanitarioTipo'],
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
            >
              <option value="">{t.humanitarianPlaceholder}</option>
              <option value="gestante">{t.humanitarianOptions.gestante}</option>
              <option value="violencia_domestica">{t.humanitarianOptions.violencia_domestica}</option>
              <option value="menor_desacompanhado">{t.humanitarianOptions.menor_desacompanhado}</option>
              <option value="refugio_asilo">{t.humanitarianOptions.refugio_asilo}</option>
              <option value="outro">{t.humanitarianOptions.outro}</option>
            </select>
          </div>
        )}

        {answers.objetivo === 'dependente_titular' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label={t.dependentHolderLabel}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.titularTemResidenciaChile}
              onChange={(val) => updateAnswers({ titularTemResidenciaChile: val })}
            />
          </div>
        )}

        {answers.objetivo === 'ex_titular_definitiva' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3">
            <InlineYesNo
              label={t.formerPrRecordLabel}
              hint={t.formerPrRecordHint}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.jaTeveResidenciaDefinitiva ?? null}
              onChange={(val) => updateAnswers({ jaTeveResidenciaDefinitiva: val })}
            />
            <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-motivo-perda">
                {t.formerPrReasonLabel}
              </label>
              <select
                id="diag-motivo-perda"
                value={answers.motivoPerdaDefinitiva || ''}
                onChange={(e) =>
                  updateAnswers({
                    motivoPerdaDefinitiva: (e.target.value || undefined) as DiagnosticAnswers['motivoPerdaDefinitiva'],
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
              >
                <option value="">{t.formerPrReasonPlaceholder}</option>
                <option value="ausencia_mais_2_anos">{t.formerPrReasons.ausencia_mais_2_anos}</option>
                <option value="renuncia">{t.formerPrReasons.renuncia}</option>
                <option value="revogacao">{t.formerPrReasons.revogacao}</option>
                <option value="outro">{t.formerPrReasons.outro}</option>
              </select>
            </div>
          </div>
        )}

        {answers.objetivo === 'negocios_multipla_entrada' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label={t.businessInviteLabel}
              hint={t.businessInviteHint}
              yesLabel={tc.yes}
              noLabel={tc.no}
              value={answers.possuiCartaConviteNegocios ?? null}
              onChange={(val) => updateAnswers({ possuiCartaConviteNegocios: val })}
            />
          </div>
        )}

        {answers.objetivo === 'acordo_internacional' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <label className="block text-xs font-semibold text-[#0B1628] dark:text-white mb-1.5" htmlFor="diag-acordo-tipo">
              {t.agreementLabel}
            </label>
            <select
              id="diag-acordo-tipo"
              value={answers.acordoInternacionalTipo || ''}
              onChange={(e) =>
                updateAnswers({
                  acordoInternacionalTipo: (e.target.value || undefined) as DiagnosticAnswers['acordoInternacionalTipo'],
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
            >
              <option value="">{t.agreementPlaceholder}</option>
              <option value="working_holiday">{t.agreementOptions.working_holiday}</option>
              <option value="alianca_pacifico">{t.agreementOptions.alianca_pacifico}</option>
              <option value="outro_bilateral">{t.agreementOptions.outro_bilateral}</option>
            </select>
          </div>
        )}
      </div>

      {/* 2.3 Nacionalidade & Passaporte (faixa compacta) */}
      <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3.5">
        <InlineYesNo
          label={t.brazilianNatLabel}
          hint={t.brazilianNatHint}
          yesLabel={tc.yes}
          noLabel={tc.no}
          value={answers.nacionalidadeBrasileira}
          onChange={(val) => updateAnswers({ nacionalidadeBrasileira: val })}
        />

        <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className={answers.passaporteStatus !== 'nao_possui' ? 'sm:col-span-8' : 'sm:col-span-12'}>
            <label className="block text-xs font-semibold text-[#0B1628] dark:text-white mb-1.5" htmlFor="diag-pass-status">
              {t.passportStatusLabel}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { value: 'valido', label: t.passportValid },
                  { value: 'vencido', label: t.passportExpired },
                  { value: 'nao_possui', label: t.passportNone },
                ] as const
              ).map((opt) => {
                const active = (answers.passaporteStatus || 'valido') === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      updateAnswers({
                        passaporteStatus: opt.value,
                        passaporteValidadeMeses:
                          opt.value === 'valido' ? Math.max(12, answers.passaporteValidadeMeses || 24) : 0,
                      })
                    }
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6]'
                        : 'bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:border-[#94A3B8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {answers.passaporteStatus !== 'nao_possui' && (
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-[#0B1628] dark:text-white mb-1.5" htmlFor="diag-pass">
                {t.passportValidityMonths}
              </label>
              <input
                id="diag-pass"
                type="number"
                min={0}
                max={120}
                value={answers.passaporteValidadeMeses}
                onChange={(e) => updateAnswers({ passaporteValidadeMeses: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
              />
            </div>
          )}
        </div>

        {answers.passaporteStatus !== 'nao_possui' &&
          answers.passaporteValidadeMeses > 0 &&
          answers.passaporteValidadeMeses < 12 && (
            <p className="text-[11px] text-amber-800 dark:text-amber-300">
              {t.passportLowValidityWarn}
            </p>
          )}
      </div>

      {/* 2.4 Dados complementares (opcional — recolhido por padrão) */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowOptionalProfile((v) => !v)}
          aria-expanded={showOptionalProfile}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] transition-colors"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
              {t.optionalToggleTitle}
              {filledOptionalCount > 0 && (
                <span className="ml-1.5 font-mono text-[11px] font-medium text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
                  {t.optionalFilledCount(filledOptionalCount)}
                </span>
              )}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.optionalToggleSubtitle}
            </p>
          </div>
          {showOptionalProfile ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        {showOptionalProfile && (
          <div className="p-4 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-4 bg-[#F7F8FA]/60 dark:bg-[#0B1220]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-nasc-titular">
                  {t.dobLabel}
                </label>
                <SafeDateInput
                  id="diag-nasc-titular"
                  value={answers.dataNascimentoTitular || ''}
                  onChange={(val) => {
                    const calcAge = calculateDependentAge({ dataNascimento: val });
                    const nextPatch: Partial<DiagnosticAnswers> = { dataNascimentoTitular: val || undefined };
                    if (calcAge !== null) {
                      if (calcAge < 18 && answers.faixaEtaria === 'maior_18') {
                        nextPatch.faixaEtaria = 'menor_18_com_pais';
                      } else if (calcAge >= 18 && answers.faixaEtaria !== 'maior_18') {
                        nextPatch.faixaEtaria = 'maior_18';
                      }
                    }
                    updateAnswers(nextPatch);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-mono tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-faixa-etaria">
                  {t.ageBracketLabel}
                </label>
                <select
                  id="diag-faixa-etaria"
                  value={answers.faixaEtaria || 'maior_18'}
                  onChange={(e) => updateAnswers({ faixaEtaria: e.target.value as DiagnosticAnswers['faixaEtaria'] })}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="maior_18">{t.ageAdult}</option>
                  <option value="menor_18_com_pais">{t.ageMinorWithParents}</option>
                  <option value="menor_18_desacompanhado">{t.ageMinorAlone}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-estado-civil">
                  {t.maritalStatusLabel}
                </label>
                <select
                  id="diag-estado-civil"
                  value={answers.estadoCivilTitular || ''}
                  onChange={(e) =>
                    updateAnswers({
                      estadoCivilTitular: (e.target.value || undefined) as DiagnosticAnswers['estadoCivilTitular'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="">{tc.preferNotToSay}</option>
                  <option value="Solteiro(a)">{t.maritalOptions['Solteiro(a)']}</option>
                  <option value="Casado(a)">{t.maritalOptions['Casado(a)']}</option>
                  <option value="União Estável / AUC">{t.maritalOptions['União Estável / AUC']}</option>
                  <option value="Divorciado(a)">{t.maritalOptions['Divorciado(a)']}</option>
                  <option value="Viúvo(a)">{t.maritalOptions['Viúvo(a)']}</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2.5">
              <InlineYesNo
                label={t.secondNatLabel}
                yesLabel={tc.yes}
                noLabel={tc.no}
                value={answers.possuiSegundaNacionalidade}
                onChange={(val) => updateAnswers({ possuiSegundaNacionalidade: val })}
              />

              {answers.possuiSegundaNacionalidade && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-seg-nac">
                    {t.whichSecondNatLabel}
                  </label>
                  <input
                    id="diag-seg-nac"
                    value={answers.segundaNacionalidadeQual || ''}
                    onChange={(e) => updateAnswers({ segundaNacionalidadeQual: e.target.value })}
                    placeholder={t.whichSecondNatPlaceholder}
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                  />
                  {mercosulViaSegundaNac && (
                    <p className="text-[11px] text-[#1E7E34] dark:text-emerald-400 font-medium flex items-center gap-1 mt-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      {t.mercosulSecondNatBadge}
                    </p>
                  )}
                </div>
              )}

              {(answers.localizacao === 'No Brasil' || answers.localizacao === 'Em outro país') && (
                <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                  <InlineYesNo
                    label={t.recentTouristExitLabel}
                    yesLabel={tc.yes}
                    noLabel={tc.no}
                    value={answers.entradaRecenteChileTurista ?? false}
                    onChange={(val) => updateAnswers({ entradaRecenteChileTurista: val })}
                  />
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-modalidade-trabalho">
                  {t.workModalityLabel}
                </label>
                <select
                  id="diag-modalidade-trabalho"
                  value={answers.modalidadeTrabalho || ''}
                  onChange={(e) =>
                    updateAnswers({
                      modalidadeTrabalho: (e.target.value || undefined) as DiagnosticAnswers['modalidadeTrabalho'],
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                >
                  <option value="">{tc.preferNotToSay}</option>
                  <option value="remoto_exterior">{t.workModalityOptions.remoto_exterior}</option>
                  <option value="emprego_chile">{t.workModalityOptions.emprego_chile}</option>
                  <option value="autonomo_empresa">{t.workModalityOptions.autonomo_empresa}</option>
                  <option value="nao_trabalha">{t.workModalityOptions.nao_trabalha}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-escolaridade">
                  {t.educationLabel}
                </label>
                <select
                  id="diag-escolaridade"
                  value={answers.escolaridadeNivel || ''}
                  onChange={(e) =>
                    updateAnswers({
                      escolaridadeNivel: (e.target.value || undefined) as DiagnosticAnswers['escolaridadeNivel'],
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                >
                  <option value="">{tc.preferNotToSay}</option>
                  <option value="medio_tecnico">{t.educationOptions.medio_tecnico}</option>
                  <option value="superior">{t.educationOptions.superior}</option>
                  <option value="pos_mestrado_doutorado">{t.educationOptions.pos_mestrado_doutorado}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-prof-reg">
                  {t.regulatedProfLabel}
                </label>
                <select
                  id="diag-prof-reg"
                  value={
                    answers.profissaoRegulamentada === true
                      ? 'sim'
                      : answers.profissaoRegulamentada === false
                        ? 'nao'
                        : ''
                  }
                  onChange={(e) =>
                    updateAnswers({
                      profissaoRegulamentada:
                        e.target.value === 'sim' ? true : e.target.value === 'nao' ? false : null,
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                >
                  <option value="">{t.notInformed}</option>
                  <option value="nao">{t.regulatedNo}</option>
                  <option value="sim">{t.regulatedYes}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-reserva">
                  {t.reserveLabel}
                </label>
                <select
                  id="diag-reserva"
                  value={answers.reservaFinanceiraFaixa || ''}
                  onChange={(e) =>
                    updateAnswers({
                      reservaFinanceiraFaixa: (e.target.value || undefined) as DiagnosticAnswers['reservaFinanceiraFaixa'],
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                >
                  <option value="">{tc.preferNotToSay}</option>
                  <option value="ate_3000">{t.reserveOptions.ate_3000}</option>
                  <option value="3000_10000">{t.reserveOptions['3000_10000']}</option>
                  <option value="acima_10000">{t.reserveOptions.acima_10000}</option>
                </select>
              </div>
            </div>

            {answers.profissaoRegulamentada === true && (
              <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 rounded-lg px-3 py-2 leading-relaxed">
                <strong>{t.regulatedWarnTitle}</strong> {t.regulatedWarnBody}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
