import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, PenLine, Search, X } from 'lucide-react';
import {
  filterCatalogOptions,
  isPresetValue,
  type SelectOptionItem,
} from '../../utils/panelFieldCatalog';

export interface SmartComboboxProps {
  label?: string;
  value: string;
  onChange: (next: string) => void;
  options: SelectOptionItem[];
  placeholder?: string;
  searchPlaceholder?: string;
  allowCustom?: boolean;
  customPlaceholder?: string;
  disabled?: boolean;
  error?: string;
  compact?: boolean;
  ariaLabel?: string;
}

/**
 * Seletor pesquisável com suporte a grupos e escape livre ("Outro / Personalizar").
 * Substitui campos de texto livre repetitivos mantendo flexibilidade total para exceções.
 */
export const SmartCombobox: React.FC<SmartComboboxProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder = 'Selecionar...',
  searchPlaceholder = 'Buscar opção...',
  allowCustom = true,
  customPlaceholder = 'Digite o valor personalizado...',
  disabled = false,
  error,
  compact = false,
  ariaLabel,
}) => {
  const inputId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [customMode, setCustomMode] = useState(() => Boolean(value && !isPresetValue(options, value)));

  useEffect(() => {
    if (!value) {
      setCustomMode(false);
    } else if (!isPresetValue(options, value)) {
      setCustomMode(true);
    }
  }, [value, options]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 20);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const filtered = useMemo(() => filterCatalogOptions(options, query), [options, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, SelectOptionItem[]>();
    filtered.forEach((opt) => {
      const g = opt.group || '';
      const arr = map.get(g) || [];
      arr.push(opt);
      map.set(g, arr);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  const paddingClass = compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs';

  return (
    <div ref={containerRef} className="relative space-y-1">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300"
        >
          {label}
        </label>
      )}

      {customMode && allowCustom ? (
        <div className="flex items-center gap-1.5">
          <input
            id={inputId}
            type="text"
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            placeholder={customPlaceholder}
            aria-label={ariaLabel || label || placeholder}
            className={`flex-1 min-w-0 rounded-lg border ${
              error
                ? 'border-red-400 dark:border-red-600'
                : 'border-[#D5CEC0] dark:border-[#243B56]'
            } bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B1F33]/20 dark:focus:ring-[#E5C76B]/30 ${paddingClass}`}
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setCustomMode(false);
              setOpen(true);
            }}
            className="px-2.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-[#FAF9F6] dark:bg-[#11263D] text-[11px] font-medium text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white whitespace-nowrap shrink-0 transition-colors"
            title="Voltar para opções da lista"
          >
            Lista
          </button>
        </div>
      ) : (
        <button
          id={inputId}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={ariaLabel || label || placeholder}
          onClick={() => setOpen((v) => !v)}
          className={`w-full flex items-center justify-between gap-2 rounded-lg border text-left transition-colors ${
            error
              ? 'border-red-400 dark:border-red-600'
              : open
                ? 'border-[#0B1F33] dark:border-[#E5C76B] ring-2 ring-[#0B1F33]/10 dark:ring-[#E5C76B]/20'
                : 'border-[#D5CEC0] dark:border-[#243B56] hover:border-[#B6AC9A] dark:hover:border-[#345377]'
          } bg-white dark:bg-[#0B192B] disabled:opacity-60 ${paddingClass}`}
        >
          <span
            className={`truncate ${
              value
                ? 'text-[#0B1F33] dark:text-slate-100 font-medium'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {selectedOption?.label || value || placeholder}
          </span>
          <span className="flex items-center gap-1 shrink-0">
            {value && !disabled && (
              <span
                role="button"
                tabIndex={-1}
                aria-label="Limpar seleção"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </span>
            )}
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
          </span>
        </button>
      )}

      {open && !customMode && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1 z-50 rounded-xl border border-[#DDD6C7] dark:border-[#243B56] bg-white dark:bg-[#0D1E31] shadow-lg overflow-hidden"
        >
          <div className="p-2 border-b border-[#ECE6DA] dark:border-[#1C324B] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div className="max-h-56 overflow-y-auto p-1 space-y-1">
            {grouped.length === 0 ? (
              <p className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                Nenhuma opção encontrada.
              </p>
            ) : (
              grouped.map(([groupName, items]) => (
                <div key={groupName || 'default'}>
                  {groupName && (
                    <p className="px-2.5 pt-1.5 pb-0.5 text-[10px] font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
                      {groupName}
                    </p>
                  )}
                  {items.map((opt) => {
                    const active = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                          setQuery('');
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                          active
                            ? 'bg-[#F4F1EA] dark:bg-[#16304C] text-[#0B1F33] dark:text-white font-semibold'
                            : 'text-[#1E293B] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#132942]'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
          {allowCustom && (
            <div className="p-1.5 border-t border-[#ECE6DA] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B]">
              <button
                type="button"
                onClick={() => {
                  const seed = query.trim();
                  setOpen(false);
                  setQuery('');
                  setCustomMode(true);
                  if (seed) onChange(seed);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#0B1F33] dark:text-[#E5C76B] hover:bg-white dark:hover:bg-[#132942] transition-colors"
              >
                <PenLine className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {query.trim() ? `Usar "${query.trim()}"` : 'Outro / digitar manualmente...'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};

export interface SelectableChipsFieldProps {
  label?: string;
  value: string;
  onChange: (next: string) => void;
  options: SelectOptionItem[];
  allowCustom?: boolean;
  customPlaceholder?: string;
  disabled?: boolean;
}

/**
 * Grupo de botões selecionáveis (chips funcionais) com suporte opcional a "Outro".
 */
export const SelectableChipsField: React.FC<SelectableChipsFieldProps> = ({
  label,
  value,
  onChange,
  options,
  allowCustom = false,
  customPlaceholder = 'Especificar outro valor...',
  disabled = false,
}) => {
  const isCustomActive = allowCustom && Boolean(value) && !isPresetValue(options, value);
  const [showCustomInput, setShowCustomInput] = useState(isCustomActive);

  useEffect(() => {
    if (isCustomActive) setShowCustomInput(true);
  }, [isCustomActive]);

  return (
    <div className="space-y-1.5">
      {label && (
        <p className="text-[11px] font-semibold text-[#334155] dark:text-slate-300">{label}</p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = value === opt.value && !showCustomInput;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => {
                setShowCustomInput(false);
                onChange(opt.value);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#0B1F33] bg-[#0B1F33] text-white dark:border-[#E5C76B] dark:bg-[#E5C76B] dark:text-[#0B1F33]'
                  : 'border-[#DDD6C7] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-[#334155] dark:text-slate-300 hover:border-[#0B1F33]/50 dark:hover:border-[#E5C76B]/60'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
        {allowCustom && (
          <button
            type="button"
            disabled={disabled}
            aria-pressed={showCustomInput}
            onClick={() => {
              setShowCustomInput(true);
              if (isPresetValue(options, value)) onChange('');
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              showCustomInput
                ? 'border-[#0B1F33] bg-[#0B1F33] text-white dark:border-[#E5C76B] dark:bg-[#E5C76B] dark:text-[#0B1F33]'
                : 'border-dashed border-[#C9C1B1] dark:border-[#2A4566] bg-[#FAF9F6] dark:bg-[#11263D] text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white'
            }`}
          >
            Outro
          </button>
        )}
      </div>
      {allowCustom && showCustomInput && (
        <input
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={customPlaceholder}
          className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B1F33]/20"
        />
      )}
    </div>
  );
};

export interface QuickPresetInputProps {
  label?: string;
  value: string;
  onChange: (next: string) => void;
  presets: SelectOptionItem[];
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  maxVisiblePresets?: number;
  onSelectPreset?: (preset: SelectOptionItem) => void;
}

/**
 * Campo editável acompanhado de sugestões clicáveis em 1 clique (presets).
 */
export const QuickPresetInput: React.FC<QuickPresetInputProps> = ({
  label,
  value,
  onChange,
  presets,
  placeholder,
  multiline = false,
  rows = 2,
  maxVisiblePresets = 4,
  onSelectPreset,
}) => {
  const inputId = useId();
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? presets : presets.slice(0, maxVisiblePresets);

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300"
        >
          {label}
        </label>
      )}
      {multiline ? (
        <textarea
          id={inputId}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B1F33]/20"
        />
      ) : (
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B1F33]/20"
        />
      )}
      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            Sugestões:
          </span>
          {visible.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => {
                onChange(preset.value);
                onSelectPreset?.(preset);
              }}
              className={`px-2 py-1 rounded-md text-[11px] border transition-colors ${
                value === preset.value
                  ? 'border-[#0B1F33] bg-[#0B1F33] text-white dark:border-[#E5C76B] dark:bg-[#E5C76B] dark:text-[#0B1F33] font-medium'
                  : 'border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] text-[#4A5A6D] dark:text-slate-300 hover:border-[#0B1F33]/40 hover:text-[#0B1F33] dark:hover:text-white'
              }`}
            >
              {preset.label}
            </button>
          ))}
          {presets.length > maxVisiblePresets && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B] hover:underline px-1"
            >
              {showAll ? 'Menos' : `+${presets.length - maxVisiblePresets}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  widthClass?: string;
  children: React.ReactNode;
}

/**
 * Gaveta lateral direita para visualização e edição rápida sem sair da lista nem perder filtros.
 */
export const SlideOverDrawer: React.FC<SlideOverDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  headerActions,
  footer,
  widthClass = 'max-w-xl',
  children,
}) => {
  const titleId = useId();
  const [entered, setEntered] = useState(false);
  const onCloseRef = useRef(onClose);
  const backdropMouseDownRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      setEntered(false);
      return;
    }
    const raf = window.requestAnimationFrame(() => setEntered(true));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const active = document.activeElement as HTMLElement | null;
      if (active) {
        const tag = active.tagName.toLowerCase();
        const inputType = tag === 'input' ? ((active as HTMLInputElement).type || '').toLowerCase() : '';
        if (
          tag === 'select' ||
          inputType === 'date' ||
          inputType === 'datetime-local' ||
          inputType === 'month' ||
          inputType === 'time'
        ) {
          active.blur();
          return;
        }
      }
      onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      data-testid="panel-slide-over-drawer"
      className={`fixed inset-0 z-50 flex justify-end bg-[#0B1F33]/40 backdrop-blur-[1px] no-print transition-opacity duration-150 ${
        entered ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropMouseDownRef.current && e.target === e.currentTarget) {
          onCloseRef.current();
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className={`w-full ${widthClass} h-full bg-white dark:bg-[#0D1E31] border-l border-[#E5DFD2] dark:border-[#1C324B] shadow-2xl flex flex-col overflow-hidden transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          entered ? 'translate-x-0' : 'translate-x-6'
        }`}
      >
        <header className="px-5 py-4 border-b border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-bold text-[#0B1F33] dark:text-slate-100 truncate"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#4A5A6D] dark:text-slate-400 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar gaveta"
              className="p-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">{children}</div>

        {footer && (
          <footer className="px-5 py-3.5 border-t border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
};

export interface InlineStatusSelectProps {
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (next: string) => void | Promise<void>;
  saving?: boolean;
  disabled?: boolean;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  ariaLabel: string;
}

/**
 * Controle de edição rápida em 1 clique diretamente dentro de linhas da tabela.
 */
export const InlineStatusSelect: React.FC<InlineStatusSelectProps> = ({
  value,
  options,
  onChange,
  saving = false,
  disabled = false,
  tone = 'neutral',
  ariaLabel,
}) => {
  const toneClass =
    tone === 'success'
      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
      : tone === 'warning'
        ? 'border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
        : tone === 'danger'
          ? 'border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-950/30 text-red-900 dark:text-red-200'
          : tone === 'info'
            ? 'border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200'
            : 'border-[#DDD6C7] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100';

  return (
    <div
      className="relative inline-flex items-center max-w-full"
      onClick={(e) => e.stopPropagation()}
    >
      <select
        aria-label={ariaLabel}
        value={value}
        disabled={disabled || saving}
        onChange={(e) => void onChange(e.target.value)}
        className={`appearance-none rounded-md border pl-2 pr-6 py-1 text-[11px] font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0B1F33]/20 disabled:opacity-60 transition-colors ${toneClass}`}
      >
        {options.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            className="bg-white text-slate-900 dark:bg-[#0D1E31] dark:text-slate-100"
          >
            {opt.label}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-1.5 text-current opacity-70">
        {saving ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <ChevronDown className="w-3 h-3" />
        )}
      </span>
    </div>
  );
};
