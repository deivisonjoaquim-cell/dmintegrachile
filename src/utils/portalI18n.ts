import { pickLocaleCopy, type SiteLocale } from './i18n';

export interface PortalAuthCopy {
  staffKicker: string;
  clientKicker: string;
  staffTitle: string;
  clientTitle: string;
  staffSubtitle: string;
  clientSubtitle: string;
  staffCapabilities: Array<{ num: string; title: string; desc: string }>;
  clientCapabilities: Array<{ num: string; title: string; desc: string }>;
  rightStaffKicker: string;
  rightClientKicker: string;
  rightStaffTitle: string;
  rightClientTitle: string;
  rightStaffSubtitle: string;
  rightClientSubtitle: string;
  googleConnecting: string;
  googleContinue: string;
  googleRedirectFallback: string;
  emailTabsAria: string;
  tabSignup: string;
  tabLogin: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  emailHint: string;
  createPasswordLabel: string;
  createPasswordPlaceholder: string;
  confirmPasswordLabel: string;
  confirmPasswordPlaceholder: string;
  showPasswordAria: string;
  hidePasswordAria: string;
  passwordStrengthLabel: string;
  lgpdCheckboxText: string;
  creatingAccount: string;
  createAccountBtn: string;
  registeredEmailLabel: string;
  passwordLabel: string;
  forgotPasswordBtn: string;
  passwordPlaceholder: string;
  signingIn: string;
  signInEmailBtn: string;
  resetEmailLabel: string;
  goToPortalBtn: string;
  switchAccountBtn: string;
  verifyEmailKicker: string;
  verifyEmailTitle: string;
  verifyEmailDescPrefix: string;
  verifyEmailDescFallback: string;
  verifyEmailDescSuffix: string;
  verifyEmailBtn: string;
  syncingTitle: string;
  syncingDesc: string;
  unauthDesc: string;
  unauthBtn: string;
  inactiveKicker: string;
  inactiveTitle: string;
  inactiveFallbackReason: string;
  orEmailDivider: string;
  resetHint: string;
  resetSending: string;
  resetSendBtn: string;
  backToEmailLoginBtn: string;
  sessionEncryptedClient: string;
  sessionEncryptedStaff: string;
  footerNoDiagPrompt: string;
  footerFreeDiagCta: string;
  footerIsClientPrompt: string;
  verifyCardKicker: string;
  verifyCardTitle: string;
  verifyCardBodyAfter: string;
  verifyCardChecking: string;
  verifyCardConfirmBtn: string;
  verifyCardResendPrefix: string;
  verifyCardResendBtn: string;
  verifyCardWrongEmail: string;
  verifyCardSignOutOther: string;
  postAuthStaffHeading: string;
  accessDeactivatedTitle: string;
  signOutAccountBtn: string;
  staffToggleShow: string;
  staffToggleHide: string;
  staffEmailLabel: string;
  staffSignInBtn: string;
  staffResetEmailLabel: string;
  staffResetSendBtn: string;
  staffBackToLoginBtn: string;
  staffAccessValidated: string;
  staffOpenPanelBtn: string;
  staffSwitchGoogleBtn: string;
  staffCheckingAccess: string;
}

export interface PortalShellCopy {
  navAria: string;
  navHome: string;
  navDocs: string;
  navFinance: string;
  navCosts: string;
  navHelp: string;
  alertsBtn: string;
  alertsAria: string;
  myDataBtn: string;
  myDataAria: string;
  myDataTitle: string;
  themeLightAria: string;
  themeDarkAria: string;
  themeLightLabel: string;
  themeDarkLabel: string;
  signOutBtn: string;
  signOutPortalBtn: string;
  mobileMenuAria: string;
  mobileExportPdf: string;
  mobileGeneratingPdf: string;
  mobileSimulator: string;
  mobileMyData: string;
  mobilePublicSite: string;
  loadingCase: string;
  defaultCaseTitle: string;
  pdfBtnLabel: string;
  pdfConsolidatedItem: string;
  closeBtn: string;
  openTabBtn: string;
  goToDocsBtn: string;
  alertCriticalKicker: string;
  alertUpdateKicker: string;
  closeAlertAria: string;
  headerProfileTitle: string;
  pdfSummaryShort: string;
  pdfDiagnosticSummary: string;
  pdfImmigrationDossier: string;
  pdfProgressReport: string;
}

const AUTH_PT_BR: PortalAuthCopy = {
  staffKicker: 'Ambiente Interno Corporativo',
  clientKicker: 'Ambiente Seguro · LGPD',
  staffTitle: 'Painel da Equipe de Consultoria',
  clientTitle: 'Portal do Cliente',
  staffSubtitle:
    'Acesso exclusivo para consultores e administradores autorizados da D&M Integra Chile.',
  clientSubtitle:
    'Acompanhe exclusivamente sua assessoria de imigração (Visto SERMIG e RUT), envie documentos e acesse indicações curadas de parceiros de confiança.',
  staffCapabilities: [
    {
      num: '01',
      title: 'Fluxo operacional em 6 etapas',
      desc: 'Da triagem inicial de leads à revisão documental, protocolos SERMIG e entregas pós-chegada.',
    },
    {
      num: '02',
      title: 'Parecer assistido & base normativa',
      desc: 'Controle centralizado da Ley Nº 21.325, Decreto Nº 177/2022 e alertas de vencimento.',
    },
    {
      num: '03',
      title: 'Gestão do Portal do Cliente',
      desc: 'Liberação auditada de acesso completo, contratos, faturas e comunicação direta.',
    },
  ],
  clientCapabilities: [
    {
      num: '01',
      title: 'Linha do tempo em 15 etapas',
      desc: 'Acompanhe cada marco da sua residência — da preparação no Brasil à Cédula chilena.',
    },
    {
      num: '02',
      title: 'Cofre documental & câmera segura',
      desc: 'Envie documentos de identificação e certidões direto pelo celular com validação da equipe.',
    },
    {
      num: '03',
      title: 'Dossiê Executivo PDF & parecer técnico',
      desc: 'Consulte seu diagnóstico de 7 pilares, alertas de prazos e orientações do consultor.',
    },
  ],
  rightStaffKicker: 'Acesso Restrito',
  rightClientKicker: 'Autenticação do Titular',
  rightStaffTitle: 'Entrar com conta corporativa',
  rightClientTitle: 'Acesse seu processo',
  rightStaffSubtitle:
    'Entre com a conta Google corporativa previamente habilitada pela administração.',
  rightClientSubtitle:
    'Entre em 1 clique com Google ou faça seu cadastro com e-mail e senha para usar o Portal do Cliente.',
  googleConnecting: 'Conectando...',
  googleContinue: 'Continuar com Google',
  googleRedirectFallback: 'Pop-up bloqueado? Entrar por redirecionamento Google',
  emailTabsAria: 'Acesso por e-mail e senha',
  tabSignup: 'Criar cadastro',
  tabLogin: 'Já tenho cadastro',
  fullNameLabel: 'Nome completo *',
  fullNamePlaceholder: 'Ex.: Mariana Oliveira',
  emailLabel: 'E-mail *',
  emailPlaceholder: 'voce@email.com',
  emailHint:
    'Aceita qualquer e-mail (Outlook, Hotmail, iCloud, Yahoo ou corporativo). Acesso imediato ao cadastrar — não depende de e-mail de confirmação.',
  createPasswordLabel: 'Criar senha *',
  createPasswordPlaceholder: 'Mín. 6 caracteres',
  confirmPasswordLabel: 'Confirmar senha *',
  confirmPasswordPlaceholder: 'Repita a senha',
  showPasswordAria: 'Mostrar senha',
  hidePasswordAria: 'Ocultar senha',
  passwordStrengthLabel: 'Força da senha:',
  lgpdCheckboxText:
    'Concordo com o tratamento seguro dos meus dados conforme a LGPD para acesso ao Portal do Cliente.',
  creatingAccount: 'Criando sua conta...',
  createAccountBtn: 'Criar conta no Portal do Cliente',
  registeredEmailLabel: 'E-mail cadastrado',
  passwordLabel: 'Senha',
  forgotPasswordBtn: 'Esqueci minha senha',
  passwordPlaceholder: 'Digite sua senha',
  signingIn: 'Entrando...',
  signInEmailBtn: 'Entrar com e-mail e senha',
  resetEmailLabel: 'E-mail da sua conta',
  goToPortalBtn: 'Ir para Portal do Cliente',
  switchAccountBtn: 'Trocar conta',
  verifyEmailKicker: 'Confirmação de E-mail',
  verifyEmailTitle: 'Confirme seu e-mail para continuar',
  verifyEmailDescPrefix: 'Enviamos um link de confirmação para ',
  verifyEmailDescFallback: 'seu e-mail',
  verifyEmailDescSuffix: '. Valide o link recebido para liberar o Portal do Cliente.',
  verifyEmailBtn: 'Confirmar e acessar Portal',
  syncingTitle: 'Sincronizando Portal do Cliente...',
  syncingDesc: 'Validando sua permissão e preparando seus documentos.',
  unauthDesc:
    'Entre com sua conta Google ou faça seu cadastro com e-mail e senha para acompanhar seu diagnóstico ou processo contratado.',
  unauthBtn: 'Entrar ou Criar Cadastro',
  inactiveKicker: 'Portal do Cliente · Conta Desativada',
  inactiveTitle: 'Acesso Temporariamente Inativo',
  inactiveFallbackReason:
    'Seu acesso ao portal está inativo no momento. Fale com a consultoria para reativar.',
  orEmailDivider: 'Não usa Google? Use e-mail e senha',
  resetHint: 'Enviaremos um link seguro para você criar uma nova senha.',
  resetSending: 'Enviando link...',
  resetSendBtn: 'Enviar link de recuperação',
  backToEmailLoginBtn: 'Voltar para entrar com e-mail e senha',
  sessionEncryptedClient: 'Sessão criptografada via Firebase Authentication com validação de e-mail.',
  sessionEncryptedStaff: 'Sessão protegida via Firebase Authentication (Google OAuth).',
  footerNoDiagPrompt: 'Ainda não fez sua avaliação inicial?',
  footerFreeDiagCta: 'Fazer Diagnóstico Gratuito',
  footerIsClientPrompt: 'É cliente da consultoria?',
  verifyCardKicker: 'Confirmação de E-mail Obrigatória',
  verifyCardTitle: 'Confirme seu e-mail para liberar seu acesso',
  verifyCardBodyAfter:
    '. Abra seu e-mail (verifique também a caixa de spam), clique no link de validação e depois confirme abaixo.',
  verifyCardChecking: 'Verificando confirmação...',
  verifyCardConfirmBtn: 'Já confirmei meu e-mail — entrar agora',
  verifyCardResendPrefix: 'Reenviar e-mail em ',
  verifyCardResendBtn: 'Reenviar e-mail de confirmação',
  verifyCardWrongEmail: 'Cadastrou o e-mail errado?',
  verifyCardSignOutOther: 'Sair e usar outro e-mail',
  postAuthStaffHeading: 'Área da Equipe — Acesso Restrito',
  accessDeactivatedTitle: 'Acesso desativado',
  signOutAccountBtn: 'Sair desta conta',
  staffToggleShow: 'Entrar com e-mail e senha corporativo',
  staffToggleHide: 'Ocultar entrada com e-mail e senha',
  staffEmailLabel: 'E-mail corporativo',
  staffSignInBtn: 'Entrar no Painel da Equipe',
  staffResetEmailLabel: 'E-mail da conta corporativa',
  staffResetSendBtn: 'Enviar link de redefinição',
  staffBackToLoginBtn: 'Voltar para login com senha',
  staffAccessValidated: 'Acesso de equipe validado',
  staffOpenPanelBtn: 'Abrir Painel da Equipe',
  staffSwitchGoogleBtn: 'Trocar conta Google',
  staffCheckingAccess: 'Verificando liberação do seu Portal do Cliente...',
};

const AUTH_EN_US: PortalAuthCopy = {
  staffKicker: 'Internal Corporate Workspace',
  clientKicker: 'Secure Portal · Data Privacy (LGPD)',
  staffTitle: 'Advisory Team Workspace',
  clientTitle: 'Client Portal',
  staffSubtitle:
    'Exclusive access for authorized consultants and administrators of D&M Integra Chile.',
  clientSubtitle:
    'Track your dedicated immigration advisory (SERMIG Visa & Chilean RUT), upload documents securely, and access vetted partner referrals.',
  staffCapabilities: [
    {
      num: '01',
      title: '6-stage operational workflow',
      desc: 'From initial lead triage to document review, SERMIG filings, and post-arrival milestones.',
    },
    {
      num: '02',
      title: 'Assisted review & legal base',
      desc: 'Centralized tracking of Law No. 21.325, Decree No. 177/2022, and expiration alerts.',
    },
    {
      num: '03',
      title: 'Client Portal management',
      desc: 'Audited release of full access, contracts, invoices, and direct messaging.',
    },
  ],
  clientCapabilities: [
    {
      num: '01',
      title: '15-milestone journey timeline',
      desc: 'Follow every step of your residency — from preparation abroad to receiving your Chilean ID (RUT).',
    },
    {
      num: '02',
      title: 'Document vault & secure camera',
      desc: 'Upload IDs and certificates straight from your phone with team verification.',
    },
    {
      num: '03',
      title: 'Executive PDF Dossier & review',
      desc: 'Access your 7-pillar diagnostic, deadline alerts, and consultant guidance anytime.',
    },
  ],
  rightStaffKicker: 'Restricted Access',
  rightClientKicker: 'Client Sign-In',
  rightStaffTitle: 'Sign in with corporate account',
  rightClientTitle: 'Access your process',
  rightStaffSubtitle:
    'Sign in with the corporate Google account authorized by administration.',
  rightClientSubtitle:
    'Sign in with 1 click using Google, or create an account with your email and password to use the Client Portal.',
  googleConnecting: 'Connecting...',
  googleContinue: 'Continue with Google',
  googleRedirectFallback: 'Pop-up blocked? Sign in via Google redirect',
  emailTabsAria: 'Email and password access',
  tabSignup: 'Create account',
  tabLogin: 'I already have an account',
  fullNameLabel: 'Full name *',
  fullNamePlaceholder: 'E.g.: Mariana Oliveira',
  emailLabel: 'Email *',
  emailPlaceholder: 'you@email.com',
  emailHint:
    'Works with any email provider (Outlook, Hotmail, iCloud, Yahoo, or work email). Instant portal access on signup.',
  createPasswordLabel: 'Create password *',
  createPasswordPlaceholder: 'Min. 6 characters',
  confirmPasswordLabel: 'Confirm password *',
  confirmPasswordPlaceholder: 'Repeat password',
  showPasswordAria: 'Show password',
  hidePasswordAria: 'Hide password',
  passwordStrengthLabel: 'Password strength:',
  lgpdCheckboxText:
    'I agree to the secure processing of my data under privacy regulations (LGPD) to access the Client Portal.',
  creatingAccount: 'Creating your account...',
  createAccountBtn: 'Create Client Portal account',
  registeredEmailLabel: 'Registered email',
  passwordLabel: 'Password',
  forgotPasswordBtn: 'Forgot my password',
  passwordPlaceholder: 'Enter your password',
  signingIn: 'Signing in...',
  signInEmailBtn: 'Sign in with email & password',
  resetEmailLabel: 'Account email',
  goToPortalBtn: 'Go to Client Portal',
  switchAccountBtn: 'Switch account',
  verifyEmailKicker: 'Email Verification',
  verifyEmailTitle: 'Verify your email to continue',
  verifyEmailDescPrefix: 'We sent a verification link to ',
  verifyEmailDescFallback: 'your email',
  verifyEmailDescSuffix: '. Confirm the link to unlock your Client Portal.',
  verifyEmailBtn: 'Confirm & open Portal',
  syncingTitle: 'Syncing Client Portal...',
  syncingDesc: 'Validating your permissions and preparing your documents.',
  unauthDesc:
    'Sign in with Google or create an email/password account to track your diagnostic or active immigration process.',
  unauthBtn: 'Sign In or Create Account',
  inactiveKicker: 'Client Portal · Account Inactive',
  inactiveTitle: 'Access Temporarily Inactive',
  inactiveFallbackReason:
    'Your portal access is currently inactive. Contact our advisory team to reactivate it.',
  orEmailDivider: 'No Google? Use email & password',
  resetHint: 'We will send a secure link so you can create a new password.',
  resetSending: 'Sending link...',
  resetSendBtn: 'Send recovery link',
  backToEmailLoginBtn: 'Back to email & password sign-in',
  sessionEncryptedClient: 'Encrypted session via Firebase Authentication with email verification.',
  sessionEncryptedStaff: 'Protected session via Firebase Authentication (Google OAuth).',
  footerNoDiagPrompt: 'Haven’t taken your initial assessment yet?',
  footerFreeDiagCta: 'Take Free Diagnostic',
  footerIsClientPrompt: 'Are you an advisory client?',
  verifyCardKicker: 'Email Verification Required',
  verifyCardTitle: 'Verify your email to unlock access',
  verifyCardBodyAfter:
    '. Open your inbox (check spam too), click the verification link, then confirm below.',
  verifyCardChecking: 'Checking confirmation...',
  verifyCardConfirmBtn: 'I verified my email — enter now',
  verifyCardResendPrefix: 'Resend email in ',
  verifyCardResendBtn: 'Resend verification email',
  verifyCardWrongEmail: 'Entered the wrong email?',
  verifyCardSignOutOther: 'Sign out and use another email',
  postAuthStaffHeading: 'Team Area — Restricted Access',
  accessDeactivatedTitle: 'Access deactivated',
  signOutAccountBtn: 'Sign out of this account',
  staffToggleShow: 'Sign in with corporate email & password',
  staffToggleHide: 'Hide email & password sign-in',
  staffEmailLabel: 'Corporate email',
  staffSignInBtn: 'Sign in to Team Dashboard',
  staffResetEmailLabel: 'Corporate account email',
  staffResetSendBtn: 'Send reset link',
  staffBackToLoginBtn: 'Back to password sign-in',
  staffAccessValidated: 'Team access validated',
  staffOpenPanelBtn: 'Open Team Dashboard',
  staffSwitchGoogleBtn: 'Switch Google account',
  staffCheckingAccess: 'Checking your Client Portal access...',
};

const AUTH_ES_CL: PortalAuthCopy = {
  staffKicker: 'Entorno Interno Corporativo',
  clientKicker: 'Entorno Seguro · Privacidad LGPD',
  staffTitle: 'Panel del Equipo de Consultoría',
  clientTitle: 'Portal del Cliente',
  staffSubtitle:
    'Acceso exclusivo para consultores y administradores autorizados de D&M Integra Chile.',
  clientSubtitle:
    'Sigue exclusivamente tu asesoría migratoria (Visa SERMIG y RUT), sube documentos de forma segura y accede a socios de confianza.',
  staffCapabilities: [
    {
      num: '01',
      title: 'Flujo operativo en 6 etapas',
      desc: 'Desde la evaluación inicial de leads hasta revisión documental, trámites SERMIG y post-llegada.',
    },
    {
      num: '02',
      title: 'Revisión asistida y base normativa',
      desc: 'Control centralizado de la Ley Nº 21.325, Decreto Nº 177/2022 y alertas de vencimiento.',
    },
    {
      num: '03',
      title: 'Gestión del Portal del Cliente',
      desc: 'Habilitación auditada de acceso completo, contratos, pagos y comunicación directa.',
    },
  ],
  clientCapabilities: [
    {
      num: '01',
      title: 'Línea de tiempo en 15 hitos',
      desc: 'Sigue cada paso de tu residencia — desde la preparación en origen hasta tu cédula chilena (RUT).',
    },
    {
      num: '02',
      title: 'Bóveda documental y cámara segura',
      desc: 'Sube identificaciones y certificados desde tu celular con validación del equipo.',
    },
    {
      num: '03',
      title: 'Dossier Ejecutivo PDF e informe técnico',
      desc: 'Consulta tu diagnóstico de 7 pilares, alertas de plazos y orientaciones del consultor.',
    },
  ],
  rightStaffKicker: 'Acceso Restringido',
  rightClientKicker: 'Autenticación del Titular',
  rightStaffTitle: 'Ingresar con cuenta corporativa',
  rightClientTitle: 'Accede a tu proceso',
  rightStaffSubtitle:
    'Ingresa con la cuenta corporativa de Google previamente habilitada por la administración.',
  rightClientSubtitle:
    'Ingresa en 1 clic con Google o crea tu cuenta con correo y contraseña para usar el Portal del Cliente.',
  googleConnecting: 'Conectando...',
  googleContinue: 'Continuar con Google',
  googleRedirectFallback: '¿Ventana bloqueada? Ingresar por redirección Google',
  emailTabsAria: 'Acceso por correo y contraseña',
  tabSignup: 'Crear cuenta',
  tabLogin: 'Ya tengo cuenta',
  fullNameLabel: 'Nombre completo *',
  fullNamePlaceholder: 'Ej.: Mariana Oliveira',
  emailLabel: 'Correo electrónico *',
  emailPlaceholder: 'tu@correo.com',
  emailHint:
    'Acepta cualquier correo (Outlook, Hotmail, iCloud, Yahoo o corporativo). Acceso inmediato al registrarte.',
  createPasswordLabel: 'Crear contraseña *',
  createPasswordPlaceholder: 'Mín. 6 caracteres',
  confirmPasswordLabel: 'Confirmar contraseña *',
  confirmPasswordPlaceholder: 'Repite la contraseña',
  showPasswordAria: 'Mostrar contraseña',
  hidePasswordAria: 'Ocultar contraseña',
  passwordStrengthLabel: 'Seguridad de contraseña:',
  lgpdCheckboxText:
    'Acepto el tratamiento seguro de mis datos conforme a LGPD para acceder al Portal del Cliente.',
  creatingAccount: 'Creando tu cuenta...',
  createAccountBtn: 'Crear cuenta en el Portal del Cliente',
  registeredEmailLabel: 'Correo registrado',
  passwordLabel: 'Contraseña',
  forgotPasswordBtn: 'Olvidé mi contraseña',
  passwordPlaceholder: 'Ingresa tu contraseña',
  signingIn: 'Ingresando...',
  signInEmailBtn: 'Ingresar con correo y contraseña',
  resetEmailLabel: 'Correo de tu cuenta',
  goToPortalBtn: 'Ir al Portal del Cliente',
  switchAccountBtn: 'Cambiar cuenta',
  verifyEmailKicker: 'Verificación de Correo',
  verifyEmailTitle: 'Confirma tu correo para continuar',
  verifyEmailDescPrefix: 'Enviamos un enlace de verificación a ',
  verifyEmailDescFallback: 'tu correo',
  verifyEmailDescSuffix: '. Confirma el enlace para habilitar el Portal del Cliente.',
  verifyEmailBtn: 'Confirmar y acceder al Portal',
  syncingTitle: 'Sincronizando Portal del Cliente...',
  syncingDesc: 'Validando tus permisos y preparando tus documentos.',
  unauthDesc:
    'Ingresa con tu cuenta Google o crea tu cuenta con correo y contraseña para seguir tu diagnóstico o proceso contratado.',
  unauthBtn: 'Ingresar o Crear Cuenta',
  inactiveKicker: 'Portal del Cliente · Cuenta Desactivada',
  inactiveTitle: 'Acceso Temporalmente Inactivo',
  inactiveFallbackReason:
    'Tu acceso al portal está inactivo en este momento. Contacta a la consultoría para reactivarlo.',
  orEmailDivider: '¿No usas Google? Usa correo y contraseña',
  resetHint: 'Te enviaremos un enlace seguro para crear una nueva contraseña.',
  resetSending: 'Enviando enlace...',
  resetSendBtn: 'Enviar enlace de recuperación',
  backToEmailLoginBtn: 'Volver a ingresar con correo y contraseña',
  sessionEncryptedClient: 'Sesión cifrada vía Firebase Authentication con validación de correo.',
  sessionEncryptedStaff: 'Sesión protegida vía Firebase Authentication (Google OAuth).',
  footerNoDiagPrompt: '¿Aún no realizaste tu evaluación inicial?',
  footerFreeDiagCta: 'Hacer Diagnóstico Gratuito',
  footerIsClientPrompt: '¿Eres cliente de la consultoría?',
  verifyCardKicker: 'Verificación de Correo Obligatoria',
  verifyCardTitle: 'Confirma tu correo para habilitar tu acceso',
  verifyCardBodyAfter:
    '. Abre tu correo (revisa también spam), haz clic en el enlace de validación y luego confirma abajo.',
  verifyCardChecking: 'Verificando confirmación...',
  verifyCardConfirmBtn: 'Ya confirmé mi correo — ingresar ahora',
  verifyCardResendPrefix: 'Reenviar correo en ',
  verifyCardResendBtn: 'Reenviar correo de verificación',
  verifyCardWrongEmail: '¿Registraste un correo equivocado?',
  verifyCardSignOutOther: 'Salir y usar otro correo',
  postAuthStaffHeading: 'Área del Equipo — Acceso Restringido',
  accessDeactivatedTitle: 'Acceso desactivado',
  signOutAccountBtn: 'Salir de esta cuenta',
  staffToggleShow: 'Ingresar con correo y contraseña corporativa',
  staffToggleHide: 'Ocultar acceso con correo y contraseña',
  staffEmailLabel: 'Correo corporativo',
  staffSignInBtn: 'Ingresar al Panel del Equipo',
  staffResetEmailLabel: 'Correo de la cuenta corporativa',
  staffResetSendBtn: 'Enviar enlace de restablecimiento',
  staffBackToLoginBtn: 'Volver al ingreso con contraseña',
  staffAccessValidated: 'Acceso del equipo validado',
  staffOpenPanelBtn: 'Abrir Panel del Equipo',
  staffSwitchGoogleBtn: 'Cambiar cuenta Google',
  staffCheckingAccess: 'Verificando habilitación de tu Portal del Cliente...',
};

const SHELL_PT_BR: PortalShellCopy = {
  navAria: 'Navegação principal do Portal do Cliente',
  navHome: 'Início',
  navDocs: 'Documentos',
  navFinance: 'Financeiro',
  navCosts: 'Custos no Chile',
  navHelp: 'Ajuda',
  alertsBtn: 'Alertas',
  alertsAria: 'Abrir central de notificações do processo',
  myDataBtn: 'Meus Dados',
  myDataAria: 'Meus Dados e Preferências',
  myDataTitle: 'Meus Dados & LGPD',
  themeLightAria: 'Alternar para tema claro',
  themeDarkAria: 'Alternar para tema escuro',
  themeLightLabel: 'Usar tema claro',
  themeDarkLabel: 'Usar tema escuro',
  signOutBtn: 'Sair',
  signOutPortalBtn: 'Sair do portal',
  mobileMenuAria: 'Menu de opções do portal',
  mobileExportPdf: 'Exportar Resumo PDF',
  mobileGeneratingPdf: 'Gerando PDF...',
  mobileSimulator: 'Simulador SERMIG',
  mobileMyData: 'Meus Dados & Preferências',
  mobilePublicSite: 'Ir para o site público',
  loadingCase: 'Carregando informações do seu processo...',
  defaultCaseTitle: 'Acompanhamento de Residência no Chile',
  pdfBtnLabel: 'PDFs',
  pdfConsolidatedItem: 'Resumo Completo (Processo + Custos)',
  closeBtn: 'Fechar',
  openTabBtn: 'Abrir aba',
  goToDocsBtn: 'Ir para Documentos',
  alertCriticalKicker: 'Alerta automático de validade',
  alertUpdateKicker: 'Nova atualização do processo',
  closeAlertAria: 'Fechar aviso',
  headerProfileTitle: 'Abrir Meus Dados, Perfil e Privacidade',
  pdfSummaryShort: 'Resumo PDF',
  pdfDiagnosticSummary: 'Resumo do Diagnóstico',
  pdfImmigrationDossier: 'Dossiê de Imigração (Visto & RUT)',
  pdfProgressReport: 'Relatório de Progresso',
};

const SHELL_EN_US: PortalShellCopy = {
  navAria: 'Client Portal main navigation',
  navHome: 'Home',
  navDocs: 'Documents',
  navFinance: 'Billing',
  navCosts: 'Costs in Chile',
  navHelp: 'Help',
  alertsBtn: 'Alerts',
  alertsAria: 'Open process notification center',
  myDataBtn: 'My Profile',
  myDataAria: 'My Profile and Preferences',
  myDataTitle: 'My Profile & Privacy',
  themeLightAria: 'Switch to light mode',
  themeDarkAria: 'Switch to dark mode',
  themeLightLabel: 'Switch to light mode',
  themeDarkLabel: 'Switch to dark mode',
  signOutBtn: 'Sign out',
  signOutPortalBtn: 'Sign out of portal',
  mobileMenuAria: 'Portal options menu',
  mobileExportPdf: 'Export PDF Summary',
  mobileGeneratingPdf: 'Generating PDF...',
  mobileSimulator: 'SERMIG Simulator',
  mobileMyData: 'My Profile & Preferences',
  mobilePublicSite: 'Go to public site',
  loadingCase: 'Loading your process details...',
  defaultCaseTitle: 'Chile Residency Tracking',
  pdfBtnLabel: 'PDFs',
  pdfConsolidatedItem: 'Full Summary (Process + Costs)',
  closeBtn: 'Close',
  openTabBtn: 'Open tab',
  goToDocsBtn: 'Go to Documents',
  alertCriticalKicker: 'Automatic expiration alert',
  alertUpdateKicker: 'New process update',
  closeAlertAria: 'Dismiss alert',
  headerProfileTitle: 'Open My Profile and Privacy',
  pdfSummaryShort: 'PDF Summary',
  pdfDiagnosticSummary: 'Diagnostic Summary',
  pdfImmigrationDossier: 'Immigration Dossier (Visa & RUT)',
  pdfProgressReport: 'Progress Report',
};

const SHELL_ES_CL: PortalShellCopy = {
  navAria: 'Navegación principal del Portal del Cliente',
  navHome: 'Inicio',
  navDocs: 'Documentos',
  navFinance: 'Pagos',
  navCosts: 'Costos en Chile',
  navHelp: 'Ayuda',
  alertsBtn: 'Alertas',
  alertsAria: 'Abrir centro de notificaciones del proceso',
  myDataBtn: 'Mis Datos',
  myDataAria: 'Mis Datos y Preferencias',
  myDataTitle: 'Mis Datos y Privacidad',
  themeLightAria: 'Cambiar a tema claro',
  themeDarkAria: 'Cambiar a tema oscuro',
  themeLightLabel: 'Usar tema claro',
  themeDarkLabel: 'Usar tema oscuro',
  signOutBtn: 'Salir',
  signOutPortalBtn: 'Salir del portal',
  mobileMenuAria: 'Menú de opciones del portal',
  mobileExportPdf: 'Exportar Resumen PDF',
  mobileGeneratingPdf: 'Generando PDF...',
  mobileSimulator: 'Simulador SERMIG',
  mobileMyData: 'Mis Datos y Preferencias',
  mobilePublicSite: 'Ir al sitio público',
  loadingCase: 'Cargando información de tu proceso...',
  defaultCaseTitle: 'Seguimiento de Residencia en Chile',
  pdfBtnLabel: 'PDFs',
  pdfConsolidatedItem: 'Resumen Completo (Proceso + Costos)',
  closeBtn: 'Cerrar',
  openTabBtn: 'Abrir pestaña',
  goToDocsBtn: 'Ir a Documentos',
  alertCriticalKicker: 'Alerta automática de vigencia',
  alertUpdateKicker: 'Nueva actualización del proceso',
  closeAlertAria: 'Cerrar aviso',
  headerProfileTitle: 'Abrir Mis Datos, Perfil y Privacidad',
  pdfSummaryShort: 'Resumen PDF',
  pdfDiagnosticSummary: 'Resumen del Diagnóstico',
  pdfImmigrationDossier: 'Dossier Migratorio (Visa y RUT)',
  pdfProgressReport: 'Informe de Progreso',
};

export function getPortalAuthCopy(locale: SiteLocale): PortalAuthCopy {
  return pickLocaleCopy(locale, {
    'pt-BR': AUTH_PT_BR,
    'es-CL': AUTH_ES_CL,
    'en-US': AUTH_EN_US,
  });
}

export function getPortalShellCopy(locale: SiteLocale): PortalShellCopy {
  return pickLocaleCopy(locale, {
    'pt-BR': SHELL_PT_BR,
    'es-CL': SHELL_ES_CL,
    'en-US': SHELL_EN_US,
  });
}
