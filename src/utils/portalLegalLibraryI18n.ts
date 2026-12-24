import { pickLocaleCopy, type SiteLocale } from './i18n';
import type {
  LegalDocKindFilter,
  LegalExpirationFilter,
  LegalFileFormatFilter,
  VisaLibraryGroupId,
} from './legalLibrary';

export interface PortalLegalLibraryCopy {
  kicker: string;
  heading: string;
  subtitle: string;
  tabNorms: (count: number) => string;
  tabGuide: string;
  kpiNorms: string;
  kpiCirculars: string;
  kpiFiltered: string;
  kpiVisaFocus: string;
  visaFocusGeneral: string;
  searchAria: string;
  searchPlaceholder: string;
  clearSearchAria: string;
  fileTypeAria: string;
  fileTypePrefix: string;
  expirationAria: string;
  expirationDateAria: string;
  expirationDateTitle: string;
  visaSelectAria: string;
  allSubcategories: (count: number) => string;
  visaGroupAria: string;
  myVisaBtn: (code: string) => string;
  jurisdictionGroupAria: string;
  jurisdictionAll: string;
  jurisdictionChile: string;
  jurisdictionBrazil: string;
  jurisdictionMercosur: string;
  clearFiltersBtn: string;
  docKindGroupAria: string;
  visaGroups: Record<VisaLibraryGroupId, string>;
  docKinds: Record<LegalDocKindFilter, string>;
  fileFormats: Record<LegalFileFormatFilter, string>;
  expirationFilters: Record<LegalExpirationFilter, string>;
  subcategoryPrefix: string;
  officialSermigPageBtn: string;
  applyInsideLabel: string;
  standardTermLabel: string;
  monthsSuffix: string;
  workAllowedLabel: string;
  leadsToPermanentLabel: string;
  yesLabel: string;
  noLabel: string;
  yesWithMonths: (months: number) => string;
  notDirectLabel: string;
  emptyTitle: string;
  emptySubtitle: string;
  showAllBtn: string;
  scopeLabel: string;
  applicableToLabel: string;
  validityRevisionPrefix: string;
  revisionPrefix: string;
  readGuideBtn: string;
  officialSourceBtn: string;
  portalsTitle: string;
  portalsSubtitle: string;
  openGuideBtn: string;
  accessPortalBtn: string;
  portals: ReadonlyArray<{ nome: string; desc: string; url: string }>;
  guideKicker: string;
  guideHeading: (visaName: string | null) => string;
  guideGeneralSuffix: string;
  guideSubtitle: string;
  backToNormsBtn: string;
  phasePrefix: string;
  practicalTipLabel: string;
  checklistKicker: string;
  checklistHeading: (visaName: string) => string;
  checklistSubtitle: string;
  priorityPrefix: string;
  validityShort: (days: number) => string;
  noShortExpiry: string;
  requiresApostille: string;
  noApostille: string;
  officialTranslationApplies: string;
  translationWaivedMercosur: string;
  noMandatoryTranslation: string;
  howToObtainBtn: string;
  modalCloseAria: string;
  modalPlainLabel: string;
  modalTechSummaryLabel: string;
  modalArticlesLabel: string;
  modalStructuredLabel: string;
  modalFullTextLabel: string;
  modalRelatedVisasLabel: string;
  modalIssuerLabel: string;
  modalReviewedOn: (date: string) => string;
  modalOpenPdfBtn: string;
  modalConsultSourceBtn: string;
  modalCloseBtn: string;
}

const PORTAL_LIB_PT: PortalLegalLibraryCopy = {
  kicker: 'Fontes Oficiais · SERMIG · BCN LeyChile · Planalto · CNJ',
  heading: 'Biblioteca Legal & Guia Procedimental SERMIG',
  subtitle:
    'Busca em tempo real por palavras-chave, tipo de arquivo/documento e data de expiração ou revisão normativa.',
  tabNorms: (count) => `Normas & Circulares (${count})`,
  tabGuide: 'Guia Procedimental SERMIG',
  kpiNorms: 'Normas & Portais',
  kpiCirculars: 'Circulares & Resoluções',
  kpiFiltered: 'Resultados Filtrados',
  kpiVisaFocus: 'Visto em foco',
  visaFocusGeneral: 'Visão Geral',
  searchAria: 'Buscar na Biblioteca Legal por palavras-chave',
  searchPlaceholder: 'Palavras-chave: Ley 21.325, Mercosul, apostila, PDF...',
  clearSearchAria: 'Limpar busca',
  fileTypeAria: 'Filtrar por tipo de arquivo',
  fileTypePrefix: 'Arquivo:',
  expirationAria: 'Filtrar por vigência ou expiração',
  expirationDateAria: 'Filtrar documentos que expiram ou vencem revisão até a data',
  expirationDateTitle: 'Expiração / revisão até esta data',
  visaSelectAria: 'Filtrar por subcategoria específica de visto',
  allSubcategories: (count) => `Todas as subcategorias (${count})`,
  visaGroupAria: 'Filtrar por tipo de visto',
  myVisaBtn: (code) => `Meu Visto (${code})`,
  jurisdictionGroupAria: 'Filtrar por jurisdição da lei',
  jurisdictionAll: 'Todas as jurisdições',
  jurisdictionChile: 'Legislação Chilena',
  jurisdictionBrazil: 'Legislação Brasileira',
  jurisdictionMercosur: 'Acordo Internacional (Mercosul)',
  clearFiltersBtn: 'Limpar filtros',
  docKindGroupAria: 'Filtrar por tipo de documento legal',
  visaGroups: {
    all: 'Todos os Vistos',
    meu_visto: 'Meu Visto',
    mercosul: 'Acordo Mercosul',
    temporal: 'Residência Temporal',
    familiar: 'Reunificação Familiar',
    prorrogacao_definitiva: 'Prorrogação & Definitiva',
    turismo: 'Permanência Transitória',
  },
  docKinds: {
    all: 'Todos os Tipos',
    circulares_sermig: 'Circulares & Resoluções SERMIG',
    guias_portais: 'Guias & Portais Oficiais',
    leis_decretos: 'Leis & Decretos',
    acordos: 'Acordos & Apostila',
  },
  fileFormats: {
    all: 'Todos os Formatos',
    pdf: 'PDF / Anexo Normativo',
    portal_oficial: 'Link / Portal Oficial',
    texto_integral: 'Texto Integral / Artigos',
    circular_resolucao: 'Circular / Resolução',
  },
  expirationFilters: {
    all: 'Qualquer vigência',
    vigente: 'Vigentes',
    expirando_90d: 'Expirando / Revisão em até 90d',
    revisao_pendente: 'A verificar / Revisão pendente',
    expirada_revogada: 'Expiradas, Alteradas ou Revogadas',
  },
  subcategoryPrefix: 'Subcategoria',
  officialSermigPageBtn: 'Página oficial SERMIG',
  applyInsideLabel: 'Pedido dentro do Chile:',
  standardTermLabel: 'Vigência padrão:',
  monthsSuffix: 'meses',
  workAllowedLabel: 'Permite trabalhar:',
  leadsToPermanentLabel: 'Leva à Definitiva:',
  yesLabel: 'Sim',
  noLabel: 'Não',
  yesWithMonths: (m) => `Sim (${m} meses)`,
  notDirectLabel: 'Não direto',
  emptyTitle: 'Nenhuma norma ou documento encontrado para esta combinação',
  emptySubtitle:
    'Tente ajustar o tipo de arquivo, a data de expiração ou buscar por termos mais amplos como "SERMIG", "Mercosul" ou "apostila".',
  showAllBtn: 'Mostrar todo o acervo',
  scopeLabel: 'Escopo:',
  applicableToLabel: 'Aplicável a:',
  validityRevisionPrefix: 'Validade/Revisão:',
  revisionPrefix: 'Revisão:',
  readGuideBtn: 'Ler guia & artigos',
  officialSourceBtn: 'Fonte oficial',
  portalsTitle: 'Portais Oficiais de Consulta Direta',
  portalsSubtitle:
    'Links verificados dos órgãos oficiais no Chile e no Brasil para conferência independente.',
  openGuideBtn: 'Abrir Guia Procedimental',
  accessPortalBtn: 'Acessar portal',
  portals: [
    {
      nome: 'SERMIG — Trámites Digitales (Chile)',
      desc: 'Protocolos, Estampado Electrónico, Prorrogação e Residência Definitiva',
      url: 'https://serviciomigraciones.cl',
    },
    {
      nome: 'BCN LeyChile (Legislação Chilena)',
      desc: 'Texto consolidado da Ley Nº 21.325 e Decretos Supremos 177, 296 e 181',
      url: 'https://www.bcn.cl/leychile',
    },
    {
      nome: 'PDI Chile — Extranjería (Art. 43)',
      desc: 'Registro de visa (30 dias), Certificado de Viajes e controle de fronteira',
      url: 'https://www.pdichile.cl',
    },
    {
      nome: 'Registro Civil Chile',
      desc: 'Cédula de Identidad para Extranjeros (RUT) e ativação de ClaveÚnica',
      url: 'https://www.registrocivil.cl',
    },
    {
      nome: 'SII — Impuestos Internos (Chile)',
      desc: 'Residência tributária (DL Nº 824 Art. 3º) e Acordo Brasil-Chile',
      url: 'https://www.sii.cl',
    },
    {
      nome: 'CNJ — Apostila da Haia (Brasil)',
      desc: 'Resolução CNJ nº 228/2016, cartórios habilitados e validação por QR Code',
      url: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
    },
    {
      nome: 'Polícia Federal (Brasil)',
      desc: 'Certidão de Antecedentes Criminais (validade SERMIG 60 dias)',
      url: 'https://www.gov.br/pf/pt-br/assuntos/antecedentes-criminais',
    },
    {
      nome: 'INSS — Acordos Internacionais (Brasil)',
      desc: 'Acordo Previdenciário Brasil-Chile e Certificado de Deslocamento Temporário',
      url: 'https://www.gov.br/inss/pt-br',
    },
  ],
  guideKicker: 'Fluxo Operacional Oficial',
  guideHeading: (visaName) =>
    visaName ? `Guia Procedimental SERMIG — ${visaName}` : 'Guia Procedimental SERMIG (Fluxo Geral)',
  guideGeneralSuffix: '(Fluxo Geral)',
  guideSubtitle:
    'Roteiro operacional fundamentado na legislação chilena (Ley Nº 21.325 e Decreto Supremo Nº 296/2022) e nos manuais do Servicio Nacional de Migraciones (SERMIG).',
  backToNormsBtn: 'Voltar às normas',
  phasePrefix: 'FASE',
  practicalTipLabel: 'Orientação prática:',
  checklistKicker: 'Checklist Técnico Ordenado',
  checklistHeading: (visaName) => `Documentos de Referência — ${visaName}`,
  checklistSubtitle:
    'Ordem de emissão recomendada para preservar validades curtas (como Antecedentes de 60 dias).',
  priorityPrefix: 'Prioridade',
  validityShort: (days) => `Validade ${days}d`,
  noShortExpiry: 'Sem vencimento curto',
  requiresApostille: 'Exige Apostila',
  noApostille: 'Sem Apostila',
  officialTranslationApplies: 'Tradução oficial aplicável',
  translationWaivedMercosur: 'Dispensa tradução (Dec. 5.852/2006)',
  noMandatoryTranslation: 'Sem tradução obrigatória',
  howToObtainBtn: 'Como obter',
  modalCloseAria: 'Fechar leitura normativa',
  modalPlainLabel: 'Em linguagem simples para o cliente',
  modalTechSummaryLabel: 'Resumo técnico & enquadramento',
  modalArticlesLabel: 'Dispositivos e pontos-chave',
  modalStructuredLabel: 'Detalhamento procedimental e artigos',
  modalFullTextLabel: 'Trecho normativo cadastrado',
  modalRelatedVisasLabel: 'Vistos e fluxos relacionados',
  modalIssuerLabel: 'Órgão:',
  modalReviewedOn: (date) => `Revisado em ${date}`,
  modalOpenPdfBtn: 'Abrir PDF normativo',
  modalConsultSourceBtn: 'Consultar fonte oficial',
  modalCloseBtn: 'Fechar',
};

const PORTAL_LIB_EN: PortalLegalLibraryCopy = {
  kicker: 'Official Sources · SERMIG · BCN LeyChile · Planalto · CNJ',
  heading: 'Legal Library & SERMIG Procedural Guide',
  subtitle:
    'Real-time search by keyword, file/document format, and expiration or regulatory review date.',
  tabNorms: (count) => `Laws & Circulars (${count})`,
  tabGuide: 'SERMIG Procedural Guide',
  kpiNorms: 'Laws & Portals',
  kpiCirculars: 'Circulars & Resolutions',
  kpiFiltered: 'Filtered Results',
  kpiVisaFocus: 'Visa in focus',
  visaFocusGeneral: 'Overview',
  searchAria: 'Search the Legal Library by keywords',
  searchPlaceholder: 'Keywords: Law 21.325, Mercosur, apostille, PDF...',
  clearSearchAria: 'Clear search',
  fileTypeAria: 'Filter by file format',
  fileTypePrefix: 'File:',
  expirationAria: 'Filter by validity or expiration',
  expirationDateAria: 'Filter documents expiring or due for review before date',
  expirationDateTitle: 'Expiration / review up to this date',
  visaSelectAria: 'Filter by specific visa subcategory',
  allSubcategories: (count) => `All subcategories (${count})`,
  visaGroupAria: 'Filter by visa group',
  myVisaBtn: (code) => `My Visa (${code})`,
  jurisdictionGroupAria: 'Filter by legal jurisdiction',
  jurisdictionAll: 'All jurisdictions',
  jurisdictionChile: 'Chilean Law',
  jurisdictionBrazil: 'Brazilian Law',
  jurisdictionMercosur: 'International Treaty (Mercosur)',
  clearFiltersBtn: 'Clear filters',
  docKindGroupAria: 'Filter by legal document type',
  visaGroups: {
    all: 'All Visas',
    meu_visto: 'My Visa',
    mercosul: 'Mercosur Agreement',
    temporal: 'Temporary Residency',
    familiar: 'Family Reunification',
    prorrogacao_definitiva: 'Extension & Permanent',
    turismo: 'Short-Term Stay',
  },
  docKinds: {
    all: 'All Types',
    circulares_sermig: 'SERMIG Circulars & Resolutions',
    guias_portais: 'Official Guides & Portals',
    leis_decretos: 'Laws & Decrees',
    acordos: 'Treaties & Apostille',
  },
  fileFormats: {
    all: 'All Formats',
    pdf: 'PDF / Regulatory Annex',
    portal_oficial: 'Official Link / Portal',
    texto_integral: 'Full Text / Articles',
    circular_resolucao: 'Circular / Resolution',
  },
  expirationFilters: {
    all: 'Any status',
    vigente: 'In force',
    expirando_90d: 'Expiring / Review within 90d',
    revisao_pendente: 'To verify / Review pending',
    expirada_revogada: 'Expired, Amended, or Repealed',
  },
  subcategoryPrefix: 'Subcategory',
  officialSermigPageBtn: 'Official SERMIG page',
  applyInsideLabel: 'Apply inside Chile:',
  standardTermLabel: 'Standard duration:',
  monthsSuffix: 'months',
  workAllowedLabel: 'Work allowed:',
  leadsToPermanentLabel: 'Leads to Permanent:',
  yesLabel: 'Yes',
  noLabel: 'No',
  yesWithMonths: (m) => `Yes (${m} months)`,
  notDirectLabel: 'Not directly',
  emptyTitle: 'No law or document found for this filter combination',
  emptySubtitle:
    'Try adjusting the file format, expiration date, or searching broader terms like "SERMIG", "Mercosur", or "apostille".',
  showAllBtn: 'Show full library',
  scopeLabel: 'Scope:',
  applicableToLabel: 'Applies to:',
  validityRevisionPrefix: 'Validity/Review:',
  revisionPrefix: 'Reviewed:',
  readGuideBtn: 'Read guide & articles',
  officialSourceBtn: 'Official source',
  portalsTitle: 'Direct Official Government Portals',
  portalsSubtitle:
    'Verified links to official agencies in Chile and Brazil for independent reference.',
  openGuideBtn: 'Open Procedural Guide',
  accessPortalBtn: 'Open portal',
  portals: [
    {
      nome: 'SERMIG — Digital Filings (Chile)',
      desc: 'Applications, Estampado Electrónico, Extensions, and Permanent Residency',
      url: 'https://serviciomigraciones.cl',
    },
    {
      nome: 'BCN LeyChile (Chilean Legislation)',
      desc: 'Consolidated text of Law No. 21,325 and Supreme Decrees 177, 296, and 181',
      url: 'https://www.bcn.cl/leychile',
    },
    {
      nome: 'PDI Chile — Immigration (Art. 43)',
      desc: 'Visa registration (30 days), Travel Certificate, and border control',
      url: 'https://www.pdichile.cl',
    },
    {
      nome: 'Registro Civil Chile',
      desc: 'Foreigner National ID (RUT) and ClaveÚnica activation',
      url: 'https://www.registrocivil.cl',
    },
    {
      nome: 'SII — Internal Revenue (Chile)',
      desc: 'Tax residency (DL No. 824 Art. 3) and Brazil–Chile Tax Treaty',
      url: 'https://www.sii.cl',
    },
    {
      nome: 'CNJ — Hague Apostille (Brazil)',
      desc: 'CNJ Resolution 228/2016, authorized notaries, and QR code verification',
      url: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
    },
    {
      nome: 'Federal Police (Brazil)',
      desc: 'Criminal Background Certificate (60-day SERMIG validity)',
      url: 'https://www.gov.br/pf/pt-br/assuntos/antecedentes-criminais',
    },
    {
      nome: 'INSS — International Agreements (Brazil)',
      desc: 'Brazil–Chile Social Security Agreement and Temporary Assignment Certificate',
      url: 'https://www.gov.br/inss/pt-br',
    },
  ],
  guideKicker: 'Official Operational Flow',
  guideHeading: (visaName) =>
    visaName ? `SERMIG Procedural Guide — ${visaName}` : 'SERMIG Procedural Guide (General Flow)',
  guideGeneralSuffix: '(General Flow)',
  guideSubtitle:
    'Step-by-step operational guide based on Chilean law (Law No. 21,325 and Supreme Decree No. 296/2022) and official SERMIG manuals.',
  backToNormsBtn: 'Back to laws',
  phasePrefix: 'PHASE',
  practicalTipLabel: 'Practical guidance:',
  checklistKicker: 'Ordered Technical Checklist',
  checklistHeading: (visaName) => `Reference Documents — ${visaName}`,
  checklistSubtitle:
    'Recommended issuance order to protect short-validity documents (such as 60-day police checks).',
  priorityPrefix: 'Priority',
  validityShort: (days) => `Valid ${days}d`,
  noShortExpiry: 'No short expiry',
  requiresApostille: 'Apostille required',
  noApostille: 'No apostille',
  officialTranslationApplies: 'Official translation applies',
  translationWaivedMercosur: 'Translation waived (Dec. 5,852/2006)',
  noMandatoryTranslation: 'No mandatory translation',
  howToObtainBtn: 'How to obtain',
  modalCloseAria: 'Close legal reader',
  modalPlainLabel: 'In plain language for the client',
  modalTechSummaryLabel: 'Technical summary & framing',
  modalArticlesLabel: 'Key provisions and articles',
  modalStructuredLabel: 'Procedural breakdown and articles',
  modalFullTextLabel: 'Recorded statutory excerpt',
  modalRelatedVisasLabel: 'Related visas and workflows',
  modalIssuerLabel: 'Issuer:',
  modalReviewedOn: (date) => `Reviewed on ${date}`,
  modalOpenPdfBtn: 'Open regulatory PDF',
  modalConsultSourceBtn: 'View official source',
  modalCloseBtn: 'Close',
};

const PORTAL_LIB_ES: PortalLegalLibraryCopy = {
  kicker: 'Fuentes Oficiales · SERMIG · BCN LeyChile · Planalto · CNJ',
  heading: 'Biblioteca Legal y Guía Procedimental SERMIG',
  subtitle:
    'Búsqueda en tiempo real por palabras clave, tipo de archivo/documento y fecha de vencimiento o revisión normativa.',
  tabNorms: (count) => `Normas y Circulares (${count})`,
  tabGuide: 'Guía Procedimental SERMIG',
  kpiNorms: 'Normas y Portales',
  kpiCirculars: 'Circulares y Resoluciones',
  kpiFiltered: 'Resultados Filtrados',
  kpiVisaFocus: 'Visa en foco',
  visaFocusGeneral: 'Vista General',
  searchAria: 'Buscar en la Biblioteca Legal por palabras clave',
  searchPlaceholder: 'Palabras clave: Ley 21.325, Mercosur, apostilla, PDF...',
  clearSearchAria: 'Limpiar búsqueda',
  fileTypeAria: 'Filtrar por tipo de archivo',
  fileTypePrefix: 'Archivo:',
  expirationAria: 'Filtrar por vigencia o vencimiento',
  expirationDateAria: 'Filtrar documentos que vencen o requieren revisión hasta la fecha',
  expirationDateTitle: 'Vencimiento / revisión hasta esta fecha',
  visaSelectAria: 'Filtrar por subcategoría específica de visa',
  allSubcategories: (count) => `Todas las subcategorías (${count})`,
  visaGroupAria: 'Filtrar por tipo de visa',
  myVisaBtn: (code) => `Mi Visa (${code})`,
  jurisdictionGroupAria: 'Filtrar por jurisdicción legal',
  jurisdictionAll: 'Todas las jurisdicciones',
  jurisdictionChile: 'Legislación Chilena',
  jurisdictionBrazil: 'Legislación Brasileña',
  jurisdictionMercosur: 'Acuerdo Internacional (Mercosur)',
  clearFiltersBtn: 'Limpiar filtros',
  docKindGroupAria: 'Filtrar por tipo de documento legal',
  visaGroups: {
    all: 'Todas las Visas',
    meu_visto: 'Mi Visa',
    mercosul: 'Acuerdo Mercosur',
    temporal: 'Residencia Temporal',
    familiar: 'Reunificación Familiar',
    prorrogacao_definitiva: 'Prórroga y Definitiva',
    turismo: 'Permanencia Transitoria',
  },
  docKinds: {
    all: 'Todos los Tipos',
    circulares_sermig: 'Circulares y Resoluciones SERMIG',
    guias_portais: 'Guías y Portales Oficiales',
    leis_decretos: 'Leyes y Decretos',
    acordos: 'Acuerdos y Apostilla',
  },
  fileFormats: {
    all: 'Todos los Formatos',
    pdf: 'PDF / Anexo Normativo',
    portal_oficial: 'Enlace / Portal Oficial',
    texto_integral: 'Texto Integral / Artículos',
    circular_resolucao: 'Circular / Resolución',
  },
  expirationFilters: {
    all: 'Cualquier vigencia',
    vigente: 'Vigentes',
    expirando_90d: 'Por vencer / Revisión en 90d',
    revisao_pendente: 'Por verificar / Revisión pendiente',
    expirada_revogada: 'Vencidas, Modificadas o Derogadas',
  },
  subcategoryPrefix: 'Subcategoría',
  officialSermigPageBtn: 'Página oficial SERMIG',
  applyInsideLabel: 'Postulación dentro de Chile:',
  standardTermLabel: 'Vigencia estándar:',
  monthsSuffix: 'meses',
  workAllowedLabel: 'Permite trabajar:',
  leadsToPermanentLabel: 'Conduce a Definitiva:',
  yesLabel: 'Sí',
  noLabel: 'No',
  yesWithMonths: (m) => `Sí (${m} meses)`,
  notDirectLabel: 'No directo',
  emptyTitle: 'No se encontró ninguna norma o documento para esta combinación',
  emptySubtitle:
    'Prueba ajustar el tipo de archivo, la fecha de vencimiento o buscar términos más amplios como "SERMIG", "Mercosur" o "apostilla".',
  showAllBtn: 'Mostrar todo el acervo',
  scopeLabel: 'Alcance:',
  applicableToLabel: 'Aplicable a:',
  validityRevisionPrefix: 'Vigencia/Revisión:',
  revisionPrefix: 'Revisión:',
  readGuideBtn: 'Leer guía y artículos',
  officialSourceBtn: 'Fuente oficial',
  portalsTitle: 'Portales Oficiales de Consulta Directa',
  portalsSubtitle:
    'Enlaces verificados de organismos oficiales en Chile y Brasil para consulta independiente.',
  openGuideBtn: 'Abrir Guía Procedimental',
  accessPortalBtn: 'Acceder al portal',
  portals: [
    {
      nome: 'SERMIG — Trámites Digitales (Chile)',
      desc: 'Postulaciones, Estampado Electrónico, Prórrogas y Residencia Definitiva',
      url: 'https://serviciomigraciones.cl',
    },
    {
      nome: 'BCN LeyChile (Legislación Chilena)',
      desc: 'Texto consolidado de la Ley Nº 21.325 y Decretos Supremos 177, 296 y 181',
      url: 'https://www.bcn.cl/leychile',
    },
    {
      nome: 'PDI Chile — Extranjería (Art. 43)',
      desc: 'Registro de visa (30 días), Certificado de Viajes y control fronterizo',
      url: 'https://www.pdichile.cl',
    },
    {
      nome: 'Registro Civil Chile',
      desc: 'Cédula de Identidad para Extranjeros (RUT) y activación de ClaveÚnica',
      url: 'https://www.registrocivil.cl',
    },
    {
      nome: 'SII — Impuestos Internos (Chile)',
      desc: 'Residencia tributaria (DL Nº 824 Art. 3º) y Convenio Brasil-Chile',
      url: 'https://www.sii.cl',
    },
    {
      nome: 'CNJ — Apostilla de La Haya (Brasil)',
      desc: 'Resolución CNJ nº 228/2016, notarías habilitadas y validación por código QR',
      url: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
    },
    {
      nome: 'Policía Federal (Brasil)',
      desc: 'Certificado de Antecedentes Penales (vigencia SERMIG 60 días)',
      url: 'https://www.gov.br/pf/pt-br/assuntos/antecedentes-criminais',
    },
    {
      nome: 'INSS — Acuerdos Internacionales (Brasil)',
      desc: 'Acuerdo Previsional Brasil-Chile y Certificado de Desplazamiento Temporal',
      url: 'https://www.gov.br/inss/pt-br',
    },
  ],
  guideKicker: 'Flujo Operacional Oficial',
  guideHeading: (visaName) =>
    visaName ? `Guía Procedimental SERMIG — ${visaName}` : 'Guía Procedimental SERMIG (Flujo General)',
  guideGeneralSuffix: '(Flujo General)',
  guideSubtitle:
    'Guía operativa basada en la legislación chilena (Ley Nº 21.325 y Decreto Supremo Nº 296/2022) y los manuales de SERMIG.',
  backToNormsBtn: 'Volver a las normas',
  phasePrefix: 'FASE',
  practicalTipLabel: 'Orientación práctica:',
  checklistKicker: 'Checklist Técnico Ordenado',
  checklistHeading: (visaName) => `Documentos de Referencia — ${visaName}`,
  checklistSubtitle:
    'Orden de emisión recomendado para preservar vigencias cortas (como antecedentes de 60 días).',
  priorityPrefix: 'Prioridad',
  validityShort: (days) => `Vigencia ${days}d`,
  noShortExpiry: 'Sin vencimiento corto',
  requiresApostille: 'Exige Apostilla',
  noApostille: 'Sin Apostilla',
  officialTranslationApplies: 'Traducción oficial aplicable',
  translationWaivedMercosur: 'Exime traducción (Dec. 5.852/2006)',
  noMandatoryTranslation: 'Sin traducción obligatoria',
  howToObtainBtn: 'Cómo obtener',
  modalCloseAria: 'Cerrar lectura normativa',
  modalPlainLabel: 'En lenguaje simple para el cliente',
  modalTechSummaryLabel: 'Resumen técnico y enmarque',
  modalArticlesLabel: 'Disposiciones y puntos clave',
  modalStructuredLabel: 'Detalle procedimental y artículos',
  modalFullTextLabel: 'Extracto normativo registrado',
  modalRelatedVisasLabel: 'Visas y flujos relacionados',
  modalIssuerLabel: 'Organismo:',
  modalReviewedOn: (date) => `Revisado el ${date}`,
  modalOpenPdfBtn: 'Abrir PDF normativo',
  modalConsultSourceBtn: 'Consultar fuente oficial',
  modalCloseBtn: 'Cerrar',
};

export function getPortalLegalLibraryCopy(locale: SiteLocale): PortalLegalLibraryCopy {
  return pickLocaleCopy(locale, {
    'pt-BR': PORTAL_LIB_PT,
    'en-US': PORTAL_LIB_EN,
    'es-CL': PORTAL_LIB_ES,
  });
}

export function localizeJurisdictionLabel(pais: string | null | undefined, locale: SiteLocale): string {
  const normalized = (pais || '').toLowerCase();
  if (normalized.includes('brasil')) {
    return locale === 'en-US'
      ? 'Brazilian Law'
      : locale === 'es-CL'
        ? 'Legislación Brasileña'
        : 'Legislação Brasileira';
  }
  if (normalized.includes('internacional') || normalized.includes('mercosul')) {
    return locale === 'en-US'
      ? 'International Treaty / Mercosur'
      : locale === 'es-CL'
        ? 'Acuerdo Internacional / Mercosur'
        : 'Acordo Internacional / Mercosul';
  }
  return locale === 'en-US'
    ? 'Chilean Law'
    : locale === 'es-CL'
      ? 'Legislación Chilena'
      : 'Legislação Chilena';
}

export function localizeLegalExpirationLabel(rawLabel: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return rawLabel;
  const isEn = locale === 'en-US';
  const expiredAgo = /Expirad[ao]?\s+h[aá]\s+(\d+)\s*d/i.exec(rawLabel);
  if (expiredAgo) {
    return isEn ? `Expired ${expiredAgo[1]}d ago` : `Vencida hace ${expiredAgo[1]}d`;
  }
  const expiresIn = /Expira\s+em\s+(\d+)\s*d/i.exec(rawLabel);
  if (expiresIn) {
    return isEn ? `Expires in ${expiresIn[1]}d` : `Vence en ${expiresIn[1]}d`;
  }
  const validUntil = /Vigente\s+at[eé]\s+(\d{2}\/\d{2}\/\d{4})/i.exec(rawLabel);
  if (validUntil) {
    return isEn ? `Valid until ${validUntil[1]}` : `Vigente hasta ${validUntil[1]}`;
  }
  if (/Vigente/i.test(rawLabel)) return isEn ? 'In force' : 'Vigente';
  if (/Expirad|Revogad/i.test(rawLabel)) return isEn ? 'Expired / Repealed' : 'Vencida / Derogada';
  if (/Alterad/i.test(rawLabel)) return isEn ? 'Amended' : 'Modificada';
  if (/Revisão pendente|A verificar/i.test(rawLabel)) return isEn ? 'Review pending' : 'Revisión pendiente';
  const expMatch = /(\d+)\s*d/i.exec(rawLabel);
  if (expMatch) {
    return isEn ? `Review in ${expMatch[1]}d` : `Revisión en ${expMatch[1]}d`;
  }
  return rawLabel;
}
