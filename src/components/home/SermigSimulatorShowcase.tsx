import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  KeyRound,
  Lock,
  Monitor,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { buildWhatsAppUrl } from '../../utils/formatters';
import { prefetchRouteChunk } from '../../utils/routePrefetch';

interface SermigSimulatorShowcaseProps {
  whatsapp: string;
  embedded?: boolean;
  onNavigateAction: (dest: string) => void;
}

type PreviewStepId = 'acesso' | 'subcategoria' | 'documentos' | 'comprovante';

interface PreviewStep {
  id: PreviewStepId;
  num: string;
  label: Record<'pt-BR' | 'es-CL' | 'en-US' | 'fr-FR' | 'it-IT', string>;
}

const PREVIEW_STEPS: PreviewStep[] = [
  {
    id: 'acesso',
    num: '01',
    label: {
      'pt-BR': 'Login SERMIG',
      'es-CL': 'Acceso SERMIG',
      'en-US': 'SERMIG Login',
      'fr-FR': 'Accès SERMIG',
      'it-IT': 'Accesso SERMIG',
    },
  },
  {
    id: 'subcategoria',
    num: '02',
    label: {
      'pt-BR': 'Subcategoria & Art. 69',
      'es-CL': 'Subcategoría & Art. 69',
      'en-US': 'Subcategory & Art. 69',
      'fr-FR': 'Catégorie & Art. 69',
      'it-IT': 'Categoria & Art. 69',
    },
  },
  {
    id: 'documentos',
    num: '03',
    label: {
      'pt-BR': 'Anexos 5 MB & PF 60d',
      'es-CL': 'Adjuntos 5 MB & PF 60d',
      'en-US': '5 MB PDFs & 60d Window',
      'fr-FR': 'PDF 5 Mo & Délai 60j',
      'it-IT': 'PDF 5 MB & Limite 60g',
    },
  },
  {
    id: 'comprovante',
    num: '04',
    label: {
      'pt-BR': 'Recibo Simulado',
      'es-CL': 'Comprobante Simulado',
      'en-US': 'Simulated Receipt',
      'fr-FR': 'Reçu Simulé',
      'it-IT': 'Ricevuta Simulata',
    },
  },
];

export const SermigSimulatorShowcase: React.FC<SermigSimulatorShowcaseProps> = ({
  whatsapp,
  embedded = false,
  onNavigateAction,
}) => {
  const { pickLocale } = useLanguage();
  const [activeStep, setActiveStep] = useState<PreviewStepId>('documentos');

  const waSimuladorUrl = buildWhatsAppUrl(
    whatsapp,
    pickLocale({
      'pt-BR': 'Olá! Quero saber como contratar a assessoria e liberar o acesso ao Simulador do Portal SERMIG da D&M Integra Chile.',
      'es-CL': 'Hola! Quiero conocer la consultoría y tener acceso al Simulador del Portal SERMIG de D&M Integra Chile.',
      'en-US': 'Hello! I would like to learn about the advisory and unlock access to D&M Integra Chile’s SERMIG Portal Simulator.',
      'fr-FR': 'Bonjour ! Je souhaite découvrir l’accompagnement et accéder au Simulateur du Portail SERMIG de D&M Integra Chile.',
      'it-IT': 'Ciao! Vorrei conoscere la consulenza e accedere al Simulatore del Portale SERMIG di D&M Integra Chile.',
    }),
  );

  const Wrapper = embedded ? 'div' : 'section';

  return (
    <Wrapper
      data-testid="sermig-simulator-promo"
      className={
        embedded
          ? 'relative overflow-hidden bg-[#070E1C] text-white border border-white/10 rounded-2xl p-6 sm:p-10'
          : 'relative overflow-hidden bg-[#070E1C] text-white border-y border-white/10 py-20 lg:py-28'
      }
    >
      {/* Subtle architectural gradient glow — restrained Fortune 500 aesthetic */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-0 w-[640px] h-[640px] rounded-full opacity-25 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(59,130,246,0.35) 0%, rgba(7,14,28,0) 70%)',
        }}
      />

      <div
        className={
          embedded
            ? 'relative grid grid-cols-1 lg:grid-cols-12 gap-10 items-center'
            : 'relative max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center'
        }
      >
        {/* Left Column — Editorial Value Proposition & High-Intent CTAs */}
        <div className="lg:col-span-6 space-y-7">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-[0.08em] text-[#C9A86A]">
              {pickLocale({
                'pt-BR': 'Exclusivo para Clientes D&M · Zero Medo de Errar no Protocolo',
                'es-CL': 'Tecnología Exclusiva para Clientes · Portal SERMIG',
                'en-US': 'Exclusive Client Technology · SERMIG Portal Practice',
                'fr-FR': 'Exclusif Clients D&M · Portail SERMIG Sans Erreur',
                'it-IT': 'Esclusivo Clienti D&M · Simulazione Portale SERMIG',
              })}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.1] text-balance">
              {pickLocale({
                'pt-BR': 'Treine todo o seu pedido no Simulador de Portal SERMIG antes de dar entrada oficial.',
                'es-CL': 'Simula todo tu trámite en el Portal SERMIG antes de presentar el envío oficial.',
                'en-US': 'Rehearse your entire SERMIG Portal filing before submitting the official application.',
                'fr-FR': 'Simulez l’intégralité de votre dépôt sur le Portail SERMIG avant l’envoi officiel.',
                'it-IT': 'Simula l’intera pratica sul Portale SERMIG prima dell’invio ufficiale.',
              })}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              {pickLocale({
                'pt-BR': 'Um PDF pesado demais, uma certidão vencida ou uma opção marcada errado pode atrasar sua mudança em meses. No nosso Simulador SERMIG, você ensaia cada tela idêntica ao site oficial do Chile com validação automática antes de enviar de verdade.',
                'es-CL': 'Un error de formato, un certificado vencido o una selección incorrecta puede retrasar meses tu residencia. Nuestros clientes practican en un entorno fiel al Portal de Trámites Digitales de Chile, con validación técnica preventiva.',
                'en-US': 'An oversized PDF, an expired record, or a wrong subcategory can delay your residency by months. Practice on a faithful replica of Chile’s digital portal with automatic technical checks before filing for real.',
                'fr-FR': 'Un PDF trop lourd, un acte expiré ou un mauvais choix peut retarder votre visa de plusieurs mois. Entraînez-vous sur une réplique fidèle du portail officiel chilien avec contrôle préventif.',
                'it-IT': 'Un PDF troppo pesante, un certificato scaduto o un’opzione errata può ritardare il visto di mesi. Fai pratica su una replica fedele del portale cileno con controlli preventivi automatici.',
              })}
            </p>
          </div>

          {/* 3 Clean Hairline-Separated Value Rows */}
          <div className="divide-y divide-white/10 border-y border-white/10">
            <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4">
              <p className="sm:col-span-5 text-xs font-semibold text-white">
                <span className="font-mono text-[#C9A86A] mr-2">01.</span>
                {pickLocale({
                  'pt-BR': 'Idêntico ao portal oficial do Chile',
                  'es-CL': 'Réplica del Portal Oficial',
                  'en-US': 'Faithful Official Portal Replica',
                  'fr-FR': 'Réplique du Portail Officiel',
                  'it-IT': 'Replica del Portale Ufficiale',
                })}
              </p>
              <p className="sm:col-span-7 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                {pickLocale({
                  'pt-BR': 'Você pratica do login (Cuenta SERMIG / ClaveÚnica) até os anexos e o recibo final — sem sustos na hora H.',
                  'es-CL': 'Del inicio de sesión (Cuenta SERMIG / ClaveÚnica) hasta la declaración jurada y el comprobante final.',
                  'en-US': 'From login (Cuenta SERMIG / ClaveÚnica) through document uploads, sworn declaration, and final receipt.',
                  'fr-FR': 'De la connexion (Cuenta SERMIG / ClaveÚnica) jusqu’aux pièces jointes et au récépissé final.',
                  'it-IT': 'Dall’accesso (Cuenta SERMIG / ClaveÚnica) fino agli allegati e alla ricevuta finale.',
                })}
              </p>
            </div>
            <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4">
              <p className="sm:col-span-5 text-xs font-semibold text-white">
                <span className="font-mono text-[#C9A86A] mr-2">02.</span>
                {pickLocale({
                  'pt-BR': 'Proteção imediata contra erros caros',
                  'es-CL': 'Auditoría Preventiva en Vivo',
                  'en-US': 'Live Preventive Validation',
                  'fr-FR': 'Audit Préventif en Direct',
                  'it-IT': 'Audit Preventivo in Diretta',
                })}
              </p>
              <p className="sm:col-span-7 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                {pickLocale({
                  'pt-BR': 'Avisa na hora se você tentar protocolar como turista no Chile, se o PDF passar de 5 MB ou se os Antecedentes da PF estiverem vencendo.',
                  'es-CL': 'Bloquea errores del Art. 69, controla el límite de 5 MB en PDF y verifica la ventana de 60 días de antecedentes.',
                  'en-US': 'Flags Art. 69 tourist-entry traps, enforces the 5 MB PDF limit, and checks the 60-day criminal record window in real time.',
                  'fr-FR': 'Bloque les erreurs de l’Art. 69, contrôle la limite PDF de 5 Mo et vérifie le délai de 60 jours du casier judiciaire.',
                  'it-IT': 'Blocca gli errori dell’Art. 69, verifica il limite PDF di 5 MB e controlla la validità di 60 giorni del casellario.',
                })}
              </p>
            </div>
            <div className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4">
              <p className="sm:col-span-5 text-xs font-semibold text-white">
                <span className="font-mono text-[#C9A86A] mr-2">03.</span>
                {pickLocale({
                  'pt-BR': 'Acesso guiado no seu Portal',
                  'es-CL': 'Liberado en tu Portal de Cliente',
                  'en-US': 'Pre-Loaded in Your Client Portal',
                  'fr-FR': 'Débloqué dans votre Portail Client',
                  'it-IT': 'Attivo nel tuo Portale Clienti',
                })}
              </p>
              <p className="sm:col-span-7 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                {pickLocale({
                  'pt-BR': 'Nosso consultor libera o simulador já com os seus dados para você testar quantas vezes quiser com tranquilidade.',
                  'es-CL': 'Habilitado por nuestro equipo con tus datos pre-cargados para entrenar cuantas veces necesites con total seguridad.',
                  'en-US': 'Enabled by our advisor with your case details pre-loaded so you can practice safely as many times as needed.',
                  'fr-FR': 'Activé par notre conseiller avec vos données pré-remplies pour vous entraîner autant de fois que nécessaire.',
                  'it-IT': 'Abilitato dal nostro consulente con i tuoi dati precaricati per esercitarti in sicurezza quante volte vuoi.',
                })}
              </p>
            </div>
          </div>

          {/* Clear Primary + Secondary CTA Hierarchy */}
          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/diagnostico')}
              onClick={() => onNavigateAction('/diagnostico')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-sm font-semibold text-white transition-colors whitespace-nowrap"
            >
              {pickLocale({
                'pt-BR': 'Iniciar Diagnóstico Gratuito',
                'es-CL': 'Iniciar Diagnóstico y Desbloquear',
                'en-US': 'Start Free Diagnostic',
                'fr-FR': 'Lancer le Diagnostic Gratuit',
                'it-IT': 'Inizia Diagnosi Gratuita',
              })}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/acompanhar')}
              onClick={() => onNavigateAction('/acompanhar')}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-white/20 hover:bg-white/10 dark:hover:bg-[#162238] text-sm font-semibold text-white transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-[#C9A86A]" />
              {pickLocale({
                'pt-BR': 'Já sou cliente · Entrar no Portal',
                'es-CL': 'Ya soy cliente · Entrar al Portal',
                'en-US': 'Existing client · Open Portal',
                'fr-FR': 'Déjà client · Accéder au Portail',
                'it-IT': 'Già cliente · Accedi al Portale',
              })}
            </button>
          </div>

          <p className="text-xs text-slate-400">
            {pickLocale({
              'pt-BR': 'Ficou com dúvida sobre como o simulador pode ajudar no seu visto?',
              'es-CL': '¿Quieres ver cómo funciona en tu modalidad?',
              'en-US': 'Want to see how the simulator works for your visa category?',
              'fr-FR': 'Vous souhaitez voir comment le simulateur fonctionne pour votre visa ?',
              'it-IT': 'Vuoi sapere come il simulatore aiuta nella tua categoria di visto?',
            })}{' '}
            <a
              href={waSimuladorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#60A5FA] hover:underline font-medium"
            >
              {pickLocale({
                'pt-BR': 'Converse sem compromisso com um especialista no WhatsApp →',
                'es-CL': 'Habla con un especialista por WhatsApp →',
                'en-US': 'Chat with a specialist on WhatsApp →',
                'fr-FR': 'Parler à un spécialiste sur WhatsApp →',
                'it-IT': 'Parla con uno specialista su WhatsApp →',
              })}
            </a>
          </p>
        </div>

        {/* Right Column — Interactive Live Preview of the SERMIG Portal Simulator */}
        <div className="lg:col-span-6">
          <div className="rounded-xl border border-white/15 bg-[#0D1628] shadow-[0_24px_64px_rgba(0,0,0,0.45)] overflow-hidden">
            {/* Realistic Browser Chrome Bar */}
            <div className="px-4 py-3 bg-[#091020] border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Monitor className="w-4 h-4 text-[#60A5FA] shrink-0" />
                <span className="font-mono text-[11px] text-slate-300 truncate">
                  tramites.extranjeria.gob.cl · Simulador D&amp;M
                </span>
              </div>
              <span className="font-mono text-[10px] text-[#C9A86A] whitespace-nowrap shrink-0">
                {pickLocale({
                  'pt-BR': 'Prévia interativa',
                  'es-CL': 'Vista previa interactiva',
                  'en-US': 'Interactive preview',
                  'fr-FR': 'Aperçu interactif',
                  'it-IT': 'Anteprima interattiva',
                })}
              </span>
            </div>

            {/* Interactive Step Selector */}
            <div
              role="tablist"
              aria-label={pickLocale({
                'pt-BR': 'Etapas do Simulador SERMIG',
                'es-CL': 'Etapas del Simulador SERMIG',
                'en-US': 'SERMIG Simulator steps',
                'fr-FR': 'Étapes du Simulateur SERMIG',
                'it-IT': 'Fasi del Simulatore SERMIG',
              })}
              className="grid grid-cols-2 sm:grid-cols-4 border-b border-white/10 bg-[#0B1324]"
            >
              {PREVIEW_STEPS.map((step) => {
                const isActive = activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={`sim-promo-tab-${step.id}`}
                    onClick={() => setActiveStep(step.id)}
                    className={`px-3 py-3 text-left transition-colors border-b-2 ${
                      isActive
                        ? 'border-[#3B82F6] bg-[#111E36] text-white'
                        : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className="block font-mono text-[10px] text-[#C9A86A] tabular-nums">{step.num}</span>
                    <span className="block text-[11px] font-semibold leading-tight mt-0.5 truncate">
                      {pickLocale(step.label)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Simulated SERMIG Screen Body */}
            <div className="p-5 sm:p-6 min-h-[305px] flex flex-col justify-between gap-5">
              {activeStep === 'acesso' && (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono text-[#60A5FA]">PASO 1 · PORTAL DE TRÁMITES DIGITALES</p>
                      <h3 className="text-base font-bold text-white mt-1">
                        {pickLocale({
                          'pt-BR': 'Acesso com Cuenta SERMIG ou ClaveÚnica',
                          'es-CL': 'Ingreso con Cuenta SERMIG o ClaveÚnica',
                          'en-US': 'Login via Cuenta SERMIG or ClaveÚnica',
                          'fr-FR': 'Connexion via Cuenta SERMIG ou ClaveÚnica',
                          'it-IT': 'Accesso con Cuenta SERMIG o ClaveÚnica',
                        })}
                      </h3>
                    </div>
                    <KeyRound className="w-5 h-5 text-[#C9A86A] shrink-0" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-lg bg-[#13223D] border border-[#3B82F6]/60">
                      <p className="text-xs font-bold text-white">Cuenta SERMIG (Exterior)</p>
                      <p className="text-[11px] text-slate-300 mt-1">
                        {pickLocale({
                          'pt-BR': 'Padrão obrigatório para primeira Residência Temporal a partir do Brasil.',
                          'es-CL': 'Ideal para primera solicitud desde el exterior con correo verificado.',
                          'en-US': 'Required for first-time Temporary Residency applications filed from abroad.',
                          'fr-FR': 'Obligatoire pour une première Résidence Temporaire déposée depuis l’étranger.',
                          'it-IT': 'Richiesto per la prima domanda di Residenza Temporanea presentata dall’estero.',
                        })}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#0A1120] border border-white/10">
                      <p className="text-xs font-bold text-slate-200">ClaveÚnica (RUN Chile)</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {pickLocale({
                          'pt-BR': 'Utilizado em prorrogações, mudanças e Residência Definitiva no Chile.',
                          'es-CL': 'Para prórrogas, cambios y Residencia Definitiva con Cédula.',
                          'en-US': 'Used for renewals, category changes, and Permanent Residency inside Chile.',
                          'fr-FR': 'Utilisé pour les renouvellements, changements et Résidence Définitive au Chili.',
                          'it-IT': 'Usato per rinnovi, cambi di categoria e Residenza Definitiva in Cile.',
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {pickLocale({
                        'pt-BR': 'Treino guiado com dupla conferência de e-mail para não perder notificações do SERMIG.',
                        'es-CL': 'Validación guiada de doble confirmación de correo y acceso seguro.',
                        'en-US': 'Guided email double-check so you never miss critical SERMIG notifications.',
                        'fr-FR': 'Double vérification guidée de l’e-mail pour ne manquer aucune notification SERMIG.',
                        'it-IT': 'Doppia verifica guidata dell’email per non perdere notifiche SERMIG.',
                      })}
                    </span>
                  </div>
                </div>
              )}

              {activeStep === 'subcategoria' && (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono text-[#60A5FA]">PASO 2 · LEY Nº 21.325 &amp; ART. 69</p>
                      <h3 className="text-base font-bold text-white mt-1">
                        {pickLocale({
                          'pt-BR': 'Escolha da Subcategoria e Trava do Art. 69',
                          'es-CL': 'Selección de Subcategoría y Validación Geográfica',
                          'en-US': 'Subcategory Selection & Art. 69 Geo-Check',
                          'fr-FR': 'Choix de Sous-catégorie & Contrôle Art. 69',
                          'it-IT': 'Scelta Sottocategoria & Controllo Art. 69',
                        })}
                      </h3>
                    </div>
                    <ShieldCheck className="w-5 h-5 text-[#C9A86A] shrink-0" />
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="p-3.5 rounded-lg bg-[#13223D] border border-white/12 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">
                          {pickLocale({
                            'pt-BR': 'Cód. 15 · Acordo de Residência Mercosul',
                            'es-CL': 'Cód. 15 · Acuerdo de Residencia Mercosur',
                            'en-US': 'Code 15 · Mercosur Residency Agreement',
                            'fr-FR': 'Code 15 · Accord de Résidence Mercosur',
                            'it-IT': 'Cod. 15 · Accordo di Residenza Mercosur',
                          })}
                        </p>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          {pickLocale({
                            'pt-BR': 'Solicitação a partir do Brasil · Trabalho liberado no Chile',
                            'es-CL': 'Solicitud desde el exterior · Habilitado para trabajar',
                            'en-US': 'Applied from abroad · Work authorized in Chile',
                            'fr-FR': 'Demande depuis l’étranger · Travail autorisé au Chili',
                            'it-IT': 'Domanda dall’estero · Lavoro autorizzato in Cile',
                          })}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-emerald-400 shrink-0">
                        {pickLocale({
                          'pt-BR': 'Apto',
                          'es-CL': 'Apto',
                          'en-US': 'Eligible',
                          'fr-FR': 'Éligible',
                          'it-IT': 'Idoneo',
                        })}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-lg bg-amber-950/35 border border-amber-500/35 text-amber-200">
                      <p className="font-semibold text-amber-300">
                        {pickLocale({
                          'pt-BR': 'Simulação de Alerta Art. 69:',
                          'es-CL': 'Alerta Automática Art. 69:',
                          'en-US': 'Automatic Art. 69 Alert:',
                          'fr-FR': 'Alerte Automatique Art. 69 :',
                          'it-IT': 'Avviso Automatico Art. 69:',
                        })}
                      </p>
                      <p className="text-[11px] mt-1 leading-relaxed">
                        {pickLocale({
                          'pt-BR': 'Se o usuário selecionar "Dentro do Chile como turista" sem vínculo familiar formalizado, o simulador bloqueia o avanço e orienta a correção na hora.',
                          'es-CL': 'Si seleccionas "Dentro de Chile como turista" sin vínculo familiar formalizado, el simulador bloquea el avance y explica la norma antes de un rechazo real.',
                          'en-US': 'If you select "Inside Chile as a tourist" without a registered family tie, the simulator blocks progression and explains the rule before a real rejection.',
                          'fr-FR': 'Si vous sélectionnez « Au Chili en touriste » sans lien familial enregistré, le simulateur bloque et explique la règle avant un rejet réel.',
                          'it-IT': 'Se selezioni «In Cile come turista» senza legame familiare registrato, il simulatore blocca l’invio e spiega la norma prima di un rifiuto reale.',
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeStep === 'documentos' && (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono text-[#60A5FA]">PASO 3 · AUDITORIA DE ANEXOS SERMIG</p>
                      <h3 className="text-base font-bold text-white mt-1">
                        {pickLocale({
                          'pt-BR': 'Conferência de PDFs (máx. 5 MB) e Prazo PF (60 dias)',
                          'es-CL': 'Control Real de PDF (5 MB) y Vigencia de 60 Días',
                          'en-US': 'PDF Limit Check (5 MB) & 60-Day Record Window',
                          'fr-FR': 'Contrôle PDF (5 Mo max.) & Validité de 60 Jours',
                          'it-IT': 'Verifica PDF (max 5 MB) & Validità di 60 Giorni',
                        })}
                      </h3>
                    </div>
                    <FileCheck2 className="w-5 h-5 text-[#C9A86A] shrink-0" />
                  </div>
                  <div className="divide-y divide-white/10 border-y border-white/10 text-xs">
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">
                          {pickLocale({
                            'pt-BR': 'Passaporte Brasileiro (Folha de Dados)',
                            'es-CL': 'Pasaporte Vigente (Hoja de Datos)',
                            'en-US': 'Valid Passport (Bio Data Page)',
                            'fr-FR': 'Passeport Valide (Page d’Identité)',
                            'it-IT': 'Passaporto Valido (Pagina Dati)',
                          })}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums">PDF · 1,4 MB · 28m</p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-emerald-400 shrink-0">
                        {pickLocale({
                          'pt-BR': 'Validado',
                          'es-CL': 'Validado',
                          'en-US': 'Verified',
                          'fr-FR': 'Validé',
                          'it-IT': 'Verificato',
                        })}
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">
                          {pickLocale({
                            'pt-BR': 'Antecedentes Polícia Federal + Apostila de Haia',
                            'es-CL': 'Antecedentes Penales + Apostilla de La Haya',
                            'en-US': 'Criminal Background Record + Hague Apostille',
                            'fr-FR': 'Casier Judiciaire + Apostille de La Haye',
                            'it-IT': 'Casellario Penale + Apostille dell’Aia',
                          })}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums">PDF · 0,9 MB · 14d / 60d</p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-emerald-400 shrink-0">
                        {pickLocale({
                          'pt-BR': 'Na janela',
                          'es-CL': 'En plazo',
                          'en-US': 'In window',
                          'fr-FR': 'Dans le délai',
                          'it-IT': 'Nei termini',
                        })}
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">
                          {pickLocale({
                            'pt-BR': 'Fotografia Digital Padrão Cédula Chilena',
                            'es-CL': 'Fotografía Digital Estándar Cédula Chilena',
                            'en-US': 'Digital Photo (Chilean ID Standard)',
                            'fr-FR': 'Photo Numérique Standard Carte Chilienne',
                            'it-IT': 'Foto Digitale Standard Cédula Cilena',
                          })}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums">JPG · 420 KB · OK</p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-emerald-400 shrink-0">
                        {pickLocale({
                          'pt-BR': 'Validado',
                          'es-CL': 'Validado',
                          'en-US': 'Verified',
                          'fr-FR': 'Validé',
                          'it-IT': 'Verificato',
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeStep === 'comprovante' && (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono text-[#60A5FA]">PASO 4 · COMPROBANTE DE ENVÍO SIMULADO</p>
                      <h3 className="text-base font-bold text-white mt-1">
                        {pickLocale({
                          'pt-BR': 'Recibo de Treino & Relatório de Prontidão',
                          'es-CL': 'Recibo de Entrenamiento con Puntaje de Preparación',
                          'en-US': 'Practice Receipt & Readiness Score',
                          'fr-FR': 'Reçu d’Entraînement & Score de Préparation',
                          'it-IT': 'Ricevuta di Prova & Punteggio di Preparazione',
                        })}
                      </h3>
                    </div>
                    <Sparkles className="w-5 h-5 text-[#C9A86A] shrink-0" />
                  </div>
                  <div className="p-4 rounded-lg bg-[#0A1120] border border-emerald-500/35 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-400">PROTOCOLO SIMULADO</span>
                      <span className="font-mono font-bold text-[#C9A86A] tabular-nums">SIM-CL-2026-8419</span>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs">
                      <div>
                        <p className="text-[10px] text-slate-400">
                          {pickLocale({
                            'pt-BR': 'Subcategoria',
                            'es-CL': 'Subcategoría',
                            'en-US': 'Subcategory',
                            'fr-FR': 'Catégorie',
                            'it-IT': 'Categoria',
                          })}
                        </p>
                        <p className="font-semibold text-white mt-0.5">Cód. 15 Mercosur</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">
                          {pickLocale({
                            'pt-BR': 'Erros evitados',
                            'es-CL': 'Errores evitados',
                            'en-US': 'Pending issues',
                            'fr-FR': 'Erreurs',
                            'it-IT': 'Criticità',
                          })}
                        </p>
                        <p className="font-mono font-semibold text-emerald-400 mt-0.5 tabular-nums">0</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">
                          {pickLocale({
                            'pt-BR': 'Prontidão',
                            'es-CL': 'Preparación',
                            'en-US': 'Readiness',
                            'fr-FR': 'Préparation',
                            'it-IT': 'Prontezza',
                          })}
                        </p>
                        <p className="font-mono font-semibold text-white mt-0.5 tabular-nums">100%</p>
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {pickLocale({
                      'pt-BR': 'Ao concluir o treino no simulador, você chega ao portal oficial do SERMIG sabendo exatamente cada campo, anexo e próximo passo até o Estampado Electrónico.',
                      'es-CL': 'Al completar la simulación, llegas al envío real en el SERMIG sabiendo exactamente cada campo, archivo y paso posterior hasta el Estampado Electrónico.',
                      'en-US': 'After completing the simulation, you enter the official SERMIG portal knowing every field, upload, and post-approval step through Estampado Electrónico.',
                      'fr-FR': 'Après la simulation, vous accédez au portail officiel SERMIG en connaissant chaque champ, pièce et étape jusqu’à l’Estampado Electrónico.',
                      'it-IT': 'Completata la simulazione, accedi al portale SERMIG conoscendo ogni campo, allegato e passaggio fino all’Estampado Electrónico.',
                    })}
                  </p>
                </div>
              )}

              {/* Bottom Footer Bar inside Preview Window */}
              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px]">
                <span className="text-slate-400">
                  {pickLocale({
                    'pt-BR': 'Recurso liberado pelo consultor diretamente no seu Portal do Cliente.',
                    'es-CL': 'Incluido para clientes con portal habilitado por la consultoría.',
                    'en-US': 'Unlocked directly inside your Client Portal by our advisory team.',
                    'fr-FR': 'Activé directement dans votre Portail Client par notre équipe.',
                    'it-IT': 'Abilitato direttamente nel tuo Portale Clienti dal nostro team.',
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const idx = PREVIEW_STEPS.findIndex((s) => s.id === activeStep);
                    const next = PREVIEW_STEPS[(idx + 1) % PREVIEW_STEPS.length];
                    setActiveStep(next.id);
                  }}
                  className="font-semibold text-[#60A5FA] hover:text-white transition-colors whitespace-nowrap"
                >
                  {pickLocale({
                    'pt-BR': 'Ver próxima tela →',
                    'es-CL': 'Siguiente pantalla →',
                    'en-US': 'Next screen →',
                    'fr-FR': 'Écran suivant →',
                    'it-IT': 'Schermata successiva →',
                  })}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Wrapper>
  );
};
