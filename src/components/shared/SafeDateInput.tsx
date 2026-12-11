import React from 'react';
import { normalizeDateInputValue } from '../../utils/dateUtils';

export interface SafeDateInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  value?: string | null;
  onChange: (nextIsoDate: string) => void;
}

/**
 * Wrapper seguro para `<input type="date">` em modais e gavetas laterais:
 * - Normaliza valores legados (`DD/MM/YYYY` ou timestamps ISO) para `YYYY-MM-DD`, evitando campos em branco;
 * - Impede que `Escape` ou cliques no seletor de calendário nativo fechem a gaveta/modal pai.
 */
export const SafeDateInput: React.FC<SafeDateInputProps> = ({
  value,
  onChange,
  onKeyDown,
  onMouseDown,
  onClick,
  min = '1900-01-01',
  max = '2100-12-31',
  className = '',
  ...rest
}) => {
  const normalized = normalizeDateInputValue(value);

  return (
    <input
      {...rest}
      type="date"
      min={min}
      max={max}
      value={normalized}
      onChange={(e) => onChange(e.target.value)}
      onMouseDown={(e) => {
        e.stopPropagation();
        onMouseDown?.(e);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          e.currentTarget.blur();
        }
        onKeyDown?.(e);
      }}
      className={className}
    />
  );
};
