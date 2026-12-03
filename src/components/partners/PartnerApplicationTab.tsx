import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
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
import { OptimizedImage } from '../OptimizedImage';
import { getPartnerCategoryIcon } from './PartnerCategoryIcon';
import { PartnerRoiSimulator } from './PartnerRoiSimulator';

const BENTO_COLLAB_IMAGE = '/src/assets/images/partners_collaboration_advisory_1795948406082.jpg';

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

  const handleApplyForArea = (area: DemandAreaConfig) => {
    setCategoria(area.category);
    setPais(area.defaultPais);
    setMoeda(area.defaultMoeda);
    setPrefilledNotice(area.category);
    setSubmittedId(null);
    setFormError(null);
    scrollToForm();
    window.setTimeout(() => {
      companyInputRef.current?.focus({ preventScroll: true });
    }, 350);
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

  const journeyPhases = isEs
    ? [
        {
          phase: '01 · Pre-embarque en Brasil',
          title: 'Preparación documental del expediente',
          detail:
            'Antes de protocolar la visa, derivamos actas, traducciones juradas y apostillas con plazos exactos.',
        },
        {
          phase: '02 · Llegada e instalación en Chile',
          title: 'Vivienda, seguros, colegios y logística',
          detail:
            'Cuando la familia define fecha de viaje, conectamos directamente con corredores, seguros de salud y escuelas.',
        },
        {
          phase: '03 · Carrera y negocios con RUT',
          title: 'Empleabilidad, contabilidad y soporte legal',
          detail:
            'Con Visa y RUT en marcha, conectamos con consultoras de RR.HH., contadores SII y estudios jurídicos.',
        },
      ]
    : [
        {
          phase: '01 · Pré-embarque no Brasil',
          title: 'Preparação documental do dossiê',
          detail:
            'Antes do protocolo SERMIG, encaminhamos certidões, traduções juramentadas e apostilas dentro do prazo de validade.',
        },
        {
          phase: '02 · Chegada e instalação no Chile',
          title: 'Moradia, saúde, escolas e logística local',
          detail:
            'Com a mudança definida, conectamos o cliente a corretores imobiliários, seguradoras, escolas e despachantes.',
        },
        {
          phase: '03 · Carreira e negócios com RUT',
          title: 'Empregabilidade, contabilidade e jurídico',
          detail:
            'Com Visto e RUT encaminhados, apresentamos consultorias de RH, contadores SII e escritórios de advocacia.',
        },
      ];

  const onboardingSteps = isEs
    ? [
        {
          num: '01.',
          title: 'Postulación en 2 minutos',
          desc: 'Envía los datos de tu empresa, especialidad, logo oficial y condiciones comerciales reservadas.',
        },
        {
          num: '02.',
          title: 'Curaduría en hasta 48h',
          desc: 'Validamos trayectoria, registros profesionales y calidad de atención al cliente brasileño.',
        },
        {
          num: '03.',
          title: 'Alineación comercial confidencial',
          desc: 'Definimos SLA de atención y beneficios en BRL, CLP o USD bajo reserva absoluta.',
        },
        {
          num: '04.',
          title: 'Vitrina oficial y derivaciones',
          desc: 'Tu marca entra al directorio de aliados acreditados, mapa interactivo y recomendaciones IA.',
        },
      ]
    : [
        {
          num: '01.',
          title: 'Cadastro em 2 minutos',
          desc: 'Envie os dados da empresa, especialidade, logo oficial e condições comerciais sigilosas.',
        },
        {
          num: '02.',
          title: 'Curadoria em até 48h úteis',
          desc: 'Validamos reputação, registros profissionais e padrão de atendimento Brasil–Chile.',
        },
        {
          num: '03.',
          title: 'Alinhamento em sigilo',
          desc: 'Combinamos prazos prioritários e condições em BRL, CLP ou USD sem exposição pública.',
        },
        {
          num: '04.',
          title: 'Vitrine verificada e indicações',
          desc: 'Sua marca entra na aba Parceiros Credenciados, mapa do Chile e motor de Sinergia IA.',
        },
      ];

  const partnerFaqs = isEs
    ? [
        {
          q: '¿Existe alguna cuota mensual para formar parte de la red?',
          a: 'No. La postulación y permanencia en la vitrina oficial de D&M Integra Chile no tienen mensualidad fija.',
        },
        {
          q: '¿Mis tarifas, comisiones o beneficios quedan visibles en el sitio?',
          a: 'Nunca. Toda condición comercial permanece protegida en nuestro panel administrativo privado; en la pestaña de Aliados Acreditados solo mostramos tu marca, sellos y canales directos.',
        },
        {
          q: '¿D&M Integra Chile compite con los servicios de sus aliados?',
          a: 'Jamás. Actuamos exclusivamente en regularización migratoria (Visa SERMIG y RUT). Vivienda, empleo, traducciones, contabilidad y asesoría legal pertenecen 100% a nuestros aliados independientes.',
        },
        {
          q: '¿Empresas con atención 100% remota pueden integrarse?',
          a: 'Sí. Traductores jurados, notarías, contadores, abogados, aseguradoras y consultoras de RR.HH. operan perfectamente en formato online o híbrido.',
        },
      ]
    : [
        {
          q: 'Existe alguma mensalidade para integrar a rede homologada?',
          a: 'Não. O credenciamento e a permanência na vitrine oficial da D&M Integra Chile não possuem mensalidade fixa.',
        },
        {
          q: 'Meus valores ou acordos comerciais ficam expostos no site?',
          a: 'Jamais. Todas as condições comerciais ficam protegidas em ambiente administrativo sigiloso; na aba Parceiros Credenciados aparecem apenas sua marca, selos de validação e canais diretos.',
        },
        {
          q: 'A D&M Integra Chile concorre com os serviços dos parceiros?',
          a: 'Nunca. Atuamos exclusivamente na regularização migratória (Visto SERMIG e RUT). Moradia, recrutamento, traduções, contabilidade e jurídico são 100% atendidos pelos parceiros independentes.',
        },
        {
          q: 'Empresas com atendimento 100% online podem participar?',
          a: 'Sim. Tradução juramentada, cartório, contabilidade, advocacia, seguros e consultorias de RH operam perfeitamente em modelo remoto ou híbrido.',
        },
      ];

  const safeFormLogoPreview = sanitizePartnerImageUrl(logoUrl);

  return (
    <div className="space-y-0">
      {/* 1. CONFIDENTIAL B2B APPLICATION FORM & ONBOARDING TIMELINE FIRST FOR DIRECTNESS */}
      <section
        id="seja-parceiro-form"
        className="scroll-mt-24 max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-10">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8C6D14] dark:text-[#E5C77B]">
                {isEs ? 'Acreditación oficial B2B' : 'Credenciamento oficial B2B'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
                {isEs
                  ? 'Integra tu empresa a la red en 4 pasos claros'
                  : 'Integre sua empresa à rede em 4 passos simples'}
              </h2>
              <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {isEs
                  ? 'Un proceso ejecutivo, sin burocracia innecesaria y con total confidencialidad sobre tus condiciones comerciales.'
                  : 'Um processo executivo, sem burocracia desnecessária e com total confidencialidade sobre suas condições comerciais.'}
              </p>
            </div>

            <div className="space-y-5">
              {onboardingSteps.map((step) => (
                <div
                  key={step.num}
                  className="flex items-start gap-4 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]"
                >
                  <span className="font-mono text-xs font-bold text-[#0F3D91] dark:text-[#E5C77B] pt-0.5 shrink-0">
                    {step.num}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[#0B1628] dark:text-white">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Prévia ao vivo de como a marca aparecerá na Vitrine Oficial */}
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                  {isEs ? 'Vista previa en la vitrina oficial' : 'Prévia ao vivo na vitrine oficial'}
                </span>
                <span className="font-mono text-[11px] text-[#6B7280] dark:text-slate-400">
                  {isEs ? 'Así te verán las familias' : 'Como os clientes verão sua marca'}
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
                    {translatePartnerCategory(categoria, locale)} · {cidade.trim() || (pais === 'Brasil' ? 'São Paulo / Online' : 'Santiago')} · {pais}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-2">
                {mensagem.trim() ||
                  (isEs
                    ? 'Aliado verificado por D&M Integra Chile con atención dedicada a familias y profesionales brasileños en traslado.'
                    : 'Parceiro homologado D&M Integra Chile com atendimento dedicado a famílias e profissionais em mudança para o Chile.')}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] text-[11px] text-[#6B7280] dark:text-slate-400">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {isEs ? 'Sello Curaduría D&M' : 'Selo Curadoria D&M'}
                </span>
                <span>{isEs ? 'WhatsApp directo · Sin tarifas expuestas' : 'WhatsApp direto · Valores em sigilo'}</span>
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <h3 className="font-display text-lg font-bold text-[#0B1628] dark:text-white">
                {isEs ? 'Dudas frecuentes sobre alianzas' : 'Dúvidas frequentes de candidatura'}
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
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-2xl p-6 sm:p-8 lg:p-10 shadow-[0_12px_40px_rgba(11,22,40,0.06)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.35)] space-y-6">
            <div className="space-y-2 pb-5 border-b border-[#E5E7EB] dark:border-[#1E293B]">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#60A5FA]">
                  {isEs ? 'Formulario confidencial' : 'Envio direto à diretoria'}
                </p>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] dark:text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                  {isEs ? 'Datos financieros en sigilo' : 'Condições em sigilo'}
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#0B1628] dark:text-white">
                {isEs ? 'Formulario de Postulación de Aliado' : 'Formulário de Candidatura de Parceiro'}
              </h3>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300">
                {isEs
                  ? 'Completa los campos esenciales. Nuestro equipo comercial revisará tu perfil y responderá en hasta 48h hábiles.'
                  : 'Preencha os dados essenciais. Nossa equipe comercial analisa seu perfil e retorna em até 48h úteis.'}
              </p>
            </div>

            {prefilledNotice && (
              <div className="rounded-lg bg-[#F0F5FF] dark:bg-[#13223A] border border-[#BFDBFE] dark:border-[#1E3A5F] px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#0F3D91] dark:text-[#93C5FD]">
                <span>
                  {isEs ? 'Especialidad seleccionada:' : 'Especialidade pré-selecionada:'}{' '}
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
                      {isEs ? 'Adjuntar logo oficial (opcional)' : 'Enviar logo oficial (opcional)'}
                    </button>
                    {safeFormLogoPreview && (
                      <img
                        src={safeFormLogoPreview}
                        alt="Logo"
                        className="h-9 w-auto rounded border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-1"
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
                        : 'Ex.: atendimento prioritário em português, condição diferenciada ou SLA dedicado para clientes indicados pela D&M...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:bg-white dark:focus:bg-[#1A263C] focus:border-[#0F3D91] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="p-msg" className="block text-xs font-semibold mb-1.5 text-[#0B1628] dark:text-slate-200">
                    {isEs ? 'Presentación institucional de tu empresa' : 'Apresentação institucional da empresa'}
                  </label>
                  <textarea
                    id="p-msg"
                    rows={2}
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                    placeholder={
                      isEs
                        ? 'Resumen de experiencia, equipo y servicios principales...'
                        : 'Breve resumo da trajetória, diferenciais e serviços prestados...'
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
                    {isEs ? 'Enviar postulación B2B' : 'Enviar candidatura de parceiro'}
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
                    {isEs ? 'Prefiero hablar con dirección por WhatsApp' : 'Prefiro falar com a diretoria no WhatsApp'}
                  </a>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* 1B. INTERACTIVE B2B ROI & REFERRAL POTENTIAL SIMULATOR */}
      <PartnerRoiSimulator onApplyWithProjection={handleApplyFromRoi} />

      {/* 2. HIGH-DEMAND SPECIALTIES PRE-FILL GRID + CLIENT JOURNEY */}
      <section className="bg-white dark:bg-[#0B1220] border-y border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20 space-y-12">
          <div className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#60A5FA]">
                {isEs ? 'Cuándo derivamos clientes a tu empresa' : 'Quando indicamos sua empresa'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
                {isEs
                  ? 'Acompañamos la jornada completa y activamos cada especialidad en el punto exacto'
                  : 'Acompanhamos toda a mudança e acionamos cada especialidade na hora certa'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {journeyPhases.map((step) => (
                <div
                  key={step.phase}
                  className="pt-5 border-t-2 border-[#0B1628] dark:border-[#E5C77B] space-y-2"
                >
                  <p className="font-mono text-xs font-semibold text-[#8C6D14] dark:text-[#E5C77B]">{step.phase}</p>
                  <h3 className="font-display text-lg font-bold text-[#0B1628] dark:text-white">{step.title}</h3>
                  <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6 pt-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1628] dark:text-white">
                  {isEs ? 'Especialidades con demanda prioritaria' : 'Especialidades com demanda prioritária'}
                </h3>
                <p className="text-sm text-[#4B5563] dark:text-slate-300">
                  {isEs
                    ? 'Haz clic en tu área de actuación para prellenar automáticamente el formulario superior.'
                    : 'Clique na sua área de atuação para pré-preencher automaticamente o formulário acima.'}
                </p>
              </div>
              <span className="font-mono text-xs text-[#6B7280] dark:text-slate-400 tabular-nums shrink-0">
                {HIGH_DEMAND_AREAS.length} {isEs ? 'verticales abiertas' : 'verticais abertas'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {HIGH_DEMAND_AREAS.map((area) => {
                const Icon = getPartnerCategoryIcon(area.category);
                const isSelected = prefilledNotice === area.category;
                return (
                  <button
                    key={area.category}
                    type="button"
                    onClick={() => handleApplyForArea(area)}
                    className={`group text-left rounded-xl p-5 sm:p-6 border flex flex-col justify-between gap-4 transition-all ${
                      isSelected
                        ? 'bg-[#070E1C] text-white border-[#E5C77B] shadow-lg'
                        : 'bg-[#F7F8FA] dark:bg-[#0D1422] border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91] dark:hover:border-[#E5C77B] hover:bg-white dark:hover:bg-[#111B2E]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-[#E5C77B]/15 text-[#E5C77B]'
                              : 'bg-white dark:bg-[#152036] border border-[#E5E7EB] dark:border-[#24324A] text-[#0F3D91] dark:text-[#E5C77B]'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <span
                          className={`text-[11px] font-mono font-medium ${
                            isSelected ? 'text-[#E5C77B]' : 'text-[#6B7280] dark:text-slate-400'
                          }`}
                        >
                          {isEs ? area.stageEs : area.stagePt}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <p
                          className={`font-display text-base font-bold ${
                            isSelected ? 'text-white' : 'text-[#0B1628] dark:text-white'
                          }`}
                        >
                          {translatePartnerCategory(area.category, locale)}
                        </p>
                        <p
                          className={`text-xs leading-relaxed ${
                            isSelected ? 'text-slate-300' : 'text-[#4B5563] dark:text-slate-300'
                          }`}
                        >
                          {isEs ? area.demandEs : area.demandPt}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        isSelected
                          ? 'text-[#E5C77B]'
                          : 'text-[#0F3D91] dark:text-[#60A5FA] group-hover:translate-x-0.5 transition-transform'
                      }`}
                    >
                      {isEs ? 'Postular mi empresa en esta área' : 'Selecionar esta área no formulário'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. ASYMMETRIC BENTO VALUE PROPOSITION */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8C6D14] dark:text-[#E5C77B]">
              {isEs ? 'Propuesta de valor para aliados' : 'Por que ser parceiro D&M'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
              {isEs
                ? 'Más que un directorio: un canal real de clientes listos para contratar'
                : 'Mais do que uma vitrine: um canal recorrente de clientes prontos para contratar'}
            </h2>
          </div>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 max-w-md leading-relaxed">
            {isEs
              ? 'Cada cliente que inicia su proceso migratorio con nosotros necesita resolver documentación, vivienda, trabajo o empresa en fechas concretas.'
              : 'Cada cliente que inicia o processo migratório conosco precisa resolver documentação, moradia, carreira ou empresa em datas concretas.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <article className="lg:col-span-2 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="font-mono text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">01.</p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1628] dark:text-white leading-snug">
                  {isEs
                    ? 'Demanda calificada en el momento exacto de la decisión'
                    : 'Demanda qualificada no momento exato da decisão'}
                </h3>
                <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                  {isEs
                    ? 'Olvídate de leads fríos o curiosos. Nuestros clientes ya tomaron la decisión de mudarse a Chile y buscan especialistas recomendados por su consultoría.'
                    : 'Chega de leads frios ou curiosos. Nossos clientes já decidiram mudar para o Chile, estão com Visto e RUT em andamento e buscam especialistas recomendados.'}
                </p>
              </div>
              <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] text-xs font-medium text-[#0B1628] dark:text-slate-200">
                {isEs
                  ? 'Familias en traslado · Profesionales TI · Inversionistas SpA · Jubilados'
                  : 'Famílias em mudança · Profissionais TI · Investidores SpA · Aposentados'}
              </div>
            </div>
            <div className="md:col-span-6 min-h-[220px] md:min-h-full relative bg-[#070E1C]">
              <OptimizedImage
                src={BENTO_COLLAB_IMAGE}
                alt={
                  isEs
                    ? 'Reunión estratégica entre aliados corporativos en oficina de Santiago'
                    : 'Reunião estratégica entre parceiros corporativos em escritório em Santiago'
                }
                sizes="(max-width: 768px) 100vw, 35vw"
                containerClassName="w-full h-full"
                className="w-full h-full object-cover"
              />
            </div>
          </article>

          <article className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#070E1C] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="font-mono text-xs font-semibold text-[#E5C77B]">02.</p>
              <h3 className="font-display text-xl font-bold text-white leading-snug">
                {isEs ? 'Cero conflicto de interés' : 'Zero conflito de interesse'}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {isEs
                  ? 'Nuestro foco exclusivo es la asesoría migratoria (SERMIG y RUT). No competimos con tu especialidad: el cliente negocia y contrata 100% directo contigo.'
                  : 'Nosso foco exclusivo é a assessoria migratória (SERMIG e RUT). Não concorremos com sua área: o cliente negocia e contrata 100% direto com você.'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E5C77B]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isEs ? 'Independencia comercial total' : 'Independência comercial total'}</span>
            </div>
          </article>

          <article className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="font-mono text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">03.</p>
              <h3 className="font-display text-xl font-bold text-[#0B1628] dark:text-white leading-snug">
                {isEs
                  ? 'Vitrina verificada, mapa interactivo y Sinergia IA'
                  : 'Vitrine verificada, mapa interativo e Sinergia IA'}
              </h3>
              <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {isEs
                  ? 'Tu empresa aparece en la pestaña de Aliados Acreditados con sellos de validación institucional, foto profesional, ubicación en Chile y recomendación IA.'
                  : 'Sua empresa ganha destaque na aba Parceiros Credenciados com selos institucionais, foto profissional, mapa do Chile e recomendação IA.'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{isEs ? 'Visibilidad multicanal curada' : 'Visibilidade multicanal curada'}</span>
            </div>
          </article>

          <article className="lg:col-span-2 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-7 space-y-3">
                <p className="font-mono text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">04.</p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1628] dark:text-white leading-snug">
                  {isEs
                    ? 'Condiciones comerciales en reserva absoluta'
                    : 'Condições comerciais protegidas em sigilo absoluto'}
                </h3>
                <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                  {isEs
                    ? 'Definimos acuerdos en BRL, CLP o USD dentro de nuestra gobernanza interna. Ningún dato financiero o acuerdo privado se expone al público.'
                    : 'Estruturamos acordos em BRL, CLP ou USD em governança interna. Nenhum dado financeiro ou acordo comercial fica visível aos visitantes.'}
                </p>
              </div>
              <div className="md:col-span-5 rounded-xl bg-[#F7F8FA] dark:bg-[#111A2B] border border-[#E5E7EB] dark:border-[#1E293B] p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0B1628] dark:text-white">
                  <Lock className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B]" />
                  <span>{isEs ? 'Qué queda público vs. privado' : 'O que vai à vitrine vs. sigilo'}</span>
                </div>
                <ul className="space-y-2 text-xs text-[#4B5563] dark:text-slate-300">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      {isEs
                        ? 'Público: marca, foto, sellos, ciudad y WhatsApp directo.'
                        : 'Público: marca, foto, selos, região e WhatsApp direto.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B] shrink-0 mt-0.5" />
                    <span>
                      {isEs
                        ? 'Privado: propuesta B2B, tarifas, moneda y notas de dirección.'
                        : 'Sigiloso: proposta B2B, valores, moeda e notas da diretoria.'}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* 4. SWITCH BACK TO ACCREDITED PARTNERS TAB */}
      <section className="border-t border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#60A5FA]">
              {isEs ? '¿Buscas servicios para tu mudanza?' : 'Está se mudando para o Chile?'}
            </p>
            <p className="text-base font-bold text-[#0B1628] dark:text-white">
              {isEs
                ? 'Explora los aliados ya acreditados para atender a tu familia'
                : 'Consulte a lista de Parceiros Credenciados pronta para atender sua família'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToAccreditedTab}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#0B1628] dark:border-white text-xs font-semibold text-[#0B1628] dark:text-white hover:bg-[#0B1628] hover:text-white dark:hover:bg-white dark:hover:text-[#0B1628] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
          >
            {isEs ? 'Ver Aliados Acreditados' : 'Ver Parceiros Credenciados'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
