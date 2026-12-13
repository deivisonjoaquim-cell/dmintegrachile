import type { EmpresaConfig, UserRole } from '../types/domain';
import { normalizeSearchText } from './panelInsights';

export interface ManualStepItem {
  title: string;
  detail: string;
  tip?: string;
}

export interface ManualChapter {
  id: string;
  number: string;
  title: string;
  audience: string;
  readTimeMin: number;
  summary: string;
  whereInPanel: string;
  steps: ManualStepItem[];
  checklist: string[];
}

export interface RoutineBlock {
  period: 'Manhã (Início do Dia)' | 'Tarde (Produção & Envios)' | 'Semanal (Sexta-feira)';
  cadence: string;
  items: string[];
}

export const ADMIN_MANUAL_CHAPTERS: ManualChapter[] = [
  {
    id: 'arquitetura-perfis',
    number: '01',
    title: 'Visão Geral da Plataforma & Perfis de Acesso (RBAC)',
    audience: 'Toda a equipe',
    readTimeMin: 3,
    summary:
      'Entenda como o site público, o Diagnóstico Gratuito, o Portal do Cliente e o Painel Administrativo funcionam de forma integrada com segurança por papel.',
    whereInPanel: 'Menu Lateral · Configurações → Equipe, Backups & Auditoria',
    steps: [
      {
        title: 'Estrutura dos 4 ambientes integrados',
        detail:
          'Site Público (/ e /ferramentas) capta e educa; Diagnóstico Gratuito (/diagnostico) gera leads estruturados; Portal do Cliente (/acompanhar e /portal) entrega o acompanhamento contratado; Painel da Equipe (/painel) centraliza operação, finanças e governança.',
      },
      {
        title: 'Permissões por papel (Admin, Consultor, Assistente)',
        detail:
          'Admin controla site, regras de diagnóstico, lembretes SMTP, equipe e auditoria. Consultor opera leads, comercial, contratos, clientes, processos, parceiros e base legal. Assistente apoia triagem, cadastro, checklist documental, prazos e simulador — sem acesso a dados financeiros.',
        tip: 'Sempre verifique se o e-mail Google do colaborador está com status "ativo" antes do primeiro login em /entrar-equipe.',
      },
      {
        title: 'Busca global rápida e alternância de tema',
        detail:
          'Pressione Ctrl+K (ou "/") em qualquer tela do painel para localizar clientes, processos, leads, parceiros ou atalhos em segundos. Alterne Modo Claro/Escuro no topo sem perder o contexto.',
      },
    ],
    checklist: [
      'Confirmar login institucional em /entrar-equipe com conta Google autorizada',
      'Testar o atalho Ctrl+K para navegação instantânea entre etapas',
      'Revisar periodicamente a lista de usuários ativos e trilha de auditoria (Admin)',
    ],
  },
  {
    id: 'fluxo-6-etapas',
    number: '02',
    title: 'Fluxo Operacional Cadenciado (Etapas 1 a 6)',
    audience: 'Consultores e Assistentes',
    readTimeMin: 5,
    summary:
      'O menu lateral segue exatamente a linha de produção da consultoria: da entrada do lead até o controle de prazos pós-protocolo no SERMIG.',
    whereInPanel: 'Menu Lateral · Bloco "Fluxo por Etapas (1 → 6)"',
    steps: [
      {
        title: 'Etapa 1 — Triagem & Leads',
        detail:
          'Receba automaticamente diagnósticos e leads das 9 ferramentas gratuitas (dossiês PDF). Analise a rota sugerida, registre o primeiro contato via WhatsApp e mova o lead no funil até a proposta.',
      },
      {
        title: 'Etapa 2 — Comercial & Contratos',
        detail:
          'Monte orçamentos em BRL/CLP, emita o contrato A4 personalizado (Consultoria Orientativa ou Completa), acompanhe o status de assinatura digital e controle parcelas e recibos.',
      },
      {
        title: 'Etapa 3 — Clientes & Portal',
        detail:
          'Converta o lead em cliente com o assistente de onboarding, cadastre dependentes, vincule a modalidade contratada e libere o acesso ao Portal do Cliente com 1 clique.',
      },
      {
        title: 'Etapa 4 — Documentação & Dossiê',
        detail:
          'Gerencie o checklist específico da subcategoria de visto (ex.: Mercosul, Trabalho, Rentista). Valide emissão, validade de 60 dias, Apostila de Haia e tradução, e exporte o pacote PDF pronto para o SERMIG.',
      },
      {
        title: 'Etapa 5 — Processos & SERMIG',
        detail:
          'Acompanhe cada caso nas etapas oficiais, registre número de solicitação SERMIG, responda requerimentos, atualize Estampado Electrónico e emissão de Cédula de Identidade (RUT).',
      },
      {
        title: 'Etapa 6 — Prazos & Agenda',
        detail:
          'Monitore prazos críticos da Ley Nº 21.325 (entrada em até 90 dias, janela de prorrogação, avisos >180 dias), tarefas diárias e reuniões agendadas com clientes.',
        tip: 'Comece o expediente pela tela "Hoje": ela já ordena automaticamente urgências críticas, dúvidas não lidas do portal e documentos aguardando conferência.',
      },
    ],
    checklist: [
      'Converter leads fechados usando o botão de Onboarding para não duplicar cadastros',
      'Conferir validade de certidões (antecedentes e estado civil) antes de aprovar o dossiê',
      'Registrar todo prazo legal do SERMIG na Etapa 6 imediatamente após o protocolo',
    ],
  },
  {
    id: 'portal-e-simulador',
    number: '03',
    title: 'Operação do Portal do Cliente & Simulador SERMIG',
    audience: 'Admin e Consultores',
    readTimeMin: 4,
    summary:
      'Como liberar o acesso correto conforme a modalidade contratada (Orientativa vs. Completa) e controlar a liberação individual do Simulador SERMIG.',
    whereInPanel: 'Etapa 3 (Clientes & Portal) e Rede & Ferramentas → Simulador SERMIG',
    steps: [
      {
        title: 'Diferença entre Consultoria Orientativa e Completa no Portal',
        detail:
          'Na Consultoria Orientativa, o cliente visualiza a trilha de 6 etapas guiadas, checklist na ordem de validade e revisão documental. Na Consultoria Completa, vê a linha do tempo integral de 15 etapas executada pela equipe.',
      },
      {
        title: 'Liberação segura e acesso para clientes com ou sem Gmail',
        detail:
          'Ao marcar "Liberar Portal" na ficha do cliente, o sistema aceita qualquer e-mail (Gmail, Outlook, Hotmail, iCloud, Yahoo ou corporativo) e sincroniza o e-mail verificado com as regras do Firestore. Clientes sem Gmail clicam em "Criar cadastro" em /acompanhar, definem uma senha e confirmam o link enviado para a caixa de entrada. Se precisar suspender o acesso ou arquivar o cliente, o bloqueio é instantâneo.',
      },
      {
        title: 'Liberação do Simulador SERMIG por cliente',
        detail:
          'Na aba Simulador SERMIG do painel, você pode treinar o preenchimento fiel do portal oficial (tramites.extranjeria.gob.cl) e ativar/desativar o acesso de cada cliente individualmente.',
        tip: 'Clientes da modalidade Orientativa valorizam muito o Simulador SERMIG liberado antes do protocolo real — reduz erros de preenchimento em campo.',
      },
    ],
    checklist: [
      'Confirmar se o e-mail salvo no cadastro do cliente é idêntico ao e-mail usado no login (Google ou cadastro com senha)',
      'Para clientes sem Gmail (Hotmail, Outlook, iCloud, corporativo), enviar o convite com o passo a passo de "Criar cadastro" e confirmação de e-mail',
      'Selecionar corretamente a modalidade (Orientativa ou Completa) antes de liberar o Portal',
      'Ativar o Simulador SERMIG apenas para clientes que já passaram pela validação documental',
    ],
  },
  {
    id: 'captacao-ferramentas',
    number: '04',
    title: 'Captação Inteligente: 9 Ferramentas Gratuitas & Dossiês PDF',
    audience: 'Comercial, Marketing e Consultores',
    readTimeMin: 3,
    summary:
      'Use o hub público /ferramentas como isca de alto valor em anúncios, Instagram e WhatsApp para atrair leads já educados e qualificados.',
    whereInPanel: 'Site Público (/ferramentas) · Retorno automático na Etapa 1 (Leads)',
    steps: [
      {
        title: 'Os 3 pilares estratégicos para enviar aos interessados',
        detail:
          'Pilar 01 (Visto & Segurança): Qual Visto Combina Comigo?, Radar Anti-Rejeição SERMIG, Planejador de Embarque e Checklist & Taxas. Pilar 02 (Cidades & Destino): Mapa de 27 Cidades (16 regiões) e Descobridor de Cidade Ideal. Pilar 03 (Finanças & Câmbio): Capital Total de Mudança, Poder de Compra R$ ↔ CLP e Impostos e Residência Fiscal.',
      },
      {
        title: 'Captura de lead via Dossiê Executivo em PDF',
        detail:
          'Todas as 9 ferramentas oferecem download gratuito de um Dossiê Executivo em PDF personalizado. Ao preencher nome, WhatsApp e e-mail, o lead entra automaticamente no seu funil com o resumo da simulação.',
      },
      {
        title: 'Link direto por ferramenta no atendimento',
        detail:
          'Envie links específicos conforme a dúvida do prospect: /ferramentas?tool=radar_risco, /ferramentas?tool=mapa_chile, /ferramentas?tool=capital_total ou /ferramentas?tool=embarque.',
      },
    ],
    checklist: [
      'Enviar o link do Radar Anti-Rejeição ou Capital Total para leads ainda indecisos',
      'Consultar na Etapa 1 qual ferramenta originou o lead antes de ligar ou chamar no WhatsApp',
      'Usar a Apresentação Institucional (aba ao lado) logo após o lead concluir o diagnóstico',
    ],
  },
  {
    id: 'parceiros-e-base-legal',
    number: '05',
    title: 'Rede de Parceiros B2B, Base Legal & Calculadoras',
    audience: 'Admin e Consultores',
    readTimeMin: 4,
    summary:
      'Mantenha a rede de indicações curadas sempre ativa, audite propostas B2B recebidas por /seja-parceiro e mantenha as normas SERMIG revisadas.',
    whereInPanel: 'Menu Lateral · Rede & Ferramentas (Parceiros, Base Legal, Calculadoras)',
    steps: [
      {
        title: 'Gestão de propostas B2B em tempo real',
        detail:
          'Empresas e profissionais que se cadastram em /seja-parceiro chegam ao vivo na aba Parceiros. Revise a documentação enviada, aprove ou solicite ajustes e publique com selo de verificação no site (/parceiros) e Portal.',
      },
      {
        title: 'Ponte de indicação transparente',
        detail:
          'A D&M atua com foco exclusivo em assessoria de visto/RUT e indica parceiros independentes para imóveis, contabilidade, tradução, câmbio e educação — sempre preservando clareza de escopo.',
      },
      {
        title: 'Base Legal & Calculadoras com câmbio ao vivo',
        detail:
          'Use a Base Legal para registrar revisões da Ley Nº 21.325 e Decreto 177/2022. Nas Calculadoras, consulte câmbio CLP/BRL e UF atualizados em tempo real para simular custos de vida em 27 cidades chilenas (todas as 16 regiões).',
      },
    ],
    checklist: [
      'Responder propostas de novos parceiros B2B em até 48 horas úteis',
      'Revisar alertas da Base Legal quando o contador de vencimento estiver ativo',
      'Enviar a Apresentação de Parceria B2B (nesta central) para captar novos aliados estratégicos',
    ],
  },
  {
    id: 'governanca-site-lgpd',
    number: '06',
    title: 'Configurações do Site, Lembretes SMTP, Backups & LGPD',
    audience: 'Exclusivo Admin',
    readTimeMin: 3,
    summary:
      'Controles centrais de identidade visual, textos públicos do site, lembretes automáticos de validade documental e governança de dados.',
    whereInPanel: 'Menu Lateral · Configurações (Lembretes, Site & Marca, Regras, Equipe/Backups)',
    steps: [
      {
        title: 'Site & Marca (CMS integrado)',
        detail:
          'Atualize WhatsApp oficial, e-mail, logos (claro/escuro), depoimentos autorizados, vídeos explicativos e textos institucionais diretamente pelo painel sem mexer em código.',
      },
      {
        title: 'Lembretes de vencimento & Backups',
        detail:
          'Configure alertas automáticos de expiração de certidões/prazos e execute backups periódicos dos registros críticos em JSON/PDF para continuidade operacional.',
      },
      {
        title: 'Conformidade LGPD (Brasil) e Ley 19.628 (Chile)',
        detail:
          'Nunca compartilhe dados pessoais ou passaportes de clientes fora dos canais oficiais. Todo aceite LGPD e toda alteração crítica no painel ficam gravados na trilha de auditoria.',
      },
    ],
    checklist: [
      'Manter WhatsApp, e-mail e responsável técnico sempre atualizados em Site & Marca',
      'Verificar mensalmente os backups e permissões da equipe em Equipe, Backups & Auditoria',
      'Validar o aviso de revisão normativa na Base Legal a cada trimestre',
    ],
  },
];

export const ADMIN_DAILY_ROUTINES: RoutineBlock[] = [
  {
    period: 'Manhã (Início do Dia)',
    cadence: '15 min · Prioridades',
    items: [
      'Abrir o hub "Hoje" e tratar primeiro todas as urgências críticas (prazos SERMIG e vencimentos).',
      'Responder dúvidas não lidas no chat do Portal do Cliente para manter SLA rápido.',
      'Checar novos leads vindos do Diagnóstico Gratuito e das 9 Ferramentas PDF.',
    ],
  },
  {
    period: 'Tarde (Produção & Envios)',
    cadence: 'Foco operacional',
    items: [
      'Conferir documentos enviados na Etapa 4 (Checklist por Visto) e validar prazos de 60 dias.',
      'Emitir propostas, contratos A4 e acompanhar assinaturas pendentes na Etapa 2.',
      'Enviar Apresentações Personalizadas (Clientes e Parceiros B2B) geradas nesta central.',
    ],
  },
  {
    period: 'Semanal (Sexta-feira)',
    cadence: 'Revisão executiva',
    items: [
      'Revisar o Funil Kanban de 5 marcos para destravar casos parados há mais de 7 dias.',
      'Analisar propostas B2B pendentes na aba Parceiros e cobrar pendências financeiras.',
      'Conferir alertas da Base Legal e realizar verificação de backup operacional (Admin).',
    ],
  },
];

export interface ManualFaqItem {
  id: string;
  question: string;
  answer: string;
  whereToFix: string;
}

export interface ManualShortcutItem {
  keys: string;
  action: string;
  detail: string;
}

export const ADMIN_MANUAL_FAQS: ManualFaqItem[] = [
  {
    id: 'faq-portal-login',
    question: 'O cliente entrou no Portal, mas não vê o caso completo. O que fazer?',
    answer:
      'Verifique na Etapa 3 (Clientes & Portal) se o botão "Portal Liberado" está ativo, se o e-mail salvo no cadastro é idêntico ao e-mail usado no login (Google ou cadastro com senha) e, caso o cliente não use Gmail, se ele já clicou no link de confirmação enviado para sua caixa de entrada.',
    whereToFix: 'Etapa 3 · Clientes & Portal',
  },
  {
    id: 'faq-portal-sem-gmail',
    question: 'O cliente não usa Gmail (usa Outlook, Hotmail, iCloud ou e-mail corporativo). Como ele acessa?',
    answer:
      'Cadastre o e-mail normal do cliente na Etapa 3 e libere o Portal. O botão "Convite" (ou "Copiar instruções") gera automaticamente o passo a passo personalizado: o cliente acessa /acompanhar, clica em "Criar cadastro" usando exatamente o e-mail cadastrado, define sua senha e confirma o link recebido na caixa de entrada.',
    whereToFix: 'Etapa 3 · Clientes & Portal',
  },
  {
    id: 'faq-modalidade',
    question: 'Como mudar um cliente da Consultoria Orientativa (6 etapas) para Completa (15 etapas)?',
    answer:
      'Abra a ficha do cliente na Etapa 3 (Clientes & Portal), altere a modalidade contratada para "Consultoria Completa" e salve. O Portal do Cliente atualiza automaticamente a linha do tempo.',
    whereToFix: 'Etapa 3 · Clientes & Portal',
  },
  {
    id: 'faq-simulador',
    question: 'Como liberar o Simulador SERMIG para um cliente específico treinar?',
    answer:
      'Acesse "Simulador SERMIG" no menu lateral, localize o cliente na barra de liberação e ative a chave "Liberado". O cliente passa a ver o simulador imediatamente no Portal.',
    whereToFix: 'Rede & Ferramentas · Simulador SERMIG',
  },
  {
    id: 'faq-validade-60d',
    question: 'Como evitar que certidões vençam antes do protocolo no SERMIG?',
    answer:
      'Use a Etapa 4 (Documentação & Dossiê) seguindo a ordem numérica de emissão. O sistema destaca documentos próximos de 60 dias para você segurar a emissão de antecedentes até o momento certo.',
    whereToFix: 'Etapa 4 · Documentação & Dossiê',
  },
  {
    id: 'faq-parceiros',
    question: 'Onde aprovar empresas e profissionais que se inscreveram em /seja-parceiro?',
    answer:
      'Todas as inscrições B2B chegam em tempo real em "Parceiros" no menu lateral. Revise os dados enviados, valide os documentos e publique para aparecer na vitrine /parceiros e no Portal.',
    whereToFix: 'Rede & Ferramentas · Parceiros',
  },
  {
    id: 'faq-backup-auditoria',
    question: 'Como conferir quem alterou um caso ou baixar backup dos dados?',
    answer:
      'Usuários Admin podem acessar Configurações → Equipe, Backups & Auditoria para exportar backup completo em JSON e consultar a trilha cronológica de ações da equipe.',
    whereToFix: 'Configurações · Equipe, Backups & Auditoria',
  },
];

export const ADMIN_MANUAL_SHORTCUTS: ManualShortcutItem[] = [
  { keys: 'Ctrl + K', action: 'Busca Global & Comandos', detail: 'Localiza qualquer cliente, processo, lead, parceiro ou tela em 1 segundo.' },
  { keys: '/', action: 'Atalho Rápido de Busca', detail: 'Abre a paleta de busca global fora de campos de texto.' },
  { keys: 'Esc', action: 'Fechar Janelas & Menus', detail: 'Fecha modais, gavetas rápidas e a paleta de comandos imediatamente.' },
  { keys: 'Hoje', action: 'Triagem Matinal', detail: 'Mostra automaticamente a ação mais urgente do dia no topo da tela.' },
];

export function filterManualChapters(query: string): ManualChapter[] {
  const q = normalizeSearchText(query);
  if (!q) return ADMIN_MANUAL_CHAPTERS;
  return ADMIN_MANUAL_CHAPTERS.filter((chapter) => {
    const haystack = normalizeSearchText(
      [
        chapter.number,
        chapter.title,
        chapter.audience,
        chapter.summary,
        chapter.whereInPanel,
        ...chapter.steps.flatMap((s) => [s.title, s.detail, s.tip || '']),
        ...chapter.checklist,
      ].join(' '),
    );
    return haystack.includes(q);
  });
}

export function filterManualFaqs(query: string): ManualFaqItem[] {
  const q = normalizeSearchText(query);
  if (!q) return ADMIN_MANUAL_FAQS;
  return ADMIN_MANUAL_FAQS.filter((item) =>
    normalizeSearchText(`${item.question} ${item.answer} ${item.whereToFix}`).includes(q),
  );
}

export interface DeckKpiItem {
  label: string;
  value: string;
  sublabel?: string;
}

export interface DeckColumnBlock {
  title: string;
  kicker?: string;
  bullets: string[];
  highlight?: boolean;
}

export interface PresentationSlide {
  slideNumber: number;
  kicker: string;
  title: string;
  subtitle?: string;
  theme: 'cover' | 'editorial' | 'comparison' | 'closing';
  kpis?: DeckKpiItem[];
  bullets?: string[];
  columns?: DeckColumnBlock[];
  callout?: {
    title: string;
    body: string;
  };
}

export interface ExecutivePresentationDeck {
  deckType: 'cliente' | 'parceiro';
  fileSlug: string;
  docTitle: string;
  recipientLabel: string;
  recipientName: string;
  preparedDateLabel: string;
  referenceCode: string;
  slides: PresentationSlide[];
  whatsappMessage: string;
  emailSubject: string;
  emailBody: string;
}

export interface ClientPresentationInput {
  prospectName: string;
  objective:
    | 'Residência Mercosul (Brasileiros)'
    | 'Trabalho com Contrato no Chile'
    | 'Aposentado / Renda Passiva (Rentista)'
    | 'Estudos / Pós-Graduação no Chile'
    | 'Reunificação Familiar'
    | 'Mudança Empresarial / Investidor';
  targetCity: string;
  modalityFocus: 'ambas' | 'orientativa' | 'completa';
  customNote?: string;
}

export interface PartnerPresentationInput {
  partnerName: string;
  segment:
    | 'Imobiliária & Aluguel no Chile'
    | 'Contabilidade & Abertura de Empresa'
    | 'Tradução Juramentada & Apostilamento'
    | 'Câmbio & Remessas Internacionais'
    | 'Advocacia & Direito Chileno'
    | 'Escolas, Idiomas & Educação'
    | 'Mudança Internacional & Pet Relocation';
  region: string;
  cooperationModel:
    | 'Indicação Curada Recíproca'
    | 'Parceiro Verificado no Site & Portal'
    | 'Benefício Exclusivo para Clientes D&M';
  customNote?: string;
}

function buildRefCode(prefix: string): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${prefix}-${y}${m}${d}`;
}

function resolvePublicBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://dmintegrachile.com';
}

export function buildClientPresentationDeck(
  empresa: EmpresaConfig,
  input: ClientPresentationInput,
): ExecutivePresentationDeck {
  const brand = empresa.nome_empresa || 'D&M Integra Chile – Relocation & Assessoria';
  const director = empresa.responsavel_tecnico || 'Diretoria Técnica D&M Integra Chile';
  const recipientName = input.prospectName.trim() || 'Futuro Residente no Chile';
  const targetCity = input.targetCity.trim() || 'Santiago / Chile';
  const today = new Date().toLocaleDateString('pt-BR');
  const ref = buildRefCode('APRES-CLI');
  const baseUrl = resolvePublicBaseUrl();

  const modalitySummary =
    input.modalityFocus === 'orientativa'
      ? 'Foco recomendado: Consultoria Orientativa — estratégia completa, ordem exata de emissão e revisão técnica para você protocolar com segurança.'
      : input.modalityFocus === 'completa'
        ? 'Foco recomendado: Consultoria Completa — nossa equipe conduz cada etapa do início ao Estampado Electrónico e Cédula de Identidade (RUT).'
        : 'Você escolhe entre Consultoria Orientativa (autonomia guiada) ou Consultoria Completa (execução integral ponta a ponta).';

  const slides: PresentationSlide[] = [
    {
      slideNumber: 1,
      kicker: 'APRESENTAÇÃO INSTITUCIONAL · ASSESSORIA MIGRATÓRIA BRASIL → CHILE',
      title: `Seu plano jurídico e estratégico para morar em ${targetCity} com segurança`,
      subtitle: `Preparado especialmente para ${recipientName} · Rota em foco: ${input.objective}`,
      theme: 'cover',
      kpis: [
        { label: 'Base Normativa', value: 'Ley Nº 21.325', sublabel: 'Decreto 177/2022 · SERMIG' },
        { label: 'Atendimento', value: '100% PT-BR', sublabel: 'Direto com especialistas' },
        { label: 'Ecossistema', value: 'Portal + 27 Cidades', sublabel: '16 regiões · Câmbio ao vivo' },
      ],
      callout: input.customNote?.trim()
        ? {
            title: 'Nota personalizada da nossa equipe',
            body: input.customNote.trim(),
          }
        : undefined,
    },
    {
      slideNumber: 2,
      kicker: '01 · CENÁRIO LEGAL (LEY Nº 21.325)',
      title: 'Por que estruturar seu processo antes de embarcar evita rejeições no SERMIG',
      subtitle:
        'A legislação migratória chilena exige protocolo fora do país na maioria das subcategorias e rigor absoluto em prazos de validade documental.',
      theme: 'editorial',
      bullets: [
        'Protocolo no momento e local corretos: entrar como turista esperando trocar o status dentro do Chile leva à inadmissibilidade na maioria dos casos.',
        'Validade curta de certidões: antecedentes criminais e certidões civis vencem rapidamente — emitir fora de ordem faz você perder taxas e meses de espera.',
        'Apostila de Haia e tradução exata: divergências simples de nome, data ou tradução geram requerimentos que travam o processo no SERMIG.',
        'Planejamento financeiro realista: aluguel inicial, garantia imobiliária e reserva de 3 meses em CLP/UF precisam estar alinhados antes da viagem.',
      ],
      callout: {
        title: 'Nosso papel jurídico e técnico',
        body: 'Transformamos a burocracia chilena em um roteiro previsível, auditado documento por documento antes do protocolo oficial.',
      },
    },
    {
      slideNumber: 3,
      kicker: '02 · METODOLOGIA EM 5 MARCOS',
      title: `Como conduzimos a jornada de ${recipientName} até o RUT em mãos`,
      subtitle: 'Processo transparente, acompanhado em tempo real dentro do Portal exclusivo do cliente.',
      theme: 'editorial',
      kpis: [
        { label: 'Marco 01', value: 'Diagnóstico', sublabel: 'Enquadramento Ley 21.325' },
        { label: 'Marco 02', value: 'Dossiê PDF', sublabel: 'Checklist + Apostilas' },
        { label: 'Marco 03', value: 'Protocolo', sublabel: 'Submissão SERMIG' },
        { label: 'Marco 04–05', value: 'Visto + RUT', sublabel: 'Estampado & Cédula' },
      ],
      bullets: [
        '1. Diagnóstico & Estratégia: validação da melhor subcategoria para seu perfil (' + input.objective + ') e dependentes.',
        '2. Sequência Documental Inteligente: lista personalizada na ordem exata de emissão para nenhuma certidão vencer antes do protocolo.',
        '3. Auditoria Técnica Pré-Protocolo: revisão linha a linha de cada PDF, apostila e formulário antes de enviar ao SERMIG.',
        '4. Acompanhamento & Pós-Chegada: monitoramento até aprovação, Estampado Electrónico, registro PDI e agendamento da Cédula de Identidade (RUT).',
      ],
    },
    {
      slideNumber: 4,
      kicker: '03 · MODALIDADES DE ASSESSORIA',
      title: 'Duas modalidades transparentes — você escolhe o nível de acompanhamento',
      subtitle: modalitySummary,
      theme: 'comparison',
      columns: [
        {
          kicker: 'AUTONOMIA COM SEGURANÇA',
          title: 'Consultoria Orientativa',
          highlight: input.modalityFocus === 'orientativa',
          bullets: [
            'Definição técnica da subcategoria ideal sob a Ley Nº 21.325',
            'Checklist personalizado na ordem correta de validade e apostilamento',
            'Revisão técnica completa dos seus documentos antes do envio',
            'Acesso ao Portal do Cliente (trilha de 6 etapas) + Simulador SERMIG',
            'Você realiza o protocolo com nosso roteiro validado passo a passo',
          ],
        },
        {
          kicker: 'EXECUÇÃO PONTA A PONTA',
          title: 'Consultoria Completa',
          highlight: input.modalityFocus !== 'orientativa',
          bullets: [
            'Tudo o que está incluído na Consultoria Orientativa',
            'Montagem final do dossiê consolidado em PDF no padrão SERMIG',
            'Condução integral do protocolo, monitoramento e resposta a requerimentos',
            'Portal do Cliente com linha do tempo completa de 15 etapas',
            'Suporte completo até Estampado Electrónico, PDI e emissão do RUT',
          ],
        },
      ],
    },
    {
      slideNumber: 5,
      kicker: '04 · TECNOLOGIA EXCLUSIVA PARA CLIENTES',
      title: 'Muito além da assessoria: seu Portal Digital de Mudança',
      subtitle:
        'Unimos rigor técnico jurídico com ferramentas próprias que dão clareza financeira e previsibilidade a toda a família.',
      theme: 'editorial',
      kpis: [
        { label: 'Portal do Cliente', value: '24/7', sublabel: 'Status, chat e documentos' },
        { label: 'Simulador SERMIG', value: 'Fiel ao oficial', sublabel: 'Treino sem risco de erro' },
        { label: 'Mapa do Chile', value: '27 Cidades', sublabel: 'Todas as 16 regiões (CLP/BRL/UF)' },
        { label: 'Câmbio', value: 'Tempo Real', sublabel: 'Conversão automática' },
      ],
      bullets: [
        'Termômetro documental com alertas automáticos de validade (60 dias) para zero surpresas.',
        'Simulador de Custo de Vida em 27 cidades chilenas (16 regiões) com câmbio CLP/BRL e UF atualizados ao vivo.',
        'Comunicação direta e registrada no Portal, com histórico organizado e exportação de dossiê PDF.',
      ],
    },
    {
      slideNumber: 6,
      kicker: '05 · REDE DE PARCEIROS DE CONFIANÇA',
      title: 'Indicações curadas para resolver o restante da sua chegada ao Chile',
      subtitle:
        'Mantemos foco exclusivo na sua segurança migratória e conectamos você a parceiros verificados e independentes no Chile.',
      theme: 'editorial',
      bullets: [
        'Moradia & Aluguel: corretores e imobiliárias experientes em receber brasileiros recém-chegados.',
        'Tradução & Documentação: tradutores confiáveis e suporte de apostilamento sem atrasos.',
        'Finanças & Empresas: especialistas em câmbio, remessas e contabilidade chilena (SII).',
        'Família & Adaptação: orientação para escolas, seguros e adaptação em ' + targetCity + '.',
      ],
      callout: {
        title: 'Transparência e independência jurídica',
        body: 'Atuamos como ponte de indicação qualificada: você contrata serviços complementares diretamente com parceiros verificados, sem conflito de interesses.',
      },
    },
    {
      slideNumber: 7,
      kicker: '06 · PRÓXIMO PASSO',
      title: `Vamos validar o seu projeto de mudança para ${targetCity}?`,
      subtitle: `Agende sua conversa inicial ou finalize seu Diagnóstico Gratuito para receber a proposta personalizada de honorários.`,
      theme: 'closing',
      kpis: [
        { label: 'WhatsApp Direto', value: empresa.whatsapp || '+55 (21) 99999-0000', sublabel: 'Atendimento em português' },
        { label: 'E-mail Oficial', value: empresa.email || 'contato@dmintegrachile.com', sublabel: director },
        { label: 'Diagnóstico Online', value: '/diagnostico', sublabel: 'Resultado imediato' },
      ],
      bullets: [
        `Acesse nossas 9 ferramentas gratuitas: ${baseUrl}/ferramentas`,
        `Inicie ou atualize seu Diagnóstico Gratuito: ${baseUrl}/diagnostico`,
        `Fale diretamente com nossa equipe citando a referência ${ref} para receber seu orçamento detalhado.`,
      ],
    },
  ];

  const whatsappMessage = [
    `Olá ${recipientName}! Tudo bem?`,
    ``,
    `Preparei uma *Apresentação Institucional personalizada da ${brand}* para o seu plano de *${input.objective}* com destino a *${targetCity}*.`,
    ``,
    `No material (em anexo) você encontra:`,
    `• Como funciona o processo sob a Ley Nº 21.325 (SERMIG e RUT)`,
    `• Diferença entre Consultoria Orientativa e Consultoria Completa`,
    `• Nosso Portal do Cliente, Simulador SERMIG e Rede de Parceiros no Chile`,
    ``,
    `Enquanto analisa, você também pode testar nossas ferramentas gratuitas de custo e câmbio ao vivo: ${baseUrl}/ferramentas`,
    ``,
    `Qual o melhor horário para conversarmos por 15 minutos e definirmos o melhor caminho para o seu caso?`,
  ].join('\n');

  const emailSubject = `Apresentação ${brand} — Plano de Mudança para ${targetCity} (${recipientName})`;
  const emailBody = [
    `Olá ${recipientName},`,
    ``,
    `É um prazer acompanhar o início do seu planejamento rumo ao Chile.`,
    ``,
    `Segue em anexo nossa Apresentação Institucional personalizada para o seu objetivo de ${input.objective} em ${targetCity}. Nela detalhamos nossa metodologia em 5 marcos sob a Ley Nº 21.325, o comparativo transparente entre Consultoria Orientativa e Consultoria Completa, além do Portal exclusivo do Cliente.`,
    ``,
    `Você também pode explorar gratuitamente nossas 9 calculadoras de visto, cidades e câmbio ao vivo em: ${baseUrl}/ferramentas`,
    ``,
    `Fico à disposição para responder suas dúvidas e preparar sua proposta oficial de honorários.`,
    ``,
    `Atenciosamente,`,
    `${director}`,
    `${brand}`,
    `WhatsApp: ${empresa.whatsapp || ''}`,
  ].join('\n');

  return {
    deckType: 'cliente',
    fileSlug: `apresentacao-cliente-${normalizeSearchText(recipientName).replace(/[^a-z0-9]+/g, '-').slice(0, 28) || 'dm-integra'}`,
    docTitle: `Apresentação Institucional — ${recipientName}`,
    recipientLabel: 'Preparado para Cliente em Potencial',
    recipientName,
    preparedDateLabel: today,
    referenceCode: ref,
    slides,
    whatsappMessage,
    emailSubject,
    emailBody,
  };
}

export function buildPartnerPresentationDeck(
  empresa: EmpresaConfig,
  input: PartnerPresentationInput,
): ExecutivePresentationDeck {
  const brand = empresa.nome_empresa || 'D&M Integra Chile – Relocation & Assessoria';
  const director = empresa.responsavel_tecnico || 'Diretoria Técnica D&M Integra Chile';
  const partnerName = input.partnerName.trim() || 'Parceiro Estratégico no Chile';
  const region = input.region.trim() || 'Santiago e Regiões do Chile';
  const today = new Date().toLocaleDateString('pt-BR');
  const ref = buildRefCode('APRES-B2B');
  const baseUrl = resolvePublicBaseUrl();

  const slides: PresentationSlide[] = [
    {
      slideNumber: 1,
      kicker: 'APRESENTAÇÃO DE PARCERIA ESTRATÉGICA B2B · BRASIL ↔ CHILE',
      title: `Aliança de Indicação Curada: ${brand} × ${partnerName}`,
      subtitle: `Segmento: ${input.segment} · Região: ${region} · Modelo: ${input.cooperationModel}`,
      theme: 'cover',
      kpis: [
        { label: 'Público Atendido', value: 'Brasileiros → Chile', sublabel: 'Famílias, profissionais e investidores' },
        { label: 'Foco Exclusivo D&M', value: 'Visto & RUT', sublabel: 'Zero conflito com seu serviço' },
        { label: 'Canais de Vitrine', value: 'Site + Portal', sublabel: 'Acesso em /parceiros e área logada' },
      ],
      callout: input.customNote?.trim()
        ? {
            title: 'Proposta de sinergia inicial',
            body: input.customNote.trim(),
          }
        : undefined,
    },
    {
      slideNumber: 2,
      kicker: '01 · OPORTUNIDADE & PERFIL DOS CLIENTES',
      title: 'Conecte sua operação a brasileiros em fase real de decisão e mudança',
      subtitle:
        'Todo cliente que estrutura visto e RUT conosco precisa de fornecedores confiáveis imediatamente antes e depois do desembarque.',
      theme: 'editorial',
      bullets: [
        'Demanda altamente qualificada: famílias, executivos, aposentados, estudantes e empreendedores já com projeto real de residência no Chile.',
        'Alta necessidade em ' + input.segment + ': clientes chegam buscando segurança, atendimento claro e referências confiáveis em ' + region + '.',
        'Fluxo recorrente alimentado pelo nosso ecossistema digital: Diagnóstico Gratuito, 9 Ferramentas Interativas com câmbio ao vivo e Portal do Cliente.',
        'Pré-triagem real: o cliente já entende prazos migratórios, orçamento em CLP/BRL e timing de chegada antes de falar com você.',
      ],
    },
    {
      slideNumber: 3,
      kicker: '02 · COMO FUNCIONA A PONTE DE INDICAÇÃO CURADA',
      title: 'Sinergia pura, independência contratual e foco na experiência do cliente',
      subtitle:
        'A D&M concentra 100% de sua atuação técnica em assessoria migratória (SERMIG e RUT) e indica especialistas verificados para demandas complementares.',
      theme: 'comparison',
      columns: [
        {
          kicker: 'O QUE A D&M ENTREGA',
          title: 'Vitrine, Curadoria & Tráfego Qualificado',
          highlight: true,
          bullets: [
            'Perfil verificado na vitrine pública /parceiros com filtros por cidade e categoria',
            'Exposição privilegiada dentro do Portal do Cliente para clientes contratados',
            'Indicação ativa feita pelos nossos consultores conforme necessidade real do caso',
            'Posicionamento ao lado de uma marca jurídica-migratória de alto padrão',
          ],
        },
        {
          kicker: 'O QUE ESPERAMOS DO PARCEIRO',
          title: 'Excelência, Ética & Retorno Ágil',
          highlight: false,
          bullets: [
            'Atendimento transparente, preferencialmente bilíngue (PT/ES) ou amigável a brasileiros',
            'SLA ágil no primeiro retorno a clientes indicados pela D&M',
            'Documentação profissional/empresarial válida para curadoria anual',
            'Modelo alinhado: ' + input.cooperationModel,
          ],
        },
      ],
    },
    {
      slideNumber: 4,
      kicker: '03 · SINERGIA NO SEGMENTO',
      title: `Como ${partnerName} se destaca no nosso ecossistema em ${region}`,
      subtitle: `Integração direcionada para ${input.segment} na jornada completa de relocation.`,
      theme: 'editorial',
      kpis: [
        { label: 'Segmento', value: input.segment.split('&')[0].trim(), sublabel: 'Categoria dedicada' },
        { label: 'Cobertura', value: region, sublabel: 'Filtro por região' },
        { label: 'Credenciamento', value: 'Gratuito', sublabel: 'Mediante curadoria técnica' },
        { label: 'Autonomia', value: '100%', sublabel: 'Contrato direto com o cliente' },
      ],
      bullets: [
        'Presença na página /parceiros com descrição clara dos serviços, região atendida e botão direto de contato.',
        'Indicação contextualizada no momento certo: nossos consultores recomendam o parceiro quando o cliente atinge o marco correspondente da mudança.',
        'Possibilidade de ações conjuntas de conteúdo educativo (guias, checklists e vídeos orientativos) para gerar autoridade mútua.',
      ],
    },
    {
      slideNumber: 5,
      kicker: '04 · FLUXO DE CREDENCIAMENTO EM 4 PASSOS',
      title: 'Simples, rápido e 100% digital em nossa plataforma',
      subtitle: 'Do cadastro à publicação verificada em poucos dias úteis.',
      theme: 'editorial',
      bullets: [
        'Passo 01 — Cadastro B2B: preenchimento do formulário oficial em /seja-parceiro com dados da empresa, segmento e diferencial.',
        'Passo 02 — Validação & Curadoria: nossa equipe confere portfólio, regularidade e alinhamento de padrão de atendimento.',
        'Passo 03 — Publicação Verificada: entrada oficial no catálogo público /parceiros e recomendação ativa no Portal do Cliente.',
        'Passo 04 — Acompanhamento Contínuo: alinhamento periódico de feedback dos clientes indicados e oportunidades de reciprocidade.',
      ],
      callout: {
        title: 'Governança & Proteção de Dados',
        body: 'Seguimos rigorosamente a LGPD (Brasil) e a Ley 19.628 (Chile): dados de clientes só são compartilhados com autorização expressa.',
      },
    },
    {
      slideNumber: 6,
      kicker: '05 · COMPROMISSO DE QUALIDADE',
      title: 'Por que parceiros de alto nível escolhem a rede D&M Integra Chile',
      subtitle: 'Reputação construída sobre transparência jurídica, curadoria seletiva e relacionamento de longo prazo.',
      theme: 'editorial',
      bullets: [
        'Curadoria seletiva: não somos um diretório genérico aberto — selecionamos parceiros confiáveis que honram a indicação.',
        'Clareza total de escopo: cada parte responde tecnicamente apenas pelos serviços que executa, gerando segurança jurídica mútua.',
        'Plataforma moderna e atualizada: nossa estrutura digital passa credibilidade imediata ao cliente antes mesmo da primeira reunião com você.',
      ],
    },
    {
      slideNumber: 7,
      kicker: '06 · PRÓXIMO PASSO B2B',
      title: `Vamos formalizar a parceria com ${partnerName}?`,
      subtitle: 'Envie seu cadastro pelo portal de parceiros ou agende uma conversa rápida com nossa diretoria.',
      theme: 'closing',
      kpis: [
        { label: 'Cadastro Oficial B2B', value: '/seja-parceiro', sublabel: 'Envio em 3 minutos' },
        { label: 'WhatsApp Diretoria', value: empresa.whatsapp || '+55 (21) 99999-0000', sublabel: director },
        { label: 'E-mail Parcerias', value: empresa.email || 'contato@dmintegrachile.com', sublabel: `Ref. ${ref}` },
      ],
      bullets: [
        `Conheça nossa vitrine atual de parceiros: ${baseUrl}/parceiros`,
        `Envie seus dados para credenciamento imediato: ${baseUrl}/seja-parceiro`,
        `Responda esta mensagem para alinharmos os detalhes do modelo "${input.cooperationModel}".`,
      ],
    },
  ];

  const whatsappMessage = [
    `Olá, equipe ${partnerName}! Tudo bem?`,
    ``,
    `Sou da *${brand}* — atuamos exclusivamente com assessoria migratória (Vistos SERMIG e RUT) para brasileiros que estão se mudando para o Chile.`,
    ``,
    `Estamos selecionando parceiros de confiança em *${region}* no segmento de *${input.segment}* para integrar nossa *Rede de Parceiros Verificados* (site + Portal do Cliente).`,
    ``,
    `Preparei uma breve *Apresentação de Parceria B2B* (em anexo) explicando como funciona nossa ponte de indicação curada no modelo *${input.cooperationModel}*.`,
    ``,
    `Se fizer sentido para vocês, podem conhecer o programa ou enviar o cadastro direto em: ${baseUrl}/seja-parceiro`,
    ``,
    `Podemos agendar 15 minutos esta semana para nos conhecermos?`,
  ].join('\n');

  const emailSubject = `Proposta de Parceria Estratégica B2B — ${brand} × ${partnerName}`;
  const emailBody = [
    `Olá, equipe ${partnerName},`,
    ``,
    `A ${brand} assessora brasileiros (famílias, profissionais, estudantes e investidores) em toda a regularização migratória no Chile (Ley Nº 21.325, SERMIG e RUT).`,
    ``,
    `Como mantemos foco exclusivo na frente migratória, construímos uma Rede de Parceiros Verificados para indicar especialistas confiáveis aos nossos clientes em demandas complementares — com forte demanda em ${input.segment} na região de ${region}.`,
    ``,
    `Segue em anexo nossa Apresentação de Parceria B2B detalhando o modelo de "${input.cooperationModel}", os benefícios de exposição no site e no Portal do Cliente, e o processo simplificado de credenciamento.`,
    ``,
    `Link direto para o cadastro de parceiro: ${baseUrl}/seja-parceiro`,
    ``,
    `Será um prazer conversar por 15 minutos para alinharmos essa sinergia.`,
    ``,
    `Atenciosamente,`,
    `${director}`,
    `${brand}`,
    `WhatsApp: ${empresa.whatsapp || ''}`,
  ].join('\n');

  return {
    deckType: 'parceiro',
    fileSlug: `apresentacao-parceiro-b2b-${normalizeSearchText(partnerName).replace(/[^a-z0-9]+/g, '-').slice(0, 28) || 'dm-integra'}`,
    docTitle: `Apresentação de Parceria B2B — ${partnerName}`,
    recipientLabel: 'Preparado para Parceiro em Potencial (B2B)',
    recipientName: partnerName,
    preparedDateLabel: today,
    referenceCode: ref,
    slides,
    whatsappMessage,
    emailSubject,
    emailBody,
  };
}

export function getRoleManualSummary(role?: UserRole): string {
  if (role === 'admin') {
    return 'Perfil Administrador: acesso completo a todas as 6 etapas, finanças, parceiros, CMS do site, regras de diagnóstico e auditoria.';
  }
  if (role === 'consultor') {
    return 'Perfil Consultor: acesso operacional completo (Etapas 1 a 6), contratos/financeiro, parceiros e base legal.';
  }
  return 'Perfil Assistente: acesso ao fluxo operacional (Leads, Clientes, Documentação, Processos, Prazos, Simulador e Calculadoras).';
}
