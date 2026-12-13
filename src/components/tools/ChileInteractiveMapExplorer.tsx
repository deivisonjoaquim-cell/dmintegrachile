import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  GitCompare,
  Landmark,
  MapPin,
  MessageCircle,
  Snowflake,
  Sun,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type { ChileCityId, ChileMacroZone } from '../../types/domain';
import {
  buildChileMapCityNodes,
  type ChileMapCityNode,
  type ExtendedToolId,
  type LeadMagnetDossierPayload,
} from '../../utils/breakthroughToolsEngine';
import {
  CHILE_MACRO_ZONES,
  formatBrl,
  formatClpCompact,
  formatUf,
} from '../../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../../utils/formatters';
import type { SimpleHouseholdProfile } from '../../utils/relocationToolsEngine';
import type { ToolsSharedProfile } from '../../utils/toolsSharedProfile';

interface ChileInteractiveMapExplorerProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf: (payload: LeadMagnetDossierPayload) => void;
  sharedProfile?: ToolsSharedProfile;
  onUpdateProfile?: (patch: Partial<ToolsSharedProfile>) => void;
  onSelectTool?: (toolId: ExtendedToolId) => void;
}

type BudgetFilter = 'all' | 'under_7500' | 'under_10500';
type ZoneFilter = 'all' | ChileMacroZone;

export const ChileInteractiveMapExplorer: React.FC<ChileInteractiveMapExplorerProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
  sharedProfile,
  onUpdateProfile,
  onSelectTool,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [household, setHousehold] = useState<SimpleHouseholdProfile>(
    sharedProfile?.household ?? 'casal',
  );
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>('all');
  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('all');
  const [selectedCityId, setSelectedCityId] = useState<ChileCityId>(
    sharedProfile?.cityId ?? 'santiago_providencia',
  );
  const [compareCityId, setCompareCityId] = useState<ChileCityId>('vina_valparaiso');

  useEffect(() => {
    if (sharedProfile?.cityId && sharedProfile.cityId !== selectedCityId) {
      setSelectedCityId(sharedProfile.cityId);
    }
    if (sharedProfile?.household && sharedProfile.household !== household) {
      setHousehold(sharedProfile.household);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedProfile?.cityId, sharedProfile?.household]);

  const handleSelectCity = (cityId: ChileCityId) => {
    setSelectedCityId(cityId);
    onUpdateProfile?.({ cityId });
  };

  const handleSelectHousehold = (nextHousehold: SimpleHouseholdProfile) => {
    setHousehold(nextHousehold);
    onUpdateProfile?.({ household: nextHousehold });
  };

  const allNodes = useMemo(
    () =>
      buildChileMapCityNodes({
        household,
        exchangeRateBrlClp: rate.brlToClp,
        ufRateClp: rate.ufClp,
      }),
    [household, rate.brlToClp, rate.ufClp],
  );

  const selectedNode: ChileMapCityNode =
    allNodes.find((n) => n.city.id === selectedCityId) || allNodes[0];
  const compareNode: ChileMapCityNode =
    allNodes.find((n) => n.city.id === compareCityId) || allNodes[4];

  const isNodeMatchingFilter = (node: ChileMapCityNode) => {
    if (zoneFilter !== 'all' && node.city.macroZone !== zoneFilter) return false;
    if (budgetFilter === 'under_7500') return node.monthlyBrl <= 7500;
    if (budgetFilter === 'under_10500') return node.monthlyBrl <= 10500;
    return true;
  };

  const matchingNodes = useMemo(
    () => allNodes.filter(isNodeMatchingFilter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allNodes, zoneFilter, budgetFilter],
  );

  const handleZoneChange = (nextZone: ZoneFilter) => {
    setZoneFilter(nextZone);
    if (nextZone !== 'all') {
      const firstInZone = allNodes.find((n) => n.city.macroZone === nextZone);
      if (firstInZone && selectedNode.city.macroZone !== nextZone) {
        handleSelectCity(firstInZone.city.id);
      }
    }
  };

  const monthlyDiffBrl = selectedNode.monthlyBrl - compareNode.monthlyBrl;
  const annualDiffBrl = Math.abs(monthlyDiffBrl) * 12;

  const buildMapDossier = (): LeadMagnetDossierPayload => {
    const cheaperName =
      monthlyDiffBrl <= 0 ? selectedNode.city.shortName : compareNode.city.shortName;
    return {
      toolId: 'mapa_chile',
      toolTitle: 'Mapa Geográfico de Custos no Chile (16 Localidades)',
      headline: `Comparativo ${selectedNode.city.shortName} vs ${compareNode.city.shortName}`,
      subtitle: `${cheaperName} gera economia estimada de ${formatBrl(annualDiffBrl)} por ano no perfil selecionado.`,
      recommendedRoute: 'Residência Temporária Mercosul',
      leadTemperature: 'Morno',
      kpis: [
        {
          label: selectedNode.city.shortName,
          value: `${formatBrl(selectedNode.monthlyBrl)}/mês`,
          sublabel: `Aluguel ≈ ${formatBrl(selectedNode.rentBrl)} · ${formatUf(selectedNode.monthlyUf)}`,
        },
        {
          label: compareNode.city.shortName,
          value: `${formatBrl(compareNode.monthlyBrl)}/mês`,
          sublabel: `Aluguel ≈ ${formatBrl(compareNode.rentBrl)} · ${formatUf(compareNode.monthlyUf)}`,
        },
        {
          label: 'Diferença Anual',
          value: formatBrl(annualDiffBrl),
          sublabel: `Mais econômico: ${cheaperName}`,
        },
      ],
      sections: [
        {
          title: `Raio-X de ${selectedNode.city.name}`,
          bullets: [
            `Região: ${selectedNode.city.region} (${selectedNode.distanceNote}).`,
            `Custo mensal estimado: ${formatBrl(selectedNode.monthlyBrl)} (${formatClpCompact(selectedNode.monthlyClp)}).`,
            `Reserva de chegada sugerida: ${formatBrl(selectedNode.arrivalReserveBrl)}.`,
            ...selectedNode.city.localInsights.slice(0, 2),
          ],
        },
        {
          title: `Comparação com ${compareNode.city.name}`,
          bullets: [
            `Região: ${compareNode.city.region} (${compareNode.distanceNote}).`,
            `Custo mensal estimado: ${formatBrl(compareNode.monthlyBrl)} (${formatClpCompact(compareNode.monthlyClp)}).`,
            `Reserva de chegada sugerida: ${formatBrl(compareNode.arrivalReserveBrl)}.`,
            ...compareNode.city.localInsights.slice(0, 1),
          ],
        },
      ],
      consultantNotesSummary: `Mapa do Chile: comparou ${selectedNode.city.shortName} (${formatBrl(selectedNode.monthlyBrl)}/mês) x ${compareNode.city.shortName} (${formatBrl(compareNode.monthlyBrl)}/mês) no perfil ${household}.`,
      whatsappSummary: [
        'Olá, equipe D&M Integra Chile! Explorei o Mapa Interativo do Chile no site:',
        `• Cidade principal: ${selectedNode.city.shortName} (${formatBrl(selectedNode.monthlyBrl)}/mês)`,
        `• Comparada com: ${compareNode.city.shortName} (${formatBrl(compareNode.monthlyBrl)}/mês)`,
        `• Diferença anual estimada: ${formatBrl(annualDiffBrl)}`,
        'Quero planejar meu visto e moradia no Chile.',
      ].join('\n'),
      exchangeRateBrlClp: rate.brlToClp,
      ufRateClp: rate.ufClp,
    };
  };

  const winterLabel = (
    severity: ChileMapCityNode['city']['winterSeverity'],
    macroZone: ChileMacroZone,
  ) => {
    if (severity === 'leve') return 'Inverno leve';
    if (severity === 'moderado') return 'Inverno moderado';
    if (severity === 'frio') return 'Inverno frio (calefação)';
    return macroZone === 'extremo_sul'
      ? 'Inverno rigoroso (Patagônia)'
      : 'Inverno rigoroso (Sul & Lagos)';
  };

  return (
    <div
      data-testid="tool-chile-map"
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left 5 Columns: Architectural Interactive SVG Map of Chile */}
      <div className="lg:col-span-5 rounded-2xl bg-[#070E1C] text-white border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <p className="text-[11px] font-mono font-semibold text-[#E5C77B] uppercase tracking-[0.08em]">
            {isEsCL
              ? '05. Mapa Interactivo · Norte a Patagonia'
              : '05. Mapa Interativo · Norte à Patagônia'}
          </p>
          <h2 className="font-display text-lg font-bold text-white">
            {isEsCL
              ? `Haz clic en cualquiera de las ${allNodes.length} ciudades`
              : `Explore custos em ${allNodes.length} cidades (16 regiões)`}
          </h2>
        </div>

        {/* Macro-Zone Filter Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="map-zone-all"
            onClick={() => handleZoneChange('all')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              zoneFilter === 'all'
                ? 'bg-[#E5C77B] text-[#070E1C] border-[#E5C77B]'
                : 'bg-white/[0.04] text-slate-300 border-white/12 hover:text-white'
            }`}
          >
            Todas ({allNodes.length})
          </button>
          {CHILE_MACRO_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              data-testid={`map-zone-${z.id}`}
              onClick={() => handleZoneChange(z.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                zoneFilter === z.id
                  ? 'bg-[#E5C77B] text-[#070E1C] border-[#E5C77B]'
                  : 'bg-white/[0.04] text-slate-300 border-white/12 hover:text-white'
              }`}
            >
              {z.shortLabel}
            </button>
          ))}
        </div>

        {/* Budget & Household Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="inline-flex rounded-lg border border-white/15 bg-white/[0.04] p-0.5">
            {(
              [
                { id: 'all', label: 'Qualquer teto' },
                { id: 'under_10500', label: '≤ R$ 10,5k' },
                { id: 'under_7500', label: '≤ R$ 7,5k' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBudgetFilter(f.id)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                  budgetFilter === f.id
                    ? 'bg-[#E5C77B] text-[#070E1C]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-white/15 bg-white/[0.04] p-0.5">
            {(
              [
                { id: 'solo', label: '1p' },
                { id: 'casal', label: 'Casal' },
                { id: 'familia', label: 'Família' },
              ] as const
            ).map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => handleSelectHousehold(h.id)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                  household === h.id
                    ? 'bg-[#0F3D91] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Accessible City Selector (especially helpful on mobile & dense RM comunas) */}
        <div className="flex items-center gap-2">
          <label htmlFor="map-quick-city-select" className="sr-only">
            Selecionar cidade principal
          </label>
          <select
            id="map-quick-city-select"
            data-testid="map-quick-city-select"
            value={selectedCityId}
            onChange={(e) => handleSelectCity(e.target.value as ChileCityId)}
            className="w-full px-3 py-2 rounded-lg border border-white/15 bg-[#050A14] text-xs font-semibold text-white"
          >
            {CHILE_MACRO_ZONES.map((zone) => {
              const sourceNodes = matchingNodes.length > 0 ? matchingNodes : allNodes;
              const zoneNodes = sourceNodes.filter((n) => n.city.macroZone === zone.id);
              if (zoneNodes.length === 0) return null;
              return (
                <optgroup key={zone.id} label={zone.label}>
                  {zoneNodes.map((n) => (
                    <option key={n.city.id} value={n.city.id}>
                      {n.city.name} — {formatBrl(n.monthlyBrl)}/mês
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>

        {/* Interactive Geographic Silhouette SVG */}
        <div className="relative rounded-xl border border-white/10 bg-[#050A14] overflow-hidden p-2">
          <svg
            viewBox="0 0 370 820"
            className="w-full h-auto max-h-[600px] mx-auto select-none"
            role="img"
            aria-label={`Mapa interativo com ${allNodes.length} cidades chilenas nas 16 regiões e custos de vida`}
          >
            {/* Subtle Latitude Grid Lines */}
            {[166, 330, 508, 650].map((yLine) => (
              <line
                key={yLine}
                x1="12"
                y1={yLine}
                x2="358"
                y2={yLine}
                stroke="rgba(148,163,184,0.1)"
                strokeDasharray="3 4"
              />
            ))}

            {/* Macro-Zone Labels */}
            <text x="14" y="26" fill="#64748B" fontSize="8.5" fontFamily="monospace">
              NORTE GRANDE
            </text>
            <text x="14" y="206" fill="#64748B" fontSize="8.5" fontFamily="monospace">
              ZONA CENTRAL
            </text>
            <text x="14" y="452" fill="#64748B" fontSize="8.5" fontFamily="monospace">
              SUL &amp; LAGOS
            </text>
            <text x="14" y="668" fill="#64748B" fontSize="8.5" fontFamily="monospace">
              PATAGÔNIA
            </text>

            {/* Iconic Stylized Silhouette of Continental Chile */}
            <path
              d="M 180 16 L 204 22 L 218 82 L 214 148 L 206 212 L 214 274 L 204 340 L 198 408 L 208 486 L 198 564 L 194 640 L 196 716 L 212 778 L 196 804 L 170 794 L 158 742 L 160 666 L 166 592 L 158 518 L 156 444 L 154 398 L 168 338 L 154 252 L 164 176 L 170 108 L 174 52 Z"
              fill="rgba(15, 61, 145, 0.28)"
              stroke="rgba(201, 168, 106, 0.55)"
              strokeWidth="1.5"
            />
            {/* Isla Grande de Chiloé */}
            <path
              d="M 152 606 L 164 608 L 162 646 L 149 644 Z"
              fill="rgba(15, 61, 145, 0.34)"
              stroke="rgba(201, 168, 106, 0.6)"
              strokeWidth="1.2"
            />

            {/* Connection Line Between Selected & Compared City */}
            {selectedNode.city.id !== compareNode.city.id && (
              <line
                x1={selectedNode.svgX}
                y1={selectedNode.svgY}
                x2={compareNode.svgX}
                y2={compareNode.svgY}
                stroke="#60A5FA"
                strokeWidth="1.4"
                strokeDasharray="4 3"
                opacity="0.7"
              />
            )}

            {/* Interactive City Pins (27 localities across all 16 regions) */}
            {allNodes.map((node) => {
              const isSelected = node.city.id === selectedNode.city.id;
              const isCompared = node.city.id === compareNode.city.id;
              const matchesFilter = isNodeMatchingFilter(node);
              const labelX = node.labelAlign === 'right' ? node.svgX + 12 : node.svgX - 12;
              const anchor = node.labelAlign === 'right' ? 'start' : 'end';

              return (
                <g
                  key={node.city.id}
                  role="button"
                  tabIndex={0}
                  data-testid={`map-pin-${node.city.id}`}
                  aria-label={`${node.city.shortName} - ${formatBrl(node.monthlyBrl)} por mês`}
                  onClick={() => handleSelectCity(node.city.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectCity(node.city.id);
                    }
                  }}
                  style={{ cursor: 'pointer', opacity: matchesFilter || isSelected ? 1 : 0.24 }}
                >
                  {isSelected && (
                    <circle
                      cx={node.svgX}
                      cy={node.svgY}
                      r="10.5"
                      fill="rgba(229, 199, 123, 0.22)"
                      stroke="#E5C77B"
                      strokeWidth="1.2"
                    />
                  )}
                  <circle
                    cx={node.svgX}
                    cy={node.svgY}
                    r={isSelected ? 5.2 : isCompared ? 4.5 : 3.4}
                    fill={isSelected ? '#E5C77B' : isCompared ? '#60A5FA' : '#F8FAFC'}
                    stroke="#070E1C"
                    strokeWidth="1.1"
                  />
                  <text
                    x={labelX}
                    y={node.svgY + 3.2}
                    textAnchor={anchor}
                    fontSize={isSelected || isCompared ? '10' : '8.8'}
                    fontWeight={isSelected || isCompared ? '700' : '500'}
                    fill={isSelected ? '#E5C77B' : isCompared ? '#93C5FD' : '#CBD5E1'}
                  >
                    {node.city.shortName}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
          <span>● Dourado: Principal</span>
          <span>● Azul: Comparada</span>
          <span>
            {matchingNodes.length}/{allNodes.length} no filtro
          </span>
        </div>
      </div>

      {/* Right 7 Columns: Live City Telemetry + Side-by-Side Comparison + PDF Export */}
      <div className="lg:col-span-7 space-y-5">
        {/* Selected City Spotlight */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E5E7EB] dark:border-[#1E2E47]">
            <div className="space-y-1">
              <p className="text-xs font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                {selectedNode.city.region} · {selectedNode.distanceNote}
              </p>
              <h3
                className="font-display text-2xl font-bold text-[#0B1628] dark:text-white flex items-center gap-2"
                data-testid="map-selected-city-title"
              >
                <MapPin className="w-5 h-5 text-[#0F3D91] dark:text-[#E5C77B] shrink-0" />
                {selectedNode.city.name}
              </h3>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {selectedNode.city.summary}
              </p>
            </div>

            <div className="sm:text-right shrink-0">
              <p className="font-mono text-2xl font-bold text-[#0B1628] dark:text-white tabular-nums">
                {formatBrl(selectedNode.monthlyBrl)}
                <span className="text-xs font-sans font-normal text-[#64748B] dark:text-slate-400">
                  /mês
                </span>
              </p>
              <p className="font-mono text-xs text-[#475569] dark:text-slate-400 tabular-nums">
                ≈ {formatClpCompact(selectedNode.monthlyClp)} · {formatUf(selectedNode.monthlyUf)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-[#E5E7EB] dark:border-[#1E2E47] text-xs">
            <div>
              <p className="text-[#64748B] dark:text-slate-400">Aluguel médio</p>
              <p className="font-mono text-base font-bold text-[#0B1628] dark:text-white tabular-nums mt-0.5">
                {formatBrl(selectedNode.rentBrl)}/mês
              </p>
            </div>
            <div>
              <p className="text-[#64748B] dark:text-slate-400">Reserva de chegada</p>
              <p className="font-mono text-base font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums mt-0.5">
                {formatBrl(selectedNode.arrivalReserveBrl)}
              </p>
            </div>
            <div>
              <p className="text-[#64748B] dark:text-slate-400 flex items-center gap-1">
                {selectedNode.city.winterSeverity === 'leve' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <Snowflake className="w-3.5 h-3.5 text-sky-500" />
                )}
                Clima &amp; Inverno
              </p>
              <p className="text-sm font-bold text-[#0B1628] dark:text-white mt-0.5">
                {winterLabel(selectedNode.city.winterSeverity, selectedNode.city.macroZone)}
              </p>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs text-[#4B5563] dark:text-slate-300">
            {selectedNode.city.localInsights.map((tip) => (
              <li key={tip} className="leading-relaxed">
                · {tip}
              </li>
            ))}
          </ul>

          {onSelectTool && (
            <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E47] flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="map-jump-capital-btn"
                onClick={() => {
                  onUpdateProfile?.({ cityId: selectedNode.city.id, household });
                  onSelectTool('capital_total');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-[#E5C77B] hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                Simular Capital Total em {selectedNode.city.shortName}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateProfile?.({ cityId: selectedNode.city.id, household });
                  onSelectTool('renda');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
              >
                Testar poder de compra aqui
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Side-by-Side Comparator + PDF Lead Magnet */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] inline-flex items-center gap-1.5">
                <GitCompare className="w-3.5 h-3.5" />
                {isEsCL ? 'Comparar lado a lado' : 'Comparar lado a lado'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {isEsCL
                  ? 'Elige una segunda ciudad para ver la diferencia anual en reales.'
                  : 'Escolha uma segunda cidade para calcular a diferença anual em Reais.'}
              </p>
            </div>
            <select
              aria-label="Selecionar segunda cidade para comparação"
              value={compareCityId}
              onChange={(e) => setCompareCityId(e.target.value as ChileCityId)}
              className="px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-xs font-semibold text-[#0B1628] dark:text-white"
            >
              {CHILE_MACRO_ZONES.map((zone) => {
                const zoneNodes = allNodes.filter((n) => n.city.macroZone === zone.id);
                if (zoneNodes.length === 0) return null;
                return (
                  <optgroup key={zone.id} label={zone.label}>
                    {zoneNodes.map((n) => (
                      <option key={n.city.id} value={n.city.id}>
                        vs {n.city.shortName} ({formatBrl(n.monthlyBrl)}/mês)
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs">
            <div className="border-t-2 border-[#0F3D91] dark:border-[#E5C77B] pt-3 space-y-1">
              <p className="font-mono text-[11px] text-[#0F3D91] dark:text-[#E5C77B] font-semibold">
                CIDADE A · {selectedNode.city.shortName}
              </p>
              <p className="font-mono text-xl font-bold text-[#0B1628] dark:text-white tabular-nums">
                {formatBrl(selectedNode.monthlyBrl)}/mês
              </p>
              <p className="text-[#64748B] dark:text-slate-400 font-mono tabular-nums">
                Chegada: {formatBrl(selectedNode.arrivalReserveBrl)}
              </p>
            </div>

            <div className="border-t-2 border-[#CBD5E1] dark:border-[#24324A] pt-3 space-y-1">
              <p className="font-mono text-[11px] text-[#0F3D91] dark:text-[#60A5FA] font-semibold">
                CIDADE B · {compareNode.city.shortName}
              </p>
              <p className="font-mono text-xl font-bold text-[#0B1628] dark:text-white tabular-nums">
                {formatBrl(compareNode.monthlyBrl)}/mês
              </p>
              <p className="text-[#64748B] dark:text-slate-400 font-mono tabular-nums">
                Chegada: {formatBrl(compareNode.arrivalReserveBrl)}
              </p>
            </div>
          </div>

          <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {monthlyDiffBrl === 0
              ? 'Ambas possuem custo mensal equivalente neste perfil.'
              : monthlyDiffBrl < 0
                ? `${selectedNode.city.shortName} é cerca de ${formatBrl(Math.abs(monthlyDiffBrl))}/mês mais econômica (${formatBrl(annualDiffBrl)}/ano).`
                : `${compareNode.city.shortName} é cerca de ${formatBrl(Math.abs(monthlyDiffBrl))}/mês mais econômica (${formatBrl(annualDiffBrl)}/ano).`}
          </p>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E47] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onRequestPdf(buildMapDossier())}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              {isEsCL ? 'Descargar Comparativo en PDF Gratis' : 'Baixar Comparativo em PDF Grátis'}
            </button>
            <a
              href={buildWhatsAppUrl(whatsapp, buildMapDossier().whatsappSummary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
            >
              Diagnóstico
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
