import type { ExplainerVideoEpisode } from './explainerVideos';
import type { SiteLocale } from './i18n';

export interface ScriptChapter {
  id: string;
  index: number;
  label: string;
  heading: string;
  body: string;
}

export interface LocalizedScriptPreviewData {
  titulo: string;
  subtitulo: string;
  resumo: string;
  transcricao: string;
  pontosChave: string[];
  referenciaLegal: string;
  ctaTexto: string;
  speakerRole: string;
}

const EN_EPISODE_SUMMARIES: Record<string, LocalizedScriptPreviewData> = {
  'ep-01-vistos-comuns': {
    titulo: 'Main visas for Brazilians in Chile: Mercosur, Student, and Remote Work',
    subtitulo: 'Understand in seconds which immigration route fits your plan to live and work legally in Chile.',
    resumo:
      'The Mercosur Residency Agreement is the most flexible entry route for Brazilian citizens to live and work in Chile without a prior job offer, alongside Student and Remote Work / Digital Nomad pathways.',
    transcricao:
      'For Chile, there are a few very common visa routes. The main one for Brazilians is the Mercosur Agreement, which allows living and working with greater flexibility, alongside Student visas and options aimed at Remote Work / Digital Nomads.',
    pontosChave: [
      'Mercosur Agreement: live and work in Chile without needing a prior local employment contract.',
      'Student Visa: requires an institutional acceptance letter and documented proof of income.',
      'Remote Work / Digital Nomad: aligning immigration and tax framing before filing prevents delays.',
      'Choosing the right subcategory from day one avoids extra observations from SERMIG.',
    ],
    referenciaLegal: 'Law 21.325 · Mercosur Residency Agreement (Decree 177/2022)',
    ctaTexto: 'Find my ideal visa',
    speakerRole: 'Brazil–Chile Immigration Specialist · D&M Integra Chile',
  },
  'ep-02-regra-60-dias': {
    titulo: 'The 60-day rule: Federal Police background checks and Hague Apostille',
    subtitulo: 'The most common documentary mistake that triggers SERMIG rejection and how to time your filings.',
    resumo:
      'In Chilean immigration filings, expired certificates stall or block approval. Criminal background issuance and notary apostille steps must match your exact filing window.',
    transcricao:
      'One detail that causes many Chile applications to fail is document validity. Federal Police criminal background certificates must stay within the 60-day window and carry a Hague Apostille before submission to SERMIG. Timing this sequence saves time and money.',
    pontosChave: [
      'Federal Police criminal background certificates have a strict 60-day validity window for SERMIG.',
      'Issue time-sensitive certificates only when the rest of your dossier is ready to file.',
      'A Hague Apostille validates the Brazilian signature for official use in Chile.',
      'A legible, undamaged passport or recent ID prevents avoidable processing delays.',
    ],
    referenciaLegal: 'Decree 177/2022 · Hague Apostille Convention (CNJ Brazil)',
    ctaTexto: 'Validate my document checklist',
    speakerRole: 'Brazil–Chile Immigration Specialist · D&M Integra Chile',
  },
  'ep-03-protocolo-sermig': {
    titulo: 'SERMIG filing before travel and the Electronic Stamp (Estampado Electrónico)',
    subtitulo: 'Why current law requires applying from abroad and how digital approval works.',
    resumo:
      'Under Law 21.325, Temporary Residency must generally be requested outside Chile before boarding. Follow each digital portal milestone through issuance of your Electronic Stamp.',
    transcricao:
      'Under Chile’s current immigration law, the general rule is to file Temporary Residency while still in Brazil via the SERMIG portal. After review and official fee payment, you receive the Estampado Electrónico, which supports regular entry as a resident.',
    pontosChave: [
      'General rule under Law 21.325: apply for Temporary Residency from outside Chile.',
      'Active portal monitoring prevents missed deadlines on clarification notices (subsanaciones).',
      'After approval and fee payment, the Estampado Electrónico is issued digitally with a QR code.',
      'Book flights respecting the legal entry window shown on your Electronic Stamp.',
    ],
    referenciaLegal: 'Law 21.325 (Art. 69) · SERMIG Digital Procedures Portal',
    ctaTexto: 'Simulate my SERMIG timeline',
    speakerRole: 'Brazil–Chile Immigration Specialist · D&M Integra Chile',
  },
  'ep-04-chegada-rut-parceiros': {
    titulo: 'Arrival in Chile, Foreigner ID (RUT), and independent partner network',
    subtitulo: 'Your first legal steps on Chilean soil to unlock banking, housing, and healthcare.',
    resumo:
      'Once you enter Chile with your Electronic Stamp, the decisive next milestone is applying for your Foreigner ID card (RUT) at the Registro Civil and connecting with vetted local partners.',
    transcricao:
      'As soon as you land in Chile with your Estampado Electrónico, the next step is requesting your ID card with a permanent RUT at the Registro Civil. D&M leads your immigration filing and connects you with independent partners for housing, accounting, and relocation.',
    pontosChave: [
      'A permanent RUT is essential for full bank accounts, formal leases, and health coverage.',
      'Prepared appointments at Registro Civil accelerate physical ID card issuance.',
      'D&M focuses strictly on immigration advisory (SERMIG visa and RUT) with full transparency.',
      'For complementary needs, we refer vetted independent professionals from our partner network.',
    ],
    referenciaLegal: 'Civil Registry of Chile · Law 21.325',
    ctaTexto: 'Explore vetted partners',
    speakerRole: 'Brazil–Chile Immigration Specialist · D&M Integra Chile',
  },
  'ep-05-residencia-definitiva': {
    titulo: 'Permanent Residency in Chile: deadlines, filing window, and preparation',
    subtitulo: 'How to transition from Temporary to Permanent Residency without gaps or fines.',
    resumo:
      'Permanent Residency secures indefinite stay in Chile. Organizing income proofs, stay history, and filing inside the legal window avoids administrative penalties or interruptions.',
    transcricao:
      'Anyone already living in Chile with Temporary Residency needs to watch the Permanent Residency window. Before your current permit expires, we organize income records, ties, and stay history so you can apply through SERMIG smoothly and predictably.',
    pontosChave: [
      'Submit your application within the legal window prior to Temporary Residency expiration.',
      'Minimum stay duration depends on your subcategory and time spent outside Chile.',
      'Proof of lawful income and tax compliance strengthens SERMIG evaluation.',
      'Keeping documents organized from year one simplifies the permanent filing.',
    ],
    referenciaLegal: 'Law 21.325 (Arts. 78–83) · Decree 177/2022',
    ctaTexto: 'Assess my Permanent Residency',
    speakerRole: 'Brazil–Chile Immigration Specialist · D&M Integra Chile',
  },
};

export function getLocalizedScriptPreviewData(
  episode: ExplainerVideoEpisode,
  locale: SiteLocale,
): LocalizedScriptPreviewData {
  if (locale === 'es-CL') {
    return {
      ...episode.es,
      speakerRole: episode.speakerRoleEs,
    };
  }
  if (locale === 'en-US') {
    const en = EN_EPISODE_SUMMARIES[episode.id];
    if (en) return en;
  }
  return {
    ...episode.pt,
    speakerRole: episode.speakerRolePt,
  };
}

/**
 * Estimates calm reading time in minutes (minimum 1 min) from text parts.
 */
export function estimateScriptReadingMinutes(text: string): number {
  const words = (text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (words === 0) return 1;
  return Math.max(1, Math.ceil(words / 180));
}

/**
 * Builds structured, navigable chapters for an episode script preview modal.
 */
export function buildEpisodeScriptChapters(
  data: LocalizedScriptPreviewData,
  locale: SiteLocale,
): ScriptChapter[] {
  const isEs = locale === 'es-CL';
  const isEn = locale === 'en-US';

  const chapters: ScriptChapter[] = [
    {
      id: 'overview',
      index: 1,
      label: isEs ? 'Resumen' : isEn ? 'Overview' : 'Resumo',
      heading: isEs
        ? 'Contexto y objetivo del episodio'
        : isEn
          ? 'Context & episode goal'
          : 'Contexto e objetivo do episódio',
      body: data.resumo,
    },
    {
      id: 'script',
      index: 2,
      label: isEs ? 'Guión' : isEn ? 'Script' : 'Roteiro',
      heading: isEs
        ? 'Explicación completa del especialista'
        : isEn
          ? 'Full specialist walkthrough'
          : 'Fala completa do especialista',
      body: data.transcricao,
    },
  ];

  data.pontosChave.forEach((point, i) => {
    chapters.push({
      id: `point-${i + 1}`,
      index: chapters.length + 1,
      label: isEs ? `Punto ${i + 1}` : isEn ? `Point ${i + 1}` : `Ponto ${i + 1}`,
      heading: isEs
        ? `Punto clave ${i + 1} de ${data.pontosChave.length}`
        : isEn
          ? `Key point ${i + 1} of ${data.pontosChave.length}`
          : `Ponto-chave ${i + 1} de ${data.pontosChave.length}`,
      body: point,
    });
  });

  return chapters;
}
