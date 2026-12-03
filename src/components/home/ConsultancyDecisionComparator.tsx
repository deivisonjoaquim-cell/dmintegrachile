import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Clock, MessageCircle, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  recommendConsultancyModality,
  type ConsultancyDecisionInput,
} from '../../utils/attractionUpgradesEngine';
import { buildWhatsAppUrl } from '../../utils/formatters';

interface ConsultancyDecisionComparatorProps {
  whatsapp: string;
  onNavigateAction: (path: string) => void;
}

export const ConsultancyDecisionComparator: React.FC<ConsultancyDecisionComparatorProps> = ({
  whatsapp,
  onNavigateAction,
}) => {
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const [input, setInput] = useState<ConsultancyDecisionInput>({
    hasFamilyOrDependents: true,
    tightDeadlineUnder90Days: false,
    prefersDelegationOverDiy: true,
    hasComplexIncomeOrPriorRefusal: false,
  });

  const toggleField = (key: keyof ConsultancyDecisionInput) => {
    setInput((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const decision = useMemo(() => recommendConsultancyModality(input), [input]);

  const options: {
    key: keyof ConsultancyDecisionInput;
    labelPt: string;
    labelEs: string;
    hintPt: string;
    hintEs: string;
  }[] = [
    {
      key: 'hasFamilyOrDependents',
      labelPt: 'Mudança com cônjuge, filhos ou dependentes',
      labelEs: 'Traslado con cónyuge, hijos o dependientes',
      hintPt: 'Exige sincronização de certidões e vínculo familiar no SERMIG',
      hintEs: 'Exige sincronización de actas y vínculo familiar en SERMIG',
    },
    {
      key: 'tightDeadlineUnder90Days',
      labelPt: 'Meta de embarque em menos de 90 dias',
      labelEs: 'Meta de viaje en menos de 90 días',
      hintPt: 'Janela curta para apostilas, traduções e antecedentes (60 dias)',
      hintEs: 'Ventana ajustada para apostillas, traducciones y antecedentes (60 días)',
    },
    {
      key: 'prefersDelegationOverDiy',
      labelPt: 'Prefiro delegar o protocolo e evitar retrabalho',
      labelEs: 'Prefiero delegar el protocolo y evitar retrabajo',
      hintPt: 'A equipe revisa, protocola e acompanha cada despacho até o RUT',
      hintEs: 'El equipo revisa, protocola y acompaña cada etapa hasta el RUT',
    },
    {
      key: 'hasComplexIncomeOrPriorRefusal',
      labelPt: 'Renda remota/PJ, empresa SpA ou histórico anterior no SERMIG',
      labelEs: 'Ingreso remoto/empresa SpA o historial previo en SERMIG',
      hintPt: 'Requer enquadramento técnico fino e comprovação financeira auditada',
      hintEs: 'Requiere encuadre técnico fino y respaldo financiero auditado',
    },
  ];

  const waMessage = isEs
    ? `¡Hola! Usé el comparador de asesoría en el sitio y mi resultado fue "${decision.headlineEs}". Me gustaría conversar sobre cómo iniciar mi proceso.`
    : `Olá! Usei o comparador de modalidades no site e o resultado para o meu caso foi "${decision.headlinePt}". Gostaria de conversar sobre como iniciar meu processo.`;

  return (
    <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-5 border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {isEs ? 'Asistente rápido de decisión (15 segundos)' : 'Definidor rápido de formato (15 segundos)'}
          </p>
          <h4 className="font-display text-xl sm:text-2xl font-bold text-[#0B1628] dark:text-white text-balance">
            {isEs
              ? '¿Dudas entre hacerlo solo, Consultoría Orientativa o Completa?'
              : 'Em dúvida entre fazer sozinho, Consultoria Orientativa ou Completa?'}
          </h4>
        </div>
        <p className="text-xs text-[#4B5563] dark:text-slate-400">
          {isEs
            ? 'Marca lo que aplica a tu caso para ver la recomendación técnica.'
            : 'Marque o que se aplica ao seu perfil para ver a recomendação técnica.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Opções interativas */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {options.map((opt) => {
            const active = input[opt.key];
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => toggleField(opt.key)}
                className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 min-h-[100px] ${
                  active
                    ? 'bg-[#F0F5FF] dark:bg-[#13223A] border-[#0F3D91] dark:border-[#60A5FA]'
                    : 'bg-[#F7F8FA] dark:bg-[#111C30] border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#CBD5E1] dark:hover:border-[#334155]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-xs sm:text-sm font-bold text-[#0B1628] dark:text-white leading-snug">
                    {isEs ? opt.labelEs : opt.labelPt}
                  </span>
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      active
                        ? 'bg-[#0F3D91] dark:bg-[#60A5FA] border-[#0F3D91] dark:border-[#60A5FA] text-white dark:text-[#070E1C]'
                        : 'border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0D1422]'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </span>
                </div>
                <p className="text-[11px] text-[#4B5563] dark:text-slate-400 leading-relaxed">
                  {isEs ? opt.hintEs : opt.hintPt}
                </p>
              </button>
            );
          })}
        </div>

        {/* Cartão de veredito */}
        <div className="lg:col-span-5 rounded-xl bg-[#070E1C] text-white border border-[#C9A86A]/45 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#E5C77B]">
              {isEs ? decision.confidenceLabelEs : decision.confidenceLabelPt}
            </p>
            <h5 className="font-display text-lg font-bold text-white leading-snug">
              {isEs ? decision.headlineEs : decision.headlinePt}
            </h5>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isEs ? decision.rationaleEs : decision.rationalePt}
            </p>

            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                ~{decision.estimatedHoursSaved}h {isEs ? 'ahorradas en trámites' : 'economizadas em burocracia'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                {isEs ? decision.diySubsanacionRiskEs : decision.diySubsanacionRiskPt}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {decision.recommendedTier === 'diagnostico_gratuito' ? (
              <button
                type="button"
                onClick={() => onNavigateAction('/diagnostico')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-xs font-bold transition-colors min-h-[42px] whitespace-nowrap"
              >
                {isEs ? 'Iniciar Diagnóstico Gratuito' : 'Fazer Diagnóstico Gratuito'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <>
                <a
                  href={buildWhatsAppUrl(whatsapp, waMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-xs font-bold transition-colors min-h-[42px] whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {isEs ? 'Solicitar esta modalidad' : 'Falar sobre este formato'}
                </a>
                <button
                  type="button"
                  onClick={() => onNavigateAction('/diagnostico')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-white/20 text-white hover:bg-white/10 text-xs font-semibold transition-colors min-h-[42px] whitespace-nowrap"
                >
                  {isEs ? 'Diagnóstico' : 'Diagnóstico'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
