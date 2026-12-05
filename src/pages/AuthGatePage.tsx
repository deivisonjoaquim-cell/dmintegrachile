import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { runDiagnosticEngine } from '../utils/diagnosticEngine';
import { importModuleWithRetry } from '../utils/dynamicImportRecovery';
import { buildWhatsAppUrl, formatDateBR } from '../utils/formatters';
import {
  buildBasicDiagnosticSummary,
  CONSULTANCY_PLANS,
  type BasicDiagnosticSummary,
} from '../utils/portalAccess';
import { BrandLogo, BrandRibbon, InstitutionalBrandMark, shouldUseInstitutionalMark } from '../components/BrandLogo';
import { ProfileIdentityDocumentsCard } from '../components/ProfileIdentityDocumentsCard';

interface AuthGatePageProps {
  mode: 'cliente' | 'equipe';
  onNavigate: (path: string) => void;
}

export const AuthGatePage: React.FC<AuthGatePageProps> = ({ mode, onNavigate }) => {
  const {
    userProfile,
    authLoading,
    authError,
    portalLeads,
    portalAccess,
    portalStage,
    portalAccessLoading,
    empresa,
    visaCategories,
    visaRequirements,
    legalSources,
    isSupabaseReady,
    loginWithGoogle,
    loginWithEmail,
    signUpWithEmail,
    resetPasswordWithEmail,
    claimProvisionalAdmin,
    loginWithProvisionalAdmin,
    logout,
    refreshClientPortalAccess,
  } = useApp();
  const { isDark } = useTheme();
  const [signingIn, setSigningIn] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup' | 'reset'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [localAuthNotice, setLocalAuthNotice] = useState<string | null>(null);
  const [manualChecking, setManualChecking] = useState(false);
  const [checkMsg, setCheckMsg] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [setupPdfBusy, setSetupPdfBusy] = useState(false);
  const [bootstrapStatus, setBootstrapStatus] = useState<{
    supabaseConfigured: boolean;
    passcodeConfigured: boolean;
    claimed: boolean;
    canClaimFirstRun: boolean;
    canLoginWithPasscode: boolean;
    adminEmail: string;
  } | null>(null);
  const [provisionalPassword, setProvisionalPassword] = useState('');
  const [provisionalConfirm, setProvisionalConfirm] = useState('');
  const [provisionalBusy, setProvisionalBusy] = useState(false);

  const checkingAccess = portalAccessLoading || manualChecking;
  const userLeads = portalLeads;
  const accessResolution = portalAccess;

  // Transição centralizada pelo AppContext: equipe ativa -> /painel; cliente contratado -> /portal
  useEffect(() => {
    if (authLoading || !userProfile) return;
    if (userProfile.role === 'admin' || userProfile.role === 'consultor' || userProfile.role === 'assistente') {
      if (userProfile.status === 'ativo') {
        onNavigate('/painel');
      }
      return;
    }
    if (userProfile.role === 'cliente' && portalStage === 'contratado') {
      onNavigate('/portal');
    }
  }, [authLoading, userProfile, portalStage, onNavigate]);

  useEffect(() => {
    if (mode !== 'equipe' || userProfile) return;
    let active = true;
    void fetch('/api/admin/bootstrap-auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.canClaimFirstRun === 'boolean') {
          setBootstrapStatus(data);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [mode, userProfile]);

  const handleDownloadSupabaseGuidePdf = async () => {
    if (setupPdfBusy) return;
    setSetupPdfBusy(true);
    setLocalAuthNotice(null);
    try {
      const { exportSupabaseSetupGuidePdf } = await importModuleWithRetry(
        () => import('../utils/supabaseSetupGuidePdf'),
      );
      exportSupabaseSetupGuidePdf({
        appUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
        adminEmail: bootstrapStatus?.adminEmail || 'deivisonjoaquim@gmail.com',
      });
      setLocalAuthNotice('Guia passo a passo de configuração do Supabase baixado em PDF.');
    } catch {
      setLocalAuthNotice('Não foi possível gerar o PDF do guia neste momento.');
    } finally {
      setSetupPdfBusy(false);
    }
  };

  const handleProvisionalAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bootstrapStatus) return;
    setLocalAuthNotice(null);
    setCheckMsg(null);
    if (provisionalPassword.length < 8) {
      setLocalAuthNotice('A senha provisória de administrador deve ter pelo menos 8 caracteres.');
      return;
    }
    if (bootstrapStatus.canClaimFirstRun && provisionalPassword !== provisionalConfirm) {
      setLocalAuthNotice('A confirmação da senha provisória não confere.');
      return;
    }
    setProvisionalBusy(true);
    try {
      const profile = bootstrapStatus.canClaimFirstRun
        ? await claimProvisionalAdmin(provisionalPassword, provisionalConfirm)
        : await loginWithProvisionalAdmin(provisionalPassword);
      if (profile) {
        setProvisionalPassword('');
        setProvisionalConfirm('');
        onNavigate('/painel');
      } else {
        // Recarrega status caso outro usuário tenha concluído o 1º cadastro
        const refreshed = await fetch('/api/admin/bootstrap-auth/status')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (refreshed && typeof refreshed.canClaimFirstRun === 'boolean') {
          setBootstrapStatus(refreshed);
        }
      }
    } finally {
      setProvisionalBusy(false);
    }
  };

  const handleLogin = async () => {
    setSigningIn(true);
    setCheckMsg(null);
    setLocalAuthNotice(null);
    try {
      const profile = await loginWithGoogle();
      if (profile) {
        if ((profile.role === 'admin' || profile.role === 'consultor' || profile.role === 'assistente') && profile.status === 'ativo') {
          onNavigate('/painel');
        }
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalAuthNotice(null);
    setCheckMsg(null);
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLocalAuthNotice('Informe um endereço de e-mail válido.');
      return;
    }

    setSigningIn(true);
    try {
      if (authTab === 'reset') {
        const ok = await resetPasswordWithEmail(cleanEmail);
        if (ok) {
          setLocalAuthNotice('Enviamos um link de redefinição de senha para o seu e-mail. Verifique também a caixa de spam.');
          setAuthTab('login');
        }
        return;
      }

      if (passwordInput.length < 6) {
        setLocalAuthNotice('A senha deve ter pelo menos 6 caracteres.');
        return;
      }

      if (authTab === 'signup') {
        const res = await signUpWithEmail(cleanEmail, passwordInput, nameInput.trim() || undefined);
        if (res.requiresEmailConfirmation) {
          setLocalAuthNotice('Conta criada! Confirme o link enviado ao seu e-mail para liberar o acesso.');
          setAuthTab('login');
          return;
        }
        if (res.profile && (res.profile.role === 'admin' || res.profile.role === 'consultor' || res.profile.role === 'assistente') && res.profile.status === 'ativo') {
          onNavigate('/painel');
        }
        return;
      }

      const profile = await loginWithEmail(cleanEmail, passwordInput);
      if (profile && (profile.role === 'admin' || profile.role === 'consultor' || profile.role === 'assistente') && profile.status === 'ativo') {
        onNavigate('/painel');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleManualVerify = async () => {
    setCheckMsg(null);
    setManualChecking(true);
    try {
      const resolved = await refreshClientPortalAccess();
      if (resolved?.kind === 'active_paid') {
        onNavigate('/portal');
        return;
      }
      if (resolved?.kind === 'pending_release') {
        setCheckMsg('Seu cadastro foi localizado, mas o portal ainda consta como pendente de liberação na Área da Equipe.');
      } else {
        setCheckMsg('Nenhuma liberação ativa encontrada para este e-mail ainda. Confirme com o consultor o e-mail cadastrado.');
      }
    } finally {
      setManualChecking(false);
    }
  };

  if (authLoading) {
    return (
      <div className="py-20 flex items-center justify-center">
        <div className="text-sm text-slate-600 dark:text-slate-300">Verificando sessão autenticada...</div>
      </div>
    );
  }

  const handleDownloadBasicDiagnosticPdf = async (basic: BasicDiagnosticSummary) => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setCheckMsg(null);
    try {
      const latestLead = [...userLeads].sort((a, b) =>
        (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''),
      )[0];
      const { exportClientDiagnosticPdf } = await importModuleWithRetry(
        () => import('../utils/clientDiagnosticPdf'),
      );
      if (latestLead?.respostasTriagem) {
        const result = runDiagnosticEngine(
          latestLead.respostasTriagem,
          visaCategories,
          visaRequirements,
          legalSources,
          empresa,
        );
        await exportClientDiagnosticPdf({
          empresa,
          result,
          answers: latestLead.respostasTriagem,
          summary: buildBasicDiagnosticSummary(result, latestLead.respostasTriagem),
          protocolo: latestLead.id,
        });
      } else {
        await exportClientDiagnosticPdf({
          empresa,
          summary: basic,
          protocolo: latestLead?.id,
        });
      }
    } catch (err) {
      setCheckMsg(err instanceof Error ? err.message : 'Não foi possível gerar o PDF do diagnóstico.');
    } finally {
      setPdfBusy(false);
    }
  };

  const renderBasicDiagnosticCard = (basic: BasicDiagnosticSummary) => (
    <div className="text-left bg-[#FAF9F6] dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-2xl overflow-hidden space-y-0">
      <div className="bg-[#0B1F33] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E5C76B]">
            Resumo do Diagnóstico Gratuito
          </p>
          <h2 className="font-display text-xl font-bold text-white mt-1">{basic.subcategoriaNome}</h2>
          {basic.dataCalculo && (
            <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
              Realizado em {formatDateBR(basic.dataCalculo)}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">Viabilidade</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-[#E5C76B]">
            {basic.notaViabilidade}
            <span className="text-sm font-normal text-slate-300">/100</span>
          </p>
          <p className="text-xs font-medium text-slate-200">Confiança {basic.confianca}</p>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#0B1523] dark:text-slate-200 leading-relaxed flex-1 min-w-[220px]">{basic.resumoBasico}</p>
          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => void handleDownloadBasicDiagnosticPdf(basic)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C8A236] hover:bg-[#B89228] text-xs font-bold text-[#0B1523] dark:text-slate-100 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {pdfBusy ? 'Gerando PDF...' : 'Exportar Dossiê em PDF'}
          </button>
        </div>

        {basic.temAlertaCritico && basic.alertaGeral && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{basic.alertaGeral}</p>
          </div>
        )}

        <div className="bg-white dark:bg-[#11263D] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0B1F33] dark:text-white">
            <Lock className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
            Informações técnicas restritas à consultoria contratada
          </div>
          <ul className="space-y-1.5 text-xs text-[#4A5A6D] dark:text-slate-300">
            {basic.itensBloqueados.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-[#C8A236] font-bold">·</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {(['orientativa', 'completa'] as const).map((planKey) => {
            const plan = CONSULTANCY_PLANS[planKey];
            const isFull = planKey === 'completa';
            const waMsg = `Olá! Fiz o Diagnóstico Gratuito (${basic.subcategoriaNome} - ${basic.notaViabilidade}/100) com o e-mail ${userProfile?.email || ''} e tenho interesse na ${plan.nome}.`;
            return (
              <div
                key={plan.id}
                className={`rounded-xl p-4 border flex flex-col justify-between gap-3 ${
                  isFull
                    ? 'bg-[#0B1F33] text-white border-[#C8A236]/45'
                    : 'bg-white dark:bg-[#11263D] text-[#0B1F33] dark:text-white border-[#E5DFD2] dark:border-[#1C324B]'
                }`}
              >
                <div className="space-y-1.5">
                  <p className={`text-[11px] font-bold uppercase tracking-wider ${isFull ? 'text-[#E5C76B]' : 'text-[#8C6D14] dark:text-[#E5C76B]'}`}>
                    {plan.badgeLabel}
                  </p>
                  <h3 className="text-sm font-bold">{plan.nome}</h3>
                  <p className={`text-xs leading-relaxed ${isFull ? 'text-slate-300' : 'text-[#4A5A6D] dark:text-slate-300'}`}>
                    {plan.subtitulo}
                  </p>
                </div>
                <a
                  href={buildWhatsAppUrl(empresa.whatsapp, waMsg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    isFull
                      ? 'bg-[#C8A236] text-[#0B1523] dark:text-slate-100 hover:bg-[#B89228]'
                      : 'bg-[#0B1F33] dark:bg-[#1B3A5C] text-white hover:opacity-95'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Contratar {plan.nomeCurto}
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const isWideView =
    Boolean(userProfile) &&
    mode === 'cliente' &&
    (accessResolution?.kind === 'free_diagnostic_only' ||
      (accessResolution?.kind === 'pending_release' && Boolean(accessResolution.basicDiagnostic)));

  const brandShortName = empresa.nome_empresa.split('–')[0].trim();

  // Tela de entrada não autenticada: composição executiva em 2 colunas sem "ilha vazia"
  if (!userProfile) {
    const capabilities =
      mode === 'equipe'
        ? [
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
          ]
        : [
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
          ];

    return (
      <div className="py-12 lg:py-20 bg-[#F7F8FA] dark:bg-[#070B12]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Coluna Esquerda: Contexto institucional */}
              <div className="lg:col-span-5 bg-[#070E1C] text-white p-8 sm:p-10 flex flex-col justify-between gap-10">
                <div className="space-y-5">
                  {shouldUseInstitutionalMark(empresa.logoDarkUrl || empresa.logoUrl) ? (
                    <InstitutionalBrandMark tone="dark" size="header" />
                  ) : (
                    <BrandLogo
                      src={empresa.logoDarkUrl || empresa.logoUrl}
                      alt={empresa.nome_empresa}
                      brandShortName={brandShortName}
                      variant="dark"
                      imgClassName="h-12 w-auto max-w-[220px] object-contain"
                      fallbackNode={
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-white/10 dark:bg-[#0D1422]/10 text-[#C9A86A]">
                          <ShieldCheck className="w-5 h-5" />
                        </div>
                      }
                    />
                  )}
                  <div className="space-y-2.5 pt-2">
                    <p className="text-xs font-semibold tracking-[0.06em] text-[#C9A86A]">
                      {mode === 'equipe' ? 'Ambiente Interno Corporativo' : 'Ambiente Seguro · LGPD'}
                    </p>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight text-balance">
                      {mode === 'equipe' ? 'Painel da Equipe de Consultoria' : 'Portal do Cliente'}
                    </h1>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      {mode === 'equipe'
                        ? 'Acesso exclusivo para consultores e administradores autorizados da D&M Integra Chile.'
                        : 'Acompanhe exclusivamente sua assessoria de imigração (Visto SERMIG e RUT), envie documentos e acesse indicações curadas de parceiros de confiança.'}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-white/10 border-t border-white/10">
                  {capabilities.map((cap) => (
                    <div key={cap.num} className="py-4 first:pt-5 last:pb-0 flex items-start gap-3">
                      <span className="font-mono text-xs font-semibold text-[#C9A86A] tabular-nums mt-0.5 shrink-0">
                        {cap.num}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white">{cap.title}</p>
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{cap.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Coluna Direita: Autenticação Supabase (Google + E-mail/Senha) */}
              <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center">
                <div className="max-w-md mx-auto w-full space-y-5">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
                      {mode === 'equipe' ? 'Acesso Restrito' : 'Autenticação do Titular'}
                    </p>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white">
                      {mode === 'equipe' ? 'Entrar com conta corporativa' : 'Acesse seu processo'}
                    </h2>
                    <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                      {mode === 'equipe'
                        ? 'Entre com o e-mail corporativo previamente habilitado pela administração (Google ou e-mail e senha).'
                        : 'Entre com o mesmo e-mail utilizado no seu diagnóstico gratuito ou informado na contratação da consultoria.'}
                    </p>
                  </div>

                  {!isSupabaseReady && (
                    <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-900 dark:text-amber-100 leading-relaxed space-y-2.5">
                      {mode === 'equipe' ? (
                        <>
                          <p>
                            Banco de dados Supabase ainda não configurado neste ambiente. Defina{' '}
                            <code className="font-mono font-semibold">VITE_SUPABASE_URL</code> e{' '}
                            <code className="font-mono font-semibold">VITE_SUPABASE_ANON_KEY</code> para habilitar login corporativo e sincronização em nuvem.
                          </p>
                          <button
                            type="button"
                            disabled={setupPdfBusy}
                            onClick={() => void handleDownloadSupabaseGuidePdf()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-900 text-white hover:bg-amber-950 dark:bg-amber-500 dark:text-[#0B1628] dark:hover:bg-amber-400 text-[11px] font-semibold transition-colors disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {setupPdfBusy ? 'Gerando PDF...' : 'Baixar Passo a Passo em PDF'}
                          </button>
                        </>
                      ) : (
                        <>
                          O acesso ao Portal do Cliente está em configuração inicial neste ambiente. Tente novamente em instantes ou fale diretamente com nossa equipe.
                        </>
                      )}
                    </div>
                  )}

                  {mode === 'equipe' &&
                    bootstrapStatus &&
                    (bootstrapStatus.canClaimFirstRun || bootstrapStatus.canLoginWithPasscode) && (
                      <form
                        onSubmit={handleProvisionalAdminSubmit}
                        className="p-4 rounded-xl border border-[#0F3D91]/25 dark:border-[#60A5FA]/30 bg-[#F8FAFC] dark:bg-[#0B1628]/80 space-y-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <KeyRound className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                              {bootstrapStatus.canClaimFirstRun
                                ? 'Definir Senha Provisória de Administrador (1º Acesso)'
                                : 'Acesso Provisório de Administrador'}
                            </p>
                            <p className="text-[11px] text-[#4B5563] dark:text-slate-300 mt-0.5 leading-relaxed">
                              {bootstrapStatus.canClaimFirstRun
                                ? `Crie agora uma senha provisória (mín. 8 caracteres) para entrar imediatamente como ${bootstrapStatus.adminEmail} e acessar as configurações e o script SQL.`
                                : `Informe sua senha provisória de administrador (${bootstrapStatus.adminEmail}) para entrar no Painel Admin.`}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div>
                            <label
                              htmlFor="provisional-admin-password"
                              className="block text-[11px] font-semibold text-[#374151] dark:text-slate-300 mb-1"
                            >
                              {bootstrapStatus.canClaimFirstRun
                                ? 'Nova senha provisória (mín. 8 caracteres)'
                                : 'Senha provisória de administrador'}
                            </label>
                            <input
                              id="provisional-admin-password"
                              type="password"
                              required
                              minLength={8}
                              maxLength={128}
                              value={provisionalPassword}
                              onChange={(e) => setProvisionalPassword(e.target.value)}
                              placeholder="Digite a senha provisória"
                              autoComplete={bootstrapStatus.canClaimFirstRun ? 'new-password' : 'current-password'}
                              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#2C3F5E] bg-white dark:bg-[#0F172A] text-sm text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                            />
                          </div>

                          {bootstrapStatus.canClaimFirstRun && (
                            <div>
                              <label
                                htmlFor="provisional-admin-confirm"
                                className="block text-[11px] font-semibold text-[#374151] dark:text-slate-300 mb-1"
                              >
                                Confirmar senha provisória
                              </label>
                              <input
                                id="provisional-admin-confirm"
                                type="password"
                                required
                                minLength={8}
                                maxLength={128}
                                value={provisionalConfirm}
                                onChange={(e) => setProvisionalConfirm(e.target.value)}
                                placeholder="Repita a senha provisória"
                                autoComplete="new-password"
                                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#2C3F5E] bg-white dark:bg-[#0F172A] text-sm text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                              />
                            </div>
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={provisionalBusy}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D91] hover:bg-[#0B2E70] text-xs font-semibold text-white disabled:opacity-50 transition-colors"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          {provisionalBusy
                            ? 'Validando...'
                            : bootstrapStatus.canClaimFirstRun
                              ? 'Salvar senha provisória e entrar no Painel'
                              : 'Entrar no Painel com Senha Provisória'}
                        </button>
                      </form>
                    )}

                  {authError && (
                    <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/60 text-xs text-[#B91C1C] dark:text-red-300">
                      {authError}
                    </div>
                  )}

                  {localAuthNotice && (
                    <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200">
                      {localAuthNotice}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={signingIn || !isSupabaseReady}
                    onClick={handleLogin}
                    className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg text-sm font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] hover:bg-[#16233B] dark:bg-white dark:hover:bg-slate-200 disabled:opacity-50 transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    {signingIn ? 'Conectando...' : 'Continuar com Google'}
                  </button>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-[#E5E7EB] dark:border-[#1E293B]" />
                    <span className="shrink-0 px-3 text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                      ou com e-mail e senha
                    </span>
                    <div className="flex-grow border-t border-[#E5E7EB] dark:border-[#1E293B]" />
                  </div>

                  <div className="flex items-center gap-1 border-b border-[#E5E7EB] dark:border-[#1E293B]" role="tablist" aria-label="Modo de acesso por e-mail">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'login'}
                      onClick={() => {
                        setAuthTab('login');
                        setLocalAuthNotice(null);
                      }}
                      className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
                        authTab === 'login'
                          ? 'border-[#0F3D91] dark:border-[#60A5FA] text-[#0B1628] dark:text-white'
                          : 'border-transparent text-[#6B7280] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                      }`}
                    >
                      Entrar
                    </button>
                    {mode === 'cliente' && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={authTab === 'signup'}
                        onClick={() => {
                          setAuthTab('signup');
                          setLocalAuthNotice(null);
                        }}
                        className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
                          authTab === 'signup'
                            ? 'border-[#0F3D91] dark:border-[#60A5FA] text-[#0B1628] dark:text-white'
                            : 'border-transparent text-[#6B7280] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                        }`}
                      >
                        Criar conta
                      </button>
                    )}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'reset'}
                      onClick={() => {
                        setAuthTab('reset');
                        setLocalAuthNotice(null);
                      }}
                      className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
                        authTab === 'reset'
                          ? 'border-[#0F3D91] dark:border-[#60A5FA] text-[#0B1628] dark:text-white'
                          : 'border-transparent text-[#6B7280] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                      }`}
                    >
                      Recuperar senha
                    </button>
                  </div>

                  <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
                    {authTab === 'signup' && (
                      <div>
                        <label htmlFor="auth-nome" className="block text-xs font-semibold text-[#374151] dark:text-slate-300 mb-1">
                          Nome completo
                        </label>
                        <input
                          id="auth-nome"
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="Seu nome"
                          autoComplete="name"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#2C3F5E] bg-white dark:bg-[#0B1628] text-sm text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="auth-email" className="block text-xs font-semibold text-[#374151] dark:text-slate-300 mb-1">
                        E-mail
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder={mode === 'equipe' ? 'nome@empresa.com' : 'seu.email@exemplo.com'}
                        autoComplete="email"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#2C3F5E] bg-white dark:bg-[#0B1628] text-sm text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                      />
                    </div>

                    {authTab !== 'reset' && (
                      <div>
                        <label htmlFor="auth-password" className="block text-xs font-semibold text-[#374151] dark:text-slate-300 mb-1">
                          Senha
                        </label>
                        <input
                          id="auth-password"
                          type="password"
                          required
                          minLength={6}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                          className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#2C3F5E] bg-white dark:bg-[#0B1628] text-sm text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={signingIn || !isSupabaseReady}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#0B1628] dark:border-slate-500 text-sm font-semibold text-[#0B1628] dark:text-white hover:bg-slate-50 dark:hover:bg-[#16233B] disabled:opacity-50 transition-colors"
                    >
                      {authTab === 'signup' ? (
                        <>
                          <UserPlus className="w-4 h-4" />
                          {signingIn ? 'Criando conta...' : 'Criar conta com E-mail'}
                        </>
                      ) : authTab === 'reset' ? (
                        <>
                          <KeyRound className="w-4 h-4" />
                          {signingIn ? 'Enviando link...' : 'Enviar link de recuperação'}
                        </>
                      ) : (
                        <>
                          <Mail className="w-4 h-4" />
                          {signingIn ? 'Entrando...' : 'Entrar com E-mail e Senha'}
                        </>
                      )}
                    </button>
                  </form>

                  <p className="text-xs text-[#6B7280] dark:text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                    {mode === 'equipe'
                      ? 'Sessão protegida via Supabase Auth (Google OAuth ou E-mail e Senha).'
                      : 'Sessão protegida com autenticação segura (Google ou E-mail e Senha).'}
                  </p>

                  <div className="pt-5 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 text-xs">
                    {mode === 'cliente' ? (
                      <>
                        <span className="text-[#4B5563] dark:text-slate-400">Ainda não fez sua avaliação inicial?</span>
                        <button
                          type="button"
                          onClick={() => onNavigate('/diagnostico')}
                          className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                        >
                          Fazer Diagnóstico Gratuito
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-[#4B5563] dark:text-slate-400">É cliente da consultoria?</span>
                        <button
                          type="button"
                          onClick={() => onNavigate('/acompanhar')}
                          className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                        >
                          Ir para Portal do Cliente
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-12 lg:py-16 bg-[var(--color-bg)]">
      <div className={`${isWideView ? 'max-w-3xl' : 'max-w-xl'} mx-auto px-4 sm:px-6`}>
        <div className="bg-[var(--color-surface)] border border-[#E2E8F0] dark:border-[#1E293B] card-radius overflow-hidden">
          <BrandRibbon className="h-[2.5px] w-full" />
          <div className="p-6 sm:p-8 text-center space-y-5">
          {shouldUseInstitutionalMark(isDark ? (empresa.logoDarkUrl || empresa.logoUrl) : empresa.logoUrl) ? (
            <div className="flex justify-center">
              <InstitutionalBrandMark tone="auto" size="header" />
            </div>
          ) : (
            <BrandLogo
              src={isDark ? (empresa.logoDarkUrl || empresa.logoUrl) : empresa.logoUrl}
              alt={empresa.nome_empresa}
              brandShortName={brandShortName}
              variant={isDark ? 'dark' : 'light'}
              imgClassName="h-12 w-auto max-w-[240px] object-contain mx-auto"
              fallbackNode={
                <div className="w-12 h-12 btn-radius mx-auto flex items-center justify-center text-white bg-[#090F1A]">
                  <ShieldCheck className="w-6 h-6 text-[#34D399]" />
                </div>
              }
            />
          )}

          <h1 className="font-display text-2xl font-bold text-[#090F1A] dark:text-white">
            {mode === 'equipe' ? 'Área da Equipe — Acesso Restrito' : 'Portal do Cliente'}
          </h1>

          {accessResolution?.kind === 'inactive' || userProfile.status === 'inativo' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-200 text-sm flex items-start gap-2.5 text-left">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Acesso desativado</p>
                  <p className="text-xs mt-1">
                    {accessResolution?.kind === 'inactive'
                      ? accessResolution.reason
                      : `Sua conta (${userProfile.email}) está inativa no momento. Entre em contato com nossa equipe.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
              >
                Sair desta conta
              </button>
            </div>
          ) : mode === 'equipe' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-amber-950 dark:text-amber-100 text-sm flex items-start gap-2.5 text-left">
                <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Conta sem permissão de equipe</p>
                  <p className="text-xs mt-1 leading-relaxed">
                    A conta <strong>{userProfile.email}</strong> está cadastrada como cliente. Se você faz parte da equipe, entre com seu e-mail corporativo autorizado ou solicite ao administrador a alteração de perfil.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/acompanhar')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#0B1523]"
                  style={{ backgroundColor: isDark ? 'var(--color-accent)' : 'var(--color-primary)' }}
                >
                  Ir para Portal do Cliente
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
                >
                  Trocar conta
                </button>
              </div>
            </div>
          ) : checkingAccess ? (
            <div className="py-6 text-sm text-slate-600 dark:text-slate-300 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Verificando liberação do seu Portal do Cliente...
            </div>
          ) : accessResolution?.kind === 'free_diagnostic_only' ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#11263D] border border-slate-200 dark:border-[#1C324B] text-slate-800 dark:text-slate-200 text-xs flex flex-wrap items-center justify-between gap-3 text-left">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#1E7E34] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Acesso Diagnóstico Gratuito — {userProfile.email}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      Usuários do diagnóstico gratuito visualizam apenas as informações básicas abaixo. Ao contratar a consultoria, seu portal completo é liberado aqui.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleManualVerify()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#243E5C] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#16304C] whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Já contratei — verificar
                </button>
              </div>

              {checkMsg && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-900 dark:text-amber-100 text-left">
                  {checkMsg}
                </div>
              )}

              {renderBasicDiagnosticCard(accessResolution.basicDiagnostic)}

              <div className="text-left">
                <ProfileIdentityDocumentsCard userProfile={userProfile} compact />
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/diagnostico')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
                >
                  Refazer Diagnóstico
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
                >
                  Trocar conta
                </button>
              </div>
            </div>
          ) : accessResolution?.kind === 'pending_release' ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-amber-950 dark:text-amber-100 text-sm flex items-start gap-2.5 text-left">
                <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">Portal aguardando liberação da equipe</p>
                  <p className="text-xs leading-relaxed">
                    Olá, <strong>{accessResolution.client.nomeCompleto}</strong> ({userProfile.email}). Seu cadastro na modalidade{' '}
                    <strong>{CONSULTANCY_PLANS[accessResolution.requestedModality].nome}</strong> foi localizado e aguarda a confirmação da liberação pelo consultor.
                  </p>
                </div>
              </div>

              {checkMsg && (
                <div className="p-3 rounded-lg bg-slate-100 dark:bg-[#11263D] border border-slate-200 dark:border-[#1C324B] text-xs text-slate-700 dark:text-slate-200 text-left">
                  {checkMsg}
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleManualVerify()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold text-white dark:text-[#0B1523] whitespace-nowrap"
                  style={{ backgroundColor: isDark ? 'var(--color-accent)' : 'var(--color-primary)' }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Verificar liberação agora
                </button>
                <a
                  href={buildWhatsAppUrl(
                    empresa.whatsapp,
                    `Olá! Já estou logado com ${userProfile.email} no portal e gostaria de confirmar a liberação do meu acesso.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1E7E34] text-white text-xs font-semibold whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Falar no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={logout}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
                >
                  Trocar conta
                </button>
              </div>

              {accessResolution.basicDiagnostic && renderBasicDiagnosticCard(accessResolution.basicDiagnostic)}

              <div className="text-left">
                <ProfileIdentityDocumentsCard userProfile={userProfile} compact />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-amber-950 dark:text-amber-100 text-sm flex items-start gap-2.5 text-left">
                <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Cadastro ainda não localizado</p>
                  <p className="text-xs mt-1 leading-relaxed">
                    Olá, {userProfile.nome} ({userProfile.email}). Ainda não encontramos um diagnóstico ou contrato vinculado a este e-mail. Faça seu diagnóstico gratuito ou confirme com o consultor o e-mail informado na contratação.
                  </p>
                </div>
              </div>

              {checkMsg && (
                <div className="p-3 rounded-lg bg-slate-100 dark:bg-[#11263D] border border-slate-200 dark:border-[#1C324B] text-xs text-slate-700 dark:text-slate-200 text-left">
                  {checkMsg}
                </div>
              )}

              <div className="text-left">
                <ProfileIdentityDocumentsCard userProfile={userProfile} compact />
              </div>

              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleManualVerify()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Verificar novamente
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/diagnostico')}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#0B1523]"
                  style={{ backgroundColor: isDark ? 'var(--color-accent)' : 'var(--color-primary)' }}
                >
                  Fazer Diagnóstico Gratuito
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
                >
                  Trocar conta
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
