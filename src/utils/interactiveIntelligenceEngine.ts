import type { ChileCityId } from '../types/domain';
import {
  CHILE_CITY_PROFILES,
  DEFAULT_BRL_TO_CLP_RATE,
  DEFAULT_UF_CLP_RATE,
  brlToClp,
  calculateCityCostEstimate,
  clpToBrl,
  clpToUf,
  formatBrl,
  formatClp,
  formatClpCompact,
  formatUf,
  getCityProfile,
  sanitizePositiveRate,
  sanitizeUfRate,
  type ChileCityProfile,
} from './chileCostOfLiving';
import type { SimpleHouseholdProfile } from './relocationToolsEngine';
import type { ToolsSharedProfile } from './toolsSharedProfile';

export interface LiveRatesSnapshot {
  brlToClp: number;
  ufClp: number;
  usdToClp?: number;
  usdToBrl?: number;
}

export interface CurrencyConversionInstantResult {
  sourceCurrency: 'BRL' | 'CLP' | 'UF' | 'USD';
  sourceAmount: number;
  brl: number;
  clp: number;
  uf: number;
  usd: number;
  headline: string;
  subline: string;
  affordableCities: Array<{
    city: ChileCityProfile;
    monthlyBrl: number;
    surplusBrl: number;
  }>;
}

export interface IntelligentCitySearchHit {
  city: ChileCityProfile;
  monthlyBrl: number;
  monthlyClp: number;
  monthlyUf: number;
  rentBrl: number;
  arrivalReserveBrl: number;
  score: number;
}

export interface CopilotActionLink {
  label: string;
  path: string;
  cityId?: ChileCityId;
  emphasis?: 'primary' | 'secondary';
}

export interface CopilotLocalResolution {
  kind: 'instant_answer' | 'delegate_to_legal_ai';
  title?: string;
  body?: string;
  bullets?: string[];
  metrics?: Array<{ label: string; value: string; sublabel?: string }>;
  actions?: CopilotActionLink[];
  detectedCityId?: ChileCityId;
}

export interface CopilotSuggestionChip {
  label: string;
  prompt: string;
}

export function normalizeIntelligentText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseLocalizedNumber(raw: string): number | null {
  let clean = raw.trim().replace(/\s+/g, '');
  if (!clean) return null;

  let multiplier = 1;
  if (/m(ilhao|ilhoes)?$/i.test(clean)) {
    multiplier = 1_000_000;
    clean = clean.replace(/m(ilhao|ilhoes)?$/i, '');
  } else if (/(k|mil)$/i.test(clean)) {
    multiplier = 1_000;
    clean = clean.replace(/(k|mil)$/i, '');
  }

  // Handle Brazilian/Chilean formatting: 1.500.000,50 or 8.500 or 25,5
  const dotCount = (clean.match(/\./g) || []).length;
  const commaCount = (clean.match(/,/g) || []).length;

  if (dotCount > 0 && commaCount > 0) {
    // Dots are thousands separators, comma is decimal
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else if (commaCount === 1) {
    const afterComma = clean.split(',')[1] || '';
    if (afterComma.length === 3 && clean.split(',')[0].length <= 3) {
      clean = clean.replace(',', '');
    } else {
      clean = clean.replace(',', '.');
    }
  } else if (dotCount > 1) {
    clean = clean.replace(/\./g, '');
  } else if (dotCount === 1) {
    const afterDot = clean.split('.')[1] || '';
    if (afterDot.length === 3) {
      clean = clean.replace('.', '');
    }
  }

  const parsed = Number(clean);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed * multiplier;
}

function estimateCityForHousehold(
  cityId: ChileCityId,
  household: SimpleHouseholdProfile,
  rates: LiveRatesSnapshot,
) {
  const brlToClpRate = sanitizePositiveRate(rates.brlToClp || DEFAULT_BRL_TO_CLP_RATE);
  const ufClpRate = sanitizeUfRate(rates.ufClp || DEFAULT_UF_CLP_RATE);
  const adults = household === 'solo' ? 1 : 2;
  const dependentsCount = household === 'familia' ? 1 : 0;
  const housingProfile =
    household === 'solo'
      ? 'studio_compacto'
      : household === 'casal'
        ? 'depto_1_2q'
        : 'casa_familia';

  const est = calculateCityCostEstimate(cityId, {
    housingProfile,
    lifestyleTier: 'equilibrado',
    healthPlan: 'isapre',
    mobilityMode: getCityProfile(cityId).macroZone === 'grande_santiago' ? 'transporte_publico' : 'misto_apps',
    educationTier: dependentsCount > 0 ? 'subvencionada' : 'publica_gratuita',
    seasonMode: 'media_anual',
    withoutLocalGuarantor: true,
    adults,
    dependentsCount,
    exchangeRateBrlClp: brlToClpRate,
    ufRateClp: ufClpRate,
  });

  const rentClp = getCityProfile(cityId).rentByHousingClp[housingProfile];
  return {
    est,
    rentBrl: Math.round(clpToBrl(rentClp, brlToClpRate)),
  };
}

/**
 * Detects currency expressions in natural user input and computes real-time
 * BRL / CLP / UF / USD conversions + affordable Chilean cities if the amount
 * looks like a monthly budget.
 */
export function parseLiveCurrencyQuery(
  rawQuery: string,
  rates: LiveRatesSnapshot,
  household: SimpleHouseholdProfile = 'casal',
): CurrencyConversionInstantResult | null {
  const q = rawQuery.trim();
  if (!q) return null;

  const brlToClpRate = sanitizePositiveRate(rates.brlToClp || DEFAULT_BRL_TO_CLP_RATE);
  const ufClpRate = sanitizeUfRate(rates.ufClp || DEFAULT_UF_CLP_RATE);
  const usdToClpRate = rates.usdToClp && rates.usdToClp > 100 ? rates.usdToClp : 950;
  const usdToBrlRate =
    rates.usdToBrl && rates.usdToBrl > 1
      ? rates.usdToBrl
      : Math.max(1, usdToClpRate / brlToClpRate);

  const numPattern = '([0-9]+(?:[.,][0-9]+)*(?:\\s*(?:mil|k|m|milhao|milhoes))?)';
  const norm = normalizeIntelligentText(q);

  let sourceCurrency: 'BRL' | 'CLP' | 'UF' | 'USD' | null = null;
  let sourceAmount: number | null = null;

  // Match explicit currency prefixes/suffixes
  const patterns: Array<{ currency: 'BRL' | 'CLP' | 'UF' | 'USD'; regex: RegExp }> = [
    { currency: 'UF', regex: new RegExp(`(?:\\buf\\s*${numPattern}|${numPattern}\\s*ufs?\\b)`, 'i') },
    { currency: 'USD', regex: new RegExp(`(?:(?:us\\$|usd|dolar(?:es)?)\\s*${numPattern}|${numPattern}\\s*(?:usd|us\\$|dolar(?:es)?))`, 'i') },
    { currency: 'BRL', regex: new RegExp(`(?:(?:r\\$|brl)\\s*${numPattern}|${numPattern}\\s*(?:reais|real|brl|r\\$))`, 'i') },
    { currency: 'CLP', regex: new RegExp(`(?:(?:clp|pesos?)\\s*${numPattern}|${numPattern}\\s*(?:clp|pesos?(?:\\s+chilenos?)?))`, 'i') },
  ];

  for (const p of patterns) {
    const match = p.regex.exec(norm);
    if (match) {
      const captured = match[1] || match[2];
      const parsed = captured ? parseLocalizedNumber(captured) : null;
      if (parsed && parsed > 0) {
        sourceCurrency = p.currency;
        sourceAmount = parsed;
        break;
      }
    }
  }

  // Fallback for budget phrases like "com 8000 por mes" or "orcamento 10000"
  if (!sourceCurrency) {
    const budgetMatch = /(?:com|orcamento|renda|salario|ganho|tenho)\s+(?:de\s+)?([0-9]+(?:[.,][0-9]+)*(?:\s*(?:mil|k))?)/i.exec(norm);
    if (budgetMatch?.[1]) {
      const parsed = parseLocalizedNumber(budgetMatch[1]);
      if (parsed && parsed >= 1000 && parsed <= 150_000) {
        sourceCurrency = 'BRL';
        sourceAmount = parsed;
      } else if (parsed && parsed > 150_000) {
        sourceCurrency = 'CLP';
        sourceAmount = parsed;
      }
    }
  }

  if (!sourceCurrency || !sourceAmount) return null;

  let brl = 0;
  let clp = 0;
  let uf = 0;
  let usd = 0;

  if (sourceCurrency === 'BRL') {
    brl = sourceAmount;
    clp = brlToClp(brl, brlToClpRate);
    uf = clpToUf(clp, ufClpRate);
    usd = brl / usdToBrlRate;
  } else if (sourceCurrency === 'CLP') {
    clp = sourceAmount;
    brl = clpToBrl(clp, brlToClpRate);
    uf = clpToUf(clp, ufClpRate);
    usd = clp / usdToClpRate;
  } else if (sourceCurrency === 'UF') {
    uf = sourceAmount;
    clp = uf * ufClpRate;
    brl = clpToBrl(clp, brlToClpRate);
    usd = clp / usdToClpRate;
  } else {
    usd = sourceAmount;
    clp = usd * usdToClpRate;
    brl = clpToBrl(clp, brlToClpRate);
    uf = clpToUf(clp, ufClpRate);
  }

  const roundedBrl = Math.round(brl * 100) / 100;
  const roundedClp = Math.round(clp);
  const roundedUf = Math.round(uf * 100) / 100;
  const roundedUsd = Math.round(usd);

  const sourceLabel =
    sourceCurrency === 'BRL'
      ? formatBrl(roundedBrl)
      : sourceCurrency === 'CLP'
        ? formatClp(roundedClp)
        : sourceCurrency === 'UF'
          ? formatUf(roundedUf)
          : `US$ ${roundedUsd.toLocaleString('pt-BR')}`;

  const headline =
    sourceCurrency === 'BRL'
      ? `${sourceLabel} ≈ ${formatClp(roundedClp)} · ${formatUf(roundedUf)}`
      : `${sourceLabel} ≈ ${formatBrl(roundedBrl)} · ${sourceCurrency === 'UF' ? formatClp(roundedClp) : formatUf(roundedUf)}`;

  const subline = `Câmbio ao vivo: R$ 1 = ${Math.round(brlToClpRate)} CLP · 1 UF = ${formatClp(ufClpRate)} · ≈ US$ ${roundedUsd.toLocaleString('pt-BR')}`;

  // If the converted BRL amount is within plausible monthly relocation budget range, rank top fitting cities
  let affordableCities: CurrencyConversionInstantResult['affordableCities'] = [];
  if (roundedBrl >= 3500 && roundedBrl <= 60000) {
    const evaluated = CHILE_CITY_PROFILES.map((city) => {
      const { est } = estimateCityForHousehold(city.id, household, rates);
      return {
        city,
        monthlyBrl: est.monthlyBrlTotal,
        surplusBrl: Math.round(roundedBrl - est.monthlyBrlTotal),
      };
    });
    const fitting = evaluated
      .filter((e) => e.surplusBrl >= 0)
      .sort((a, b) => b.monthlyBrl - a.monthlyBrl);
    affordableCities = (fitting.length > 0 ? fitting : evaluated.sort((a, b) => a.monthlyBrl - b.monthlyBrl)).slice(0, 4);
  }

  return {
    sourceCurrency,
    sourceAmount,
    brl: roundedBrl,
    clp: roundedClp,
    uf: roundedUf,
    usd: roundedUsd,
    headline,
    subline,
    affordableCities,
  };
}

/**
 * Searches all 27 Chilean cities by name, region, macro-zone, or lifestyle tags
 * and returns live monthly BRL/CLP/UF estimates.
 */
export function searchChileCitiesIntelligent(
  rawQuery: string,
  household: SimpleHouseholdProfile,
  rates: LiveRatesSnapshot,
  limit = 6,
): IntelligentCitySearchHit[] {
  const norm = normalizeIntelligentText(rawQuery);
  if (!norm || norm.length < 2) return [];
  const tokens = norm.split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const scored: IntelligentCitySearchHit[] = [];

  for (const city of CHILE_CITY_PROFILES) {
    const haystack = normalizeIntelligentText(
      `${city.name} ${city.shortName} ${city.region} ${city.shortTag} ${city.summary} ${city.macroZone.replace(/_/g, ' ')} ${city.localInsights.join(' ')}`,
    );
    const shortNorm = normalizeIntelligentText(city.shortName);
    const nameNorm = normalizeIntelligentText(city.name);

    let score = 0;
    if (shortNorm === norm || nameNorm === norm) {
      score += 100;
    } else if (shortNorm.startsWith(norm) || nameNorm.startsWith(norm)) {
      score += 75;
    } else if (nameNorm.includes(norm)) {
      score += 55;
    } else if (tokens.every((tok) => haystack.includes(tok))) {
      score += 35;
    } else {
      const partialMatches = tokens.filter((tok) => shortNorm.includes(tok) || nameNorm.includes(tok)).length;
      if (partialMatches > 0) {
        score += partialMatches * 25;
      }
    }

    if (score > 0) {
      const { est, rentBrl } = estimateCityForHousehold(city.id, household, rates);
      scored.push({
        city,
        monthlyBrl: est.monthlyBrlTotal,
        monthlyClp: est.monthlyClpTotal,
        monthlyUf: est.monthlyUfTotal,
        rentBrl,
        arrivalReserveBrl: est.arrivalReserveBrl,
        score,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score || a.monthlyBrl - b.monthlyBrl).slice(0, limit);
}

const CITY_MATCH_ALIASES: Array<{ id: ChileCityId; aliases: string[] }> = CHILE_CITY_PROFILES.map((c) => {
  const baseAliases = new Set<string>([
    normalizeIntelligentText(c.shortName),
    normalizeIntelligentText(c.name),
  ]);
  for (const part of c.name.split('/')) {
    const clean = normalizeIntelligentText(part);
    if (clean.length >= 4) baseAliases.add(clean);
  }
  if (c.id === 'castro_chiloe') baseAliases.add('chiloe');
  if (c.id === 'vina_valparaiso') baseAliases.add('vina');
  if (c.id === 'santiago_providencia_las_condes') {
    baseAliases.add('las condes');
    baseAliases.add('vitacura');
  }
  if (c.id === 'santiago_nunoa') baseAliases.add('nunoa');
  if (c.id === 'calama_san_pedro') baseAliases.add('atacama');
  if (c.id === 'pucon_villarrica') {
    baseAliases.add('pucon');
    baseAliases.add('villarrica');
  }
  return { id: c.id, aliases: Array.from(baseAliases).sort((a, b) => b.length - a.length) };
});

export function extractMentionedCities(rawQuestion: string): ChileCityProfile[] {
  const norm = normalizeIntelligentText(rawQuestion);
  if (!norm) return [];

  const found: Array<{ id: ChileCityId; pos: number }> = [];
  for (const entry of CITY_MATCH_ALIASES) {
    for (const alias of entry.aliases) {
      if (alias.length < 4) continue;
      const idx = norm.indexOf(alias);
      if (idx !== -1) {
        if (!found.some((f) => f.id === entry.id)) {
          found.push({ id: entry.id, pos: idx });
        }
        break;
      }
    }
  }

  return found
    .sort((a, b) => a.pos - b.pos)
    .map((f) => getCityProfile(f.id));
}

/**
 * Resolves city comparisons, city cost breakdowns, live currency conversions,
 * and budget affordability queries instantaneously on the client, and cleanly
 * delegates legal / SERMIG / visa questions to the server-side Gemini AI route.
 */
export function resolveCopilotLocalAnswer(
  rawQuestion: string,
  ctx: {
    profile: ToolsSharedProfile;
    rates: LiveRatesSnapshot;
  },
): CopilotLocalResolution {
  const q = rawQuestion.trim();
  const norm = normalizeIntelligentText(q);
  const { profile, rates } = ctx;
  const householdLabel =
    profile.household === 'solo' ? '1 pessoa' : profile.household === 'casal' ? 'Casal' : 'Família';

  // Detect legal/immigration intent first so mixed questions ("posso pedir visto morando em Osorno?") still go to Legal AI
  const isLegalQuestion =
    /(visto|visa|sermig|ley\s*21|decreto|turista|mercosul|mercosur|apostila|antecedente|rut\b|pdi\b|definitiva|prorrog|rejeic|imposto|receita|sii|saida definitiva|passaporte|contrato de trabalho|aposentad|rentista|estudante|reunific)/.test(
      norm,
    );

  // 1. Two or more cities mentioned -> Instant side-by-side comparison!
  const mentionedCities = extractMentionedCities(q);
  if (mentionedCities.length >= 2 && !isLegalQuestion) {
    const [cityA, cityB] = mentionedCities;
    const estA = estimateCityForHousehold(cityA.id, profile.household, rates);
    const estB = estimateCityForHousehold(cityB.id, profile.household, rates);
    const diffMonthly = Math.round(estA.est.monthlyBrlTotal - estB.est.monthlyBrlTotal);
    const diffAnnual = Math.abs(diffMonthly) * 12;
    const cheaper = diffMonthly <= 0 ? cityA : cityB;
    const pricier = diffMonthly <= 0 ? cityB : cityA;

    return {
      kind: 'instant_answer',
      detectedCityId: cityA.id,
      title: `Comparativo ao vivo: ${cityA.shortName} vs ${cityB.shortName} (${householdLabel})`,
      body:
        diffMonthly === 0
          ? `${cityA.shortName} e ${cityB.shortName} têm custo mensal praticamente equivalente neste perfil.`
          : `${cheaper.shortName} sai cerca de ${formatBrl(Math.abs(diffMonthly))}/mês mais econômica que ${pricier.shortName} (${formatBrl(diffAnnual)}/ano de diferença com o câmbio atual).`,
      metrics: [
        {
          label: cityA.shortName,
          value: `${formatBrl(estA.est.monthlyBrlTotal)}/mês`,
          sublabel: `Aluguel ≈ ${formatBrl(estA.rentBrl)} · ${formatUf(estA.est.monthlyUfTotal)}`,
        },
        {
          label: cityB.shortName,
          value: `${formatBrl(estB.est.monthlyBrlTotal)}/mês`,
          sublabel: `Aluguel ≈ ${formatBrl(estB.rentBrl)} · ${formatUf(estB.est.monthlyUfTotal)}`,
        },
      ],
      bullets: [
        `${cityA.shortName} (${cityA.region}): ${cityA.localInsights[0]}`,
        `${cityB.shortName} (${cityB.region}): ${cityB.localInsights[0]}`,
      ],
      actions: [
        {
          label: `Comparar ${cityA.shortName} no Mapa`,
          path: `/ferramentas?tool=mapa_chile&city=${cityA.id}`,
          cityId: cityA.id,
          emphasis: 'primary',
        },
        {
          label: `Simular Capital em ${cheaper.shortName}`,
          path: `/ferramentas?tool=capital_total&city=${cheaper.id}`,
          cityId: cheaper.id,
          emphasis: 'secondary',
        },
      ],
    };
  }

  // 2. Single city asked about (cost / living / weather / info)
  if (mentionedCities.length === 1 && !isLegalQuestion) {
    const city = mentionedCities[0];
    const { est, rentBrl } = estimateCityForHousehold(city.id, profile.household, rates);
    return {
      kind: 'instant_answer',
      detectedCityId: city.id,
      title: `${city.name} (${city.region})`,
      body: `${city.summary} Para o perfil ${householdLabel}, o custo mensal estimado é de ${formatBrl(est.monthlyBrlTotal)} (${formatClpCompact(est.monthlyClpTotal)} · ${formatUf(est.monthlyUfTotal)}).`,
      metrics: [
        {
          label: `Custo Mensal (${householdLabel})`,
          value: `${formatBrl(est.monthlyBrlTotal)}/mês`,
          sublabel: `${formatClpCompact(est.monthlyClpTotal)} · ${formatUf(est.monthlyUfTotal)}`,
        },
        {
          label: 'Aluguel Base & Chegada',
          value: `${formatBrl(rentBrl)}/mês`,
          sublabel: `Reserva inicial: ${formatBrl(est.arrivalReserveBrl)}`,
        },
      ],
      bullets: city.localInsights.slice(0, 3),
      actions: [
        {
          label: `Abrir ${city.shortName} no Mapa`,
          path: `/ferramentas?tool=mapa_chile&city=${city.id}`,
          cityId: city.id,
          emphasis: 'primary',
        },
        {
          label: 'Calcular Capital Total',
          path: `/ferramentas?tool=capital_total&city=${city.id}`,
          cityId: city.id,
          emphasis: 'secondary',
        },
        {
          label: 'Testar Poder de Compra',
          path: `/ferramentas?tool=renda&city=${city.id}`,
          cityId: city.id,
          emphasis: 'secondary',
        },
      ],
    };
  }

  // 3. Currency conversion or monthly budget matching ("R$ 9500", "25 UF", "com 8000 onde moro?")
  const conversion = parseLiveCurrencyQuery(q, rates, profile.household);
  if (conversion && !isLegalQuestion) {
    const fitBullets =
      conversion.affordableCities.length > 0
        ? conversion.affordableCities.map((item) =>
            item.surplusBrl >= 0
              ? `${item.city.shortName} (${item.city.region}): ${formatBrl(item.monthlyBrl)}/mês — sobra estimada de ${formatBrl(item.surplusBrl)}/mês.`
              : `${item.city.shortName} (${item.city.region}): ${formatBrl(item.monthlyBrl)}/mês — opção mais próxima do seu teto.`,
          )
        : [conversion.subline];

    const topCity = conversion.affordableCities[0]?.city;

    return {
      kind: 'instant_answer',
      detectedCityId: topCity?.id,
      title: conversion.headline,
      body:
        conversion.affordableCities.length > 0
          ? `Com ${formatBrl(conversion.brl)}/mês no perfil ${householdLabel}, estas são as melhores combinações entre as 27 cidades do Chile:`
          : conversion.subline,
      metrics: [
        { label: 'Em Reais (BRL)', value: formatBrl(conversion.brl) },
        { label: 'Em Pesos (CLP)', value: formatClp(conversion.clp) },
        { label: 'Em UF (Chile)', value: formatUf(conversion.uf) },
      ],
      bullets: fitBullets,
      actions: [
        {
          label: 'Descobrir Top 3 Cidades',
          path: '/ferramentas?tool=cidades',
          emphasis: 'primary',
        },
        ...(topCity
          ? [
              {
                label: `Ver ${topCity.shortName} no Mapa`,
                path: `/ferramentas?tool=mapa_chile&city=${topCity.id}`,
                cityId: topCity.id,
                emphasis: 'secondary' as const,
              },
            ]
          : []),
      ],
    };
  }

  // 4. Cheapest / best cost-benefit cities question
  if (/(mais barat|menor custo|economi|onde morar barato|melhor custo)/.test(norm) && !isLegalQuestion) {
    const ranked = CHILE_CITY_PROFILES.map((city) => {
      const { est, rentBrl } = estimateCityForHousehold(city.id, profile.household, rates);
      return { city, monthlyBrl: est.monthlyBrlTotal, rentBrl };
    })
      .sort((a, b) => a.monthlyBrl - b.monthlyBrl)
      .slice(0, 4);

    return {
      kind: 'instant_answer',
      detectedCityId: ranked[0].city.id,
      title: `Cidades mais econômicas do Chile (${householdLabel})`,
      body: `Entre as 27 localidades das 16 regiões chilenas, estas entregam o menor custo mensal no perfil ${householdLabel}:`,
      bullets: ranked.map(
        (r, i) =>
          `${i + 1}. ${r.city.name} (${r.city.region}): ${formatBrl(r.monthlyBrl)}/mês (aluguel base ≈ ${formatBrl(r.rentBrl)}).`,
      ),
      actions: [
        {
          label: `Ver ${ranked[0].city.shortName} no Mapa`,
          path: `/ferramentas?tool=mapa_chile&city=${ranked[0].city.id}`,
          cityId: ranked[0].city.id,
          emphasis: 'primary',
        },
        {
          label: 'Abrir Descobridor de Cidades',
          path: '/ferramentas?tool=cidades',
          emphasis: 'secondary',
        },
      ],
    };
  }

  // 5. Delegate legal, visa, SERMIG, tax, and open questions to server-side Gemini AI + Legal Base
  return { kind: 'delegate_to_legal_ai' };
}

export function buildContextualCopilotSuggestions(
  currentPath: string,
  profile: ToolsSharedProfile,
  hasDiagnosticDraft: boolean,
): CopilotSuggestionChip[] {
  const city = getCityProfile(profile.cityId);
  const altCity = city.id === 'osorno' ? 'Puerto Varas' : 'Osorno';
  const cleanPath = (currentPath || '/').split('?')[0];

  if (cleanPath === '/ferramentas') {
    return [
      { label: `Comparar ${city.shortName} vs ${altCity}`, prompt: `Compare ${city.shortName} vs ${altCity}` },
      { label: `Com ${formatBrl(profile.monthlyIncomeBrl)} onde moro?`, prompt: `Com R$ ${profile.monthlyIncomeBrl} onde moro no Chile?` },
      { label: 'Cidades mais baratas', prompt: 'Quais são as cidades mais baratas do Chile?' },
      { label: 'Posso pedir visto como turista?', prompt: 'Posso entrar no Chile como turista e pedir residência lá dentro?' },
    ];
  }

  if (cleanPath === '/diagnostico') {
    return [
      { label: 'Mercosul vs Trabalho', prompt: 'Qual a diferença entre visto Mercosul e visto de Trabalho na Ley 21.325?' },
      { label: 'Validade dos antecedentes', prompt: 'Qual a validade da certidão de antecedentes criminais para o SERMIG?' },
      { label: `Quanto custa ${city.shortName}?`, prompt: `Quanto custa morar em ${city.shortName}?` },
      { label: 'Converter 25 UF em Reais', prompt: 'Quanto é 25 UF em reais hoje?' },
    ];
  }

  if (cleanPath === '/parceiros') {
    return [
      { label: `Aluguel em ${city.shortName}`, prompt: `Quanto custa morar em ${city.shortName}?` },
      { label: 'Preciso de tradução juramentada?', prompt: 'Quais documentos precisam de Apostila de Haia e tradução para o Chile?' },
      { label: 'Compare Osorno vs Valdivia', prompt: 'Compare Osorno vs Valdivia' },
      { label: 'Converter R$ 10.000 em CLP', prompt: 'Converter R$ 10.000 em CLP' },
    ];
  }

  return [
    { label: `Quanto custa ${city.shortName}?`, prompt: `Quanto custa morar em ${city.shortName}?` },
    { label: 'Compare Osorno vs Puerto Varas', prompt: 'Compare Osorno vs Puerto Varas' },
    { label: 'Posso pedir visto como turista?', prompt: 'Posso pedir visto de residência entrando como turista no Chile?' },
    ...(hasDiagnosticDraft
      ? [{ label: 'Validade de documentos', prompt: 'Qual o prazo de validade das certidões e apostilas no SERMIG?' }]
      : [{ label: `Com ${formatBrl(profile.monthlyIncomeBrl)} onde moro?`, prompt: `Com R$ ${profile.monthlyIncomeBrl} onde moro?` }]),
  ];
}
