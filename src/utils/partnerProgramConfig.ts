import type { CurrencyCode, PartnerCategory } from '../types/domain';
import { PARTNER_MACRO_GROUPS, type PartnerMacroGroupId } from './partnerHelpers';

export type PartnerMainTab = 'credenciados' | 'candidatura';
export type ClientDirectorySubTab = 'diretorio' | 'rh' | 'sinergia';

export interface DemandAreaConfig {
  category: PartnerCategory;
  defaultPais: 'Brasil' | 'Chile' | 'Ambos';
  defaultMoeda: CurrencyCode;
  demandPt: string;
  demandEs: string;
  stagePt: string;
  stageEs: string;
  journeyPhase: 1 | 2 | 3;
}

export const HIGH_DEMAND_AREAS: readonly DemandAreaConfig[] = [
  {
    category: 'Imobiliária',
    defaultPais: 'Chile',
    defaultMoeda: 'CLP',
    demandPt:
      'Receba famílias e executivos brasileiros com visto em andamento buscando locação segura ou compra em Santiago e regiões.',
    demandEs:
      'Recibe familias y ejecutivos brasileños con visa en curso buscando arriendo seguro o compra en Santiago y regiones.',
    stagePt: 'Chegada · Moradia no Chile',
    stageEs: 'Llegada · Vivienda en Chile',
    journeyPhase: 2,
  },
  {
    category: 'Recrutamento / RH',
    defaultPais: 'Chile',
    defaultMoeda: 'CLP',
    demandPt:
      'Conecte-se a profissionais qualificados em processo de Visto e RUT que precisam de recolocação, CV chileno e entrevistas.',
    demandEs:
      'Conecta con profesionales calificados en trámite de Visa y RUT que buscan colocación, CV chileno y entrevistas.',
    stagePt: 'Empregabilidade · RH',
    stageEs: 'Empleabilidad · RR.HH.',
    journeyPhase: 3,
  },
  {
    category: 'Tradutor Juramentado',
    defaultPais: 'Brasil',
    defaultMoeda: 'BRL',
    demandPt:
      'Fluxo constante de certidões civis, diplomas e antecedentes criminais com prazo definido antes do protocolo SERMIG.',
    demandEs:
      'Flujo constante de actas civiles, diplomas y antecedentes con plazos definidos antes del trámite SERMIG.',
    stagePt: 'Pré-embarque · Brasil',
    stageEs: 'Pre-embarque · Brasil',
    journeyPhase: 1,
  },
  {
    category: 'Cartório / Apostilamento',
    defaultPais: 'Brasil',
    defaultMoeda: 'BRL',
    demandPt:
      'Demanda recorrente de segundas vias atualizadas e Apostila de Haia com despacho rápido para dossiês familiares.',
    demandEs:
      'Demanda recurrente de certificados actualizados y Apostilla de La Haya con despacho ágil para expedientes familiares.',
    stagePt: 'Documentação · Haia',
    stageEs: 'Documentación · Haya',
    journeyPhase: 1,
  },
  {
    category: 'Contabilidade / Abertura Empresa',
    defaultPais: 'Chile',
    defaultMoeda: 'CLP',
    demandPt:
      'Empreendedores e investidores brasileiros estruturando SpA, RUT empresarial, início de atividades no SII e tributação.',
    demandEs:
      'Emprendedores e inversionistas brasileños constituyendo SpA, RUT empresarial, inicio de actividades SII y tributación.',
    stagePt: 'Negócios · SII Chile',
    stageEs: 'Negocios · SII Chile',
    journeyPhase: 3,
  },
  {
    category: 'Escritório de Advocacia',
    defaultPais: 'Ambos',
    defaultMoeda: 'USD',
    demandPt:
      'Casos empresariais e patrimoniais que exigem contratos internacionais, estrutura societária ou apoio jurídico binacional.',
    demandEs:
      'Casos corporativos y patrimoniales que requieren contratos internacionales, estructuración societaria o respaldo binacional.',
    stagePt: 'Jurídico · Binacional',
    stageEs: 'Legal · Binacional',
    journeyPhase: 3,
  },
  {
    category: 'Seguradora / Saúde',
    defaultPais: 'Ambos',
    defaultMoeda: 'CLP',
    demandPt:
      'Famílias em mudança contratando seguro viagem internacional, planos Isapre, proteção residencial e cobertura médica.',
    demandEs:
      'Familias en traslado contratando seguro de viaje internacional, planes Isapre, seguros de hogar y cobertura médica.',
    stagePt: 'Proteção · Saúde',
    stageEs: 'Protección · Salud',
    journeyPhase: 2,
  },
  {
    category: 'Escola / Universidade',
    defaultPais: 'Chile',
    defaultMoeda: 'CLP',
    demandPt:
      'Pais brasileiros buscando matrícula bilíngue para filhos, cursos de espanhol e programas de pós-graduação no Chile.',
    demandEs:
      'Padres brasileños buscando matrícula bilingüe para hijos, cursos de español y programas de posgrado en Chile.',
    stagePt: 'Educação · Família',
    stageEs: 'Educación · Familia',
    journeyPhase: 2,
  },
  {
    category: 'Despachante',
    defaultPais: 'Ambos',
    defaultMoeda: 'CLP',
    demandPt:
      'Clientes precisando de apoio operacional presencial, pet relocation, trâmites veiculares e logística documental.',
    demandEs:
      'Clientes que requieren soporte operativo presencial, traslado de mascotas, trámites vehiculares y logística.',
    stagePt: 'Apoio Local · Operação',
    stageEs: 'Operativo · Relocation',
    journeyPhase: 2,
  },
] as const;

export function resolveDemandAreaFromParam(rawArea: string | null | undefined): DemandAreaConfig | null {
  if (!rawArea) return null;
  const normalized = rawArea.trim().toLowerCase();
  if (!normalized) return null;
  return (
    HIGH_DEMAND_AREAS.find((area) => area.category.toLowerCase() === normalized) ||
    HIGH_DEMAND_AREAS.find((area) => area.category.toLowerCase().includes(normalized)) ||
    null
  );
}

export type ClientDirectoryView = 'lista' | 'mapa';

export interface PartnerQueryIntent {
  mainTab: PartnerMainTab;
  targetArea: PartnerCategory | null;
  subTab: ClientDirectorySubTab;
  directoryView: ClientDirectoryView;
  macroGroup: PartnerMacroGroupId | null;
  partnerId: string | null;
  scrollTargetId: string | null;
}

export function buildPartnerPublicShareUrl(origin: string, partnerId: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const encodedId = encodeURIComponent(partnerId.trim());
  return `${cleanOrigin}/parceiros?parceiro=${encodedId}`;
}

/**
 * Resolves deep-link query params & hash fragments into the appropriate
 * primary tab (`credenciados` vs `candidatura`) and inner section/filters.
 */
export function resolvePartnerQueryIntent(
  search: string,
  hash = '',
  defaultMainTab: PartnerMainTab = 'credenciados',
): PartnerQueryIntent {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const secao = params.get('secao');
  const aba = params.get('aba');
  const macroParam = params.get('macro');
  const partnerIdParam = params.get('parceiro')?.trim() || null;
  const areaParam = resolveDemandAreaFromParam(params.get('area'));

  if (
    defaultMainTab === 'candidatura' ||
    secao === 'seja-parceiro' ||
    aba === 'candidatura' ||
    hash === '#seja-parceiro-form'
  ) {
    return {
      mainTab: 'candidatura',
      targetArea: areaParam?.category || null,
      subTab: 'diretorio',
      directoryView: 'lista',
      macroGroup: null,
      partnerId: null,
      scrollTargetId: areaParam || secao === 'seja-parceiro' ? 'seja-parceiro-form' : null,
    };
  }

  if (partnerIdParam) {
    return {
      mainTab: 'credenciados',
      targetArea: null,
      subTab: 'diretorio',
      directoryView: 'lista',
      macroGroup: null,
      partnerId: partnerIdParam,
      scrollTargetId: 'parceiros-conteudo',
    };
  }

  if (macroParam && PARTNER_MACRO_GROUPS.some((g) => g.id === macroParam)) {
    return {
      mainTab: 'credenciados',
      targetArea: null,
      subTab: 'diretorio',
      directoryView: 'lista',
      macroGroup: macroParam as PartnerMacroGroupId,
      partnerId: null,
      scrollTargetId: 'parceiros-conteudo',
    };
  }

  if (secao === 'rh') {
    return {
      mainTab: 'credenciados',
      targetArea: null,
      subTab: 'rh',
      directoryView: 'lista',
      macroGroup: null,
      partnerId: null,
      scrollTargetId: 'parceiros-conteudo',
    };
  }

  if (secao === 'sinergia') {
    return {
      mainTab: 'credenciados',
      targetArea: null,
      subTab: 'sinergia',
      directoryView: 'lista',
      macroGroup: null,
      partnerId: null,
      scrollTargetId: 'parceiros-conteudo',
    };
  }

  if (secao === 'mapa' || hash === '#mapa-parceiros') {
    return {
      mainTab: 'credenciados',
      targetArea: null,
      subTab: 'diretorio',
      directoryView: 'mapa',
      macroGroup: null,
      partnerId: null,
      scrollTargetId: 'mapa-parceiros',
    };
  }

  return {
    mainTab: 'credenciados',
    targetArea: null,
    subTab: 'diretorio',
    directoryView: 'lista',
    macroGroup: null,
    partnerId: null,
    scrollTargetId: null,
  };
}
