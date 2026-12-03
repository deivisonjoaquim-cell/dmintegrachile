import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Handshake,
  HelpCircle,
  Keyboard,
  Mail,
  MessageCircle,
  Presentation,
  Printer,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import type { EmpresaConfig, Lead, UserRole } from '../../types/domain';
import {
  ADMIN_DAILY_ROUTINES,
  ADMIN_MANUAL_CHAPTERS,
  ADMIN_MANUAL_FAQS,
  ADMIN_MANUAL_SHORTCUTS,
  buildClientPresentationDeck,
  buildPartnerPresentationDeck,
  filterManualChapters,
  filterManualFaqs,
  getRoleManualSummary,
  type ClientPresentationInput,
  type ExecutivePresentationDeck,
  type PartnerPresentationInput,
} from '../../utils/adminDocsLibrary';
import {
  downloadAdminManualPdf,
  downloadExecutivePresentationPdf,
} from '../../utils/adminDocsPdf';
import { buildWhatsAppUrl } from '../../utils/formatters';

interface PainelApostilaApresentacoesProps {
  role: UserRole;
  empresa: EmpresaConfig;
  leads?: Lead[];
  onNavigateSection?: (section: 'hoje' | 'leads' | 'parceiros' | 'simulador' | 'ferramentas') => void;
}

type ActiveStudioTab = 'apostila' | 'apresentacao_clientes' | 'apresentacao_parceiros';

const CLIENT_OBJECTIVES: ClientPresentationInput['objective'][] = [
  'Residência Mercosul (Brasileiros)',
  'Trabalho com Contrato no Chile',
  'Aposentado / Renda Passiva (Rentista)',
  'Estudos / Pós-Graduação no Chile',
  'Reunificação Familiar',
  'Mudança Empresarial / Investidor',
];

const PARTNER_SEGMENTS: PartnerPresentationInput['segment'][] = [
  'Imobiliária & Aluguel no Chile',
  'Contabilidade & Abertura de Empresa',
  'Tradução Juramentada & Apostilamento',
  'Câmbio & Remessas Internacionais',
  'Advocacia & Direito Chileno',
  'Escolas, Idiomas & Educação',
  'Mudança Internacional & Pet Relocation',
];

const PARTNER_COOPERATION_MODELS: PartnerPresentationInput['cooperationModel'][] = [
  'Indicação Curada Recíproca',
  'Parceiro Verificado no Site & Portal',
  'Benefício Exclusivo para Clientes D&M',
];

export const PainelApostilaApresentacoes: React.FC<PainelApostilaApresentacoesProps> = ({
  role,
  empresa,
  leads = [],
  onNavigateSection,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveStudioTab>('apostila');

  // Manual State (checklist progress persisted in localStorage)
  const MANUAL_PROGRESS_KEY = 'dm_painel_manual_checklist_v1';
  const [manualQuery, setManualQuery] = useState('');
  const [activeChapterId, setActiveChapterId] = useState<string>(ADMIN_MANUAL_CHAPTERS[0].id);
  const [openFaqId, setOpenFaqId] = useState<string | null>(ADMIN_MANUAL_FAQS[0].id);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem(MANUAL_PROGRESS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(MANUAL_PROGRESS_KEY, JSON.stringify(checkedItems));
    } catch {
      // ignore storage errors
    }
  }, [checkedItems]);

  // Client Presentation State
  const [clientForm, setClientForm] = useState<ClientPresentationInput>({
    prospectName: '',
    objective: 'Residência Mercosul (Brasileiros)',
    targetCity: 'Santiago',
    modalityFocus: 'ambas',
    customNote: '',
  });
  const [clientWhatsAppPhone, setClientWhatsAppPhone] = useState('');
  const [clientSlideIdx, setClientSlideIdx] = useState(0);

  // Partner B2B Presentation State
  const [partnerForm, setPartnerForm] = useState<PartnerPresentationInput>({
    partnerName: '',
    segment: 'Imobiliária & Aluguel no Chile',
    region: 'Santiago & Região Metropolitana',
    cooperationModel: 'Indicação Curada Recíproca',
    customNote: '',
  });
  const [partnerWhatsAppPhone, setPartnerWhatsAppPhone] = useState('');
  const [partnerSlideIdx, setPartnerSlideIdx] = useState(0);

  // Copy / Download Feedback State
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [outreachPreviewTab, setOutreachPreviewTab] = useState<'whatsapp' | 'email'>('whatsapp');

  const showFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => {
      setFeedbackMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const filteredChapters = useMemo(() => filterManualChapters(manualQuery), [manualQuery]);
  const filteredFaqs = useMemo(() => filterManualFaqs(manualQuery), [manualQuery]);
  const totalChecklistCount = useMemo(
    () => ADMIN_MANUAL_CHAPTERS.reduce((acc, ch) => acc + ch.checklist.length, 0),
    [],
  );
  const completedChecklistCount = useMemo(
    () => Object.values(checkedItems).filter(Boolean).length,
    [checkedItems],
  );
  const checklistPct =
    totalChecklistCount > 0 ? Math.round((completedChecklistCount / totalChecklistCount) * 100) : 0;

  const activeChapter = useMemo(
    () =>
      filteredChapters.find((c) => c.id === activeChapterId) ||
      filteredChapters[0] ||
      ADMIN_MANUAL_CHAPTERS[0],
    [filteredChapters, activeChapterId],
  );
  const activeChapterIndex = filteredChapters.findIndex((c) => c.id === activeChapter.id);

  const clientDeck = useMemo(
    () => buildClientPresentationDeck(empresa, clientForm),
    [empresa, clientForm],
  );
  const partnerDeck = useMemo(
    () => buildPartnerPresentationDeck(empresa, partnerForm),
    [empresa, partnerForm],
  );

  const recentLeads = useMemo(() => leads.slice(0, 8), [leads]);

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showFeedback(`${label} copiado para a área de transferência.`);
    } catch {
      showFeedback(`Não foi possível copiar automaticamente. Selecione o texto abaixo.`);
    }
  };

  const handleDownloadManual = () => {
    const file = downloadAdminManualPdf({
      empresa,
      chapters: ADMIN_MANUAL_CHAPTERS,
      routines: ADMIN_DAILY_ROUTINES,
      faqs: ADMIN_MANUAL_FAQS,
      shortcuts: ADMIN_MANUAL_SHORTCUTS,
    });
    showFeedback(`Manual de Uso baixado: ${file}`);
  };

  const handleDownloadDeck = (deck: ExecutivePresentationDeck, orientation: 'landscape' | 'portrait') => {
    const file = downloadExecutivePresentationPdf({ empresa, deck, orientation });
    showFeedback(`Documento gerado: ${file}`);
  };

  const toggleCheckItem = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderDeckStudio = (
    deck: ExecutivePresentationDeck,
    slideIdx: number,
    setSlideIdx: React.Dispatch<React.SetStateAction<number>>,
    phoneValue: string,
    setPhoneValue: React.Dispatch<React.SetStateAction<string>>,
    formContent: React.ReactNode,
  ) => {
    const safeIdx = Math.min(slideIdx, deck.slides.length - 1);
    const slide = deck.slides[safeIdx];
    const isDarkSlide = slide.theme === 'cover' || slide.theme === 'closing';
    const waTarget = phoneValue.trim() || empresa.whatsapp || '';
    const waHref = buildWhatsAppUrl(waTarget, deck.whatsappMessage);

    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Personalization Form & Export Controls */}
        <div className="xl:col-span-4 space-y-5">
          <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 space-y-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-[#0F3D91] dark:text-[#E5C77B]">
                Personalização do Documento
              </p>
              <h2 className="font-display text-base font-bold text-[#0B1F33] dark:text-white">
                {deck.deckType === 'cliente'
                  ? 'Dados do Cliente em Potencial'
                  : 'Dados do Parceiro em Potencial (B2B)'}
              </h2>
              <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                Preencha os campos para atualizar automaticamente os 7 slides, o PDF e o texto de envio.
              </p>
            </div>

            {formContent}

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                WhatsApp do destinatário (opcional para envio direto)
              </label>
              <input
                type="text"
                value={phoneValue}
                onChange={(e) => setPhoneValue(e.target.value)}
                placeholder="Ex.: +55 11 99999-0000 ou +56 9 8888 0000"
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              />
            </div>

            {/* Export & Send Action Group */}
            <div className="pt-3 border-t border-[#E5DFD2] dark:border-[#1E2E47] space-y-2.5">
              <button
                type="button"
                data-testid={`download-${deck.deckType}-slides-pdf`}
                onClick={() => handleDownloadDeck(deck, 'landscape')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                Baixar Apresentação Slides 16:9 (PDF)
              </button>
              <button
                type="button"
                data-testid={`download-${deck.deckType}-a4-pdf`}
                onClick={() => handleDownloadDeck(deck, 'portrait')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#132038] text-[#0B1F33] dark:text-slate-100 hover:bg-[#F1ECE2] dark:hover:bg-[#1B2C4A] transition-colors whitespace-nowrap"
              >
                <FileText className="w-4 h-4 shrink-0 text-[#0F3D91] dark:text-[#E5C77B]" />
                Baixar Documento Proposta A4 (PDF)
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyText(deck.whatsappMessage, 'Mensagem WhatsApp')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#D8D0C0] dark:border-[#243754] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#132038] transition-colors whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  Copiar WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      `Assunto: ${deck.emailSubject}\n\n${deck.emailBody}`,
                      'E-mail de envio',
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#D8D0C0] dark:border-[#243754] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#132038] transition-colors whitespace-nowrap"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  Copiar E-mail
                </button>
              </div>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#0B1F33] dark:bg-[#173056] hover:bg-[#143152] dark:hover:bg-[#1E3D6E] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#E5C77B] shrink-0" />
                Abrir Convite Pronto no WhatsApp
              </a>
            </div>
          </div>
        </div>

        {/* Right: Live 16:9 Slide Deck Preview + Ready Outreach Copy */}
        <div className="xl:col-span-8 space-y-5">
          {/* Slide Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-[#4A5A6D] dark:text-slate-300">
              <Presentation className="w-4 h-4 text-[#0F3D91] dark:text-[#E5C77B]" />
              <span className="font-semibold text-[#0B1F33] dark:text-white">
                Pré-visualização ao vivo
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Slide {String(slide.slideNumber).padStart(2, '0')} / {String(deck.slides.length).padStart(2, '0')}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline font-mono text-[11px] text-[#8C6D14] dark:text-[#E5C77B]">
                {deck.referenceCode}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Slide anterior"
                disabled={safeIdx === 0}
                onClick={() => setSlideIdx((prev) => Math.max(0, prev - 1))}
                className="p-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#243754] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#132038] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1">
                {deck.slides.map((s, idx) => (
                  <button
                    key={s.slideNumber}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className={`w-7 h-7 rounded-md font-mono text-[11px] font-bold tabular-nums transition-colors ${
                      idx === safeIdx
                        ? 'bg-[#0B1F33] dark:bg-[#E5C77B] text-[#E5C77B] dark:text-[#070E1C]'
                        : 'text-[#4A5A6D] dark:text-slate-400 hover:bg-[#F4F1EA] dark:hover:bg-[#132038]'
                    }`}
                  >
                    {String(s.slideNumber).padStart(2, '0')}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="Próximo slide"
                disabled={safeIdx === deck.slides.length - 1}
                onClick={() => setSlideIdx((prev) => Math.min(deck.slides.length - 1, prev + 1))}
                className="p-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#243754] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#132038] disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Executive Slide Stage */}
          <div
            data-testid={`deck-slide-preview-${deck.deckType}`}
            className={`rounded-2xl border overflow-hidden transition-colors min-h-[430px] flex flex-col justify-between ${
              isDarkSlide
                ? 'bg-[#070E1C] border-[#C9A86A]/45 text-white'
                : 'bg-white dark:bg-[#0D1422] border-[#E5DFD2] dark:border-[#1E2E47] text-[#0B1F33] dark:text-slate-100'
            }`}
          >
            {/* Top gold accent ribbon */}
            <div className="h-1 w-full bg-gradient-to-r from-[#C9A86A] via-[#E5C77B] to-[#0F3D91]" />

            <div className="p-6 sm:p-8 space-y-6 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`text-[11px] font-bold tracking-[0.08em] uppercase ${
                    isDarkSlide ? 'text-[#E5C77B]' : 'text-[#0F3D91] dark:text-[#E5C77B]'
                  }`}
                >
                  {slide.kicker}
                </p>
                <span
                  className={`font-mono text-[10px] font-semibold uppercase ${
                    isDarkSlide ? 'text-slate-400' : 'text-[#6B7280] dark:text-slate-400'
                  }`}
                >
                  {empresa.nome_empresa || 'D&M Integra Chile'}
                </span>
              </div>

              <div className="space-y-2">
                <h3
                  className={`font-display font-bold tracking-tight leading-snug text-balance ${
                    isDarkSlide ? 'text-2xl sm:text-3xl text-white' : 'text-xl sm:text-2xl text-[#0B1F33] dark:text-white'
                  }`}
                >
                  {slide.title}
                </h3>
                {slide.subtitle && (
                  <p
                    className={`text-sm leading-relaxed max-w-3xl ${
                      isDarkSlide ? 'text-slate-300' : 'text-[#4A5A6D] dark:text-slate-300'
                    }`}
                  >
                    {slide.subtitle}
                  </p>
                )}
              </div>

              {/* KPI Grid */}
              {slide.kpis && slide.kpis.length > 0 && (
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 ${
                    slide.kpis.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
                  } gap-3`}
                >
                  {slide.kpis.map((kpi) => (
                    <div
                      key={kpi.label}
                      className={`rounded-xl p-3.5 border ${
                        isDarkSlide
                          ? 'bg-white/[0.04] border-white/12'
                          : 'bg-[#FAF9F6] dark:bg-[#111E33] border-[#E5DFD2] dark:border-[#1E2E47]'
                      }`}
                    >
                      <p
                        className={`text-[10px] font-bold uppercase tracking-[0.06em] ${
                          isDarkSlide ? 'text-[#E5C77B]' : 'text-[#6B7280] dark:text-slate-400'
                        }`}
                      >
                        {kpi.label}
                      </p>
                      <p
                        className={`font-display text-sm font-bold mt-1 truncate ${
                          isDarkSlide ? 'text-white' : 'text-[#0B1F33] dark:text-white'
                        }`}
                      >
                        {kpi.value}
                      </p>
                      {kpi.sublabel && (
                        <p
                          className={`text-[11px] mt-0.5 truncate ${
                            isDarkSlide ? 'text-slate-300' : 'text-[#0F3D91] dark:text-[#93C5FD]'
                          }`}
                        >
                          {kpi.sublabel}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Comparison Columns */}
              {slide.columns && slide.columns.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {slide.columns.map((col) => (
                    <div
                      key={col.title}
                      className={`rounded-xl p-5 border space-y-3 ${
                        col.highlight
                          ? 'bg-[#070E1C] border-[#C9A86A]/60 text-white'
                          : 'bg-[#FAF9F6] dark:bg-[#111E33] border-[#E5DFD2] dark:border-[#1E2E47] text-[#0B1F33] dark:text-slate-100'
                      }`}
                    >
                      <div className="space-y-1">
                        {col.kicker && (
                          <p
                            className={`text-[10px] font-bold tracking-[0.08em] uppercase ${
                              col.highlight ? 'text-[#E5C77B]' : 'text-[#0F3D91] dark:text-[#93C5FD]'
                            }`}
                          >
                            {col.kicker}
                          </p>
                        )}
                        <h4 className="font-display text-base font-bold">{col.title}</h4>
                      </div>
                      <ul className="space-y-2 text-xs leading-relaxed">
                        {col.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2">
                            <Check
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                col.highlight ? 'text-[#E5C77B]' : 'text-[#0F3D91] dark:text-[#60A5FA]'
                              }`}
                            />
                            <span className={col.highlight ? 'text-slate-200' : 'text-[#374151] dark:text-slate-300'}>
                              {b}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {/* Bullet Points */}
              {slide.bullets && slide.bullets.length > 0 && (
                <ul className="space-y-2.5">
                  {slide.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[#C9A86A] shrink-0 mt-2"
                      />
                      <span className={isDarkSlide ? 'text-slate-200' : 'text-[#374151] dark:text-slate-200'}>
                        {bullet}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Callout */}
              {slide.callout && (
                <div
                  className={`rounded-xl p-4 border ${
                    isDarkSlide
                      ? 'bg-white/[0.04] border-[#C9A86A]/45'
                      : 'bg-[#FAF9F6] dark:bg-[#111E33] border-[#C9A86A]/50'
                  }`}
                >
                  <p
                    className={`text-xs font-bold ${
                      isDarkSlide ? 'text-[#E5C77B]' : 'text-[#0B1F33] dark:text-[#E5C77B]'
                    }`}
                  >
                    {slide.callout.title}
                  </p>
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      isDarkSlide ? 'text-slate-300' : 'text-[#4A5A6D] dark:text-slate-300'
                    }`}
                  >
                    {slide.callout.body}
                  </p>
                </div>
              )}
            </div>

            {/* Slide Footer */}
            <div
              className={`px-6 sm:px-8 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums ${
                isDarkSlide
                  ? 'border-white/10 text-slate-400'
                  : 'border-[#E5DFD2] dark:border-[#1E2E47] text-[#6B7280] dark:text-slate-400'
              }`}
            >
              <span>
                {deck.recipientLabel}: {deck.recipientName}
              </span>
              <span>
                {deck.preparedDateLabel} · {String(slide.slideNumber).padStart(2, '0')} /{' '}
                {String(deck.slides.length).padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* Ready-to-Send Outreach Copy Box */}
          <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="font-display text-sm font-bold text-[#0B1F33] dark:text-white">
                  Texto Pronto para Acompanhar o Envio do PDF
                </h3>
                <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                  Personalizado automaticamente com os dados acima para enviar por WhatsApp ou E-mail.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F1EA] dark:bg-[#132038]">
                <button
                  type="button"
                  onClick={() => setOutreachPreviewTab('whatsapp')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    outreachPreviewTab === 'whatsapp'
                      ? 'bg-white dark:bg-[#0B1628] text-[#0B1F33] dark:text-[#E5C77B]'
                      : 'text-[#4A5A6D] dark:text-slate-400'
                  }`}
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setOutreachPreviewTab('email')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    outreachPreviewTab === 'email'
                      ? 'bg-white dark:bg-[#0B1628] text-[#0B1F33] dark:text-[#E5C77B]'
                      : 'text-[#4A5A6D] dark:text-slate-400'
                  }`}
                >
                  E-mail Formal
                </button>
              </div>
            </div>

            {outreachPreviewTab === 'email' && (
              <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#93C5FD]">
                Assunto: {deck.emailSubject}
              </p>
            )}
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#374151] dark:text-slate-300 bg-[#FAF9F6] dark:bg-[#09111E] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-lg p-4 max-h-56 overflow-y-auto">
              {outreachPreviewTab === 'whatsapp' ? deck.whatsappMessage : deck.emailBody}
            </pre>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6" data-testid="painel-apostila-apresentacoes">
      {/* Executive Workspace Header */}
      <div className="rounded-2xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#0F3D91] dark:text-[#E5C77B]">
              Manual Oficial &amp; Central Comercial · Painel Administrativo
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F33] dark:text-white text-balance">
              Manual de Uso do Painel &amp; Apresentações Comerciais
            </h1>
            <p className="text-sm text-[#4A5A6D] dark:text-slate-300 leading-relaxed">
              Guia passo a passo de todas as telas, permissões, rotinas diárias e FAQ operacional da equipe — integrado ao gerador de apresentações em PDF para clientes e parceiros B2B.
            </p>
            <p className="text-xs text-[#6B7280] dark:text-slate-400 pt-0.5">
              {getRoleManualSummary(role)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#132038] text-[#0B1F33] dark:text-slate-100 hover:bg-[#F1ECE2] dark:hover:bg-[#1B2C4A] transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0 text-[#0F3D91] dark:text-[#E5C77B]" />
              Imprimir Guia
            </button>
            <button
              type="button"
              data-testid="download-manual-pdf-header"
              onClick={handleDownloadManual}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              Baixar Manual Completo (PDF)
            </button>
          </div>
        </div>

        {/* Clean 3-Document Mode Selector */}
        <div
          role="tablist"
          aria-label="Documentos da central editorial"
          className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#E5DFD2] dark:border-[#1E2E47] no-print"
        >
          {(
            [
              {
                id: 'apostila' as const,
                num: '01.',
                title: 'Manual de Uso do Painel',
                desc: '6 capítulos passo a passo + FAQ + atalhos + PDF A4',
                icon: BookOpen,
              },
              {
                id: 'apresentacao_clientes' as const,
                num: '02.',
                title: 'Apresentação para Clientes',
                desc: 'Deck de 7 slides personalizável + PDF 16:9 / A4 + WhatsApp',
                icon: Users,
              },
              {
                id: 'apresentacao_parceiros' as const,
                num: '03.',
                title: 'Apresentação para Parceiros B2B',
                desc: 'Proposta de aliança curada + PDF 16:9 / A4 + convite pronto',
                icon: Handshake,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`studio-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`text-left rounded-xl p-4 border transition-all flex items-start gap-3.5 ${
                  active
                    ? 'bg-[#070E1C] dark:bg-[#13223A] text-white border-[#C9A86A]'
                    : 'bg-[#FAF9F6] dark:bg-[#09111E] text-[#0B1F33] dark:text-slate-200 border-[#E5DFD2] dark:border-[#1E2E47] hover:border-[#C9A86A]/60'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#E5C77B] text-[#070E1C]'
                      : 'bg-white dark:bg-[#132038] text-[#0F3D91] dark:text-[#E5C77B] border border-[#E5DFD2] dark:border-[#1E2E47]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className={`font-mono text-[10px] font-bold ${active ? 'text-[#E5C77B]' : 'text-[#8C6D14] dark:text-[#E5C77B]'}`}>
                    {tab.num}
                  </p>
                  <p className="font-display text-sm font-bold leading-snug">{tab.title}</p>
                  <p className={`text-[11px] mt-0.5 leading-snug ${active ? 'text-slate-300' : 'text-[#4A5A6D] dark:text-slate-400'}`}>
                    {tab.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Action Feedback Banner */}
      {feedbackMsg && (
        <div
          role="status"
          className="rounded-xl border border-[#C9A86A]/60 bg-[#FAF6EC] dark:bg-[#162338] px-4 py-3 text-xs font-semibold text-[#0B1F33] dark:text-[#E5C77B] flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <Check className="w-4 h-4 text-[#0F3D91] dark:text-[#E5C77B] shrink-0" />
            {feedbackMsg}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-[11px] underline opacity-80 hover:opacity-100"
          >
            Fechar
          </button>
        </div>
      )}

      {/* TAB 1: APOSTILA DE USO DO SISTEMA */}
      {activeTab === 'apostila' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Chapter Search & Index */}
            <div className="xl:col-span-4 rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#E5C77B]">
                    Sumário do Manual
                  </p>
                  {completedChecklistCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setCheckedItems({})}
                      title="Reiniciar progresso do treinamento"
                      className="inline-flex items-center gap-1 text-[11px] text-[#6B7280] dark:text-slate-400 hover:text-[#0B1F33] dark:hover:text-white"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Zerar
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-slate-400 tabular-nums">
                  <span>{ADMIN_MANUAL_CHAPTERS.length} capítulos · 22 min</span>
                  <span className="font-mono font-semibold text-[#0F3D91] dark:text-[#E5C77B]">
                    {completedChecklistCount}/{totalChecklistCount} ({checklistPct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EFECE4] dark:bg-[#132038] overflow-hidden">
                  <div
                    className="h-full bg-[#0F3D91] dark:bg-[#E5C77B] transition-all duration-300"
                    style={{ width: `${checklistPct}%` }}
                  />
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  placeholder="Buscar: SERMIG, portal, parceiros, LGPD..."
                  className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] pl-9 pr-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
                />
              </div>

              {filteredChapters.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-slate-400 py-4 text-center">
                  Nenhum tópico encontrado para &ldquo;{manualQuery}&rdquo;.
                </p>
              ) : (
                <nav className="space-y-1.5" aria-label="Capítulos da apostila">
                  {filteredChapters.map((ch) => {
                    const isActive = ch.id === activeChapter.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setActiveChapterId(ch.id)}
                        className={`w-full text-left rounded-lg p-3 border transition-colors ${
                          isActive
                            ? 'bg-[#070E1C] dark:bg-[#13223A] text-white border-[#C9A86A]'
                            : 'bg-[#FAF9F6] dark:bg-[#09111E] text-[#0B1F33] dark:text-slate-200 border-transparent hover:border-[#D8D0C0] dark:hover:border-[#243754]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                          <span className={isActive ? 'text-[#E5C77B] font-bold' : 'text-[#8C6D14] dark:text-[#E5C77B] font-bold'}>
                            CAP. {ch.number}
                          </span>
                          <span className={isActive ? 'text-slate-300' : 'text-[#6B7280] dark:text-slate-400'}>
                            {ch.readTimeMin} min
                          </span>
                        </div>
                        <p className="text-xs font-bold mt-1 leading-snug">{ch.title}</p>
                        <p className={`text-[11px] mt-0.5 ${isActive ? 'text-slate-300' : 'text-[#6B7280] dark:text-slate-400'}`}>
                          {ch.audience}
                        </p>
                      </button>
                    );
                  })}
                </nav>
              )}

              {onNavigateSection && (
                <div className="pt-3 border-t border-[#E5DFD2] dark:border-[#1E2E47] space-y-2">
                  <p className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                    Atalhos citados na apostila
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'hoje', label: 'Hoje' },
                        { id: 'leads', label: 'Etapa 1: Leads' },
                        { id: 'simulador', label: 'Simulador SERMIG' },
                        { id: 'parceiros', label: 'Parceiros B2B' },
                      ] as const
                    ).map((shortcut) => (
                      <button
                        key={shortcut.id}
                        type="button"
                        onClick={() => onNavigateSection(shortcut.id)}
                        className="px-2.5 py-1.5 rounded-md border border-[#D8D0C0] dark:border-[#243754] text-[11px] font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#132038] transition-colors whitespace-nowrap"
                      >
                        {shortcut.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Active Chapter Full Content */}
            <article className="xl:col-span-8 rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-8 space-y-6">
              <div className="space-y-2 pb-5 border-b border-[#E5DFD2] dark:border-[#1E2E47]">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#8C6D14] dark:text-[#E5C77B] tabular-nums">
                  <span className="font-bold">Capítulo {activeChapter.number}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeChapter.audience}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeChapter.readTimeMin} min de leitura</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F33] dark:text-white leading-snug">
                  {activeChapter.title}
                </h2>
                <p className="text-sm text-[#4A5A6D] dark:text-slate-300 leading-relaxed">
                  {activeChapter.summary}
                </p>
                <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#93C5FD] pt-1">
                  Onde acessar no painel: {activeChapter.whereInPanel}
                </p>
              </div>

              {/* Numbered Operational Steps */}
              <div className="space-y-5">
                {activeChapter.steps.map((step, idx) => (
                  <div
                    key={step.title}
                    className="space-y-2 pb-5 border-b border-[#EFECE4] dark:border-[#18253A] last:border-b-0 last:pb-0"
                  >
                    <h3 className="font-display text-base font-bold text-[#0B1F33] dark:text-white flex items-baseline gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
                        {activeChapter.number}.{idx + 1}
                      </span>
                      <span>{step.title}</span>
                    </h3>
                    <p className="text-sm text-[#374151] dark:text-slate-300 leading-relaxed">
                      {step.detail}
                    </p>
                    {step.tip && (
                      <div className="rounded-lg border border-[#C9A86A]/50 bg-[#FAF6EC] dark:bg-[#132036] px-4 py-3 text-xs text-[#0B1F33] dark:text-slate-200 leading-relaxed">
                        <span className="font-bold text-[#8C6D14] dark:text-[#E5C77B]">Dica prática: </span>
                        {step.tip}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Interactive Module Checklist */}
              <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#09111E] p-5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#0B1F33] dark:text-[#E5C77B]">
                  Checklist Prático do Capítulo {activeChapter.number}
                </p>
                <div className="space-y-2">
                  {activeChapter.checklist.map((item, idx) => {
                    const key = `${activeChapter.id}_${idx}`;
                    const checked = Boolean(checkedItems[key]);
                    return (
                      <label
                        key={key}
                        className="flex items-start gap-2.5 text-xs sm:text-[13px] text-[#374151] dark:text-slate-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCheckItem(key)}
                          className="mt-0.5 rounded border-slate-300 dark:border-slate-600 accent-[#0F3D91]"
                        />
                        <span className={checked ? 'line-through opacity-60' : ''}>{item}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Prev / Next Chapter Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={activeChapterIndex <= 0}
                  onClick={() => {
                    if (activeChapterIndex > 0) {
                      setActiveChapterId(filteredChapters[activeChapterIndex - 1].id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8D0C0] dark:border-[#243754] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#132038] disabled:opacity-40 whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Capítulo anterior
                </button>
                <button
                  type="button"
                  disabled={activeChapterIndex < 0 || activeChapterIndex >= filteredChapters.length - 1}
                  onClick={() => {
                    if (activeChapterIndex >= 0 && activeChapterIndex < filteredChapters.length - 1) {
                      setActiveChapterId(filteredChapters[activeChapterIndex + 1].id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#070E1C] bg-[#0B1F33] dark:bg-[#E5C77B] hover:bg-[#143152] dark:hover:bg-[#F0D692] disabled:opacity-40 whitespace-nowrap"
                >
                  Próximo capítulo
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          </div>

          {/* Operational Daily & Weekly Routines */}
          <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#E5C77B]">
                Cadência Recomendada da Equipe
              </p>
              <h2 className="font-display text-lg font-bold text-[#0B1F33] dark:text-white">
                Rotina Diária e Semanal no Painel
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ADMIN_DAILY_ROUTINES.map((block) => (
                <div
                  key={block.period}
                  className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#09111E] p-4 space-y-3"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-[#0B1F33] dark:text-white">
                      {block.period}
                    </p>
                    <p className="text-[11px] font-mono text-[#8C6D14] dark:text-[#E5C77B]">
                      {block.cadence}
                    </p>
                  </div>
                  <ul className="space-y-2 text-xs text-[#374151] dark:text-slate-300 leading-relaxed">
                    {block.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Operational FAQ & Keyboard Shortcuts Row */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div
              data-testid="manual-faq-section"
              className="xl:col-span-8 rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-4"
            >
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#E5C77B] flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" />
                  Solução Rápida · Perguntas Frequentes da Equipe
                </p>
                <h2 className="font-display text-lg font-bold text-[#0B1F33] dark:text-white">
                  Dúvidas Comuns no Dia a Dia do Painel
                </h2>
              </div>

              {filteredFaqs.length === 0 ? (
                <p className="text-xs text-[#6B7280] dark:text-slate-400 py-3">
                  Nenhuma dúvida frequente corresponde à busca atual.
                </p>
              ) : (
                <div className="divide-y divide-[#EFECE4] dark:divide-[#18253A] border-y border-[#EFECE4] dark:border-[#18253A]">
                  {filteredFaqs.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          className="w-full py-3.5 flex items-center justify-between gap-4 text-left group"
                        >
                          <span className="text-xs sm:text-[13px] font-semibold text-[#0B1F33] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B] transition-colors">
                            {faq.question}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 text-[#6B7280] dark:text-slate-400 transition-transform ${
                              isOpen ? 'rotate-180 text-[#0F3D91] dark:text-[#E5C77B]' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="pb-4 space-y-1.5">
                            <p className="text-xs text-[#374151] dark:text-slate-300 leading-relaxed">
                              {faq.answer}
                            </p>
                            <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#93C5FD]">
                              Onde resolver: {faq.whereToFix}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="xl:col-span-4 rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#E5C77B] flex items-center gap-1.5">
                  <Keyboard className="w-3.5 h-3.5" />
                  Produtividade
                </p>
                <h2 className="font-display text-lg font-bold text-[#0B1F33] dark:text-white">
                  Atalhos Rápidos
                </h2>
              </div>

              <div className="space-y-3">
                {ADMIN_MANUAL_SHORTCUTS.map((sc) => (
                  <div
                    key={sc.keys}
                    className="rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#09111E] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0B1F33] dark:text-white">{sc.action}</span>
                      <kbd className="px-2 py-0.5 rounded border border-[#D8D0C0] dark:border-[#243754] bg-white dark:bg-[#0D1422] font-mono text-[11px] font-bold text-[#0F3D91] dark:text-[#E5C77B] whitespace-nowrap shrink-0">
                        {sc.keys}
                      </kbd>
                    </div>
                    <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 leading-relaxed">
                      {sc.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: APRESENTAÇÃO PARA CLIENTES EM POTENCIAL */}
      {activeTab === 'apresentacao_clientes' &&
        renderDeckStudio(
          clientDeck,
          clientSlideIdx,
          setClientSlideIdx,
          clientWhatsAppPhone,
          setClientWhatsAppPhone,
          <div className="space-y-3.5">
            {recentLeads.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                  Preencher rápido a partir de um Lead recente
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const selected = recentLeads.find((l) => l.id === e.target.value);
                    if (!selected) return;
                    setClientForm((prev) => ({
                      ...prev,
                      prospectName: selected.nome || prev.prospectName,
                    }));
                    if (selected.whatsapp) setClientWhatsAppPhone(selected.whatsapp);
                  }}
                  className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
                >
                  <option value="">Selecionar lead do CRM...</option>
                  {recentLeads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.nome} {lead.cidadeUf ? `(${lead.cidadeUf})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Nome do Cliente ou Família
              </label>
              <input
                type="text"
                value={clientForm.prospectName}
                onChange={(e) => setClientForm((prev) => ({ ...prev, prospectName: e.target.value }))}
                placeholder="Ex.: Família Oliveira ou Marina Costa"
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Objetivo / Rota Migratória em Foco
              </label>
              <select
                value={clientForm.objective}
                onChange={(e) =>
                  setClientForm((prev) => ({
                    ...prev,
                    objective: e.target.value as ClientPresentationInput['objective'],
                  }))
                }
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              >
                {CLIENT_OBJECTIVES.map((obj) => (
                  <option key={obj} value={obj}>
                    {obj}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Cidade de Destino no Chile
              </label>
              <input
                type="text"
                value={clientForm.targetCity}
                onChange={(e) => setClientForm((prev) => ({ ...prev, targetCity: e.target.value }))}
                placeholder="Ex.: Santiago, Viña del Mar, Puerto Varas..."
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Destaque de Modalidade no Comparativo
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'ambas', label: 'Ambas' },
                    { id: 'orientativa', label: 'Orientativa' },
                    { id: 'completa', label: 'Completa' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setClientForm((prev) => ({ ...prev, modalityFocus: opt.id }))}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      clientForm.modalityFocus === opt.id
                        ? 'bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#070E1C] dark:border-[#E5C77B]'
                        : 'bg-[#FAF9F6] dark:bg-[#09111E] text-[#4A5A6D] dark:text-slate-300 border-[#D8D0C0] dark:border-[#243754]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Nota personalizada na capa (opcional)
              </label>
              <textarea
                rows={2}
                value={clientForm.customNote || ''}
                onChange={(e) => setClientForm((prev) => ({ ...prev, customNote: e.target.value }))}
                placeholder="Ex.: Planejamento previsto para outubro com cônjuge e 1 dependente."
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              />
            </div>
          </div>,
        )}

      {/* TAB 3: APRESENTAÇÃO PARA PARCEIROS EM POTENCIAL (B2B) */}
      {activeTab === 'apresentacao_parceiros' &&
        renderDeckStudio(
          partnerDeck,
          partnerSlideIdx,
          setPartnerSlideIdx,
          partnerWhatsAppPhone,
          setPartnerWhatsAppPhone,
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Nome da Empresa ou Especialista Parceiro
              </label>
              <input
                type="text"
                value={partnerForm.partnerName}
                onChange={(e) => setPartnerForm((prev) => ({ ...prev, partnerName: e.target.value }))}
                placeholder="Ex.: Corretora Andes Imóveis ou Dra. Camila Rojas"
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Segmento de Atuação B2B
              </label>
              <select
                value={partnerForm.segment}
                onChange={(e) =>
                  setPartnerForm((prev) => ({
                    ...prev,
                    segment: e.target.value as PartnerPresentationInput['segment'],
                  }))
                }
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              >
                {PARTNER_SEGMENTS.map((seg) => (
                  <option key={seg} value={seg}>
                    {seg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Cidade / Região Atendida no Chile
              </label>
              <input
                type="text"
                value={partnerForm.region}
                onChange={(e) => setPartnerForm((prev) => ({ ...prev, region: e.target.value }))}
                placeholder="Ex.: Santiago, Providencia & Las Condes"
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Modelo de Cooperação Proposto
              </label>
              <select
                value={partnerForm.cooperationModel}
                onChange={(e) =>
                  setPartnerForm((prev) => ({
                    ...prev,
                    cooperationModel: e.target.value as PartnerPresentationInput['cooperationModel'],
                  }))
                }
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              >
                {PARTNER_COOPERATION_MODELS.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F33] dark:text-slate-200 mb-1">
                Nota de sinergia personalizada (opcional)
              </label>
              <textarea
                rows={2}
                value={partnerForm.customNote || ''}
                onChange={(e) => setPartnerForm((prev) => ({ ...prev, customNote: e.target.value }))}
                placeholder="Ex.: Temos alta procura mensal de famílias brasileiras buscando aluguel inicial sem avalista."
                className="w-full rounded-lg border border-[#D8D0C0] dark:border-[#243754] bg-[#FAF9F6] dark:bg-[#09111E] px-3 py-2 text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#E5C77B]"
              />
            </div>
          </div>,
        )}
    </div>
  );
};
