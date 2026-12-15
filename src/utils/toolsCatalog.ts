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
  questionPt: string;
  outcomePt: string;
  durationLabel: string;
  nextSuggestedToolId: ExtendedToolId;
}

export interface ToolGoalShortcut {
  id: string;
  labelPt: string;
  labelEs: string;
  labelEn: string;
  hintPt: string;
  toolId: ExtendedToolId;
}

export const TOOL_GOAL_SHORTCUTS: ToolGoalShortcut[] = [
  {
    id: 'goal_visto',
    labelPt: 'Qual visto tirar?',
    labelEs: '¿Qué visa pedir?',
    labelEn: 'Which visa fits me?',
    hintPt: 'Compare 5 vias em 45s',
    toolId: 'quiz_visto',
  },
  {
    id: 'goal_docs',
    labelPt: 'Documentos e taxas',
    labelEs: 'Documentos y tasas',
    labelEn: 'Documents & fees',
    hintPt: 'Apostila, PF e valores SERMIG',
    toolId: 'checklist',
  },
  {
    id: 'goal_cidade',
    labelPt: 'Escolher cidade',
    labelEs: 'Elegir ciudad',
    labelEn: 'Pick a city',
    hintPt: 'Top 3 pelo seu orçamento',
    toolId: 'cidades',
  },
  {
    id: 'goal_dinheiro',
    labelPt: 'Quanto dinheiro levar?',
    labelEs: '¿Cuánto dinero llevar?',
    labelEn: 'How much money to bring?',
    hintPt: 'Do embarque ao 3º mês',
    toolId: 'capital_total',
  },
];

export const TOOL_PILLARS: ToolPillarMeta[] = [
  {
    id: 'visto_seguranca',
    order: '01',
    labelPt: 'Visto e Documentos',
    labelEs: 'Visa y Documentos',
    labelEn: 'Visa & Documents',
    labelFr: 'Visa & Documents',
    labelIt: 'Visto e Documenti',
    summaryPt: 'Descubra qual visto pedir, evite erros no SERMIG e veja prazos e certidões na ordem certa.',
    summaryEs: 'Descubre qué visa pedir, evita errores en SERMIG y revisa plazos y documentos en orden.',
    summaryEn: 'Find your visa route, prevent SERMIG rejections, and see timelines and documents in order.',
    summaryFr: 'Trouvez votre visa, évitez les refus SERMIG et vérifiez délais et documents.',
    summaryIt: 'Trova il tuo visto, evita errori SERMIG e controlla tempi e documenti in ordine.',
  },
  {
    id: 'destinos_chile',
    order: '02',
    labelPt: 'Cidades e Custo de Vida',
    labelEs: 'Ciudades y Costo de Vida',
    labelEn: 'Cities & Cost of Living',
    labelFr: 'Villes & Coût de la Vie',
    labelIt: 'Città e Costo della Vita',
    summaryPt: 'Compare 27 cidades nas 16 regiões do Chile e encontre o Top 3 que cabe no seu orçamento.',
    summaryEs: 'Compara 27 ciudades en las 16 regiones de Chile y encuentra tu Top 3 según presupuesto.',
    summaryEn: 'Compare 27 Chilean cities across all 16 regions and find your Top 3 by budget.',
    summaryFr: 'Comparez 27 villes dans les 16 régions et trouvez votre Top 3 selon votre budget.',
    summaryIt: 'Confronta 27 città nelle 16 regioni e scopri la tua Top 3 in base al budget.',
  },
  {
    id: 'financas_cambio',
    order: '03',
    labelPt: 'Dinheiro, Câmbio e Impostos',
    labelEs: 'Dinero, Cambio e Impuestos',
    labelEn: 'Money, FX & Taxes',
    labelFr: 'Argent, Change & Impôts',
    labelIt: 'Denaro, Cambio e Tasse',
    summaryPt: 'Calcule quanto dinheiro levar, teste o poder da sua renda em R$ e evite bitributação.',
    summaryEs: 'Calcula cuánto dinero llevar, mide el poder de tu ingreso y evita doble tributación.',
    summaryEn: 'Calculate your total move capital, test your income purchasing power, and plan tax residency.',
    summaryFr: 'Calculez votre budget de départ, votre pouvoir d’achat et votre résidence fiscale.',
    summaryIt: 'Calcola il budget iniziale, il potere d’acquisto e la residenza fiscale.',
  },
];

export const TOOLS_CATALOG: ToolCatalogEntry[] = [
  {
    id: 'quiz_visto',
    pillarId: 'visto_seguranca',
    num: '01',
    labelPt: 'Qual Visto Combina Comigo?',
    labelEs: '¿Qué Visa Combina Conmigo?',
    labelEn: 'Which Visa Fits Me?',
    labelFr: 'Quel visa me correspond ?',
    labelIt: 'Quale visto fa per me?',
    shortDescPt: 'Compare 5 vistos lado a lado com prazo e custo',
    shortDescEs: 'Compara 5 visas lado a lado con plazo y costo',
    shortDescEn: 'Compare 5 visa routes side by side with timelines and costs',
    shortDescFr: 'Comparez 5 visas côte à côte avec délais et coûts',
    shortDescIt: 'Confronta 5 visti fianco a fianco con tempi e costi',
    questionPt: 'Não sei qual visto pedir para morar no Chile.',
    outcomePt: 'Mostra o visto ideal para o seu perfil com prazo médio, custo e se libera trabalho.',
    durationLabel: '45 seg',
    nextSuggestedToolId: 'radar_risco',
  },
  {
    id: 'radar_risco',
    pillarId: 'visto_seguranca',
    num: '02',
    labelPt: 'Checar Riscos no SERMIG',
    labelEs: 'Revisar Riesgos SERMIG',
    labelEn: 'SERMIG Risk Check',
    labelFr: 'Vérifier les Risques SERMIG',
    labelIt: 'Controllo Rischi SERMIG',
    shortDescPt: 'Verifique se há impedimentos da Ley Nº 21.325 que podem atrasar ou travar seu pedido antes de pagar taxas',
    shortDescEs: 'Verifica si algo puede frenar o rechazar tu visa',
    shortDescEn: 'Check if anything could delay or block your visa',
    shortDescFr: 'Vérifiez si un point peut bloquer votre visa',
    shortDescIt: 'Verifica se qualcosa può bloccare il tuo visto',
    questionPt: 'Existe algum risco de o SERMIG negar meu pedido?',
    outcomePt: 'Aponta bloqueios da Ley 21.325 antes de pagar taxas e gera um parecer pronto em PDF.',
    durationLabel: '1 min',
    nextSuggestedToolId: 'embarque',
  },
  {
    id: 'embarque',
    pillarId: 'visto_seguranca',
    num: '03',
    labelPt: 'Calendário de Embarque',
    labelEs: 'Calendario de Viaje',
    labelEn: 'Departure Timeline',
    labelFr: 'Calendrier de Départ',
    labelIt: 'Calendario di Partenza',
    shortDescPt: 'Linha do tempo mês a mês do Brasil até o RUT',
    shortDescEs: 'Línea de tiempo mes a mes hasta tu RUT',
    shortDescEn: 'Month-by-month roadmap from Brazil until your RUT',
    shortDescFr: 'Rétroplanning mois par mois jusqu’au RUT',
    shortDescIt: 'Calendario a ritroso mese per mese fino al RUT',
    questionPt: 'Quando devo começar cada etapa para embarcar na data certa?',
    outcomePt: 'Monta a ordem exata de documentos, protocolo, viagem e emissão da Cédula/RUT.',
    durationLabel: '1 min',
    nextSuggestedToolId: 'checklist',
  },
  {
    id: 'checklist',
    pillarId: 'visto_seguranca',
    num: '04',
    labelPt: 'Documentos e Taxas Oficiais',
    labelEs: 'Documentos y Tasas Oficiales',
    labelEn: 'Documents & Official Fees',
    labelFr: 'Documents & Taxes Officielles',
    labelIt: 'Documenti e Tariffe Ufficiali',
    shortDescPt: 'Lista de certidões, apostilas e taxas do governo',
    shortDescEs: 'Lista de certificados, apostillas y tasas oficiales',
    shortDescEn: 'List of certificates, apostilles, and official fees',
    shortDescFr: 'Liste des documents, apostilles et taxes officielles',
    shortDescIt: 'Elenco documenti, apostille e tariffe ufficiali',
    questionPt: 'Quais certidões preciso tirar e quanto custam as taxas?',
    outcomePt: 'Separa o que precisa de Apostila de Haia, o que tem dispensa de tradução e soma as taxas em R$ e CLP.',
    durationLabel: '2 min',
    nextSuggestedToolId: 'mapa_chile',
  },
  {
    id: 'mapa_chile',
    pillarId: 'destinos_chile',
    num: '05',
    labelPt: 'Mapa do Chile (27 Cidades)',
    labelEs: 'Mapa de Chile (27 Ciudades)',
    labelEn: 'Chile Map (27 Cities)',
    labelFr: 'Carte du Chili (27 Villes)',
    labelIt: 'Mappa del Cile (27 Città)',
    shortDescPt: 'Explore aluguel, clima e compare cidades lado a lado',
    shortDescEs: 'Explora arriendo, clima y compara ciudades lado a lado',
    shortDescEn: 'Explore rent, climate, and compare cities side by side',
    shortDescFr: 'Explorez loyers, climat et comparez les villes',
    shortDescIt: 'Esplora affitti, clima e confronta le città',
    questionPt: 'Como são as regiões do Chile e quanto custa viver em cada uma?',
    outcomePt: 'Mostra custo mensal, aluguel, clima e perfil de 27 cidades em todas as 16 regiões.',
    durationLabel: '2 min',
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
    shortDescPt: 'Ranking Top 3 cidades pelo seu orçamento em R$',
    shortDescEs: 'Ranking Top 3 ciudades según tu presupuesto',
    shortDescEn: 'Top 3 Chilean cities ranked for your budget',
    shortDescFr: 'Top 3 des villes adaptées à votre budget',
    shortDescIt: 'Top 3 città in base al tuo budget',
    questionPt: 'Qual cidade chilena combina mais com meu bolso e estilo de vida?',
    outcomePt: 'Filtra automaticamente as 3 melhores cidades pelo seu orçamento mensal e preferência de clima.',
    durationLabel: '1 min',
    nextSuggestedToolId: 'capital_total',
  },
  {
    id: 'capital_total',
    pillarId: 'financas_cambio',
    num: '07',
    labelPt: 'Quanto Dinheiro Levar',
    labelEs: 'Cuánto Dinero Llevar',
    labelEn: 'Total Move Capital',
    labelFr: 'Budget Total d’Installation',
    labelIt: 'Capitale Totale di Trasferimento',
    shortDescPt: 'Passagens, caução, taxas e 3 meses de reserva',
    shortDescEs: 'Pasajes, garantía, tasas y 3 meses de reserva',
    shortDescEn: 'Flights, deposit, fees, and 3-month living reserve',
    shortDescFr: 'Vols, caution, frais et 3 mois de réserve',
    shortDescIt: 'Voli, cauzione, tariffe e 3 mesi di riserva',
    questionPt: 'Qual reserva total preciso juntar antes de embarcar?',
    outcomePt: 'Calcula o valor realista do dia zero ao 3º mês no Chile, incluindo saúde Fonasa/Isapre e família.',
    durationLabel: '2 min',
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
    shortDescPt: 'Descubra se sua renda mensal dá para viver bem lá',
    shortDescEs: 'Descubre si tu ingreso mensual alcanza para vivir bien',
    shortDescEn: 'See how far your monthly income goes in Chile today',
    shortDescFr: 'Découvrez ce que vaut réellement votre revenu au Chili',
    shortDescIt: 'Scopri quanto vale oggi il tuo reddito in Cile',
    questionPt: 'Minha renda atual em reais sustenta meu padrão de vida no Chile?',
    outcomePt: 'Converte pelo câmbio ao vivo e compara sua renda com moradia, mercado, transporte e folga mensal.',
    durationLabel: '1 min',
    nextSuggestedToolId: 'residencia_fiscal',
  },
  {
    id: 'residencia_fiscal',
    pillarId: 'financas_cambio',
    num: '09',
    labelPt: 'Impostos e Residência Fiscal',
    labelEs: 'Impuestos y Residencia Fiscal',
    labelEn: 'Tax Residency BR ↔ CL',
    labelFr: 'Impôts & Résidence Fiscale',
    labelIt: 'Tasse e Residenza Fiscale',
    shortDescPt: 'Regra de 183 dias, isenção de 3 anos e Saída Definitiva',
    shortDescEs: 'Regla de 183 días, exención de 3 años y Salida Definitiva',
    shortDescEn: '183-day rule, 3-year foreign income exemption, and Tax Exit',
    shortDescFr: 'Règle des 183 jours, exonération 3 ans et sortie fiscale',
    shortDescIt: 'Regola 183 giorni, esenzione 3 anni e uscita fiscale',
    questionPt: 'Vou pagar imposto no Brasil e no Chile ao mesmo tempo?',
    outcomePt: 'Explica a regra dos 183 dias, a isenção chilena de 3 anos (DL 824 Art. 3º) e a Saída Definitiva na Receita.',
    durationLabel: '1 min',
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
