import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  evaluatePasswordStrength,
  validateClientLoginInput,
  validateClientSignupInput,
  validatePasswordResetEmail,
} from '../utils/clientEmailAuth';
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
import {
  readRedirectTargetFromLocation,
  resolvePostLoginDestination,
} from '../utils/authRedirect';

interface AuthGatePageProps {
  mode: 'cliente' | 'equipe';
  onNavigate: (path: string) => void;
}

export const AuthGatePage: React.FC<AuthGatePageProps> = ({ mode, onNavigate }) => {
  const {
    firebaseUser,
    userProfile,
    authLoading,
    authError,
    needsEmailVerification,
    pendingVerificationEmail,
    portalLeads,
    portalAccess,
    portalStage,
    portalAccessLoading,
    empresa,
    visaCategories,
    visaRequirements,
    legalSources,
    loginWithGoogle,
    loginWithGoogleRedirect,
    registerClientWithEmail,
    loginWithEmail,
    sendClientPasswordReset,
    resendVerificationEmail,
    checkEmailVerification,
    clearAuthError,
    logout,
    refreshUserProfile,
    refreshClientPortalAccess,
  } = useApp();
  const { isDark } = useTheme();
  const [signingIn, setSigningIn] = useState(false);
  const [staffEmailOpen, setStaffEmailOpen] = useState(false);
  const [staffResetMode, setStaffResetMode] = useState(false);
  const [recheckingStaff, setRecheckingStaff] = useState(false);
  const [manualChecking, setManualChecking] = useState(false);
  const isEmbeddedIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();
  const [checkMsg, setCheckMsg] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  // Fluxo de acesso e cadastro sem conta Google (E-mail e Senha) para o Portal do Cliente
  const [clientAuthTab, setClientAuthTab] = useState<'login' | 'signup' | 'reset'>('signup');
  const [signupNome, setSignupNome] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [lgpdAccepted, setLgpdAccepted] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [emailFormBusy, setEmailFormBusy] = useState(false);
  const [emailFormError, setEmailFormError] = useState<string | null>(null);
  const [emailFormSuccess, setEmailFormSuccess] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);

  const checkingAccess = portalAccessLoading || manualChecking;
  const userLeads = portalLeads;
  const accessResolution = portalAccess;
  const passwordStrength = evaluatePasswordStrength(passwordInput);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldownSec]);

  const pendingRedirectTarget = readRedirectTargetFromLocation();

  // Transição centralizada pelo AppContext: respeita ?redirect= interno validado; caso contrário equipe -> /painel e cliente -> /portal
  useEffect(() => {
    if (authLoading || !userProfile) return;
    if (userProfile.role === 'admin' || userProfile.role === 'consultor' || userProfile.role === 'assistente') {
      if (userProfile.status === 'ativo') {
        onNavigate(resolvePostLoginDestination(userProfile.role, pendingRedirectTarget));
      }
      return;
    }
    if (userProfile.role === 'cliente' && portalStage === 'contratado') {
      onNavigate(resolvePostLoginDestination(userProfile.role, pendingRedirectTarget));
    }
  }, [authLoading, userProfile, portalStage, pendingRedirectTarget, onNavigate]);

  const switchClientAuthTab = (nextTab: 'login' | 'signup' | 'reset') => {
    setClientAuthTab(nextTab);
    setEmailFormError(null);
    setEmailFormSuccess(null);
    clearAuthError();
  };

  const handleLogin = async () => {
    setSigningIn(true);
    setCheckMsg(null);
    setEmailFormError(null);
    setEmailFormSuccess(null);
    try {
      const profile = await loginWithGoogle();
      if (profile) {
        if ((profile.role === 'admin' || profile.role === 'consultor' || profile.role === 'assistente') && profile.status === 'ativo') {
          onNavigate(resolvePostLoginDestination(profile.role, pendingRedirectTarget));
        }
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSwitchGoogleAccount = async () => {
    setSigningIn(true);
    setCheckMsg(null);
    setEmailFormError(null);
    setEmailFormSuccess(null);
    try {
      await logout();
      const profile = await loginWithGoogle();
      if (profile && (profile.role === 'admin' || profile.role === 'consultor' || profile.role === 'assistente') && profile.status === 'ativo') {
        onNavigate(resolvePostLoginDestination(profile.role, pendingRedirectTarget));
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleRecheckStaffProfile = async () => {
    setRecheckingStaff(true);
    setCheckMsg(null);
    try {
      await refreshUserProfile();
    } finally {
      setRecheckingStaff(false);
    }
  };

  const handleEmailSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailFormError(null);
    setEmailFormSuccess(null);
    clearAuthError();

    const check = validateClientSignupInput({
      nome: signupNome,
      email: emailInput,
      password: passwordInput,
      confirmPassword: confirmPasswordInput,
      lgpdAceito: lgpdAccepted,
    });
    if (!check.valid || !check.normalized) {
      setEmailFormError(check.error || 'Verifique os campos informados.');
      return;
    }

    setEmailFormBusy(true);
    try {
      const res = await registerClientWithEmail(check.normalized);
      if (!res.ok) {
        setEmailFormError(res.error || 'Não foi possível concluir seu cadastro.');
        return;
      }
      if (res.needsVerification) {
        setResendCooldownSec(45);
        setPasswordInput('');
        setConfirmPasswordInput('');
      }
    } finally {
      setEmailFormBusy(false);
    }
  };

  const handleEmailLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailFormError(null);
    setEmailFormSuccess(null);
    clearAuthError();

    const check = validateClientLoginInput({
      email: emailInput,
      password: passwordInput,
    });
    if (!check.valid || !check.normalized) {
      setEmailFormError(check.error || 'Verifique seu e-mail e senha.');
      return;
    }

    setEmailFormBusy(true);
    try {
      const res = await loginWithEmail(check.normalized);
      if (!res.ok) {
        setEmailFormError(res.error || 'Não foi possível entrar.');
        return;
      }
      if (
        res.profile &&
        (res.profile.role === 'admin' || res.profile.role === 'consultor' || res.profile.role === 'assistente') &&
        res.profile.status === 'ativo'
      ) {
        onNavigate(resolvePostLoginDestination(res.profile.role, pendingRedirectTarget));
      }
    } finally {
      setEmailFormBusy(false);
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailFormError(null);
    setEmailFormSuccess(null);
    clearAuthError();

    const check = validatePasswordResetEmail(emailInput);
    if (!check.valid || !check.normalized) {
      setEmailFormError(check.error || 'Informe um e-mail válido.');
      return;
    }

    setEmailFormBusy(true);
    try {
      const res = await sendClientPasswordReset(check.normalized.email);
      if (!res.ok) {
        setEmailFormError(res.error || 'Não foi possível enviar o link de recuperação.');
        return;
      }
      setEmailFormSuccess(
        `Enviamos um link de redefinição de senha para ${check.normalized.email}. Confira sua caixa de entrada e o spam.`,
      );
    } finally {
      setEmailFormBusy(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    setVerifyBusy(true);
    setEmailFormError(null);
    setEmailFormSuccess(null);
    try {
      const res = await checkEmailVerification();
      if (res.error) {
        setEmailFormError(res.error);
        return;
      }
      if (!res.verified) {
        setEmailFormError(
          'Ainda não detectamos a confirmação do seu e-mail. Abra o link enviado na sua caixa de entrada (ou spam) e clique novamente.',
        );
      }
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldownSec > 0 || verifyBusy) return;
    setVerifyBusy(true);
    setEmailFormError(null);
    setEmailFormSuccess(null);
    try {
      const res = await resendVerificationEmail();
      if (!res.ok) {
        setEmailFormError(res.error || 'Não foi possível reenviar o e-mail de confirmação.');
        return;
      }
      setResendCooldownSec(60);
      setEmailFormSuccess('Novo link de confirmação enviado! Verifique sua caixa de entrada e a pasta de spam.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleManualVerify = async () => {
    setCheckMsg(null);
    setManualChecking(true);
    try {
      const resolved = await refreshClientPortalAccess();
      if (resolved?.kind === 'active_paid') {
        onNavigate(resolvePostLoginDestination('cliente', pendingRedirectTarget));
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

              {/* Coluna Direita: Autenticação Google ou Cadastro por E-mail e Senha */}
              <div className="lg:col-span-7 p-8 sm:p-11 flex flex-col justify-center">
                <div className="max-w-md mx-auto w-full space-y-5">
                  {mode === 'cliente' && needsEmailVerification ? (
                    <div data-testid="client-email-verification-card" className="space-y-5">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#E5C77B] flex items-center gap-1.5">
                          <MailCheck className="w-4 h-4 shrink-0" />
                          Confirmação de E-mail Obrigatória
                        </p>
                        <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white">
                          Confirme seu e-mail para liberar seu acesso
                        </h2>
                        <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                          Enviamos um link de confirmação para{' '}
                          <strong className="text-[#0B1628] dark:text-white">
                            {pendingVerificationEmail || emailInput}
                          </strong>
                          . Abra seu e-mail (verifique também a caixa de spam), clique no link de validação e depois confirme abaixo.
                        </p>
                      </div>

                      {emailFormError && (
                        <div
                          role="alert"
                          className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/60 text-xs text-[#B91C1C] dark:text-red-300"
                        >
                          {emailFormError}
                        </div>
                      )}

                      {emailFormSuccess && (
                        <div
                          role="status"
                          className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200"
                        >
                          {emailFormSuccess}
                        </div>
                      )}

                      <div className="space-y-2.5">
                        <button
                          type="button"
                          disabled={verifyBusy}
                          data-testid="verify-email-confirm-btn"
                          onClick={() => void handleCheckEmailVerified()}
                          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] disabled:opacity-50 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {verifyBusy ? 'Verificando confirmação...' : 'Já confirmei meu e-mail — entrar agora'}
                        </button>

                        <button
                          type="button"
                          disabled={verifyBusy || resendCooldownSec > 0}
                          data-testid="verify-email-resend-btn"
                          onClick={() => void handleResendVerification()}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] hover:bg-slate-50 dark:hover:bg-[#1A2842] text-xs font-semibold text-[#0B1628] dark:text-slate-100 disabled:opacity-50 transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          {resendCooldownSec > 0
                            ? `Reenviar e-mail em ${resendCooldownSec}s`
                            : 'Reenviar e-mail de confirmação'}
                        </button>
                      </div>

                      <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#4B5563] dark:text-slate-400">Cadastrou o e-mail errado?</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEmailFormError(null);
                            setEmailFormSuccess(null);
                            void logout();
                          }}
                          className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                        >
                          Sair e usar outro e-mail
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
                          {mode === 'equipe' ? 'Acesso Restrito' : 'Autenticação do Titular'}
                        </p>
                        <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white">
                          {mode === 'equipe' ? 'Entrar com conta corporativa' : 'Acesse seu processo'}
                        </h2>
                        <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                          {mode === 'equipe'
                            ? 'Entre com a conta Google corporativa previamente habilitada pela administração.'
                            : 'Entre em 1 clique com Google ou faça seu cadastro com e-mail e senha para usar o Portal do Cliente.'}
                        </p>
                      </div>

                      {(emailFormError || authError) && (
                        <div
                          role="alert"
                          data-testid="auth-gate-error"
                          className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/60 text-xs text-[#B91C1C] dark:text-red-300"
                        >
                          {emailFormError || authError}
                        </div>
                      )}

                      {emailFormSuccess && (
                        <div
                          role="status"
                          data-testid="auth-gate-success"
                          className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200"
                        >
                          {emailFormSuccess}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={signingIn || emailFormBusy}
                        data-testid="auth-google-btn"
                        onClick={handleLogin}
                        className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg text-sm font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] hover:bg-[#16233B] dark:bg-white dark:hover:bg-slate-200 disabled:opacity-50 transition-colors"
                      >
                        <LogIn className="w-4 h-4" />
                        {signingIn ? 'Conectando...' : 'Continuar com Google'}
                      </button>

                      {mode === 'equipe' && !isEmbeddedIframe && (
                        <button
                          type="button"
                          disabled={signingIn || emailFormBusy}
                          data-testid="auth-google-redirect-btn"
                          onClick={() => void loginWithGoogleRedirect()}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] hover:bg-slate-50 dark:hover:bg-[#1A2842] text-xs font-semibold text-[#0B1628] dark:text-slate-100 disabled:opacity-50 transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Pop-up bloqueado? Entrar por redirecionamento Google
                        </button>
                      )}

                      {mode === 'equipe' && isEmbeddedIframe && authError && authError.toLowerCase().includes('pop-up') && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/50 rounded-lg p-3 leading-relaxed">
                          Dica: como o sistema está em janela incorporada, libere pop-ups para este endereço ou abra a aplicação em uma nova aba do navegador para concluir o login Google.
                        </p>
                      )}

                      {mode === 'equipe' && firebaseUser && !userProfile && (
                        <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 space-y-2.5 text-xs text-amber-950 dark:text-amber-100">
                          <p className="font-semibold">
                            Sessão Google detectada ({firebaseUser.email || 'conta autenticada'}), mas o perfil da equipe ainda não foi sincronizado.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={recheckingStaff}
                              onClick={() => void handleRecheckStaffProfile()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B1628] text-white dark:bg-[#E5C77B] dark:text-[#070E1C] font-semibold disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${recheckingStaff ? 'animate-spin' : ''}`} />
                              {recheckingStaff ? 'Sincronizando...' : 'Sincronizar sessão agora'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void logout()}
                              className="px-3 py-1.5 rounded-md border border-amber-300 dark:border-amber-700 font-semibold"
                            >
                              Sair desta conta
                            </button>
                          </div>
                        </div>
                      )}

                      {mode === 'equipe' && (
                        <div className="pt-1 space-y-3">
                          <button
                            type="button"
                            data-testid="staff-email-toggle-btn"
                            onClick={() => {
                              setStaffEmailOpen((prev) => !prev);
                              setStaffResetMode(false);
                              setEmailFormError(null);
                              setEmailFormSuccess(null);
                              clearAuthError();
                            }}
                            className="w-full text-center text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                          >
                            {staffEmailOpen
                              ? 'Ocultar entrada com e-mail e senha'
                              : 'Entrar com e-mail e senha corporativo'}
                          </button>

                          {staffEmailOpen && !staffResetMode && (
                            <form
                              onSubmit={handleEmailLoginSubmit}
                              className="space-y-3 pt-1 border-t border-[#E5E7EB] dark:border-[#1E293B]"
                              data-testid="staff-email-login-form"
                              noValidate
                            >
                              <div className="space-y-1">
                                <label
                                  htmlFor="staff-login-email"
                                  className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                >
                                  E-mail corporativo
                                </label>
                                <input
                                  id="staff-login-email"
                                  data-testid="staff-login-email"
                                  type="email"
                                  required
                                  autoComplete="email"
                                  value={emailInput}
                                  onChange={(e) => setEmailInput(e.target.value)}
                                  placeholder="nome@empresa.com"
                                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <label
                                    htmlFor="staff-login-password"
                                    className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                  >
                                    Senha
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStaffResetMode(true);
                                      setEmailFormError(null);
                                      setEmailFormSuccess(null);
                                    }}
                                    className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                                  >
                                    Esqueci minha senha
                                  </button>
                                </div>
                                <div className="relative">
                                  <input
                                    id="staff-login-password"
                                    data-testid="staff-login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="current-password"
                                    value={passwordInput}
                                    onChange={(e) => setPasswordInput(e.target.value)}
                                    placeholder="Digite sua senha"
                                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                  >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                  </button>
                                </div>
                              </div>

                              <button
                                type="submit"
                                disabled={emailFormBusy || signingIn}
                                data-testid="staff-login-submit-btn"
                                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] disabled:opacity-50 transition-colors"
                              >
                                <LogIn className="w-4 h-4" />
                                {emailFormBusy ? 'Entrando...' : 'Entrar no Painel da Equipe'}
                              </button>
                            </form>
                          )}

                          {staffEmailOpen && staffResetMode && (
                            <form
                              onSubmit={handlePasswordResetSubmit}
                              className="space-y-3 pt-1 border-t border-[#E5E7EB] dark:border-[#1E293B]"
                              noValidate
                            >
                              <div className="space-y-1">
                                <label
                                  htmlFor="staff-reset-email"
                                  className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                >
                                  E-mail da conta corporativa
                                </label>
                                <input
                                  id="staff-reset-email"
                                  type="email"
                                  required
                                  autoComplete="email"
                                  value={emailInput}
                                  onChange={(e) => setEmailInput(e.target.value)}
                                  placeholder="nome@empresa.com"
                                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                />
                              </div>
                              <button
                                type="submit"
                                disabled={emailFormBusy}
                                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] disabled:opacity-50 transition-colors"
                              >
                                <KeyRound className="w-4 h-4" />
                                {emailFormBusy ? 'Enviando link...' : 'Enviar link de redefinição'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setStaffResetMode(false)}
                                className="w-full text-center text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                              >
                                Voltar para login com senha
                              </button>
                            </form>
                          )}
                        </div>
                      )}

                      {mode === 'cliente' && (
                        <div className="space-y-4 pt-1">
                          <div className="relative flex items-center">
                            <div className="flex-grow border-t border-[#E5E7EB] dark:border-[#1E2E47]" />
                            <span className="px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-slate-400">
                              Não usa Google? Use e-mail e senha
                            </span>
                            <div className="flex-grow border-t border-[#E5E7EB] dark:border-[#1E2E47]" />
                          </div>

                          {/* Alternância entre Criar cadastro e Entrar com e-mail */}
                          <div
                            role="tablist"
                            aria-label="Acesso por e-mail e senha"
                            className="grid grid-cols-2 border-b border-[#E5E7EB] dark:border-[#1E2E47]"
                          >
                            <button
                              type="button"
                              role="tab"
                              data-testid="auth-tab-signup"
                              aria-selected={clientAuthTab === 'signup'}
                              onClick={() => switchClientAuthTab('signup')}
                              className={`pb-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                                clientAuthTab === 'signup'
                                  ? 'border-[#0F3D91] dark:border-[#E5C77B] text-[#0B1628] dark:text-[#E5C77B]'
                                  : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-slate-200'
                              }`}
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              Criar cadastro
                            </button>
                            <button
                              type="button"
                              role="tab"
                              data-testid="auth-tab-login"
                              aria-selected={clientAuthTab === 'login' || clientAuthTab === 'reset'}
                              onClick={() => switchClientAuthTab('login')}
                              className={`pb-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                                clientAuthTab === 'login' || clientAuthTab === 'reset'
                                  ? 'border-[#0F3D91] dark:border-[#E5C77B] text-[#0B1628] dark:text-[#E5C77B]'
                                  : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-slate-200'
                              }`}
                            >
                              <Mail className="w-3.5 h-3.5" />
                              Já tenho cadastro
                            </button>
                          </div>

                          {clientAuthTab === 'signup' && (
                            <form
                              onSubmit={handleEmailSignupSubmit}
                              className="space-y-3.5"
                              data-testid="client-email-signup-form"
                              noValidate
                            >
                              <div className="space-y-1">
                                <label
                                  htmlFor="portal-signup-nome"
                                  className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                >
                                  Nome completo *
                                </label>
                                <input
                                  id="portal-signup-nome"
                                  data-testid="portal-signup-nome"
                                  type="text"
                                  required
                                  autoComplete="name"
                                  value={signupNome}
                                  onChange={(e) => setSignupNome(e.target.value)}
                                  placeholder="Ex.: Mariana Oliveira"
                                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                />
                              </div>

                              <div className="space-y-1">
                                <label
                                  htmlFor="portal-signup-email"
                                  className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                >
                                  E-mail *
                                </label>
                                <input
                                  id="portal-signup-email"
                                  data-testid="portal-signup-email"
                                  type="email"
                                  required
                                  autoComplete="email"
                                  value={emailInput}
                                  onChange={(e) => setEmailInput(e.target.value)}
                                  placeholder="voce@email.com"
                                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                />
                                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                                  Aceita qualquer e-mail (Outlook, Hotmail, iCloud, Yahoo ou corporativo). Acesso imediato ao cadastrar — não depende de e-mail de confirmação.
                                </p>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <label
                                    htmlFor="portal-signup-password"
                                    className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                  >
                                    Criar senha *
                                  </label>
                                  <div className="relative">
                                    <input
                                      id="portal-signup-password"
                                      data-testid="portal-signup-password"
                                      type={showPassword ? 'text' : 'password'}
                                      required
                                      autoComplete="new-password"
                                      value={passwordInput}
                                      onChange={(e) => setPasswordInput(e.target.value)}
                                      placeholder="Mín. 6 caracteres"
                                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowPassword((prev) => !prev)}
                                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    >
                                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <label
                                    htmlFor="portal-signup-confirm"
                                    className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                  >
                                    Confirmar senha *
                                  </label>
                                  <input
                                    id="portal-signup-confirm"
                                    data-testid="portal-signup-confirm"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="new-password"
                                    value={confirmPasswordInput}
                                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                                    placeholder="Repita a senha"
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                  />
                                </div>
                              </div>

                              {passwordInput.length > 0 && (
                                <div className="space-y-1">
                                  <div className="grid grid-cols-4 gap-1.5">
                                    {[1, 2, 3, 4].map((step) => (
                                      <div
                                        key={step}
                                        className={`h-1 rounded-full transition-colors ${
                                          passwordStrength.score >= step
                                            ? passwordStrength.score >= 3
                                              ? 'bg-emerald-500'
                                              : passwordStrength.score === 2
                                                ? 'bg-amber-500'
                                                : 'bg-rose-500'
                                            : 'bg-slate-200 dark:bg-slate-700'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                                    Força da senha: <span className="font-medium text-[#0B1628] dark:text-slate-200">{passwordStrength.label}</span>
                                  </p>
                                </div>
                              )}

                              <label className="flex items-start gap-2 text-xs text-[#4B5563] dark:text-slate-300 cursor-pointer pt-0.5">
                                <input
                                  type="checkbox"
                                  data-testid="portal-signup-lgpd"
                                  checked={lgpdAccepted}
                                  onChange={(e) => setLgpdAccepted(e.target.checked)}
                                  className="mt-0.5 rounded accent-[#0F3D91] dark:accent-[#E5C77B]"
                                />
                                <span className="leading-relaxed">
                                  Concordo com o tratamento seguro dos meus dados conforme a LGPD para acesso ao Portal do Cliente.
                                </span>
                              </label>

                              <button
                                type="submit"
                                disabled={emailFormBusy || signingIn}
                                data-testid="portal-signup-submit-btn"
                                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] disabled:opacity-50 transition-colors"
                              >
                                <UserPlus className="w-4 h-4" />
                                {emailFormBusy ? 'Criando sua conta...' : 'Criar conta no Portal do Cliente'}
                              </button>
                            </form>
                          )}

                          {clientAuthTab === 'login' && (
                            <form
                              onSubmit={handleEmailLoginSubmit}
                              className="space-y-3.5"
                              data-testid="client-email-login-form"
                              noValidate
                            >
                              <div className="space-y-1">
                                <label
                                  htmlFor="portal-login-email"
                                  className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                >
                                  E-mail cadastrado
                                </label>
                                <input
                                  id="portal-login-email"
                                  data-testid="portal-login-email"
                                  type="email"
                                  required
                                  autoComplete="email"
                                  value={emailInput}
                                  onChange={(e) => setEmailInput(e.target.value)}
                                  placeholder="voce@email.com"
                                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <label
                                    htmlFor="portal-login-password"
                                    className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                  >
                                    Senha
                                  </label>
                                  <button
                                    type="button"
                                    data-testid="portal-forgot-password-btn"
                                    onClick={() => switchClientAuthTab('reset')}
                                    className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                                  >
                                    Esqueci minha senha
                                  </button>
                                </div>
                                <div className="relative">
                                  <input
                                    id="portal-login-password"
                                    data-testid="portal-login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="current-password"
                                    value={passwordInput}
                                    onChange={(e) => setPasswordInput(e.target.value)}
                                    placeholder="Digite sua senha"
                                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                  >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                  </button>
                                </div>
                              </div>

                              <button
                                type="submit"
                                disabled={emailFormBusy || signingIn}
                                data-testid="portal-login-submit-btn"
                                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] disabled:opacity-50 transition-colors"
                              >
                                <LogIn className="w-4 h-4" />
                                {emailFormBusy ? 'Entrando...' : 'Entrar com e-mail e senha'}
                              </button>
                            </form>
                          )}

                          {clientAuthTab === 'reset' && (
                            <form
                              onSubmit={handlePasswordResetSubmit}
                              className="space-y-3.5"
                              data-testid="client-password-reset-form"
                              noValidate
                            >
                              <div className="space-y-1">
                                <label
                                  htmlFor="portal-reset-email"
                                  className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                                >
                                  E-mail da sua conta
                                </label>
                                <input
                                  id="portal-reset-email"
                                  data-testid="portal-reset-email"
                                  type="email"
                                  required
                                  autoComplete="email"
                                  value={emailInput}
                                  onChange={(e) => setEmailInput(e.target.value)}
                                  placeholder="voce@email.com"
                                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                                />
                                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                                  Enviaremos um link seguro para você criar uma nova senha.
                                </p>
                              </div>

                              <button
                                type="submit"
                                disabled={emailFormBusy}
                                data-testid="portal-reset-submit-btn"
                                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] disabled:opacity-50 transition-colors"
                              >
                                <KeyRound className="w-4 h-4" />
                                {emailFormBusy ? 'Enviando link...' : 'Enviar link de recuperação'}
                              </button>

                              <button
                                type="button"
                                onClick={() => switchClientAuthTab('login')}
                                className="w-full text-center text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                              >
                                Voltar para entrar com e-mail e senha
                              </button>
                            </form>
                          )}
                        </div>
                      )}

                      <p className="text-xs text-[#6B7280] dark:text-slate-400 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                        {mode === 'equipe'
                          ? 'Sessão protegida via Firebase Authentication (Google OAuth).'
                          : 'Sessão criptografada via Firebase Authentication com validação de e-mail.'}
                      </p>

                      <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 text-xs">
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
                    </>
                  )}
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
            (userProfile.role === 'admin' || userProfile.role === 'consultor' || userProfile.role === 'assistente') &&
            userProfile.status === 'ativo' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-emerald-950 dark:text-emerald-100 text-sm flex items-start gap-2.5 text-left">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Acesso de equipe validado</p>
                    <p className="text-xs mt-1 leading-relaxed">
                      Conectado como <strong>{userProfile.email}</strong> ({userProfile.role}). Redirecionando para o Painel da Equipe...
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/painel')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692]"
                  >
                    Abrir Painel da Equipe
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSwitchGoogleAccount()}
                    disabled={signingIn}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D] disabled:opacity-50"
                  >
                    Trocar conta Google
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 text-amber-950 dark:text-amber-100 text-sm flex items-start gap-2.5 text-left">
                  <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {userProfile.role === 'cliente'
                        ? 'Conta sem permissão de equipe'
                        : 'Conta de equipe aguardando ativação'}
                    </p>
                    <p className="text-xs leading-relaxed">
                      {userProfile.role === 'cliente' ? (
                        <>
                          A conta <strong>{userProfile.email}</strong> está cadastrada com perfil <strong>cliente</strong>. Entre com o e-mail Google autorizado da equipe ou peça ao administrador para promover seu acesso em Configurações &gt; Equipe.
                        </>
                      ) : (
                        <>
                          A conta <strong>{userProfile.email}</strong> possui perfil <strong>{userProfile.role}</strong>, mas está com status <strong>{userProfile.status}</strong>. Solicite a ativação ou clique em reverificar abaixo.
                        </>
                      )}
                    </p>
                    {firebaseUser && firebaseUser.emailVerified !== true && (
                      <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200 pt-1">
                        Atenção: o e-mail desta conta ainda não foi verificado no Firebase Auth. Contas da equipe exigem e-mail verificado (use Login com Google ou confirme o link de verificação).
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleSwitchGoogleAccount()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#0B1628] hover:bg-[#16233B] dark:bg-white dark:text-[#0B1628] disabled:opacity-50"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {signingIn ? 'Abrindo contas...' : 'Entrar com outra conta Google'}
                  </button>
                  <button
                    type="button"
                    disabled={recheckingStaff}
                    onClick={() => void handleRecheckStaffProfile()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D] disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${recheckingStaff ? 'animate-spin' : ''}`} />
                    {recheckingStaff ? 'Verificando...' : 'Reverificar permissões'}
                  </button>
                  {userProfile.role === 'cliente' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('/acompanhar')}
                      className="px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#0B1523]"
                      style={{ backgroundColor: isDark ? 'var(--color-accent)' : 'var(--color-primary)' }}
                    >
                      Ir para Portal do Cliente
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={logout}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
                  >
                    Sair
                  </button>
                </div>
              </div>
            )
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
                  onClick={() => onNavigate('/portal')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors"
                >
                  Abrir Painel do Cliente
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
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
                  onClick={() => onNavigate('/portal')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] whitespace-nowrap transition-colors"
                >
                  Abrir Painel do Cliente
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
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
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-emerald-950 dark:text-emerald-100 text-sm flex items-start gap-2.5 text-left">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">Conta ativa — acesso imediato liberado</p>
                  <p className="text-xs leading-relaxed">
                    Olá, <strong>{userProfile.nome}</strong> ({userProfile.email}). Sua conta já está pronta para usar o Painel do Cliente (simulador de custos, documentos de identidade, parceiros e diagnóstico gratuito).
                  </p>
                  <p className="text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-200/90">
                    Já contratou a consultoria? Nossa equipe pode vincular e liberar seu processo manualmente em instantes — não precisa esperar e-mail de confirmação.
                  </p>
                </div>
              </div>

              {firebaseUser && firebaseUser.emailVerified !== true && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#11263D] border border-slate-200 dark:border-[#1C324B] text-xs text-slate-700 dark:text-slate-200 text-left space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Dica para e-mails fora do Gmail (Outlook, Hotmail, iCloud, Yahoo)
                  </p>
                  <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                    Alguns provedores bloqueiam o e-mail automático de confirmação. Você não fica travado: clique em <strong>Avisar no WhatsApp</strong> para nossa equipe liberar seu processo manualmente, ou clique em <strong>Verificar liberação</strong> assim que o consultor ativar seu acesso.
                  </p>
                  {emailFormError && (
                    <p className="text-rose-700 dark:text-rose-300 font-medium">{emailFormError}</p>
                  )}
                  {emailFormSuccess && (
                    <p className="text-emerald-700 dark:text-emerald-300 font-medium">{emailFormSuccess}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={verifyBusy || resendCooldownSec > 0}
                      onClick={() => void handleResendVerification()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#243E5C] bg-white dark:bg-[#0D1E31] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#16304C] disabled:opacity-50"
                    >
                      <Mail className="w-3 h-3" />
                      {resendCooldownSec > 0
                        ? `Reenviar e-mail opcional (${resendCooldownSec}s)`
                        : 'Reenviar e-mail de confirmação (opcional)'}
                    </button>
                    <button
                      type="button"
                      disabled={verifyBusy}
                      onClick={() => void handleCheckEmailVerified()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#243E5C] bg-white dark:bg-[#0D1E31] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#16304C] disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Confirmou o e-mail? Atualizar
                    </button>
                  </div>
                </div>
              )}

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
                  onClick={() => onNavigate('/portal')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors"
                >
                  Abrir Painel do Cliente
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <a
                  href={buildWhatsAppUrl(
                    empresa.whatsapp,
                    `Olá! Acabei de criar minha conta no Portal do Cliente com o e-mail ${userProfile.email} e gostaria de liberar o acesso ao meu processo.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E7E34] text-white text-xs font-semibold hover:bg-[#19692C] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Avisar no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => void handleManualVerify()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243E5C] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#11263D]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Verificar liberação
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
