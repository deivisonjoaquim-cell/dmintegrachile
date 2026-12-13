import type { ExtendedToolId } from './breakthroughToolsEngine';
import type { SiteLocale } from './i18n';

export type ToolPillarId = 'visto_seguranca' | 'destinos_chile' | 'financas_cambio';

export interface ToolPillarMeta {
  id: ToolPillarId;
  order: string;
  labelPt: string;
  labelEs: string;
  labelEn: string;
  labelFr: string;
  labelIt: string;
  summaryPt: string;
  summaryEs: string;
  summaryEn: string;
  summaryFr: string;
  summaryIt: string;
}

export interface ToolCatalogEntry {
  id: ExtendedToolId;
  pillarId: ToolPillarId;
  num: string;
  labelPt: string;
  labelEs: string;
  labelEn: string;
  labelFr: string;
  labelIt: string;
  shortDescPt: string;
  shortDescEs: string;
  shortDescEn: string;
  shortDescFr: string;
  shortDescIt: string;
  nextSuggestedToolId: ExtendedToolId;
}

export const TOOL_PILLARS: ToolPillarMeta[] = [
  {
    id: 'visto_seguranca',
    order: '01',
    labelPt: 'Visto & Segurança Jurídica',
    labelEs: 'Visa y Seguridad Jurídica',
    labelEn: 'Visa & Legal Security',
    labelFr: 'Visa & Sécurité Juridique',
    labelIt: 'Visto e Sicurezza Giuridica',
    summaryPt: 'Audite riscos SERMIG, planeje o calendário regressivo e confira documentos + taxas.',
    summaryEs: 'Audita riesgos SERMIG, planifica tu calendario inverso y revisa documentos y tasas.',
    summaryEn: 'Audit SERMIG risks, map your reverse timeline, and review documents and fees.',
    summaryFr: 'Auditez les risques SERMIG, planifiez votre rétroplanning et vérifiez documents et taxes.',
    summaryIt: 'Verifica i rischi SERMIG, pianifica la tabella di marcia e controlla documenti e tariffe.',
  },
  {
    id: 'destinos_chile',
    order: '02',
    labelPt: 'Cidades & Destino',
    labelEs: 'Ciudades y Destino',
    labelEn: 'Cities & Destinations',
    labelFr: 'Villes & Destinations',
    labelIt: 'Città e Destinazioni',
    summaryPt: 'Explore as 27 cidades nas 16 regiões no mapa ou descubra o Top 3 pelo seu orçamento.',
    summaryEs: 'Explora 27 ciudades en las 16 regiones del mapa o descubre tu Top 3 según presupuesto.',
    summaryEn: 'Explore 27 Chilean cities across all 16 regions on the map or find your Top 3 by budget.',
    summaryFr: 'Explorez 27 villes dans les 16 régions sur la carte ou trouvez votre Top 3 selon votre budget.',
    summaryIt: 'Esplora 27 città nelle 16 regioni sulla mappa o scopri la tua Top 3 in base al budget.',
  },
  {
    id: 'financas_cambio',
    order: '03',
    labelPt: 'Finanças & Câmbio',
    labelEs: 'Finanzas y Cambio',
    labelEn: 'Finance & Exchange',
    labelFr: 'Finances & Change',
    labelIt: 'Finanza e Cambio',
    summaryPt: 'Calcule o capital total até o 3º mês e teste o poder de compra da sua renda hoje.',
    summaryEs: 'Calcula tu capital total hasta el mes 3 y mide el poder adquisitivo de tu ingreso.',
    summaryEn: 'Calculate your total capital through month 3 and test your income purchasing power.',
    summaryFr: 'Calculez le capital nécessaire jusqu’au 3e mois et testez votre pouvoir d’achat.',
    summaryIt: 'Calcola il capitale fino al 3º mese e verifica il potere d’acquisto del tuo reddito.',
  },
];

export const TOOLS_CATALOG: ToolCatalogEntry[] = [
  {
    id: 'quiz_visto',
    pillarId: 'visto_seguranca',
    num: '01',
    labelPt: 'Qual Visto Combina Comigo? (45s)',
    labelEs: '¿Qué Visa Combina Conmigo? (45s)',
    labelEn: 'Which Visa Fits Me? (45s)',
    labelFr: 'Quel visa me correspond ? (45s)',
    labelIt: 'Quale visto fa per me? (45s)',
    shortDescPt: 'Compare 5 vistos lado a lado com prazo e custo',
    shortDescEs: 'Compara 5 visas lado a lado con plazo y costo',
    shortDescEn: 'Compare 5 visa routes side by side with timelines and costs',
    shortDescFr: 'Comparez 5 visas côte à côte avec délais et coûts',
    shortDescIt: 'Confronta 5 visti fianco a fianco con tempi e costi',
    nextSuggestedToolId: 'radar_risco',
  },
  {
    id: 'radar_risco',
    pillarId: 'visto_seguranca',
    num: '02',
    labelPt: 'Radar Anti-Rejeição SERMIG',
    labelEs: 'Radar Anti-Rechazo SERMIG',
    labelEn: 'SERMIG Rejection Risk Radar',
    labelFr: 'Radar Anti-Refus SERMIG',
    labelIt: 'Radar Anti-Rifiuto SERMIG',
    shortDescPt: 'Auditoria Ley 21.325 + Parecer PDF',
    shortDescEs: 'Auditoría Ley 21.325 + Informe PDF',
    shortDescEn: 'Law 21.325 compliance audit + PDF brief',
    shortDescFr: 'Audit Loi 21.325 + rapport PDF',
    shortDescIt: 'Verifica Legge 21.325 + report PDF',
    nextSuggestedToolId: 'embarque',
  },
  {
    id: 'embarque',
    pillarId: 'visto_seguranca',
    num: '03',
    labelPt: 'Planejador de Embarque',
    labelEs: 'Planificador de Viaje',
    labelEn: 'Departure Timeline Planner',
    labelFr: 'Planificateur de Départ',
    labelIt: 'Pianificatore di Partenza',
    shortDescPt: 'Calendário reverso mês a mês até o RUT',
    shortDescEs: 'Calendario inverso mes a mes hasta el RUT',
    shortDescEn: 'Month-by-month reverse calendar until your RUT',
    shortDescFr: 'Rétroplanning mois par mois jusqu’au RUT',
    shortDescIt: 'Calendario a ritroso mese per mese fino al RUT',
    nextSuggestedToolId: 'checklist',
  },
  {
    id: 'checklist',
    pillarId: 'visto_seguranca',
    num: '04',
    labelPt: 'Checklist & Taxas Oficiais',
    labelEs: 'Checklist y Tasas Oficiales',
    labelEn: 'Checklist & Official Fees',
    labelFr: 'Checklist & Taxes Officielles',
    labelIt: 'Checklist e Tariffe Ufficiali',
    shortDescPt: 'Documentos, apostilas e taxas SERMIG/RUT',
    shortDescEs: 'Documentos, apostillas y tasas SERMIG/RUT',
    shortDescEn: 'Documents, apostilles, and official SERMIG/RUT fees',
    shortDescFr: 'Documents, apostilles et frais SERMIG/RUT',
    shortDescIt: 'Documenti, apostille e tariffe SERMIG/RUT',
    nextSuggestedToolId: 'mapa_chile',
  },
  {
    id: 'mapa_chile',
    pillarId: 'destinos_chile',
    num: '05',
    labelPt: 'Mapa do Chile (27 Cidades)',
    labelEs: 'Mapa de Chile (27 Ciudades)',
    labelEn: 'Chile Map Explorer (27 Cities)',
    labelFr: 'Carte du Chili (27 Villes)',
    labelIt: 'Mappa del Cile (27 Città)',
    shortDescPt: 'Custos, clima e comparador lado a lado',
    shortDescEs: 'Costos, clima y comparador lado a lado',
    shortDescEn: 'Living costs, climate, and side-by-side comparison',
    shortDescFr: 'Coûts, climat et comparateur côte à côte',
    shortDescIt: 'Costi, clima e comparatore fianco a fianco',
    nextSuggestedToolId: 'cidades',
  },
  {
    id: 'cidades',
    pillarId: 'destinos_chile',
    num: '06',
    labelPt: 'Descobridor de Cidade Ideal',
    labelEs: 'Descubridor de Ciudad Ideal',
    labelEn: 'Ideal City Matcher',
    labelFr: 'Sélecteur de Ville Idéale',
    labelIt: 'Trova la Città Ideale',
    shortDescPt: 'Top 3 cidades pelo seu orçamento em R$',
    shortDescEs: 'Top 3 ciudades según tu presupuesto',
    shortDescEn: 'Top 3 Chilean cities tailored to your budget',
    shortDescFr: 'Top 3 des villes adaptées à votre budget',
    shortDescIt: 'Top 3 città in base al tuo budget',
    nextSuggestedToolId: 'capital_total',
  },
  {
    id: 'capital_total',
    pillarId: 'financas_cambio',
    num: '07',
    labelPt: 'Capital Total & Custo Familiar',
    labelEs: 'Capital Total y Costo Familiar',
    labelEn: 'Total Move Capital & Family Cost',
    labelFr: 'Capital Total & Budget Familial',
    labelIt: 'Capitale Totale e Costo Familiare',
    shortDescPt: 'Do zero ao 3º mês + modo família Fonasa/Isapre',
    shortDescEs: 'Del día 0 al mes 3 + modo familiar Fonasa/Isapre',
    shortDescEn: 'Day 0 to month 3 + family mode with Fonasa/Isapre',
    shortDescFr: 'Du jour 0 au 3e mois + mode famille Fonasa/Isapre',
    shortDescIt: 'Dal giorno 0 al 3º mese + modalità famiglia Fonasa/Isapre',
    nextSuggestedToolId: 'renda',
  },
  {
    id: 'renda',
    pillarId: 'financas_cambio',
    num: '08',
    labelPt: 'Poder de Compra R$ ↔ CLP',
    labelEs: 'Poder Adquisitivo R$ ↔ CLP',
    labelEn: 'Purchasing Power BRL ↔ CLP',
    labelFr: 'Pouvoir d’Achat BRL ↔ CLP',
    labelIt: 'Potere d’Acquisto BRL ↔ CLP',
    shortDescPt: 'Quanto sua renda rende no Chile hoje',
    shortDescEs: 'Cuánto rinde tu ingreso en Chile hoy',
    shortDescEn: 'How far your income stretches in Chile today',
    shortDescFr: 'Ce que vaut réellement votre revenu au Chili',
    shortDescIt: 'Quanto vale il tuo reddito oggi in Cile',
    nextSuggestedToolId: 'residencia_fiscal',
  },
  {
    id: 'residencia_fiscal',
    pillarId: 'financas_cambio',
    num: '09',
    labelPt: 'Residência Fiscal BR ↔ CL',
    labelEs: 'Residencia Fiscal BR ↔ CL',
    labelEn: 'Tax Residency BR ↔ CL',
    labelFr: 'Résidence Fiscale BR ↔ CL',
    labelIt: 'Residenza Fiscale BR ↔ CL',
    shortDescPt: 'Regra 183d, isenção 3 anos (DL 824) e Saída Definitiva',
    shortDescEs: 'Regla 183d, exención 3 años (DL 824) y Salida Definitiva',
    shortDescEn: '183-day rule, 3-year exemption (DL 824), and Tax Exit',
    shortDescFr: 'Règle des 183 jours, exonération 3 ans (DL 824) et sortie fiscale',
    shortDescIt: 'Regola 183 giorni, esenzione 3 anni (DL 824) e uscita fiscale',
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

export function getLocalizedPillarText(
  pillar: ToolPillarMeta,
  locale: SiteLocale,
): { label: string; summary: string } {
  switch (locale) {
    case 'es-CL':
      return { label: pillar.labelEs, summary: pillar.summaryEs };
    case 'en-US':
      return { label: pillar.labelEn, summary: pillar.summaryEn };
    case 'fr-FR':
      return { label: pillar.labelFr, summary: pillar.summaryFr };
    case 'it-IT':
      return { label: pillar.labelIt, summary: pillar.summaryIt };
    default:
      return { label: pillar.labelPt, summary: pillar.summaryPt };
  }
}

export function getLocalizedToolText(
  tool: ToolCatalogEntry,
  locale: SiteLocale,
): { label: string; shortDesc: string } {
  switch (locale) {
    case 'es-CL':
      return { label: tool.labelEs, shortDesc: tool.shortDescEs };
    case 'en-US':
      return { label: tool.labelEn, shortDesc: tool.shortDescEn };
    case 'fr-FR':
      return { label: tool.labelFr, shortDesc: tool.shortDescFr };
    case 'it-IT':
      return { label: tool.labelIt, shortDesc: tool.shortDescIt };
    default:
      return { label: tool.labelPt, shortDesc: tool.shortDescPt };
  }
}
