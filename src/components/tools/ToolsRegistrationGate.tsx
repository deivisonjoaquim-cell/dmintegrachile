import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { submitDiagnosticLeadPublic } from '../../services/firestoreService';
import { trackFunnelEvent } from '../../utils/analyticsTracker';
import {
  buildToolRegistrationLeadPayload,
  validateToolRegistrationInput,
  writeToolRegisteredProfile,
  type ToolRegisteredProfile,
} from '../../utils/toolsAccessGate';
import { getLocalizedToolText, type ToolCatalogEntry } from '../../utils/toolsCatalog';

interface ToolsRegistrationGateProps {
  activeTool: ToolCatalogEntry;
  gateReason?: 'tool' | 'pdf' | 'unlock_all';
  onBackToPreview?: () => void;
  onRegistered: (profile: ToolRegisteredProfile) => void;
}

export const ToolsRegistrationGate: React.FC<ToolsRegistrationGateProps> = ({
  activeTool,
  gateReason = 'tool',
  onBackToPreview,
  onRegistered,
}) => {
  const { loginWithGoogle, authError, clearAuthError } = useApp();
  const { locale, pickLocale } = useLanguage();

  const [nome, setNome] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [cidadeUf, setCidadeUf] = useState('');
  const [lgpdAceito, setLgpdAceito] = useState(true);
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const activeToolText = getLocalizedToolText(activeTool, locale);

  const errorTextByCode = (code: 'bot' | 'nome' | 'whatsapp' | 'email' | 'lgpd'): string => {
    switch (code) {
      case 'nome':
        return pickLocale({
          'pt-BR': 'Informe seu nome completo (mínimo 2 caracteres).',
          'es-CL': 'Ingresa tu nombre completo (mínimo 2 caracteres).',
          'en-US': 'Please enter your full name (at least 2 characters).',
          'fr-FR': 'Veuillez indiquer votre nom complet (au moins 2 caractères).',
          'it-IT': 'Inserisci il tuo nome completo (almeno 2 caratteri).',
        });
      case 'whatsapp':
        return pickLocale({
          'pt-BR': 'Informe um WhatsApp válido com DDD/código do país.',
          'es-CL': 'Ingresa un WhatsApp válido con código de país.',
          'en-US': 'Please enter a valid WhatsApp number with country/area code.',
          'fr-FR': 'Veuillez saisir un numéro WhatsApp valide avec indicatif.',
          'it-IT': 'Inserisci un numero WhatsApp valido con prefisso.',
        });
      case 'email':
        return pickLocale({
          'pt-BR': 'Informe um endereço de e-mail válido.',
          'es-CL': 'Ingresa un correo electrónico válido.',
          'en-US': 'Please enter a valid email address.',
          'fr-FR': 'Veuillez saisir une adresse e-mail valide.',
          'it-IT': 'Inserisci un indirizzo e-mail valido.',
        });
      case 'lgpd':
        return pickLocale({
          'pt-BR': 'Confirme o consentimento de privacidade (LGPD) para liberar o acesso.',
          'es-CL': 'Confirma la autorización de privacidad (LGPD) para liberar el acceso.',
          'en-US': 'Please confirm the privacy consent (LGPD) to unlock access.',
          'fr-FR': 'Veuillez confirmer le consentement de confidentialité (LGPD) pour accéder.',
          'it-IT': 'Conferma il consenso sulla privacy (LGPD) per sbloccare l’accesso.',
        });
      default:
        return pickLocale({
          'pt-BR': 'Não foi possível validar o envio. Tente novamente.',
          'es-CL': 'No fue posible validar el envío. Intenta nuevamente.',
          'en-US': 'Could not validate submission. Please try again.',
          'fr-FR': 'Impossible de valider l’envoi. Veuillez réessayer.',
          'it-IT': 'Impossibile convalidare l’invio. Riprova.',
        });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    clearAuthError();

    const check = validateToolRegistrationInput({
      nome,
      whatsapp,
      email,
      cidadeUf,
      lgpdAceito,
      honeypot,
    });

    if (!check.valid) {
      if (check.errorCode !== 'none') {
        setErrorMsg(errorTextByCode(check.errorCode));
      }
      return;
    }

    setSubmitting(true);
    const nowIso = new Date().toISOString();
    let createdLeadId: string | undefined;

    try {
      const payload = buildToolRegistrationLeadPayload({
        nome: check.normalized.nome,
        whatsapp: check.normalized.whatsapp,
        email: check.normalized.email,
        cidadeUf: check.normalized.cidadeUf,
        activeToolId: activeTool.id,
        activeToolLabel: activeToolText.label,
        nowIso,
      });

      try {
        const res = await submitDiagnosticLeadPublic(payload);
        createdLeadId = res.leadId;
      } catch {
        // Non-blocking fallback when offline/preview so the registered user can still use the tools
      }

      const savedProfile = writeToolRegisteredProfile({
        nome: check.normalized.nome,
        email: check.normalized.email,
        whatsapp: check.normalized.whatsapp,
        cidadeUf: check.normalized.cidadeUf || undefined,
        authMethod: 'form',
        leadId: createdLeadId,
        registeredAt: nowIso,
        lgpdAceito: true,
      });

      trackFunnelEvent('tool_signup_complete', {
        tool_id: activeTool.id,
        source_surface: 'ferramentas_gate',
        locale,
        auth_method: 'form',
      });

      onRegistered(savedProfile);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    clearAuthError();
    setGoogleLoading(true);
    try {
      const profile = await loginWithGoogle();
      if (profile) {
        trackFunnelEvent('tool_signup_complete', {
          tool_id: activeTool.id,
          source_surface: 'ferramentas_gate',
          locale,
          auth_method: 'google',
        });
        onRegistered({
          nome: profile.nome || profile.email.split('@')[0],
          email: profile.email,
          whatsapp: '',
          authMethod: 'google',
          registeredAt: profile.createdAt || new Date().toISOString(),
          lgpdAceito: true,
        });
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const benefits = [
    pickLocale({
      'pt-BR': 'Liberação imediata das 9 ferramentas interativas com um único cadastro gratuito',
      'es-CL': 'Acceso inmediato a las 9 herramientas interactivas con un único registro gratuito',
      'en-US': 'Immediate access to all 9 interactive tools with a single free registration',
      'fr-FR': 'Accès immédiat aux 9 outils interactifs avec une seule inscription gratuite',
      'it-IT': 'Accesso immediato a tutti i 9 strumenti interattivi con una sola registrazione gratuita',
    }),
    pickLocale({
      'pt-BR': 'Simulações com câmbio CLP/BRL e UF atualizados em tempo real',
      'es-CL': 'Simulaciones con tipo de cambio CLP/BRL y UF actualizados en vivo',
      'en-US': 'Simulations powered by live CLP/BRL and official Chilean UF exchange rates',
      'fr-FR': 'Simulations avec taux CLP/BRL et UF mis à jour en temps réel',
      'it-IT': 'Simulazioni con cambio CLP/BRL e UF aggiornati in tempo reale',
    }),
    pickLocale({
      'pt-BR': 'Exportação de dossiês em PDF com seus dados já preenchidos automaticamente',
      'es-CL': 'Exportación de dossiers PDF con tus datos precargados automáticamente',
      'en-US': 'Executive PDF dossier export with your registration details pre-filled',
      'fr-FR': 'Exportation de dossiers PDF avec vos coordonnées déjà pré-remplies',
      'it-IT': 'Esportazione di dossier PDF con i tuoi dati già precompilati',
    }),
  ];

  return (
    <div
      data-testid="tools-registration-gate"
      className="rounded-2xl overflow-hidden border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] shadow-[0_24px_60px_-28px_rgba(7,14,28,0.28)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Value & Preview Panel */}
        <div className="lg:col-span-5 relative overflow-hidden bg-[#070E1C] text-white p-7 sm:p-9 flex flex-col justify-between gap-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full opacity-25 blur-3xl"
            style={{
              background: 'radial-gradient(circle, rgba(201,168,106,0.45) 0%, rgba(7,14,28,0) 70%)',
            }}
          />

          <div className="relative space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E5C77B]">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {gateReason === 'pdf'
                    ? pickLocale({
                        'pt-BR': 'Libere seu Dossiê PDF agora',
                        'es-CL': 'Desbloquea tu Dossier PDF ahora',
                        'en-US': 'Unlock your PDF Dossier now',
                        'fr-FR': 'Débloquez votre Dossier PDF',
                        'it-IT': 'Sblocca il tuo Dossier PDF',
                      })
                    : pickLocale({
                        'pt-BR': 'Acesso completo gratuito',
                        'es-CL': 'Acceso completo gratuito',
                        'en-US': 'Free full access',
                        'fr-FR': 'Accès complet gratuit',
                        'it-IT': 'Accesso completo gratuito',
                      })}
                </span>
              </div>
              {onBackToPreview && (
                <button
                  type="button"
                  data-testid="tools-gate-back-preview-btn"
                  onClick={onBackToPreview}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Voltar ao preview',
                    'es-CL': 'Volver a la vista previa',
                    'en-US': 'Back to preview',
                    'fr-FR': 'Retour à l’aperçu',
                    'it-IT': 'Torna all’anteprima',
                  })}
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white leading-[1.15] text-balance">
                {gateReason === 'pdf'
                  ? pickLocale({
                      'pt-BR': 'Cadastre-se grátis para baixar seu Dossiê PDF e liberar as 9 ferramentas',
                      'es-CL': 'Regístrate gratis para descargar tu Dossier PDF y liberar las 9 herramientas',
                      'en-US': 'Register free to download your PDF Dossier and unlock all 9 tools',
                      'fr-FR': 'Inscrivez-vous gratuitement pour télécharger votre PDF et les 9 outils',
                      'it-IT': 'Registrati gratis per scaricare il PDF e sbloccare tutti i 9 strumenti',
                    })
                  : pickLocale({
                      'pt-BR': 'Faça seu cadastro gratuito para liberar todas as 9 ferramentas',
                      'es-CL': 'Regístrate gratis para liberar las 9 herramientas de planificación',
                      'en-US': 'Create your free registration to unlock all 9 planning tools',
                      'fr-FR': 'Inscrivez-vous gratuitement pour accéder aux 9 outils de planification',
                      'it-IT': 'Registrati gratuitamente per sbloccare tutti i 9 strumenti di pianificazione',
                    })}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {pickLocale({
                  'pt-BR': 'Leva menos de 30 segundos. Suas respostas já preenchidas são preservadas automaticamente após o cadastro.',
                  'es-CL': 'Toma menos de 30 segundos. Tus respuestas del simulador se conservan automáticamente al completar tu registro.',
                  'en-US': 'Takes under 30 seconds. Any answers you already picked are preserved automatically once you sign up.',
                  'fr-FR': 'Moins de 30 secondes. Vos réponses déjà saisies sont conservées automatiquement après l’inscription.',
                  'it-IT': 'Richiede meno di 30 secondi. Le risposte già selezionate restano salvate automaticamente dopo la registrazione.',
                })}
              </p>
            </div>

            {/* Selected Tool Preview Block */}
            <div className="rounded-xl border border-white/12 bg-white/[0.04] p-4 space-y-1.5">
              <p className="font-mono text-[11px] font-semibold text-[#E5C77B] tabular-nums">
                {pickLocale({
                  'pt-BR': `Ferramenta selecionada · ${activeTool.num}/09`,
                  'es-CL': `Herramienta seleccionada · ${activeTool.num}/09`,
                  'en-US': `Selected tool · ${activeTool.num}/09`,
                  'fr-FR': `Outil sélectionné · ${activeTool.num}/09`,
                  'it-IT': `Strumento selezionato · ${activeTool.num}/09`,
                })}
              </p>
              <p className="font-display text-base font-bold text-white leading-snug">
                {activeToolText.label}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {activeToolText.shortDesc}
              </p>
            </div>

            {/* Concrete Benefits List */}
            <ul className="space-y-2.5 text-xs text-slate-200">
              {benefits.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#E5C77B] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative pt-4 border-t border-white/12 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
              {pickLocale({
                'pt-BR': '100% gratuito · Protegido pela LGPD',
                'es-CL': '100% gratuito · Protegido por LGPD',
                'en-US': '100% free · LGPD privacy protected',
                'fr-FR': '100 % gratuit · Protégé par la LGPD',
                'it-IT': '100% gratuito · Protetto dalla LGPD',
              })}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <FileText className="w-3 h-3 text-slate-400" aria-hidden="true" />
              {pickLocale({
                'pt-BR': 'Dossiês PDF inclusos',
                'es-CL': 'Dossiers PDF incluidos',
                'en-US': 'PDF dossiers included',
                'fr-FR': 'Dossiers PDF inclus',
                'it-IT': 'Dossier PDF inclusi',
              })}
            </span>
          </div>
        </div>

        {/* Right Registration Form + 1-Click Google Auth */}
        <div className="lg:col-span-7 p-7 sm:p-9 bg-white dark:bg-[#0D1422] flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB] dark:border-[#1E2E47]">
              <div>
                <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Cadastro rápido de acesso',
                    'es-CL': 'Registro rápido de acceso',
                    'en-US': 'Quick access registration',
                    'fr-FR': 'Inscription rapide',
                    'it-IT': 'Registrazione rapida',
                  })}
                </p>
                <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
                  {pickLocale({
                    'pt-BR': 'Preencha seus dados abaixo ou entre em 1 clique com sua conta Google.',
                    'es-CL': 'Completa tus datos abajo o ingresa en 1 clic con tu cuenta Google.',
                    'en-US': 'Fill in your details below or sign in with 1 click using Google.',
                    'fr-FR': 'Complétez vos informations ci-dessous ou connectez-vous en 1 clic avec Google.',
                    'it-IT': 'Compila i tuoi dati qui sotto oppure accedi in 1 clic con Google.',
                  })}
                </p>
              </div>
              <button
                type="button"
                disabled={googleLoading || submitting}
                data-testid="tools-gate-google-btn"
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] text-xs font-semibold text-[#0B1628] dark:text-slate-100 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B]" aria-hidden="true" />
                {googleLoading
                  ? pickLocale({
                      'pt-BR': 'Conectando...',
                      'es-CL': 'Conectando...',
                      'en-US': 'Connecting...',
                      'fr-FR': 'Connexion...',
                      'it-IT': 'Connessione...',
                    })
                  : pickLocale({
                      'pt-BR': 'Entrar com Google',
                      'es-CL': 'Ingresar con Google',
                      'en-US': 'Continue with Google',
                      'fr-FR': 'Continuer avec Google',
                      'it-IT': 'Continua con Google',
                    })}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Hidden honeypot for anti-bot protection */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="tools-gate-company">Website</label>
                <input
                  id="tools-gate-company"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="tools-gate-nome"
                    className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                  >
                    {pickLocale({
                      'pt-BR': 'Nome completo *',
                      'es-CL': 'Nombre completo *',
                      'en-US': 'Full name *',
                      'fr-FR': 'Nom complet *',
                      'it-IT': 'Nome completo *',
                    })}
                  </label>
                  <input
                    id="tools-gate-nome"
                    data-testid="tools-gate-nome"
                    type="text"
                    required
                    autoComplete="name"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder={pickLocale({
                      'pt-BR': 'Ex.: Mariana Oliveira',
                      'es-CL': 'Ej.: Mariana Oliveira',
                      'en-US': 'e.g. Mariana Oliveira',
                      'fr-FR': 'Ex. : Mariana Oliveira',
                      'it-IT': 'Es.: Mariana Oliveira',
                    })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="tools-gate-whatsapp"
                    className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                  >
                    {pickLocale({
                      'pt-BR': 'WhatsApp (com DDD) *',
                      'es-CL': 'WhatsApp (con código) *',
                      'en-US': 'WhatsApp (with code) *',
                      'fr-FR': 'WhatsApp (avec indicatif) *',
                      'it-IT': 'WhatsApp (con prefisso) *',
                    })}
                  </label>
                  <input
                    id="tools-gate-whatsapp"
                    data-testid="tools-gate-whatsapp"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+55 (11) 99999-9999"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="tools-gate-email"
                    className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                  >
                    {pickLocale({
                      'pt-BR': 'E-mail *',
                      'es-CL': 'Correo electrónico *',
                      'en-US': 'Email address *',
                      'fr-FR': 'Adresse e-mail *',
                      'it-IT': 'Indirizzo e-mail *',
                    })}
                  </label>
                  <input
                    id="tools-gate-email"
                    data-testid="tools-gate-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@email.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="tools-gate-cidade"
                    className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
                  >
                    {pickLocale({
                      'pt-BR': 'Cidade / Estado atual (opcional)',
                      'es-CL': 'Ciudad / País actual (opcional)',
                      'en-US': 'Current city / region (optional)',
                      'fr-FR': 'Ville / Pays actuel (facultatif)',
                      'it-IT': 'Città / Paese attuale (facoltativo)',
                    })}
                  </label>
                  <input
                    id="tools-gate-cidade"
                    data-testid="tools-gate-cidade"
                    type="text"
                    autoComplete="address-level2"
                    value={cidadeUf}
                    onChange={(e) => setCidadeUf(e.target.value)}
                    placeholder={pickLocale({
                      'pt-BR': 'Ex.: São Paulo - SP',
                      'es-CL': 'Ej.: São Paulo / Santiago',
                      'en-US': 'e.g. São Paulo, Brazil',
                      'fr-FR': 'Ex. : Lyon, France',
                      'it-IT': 'Es.: Milano, Italia',
                    })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#131D30] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91] dark:focus:ring-[#E5C77B]"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#4B5563] dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  data-testid="tools-gate-lgpd"
                  checked={lgpdAceito}
                  onChange={(e) => setLgpdAceito(e.target.checked)}
                  className="mt-0.5 rounded accent-[#0F3D91] dark:accent-[#E5C77B]"
                />
                <span className="leading-relaxed">
                  {pickLocale({
                    'pt-BR': 'Autorizo o cadastro dos meus dados conforme a LGPD para liberar o acesso gratuito às 9 ferramentas e receber orientações da D&M Integra Chile quando solicitado.',
                    'es-CL': 'Autorizo el registro de mis datos conforme a la LGPD para liberar el acceso gratuito a las 9 herramientas y recibir orientación de D&M Integra Chile cuando lo solicite.',
                    'en-US': 'I authorize registering my details under LGPD to unlock free access to the 9 planning tools and receive advisory support from D&M Integra Chile when requested.',
                    'fr-FR': 'J’autorise l’enregistrement de mes données conformément à la LGPD afin d’accéder gratuitement aux 9 outils et recevoir un accompagnement de D&M Integra Chile sur demande.',
                    'it-IT': 'Autorizzo la registrazione dei miei dati secondo la LGPD per sbloccare l’accesso gratuito ai 9 strumenti e ricevere supporto da D&M Integra Chile su richiesta.',
                  })}
                </span>
              </label>

              {(errorMsg || authError) && (
                <p
                  role="alert"
                  data-testid="tools-gate-error"
                  className="text-xs font-semibold text-rose-700 dark:text-rose-400"
                >
                  {errorMsg || authError}
                </p>
              )}

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  data-testid="tools-gate-submit-btn"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {submitting
                    ? pickLocale({
                        'pt-BR': 'Liberando seu acesso...',
                        'es-CL': 'Liberando tu acceso...',
                        'en-US': 'Unlocking your access...',
                        'fr-FR': 'Déblocage en cours...',
                        'it-IT': 'Sblocco in corso...',
                      })
                    : pickLocale({
                        'pt-BR': 'Cadastrar e Liberar Ferramentas',
                        'es-CL': 'Registrarme y Liberar Herramientas',
                        'en-US': 'Register & Access Tools',
                        'fr-FR': 'M’inscrire et Accéder aux Outils',
                        'it-IT': 'Registrati e Accedi agli Strumenti',
                      })}
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  {pickLocale({
                    'pt-BR': 'Acesso instantâneo · Sem custo · Sem spam',
                    'es-CL': 'Acceso inmediato · Sin costo · Sin spam',
                    'en-US': 'Instant access · No cost · No spam',
                    'fr-FR': 'Accès immédiat · Gratuit · Sans spam',
                    'it-IT': 'Accesso immediato · Gratuito · Zero spam',
                  })}
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
