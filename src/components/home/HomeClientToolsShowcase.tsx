import React from 'react';
import {
  ArrowRight,
  Calendar,
  Compass,
  Download,
  FileCheck2,
  Landmark,
  Map,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import { formatBrlToClpLabel } from '../../services/exchangeRateService';
import type { ExtendedToolId } from '../../utils/breakthroughToolsEngine';
import { prefetchRouteChunk } from '../../utils/routePrefetch';

interface HomeClientToolsShowcaseProps {
  onNavigateAction: (dest: string) => void;
}

export const HomeClientToolsShowcase: React.FC<HomeClientToolsShowcaseProps> = ({
  onNavigateAction,
}) => {
  const { pickLocale } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const openTool = (toolId: ExtendedToolId) => {
    onNavigateAction(`/ferramentas?tool=${toolId}`);
  };

  type FiveLocaleMap = Record<'pt-BR' | 'es-CL' | 'en-US' | 'fr-FR' | 'it-IT', string>;
  const secondaryTools: Array<{
    id: ExtendedToolId;
    num: string;
    label: FiveLocaleMap;
    desc: FiveLocaleMap;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'quiz_visto',
      num: '04',
      label: {
        'pt-BR': 'Quiz: Qual Visto Combina? (45s)',
        'es-CL': 'Quiz: ¿Qué Visa Combina? (45s)',
        'en-US': 'Quiz: Best Visa Match (45s)',
        'fr-FR': 'Quiz : Quel Visa Choisir ? (45s)',
        'it-IT': 'Quiz: Quale Visto Scegliere? (45s)',
      },
      desc: {
        'pt-BR': 'Compare 5 vistos lado a lado',
        'es-CL': 'Compara 5 visas lado a lado',
        'en-US': 'Compare 5 visa routes side by side',
        'fr-FR': 'Comparez 5 visas côte à côte',
        'it-IT': 'Confronta 5 visti affiancati',
      },
      icon: Sparkles,
    },
    {
      id: 'residencia_fiscal',
      num: '05',
      label: {
        'pt-BR': 'Residência Fiscal BR ↔ CL',
        'es-CL': 'Residencia Fiscal BR ↔ CL',
        'en-US': 'Tax Residency BR ↔ CL',
        'fr-FR': 'Résidence Fiscale BR ↔ CL',
        'it-IT': 'Residenza Fiscale BR ↔ CL',
      },
      desc: {
        'pt-BR': 'Regra 183d, DL 824 e bitributação',
        'es-CL': 'Regla 183d, DL 824 y doble tributación',
        'en-US': '183-day rule, DL 824 & tax treaty',
        'fr-FR': 'Règle 183j, DL 824 & double imposition',
        'it-IT': 'Regola 183g, DL 824 e doppia tassazione',
      },
      icon: ShieldCheck,
    },
    {
      id: 'embarque',
      num: '06',
      label: {
        'pt-BR': 'Planejador Reverso de Embarque',
        'es-CL': 'Planificador Inverso de Viaje',
        'en-US': 'Reverse Departure Planner',
        'fr-FR': 'Planificateur Inversé de Départ',
        'it-IT': 'Pianificatore Inverso di Partenza',
      },
      desc: {
        'pt-BR': 'Calendário mês a mês até o RUT',
        'es-CL': 'Calendario mes a mes hasta el RUT',
        'en-US': 'Month-by-month calendar to your RUT',
        'fr-FR': 'Calendrier mois par mois jusqu’au RUT',
        'it-IT': 'Calendario mese per mese fino al RUT',
      },
      icon: Calendar,
    },
    {
      id: 'cidades',
      num: '07',
      label: {
        'pt-BR': 'Descobridor de Cidade Ideal',
        'es-CL': 'Descubridor de Ciudad Ideal',
        'en-US': 'Ideal Chilean City Matcher',
        'fr-FR': 'Sélecteur de Ville Idéale',
        'it-IT': 'Scopri la Città Ideale',
      },
      desc: {
        'pt-BR': 'Top 3 pelo seu orçamento mensal',
        'es-CL': 'Top 3 según tu presupuesto',
        'en-US': 'Top 3 cities for your monthly budget',
        'fr-FR': 'Top 3 selon votre budget mensuel',
        'it-IT': 'Top 3 per il tuo budget mensile',
      },
      icon: Compass,
    },
    {
      id: 'renda',
      num: '08',
      label: {
        'pt-BR': 'Poder de Compra R$ ↔ CLP',
        'es-CL': 'Poder Adquisitivo R$ ↔ CLP',
        'en-US': 'Purchasing Power R$ ↔ CLP',
        'fr-FR': 'Pouvoir d’Achat R$ ↔ CLP',
        'it-IT': 'Potere d’Acquisto R$ ↔ CLP',
      },
      desc: {
        'pt-BR': `${formatBrlToClpLabel(rate.brlToClp)} · 3 padrões`,
        'es-CL': `${formatBrlToClpLabel(rate.brlToClp)} · 3 niveles`,
        'en-US': `${formatBrlToClpLabel(rate.brlToClp)} · 3 tiers`,
        'fr-FR': `${formatBrlToClpLabel(rate.brlToClp)} · 3 niveaux`,
        'it-IT': `${formatBrlToClpLabel(rate.brlToClp)} · 3 livelli`,
      },
      icon: Scale,
    },
    {
      id: 'checklist',
      num: '09',
      label: {
        'pt-BR': 'Checklist & Taxas Oficiais',
        'es-CL': 'Checklist y Tasas Oficiales',
        'en-US': 'Official Checklist & Fees',
        'fr-FR': 'Checklist & Taxes Officielles',
        'it-IT': 'Checklist e Tasse Ufficiali',
      },
      desc: {
        'pt-BR': 'SERMIG, Registro Civil e Haia',
        'es-CL': 'SERMIG, Registro Civil y Haia',
        'en-US': 'SERMIG, Civil Registry & Apostille',
        'fr-FR': 'SERMIG, État Civil & Apostille',
        'it-IT': 'SERMIG, Stato Civile e Apostille',
      },
      icon: FileCheck2,
    },
  ];

  return (
    <div data-testid="home-client-tools-showcase" className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {pickLocale({
              'pt-BR': '9 Ferramentas Exclusivas · Cadastro Gratuito + Dossiê PDF',
              'es-CL': '9 Herramientas Exclusivas · Registro Gratuito + Dossier PDF',
              'en-US': '9 Exclusive Tools · Free Registration + PDF Dossier',
              'fr-FR': '9 Outils Exclusifs · Inscription Gratuite + Dossier PDF',
              'it-IT': '9 Strumenti Esclusivi · Registrazione Gratuita + Dossier PDF',
            })}
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight text-balance">
            {pickLocale({
              'pt-BR': 'Audite riscos no SERMIG, simule sua residência fiscal e calcule seu capital familiar antes de embarcar',
              'es-CL': 'Audita riesgos SERMIG, simula tu residencia fiscal y calcula tu capital familiar antes de viajar',
              'en-US': 'Audit SERMIG risks, model your tax residency, and calculate your family capital before moving',
              'fr-FR': 'Auditez les risques SERMIG, simulez votre résidence fiscale et calculez votre budget avant le départ',
              'it-IT': 'Verifica i rischi SERMIG, simula la residenza fiscale e calcola il capitale familiare prima di partire',
            })}
          </h3>
        </div>
        <button
          type="button"
          onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
          onClick={() => onNavigateAction('/ferramentas')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          {pickLocale({
            'pt-BR': 'Cadastrar e explorar as 9 ferramentas',
            'es-CL': 'Registrarse y explorar las 9 herramientas',
            'en-US': 'Register & explore all 9 tools',
            'fr-FR': 'S’inscrire et explorer les 9 outils',
            'it-IT': 'Registrati ed esplora i 9 strumenti',
          })}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Asymmetric Marquee Bento: 1 Featured Wide Hero Card + 2 Executive Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Marquee 01: SERMIG Anti-Rejection Risk Radar (Spans 12 cols on lg top or 6 cols left) */}
        <button
          type="button"
          data-testid="home-tool-card-radar_risco"
          onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
          onClick={() => openTool('radar_risco')}
          className="lg:col-span-6 group text-left rounded-2xl border border-[#C9A86A]/55 hover:border-[#E5C77B] bg-[#070E1C] text-white p-7 sm:p-8 flex flex-col justify-between gap-7 transition-all shadow-[0_22px_54px_-24px_rgba(7,14,28,0.48)]"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-xs font-semibold text-[#E5C77B]">
                {pickLocale({
                  'pt-BR': '01. Auditoria Preventiva · Ley Nº 21.325',
                  'es-CL': '01. Auditoría Preventiva · Ley Nº 21.325',
                  'en-US': '01. Preventive Audit · Law 21.325',
                  'fr-FR': '01. Audit Préventif · Loi Nº 21.325',
                  'it-IT': '01. Audit Preventivo · Legge Nº 21.325',
                })}
              </p>
              <div className="w-10 h-10 rounded-xl bg-white/[0.07] border border-[#C9A86A]/35 flex items-center justify-center text-[#E5C77B] shrink-0">
                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>

            <h4 className="font-display text-2xl font-bold tracking-tight text-white group-hover:text-[#E5C77B] transition-colors leading-snug">
              {pickLocale({
                'pt-BR': 'Radar Anti-Rejeição SERMIG: descubra se seu visto corre risco',
                'es-CL': 'Radar Anti-Rechazo SERMIG: descubre si tu visa corre peligro',
                'en-US': 'SERMIG Anti-Rejection Radar: check if your visa is at risk',
                'fr-FR': 'Radar Anti-Rejet SERMIG : évaluez les risques de votre visa',
                'it-IT': 'Radar Anti-Rifiuto SERMIG: scopri se il tuo visto è a rischio',
              })}
            </h4>

            <p className="text-sm text-slate-300 leading-relaxed">
              {pickLocale({
                'pt-BR': 'Verificamos em 20 segundos os 8 erros reais que geram inadmissibilidade e atrasos de até 120 dias no SERMIG — com emissão imediata do seu Parecer em PDF.',
                'es-CL': 'Verificamos en 20 segundos los 8 errores que causan inadmisibilidad y atrasos de hasta 120 días — y generamos tu Parecer de Corrección en PDF.',
                'en-US': 'In 20 seconds we scan the 8 real filing errors that trigger inadmissibility and 120-day delays at SERMIG — with instant PDF report.',
                'fr-FR': 'En 20 secondes, nous détectons les 8 erreurs qui entraînent irrecevabilité et retards jusqu’à 120 jours au SERMIG — avec rapport PDF immédiat.',
                'it-IT': 'In 20 secondi verifichiamo gli 8 errori che causano inammissibilità e ritardi fino a 120 giorni al SERMIG — con report PDF immediato.',
              })}
            </p>
          </div>

          <div className="pt-4 border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5C77B] group-hover:bg-[#F0D692] text-[#070E1C] text-xs font-semibold transition-colors whitespace-nowrap">
              {pickLocale({
                'pt-BR': 'Auditar meu risco agora',
                'es-CL': 'Auditar mi riesgo ahora',
                'en-US': 'Audit my risk now',
                'fr-FR': 'Auditer mon risque',
                'it-IT': 'Verifica il mio rischio',
              })}
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
              <Download className="w-3.5 h-3.5 text-[#E5C77B]" />
              {pickLocale({
                'pt-BR': 'Inclui Parecer PDF Grátis',
                'es-CL': 'Incluye Informe PDF Gratis',
                'en-US': 'Includes Free PDF Report',
                'fr-FR': 'Rapport PDF Gratuit Inclus',
                'it-IT': 'Include Report PDF Gratuito',
              })}
            </span>
          </div>
        </button>

        {/* Right 6 Columns: 2 Stacked High-Craft Interactive Cards */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-5">
          {/* Marquee 02: Interactive 16-City Chile Map */}
          <button
            type="button"
            data-testid="home-tool-card-mapa_chile"
            onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
            onClick={() => openTool('mapa_chile')}
            className="group text-left rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#0F3D91]/60 dark:hover:border-[#C9A86A]/60 bg-white dark:bg-[#0D1422] p-6 flex flex-col justify-between gap-4 transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs font-semibold text-[#8C6D14] dark:text-[#C9A86A]">
                  {pickLocale({
                    'pt-BR': '02. Mapa Geográfico · 27 Cidades Reais',
                    'es-CL': '02. Mapa Geográfico · 27 Ciudades Reales',
                    'en-US': '02. Geographic Map · 27 Chilean Cities',
                    'fr-FR': '02. Carte Géographique · 27 Villes du Chili',
                    'it-IT': '02. Mappa Geografica · 27 Città Cilene',
                  })}
                </p>
                <Map className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
              </div>
              <h4 className="font-display text-lg font-bold text-[#0B1628] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B] transition-colors">
                {pickLocale({
                  'pt-BR': 'Mapa Interativo de Custos e Clima do Chile',
                  'es-CL': 'Mapa Interactivo de Costos y Clima de Chile',
                  'en-US': 'Interactive Chile Cost & Climate Map',
                  'fr-FR': 'Carte Interactive des Coûts et Climats du Chili',
                  'it-IT': 'Mappa Interattiva di Costi e Clima del Cile',
                })}
              </h4>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {pickLocale({
                  'pt-BR': 'Clique de Arica à Patagônia (incluindo Osorno, Valdivia, Pucón e Chiloé), filtre pelo orçamento em R$ e compare duas cidades lado a lado.',
                  'es-CL': 'Explora de Arica a Punta Arenas en las 16 regiones, filtra por presupuesto en reales y compara dos ciudades lado a lado.',
                  'en-US': 'Explore from Arica to Patagonia across all 16 regions, filter by monthly budget, and compare any two cities side by side with PDF export.',
                  'fr-FR': 'Explorez d’Arica à la Patagonie dans les 16 régions, filtrez par budget mensuel et comparez deux villes côte à côte avec export PDF.',
                  'it-IT': 'Esplora da Arica alla Patagonia in tutte le 16 regioni, filtra per budget mensile e confronta due città con esportazione PDF.',
                })}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
              {pickLocale({
                'pt-BR': 'Explorar mapa interativo',
                'es-CL': 'Explorar mapa interactivo',
                'en-US': 'Explore interactive map',
                'fr-FR': 'Explorer la carte interactive',
                'it-IT': 'Esplora la mappa interattiva',
              })}
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Marquee 03: Total Move Capital 360 Simulator */}
          <button
            type="button"
            data-testid="home-tool-card-capital_total"
            onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
            onClick={() => openTool('capital_total')}
            className="group text-left rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#0F3D91]/60 dark:hover:border-[#C9A86A]/60 bg-white dark:bg-[#0D1422] p-6 flex flex-col justify-between gap-4 transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs font-semibold text-[#8C6D14] dark:text-[#C9A86A]">
                  {pickLocale({
                    'pt-BR': '03. Plano 360° · Termômetro Financeiro',
                    'es-CL': '03. Plan 360° · Termómetro Financiero',
                    'en-US': '03. 360° Plan · Financial Thermometer',
                    'fr-FR': '03. Plan 360° · Thermomètre Financier',
                    'it-IT': '03. Piano 360° · Termometro Finanziario',
                  })}
                </p>
                <Landmark className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
              </div>
              <h4 className="font-display text-lg font-bold text-[#0B1628] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B] transition-colors">
                {pickLocale({
                  'pt-BR': 'Simulador de Capital Total de Mudança (Zero ao 3º Mês)',
                  'es-CL': 'Simulador de Capital Total de Mudanza (Día 0 al Mes 3)',
                  'en-US': 'Total Relocation Capital Simulator (Day 0 to Month 3)',
                  'fr-FR': 'Simulateur de Capital Total de Déménagement (Jour 0 au Mois 3)',
                  'it-IT': 'Simulatore di Capitale Totale di Trasferimento (Giorno 0 al Mese 3)',
                })}
              </h4>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {pickLocale({
                  'pt-BR': 'Some passagens, Airbnb inicial, caução de aluguel, taxas SERMIG e colchão de segurança — e descubra em quantos meses atinge 100%.',
                  'es-CL': 'Calcula vuelos, Airbnb inicial, garantía de arriendo, tasas oficiales y colchón de vida — descubre en cuántos meses alcanzas el 100%.',
                  'en-US': 'Combine flights, initial stay, rental deposits, official SERMIG fees, and a safety buffer — and see how many months until 100% readiness.',
                  'fr-FR': 'Additionnez vols, logement temporaire, caution, taxes SERMIG et réserve de sécurité pour connaître votre horizon de préparation.',
                  'it-IT': 'Somma voli, alloggio iniziale, cauzione d’affitto, tasse SERMIG e riserva di sicurezza per sapere in quanti mesi raggiungi il 100%.',
                })}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
              {pickLocale({
                'pt-BR': 'Calcular meu capital total',
                'es-CL': 'Calcular capital total',
                'en-US': 'Calculate total capital',
                'fr-FR': 'Calculer mon capital total',
                'it-IT': 'Calcola il capitale totale',
              })}
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </button>
        </div>
      </div>

      {/* Symmetrical 3-Column x 2-Row Secondary Tools Strip (6 tools) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {secondaryTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              data-testid={`home-tool-card-${tool.id}`}
              onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
              onClick={() => openTool(tool.id)}
              className="group text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91]/55 dark:hover:border-[#C9A86A]/55 p-4 flex items-start gap-3 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-[#F1F5F9] dark:bg-[#131D30] text-[#0F3D91] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-bold text-[#0B1628] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B] transition-colors leading-snug">
                  {tool.num}. {pickLocale(tool.label)}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                  {pickLocale(tool.desc)}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
