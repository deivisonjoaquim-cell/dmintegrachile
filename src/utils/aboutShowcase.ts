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
      'pt-BR': 'Santiago · Chile',
      'es-CL': 'Santiago · Chile',
      'en-US': 'Santiago · Chile',
      'fr-FR': 'Santiago · Chili',
      'it-IT': 'Santiago · Cile',
    },
    milestoneLabel: {
      'pt-BR': 'Visto Aprovado · Cédula RUT em Mãos',
      'es-CL': 'Visa Aprobada · Cédula RUT en Mano',
      'en-US': 'Approved Visa · Chilean RUT Delivered',
      'fr-FR': 'Visa Approuvé · Carte RUT Remise',
      'it-IT': 'Visto Approvato · Cédula RUT Consegnata',
    },
    title: {
      'pt-BR': 'Entrega da documentação oficial e Cédula chilena (RUT)',
      'es-CL': 'Entrega de documentación oficial y Cédula chilena (RUT)',
      'en-US': 'Official residency paperwork and Chilean ID (RUT) handover',
      'fr-FR': 'Remise du dossier officiel et de la carte d’identité chilienne (RUT)',
      'it-IT': 'Consegna della documentazione ufficiale e della Cédula cilena (RUT)',
    },
    caption: {
      'pt-BR':
        'Acompanhamento presencial do protocolo no SERMIG até a entrega da resolução aprovada e da Cédula de Identidad no escritório.',
      'es-CL':
        'Acompañamiento presencial desde el ingreso ante el SERMIG hasta la entrega de la resolución aprobada y la Cédula de Identidad.',
      'en-US':
        'End-to-end support from SERMIG filing to the handover of the approved residency resolution and Chilean national ID.',
      'fr-FR':
        'Suivi complet du dépôt SERMIG jusqu’à la remise de la résolution approuvée et de la carte RUT au bureau.',
      'it-IT':
        'Assistenza completa dal protocollo SERMIG fino alla consegna della risoluzione approvata e della Cédula in ufficio.',
    },
    alt: {
      'pt-BR':
        'Consultor da D&M Integra Chile entregando documento oficial a cliente sorridente segurando sua Cédula de Identidad chilena (RUT) no escritório',
      'es-CL':
        'Consultor de D&M Integra Chile entregando documentación oficial a cliente sonriente mostrando su Cédula de Identidad chilena (RUT) en la oficina',
      'en-US':
        'D&M Integra Chile advisor handing official documentation to a smiling client holding his Chilean Cédula de Identidad (RUT) in the office',
      'fr-FR':
        'Conseiller de D&M Integra Chile remettant un document officiel à un client souriant tenant sa carte RUT chilienne au bureau',
      'it-IT':
        'Consulente di D&M Integra Chile consegna documenti ufficiali a un cliente sorridente con la sua Cédula chilena (RUT) in ufficio',
    },
  },
  {
    id: 'cliente-atendimento-rut-2',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_81o8s581o8s581o8__3__aa5d5f7f.jpeg',
    objectPosition: 'object-center',
    locationLabel: {
      'pt-BR': 'Atendimento Presencial · Chile',
      'es-CL': 'Atención Presencial · Chile',
      'en-US': 'In-Person Advisory · Chile',
      'fr-FR': 'Rendez-vous au Bureau · Chili',
      'it-IT': 'Consulenza in Ufficio · Cile',
    },
    milestoneLabel: {
      'pt-BR': 'Residência Regularizada · Cédula RUT',
      'es-CL': 'Residencia Regularizada · Cédula RUT',
      'en-US': 'Residency Completed · Chilean RUT',
      'fr-FR': 'Résidence Régularisée · Carte RUT',
      'it-IT': 'Residenza Regolarizzata · Cédula RUT',
    },
    title: {
      'pt-BR': 'Conquista da Cédula de Identidad com atendimento direto',
      'es-CL': 'Obtención de la Cédula de Identidad con atención directa',
      'en-US': 'Securing the Chilean Cédula de Identidad with direct guidance',
      'fr-FR': 'Obtention de la Cédula de Identidad avec accompagnement direct',
      'it-IT': 'Ottenimento della Cédula de Identidad con assistenza diretta',
    },
    caption: {
      'pt-BR':
        'Atendimento individualizado e transparente em todas as etapas: conferência de certidões, Estampado Electrónico e retirada do RUT.',
      'es-CL':
        'Atención personalizada y transparente en cada etapa: revisión de certificados, Estampado Electrónico y retiro del RUT.',
      'en-US':
        'Transparent, personal guidance across every milestone: certificate review, Estampado Electrónico, and RUT pickup.',
      'fr-FR':
        'Accompagnement individuel et transparent à chaque étape : vérification des actes, Estampado Electrónico et retrait du RUT.',
      'it-IT':
        'Assistenza individuale e trasparente in ogni fase: verifica dei certificati, Estampado Electrónico e ritiro del RUT.',
    },
    alt: {
      'pt-BR':
        'Cliente sorridente segurando sua Cédula de Identidad chilena (RUT) durante atendimento presencial na mesa da D&M Integra Chile',
      'es-CL':
        'Clienta sonriente mostrando su Cédula de Identidad chilena (RUT) durante atención presencial en la oficina de D&M Integra Chile',
      'en-US':
        'Smiling client holding her Chilean Cédula de Identidad (RUT) across the desk during an in-person consultation at D&M Integra Chile',
      'fr-FR':
        'Cliente souriante montrant sa carte d’identité chilienne (RUT) lors d’un rendez-vous au bureau D&M Integra Chile',
      'it-IT':
        'Cliente sorridente mostra la sua Cédula de Identidad cilena (RUT) durante una consulenza in ufficio presso D&M Integra Chile',
    },
  },
  {
    id: 'cliente-conclusao-processo-rut-3',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_81o8s581o8s581o8__2__25cf1bfa.jpeg',
    objectPosition: 'object-center',
    locationLabel: {
      'pt-BR': 'Escritório D&M · Chile',
      'es-CL': 'Oficina D&M · Chile',
      'en-US': 'D&M Office · Chile',
      'fr-FR': 'Bureau D&M · Chili',
      'it-IT': 'Ufficio D&M · Cile',
    },
    milestoneLabel: {
      'pt-BR': 'Processo Concluído · Novo Começo no Chile',
      'es-CL': 'Trámite Concluido · Nueva Etapa en Chile',
      'en-US': 'Case Completed · Fresh Start in Chile',
      'fr-FR': 'Dossier Finalisé · Nouveau Départ au Chili',
      'it-IT': 'Pratica Conclusa · Nuovo Inizio in Cile',
    },
    title: {
      'pt-BR': 'Encerramento do dossiê migratório e início da vida no Chile',
      'es-CL': 'Cierre del expediente migratorio e inicio de una nueva etapa',
      'en-US': 'Finalizing the immigration dossier and starting life in Chile',
      'fr-FR': 'Clôture du dossier migratoire et début de la vie au Chili',
      'it-IT': 'Chiusura del fascicolo migratorio e inizio della vita in Cile',
    },
    caption: {
      'pt-BR':
        'Checklist final conferido junto à cliente na entrega do RUT, garantindo segurança documental para trabalho, estudos e moradia no país.',
      'es-CL':
        'Revisión final del expediente junto a la clienta al recibir su RUT, asegurando respaldo documental para trabajar y residir en Chile.',
      'en-US':
        'Final dossier checklist reviewed together upon RUT delivery, ensuring complete legal readiness for work, study, and living in Chile.',
      'fr-FR':
        'Vérification finale du dossier avec la cliente lors de la remise du RUT, en toute sécurité pour travailler et vivre au Chili.',
      'it-IT':
        'Verifica finale del fascicolo insieme alla cliente alla consegna del RUT, per lavorare, studiare e vivere in Cile in sicurezza.',
    },
    alt: {
      'pt-BR':
        'Consultor da D&M Integra Chile revisando documentação final com cliente sorridente exibindo sua Cédula de Identidad chilena (RUT)',
      'es-CL':
        'Consultor de D&M Integra Chile revisando documentación final junto a clienta sonriente sosteniendo su Cédula de Identidad chilena (RUT)',
      'en-US':
        'D&M Integra Chile advisor reviewing final paperwork with a smiling young client showing her Chilean Cédula de Identidad (RUT)',
      'fr-FR':
        'Conseiller de D&M Integra Chile finalisant les documents avec une cliente souriante tenant sa carte RUT chilienne',
      'it-IT':
        'Consulente di D&M Integra Chile controlla i documenti finali con una cliente sorridente che mostra la sua Cédula cilena (RUT)',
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
    alt: 'Reunião individual de consultoria migratória por vídeo no escritório da D&M Integra Chile',
    title: 'Atendimento consultivo e desenho do plano migratório',
    description:
      'Conversas individuais para entender o momento da sua família, comparar os caminhos legais disponíveis e definir um cronograma realista antes da passagem.',
    routineTag: 'Enquadramento & Estratégia',
    locationLabel: 'Brasil — Chile',
  },
  {
    id: 'auditoria-documental',
    imageUrl: '/src/assets/images/founder_office_document_review_1795706904668.jpg',
    alt: 'Conferência técnica de certidões, Apostilas de Haia e contratos no escritório',
    title: 'Auditoria documental folha a folha antes do protocolo',
    description:
      'Revisão minuciosa de certidões brasileiras, Apostilas de Haia, traduções juramentadas e comprovantes para eliminar exigências e retrabalhos no SERMIG.',
    routineTag: 'Conformidade Documental',
    locationLabel: 'Pré-Protocolo',
  },
  {
    id: 'gestao-sermig',
    imageUrl: '/src/assets/images/founder_office_desk_work_1795706900230.jpg',
    alt: 'Acompanhamento digital de processos migratórios no portal do SERMIG no escritório',
    title: 'Gestão contínua de prazos e protocolos no SERMIG',
    description:
      'Monitoramento ativo de cada movimentação do visto, emissão da Cédula de Identidade (RUT), mantendo o cliente informado sem surpresas.',
    routineTag: 'SERMIG · Visto & RUT',
    locationLabel: 'Operação Diária',
  },
  {
    id: 'rede-parceiros-indicados',
    imageUrl: '/src/assets/images/advisory_boardroom_minimal_1795699453098.jpg',
    alt: 'Sala executiva utilizada para curadoria e conexão com profissionais parceiros no Brasil e no Chile',
    title: 'Curadoria e indicação de profissionais parceiros',
    description:
      'Nossa atuação direta vai até Visto e RUT. Para imóveis, traduções juramentadas, cartórios, contabilidade ou seguros, conectamos você a parceiros independentes avaliados.',
    routineTag: 'Rede de Parceiros Indicados',
    locationLabel: 'Brasil & Chile',
  },
  {
    id: 'dossie-lgpd',
    imageUrl: '/src/assets/images/consultancy_atelier_desk_1795635434902.jpg',
    alt: 'Mesa de trabalho com organização de dossiês físicos e digitais de clientes em mudança ao Chile',
    title: 'Dossiês organizados e sigilo absoluto em cada etapa',
    description:
      'Centralização dos documentos aprovados no Portal do Cliente sob rigorosa proteção de dados (LGPD), garantindo clareza do planejamento no Brasil à emissão do seu RUT no Chile.',
    routineTag: 'Portal do Cliente · LGPD',
    locationLabel: 'Governança',
  },
];

export const CURATED_ABOUT_TESTIMONIALS: AboutTestimonial[] = [
  {
    id: 'curated-camila-rafael',
    nome: 'Camila & Rafael Nogueira',
    origemDestino: 'Curitiba → Providencia, Santiago',
    rotaServico: 'Residência Mercosul · Visto & RUT',
    depoimento:
      'Chegamos ao Chile com duas crianças e muito receio de errar na papelada do SERMIG. A D&M organizou cada apostila ainda no Brasil, conduziu nosso visto e RUT com precisão e ainda nos indicou parceiros sérios para as demais etapas.',
  },
  {
    id: 'curated-eduardo-vasconcelos',
    nome: 'Eduardo Vasconcelos',
    origemDestino: 'São Paulo → Las Condes, Santiago',
    rotaServico: 'Residência Temporal · Visto & RUT',
    depoimento:
      'O diferencial foi falar com quem realmente domina as regras chilenas e explica tudo sem juridiquês. Acompanhei cada etapa pelo portal com previsibilidade total e tirei meu visto e meu RUT dentro do prazo da minha empresa.',
  },
  {
    id: 'curated-fernanda-alencar',
    nome: 'Fernanda Alencar',
    origemDestino: 'Belo Horizonte → Viña del Mar',
    rotaServico: 'Planejamento Migratório · Indicação de Parceiros',
    depoimento:
      'Tentei pesquisar tudo sozinha e quase desisti com tantas informações desencontradas sobre SERMIG e prazos de certidões. A clareza da equipe sobre o que eles conduzem e os profissionais parceiros que indicam trouxe total segurança.',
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
