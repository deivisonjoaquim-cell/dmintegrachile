import type { Partner, PartnerPublic } from '../types/domain.ts';
import type { SiteLocale } from './i18n.ts';
import { isRecruitmentPartner, sanitizePartnerImageUrl } from './partnerHelpers.ts';

export interface CuratedTrustedPartnerProfile {
  id: string;
  category: PartnerPublic['categoria'];
  portraitUrl: string;
  portraitAltPt: string;
  portraitAltEs: string;
  sealCodePt: string;
  sealCodeEs: string;
  kickerPt: string;
  kickerEs: string;
  titlePt: string;
  titleEs: string;
  regionPt: string;
  regionEs: string;
  summaryPt: string;
  summaryEs: string;
  bridgeNotePt: string;
  bridgeNoteEs: string;
  validationChecksPt: string[];
  validationChecksEs: string[];
  whatsappTopicPt: string;
  whatsappTopicEs: string;
}

export interface ReferralBridgePillar {
  num: string;
  titlePt: string;
  titleEs: string;
  descPt: string;
  descEs: string;
}

export const PARTNER_PORTRAIT_BY_SPECIALTY = {
  imobiliaria: '/src/assets/images/partner_realtor_santiago_1795859850837.jpg',
  traducao: '/src/assets/images/partner_translator_legal_1795859849850.jpg',
  contabilidade: '/src/assets/images/partner_accountant_spa_1795859851403.jpg',
  advocacia: '/src/assets/images/partner_lawyer_binational_1795859853922.jpg',
  cambio: '/src/assets/images/partner_fx_exchange_chile_1795862396281.jpg',
  rh: '/src/assets/images/partners_executive_santiago_1795383896419.jpg',
} as const;

export interface PartnerStudioPortraitPreset {
  id: string;
  label: string;
  categoryHint: string;
  url: string;
}

export const PARTNER_STUDIO_PORTRAIT_PRESETS: readonly PartnerStudioPortraitPreset[] = [
  {
    id: 'studio_rh',
    label: 'Recrutamento & RH Executivo',
    categoryHint: 'Recrutamento / RH',
    url: PARTNER_PORTRAIT_BY_SPECIALTY.rh,
  },
  {
    id: 'studio_imob',
    label: 'Corretor / Imobiliária Santiago',
    categoryHint: 'Imobiliária',
    url: PARTNER_PORTRAIT_BY_SPECIALTY.imobiliaria,
  },
  {
    id: 'studio_adv',
    label: 'Advocacia Binacional',
    categoryHint: 'Escritório de Advocacia',
    url: PARTNER_PORTRAIT_BY_SPECIALTY.advocacia,
  },
  {
    id: 'studio_cont',
    label: 'Contabilidade & SpA Chile',
    categoryHint: 'Contabilidade / Abertura Empresa',
    url: PARTNER_PORTRAIT_BY_SPECIALTY.contabilidade,
  },
  {
    id: 'studio_trad',
    label: 'Tradução & Documental',
    categoryHint: 'Tradutor Juramentado',
    url: PARTNER_PORTRAIT_BY_SPECIALTY.traducao,
  },
  {
    id: 'studio_cambio',
    label: 'Câmbio & Remessas',
    categoryHint: 'Contabilidade / Abertura Empresa',
    url: PARTNER_PORTRAIT_BY_SPECIALTY.cambio,
  },
] as const;

export const PRESET_VALIDATION_SEALS: readonly string[] = [
  'Selo Curadoria D&M',
  'Ponte de Indicação Direta',
  'Atuação Local no Chile',
  'Atuação Brasil–Chile',
  'Atendimento em Português',
  'Especialista em Recolocação CL',
  'Histórico Comercial Verificado',
  'Contratação 100% Direta',
  'Registro Profissional Ativo',
  'Pronto para Recém-Chegados',
] as const;

export const CURATED_TRUSTED_PARTNER_PROFILES: CuratedTrustedPartnerProfile[] = [
  {
    id: 'parceiro-imobiliario-chile',
    category: 'Imobiliária',
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.imobiliaria,
    portraitAltPt: 'Especialista imobiliária parceira em Santiago do Chile com vista para a Cordilheira',
    portraitAltEs: 'Especialista inmobiliaria aliada en Santiago de Chile con vista a la Cordillera',
    sealCodePt: 'Selo Curadoria D&M · Imobiliário',
    sealCodeEs: 'Sello Curaduría D&M · Inmobiliario',
    kickerPt: 'Indicação Imobiliária Curada',
    kickerEs: 'Derivación Inmobiliaria Curada',
    titlePt: 'Corretores & Imobiliárias de Confiança',
    titleEs: 'Corredores e Inmobiliarias de Confianza',
    regionPt: 'Santiago (Providencia, Las Condes, Ñuñoa) & Regiões',
    regionEs: 'Santiago (Providencia, Las Condes, Ñuñoa) y Regiones',
    summaryPt:
      'Profissionais independentes no mercado imobiliário chileno indicados para orientar busca de apartamentos, visitas e leitura de requisitos locais.',
    summaryEs:
      'Profesionales independientes del mercado inmobiliario chileno recomendados para orientar búsqueda de vivienda, visitas y requisitos locales.',
    bridgeNotePt:
      'Atuamos como ponte de indicação direta para parceiros imobiliários independentes, com análise, visitas e contratação conduzidas diretamente entre cliente e corretor.',
    bridgeNoteEs:
      'Actuamos como puente de derivación directa hacia aliados inmobiliarios independientes, con búsqueda, visitas y contratación directa entre cliente y corredor.',
    validationChecksPt: [
      'Histórico e ética comercial verificados',
      'Experiência real com recém-chegados brasileiros',
      'Contratação e proposta 100% diretas',
    ],
    validationChecksEs: [
      'Historial y ética comercial verificados',
      'Experiencia real con brasileños recién llegados',
      'Contratación y propuesta 100% directas',
    ],
    whatsappTopicPt: 'indicação de parceiro imobiliário de confiança no Chile',
    whatsappTopicEs: 'derivación a un aliado inmobiliario de confianza en Chile',
  },
  {
    id: 'parceiro-traducao-juramentada',
    category: 'Tradutor Juramentado',
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.traducao,
    portraitAltPt: 'Tradutora juramentada parceira conferindo certidões oficiais em escritório',
    portraitAltEs: 'Traductora jurada aliada revisando certificados oficiales en su estudio',
    sealCodePt: 'Selo Curadoria D&M · Documental',
    sealCodeEs: 'Sello Curaduría D&M · Documental',
    kickerPt: 'Documentação & Tradução Oficial',
    kickerEs: 'Documentación y Traducción Oficial',
    titlePt: 'Tradutores Juramentados PT–ES',
    titleEs: 'Traductores Jurados PT–ES',
    regionPt: 'Atendimento Digital Brasil & Chile',
    regionEs: 'Atención Digital Brasil y Chile',
    summaryPt:
      'Tradutores públicos habilitados indicados para tradução juramentada de certidões civis, diplomas, procurações e documentos exigidos.',
    summaryEs:
      'Traductores públicos habilitados recomendados para traducción oficial de certificados civiles, diplomas y documentos exigidos.',
    bridgeNotePt:
      'A D&M orienta quais documentos exigem tradução no seu visto; a contratação do tradutor e o orçamento são feitos diretamente com o profissional.',
    bridgeNoteEs:
      'D&M orienta qué documentos requieren traducción en tu visa; la contratación y el presupuesto se acuerdan directamente con el traductor.',
    validationChecksPt: [
      'Registro oficial em Junta Comercial / credenciamento',
      'Padrão técnico aceito nos trâmites migratórios',
      'Orçamento direto sem intermediários',
    ],
    validationChecksEs: [
      'Registro oficial y habilitación verificada',
      'Estándar técnico aceptado en trámites migratorios',
      'Presupuesto directo sin intermediarios',
    ],
    whatsappTopicPt: 'indicação de tradutor juramentado PT–ES',
    whatsappTopicEs: 'derivación a traductor jurado PT–ES',
  },
  {
    id: 'parceiro-contabilidade-spa',
    category: 'Contabilidade / Abertura Empresa',
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.contabilidade,
    portraitAltPt: 'Contador parceiro em escritório corporativo no centro financeiro de Santiago',
    portraitAltEs: 'Contador aliado en oficina corporativa del distrito financiero de Santiago',
    sealCodePt: 'Selo Curadoria D&M · Tributário',
    sealCodeEs: 'Sello Curaduría D&M · Tributario',
    kickerPt: 'Empresas & Tributação no Chile',
    kickerEs: 'Empresas y Tributación en Chile',
    titlePt: 'Contadores & Especialistas SpA / SII',
    titleEs: 'Contadores y Especialistas SpA / SII',
    regionPt: 'Santiago & Atendimento Remoto Chile',
    regionEs: 'Santiago y Atención Remota Chile',
    summaryPt:
      'Contadores independentes indicados para constituição de empresa (SpA), início de atividades no SII e planejamento fiscal pós-RUT.',
    summaryEs:
      'Contadores independientes recomendados para constitución de empresa (SpA), inicio de actividades en el SII y planificación tributaria.',
    bridgeNotePt:
      'Nossa assessoria encerra no Visto e RUT; para demandas contábeis e empresariais, fazemos a ponte com contadores selecionados.',
    bridgeNoteEs:
      'Nuestra asesoría llega hasta Visa y RUT; para necesidades contables y societarias, hacemos el puente con contadores seleccionados.',
    validationChecksPt: [
      'Atuação regular junto ao SII chileno',
      'Clareza em honorários e obrigações mensais',
      'Vínculo contratual independente da D&M',
    ],
    validationChecksEs: [
      'Práctica regular ante el SII chileno',
      'Claridad en honorarios y obligaciones mensuales',
      'Vínculo contractual independiente de D&M',
    ],
    whatsappTopicPt: 'indicação de contador parceiro no Chile (SpA / SII)',
    whatsappTopicEs: 'derivación a contador aliado en Chile (SpA / SII)',
  },
  {
    id: 'parceiro-advocacia-contratual',
    category: 'Escritório de Advocacia',
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.advocacia,
    portraitAltPt: 'Advogado parceiro binacional em escritório jurídico especializado em contratos',
    portraitAltEs: 'Abogado aliado binacional en estudio jurídico especializado en contratos',
    sealCodePt: 'Selo Curadoria D&M · Jurídico',
    sealCodeEs: 'Sello Curaduría D&M · Legal',
    kickerPt: 'Apoio Jurídico Complementar',
    kickerEs: 'Apoyo Jurídico Complementario',
    titlePt: 'Advocacia Contratual & Patrimonial',
    titleEs: 'Abogacía Contractual y Patrimonial',
    regionPt: 'Brasil & Chile · Atuação Binacional',
    regionEs: 'Brasil y Chile · Práctica Binacional',
    summaryPt:
      'Escritórios independentes indicados para revisão de contratos de locação ou compra, demandas cíveis, societárias ou trabalhistas.',
    summaryEs:
      'Estudios independientes recomendados para revisión de contratos de arriendo o compraventa, asuntos civiles, societarios o laborales.',
    bridgeNotePt:
      'Atuamos como ponte transparente quando surgem demandas jurídicas fora da assessoria administrativa de imigração (SERMIG e RUT).',
    bridgeNoteEs:
      'Actuamos como puente transparente cuando surgen asuntos legales fuera de la asesoría administrativa de inmigración (SERMIG y RUT).',
    validationChecksPt: [
      'Profissionais devidamente habilitados no país de atuação',
      'Análise imparcial de contratos e riscos locais',
      'Atendimento e procuração direta com o escritório',
    ],
    validationChecksEs: [
      'Profesionales debidamente habilitados en su jurisdicción',
      'Revisión imparcial de contratos y riesgos locales',
      'Atención y mandato directo con el estudio',
    ],
    whatsappTopicPt: 'indicação de advogado parceiro para demandas contratuais ou imobiliárias',
    whatsappTopicEs: 'derivación a abogado aliado para contratos o asuntos patrimoniales',
  },
  {
    id: 'parceiro-rh-empregabilidade',
    category: 'Recrutamento / RH',
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.rh,
    portraitAltPt: 'Especialistas de recrutamento e recolocação profissional parceiros em Santiago do Chile',
    portraitAltEs: 'Especialistas de reclutamiento y empleabilidad aliados en Santiago de Chile',
    sealCodePt: 'Selo Curadoria D&M · RH & Carreira',
    sealCodeEs: 'Sello Curaduría D&M · RR.HH. y Carrera',
    kickerPt: 'Empregabilidade & Recolocação no Chile',
    kickerEs: 'Empleabilidad y Recolocación en Chile',
    titlePt: 'Consultorias de RH & Recrutamento Binacional',
    titleEs: 'Consultoras de RR.HH. y Reclutamiento Binacional',
    regionPt: 'Santiago, Regiões & Vagas Remotas',
    regionEs: 'Santiago, Regiones y Vacantes Remotas',
    summaryPt:
      'Empresas de RH, headhunters e especialistas em carreira independentes para adaptação de currículo ao padrão chileno, preparo para entrevistas e conexão com vagas locais.',
    summaryEs:
      'Empresas de RR.HH., headhunters y especialistas de carrera independientes para adaptación de CV al estándar chileno, preparación de entrevistas y conexión con ofertas locales.',
    bridgeNotePt:
      'A D&M cuida exclusivamente do seu Visto e RUT (habilitação legal para trabalhar). Empregabilidade e processos seletivos são conduzidos de forma independente pelas empresas de RH parceiras, sem promessa de contratação garantida.',
    bridgeNoteEs:
      'D&M gestiona exclusivamente tu Visa y RUT (habilitación legal para trabajar). La empleabilidad y selección dependen de forma independiente de las empresas de RR.HH. aliadas, sin promesa de contratación garantizada.',
    validationChecksPt: [
      'Experiência com inserção de profissionais estrangeiros no Chile',
      'Orientação prática para mercado local e entrevistas em espanhol',
      'Vínculo e contratação 100% diretos com a consultoria de RH',
    ],
    validationChecksEs: [
      'Experiencia en inserción de talento extranjero en Chile',
      'Guía práctica para el mercado local y entrevistas laborales',
      'Vínculo y contratación 100% directos con la consultora de RR.HH.',
    ],
    whatsappTopicPt: 'indicação de empresa de RH / recrutamento parceira no Chile',
    whatsappTopicEs: 'derivación a empresa de RR.HH. / reclutamiento aliada en Chile',
  },
];

export const REFERRAL_BRIDGE_PILLARS: ReferralBridgePillar[] = [
  {
    num: '01',
    titlePt: 'Atuação Exclusiva em Imigração',
    titleEs: 'Enfoque Exclusivo en Inmigración',
    descPt:
      'A D&M Integra Chile atua exclusivamente na assessoria migratória: escolha do visto, dossiê documental, protocolo no SERMIG, Estampado Electrónico e emissão da Cédula (RUT).',
    descEs:
      'D&M Integra Chile actúa exclusivamente en asesoría migratoria: elección de visa, expediente documental, postulación SERMIG, Estampado Electrónico y emisión de la Cédula (RUT).',
  },
  {
    num: '02',
    titlePt: 'Serviços Complementares Independentes',
    titleEs: 'Servicios Complementarios Independientes',
    descPt:
      'Imobiliárias, consultorias de RH, tradutores, contadores e advogados atuam com total independência técnica e comercial, seguindo critérios próprios de atendimento e contratação.',
    descEs:
      'Inmobiliarias, consultoras de RR.HH., traductores, contadores y abogados actúan con total independencia técnica y comercial, siguiendo sus propios criterios de atención y contratación.',
  },
  {
    num: '03',
    titlePt: 'Apenas Ponte de Indicação Curada',
    titleEs: 'Solo Puente de Derivación Curada',
    descPt:
      'Para proteger nossos clientes contra golpes ou improvisos, mantemos curadoria prévia de imobiliárias, empresas de RH, tradutores, contadores e advogados e atuamos somente como ponte de contato.',
    descEs:
      'Para proteger a nuestros clientes de estafas o improvisaciones, mantenemos curaduría previa de corredoras, empresas de RR.HH., traductores, contadores y abogados y actuamos únicamente como puente de contacto.',
  },
  {
    num: '04',
    titlePt: 'Contratação Direta e Autonomia Total',
    titleEs: 'Contratación Directa y Autonomía Total',
    descPt:
      'Você negocia valores, prazos e contratos diretamente com o parceiro indicado — com total liberdade para comparar propostas ou contratar qualquer outro prestador do mercado.',
    descEs:
      'Negocias tarifas, plazos y contratos directamente con el profesional recomendado, con libertad total para comparar propuestas o elegir cualquier otro proveedor.',
  },
];

export function resolvePartnerPortrait(category: string): string {
  switch (category) {
    case 'Recrutamento / RH':
      return PARTNER_PORTRAIT_BY_SPECIALTY.rh;
    case 'Imobiliária':
      return PARTNER_PORTRAIT_BY_SPECIALTY.imobiliaria;
    case 'Tradutor Juramentado':
    case 'Cartório / Apostilamento':
      return PARTNER_PORTRAIT_BY_SPECIALTY.traducao;
    case 'Contabilidade / Abertura Empresa':
      return PARTNER_PORTRAIT_BY_SPECIALTY.contabilidade;
    case 'Escritório de Advocacia':
    case 'Seguradora / Saúde':
    case 'Escola / Universidade':
    case 'Despachante':
    default:
      return PARTNER_PORTRAIT_BY_SPECIALTY.advocacia;
  }
}

/**
 * Resolves the authoritative public display photo for a partner:
 * 1. Professional photo configured by the team (`fotoProfissionalUrl`)
 * 2. Brand logo (`logoUrl`)
 * 3. Category studio portrait fallback
 */
export function resolvePartnerDisplayPhoto(
  partner: Pick<Partner | PartnerPublic, 'categoria' | 'fotoProfissionalUrl' | 'logoUrl'>,
): { url: string; source: 'professional' | 'logo' | 'fallback' } {
  const proPhoto = sanitizePartnerImageUrl(partner.fotoProfissionalUrl);
  if (proPhoto) {
    return { url: proPhoto, source: 'professional' };
  }
  const logo = sanitizePartnerImageUrl(partner.logoUrl);
  if (logo) {
    return { url: logo, source: 'logo' };
  }
  return { url: resolvePartnerPortrait(partner.categoria), source: 'fallback' };
}

export function buildPartnerValidationSeals(
  partner: Pick<PartnerPublic, 'categoria' | 'pais' | 'avaliacao' | 'selosValidacao'>,
  locale: SiteLocale = 'pt-BR',
): string[] {
  const customSeals = Array.isArray(partner.selosValidacao)
    ? partner.selosValidacao
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s) => s.length >= 2)
        .slice(0, 6)
    : [];

  if (customSeals.length > 0) {
    return customSeals;
  }

  const isEs = locale === 'es-CL';
  const seals: string[] = [
    isEs ? 'Sello Curaduría D&M' : 'Selo Curadoria D&M',
    isEs ? 'Puente de Indicación Directa' : 'Ponte de Indicação Direta',
  ];
  if (partner.pais === 'Ambos') {
    seals.push(isEs ? 'Cobertura Brasil–Chile' : 'Atuação Brasil–Chile');
  } else if (partner.pais === 'Chile') {
    seals.push(isEs ? 'Especialista Local Chile' : 'Atuação Local no Chile');
  } else {
    seals.push(isEs ? 'Soporte Documental Brasil' : 'Atuação no Brasil');
  }
  return seals;
}

export type RecruitmentFocusFilter =
  | 'todos'
  | 'chile'
  | 'binacional'
  | 'curriculo'
  | 'ti_remoto'
  | 'executivo';

export function filterRecruitmentPartners(
  partners: PartnerPublic[],
  options: {
    search?: string;
    focus?: RecruitmentFocusFilter;
  } = {},
): PartnerPublic[] {
  const q = (options.search || '').trim().toLowerCase();
  const focus = options.focus || 'todos';

  return partners
    .filter((p) => isRecruitmentPartner(p))
    .filter((p) => {
      const sealsText = Array.isArray(p.selosValidacao) ? p.selosValidacao.join(' ') : '';
      const haystack = `${p.nome} ${p.cidadeRegiao} ${p.descricaoPublica} ${p.pais} ${sealsText}`.toLowerCase();

      if (focus === 'chile' && p.pais !== 'Chile' && p.pais !== 'Ambos') return false;
      if (focus === 'binacional' && p.pais !== 'Ambos') return false;
      if (
        focus === 'curriculo' &&
        !/(curr[ií]cul|cv|entrevista|linkedin|recoloca|carreira|carera|empleabilidad)/i.test(haystack)
      ) {
        return false;
      }
      if (
        focus === 'ti_remoto' &&
        !/(ti\b|tech|tecnologia|remoto|remote|software|dados|engenharia|digital)/i.test(haystack)
      ) {
        return false;
      }
      if (
        focus === 'executivo' &&
        !/(executiv|headhunt|lideran|gest[aã]o|s[eê]nior|diretor|corporativ)/i.test(haystack)
      ) {
        return false;
      }

      if (q && !haystack.includes(q)) return false;
      return true;
    })
    .sort((a, b) => {
      const diff = (b.avaliacao || 0) - (a.avaliacao || 0);
      if (diff !== 0) return diff;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
}
