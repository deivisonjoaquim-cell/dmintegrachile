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
  const { isEsCL, pickLocale } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const openTool = (toolId: ExtendedToolId) => {
    onNavigateAction(`/ferramentas?tool=${toolId}`);
  };

  const secondaryTools: Array<{
    id: ExtendedToolId;
    num: string;
    labelPt: string;
    labelEs: string;
    descPt: string;
    descEs: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'quiz_visto',
      num: '04',
      labelPt: 'Quiz: Qual Visto Combina? (45s)',
      labelEs: 'Quiz: ¿Qué Visa Combina? (45s)',
      descPt: 'Compare 5 vistos lado a lado',
      descEs: 'Compara 5 visas lado a lado',
      icon: Sparkles,
    },
    {
      id: 'residencia_fiscal',
      num: '05',
      labelPt: 'Residência Fiscal BR ↔ CL',
      labelEs: 'Residencia Fiscal BR ↔ CL',
      descPt: 'Regra 183d, DL 824 e bitributação',
      descEs: 'Regla 183d, DL 824 y doble tributación',
      icon: ShieldCheck,
    },
    {
      id: 'embarque',
      num: '06',
      labelPt: 'Planejador Reverso de Embarque',
      labelEs: 'Planificador Inverso de Viaje',
      descPt: 'Calendário mês a mês até o RUT',
      descEs: 'Calendario mes a mes hasta el RUT',
      icon: Calendar,
    },
    {
      id: 'cidades',
      num: '07',
      labelPt: 'Descobridor de Cidade Ideal',
      labelEs: 'Descubridor de Ciudad Ideal',
      descPt: 'Top 3 pelo seu orçamento mensal',
      descEs: 'Top 3 según tu presupuesto',
      icon: Compass,
    },
    {
      id: 'renda',
      num: '08',
      labelPt: 'Poder de Compra R$ ↔ CLP',
      labelEs: 'Poder Adquisitivo R$ ↔ CLP',
      descPt: `${formatBrlToClpLabel(rate.brlToClp)} · 3 padrões`,
      descEs: `${formatBrlToClpLabel(rate.brlToClp)} · 3 niveles`,
      icon: Scale,
    },
    {
      id: 'checklist',
      num: '09',
      labelPt: 'Checklist & Taxas Oficiais',
      labelEs: 'Checklist y Tasas Oficiales',
      descPt: 'SERMIG, Registro Civil e Haia',
      descEs: 'SERMIG, Registro Civil y Haia',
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
                01. Auditoria Preventiva · Ley Nº 21.325
              </p>
              <div className="w-10 h-10 rounded-xl bg-white/[0.07] border border-[#C9A86A]/35 flex items-center justify-center text-[#E5C77B] shrink-0">
                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>

            <h4 className="font-display text-2xl font-bold tracking-tight text-white group-hover:text-[#E5C77B] transition-colors leading-snug">
              {isEsCL
                ? 'Radar Anti-Rechazo SERMIG: descubre si tu visa corre peligro'
                : 'Radar Anti-Rejeição SERMIG: descubra se seu visto corre risco'}
            </h4>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isEsCL
                ? 'Verificamos en 20 segundos los 8 errores que causan inadmisibilidad y atrasos de hasta 120 días — y generamos tu Parecer de Corrección en PDF.'
                : 'Verificamos em 20 segundos os 8 erros reais que geram inadmissibilidade e atrasos de até 120 dias no SERMIG — com emissão imediata do seu Parecer em PDF.'}
            </p>
          </div>

          <div className="pt-4 border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5C77B] group-hover:bg-[#F0D692] text-[#070E1C] text-xs font-semibold transition-colors whitespace-nowrap">
              {isEsCL ? 'Auditar mi riesgo ahora' : 'Auditar meu risco agora'}
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
              <Download className="w-3.5 h-3.5 text-[#E5C77B]" />
              Inclui Parecer PDF Grátis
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
                  02. Mapa Geográfico · 16 Cidades Reais
                </p>
                <Map className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
              </div>
              <h4 className="font-display text-lg font-bold text-[#0B1628] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B] transition-colors">
                {isEsCL
                  ? 'Mapa Interactivo de Costos y Clima de Chile'
                  : 'Mapa Interativo de Custos e Clima do Chile'}
              </h4>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {isEsCL
                  ? 'Explora de Iquique a Punta Arenas en el mapa, filtra por presupuesto en reales y compara dos ciudades lado a lado.'
                  : 'Clique de Iquique à Patagônia no mapa real, filtre pelo seu orçamento em R$ e compare duas cidades lado a lado com exportação em PDF.'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
              {isEsCL ? 'Explorar mapa interactivo' : 'Explorar mapa interativo'}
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
                  03. Plano 360° · Termômetro Financeiro
                </p>
                <Landmark className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
              </div>
              <h4 className="font-display text-lg font-bold text-[#0B1628] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B] transition-colors">
                {isEsCL
                  ? 'Simulador de Capital Total de Mudanza (Día 0 al Mes 3)'
                  : 'Simulador de Capital Total de Mudança (Zero ao 3º Mês)'}
              </h4>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {isEsCL
                  ? 'Calcula vuelos, Airbnb inicial, garantía de arriendo, tasas oficiales y colchón de vida — descubre en cuántos meses alcanzas el 100%.'
                  : 'Some passagens, Airbnb inicial, caução de aluguel, taxas SERMIG e colchão de segurança — e descubra em quantos meses atinge 100%.'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
              {isEsCL ? 'Calcular capital total' : 'Calcular meu capital total'}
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
                  {tool.num}. {isEsCL ? tool.labelEs : tool.labelPt}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                  {isEsCL ? tool.descEs : tool.descPt}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
