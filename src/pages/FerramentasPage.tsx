import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Compass,
  FileCheck2,
  Landmark,
  Map,
  MessageCircle,
  RefreshCw,
  Scale,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useLiveExchangeRate } from '../hooks/useLiveExchangeRate';
import {
  formatBrlToClpLabel,
  formatClp1000ToBrlLabel,
  formatExchangeRateUpdatedLabel,
} from '../services/exchangeRateService';
import type { ExtendedToolId, LeadMagnetDossierPayload } from '../utils/breakthroughToolsEngine';
import { formatClp } from '../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../utils/formatters';
import { ChileCityMatcherTool } from '../components/tools/ChileCityMatcherTool';
import { ChileInteractiveMapExplorer } from '../components/tools/ChileInteractiveMapExplorer';
import { DocumentFeeEstimatorTool } from '../components/tools/DocumentFeeEstimatorTool';
import { LeadMagnetPdfModal } from '../components/tools/LeadMagnetPdfModal';
import { RelocationTimelinePlanner } from '../components/tools/RelocationTimelinePlanner';
import { SalaryPurchasingPowerTool } from '../components/tools/SalaryPurchasingPowerTool';
import { SermigRiskScannerTool } from '../components/tools/SermigRiskScannerTool';
import { TotalMoveCapitalSimulator } from '../components/tools/TotalMoveCapitalSimulator';

interface FerramentasPageProps {
  onNavigate: (path: string) => void;
}

const VALID_TOOLS: ExtendedToolId[] = [
  'radar_risco',
  'mapa_chile',
  'capital_total',
  'embarque',
  'cidades',
  'renda',
  'checklist',
];

function readInitialToolFromUrl(): ExtendedToolId {
  if (typeof window === 'undefined') return 'radar_risco';
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('tool') as ExtendedToolId | null;
  if (raw && VALID_TOOLS.includes(raw)) return raw;
  return 'radar_risco';
}

export const FerramentasPage: React.FC<FerramentasPageProps> = ({ onNavigate }) => {
  const { empresa } = useApp();
  const { isEsCL } = useLanguage();
  const { rate, loading, refresh } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const [activeTool, setActiveTool] = useState<ExtendedToolId>(readInitialToolFromUrl);
  const [pdfDossier, setPdfDossier] = useState<LeadMagnetDossierPayload | null>(null);

  useEffect(() => {
    const syncTool = () => {
      setActiveTool(readInitialToolFromUrl());
    };
    window.addEventListener('popstate', syncTool);
    return () => window.removeEventListener('popstate', syncTool);
  }, []);

  const handleSelectTool = (toolId: ExtendedToolId) => {
    setActiveTool(toolId);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', `/ferramentas?tool=${toolId}`);
    }
  };

  const tabs: Array<{
    id: ExtendedToolId;
    num: string;
    labelPt: string;
    labelEs: string;
    shortDescPt: string;
    shortDescEs: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'radar_risco',
      num: '01',
      labelPt: 'Radar Anti-Rejeição',
      labelEs: 'Radar Anti-Rechazo',
      shortDescPt: 'Auditoria Ley 21.325 + Parecer PDF',
      shortDescEs: 'Auditoría Ley 21.325 + Informe PDF',
      icon: ShieldAlert,
    },
    {
      id: 'mapa_chile',
      num: '02',
      labelPt: 'Mapa do Chile (16 Cidades)',
      labelEs: 'Mapa de Chile (16 Ciudades)',
      shortDescPt: 'Custos, clima e comparador no mapa',
      shortDescEs: 'Costos, clima y comparador en mapa',
      icon: Map,
    },
    {
      id: 'capital_total',
      num: '03',
      labelPt: 'Capital Total de Mudança',
      labelEs: 'Capital Total de Mudanza',
      shortDescPt: 'Do zero ao 3º mês + meta financeira',
      shortDescEs: 'Del día 0 al mes 3 + meta financiera',
      icon: Landmark,
    },
    {
      id: 'embarque',
      num: '04',
      labelPt: 'Planejador de Embarque',
      labelEs: 'Planificador de Viaje',
      shortDescPt: 'Calendário reverso até o RUT',
      shortDescEs: 'Calendario inverso hasta el RUT',
      icon: Calendar,
    },
    {
      id: 'cidades',
      num: '05',
      labelPt: 'Cidade Ideal',
      labelEs: 'Ciudad Ideal',
      shortDescPt: 'Top 3 pelo seu orçamento em R$',
      shortDescEs: 'Top 3 según tu presupuesto',
      icon: Compass,
    },
    {
      id: 'renda',
      num: '06',
      labelPt: 'Poder de Compra',
      labelEs: 'Poder Adquisitivo',
      shortDescPt: 'Quanto sua renda R$ / CLP rende',
      shortDescEs: 'Cuánto rinde tu ingreso R$ / CLP',
      icon: Scale,
    },
    {
      id: 'checklist',
      num: '07',
      labelPt: 'Checklist & Taxas',
      labelEs: 'Checklist y Tasas',
      shortDescPt: 'Documentos, apostilas e SERMIG',
      shortDescEs: 'Documentos, apostillas y SERMIG',
      icon: FileCheck2,
    },
  ];

  const waGeneral = buildWhatsAppUrl(
    empresa.whatsapp,
    isEsCL
      ? 'Hola, utilicé la central de herramientas interactivas de D&M Integra Chile y quiero validar mi ruta de visa y mudanza.'
      : 'Olá! Usei a central de ferramentas interativas no site da D&M Integra Chile e gostaria de validar minha rota de visto e mudança.',
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
      {/* Executive Dark Hero Header */}
      <section className="relative bg-[#070E1C] text-white border-b border-white/10 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-1/4 w-[520px] h-[320px] rounded-full opacity-20 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(201,168,106,0.45) 0%, rgba(7,14,28,0) 70%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-14 space-y-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-px w-8 bg-[#C9A86A]" />
                <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#E5C77B]">
                  {isEsCL
                    ? 'Suite Exclusiva de Herramientas · 7 Simuladores Gratuitos'
                    : 'Suíte Exclusiva de Planejamento · 7 Ferramentas Gratuitas'}
                </p>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.08] text-balance">
                {isEsCL
                  ? 'Audita riesgos SERMIG, explora 16 ciudades y calcula tu mudanza con dossier PDF'
                  : 'Audite riscos no SERMIG, explore 16 cidades no mapa e calcule sua mudança com dossiê PDF'}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                {isEsCL
                  ? 'Tecnología real aplicada a la Ley Nº 21.325 y al cambio CLP/BRL en vivo. Simula tu escenario en segundos y descarga un dossier ejecutivo personalizado.'
                  : 'Inteligência jurídica da Ley Nº 21.325 combinada com câmbio CLP/BRL e UF em tempo real. Simule seu cenário sem burocracia e baixe seu dossiê executivo em PDF.'}
              </p>
            </div>

            {/* Live Exchange Rate Panel */}
            <div className="lg:col-span-4 rounded-xl border border-white/12 bg-white/[0.04] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                  <TrendingUp className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                  {rate.isLive
                    ? isEsCL
                      ? 'Cambio CLP/BRL en vivo'
                      : 'Câmbio CLP/BRL ao vivo'
                    : isEsCL
                      ? 'Referencia cambiaria'
                      : 'Referência cambial'}
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void refresh()}
                  className="inline-flex items-center gap-1 text-[#E5C77B] hover:text-white font-semibold disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  {isEsCL ? 'Actualizar' : 'Atualizar'}
                </button>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 font-mono text-xs tabular-nums">
                <span className="text-white font-bold">{formatBrlToClpLabel(rate.brlToClp)}</span>
                <span className="text-[#E5C77B]">{formatClp1000ToBrlLabel(rate.clp1000ToBrl)}</span>
              </div>
              <p className="font-mono text-[11px] tabular-nums text-slate-400">
                1 UF = {formatClp(rate.ufClp)} · {formatExchangeRateUpdatedLabel(rate.updatedAt)}
              </p>
            </div>
          </div>

          {/* 7-Tool Clean Tab Navigation */}
          <div
            role="tablist"
            aria-label={isEsCL ? 'Herramientas interactivas' : 'Ferramentas interativas'}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTool === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`tool-tab-${tab.id}`}
                  onClick={() => handleSelectTool(tab.id)}
                  className={`text-left rounded-xl p-3.5 border transition-all flex items-start gap-3 ${
                    active
                      ? 'bg-white text-[#070E1C] border-[#E5C77B] shadow-[0_12px_30px_rgba(0,0,0,0.28)]'
                      : 'bg-white/[0.04] text-white border-white/12 hover:bg-white/[0.08] hover:border-white/25'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      active ? 'bg-[#070E1C] text-[#E5C77B]' : 'bg-white/[0.06] text-[#E5C77B]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`font-mono text-[10px] font-bold ${
                        active ? 'text-[#0F3D91]' : 'text-[#C9A86A]'
                      }`}
                    >
                      {tab.num}.
                    </p>
                    <p className="text-xs sm:text-[13px] font-bold leading-snug truncate">
                      {isEsCL ? tab.labelEs : tab.labelPt}
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 leading-snug truncate ${
                        active ? 'text-[#475569]' : 'text-slate-300'
                      }`}
                    >
                      {isEsCL ? tab.shortDescEs : tab.shortDescPt}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Active Tool Workspace */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-14">
        {activeTool === 'radar_risco' && (
          <SermigRiskScannerTool
            whatsapp={empresa.whatsapp}
            onNavigate={onNavigate}
            onRequestPdf={setPdfDossier}
          />
        )}
        {activeTool === 'mapa_chile' && (
          <ChileInteractiveMapExplorer
            whatsapp={empresa.whatsapp}
            onNavigate={onNavigate}
            onRequestPdf={setPdfDossier}
          />
        )}
        {activeTool === 'capital_total' && (
          <TotalMoveCapitalSimulator
            whatsapp={empresa.whatsapp}
            onNavigate={onNavigate}
            onRequestPdf={setPdfDossier}
          />
        )}
        {activeTool === 'embarque' && (
          <RelocationTimelinePlanner whatsapp={empresa.whatsapp} onNavigate={onNavigate} />
        )}
        {activeTool === 'cidades' && (
          <ChileCityMatcherTool whatsapp={empresa.whatsapp} onNavigate={onNavigate} />
        )}
        {activeTool === 'renda' && (
          <SalaryPurchasingPowerTool whatsapp={empresa.whatsapp} onNavigate={onNavigate} />
        )}
        {activeTool === 'checklist' && (
          <DocumentFeeEstimatorTool whatsapp={empresa.whatsapp} onNavigate={onNavigate} />
        )}
      </section>

      {/* Bottom Executive Conversion Strip */}
      <section className="border-t border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
              {isEsCL
                ? 'Siguiente paso · Seguridad Jurídica Ley 21.325'
                : 'Próximo passo · Segurança Jurídica Ley 21.325'}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0B1628] dark:text-white leading-snug">
              {isEsCL
                ? '¿Quieres convertir tu simulación en un plan oficial de visa y RUT?'
                : 'Quer transformar sua simulação em um plano oficial de visto e RUT?'}
            </h2>
            <p className="text-sm text-[#4B5563] dark:text-slate-300">
              {isEsCL
                ? 'En el Diagnóstico Gratuito evaluamos tu perfil completo y liberamos tu Portal del Cliente con simulador de 16 ciudades y resumen exportable en PDF.'
                : 'No Diagnóstico Gratuito avaliamos seu perfil completo e liberamos seu acesso ao Portal do Cliente com simulador completo e dossiê consolidado em PDF.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              {isEsCL ? 'Iniciar Diagnóstico Gratuito' : 'Iniciar Diagnóstico Gratuito'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href={waGeneral}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg text-sm font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
              {isEsCL ? 'Hablar por WhatsApp' : 'Falar no WhatsApp'}
            </a>
          </div>
        </div>
      </section>

      {/* Instant Lead-Capture + Branded Executive PDF Modal */}
      <LeadMagnetPdfModal
        open={Boolean(pdfDossier)}
        dossier={pdfDossier}
        onClose={() => setPdfDossier(null)}
        onNavigate={onNavigate}
      />
    </div>
  );
};
