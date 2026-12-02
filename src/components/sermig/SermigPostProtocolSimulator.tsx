import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FileCheck2,
  FileText,
  Mail,
  Plane,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { EmpresaConfig, VisaCategory } from '../../types/domain';
import { formatCurrency, formatDateBR } from '../../utils/formatters';
import {
  addBusinessDaysIso,
  addDaysIso,
  buildSermigFeeBreakdown,
  SERMIG_MAX_FILE_BYTES,
  SERMIG_SUBSANACION_CASES,
  type SermigPostProtocolStageId,
  type SermigSimulatedReceipt,
  type SermigTramiteType,
} from '../../utils/sermigSimulator';
import { QrCodeSvg } from '../ui/DesignSystem';

interface SermigPostProtocolSimulatorProps {
  receipt: SermigSimulatedReceipt | null;
  selectedVisa: VisaCategory;
  tramiteType: SermigTramiteType;
  applicantName: string;
  applicantEmail: string;
  documentNumber: string;
  dependentsCount: number;
  empresa?: Partial<EmpresaConfig>;
  onGoToPortal: () => void;
}

const POST_STAGES: { id: SermigPostProtocolStageId; num: string; labelEs: string; labelPt: string }[] = [
  { id: 'en_analisis', num: '1', labelEs: 'En Análisis', labelPt: 'Consulta de Estado' },
  { id: 'subsanacion', num: '2', labelEs: 'Subsanación (5d)', labelPt: 'Treino de Exigência' },
  { id: 'orden_de_giro', num: '3', labelEs: 'Orden de Giro', labelPt: 'Pagamento da Taxa' },
  { id: 'estampado_rut', num: '4', labelEs: 'Estampado & RUT', labelPt: 'Visto Digital + PDI' },
];

export const SermigPostProtocolSimulator: React.FC<SermigPostProtocolSimulatorProps> = ({
  receipt,
  selectedVisa,
  tramiteType,
  applicantName,
  applicantEmail,
  documentNumber,
  dependentsCount,
  empresa,
  onGoToPortal,
}) => {
  const [stage, setStage] = useState<SermigPostProtocolStageId>('en_analisis');
  const [subCaseId, setSubCaseId] = useState<string>(SERMIG_SUBSANACION_CASES[0].id);
  const [subFileName, setSubFileName] = useState<string>('');
  const [subFileError, setSubFileError] = useState<string>('');
  const [subResponseText, setSubResponseText] = useState<string>(SERMIG_SUBSANACION_CASES[0].modeloRespostaEs);
  const [subSubmitted, setSubSubmitted] = useState<boolean>(false);
  const [copiedNote, setCopiedNote] = useState<boolean>(false);

  const [paymentMethod, setPaymentMethod] = useState<'tarjeta_intl' | 'banco_chile' | 'servipag'>('tarjeta_intl');
  const [giroPaid, setGiroPaid] = useState<boolean>(false);

  const [arrivalChecklist, setArrivalChecklist] = useState<Record<string, boolean>>({
    baixar_estampado: true,
    verificar_dados_qr: false,
    guardar_comprovante_pdi: false,
    agendar_registro_civil: false,
    ativar_clave_unica: false,
  });

  const now = useMemo(() => new Date(), []);
  const folio = receipt?.folioSolicitud || `SOL-${now.getUTCFullYear()}-48291035`;
  const codigoVerif = receipt?.codigoVerificacion || 'SERMIG-SIM-749201';
  const titular = receipt?.titularCompleto || applicantName || 'João Pedro Silva Oliveira';
  const correo = receipt?.correoNotificacion || applicantEmail || 'solicitante@exemplo.com';
  const docResumo = receipt?.documentoResumo || `Pasaporte · ${documentNumber || 'GL847291'} (Brasil)`;
  const effectiveDependents = receipt ? receipt.totalDependientes : dependentsCount;
  const effectiveTramite = receipt?.tramiteType || tramiteType;

  const fees = useMemo(
    () => buildSermigFeeBreakdown(selectedVisa, effectiveDependents, empresa),
    [selectedVisa, effectiveDependents, empresa],
  );

  const activeSubCase = useMemo(
    () => SERMIG_SUBSANACION_CASES.find((c) => c.id === subCaseId) || SERMIG_SUBSANACION_CASES[0],
    [subCaseId],
  );

  const subDeadlineIso = useMemo(() => addBusinessDaysIso(now, activeSubCase.prazoDiasUteis), [now, activeSubCase]);
  const estampadoEntryLimitIso = useMemo(() => addDaysIso(now, 90), [now]);
  const rutLimitIso = useMemo(() => addDaysIso(now, 30), [now]);

  const handleSelectSubCase = (id: string) => {
    const found = SERMIG_SUBSANACION_CASES.find((c) => c.id === id) || SERMIG_SUBSANACION_CASES[0];
    setSubCaseId(found.id);
    setSubResponseText(found.modeloRespostaEs);
    setSubFileName('');
    setSubFileError('');
    setSubSubmitted(false);
  };

  const handleSubFileChange = (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setSubFileError('A resposta de subsanación exige arquivo em formato PDF (.pdf).');
      return;
    }
    if (file.size > SERMIG_MAX_FILE_BYTES) {
      setSubFileError('O PDF excede o limite oficial de 5 MB do SERMIG. Comprima antes de enviar.');
      return;
    }
    setSubFileError('');
    setSubFileName(file.name);
  };

  const handleCopyResponse = async () => {
    try {
      await navigator.clipboard.writeText(subResponseText);
      setCopiedNote(true);
      setTimeout(() => setCopiedNote(false), 1800);
    } catch {
      setCopiedNote(false);
    }
  };

  const handleResetPostFlow = () => {
    setStage('en_analisis');
    setSubSubmitted(false);
    setSubFileName('');
    setSubFileError('');
    setGiroPaid(false);
  };

  const checklistItems = [
    {
      id: 'baixar_estampado',
      title: 'Baixar o PDF do Estampado Electrónico no portal SERMIG',
      detail: 'Salve uma cópia offline no celular e leve uma via impressa para apresentar na imigração (PDI).',
    },
    {
      id: 'verificar_dados_qr',
      title: 'Conferir nome, nº do passaporte e datas de vigência no QR Code',
      detail: 'Se houver erro de digitação, solicite rectificación no portal antes de embarcar.',
    },
    {
      id: 'guardar_comprovante_pdi',
      title:
        effectiveTramite === 'rt_exterior'
          ? `Ingressar no Chile até ${formatDateBR(estampadoEntryLimitIso)} e guardar a Tarjeta PDI`
          : 'Confirmar vigência ativa do Estampado dentro do Chile',
      detail:
        effectiveTramite === 'rt_exterior'
          ? 'Quem aplicou fora do Chile tem 90 dias corridos após baixar o Estampado para entrar no país.'
          : 'Com a resolução aprovada no Chile, a nova vigência passa a contar da emissão do Estampado.',
    },
    {
      id: 'agendar_registro_civil',
      title: 'Solicitar a Cédula de Identidade (RUT) no Registro Civil em até 30 dias',
      detail: `Agende hora em registrocivil.cl levando Estampado impresso, passaporte e comprovante PDI (taxa aprox. CLP ${fees.cedulaRutUnitClp.toLocaleString('pt-BR')}).`,
    },
    {
      id: 'ativar_clave_unica',
      title: 'Ativar sua ClaveÚnica (Gov.cl) ao retirar a Cédula RUT',
      detail: 'Com a ClaveÚnica ativa você conseguirá solicitar Prórroga, Residência Definitiva, Fonasa e SII online.',
    },
  ];

  const completedChecklistCount = checklistItems.filter((i) => arrivalChecklist[i.id]).length;

  return (
    <div className="space-y-5" data-testid="sermig-post-protocol-simulator">
      {/* Banner superior com folio ativo + Stepper pós-protocolo */}
      <div className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#0D1524] overflow-hidden">
        <div className="bg-[#0039A6] dark:bg-[#0A2558] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] text-blue-100/90">
              Simulador Pós-Protocolo · Consulta de Estado, Subsanación, Orden de Giro e Estampado
            </p>
            <h3 className="font-display text-base sm:text-lg font-bold leading-snug">
              Acompanhamento de Solicitud · <span className="font-mono tabular-nums">{folio}</span>
            </h3>
            <p className="text-xs text-blue-100/90 truncate">
              {titular} · {selectedVisa.nomePortugues} · {fees.totalPessoas} pessoa(s)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!receipt && (
              <button
                type="button"
                onClick={onGoToPortal}
                className="px-3 py-1.5 rounded-lg bg-white/15 dark:bg-[#0D1422]/15 hover:bg-white/25 dark:hover:bg-[#162238] text-xs font-semibold text-white whitespace-nowrap transition-colors"
              >
                Simular Entrada (Etapas 0–6)
              </button>
            )}
            <button
              type="button"
              onClick={handleResetPostFlow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/30 text-xs font-semibold text-white hover:bg-white/10 dark:hover:bg-[#162238] whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reiniciar ciclo
            </button>
          </div>
        </div>

        {/* Stepper clicável dos 4 estados pós-protocolo */}
        <nav
          aria-label="Fases pós-protocolo SERMIG"
          className="bg-[#F8FAFC] dark:bg-[#0B1320] border-b border-[#E2E8F0] dark:border-[#1E293B] px-4 py-3 overflow-x-auto"
        >
          <ol className="grid grid-cols-2 lg:grid-cols-4 gap-2 min-w-[540px]">
            {POST_STAGES.map((st) => {
              const active = stage === st.id;
              const isDone =
                (st.id === 'subsanacion' && subSubmitted) ||
                (st.id === 'orden_de_giro' && giroPaid);
              return (
                <li key={st.id}>
                  <button
                    type="button"
                    onClick={() => setStage(st.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors ${
                      active
                        ? 'bg-[#0039A6] text-white'
                        : isDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-white dark:bg-[#131F33] text-[#334155] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#0039A6]/50'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-white dark:bg-[#0D1422] text-[#0039A6]'
                          : isDone
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#F1F5F9] dark:bg-[#090F1A] text-[#475569] dark:text-slate-300'
                      }`}
                    >
                      {isDone && !active ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : st.num}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold truncate">{st.labelEs}</span>
                      <span className={`block text-[11px] truncate ${active ? 'text-blue-100' : 'opacity-75'}`}>
                        {st.labelPt}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="p-5 sm:p-6">
          {/* ==========================================================
              FASE 1: CONSULTA DE ESTADO / CONTROL DE ADMISIBILIDAD
             ========================================================== */}
          {stage === 'en_analisis' && (
            <div className="space-y-5" data-testid="post-stage-analisis">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#0039A6] dark:text-blue-400">
                      Consulta de Estado · servicios.serviciomigraciones.cl
                    </p>
                    <h4 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                      Estado actual: En Análisis (Control de Admisibilidad)
                    </h4>
                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                      Após o envio do formulário, seu processo entra na fila eletrônica do SERMIG. Nesta fase o analista
                      verifica apostilas, legibilidade dos PDFs e a janela de 60 dias da Certidão da Polícia Federal.
                    </p>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-[#1E293B] text-xs">
                    <div>
                      <dt className="text-[#64748B] dark:text-slate-400">Número de Solicitud</dt>
                      <dd className="font-mono font-bold text-[#0039A6] dark:text-blue-400 mt-0.5 tabular-nums">
                        {folio}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B] dark:text-slate-400">Correo de Notificación (Art. 146)</dt>
                      <dd className="font-semibold text-[#0F172A] dark:text-white mt-0.5 truncate">{correo}</dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B] dark:text-slate-400">Documento Vinculado</dt>
                      <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5">{docResumo}</dd>
                    </div>
                    <div>
                      <dt className="text-[#64748B] dark:text-slate-400">Pagamento nesta etapa</dt>
                      <dd className="font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                        USD 0,00 (aguarda aprovação)
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setStage('subsanacion')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      Simular Notificación de Subsanación (5 dias úteis)
                    </button>
                    <button
                      type="button"
                      onClick={() => setStage('orden_de_giro')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0039A6] hover:bg-[#002F87] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Aprovação Direta → Orden de Giro
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1320] p-4 space-y-3 text-xs">
                  <p className="font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                    <Search className="w-4 h-4 text-[#0039A6] dark:text-blue-400" aria-hidden="true" />
                    Boas práticas durante a espera no SERMIG
                  </p>
                  <ul className="space-y-2 text-[#475569] dark:text-slate-300 list-disc pl-4 leading-relaxed">
                    <li>
                      Consulte sua caixa de entrada e pasta de <strong>Spam/Lixo Eletrônico</strong> pelo menos 2 vezes por semana buscando por <span className="font-mono">@serviciomigraciones.cl</span>.
                    </li>
                    <li>
                      <strong>Não compre passagens definitivas nem peça demissão</strong> antes da Resolución Exenta e do download do Estampado Electrónico.
                    </li>
                    <li>
                      Se o passaporte usado no protocolo vencer durante a análise, prepare a atualização formal de documento no portal.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              FASE 2: SIMULADOR DE SUBSANACIÓN (PRAZO LEGAL 5 DIAS ÚTEIS)
             ========================================================== */}
          {stage === 'subsanacion' && (
            <div className="space-y-5" data-testid="post-stage-subsanacion">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    Treino de Exigência Oficial · Art. 31 Ley Nº 19.880
                  </p>
                  <h4 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                    Como responder uma Notificación de Subsanación sem perder o prazo
                  </h4>
                </div>
                <div className="text-xs font-mono tabular-nums text-rose-700 dark:text-rose-300 font-bold">
                  Prazo limite simulado: {formatDateBR(subDeadlineIso)} ({activeSubCase.prazoDiasUteis} dias úteis)
                </div>
              </div>

              {/* Seletor de cenários reais de subsanación */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {SERMIG_SUBSANACION_CASES.map((sc) => {
                  const active = sc.id === activeSubCase.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => handleSelectSubCase(sc.id)}
                      className={`p-3 rounded-xl border text-left transition-colors space-y-1 ${
                        active
                          ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-600'
                          : 'border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1320] hover:border-amber-400'
                      }`}
                    >
                      <p className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">{sc.codigoResolucion}</p>
                      <p className="text-xs font-bold text-[#0F172A] dark:text-white leading-snug">{sc.tituloPt}</p>
                    </button>
                  );
                })}
              </div>

              {/* E-mail simulado do SERMIG + área prática de resposta */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/80 dark:border-amber-800/50">
                    <span className="font-bold text-amber-950 dark:text-amber-200">
                      Notificación SERMIG · {activeSubCase.codigoResolucion}
                    </span>
                    <span className="font-mono text-[11px] text-amber-800 dark:text-amber-300">Para: {correo}</span>
                  </div>
                  <p className="font-semibold text-[#0F172A] dark:text-white">{activeSubCase.tituloEs}</p>
                  <p className="text-[#334155] dark:text-slate-300 italic leading-relaxed">
                    "{activeSubCase.motivoOficialEs}"
                  </p>
                  <div className="pt-2 border-t border-amber-200/80 dark:border-amber-800/50 space-y-1.5">
                    <p className="font-bold text-[#0F172A] dark:text-white">Tradução prática e passo a passo:</p>
                    <p className="text-[#475569] dark:text-slate-300 leading-relaxed">{activeSubCase.explicacaoPt}</p>
                    <ol className="list-decimal pl-4 space-y-1 text-[#334155] dark:text-slate-300 pt-1">
                      {activeSubCase.comoCorrigirPt.map((stepTxt) => (
                        <li key={stepTxt}>{stepTxt}</li>
                      ))}
                    </ol>
                  </div>
                </div>

                <div className="lg:col-span-6 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1320] p-4 space-y-3.5 text-xs">
                  <p className="font-bold text-[#0F172A] dark:text-white">
                    Envio da Resposta de Subsanación (Treino Prático)
                  </p>
                  <p className="text-[#475569] dark:text-slate-300">
                    <strong>Documento exigido:</strong> {activeSubCase.documentoExigidoEs}
                  </p>

                  {subFileError && (
                    <div role="alert" className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200">
                      {subFileError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0039A6] hover:bg-[#002F87] text-white font-semibold cursor-pointer whitespace-nowrap transition-colors">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      Anexar PDF corrigido
                      <input
                        type="file"
                        accept=".pdf"
                        className="sr-only"
                        onChange={(e) => {
                          handleSubFileChange(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSubFileError('');
                        setSubFileName(`${activeSubCase.id}_corrigido_apostilado.pdf`);
                      }}
                      className="px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#131F33] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] whitespace-nowrap transition-colors"
                    >
                      Usar PDF corrigido de treino
                    </button>
                  </div>

                  {subFileName && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
                      <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="font-mono truncate">{subFileName}</span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="subsanacion-note" className="font-semibold text-[#0F172A] dark:text-slate-200">
                        Carta explicativa em espanhol (pronta para copiar no portal real):
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleCopyResponse()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0039A6] dark:text-blue-400 hover:underline whitespace-nowrap"
                      >
                        {copiedNote ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedNote ? 'Copiado!' : 'Copiar texto'}
                      </button>
                    </div>
                    <textarea
                      id="subsanacion-note"
                      rows={5}
                      value={subResponseText}
                      onChange={(e) => setSubResponseText(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#090F1A] text-xs text-[#0F172A] dark:text-slate-100 leading-relaxed focus:outline-none focus:border-[#0039A6]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {subSubmitted ? (
                      <div className="flex flex-wrap items-center gap-3 w-full justify-between">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Subsanación registrada no treino!
                        </span>
                        <button
                          type="button"
                          onClick={() => setStage('orden_de_giro')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0039A6] hover:bg-[#002F87] text-white font-semibold whitespace-nowrap transition-colors"
                        >
                          Avançar para Aprovação (Orden de Giro)
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!subFileName}
                        onClick={() => setSubSubmitted(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0039A6] hover:bg-[#002F87] text-white font-semibold disabled:opacity-40 whitespace-nowrap transition-colors"
                      >
                        Enviar Subsanación (Simulação)
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              FASE 3: ORDEN DE GIRO (PAGAMENTO SOMENTE APÓS APROVAÇÃO)
             ========================================================== */}
          {stage === 'orden_de_giro' && (
            <div className="space-y-5" data-testid="post-stage-orden-giro">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Resolución Exenta Aprobada · Pago de Derechos Migratorios
                  </p>
                  <h4 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                    Orden de Giro Simulada — Taxa Oficial SERMIG
                  </h4>
                </div>
                <span className="font-mono text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                  Câmbio ref.: 1 USD = R$ {fees.usdToBrl.toFixed(2)} · CLP {fees.usdToClp.toLocaleString('pt-BR')}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1320] p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                    <span className="font-bold text-[#0F172A] dark:text-white">Detalhamento da Guia Oficial</span>
                    <span className="font-mono text-[#0039A6] dark:text-blue-400 font-semibold">{folio}</span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[#475569] dark:text-slate-300">
                        Titular ({selectedVisa.nomePortugues})
                      </span>
                      <span className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">
                        {formatCurrency(fees.taxaSermigUnitUsd, 'USD')}
                      </span>
                    </div>
                    {effectiveDependents > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569] dark:text-slate-300">
                          {effectiveDependents} Dependente(s) vinculado(s)
                        </span>
                        <span className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">
                          {formatCurrency(fees.taxaSermigUnitUsd * effectiveDependents, 'USD')}
                        </span>
                      </div>
                    )}
                    <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
                      <span className="font-bold text-[#0F172A] dark:text-white">Total Orden de Giro</span>
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-base font-bold text-[#0039A6] dark:text-blue-400">
                          {formatCurrency(fees.taxaSermigTotalUsd, 'USD')}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                          ≈ {formatCurrency(fees.taxaSermigTotalBrl, 'BRL')} · CLP {fees.taxaSermigTotalClp.toLocaleString('pt-BR')}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#475569] dark:text-slate-400 pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B] leading-relaxed">
                    {fees.observacaoPagamento}
                  </p>
                </div>

                <div className="lg:col-span-5 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#0D1524] p-4 space-y-3 text-xs">
                  <p className="font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-[#0039A6] dark:text-blue-400" aria-hidden="true" />
                    Meio de pagamento no portal real
                  </p>
                  <div className="space-y-2">
                    {[
                      { id: 'tarjeta_intl' as const, label: 'Cartão Internacional (Webpay / Tesorería)', sub: 'Ideal para quem paga estando no Brasil (Wise, Nomad, Cartão BR)' },
                      { id: 'banco_chile' as const, label: 'CuentaRUT / Banco chileno (Webpay)', sub: 'Para residentes que já possuem conta bancária no Chile' },
                      { id: 'servipag' as const, label: 'Servipag / BancoEstado presencial', sub: 'Pagamento físico no Chile com código de barras da guia' },
                    ].map((opt) => (
                      <label
                        key={opt.id}
                        className={`block p-2.5 rounded-lg border cursor-pointer transition-colors ${
                          paymentMethod === opt.id
                            ? 'border-[#0039A6] bg-[#EFF6FF] dark:bg-blue-950/30 dark:border-blue-400'
                            : 'border-[#E2E8F0] dark:border-[#1E293B]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="radio"
                            name="sermig-pay-method"
                            checked={paymentMethod === opt.id}
                            onChange={() => setPaymentMethod(opt.id)}
                            className="mt-0.5 accent-[#0039A6]"
                          />
                          <div>
                            <p className="font-semibold text-[#0F172A] dark:text-white">{opt.label}</p>
                            <p className="text-[11px] text-[#64748B] dark:text-slate-400">{opt.sub}</p>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>

                  {giroPaid ? (
                    <div className="space-y-2 pt-1">
                      <p className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Pagamento simulado compensado!
                      </p>
                      <button
                        type="button"
                        onClick={() => setStage('estampado_rut')}
                        className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        Baixar Estampado Electrónico (Simulação)
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setGiroPaid(true);
                        setStage('estampado_rut');
                      }}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#0039A6] hover:bg-[#002F87] text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      Simular Pago de Orden de Giro ({formatCurrency(fees.taxaSermigTotalUsd, 'USD')})
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              FASE 4: ESTAMPADO ELECTRÓNICO + CHECKLIST PDI & RUT
             ========================================================== */}
          {stage === 'estampado_rut' && (
            <div className="space-y-5" data-testid="post-stage-estampado">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Prévia do Estampado Electrónico */}
                <div className="lg:col-span-6 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#0B1320] overflow-hidden">
                  <div className="flex h-1 w-full" aria-hidden="true">
                    <div className="w-1/2 bg-[#0039A6]" />
                    <div className="w-1/2 bg-[#D52B1E]" />
                  </div>
                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-[11px] font-semibold text-[#0039A6] dark:text-blue-400">
                          REPÚBLICA DE CHILE · SERVICIO NACIONAL DE MIGRACIONES
                        </p>
                        <h4 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                          Estampado Electrónico (Modelo Simulado)
                        </h4>
                        <p className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">
                          Folio {folio} · Verificador {codigoVerif}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-lg bg-white dark:bg-[#0D1422] border border-[#E2E8F0] dark:border-[#1E2E47] shrink-0">
                        <QrCodeSvg value={`ESTAMPADO|${folio}|${codigoVerif}`} size={58} />
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-3 text-xs pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                      <div className="col-span-2">
                        <dt className="text-[#64748B] dark:text-slate-400">Nombre Completo</dt>
                        <dd className="font-bold text-[#0F172A] dark:text-white uppercase mt-0.5">{titular}</dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B] dark:text-slate-400">Subcategoría</dt>
                        <dd className="font-semibold text-[#0F172A] dark:text-white mt-0.5">
                          [{selectedVisa.codigo}] {selectedVisa.nomePortugues}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B] dark:text-slate-400">Documento</dt>
                        <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5">{docResumo}</dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B] dark:text-slate-400">
                          {effectiveTramite === 'rt_exterior' ? 'Prazo máximo de entrada (90d)' : 'Prazo Cédula RUT (30d)'}
                        </dt>
                        <dd className="font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                          {effectiveTramite === 'rt_exterior'
                            ? formatDateBR(estampadoEntryLimitIso)
                            : formatDateBR(rutLimitIso)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B] dark:text-slate-400">Vigência da Residência</dt>
                        <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                          {selectedVisa.codigo === 'DEF' ? 'Indefinida' : `${selectedVisa.vigenciaMeses || 24} meses`}
                        </dd>
                      </div>
                    </dl>

                    <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#131F33]/60 border border-[#E2E8F0] dark:border-[#1E293B] text-[11px] text-[#475569] dark:text-slate-300 flex items-start gap-2">
                      <Plane className="w-4 h-4 text-[#0039A6] dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Este modelo demonstra exatamente os campos que você deve conferir no PDF oficial do Estampado
                        Electrónico antes de viajar ao Chile e agendar o Registro Civil.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Checklist interativo pós-chegada (PDI + Registro Civil RUT + ClaveÚnica) */}
                <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1320] p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4 text-[#0039A6] dark:text-blue-400" aria-hidden="true" />
                      Checklist Obrigatório Pós-Aprovação (PDI &amp; RUT)
                    </h5>
                    <span className="font-mono text-xs font-bold tabular-nums text-[#0039A6] dark:text-blue-400">
                      {completedChecklistCount}/{checklistItems.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {checklistItems.map((item) => {
                      const checked = Boolean(arrivalChecklist[item.id]);
                      return (
                        <label
                          key={item.id}
                          className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors text-xs ${
                            checked
                              ? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0D1524]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setArrivalChecklist((prev) => ({ ...prev, [item.id]: e.target.checked }))
                            }
                            className="mt-0.5 rounded accent-emerald-600"
                          />
                          <div className="space-y-0.5">
                            <p className="font-semibold text-[#0F172A] dark:text-white">{item.title}</p>
                            <p className="text-[#475569] dark:text-slate-300 leading-relaxed">{item.detail}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
