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
import type { DiagnosticAnswers, DiagnosticLocation, DiagnosticObjective } from '../../types/domain';
import { calculateDependentAge } from '../../utils/dependentDocumentRules';
import { isMercosulEligibleNationality } from '../../utils/diagnosticEngine';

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

const LOCATION_OPTIONS: ReadonlyArray<{
  value: DiagnosticLocation;
  title: string;
  subtitle: string;
}> = [
  {
    value: 'No Brasil',
    title: 'No Brasil',
    subtitle: 'Planejando a mudança a partir do Brasil',
  },
  {
    value: 'No Chile como turista',
    title: 'No Chile (turista)',
    subtitle: 'Em permanência transitória de até 90 dias',
  },
  {
    value: 'No Chile com residência',
    title: 'No Chile (residente)',
    subtitle: 'Já possui residência vigente ou renovação',
  },
  {
    value: 'Em outro país',
    title: 'Em outro país',
    subtitle: 'Reside atualmente fora do Brasil e do Chile',
  },
];

const PRIMARY_OBJECTIVES: ReadonlyArray<{
  value: DiagnosticObjective;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    value: 'explorar',
    title: 'Morar e trabalhar livremente',
    subtitle: 'Acordo Mercosul — sem oferta prévia',
    icon: Compass,
  },
  {
    value: 'trabalho_formal',
    title: 'Trabalho com proposta',
    subtitle: 'Contrato com empresa no Chile',
    icon: Briefcase,
  },
  {
    value: 'nomade_digital',
    title: 'Trabalho remoto',
    subtitle: 'Renda do Brasil ou exterior',
    icon: Laptop,
  },
  {
    value: 'empreender_investir',
    title: 'Empreender ou investir',
    subtitle: 'Abrir empresa ou aportar capital',
    icon: Building2,
  },
  {
    value: 'estudar',
    title: 'Estudar no Chile',
    subtitle: 'Graduação, pós ou intercâmbio',
    icon: GraduationCap,
  },
  {
    value: 'aposentado_renda',
    title: 'Aposentadoria ou renda',
    subtitle: 'INSS, aluguéis ou renda passiva',
    icon: Wallet,
  },
];

const SECONDARY_OBJECTIVES: ReadonlyArray<{
  value: DiagnosticObjective;
  title: string;
  subtitle: string;
}> = [
  {
    value: 'servicos_90d',
    title: 'Serviços / projeto (+90 dias)',
    subtitle: 'Atividade profissional remunerada',
  },
  {
    value: 'dependente_titular',
    title: 'Acompanhar titular de visto',
    subtitle: 'Cônjuge, filhos ou dependente',
  },
  {
    value: 'ex_titular_definitiva',
    title: 'Recuperar Definitiva (Cód. 12)',
    subtitle: 'Já teve Residência Definitiva antes',
  },
  {
    value: 'negocios_multipla_entrada',
    title: 'Negócios múltipla entrada (Cód. 14)',
    subtitle: 'Viagens executivas frequentes',
  },
  {
    value: 'acordo_internacional',
    title: 'Outro acordo internacional (Cód. 08)',
    subtitle: 'Working Holiday / Aliança do Pacífico',
  },
  {
    value: 'tratamento_medico',
    title: 'Tratamento médico (Cód. 10)',
    subtitle: 'Centro acreditado no Chile',
  },
  {
    value: 'religioso',
    title: 'Atividade religiosa (Cód. 09)',
    subtitle: 'Entidade reconhecida no Chile',
  },
  {
    value: 'temporada',
    title: 'Trabalho sazonal (Cód. 04)',
    subtitle: 'Contrato por temporada específica',
  },
  {
    value: 'humanitario',
    title: 'Razões humanitárias',
    subtitle: 'Gestante, proteção ou refúgio',
  },
];

const InlineYesNo: React.FC<{
  label: string;
  hint?: string;
  value: boolean | null | undefined;
  onChange: (val: boolean) => void;
}> = ({ label, hint, value, onChange }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0">
    <div className="min-w-0">
      <p className="text-xs font-semibold text-[#0B1628] dark:text-white leading-snug">{label}</p>
      {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{hint}</p>}
    </div>
    <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] p-0.5 shrink-0 self-start sm:self-center">
      {[
        { label: 'Sim', val: true },
        { label: 'Não', val: false },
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
  const isSecondaryObjective = SECONDARY_OBJECTIVES.some((o) => o.value === answers.objetivo);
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
          2. Situação atual e objetivo no Chile
        </h2>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Indique onde você está hoje, o que busca no Chile e a situação do seu passaporte.
        </p>
      </div>

      {/* 2.1 Localização atual */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-white">Onde você está agora?</p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Define se o protocolo pode ser feito dentro ou fora do Chile (Ley Nº 21.325)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Localização atual">
          {LOCATION_OPTIONS.map((opt) => {
            const selected = answers.localizacao === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateAnswers({ localizacao: opt.value })}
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
                Detalhes da residência vigente
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Janela legal de renovação / Definitiva: 90 a 10 dias (D.S. Nº 296/2022)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-subcat">
                  Subcategoria atual
                </label>
                <select
                  id="diag-res-subcat"
                  value={answers.residenteSubcategoriaAtual || ''}
                  onChange={(e) => updateAnswers({ residenteSubcategoriaAtual: e.target.value || undefined })}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="">Selecione sua subcategoria...</option>
                  {residentSubcatOptions.map((opt) => (
                    <option key={opt.codigo} value={opt.codigo}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {selectedResidentSubcat && !selectedResidentSubcat.levaDefinitiva && (
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                    Esta subcategoria não leva diretamente à Definitiva — avaliamos mudança dentro do Chile.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-meses-res">
                  Meses de residência vigente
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
                  Data de vencimento (opcional)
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
                  Prazo até o vencimento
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
                  <option value="">Selecione...</option>
                  <option value="mais_90">Mais de 90 dias</option>
                  <option value="entre_90_e_10">Entre 90 e 10 dias (janela legal aberta)</option>
                  <option value="menos_10">Menos de 10 dias (urgente)</option>
                  <option value="vencida">Já vencida</option>
                </select>
              </div>

              {(answers.mesesResidenciaChile ?? 0) >= 12 && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-fora">
                    Meses fora do Chile nos últimos 12 meses (Art. 79 Ley Nº 21.325)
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
                Controle de permanência como turista (Art. 50 / Art. 107 Ley Nº 21.325)
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Prazo inicial de 90 dias (+90d via prorrogação)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-entrada-turista">
                  Data de entrada (opcional)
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
                  Tempo atual no Chile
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
                  <option value="">Selecione...</option>
                  <option value="ate_74">Até 74 dias (regular)</option>
                  <option value="entre_75_90">75 a 90 dias (janela de prorrogação)</option>
                  <option value="entre_91_180">91 a 180 dias (exige prorrogação)</option>
                  <option value="mais_180">Mais de 180 dias (irregularidade)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-prorrog-tur">
                  Já prorrogou (+90 dias)?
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
                  <option value="">Selecione...</option>
                  <option value="nao">Não prorroguei</option>
                  <option value="sim">Sim, já prorroguei</option>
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
            Qual é o seu principal objetivo no Chile?
          </p>
          <button
            type="button"
            onClick={() => setShowMoreObjectives((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
          >
            {showMoreObjectives ? 'Ocultar opções específicas' : 'Outros objetivos específicos (9)'}
            {showMoreObjectives ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Objetivo principal no Chile">
          {PRIMARY_OBJECTIVES.map((item) => {
            const Icon = item.icon;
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
                  {item.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {item.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {showMoreObjectives && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            {SECONDARY_OBJECTIVES.map((item) => {
              const selected = answers.objetivo === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => updateAnswers({ objetivo: item.value })}
                  className={`px-3 py-2.5 rounded-lg border text-left transition-colors ${
                    selected
                      ? 'border-[#0B1628] dark:border-[#60A5FA] bg-[#F7F8FA] dark:bg-[#111C30]'
                      : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220] hover:border-[#CBD5E1] dark:hover:border-[#334155]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-[#0B1628] dark:text-white leading-snug">
                      {item.title}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{item.subtitle}</p>
                </button>
              );
            })}
          </div>
        )}

        {/* Perguntas condicionais do objetivo selecionado */}
        {(answers.objetivo === 'trabalho_formal' || answers.objetivo === 'servicos_90d') && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            <InlineYesNo
              label="Já possui contrato assinado ou oferta formal de empresa no Chile?"
              value={answers.possuiOfertaTrabalhoFormal}
              onChange={(val) => updateAnswers({ possuiOfertaTrabalhoFormal: val })}
            />
            {answers.possuiOfertaTrabalhoFormal && (
              <InlineYesNo
                label="O contrato já está assinado em Notaría Pública no Chile por empregador com RUT ativo?"
                hint="Exigência do Decreto Supremo Nº 177/2022 para a Subcategoria 02."
                value={answers.contratoNotariadoEmpresaChilena ?? null}
                onChange={(val) => updateAnswers({ contratoNotariadoEmpresaChilena: val })}
              />
            )}
          </div>
        )}

        {answers.objetivo === 'estudar' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label="Já possui matrícula ou carta de aceitação de instituição reconhecida pelo Estado chileno?"
              hint="Sem matrícula formal, avaliamos rotas alternativas como o Acordo Mercosul."
              value={answers.possuiMatriculaReconhecida}
              onChange={(val) => updateAnswers({ possuiMatriculaReconhecida: val })}
            />
          </div>
        )}

        {answers.objetivo === 'aposentado_renda' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3">
            <InlineYesNo
              label="Possui comprovação mensal de aposentadoria (INSS) ou renda passiva recorrente?"
              value={answers.possuiRendaPassiva}
              onChange={(val) => updateAnswers({ possuiRendaPassiva: val })}
            />
            <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-renda">
                Faixa aproximada da renda passiva mensal (USD)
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
                <option value="abaixo_1000">Abaixo de USD 1.000/mês</option>
                <option value="1000_2500">Entre USD 1.000 e USD 2.500/mês</option>
                <option value="acima_2500">Acima de USD 2.500/mês</option>
              </select>
            </div>
          </div>
        )}

        {answers.objetivo === 'empreender_investir' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            <InlineYesNo
              label="Possui capital com origem lícita comprovada (IR, extratos, contratos) para investir?"
              value={answers.possuiCapitalComprovadoOrigem}
              onChange={(val) => updateAnswers({ possuiCapitalComprovadoOrigem: val })}
            />
            {answers.possuiCapitalComprovadoOrigem && (
              <InlineYesNo
                label="O projeto de investimento ultrapassa USD 500.000 (critério InvestChile)?"
                hint="Para valores menores, brasileiros costumam ter rota mais ágil via Acordo Mercosul."
                value={answers.investimentoAcima500kUsd ?? null}
                onChange={(val) => updateAnswers({ investimentoAcima500kUsd: val })}
              />
            )}
          </div>
        )}

        {answers.objetivo === 'tratamento_medico' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label="Já possui laudo de instituição acreditada no Chile e comprovação de custeio?"
              value={answers.possuiCertificadoMedicoChile ?? null}
              onChange={(val) => updateAnswers({ possuiCertificadoMedicoChile: val })}
            />
          </div>
        )}

        {answers.objetivo === 'religioso' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label="Já possui carta de respaldo de entidade religiosa registrada no Chile?"
              value={answers.possuiRespaldoEntidadeReligiosa ?? null}
              onChange={(val) => updateAnswers({ possuiRespaldoEntidadeReligiosa: val })}
            />
          </div>
        )}

        {answers.objetivo === 'temporada' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label="Já possui contrato de trabalho sazonal assinado com empregador no Chile?"
              value={answers.possuiContratoSazonal ?? null}
              onChange={(val) => updateAnswers({ possuiContratoSazonal: val })}
            />
          </div>
        )}

        {answers.objetivo === 'humanitario' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <label className="block text-xs font-semibold text-[#0B1628] dark:text-white mb-1.5" htmlFor="diag-hum-tipo">
              Qual hipótese humanitária se aplica ao seu caso? (D.S. Nº 177/2022)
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
              <option value="">Selecione a hipótese...</option>
              <option value="gestante">Gestante em acompanhamento de saúde no Chile</option>
              <option value="violencia_domestica">Vítima de violência intrafamiliar ou de gênero</option>
              <option value="menor_desacompanhado">Criança ou adolescente em situação de proteção</option>
              <option value="refugio_asilo">Solicitação de refúgio ou proteção internacional</option>
              <option value="outro">Outra situação humanitária</option>
            </select>
          </div>
        )}

        {answers.objetivo === 'dependente_titular' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label="O titular principal já possui residência vigente ou protocolo em andamento no SERMIG?"
              value={answers.titularTemResidenciaChile}
              onChange={(val) => updateAnswers({ titularTemResidenciaChile: val })}
            />
          </div>
        )}

        {answers.objetivo === 'ex_titular_definitiva' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3">
            <InlineYesNo
              label="Possui registro ou certificado da antiga Residência Definitiva / RUT?"
              hint="Subcategoria 12 (D.S. Nº 177/2022) — pode encurtar retorno à Definitiva para 12 meses."
              value={answers.jaTeveResidenciaDefinitiva ?? null}
              onChange={(val) => updateAnswers({ jaTeveResidenciaDefinitiva: val })}
            />
            <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-motivo-perda">
                Motivo da perda da Residência Definitiva anterior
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
                <option value="">Selecione o motivo...</option>
                <option value="ausencia_mais_2_anos">Ausência superior a 2 anos fora do Chile (Art. 83)</option>
                <option value="renuncia">Renúncia voluntária</option>
                <option value="revogacao">Revogação administrativa pelo SERMIG</option>
                <option value="outro">Outro / não tenho certeza</option>
              </select>
            </div>
          </div>
        )}

        {answers.objetivo === 'negocios_multipla_entrada' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <InlineYesNo
              label="Possui carta-convite de empresa chilena ou vínculo corporativo?"
              hint="Subcategoria 14 — permite múltiplas entradas curtas, sem conduzir à Definitiva."
              value={answers.possuiCartaConviteNegocios ?? null}
              onChange={(val) => updateAnswers({ possuiCartaConviteNegocios: val })}
            />
          </div>
        )}

        {answers.objetivo === 'acordo_internacional' && (
          <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
            <label className="block text-xs font-semibold text-[#0B1628] dark:text-white mb-1.5" htmlFor="diag-acordo-tipo">
              Qual acordo internacional se aplica? (Subcategoria 08)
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
              <option value="">Selecione o acordo...</option>
              <option value="working_holiday">Working Holiday (jovens 18–30/35 anos)</option>
              <option value="alianca_pacifico">Aliança do Pacífico (Colômbia, México, Peru)</option>
              <option value="outro_bilateral">Outro acordo bilateral</option>
            </select>
          </div>
        )}
      </div>

      {/* 2.3 Nacionalidade & Passaporte (faixa compacta) */}
      <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3.5">
        <InlineYesNo
          label="Possui nacionalidade brasileira?"
          hint="Ativa elegibilidade ao Acordo Internacional Mercosul (Subcategoria 15)."
          value={answers.nacionalidadeBrasileira}
          onChange={(val) => updateAnswers({ nacionalidadeBrasileira: val })}
        />

        <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className={answers.passaporteStatus !== 'nao_possui' ? 'sm:col-span-8' : 'sm:col-span-12'}>
            <label className="block text-xs font-semibold text-[#0B1628] dark:text-white mb-1.5" htmlFor="diag-pass-status">
              Situação do passaporte
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { value: 'valido', label: 'Válido' },
                  { value: 'vencido', label: 'Vencido' },
                  { value: 'nao_possui', label: 'Não possuo' },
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
                Validade (meses)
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
              Recomendado mínimo de 12 meses de validade no protocolo SERMIG para evitar vencimento antes do Estampado.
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
              Dados complementares para refinar o plano (opcional)
              {filledOptionalCount > 0 && (
                <span className="ml-1.5 font-mono text-[11px] font-medium text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
                  · {filledOptionalCount} preenchido(s)
                </span>
              )}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Data de nascimento, segunda nacionalidade, profissão regulamentada e reserva financeira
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
                  Data de nascimento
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
                  Faixa etária
                </label>
                <select
                  id="diag-faixa-etaria"
                  value={answers.faixaEtaria || 'maior_18'}
                  onChange={(e) => updateAnswers({ faixaEtaria: e.target.value as DiagnosticAnswers['faixaEtaria'] })}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="maior_18">Maior de 18 anos</option>
                  <option value="menor_18_com_pais">Menor de 18 com pais</option>
                  <option value="menor_18_desacompanhado">Menor de 18 desacompanhado</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-estado-civil">
                  Estado civil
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
                  <option value="">Prefiro não informar</option>
                  <option value="Solteiro(a)">Solteiro(a)</option>
                  <option value="Casado(a)">Casado(a)</option>
                  <option value="União Estável / AUC">União Estável / AUC</option>
                  <option value="Divorciado(a)">Divorciado(a)</option>
                  <option value="Viúvo(a)">Viúvo(a)</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2.5">
              <InlineYesNo
                label="Possui segunda nacionalidade?"
                value={answers.possuiSegundaNacionalidade}
                onChange={(val) => updateAnswers({ possuiSegundaNacionalidade: val })}
              />

              {answers.possuiSegundaNacionalidade && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-seg-nac">
                    Qual segunda nacionalidade?
                  </label>
                  <input
                    id="diag-seg-nac"
                    value={answers.segundaNacionalidadeQual || ''}
                    onChange={(e) => updateAnswers({ segundaNacionalidadeQual: e.target.value })}
                    placeholder="Ex.: Argentina, Uruguaia, Italiana, Portuguesa"
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                  />
                  {mercosulViaSegundaNac && (
                    <p className="text-[11px] text-[#1E7E34] dark:text-emerald-400 font-medium flex items-center gap-1 mt-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      Elegível ao Acordo Internacional Mercosul (Subcategoria 15).
                    </p>
                  )}
                </div>
              )}

              {(answers.localizacao === 'No Brasil' || answers.localizacao === 'Em outro país') && (
                <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                  <InlineYesNo
                    label="Esteve no Chile recentemente como turista com alguma pendência de saída?"
                    value={answers.entradaRecenteChileTurista ?? false}
                    onChange={(val) => updateAnswers({ entradaRecenteChileTurista: val })}
                  />
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-modalidade-trabalho">
                  Modalidade de trabalho / renda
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
                  <option value="">Prefiro não informar</option>
                  <option value="remoto_exterior">Trabalho remoto (Brasil / exterior)</option>
                  <option value="emprego_chile">Emprego formal em empresa chilena</option>
                  <option value="autonomo_empresa">Autônomo / empresário / investidor</option>
                  <option value="nao_trabalha">Estudante / aposentado / sem renda laboral</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-escolaridade">
                  Escolaridade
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
                  <option value="">Prefiro não informar</option>
                  <option value="medio_tecnico">Ensino médio ou técnico</option>
                  <option value="superior">Graduação / ensino superior</option>
                  <option value="pos_mestrado_doutorado">Pós-graduação / mestrado / doutorado</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-prof-reg">
                  Profissão regulamentada?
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
                  <option value="">Não informado</option>
                  <option value="nao">Não / área livre</option>
                  <option value="sim">Sim (Saúde, Direito, Eng., Arq.)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-reserva">
                  Reserva inicial estimada (USD)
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
                  <option value="">Prefiro não informar</option>
                  <option value="ate_3000">Até USD 3.000</option>
                  <option value="3000_10000">De USD 3.000 a USD 10.000</option>
                  <option value="acima_10000">Acima de USD 10.000</option>
                </select>
              </div>
            </div>

            {answers.profissaoRegulamentada === true && (
              <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 rounded-lg px-3 py-2 leading-relaxed">
                <strong>Revalidação no Chile (D.F.L. Nº 3/2006 · Univ. de Chile / MINEDUC):</strong> profissões regulamentadas (como Medicina via EUNACOM, Direito, Odontologia, Psicologia e Engenharia) exigem apostilamento de diploma, histórico e ementas ainda no Brasil.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
