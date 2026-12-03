import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { submitPartnerProposalPublic } from '../../services/firestoreService';
import type { CurrencyCode, PartnerCategory } from '../../types/domain';
import { buildWhatsAppUrl } from '../../utils/formatters';
import { processImportedImageFile } from '../../utils/mediaImport';
import {
  formatPhoneByCountry,
  PARTNER_CATEGORIES,
  sanitizePartnerImageUrl,
  translatePartnerCategory,
  validatePartnerProposalInput,
} from '../../utils/partnerHelpers';
import {
  HIGH_DEMAND_AREAS,
  resolveDemandAreaFromParam,
  type DemandAreaConfig,
} from '../../utils/partnerProgramConfig';
import { evaluatePartnerQualification } from '../../utils/platformIntelligenceEngine';
import { getPartnerCategoryIcon } from './PartnerCategoryIcon';
import { PartnerRoiSimulator } from './PartnerRoiSimulator';

interface PartnerApplicationTabProps {
  initialArea?: PartnerCategory | null;
  onSwitchToAccreditedTab: () => void;
}

export const PartnerApplicationTab: React.FC<PartnerApplicationTabProps> = ({
  initialArea,
  onSwitchToAccreditedTab,
}) => {
  const { empresa } = useApp();
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [showSimulator, setShowSimulator] = useState(false);
  const [nomeEmpresa, setNomeEmpresa] = useState('');
  const [categoria, setCategoria] = useState<PartnerCategory>('Imobiliária');
  const [pais, setPais] = useState<'Brasil' | 'Chile' | 'Ambos'>('Chile');
  const [cidade, setCidade] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [siteOuInstagram, setSiteOuInstagram] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);
  const companyInputRef = useRef<HTMLInputElement | null>(null);
  const [moeda, setMoeda] = useState<CurrencyCode>('CLP');
  const [proposta, setProposta] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [prefilledNotice, setPrefilledNotice] = useState<PartnerCategory | null>(null);
  const [qualPt, setQualPt] = useState(true);
  const [qualRegistro, setQualRegistro] = useState(true);
  const [qualSla24h, setQualSla24h] = useState(true);
  const [qualAtuacao, setQualAtuacao] = useState(true);

  const qualification = useMemo(
    () =>
      evaluatePartnerQualification(
        {
          atendePortugues: qualPt,
          possuiRegistroAtivo: qualRegistro,
          retornoAte24h: qualSla24h,
          atendimentoChileOuRemoto: qualAtuacao,
        },
        locale,
      ),
    [qualPt, qualRegistro, qualSla24h, qualAtuacao, locale],
  );

  const scrollToForm = () => {
    window.setTimeout(() => {
      const el = document.getElementById('seja-parceiro-form');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  useEffect(() => {
    if (!initialArea) return;
    const matchedArea = resolveDemandAreaFromParam(initialArea);
    if (matchedArea) {
      setCategoria(matchedArea.category);
      setPais(matchedArea.defaultPais);
      setMoeda(matchedArea.defaultMoeda);
      setPrefilledNotice(matchedArea.category);
      scrollToForm();
      window.setTimeout(() => {
        companyInputRef.current?.focus({ preventScroll: true });
      }, 300);
    }
  }, [initialArea]);

  const handleSelectArea = (area: DemandAreaConfig) => {
    setCategoria(area.category);
    setPais(area.defaultPais);
    setMoeda(area.defaultMoeda);
    setPrefilledNotice(area.category);
    setSubmittedId(null);
    setFormError(null);
    companyInputRef.current?.focus({ preventScroll: true });
  };

  const handleApplyFromRoi = (payload: {
    category: PartnerCategory;
    currency: CurrencyCode;
    suggestedProposalText: string;
  }) => {
    setCategoria(payload.category);
    setMoeda(payload.currency);
    if (!proposta.trim()) {
      setProposta(payload.suggestedProposalText);
    }
    setPrefilledNotice(payload.category);
    setSubmittedId(null);
    setFormError(null);
    scrollToForm();
    window.setTimeout(() => {
      companyInputRef.current?.focus({ preventScroll: true });
    }, 350);
  };

  const handleProposalLogoFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setLogoUploadError(null);
    setUploadingLogo(true);
    try {
      const processed = await processImportedImageFile(file, 'logo');
      if (processed.url.length > 295000) {
        setLogoUploadError(
          isEs
            ? 'La imagen es demasiado grande. Intenta con un logo más ligero (menor a 300 KB).'
            : 'A imagem ficou acima do limite permitido. Envie um arquivo mais leve (PNG, JPG ou WebP).',
        );
      } else {
        setLogoUrl(processed.url);
      }
    } catch (err) {
      setLogoUploadError(
        err instanceof Error
          ? err.message
          : isEs
            ? 'No fue posible procesar la imagen seleccionada.'
            : 'Não foi possível processar a imagem selecionada.',
      );
    } finally {
      setUploadingLogo(false);
      if (logoFileInputRef.current) logoFileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validation = validatePartnerProposalInput({
      nomeEmpresa,
      responsavel,
      whatsapp,
      email,
      siteOuInstagram,
      logoUrl,
      honeypot,
      locale,
    });

    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      const composedMessage = [
        qualification.summaryTag,
        mensagem.trim(),
        validation.normalizedSite ? `Site/Instagram: ${validation.normalizedSite}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const id = await submitPartnerProposalPublic({
        nome_empresa: nomeEmpresa.trim(),
        categoria,
        pais,
        cidade: cidade.trim(),
        responsavel: responsavel.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim().toLowerCase(),
        moeda,
        proposta: proposta.trim(),
        mensagem: composedMessage,
        logoUrl: validation.sanitizedLogo || '',
        honeypot: '',
      });
      setSubmittedId(id);
      setPrefilledNotice(null);
      setNomeEmpresa('');
      setCidade('');
      setResponsavel('');
      setWhatsapp('');
      setEmail('');
      setSiteOuInstagram('');
      setLogoUrl('');
      setLogoUploadError(null);
      setProposta('');
      setMensagem('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isEs
            ? 'No fue posible enviar la propuesta en este momento.'
            : 'Erro ao enviar proposta. Tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const pillars = isEs
    ? [
        {
          num: '01',
          title: 'Sin cuota mensual',
          desc: 'Postular y permanecer en nuestra vitrina oficial no tiene costo fijo.',
        },
        {
          num: '02',
          title: 'Cero competencia',
          desc: 'Solo gestionamos Visa SERMIG y RUT; derivamos vivienda, empleo, traducciones y soporte legal.',
        },
        {
          num: '03',
          title: 'Condiciones en reserva',
          desc: 'Tus valores y acuerdos nunca se publican en el sitio; solo se tratan con dirección.',
        },
      ]
    : [
        {
          num: '01',
          title: 'Zero mensalidade fixa',
          desc: 'Cadastrar sua empresa e permanecer na vitrine oficial não tem taxa mensal.',
        },
        {
          num: '02',
          title: 'Zero concorrência',
          desc: 'Atuamos só em Visto SERMIG e RUT; moradia, RH, tradução e contabilidade vão 100% para parceiros.',
        },
        {
          num: '03',
          title: 'Condições em sigilo',
          desc: 'Seus valores e acordos comerciais nunca ficam expostos ao público no site.',
        },
      ];

  const onboardingSteps = isEs
    ? [
        { num: '01', title: 'Envío en 2 minutos', desc: 'Completa datos de la empresa, especialidad y contacto.' },
        { num: '02', title: 'Revisión en 48h hábiles', desc: 'Validamos trayectoria y atención al público brasileño.' },
        { num: '03', title: 'Acuerdo confidencial', desc: 'Alineamos SLA y condiciones en BRL, CLP o USD.' },
        { num: '04', title: 'Entrada a la vitrina', desc: 'Tu marca aparece en el directorio, mapa y recomendaciones IA.' },
      ]
    : [
        { num: '01', title: 'Envio em 2 minutos', desc: 'Preencha os dados da empresa, área e contato comercial.' },
        { num: '02', title: 'Análise em até 48h úteis', desc: 'Validamos reputação e padrão de atendimento Brasil–Chile.' },
        { num: '03', title: 'Alinhamento em sigilo', desc: 'Definimos SLA e condições em BRL, CLP ou USD com a diretoria.' },
        { num: '04', title: 'Vitrine oficial ativa', desc: 'Sua marca entra no diretório, mapa interativo e Sinergia IA.' },
      ];

  const partnerFaqs = isEs
    ? [
        {
          q: '¿Existe alguna cuota mensual para formar parte de la red?',
          a: 'No. La postulación y permanencia en la vitrina oficial no tienen mensualidad fija.',
        },
        {
          q: '¿Mis tarifas o beneficios quedan visibles en el sitio?',
          a: 'Nunca. Toda condición comercial se mantiene en reserva en nuestro panel interno; en la vitrina solo mostramos tu marca, especialidad y canales de contacto.',
        },
        {
          q: '¿D&M Integra Chile compite con los servicios de sus aliados?',
          a: 'Jamás. Actuamos exclusivamente en regularización migratoria (Visa SERMIG y RUT).',
        },
        {
          q: '¿Empresas 100% remotas pueden participar?',
          a: 'Sí. Traductores, notarías, contadores, abogados, aseguradoras y consultoras de RR.HH. operan en formato online o híbrido.',
        },
      ]
    : [
        {
          q: 'Existe alguma mensalidade para ser parceiro?',
          a: 'Não. O cadastro e a permanência na vitrine oficial da D&M Integra Chile não têm mensalidade fixa.',
        },
        {
          q: 'Meus valores ou acordos comerciais ficam públicos no site?',
          a: 'Jamais. Todas as condições ficam em sigilo no painel interno; na vitrine aparecem apenas sua marca, especialidade e canais diretos.',
        },
        {
          q: 'A D&M Integra Chile concorre com os parceiros?',
          a: 'Nunca. Atuamos exclusivamente em imigração (Visto SERMIG e RUT). Todos os demais serviços são encaminhados aos parceiros.',
        },
        {
          q: 'Empresas com atendimento 100% online podem se candidatar?',
          a: 'Sim. Tradução juramentada, cartório, contabilidade, advocacia, seguros e RH funcionam muito bem no formato remoto ou híbrido.',
        },
      ];

  const safeFormLogoPreview = sanitizePartnerImageUrl(logoUrl);

  return (
    <div className="space-y-0">
      {/* STEP 1: COMPACT 3-PILLAR SUMMARY STRIP */}
      <section className="bg-white dark:bg-[#0B1220] border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {pillars.map((pillar) => (
              <div key={pillar.num} className="space-y-1.5">
                <p className="font-mono text-xs font-bold text-[#0F3D91] dark:text-[#E5C77B]">
                  {pillar.num} · {pillar.title}
                </p>
                <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>

          {/* QUICK SPECIALTY PICKER + OPTIONAL ROI SIMULATOR TRIGGER */}
          <div className="pt-5 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                {isEs
                  ? 'Áreas con mayor demanda (haz clic para seleccionar):'
                  : 'Áreas com maior demanda (clique para pré-selecionar):'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {HIGH_DEMAND_AREAS.map((area) => {
                  const active = categoria === area.category;
                  return (
                    <button
                      key={area.category}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectArea(area)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628] border-[#0B1628] dark:border-[#E5C77B]'
                          : 'bg-[#F7F8FA] dark:bg-[#111C30] text-[#374151] dark:text-slate-300 border-[#E5E7EB] dark:border-[#24324A] hover:border-[#0F3D91]'
                      }`}
                    >
                      {translatePartnerCategory(area.category, locale)}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSimulator((prev) => !prev)}
              aria-expanded={showSimulator}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#111C30] hover:border-[#0F3D91] dark:hover:border-[#E5C77B] text-xs font-semibold text-[#0B1628] dark:text-white transition-colors whitespace-nowrap shrink-0 self-start lg:self-end"
            >
              <Calculator className="w-4 h-4 text-[#0F3D91] dark:text-[#E5C77B]" aria-hidden="true" />
              {showSimulator
                ? isEs
                  ? 'Ocultar simulador de retorno'
                  : 'Ocultar simulador de retorno'
                : isEs
                  ? 'Simular potencial de facturación'
                  : 'Simular potencial de retorno'}
            </button>
          </div>
        </div>
      </section>

      {/* OPTIONAL EXPANDABLE ROI SIMULATOR */}
      {showSimulator && (
        <div className="border-b border-[#E5E7EB] dark:border-[#1E293B]">
          <PartnerRoiSimulator onApplyWithProjection={handleApplyFromRoi} />
        </div>
      )}

      {/* STEP 2: APPLICATION FORM (LEFT/MAIN) + LIVE PREVIEW & TIMELINE (RIGHT) */}
      <section
        id="seja-parceiro-form"
        className="scroll-mt-24 max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-14"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* FORM */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-2xl p-6 sm:p-8 shadow-[0_8px_30px_rgba(11,22,40,0.05)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.3)] space-y-6">
            <div className="space-y-1.5 pb-4 border-b border-[#E5E7EB] dark:border-[#1E293B]">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1628] dark:text-white">
                  {isEs ? 'Envía tu candidatura' : 'Envie sua candidatura'}
                </h2>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] dark:text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" aria-hidden="true" />
                  {isEs ? 'Envío confidencial' : 'Envio sigiloso'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300">
                {isEs
                  ? 'Llena los campos básicos y te respondemos en hasta 48h hábiles.'
                  : 'Preencha os dados básicos e nossa equipe retorna em até 48h úteis.'}
              </p>
            </div>

            {/* Pré-qualificação instantânea (30s) */}
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1324] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                  {isEs ? 'Auto-chequeo rápido de perfil (opcional)' : 'Autoavaliação rápida de perfil (opcional)'}
                </p>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    qualification.tier === 'prioritario'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : qualification.tier === 'aderente'
                        ? 'text-[#0F3D91] dark:text-[#60A5FA]'
                        : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {qualification.label}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  {
                    checked: qualPt,
                    toggle: () => setQualPt((v) => !v),
                    label: isEs ? 'Atención en portugués o español' : 'Atendimento em português',
                  },
                  {
                    checked: qualRegistro,
                    toggle: () => setQualRegistro((v) => !v),
                    label: isEs ? 'RUT o CNPJ formal activo' : 'CNPJ ou RUT formal ativo',
                  },
                  {
                    checked: qualSla24h,
                    toggle: () => setQualSla24h((v) => !v),
                    label: isEs ? 'Respuesta inicial en hasta 24h' : 'Retorno inicial em até 24h úteis',
                  },
                  {
                    checked: qualAtuacao,
                    toggle: () => setQualAtuacao((v) => !v),
                    label: isEs ? 'Operación en Chile o 100% remota' : 'Atuação no Chile ou 100% remota',
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={item.checked}
                    onClick={item.toggle}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left text-xs font-medium transition-colors cursor-pointer ${
                      item.checked
                        ? 'border-[#0F3D91]/40 dark:border-[#E5C77B]/50 bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-transparent text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        item.checked
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#4B5563] dark:text-slate-400 leading-relaxed">
                {qualification.detail}
              </p>
            </div>

            {prefilledNotice && (
              <div className="rounded-lg bg-[#F0F5FF] dark:bg-[#13223A] border border-[#BFDBFE] dark:border-[#1E3A5F] px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#0F3D91] dark:text-[#93C5FD]">
                <span>
                  {isEs ? 'Área seleccionada:' : 'Área selecionada:'}{' '}
                  <strong>{translatePartnerCategory(prefilledNotice, locale)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setPrefilledNotice(null)}
                  aria-label={isEs ? 'Cerrar aviso' : 'Fechar aviso'}
                  className="p-0.5 hover:opacity-75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {submittedId ? (
              <div className="p-6 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  {isEs ? '¡Postulación recibida con éxito!' : 'Candidatura recebida com sucesso!'}
                </div>
                <p className="text-xs sm:text-sm text-emerald-700 dark:text-emerald-200 leading-relaxed">
                  {isEs
                    ? `Protocolo ${submittedId}. Nuestro equipo de curaduría B2B analizará tu postulación y te contactará en hasta 48h hábiles.`
                    : `Protocolo ${submittedId}. Nossa equipe de curadoria B2B analisará sua candidatura e retornará em até 48h úteis.`}
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedId(null)}
                  className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                >
                  {isEs ? 'Enviar otra postulación' : 'Enviar nova candidatura'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <input
                  type="text"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="p-empresa" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      {isEs ? 'Nombre de la empresa *' : 'Nome da empresa *'}
                    </label>
                    <input
                      ref={companyInputRef}
                      id="p-empresa"
                      type="text"
                      required
                      value={nomeEmpresa}
                      onChange={(e) => setNomeEmpresa(e.target.value)}
                      placeholder={isEs ? 'Ej.: Andes Relocation SpA' : 'Ex.: Andes Consultoria Imobiliária'}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="p-cat" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      {isEs ? 'Especialidad *' : 'Especialidade *'}
                    </label>
                    <select
                      id="p-cat"
                      value={categoria}
                      onChange={(e) => setCategoria(e.target.value as PartnerCategory)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                    >
                      {PARTNER_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {translatePartnerCategory(c, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-pais" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      {isEs ? 'País de operación' : 'País de atuação'}
                    </label>
                    <select
                      id="p-pais"
                      value={pais}
                      onChange={(e) => setPais(e.target.value as 'Brasil' | 'Chile' | 'Ambos')}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                    >
                      <option value="Chile">Chile</option>
                      <option value="Brasil">Brasil</option>
                      <option value="Ambos">{isEs ? 'Brasil y Chile' : 'Brasil e Chile'}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-cidade" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      {isEs ? 'Ciudad / Región' : 'Cidade / Região'}
                    </label>
                    <input
                      id="p-cidade"
                      type="text"
                      value={cidade}
                      onChange={(e) => setCidade(e.target.value)}
                      placeholder={isEs ? 'Ej.: Santiago / Las Condes / Online' : 'Ex.: Santiago / São Paulo / Online'}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="p-resp" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      {isEs ? 'Nombre del responsable *' : 'Responsável comercial *'}
                    </label>
                    <input
                      id="p-resp"
                      type="text"
                      required
                      value={responsavel}
                      onChange={(e) => setResponsavel(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="p-wa" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      WhatsApp *
                    </label>
                    <input
                      id="p-wa"
                      type="tel"
                      required
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(formatPhoneByCountry(e.target.value, pais))}
                      placeholder={pais === 'Chile' ? '+56 9 1234 5678' : '+55 11 99999-9999'}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="p-email" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      {isEs ? 'Correo corporativo *' : 'E-mail corporativo *'}
                    </label>
                    <input
                      id="p-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="p-site" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      {isEs ? 'Sitio web o Instagram' : 'Site ou Instagram'}
                    </label>
                    <input
                      id="p-site"
                      type="text"
                      value={siteOuInstagram}
                      onChange={(e) => setSiteOuInstagram(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <label htmlFor="p-moeda" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                      {isEs ? 'Moneda referencial' : 'Moeda de referência'}
                    </label>
                    <select
                      id="p-moeda"
                      value={moeda}
                      onChange={(e) => setMoeda(e.target.value as CurrencyCode)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                    >
                      <option value="CLP">CLP</option>
                      <option value="BRL">BRL</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                    <input
                      ref={logoFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleProposalLogoFile(e.target.files)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoFileInputRef.current?.click()}
                      disabled={uploadingLogo}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] transition-colors"
                    >
                      {uploadingLogo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {isEs ? 'Adjuntar logo (opcional)' : 'Enviar logo (opcional)'}
                    </button>
                    {safeFormLogoPreview && (
                      <img
                        src={safeFormLogoPreview}
                        alt="Logo"
                        className="h-9 w-auto rounded border border-[#E5E7EB] dark:border-[#1E2E47] bg-white p-1"
                      />
                    )}
                    {logoUploadError && <span className="text-xs text-[#B91C1C] dark:text-red-400">{logoUploadError}</span>}
                  </div>
                </div>

                <div>
                  <label htmlFor="p-proposta" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                    {isEs
                      ? 'Propuesta comercial / beneficio a clientes (confidencial)'
                      : 'Proposta comercial / benefício aos clientes (sigiloso)'}
                  </label>
                  <textarea
                    id="p-proposta"
                    rows={3}
                    value={proposta}
                    onChange={(e) => setProposta(e.target.value)}
                    placeholder={
                      isEs
                        ? 'Ej.: atención prioritaria en portugués, evaluación inicial sin costo o condición preferencial para clientes D&M...'
                        : 'Ex.: atendimento prioritário em português, condição diferenciada ou prazo dedicado para clientes D&M...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="p-msg" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                    {isEs ? 'Resumen de tu empresa (aparecerá en la vitrina)' : 'Resumo da sua empresa (aparecerá na vitrine)'}
                  </label>
                  <textarea
                    id="p-msg"
                    rows={2}
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                    placeholder={
                      isEs
                        ? 'Breve descripción de tu experiencia y servicios principales...'
                        : 'Breve resumo da sua experiência e principais serviços...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                  />
                </div>

                {formError && <p className="text-xs font-medium text-[#B91C1C] dark:text-red-400">{formError}</p>}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-sm font-bold hover:opacity-90 disabled:opacity-50 transition-opacity min-h-[44px]"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {isEs ? 'Enviar candidatura' : 'Enviar candidatura'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      empresa.whatsapp,
                      isEs
                        ? '¡Hola! Represento a una empresa interesada en integrarse a la red de aliados B2B de D&M Integra Chile.'
                        : 'Olá! Represento uma empresa interessada em integrar a rede de parceiros B2B da D&M Integra Chile.',
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {isEs ? 'Hablar directo por WhatsApp' : 'Prefiro falar no WhatsApp'}
                  </a>
                </div>
              </form>
            )}
          </div>

          {/* SIDEBAR: LIVE PREVIEW + 4 STEPS */}
          <aside className="lg:col-span-5 space-y-6">
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                  {isEs ? 'Vista previa en la vitrina' : 'Prévia ao vivo na vitrine'}
                </span>
                <span className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  {isEs ? 'Cómo te verán los clientes' : 'Como os clientes verão sua marca'}
                </span>
              </div>
              <div className="flex items-center gap-3.5 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                <div className="w-12 h-12 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#111C30] flex items-center justify-center overflow-hidden shrink-0">
                  {safeFormLogoPreview ? (
                    <img
                      src={safeFormLogoPreview}
                      alt={nomeEmpresa || 'Logo da empresa'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain p-1.5"
                    />
                  ) : (
                    React.createElement(getPartnerCategoryIcon(categoria), {
                      className: 'w-5 h-5 text-[#0F3D91] dark:text-[#E5C77B]',
                    })
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#0B1628] dark:text-white truncate">
                    {nomeEmpresa.trim() || (isEs ? 'Tu Empresa Aquí' : 'Nome da Sua Empresa')}
                  </p>
                  <p className="text-xs text-[#4B5563] dark:text-slate-400 truncate mt-0.5">
                    {translatePartnerCategory(categoria, locale)} · {cidade.trim() || (pais === 'Brasil' ? 'São Paulo / Online' : 'Santiago')}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-2">
                {mensagem.trim() ||
                  (isEs
                    ? 'Aliado verificado por D&M Integra Chile con atención dedicada a familias y profesionales en traslado.'
                    : 'Parceiro verificado pela D&M Integra Chile com atendimento dedicado a famílias e profissionais em mudança.')}
              </p>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] text-[11px] text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEs ? 'Verificado' : 'Verificado'}
                </span>
                <span>{isEs ? 'WhatsApp directo · Valores en reserva' : 'WhatsApp direto · Valores em sigilo'}</span>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
                {isEs ? 'Qué pasa después del envío' : 'O que acontece após o envio'}
              </h3>
              <ol className="space-y-3.5">
                {onboardingSteps.map((step) => (
                  <li key={step.num} className="flex items-start gap-3">
                    <span className="font-mono text-xs font-bold text-[#0F3D91] dark:text-[#E5C77B] pt-0.5 shrink-0">
                      {step.num}
                    </span>
                    <div>
                      <p className="text-xs sm:text-sm font-semibold text-[#0B1628] dark:text-white">{step.title}</p>
                      <p className="text-xs text-[#4B5563] dark:text-slate-400 leading-relaxed">{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
      </section>

      {/* STEP 3: CONCISE FAQ + DISCRETE BACK-TO-CLIENTS SWITCH */}
      <section className="bg-white dark:bg-[#0B1220] border-t border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 space-y-8">
          <div className="max-w-3xl space-y-4">
            <h3 className="font-display text-xl font-bold text-[#0B1628] dark:text-white">
              {isEs ? 'Dudas frecuentes' : 'Dúvidas rápidas sobre a parceria'}
            </h3>
            <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border-y border-[#E5E7EB] dark:border-[#1E293B]">
              {partnerFaqs.map((item, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="w-full py-3.5 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="text-xs sm:text-sm font-semibold text-[#0B1628] dark:text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[#6B7280] transition-transform ${open ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {open && (
                      <p className="pb-3.5 text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[#4B5563] dark:text-slate-300">
              {isEs
                ? '¿Estás buscando contratar un aliado como cliente?'
                : 'Está procurando um parceiro para contratar como cliente?'}
            </p>
            <button
              type="button"
              onClick={onSwitchToAccreditedTab}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F3D91] dark:text-[#E5C77B] hover:underline"
            >
              {isEs ? 'Buscar Aliados Verificados' : 'Buscar Parceiros Credenciados'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
