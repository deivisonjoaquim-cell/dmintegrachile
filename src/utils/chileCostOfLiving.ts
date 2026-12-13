import type {
  ChileCityId,
  ChileMacroZone,
  Client,
  ClientCostSimulation,
  CostCategoryKey,
  CostDisplayCurrency,
  Dependent,
  DiagnosticAnswers,
  EducationTierId,
  EmpresaConfig,
  HealthPlanId,
  HousingProfileId,
  Lead,
  LifestyleTierId,
  MobilityModeId,
  SeasonModeId,
} from '../types/domain';

export interface MacroZoneMeta {
  id: ChileMacroZone;
  label: string;
  shortLabel: string;
  description: string;
}

export const CHILE_MACRO_ZONES: MacroZoneMeta[] = [
  {
    id: 'grande_santiago',
    label: 'Grande Santiago (RM)',
    shortLabel: 'Grande Santiago',
    description: 'Capital e comunas conectadas ao Metrô (do centro econômico ao setor oriente).',
  },
  {
    id: 'litoral_central',
    label: 'Litoral Central & Vale Central',
    shortLabel: 'Litoral & Vale',
    description: 'Viña del Mar, Valparaíso e cidades próximas à capital com custo mais competitivo.',
  },
  {
    id: 'norte',
    label: 'Norte do Chile',
    shortLabel: 'Norte',
    description: 'Clima seco/ameno, polos mineiros e Zona Franca (Arica, Iquique, Calama, Antofagasta, Copiapó e La Serena).',
  },
  {
    id: 'centro_sul_lagos',
    label: 'Centro-Sul & Região dos Lagos',
    shortLabel: 'Sul & Lagos',
    description: 'Cidades universitárias, agroindustriais e lagos do sul (Chillán, Concepción, Los Ángeles, Temuco, Pucón, Valdivia, Osorno, Puerto Varas, Puerto Montt e Chiloé).',
  },
  {
    id: 'extremo_sul',
    label: 'Extremo Sul (Patagônia)',
    shortLabel: 'Extremo Sul',
    description: 'Aysén e Magallanes com natureza austral, Zona Franca e gás subsidiado (Coyhaique, Puerto Natales e Punta Arenas).',
  },
];

export interface ChileCityProfile {
  id: ChileCityId;
  name: string;
  shortName: string;
  region: string;
  macroZone: ChileMacroZone;
  shortTag: string;
  summary: string;
  /** Real 2025/2026 median monthly rent (CLP) per housing type (equilibrado tier) */
  rentByHousingClp: Record<HousingProfileId, number>;
  /** Typical monthly Gastos Comunes (CLP) for a 2D building apartment */
  baseGastosComunesClp: number;
  /** Typical monthly basic utilities (electricity, water, gas, fiber internet + mobile) for 2 people */
  baseBasicUtilitiesClp: number;
  /** Peak winter monthly heating cost (May–Sep) in CLP for a 2D apartment */
  winterHeatingPeakClp: number;
  /** Regional food/supermarket price index (1.0 = Santiago Centro baseline) */
  foodIndex: number;
  /** Regional services/leisure price index (1.0 = Santiago Centro baseline) */
  servicesIndex: number;
  /** Typical monthly public transit per adult (CLP) */
  publicTransitPerAdultClp: number;
  /** Monthly urban toll (TAG) + parking premium when driving a car (CLP) */
  carUrbanOverheadClp: number;
  /** Typical monthly tuition (CLP/child) for private non-subsidized school (Particular Pagado) */
  privateSchoolPerChildClp: number;
  /** Typical monthly copayment (CLP/child) for subsidized school (Particular Subvencionado) */
  subsidizedSchoolPerChildClp: number;
  /** Whether leases are frequently indexed in UF */
  leasesOftenInUf: boolean;
  winterSeverity: 'leve' | 'moderado' | 'frio' | 'rigoroso';
  /** Authentic, grounded local tips for immigrants */
  localInsights: string[];
  /** Backward-compatible helper fields */
  baseRent1_2qClp: number;
  baseUtilitiesClp: number;
  livingIndex: number;
  baseTransitPerAdultClp: number;
}

export const DEFAULT_BRL_TO_CLP_RATE = 180.05;
export const DEFAULT_UF_CLP_RATE = 41534;

function defineCity(
  cfg: Omit<
    ChileCityProfile,
    'baseRent1_2qClp' | 'baseUtilitiesClp' | 'livingIndex' | 'baseTransitPerAdultClp'
  >,
): ChileCityProfile {
  return {
    ...cfg,
    baseRent1_2qClp: cfg.rentByHousingClp.depto_1_2q,
    baseUtilitiesClp: cfg.baseGastosComunesClp + cfg.baseBasicUtilitiesClp,
    livingIndex: Number(((cfg.foodIndex + cfg.servicesIndex) / 2).toFixed(2)),
    baseTransitPerAdultClp: cfg.publicTransitPerAdultClp,
  };
}

export const CHILE_CITY_PROFILES: ChileCityProfile[] = [
  defineCity({
    id: 'santiago_centro',
    name: 'Santiago Centro / San Miguel / Est. Central',
    shortName: 'Santiago Centro',
    region: 'Región Metropolitana',
    macroZone: 'grande_santiago',
    shortTag: 'Metrô & Econômico',
    summary:
      'Torres com alta oferta de imóveis, gastos comunes mais baixos e acesso imediato às linhas 1, 2, 3 e 5 do Metrô.',
    rentByHousingClp: {
      coliving_quarto: 265000,
      studio_compacto: 380000,
      depto_1_2q: 495000,
      casa_familia: 690000,
    },
    baseGastosComunesClp: 82000,
    baseBasicUtilitiesClp: 88000,
    winterHeatingPeakClp: 68000,
    foodIndex: 1.0,
    servicesIndex: 1.0,
    publicTransitPerAdultClp: 42000, // Tope mensual Dale QR Red Movilidad
    carUrbanOverheadClp: 115000,
    privateSchoolPerChildClp: 310000,
    subsidizedSchoolPerChildClp: 78000,
    leasesOftenInUf: false,
    winterSeverity: 'moderado',
    localInsights: [
      'Gastos comunes costumam ficar entre CLP 65 mil e 95 mil graças à alta quantidade de unidades por torre.',
      'Com o app Red/Dale QR o transporte público tem teto mensal de CLP 42.000 por adulto.',
      'Prefira quadras próximas ao Metrô (Barrio Lastarria, Santa Lucía, Parque Almagro ou San Miguel) para melhor segurança noturna.',
    ],
  }),
  defineCity({
    id: 'santiago_nunoa',
    name: 'Ñuñoa / Macul / La Reina',
    shortName: 'Ñuñoa / Macul',
    region: 'Región Metropolitana',
    macroZone: 'grande_santiago',
    shortTag: 'Residencial & Famílias',
    summary:
      'Um dos destinos favoritos de brasileiros em Santiago: ruas arborizadas, vida de bairro, cafés e ótima conexão pelas linhas 3 e 6.',
    rentByHousingClp: {
      coliving_quarto: 320000,
      studio_compacto: 510000,
      depto_1_2q: 685000,
      casa_familia: 1020000,
    },
    baseGastosComunesClp: 138000,
    baseBasicUtilitiesClp: 94000,
    winterHeatingPeakClp: 76000,
    foodIndex: 1.04,
    servicesIndex: 1.08,
    publicTransitPerAdultClp: 42000,
    carUrbanOverheadClp: 120000,
    privateSchoolPerChildClp: 420000,
    subsidizedSchoolPerChildClp: 95000,
    leasesOftenInUf: true,
    winterSeverity: 'moderado',
    localInsights: [
      'Apartamentos de 2 dormitórios em Ñuñoa variam tipicamente entre 15 e 19 UF (CLP 620 mil a 800 mil).',
      'Edifícios novos costumam cobrar água quente dentro dos Gastos Comunes — confira antes de assinar.',
      'Bairros como Plaza Ñuñoa, Barrio Italia Sul e Simón Bolívar combinam segurança, parques e metrô.',
    ],
  }),
  defineCity({
    id: 'santiago_providencia',
    name: 'Providencia / Barrio Italia',
    shortName: 'Providencia',
    region: 'Región Metropolitana',
    macroZone: 'grande_santiago',
    shortTag: 'Serviços & Conectividade',
    summary:
      'Eixo central-oriente altamente caminhável, repleto de escritórios, clínicas privadas, gastronomia e acesso direto à Linha 1.',
    rentByHousingClp: {
      coliving_quarto: 360000,
      studio_compacto: 640000,
      depto_1_2q: 890000,
      casa_familia: 1320000,
    },
    baseGastosComunesClp: 175000,
    baseBasicUtilitiesClp: 98000,
    winterHeatingPeakClp: 82000,
    foodIndex: 1.08,
    servicesIndex: 1.15,
    publicTransitPerAdultClp: 42000,
    carUrbanOverheadClp: 135000,
    privateSchoolPerChildClp: 490000,
    subsidizedSchoolPerChildClp: 110000,
    leasesOftenInUf: true,
    winterSeverity: 'moderado',
    localInsights: [
      'A maioria dos contratos em Providencia é reajustada trimestral ou semestralmente por IPC ou fixada em UF.',
      'Gastos comunes médios ficam em CLP 165 mil – 195 mil, podendo subir no inverno em prédios com calefação central.',
      'Dispensa carro próprio na maior parte das rotinas pela densidade de metrô, ciclovias e serviços a pé.',
    ],
  }),
  defineCity({
    id: 'santiago_providencia_las_condes',
    name: 'Las Condes / Vitacura / Lo Barnechea',
    shortName: 'Las Condes / Vitacura',
    region: 'Región Metropolitana',
    macroZone: 'grande_santiago',
    shortTag: 'Corporativo & Alto Padrão',
    summary:
      'Centro financeiro (El Golf / Nueva Las Condes), parques amplos e colégios bilíngues com o maior custo imobiliário do país.',
    rentByHousingClp: {
      coliving_quarto: 410000,
      studio_compacto: 720000,
      depto_1_2q: 1080000,
      casa_familia: 1780000,
    },
    baseGastosComunesClp: 225000,
    baseBasicUtilitiesClp: 112000,
    winterHeatingPeakClp: 98000,
    foodIndex: 1.14,
    servicesIndex: 1.26,
    publicTransitPerAdultClp: 42000,
    carUrbanOverheadClp: 165000, // Costanera Norte / Vespucio Oriente TAG
    privateSchoolPerChildClp: 610000,
    subsidizedSchoolPerChildClp: 125000,
    leasesOftenInUf: true,
    winterSeverity: 'moderado',
    localInsights: [
      'Contratos em Las Condes e Vitacura são quase sempre expressos em UF (23 a 35+ UF para 2D).',
      'Gastos comunes facilmente ultrapassam CLP 210 mil – 320 mil em condomínios com piscina, portaria 24h e calefação.',
      'Quem usa carro diariamente nas autopistas Costanera Norte / AVO gasta entre CLP 65 mil e 110 mil/mês só em TAG.',
    ],
  }),
  defineCity({
    id: 'vina_valparaiso',
    name: 'Viña del Mar / Concón / Reñaca',
    shortName: 'Viña del Mar / Concón',
    region: 'Región de Valparaíso',
    macroZone: 'litoral_central',
    shortTag: 'Litoral & Remoto',
    summary:
      'Qualidade de vida à beira-mar a ~1h40 de Santiago, ótima infraestrutura urbana e muito procurada por profissionais remotos e famílias.',
    rentByHousingClp: {
      coliving_quarto: 255000,
      studio_compacto: 440000,
      depto_1_2q: 615000,
      casa_familia: 920000,
    },
    baseGastosComunesClp: 118000,
    baseBasicUtilitiesClp: 90000,
    winterHeatingPeakClp: 65000,
    foodIndex: 0.99,
    servicesIndex: 0.98,
    publicTransitPerAdultClp: 38000,
    carUrbanOverheadClp: 75000,
    privateSchoolPerChildClp: 380000,
    subsidizedSchoolPerChildClp: 88000,
    leasesOftenInUf: false,
    winterSeverity: 'leve',
    localInsights: [
      'Atenção ao tipo de contrato: muitos imóveis oferecem "marzo a diciembre" (estudantil); busque contratos "año corrido".',
      'A maresia e umidade costeira exigem boa ventilação/desumidificador no inverno, mas a calefação pesa menos que no sul.',
      'Concón e Reñaca têm aluguéis 15–25% maiores que o centro (Plan) de Viña del Mar.',
    ],
  }),
  defineCity({
    id: 'valparaiso_cerros',
    name: 'Valparaíso (Plan / Cerros)',
    shortName: 'Valparaíso',
    region: 'Región de Valparaíso',
    macroZone: 'litoral_central',
    shortTag: 'Cultural & Acessível',
    summary:
      'Cidade portuária histórica e universitária com aluguéis mais acessíveis que Viña del Mar e conexão rápida via Tren Limache-Puerto.',
    rentByHousingClp: {
      coliving_quarto: 215000,
      studio_compacto: 350000,
      depto_1_2q: 475000,
      casa_familia: 690000,
    },
    baseGastosComunesClp: 76000,
    baseBasicUtilitiesClp: 86000,
    winterHeatingPeakClp: 62000,
    foodIndex: 0.95,
    servicesIndex: 0.91,
    publicTransitPerAdultClp: 36000,
    carUrbanOverheadClp: 62000,
    privateSchoolPerChildClp: 310000,
    subsidizedSchoolPerChildClp: 75000,
    leasesOftenInUf: false,
    winterSeverity: 'leve',
    localInsights: [
      'Custo de moradia cerca de 20% menor que Viña del Mar, com acesso rápido às duas cidades pelo metrô de superfície.',
      'Cerros como Alegre, Concepción e Polanco oferecem imóveis charmosos, mas vale checar isolamento térmico e ladeiras.',
      'Feiras livres tradicionais (Cardonal / Avenida Argentina) reduzem muito o gasto mensal com hortifrúti.',
    ],
  }),
  defineCity({
    id: 'rancagua_machali',
    name: 'Rancagua / Machalí',
    shortName: 'Rancagua / Machalí',
    region: "Región de O'Higgins",
    macroZone: 'litoral_central',
    shortTag: '1h15 de Santiago',
    summary:
      'Alternativa estratégica ligada a Santiago por trem (EFE) e Ruta 5, com casas maiores em Machalí e menor custo imobiliário.',
    rentByHousingClp: {
      coliving_quarto: 210000,
      studio_compacto: 355000,
      depto_1_2q: 470000,
      casa_familia: 710000,
    },
    baseGastosComunesClp: 68000,
    baseBasicUtilitiesClp: 86000,
    winterHeatingPeakClp: 74000,
    foodIndex: 0.94,
    servicesIndex: 0.92,
    publicTransitPerAdultClp: 34000,
    carUrbanOverheadClp: 68000,
    privateSchoolPerChildClp: 330000,
    subsidizedSchoolPerChildClp: 78000,
    leasesOftenInUf: false,
    winterSeverity: 'moderado',
    localInsights: [
      'Trem Rancagua–Estación Central permite deslocamento pontual à capital sem arcar com aluguéis de Santiago.',
      'Machalí concentra condomínios familiares de casas com excelente relação metros quadrados por peso.',
      'Invernos frios e neblina matinal no vale central pedem aquecimento moderado entre junho e agosto.',
    ],
  }),
  defineCity({
    id: 'talca_curico',
    name: 'Talca / Curicó',
    shortName: 'Talca / Curicó',
    region: 'Región del Maule',
    macroZone: 'litoral_central',
    shortTag: 'Baixo Custo & Vale Central',
    summary:
      'Cidades médias do vale agrícola e vinícola com um dos menores custos de moradia e alimentação fresca de todo o Chile.',
    rentByHousingClp: {
      coliving_quarto: 190000,
      studio_compacto: 315000,
      depto_1_2q: 425000,
      casa_familia: 630000,
    },
    baseGastosComunesClp: 58000,
    baseBasicUtilitiesClp: 84000,
    winterHeatingPeakClp: 84000,
    foodIndex: 0.91,
    servicesIndex: 0.88,
    publicTransitPerAdultClp: 30000,
    carUrbanOverheadClp: 52000,
    privateSchoolPerChildClp: 290000,
    subsidizedSchoolPerChildClp: 68000,
    leasesOftenInUf: false,
    winterSeverity: 'frio',
    localInsights: [
      'Um dos melhores custos-benefício do país para trabalho remoto ou renda em reais/dólares.',
      'Frutas, verduras e vinhos produzidos na própria região do Maule mantêm o supermercado bem abaixo da capital.',
      'Verões quentes (34 °C+) e invernos frios pedem ar-condicionado inverter para conforto o ano inteiro.',
    ],
  }),
  defineCity({
    id: 'la_serena',
    name: 'La Serena / Coquimbo',
    shortName: 'La Serena',
    region: 'Región de Coquimbo',
    macroZone: 'norte',
    shortTag: 'Clima Ameno & Litoral',
    summary:
      'Clima costeiro seco e estável quase o ano todo, praias extensas e perfil tranquilo muito valorizado por aposentados e remotos.',
    rentByHousingClp: {
      coliving_quarto: 220000,
      studio_compacto: 380000,
      depto_1_2q: 505000,
      casa_familia: 760000,
    },
    baseGastosComunesClp: 88000,
    baseBasicUtilitiesClp: 86000,
    winterHeatingPeakClp: 35000,
    foodIndex: 0.97,
    servicesIndex: 0.94,
    publicTransitPerAdultClp: 35000,
    carUrbanOverheadClp: 58000,
    privateSchoolPerChildClp: 340000,
    subsidizedSchoolPerChildClp: 82000,
    leasesOftenInUf: false,
    winterSeverity: 'leve',
    localInsights: [
      'Quase não há pico de gasto com calefação no inverno em comparação com Santiago ou o Sul.',
      'Avenida del Mar tem forte sazonalidade turística no verão; para residência anual, busque San Joaquín, El Milagro ou La Herradura.',
      'Custo de energia e água moderado, com boa oferta de fibra ótica nas zonas residenciais.',
    ],
  }),
  defineCity({
    id: 'antofagasta',
    name: 'Antofagasta',
    shortName: 'Antofagasta',
    region: 'Región de Antofagasta',
    macroZone: 'norte',
    shortTag: 'Polo Mineiro & Salários Altos',
    summary:
      'Capital da mineração de cobre e lítio no Norte Grande; salários acima da média nacional, porém moradia e alimentos têm sobrepreço logístico.',
    rentByHousingClp: {
      coliving_quarto: 310000,
      studio_compacto: 495000,
      depto_1_2q: 740000,
      casa_familia: 1180000,
    },
    baseGastosComunesClp: 122000,
    baseBasicUtilitiesClp: 102000,
    winterHeatingPeakClp: 15000,
    foodIndex: 1.12,
    servicesIndex: 1.12,
    publicTransitPerAdultClp: 38000,
    carUrbanOverheadClp: 72000,
    privateSchoolPerChildClp: 450000,
    subsidizedSchoolPerChildClp: 105000,
    leasesOftenInUf: true,
    winterSeverity: 'leve',
    localInsights: [
      'A alta demanda de executivos e técnicos da mineração mantém aluguéis em Parque Brasil e Sector Sur próximos aos de Ñuñoa/Providencia.',
      'Alimentos frescos e água potável dessalinizada elevam supermercado e contas em ~10–14% frente à zona central.',
      'Clima desértico costeiro agradável o ano todo dispensa gastos pesados com aquecimento no inverno.',
    ],
  }),
  defineCity({
    id: 'iquique',
    name: 'Iquique / Alto Hospicio',
    shortName: 'Iquique',
    region: 'Región de Tarapacá',
    macroZone: 'norte',
    shortTag: 'Zona Franca (ZOFRI) & Praia',
    summary:
      'Cidade costeira de clima quente no extremo norte, sede da Zona Franca (ZOFRI) com eletrônicos, carros e bens importados mais em conta.',
    rentByHousingClp: {
      coliving_quarto: 255000,
      studio_compacto: 425000,
      depto_1_2q: 605000,
      casa_familia: 930000,
    },
    baseGastosComunesClp: 98000,
    baseBasicUtilitiesClp: 94000,
    winterHeatingPeakClp: 12000,
    foodIndex: 1.07,
    servicesIndex: 1.01,
    publicTransitPerAdultClp: 34000,
    carUrbanOverheadClp: 58000,
    privateSchoolPerChildClp: 350000,
    subsidizedSchoolPerChildClp: 85000,
    leasesOftenInUf: false,
    winterSeverity: 'leve',
    localInsights: [
      'A Zona Franca (ZOFRI) reduz o custo de mobiliar a casa, comprar eletrônicos e adquirir veículo (com regras de circulação regional).',
      'Setor sul (Playa Brava / Península Cavancha) concentra os melhores condomínios, com preços mais altos que o centro.',
      'Não chove praticamente o ano inteiro — gasto de aquecimento próximo de zero.',
    ],
  }),
  defineCity({
    id: 'arica',
    name: 'Arica',
    shortName: 'Arica',
    region: 'Región de Arica y Parinacota',
    macroZone: 'norte',
    shortTag: 'Eterna Primavera & Fronteira Norte',
    summary:
      'Cidade da eterna primavera no extremo norte, com praias de clima estável o ano inteiro, frutas/hortaliças locais abundantes e aluguéis mais acessíveis que Iquique.',
    rentByHousingClp: {
      coliving_quarto: 200000,
      studio_compacto: 350000,
      depto_1_2q: 485000,
      casa_familia: 740000,
    },
    baseGastosComunesClp: 72000,
    baseBasicUtilitiesClp: 84000,
    winterHeatingPeakClp: 10000,
    foodIndex: 0.94,
    servicesIndex: 0.92,
    publicTransitPerAdultClp: 32000,
    carUrbanOverheadClp: 52000,
    privateSchoolPerChildClp: 310000,
    subsidizedSchoolPerChildClp: 72000,
    leasesOftenInUf: false,
    winterSeverity: 'leve',
    localInsights: [
      'O Vale de Azapa abastece a cidade com frutas e verduras frescas o ano todo, deixando a feira mais barata que em Antofagasta ou Iquique.',
      'Clima costeiro seco sem inverno rigoroso elimina praticamente a despesa de aquecimento doméstico.',
      'Possui regime de Zona Franca Industrial/extensão e forte integração comercial com Tacna (Peru), porém voos para Santiago levam ~2h45.',
    ],
  }),
  defineCity({
    id: 'calama_san_pedro',
    name: 'Calama / San Pedro de Atacama',
    shortName: 'Calama / Atacama',
    region: 'Región de Antofagasta',
    macroZone: 'norte',
    shortTag: 'Mineração do Cobre & Turismo Atacama',
    summary:
      'Principal polo da grande mineração de cobre (Chuquicamata) somado ao oásis turístico de San Pedro de Atacama; forte demanda salarial, porém custos logísticos elevados.',
    rentByHousingClp: {
      coliving_quarto: 280000,
      studio_compacto: 480000,
      depto_1_2q: 690000,
      casa_familia: 1060000,
    },
    baseGastosComunesClp: 98000,
    baseBasicUtilitiesClp: 104000,
    winterHeatingPeakClp: 68000,
    foodIndex: 1.15,
    servicesIndex: 1.12,
    publicTransitPerAdultClp: 36000,
    carUrbanOverheadClp: 74000,
    privateSchoolPerChildClp: 410000,
    subsidizedSchoolPerChildClp: 96000,
    leasesOftenInUf: true,
    winterSeverity: 'moderado',
    localInsights: [
      'A altitude (~2.260 m) traz grande amplitude térmica: dias ensolarados e noites frias de inverno que exigem aquecimento leve à noite.',
      'Turnos da mineração (7x7 / 4x3) pressionam aluguéis em Calama; em San Pedro de Atacama a oferta residencial de longo prazo é limitada e cara.',
      'Salários de engenharia, manutenção industrial e operações mineiras costumam compensar o índice de supermercado mais alto (+15%).',
    ],
  }),
  defineCity({
    id: 'copiapo',
    name: 'Copiapó / Caldera',
    shortName: 'Copiapó',
    region: 'Región de Atacama',
    macroZone: 'norte',
    shortTag: 'Atacama, Energia Solar & Agro',
    summary:
      'Capital da Região de Atacama combinando mineração, grandes usinas solares, agricultura de exportação e acesso rápido às praias de Bahía Inglesa/Caldera.',
    rentByHousingClp: {
      coliving_quarto: 225000,
      studio_compacto: 395000,
      depto_1_2q: 545000,
      casa_familia: 840000,
    },
    baseGastosComunesClp: 86000,
    baseBasicUtilitiesClp: 96000,
    winterHeatingPeakClp: 28000,
    foodIndex: 1.06,
    servicesIndex: 1.02,
    publicTransitPerAdultClp: 34000,
    carUrbanOverheadClp: 60000,
    privateSchoolPerChildClp: 365000,
    subsidizedSchoolPerChildClp: 84000,
    leasesOftenInUf: false,
    winterSeverity: 'leve',
    localInsights: [
      'Aluguéis são 20–28% menores que em Antofagasta, mantendo boa empregabilidade em mineração, lítio e energia fotovoltaica.',
      'A conta de água potável e alimentos transportados encarecem um pouco frente à zona central, mas o gasto de inverno é baixo.',
      'Caldera e Bahía Inglesa ficam a 50 minutos de carro, sendo alternativa costeira muito buscada para fins de semana ou trabalho remoto.',
    ],
  }),
  defineCity({
    id: 'chillan',
    name: 'Chillán',
    shortName: 'Chillán',
    region: 'Región de Ñuble',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Capital de Ñuble & Custo Enxuto',
    summary:
      'Capital regional tranquila e bem conectada por trem rápido a Santiago (~4h) e perto das Termas de Chillán; excelente equilíbrio entre custo de moradia e serviços.',
    rentByHousingClp: {
      coliving_quarto: 185000,
      studio_compacto: 335000,
      depto_1_2q: 455000,
      casa_familia: 690000,
    },
    baseGastosComunesClp: 72000,
    baseBasicUtilitiesClp: 88000,
    winterHeatingPeakClp: 118000,
    foodIndex: 0.91,
    servicesIndex: 0.89,
    publicTransitPerAdultClp: 30000,
    carUrbanOverheadClp: 52000,
    privateSchoolPerChildClp: 310000,
    subsidizedSchoolPerChildClp: 72000,
    leasesOftenInUf: false,
    winterSeverity: 'frio',
    localInsights: [
      'Um dos melhores custos-benefícios urbanos do Chile: aluguéis até 45% abaixo de Santiago Providencia e mercado local muito competitivo.',
      'Conta com conexão ferroviária rápida (EFE Tren Chillán–Estación Central) e rodovia Ruta 5 para Concepción (1h15).',
      'Invernos frios com geadas e verões quentes exigem atenção à calefação de maio a agosto e ar-condicionado em janeiro/fevereiro.',
    ],
  }),
  defineCity({
    id: 'concepcion',
    name: 'Concepción / San Pedro de la Paz',
    shortName: 'Concepción',
    region: 'Región del Biobío',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Universitária & 2º Polo Urbano',
    summary:
      'Segundo maior eixo urbano-universitário do Chile, com ótima oferta de saúde, serviços, Biotren e aluguéis muito mais acessíveis que Santiago.',
    rentByHousingClp: {
      coliving_quarto: 220000,
      studio_compacto: 415000,
      depto_1_2q: 545000,
      casa_familia: 810000,
    },
    baseGastosComunesClp: 92000,
    baseBasicUtilitiesClp: 92000,
    winterHeatingPeakClp: 118000,
    foodIndex: 0.95,
    servicesIndex: 0.94,
    publicTransitPerAdultClp: 36000,
    carUrbanOverheadClp: 68000,
    privateSchoolPerChildClp: 355000,
    subsidizedSchoolPerChildClp: 82000,
    leasesOftenInUf: false,
    winterSeverity: 'frio',
    localInsights: [
      'Mediana real de 2 dormitórios gira em torno de CLP 520 mil – 600 mil (25–45% mais barato que Ñuñoa/Providencia).',
      'Invernos chuvosos e úmidos aumentam a conta de energia/gás em CLP 90 mil – 130 mil/mês entre maio e setembro.',
      'San Pedro de la Paz e Chiguayante são opções familiares com conexão pelo Biotren, mas atenção ao tráfego nas pontes no horário de pico.',
    ],
  }),
  defineCity({
    id: 'los_angeles',
    name: 'Los Ángeles',
    shortName: 'Los Ángeles',
    region: 'Región del Biobío',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Agroindustrial, Familiar & Acessível',
    summary:
      'Segunda maior cidade da Região do Biobío, forte polo agrícola, florestal e de serviços, com casas familiares amplas e aluguéis muito competitivos.',
    rentByHousingClp: {
      coliving_quarto: 185000,
      studio_compacto: 330000,
      depto_1_2q: 455000,
      casa_familia: 695000,
    },
    baseGastosComunesClp: 70000,
    baseBasicUtilitiesClp: 88000,
    winterHeatingPeakClp: 122000,
    foodIndex: 0.92,
    servicesIndex: 0.9,
    publicTransitPerAdultClp: 30000,
    carUrbanOverheadClp: 52000,
    privateSchoolPerChildClp: 320000,
    subsidizedSchoolPerChildClp: 74000,
    leasesOftenInUf: false,
    winterSeverity: 'frio',
    localInsights: [
      'Destaca-se pela oferta de casas amplas em condomínios fechados por valores equivalentes a um studio em Santiago.',
      'Possui hospital regional de alta complexidade, comércio completo e acesso direto à Ruta 5 Sur (1h30 de Concepción).',
      'Invernos frios e úmidos pedem calefação a pellet ou ar-condicionado inverter; considere restrições ambientais de uso de lenha.',
    ],
  }),
  defineCity({
    id: 'temuco_pucon',
    name: 'Temuco / Padre Las Casas',
    shortName: 'Temuco',
    region: 'Región de La Araucanía',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Polo Universitário da Araucanía',
    summary:
      'Capital comercial e universitária da Araucanía, com serviços completos, aeroporto próprio e aluguéis muito competitivos como base para explorar o sul.',
    rentByHousingClp: {
      coliving_quarto: 205000,
      studio_compacto: 365000,
      depto_1_2q: 495000,
      casa_familia: 750000,
    },
    baseGastosComunesClp: 84000,
    baseBasicUtilitiesClp: 92000,
    winterHeatingPeakClp: 145000,
    foodIndex: 0.95,
    servicesIndex: 0.93,
    publicTransitPerAdultClp: 34000,
    carUrbanOverheadClp: 58000,
    privateSchoolPerChildClp: 340000,
    subsidizedSchoolPerChildClp: 78000,
    leasesOftenInUf: false,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Avenida Alemania concentra os melhores edifícios, clínicas e restaurantes de Temuco com custo bem menor que Santiago ou Pucón.',
      'Calefação a pellet, gás ou ar-condicionado inverter é item obrigatório de maio a setembro (CLP 120 mil – 165 mil/mês).',
      'Verifique se o imóvel possui janelas termopanel — isso economiza até 30% na conta de aquecimento.',
    ],
  }),
  defineCity({
    id: 'pucon_villarrica',
    name: 'Pucón / Villarrica',
    shortName: 'Pucón / Villarrica',
    region: 'Región de La Araucanía',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Lago, Vulcão & Vida Remota',
    summary:
      'Destino lacustre mais procurado por famílias e profissionais remotos no sul do Chile, combinando natureza vulcânica, esportes outdoor e comunidade internacional.',
    rentByHousingClp: {
      coliving_quarto: 245000,
      studio_compacto: 465000,
      depto_1_2q: 660000,
      casa_familia: 1020000,
    },
    baseGastosComunesClp: 96000,
    baseBasicUtilitiesClp: 96000,
    winterHeatingPeakClp: 162000,
    foodIndex: 1.04,
    servicesIndex: 1.05,
    publicTransitPerAdultClp: 36000,
    carUrbanOverheadClp: 62000,
    privateSchoolPerChildClp: 385000,
    subsidizedSchoolPerChildClp: 86000,
    leasesOftenInUf: true,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Atenção ao tipo de contrato: muitos imóveis oferecem aluguel "março a dezembro" por conta da alta temporada turística de verão — exija contrato "año corrido".',
      'Villarrica costuma ter aluguéis 15–20% menores que o centro de Pucón mantendo vista para o lago e mais serviços anuais.',
      'Invernos chuvosos e frios exigem boa isolação térmica e reserva mensal dedicada à calefação (pellet, gás ou bomba de calor).',
    ],
  }),
  defineCity({
    id: 'valdivia',
    name: 'Valdivia',
    shortName: 'Valdivia',
    region: 'Región de Los Ríos',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Fluvial, Universitária & Verde',
    summary:
      'Reconhecida pela alta qualidade de vida, rios navegáveis, vida universitária e gastronomia; chuvas frequentes e inverno frio.',
    rentByHousingClp: {
      coliving_quarto: 225000,
      studio_compacto: 420000,
      depto_1_2q: 585000,
      casa_familia: 870000,
    },
    baseGastosComunesClp: 86000,
    baseBasicUtilitiesClp: 94000,
    winterHeatingPeakClp: 150000,
    foodIndex: 0.98,
    servicesIndex: 0.96,
    publicTransitPerAdultClp: 34000,
    carUrbanOverheadClp: 58000,
    privateSchoolPerChildClp: 360000,
    subsidizedSchoolPerChildClp: 82000,
    leasesOftenInUf: false,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Isla Teja é o setor mais desejado (junto à UACh), com valores acima da média do centro.',
      'A alta pluviosidade torna o isolamento térmico e calefação a pellet/gás essenciais no orçamento de inverno.',
      'Mercado de aluguéis aperta em fevereiro/março pela chegada de estudantes — negocie fora do pico se possível.',
    ],
  }),
  defineCity({
    id: 'osorno',
    name: 'Osorno',
    shortName: 'Osorno',
    region: 'Región de Los Lagos',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Agropecuária, Familiar & Custo-Benefício',
    summary:
      'Importante polo agroindustrial, comercial e universitário de Los Lagos, com aeroporto próprio, hospitais estruturados e aluguéis ~25–30% menores que Puerto Varas.',
    rentByHousingClp: {
      coliving_quarto: 205000,
      studio_compacto: 375000,
      depto_1_2q: 520000,
      casa_familia: 790000,
    },
    baseGastosComunesClp: 80000,
    baseBasicUtilitiesClp: 92000,
    winterHeatingPeakClp: 155000,
    foodIndex: 0.96,
    servicesIndex: 0.94,
    publicTransitPerAdultClp: 33000,
    carUrbanOverheadClp: 56000,
    privateSchoolPerChildClp: 350000,
    subsidizedSchoolPerChildClp: 80000,
    leasesOftenInUf: false,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Setor Oriente (Pilauco, Chuyaca e arredores da Av. Mackenna) concentra os bairros residenciais mais valorizados e seguros para famílias.',
      'Localização estratégica: a 1h15 de Puerto Varas/Valdivia, com aeroporto (Cañal Bajo) e acesso direto ao Paso Cardenal Samoré (Bariloche/Argentina).',
      'Inverno úmido e frio (maio–setembro) exige calefação a pellet ou ar-condicionado inverter, observando o plano PDA de restrição à lenha úmida.',
    ],
  }),
  defineCity({
    id: 'puerto_varas',
    name: 'Puerto Varas / Llanquihue',
    shortName: 'Puerto Varas',
    region: 'Región de Los Lagos',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Lago Llanquihue & Alta Qualidade de Vida',
    summary:
      'Forte migração residencial de famílias e executivos remotos às margens do Lago Llanquihue; infraestrutura boutique, aluguéis valorizados e inverno exigente.',
    rentByHousingClp: {
      coliving_quarto: 265000,
      studio_compacto: 510000,
      depto_1_2q: 735000,
      casa_familia: 1120000,
    },
    baseGastosComunesClp: 112000,
    baseBasicUtilitiesClp: 98000,
    winterHeatingPeakClp: 165000,
    foodIndex: 1.03,
    servicesIndex: 1.04,
    publicTransitPerAdultClp: 38000,
    carUrbanOverheadClp: 66000,
    privateSchoolPerChildClp: 430000,
    subsidizedSchoolPerChildClp: 92000,
    leasesOftenInUf: true,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Puerto Varas tem aluguéis 25–35% acima de Puerto Montt e Osorno (especialmente em Puerto Chico e parcelas com vista ao lago).',
      'Carro próprio faz muita diferença na região dos lagos devido às chuvas intensas e distâncias entre serviços.',
      'No inverno (maio–setembro), pellet/gás/eletricidade para aquecimento facilmente somam CLP 140 mil – 190 mil/mês.',
    ],
  }),
  defineCity({
    id: 'puerto_montt',
    name: 'Puerto Montt',
    shortName: 'Puerto Montt',
    region: 'Región de Los Lagos',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Capital de Los Lagos & Hub Logístico',
    summary:
      'Capital administrativa e principal aeroporto/porto da Região de Los Lagos, com indústria aquícola, serviços completos e aluguéis bem mais acessíveis que Puerto Varas.',
    rentByHousingClp: {
      coliving_quarto: 215000,
      studio_compacto: 395000,
      depto_1_2q: 550000,
      casa_familia: 840000,
    },
    baseGastosComunesClp: 86000,
    baseBasicUtilitiesClp: 95000,
    winterHeatingPeakClp: 160000,
    foodIndex: 0.99,
    servicesIndex: 0.98,
    publicTransitPerAdultClp: 35000,
    carUrbanOverheadClp: 60000,
    privateSchoolPerChildClp: 370000,
    subsidizedSchoolPerChildClp: 82000,
    leasesOftenInUf: false,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Permite trabalhar ou usufruir da região de Puerto Varas (20 min pela Ruta 5) pagando ~25% menos em aluguel e gastos comuns.',
      'Bairros como Valle Volcanes, Jardín Oriente e Pelluco são os mais procurados por famílias em busca de boa infraestrutura.',
      'O Aeroporto El Tepual oferece múltiplos voos diários para Santiago, Punta Arenas e Balmaceda.',
    ],
  }),
  defineCity({
    id: 'castro_chiloe',
    name: 'Castro / Chiloé',
    shortName: 'Castro / Chiloé',
    region: 'Región de Los Lagos',
    macroZone: 'centro_sul_lagos',
    shortTag: 'Ilha Grande, Cultura & Tranquilidade',
    summary:
      'Capital do Arquipélago de Chiloé, famosa pelos palafitos, vida comunitária tranquila e natureza insular; ideal para trabalho remoto com atenção à logística de balsas e inverno chuvoso.',
    rentByHousingClp: {
      coliving_quarto: 200000,
      studio_compacto: 370000,
      depto_1_2q: 505000,
      casa_familia: 780000,
    },
    baseGastosComunesClp: 64000,
    baseBasicUtilitiesClp: 96000,
    winterHeatingPeakClp: 162000,
    foodIndex: 1.05,
    servicesIndex: 0.98,
    publicTransitPerAdultClp: 32000,
    carUrbanOverheadClp: 60000,
    privateSchoolPerChildClp: 320000,
    subsidizedSchoolPerChildClp: 75000,
    leasesOftenInUf: false,
    winterSeverity: 'rigoroso',
    localInsights: [
      'A travessia de balsa pelo Canal de Chacao (até a conclusão da ponte) encarece frete de supermercado e serviços especializados em ~5%.',
      'Alta umidade e chuvas frequentes tornam fundamental escolher casas com bom isolamento, ventilação e calefação confiável.',
      'Internet de fibra óptica já cobre bem Castro e Ancud, mas em zonas rurais/parcelas confirme disponibilidade ou Starlink antes de fechar contrato.',
    ],
  }),
  defineCity({
    id: 'coyhaique',
    name: 'Coyhaique',
    shortName: 'Coyhaique',
    region: 'Región de Aysén',
    macroZone: 'extremo_sul',
    shortTag: 'Carretera Austral & Patagônia Verde',
    summary:
      'Capital da Região de Aysén e coração da Carretera Austral, cercada por montanhas e natureza selvagem; ritmo sereno e seguro, porém com custo logístico e de aquecimento altos.',
    rentByHousingClp: {
      coliving_quarto: 245000,
      studio_compacto: 445000,
      depto_1_2q: 625000,
      casa_familia: 950000,
    },
    baseGastosComunesClp: 76000,
    baseBasicUtilitiesClp: 108000,
    winterHeatingPeakClp: 185000,
    foodIndex: 1.18,
    servicesIndex: 1.09,
    publicTransitPerAdultClp: 34000,
    carUrbanOverheadClp: 68000,
    privateSchoolPerChildClp: 355000,
    subsidizedSchoolPerChildClp: 82000,
    leasesOftenInUf: false,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Diferente de Magallanes, Aysén não possui gás natural subsidiado — o inverno rigoroso com neve torna a calefação o principal peso sazonal (CLP 150 mil – 210 mil/mês).',
      'O frete terrestre/marítimo eleva o supermercado em ~18% frente a Santiago; compras planejadas fazem diferença.',
      'Conexão aérea feita pelo Aeroporto de Balmaceda (a 55 min de carro) com voos diretos para Santiago e Puerto Montt.',
    ],
  }),
  defineCity({
    id: 'puerto_natales',
    name: 'Puerto Natales',
    shortName: 'Puerto Natales',
    region: 'Región de Magallanes',
    macroZone: 'extremo_sul',
    shortTag: 'Porta de Torres del Paine & Fiordes',
    summary:
      'Cidade patagônica charmosa às margens do Fiorde Última Esperanza, porta de entrada para Torres del Paine, beneficiada pelo gás natural subsidiado de Magallanes.',
    rentByHousingClp: {
      coliving_quarto: 235000,
      studio_compacto: 430000,
      depto_1_2q: 595000,
      casa_familia: 890000,
    },
    baseGastosComunesClp: 68000,
    baseBasicUtilitiesClp: 84000,
    winterHeatingPeakClp: 74000,
    foodIndex: 1.17,
    servicesIndex: 1.07,
    publicTransitPerAdultClp: 32000,
    carUrbanOverheadClp: 60000,
    privateSchoolPerChildClp: 330000,
    subsidizedSchoolPerChildClp: 78000,
    leasesOftenInUf: false,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Assim como Punta Arenas, conta com gás natural subsidiado em Magallanes, mantendo a calefação acessível mesmo no inverno subantártico.',
      'A economia gira forte em torno do turismo (outubro a abril); no inverno a cidade fica bem mais tranquila e com oferta mais restrita de serviços.',
      'Alimentos frescos e itens importados fora da Zona Franca sofrem acréscimo de frete (~17% acima de Santiago).',
    ],
  }),
  defineCity({
    id: 'punta_arenas',
    name: 'Punta Arenas',
    shortName: 'Punta Arenas',
    region: 'Región de Magallanes',
    macroZone: 'extremo_sul',
    shortTag: 'Extremo Sul & Zona Franca',
    summary:
      'Capital da Patagônia chilena com Zona Franca e gás natural altamente subsidiado para aquecimento, porém frete encarece alimentos frescos.',
    rentByHousingClp: {
      coliving_quarto: 240000,
      studio_compacto: 445000,
      depto_1_2q: 630000,
      casa_familia: 940000,
    },
    baseGastosComunesClp: 74000,
    baseBasicUtilitiesClp: 82000, // Gás natural subsidiado em Magallanes!
    winterHeatingPeakClp: 72000, // Muito mais barato que Puerto Varas devido ao subsídio estatal de gás
    foodIndex: 1.15,
    servicesIndex: 1.06,
    publicTransitPerAdultClp: 35000,
    carUrbanOverheadClp: 58000,
    privateSchoolPerChildClp: 370000,
    subsidizedSchoolPerChildClp: 85000,
    leasesOftenInUf: false,
    winterSeverity: 'rigoroso',
    localInsights: [
      'Apesar do frio subantártico, Magallanes conta com gás natural subsidiado — a conta de calefação é menor do que em Valdivia ou Puerto Varas.',
      'Frutas, verduras e supermercado têm acréscimo médio de ~15% pelo frete até o extremo sul.',
      'A Zona Franca (ZonAustral) oferece veículos, pneus de inverno e vestuário térmico sem IVA/impostos aduaneiros.',
    ],
  }),
];

export const HOUSING_PROFILE_OPTIONS: {
  id: HousingProfileId;
  label: string;
  shortLabel: string;
  description: string;
  gcMultiplier: number;
  utilitiesMultiplier: number;
  heatingMultiplier: number;
  hasBrokerFee: boolean;
  setupMultiplier: number;
}[] = [
  {
    id: 'coliving_quarto',
    label: 'Quarto / Coliving',
    shortLabel: 'Coliving',
    description: 'Quarto individual com áreas comuns e contas rateadas (chegada inicial sem fiador).',
    gcMultiplier: 0.35,
    utilitiesMultiplier: 0.45,
    heatingMultiplier: 0.45,
    hasBrokerFee: false,
    setupMultiplier: 0.25,
  },
  {
    id: 'studio_compacto',
    label: 'Studio / 1 Dormitório',
    shortLabel: 'Studio / 1D',
    description: 'Apartamento de 1 dormitório (32–45 m²) para 1 pessoa ou casal sem filhos.',
    gcMultiplier: 0.78,
    utilitiesMultiplier: 0.78,
    heatingMultiplier: 0.72,
    hasBrokerFee: true,
    setupMultiplier: 0.7,
  },
  {
    id: 'depto_1_2q',
    label: 'Apartamento 2 Dormitórios',
    shortLabel: 'Depto 2D',
    description: 'Padrão equilibrado (55–75 m²) para casal com home office ou família pequena.',
    gcMultiplier: 1.0,
    utilitiesMultiplier: 1.0,
    heatingMultiplier: 1.0,
    hasBrokerFee: true,
    setupMultiplier: 1.0,
  },
  {
    id: 'casa_familia',
    label: 'Depto 3D / Casa Familiar',
    shortLabel: '3D / Casa',
    description: 'Imóvel amplo (90–130 m²) para famílias com filhos e dependentes.',
    gcMultiplier: 1.25,
    utilitiesMultiplier: 1.32,
    heatingMultiplier: 1.45,
    hasBrokerFee: true,
    setupMultiplier: 1.4,
  },
];

export const LIFESTYLE_TIER_OPTIONS: {
  id: LifestyleTierId;
  label: string;
  shortLabel: string;
  description: string;
  rentFactor: number;
  foodMultiplier: number;
  leisureBaseClp: number;
  leisureExtraAdultClp: number;
  leisureDependentClp: number;
}[] = [
  {
    id: 'economico',
    label: 'Essencial / Econômico',
    shortLabel: 'Econômico',
    description: 'Compras em feira livre e atacado, cozinha em casa e lazer moderado.',
    rentFactor: 0.9,
    foodMultiplier: 0.82,
    leisureBaseClp: 60000,
    leisureExtraAdultClp: 35000,
    leisureDependentClp: 22000,
  },
  {
    id: 'equilibrado',
    label: 'Equilibrado',
    shortLabel: 'Equilibrado',
    description: 'Supermercado + feira, alguns restaurantes/cafés no mês, farmácia e imprevistos.',
    rentFactor: 1.0,
    foodMultiplier: 1.0,
    leisureBaseClp: 125000,
    leisureExtraAdultClp: 55000,
    leisureDependentClp: 35000,
  },
  {
    id: 'confortavel',
    label: 'Confortável / Executivo',
    shortLabel: 'Confortável',
    description: 'Imóvel mais novo/localizado, restaurantes frequentes, academia e viagens curtas.',
    rentFactor: 1.16,
    foodMultiplier: 1.26,
    leisureBaseClp: 245000,
    leisureExtraAdultClp: 95000,
    leisureDependentClp: 55000,
  },
];

export const HEALTH_PLAN_OPTIONS: {
  id: HealthPlanId;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'fonasa',
    label: 'Fonasa (Rede Pública + Bonos)',
    shortLabel: 'Fonasa (7%)',
    description: 'Cobertura pública obrigatória (7% da renda); dependentes legais (cargas) entram sem adicional por cabeça.',
  },
  {
    id: 'isapre',
    label: 'Isapre (Plano Privado em UF)',
    shortLabel: 'Isapre (UF)',
    description: 'Planos privados cotados em UF (~2,6 a 4,2 UF por adulto + fator por dependente e clínicas privadas).',
  },
  {
    id: 'seguro_viagem',
    label: 'Seguro Internacional (Chegada s/ RUT)',
    shortLabel: 'Seguro Chegada',
    description: 'Opção transitória para os primeiros meses antes de emitir RUT definitivo e filiar-se à Fonasa/Isapre.',
  },
];

export const MOBILITY_MODE_OPTIONS: {
  id: MobilityModeId;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'transporte_publico',
    label: 'Transporte Público (Metrô / Red / Micro)',
    shortLabel: 'Público / Metrô',
    description: 'Uso diário de metrô/ônibus (com teto Dale QR de CLP 42 mil/adulto em Santiago).',
  },
  {
    id: 'misto_apps',
    label: 'Misto (Público + Uber/Cabify)',
    shortLabel: 'Misto + Apps',
    description: 'Transporte público no dia a dia combinado com corridas por aplicativo à noite/fins de semana.',
  },
  {
    id: 'carro_proprio',
    label: 'Carro Próprio (Combustível + TAG + Seguro)',
    shortLabel: 'Carro Próprio',
    description: 'Inclui gasolina (~CLP 1.350/L), seguro, manutenção diluída, estacionamento e pedágios urbanos (TAG).',
  },
];

export const EDUCATION_TIER_OPTIONS: {
  id: EducationTierId;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'publica_gratuita',
    label: 'Pública / Subvencionada Gratuita',
    shortLabel: 'Gratuita',
    description: 'Mensalidade zero (Lei de Inclusão); considera apenas materiais, uniforme e atividades (~CLP 32 mil/mês).',
  },
  {
    id: 'subvencionada',
    label: 'Particular Subvencionada (Copago)',
    shortLabel: 'Subvencionada',
    description: 'Colégios com financiamento compartilhado regulado pela Seremi (CLP 70 mil a 125 mil/filho).',
  },
  {
    id: 'particular_pagada',
    label: 'Particular Pagada / Bilíngue',
    shortLabel: 'Particular Pagada',
    description: 'Colégios privados sem subsídio estatal (CLP 290 mil a 610 mil+/filho conforme a cidade).',
  },
];

export const SEASON_MODE_OPTIONS: {
  id: SeasonModeId;
  label: string;
  shortLabel: string;
  description: string;
  heatingFactor: number;
}[] = [
  {
    id: 'media_anual',
    label: 'Média Anual (12 meses)',
    shortLabel: 'Média Anual',
    description: 'Rateia os meses de inverno (maio–setembro) ao longo do ano inteiro.',
    heatingFactor: 0.45,
  },
  {
    id: 'verao',
    label: 'Verão (Nov–Mar)',
    shortLabel: 'Verão',
    description: 'Contas mínimas de aquecimento; consumo doméstico padrão.',
    heatingFactor: 0.08,
  },
  {
    id: 'inverno',
    label: 'Inverno (Mai–Set · c/ Calefação)',
    shortLabel: 'Inverno (Pico)',
    description: 'Simula o pico real de contas no inverno (gás, parafina, pellet ou calefação central).',
    heatingFactor: 1.0,
  },
];

export const COST_CATEGORY_LABELS: Record<CostCategoryKey, string> = {
  moradia: 'Aluguel (Arriendo)',
  gastosComunesServicos: 'Gastos Comunes, Contas & Calefação',
  alimentacao: 'Supermercado, Feira & Alimentação',
  transporte: 'Mobilidade (Metrô / Apps / Carro)',
  saude: 'Saúde (Fonasa / Isapre / Seguro)',
  educacao: 'Educação & Colégio',
  lazerReserva: 'Lazer, Farmácia & Imprevistos',
};

export interface SimulatorPersonaPreset {
  id: string;
  label: string;
  subtitle: string;
  cityId: ChileCityId;
  compareCityId: ChileCityId;
  housingProfile: HousingProfileId;
  lifestyleTier: LifestyleTierId;
  healthPlan: HealthPlanId;
  mobilityMode: MobilityModeId;
  educationTier: EducationTierId;
  seasonMode: SeasonModeId;
  adults: number;
  dependentsCount: number;
  withoutLocalGuarantor: boolean;
}

export const SIMULATOR_PERSONA_PRESETS: SimulatorPersonaPreset[] = [
  {
    id: 'estudante_solo',
    label: 'Estudante / Solo Econômico',
    subtitle: 'Santiago Centro · Studio · Fonasa · Metrô',
    cityId: 'santiago_centro',
    compareCityId: 'concepcion',
    housingProfile: 'studio_compacto',
    lifestyleTier: 'economico',
    healthPlan: 'fonasa',
    mobilityMode: 'transporte_publico',
    educationTier: 'publica_gratuita',
    seasonMode: 'media_anual',
    adults: 1,
    dependentsCount: 0,
    withoutLocalGuarantor: true,
  },
  {
    id: 'remoto_litoral',
    label: 'Profissional Remoto',
    subtitle: 'Viña del Mar · Depto 2D · Seguro/Isapre · Misto',
    cityId: 'vina_valparaiso',
    compareCityId: 'santiago_nunoa',
    housingProfile: 'depto_1_2q',
    lifestyleTier: 'equilibrado',
    healthPlan: 'seguro_viagem',
    mobilityMode: 'misto_apps',
    educationTier: 'subvencionada',
    seasonMode: 'media_anual',
    adults: 1,
    dependentsCount: 0,
    withoutLocalGuarantor: true,
  },
  {
    id: 'casal_santiago',
    label: 'Casal em Santiago',
    subtitle: 'Ñuñoa · Depto 2D · Isapre · Metrô + Apps',
    cityId: 'santiago_nunoa',
    compareCityId: 'santiago_providencia',
    housingProfile: 'depto_1_2q',
    lifestyleTier: 'equilibrado',
    healthPlan: 'isapre',
    mobilityMode: 'misto_apps',
    educationTier: 'subvencionada',
    seasonMode: 'media_anual',
    adults: 2,
    dependentsCount: 0,
    withoutLocalGuarantor: false,
  },
  {
    id: 'familia_filhos',
    label: 'Família c/ 2 Filhos',
    subtitle: 'Providencia · 3D/Casa · Isapre · Subvencionada · Carro',
    cityId: 'santiago_providencia',
    compareCityId: 'puerto_varas',
    housingProfile: 'casa_familia',
    lifestyleTier: 'equilibrado',
    healthPlan: 'isapre',
    mobilityMode: 'carro_proprio',
    educationTier: 'subvencionada',
    seasonMode: 'media_anual',
    adults: 2,
    dependentsCount: 2,
    withoutLocalGuarantor: false,
  },
  {
    id: 'aposentado_norte',
    label: 'Aposentado / Renda Passiva',
    subtitle: 'La Serena · Depto 2D · Isapre · Clima Ameno',
    cityId: 'la_serena',
    compareCityId: 'valdivia',
    housingProfile: 'depto_1_2q',
    lifestyleTier: 'equilibrado',
    healthPlan: 'isapre',
    mobilityMode: 'misto_apps',
    educationTier: 'publica_gratuita',
    seasonMode: 'media_anual',
    adults: 2,
    dependentsCount: 0,
    withoutLocalGuarantor: false,
  },
];

export interface CostSimulatorInput {
  cityId: ChileCityId;
  compareCityId?: ChileCityId;
  housingProfile: HousingProfileId;
  lifestyleTier: LifestyleTierId;
  healthPlan?: HealthPlanId;
  mobilityMode?: MobilityModeId;
  educationTier?: EducationTierId;
  seasonMode?: SeasonModeId;
  withoutLocalGuarantor?: boolean;
  adults: number;
  dependentsCount: number;
  exchangeRateBrlClp: number;
  ufRateClp?: number;
  monthlyIncomeBrl?: number;
  categoryOverridesClp?: Partial<Record<CostCategoryKey, number>>;
}

export interface CostBreakdownItem {
  key: CostCategoryKey;
  label: string;
  clp: number;
  brl: number;
  uf: number;
  marketMinClp: number;
  marketMaxClp: number;
  detailHint: string;
  sharePercent: number;
  overridden: boolean;
}

export interface ArrivalCashBreakdown {
  firstMonthRentClp: number;
  guaranteeMonths: number;
  guaranteeDepositClp: number;
  brokerFeeWithIvaClp: number;
  notaryAndSetupClp: number;
  /** Total cash needed at contract signature (1st month + guarantee + broker + notary/setup) */
  moveInTotalClp: number;
  moveInTotalBrl: number;
  /** Non-rent upfront fees (guarantee + broker + notary/setup) — used for arrivalReserveClp */
  depositAndSetupClp: number;
  threeMonthsCushionClp: number;
  arrivalReserveClp: number;
  arrivalReserveBrl: number;
}

export interface CityCostEstimate {
  city: ChileCityProfile;
  breakdown: CostBreakdownItem[];
  monthlyClpTotal: number;
  monthlyBrlTotal: number;
  monthlyUfTotal: number;
  rentClp: number;
  rentUf: number;
  heatingIncludedClp: number;
  /** Chilean landlord rule: proven income >= 3x monthly rent */
  requiredMonthlyIncomeRentRuleClp: number;
  requiredMonthlyIncomeRentRuleBrl: number;
  meetsRentIncomeRule: boolean | null;
  arrival: ArrivalCashBreakdown;
  /** Backward-compatible top-level aliases */
  arrivalReserveClp: number;
  arrivalReserveBrl: number;
  depositAndSetupClp: number;
  threeMonthsCushionClp: number;
  incomeCoveragePercent: number | null;
  monthlyBalanceBrl: number | null;
}

export interface ComparisonCategoryRow {
  key: CostCategoryKey;
  label: string;
  primaryClp: number;
  compareClp: number;
  diffClp: number;
}

export interface CostComparisonEstimate {
  primary: CityCostEstimate;
  compare: CityCostEstimate | null;
  monthlyDiffClp: number;
  monthlyDiffBrl: number;
  annualDiffClp: number;
  annualDiffBrl: number;
  monthlyDiffPercent: number;
  rows: ComparisonCategoryRow[];
}

export interface SeasonalMonthPoint {
  monthIndex: number;
  monthLabel: string;
  seasonLabel: 'Verão' | 'Outono' | 'Inverno' | 'Primavera';
  primaryClp: number;
  primaryBrl: number;
  primaryHeatingClp: number;
  compareClp?: number;
  compareBrl?: number;
}

export interface RankedChileCityItem {
  city: ChileCityProfile;
  monthlyClpTotal: number;
  monthlyBrlTotal: number;
  monthlyUfTotal: number;
  rentClp: number;
  rentUf: number;
  winterMonthlyClp: number;
  arrivalReserveBrl: number;
  diffVsPrimaryPercent: number;
  rank: number;
}

export function getCityProfile(cityId: ChileCityId): ChileCityProfile {
  return CHILE_CITY_PROFILES.find((c) => c.id === cityId) || CHILE_CITY_PROFILES[0];
}

export function sanitizePositiveRate(rate: number | undefined): number {
  if (typeof rate === 'number' && Number.isFinite(rate) && rate >= 20 && rate <= 1000) {
    return Number(rate.toFixed(2));
  }
  return DEFAULT_BRL_TO_CLP_RATE;
}

export function sanitizeUfRate(rate: number | undefined): number {
  if (typeof rate === 'number' && Number.isFinite(rate) && rate >= 25000 && rate <= 90000) {
    return Math.round(rate);
  }
  return DEFAULT_UF_CLP_RATE;
}

export function clampAdults(adults: number): number {
  if (!Number.isFinite(adults)) return 1;
  return Math.max(1, Math.min(6, Math.round(adults)));
}

export function clampDependents(count: number): number {
  if (!Number.isFinite(count)) return 0;
  return Math.max(0, Math.min(8, Math.round(count)));
}

export function clpToBrl(clp: number, rateBrlClp: number): number {
  const safeRate = sanitizePositiveRate(rateBrlClp);
  return Math.round((clp / safeRate) * 100) / 100;
}

export function brlToClp(brl: number, rateBrlClp: number): number {
  const safeRate = sanitizePositiveRate(rateBrlClp);
  if (!Number.isFinite(brl) || brl <= 0) return 0;
  return Math.round(brl * safeRate);
}

export function clpToUf(clp: number, ufRateClp = DEFAULT_UF_CLP_RATE): number {
  const safeUf = sanitizeUfRate(ufRateClp);
  return Math.round((clp / safeUf) * 10) / 10;
}

function roundToThousandClp(val: number): number {
  return Math.max(0, Math.round(val / 1000) * 1000);
}

function resolveDefaultHealthPlan(tier: LifestyleTierId): HealthPlanId {
  return tier === 'economico' ? 'fonasa' : 'isapre';
}

function resolveDefaultMobilityMode(tier: LifestyleTierId): MobilityModeId {
  if (tier === 'economico') return 'transporte_publico';
  if (tier === 'confortavel') return 'carro_proprio';
  return 'misto_apps';
}

function resolveDefaultEducationTier(tier: LifestyleTierId): EducationTierId {
  if (tier === 'economico') return 'publica_gratuita';
  if (tier === 'confortavel') return 'particular_pagada';
  return 'subvencionada';
}

export function calculateCityCostEstimate(
  cityId: ChileCityId,
  input: Omit<CostSimulatorInput, 'cityId' | 'compareCityId'>,
  applyOverrides = true,
): CityCostEstimate {
  const city = getCityProfile(cityId);
  const housing =
    HOUSING_PROFILE_OPTIONS.find((h) => h.id === input.housingProfile) || HOUSING_PROFILE_OPTIONS[2];
  const tier =
    LIFESTYLE_TIER_OPTIONS.find((t) => t.id === input.lifestyleTier) || LIFESTYLE_TIER_OPTIONS[1];
  const healthPlan = input.healthPlan || resolveDefaultHealthPlan(tier.id);
  const mobilityMode = input.mobilityMode || resolveDefaultMobilityMode(tier.id);
  const educationTier = input.educationTier || resolveDefaultEducationTier(tier.id);
  const season =
    SEASON_MODE_OPTIONS.find((s) => s.id === (input.seasonMode || 'media_anual')) ||
    SEASON_MODE_OPTIONS[0];

  const adults = clampAdults(input.adults);
  const dependents = clampDependents(input.dependentsCount);
  const totalPeople = adults + dependents;
  const rate = sanitizePositiveRate(input.exchangeRateBrlClp);
  const ufRate = sanitizeUfRate(input.ufRateClp);

  // 1. Moradia (Arriendo real por tipologia e cidade)
  const rentBase = city.rentByHousingClp[housing.id];
  const moradiaClp = roundToThousandClp(rentBase * tier.rentFactor);

  // 2. Gastos Comunes + Serviços Básicos (Luz, Água, Gás, Fibra + Celular) + Calefação Sazonal
  const gcClp = roundToThousandClp(city.baseGastosComunesClp * housing.gcMultiplier);
  const occupancyScale = 1 + Math.max(0, totalPeople - 2) * 0.14 - (totalPeople === 1 ? 0.12 : 0);
  const basicUtilitiesClp = roundToThousandClp(
    city.baseBasicUtilitiesClp * housing.utilitiesMultiplier * Math.max(0.65, occupancyScale),
  );
  const heatingIncludedClp = roundToThousandClp(
    city.winterHeatingPeakClp * housing.heatingMultiplier * season.heatingFactor,
  );
  const gastosComunesServicosClp = gcClp + basicUtilitiesClp + heatingIncludedClp;

  // 3. Alimentação (Supermercado + Feira com economia de escala real por lar)
  // 1 adulto equilibrado ~220k CLP; cada adulto extra +155k CLP; cada dependente +105k CLP
  const baseFoodHouseholdClp = 220000 + Math.max(0, adults - 1) * 155000 + dependents * 105000;
  const alimentacaoClp = roundToThousandClp(baseFoodHouseholdClp * city.foodIndex * tier.foodMultiplier);

  // 4. Mobilidade (Transporte Público c/ teto Red/Dale QR, Misto c/ Apps, ou Carro Próprio)
  let transporteClp: number;
  let transportHint: string;
  if (mobilityMode === 'transporte_publico') {
    // Dependentes escolares pagam tarifa estudantil (TNE ~260 CLP -> ~12k/mês)
    transporteClp = roundToThousandClp(city.publicTransitPerAdultClp * adults + dependents * 12000);
    transportHint =
      city.macroZone === 'grande_santiago'
        ? `Metrô/Red (teto Dale QR CLP 42 mil/adulto${dependents > 0 ? ' + TNE escolar' : ''})`
        : `Transporte local (${adults} adulto(s)${dependents > 0 ? ` + ${dependents} TNE` : ''})`;
  } else if (mobilityMode === 'misto_apps') {
    const appsBudget = (tier.id === 'confortavel' ? 75000 : tier.id === 'economico' ? 35000 : 52000) * Math.min(2, adults);
    transporteClp = roundToThousandClp(
      city.publicTransitPerAdultClp * 0.85 * adults + appsBudget * city.servicesIndex + dependents * 14000,
    );
    transportHint = 'Metrô/ônibus diário + corridas Uber/Cabify';
  } else {
    // Carro próprio: gasolina (~125k), seguro (~52k), manutenção/permiso circulación (~48k), TAG/estacionamento local
    const fuelAndMaint = 225000 + Math.max(0, adults - 1) * 32000;
    const carTotal = (fuelAndMaint + city.carUrbanOverheadClp) * (tier.id === 'confortavel' ? 1.15 : 1.0);
    transporteClp = roundToThousandClp(carTotal);
    transportHint =
      city.macroZone === 'grande_santiago'
        ? 'Combustível, seguro, manutenção + TAG/estacionamento'
        : 'Combustível, seguro, manutenção e estacionamento';
  }

  // 5. Saúde (Fonasa 7% c/ cargas gratuitas vs Isapre em UF vs Seguro Chegada)
  let saudeClp: number;
  let healthHint: string;
  if (healthPlan === 'fonasa') {
    // Fonasa: 7% da renda tributável (mínimo legal ~37k + reserva de bonos/copagos); cargas familiares não pagam mensalidade extra
    const estimatedMonthlyClpIncome =
      typeof input.monthlyIncomeBrl === 'number' && input.monthlyIncomeBrl > 0
        ? Math.min(3500000, brlToClp(input.monthlyIncomeBrl, rate))
        : tier.id === 'confortavel'
          ? 2100000
          : tier.id === 'equilibrado'
            ? 1350000
            : 750000;
    const fonasa7Percent = Math.max(38000, Math.min(255000, estimatedMonthlyClpIncome * 0.07));
    const copagosBonos = 16000 * adults + 10000 * dependents;
    saudeClp = roundToThousandClp(fonasa7Percent + copagosBonos);
    healthHint = 'Cotização Fonasa (7% c/ dependentes incluídos) + bonos/copagos';
  } else if (healthPlan === 'isapre') {
    // Isapre: cotado em UF por beneficiário (~2.7–4.2 UF/adulto + ~1.6–2.4 UF/filho)
    const adultUf = tier.id === 'confortavel' ? 4.1 : tier.id === 'economico' ? 2.6 : 3.2;
    const childUf = tier.id === 'confortavel' ? 2.3 : tier.id === 'economico' ? 1.5 : 1.85;
    saudeClp = roundToThousandClp((adults * adultUf + dependents * childUf) * ufRate);
    healthHint = `Plano privado ~${(adults * adultUf + dependents * childUf).toFixed(1)} UF/mês (${adults} ad.${dependents > 0 ? ` + ${dependents} dep.` : ''})`;
  } else {
    // Seguro internacional / viagem mensal na chegada sem RUT
    const perPersonClp = tier.id === 'confortavel' ? 85000 : tier.id === 'economico' ? 52000 : 66000;
    saudeClp = roundToThousandClp(perPersonClp * adults + perPersonClp * 0.72 * dependents);
    healthHint = 'Seguro internacional provisório até emissão do RUT';
  }

  // 6. Educação (Somente se houver filhos/dependentes)
  let educacaoClp = 0;
  let educationHint = 'Sem dependentes em idade escolar';
  if (dependents > 0) {
    if (educationTier === 'publica_gratuita') {
      educacaoClp = roundToThousandClp(dependents * 32000);
      educationHint = `${dependents} filho(s) · Mensalidade gratuita + materiais/uniforme`;
    } else if (educationTier === 'subvencionada') {
      educacaoClp = roundToThousandClp(dependents * (city.subsidizedSchoolPerChildClp + 20000));
      educationHint = `${dependents} filho(s) · Copago subvencionado Seremi + materiais`;
    } else {
      educacaoClp = roundToThousandClp(dependents * (city.privateSchoolPerChildClp + 35000));
      educationHint = `${dependents} filho(s) · Mensalidade particular pagada (${city.shortName})`;
    }
  }

  // 7. Lazer, Farmácia, Roupas & Imprevistos
  const lazerReservaClp = roundToThousandClp(
    (tier.leisureBaseClp +
      Math.max(0, adults - 1) * tier.leisureExtraAdultClp +
      dependents * tier.leisureDependentClp) *
      city.servicesIndex,
  );

  const computedMap: Record<CostCategoryKey, number> = {
    moradia: moradiaClp,
    gastosComunesServicos: gastosComunesServicosClp,
    alimentacao: alimentacaoClp,
    transporte: transporteClp,
    saude: saudeClp,
    educacao: educacaoClp,
    lazerReserva: lazerReservaClp,
  };

  const detailHints: Record<CostCategoryKey, string> = {
    moradia: `${housing.shortLabel} em ${city.shortName} · ≈ ${clpToUf(moradiaClp, ufRate)} UF/mês`,
    gastosComunesServicos: `GC ${formatClpCompact(gcClp)} + contas ${formatClpCompact(basicUtilitiesClp)} + calefação ${formatClpCompact(heatingIncludedClp)}`,
    alimentacao: `Índice local ${Math.round(city.foodIndex * 100)}% · ${adults} ad.${dependents > 0 ? ` + ${dependents} dep.` : ''}`,
    transporte: transportHint,
    saude: healthHint,
    educacao: educationHint,
    lazerReserva: 'Restaurantes, farmácia, vestuário e reserva de imprevistos',
  };

  const keys: CostCategoryKey[] = [
    'moradia',
    'gastosComunesServicos',
    'alimentacao',
    'transporte',
    'saude',
    'educacao',
    'lazerReserva',
  ];

  const resolvedMap: Record<CostCategoryKey, { clp: number; overridden: boolean }> = {
    moradia: { clp: computedMap.moradia, overridden: false },
    gastosComunesServicos: { clp: computedMap.gastosComunesServicos, overridden: false },
    alimentacao: { clp: computedMap.alimentacao, overridden: false },
    transporte: { clp: computedMap.transporte, overridden: false },
    saude: { clp: computedMap.saude, overridden: false },
    educacao: { clp: computedMap.educacao, overridden: false },
    lazerReserva: { clp: computedMap.lazerReserva, overridden: false },
  };

  if (applyOverrides && input.categoryOverridesClp) {
    for (const k of keys) {
      const ov = input.categoryOverridesClp[k];
      if (typeof ov === 'number' && Number.isFinite(ov) && ov >= 0 && ov <= 20000000) {
        resolvedMap[k] = { clp: Math.round(ov), overridden: true };
      }
    }
  }

  const monthlyClpTotal = keys.reduce((acc, k) => acc + resolvedMap[k].clp, 0);
  const monthlyBrlTotal = clpToBrl(monthlyClpTotal, rate);
  const monthlyUfTotal = clpToUf(monthlyClpTotal, ufRate);

  const breakdown: CostBreakdownItem[] = keys.map((k) => {
    const clp = resolvedMap[k].clp;
    const baseVal = computedMap[k];
    const marketMinClp = baseVal > 0 ? roundToThousandClp(baseVal * 0.85) : 0;
    const marketMaxClp = baseVal > 0 ? roundToThousandClp(baseVal * 1.18) : 0;
    return {
      key: k,
      label: COST_CATEGORY_LABELS[k],
      clp,
      brl: clpToBrl(clp, rate),
      uf: clpToUf(clp, ufRate),
      marketMinClp,
      marketMaxClp,
      detailHint:
        k === 'moradia' && resolvedMap[k].overridden
          ? `Valor personalizado · ≈ ${clpToUf(clp, ufRate)} UF/mês`
          : detailHints[k],
      sharePercent: monthlyClpTotal > 0 ? Math.round((clp / monthlyClpTotal) * 1000) / 10 : 0,
      overridden: resolvedMap[k].overridden,
    };
  });

  // Real Chilean move-in cash math
  const effectiveRentClp = resolvedMap.moradia.clp;
  const guaranteeMonths = input.withoutLocalGuarantor ? 2 : 1;
  const guaranteeDepositClp = Math.round(effectiveRentClp * guaranteeMonths);
  // Corredoras cobram 50% de 1 aluguel + 19% IVA = 59.5% (coliving geralmente direto sem corretora)
  const brokerFeeWithIvaClp = housing.hasBrokerFee ? roundToThousandClp(effectiveRentClp * 0.595) : 0;
  // Notaría (~25k) + mobília/setup inicial de entrada
  const notaryAndSetupClp = roundToThousandClp(25000 + 220000 * housing.setupMultiplier);
  const depositAndSetupClp = guaranteeDepositClp + brokerFeeWithIvaClp + notaryAndSetupClp;
  const moveInTotalClp = effectiveRentClp + depositAndSetupClp;
  const threeMonthsCushionClp = monthlyClpTotal * 3;
  const arrivalReserveClp = depositAndSetupClp + threeMonthsCushionClp;
  const arrivalReserveBrl = clpToBrl(arrivalReserveClp, rate);

  const arrival: ArrivalCashBreakdown = {
    firstMonthRentClp: effectiveRentClp,
    guaranteeMonths,
    guaranteeDepositClp,
    brokerFeeWithIvaClp,
    notaryAndSetupClp,
    moveInTotalClp,
    moveInTotalBrl: clpToBrl(moveInTotalClp, rate),
    depositAndSetupClp,
    threeMonthsCushionClp,
    arrivalReserveClp,
    arrivalReserveBrl,
  };

  // Regra 3x Aluguel exigida por imobiliárias chilenas
  const requiredMonthlyIncomeRentRuleClp = effectiveRentClp * 3;
  const requiredMonthlyIncomeRentRuleBrl = clpToBrl(requiredMonthlyIncomeRentRuleClp, rate);

  const validIncomeBrl =
    typeof input.monthlyIncomeBrl === 'number' &&
    Number.isFinite(input.monthlyIncomeBrl) &&
    input.monthlyIncomeBrl > 0
      ? input.monthlyIncomeBrl
      : null;

  const incomeCoveragePercent =
    validIncomeBrl && monthlyBrlTotal > 0 ? Math.round((validIncomeBrl / monthlyBrlTotal) * 100) : null;
  const monthlyBalanceBrl =
    validIncomeBrl !== null ? Math.round((validIncomeBrl - monthlyBrlTotal) * 100) / 100 : null;
  const meetsRentIncomeRule =
    validIncomeBrl !== null ? validIncomeBrl >= requiredMonthlyIncomeRentRuleBrl : null;

  return {
    city,
    breakdown,
    monthlyClpTotal,
    monthlyBrlTotal,
    monthlyUfTotal,
    rentClp: effectiveRentClp,
    rentUf: clpToUf(effectiveRentClp, ufRate),
    heatingIncludedClp,
    requiredMonthlyIncomeRentRuleClp,
    requiredMonthlyIncomeRentRuleBrl,
    meetsRentIncomeRule,
    arrival,
    arrivalReserveClp,
    arrivalReserveBrl,
    depositAndSetupClp,
    threeMonthsCushionClp,
    incomeCoveragePercent,
    monthlyBalanceBrl,
  };
}

export function compareChileCityCosts(input: CostSimulatorInput): CostComparisonEstimate {
  const baseParams = {
    housingProfile: input.housingProfile,
    lifestyleTier: input.lifestyleTier,
    healthPlan: input.healthPlan,
    mobilityMode: input.mobilityMode,
    educationTier: input.educationTier,
    seasonMode: input.seasonMode,
    withoutLocalGuarantor: input.withoutLocalGuarantor,
    adults: input.adults,
    dependentsCount: input.dependentsCount,
    exchangeRateBrlClp: input.exchangeRateBrlClp,
    ufRateClp: input.ufRateClp,
    monthlyIncomeBrl: input.monthlyIncomeBrl,
    categoryOverridesClp: input.categoryOverridesClp,
  };

  const primary = calculateCityCostEstimate(input.cityId, baseParams, true);
  const compare =
    input.compareCityId && input.compareCityId !== input.cityId
      ? calculateCityCostEstimate(input.compareCityId, baseParams, false)
      : null;

  const monthlyDiffClp = compare ? compare.monthlyClpTotal - primary.monthlyClpTotal : 0;
  const monthlyDiffBrl = compare
    ? Math.round((compare.monthlyBrlTotal - primary.monthlyBrlTotal) * 100) / 100
    : 0;
  const annualDiffClp = monthlyDiffClp * 12;
  const annualDiffBrl = Math.round(monthlyDiffBrl * 12 * 100) / 100;
  const monthlyDiffPercent =
    compare && primary.monthlyClpTotal > 0
      ? Math.round((monthlyDiffClp / primary.monthlyClpTotal) * 1000) / 10
      : 0;

  const rows: ComparisonCategoryRow[] = primary.breakdown.map((item) => {
    const compareItem = compare?.breakdown.find((c) => c.key === item.key);
    const compareClp = compareItem ? compareItem.clp : 0;
    return {
      key: item.key,
      label: item.label,
      primaryClp: item.clp,
      compareClp,
      diffClp: compare ? compareClp - item.clp : 0,
    };
  });

  return {
    primary,
    compare,
    monthlyDiffClp,
    monthlyDiffBrl,
    annualDiffClp,
    annualDiffBrl,
    monthlyDiffPercent,
    rows,
  };
}

const MONTH_SEASON_CURVE: {
  label: string;
  seasonLabel: 'Verão' | 'Outono' | 'Inverno' | 'Primavera';
  heatingWeight: number;
}[] = [
  { label: 'Jan', seasonLabel: 'Verão', heatingWeight: 0.05 },
  { label: 'Fev', seasonLabel: 'Verão', heatingWeight: 0.05 },
  { label: 'Mar', seasonLabel: 'Outono', heatingWeight: 0.12 },
  { label: 'Abr', seasonLabel: 'Outono', heatingWeight: 0.35 },
  { label: 'Mai', seasonLabel: 'Outono', heatingWeight: 0.72 },
  { label: 'Jun', seasonLabel: 'Inverno', heatingWeight: 1.0 },
  { label: 'Jul', seasonLabel: 'Inverno', heatingWeight: 1.08 },
  { label: 'Ago', seasonLabel: 'Inverno', heatingWeight: 0.96 },
  { label: 'Set', seasonLabel: 'Primavera', heatingWeight: 0.65 },
  { label: 'Out', seasonLabel: 'Primavera', heatingWeight: 0.3 },
  { label: 'Nov', seasonLabel: 'Primavera', heatingWeight: 0.1 },
  { label: 'Dez', seasonLabel: 'Verão', heatingWeight: 0.05 },
];

export function buildAnnualSeasonalProjection(input: CostSimulatorInput): SeasonalMonthPoint[] {
  const rate = sanitizePositiveRate(input.exchangeRateBrlClp);
  const housing =
    HOUSING_PROFILE_OPTIONS.find((h) => h.id === input.housingProfile) || HOUSING_PROFILE_OPTIONS[2];

  const summerBasePrimary = calculateCityCostEstimate(
    input.cityId,
    { ...input, seasonMode: 'verao' },
    true,
  );
  const basePrimaryExHeating = Math.max(
    0,
    summerBasePrimary.monthlyClpTotal - summerBasePrimary.heatingIncludedClp,
  );

  const hasCompare = Boolean(input.compareCityId && input.compareCityId !== input.cityId);
  const summerBaseCompare =
    hasCompare && input.compareCityId
      ? calculateCityCostEstimate(input.compareCityId, { ...input, seasonMode: 'verao' }, false)
      : null;
  const baseCompareExHeating = summerBaseCompare
    ? Math.max(0, summerBaseCompare.monthlyClpTotal - summerBaseCompare.heatingIncludedClp)
    : 0;

  return MONTH_SEASON_CURVE.map((m, idx) => {
    const primaryHeatingClp = roundToThousandClp(
      summerBasePrimary.city.winterHeatingPeakClp * housing.heatingMultiplier * m.heatingWeight,
    );
    const primaryClp = basePrimaryExHeating + primaryHeatingClp;
    let compareClp: number | undefined;
    let compareBrl: number | undefined;
    if (summerBaseCompare) {
      const compareHeating = roundToThousandClp(
        summerBaseCompare.city.winterHeatingPeakClp * housing.heatingMultiplier * m.heatingWeight,
      );
      compareClp = baseCompareExHeating + compareHeating;
      compareBrl = clpToBrl(compareClp, rate);
    }
    return {
      monthIndex: idx + 1,
      monthLabel: m.label,
      seasonLabel: m.seasonLabel,
      primaryClp,
      primaryBrl: clpToBrl(primaryClp, rate),
      primaryHeatingClp,
      compareClp,
      compareBrl,
    };
  });
}

export function rankAllChileCitiesForProfile(
  input: Omit<CostSimulatorInput, 'compareCityId'>,
  macroZoneFilter?: ChileMacroZone | 'todas',
): RankedChileCityItem[] {
  const basePrimary = calculateCityCostEstimate(input.cityId, input, false);
  const cities =
    macroZoneFilter && macroZoneFilter !== 'todas'
      ? CHILE_CITY_PROFILES.filter((c) => c.macroZone === macroZoneFilter)
      : CHILE_CITY_PROFILES;

  const evaluated = cities.map((city) => {
    const est = calculateCityCostEstimate(city.id, input, false);
    const winterEst = calculateCityCostEstimate(city.id, { ...input, seasonMode: 'inverno' }, false);
    const diffVsPrimaryPercent =
      basePrimary.monthlyClpTotal > 0
        ? Math.round(((est.monthlyClpTotal - basePrimary.monthlyClpTotal) / basePrimary.monthlyClpTotal) * 1000) /
          10
        : 0;
    return {
      city,
      monthlyClpTotal: est.monthlyClpTotal,
      monthlyBrlTotal: est.monthlyBrlTotal,
      monthlyUfTotal: est.monthlyUfTotal,
      rentClp: est.rentClp,
      rentUf: est.rentUf,
      winterMonthlyClp: winterEst.monthlyClpTotal,
      arrivalReserveBrl: est.arrivalReserveBrl,
      diffVsPrimaryPercent,
      rank: 0,
    };
  });

  evaluated.sort((a, b) => a.monthlyClpTotal - b.monthlyClpTotal);
  return evaluated.map((item, index) => ({ ...item, rank: index + 1 }));
}

export interface DerivedSimulatorDefaults {
  cityId: ChileCityId;
  compareCityId: ChileCityId;
  housingProfile: HousingProfileId;
  lifestyleTier: LifestyleTierId;
  healthPlan: HealthPlanId;
  mobilityMode: MobilityModeId;
  educationTier: EducationTierId;
  seasonMode: SeasonModeId;
  adults: number;
  dependentsCount: number;
  exchangeRateBrlClp: number;
  monthlyIncomeBrl?: number;
  diagnosticBased: boolean;
  diagnosticGoal?: string;
  summaryBannerText: string;
}

const OBJECTIVE_LABELS: Record<string, string> = {
  trabalho_formal: 'Trabalho formal / Contrato local',
  servicos_90d: 'Prestação de serviços (até 90 dias)',
  nomade_digital: 'Trabalho remoto / Nômade digital',
  empreender_investir: 'Empreender / Investidor',
  estudar: 'Estudos acadêmicos',
  aposentado_renda: 'Aposentado / Renda passiva',
  tratamento_medico: 'Tratamento médico',
  religioso: 'Atividades religiosas',
  humanitario: 'Motivos humanitários',
  temporada: 'Trabalho sazonal',
  dependente_titular: 'Reagrupamento / Dependente',
  explorar: 'Mudança planejada (Mercosul / Geral)',
};

export function deriveSimulatorDefaultsFromDiagnostic(params: {
  lead?: Lead | null;
  client?: Client | null;
  dependents?: Dependent[];
  empresa?: Partial<EmpresaConfig> | null;
}): DerivedSimulatorDefaults {
  const answers: Partial<DiagnosticAnswers> | undefined = params.lead?.respostasTriagem;
  const dependentsCountFromPortal = params.dependents?.length || 0;
  const dependentsFromLead = typeof answers?.quantidadeDependentes === 'number' ? answers.quantidadeDependentes : 0;
  const hasPartnerInComp =
    answers?.composicaoFamiliar === 'casal' ||
    answers?.composicaoFamiliar === 'familia_com_filhos' ||
    Boolean(params.dependents?.some((d) => d.parentesco === 'Cônjuge' || d.parentesco === 'Companheiro(a)'));

  const adults = hasPartnerInComp ? 2 : 1;
  const totalDepsFromAnswers = answers?.familiaAcompanhante ? Math.max(dependentsFromLead, hasPartnerInComp ? 1 : 0) : 0;
  const childDependents =
    dependentsCountFromPortal > 0
      ? Math.max(0, dependentsCountFromPortal - (hasPartnerInComp ? 1 : 0))
      : Math.max(0, totalDepsFromAnswers - (hasPartnerInComp ? 1 : 0));

  const objective = answers?.objetivo || '';
  const passiveIncomeTier = answers?.faixaRendaMensalUsd;

  let cityId: ChileCityId = 'santiago_nunoa';
  let compareCityId: ChileCityId = 'vina_valparaiso';

  if (objective === 'nomade_digital') {
    cityId = 'vina_valparaiso';
    compareCityId = 'santiago_nunoa';
  } else if (objective === 'aposentado_renda') {
    cityId = 'la_serena';
    compareCityId = 'vina_valparaiso';
  } else if (objective === 'trabalho_formal' || objective === 'empreender_investir') {
    cityId = 'santiago_providencia_las_condes';
    compareCityId = 'santiago_nunoa';
  } else if (objective === 'estudar') {
    cityId = 'santiago_centro';
    compareCityId = 'concepcion';
  }

  let housingProfile: HousingProfileId = 'depto_1_2q';
  if (childDependents >= 1) {
    housingProfile = 'casa_familia';
  } else if (adults === 1 && (objective === 'estudar' || objective === 'temporada')) {
    housingProfile = 'studio_compacto';
  }

  let lifestyleTier: LifestyleTierId = 'equilibrado';
  if (objective === 'empreender_investir' || passiveIncomeTier === 'acima_2500') {
    lifestyleTier = 'confortavel';
  } else if (objective === 'estudar' || passiveIncomeTier === 'abaixo_1000') {
    lifestyleTier = 'economico';
  }

  const healthPlan: HealthPlanId =
    objective === 'estudar' || lifestyleTier === 'economico'
      ? 'fonasa'
      : objective === 'nomade_digital'
        ? 'seguro_viagem'
        : 'isapre';

  const mobilityMode: MobilityModeId =
    childDependents >= 2 || lifestyleTier === 'confortavel'
      ? 'carro_proprio'
      : lifestyleTier === 'economico'
        ? 'transporte_publico'
        : 'misto_apps';

  const educationTier: EducationTierId =
    lifestyleTier === 'confortavel'
      ? 'particular_pagada'
      : lifestyleTier === 'economico'
        ? 'publica_gratuita'
        : 'subvencionada';

  const rawEmpresaRate = params.empresa?.taxaCambioBrlClp;
  const exchangeRateBrlClp =
    rawEmpresaRate === 165 ? DEFAULT_BRL_TO_CLP_RATE : sanitizePositiveRate(rawEmpresaRate);
  const monthlyIncomeBrl =
    typeof params.client?.rendaMensal === 'number' && params.client.rendaMensal > 0
      ? params.client.rendaMensal
      : undefined;

  const diagnosticBased = Boolean(answers || params.lead?.subcategoriaSugerida || dependentsCountFromPortal > 0);
  const goalLabel = OBJECTIVE_LABELS[objective] || params.client?.objetivoChile || params.lead?.subcategoriaSugerida;

  const summaryBannerText = diagnosticBased
    ? `Pré-preenchido com seu histórico (${goalLabel || 'Diagnóstico salvo'} · ${adults} adulto(s) e ${childDependents} dependente(s)).`
    : `Parâmetros calibrados com referências reais do mercado chileno 2026 (${CHILE_CITY_PROFILES.length} localidades nas 16 regiões, UF, Fonasa/Isapre e sazonalidade).`;

  return {
    cityId,
    compareCityId,
    housingProfile,
    lifestyleTier,
    healthPlan,
    mobilityMode,
    educationTier,
    seasonMode: 'media_anual',
    adults,
    dependentsCount: childDependents,
    exchangeRateBrlClp,
    monthlyIncomeBrl,
    diagnosticBased,
    diagnosticGoal: goalLabel || undefined,
    summaryBannerText,
  };
}

export function sortCostSimulationsNewestFirst(items: ClientCostSimulation[]): ClientCostSimulation[] {
  return [...items].sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
}

export function formatClp(value: number): string {
  return `CLP ${Math.round(value).toLocaleString('pt-BR')}`;
}

export function formatClpCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1000000) {
    return `CLP ${(value / 1000000).toFixed(2).replace('.', ',')}M`;
  }
  if (abs >= 1000) {
    return `CLP ${Math.round(value / 1000)} mil`;
  }
  return formatClp(value);
}

export function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatUf(value: number): string {
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} UF`;
}

export function formatDisplayCurrency(
  clp: number,
  currency: CostDisplayCurrency,
  rateBrlClp: number,
  ufRateClp = DEFAULT_UF_CLP_RATE,
): string {
  if (currency === 'BRL') return formatBrl(clpToBrl(clp, rateBrlClp));
  if (currency === 'UF') return formatUf(clpToUf(clp, ufRateClp));
  return formatClp(clp);
}
