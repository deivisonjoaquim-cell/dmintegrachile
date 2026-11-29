import React from 'react';
import { ParceirosPage } from './ParceirosPage';

interface SejaParceiroPageProps {
  onNavigate: (path: string) => void;
}

/**
 * Compatibility route wrapper for `/seja-parceiro`, opening ParceirosPage directly on
 * the 'Formulário de Candidatura' tab.
 */
export const SejaParceiroPage: React.FC<SejaParceiroPageProps> = ({ onNavigate }) => {
  return <ParceirosPage onNavigate={onNavigate} defaultMainTab="candidatura" />;
};
