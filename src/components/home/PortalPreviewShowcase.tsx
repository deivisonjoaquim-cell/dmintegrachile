import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  FileCheck2,
  Lock,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

interface PortalPreviewShowcaseProps {
  sectionPad: string;
  embedded?: boolean;
  onNavigateAction: (path: string) => void;
}

type PreviewTabId = 'documentos' | 'timeline' | 'chegada';

export const PortalPreviewShowcase: React.FC<PortalPreviewShowcaseProps> = ({
  sectionPad,
  embedded = false,
  onNavigateAction,
}) => {
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';
  const [activeTab, setActiveTab] = useState<PreviewTabId>('documentos');

  const tabs: { id: PreviewTabId; num: string; labelPt: string; labelEs: string }[] = [
    {
      id: 'documentos',
      num: '01',
      labelPt: 'Cofre Documental & Guia de Cartório',
      labelEs: 'Bóveda Documental y Guía de Notaría',
    },
    {
      id: 'timeline',
      num: '02',
      labelPt: 'Linha do Tempo SERMIG (15 Etapas)',
      labelEs: 'Línea de Tiempo SERMIG (15 Etapas)',
    },
    {
      id: 'chegada',
      num: '03',
      labelPt: 'Primeiros 90 Dias & Definitiva',
      labelEs: 'Primeros 90 Días y Definitiva',
    },
  ];

  const innerContent = (
    <div className={embedded ? 'space-y-6' : 'max-w-7xl mx-auto px-5 sm:px-8 space-y-10'}>
      {!embedded && (
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
              {isEs
                ? 'Transparencia total antes de contratar · Portal del Cliente'
                : 'Veja por dentro antes de contratar · Portal do Cliente'}
            </p>
            <h2
              id="portal-preview-heading"
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance"
            >
              {isEs
                ? 'Acompaña cada documento, plazo SERMIG y paso en Chile desde un solo lugar'
                : 'Acompanhe cada documento, despacho SERMIG e prazo no Chile em tempo real'}
            </h2>
          </div>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 max-w-md leading-relaxed">
            {isEs
              ? 'Nada de correos perdidos ni incertidumbre. Cada cliente contratado recibe acceso exclusivo a su panel con auditoría previa y alertas de vigencia.'
              : 'Sem e-mails perdidos nem ansiedade. Todo cliente contratado recebe acesso ao painel exclusivo com conferência documental, alertas de 60 dias e roteiro pós-chegada.'}
          </p>
        </div>
      )}

        {/* Barra de seleção das 3 visões reais do Portal */}
        <div
          role="tablist"
          aria-label={isEs ? 'Vistas previas del Portal del Cliente' : 'Prévias do Portal do Cliente'}
          className="grid grid-cols-1 md:grid-cols-3 gap-2.5"
        >
          {tabs.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3.5 rounded-xl border text-left transition-colors flex items-center gap-3 min-h-[52px] ${
                  active
                    ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628] border-[#0B1628] dark:border-[#E5C77B]'
                    : 'bg-[#F7F8FA] dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200 border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
                }`}
              >
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    active ? 'text-[#E5C77B] dark:text-[#0B1628]' : 'text-[#0F3D91] dark:text-[#60A5FA]'
                  }`}
                >
                  {tab.num}.
                </span>
                <span className="text-xs sm:text-sm font-semibold truncate">
                  {isEs ? tab.labelEs : tab.labelPt}
                </span>
              </button>
            );
          })}
        </div>

        {/* Moldura interativa executiva da prévia */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#070B12] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#0B1628] text-white flex flex-wrap items-center justify-between gap-3 border-b border-white/10 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <Lock className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
              <span>{isEs ? 'Portal del Cliente · Ejemplo ilustrativo' : 'Portal do Cliente · Exemplo demonstrativo'}</span>
            </div>
            <span className="font-mono text-[11px] text-slate-300 tabular-nums">
              {isEs ? 'Residencia Temporal Mercosur · Familia (3 personas)' : 'Residência Temporária Mercosul · Família (3 pessoas)'}
            </span>
          </div>

          <div className="p-5 sm:p-8">
            {activeTab === 'documentos' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                  {[
                    {
                      order: '01',
                      name: isEs ? 'Pasaporte Brasileño Vigente (Titular)' : 'Passaporte Brasileiro Válido (Titular)',
                      meta: isEs ? 'Aprobado · Validez > 12 meses · PDF 1.4 MB' : 'Aprovado · Validade > 12 meses · PDF 1,4 MB',
                      ok: true,
                    },
                    {
                      order: '02',
                      name: isEs ? 'Certificado de Matrimonio Apostillado (La Haya)' : 'Certidão de Casamento com Apostila de Haia',
                      meta: isEs ? 'En revisión técnica · Apostila CNJ verificada' : 'Em conferência técnica · Apostila CNJ verificada',
                      ok: true,
                    },
                    {
                      order: '03',
                      name: isEs ? 'Antecedentes Policía Federal (Regla crítica 60 días)' : 'Antecedentes Polícia Federal (Regra crítica 60 dias)',
                      meta: isEs ? 'Emitir solo tras confirmación del consultor · Apostila obligatoria' : 'Emitir apenas após sinal verde do consultor · Apostila obrigatória',
                      ok: false,
                    },
                  ].map((doc) => (
                    <div key={doc.order} className="p-4 flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="font-mono text-xs font-bold text-[#0F3D91] dark:text-[#E5C77B] pt-0.5 tabular-nums">
                          {doc.order}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0B1628] dark:text-white">{doc.name}</p>
                          <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">{doc.meta}</p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                          doc.ok
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {doc.ok ? (isEs ? 'Validado' : 'Validado') : isEs ? 'Aguardar señal' : 'Aguardar janela'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-4 space-y-4">
                  <div className="p-5 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#0B1628] dark:text-white">
                      <Printer className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
                      <span>{isEs ? 'Guía Imprimible de Notaría' : 'Guia Imprimível de Cartório'}</span>
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
                      {isEs
                        ? 'Con 1 clic generas la hoja exacta de documentos pendientes con Apostilla de La Haya, traducción jurada y orden de emisión.'
                        : 'Em 1 clique você imprime a lista exata de pendências com Apostila de Haia, tradução juramentada e ordem certa para não gastar duas vezes.'}
                    </p>
                  </div>
                  <div className="p-5 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#0B1628] dark:text-white">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                      <span>{isEs ? 'Pre-validación SERMIG 5 MB' : 'Pré-validação SERMIG 5 MB'}</span>
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
                      {isEs
                        ? 'El portal verifica formato, tamaño máximo y vigencia antes de subir al SERMIG.'
                        : 'O portal alerta sobre formato, limite de 5 MB e certidões próximas de vencer antes do envio.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'timeline' && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                  {
                    step: 'Etapa 01–04',
                    title: isEs ? 'Triaje & Auditoría' : 'Triagem & Auditoria',
                    desc: isEs ? 'Checklist familiar, revisión de antecedentes y validaciones.' : 'Checklist familiar, revisão de antecedentes e pré-validação.',
                    status: isEs ? 'Concluido · 100%' : 'Concluído · 100%',
                    done: true,
                  },
                  {
                    step: 'Etapa 05–08',
                    title: isEs ? 'Protocolo SERMIG' : 'Protocolo SERMIG',
                    desc: isEs ? 'Envío del expediente digital y monitoreo de subsanaciones.' : 'Envio do dossiê digital e monitoramento de eventuais despachos.',
                    status: isEs ? 'En curso · Comprobante emitido' : 'Em andamento · Comprovante emitido',
                    done: true,
                  },
                  {
                    step: 'Etapa 09–12',
                    title: isEs ? 'Estampado Electrónico' : 'Estampado Eletrônico',
                    desc: isEs ? 'Pago de tasa oficial y descarga del Estampado Electrónico.' : 'Pagamento de taxa oficial e emissão do Estampado Eletrônico.',
                    status: isEs ? 'Próximo hito' : 'Próximo marco',
                    done: false,
                  },
                  {
                    step: 'Etapa 13–15',
                    title: isEs ? 'PDI & Cédula RUT' : 'PDI & Cédula RUT',
                    desc: isEs ? 'Registro de visa en PDI y agenda en Registro Civil para RUT.' : 'Registro na PDI e agendamento no Registro Civil para emitir o RUT.',
                    status: isEs ? 'En Chile (30 días)' : 'Na chegada (30 dias)',
                    done: false,
                  },
                ].map((stage) => (
                  <div
                    key={stage.step}
                    className="p-5 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
                        {stage.step}
                      </p>
                      <h3 className="text-sm font-bold text-[#0B1628] dark:text-white">{stage.title}</h3>
                      <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">{stage.desc}</p>
                    </div>
                    <p
                      className={`text-[11px] font-semibold flex items-center gap-1.5 ${
                        stage.done
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-[#6B7280] dark:text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{stage.status}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'chegada' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0B1628] dark:text-white">
                    <FileCheck2 className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>{isEs ? 'Checklist de los Primeros 90 Días en Chile' : 'Roteiro dos Primeiros 90 Dias no Chile'}</span>
                  </div>
                  <ul className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] text-xs">
                    {[
                      isEs
                        ? 'Días 1–30: Registro de Visa en PDI y solicitud de Cédula de Identidad (RUT)'
                        : 'Dias 1–30: Registro do Visto na PDI e solicitação da Cédula de Identidade (RUT)',
                      isEs
                        ? 'Días 15–45: Activación de ClaveÚnica, cuenta bancaria chilena y afiliación Fonasa/Isapre'
                        : 'Dias 15–45: Ativação da ClaveÚnica, conta bancária chilena e filiação Fonasa/Isapre',
                      isEs
                        ? 'Días 30–90: Clave Tributaria SII, contrato de arriendo definitivo y convalidación escolar'
                        : 'Dias 30–90: Clave Tributária SII, contrato de aluguel definitivo e adaptação escolar',
                    ].map((row) => (
                      <li key={row} className="py-2.5 text-[#4B5563] dark:text-slate-300 flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{row}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-5 p-5 rounded-xl bg-[#070E1C] text-white border border-[#C9A86A]/45 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#E5C77B]">
                      <CalendarCheck2 className="w-4 h-4" aria-hidden="true" />
                      <span>{isEs ? 'Calculadora de Residencia Definitiva' : 'Calculadora de Residência Definitiva'}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {isEs
                        ? 'Integrada en tu portal para monitorear tu ventana oficial SERMIG (90 a 10 días antes del vencimiento) y controlar tus días fuera de Chile.'
                        : 'Integrada ao seu portal para acompanhar a janela oficial do SERMIG (90 a 10 dias antes do vencimento) e o limite seguro de viagens fora do Chile.'}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/10 text-xs font-mono text-slate-300 tabular-nums">
                    {isEs ? 'Ley 21.325 · DS 296 · Plazo 12m o 24m' : 'Ley 21.325 · DS 296 · Prazo 12m ou 24m'}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="px-5 sm:px-8 py-4 bg-white dark:bg-[#0D1422] border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#4B5563] dark:text-slate-300">
              {isEs
                ? '¿Ya eres cliente? Accede a tu proceso ahora o realiza el diagnóstico gratuito para conocer tu ruta.'
                : 'Já é cliente? Acesse seu processo agora ou comece pelo diagnóstico gratuito para descobrir sua rota.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateAction('/diagnostico')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B1628] dark:bg-white text-white dark:text-[#0B1628] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap min-h-[40px]"
              >
                {isEs ? 'Iniciar Diagnóstico Gratuito' : 'Fazer Diagnóstico Gratuito'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateAction('/acompanhar')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#162238] transition-colors whitespace-nowrap min-h-[40px]"
              >
                {isEs ? 'Entrar al Portal del Cliente' : 'Acessar Portal do Cliente'}
              </button>
            </div>
          </div>
        </div>
      </div>
  );

  if (embedded) return innerContent;

  return (
    <section
      aria-labelledby="portal-preview-heading"
      className={`${sectionPad} bg-white dark:bg-[#0D1422] border-t border-[#E5E7EB] dark:border-[#1E293B] text-[#0B1628] dark:text-white`}
    >
      {innerContent}
    </section>
  );
};
