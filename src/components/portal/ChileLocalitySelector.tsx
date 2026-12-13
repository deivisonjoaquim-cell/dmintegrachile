import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronUp, MapPin, Search } from 'lucide-react';
import type { ChileCityId, ChileMacroZone, HousingProfileId } from '../../types/domain';
import {
  CHILE_CITY_PROFILES,
  CHILE_MACRO_ZONES,
  clpToUf,
  DEFAULT_UF_CLP_RATE,
  formatClpCompact,
  formatUf,
} from '../../utils/chileCostOfLiving';

interface ChileLocalitySelectorProps {
  cityId: ChileCityId;
  compareEnabled: boolean;
  compareCityId: ChileCityId;
  housingProfile: HousingProfileId;
  ufRateClp?: number;
  onChangeCity: (id: ChileCityId) => void;
  onToggleCompare: (enabled: boolean) => void;
  onChangeCompareCity: (id: ChileCityId) => void;
  onSwapCities: () => void;
}

const WINTER_LABELS: Record<'leve' | 'moderado' | 'frio' | 'rigoroso', string> = {
  leve: 'Inverno leve',
  moderado: 'Inverno moderado',
  frio: 'Inverno frio',
  rigoroso: 'Inverno rigoroso',
};

export const ChileLocalitySelector: React.FC<ChileLocalitySelectorProps> = ({
  cityId,
  compareEnabled,
  compareCityId,
  housingProfile,
  ufRateClp = DEFAULT_UF_CLP_RATE,
  onChangeCity,
  onToggleCompare,
  onChangeCompareCity,
  onSwapCities,
}) => {
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [zoneFilter, setZoneFilter] = useState<ChileMacroZone | 'todas'>('todas');
  const [searchTerm, setSearchTerm] = useState('');

  const primaryCity = useMemo(
    () => CHILE_CITY_PROFILES.find((c) => c.id === cityId) || CHILE_CITY_PROFILES[0],
    [cityId],
  );
  const compareCity = useMemo(
    () => CHILE_CITY_PROFILES.find((c) => c.id === compareCityId) || CHILE_CITY_PROFILES[1],
    [compareCityId],
  );

  const groupedByZone = useMemo(
    () =>
      CHILE_MACRO_ZONES.map((zone) => ({
        zone,
        cities: CHILE_CITY_PROFILES.filter((c) => c.macroZone === zone.id),
      })),
    [],
  );

  const filteredCities = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return CHILE_CITY_PROFILES.filter((city) => {
      if (zoneFilter !== 'todas' && city.macroZone !== zoneFilter) return false;
      if (!q) return true;
      return (
        city.name.toLowerCase().includes(q) ||
        city.region.toLowerCase().includes(q) ||
        city.shortTag.toLowerCase().includes(q)
      );
    });
  }, [zoneFilter, searchTerm]);

  return (
    <div className="space-y-4">
      {/* Linha Principal de Seleção + Troca Rápida */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        <div className="lg:col-span-5 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="sim-city-primary"
              className="flex items-center gap-1.5 text-xs font-bold text-[#0B1628] dark:text-white"
            >
              <MapPin className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
              Localidade principal de destino
            </label>
            <span className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
              {primaryCity.region}
            </span>
          </div>
          <select
            id="sim-city-primary"
            value={cityId}
            onChange={(e) => onChangeCity(e.target.value as ChileCityId)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm font-medium text-[#0B1628] dark:text-white focus:outline-none focus:border-[#0F3D91]"
          >
            {groupedByZone.map(({ zone, cities }) => (
              <optgroup key={zone.id} label={zone.label}>
                {cities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name} — {city.shortTag}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-relaxed">
            {primaryCity.summary}
          </p>
        </div>

        {/* Botão Inverter Cidades (centralizado no desktop) */}
        <div className="lg:col-span-2 flex lg:flex-col items-center justify-center lg:pt-6 gap-2">
          <button
            type="button"
            disabled={!compareEnabled || compareCityId === cityId}
            onClick={onSwapCities}
            aria-label="Inverter localidade principal e cidade comparada"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-[#192842] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
            Inverter
          </button>
          <button
            type="button"
            onClick={() => setExplorerOpen((prev) => !prev)}
            aria-expanded={explorerOpen}
            className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
          >
            {explorerOpen ? (
              <>
                Ocultar mapa de regiões <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Explorar {CHILE_CITY_PROFILES.length} localidades <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        <div className="lg:col-span-5 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="sim-city-compare"
              className="flex items-center gap-1.5 text-xs font-bold text-[#0B1628] dark:text-white"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#9A7B3E] dark:text-[#C9A86A] shrink-0" />
              Comparar com 2ª localidade
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-slate-300 cursor-pointer whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={compareEnabled}
                onChange={(e) => onToggleCompare(e.target.checked)}
                className="rounded border-[#D1D5DB] dark:border-[#2C3F5E]"
              />
              Comparativo ativo
            </label>
          </div>
          <select
            id="sim-city-compare"
            disabled={!compareEnabled}
            value={compareCityId}
            onChange={(e) => onChangeCompareCity(e.target.value as ChileCityId)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm font-medium text-[#0B1628] dark:text-white focus:outline-none focus:border-[#0F3D91] disabled:opacity-50"
          >
            {groupedByZone.map(({ zone, cities }) => (
              <optgroup key={zone.id} label={zone.label}>
                {cities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name} — {city.shortTag}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {compareEnabled && compareCityId === cityId ? (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Selecione uma cidade diferente da principal para comparar custos lado a lado.
            </p>
          ) : compareEnabled ? (
            <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-relaxed">
              {compareCity.region} · {WINTER_LABELS[compareCity.winterSeverity]} ·{' '}
              {compareCity.leasesOftenInUf ? 'Contratos frequentemente em UF' : 'Contratos majoritariamente em CLP'}
            </p>
          ) : (
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              Ative para comparar custos mensais, anuais e de inverno entre duas regiões do Chile.
            </p>
          )}
        </div>
      </div>

      {/* Explorador Regional Expansível de Todas as 16 Localidades */}
      {explorerOpen && (
        <div
          className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-3.5"
          data-testid="chile-locality-explorer"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto max-w-full"
              role="tablist"
              aria-label="Filtrar localidades por macrorregião do Chile"
            >
              <button
                type="button"
                role="tab"
                aria-selected={zoneFilter === 'todas'}
                onClick={() => setZoneFilter('todas')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  zoneFilter === 'todas'
                    ? 'bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-white border border-[#D1D5DB] dark:border-[#24324A]'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                Todas ({CHILE_CITY_PROFILES.length})
              </button>
              {CHILE_MACRO_ZONES.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  role="tab"
                  aria-selected={zoneFilter === z.id}
                  onClick={() => setZoneFilter(z.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    zoneFilter === z.id
                      ? 'bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-white border border-[#D1D5DB] dark:border-[#24324A]'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {z.shortLabel}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-60 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar cidade ou região..."
                aria-label="Buscar localidade no Chile"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-xs text-[#0B1628] dark:text-white"
              />
            </div>
          </div>

          {filteredCities.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 py-4 text-center">
              Nenhuma localidade encontrada para &ldquo;{searchTerm}&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
              {filteredCities.map((city) => {
                const isPrimary = city.id === cityId;
                const isCompare = compareEnabled && city.id === compareCityId && !isPrimary;
                const rentClp = city.rentByHousingClp[housingProfile];
                const rentUf = clpToUf(rentClp, ufRateClp);

                return (
                  <div
                    key={city.id}
                    className={`p-3 rounded-lg border transition-colors flex flex-col justify-between gap-2.5 ${
                      isPrimary
                        ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF]/60 dark:bg-[#13223D]'
                        : isCompare
                          ? 'border-[#C9A86A] bg-[#FEFCE8]/50 dark:bg-[#231E12]'
                          : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA]/60 dark:bg-[#0B1220]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-[#0B1628] dark:text-white leading-snug">
                          {city.shortName}
                        </p>
                        {isPrimary && (
                          <span className="text-[10px] font-bold text-[#0F3D91] dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                            Principal
                          </span>
                        )}
                        {isCompare && (
                          <span className="text-[10px] font-bold text-[#9A7B3E] dark:text-[#C9A86A] whitespace-nowrap shrink-0">
                            Comparada
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                        {city.region} · {city.shortTag}
                      </p>
                      <p className="text-xs font-mono font-semibold tabular-nums text-[#0B1628] dark:text-slate-100 pt-0.5">
                        Aluguel base: {formatClpCompact(rentClp)}{' '}
                        <span className="text-[11px] font-normal text-[#64748B] dark:text-slate-400">
                          ({formatUf(rentUf)})
                        </span>
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {WINTER_LABELS[city.winterSeverity]} · Índice mercado {Math.round(city.foodIndex * 100)}%
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 pt-2 border-t border-[#E5E7EB]/80 dark:border-[#1E293B]">
                      <button
                        type="button"
                        disabled={isPrimary}
                        onClick={() => onChangeCity(city.id)}
                        className="flex-1 px-2 py-1 rounded-md border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-[#0B1628] dark:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#192842] disabled:opacity-45 whitespace-nowrap"
                      >
                        {isPrimary ? 'Selecionada' : 'Principal'}
                      </button>
                      <button
                        type="button"
                        disabled={isPrimary || isCompare}
                        onClick={() => {
                          if (!compareEnabled) onToggleCompare(true);
                          onChangeCompareCity(city.id);
                        }}
                        className="flex-1 px-2 py-1 rounded-md border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-[#475569] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-[#192842] disabled:opacity-45 whitespace-nowrap"
                      >
                        {isCompare ? 'Comparando' : 'Comparar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
