import type { SiteContent } from '../types/domain';
import type { SiteLocale } from './i18n';

export type ExplainerVideoCategory = 'vistos' | 'documentacao' | 'sermig_rut' | 'vida_chile';
export type ExplainerVideoStatus = 'publicado' | 'roteiro_pronto' | 'rascunho';

export interface ExplainerVideoLocalizedCopy {
  titulo: string;
  subtitulo: string;
  resumo: string;
  transcricao: string;
  pontosChave: string[];
  referenciaLegal: string;
  ctaTexto: string;
}

export interface ExplainerVideoEpisode {
  id: string;
  slug: string;
  ordem: number;
  categoria: ExplainerVideoCategory;
  status: ExplainerVideoStatus;
  duracaoSegundos: number;
  videoUrl: string;
  posterUrl: string;
  destaqueHome?: boolean;
  ctaDestino: string;
  speakerName: string;
  speakerRolePt: string;
  speakerRoleEs: string;
  pt: ExplainerVideoLocalizedCopy;
  es: ExplainerVideoLocalizedCopy;
  updatedAt?: string;
}

export const EXPLAINER_VIDEOS_SITE_CONTENT_ID = 'sec_videos_explicativos';
export const MASTER_REFERENCE_VIDEO_URL = '/assets/aistudio/gemini_generated_video_4d7f79a9_de794672.mp4';
export const MASTER_REFERENCE_POSTER_URL = '/assets/aistudio/guia-vistos-chile-poster.jpg';

export const EXPLAINER_CATEGORY_META: Record<
  ExplainerVideoCategory,
  { pt: string; es: string; en: string; fr: string; it: string; descriptionPt: string; descriptionEs: string }
> = {
  vistos: {
    pt: 'Vistos & Rotas',
    es: 'Visas y Rutas',
    en: 'Visas & Routes',
    fr: 'Visas & Parcours',
    it: 'Visti e Percorsi',
    descriptionPt: 'Enquadramento legal entre Mercosul, Estudante, Trabalho e Nômade Digital.',
    descriptionEs: 'Encuadre legal entre Mercosur, Estudiante, Trabajo y Nómada Digital.',
  },
  documentacao: {
    pt: 'Documentação',
    es: 'Documentación',
    en: 'Documentation',
    fr: 'Documentation',
    it: 'Documentazione',
    descriptionPt: 'Prazo de 60 dias, Antecedentes PF, Apostila de Haia e traduções.',
    descriptionEs: 'Plazo de 60 días, Antecedentes PF, Apostilla de La Haya y traducciones.',
  },
  sermig_rut: {
    pt: 'SERMIG & RUT',
    es: 'SERMIG y RUT',
    en: 'SERMIG & RUT',
    fr: 'SERMIG & RUT',
    it: 'SERMIG e RUT',
    descriptionPt: 'Protocolo antes de viajar, Estampado Electrónico e Cédula chilena.',
    descriptionEs: 'Solicitud antes de viajar, Estampado Electrónico y Cédula chilena.',
  },
  vida_chile: {
    pt: 'Vida no Chile',
    es: 'Vida en Chile',
    en: 'Life in Chile',
    fr: 'Vie au Chili',
    it: 'Vita in Cile',
    descriptionPt: 'Chegada estruturada, Residência Definitiva e rede de parceiros.',
    descriptionEs: 'Llegada estructurada, Residencia Definitiva y red de aliados.',
  },
};

export function getLocalizedExplainerCategoryLabel(
  category: ExplainerVideoCategory,
  locale: SiteLocale,
): string {
  const meta = EXPLAINER_CATEGORY_META[category];
  if (locale === 'es-CL') return meta.es;
  if (locale === 'en-US') return meta.en;
  if (locale === 'fr-FR') return meta.fr;
  if (locale === 'it-IT') return meta.it;
  return meta.pt;
}

export const DEFAULT_EXPLAINER_VIDEOS: ExplainerVideoEpisode[] = [
  {
    id: 'ep-01-vistos-comuns',
    slug: 'principais-vistos-brasileiros-chile',
    ordem: 1,
    categoria: 'vistos',
    status: 'publicado',
    duracaoSegundos: 10,
    videoUrl: MASTER_REFERENCE_VIDEO_URL,
    posterUrl: MASTER_REFERENCE_POSTER_URL,
    destaqueHome: true,
    ctaDestino: '/diagnostico',
    speakerName: 'Deivison Joaquim',
    speakerRolePt: 'Especialista em Imigração Brasil–Chile · D&M Integra Chile',
    speakerRoleEs: 'Especialista en Inmigración Brasil–Chile · D&M Integra Chile',
    pt: {
      titulo: 'Principais vistos para brasileiros no Chile: Mercosul, Estudante e Trabalho Remoto / Nômade Digital',
      subtitulo: 'Entenda em segundos qual rota migratória faz mais sentido para morar e trabalhar legalmente no Chile.',
      resumo:
        'O Acordo de Residência Mercosul é a porta de entrada mais direta e flexível para cidadãos brasileiros viverem e trabalharem no Chile sem oferta prévia de emprego — em contraste com o Visto de Estudante e as rotas específicas de Trabalho Remoto / Nômade Digital.',
      transcricao:
        'Para o Chile existem alguns vistos bem comuns. O principal para brasileiros é o Acordo Mercosul, que permite morar e trabalhar com mais flexibilidade, além do visto de Estudante e das opções voltadas a Trabalho Remoto / Nômade Digital.',
      pontosChave: [
        'Acordo Mercosul: permite morar e trabalhar no Chile sem depender de contrato prévio de empresa chilena.',
        'Visto de Estudante: exige carta de aceitação de instituição reconhecida e comprovação de sustento financeiro.',
        'Trabalho Remoto / Nômade Digital: para brasileiros, o Acordo Mercosul costuma ser mais flexível, exigindo apenas alinhamento migratório e fiscal antes de protocolar no SERMIG.',
        'A escolha correta da subcategoria desde o início evita exigências extras e meses de atraso na aprovação.',
      ],
      referenciaLegal: 'Lei Nº 21.325 · Acordo de Residência Mercosul (Decreto Nº 177/2022)',
      ctaTexto: 'Descobrir meu visto ideal',
    },
    es: {
      titulo: 'Principales visas para brasileños en Chile: Mercosur, Estudiante y Nómada Digital',
      subtitulo: 'Comprende en segundos qué ruta migratoria se ajusta mejor a tu plan de vida y trabajo en Chile.',
      resumo:
        'El Acuerdo de Residencia Mercosur es la vía más ágil para ciudadanos brasileños que desean vivir y trabajar en Chile sin oferta laboral previa, junto a las rutas de Estudiante y trabajo remoto.',
      transcricao:
        'Para Chile existen algunas visas muy comunes. La principal para brasileños es el Acuerdo Mercosur, que permite vivir y trabajar con facilidad, además de las visas de estudiante y nómada digital.',
      pontosChave: [
        'El Acuerdo Mercosur permite residir y trabajar en Chile sin depender de un contrato previo local.',
        'La visa de Estudiante requiere carta de aceptación institucional y sustento económico acreditado.',
        'Quienes trabajan en remoto deben alinear encuadre migratorio y tributario antes de postular.',
        'Elegir la subcategoría correcta desde el inicio evita observaciones y retrasos ante el SERMIG.',
      ],
      referenciaLegal: 'Ley Nº 21.325 · Acuerdo de Residencia Mercosur (Decreto Nº 177/2022)',
      ctaTexto: 'Descubrir mi visa ideal',
    },
  },
  {
    id: 'ep-02-regra-60-dias',
    slug: 'regra-60-dias-documentos-apostila',
    ordem: 2,
    categoria: 'documentacao',
    status: 'roteiro_pronto',
    duracaoSegundos: 25,
    videoUrl: '',
    posterUrl: MASTER_REFERENCE_POSTER_URL,
    destaqueHome: false,
    ctaDestino: '/diagnostico',
    speakerName: 'Deivison Joaquim',
    speakerRolePt: 'Especialista em Imigração Brasil–Chile · D&M Integra Chile',
    speakerRoleEs: 'Especialista en Inmigración Brasil–Chile · D&M Integra Chile',
    pt: {
      titulo: 'A regra dos 60 dias: Antecedentes da Polícia Federal e Apostila de Haia',
      subtitulo: 'O erro documental que mais gera rejeição no SERMIG e como montar seu dossiê na sequência exata.',
      resumo:
        'No protocolo migratório chileno, certidões vencidas travam ou indeferem o pedido. A emissão dos antecedentes criminais e o apostilamento em cartório precisam obedecer ao cronograma exato de envio.',
      transcricao:
        'Um detalhe que reprova muitos pedidos para o Chile é o prazo dos documentos. A certidão de antecedentes da Polícia Federal precisa estar dentro da janela de 60 dias e devidamente apostilada na Convenção de Haia antes do envio ao SERMIG. Organizar essa ordem economiza tempo e dinheiro.',
      pontosChave: [
        'Certidão de Antecedentes Criminais da Polícia Federal tem validade estrita de 60 dias para o SERMIG.',
        'Emita certidões somente quando o restante do dossiê estiver pronto para protocolo imediato.',
        'A Apostila de Haia em cartório brasileiro valida a assinatura do documento para uso oficial no Chile.',
        'Passaporte ou RG recente deve estar íntegro, legível e com validade confortável durante todo o trâmite.',
      ],
      referenciaLegal: 'Decreto Nº 177/2022 · Convenção da Apostila de Haia (CNJ Brasil)',
      ctaTexto: 'Validar meu checklist documental',
    },
    es: {
      titulo: 'La regla de los 60 días: Antecedentes PF y Apostilla de La Haya',
      subtitulo: 'El error documental que más rechazos provoca en el SERMIG y cómo preparar tu dossier en orden.',
      resumo:
        'En el trámite chileno, los certificados vencidos detienen o rechazan la solicitud. La emisión de antecedentes penales y su apostilla deben sincronizarse exactamente con la fecha de ingreso.',
      transcricao:
        'Un detalle que rechaza muchas solicitudes para Chile es la vigencia documental. El certificado de antecedentes de la Policía Federal debe estar dentro de la ventana de 60 días y debidamente apostillado bajo el Convenio de La Haya antes del envío al SERMIG. Ordenar esta secuencia ahorra tiempo y dinero.',
      pontosChave: [
        'El certificado de antecedentes penales tiene una vigencia estricta de 60 días para el SERMIG.',
        'Emite certificados solo cuando todo el dossier esté listo para su ingreso inmediato.',
        'La Apostilla de La Haya valida la autenticidad del documento brasileño para uso oficial en Chile.',
        'Pasaporte o documento de identidad vigente, legible y sin deterioros evita observaciones.',
      ],
      referenciaLegal: 'Decreto Nº 177/2022 · Convenio de la Apostilla de La Haya',
      ctaTexto: 'Validar mi checklist documental',
    },
  },
  {
    id: 'ep-03-protocolo-sermig',
    slug: 'protocolo-sermig-antes-de-viajar-estampado',
    ordem: 3,
    categoria: 'sermig_rut',
    status: 'roteiro_pronto',
    duracaoSegundos: 25,
    videoUrl: '',
    posterUrl: MASTER_REFERENCE_POSTER_URL,
    destaqueHome: false,
    ctaDestino: '/diagnostico',
    speakerName: 'Deivison Joaquim',
    speakerRolePt: 'Especialista em Imigração Brasil–Chile · D&M Integra Chile',
    speakerRoleEs: 'Especialista en Inmigración Brasil–Chile · D&M Integra Chile',
    pt: {
      titulo: 'Protocolo no SERMIG antes de viajar e Estampado Electrónico',
      subtitulo: 'Por que a nova lei exige iniciar o pedido ainda no Brasil e como funciona a aprovação digital.',
      resumo:
        'Com a Lei Nº 21.325, a regra geral determina que a Residência Temporária seja solicitada do exterior antes do embarque. Entenda as fases do portal digital até a emissão do Estampado Electrónico.',
      transcricao:
        'Pela lei migratória atual do Chile, a regra geral é protocolar a Residência Temporária ainda do Brasil, pelo portal do SERMIG. Depois da análise e do pagamento da taxa oficial, você recebe o Estampado Electrónico, que é o documento que garante sua entrada regular já como residente.',
      pontosChave: [
        'Regra geral da Lei Nº 21.325: o pedido de Residência Temporária deve ser feito fora do Chile.',
        'Acompanhamento ativo no portal evita perda de prazo em eventuais notificações de subsanación.',
        'Após a aprovação e taxa oficial, o Estampado Electrónico é baixado digitalmente com código QR.',
        'O Estampado possui prazo legal para ingresso em território chileno — planeje a passagem após a aprovação.',
      ],
      referenciaLegal: 'Lei Nº 21.325 (Art. 69) · Portal de Trámites Digitales SERMIG',
      ctaTexto: 'Simular meu prazo no SERMIG',
    },
    es: {
      titulo: 'Solicitud en el SERMIG antes de viajar y Estampado Electrónico',
      subtitulo: 'Por qué la normativa vigente exige iniciar el trámite desde el exterior y cómo funciona la aprobación digital.',
      resumo:
        'Bajo la Ley Nº 21.325, la regla general exige solicitar la Residencia Temporal desde el exterior antes de viajar. Conoce cada fase digital hasta descargar tu Estampado Electrónico.',
      transcricao:
        'Según la ley migratoria vigente en Chile, la regla general es solicitar la Residencia Temporal aún desde Brasil mediante el portal del SERMIG. Tras la evaluación y el pago oficial, descargas el Estampado Electrónico, que respalda tu ingreso regular como residente.',
      pontosChave: [
        'Regla general de la Ley Nº 21.325: la Residencia Temporal se solicita desde fuera de Chile.',
        'El monitoreo continuo evita vencer plazos ante eventuales notificaciones de subsanación.',
        'Tras la aprobación y el pago de derechos, el Estampado Electrónico se emite en formato digital.',
        'Respeta el plazo legal de ingreso a Chile indicado en tu Estampado antes de emitir pasajes.',
      ],
      referenciaLegal: 'Ley Nº 21.325 (Art. 69) · Portal de Trámites Digitales SERMIG',
      ctaTexto: 'Simular mi plazo en SERMIG',
    },
  },
  {
    id: 'ep-04-chegada-rut-parceiros',
    slug: 'chegada-chile-emissao-rut-parceiros',
    ordem: 4,
    categoria: 'sermig_rut',
    status: 'roteiro_pronto',
    duracaoSegundos: 25,
    videoUrl: '',
    posterUrl: MASTER_REFERENCE_POSTER_URL,
    destaqueHome: false,
    ctaDestino: '/parceiros',
    speakerName: 'Deivison Joaquim',
    speakerRolePt: 'Especialista em Imigração Brasil–Chile · D&M Integra Chile',
    speakerRoleEs: 'Especialista en Inmigración Brasil–Chile · D&M Integra Chile',
    pt: {
      titulo: 'Chegada ao Chile, emissão da Cédula (RUT) e rede de parceiros',
      subtitulo: 'Os primeiros passos legais em solo chileno para ativar sua vida financeira e residencial.',
      resumo:
        'Com o Estampado Electrónico em mãos e a entrada registrada, começa a etapa decisiva da Cédula de Identidade para Estrangeiros (RUT) no Registro Civil, além da conexão com especialistas independentes.',
      transcricao:
        'Assim que você desembarca no Chile com o Estampado Electrónico, o passo seguinte é solicitar sua Cédula de Identidade com o RUT definitivo no Registro Civil. A D&M cuida de toda essa assessoria migratória e ainda conecta você a parceiros indicados para moradia, contabilidade e rotina no país.',
      pontosChave: [
        'O RUT definitivo é indispensável para conta bancária completa, contrato de aluguel formal e saúde.',
        'Agendamento e documentação correta no Registro Civil aceleram a emissão física da Cédula.',
        'A D&M atua exclusivamente na assessoria migratória (Visto SERMIG e RUT) com total transparência.',
        'Para demandas complementares, indicamos parceiros independentes avaliados em nossa rede credenciada.',
      ],
      referenciaLegal: 'Registro Civil e Identificación de Chile · Lei Nº 21.325',
      ctaTexto: 'Conhecer parceiros credenciados',
    },
    es: {
      titulo: 'Llegada a Chile, emisión de la Cédula (RUT) y red de aliados',
      subtitulo: 'Los primeros pasos legales en territorio chileno para activar tu vida financiera y residencial.',
      resumo:
        'Con tu Estampado Electrónico y el ingreso registrado, comienza la etapa clave de la Cédula de Identidad para Extranjeros (RUT) en el Registro Civil, junto con la conexión hacia aliados independientes.',
      transcricao:
        'Al aterrizar en Chile con tu Estampado Electrónico, el siguiente paso es tramitar tu Cédula de Identidad con RUT definitivo en el Registro Civil. En D&M lideramos toda tu asesoría migratoria y te conectamos con aliados independientes de confianza para vivienda, contabilidad e instalación.',
      pontosChave: [
        'El RUT definitivo es esencial para cuenta bancaria plena, arriendo formal y previsión de salud.',
        'Llevar la documentación ordenada al Registro Civil agiliza la entrega de tu Cédula física.',
        'D&M actúa exclusivamente en asesoría migratoria (Visa SERMIG y RUT) con transparencia total.',
        'Para servicios complementarios, conectamos a nuestros clientes con aliados independientes validados.',
      ],
      referenciaLegal: 'Registro Civil e Identificación de Chile · Ley Nº 21.325',
      ctaTexto: 'Conocer aliados acreditados',
    },
  },
  {
    id: 'ep-05-residencia-definitiva',
    slug: 'residencia-definitiva-chile-quando-solicitar',
    ordem: 5,
    categoria: 'vida_chile',
    status: 'roteiro_pronto',
    duracaoSegundos: 25,
    videoUrl: '',
    posterUrl: MASTER_REFERENCE_POSTER_URL,
    destaqueHome: false,
    ctaDestino: '/diagnostico',
    speakerName: 'Deivison Joaquim',
    speakerRolePt: 'Especialista em Imigração Brasil–Chile · D&M Integra Chile',
    speakerRoleEs: 'Especialista en Inmigración Brasil–Chile · D&M Integra Chile',
    pt: {
      titulo: 'Residência Definitiva no Chile: prazos, janela de pedido e preparação',
      subtitulo: 'Como transitar da Residência Temporária para a Definitiva sem perder prazos nem histórico.',
      resumo:
        'A Residência Definitiva consolida sua permanência indefinida no Chile. Planejar comprovantes de atividade, permanência no país e a janela legal de postulação evita multas ou lacunas migratórias.',
      transcricao:
        'Quem já vive no Chile com Residência Temporária precisa ficar atento à janela da Residência Definitiva. Antes do vencimento da sua residência atual, organizamos comprovantes de renda, vínculos e histórico de permanência para protocolar no SERMIG com tranquilidade e previsibilidade.',
      pontosChave: [
        'A solicitação deve ser enviada dentro da janela legal antes do vencimento da Residência Temporária.',
        'O tempo mínimo varia conforme a subcategoria (ex.: Acordo Mercosul possui regra própria de prazo).',
        'Comprovação de meios lícitos de sustento e regularidade fiscal fortalece a análise do SERMIG.',
        'Manter o histórico documental organizado desde o primeiro ano simplifica todo o protocolo.',
      ],
      referenciaLegal: 'Lei Nº 21.325 (Arts. 78–83) · Decreto Nº 177/2022',
      ctaTexto: 'Avaliar minha Residência Definitiva',
    },
    es: {
      titulo: 'Residencia Definitiva en Chile: plazos, ventana de solicitud y preparación',
      subtitulo: 'Cómo pasar de Residencia Temporal a Definitiva sin perder plazos ni continuidad migratoria.',
      resumo:
        'La Residencia Definitiva consolida tu permanencia indefinida en Chile. Preparar sustentos, historial de estadía y respetar la ventana legal de postulación evita multas y retrasos.',
      transcricao:
        'Quienes ya viven en Chile con Residencia Temporal deben vigilar la ventana de Residencia Definitiva. Antes del vencimiento actual, ordenamos tus sustentos económicos, vínculos e historial de estadía para postular ante el SERMIG con total tranquilidad.',
      pontosChave: [
        'La postulación debe ingresarse dentro de la ventana legal previa al vencimiento de tu residencia.',
        'El tiempo mínimo de estadía depende de tu subcategoría migratoria y ausencias del país.',
        'Acreditar medios lícitos de sustento y orden tributario fortalece la evaluación del SERMIG.',
        'Llevar un dossier ordenado desde el primer año simplifica el trámite definitivo.',
      ],
      referenciaLegal: 'Ley Nº 21.325 (Arts. 78–83) · Decreto Nº 177/2022',
      ctaTexto: 'Evaluar mi Residencia Definitiva',
    },
  },
];

const VALID_CATEGORIES = new Set<ExplainerVideoCategory>([
  'vistos',
  'documentacao',
  'sermig_rut',
  'vida_chile',
]);

const VALID_STATUSES = new Set<ExplainerVideoStatus>([
  'publicado',
  'roteiro_pronto',
  'rascunho',
]);

/**
 * Validates that a video or poster URL uses a safe relative asset/upload path or HTTPS URL.
 */
export function isSafeExplainerMediaUrl(rawUrl: string | undefined | null): boolean {
  const value = (rawUrl || '').trim();
  if (!value) return false;
  if (value.startsWith('/assets/') || value.startsWith('/uploads/')) {
    return !value.includes('..') && !value.includes('\\');
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeExplainerSlug(raw: string): string {
  const normalized = (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return normalized || `guia-${Date.now()}`;
}

/**
 * Estimates natural Brazilian Portuguese speaking duration (~2.3 words/sec) for teleprompter scripts.
 */
export function estimateTeleprompterSeconds(script: string): number {
  const words = (script || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (words === 0) return 0;
  return Math.max(5, Math.round(words / 2.3));
}

export function formatDurationLabel(seconds: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function hasPlayableVideo(episode: ExplainerVideoEpisode): boolean {
  return episode.status === 'publicado' && isSafeExplainerMediaUrl(episode.videoUrl);
}

export function getLocalizedEpisodeCopy(
  episode: ExplainerVideoEpisode,
  locale: SiteLocale,
): ExplainerVideoLocalizedCopy {
  return locale === 'es-CL' ? episode.es : episode.pt;
}

function normalizeLocalizedCopy(
  raw: unknown,
  fallback: ExplainerVideoLocalizedCopy,
): ExplainerVideoLocalizedCopy {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const pontosChave = Array.isArray(obj.pontosChave)
    ? obj.pontosChave
        .map((p) => (typeof p === 'string' ? p.trim() : ''))
        .filter(Boolean)
        .slice(0, 6)
    : fallback.pontosChave;
  return {
    titulo: typeof obj.titulo === 'string' && obj.titulo.trim() ? obj.titulo.trim().slice(0, 180) : fallback.titulo,
    subtitulo:
      typeof obj.subtitulo === 'string' && obj.subtitulo.trim()
        ? obj.subtitulo.trim().slice(0, 260)
        : fallback.subtitulo,
    resumo: typeof obj.resumo === 'string' && obj.resumo.trim() ? obj.resumo.trim().slice(0, 800) : fallback.resumo,
    transcricao:
      typeof obj.transcricao === 'string' && obj.transcricao.trim()
        ? obj.transcricao.trim().slice(0, 2000)
        : fallback.transcricao,
    pontosChave: pontosChave.length > 0 ? pontosChave : fallback.pontosChave,
    referenciaLegal:
      typeof obj.referenciaLegal === 'string' && obj.referenciaLegal.trim()
        ? obj.referenciaLegal.trim().slice(0, 180)
        : fallback.referenciaLegal,
    ctaTexto:
      typeof obj.ctaTexto === 'string' && obj.ctaTexto.trim()
        ? obj.ctaTexto.trim().slice(0, 80)
        : fallback.ctaTexto,
  };
}

function sanitizeStoredEpisode(raw: unknown, index: number): ExplainerVideoEpisode | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 80) : `ep-custom-${index + 1}`;
  const defaultMatch = DEFAULT_EXPLAINER_VIDEOS.find((d) => d.id === id) || DEFAULT_EXPLAINER_VIDEOS[0];

  const categoria: ExplainerVideoCategory =
    typeof obj.categoria === 'string' && VALID_CATEGORIES.has(obj.categoria as ExplainerVideoCategory)
      ? (obj.categoria as ExplainerVideoCategory)
      : defaultMatch.categoria;

  const rawVideoUrl = typeof obj.videoUrl === 'string' ? obj.videoUrl.trim() : '';
  const safeVideoUrl = isSafeExplainerMediaUrl(rawVideoUrl) ? rawVideoUrl : '';

  const rawPosterUrl = typeof obj.posterUrl === 'string' ? obj.posterUrl.trim() : '';
  const safePosterUrl = isSafeExplainerMediaUrl(rawPosterUrl) ? rawPosterUrl : MASTER_REFERENCE_POSTER_URL;

  let status: ExplainerVideoStatus =
    typeof obj.status === 'string' && VALID_STATUSES.has(obj.status as ExplainerVideoStatus)
      ? (obj.status as ExplainerVideoStatus)
      : safeVideoUrl
        ? 'publicado'
        : 'roteiro_pronto';

  // Never mark an episode as published video if it has no valid playable video URL
  if (status === 'publicado' && !safeVideoUrl) {
    status = 'roteiro_pronto';
  }

  const pt = normalizeLocalizedCopy(obj.pt, defaultMatch.pt);
  const es = normalizeLocalizedCopy(obj.es, {
    ...pt,
    ...(defaultMatch.id === id ? defaultMatch.es : {}),
  });

  const slug =
    typeof obj.slug === 'string' && obj.slug.trim()
      ? sanitizeExplainerSlug(obj.slug)
      : sanitizeExplainerSlug(pt.titulo);

  const ctaDestino =
    typeof obj.ctaDestino === 'string' && obj.ctaDestino.startsWith('/')
      ? obj.ctaDestino.slice(0, 80)
      : '/diagnostico';

  const duracaoRaw = Number(obj.duracaoSegundos);
  const duracaoSegundos =
    Number.isFinite(duracaoRaw) && duracaoRaw > 0
      ? Math.min(900, Math.round(duracaoRaw))
      : estimateTeleprompterSeconds(pt.transcricao) || 15;

  return {
    id,
    slug,
    ordem: Number.isFinite(Number(obj.ordem)) ? Number(obj.ordem) : index + 1,
    categoria,
    status,
    duracaoSegundos,
    videoUrl: safeVideoUrl,
    posterUrl: safePosterUrl,
    destaqueHome: Boolean(obj.destaqueHome),
    ctaDestino,
    speakerName:
      typeof obj.speakerName === 'string' && obj.speakerName.trim()
        ? obj.speakerName.trim().slice(0, 100)
        : defaultMatch.speakerName,
    speakerRolePt:
      typeof obj.speakerRolePt === 'string' && obj.speakerRolePt.trim()
        ? obj.speakerRolePt.trim().slice(0, 140)
        : defaultMatch.speakerRolePt,
    speakerRoleEs:
      typeof obj.speakerRoleEs === 'string' && obj.speakerRoleEs.trim()
        ? obj.speakerRoleEs.trim().slice(0, 140)
        : defaultMatch.speakerRoleEs,
    pt,
    es,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

/**
 * Resolves the active explainer video catalog from Firestore siteContent overrides,
 * falling back cleanly to DEFAULT_EXPLAINER_VIDEOS when no custom list is stored.
 */
export function resolveExplainerVideos(
  siteContent: SiteContent[] | undefined,
  options?: { includeDrafts?: boolean },
): ExplainerVideoEpisode[] {
  const includeDrafts = Boolean(options?.includeDrafts);
  const record = (siteContent || []).find(
    (item) => item.id === EXPLAINER_VIDEOS_SITE_CONTENT_ID || item.secao === 'videos',
  );
  const storedRaw = record?.metadados && Array.isArray((record.metadados as { episodes?: unknown[] }).episodes)
    ? (record.metadados as { episodes: unknown[] }).episodes
    : null;

  let resolved: ExplainerVideoEpisode[];
  if (storedRaw && storedRaw.length > 0) {
    const parsed = storedRaw
      .map((item, idx) => sanitizeStoredEpisode(item, idx))
      .filter((ep): ep is ExplainerVideoEpisode => ep !== null);
    resolved = parsed.length > 0 ? parsed : DEFAULT_EXPLAINER_VIDEOS;
  } else {
    resolved = DEFAULT_EXPLAINER_VIDEOS;
  }

  return resolved
    .filter((ep) => includeDrafts || ep.status !== 'rascunho')
    .slice()
    .sort((a, b) => a.ordem - b.ordem);
}

export function filterExplainerVideos(
  episodes: ExplainerVideoEpisode[],
  params: {
    category?: ExplainerVideoCategory | 'todos';
    query?: string;
    locale?: SiteLocale;
    onlyPlayable?: boolean;
  },
): ExplainerVideoEpisode[] {
  const category = params.category || 'todos';
  const locale = params.locale || 'pt-BR';
  const query = (params.query || '').trim().toLowerCase();

  return episodes.filter((ep) => {
    if (params.onlyPlayable && !hasPlayableVideo(ep)) return false;
    if (category !== 'todos' && ep.categoria !== category) return false;
    if (!query) return true;
    const copy = getLocalizedEpisodeCopy(ep, locale);
    const haystack = [
      copy.titulo,
      copy.subtitulo,
      copy.resumo,
      copy.transcricao,
      copy.referenciaLegal,
      ...copy.pontosChave,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function findEpisodeBySlugOrDefault(
  episodes: ExplainerVideoEpisode[],
  slug?: string | null,
): ExplainerVideoEpisode | null {
  if (episodes.length === 0) return null;
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (cleanSlug) {
    const match = episodes.find((ep) => ep.slug.toLowerCase() === cleanSlug || ep.id.toLowerCase() === cleanSlug);
    if (match) return match;
  }
  return episodes.find((ep) => ep.destaqueHome && hasPlayableVideo(ep)) || episodes.find(hasPlayableVideo) || episodes[0];
}

export function buildExplainerVideosSiteContent(
  episodes: ExplainerVideoEpisode[],
  existing?: SiteContent,
): SiteContent {
  const normalized = episodes.map((ep, idx) => ({
    ...ep,
    ordem: idx + 1,
    status: ep.status === 'publicado' && !isSafeExplainerMediaUrl(ep.videoUrl) ? 'roteiro_pronto' : ep.status,
  }));

  return {
    id: EXPLAINER_VIDEOS_SITE_CONTENT_ID,
    secao: 'videos',
    titulo: existing?.titulo || 'Guias em Vídeo com o Especialista',
    subtitulo:
      existing?.subtitulo ||
      'Explicações diretas, sem juridiquês, sobre vistos, documentação, SERMIG e emissão do RUT no Chile.',
    conteudoHtml: existing?.conteudoHtml || '',
    imagemUrl: existing?.imagemUrl || MASTER_REFERENCE_POSTER_URL,
    ctaTexto: existing?.ctaTexto || 'Explorar todos os Guias em Vídeo',
    ctaDestino: existing?.ctaDestino || '/videos',
    ordem: existing?.ordem ?? 7,
    ativo: true,
    metadados: {
      ...(existing?.metadados || {}),
      episodes: normalized,
      referenceVideoUrl: MASTER_REFERENCE_VIDEO_URL,
      referencePosterUrl: MASTER_REFERENCE_POSTER_URL,
    },
    updatedAt: new Date().toISOString(),
  };
}
