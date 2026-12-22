export type FaqLocale = 'pt-BR' | 'es-CL' | 'en-US' | 'fr-FR' | 'it-IT';

export interface FaqToolCta {
  path: string;
  label: string;
  toolId: string;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function pickLabel(locale: FaqLocale | string, labels: Record<FaqLocale, string>): string {
  if (locale in labels) {
    return labels[locale as FaqLocale];
  }
  return labels['pt-BR'];
}

/**
 * Pairs FAQ entries with the most contextually useful interactive tool or diagnostic flow
 * so readers can act immediately on the answer.
 */
export function matchFaqToToolCta(
  pergunta: string,
  resposta: string,
  locale: FaqLocale | string = 'pt-BR',
): FaqToolCta {
  const hay = normalize(`${pergunta} ${resposta}`);

  if (/\b(antecedent\w*|policia federal|apostil\w*|traduc\w*|cnh|canje|detran|certidao|certidoes|diploma\w*|historico\w*)\b/.test(hay)) {
    return {
      toolId: 'checklist_documental',
      path: '/ferramentas?tool=checklist_documental',
      label: pickLabel(locale, {
        'pt-BR': 'Conferir documentos no Checklist',
        'es-CL': 'Revisar documentos en el Checklist',
        'en-US': 'Check required documents',
        'fr-FR': 'Vérifier les documents requis',
        'it-IT': 'Controlla i documenti richiesti',
      }),
    };
  }

  if (/\b(dependente\w*|dependiente\w*|filho\w*|hijo\w*|conjuge|conyuge|familia\w*|casamento|reunific\w*|menor\w*|guarda|idade|edad)\b/.test(hay)) {
    return {
      toolId: 'diagnostico',
      path: '/diagnostico',
      label: pickLabel(locale, {
        'pt-BR': 'Analisar perfil familiar no Diagnóstico',
        'es-CL': 'Analizar perfil familiar en el Diagnóstico',
        'en-US': 'Assess family profile',
        'fr-FR': 'Évaluer le profil familial',
        'it-IT': 'Valuta il profilo familiare',
      }),
    };
  }

  if (/\b(custo\w*|costo\w*|valor\w*|preco\w*|precio\w*|honorari\w*|taxa\w*|tasa\w*|reciprocidade|cambio|peso\w*|clp|uf|aluguel|alquiler|moradia|orcamento|presupuesto)\b/.test(hay)) {
    return {
      toolId: 'calculadora_custos',
      path: '/ferramentas?tool=calculadora_custos',
      label: pickLabel(locale, {
        'pt-BR': 'Simular custos no Calculador',
        'es-CL': 'Simular costos en la Calculadora',
        'en-US': 'Estimate costs in Calculator',
        'fr-FR': 'Estimer les coûts',
        'it-IT': 'Stima i costi',
      }),
    };
  }

  if (/\b(prazo\w*|plazo\w*|demora\w*|tempo|tiempo|meses|estampado|pdi|registro civil|rut|cedula|agendamento|cronograma)\b/.test(hay)) {
    return {
      toolId: 'timeline_mudanca',
      path: '/ferramentas?tool=timeline_mudanca',
      label: pickLabel(locale, {
        'pt-BR': 'Ver cronograma estimado',
        'es-CL': 'Ver cronograma estimado',
        'en-US': 'View estimated timeline',
        'fr-FR': 'Voir le calendrier estimé',
        'it-IT': 'Vedi la tempistica stimata',
      }),
    };
  }

  if (/\b(risco\w*|riesgo\w*|indefer\w*|negad\w*|exigenc\w*|subsan\w*|irregular\w*|multa\w*|art\.?\s*69|turista|tourist)\b/.test(hay)) {
    return {
      toolId: 'radar_risco',
      path: '/ferramentas?tool=radar_risco',
      label: pickLabel(locale, {
        'pt-BR': 'Checar riscos no Radar SERMIG',
        'es-CL': 'Revisar riesgos en el Radar SERMIG',
        'en-US': 'Run SERMIG Risk Check',
        'fr-FR': 'Vérifier les risques SERMIG',
        'it-IT': 'Verifica i rischi SERMIG',
      }),
    };
  }

  return {
    toolId: 'quiz_visto',
    path: '/ferramentas?tool=quiz_visto',
    label: pickLabel(locale, {
      'pt-BR': 'Simular rota no Quiz Gratuito',
      'es-CL': 'Simular ruta en el Quiz Gratuito',
      'en-US': 'Try the Free Visa Quiz',
      'fr-FR': 'Essayer le Quiz Visa gratuit',
      'it-IT': 'Prova il Quiz Visto gratuito',
    }),
  };
}
