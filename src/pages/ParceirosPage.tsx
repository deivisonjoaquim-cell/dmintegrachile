import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  ArrowDownRight,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  Handshake,
  Heart,
  HeartPulse,
  Languages,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ClientTestimonialsCarousel } from '../components/ClientTestimonialsCarousel';
import { OptimizedImage } from '../components/OptimizedImage';
import { TrustedPartnersShowcase } from '../components/partners/TrustedPartnersShowcase';
import type { PartnerSynergyResult } from '../components/PartnerSynergyAnalyzer';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useFavoritePartners } from '../hooks/useFavoritePartners';
import { submitPartnerProposalPublic } from '../services/firestoreService';
import type { CurrencyCode, PartnerCategory, PartnerPublic } from '../types/domain';
import { lazyWithRetry } from '../utils/dynamicImportRecovery';
import { buildWhatsAppUrl } from '../utils/formatters';
import { processImportedImageFile } from '../utils/mediaImport';
import {
  computePartnerNetworkMetrics,
  filterAndSortPublicPartners,
  formatPhoneByCountry,
  isRecruitmentPartner,
  matchesPartnerMacroGroup,
  normalizePartnerExternalUrl,
  PARTNER_CATEGORIES,
  PARTNER_MACRO_GROUPS,
  sanitizePartnerImageUrl,
  translatePartnerCategory,
  translatePartnerCountry,
  validatePartnerProposalInput,
  type PartnerMacroGroupId,
  type PublicPartnerSort,
} from '../utils/partnerHelpers';
import {
  buildPartnerValidationSeals,
  filterRecruitmentPartners,
  resolvePartnerDisplayPhoto,
  type RecruitmentFocusFilter,
} from '../utils/trustedPartnersShowcase';

const PartnerGeolocationMap = lazyWithRetry(() =>
  import('../components/PartnerGeolocationMap').then((m) => ({ default: m.PartnerGeolocationMap })),
);
const PartnerSynergyAnalyzer = lazyWithRetry(() =>
  import('../components/PartnerSynergyAnalyzer').then((m) => ({ default: m.PartnerSynergyAnalyzer })),
);

const HERO_B2B_IMAGE = '/src/assets/images/partners_hero_santiago_b2b_1795948406339.jpg';
const BENTO_COLLAB_IMAGE = '/src/assets/images/partners_collaboration_advisory_1795948406082.jpg';
const HR_CAREERS_IMAGE = '/src/assets/images/partners_hr_careers_chile_1795948405435.jpg';

type EcosystemTab = 'diretorio' | 'rh' | 'sinergia';

interface DemandAreaConfig {
  category: PartnerCategory;
  defaultPais: 'Brasil' | 'Chile' | 'Ambos';
  defaultMoeda: CurrencyCode;
  demandPt: string;
  demandEs: string;
  stagePt: string;
  stageEs: string;
  journeyPhase: 1 | 2 | 3;
}

const HIGH_DEMAND_AREAS: DemandAreaConfig[] = [
  {
    category: 'Imobiliária',
    defaultPais: 'Chile',
    defaultMoeda: 'CLP',
    demandPt: 'Receba famílias e executivos brasileiros com visto em andamento buscando locação segura ou compra em Santiago e regiões.',
    demandEs: 'Recibe familias y ejecutivos brasileños con visa en curso buscando arriendo seguro o compra en Santiago y regiones.',
    stagePt: 'Chegada · Moradia no Chile',
    stageEs: 'Llegada · Vivienda en Chile',
    journeyPhase: 2,
  },
  {
    category: 'Recrutamento / RH',
    defaultPais: 'Chile',
    defaultMoeda: 'CLP',
    demandPt: 'Conecte-se a profissionais qualificados em processo de Visto e RUT que precisam de recolocação, CV chileno e entrevistas.',
    demandEs: 'Conecta con profesionales calificados en trámite de Visa y RUT que buscan colocación, CV chileno y entrevistas.',
    stagePt: 'Empregabilidade · RH',
    stageEs: 'Empleabilidad · RR.HH.',
    journeyPhase: 3,
  },
  {
    category: 'Tradutor Juramentado',
    defaultPais: 'Brasil',
    defaultMoeda: 'BRL',
    demandPt: 'Fluxo constante de certidões civis, diplomas e antecedentes criminais com prazo definido antes do protocolo SERMIG.',
    demandEs: 'Flujo constante de actas civiles, diplomas y antecedentes con plazos definidos antes del trámite SERMIG.',
    stagePt: 'Pré-embarque · Brasil',
    stageEs: 'Pre-embarque · Brasil',
    journeyPhase: 1,
  },
  {
    category: 'Cartório / Apostilamento',
    defaultPais: 'Brasil',
    defaultMoeda: 'BRL',
    demandPt: 'Demanda recorrente de segundas vias atualizadas e Apostila de Haia com despacho rápido para dossiês familiares.',
    demandEs: 'Demanda recurrente de certificados actualizados y Apostilla de La Haya con despacho ágil para expedientes familiares.',
    stagePt: 'Documentação · Haia',
    stageEs: 'Documentación · Haya',
    journeyPhase: 1,
  },
  {
    category: 'Contabilidade / Abertura Empresa',
    defaultPais: 'Chile',
    defaultMoeda: 'CLP',
    demandPt: 'Empreendedores e investidores brasileiros estruturando SpA, RUT empresarial, início de atividades no SII e tributação.',
    demandEs: 'Emprendedores e inversionistas brasileños constituyendo SpA, RUT empresarial, inicio de actividades SII y tributación.',
    stagePt: 'Negócios · SII Chile',
    stageEs: 'Negocios · SII Chile',
    journeyPhase: 3,
  },
  {
    category: 'Escritório de Advocacia',
    defaultPais: 'Ambos',
    defaultMoeda: 'USD',
    demandPt: 'Casos empresariais e patrimoniais que exigem contratos internacionais, estrutura societária ou apoio jurídico binacional.',
    demandEs: 'Casos corporativos y patrimoniales que requieren contratos internacionales, estructuración societaria o respaldo binacional.',
    stagePt: 'Jurídico · Binacional',
    stageEs: 'Legal · Binacional',
    journeyPhase: 3,
  },
  {
    category: 'Seguradora / Saúde',
    defaultPais: 'Ambos',
    defaultMoeda: 'CLP',
    demandPt: 'Famílias em mudança contratando seguro viagem internacional, planos Isapre, proteção residencial e cobertura médica.',
    demandEs: 'Familias en traslado contratando seguro de viaje internacional, planes Isapre, seguros de hogar y cobertura médica.',
    stagePt: 'Proteção · Saúde',
    stageEs: 'Protección · Salud',
    journeyPhase: 2,
  },
  {
    category: 'Escola / Universidade',
    defaultPais: 'Chile',
    defaultMoeda: 'CLP',
    demandPt: 'Pais brasileiros buscando matrícula bilíngue para filhos, cursos de espanhol e programas de pós-graduação no Chile.',
    demandEs: 'Padres brasileños buscando matrícula bilingüe para hijos, cursos de español y programas de posgrado en Chile.',
    stagePt: 'Educação · Família',
    stageEs: 'Educación · Familia',
    journeyPhase: 2,
  },
  {
    category: 'Despachante',
    defaultPais: 'Ambos',
    defaultMoeda: 'CLP',
    demandPt: 'Clientes precisando de apoio operacional presencial, pet relocation, trâmites veiculares e logística documental.',
    demandEs: 'Clientes que requieren soporte operativo presencial, traslado de mascotas, trámites vehiculares y logística.',
    stagePt: 'Apoio Local · Operação',
    stageEs: 'Operativo · Relocation',
    journeyPhase: 2,
  },
];

function getCategoryIcon(category: string) {
  switch (category) {
    case 'Recrutamento / RH':
      return Briefcase;
    case 'Escritório de Advocacia':
      return Scale;
    case 'Cartório / Apostilamento':
      return FileCheck2;
    case 'Tradutor Juramentado':
      return Languages;
    case 'Seguradora / Saúde':
      return HeartPulse;
    case 'Imobiliária':
      return Building2;
    case 'Escola / Universidade':
      return GraduationCap;
    case 'Contabilidade / Abertura Empresa':
      return Landmark;
    default:
      return Handshake;
  }
}

export const ParceirosPage: React.FC = () => {
  const { partnersPublic, empresa } = useApp();
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const [ecosystemTab, setEcosystemTab] = useState<EcosystemTab>('diretorio');
  const [search, setSearch] = useState('');
  const [filterPais, setFilterPais] = useState<'Todos' | 'Brasil' | 'Chile' | 'Ambos'>('Todos');
  const [filterCat, setFilterCat] = useState('Todas');
  const [filterMacroGroup, setFilterMacroGroup] = useState<PartnerMacroGroupId>('Todos');
  const [sortBy, setSortBy] = useState<PublicPartnerSort>('avaliacao');
  const [rhSearch, setRhSearch] = useState('');
  const [rhFocus, setRhFocus] = useState<RecruitmentFocusFilter>('todos');
  const [selectedPartner, setSelectedPartner] = useState<PartnerPublic | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [synergyResult, setSynergyResult] = useState<PartnerSynergyResult | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const { favoriteIds, isFavorite, toggleFavorite, removeFavorite, clearFavorites } = useFavoritePartners();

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

  const scrollToSection = (sectionId: string) => {
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  useEffect(() => {
    if (!selectedPartner) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedPartner(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPartner]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const secao = params.get('secao');
    const macroParam = params.get('macro');
    if (macroParam && PARTNER_MACRO_GROUPS.some((g) => g.id === macroParam)) {
      setFilterMacroGroup(macroParam as PartnerMacroGroupId);
      setEcosystemTab('diretorio');
      const timer = window.setTimeout(() => {
        const el = document.getElementById('ecossistema-parceiros');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return () => window.clearTimeout(timer);
    }
    if (secao === 'seja-parceiro') {
      const timer = window.setTimeout(() => {
        const el = document.getElementById('seja-parceiro-form');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return () => window.clearTimeout(timer);
    }
    if (secao === 'rh') {
      setEcosystemTab('rh');
      const timer = window.setTimeout(() => {
        const el = document.getElementById('ecossistema-parceiros');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return () => window.clearTimeout(timer);
    }
    if (secao === 'sinergia') {
      setEcosystemTab('sinergia');
      const timer = window.setTimeout(() => {
        const el = document.getElementById('ecossistema-parceiros');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return () => window.clearTimeout(timer);
    }
    if (secao === 'mapa' || window.location.hash === '#mapa-parceiros') {
      setEcosystemTab('diretorio');
      const timer = window.setTimeout(() => {
        const el = document.getElementById('mapa-parceiros');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, []);

  const metrics = useMemo(() => computePartnerNetworkMetrics(partnersPublic), [partnersPublic]);

  const macroGroupCounts = useMemo(() => {
    const counts = new Map<PartnerMacroGroupId, number>();
    for (const group of PARTNER_MACRO_GROUPS) {
      counts.set(
        group.id,
        group.id === 'Todos'
          ? partnersPublic.length
          : partnersPublic.filter((p) => matchesPartnerMacroGroup(p.categoria, group.id)).length,
      );
    }
    return counts;
  }, [partnersPublic]);

  const savedPartners = useMemo(() => {
    if (favoriteIds.length === 0) return [];
    const byId = new Map(partnersPublic.map((p) => [p.id, p]));
    return favoriteIds
      .map((id) => byId.get(id))
      .filter((partner): partner is PartnerPublic => Boolean(partner));
  }, [favoriteIds, partnersPublic]);

  const synergyByPartnerId = useMemo(() => {
    const map = new Map<string, { score: number; prioridade: string }>();
    if (!synergyResult) return map;
    for (const rec of synergyResult.recomendacoes) {
      map.set(rec.partnerId, { score: rec.scoreSinergia, prioridade: rec.prioridade });
    }
    return map;
  }, [synergyResult]);

  const activeCategories = useMemo(() => {
    const present = new Set(partnersPublic.map((p) => p.categoria));
    return PARTNER_CATEGORIES.filter((c) => present.has(c));
  }, [partnersPublic]);

  const allRhPartners = useMemo(
    () => partnersPublic.filter((p) => isRecruitmentPartner(p)),
    [partnersPublic],
  );

  const filteredRhPartners = useMemo(
    () => filterRecruitmentPartners(partnersPublic, { search: rhSearch, focus: rhFocus }),
    [partnersPublic, rhSearch, rhFocus],
  );

  const filteredPartners = useMemo(
    () =>
      filterAndSortPublicPartners(partnersPublic, {
        search,
        pais: filterPais,
        categoria: filterCat,
        macroGroup: filterMacroGroup,
        sortBy,
      }),
    [partnersPublic, search, filterPais, filterCat, filterMacroGroup, sortBy],
  );

  const hasActiveFilters =
    search.trim() !== '' || filterPais !== 'Todos' || filterCat !== 'Todas' || filterMacroGroup !== 'Todos';

  const resetFilters = () => {
    setSearch('');
    setFilterPais('Todos');
    setFilterCat('Todas');
    setFilterMacroGroup('Todos');
    setSortBy('avaliacao');
  };

  const handleApplyForArea = (area: DemandAreaConfig) => {
    setCategoria(area.category);
    setPais(area.defaultPais);
    setMoeda(area.defaultMoeda);
    setPrefilledNotice(area.category);
    setSubmittedId(null);
    setFormError(null);
    scrollToSection('seja-parceiro-form');
    window.setTimeout(() => {
      companyInputRef.current?.focus({ preventScroll: true });
    }, 350);
  };

  const buildReferralMessage = (partner: PartnerPublic): string =>
    isEs
      ? `¡Hola! Recibí la recomendación oficial de D&M Integra Chile para contactar a ${partner.nome}. Me gustaría consultar por sus servicios.`
      : `Olá! Recebi a indicação oficial da D&M Integra Chile para falar com ${partner.nome}. Gostaria de solicitar informações sobre atendimento.`;

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      // Clipboard unavailable
    }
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
          detail: 'Antes de protocolar la visa, derivamos actas, traducciones juradas y apostillas con plazos exactos.',
        },
        {
          phase: '02 · Llegada e instalación en Chile',
          title: 'Vivienda, seguros, colegios y logística',
          detail: 'Cuando la familia define fecha de viaje, conectamos directamente con corredores, seguros de salud y escuelas.',
        },
        {
          phase: '03 · Carrera y negocios con RUT',
          title: 'Empleabilidad, contabilidad y soporte legal',
          detail: 'Con Visa y RUT en marcha, conectamos con consultoras de RR.HH., contadores SII y estudios jurídicos.',
        },
      ]
    : [
        {
          phase: '01 · Pré-embarque no Brasil',
          title: 'Preparação documental do dossiê',
          detail: 'Antes do protocolo SERMIG, encaminhamos certidões, traduções juramentadas e apostilas dentro do prazo de validade.',
        },
        {
          phase: '02 · Chegada e instalação no Chile',
          title: 'Moradia, saúde, escolas e logística local',
          detail: 'Com a mudança definida, conectamos o cliente a corretores imobiliários, seguradoras, escolas e despachantes.',
        },
        {
          phase: '03 · Carreira e negócios com RUT',
          title: 'Empregabilidade, contabilidade e jurídico',
          detail: 'Com Visto e RUT encaminhados, apresentamos consultorias de RH, contadores SII e escritórios de advocacia.',
        },
      ];

  const onboardingSteps = isEs
    ? [
        { num: '01.', title: 'Postulación en 2 minutos', desc: 'Envía los datos de tu empresa, especialidad, logo oficial y condiciones comerciales reservadas.' },
        { num: '02.', title: 'Curaduría en hasta 48h', desc: 'Validamos trayectoria, registros profesionales y calidad de atención al cliente brasileño.' },
        { num: '03.', title: 'Alineación comercial confidencial', desc: 'Definimos SLA de atención y beneficios en BRL, CLP o USD bajo reserva absoluta.' },
        { num: '04.', title: 'Vitrina oficial y derivaciones', desc: 'Tu marca entra al directorio homologado, mapa interactivo y recomendaciones IA.' },
      ]
    : [
        { num: '01.', title: 'Cadastro em 2 minutos', desc: 'Envie os dados da empresa, especialidade, logo oficial e condições comerciais sigilosas.' },
        { num: '02.', title: 'Curadoria em até 48h úteis', desc: 'Validamos reputação, registros profissionais e padrão de atendimento Brasil–Chile.' },
        { num: '03.', title: 'Alinhamento em sigilo', desc: 'Combinamos prazos prioritários e condições em BRL, CLP ou USD sem exposição pública.' },
        { num: '04.', title: 'Vitrine verificada e indicações', desc: 'Sua marca entra no diretório homologado, mapa do Chile e motor de Sinergia IA.' },
      ];

  const partnerFaqs = isEs
    ? [
        {
          q: '¿Existe alguna cuota mensual para formar parte de la red?',
          a: 'No. La postulación y permanencia en la vitrina oficial de D&M Integra Chile no tienen mensualidad fija.',
        },
        {
          q: '¿Mis tarifas, comisiones o beneficios quedan visibles en el sitio?',
          a: 'Nunca. Toda condición comercial permanece protegida en nuestro panel administrativo privado; en el sitio público solo mostramos tu marca, sellos y canales directos.',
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
          a: 'Jamais. Todas as condições comerciais ficam protegidas em ambiente administrativo sigiloso; na página pública aparecem apenas sua marca, selos de validação e canais diretos.',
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
    <MotionConfig reducedMotion="user">
      <div className="bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
        {/* 1. SPLIT B2B ATTRACTION HERO + FULL-WIDTH PROOF STRIP */}
        <section className="bg-[#070E1C] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-10 lg:pt-16 lg:pb-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-between space-y-8 py-2">
                <div className="space-y-5">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="h-px w-8 bg-[#E5C77B]" />
                    <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#E5C77B]">
                      {isEs
                        ? 'Programa de Alianzas B2B · Corredor Brasil–Chile'
                        : 'Programa de Parcerias B2B · Corredor Brasil–Chile'}
                    </p>
                  </div>

                  <h1 className="font-display text-[clamp(2.15rem,4vw,3.35rem)] font-bold tracking-tight leading-[1.06] text-white text-balance">
                    {isEs
                      ? 'Conecta tu empresa con brasileños que se mudan a Chile con visa en curso'
                      : 'Receba clientes brasileiros qualificados em mudança para o Chile'}
                  </h1>

                  <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                    {isEs
                      ? 'D&M Integra Chile se dedica exclusivamente a la regularización migratoria (Visa SERMIG y RUT). Sin competir con tu negocio, derivamos familias, ejecutivos e inversionistas directamente a aliados homologados en vivienda, RR.HH., traducciones, contabilidad, derecho, salud y educación.'
                      : 'A D&M Integra Chile atua exclusivamente na assessoria migratória (Visto SERMIG e RUT). Sem concorrer com o seu negócio, conectamos famílias, executivos e investidores diretamente a parceiros homologados em moradia, RH, traduções, contabilidade, jurídico, saúde e educação.'}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => scrollToSection('seja-parceiro-form')}
                      className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-sm font-bold transition-colors whitespace-nowrap"
                    >
                      {isEs ? 'Quiero ser Aliado Oficial' : 'Quero ser Parceiro Oficial'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEcosystemTab('diretorio');
                        scrollToSection('ecossistema-parceiros');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap"
                    >
                      {isEs ? 'Explorar red activa' : 'Explorar rede atual'}
                      <ArrowDownRight className="w-4 h-4 text-[#E5C77B]" />
                    </button>
                  </div>

                  <p className="text-xs text-slate-400">
                    {isEs
                      ? 'Sin mensualidad fija · Condiciones comerciales confidenciales · Curaduría directa en hasta 48h hábiles'
                      : 'Sem mensalidade fixa · Condições comerciais em sigilo · Curadoria direta em até 48h úteis'}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/10 min-h-[260px] sm:min-h-[320px] lg:min-h-0">
                <OptimizedImage
                  src={HERO_B2B_IMAGE}
                  alt={
                    isEs
                      ? 'Distrito financiero El Golf en Santiago con la Cordillera de los Andes al atardecer'
                      : 'Distrito corporativo El Golf em Santiago com a Cordilheira dos Andes ao entardecer'
                  }
                  priority
                  placeholderTone="dark"
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  containerClassName="w-full h-full"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/85 via-[#070E1C]/15 to-transparent"
                />
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#E5C77B]">
                      {isEs ? 'Santiago · Brasil · Operación Remota' : 'Santiago · Brasil · Operação Remota'}
                    </p>
                    <p className="text-sm font-medium text-white mt-0.5">
                      {isEs
                        ? 'Puente independiente entre inmigración y servicios locales'
                        : 'Ponte independente entre assessoria migratória e especialistas locais'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-width Proof Strip anchored below Hero */}
            <div className="mt-10 pt-8 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#E5C77B] tabular-nums">0%</p>
                <p className="text-xs text-slate-300 mt-1">
                  {isEs ? 'Mensualidad fija de permanencia' : 'Mensalidade fixa na rede'}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">48h</p>
                <p className="text-xs text-slate-300 mt-1">
                  {isEs ? 'Retorno de curaduría B2B' : 'Prazo de curadoria B2B'}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  {PARTNER_CATEGORIES.length} {isEs ? 'Áreas' : 'Áreas'}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  {isEs ? 'Especialidades con demanda activa' : 'Especialidades com demanda ativa'}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  {metrics.totalPartners > 0 ? `${metrics.totalPartners}` : '100%'}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  {metrics.totalPartners > 0
                    ? isEs
                      ? 'Aliados homologados en vitrina'
                      : 'Parceiros homologados ativos'
                    : isEs
                      ? 'Sigilo en acuerdos comerciales'
                      : 'Sigilo nos acordos comerciais'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. ASYMMETRIC BENTO GRID: WHY COMPANIES JOIN THE D&M PARTNER NETWORK */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8C6D14] dark:text-[#E5C77B]">
                {isEs ? 'Propuesta de valor para aliados' : 'Por que ser parceiro D&M'}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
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
            {/* Lead Bento Card (2 cols) with Editorial Photo */}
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
                      ? 'Olvídate de leads fríos o curiosos. Nuestros clientes ya tomaron la decisión de mudarse a Chile, están reuniendo documentos o tramitando su Visa y RUT, y buscan especialistas confiables recomendados por su consultoría.'
                      : 'Chega de leads frios ou curiosos. Nossos clientes já decidiram mudar para o Chile, estão montando o dossiê ou com Visto e RUT em andamento, e buscam especialistas recomendados por quem já conduz o processo.'}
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

            {/* Bento Card 02 (1 col) */}
            <article className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#070E1C] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="font-mono text-xs font-semibold text-[#E5C77B]">02.</p>
                <h3 className="font-display text-xl font-bold text-white leading-snug">
                  {isEs ? 'Cero conflicto de interés' : 'Zero conflito de interesse'}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {isEs
                    ? 'Nuestro foco exclusivo es la asesoría migratoria (SERMIG y RUT). No intermediamos alquileres, no vendemos seguros ni competimos con tu especialidad. El cliente negocia y contrata 100% directo contigo.'
                    : 'Nosso foco exclusivo é a assessoria migratória (SERMIG e RUT). Não intermediamos imóveis, não vendemos seguros nem concorremos com sua especialidade. O cliente negocia e contrata 100% direto com você.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E5C77B]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{isEs ? 'Independencia comercial total' : 'Independência comercial total'}</span>
              </div>
            </article>

            {/* Bento Card 03 (1 col) */}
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
                    ? 'Tu empresa aparece con sellos de validación institucional, foto profesional, ubicación en nuestro mapa de Chile y recomendación inteligente según el perfil de cada cliente.'
                    : 'Sua empresa ganha destaque com selos de validação institucional, foto profissional, presença no nosso mapa do Chile e recomendação inteligente conforme o perfil de cada cliente.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{isEs ? 'Visibilidad multicanal curada' : 'Visibilidade multicanal curada'}</span>
              </div>
            </article>

            {/* Bento Card 04 (2 cols) */}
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
                      ? 'Definimos acuerdos de atención prioritaria, tarifas preferenciales o esquemas B2B en BRL, CLP o USD dentro de nuestra gobernanza interna. Ningún dato financiero o acuerdo privado se expone al público.'
                      : 'Estruturamos acordos de atendimento prioritário, condições preferenciais ou formatos B2B em BRL, CLP ou USD em governança interna. Nenhum dado financeiro ou acordo comercial fica visível no site público.'}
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

        {/* 3. CLIENT JOURNEY + HIGH-DEMAND SPECIALTIES SELECTOR */}
        <section className="bg-white dark:bg-[#0B1220] border-y border-[#E5E7EB] dark:border-[#1E293B]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-12">
            {/* 3-Stage Journey Strip */}
            <div className="space-y-8">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#60A5FA]">
                  {isEs ? 'Cuándo derivamos clientes a tu empresa' : 'Quando indicamos sua empresa'}
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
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

            {/* 9 High-Demand Sectors Grid */}
            <div className="space-y-6 pt-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1628] dark:text-white">
                    {isEs ? 'Especialidades con demanda prioritaria' : 'Especialidades com demanda prioritária'}
                  </h3>
                  <p className="text-sm text-[#4B5563] dark:text-slate-300">
                    {isEs
                      ? 'Haz clic en tu área de actuación para prellenar automáticamente el formulario de postulación.'
                      : 'Clique na sua área de atuação para pré-preencher automaticamente a proposta de credenciamento.'}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#6B7280] dark:text-slate-400 tabular-nums shrink-0">
                  {HIGH_DEMAND_AREAS.length} {isEs ? 'verticales abiertas' : 'verticais abertas'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {HIGH_DEMAND_AREAS.map((area) => {
                  const Icon = getCategoryIcon(area.category);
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
                        {isEs ? 'Postular mi empresa en esta área' : 'Credenciar minha empresa nesta área'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 4. ALWAYS-VISIBLE B2B ONBOARDING & CONFIDENTIAL PROPOSAL FORM */}
        <section
          id="seja-parceiro-form"
          className="scroll-mt-24 max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Column: 4-Step Timeline + FAQ */}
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

              {/* Partner Program FAQ */}
              <div className="space-y-4 pt-2">
                <h3 className="font-display text-lg font-bold text-[#0B1628] dark:text-white">
                  {isEs ? 'Dudas frecuentes sobre alianzas' : 'Dúvidas frequentes de parceiros'}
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

            {/* Right Column: Confidential B2B Proposal Form */}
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
                  {isEs ? 'Envía tu propuesta de alianza' : 'Envie sua proposta de parceria'}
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
                    {isEs ? '¡Propuesta recibida con éxito!' : 'Proposta recebida com sucesso!'}
                  </div>
                  <p className="text-xs sm:text-sm text-emerald-700 dark:text-emerald-200 leading-relaxed">
                    {isEs
                      ? `Protocolo ${submittedId}. Nuestro equipo de curaduría B2B analizará tu propuesta y te contactará en hasta 48h hábiles.`
                      : `Protocolo ${submittedId}. Nossa equipe de curadoria B2B analisará sua proposta e retornará em até 48h úteis.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedId(null)}
                    className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                  >
                    {isEs ? 'Enviar otra postulación' : 'Enviar nova proposta'}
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
                          className="h-9 w-auto rounded border border-[#E5E7EB] bg-white p-1"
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
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-sm font-bold hover:opacity-90 disabled:opacity-50 transition-opacity"
                    >
                      {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      {isEs ? 'Enviar postulación B2B' : 'Enviar proposta de parceria'}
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

        {/* 5. LIVE PARTNER ECOSYSTEM: DIRECTORY + HR & EMPLOYABILITY + AI SYNERGY */}
        <section
          id="ecossistema-parceiros"
          className="scroll-mt-20 border-t border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220]"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-6 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#60A5FA]">
                  {isEs ? 'Ecosistema en operación' : 'Ecossistema em operação'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white">
                  {isEs
                    ? 'Conoce la vitrina donde tu marca será presentada'
                    : 'Conheça a vitrine onde sua empresa será apresentada'}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 max-w-md leading-relaxed">
                {isEs
                  ? 'Nuestros clientes exploran aliados homologados por categoría, consultoras de RR.HH., mapa interactivo de Chile y recomendación con IA.'
                  : 'Nossos clientes exploram parceiros homologados por categoria, empresas de RH, mapa interativo do Chile e recomendação com IA.'}
              </p>
            </div>

            {/* Clean 3-Tab Ecosystem Bar */}
            <div className="flex items-center gap-6 sm:gap-8 border-b border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto">
              {[
                {
                  id: 'diretorio' as const,
                  label:
                    partnersPublic.length > 0
                      ? isEs
                        ? `Directorio y Mapa (${partnersPublic.length})`
                        : `Diretório & Mapa (${partnersPublic.length})`
                      : isEs
                        ? 'Directorio y Mapa'
                        : 'Diretório & Mapa',
                },
                {
                  id: 'rh' as const,
                  label:
                    allRhPartners.length > 0
                      ? isEs
                        ? `Empresas de RR.HH. (${allRhPartners.length})`
                        : `Empresas de RH (${allRhPartners.length})`
                      : isEs
                        ? 'Empresas de RR.HH. y Empleo'
                        : 'Empresas de RH & Emprego',
                },
                {
                  id: 'sinergia' as const,
                  label: isEs ? 'Sinergia IA' : 'Sinergia IA',
                },
              ].map((tab) => {
                const active = ecosystemTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setEcosystemTab(tab.id)}
                    className={`py-3.5 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                      active
                        ? 'border-[#0F3D91] dark:border-[#E5C77B] text-[#0B1628] dark:text-white font-semibold'
                        : 'border-transparent text-[#4B5563] dark:text-slate-400 font-medium hover:text-[#0B1628] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-14 space-y-14">
            {/* TAB 1: DIRECTORY & MAP */}
            {ecosystemTab === 'diretorio' && (
              <>
                {savedPartners.length > 0 && (
                  <section
                    id="parceiros-salvos"
                    className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="text-sm font-bold text-[#0B1628] dark:text-white">
                        {isEs ? 'Aliados Guardados' : 'Parceiros Salvos'} ({savedPartners.length})
                      </h3>
                      <button
                        type="button"
                        onClick={clearFavorites}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#B91C1C] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {isEs ? 'Limpiar' : 'Limpar'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {savedPartners.map((partner) => (
                        <div
                          key={partner.id}
                          className="p-4 rounded-lg bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs text-[#6B7280] dark:text-slate-400 truncate">
                              {translatePartnerCategory(partner.categoria, locale)}
                            </p>
                            <p className="text-sm font-semibold text-[#0B1628] dark:text-white truncate">
                              {partner.nome}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setSelectedPartner(partner)}
                              className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                            >
                              {isEs ? 'Ver' : 'Abrir'}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFavorite(partner.id)}
                              aria-label={`Remover ${partner.nome}`}
                              className="p-1 text-[#B91C1C]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <div id="diretorio-parceiros" className="scroll-mt-28">
                  <TrustedPartnersShowcase
                    variant="directory"
                    locale={locale}
                    whatsapp={empresa.whatsapp}
                    partnersPublic={partnersPublic}
                    onSelectPartner={(partner) => setSelectedPartner(partner)}
                    onOpenProposalTab={() => scrollToSection('seja-parceiro-form')}
                  />
                </div>

                {partnersPublic.length > 0 && (
                  <section className="space-y-8">
                    <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-5">
                      <div className="flex flex-wrap items-center gap-2">
                        {PARTNER_MACRO_GROUPS.map((group) => {
                          const count = macroGroupCounts.get(group.id) || 0;
                          const active = filterMacroGroup === group.id;
                          return (
                            <button
                              key={group.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setFilterMacroGroup(group.id);
                                setFilterCat('Todas');
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                                active
                                  ? 'bg-[#0B1628] dark:bg-white text-white dark:text-[#0B1628]'
                                  : 'bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#24324A] text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                              }`}
                            >
                              {isEs ? group.labelEs : group.labelPt} ({count})
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                        <div className="md:col-span-5 relative">
                          <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={
                              isEs ? 'Buscar por nombre, ciudad o especialidad...' : 'Buscar por nome, cidade ou especialidade...'
                            }
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                          />
                        </div>
                        <select
                          aria-label="Filtrar por país"
                          value={filterPais}
                          onChange={(e) => setFilterPais(e.target.value as typeof filterPais)}
                          className="md:col-span-2 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                        >
                          <option value="Todos">{isEs ? 'Todos los países' : 'Todos os países'}</option>
                          <option value="Chile">Chile</option>
                          <option value="Brasil">Brasil</option>
                          <option value="Ambos">{isEs ? 'Brasil y Chile' : 'Brasil e Chile'}</option>
                        </select>
                        <select
                          aria-label="Filtrar por especialidade"
                          value={filterCat}
                          onChange={(e) => setFilterCat(e.target.value)}
                          className="md:col-span-3 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                        >
                          <option value="Todas">{isEs ? 'Todas las especialidades' : 'Todas as especialidades'}</option>
                          {activeCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {translatePartnerCategory(cat, locale)}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Ordenar resultados"
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as PublicPartnerSort)}
                          className="md:col-span-2 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                        >
                          <option value="avaliacao">{isEs ? 'Mejor evaluados' : 'Melhor avaliação'}</option>
                          <option value="nome">{isEs ? 'Nombre A–Z' : 'Nome A–Z'}</option>
                        </select>
                      </div>

                      {hasActiveFilters && (
                        <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-slate-400">
                          <span className="tabular-nums">
                            {filteredPartners.length} {isEs ? 'resultados encontrados' : 'resultados encontrados'}
                          </span>
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                          >
                            {isEs ? 'Limpiar filtros' : 'Limpar filtros'}
                          </button>
                        </div>
                      )}
                    </div>

                    {filteredPartners.length === 0 ? (
                      <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-12 text-center space-y-3">
                        <p className="text-base font-semibold text-[#0B1628] dark:text-white">
                          {isEs ? 'Ningún aliado coincide con los filtros.' : 'Nenhum parceiro encontrado para esses filtros.'}
                        </p>
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] dark:bg-white"
                        >
                          {isEs ? 'Mostrar todos' : 'Ver todos os parceiros'}
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredPartners.map((partner) => {
                          const CatIcon = getCategoryIcon(partner.categoria);
                          const displayPhoto = resolvePartnerDisplayPhoto(partner);
                          const safeLogo = sanitizePartnerImageUrl(partner.logoUrl);
                          const seals = buildPartnerValidationSeals(partner, locale);
                          const fav = isFavorite(partner.id);
                          const synergy = synergyByPartnerId.get(partner.id);

                          return (
                            <article
                              key={partner.id}
                              className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/50 dark:hover:border-[#60A5FA]/50 rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-[0_12px_32px_rgba(11,22,40,0.06)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
                            >
                              <div>
                                <div className="relative aspect-[16/9] w-full bg-[#070E1C] overflow-hidden">
                                  <OptimizedImage
                                    src={displayPhoto.url}
                                    alt={partner.nome}
                                    sizes="(max-width: 768px) 100vw, 33vw"
                                    className={
                                      displayPhoto.source === 'logo'
                                        ? 'w-full h-full object-contain bg-white p-6'
                                        : 'w-full h-full object-cover object-top'
                                    }
                                  />
                                  {displayPhoto.source !== 'logo' && (
                                    <div
                                      aria-hidden="true"
                                      className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/85 via-transparent to-transparent"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => toggleFavorite(partner.id)}
                                    aria-label={fav ? `Remover ${partner.nome} dos salvos` : `Salvar ${partner.nome}`}
                                    className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-[#070E1C]/75 text-white hover:text-[#FCA5A5] transition-colors"
                                  >
                                    <Heart className={`w-4 h-4 ${fav ? 'fill-[#EF4444] text-[#EF4444]' : ''}`} />
                                  </button>
                                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 border border-[#E5C77B]/40 text-[10px] font-mono font-semibold text-[#E5C77B] truncate">
                                      <BadgeCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                      <span className="truncate">{seals[0]}</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 text-[11px] font-mono font-semibold text-white tabular-nums shrink-0">
                                      <Star className="w-3 h-3 fill-[#E5C77B] text-[#E5C77B]" />
                                      {Number(partner.avaliacao || 5).toFixed(1)}
                                      {synergy ? ` · IA ${synergy.score}%` : ''}
                                    </span>
                                  </div>
                                </div>

                                <div className="p-5 space-y-3.5">
                                  <div className="flex items-center gap-3 min-w-0">
                                    {safeLogo && displayPhoto.source !== 'logo' ? (
                                      <div className="w-10 h-10 rounded-lg bg-white border border-[#E5E7EB] dark:border-[#24324A] flex items-center justify-center overflow-hidden shrink-0">
                                        <OptimizedImage
                                          src={safeLogo}
                                          alt={partner.nome}
                                          sizes="40px"
                                          containerClassName="relative w-full h-full flex items-center justify-center bg-white"
                                          className="max-w-full max-h-full object-contain p-1"
                                        />
                                      </div>
                                    ) : (
                                      <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-center shrink-0">
                                        <CatIcon className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] truncate">
                                        {translatePartnerCategory(partner.categoria, locale)} ·{' '}
                                        {translatePartnerCountry(partner.pais, locale)}
                                      </p>
                                      <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white leading-snug line-clamp-2 mt-0.5">
                                        {partner.nome}
                                      </h3>
                                    </div>
                                  </div>

                                  <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-3">
                                    {partner.descricaoPublica}
                                  </p>

                                  {seals.length > 1 && (
                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                                      {seals.slice(1, 3).map((seal) => (
                                        <span key={seal} className="inline-flex items-center gap-1">
                                          <BadgeCheck className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
                                          <span>{seal}</span>
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  <div className="flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-slate-400">
                                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                                    <span className="truncate">{partner.cidadeRegiao}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="px-5 py-4 border-t border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] flex items-center justify-between gap-3 text-xs">
                                {partner.whatsapp ? (
                                  <a
                                    href={buildWhatsAppUrl(partner.whatsapp, buildReferralMessage(partner))}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 font-semibold text-[#047857] dark:text-emerald-400 hover:underline whitespace-nowrap"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    {isEs ? 'Indicación WhatsApp' : 'Solicitar via WhatsApp'}
                                  </a>
                                ) : (
                                  <span className="text-[#6B7280] dark:text-slate-500">
                                    {isEs ? 'Consulta directa' : 'Indicação consultiva'}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedPartner(partner)}
                                  className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                                >
                                  {isEs ? 'Ver perfil →' : 'Ver detalhes →'}
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}

                <Suspense
                  fallback={
                    <div className="rounded-2xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#F7F8FA] dark:bg-[#0D1E31] p-12 text-center text-xs font-medium text-[#4A5A6D] dark:text-slate-300">
                      {isEs ? 'Cargando mapa interactivo en Chile...' : 'Carregando mapa interativo no Chile...'}
                    </div>
                  }
                >
                  <PartnerGeolocationMap
                    partners={partnersPublic}
                    locale={locale}
                    externalMacroGroup={filterMacroGroup}
                    onSelectPartner={(partner) => setSelectedPartner(partner)}
                    buildReferralMessage={buildReferralMessage}
                  />
                </Suspense>
              </>
            )}

            {/* TAB 2: DEDICATED HR & EMPLOYABILITY SECTION */}
            {ecosystemTab === 'rh' && (
              <section
                id="empresas-rh-empregabilidade"
                data-testid="hr-partners-section"
                className="scroll-mt-28 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] overflow-hidden"
              >
                <div className="bg-[#070E1C] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch border-b border-white/10">
                  <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                        <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {isEs
                            ? 'Complemento de Empleabilidad · Red de Empresas de RR.HH.'
                            : 'Complemento de Empregabilidade · Rede de Empresas de RH'}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                        {isEs
                          ? 'Especialistas en Reclutamiento y Colocación Profesional en Chile'
                          : 'Empresas de RH & Especialistas em Colocação Profissional no Chile'}
                      </h3>
                      <p className="text-sm text-slate-300 leading-relaxed">
                        {isEs
                          ? 'Mientras D&M Integra Chile gestiona tu Visa (SERMIG) y tu Cédula (RUT), estas consultoras de RR.HH. independientes complementan tu llegada con adaptación de CV chileno, entrevistas y conexión con vacantes locales.'
                          : 'Enquanto a D&M Integra Chile cuida exclusivamente do seu Visto (SERMIG) e RUT, estas empresas de RH independentes complementam sua mudança com adequação de currículo chileno, entrevistas e conexão com vagas.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          const rhArea = HIGH_DEMAND_AREAS.find((a) => a.category === 'Recrutamento / RH');
                          if (rhArea) handleApplyForArea(rhArea);
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {isEs ? 'Registrar mi consultora de RR.HH.' : 'Sou empresa de RH · Quero participar'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-xs text-slate-300 tabular-nums">
                        {allRhPartners.length > 0
                          ? isEs
                            ? `${allRhPartners.length} consultora(s) activa(s)`
                            : `${allRhPartners.length} empresa(s) de RH ativa(s)`
                          : isEs
                            ? 'Indicación curada bajo demanda'
                            : 'Indicação curada sob demanda'}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-0">
                    <OptimizedImage
                      src={HR_CAREERS_IMAGE}
                      alt={
                        isEs
                          ? 'Asesoría de carrera y reclutamiento ejecutivo en Santiago'
                          : 'Consultoria de carreira e recrutamento executivo em Santiago'
                      }
                      sizes="(max-width: 1024px) 100vw, 40vw"
                      containerClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                {/* Quick HR Search & Focus Filters */}
                <div className="p-5 sm:p-6 bg-white dark:bg-[#0A111E] border-b border-[#E5E7EB] dark:border-[#1E293B] space-y-4">
                  <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={rhSearch}
                        onChange={(e) => setRhSearch(e.target.value)}
                        aria-label={
                          isEs
                            ? 'Buscar empresa de RR.HH. por especialidad, ciudad o foco'
                            : 'Buscar empresa de RH por especialidade, cidade ou área'
                        }
                        placeholder={
                          isEs
                            ? 'Buscar por especialidad (TI, finanzas, CV, entrevistas, Santiago, remoto)...'
                            : 'Buscar especialista de RH (TI, engenharia, currículo, entrevistas, Santiago, remoto)...'
                        }
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                      />
                    </div>
                    {(rhSearch.trim() !== '' || rhFocus !== 'todos') && (
                      <button
                        type="button"
                        onClick={() => {
                          setRhSearch('');
                          setRhFocus('todos');
                        }}
                        className="px-3.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:bg-[#F7F8FA] dark:hover:bg-[#152036] whitespace-nowrap"
                      >
                        {isEs ? 'Limpiar búsqueda' : 'Limpar filtros'}
                      </button>
                    )}
                  </div>

                  <div
                    role="group"
                    aria-label={isEs ? 'Filtros rápidos de empleabilidad' : 'Filtros rápidos de empregabilidade'}
                    className="flex flex-wrap items-center gap-2"
                  >
                    {(
                      [
                        { id: 'todos', pt: 'Todas as Empresas de RH', es: 'Todas las Consultoras' },
                        { id: 'chile', pt: 'Atuação no Chile', es: 'Operación en Chile' },
                        { id: 'binacional', pt: 'Brasil & Chile', es: 'Brasil y Chile' },
                        { id: 'curriculo', pt: 'Currículo & Entrevistas', es: 'CV y Entrevistas' },
                        { id: 'ti_remoto', pt: 'TI & Trabalho Remoto', es: 'TI y Trabajo Remoto' },
                        { id: 'executivo', pt: 'Headhunting Executivo', es: 'Headhunting Ejecutivo' },
                      ] as const
                    ).map((chip) => {
                      const active = rhFocus === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setRhFocus(chip.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#070E1C] dark:border-[#E5C77B]'
                              : 'bg-[#F7F8FA] dark:bg-[#111C30] text-[#374151] dark:text-slate-300 border-[#D1D5DB] dark:border-[#24324A] hover:border-[#0F3D91]'
                          }`}
                        >
                          {isEs ? chip.es : chip.pt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* HR Partner Results */}
                <div className="p-6 sm:p-8 space-y-6">
                  {filteredRhPartners.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredRhPartners.map((partner) => {
                        const displayPhoto = resolvePartnerDisplayPhoto(partner);
                        const seals = buildPartnerValidationSeals(partner, locale);
                        return (
                          <article
                            key={partner.id}
                            className="bg-white dark:bg-[#0A111E] border border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/60 dark:hover:border-[#60A5FA]/60 rounded-xl overflow-hidden flex flex-col justify-between transition-all"
                          >
                            <div>
                              <div className="relative aspect-[16/9] w-full bg-[#070E1C] overflow-hidden">
                                <OptimizedImage
                                  src={displayPhoto.url}
                                  alt={partner.nome}
                                  sizes="(max-width: 768px) 100vw, 33vw"
                                  className={
                                    displayPhoto.source === 'logo'
                                      ? 'w-full h-full object-contain bg-white p-6'
                                      : 'w-full h-full object-cover object-top'
                                  }
                                />
                                {displayPhoto.source !== 'logo' && (
                                  <div
                                    aria-hidden="true"
                                    className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/85 via-transparent to-transparent"
                                  />
                                )}
                                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 border border-[#E5C77B]/40 text-[10px] font-mono font-semibold text-[#E5C77B] truncate">
                                    <BadgeCheck className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{seals[0]}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 text-[11px] font-mono font-semibold text-white tabular-nums shrink-0">
                                    <Star className="w-3 h-3 fill-[#E5C77B] text-[#E5C77B]" />
                                    {Number(partner.avaliacao || 5).toFixed(1)}
                                  </span>
                                </div>
                              </div>

                              <div className="p-5 space-y-3">
                                <div>
                                  <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                                    {translatePartnerCategory(partner.categoria, locale)} ·{' '}
                                    {translatePartnerCountry(partner.pais, locale)}
                                  </p>
                                  <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white mt-0.5">
                                    {partner.nome}
                                  </h4>
                                  {partner.cidadeRegiao && (
                                    <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5 inline-flex items-center gap-1">
                                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                                      {partner.cidadeRegiao}
                                    </p>
                                  )}
                                </div>

                                <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-3">
                                  {partner.descricaoPublica}
                                </p>

                                {seals.length > 1 && (
                                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#6B7280] dark:text-slate-400">
                                    {seals.slice(1, 3).map((seal) => (
                                      <span key={seal} className="inline-flex items-center gap-1">
                                        <BadgeCheck className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C77B]" />
                                        {seal}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="px-5 py-3.5 border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-2 text-xs">
                              {partner.whatsapp ? (
                                <a
                                  href={buildWhatsAppUrl(partner.whatsapp, buildReferralMessage(partner))}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 font-semibold text-[#047857] dark:text-emerald-400 hover:underline whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  {isEs ? 'Contactar RR.HH.' : 'Falar com RH'}
                                </a>
                              ) : (
                                <span className="text-[#6B7280] dark:text-slate-400">
                                  {isEs ? 'Indicación directa' : 'Indicação direta'}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedPartner(partner)}
                                className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                              >
                                {isEs ? 'Ver perfil →' : 'Ver detalhes →'}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#24324A] bg-white dark:bg-[#0A111E] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                      <div className="space-y-2 max-w-2xl">
                        <p className="text-sm font-bold text-[#0B1628] dark:text-white">
                          {allRhPartners.length === 0
                            ? isEs
                              ? 'Solicita derivación personalizada a consultoras de RR.HH. en Chile'
                              : 'Solicite indicação curada de empresas de RH e recolocação no Chile'
                            : isEs
                              ? 'Ninguna consultora de RR.HH. coincide con el filtro actual.'
                              : 'Nenhuma empresa de RH encontrada para o filtro atual.'}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                          {allRhPartners.length === 0
                            ? isEs
                              ? 'Nuestra red de empleabilidad está en homologación activa. Si ya estás tramitando tu Visa y RUT con nosotros, pídenos por WhatsApp el contacto de especialistas en CV chileno, LinkedIn y procesos selectivos.'
                              : 'Nossa rede de empregabilidade passa por homologação contínua. Se você já está organizando seu Visto e RUT, solicite nossa ponte de indicação com especialistas em currículo chileno, entrevistas e recolocação.'
                            : isEs
                              ? 'Limpia el filtro o prueba otro término de búsqueda para ver todas las empresas de RR.HH. disponibles.'
                              : 'Limpe o filtro rápido ou ajuste o termo de busca para visualizar todas as empresas de RH cadastradas.'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {allRhPartners.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRhSearch('');
                              setRhFocus('todos');
                            }}
                            className="px-4 py-2.5 rounded-lg bg-[#070E1C] dark:bg-white text-white dark:text-[#070E1C] text-xs font-semibold"
                          >
                            {isEs ? 'Ver todas las empresas de RR.HH.' : 'Mostrar todas as empresas de RH'}
                          </button>
                        ) : (
                          <a
                            href={buildWhatsAppUrl(
                              empresa.whatsapp,
                              isEs
                                ? '¡Hola! Quisiera solicitar indicación de empresas de RR.HH. y empleabilidad aliadas en Chile como complemento a mi proceso de Visa y RUT.'
                                : 'Olá! Gostaria de solicitar indicação de empresas de RH e recolocação profissional parceiras no Chile como complemento ao meu processo de Visto e RUT.',
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                          >
                            <MessageCircle className="w-4 h-4" />
                            {isEs ? 'Solicitar indicación de RR.HH.' : 'Pedir indicação de RH via WhatsApp'}
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-start gap-2.5 text-xs text-[#4B5563] dark:text-slate-400">
                    <ShieldCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      {isEs
                        ? 'Transparencia de alcance: D&M Integra Chile actúa exclusivamente en inmigración (Visa SERMIG y RUT) y no garantiza empleo ni vivienda. Todas las empresas aliadas operan de forma independiente con contratación directa.'
                        : 'Transparência de escopo: a D&M Integra Chile atua exclusivamente na assessoria de imigração (Visto SERMIG e RUT) e não garante emprego ou moradia. Todos os parceiros operam de forma independente com contratação direta.'}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 3: AI SYNERGY ANALYZER */}
            {ecosystemTab === 'sinergia' && (
              <section id="sinergia-ia">
                <Suspense
                  fallback={
                    <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] p-10 text-center text-xs text-[#4B5563] dark:text-slate-400">
                      {isEs ? 'Cargando analizador de sinergia...' : 'Carregando analisador de sinergia...'}
                    </div>
                  }
                >
                  <PartnerSynergyAnalyzer
                    partnersPublic={partnersPublic}
                    locale={locale}
                    onSelectPartner={(partner) => setSelectedPartner(partner)}
                    onResultChange={(res) => setSynergyResult(res)}
                  />
                </Suspense>
              </section>
            )}
          </div>
        </section>

        {/* 6. SOCIAL PROOF & CLIENT TESTIMONIALS */}
        <section
          id="depoimentos-clientes"
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20"
        >
          <ClientTestimonialsCarousel locale={locale} />
        </section>

        {/* PARTNER DETAIL MODAL */}
        {selectedPartner && (
          <div
            className="fixed inset-0 z-50 bg-[#070B12]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={selectedPartner.nome}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedPartner(null);
            }}
          >
            <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
              {(() => {
                const modalPhoto = resolvePartnerDisplayPhoto(selectedPartner);
                const modalLogo = sanitizePartnerImageUrl(selectedPartner.logoUrl);
                const ModalCatIcon = getCategoryIcon(selectedPartner.categoria);
                const modalSeals = buildPartnerValidationSeals(selectedPartner, locale);
                return (
                  <>
                    {modalPhoto.source !== 'logo' && (
                      <div className="relative h-44 w-full bg-[#070E1C] overflow-hidden">
                        <OptimizedImage
                          src={modalPhoto.url}
                          alt={selectedPartner.nome}
                          sizes="520px"
                          className="w-full h-full object-cover object-top"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#0B1628] via-[#0B1628]/25 to-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(null)}
                          aria-label="Fechar detalhes"
                          className="absolute top-3 right-3 p-1.5 rounded-lg bg-[#070E1C]/80 text-slate-200 hover:text-white transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    )}
                    <div className="bg-[#0B1628] text-white p-6 flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                          {modalLogo ? (
                            <OptimizedImage
                              src={modalLogo}
                              alt={selectedPartner.nome}
                              sizes="48px"
                              containerClassName="relative w-full h-full flex items-center justify-center bg-white"
                              className="max-w-full max-h-full object-contain p-1"
                            />
                          ) : (
                            <ModalCatIcon className="w-5 h-5 text-[#E5C77B]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-semibold text-[#C9A86A]">
                            {translatePartnerCategory(selectedPartner.categoria, locale)} ·{' '}
                            {translatePartnerCountry(selectedPartner.pais, locale)}
                          </p>
                          <h3 className="font-display text-xl font-bold text-white mt-1 leading-snug">
                            {selectedPartner.nome}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-1.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#C9A86A]" />
                              {selectedPartner.cidadeRegiao}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-white">
                              <Star className="w-3.5 h-3.5 fill-[#C9A86A] text-[#C9A86A]" />
                              {Number(selectedPartner.avaliacao || 5).toFixed(1)}/5
                            </span>
                          </div>
                        </div>
                      </div>
                      {modalPhoto.source === 'logo' && (
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(null)}
                          aria-label="Fechar detalhes"
                          className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors shrink-0"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      )}
                    </div>

                    <div className="p-6 space-y-5 text-sm">
                      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                        {modalSeals.map((seal) => (
                          <span
                            key={seal}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6D14] dark:text-[#E5C77B]"
                          >
                            <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                            {seal}
                          </span>
                        ))}
                      </div>

                      <p className="text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {selectedPartner.descricaoPublica}
                      </p>

                      <div className="rounded-xl bg-[#F7F8FA] dark:bg-[#111A2B] border border-[#E5E7EB] dark:border-[#1E293B] p-4 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{isEs ? 'DERIVACIÓN TRANSPARENTE' : 'INDICAÇÃO TRANSPARENTE'}</span>
                        </div>
                        <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
                          {isEs
                            ? 'Este especialista opera de forma independiente. D&M Integra Chile realiza la recomendación y tú contratas directamente sin obligación.'
                            : 'Este profissional ou empresa atua de forma independente. A D&M realiza a indicação qualificada e você negocia e contrata diretamente.'}
                        </p>
                      </div>
                    </div>
                  </>
                );
              })()}

              <div className="px-6 pb-6">
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {selectedPartner.whatsapp && (
                    <a
                      href={buildWhatsAppUrl(selectedPartner.whatsapp, buildReferralMessage(selectedPartner))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1628] dark:bg-white text-white dark:text-[#0B1628] text-xs font-semibold hover:opacity-90 transition-opacity"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {isEs ? 'Contactar por WhatsApp' : 'Falar via indicação D&M'}
                    </a>
                  )}
                  {selectedPartner.whatsapp && (
                    <button
                      type="button"
                      onClick={() => handleCopyText(selectedPartner.whatsapp, 'whatsapp')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:border-[#0B1628] dark:hover:border-white transition-colors"
                    >
                      {copiedId === 'whatsapp' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === 'whatsapp' ? (isEs ? 'Copiado' : 'Copiado') : selectedPartner.whatsapp}
                    </button>
                  )}
                  {(() => {
                    const safeSiteUrl = normalizePartnerExternalUrl(selectedPartner.siteInstagram);
                    if (!safeSiteUrl) return null;
                    return (
                      <a
                        href={safeSiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:border-[#0B1628] dark:hover:border-white transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Website / Instagram
                      </a>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
};
