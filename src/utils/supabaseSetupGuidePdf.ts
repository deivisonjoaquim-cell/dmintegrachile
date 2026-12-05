import { jsPDF } from 'jspdf';

interface GuideSection {
  step: string;
  title: string;
  summary: string;
  bullets: string[];
  callout?: {
    label: string;
    text: string;
    tone?: 'gold' | 'navy' | 'emerald';
  };
}

interface EnvVarSpec {
  name: string;
  scope: string;
  required: string;
  description: string;
}

const ENV_VARS: EnvVarSpec[] = [
  {
    name: 'VITE_SUPABASE_URL',
    scope: 'Navegador + Servidor',
    required: 'Obrigatória',
    description: 'Project URL copiada em Project Settings -> API (ex.: https://xxxx.supabase.co).',
  },
  {
    name: 'VITE_SUPABASE_ANON_KEY',
    scope: 'Navegador (pública)',
    required: 'Obrigatória',
    description: 'Chave anon / publishable. Protegida pelas políticas RLS do PostgreSQL.',
  },
  {
    name: 'SUPABASE_URL',
    scope: 'Somente Servidor',
    required: 'Obrigatória',
    description: 'Mesma Project URL usada pelo backend Express para validar sessões e rotas Admin.',
  },
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    scope: 'Somente Servidor (Secreta)',
    required: 'Obrigatória',
    description: 'Chave service_role. NUNCA usar prefixo VITE_ nem expor no frontend.',
  },
  {
    name: 'ADMIN_EMAILS',
    scope: 'Somente Servidor',
    required: 'Recomendada',
    description: 'E-mails de administradores separados por vírgula (ex.: deivisonjoaquim@gmail.com).',
  },
  {
    name: 'ADMIN_BOOTSTRAP_PASSCODE',
    scope: 'Somente Servidor',
    required: 'Opcional',
    description: 'Senha provisória emergencial do administrador. Remova após ativar o Supabase Auth.',
  },
];

const GUIDE_SECTIONS: GuideSection[] = [
  {
    step: 'ETAPA 01',
    title: 'Criar seu projeto gratuito no Supabase',
    summary:
      'O plano gratuito do Supabase oferece banco PostgreSQL dedicado (500 MB), Autenticação, Storage (1 GB) e Realtime sem os bloqueios de cota diária de leituras/escritas do Firestore.',
    bullets: [
      'Acesse https://supabase.com e clique em "Start your project" para criar ou entrar na sua conta.',
      'Clique em "New Project", selecione sua organização e defina o nome (ex.: dm-integra-chile).',
      'Crie uma senha forte para o banco PostgreSQL e guarde-a em um gerenciador de senhas.',
      'Em "Region", escolha "South America (São Paulo) — sa-east-1" para menor latência no Brasil e no Chile.',
      'Clique em "Create new project" e aguarde cerca de 1 a 2 minutos até o painel ficar ativo.',
    ],
  },
  {
    step: 'ETAPA 02',
    title: 'Executar o Script SQL (38 tabelas, RLS, Realtime e Storage)',
    summary:
      'O arquivo supabase/schema.sql do projeto cria toda a estrutura de uma só vez e é 100% idempotente (pode ser executado novamente sem apagar dados existentes).',
    bullets: [
      'No menu lateral esquerdo do Supabase, abra "SQL Editor" e clique em "New query".',
      'Copie o conteúdo completo de supabase/schema.sql (você também pode copiar ou baixar em 1 clique dentro do Painel Admin -> Governança -> Banco Supabase & Migração).',
      'Cole todo o script no editor e clique no botão "Run" (Ctrl+Enter).',
      'Confirme a mensagem de sucesso ("Success. No rows returned").',
      'Automaticamente serão criados: 38 tabelas, índices, funções RBAC, políticas RLS em todas as tabelas, permissão de administrador principal para deivisonjoaquim@gmail.com, publicação Realtime (14 tabelas) e os buckets "public-media" e "private-documents".',
    ],
    callout: {
      label: 'Dica de verificação rápida',
      text: 'Abra "Table Editor" no menu lateral do Supabase e confirme que as 38 tabelas (como user_profiles, clients, cases, leads, app_configs e partners) aparecem no schema public.',
      tone: 'navy',
    },
  },
  {
    step: 'ETAPA 03',
    title: 'Obter a URL e as Chaves de API no Supabase',
    summary:
      'No painel do Supabase, acesse "Project Settings" (ícone de engrenagem no canto inferior esquerdo) e clique em "API" (ou "API Keys").',
    bullets: [
      'Project URL: copie o endereço no formato https://SEU-ID.supabase.co.',
      'Chave pública (anon / publishable): copie o valor completo para configurar o cliente web.',
      'Chave privada (service_role / secret): clique em "Reveal" e copie com cuidado — ela dá acesso administrativo total ao banco e deve ficar apenas nos Secrets do servidor.',
    ],
    callout: {
      label: 'Regra de segurança obrigatória',
      text: 'Nunca coloque a chave service_role em variáveis com prefixo VITE_, nem envie essa chave no código-fonte ou no GitHub.',
      tone: 'gold',
    },
  },
  {
    step: 'ETAPA 04',
    title: 'Configurar as Variáveis de Ambiente e Reiniciar/Republicar',
    summary:
      'Cadastre as variáveis abaixo nas configurações de ambiente do seu provedor (AI Studio -> Settings/Secrets, Vercel -> Project Settings -> Environment Variables ou arquivo .env local).',
    bullets: [
      'Preencha as 4 variáveis obrigatórias do Supabase conforme a tabela de referência na próxima seção.',
      'Mantenha ADMIN_EMAILS configurado com deivisonjoaquim@gmail.com (e outros administradores separados por vírgula, se desejar).',
      'Importante: após salvar variáveis com prefixo VITE_, reinicie o servidor ou faça um novo deploy ("Redeploy") para que o frontend receba os valores atualizados.',
    ],
  },
  {
    step: 'ETAPA 05',
    title: 'Configurar Autenticação (E-mail/Senha e Google OAuth)',
    summary:
      'O sistema suporta login por E-mail e Senha (com recuperação de senha e cadastro de clientes) e login com Google OAuth diretamente pelo Supabase Auth.',
    bullets: [
      'No Supabase, abra "Authentication -> Providers" e verifique que o provedor "Email" está habilitado.',
      'Abra "Authentication -> URL Configuration": defina "Site URL" com a URL principal do seu aplicativo (ex.: https://seu-dominio.com).',
      'Ainda em "Redirect URLs", adicione suas URLs de produção e desenvolvimento terminando com /** (ex.: https://seu-dominio.com/** e http://localhost:3000/**).',
      'Para ativar o botão "Continuar com Google": no Google Cloud Console (APIs e Serviços -> Credenciais -> ID do cliente OAuth -> Aplicativo da Web), adicione como URI de redirecionamento autorizado o callback do Supabase: https://SEU-ID.supabase.co/auth/v1/callback.',
      'Copie o Client ID e o Client Secret gerados no Google Cloud, cole em "Authentication -> Providers -> Google" no Supabase e salve.',
    ],
  },
  {
    step: 'ETAPA 06',
    title: 'Criar sua Conta Admin e Entrar no Painel da Equipe',
    summary:
      'Com o SQL executado e as variáveis ativas, seu e-mail principal (deivisonjoaquim@gmail.com) recebe papel de administrador automaticamente.',
    bullets: [
      'Opção A (Google): acesse /#/entrar-equipe e clique em "Continuar com Google" escolhendo deivisonjoaquim@gmail.com.',
      'Opção B (E-mail e Senha): no Supabase, vá em "Authentication -> Users -> Add user -> Create new user", informe deivisonjoaquim@gmail.com, escolha sua senha forte e marque "Auto Confirm User". Depois entre com esse e-mail e senha em /#/entrar-equipe.',
      'No primeiro login, o servidor sincroniza automaticamente seu registro em user_profiles com role="admin" e status="ativo".',
      'Para adicionar consultores ou assistentes: crie a conta no Supabase (ou peça para a pessoa fazer login uma vez) e altere o papel dela em Painel Admin -> Equipe & Permissões.',
    ],
  },
  {
    step: 'ETAPA 07',
    title: 'Validar Saúde, Popular Catálogos e Migrar Dados Anteriores',
    summary:
      'Dentro do Painel da Equipe, o assistente integrado faz a checagem completa das 38 tabelas, dos buckets de arquivos e importa eventuais backups JSON.',
    bullets: [
      'Acesse Painel Admin -> Governança -> aba "Banco Supabase & Migração".',
      'Clique em "Verificar Conexão" e confirme o indicador verde de 38/38 tabelas e 2/2 buckets ("public-media" e "private-documents").',
      'Clique em "Executar Seed Idempotente" para popular o catálogo normativo SERMIG/BCN, subcategorias de visto, requisitos documentais e conteúdos institucionais iniciais.',
      'Se você tiver um backup JSON exportado anteriormente, selecione o arquivo em "Importar Backup JSON", revise a prévia por coleção e clique em "Importar para o Supabase" (a importação faz upsert idempotente sem duplicar registros).',
      'Opcional: use o botão "Exportar Backup JSON" periodicamente para manter uma cópia externa de segurança dos dados.',
    ],
  },
  {
    step: 'ETAPA 08',
    title: 'Checklist Final de Validação e Segurança',
    summary:
      'Antes de liberar para clientes e parceiros, execute esta checagem rápida de 5 minutos:',
    bullets: [
      'Fazer 1 Diagnóstico Gratuito em /#/diagnostico e confirmar que o lead aparece imediatamente na fila de Leads do Painel.',
      'Testar o login de um cliente em /#/acompanhar (Google ou E-mail/Senha) e verificar que ele enxerga apenas o próprio processo.',
      'Fazer upload de 1 documento teste no Cofre Documental e confirmar que o link assinado temporário abre normalmente.',
      'Confirmar em Painel Admin -> Identidade Visual / Empresa que o logotipo e os dados institucionais salvam no bucket "public-media".',
      'Se você definiu ADMIN_BOOTSTRAP_PASSCODE para acesso provisório, remova essa variável dos Secrets após confirmar que o login normal via Supabase Auth está funcionando.',
    ],
    callout: {
      label: 'Pronto para operar sem limites diários',
      text: 'Com essas 8 etapas concluídas, todo o banco de dados, autenticação, armazenamento de documentos e chat em tempo real funcionam 100% no seu projeto Supabase próprio.',
      tone: 'emerald',
    },
  },
];

function drawPageFooter(doc: jsPDF, pageNum: number, totalPages: number, generatedLabel: string): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(15, pageHeight - 16, pageWidth - 15, pageHeight - 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`D&M Integra Chile · Guia Oficial de Configuração Supabase · Gerado em ${generatedLabel}`, 15, pageHeight - 10);
  doc.text(`Página ${pageNum} de ${totalPages}`, pageWidth - 15, pageHeight - 10, { align: 'right' });
}

export function exportSupabaseSetupGuidePdf(options?: {
  appUrl?: string;
  adminEmail?: string;
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  const maxY = pageHeight - 22;

  const generatedLabel = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const appUrl =
    options?.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://seu-dominio.com');
  const adminEmail = options?.adminEmail || 'deivisonjoaquim@gmail.com';

  let cursorY = 15;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > maxY) {
      doc.addPage();
      cursorY = 18;
    }
  };

  // --- Capa / Cabeçalho Institucional ---
  doc.setFillColor(11, 31, 51); // #0B1F33
  doc.roundedRect(marginX, cursorY, contentWidth, 42, 3, 3, 'F');

  // Faixa dourada superior
  doc.setFillColor(200, 162, 54); // #C8A236
  doc.rect(marginX, cursorY, contentWidth, 2.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(229, 199, 107);
  doc.text('D&M INTEGRA CHILE · DOCUMENTAÇÃO TÉCNICA DE MIGRAÇÃO', marginX + 7, cursorY + 10);

  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text('Guia Passo a Passo: Configuração do Supabase', marginX + 7, cursorY + 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  const subtitleLines = doc.splitTextToSize(
    'Manual completo para ativar PostgreSQL (38 tabelas + RLS), Autenticação (Google e E-mail/Senha), Storage (mídias públicas e documentos privados) e Realtime no seu projeto próprio.',
    contentWidth - 14,
  );
  doc.text(subtitleLines, marginX + 7, cursorY + 27);

  cursorY += 48;

  // Caixa de resumo do ambiente
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, cursorY, contentWidth, 20, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 61, 145);
  doc.text('RESUMO DO AMBIENTE CONFIGURADO', marginX + 5, cursorY + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Administrador principal: ${adminEmail}`, marginX + 5, cursorY + 12);
  doc.text(`URL atual da aplicação: ${appUrl}`, marginX + 5, cursorY + 16.8);

  cursorY += 27;

  // --- Etapas 1 a 8 ---
  for (const section of GUIDE_SECTIONS) {
    ensureSpace(34);

    // Badge da etapa + título
    doc.setFillColor(15, 61, 145);
    doc.roundedRect(marginX, cursorY, 22, 6, 1.2, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text(section.step, marginX + 11, cursorY + 4.2, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(11, 31, 51);
    doc.text(section.title, marginX + 25, cursorY + 4.5);

    cursorY += 9;

    // Resumo
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(51, 65, 85);
    const summaryLines = doc.splitTextToSize(section.summary, contentWidth);
    ensureSpace(summaryLines.length * 4.5 + 4);
    doc.text(summaryLines, marginX, cursorY);
    cursorY += summaryLines.length * 4.4 + 3;

    // Bullets numerados/marcados
    for (let idx = 0; idx < section.bullets.length; idx += 1) {
      const bulletText = section.bullets[idx];
      const wrapped = doc.splitTextToSize(bulletText, contentWidth - 8);
      const blockHeight = wrapped.length * 4.3 + 2;
      ensureSpace(blockHeight);

      doc.setFillColor(200, 162, 54);
      doc.circle(marginX + 2.5, cursorY - 1.2, 1.1, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(wrapped, marginX + 7, cursorY);
      cursorY += blockHeight;
    }

    // Inserir tabela de variáveis logo após a Etapa 04
    if (section.step === 'ETAPA 04') {
      cursorY += 2;
      ensureSpace(72);

      // Cabeçalho da tabela
      doc.setFillColor(11, 31, 51);
      doc.rect(marginX, cursorY, contentWidth, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text('Variável de Ambiente', marginX + 3, cursorY + 4.7);
      doc.text('Escopo', marginX + 58, cursorY + 4.7);
      doc.text('Status', marginX + 94, cursorY + 4.7);
      doc.text('Finalidade', marginX + 116, cursorY + 4.7);
      cursorY += 7;

      for (let r = 0; r < ENV_VARS.length; r += 1) {
        const row = ENV_VARS[r];
        const descLines = doc.splitTextToSize(row.description, contentWidth - 118);
        const rowH = Math.max(8, descLines.length * 4 + 3);
        ensureSpace(rowH + 2);

        if (r % 2 === 0) {
          doc.setFillColor(248, 250, 252);
          doc.rect(marginX, cursorY, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(226, 232, 240);
        doc.rect(marginX, cursorY, contentWidth, rowH, 'S');

        doc.setFont('courier', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(15, 23, 42);
        doc.text(row.name, marginX + 2.5, cursorY + 4.8);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.6);
        doc.setTextColor(51, 65, 85);
        doc.text(row.scope, marginX + 58, cursorY + 4.8);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(row.required === 'Obrigatória' ? 185 : 15, row.required === 'Obrigatória' ? 28 : 118, row.required === 'Obrigatória' ? 28 : 110);
        doc.text(row.required, marginX + 94, cursorY + 4.8);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(30, 41, 59);
        doc.text(descLines, marginX + 116, cursorY + 4.6);

        cursorY += rowH;
      }
      cursorY += 4;
    }

    // Callout box
    if (section.callout) {
      const calloutLines = doc.splitTextToSize(section.callout.text, contentWidth - 12);
      const boxH = calloutLines.length * 4.2 + 10;
      ensureSpace(boxH + 4);

      if (section.callout.tone === 'gold') {
        doc.setFillColor(255, 251, 235);
        doc.setDrawColor(245, 158, 11);
      } else if (section.callout.tone === 'emerald') {
        doc.setFillColor(236, 253, 245);
        doc.setDrawColor(16, 185, 129);
      } else {
        doc.setFillColor(239, 246, 255);
        doc.setDrawColor(59, 130, 246);
      }

      doc.roundedRect(marginX, cursorY + 1, contentWidth, boxH, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(11, 31, 51);
      doc.text(section.callout.label.toUpperCase(), marginX + 5, cursorY + 6.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      doc.setTextColor(30, 41, 59);
      doc.text(calloutLines, marginX + 5, cursorY + 11.5);

      cursorY += boxH + 5;
    }

    cursorY += 4;
  }

  // Rodapé numerado em todas as páginas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    drawPageFooter(doc, i, totalPages, generatedLabel);
  }

  doc.save('Guia_Configuracao_Supabase_DM_Integra_Chile.pdf');
}
