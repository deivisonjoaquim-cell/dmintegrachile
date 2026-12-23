import type React from 'react';
import type {
  DisplayFontChoice,
  EmpresaConfig,
  FontChoice,
  NavLinkConfig,
  SiteLayoutConfig,
} from '../../../types/domain';

export type AdminTab =
  | 'aparencia'
  | 'cms'
  | 'videos'
  | 'bancario'
  | 'equipe'
  | 'backups'
  | 'auditoria'
  | 'regras'
  | 'testes';

export interface ThemePreset {
  id: string;
  nome: string;
  descricao: string;
  corPrimaria: string;
  corDestaque: string;
  corFundo: string;
  corSuperficie: string;
  corTexto: string;
  corRodapeBg: string;
  fonteDisplay: DisplayFontChoice;
  fontePrincipal: FontChoice;
  raioBordas: NonNullable<SiteLayoutConfig['raioBordas']>;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'dm_logo_oficial',
    nome: 'Padrão Oficial da Logo (D&M)',
    descricao: 'Marinho Andino, Dourado Estrela-Guia, Marfim & Playfair Display',
    corPrimaria: '#0B1F33',
    corDestaque: '#C8A236',
    corFundo: '#F7F5F0',
    corSuperficie: '#FFFFFF',
    corTexto: '#0B1523',
    corRodapeBg: '#081726',
    fonteDisplay: 'Playfair Display',
    fontePrincipal: 'Plus Jakarta Sans',
    raioBordas: 'editorial',
  },
  {
    id: 'andes_editorial',
    nome: 'Andes Editorial',
    descricao: 'Verde petróleo, areia quente & serifada clássica',
    corPrimaria: '#133C3B',
    corDestaque: '#C97A40',
    corFundo: '#F9F8F5',
    corSuperficie: '#FFFFFF',
    corTexto: '#142221',
    corRodapeBg: '#0C2625',
    fonteDisplay: 'Playfair Display',
    fontePrincipal: 'DM Sans',
    raioBordas: 'editorial',
  },
  {
    id: 'boutique_juridica',
    nome: 'Boutique Jurídica',
    descricao: 'Grafite solene, âmbar discreto & geometria nítida',
    corPrimaria: '#18181B',
    corDestaque: '#B45309',
    corFundo: '#F8FAFC',
    corSuperficie: '#FFFFFF',
    corTexto: '#09090B',
    corRodapeBg: '#111827',
    fonteDisplay: 'Outfit',
    fontePrincipal: 'Public Sans',
    raioBordas: 'sharp',
  },
  {
    id: 'mercosul_moderno',
    nome: 'Mercosul Contemporâneo',
    descricao: 'Azul pacífico, esmeralda & contornos suaves',
    corPrimaria: '#1E3A8A',
    corDestaque: '#10B981',
    corFundo: '#F8FAFC',
    corSuperficie: '#FFFFFF',
    corTexto: '#0F172A',
    corRodapeBg: '#0F172A',
    fonteDisplay: 'Manrope',
    fontePrincipal: 'Manrope',
    raioBordas: 'arredondado',
  },
];

export const DEFAULT_NAV_LINKS: NavLinkConfig[] = [
  { path: '/', label: 'Início', visivel: true },
  { path: '/quem-somos', label: 'Quem Somos', visivel: true },
  { path: '/parceiros', label: 'Parceiros', visivel: true },
  { path: '/diagnostico', label: 'Diagnóstico', visivel: true },
  { path: '/acompanhar', label: 'Portal do Cliente', visivel: true },
];

export function computePreviewCssVars(cfg: EmpresaConfig): React.CSSProperties {
  const fontMap: Record<string, string> = {
    'Plus Jakarta Sans': "'Plus Jakarta Sans', 'DM Sans', system-ui, sans-serif",
    'DM Sans': "'DM Sans', 'Plus Jakarta Sans', system-ui, sans-serif",
    Manrope: "'Manrope', 'Plus Jakarta Sans', system-ui, sans-serif",
    'Public Sans': "'Public Sans', 'DM Sans', system-ui, sans-serif",
    Montserrat: "'Montserrat', system-ui, sans-serif",
    Merriweather: "'Merriweather', Georgia, serif",
    Inter: "'Inter', system-ui, sans-serif",
  };
  const displayMap: Record<string, string> = {
    'Plus Jakarta Sans': "'Plus Jakarta Sans', system-ui, sans-serif",
    Outfit: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif",
    Manrope: "'Manrope', system-ui, sans-serif",
    'Playfair Display': "'Playfair Display', Georgia, serif",
    Montserrat: "'Montserrat', system-ui, sans-serif",
  };
  const raio = cfg.layoutConfig?.raioBordas || 'editorial';
  const radiusCard = raio === 'sharp' ? '0.375rem' : raio === 'arredondado' ? '1.5rem' : '1rem';
  const radiusButton = raio === 'sharp' ? '0.25rem' : raio === 'arredondado' ? '9999px' : '0.625rem';

  return {
    '--color-primary': cfg.corPrimaria || '#0F2537',
    '--color-accent': cfg.corDestaque || '#D4AF37',
    '--color-bg': cfg.corFundo || '#F8F9FA',
    '--color-surface': cfg.corSuperficie || '#FFFFFF',
    '--color-text': cfg.corTexto || '#0F172A',
    '--color-footer-bg': cfg.corRodapeBg || '#0B1B29',
    '--font-main': fontMap[cfg.fontePrincipal] || fontMap['Plus Jakarta Sans'],
    '--font-display': displayMap[cfg.fonteDisplay || cfg.fontePrincipal] || displayMap['Plus Jakarta Sans'],
    '--radius-card': radiusCard,
    '--radius-button': radiusButton,
    backgroundColor: cfg.corFundo || '#F8F9FA',
    color: cfg.corTexto || '#0F172A',
    fontFamily: fontMap[cfg.fontePrincipal] || fontMap['Plus Jakarta Sans'],
  } as React.CSSProperties;
}
