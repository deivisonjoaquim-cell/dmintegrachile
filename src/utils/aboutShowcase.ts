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
      'pt-BR': 'Processo Finalizado · Assessoria Concluída',
      'es-CL': 'Proceso Finalizado · Asesoría Concluida',
      'en-US': 'Case Finalized · Advisory Completed',
      'fr-FR': 'Dossier Finalisé · Accompagnement Achevé',
      'it-IT': 'Pratica Conclusa · Consulenza Completata',
    },
    title: {
      'pt-BR': 'Encerramento do atendimento e entrega do dossiê final',
      'es-CL': 'Cierre de la asesoría y entrega del expediente final',
      'en-US': 'Closing the advisory case and reviewing the final dossier',
      'fr-FR': 'Clôture de l’accompagnement et remise du dossier final',
      'it-IT': 'Chiusura della consulenza e revisione del fascicolo finale',
    },
    caption: {
      'pt-BR':
        'Conclusão do processo junto à nossa consultoria: conferência dos comprovantes do SERMIG, encerramento do dossiê e orientações finais para a nova fase no Chile.',
      'es-CL':
        'Cierre del proceso junto a nuestra consultoría: revisión de comprobantes del SERMIG, conclusión del expediente y orientaciones finales para esta nueva etapa.',
      'en-US':
        'Closing milestone with our consultancy: reviewing SERMIG confirmations, wrapping up the immigration dossier, and aligning final guidance for life in Chile.',
      'fr-FR':
        'Clôture du parcours avec notre cabinet : vérification des justificatifs SERMIG, finalisation du dossier et conseils pour cette nouvelle étape au Chili.',
      'it-IT':
        'Conclusione del percorso con la nostra consulenza: verifica delle ricevute SERMIG, chiusura del fascicolo e orientamento finale per la nuova vita in Cile.',
    },
    alt: {
      'pt-BR':
        'Consultor da D&M Integra Chile revisando os documentos finais do processo com cliente sorridente no escritório da consultoria',
      'es-CL':
        'Consultor de D&M Integra Chile revisando la documentación final del proceso junto a un cliente sonriente en la oficina',
      'en-US':
        'D&M Integra Chile advisor reviewing final case paperwork with a smiling client at the consultancy office',
      'fr-FR':
        'Conseiller de D&M Integra Chile passant en revue le dossier final avec un client souriant au bureau du cabinet',
      'it-IT':
        'Consulente di D&M Integra Chile rivede i documenti finali della pratica con un cliente sorridente in ufficio',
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
      'pt-BR': 'Etapa Concluída · Atendimento Individualizado',
      'es-CL': 'Etapa Concluida · Atención Personalizada',
      'en-US': 'Milestone Reached · Personal Advisory',
      'fr-FR': 'Étape Franchie · Suivi Personnalisé',
      'it-IT': 'Traguardo Raggiunto · Assistenza Dedicata',
    },
    title: {
      'pt-BR': 'Processo concluído com clareza e acompanhamento direto',
      'es-CL': 'Proceso concluido con claridad y acompañamiento directo',
      'en-US': 'Immigration process completed with clear, direct guidance',
      'fr-FR': 'Démarche migratoire achevée avec un suivi clair et direct',
      'it-IT': 'Percorso migratorio concluso con guida chiara e diretta',
    },
    caption: {
      'pt-BR':
        'Atendimento próximo e transparente em cada etapa: conferência das certidões, acompanhamento no SERMIG e encerramento seguro da assessoria com nossa equipe.',
      'es-CL':
        'Atención cercana y transparente en cada paso: revisión de certificados, seguimiento ante el SERMIG y cierre seguro de la asesoría junto a nuestro equipo.',
      'en-US':
        'Close, transparent support through every stage: certificate verification, SERMIG tracking, and a smooth wrap-up of the advisory process with our team.',
      'fr-FR':
        'Un accompagnement proche et transparent à chaque étape : vérification des actes, suivi auprès du SERMIG et clôture sereine du dossier avec notre équipe.',
      'it-IT':
        'Supporto vicino e trasparente in ogni fase: controllo dei certificati, monitoraggio SERMIG e conclusione serena della consulenza con il nostro team.',
    },
    alt: {
      'pt-BR':
        'Cliente sorridente celebrando a conclusão do seu processo migratório em reunião de encerramento na D&M Integra Chile',
      'es-CL':
        'Clienta sonriente celebrando el cierre de su proceso migratorio durante una reunión en la oficina de D&M Integra Chile',
      'en-US':
        'Smiling client celebrating the completion of her immigration process during a wrap-up meeting at D&M Integra Chile',
      'fr-FR':
        'Cliente souriante célébrant la fin de son processus migratoire lors d’un rendez-vous de clôture chez D&M Integra Chile',
      'it-IT':
        'Cliente sorridente celebra la conclusione del proprio percorso migratorio durante un incontro presso D&M Integra Chile',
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
      'pt-BR': 'Jornada Concluída · Novo Começo no Chile',
      'es-CL': 'Proceso Concluido · Nueva Etapa en Chile',
      'en-US': 'Journey Completed · Fresh Start in Chile',
      'fr-FR': 'Parcours Achevé · Nouveau Départ au Chili',
      'it-IT': 'Percorso Concluso · Nuovo Inizio in Cile',
    },
    title: {
      'pt-BR': 'Revisão final do dossiê e celebração da conquista',
      'es-CL': 'Revisión final del expediente y cierre de etapa',
      'en-US': 'Final dossier review and celebrating a completed case',
      'fr-FR': 'Vérification finale du dossier et célébration du parcours',
      'it-IT': 'Revisione finale del fascicolo e celebrazione del traguardo',
    },
    caption: {
      'pt-BR':
        'Conferência final dos registros e orientações práticas no encerramento da consultoria, garantindo tranquilidade documental para trabalhar, estudar e viver no Chile.',
      'es-CL':
        'Revisión final de antecedentes y orientaciones prácticas al cerrar la consultoría, brindando tranquilidad documental para trabajar, estudiar y vivir en Chile.',
      'en-US':
        'Final checklist review and practical guidance as our consultancy engagement concludes, ensuring documentary peace of mind to work, study, and live in Chile.',
      'fr-FR':
        'Revue finale des pièces et conseils pratiques à la fin de notre accompagnement, pour travailler, étudier et vivre au Chili en toute sérénité.',
      'it-IT':
        'Verifica finale dei documenti e consigli pratici a chiusura della consulenza, per lavorare, studiare e vivere in Cile con piena tranquillità.',
    },
    alt: {
      'pt-BR':
        'Consultor da D&M Integra Chile finalizando o acompanhamento documental com cliente sorridente no escritório',
      'es-CL':
        'Consultor de D&M Integra Chile cerrando la revisión documental junto a una clienta sonriente en la oficina',
      'en-US':
        'D&M Integra Chile advisor concluding final case review with a smiling client at the office',
      'fr-FR':
        'Conseiller de D&M Integra Chile finalisant le dossier avec une cliente souriante au bureau',
      'it-IT':
        'Consulente di D&M Integra Chile conclude la revisione finale del fascicolo con una cliente sorridente in ufficio',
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
