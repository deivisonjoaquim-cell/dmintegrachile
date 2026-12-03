import type { ExtendedToolId } from './breakthroughToolsEngine';

export type ToolPillarId = 'visto_seguranca' | 'destinos_chile' | 'financas_cambio';

export interface ToolPillarMeta {
  id: ToolPillarId;
  order: string;
  labelPt: string;
  labelEs: string;
  summaryPt: string;
  summaryEs: string;
}

export interface ToolCatalogEntry {
  id: ExtendedToolId;
  pillarId: ToolPillarId;
  num: string;
  labelPt: string;
  labelEs: string;
  shortDescPt: string;
  shortDescEs: string;
  nextSuggestedToolId: ExtendedToolId;
}

export const TOOL_PILLARS: ToolPillarMeta[] = [
  {
    id: 'visto_seguranca',
    order: '01',
    labelPt: 'Visto & Segurança Jurídica',
    labelEs: 'Visa y Seguridad Jurídica',
    summaryPt: 'Audite riscos SERMIG, planeje o calendário regressivo e confira documentos + taxas.',
    summaryEs: 'Audita riesgos SERMIG, planifica tu calendario inverso y revisa documentos y tasas.',
  },
  {
    id: 'destinos_chile',
    order: '02',
    labelPt: 'Cidades & Destino',
    labelEs: 'Ciudades y Destino',
    summaryPt: 'Explore as 16 cidades no mapa geográfico ou descubra o Top 3 pelo seu orçamento.',
    summaryEs: 'Explora 16 ciudades en el mapa o descubre tu Top 3 según presupuesto y estilo.',
  },
  {
    id: 'financas_cambio',
    order: '03',
    labelPt: 'Finanças & Câmbio',
    labelEs: 'Finanzas y Cambio',
    summaryPt: 'Calcule o capital total até o 3º mês e teste o poder de compra da sua renda hoje.',
    summaryEs: 'Calcula tu capital total hasta el mes 3 y mide el poder adquisitivo de tu ingreso.',
  },
];

export const TOOLS_CATALOG: ToolCatalogEntry[] = [
  {
    id: 'quiz_visto',
    pillarId: 'visto_seguranca',
    num: '01',
    labelPt: 'Qual Visto Combina Comigo? (45s)',
    labelEs: '¿Qué Visa Combina Conmigo? (45s)',
    shortDescPt: 'Compare 5 vistos lado a lado com prazo e custo',
    shortDescEs: 'Compara 5 visas lado a lado con plazo y costo',
    nextSuggestedToolId: 'radar_risco',
  },
  {
    id: 'radar_risco',
    pillarId: 'visto_seguranca',
    num: '02',
    labelPt: 'Radar Anti-Rejeição SERMIG',
    labelEs: 'Radar Anti-Rechazo SERMIG',
    shortDescPt: 'Auditoria Ley 21.325 + Parecer PDF',
    shortDescEs: 'Auditoría Ley 21.325 + Informe PDF',
    nextSuggestedToolId: 'embarque',
  },
  {
    id: 'embarque',
    pillarId: 'visto_seguranca',
    num: '03',
    labelPt: 'Planejador de Embarque',
    labelEs: 'Planificador de Viaje',
    shortDescPt: 'Calendário reverso mês a mês até o RUT',
    shortDescEs: 'Calendario inverso mes a mes hasta el RUT',
    nextSuggestedToolId: 'checklist',
  },
  {
    id: 'checklist',
    pillarId: 'visto_seguranca',
    num: '04',
    labelPt: 'Checklist & Taxas Oficiais',
    labelEs: 'Checklist y Tasas Oficiales',
    shortDescPt: 'Documentos, apostilas e taxas SERMIG/RUT',
    shortDescEs: 'Documentos, apostillas y tasas SERMIG/RUT',
    nextSuggestedToolId: 'mapa_chile',
  },
  {
    id: 'mapa_chile',
    pillarId: 'destinos_chile',
    num: '05',
    labelPt: 'Mapa do Chile (16 Cidades)',
    labelEs: 'Mapa de Chile (16 Ciudades)',
    shortDescPt: 'Custos, clima e comparador lado a lado',
    shortDescEs: 'Costos, clima y comparador lado a lado',
    nextSuggestedToolId: 'cidades',
  },
  {
    id: 'cidades',
    pillarId: 'destinos_chile',
    num: '06',
    labelPt: 'Descobridor de Cidade Ideal',
    labelEs: 'Descubridor de Ciudad Ideal',
    shortDescPt: 'Top 3 cidades pelo seu orçamento em R$',
    shortDescEs: 'Top 3 ciudades según tu presupuesto',
    nextSuggestedToolId: 'capital_total',
  },
  {
    id: 'capital_total',
    pillarId: 'financas_cambio',
    num: '07',
    labelPt: 'Capital Total & Custo Familiar',
    labelEs: 'Capital Total y Costo Familiar',
    shortDescPt: 'Do zero ao 3º mês + modo família Fonasa/Isapre',
    shortDescEs: 'Del día 0 al mes 3 + modo familiar Fonasa/Isapre',
    nextSuggestedToolId: 'renda',
  },
  {
    id: 'renda',
    pillarId: 'financas_cambio',
    num: '08',
    labelPt: 'Poder de Compra R$ ↔ CLP',
    labelEs: 'Poder Adquisitivo R$ ↔ CLP',
    shortDescPt: 'Quanto sua renda rende no Chile hoje',
    shortDescEs: 'Cuánto rinde tu ingreso en Chile hoy',
    nextSuggestedToolId: 'residencia_fiscal',
  },
  {
    id: 'residencia_fiscal',
    pillarId: 'financas_cambio',
    num: '09',
    labelPt: 'Residência Fiscal BR ↔ CL',
    labelEs: 'Residencia Fiscal BR ↔ CL',
    shortDescPt: 'Regra 183d, isenção 3 anos (DL 824) e Saída Definitiva',
    shortDescEs: 'Regla 183d, exención 3 años (DL 824) y Salida Definitiva',
    nextSuggestedToolId: 'quiz_visto',
  },
];

export const VALID_TOOL_IDS: ExtendedToolId[] = TOOLS_CATALOG.map((item) => item.id);

export function getToolEntry(toolId: ExtendedToolId): ToolCatalogEntry {
  return TOOLS_CATALOG.find((item) => item.id === toolId) || TOOLS_CATALOG[0];
}

export function getToolsByPillar(pillarId: ToolPillarId): ToolCatalogEntry[] {
  return TOOLS_CATALOG.filter((item) => item.pillarId === pillarId);
}
