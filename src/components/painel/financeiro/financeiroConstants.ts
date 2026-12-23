import type { BudgetItem } from '../../../types/domain';
import { makeId } from '../../../services/firestoreService';

export type FinTab = 'orcamentos' | 'lancamentos' | 'documentos' | 'custos';

export const DEFAULT_BUDGET_ITEMS = (): BudgetItem[] => [
  {
    id: makeId('bi'),
    descricao: 'Etapa 1 — Análise Técnica e Estruturação Documental',
    etapaVinculada: 'Etapa 1–3',
    valorHonorarios: 1800,
    taxasEstimadasTerceiros: 350,
    moeda: 'BRL',
    statusEtapa: 'Concluída/Faturável',
  },
  {
    id: makeId('bi'),
    descricao: 'Etapa 2 — Conferência Final, Protocolo SERMIG e Acompanhamento',
    etapaVinculada: 'Etapa 4–9',
    valorHonorarios: 1800,
    taxasEstimadasTerceiros: 450,
    moeda: 'BRL',
    statusEtapa: 'Aguardando',
  },
];
