import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Heart,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Scale,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useFavoritePartners } from '../../hooks/useFavoritePartners';
import type { PartnerCategory, PartnerPublic } from '../../types/domain';
import { buildVipMultiPartnerIntroMessage } from '../../utils/attractionUpgradesEngine';
import { lazyWithRetry } from '../../utils/dynamicImportRecovery';
import { buildWhatsAppUrl } from '../../utils/formatters';
import { pickLocaleCopy } from '../../utils/i18n';
import {
  filterAndSortPublicPartners,
  getPartnerMacroGroupLabel,
  isRecruitmentPartner,
  localizePartnerPublicDescription,
  matchesPartnerMacroGroup,
  normalizePartnerExternalUrl,
  PARTNER_MACRO_GROUPS,
  sanitizePartnerImageUrl,
  translatePartnerCategory,
  translatePartnerCountry,
  type PartnerMacroGroupId,
  type PublicPartnerSort,
} from '../../utils/partnerHelpers';
import {
  buildPartnerPublicShareUrl,
  type ClientDirectorySubTab,
  type ClientDirectoryView,
} from '../../utils/partnerProgramConfig';
import {
  buildPartnerValidationSeals,
  filterRecruitmentPartners,
  resolvePartnerDisplayPhoto,
  type RecruitmentFocusFilter,
} from '../../utils/trustedPartnersShowcase';
import { OptimizedImage } from '../OptimizedImage';
import type { PartnerSynergyResult } from '../PartnerSynergyAnalyzer';
import { getPartnerCategoryIcon } from './PartnerCategoryIcon';

const PartnerGeolocationMap = lazyWithRetry(() =>
  import('../PartnerGeolocationMap').then((m) => ({ default: m.PartnerGeolocationMap })),
);
const PartnerSynergyAnalyzer = lazyWithRetry(() =>
  import('../PartnerSynergyAnalyzer').then((m) => ({ default: m.PartnerSynergyAnalyzer })),
);

const HR_CAREERS_IMAGE = '/src/assets/images/partners_hr_careers_chile_1795948405435.jpg';

interface AccreditedPartnersTabProps {
  subTab: ClientDirectorySubTab;
  onSubTabChange: (tab: ClientDirectorySubTab) => void;
  initialDirectoryView?: ClientDirectoryView;
  initialMacroGroup?: PartnerMacroGroupId | null;
  initialPartnerId?: string | null;
  onConsumeInitialPartnerId?: () => void;
  onOpenApplicationTab: (prefillArea?: PartnerCategory) => void;
}

export const AccreditedPartnersTab: React.FC<AccreditedPartnersTabProps> = ({
  subTab,
  onSubTabChange,
  initialDirectoryView = 'lista',
  initialMacroGroup,
  initialPartnerId,
  onConsumeInitialPartnerId,
  onOpenApplicationTab,
}) => {
  const { partnersPublic, empresa } = useApp();
  const { locale } = useLanguage();

  const [directoryView, setDirectoryView] = useState<ClientDirectoryView>(initialDirectoryView);
  const [search, setSearch] = useState('');
  const [filterPais, setFilterPais] = useState<'Todos' | 'Brasil' | 'Chile' | 'Ambos'>('Todos');
  const [filterMacroGroup, setFilterMacroGroup] = useState<PartnerMacroGroupId>(initialMacroGroup || 'Todos');
  const [onlyWithWhatsapp, setOnlyWithWhatsapp] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const [sortBy, setSortBy] = useState<PublicPartnerSort>('avaliacao');
  const [rhSearch, setRhSearch] = useState('');
  const [rhFocus, setRhFocus] = useState<RecruitmentFocusFilter>('todos');
  const [selectedPartner, setSelectedPartner] = useState<PartnerPublic | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [synergyResult, setSynergyResult] = useState<PartnerSynergyResult | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const { favoriteIds, isFavorite, toggleFavorite, removeFavorite, clearFavorites } = useFavoritePartners();

  const copy = pickLocaleCopy(locale, {
    'pt-BR': {
      referralMessage: (name: string) =>
        `Olá! Recebi a indicação oficial da D&M Integra Chile para falar com ${name}. Gostaria de solicitar informações sobre atendimento.`,
      tabAll: (n: number) => (n > 0 ? `Todos os Parceiros (${n})` : 'Todos os Parceiros'),
      tabHr: (n: number) => (n > 0 ? `Emprego & RH (${n})` : 'Emprego & RH'),
      tabSynergy: 'Qual parceiro preciso? (IA)',
      modesAria: 'Modos de busca de parceiros',
      viewAria: 'Formato de visualização',
      viewList: 'Lista',
      viewMap: 'Ver no Mapa',
      savedTitle: (n: number) => `Sua lista de parceiros salvos (${n})`,
      savedSubtitle:
        'Peça uma apresentação VIP de todos esses parceiros em uma única mensagem no WhatsApp.',
      vipBtn: 'Pedir Apresentação VIP',
      compareBtn: 'Comparar lado a lado',
      copiedLabel: 'Copiado',
      copyListBtn: 'Copiar lista',
      clearBtn: 'Limpar',
      searchPlaceholder: 'Buscar por nome, cidade ou serviço (ex.: moradia, Santiago, tradução)...',
      countryAria: 'Filtrar por país',
      allCountries: 'Todos os países',
      bothCountries: 'Brasil e Chile',
      sortAria: 'Ordenar resultados',
      sortRating: 'Ordenar: Melhor avaliação',
      sortName: 'Ordenar: Nome A–Z',
      onlyWaFilter: 'Com WhatsApp direto',
      onlySavedFilter: (n: number) => `Somente salvos (${n})`,
      clearFilters: 'Limpar filtros',
      emptyCatalogTitle: 'Estamos atualizando a vitrine de parceiros credenciados.',
      emptyCatalogDesc:
        'Precisa de indicação imediata para moradia, tradução, RH ou contabilidade? Fale direto com nossa equipe no WhatsApp.',
      emptyCatalogWa: 'Olá! Gostaria de pedir a indicação de um parceiro credenciado no Chile.',
      emptyCatalogBtn: 'Pedir indicação no WhatsApp',
      loadingMap: 'Carregando mapa interativo no Chile...',
      noResultsTitle: 'Nenhum parceiro encontrado para esses filtros.',
      showAllBtn: 'Ver todos os parceiros',
      showingCount: (shown: number, total: number) => `Mostrando ${shown} de ${total} parceiros`,
      heartTip: 'Clique no coração para montar sua lista VIP',
      transparencyNote:
        'Transparência: a D&M Integra Chile cuida exclusivamente do seu Visto SERMIG e RUT. Os parceiros listados atuam de forma independente e você negocia direto com eles, sem custo adicional.',
      saveTitle: 'Salvar na sua lista',
      unsaveTitle: 'Remover da lista',
      waCardBtn: 'Falar no WhatsApp',
      consultiveReferral: 'Indicação consultiva',
      copyCardLink: 'Copiar link do perfil',
      linkCopied: 'Link copiado',
      viewDetails: 'Ver detalhes →',
      hrEyebrow: 'Emprego & Carreira no Chile',
      hrTitle: 'Empresas de RH & Recolocação Profissional',
      hrDesc:
        'Enquanto cuidamos do seu Visto e RUT, estas empresas independentes ajudam com currículo no padrão chileno, entrevistas e conexão com vagas.',
      hrWaMsg:
        'Olá! Gostaria de solicitar indicação curada de empresas de RH e recolocação profissional parceiras no Chile como complemento ao meu Visto e RUT.',
      hrWaBtn: 'Pedir indicação de RH no WhatsApp',
      hrApplyBtn: 'É empresa de RH? Cadastrar-se →',
      hrImgAlt: 'Consultoria de carreira e recrutamento executivo em Santiago',
      hrSearchAria: 'Buscar empresa de RH',
      hrSearchPlaceholder: 'Buscar por área (TI, engenharia, currículo, entrevistas, Santiago, remoto)...',
      hrQuickFiltersAria: 'Filtros rápidos de empregabilidade',
      hrEmptyNoPartnersTitle: 'Solicite indicação curada de empresas de RH no Chile',
      hrEmptyNoPartnersDesc:
        'Fale no WhatsApp e conectamos você a especialistas em currículo chileno, LinkedIn e recolocação.',
      hrEmptyFilteredTitle: 'Nenhuma empresa de RH encontrada para esse filtro.',
      hrEmptyFilteredDesc: 'Limpe o filtro para ver todas as empresas de RH disponíveis.',
      hrShowAll: 'Mostrar todas',
      hrFallbackWa: 'Olá! Gostaria de solicitar indicação de empresas de RH parceiras no Chile.',
      loadingSynergy: 'Carregando assistente de recomendação...',
      b2bKicker: 'Tem uma empresa?',
      b2bTitle: 'Cadastre sua empresa na nossa rede oficial de parceiros sem mensalidade fixa',
      b2bBtn: 'Quero ser Parceiro',
      closeDetailsAria: 'Fechar detalhes',
      modalTransparencyTitle: 'INDICAÇÃO TRANSPARENTE',
      modalTransparencyDesc:
        'Este profissional ou empresa atua de forma independente. A D&M realiza a indicação qualificada e você negocia e contrata diretamente.',
      modalWaBtn: 'Falar via indicação D&M',
      modalShareBtn: 'Copiar link',
      modalRelatedTitle: 'Outros especialistas na mesma área',
      compareAria: 'Comparar parceiros selecionados',
      compareEyebrow: 'Comparação lado a lado',
      compareTitle: (n: number) => `Comparando ${n} parceiros salvos`,
      compareCloseAria: 'Fechar comparação',
      compareRating: 'Avaliação',
      compareCountry: 'País',
      compareCity: 'Cidade',
      compareFullProfile: 'Ver perfil completo',
      hrChips: {
        todos: 'Todas',
        chile: 'Atuação no Chile',
        binacional: 'Brasil & Chile',
        curriculo: 'Currículo & Entrevistas',
        ti_remoto: 'TI & Remoto',
        executivo: 'Executivo',
      },
    },
    'es-CL': {
      referralMessage: (name: string) =>
        `¡Hola! Recibí la recomendación oficial de D&M Integra Chile para contactar a ${name}. Me gustaría consultar por sus servicios.`,
      tabAll: (n: number) => (n > 0 ? `Todos los Aliados (${n})` : 'Todos los Aliados'),
      tabHr: (n: number) => (n > 0 ? `Empleo y RR.HH. (${n})` : 'Empleo y RR.HH.'),
      tabSynergy: '¿Qué aliado necesito? (IA)',
      modesAria: 'Modos de búsqueda de aliados',
      viewAria: 'Formato de visualización',
      viewList: 'Lista',
      viewMap: 'Ver en Mapa',
      savedTitle: (n: number) => `Tu lista guardada (${n})`,
      savedSubtitle:
        'Solicita una presentación directa de todos estos aliados en un solo mensaje por WhatsApp.',
      vipBtn: 'Pedir Presentación VIP',
      compareBtn: 'Comparar lado a lado',
      copiedLabel: 'Copiado',
      copyListBtn: 'Copiar lista',
      clearBtn: 'Limpiar',
      searchPlaceholder: 'Buscar por nombre, ciudad o servicio (ej.: vivienda, Santiago, traducción)...',
      countryAria: 'Filtrar por país',
      allCountries: 'Todos los países',
      bothCountries: 'Brasil y Chile',
      sortAria: 'Ordenar resultados',
      sortRating: 'Ordenar: Mejor evaluados',
      sortName: 'Ordenar: Nombre A–Z',
      onlyWaFilter: 'Con WhatsApp directo',
      onlySavedFilter: (n: number) => `Solo guardados (${n})`,
      clearFilters: 'Limpiar filtros',
      emptyCatalogTitle: 'Estamos actualizando la vitrina de aliados acreditados.',
      emptyCatalogDesc:
        'Si necesitas una indicación inmediata de vivienda, traducción, RR.HH. o contabilidad, escríbenos por WhatsApp.',
      emptyCatalogWa: '¡Hola! Quisiera solicitar una indicación de aliado acreditado en Chile.',
      emptyCatalogBtn: 'Pedir indicación por WhatsApp',
      loadingMap: 'Cargando mapa interactivo en Chile...',
      noResultsTitle: 'Ningún aliado coincide con los filtros.',
      showAllBtn: 'Mostrar todos',
      showingCount: (shown: number, total: number) => `Mostrando ${shown} de ${total} aliados`,
      heartTip: 'Haz clic en el corazón para armar tu lista VIP',
      transparencyNote:
        'Transparencia: D&M Integra Chile gestiona exclusivamente tu Visa SERMIG y RUT. Los aliados listados operan de forma independiente y negocias directamente con ellos sin costo extra.',
      saveTitle: 'Guardar en tu lista',
      unsaveTitle: 'Quitar de tu lista',
      waCardBtn: 'Hablar por WhatsApp',
      consultiveReferral: 'Indicación directa',
      copyCardLink: 'Copiar enlace del perfil',
      linkCopied: 'Enlace copiado',
      viewDetails: 'Ver perfil →',
      hrEyebrow: 'Empleo y Carrera en Chile',
      hrTitle: 'Consultoras de RR.HH. y Recolocación Profesional',
      hrDesc:
        'Mientras tramitamos tu Visa y RUT, estas consultoras independientes apoyan la adaptación de CV chileno, entrevistas y conexión con vacantes locales.',
      hrWaMsg:
        '¡Hola! Quisiera solicitar indicación curada de empresas de RR.HH. y empleabilidad aliadas en Chile como complemento a mi Visa y RUT.',
      hrWaBtn: 'Pedir indicación de RR.HH.',
      hrApplyBtn: '¿Eres consultora de RR.HH.? Postular →',
      hrImgAlt: 'Asesoría de carrera y reclutamiento ejecutivo en Santiago',
      hrSearchAria: 'Buscar consultora de RR.HH.',
      hrSearchPlaceholder: 'Buscar por especialidad (TI, finanzas, CV, entrevistas, Santiago, remoto)...',
      hrQuickFiltersAria: 'Filtros rápidos de empleabilidad',
      hrEmptyNoPartnersTitle: 'Solicita derivación personalizada a consultoras de RR.HH.',
      hrEmptyNoPartnersDesc:
        'Escríbenos por WhatsApp y te conectamos con especialistas en CV chileno, LinkedIn y procesos selectivos.',
      hrEmptyFilteredTitle: 'Ninguna consultora coincide con el filtro actual.',
      hrEmptyFilteredDesc: 'Limpia el filtro o prueba otro término para ver todas las opciones.',
      hrShowAll: 'Ver todas',
      hrFallbackWa: '¡Hola! Quisiera solicitar indicación de empresas de RR.HH. aliadas en Chile.',
      loadingSynergy: 'Cargando asistente de recomendación...',
      b2bKicker: '¿Tienes una empresa?',
      b2bTitle: 'Integra tu empresa a nuestra red oficial de aliados sin mensualidad fija',
      b2bBtn: 'Quiero ser Aliado',
      closeDetailsAria: 'Cerrar detalles',
      modalTransparencyTitle: 'DERIVACIÓN TRANSPARENTE',
      modalTransparencyDesc:
        'Este especialista opera de forma independiente. D&M Integra Chile realiza la recomendación y tú contratas directamente sin obligación.',
      modalWaBtn: 'Contactar por WhatsApp',
      modalShareBtn: 'Compartir perfil',
      modalRelatedTitle: 'Otros especialistas en la misma área',
      compareAria: 'Comparar aliados seleccionados',
      compareEyebrow: 'Comparación rápida',
      compareTitle: (n: number) => `Comparando ${n} aliados guardados`,
      compareCloseAria: 'Cerrar comparación',
      compareRating: 'Evaluación',
      compareCountry: 'País',
      compareCity: 'Ciudad',
      compareFullProfile: 'Ver perfil completo',
      hrChips: {
        todos: 'Todas',
        chile: 'En Chile',
        binacional: 'Brasil y Chile',
        curriculo: 'CV y Entrevistas',
        ti_remoto: 'TI y Remoto',
        executivo: 'Ejecutivo',
      },
    },
    'en-US': {
      referralMessage: (name: string) =>
        `Hello! I received the official referral from D&M Integra Chile to contact ${name}. I would like to request information about your services.`,
      tabAll: (n: number) => (n > 0 ? `All Partners (${n})` : 'All Partners'),
      tabHr: (n: number) => (n > 0 ? `Jobs & HR (${n})` : 'Jobs & HR'),
      tabSynergy: 'Which partner do I need? (AI)',
      modesAria: 'Partner search modes',
      viewAria: 'View mode',
      viewList: 'List',
      viewMap: 'Map View',
      savedTitle: (n: number) => `Your saved shortlist (${n})`,
      savedSubtitle:
        'Request a VIP introduction to all saved partners in a single WhatsApp message.',
      vipBtn: 'Request VIP Intro',
      compareBtn: 'Compare side by side',
      copiedLabel: 'Copied',
      copyListBtn: 'Copy list',
      clearBtn: 'Clear',
      searchPlaceholder: 'Search by name, city, or service (e.g., housing, Santiago, translation)...',
      countryAria: 'Filter by country',
      allCountries: 'All countries',
      bothCountries: 'Brazil & Chile',
      sortAria: 'Sort results',
      sortRating: 'Sort: Highest rated',
      sortName: 'Sort: Name A–Z',
      onlyWaFilter: 'Direct WhatsApp',
      onlySavedFilter: (n: number) => `Saved only (${n})`,
      clearFilters: 'Clear filters',
      emptyCatalogTitle: 'We are updating our accredited partner showcase.',
      emptyCatalogDesc:
        'Need an immediate referral for housing, translation, HR, or accounting? Reach our team directly on WhatsApp.',
      emptyCatalogWa: 'Hello! I would like to request a referral to an accredited partner in Chile.',
      emptyCatalogBtn: 'Request referral on WhatsApp',
      loadingMap: 'Loading interactive Chile map...',
      noResultsTitle: 'No partners match these filters.',
      showAllBtn: 'Show all partners',
      showingCount: (shown: number, total: number) => `Showing ${shown} of ${total} partners`,
      heartTip: 'Click the heart icon to build your VIP shortlist',
      transparencyNote:
        'Transparency: D&M Integra Chile handles your SERMIG Visa and RUT exclusively. Listed partners operate independently and you negotiate directly with zero markup.',
      saveTitle: 'Save to shortlist',
      unsaveTitle: 'Remove from shortlist',
      waCardBtn: 'Chat on WhatsApp',
      consultiveReferral: 'Curated referral',
      copyCardLink: 'Copy profile link',
      linkCopied: 'Link copied',
      viewDetails: 'View profile →',
      hrEyebrow: 'Jobs & Career in Chile',
      hrTitle: 'HR & Career Placement Consultancies',
      hrDesc:
        'While we handle your Visa and RUT, these independent consultancies support Chilean CV adaptation, interviews, and local job matching.',
      hrWaMsg:
        'Hello! I would like a curated referral to partner HR and career placement consultancies in Chile alongside my Visa & RUT.',
      hrWaBtn: 'Request HR Referral',
      hrApplyBtn: 'Are you an HR firm? Apply →',
      hrImgAlt: 'Executive recruiting and career advisory in Santiago',
      hrSearchAria: 'Search HR consultancy',
      hrSearchPlaceholder: 'Search by specialty (IT, engineering, CV, interviews, Santiago, remote)...',
      hrQuickFiltersAria: 'Quick employability filters',
      hrEmptyNoPartnersTitle: 'Request a tailored HR consultancy referral',
      hrEmptyNoPartnersDesc:
        'Message us on WhatsApp and we will connect you with Chilean CV, LinkedIn, and recruitment specialists.',
      hrEmptyFilteredTitle: 'No HR consultancies match this filter.',
      hrEmptyFilteredDesc: 'Clear the filter to browse all available HR partners.',
      hrShowAll: 'Show all',
      hrFallbackWa: 'Hello! I would like a referral to partner HR consultancies in Chile.',
      loadingSynergy: 'Loading AI recommendation assistant...',
      b2bKicker: 'Do you run a business?',
      b2bTitle: 'Join our official Brazil–Chile partner network with zero monthly fee',
      b2bBtn: 'Become a Partner',
      closeDetailsAria: 'Close details',
      modalTransparencyTitle: 'TRANSPARENT REFERRAL',
      modalTransparencyDesc:
        'This specialist operates independently. D&M provides the curated referral and you hire directly with no obligation.',
      modalWaBtn: 'Contact via WhatsApp',
      modalShareBtn: 'Copy link',
      modalRelatedTitle: 'More specialists in the same area',
      compareAria: 'Compare selected partners',
      compareEyebrow: 'Side-by-side comparison',
      compareTitle: (n: number) => `Comparing ${n} saved partners`,
      compareCloseAria: 'Close comparison',
      compareRating: 'Rating',
      compareCountry: 'Country',
      compareCity: 'City',
      compareFullProfile: 'View full profile',
      hrChips: {
        todos: 'All',
        chile: 'In Chile',
        binacional: 'Brazil & Chile',
        curriculo: 'CV & Interviews',
        ti_remoto: 'IT & Remote',
        executivo: 'Executive',
      },
    },
    'fr-FR': {
      referralMessage: (name: string) =>
        `Bonjour ! J'ai reçu la recommandation officielle de D&M Integra Chile pour contacter ${name}. Je souhaite obtenir des informations sur vos services.`,
      tabAll: (n: number) => (n > 0 ? `Tous les Partenaires (${n})` : 'Tous les Partenaires'),
      tabHr: (n: number) => (n > 0 ? `Emploi & RH (${n})` : 'Emploi & RH'),
      tabSynergy: 'Quel partenaire choisir ? (IA)',
      modesAria: 'Modes de recherche de partenaires',
      viewAria: 'Mode d’affichage',
      viewList: 'Liste',
      viewMap: 'Voir sur la Carte',
      savedTitle: (n: number) => `Votre sélection enregistrée (${n})`,
      savedSubtitle:
        'Demandez une mise en relation VIP avec tous ces partenaires en un seul message WhatsApp.',
      vipBtn: 'Demander une Intro VIP',
      compareBtn: 'Comparer côte à côte',
      copiedLabel: 'Copié',
      copyListBtn: 'Copier la liste',
      clearBtn: 'Effacer',
      searchPlaceholder: 'Rechercher par nom, ville ou service (ex. : logement, Santiago, traduction)...',
      countryAria: 'Filtrer par pays',
      allCountries: 'Tous les pays',
      bothCountries: 'Brésil & Chili',
      sortAria: 'Trier les résultats',
      sortRating: 'Trier : Mieux notés',
      sortName: 'Trier : Nom A–Z',
      onlyWaFilter: 'WhatsApp direct',
      onlySavedFilter: (n: number) => `Enregistrés (${n})`,
      clearFilters: 'Réinitialiser',
      emptyCatalogTitle: 'Nous mettons à jour notre vitrine de partenaires accrédités.',
      emptyCatalogDesc:
        'Besoin d’une recommandation immédiate pour logement, traduction, RH ou comptabilité ? Écrivez-nous sur WhatsApp.',
      emptyCatalogWa: 'Bonjour ! Je souhaite une recommandation de partenaire accrédité au Chili.',
      emptyCatalogBtn: 'Demander sur WhatsApp',
      loadingMap: 'Chargement de la carte interactive du Chili...',
      noResultsTitle: 'Aucun partenaire ne correspond à ces filtres.',
      showAllBtn: 'Voir tous les partenaires',
      showingCount: (shown: number, total: number) => `Affichage de ${shown} sur ${total} partenaires`,
      heartTip: 'Cliquez sur le cœur pour créer votre sélection VIP',
      transparencyNote:
        'Transparence : D&M Integra Chile gère exclusivement votre Visa SERMIG et RUT. Les partenaires opèrent de façon indépendante, sans frais supplémentaires.',
      saveTitle: 'Enregistrer dans votre liste',
      unsaveTitle: 'Retirer de la liste',
      waCardBtn: 'Contacter sur WhatsApp',
      consultiveReferral: 'Recommandation directe',
      copyCardLink: 'Copier le lien du profil',
      linkCopied: 'Lien copié',
      viewDetails: 'Voir le profil →',
      hrEyebrow: 'Emploi & Carrière au Chili',
      hrTitle: 'Cabinets RH & Recrutement Professionnel',
      hrDesc:
        'Pendant le traitement de votre Visa et RUT, ces cabinets indépendants accompagnent votre CV chilien, entretiens et recherche de poste.',
      hrWaMsg:
        'Bonjour ! Je souhaite une recommandation de cabinets RH partenaires au Chili en complément de mon Visa et RUT.',
      hrWaBtn: 'Demander une recommandation RH',
      hrApplyBtn: 'Cabinet RH ? Postuler →',
      hrImgAlt: 'Conseil carrière et recrutement exécutif à Santiago',
      hrSearchAria: 'Rechercher un cabinet RH',
      hrSearchPlaceholder: 'Rechercher par domaine (IT, finance, CV, entretiens, Santiago, télétravail)...',
      hrQuickFiltersAria: 'Filtres rapides employabilité',
      hrEmptyNoPartnersTitle: 'Demandez une orientation personnalisée vers des cabinets RH',
      hrEmptyNoPartnersDesc:
        'Écrivez-nous sur WhatsApp pour être mis en relation avec des spécialistes du marché chilien.',
      hrEmptyFilteredTitle: 'Aucun cabinet RH ne correspond à ce filtre.',
      hrEmptyFilteredDesc: 'Effacez le filtre pour afficher tous les cabinets disponibles.',
      hrShowAll: 'Tout afficher',
      hrFallbackWa: 'Bonjour ! Je souhaite une recommandation de cabinets RH au Chili.',
      loadingSynergy: 'Chargement de l’assistant de recommandation...',
      b2bKicker: 'Vous dirigez une entreprise ?',
      b2bTitle: 'Rejoignez notre réseau officiel de partenaires sans frais mensuels',
      b2bBtn: 'Devenir Partenaire',
      closeDetailsAria: 'Fermer les détails',
      modalTransparencyTitle: 'RECOMMANDATION TRANSPARENTE',
      modalTransparencyDesc:
        'Ce spécialiste opère de manière indépendante. D&M assure la recommandation qualifiée et vous contractualisez directement.',
      modalWaBtn: 'Contacter sur WhatsApp',
      modalShareBtn: 'Copier le lien',
      modalRelatedTitle: 'Autres spécialistes dans le même domaine',
      compareAria: 'Comparer les partenaires sélectionnés',
      compareEyebrow: 'Comparaison côte à côte',
      compareTitle: (n: number) => `Comparaison de ${n} partenaires enregistrés`,
      compareCloseAria: 'Fermer la comparaison',
      compareRating: 'Note',
      compareCountry: 'Pays',
      compareCity: 'Ville',
      compareFullProfile: 'Voir le profil complet',
      hrChips: {
        todos: 'Tous',
        chile: 'Au Chili',
        binacional: 'Brésil & Chili',
        curriculo: 'CV & Entretiens',
        ti_remoto: 'IT & Télétravail',
        executivo: 'Cadres',
      },
    },
    'it-IT': {
      referralMessage: (name: string) =>
        `Buongiorno! Ho ricevuto la segnalazione ufficiale di D&M Integra Chile per contattare ${name}. Vorrei richiedere informazioni sui vostri servizi.`,
      tabAll: (n: number) => (n > 0 ? `Tutti i Partner (${n})` : 'Tutti i Partner'),
      tabHr: (n: number) => (n > 0 ? `Lavoro & HR (${n})` : 'Lavoro & HR'),
      tabSynergy: 'Quale partner mi serve? (IA)',
      modesAria: 'Modalità di ricerca partner',
      viewAria: 'Formato di visualizzazione',
      viewList: 'Lista',
      viewMap: 'Vedi su Mappa',
      savedTitle: (n: number) => `La tua lista salvata (${n})`,
      savedSubtitle:
        'Richiedi una presentazione VIP a tutti questi partner in un unico messaggio WhatsApp.',
      vipBtn: 'Richiedi Presentazione VIP',
      compareBtn: 'Confronta affiancati',
      copiedLabel: 'Copiato',
      copyListBtn: 'Copia lista',
      clearBtn: 'Pulisci',
      searchPlaceholder: 'Cerca per nome, città o servizio (es.: casa, Santiago, traduzione)...',
      countryAria: 'Filtra per paese',
      allCountries: 'Tutti i paesi',
      bothCountries: 'Brasile e Cile',
      sortAria: 'Ordina risultati',
      sortRating: 'Ordina: Migliore valutazione',
      sortName: 'Ordina: Nome A–Z',
      onlyWaFilter: 'WhatsApp diretto',
      onlySavedFilter: (n: number) => `Solo salvati (${n})`,
      clearFilters: 'Azzera filtri',
      emptyCatalogTitle: 'Stiamo aggiornando la vetrina dei partner accreditati.',
      emptyCatalogDesc:
        'Hai bisogno di una segnalazione immediata per casa, traduzioni, HR o contabilità? Scrivici su WhatsApp.',
      emptyCatalogWa: 'Buongiorno! Vorrei richiedere la segnalazione di un partner accreditato in Cile.',
      emptyCatalogBtn: 'Chiedi su WhatsApp',
      loadingMap: 'Caricamento mappa interattiva del Cile...',
      noResultsTitle: 'Nessun partner corrisponde ai filtri.',
      showAllBtn: 'Mostra tutti i partner',
      showingCount: (shown: number, total: number) => `Visualizzati ${shown} di ${total} partner`,
      heartTip: 'Clicca sul cuore per creare la tua lista VIP',
      transparencyNote:
        'Trasparenza: D&M Integra Chile gestisce esclusivamente Visto SERMIG e RUT. I partner elencati operano in autonomia e tratti direttamente senza costi aggiuntivi.',
      saveTitle: 'Salva nella lista',
      unsaveTitle: 'Rimuovi dalla lista',
      waCardBtn: 'Scrivi su WhatsApp',
      consultiveReferral: 'Segnalazione diretta',
      copyCardLink: 'Copia link profilo',
      linkCopied: 'Link copiato',
      viewDetails: 'Vedi profilo →',
      hrEyebrow: 'Lavoro & Carriera in Cile',
      hrTitle: 'Società HR & Ricollocamento Professionale',
      hrDesc:
        'Mentre gestiamo il tuo Visto e RUT, queste società indipendenti supportano CV cileno, colloqui e collegamento con offerte locali.',
      hrWaMsg:
        'Buongiorno! Vorrei una segnalazione qualificata di società HR partner in Cile a supporto del mio Visto e RUT.',
      hrWaBtn: 'Richiedi segnalazione HR',
      hrApplyBtn: 'Sei una società HR? Candidati →',
      hrImgAlt: 'Consulenza carriera e recruiting executive a Santiago',
      hrSearchAria: 'Cerca società HR',
      hrSearchPlaceholder: 'Cerca per settore (IT, ingegneria, CV, colloqui, Santiago, remoto)...',
      hrQuickFiltersAria: 'Filtri rapidi occupabilità',
      hrEmptyNoPartnersTitle: 'Richiedi una segnalazione su misura per società HR',
      hrEmptyNoPartnersDesc:
        'Scrivici su WhatsApp per collegarti con specialisti in CV cileno, LinkedIn e selezione.',
      hrEmptyFilteredTitle: 'Nessuna società HR corrisponde al filtro.',
      hrEmptyFilteredDesc: 'Azzera il filtro per vedere tutte le società HR disponibili.',
      hrShowAll: 'Mostra tutte',
      hrFallbackWa: 'Buongiorno! Vorrei la segnalazione di società HR partner in Cile.',
      loadingSynergy: 'Caricamento assistente di raccomandazione...',
      b2bKicker: 'Hai un’azienda?',
      b2bTitle: 'Inserisci la tua azienda nella rete ufficiale di partner senza canone fisso',
      b2bBtn: 'Diventa Partner',
      closeDetailsAria: 'Chiudi dettagli',
      modalTransparencyTitle: 'SEGNALAZIONE TRASPARENTE',
      modalTransparencyDesc:
        'Questo specialista opera in totale autonomia. D&M fornisce la segnalazione qualificata e tu contratti direttamente.',
      modalWaBtn: 'Contatta su WhatsApp',
      modalShareBtn: 'Copia link',
      modalRelatedTitle: 'Altri specialisti nella stessa area',
      compareAria: 'Confronta partner selezionati',
      compareEyebrow: 'Confronto rapido',
      compareTitle: (n: number) => `Confronto di ${n} partner salvati`,
      compareCloseAria: 'Chiudi confronto',
      compareRating: 'Valutazione',
      compareCountry: 'Paese',
      compareCity: 'Città',
      compareFullProfile: 'Vedi profilo completo',
      hrChips: {
        todos: 'Tutte',
        chile: 'In Cile',
        binacional: 'Brasile e Cile',
        curriculo: 'CV e Colloqui',
        ti_remoto: 'IT e Remoto',
        executivo: 'Executive',
      },
    },
  });

  useEffect(() => {
    setDirectoryView(initialDirectoryView);
  }, [initialDirectoryView]);

  useEffect(() => {
    if (initialMacroGroup) {
      setFilterMacroGroup(initialMacroGroup);
    }
  }, [initialMacroGroup]);

  useEffect(() => {
    if (!initialPartnerId || partnersPublic.length === 0) return;
    const match = partnersPublic.find((p) => p.id === initialPartnerId);
    if (match) {
      setSelectedPartner(match);
      onConsumeInitialPartnerId?.();
    }
  }, [initialPartnerId, partnersPublic, onConsumeInitialPartnerId]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedPartner && !compareOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedPartner) setSelectedPartner(null);
        else if (compareOpen) setCompareOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPartner, compareOpen]);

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

  useEffect(() => {
    if (onlySaved && savedPartners.length === 0) {
      setOnlySaved(false);
    }
  }, [onlySaved, savedPartners.length]);

  const synergyByPartnerId = useMemo(() => {
    const map = new Map<string, { score: number; prioridade: string }>();
    if (!synergyResult) return map;
    for (const rec of synergyResult.recomendacoes) {
      map.set(rec.partnerId, { score: rec.scoreSinergia, prioridade: rec.prioridade });
    }
    return map;
  }, [synergyResult]);

  const allRhPartners = useMemo(
    () => partnersPublic.filter((p) => isRecruitmentPartner(p)),
    [partnersPublic],
  );

  const filteredRhPartners = useMemo(
    () => filterRecruitmentPartners(partnersPublic, { search: rhSearch, focus: rhFocus }),
    [partnersPublic, rhSearch, rhFocus],
  );

  const filteredPartners = useMemo(() => {
    const base = filterAndSortPublicPartners(partnersPublic, {
      search,
      pais: filterPais,
      categoria: 'Todas',
      macroGroup: filterMacroGroup,
      sortBy,
    });
    return base.filter((partner) => {
      if (onlyWithWhatsapp && !partner.whatsapp?.trim()) return false;
      if (onlySaved && !favoriteIds.includes(partner.id)) return false;
      return true;
    });
  }, [partnersPublic, search, filterPais, filterMacroGroup, sortBy, onlyWithWhatsapp, onlySaved, favoriteIds]);

  const relatedPartners = useMemo(() => {
    if (!selectedPartner) return [];
    const selectedMacro =
      PARTNER_MACRO_GROUPS.find(
        (g) => g.id !== 'Todos' && matchesPartnerMacroGroup(selectedPartner.categoria, g.id),
      )?.id || null;
    return partnersPublic
      .filter((p) => {
        if (p.id === selectedPartner.id) return false;
        if (p.categoria === selectedPartner.categoria) return true;
        if (selectedMacro && matchesPartnerMacroGroup(p.categoria, selectedMacro)) return true;
        return false;
      })
      .sort((a, b) => (b.avaliacao || 0) - (a.avaliacao || 0))
      .slice(0, 2);
  }, [selectedPartner, partnersPublic]);

  const hasActiveFilters =
    search.trim() !== '' ||
    filterPais !== 'Todos' ||
    filterMacroGroup !== 'Todos' ||
    onlyWithWhatsapp ||
    onlySaved;

  const resetFilters = () => {
    setSearch('');
    setFilterPais('Todos');
    setFilterMacroGroup('Todos');
    setOnlyWithWhatsapp(false);
    setOnlySaved(false);
    setSortBy('avaliacao');
  };

  const buildReferralMessage = (partner: PartnerPublic): string => copy.referralMessage(partner.nome);

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
        copiedTimerRef.current = null;
      }, 2200);
    } catch {
      // Clipboard unavailable
    }
  };

  const renderPartnerCard = (partner: PartnerPublic, surfaceClass: string) => {
    const CatIcon = getPartnerCategoryIcon(partner.categoria);
    const displayPhoto = resolvePartnerDisplayPhoto(partner);
    const safeLogo = sanitizePartnerImageUrl(partner.logoUrl);
    const fav = isFavorite(partner.id);
    const synergy = synergyByPartnerId.get(partner.id);
    const seals = buildPartnerValidationSeals(partner, locale);
    const shareKey = `card_share_${partner.id}`;

    return (
      <article
        key={partner.id}
        className={`${surfaceClass} border border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/50 dark:hover:border-[#60A5FA]/50 rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-[0_12px_30px_rgba(11,22,40,0.06)] dark:hover:shadow-[0_12px_30px_rgba(0,0,0,0.35)]`}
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
            <button
              type="button"
              onClick={() => toggleFavorite(partner.id)}
              aria-label={fav ? `${copy.unsaveTitle}: ${partner.nome}` : `${copy.saveTitle}: ${partner.nome}`}
              title={fav ? copy.unsaveTitle : copy.saveTitle}
              className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-[#070E1C]/70 hover:bg-[#070E1C]/90 text-white transition-colors"
            >
              <Heart className={`w-4 h-4 ${fav ? 'fill-[#EF4444] text-[#EF4444]' : ''}`} />
            </button>
          </div>

          <div className="p-5 space-y-3">
            <div className="flex items-start gap-3 min-w-0">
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
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] truncate">
                  {translatePartnerCategory(partner.categoria, locale)}
                </p>
                <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white leading-snug line-clamp-2 mt-0.5">
                  {partner.nome}
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B7280] dark:text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1 text-[#0B1628] dark:text-white font-semibold">
                <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706] dark:fill-[#E5C77B] dark:text-[#E5C77B]" />
                {Number(partner.avaliacao || 5).toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{partner.cidadeRegiao || translatePartnerCountry(partner.pais, locale)}</span>
              </span>
              {seals[0] && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#047857] dark:text-emerald-400 font-medium truncate max-w-[170px]">
                    <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{seals[0]}</span>
                  </span>
                </>
              )}
              {synergy && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-[#0F3D91] dark:text-[#E5C77B]">
                    IA {synergy.score}%
                  </span>
                </>
              )}
            </div>

            <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-3">
              {localizePartnerPublicDescription(partner.descricaoPublica, partner.nome, locale)}
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] flex items-center justify-between gap-2 text-xs">
          {partner.whatsapp ? (
            <a
              href={buildWhatsAppUrl(partner.whatsapp, buildReferralMessage(partner))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#047857] dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {copy.waCardBtn}
            </a>
          ) : (
            <span className="text-[#6B7280] dark:text-slate-500 truncate">
              {copy.consultiveReferral}
            </span>
          )}
          <div className="inline-flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                void handleCopyText(buildPartnerPublicShareUrl(window.location.origin, partner.id), shareKey)
              }
              aria-label={`${copy.copyCardLink}: ${partner.nome}`}
              title={copiedId === shareKey ? copy.linkCopied : copy.copyCardLink}
              className="p-1 text-[#6B7280] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white transition-colors"
            >
              {copiedId === shareKey ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSelectedPartner(partner)}
              className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
            >
              {copy.viewDetails}
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-0">
      {/* SINGLE CLEAN TOOLBAR (NO SECOND GIANT HEADER) */}
      <section className="border-b border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4">
          <div
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
            role="tablist"
            aria-label={copy.modesAria}
          >
            {[
              {
                id: 'diretorio' as const,
                label: copy.tabAll(partnersPublic.length),
              },
              {
                id: 'rh' as const,
                label: copy.tabHr(allRhPartners.length),
              },
              {
                id: 'sinergia' as const,
                label: copy.tabSynergy,
                icon: Sparkles,
              },
            ].map((tab) => {
              const active = subTab === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSubTabChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 py-4 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors min-h-[48px] ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#E5C77B] text-[#0B1628] dark:text-white font-semibold'
                      : 'border-transparent text-[#4B5563] dark:text-slate-400 font-medium hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {TabIcon && <TabIcon className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B]" aria-hidden="true" />}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {subTab === 'diretorio' && partnersPublic.length > 0 && (
            <div
              role="group"
              aria-label={copy.viewAria}
              className="inline-flex items-center p-1 rounded-lg bg-[#F3F4F6] dark:bg-[#111C30] border border-[#E5E7EB] dark:border-[#1E293B] my-2"
            >
              <button
                type="button"
                aria-pressed={directoryView === 'lista'}
                onClick={() => setDirectoryView('lista')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  directoryView === 'lista'
                    ? 'bg-white dark:bg-[#1E293B] text-[#0B1628] dark:text-white shadow-xs'
                    : 'text-[#4B5563] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                {copy.viewList}
              </button>
              <button
                type="button"
                aria-pressed={directoryView === 'mapa'}
                onClick={() => setDirectoryView('mapa')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  directoryView === 'mapa'
                    ? 'bg-white dark:bg-[#1E293B] text-[#0B1628] dark:text-white shadow-xs'
                    : 'text-[#4B5563] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                {copy.viewMap}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ACTIVE CLIENT VIEW CONTENT */}
      <div className="bg-white dark:bg-[#0B1220]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 lg:py-10 space-y-8">
          {subTab === 'diretorio' && (
            <div id="diretorio-parceiros" className="scroll-mt-24 space-y-8">
              {/* SAVED PARTNERS / VIP INTRO BAR */}
              {savedPartners.length > 0 && (
                <section
                  id="parceiros-salvos"
                  className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#0B1628] dark:text-white">
                        {copy.savedTitle(savedPartners.length)}
                      </h3>
                      <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
                        {copy.savedSubtitle}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={buildWhatsAppUrl(
                          empresa.whatsapp,
                          buildVipMultiPartnerIntroMessage(savedPartners, locale),
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628] text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        {copy.vipBtn}
                      </a>
                      {savedPartners.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => setCompareOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F3D91]/40 dark:border-[#E5C77B]/45 bg-[#F0F5FF] dark:bg-[#13223A] text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:opacity-90 whitespace-nowrap cursor-pointer"
                        >
                          <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                          {copy.compareBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            buildVipMultiPartnerIntroMessage(savedPartners, locale),
                            'vip_saved_list',
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#1E293B] whitespace-nowrap"
                      >
                        {copiedId === 'vip_saved_list' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            {copy.copiedLabel}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            {copy.copyListBtn}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={clearFavorites}
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#6B7280] hover:text-[#B91C1C] transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {copy.clearBtn}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {savedPartners.map((partner) => (
                      <div
                        key={partner.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#1E293B] text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(partner)}
                          className="font-semibold text-[#0B1628] dark:text-white hover:text-[#0F3D91] dark:hover:text-[#E5C77B]"
                        >
                          {partner.nome}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFavorite(partner.id)}
                          aria-label={`${copy.unsaveTitle}: ${partner.nome}`}
                          className="text-[#6B7280] hover:text-[#B91C1C]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* SINGLE UNIFIED FILTER BAR */}
              {partnersPublic.length > 0 && (
                <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 sm:p-5 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-6 relative">
                      <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={copy.searchPlaceholder}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                      />
                    </div>
                    <select
                      aria-label={copy.countryAria}
                      value={filterPais}
                      onChange={(e) => setFilterPais(e.target.value as typeof filterPais)}
                      className="md:col-span-3 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                    >
                      <option value="Todos">{copy.allCountries}</option>
                      <option value="Chile">Chile</option>
                      <option value="Brasil">{translatePartnerCountry('Brasil', locale)}</option>
                      <option value="Ambos">{copy.bothCountries}</option>
                    </select>
                    <select
                      aria-label={copy.sortAria}
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as PublicPartnerSort)}
                      className="md:col-span-3 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                    >
                      <option value="avaliacao">{copy.sortRating}</option>
                      <option value="nome">{copy.sortName}</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                    <div className="flex flex-wrap items-center gap-2">
                      {PARTNER_MACRO_GROUPS.map((group) => {
                        const count = macroGroupCounts.get(group.id) || 0;
                        if (group.id !== 'Todos' && count === 0) return null;
                        const active = filterMacroGroup === group.id;
                        return (
                          <button
                            key={group.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setFilterMacroGroup(group.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                              active
                                ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628]'
                                : 'bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#24324A] text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                            }`}
                          >
                            {getPartnerMacroGroupLabel(group.id, locale)} ({count})
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={onlyWithWhatsapp}
                        onClick={() => setOnlyWithWhatsapp((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap border ${
                          onlyWithWhatsapp
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white dark:bg-[#151F32] border-[#E5E7EB] dark:border-[#24324A] text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        {copy.onlyWaFilter}
                      </button>

                      {savedPartners.length > 0 && (
                        <button
                          type="button"
                          aria-pressed={onlySaved}
                          onClick={() => setOnlySaved((v) => !v)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums border ${
                            onlySaved
                              ? 'bg-[#0F3D91] text-white border-[#0F3D91]'
                              : 'bg-white dark:bg-[#151F32] border-[#E5E7EB] dark:border-[#24324A] text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${onlySaved ? 'fill-current' : ''}`} aria-hidden="true" />
                          {copy.onlySavedFilter(savedPartners.length)}
                        </button>
                      )}

                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap pl-1"
                        >
                          {copy.clearFilters}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* DIRECTORY CONTENT: LIST OR MAP */}
              {partnersPublic.length === 0 ? (
                <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-10 text-center space-y-3">
                  <p className="text-base font-semibold text-[#0B1628] dark:text-white">
                    {copy.emptyCatalogTitle}
                  </p>
                  <p className="text-sm text-[#4B5563] dark:text-slate-300 max-w-lg mx-auto">
                    {copy.emptyCatalogDesc}
                  </p>
                  <a
                    href={buildWhatsAppUrl(empresa.whatsapp, copy.emptyCatalogWa)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628] text-xs font-bold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {copy.emptyCatalogBtn}
                  </a>
                </div>
              ) : directoryView === 'mapa' ? (
                <div id="mapa-parceiros" className="scroll-mt-24">
                  <Suspense
                    fallback={
                      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] p-12 text-center text-xs font-medium text-[#4B5563] dark:text-slate-300">
                        {copy.loadingMap}
                      </div>
                    }
                  >
                    <PartnerGeolocationMap
                      partners={filteredPartners.length > 0 ? filteredPartners : partnersPublic}
                      locale={locale}
                      externalMacroGroup={filterMacroGroup}
                      onSelectPartner={(partner) => setSelectedPartner(partner)}
                      buildReferralMessage={buildReferralMessage}
                    />
                  </Suspense>
                </div>
              ) : filteredPartners.length === 0 ? (
                <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-10 text-center space-y-3">
                  <p className="text-base font-semibold text-[#0B1628] dark:text-white">
                    {copy.noResultsTitle}
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] dark:bg-white"
                  >
                    {copy.showAllBtn}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-slate-400">
                    <span className="tabular-nums">
                      {copy.showingCount(filteredPartners.length, partnersPublic.length)}
                    </span>
                    <span className="hidden sm:inline">{copy.heartTip}</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredPartners.map((partner) =>
                      renderPartnerCard(partner, 'bg-[#F7F8FA] dark:bg-[#0D1422]'),
                    )}
                  </div>
                </div>
              )}

              {/* SHORT TRANSPARENCY NOTE */}
              <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-start gap-2.5 text-xs text-[#4B5563] dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{copy.transparencyNote}</p>
              </div>
            </div>
          )}

          {subTab === 'rh' && (
            <section
              id="empresas-rh-empregabilidade"
              data-testid="hr-partners-section"
              className="scroll-mt-24 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] overflow-hidden"
            >
              <div className="bg-[#070E1C] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch border-b border-white/10">
                <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                      <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{copy.hrEyebrow}</span>
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                      {copy.hrTitle}
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                      {copy.hrDesc}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <a
                      href={buildWhatsAppUrl(empresa.whatsapp, copy.hrWaMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {copy.hrWaBtn}
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenApplicationTab('Recrutamento / RH')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-[#E5C77B] transition-colors whitespace-nowrap"
                    >
                      {copy.hrApplyBtn}
                    </button>
                  </div>
                </div>

                <div className="hidden lg:block lg:col-span-4 relative">
                  <OptimizedImage
                    src={HR_CAREERS_IMAGE}
                    alt={copy.hrImgAlt}
                    sizes="34vw"
                    containerClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="p-5 sm:p-6 bg-white dark:bg-[#0A111E] border-b border-[#E5E7EB] dark:border-[#1E293B] space-y-4">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={rhSearch}
                      onChange={(e) => setRhSearch(e.target.value)}
                      aria-label={copy.hrSearchAria}
                      placeholder={copy.hrSearchPlaceholder}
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
                      className="px-3.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] whitespace-nowrap"
                    >
                      {copy.clearFilters}
                    </button>
                  )}
                </div>

                <div
                  role="group"
                  aria-label={copy.hrQuickFiltersAria}
                  className="flex flex-wrap items-center gap-2"
                >
                  {(
                    [
                      'todos',
                      'chile',
                      'binacional',
                      'curriculo',
                      'ti_remoto',
                      'executivo',
                    ] as const
                  ).map((chipId) => {
                    const active = rhFocus === chipId;
                    return (
                      <button
                        key={chipId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRhFocus(chipId)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#070E1C] dark:border-[#E5C77B]'
                            : 'bg-[#F7F8FA] dark:bg-[#111C30] text-[#374151] dark:text-slate-300 border-[#D1D5DB] dark:border-[#24324A] hover:border-[#0F3D91]'
                        }`}
                      >
                        {copy.hrChips[chipId]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-6">
                {filteredRhPartners.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredRhPartners.map((partner) =>
                      renderPartnerCard(partner, 'bg-white dark:bg-[#0A111E]'),
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#24324A] bg-white dark:bg-[#0A111E] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-1.5 max-w-2xl">
                      <p className="text-sm font-bold text-[#0B1628] dark:text-white">
                        {allRhPartners.length === 0
                          ? copy.hrEmptyNoPartnersTitle
                          : copy.hrEmptyFilteredTitle}
                      </p>
                      <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {allRhPartners.length === 0
                          ? copy.hrEmptyNoPartnersDesc
                          : copy.hrEmptyFilteredDesc}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {allRhPartners.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRhSearch('');
                            setRhFocus('todos');
                          }}
                          className="px-4 py-2.5 rounded-lg bg-[#070E1C] dark:bg-white text-white dark:text-[#070E1C] text-xs font-semibold"
                        >
                          {copy.hrShowAll}
                        </button>
                      ) : (
                        <a
                          href={buildWhatsAppUrl(empresa.whatsapp, copy.hrFallbackWa)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                        >
                          <MessageCircle className="w-4 h-4" />
                          {copy.emptyCatalogBtn}
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {subTab === 'sinergia' && (
            <section id="sinergia-ia">
              <Suspense
                fallback={
                  <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] p-10 text-center text-xs text-[#4B5563] dark:text-slate-400">
                    {copy.loadingSynergy}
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
      </div>

      {/* COMPACT B2B SWITCH BANNER */}
      <section
        data-testid="partner-b2b-redirect-banner"
        className="border-t border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#070B12]"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10">
          <div className="rounded-2xl bg-[#070E1C] text-white p-6 sm:p-8 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.b2bKicker}</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                {copy.b2bTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onOpenApplicationTab()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-sm font-bold transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {copy.b2bBtn}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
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
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            {(() => {
              const modalPhoto = resolvePartnerDisplayPhoto(selectedPartner);
              const modalLogo = sanitizePartnerImageUrl(selectedPartner.logoUrl);
              const ModalCatIcon = getPartnerCategoryIcon(selectedPartner.categoria);
              const modalSeals = buildPartnerValidationSeals(selectedPartner, locale);
              const modalFav = isFavorite(selectedPartner.id);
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
                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(selectedPartner.id)}
                          aria-label={modalFav ? copy.unsaveTitle : copy.saveTitle}
                          title={modalFav ? copy.unsaveTitle : copy.saveTitle}
                          className="p-1.5 rounded-lg bg-[#070E1C]/80 text-slate-200 hover:text-white transition-colors"
                        >
                          <Heart className={`w-4 h-4 ${modalFav ? 'fill-[#EF4444] text-[#EF4444]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(null)}
                          aria-label={copy.closeDetailsAria}
                          className="p-1.5 rounded-lg bg-[#070E1C]/80 text-slate-200 hover:text-white transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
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
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(selectedPartner.id)}
                          aria-label={modalFav ? copy.unsaveTitle : copy.saveTitle}
                          className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                        >
                          <Heart className={`w-4 h-4 ${modalFav ? 'fill-[#EF4444] text-[#EF4444]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(null)}
                          aria-label={copy.closeDetailsAria}
                          className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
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
                      {localizePartnerPublicDescription(selectedPartner.descricaoPublica, selectedPartner.nome, locale)}
                    </p>

                    <div className="rounded-xl bg-[#F7F8FA] dark:bg-[#111A2B] border border-[#E5E7EB] dark:border-[#1E293B] p-4 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{copy.modalTransparencyTitle}</span>
                      </div>
                      <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {copy.modalTransparencyDesc}
                      </p>
                    </div>
                  </div>
                </>
              );
            })()}

            <div className="px-6 pb-6 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {selectedPartner.whatsapp && (
                  <a
                    href={buildWhatsAppUrl(selectedPartner.whatsapp, buildReferralMessage(selectedPartner))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1628] dark:bg-white text-white dark:text-[#0B1628] text-xs font-semibold hover:opacity-90 transition-opacity"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {copy.modalWaBtn}
                  </a>
                )}
                {selectedPartner.whatsapp && (
                  <button
                    type="button"
                    onClick={() => void handleCopyText(selectedPartner.whatsapp, 'whatsapp')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:border-[#0B1628] dark:hover:border-white transition-colors"
                  >
                    {copiedId === 'whatsapp' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === 'whatsapp' ? copy.copiedLabel : selectedPartner.whatsapp}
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
                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = buildPartnerPublicShareUrl(window.location.origin, selectedPartner.id);
                    void handleCopyText(shareUrl, `share_${selectedPartner.id}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:border-[#0B1628] dark:hover:border-white transition-colors"
                >
                  {copiedId === `share_${selectedPartner.id}` ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      {copy.linkCopied}
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      {copy.modalShareBtn}
                    </>
                  )}
                </button>
              </div>

              {relatedPartners.length > 0 && (
                <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B7280] dark:text-slate-400">
                    {copy.modalRelatedTitle}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {relatedPartners.map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setSelectedPartner(rel)}
                        className="text-left p-3 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#111A2B] hover:border-[#0F3D91] dark:hover:border-[#E5C77B] transition-colors"
                      >
                        <p className="text-xs font-bold text-[#0B1628] dark:text-white truncate">
                          {rel.nome}
                        </p>
                        <p className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5 truncate tabular-nums">
                          {Number(rel.avaliacao || 5).toFixed(1)} ★ · {rel.cidadeRegiao || translatePartnerCountry(rel.pais, locale)}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SIDE-BY-SIDE PARTNER COMPARISON MODAL */}
      {compareOpen && savedPartners.length >= 2 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={copy.compareAria}
          className="fixed inset-0 z-50 bg-[#070E1C]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCompareOpen(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#0D1422]/95 backdrop-blur border-b border-[#E5E7EB] dark:border-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F3D91] dark:text-[#E5C77B]">
                  {copy.compareEyebrow}
                </p>
                <h3 className="font-display text-lg font-bold text-[#0B1628] dark:text-white">
                  {copy.compareTitle(Math.min(savedPartners.length, 3))}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label={copy.compareCloseAria}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              {savedPartners.slice(0, 3).map((partner) => (
                <div
                  key={partner.id}
                  className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0A111F] p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div>
                      <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                        {translatePartnerCategory(partner.categoria, locale)}
                      </p>
                      <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white mt-0.5">
                        {partner.nome}
                      </h4>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800 pt-3">
                      <p className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">{copy.compareRating}</span>
                        <span className="font-semibold text-[#0B1628] dark:text-white tabular-nums inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706] dark:fill-[#E5C77B] dark:text-[#E5C77B]" />
                          {Number(partner.avaliacao || 5).toFixed(1)}/5
                        </span>
                      </p>
                      <p className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">{copy.compareCountry}</span>
                        <span className="font-medium text-[#0B1628] dark:text-white">
                          {translatePartnerCountry(partner.pais, locale)}
                        </span>
                      </p>
                      <p className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">{copy.compareCity}</span>
                        <span className="font-medium text-[#0B1628] dark:text-white text-right truncate">
                          {partner.cidadeRegiao || 'Chile / Online'}
                        </span>
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-3">
                      {localizePartnerPublicDescription(partner.descricaoPublica, partner.nome, locale)}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {partner.whatsapp && (
                      <a
                        href={buildWhatsAppUrl(partner.whatsapp, buildReferralMessage(partner))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-90"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {copy.modalWaBtn}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCompareOpen(false);
                        setSelectedPartner(partner);
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                    >
                      {copy.compareFullProfile}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
