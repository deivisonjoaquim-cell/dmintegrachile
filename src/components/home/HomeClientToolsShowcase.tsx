import React from 'react';
import { ArrowRight, Calendar, Compass, FileCheck2, Scale } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import { formatBrlToClpLabel } from '../../services/exchangeRateService';
import type { AttractionToolId } from '../../utils/relocationToolsEngine';
import { prefetchRouteChunk } from '../../utils/routePrefetch';

interface HomeClientToolsShowcaseProps {
  onNavigateAction: (dest: string) => void;
}

export const HomeClientToolsShowcase: React.FC<HomeClientToolsShowcaseProps> = ({
  onNavigateAction,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const openTool = (toolId: AttractionToolId) => {
    onNavigateAction(`/ferramentas?tool=${toolId}`);
  };

  const tools: Array<{
    id: AttractionToolId;
    num: string;
    titlePt: string;
    titleEs: string;
    hookPt: string;
    hookEs: string;
    metaPt: string;
    metaEs: string;
    ctaPt: string;
    ctaEs: string;
    icon: React.ComponentType<{ className?: string }>;
    featured?: boolean;
  }> = [
    {
      id: 'embarque',
      num: '01',
      titlePt: 'Planejador Reverso de Embarque',
      titleEs: 'Planificador Inverso de Viaje',
      hookPt:
        'Escolha o mês em que deseja chegar ao Chile e descubra hoje a data exata para começar certidões, apostilas, SERMIG e RUT sem atrasos.',
      hookEs:
        'Elige el mes en que quieres llegar a Chile y descubre hoy cuándo iniciar certificados, apostillas, SERMIG y RUT sin contratiempos.',
      metaPt: '5 fases datadas · Alerta de janela de prazo',
      metaEs: '5 fases fechadas · Alerta de ventana de plazo',
      ctaPt: 'Calcular meu cronograma',
      ctaEs: 'Calcular mi cronograma',
      icon: Calendar,
      featured: true,
    },
    {
      id: 'cidades',
      num: '02',
      titlePt: 'Descobridor de Cidade Ideal no Chile',
      titleEs: 'Descubridor de Ciudad Ideal en Chile',
      hookPt:
        'Informe seu orçamento mensal em R$, perfil familiar e estilo de vida para ranquear seu Top 3 entre 16 cidades chilenas reais.',
      hookEs:
        'Indica tu presupuesto mensual, perfil familiar y estilo de vida para rankear tu Top 3 entre 16 localidades reales de Chile.',
      metaPt: '16 cidades reais · Câmbio CLP/BRL ao vivo',
      metaEs: '16 ciudades reales · Cambio CLP/BRL en vivo',
      ctaPt: 'Descobrir minhas 3 cidades',
      ctaEs: 'Descubrir mis 3 ciudades',
      icon: Compass,
    },
    {
      id: 'renda',
      num: '03',
      titlePt: 'Calculadora de Poder de Compra (R$ ↔ CLP)',
      titleEs: 'Calculadora de Poder Adquisitivo (R$ ↔ CLP)',
      hookPt:
        'Descubra se sua renda remota em Reais ou oferta salarial em Pesos Chilenos cobre moradia, saúde e reserva de chegada com folga.',
      hookEs:
        'Descubre si tu ingreso remoto en Reales o tu oferta en Pesos Chilenos cubre vivienda, salud y reserva de llegada con holgura.',
      metaPt: `${formatBrlToClpLabel(rate.brlToClp)} · 3 padrões de vida`,
      metaEs: `${formatBrlToClpLabel(rate.brlToClp)} · 3 niveles de vida`,
      ctaPt: 'Simular minha renda no Chile',
      ctaEs: 'Simular mi ingreso en Chile',
      icon: Scale,
    },
    {
      id: 'checklist',
      num: '04',
      titlePt: 'Checklist Interativo & Taxas Oficiais',
      titleEs: 'Checklist Interactivo y Tasas Oficiales',
      hookPt:
        'Veja os documentos exigidos para o seu visto, marque o que já possui e calcule taxas SERMIG, Registro Civil e Apostilas de Haia.',
      hookEs:
        'Revisa los documentos exigidos para tu visa, marca lo que ya tienes y calcula tasas SERMIG, Registro Civil y Apostillas.',
      metaPt: 'Prontidão % · Taxas governo + cartório',
      metaEs: 'Prontitud % · Tasas gobierno + notaría',
      ctaPt: 'Montar meu checklist',
      ctaEs: 'Armar mi checklist',
      icon: FileCheck2,
    },
  ];

  return (
    <div data-testid="home-client-tools-showcase" className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {isEsCL
              ? 'Herramientas Gratuitas · Sin Registro Previo'
              : 'Ferramentas Gratuitas · Sem Cadastro'}
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight text-balance">
            {isEsCL
              ? 'Simula tu mudanza a Chile en minutos antes de dar el primer paso'
              : 'Teste seus prazos, cidades, renda e documentos antes mesmo de contratar'}
          </h3>
        </div>
        <button
          type="button"
          onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
          onClick={() => onNavigateAction('/ferramentas')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          {isEsCL ? 'Abrir todas las herramientas' : 'Abrir central de ferramentas'}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const isFeatured = Boolean(tool.featured);
          return (
            <button
              key={tool.id}
              type="button"
              data-testid={`home-tool-card-${tool.id}`}
              onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
              onClick={() => openTool(tool.id)}
              className={`group text-left rounded-2xl border p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all ${
                isFeatured
                  ? 'bg-[#070E1C] text-white border-[#C9A86A]/45 hover:border-[#E5C77B]'
                  : 'bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#0F3D91]/55 dark:hover:border-[#C9A86A]/55'
              }`}
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        isFeatured ? 'text-[#E5C77B]' : 'text-[#8C6D14] dark:text-[#C9A86A]'
                      }`}
                    >
                      {tool.num}.
                    </span>
                    <span
                      className={`text-xs font-mono ${
                        isFeatured ? 'text-slate-300' : 'text-[#64748B] dark:text-slate-400'
                      }`}
                    >
                      {isEsCL ? tool.metaEs : tool.metaPt}
                    </span>
                  </div>
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isFeatured
                        ? 'bg-white/[0.07] text-[#E5C77B]'
                        : 'bg-[#F1F5F9] dark:bg-[#131D30] text-[#0F3D91] dark:text-[#60A5FA]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>

                <h4
                  className={`font-display text-lg sm:text-xl font-bold tracking-tight leading-snug ${
                    isFeatured
                      ? 'text-white group-hover:text-[#E5C77B]'
                      : 'text-[#0B1628] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B]'
                  } transition-colors`}
                >
                  {isEsCL ? tool.titleEs : tool.titlePt}
                </h4>

                <p
                  className={`text-xs sm:text-sm leading-relaxed ${
                    isFeatured ? 'text-slate-300' : 'text-[#4B5563] dark:text-slate-300'
                  }`}
                >
                  {isEsCL ? tool.hookEs : tool.hookPt}
                </p>
              </div>

              <div className="pt-3 border-t border-current/10 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    isFeatured ? 'text-[#E5C77B]' : 'text-[#0F3D91] dark:text-[#60A5FA]'
                  }`}
                >
                  {isEsCL ? tool.ctaEs : tool.ctaPt}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    isFeatured ? 'text-slate-400' : 'text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  {isEsCL ? 'Gratuito' : 'Gratuito'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
