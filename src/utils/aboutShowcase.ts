import type { EmpresaConfig } from '../types/domain';
import type { SiteLocale } from './i18n';

export interface OfficeOperationSlide {
  id: string;
  imageUrl: string;
  alt: string;
  title: string;
  description: string;
  routineTag: string;
  locationLabel: string;
}

export interface ClientResultPhoto {
  id: string;
  imageUrl: string;
  objectPosition?: string;
  milestoneLabel: Record<SiteLocale, string>;
  title: Record<SiteLocale, string>;
  caption: Record<SiteLocale, string>;
  alt: Record<SiteLocale, string>;
  locationLabel: Record<SiteLocale, string>;
}

export interface LocalizedClientResultPhoto {
  id: string;
  indexLabel: string;
  imageUrl: string;
  objectPosition: string;
  milestoneLabel: string;
  title: string;
  caption: string;
  alt: string;
  locationLabel: string;
}

export const CLIENT_RESULTS_PHOTOS: ClientResultPhoto[] = [
  {
    id: 'cliente-entrega-residencia-rut-1',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_81o8s581o8s581o8_90bf3286.jpeg',
    objectPosition: 'object-center',
    locationLabel: {
      'pt-BR': 'Etapa 01 · No Brasil',
      'es-CL': 'Etapa 01 · En Brasil',
      'en-US': 'Stage 01 · In Brazil',
      'fr-FR': 'Étape 01 · Au Brésil',
      'it-IT': 'Fase 01 · In Brasile',
    },
    milestoneLabel: {
      'pt-BR': 'Pré-embarque · No Brasil',
      'es-CL': 'Previaje · En Brasil',
      'en-US': 'Pre-Departure · In Brazil',
      'fr-FR': 'Avant départ · Au Brésil',
      'it-IT': 'Pre-partenza · In Brasile',
    },
    title: {
      'pt-BR': '01. Planejamento & Dossiê Blindado',
      'es-CL': '01. Planificación y Expediente Blindado',
      'en-US': '01. Planning & Bulletproof Dossier',
      'fr-FR': '01. Planification & Dossier Blindé',
      'it-IT': '01. Pianificazione & Fascicolo Blindato',
    },
    caption: {
      'pt-BR':
        'Enquadramento na Ley 21.325, conferência de certidões apostiladas e controle rigoroso da janela de 60 dias dos Antecedentes da PF.',
      'es-CL':
        'Encuadre en la Ley 21.325, revisión de certificados apostillados y control estricto de la vigencia de 60 días de los Antecedentes Penales.',
      'en-US':
        'Route framing under Law 21.325, apostilled certificate review, and strict control of the 60-day criminal record window.',
      'fr-FR':
        'Cadrage sous la Loi 21.325, contrôle des actes apostillés et suivi rigoureux du délai de 60 jours du casier judiciaire.',
      'it-IT':
        'Inquadramento secondo la Legge 21.325, verifica dei certificati apostillati e controllo rigoroso della finestra di 60 giorni del casellario.',
    },
    alt: {
      'pt-BR':
        'Planejamento migratório e revisão de certidões apostiladas pela equipe D&M Integra Chile',
      'es-CL':
        'Planificación migratoria y revisión de certificados apostillados junto al equipo de D&M Integra Chile',
      'en-US':
        'Immigration planning and apostilled document verification with the D&M Integra Chile advisory team',
      'fr-FR':
        'Planification migratoire et vérification des actes apostillés avec l’équipe D&M Integra Chile',
      'it-IT':
        'Pianificazione migratoria e verifica dei certificati apostillati con il team D&M Integra Chile',
    },
  },
  {
    id: 'cliente-atendimento-rut-2',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_81o8s581o8s581o8__3__aa5d5f7f.jpeg',
    objectPosition: 'object-center',
    locationLabel: {
      'pt-BR': 'Etapa 02 · Portal SERMIG',
      'es-CL': 'Etapa 02 · Portal SERMIG',
      'en-US': 'Stage 02 · SERMIG Portal',
      'fr-FR': 'Étape 02 · Portail SERMIG',
      'it-IT': 'Fase 02 · Portale SERMIG',
    },
    milestoneLabel: {
      'pt-BR': 'Tramitação · Portal SERMIG',
      'es-CL': 'Tramitación · Portal SERMIG',
      'en-US': 'Official Filing · SERMIG Portal',
      'fr-FR': 'Instruction · Portail SERMIG',
      'it-IT': 'Istruttoria · Portale SERMIG',
    },
    title: {
      'pt-BR': '02. Protocolo SERMIG & Estampado',
      'es-CL': '02. Postulación SERMIG y Estampado',
      'en-US': '02. SERMIG Filing & Estampado',
      'fr-FR': '02. Dépôt SERMIG & Estampado',
      'it-IT': '02. Protocollo SERMIG & Estampado',
    },
    caption: {
      'pt-BR':
        'Envio oficial no portal do SERMIG, acompanhamento de exigências e liberação segura do Estampado Electrónico.',
      'es-CL':
        'Envío oficial en el portal del SERMIG, seguimiento de subsanaciones y liberación segura del Estampado Electrónico.',
      'en-US':
        'Official submission on the SERMIG portal, tracking of any authority requests, and secure release of the Estampado Electrónico.',
      'fr-FR':
        'Dépôt officiel sur le portail du SERMIG, suivi des demandes complémentaires et délivrance sécurisée de l’Estampado Electrónico.',
      'it-IT':
        'Invio ufficiale sul portale SERMIG, monitoraggio di eventuali integrazioni e rilascio sicuro dell’Estampado Electrónico.',
    },
    alt: {
      'pt-BR':
        'Acompanhamento do protocolo oficial no SERMIG e liberação do Estampado Electrónico pela D&M Integra Chile',
      'es-CL':
        'Seguimiento de la postulación oficial en el SERMIG y emisión del Estampado Electrónico con D&M Integra Chile',
      'en-US':
        'Official SERMIG application tracking and Estampado Electrónico release with D&M Integra Chile',
      'fr-FR':
        'Suivi du dépôt officiel au SERMIG et obtention de l’Estampado Electrónico avec D&M Integra Chile',
      'it-IT':
        'Monitoraggio del protocollo ufficiale SERMIG e rilascio dell’Estampado Electrónico con D&M Integra Chile',
    },
  },
  {
    id: 'cliente-conclusao-processo-rut-3',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_81o8s581o8s581o8__2__25cf1bfa.jpeg',
    objectPosition: 'object-center',
    locationLabel: {
      'pt-BR': 'Etapa 03 · No Chile',
      'es-CL': 'Etapa 03 · En Chile',
      'en-US': 'Stage 03 · In Chile',
      'fr-FR': 'Étape 03 · Au Chili',
      'it-IT': 'Fase 03 · In Cile',
    },
    milestoneLabel: {
      'pt-BR': 'Regularização · No Chile',
      'es-CL': 'Regularización · En Chile',
      'en-US': 'Local Registration · In Chile',
      'fr-FR': 'Régularisation · Au Chili',
      'it-IT': 'Regolarizzazione · In Cile',
    },
    title: {
      'pt-BR': '03. Chegada ao Chile & Emissão do RUT',
      'es-CL': '03. Llegada a Chile y Emisión del RUT',
      'en-US': '03. Arrival in Chile & RUT Issuance',
      'fr-FR': '03. Arrivée au Chili & Émission du RUT',
      'it-IT': '03. Arrivo in Cile & Rilascio del RUT',
    },
    caption: {
      'pt-BR':
        'Orientação passo a passo para registro na PDI, agendamento no Registro Civil e emissão da Cédula de Identidade.',
      'es-CL':
        'Orientación paso a paso para registro en PDI, agendamiento en el Registro Civil y emisión de la Cédula de Identidad.',
      'en-US':
        'Step-by-step guidance for PDI registration, Registro Civil appointment scheduling, and issuance of your Chilean ID card (RUT).',
      'fr-FR':
        'Accompagnement pas à pas pour l’enregistrement PDI, le rendez-vous au Registro Civil et l’émission de la carte d’identité (RUT).',
      'it-IT':
        'Guida passo passo per la registrazione PDI, la prenotazione al Registro Civil e il rilascio della Carta d’Identità cilena (RUT).',
    },
    alt: {
      'pt-BR':
        'Orientação para chegada ao Chile, registro na PDI, Registro Civil e emissão da Cédula de Identidade (RUT)',
      'es-CL':
        'Orientación para la llegada a Chile, registro en PDI, Registro Civil y emisión de la Cédula de Identidad (RUT)',
      'en-US':
        'Guidance for arrival in Chile, PDI registration, Registro Civil scheduling, and Chilean ID (RUT) issuance',
      'fr-FR':
        'Accompagnement à l’arrivée au Chili, enregistrement PDI, Registro Civil et émission de la carte d’identité (RUT)',
      'it-IT':
        'Supporto all’arrivo in Cile, registrazione PDI, Registro Civil e rilascio della Carta d’Identità (RUT)',
    },
  },
];

export function getLocalizedClientResults(locale: SiteLocale): LocalizedClientResultPhoto[] {
  return CLIENT_RESULTS_PHOTOS.map((item, idx) => ({
    id: item.id,
    indexLabel: `${String(idx + 1).padStart(2, '0')}.`,
    imageUrl: item.imageUrl,
    objectPosition: item.objectPosition || 'object-center',
    milestoneLabel: item.milestoneLabel[locale] || item.milestoneLabel['pt-BR'],
    title: item.title[locale] || item.title['pt-BR'],
    caption: item.caption[locale] || item.caption['pt-BR'],
    alt: item.alt[locale] || item.alt['pt-BR'],
    locationLabel: item.locationLabel[locale] || item.locationLabel['pt-BR'],
  }));
}

export interface AboutTestimonial {
  id: string;
  nome: string;
  origemDestino: string;
  rotaServico: string;
  depoimento: string;
}

export const OFFICE_OPERATIONS_SLIDES: OfficeOperationSlide[] = [
  {
    id: 'consultoria-alinhamento',
    imageUrl: '/src/assets/images/founder_office_client_call_1795706903356.jpg',
    alt: 'Reunião individual de consultoria migratória por vídeo na operação online da D&M Integra Chile',
    title: 'Atendimento consultivo online e desenho do plano migratório',
    description:
      'Conversas individuais por vídeo para entender o momento da sua família, comparar os caminhos legais disponíveis e definir um cronograma realista ainda no Brasil.',
    routineTag: 'Enquadramento & Estratégia',
    locationLabel: 'Atendimento Online · Brasil → Chile',
  },
  {
    id: 'auditoria-documental',
    imageUrl: '/src/assets/images/founder_office_document_review_1795706904668.jpg',
    alt: 'Conferência técnica de certidões, Apostilas de Haia e comprovantes na rotina consultiva',
    title: 'Auditoria documental folha a folha antes do protocolo',
    description:
      'Revisão digital de certidões brasileiras, Apostilas de Haia, validades e comprovantes para evitar exigências e retrabalhos no portal do SERMIG.',
    routineTag: 'Conformidade Documental',
    locationLabel: 'Auditoria Digital · Pré-Protocolo',
  },
  {
    id: 'gestao-sermig',
    imageUrl: '/src/assets/images/founder_office_desk_work_1795706900230.jpg',
    alt: 'Acompanhamento digital de processos migratórios no portal do SERMIG',
    title: 'Gestão contínua de prazos e protocolos no SERMIG',
    description:
      'Monitoramento digital de cada etapa do visto, liberação do Estampado Electrónico e orientação clara para o registro na PDI e emissão da Cédula (RUT) no Chile.',
    routineTag: 'SERMIG · Visto & RUT',
    locationLabel: 'Operação Online · Portal SERMIG',
  },
  {
    id: 'rede-parceiros-indicados',
    imageUrl: '/src/assets/images/advisory_boardroom_minimal_1795699453098.jpg',
    alt: 'Curadoria e conexão com profissionais parceiros independentes no Brasil e no Chile',
    title: 'Curadoria e indicação de parceiros independentes',
    description:
      'Nossa consultoria atua até Visto e RUT. Para imóveis, câmbio, traduções juramentadas, cartórios ou contabilidade, conectamos você a parceiros independentes avaliados.',
    routineTag: 'Rede de Parceiros Indicados',
    locationLabel: 'Curadoria · Brasil & Chile',
  },
  {
    id: 'dossie-lgpd',
    imageUrl: '/src/assets/images/consultancy_atelier_desk_1795635434902.jpg',
    alt: 'Organização digital de dossiês de clientes no Portal do Cliente sob proteção da LGPD',
    title: 'Dossiês organizados e sigilo em cada etapa no Portal',
    description:
      'Centralização digital dos documentos aprovados no Portal do Cliente sob rigorosa proteção de dados (LGPD), com histórico transparente do Brasil até a emissão do seu RUT.',
    routineTag: 'Portal do Cliente · LGPD',
    locationLabel: 'Operação Digital · Governança',
  },
];

export const CURATED_ABOUT_TESTIMONIALS: AboutTestimonial[] = [
  {
    id: 'cenario-familia-filhos',
    nome: 'Família com filhos',
    origemDestino: 'Atendimento online no Brasil · Destino: todo o Chile',
    rotaServico: 'Acordo Mercosul · Titular + Dependentes',
    depoimento:
      'Organizamos a sequência de certidões de nascimento, casamento, apostilamentos e antecedentes de cada integrante ainda no Brasil, evitando documentos vencidos antes do protocolo no SERMIG.',
  },
  {
    id: 'cenario-profissional-remoto',
    nome: 'Profissional em transição ou trabalho remoto',
    origemDestino: 'Atendimento online no Brasil · Destino: todo o Chile',
    rotaServico: 'Residência Temporal · Visto SERMIG & RUT',
    depoimento:
      'Avaliamos a subcategoria mais aderente sob a Ley Nº 21.325, alinhamos a rota para quem mantém renda em reais ou dólares e acompanhamos o processo até a orientação final para o RUT.',
  },
  {
    id: 'cenario-planejamento-viagem',
    nome: 'Planejamento antes da viagem',
    origemDestino: 'Atendimento online no Brasil · Suporte para todo o Chile',
    rotaServico: 'Diagnóstico Migratório · Indicação de Parceiros',
    depoimento:
      'Antes de emitir passagens ou assumir contratos, validamos prazos, custos oficiais e elegibilidade, conectando você a parceiros independentes de confiança para moradia, câmbio e traduções.',
  },
];

export function getNextSlideIndex(currentIndex: number, totalSlides: number): number {
  if (totalSlides <= 1) return 0;
  const normalized = ((currentIndex % totalSlides) + totalSlides) % totalSlides;
  return (normalized + 1) % totalSlides;
}

export function getPrevSlideIndex(currentIndex: number, totalSlides: number): number {
  if (totalSlides <= 1) return 0;
  const normalized = ((currentIndex % totalSlides) + totalSlides) % totalSlides;
  return (normalized - 1 + totalSlides) % totalSlides;
}

export function formatSlideCounter(currentIndex: number, totalSlides: number): string {
  if (totalSlides <= 0) return '00 / 00';
  const safeIndex = Math.max(0, Math.min(currentIndex, totalSlides - 1));
  const currentStr = String(safeIndex + 1).padStart(2, '0');
  const totalStr = String(totalSlides).padStart(2, '0');
  return `${currentStr} / ${totalStr}`;
}

export function mergeAboutTestimonials(
  authorizedFromConfig?: EmpresaConfig['depoimentosAutorizados'],
  maxCount = 3,
): AboutTestimonial[] {
  const limit = Math.max(1, maxCount);
  const results: AboutTestimonial[] = [];
  const seenNames = new Set<string>();

  if (Array.isArray(authorizedFromConfig)) {
    for (const item of authorizedFromConfig) {
      if (!item || !item.autorizado) continue;
      const nome = (item.nome || '').trim();
      const depoimento = (item.depoimento || '').trim();
      if (!nome || !depoimento) continue;

      const key = nome.toLowerCase();
      if (seenNames.has(key)) continue;
      seenNames.add(key);

      results.push({
        id: item.id || `auth-${results.length + 1}`,
        nome,
        origemDestino: (item.cidadeOrigem || 'Brasil → Chile').trim(),
        rotaServico: (item.subcategoria || 'Assessoria Migratória').trim(),
        depoimento,
      });

      if (results.length >= limit) return results;
    }
  }

  for (const curated of CURATED_ABOUT_TESTIMONIALS) {
    if (results.length >= limit) break;
    const key = curated.nome.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    results.push(curated);
  }

  return results;
}
