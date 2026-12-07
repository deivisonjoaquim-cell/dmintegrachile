import React, { useState } from 'react';
import { Layers, LayoutDashboard, Monitor } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { InteractiveJourneyShowcase } from './InteractiveJourneyShowcase';
import { PortalPreviewShowcase } from './PortalPreviewShowcase';
import { SermigSimulatorShowcase } from './SermigSimulatorShowcase';

interface HomeExperienceHubProps {
  sectionPad: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  imagemUrl?: string;
  whatsapp: string;
  onNavigateAction: (dest: string) => void;
}

type ExperienceTabId = 'jornada' | 'portal' | 'simulador';

export const HomeExperienceHub: React.FC<HomeExperienceHubProps> = ({
  sectionPad,
  eyebrow,
  title,
  subtitle,
  imagemUrl,
  whatsapp,
  onNavigateAction,
}) => {
  const { pickLocale } = useLanguage();
  const [activeTab, setActiveTab] = useState<ExperienceTabId>('jornada');

  const tabs: Array<{
    id: ExperienceTabId;
    num: string;
    label: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'jornada',
      num: '01',
      label: pickLocale({
        'pt-BR': 'Jornada em 4 Fases',
        'es-CL': 'Ruta en 4 Fases',
        'en-US': '4-Stage Journey',
        'fr-FR': 'Parcours en 4 Étapes',
        'it-IT': 'Percorso in 4 Fasi',
      }),
      sub: pickLocale({
        'pt-BR': 'Do Brasil até Visto e RUT',
        'es-CL': 'De Brasil hasta Visa y RUT',
        'en-US': 'From Brazil to Visa & RUT',
        'fr-FR': 'Du Brésil jusqu’au Visa et RUT',
        'it-IT': 'Dal Brasile a Visto e RUT',
      }),
      icon: Layers,
    },
    {
      id: 'portal',
      num: '02',
      label: pickLocale({
        'pt-BR': 'Portal do Cliente',
        'es-CL': 'Portal del Cliente',
        'en-US': 'Client Portal',
        'fr-FR': 'Portail Client',
        'it-IT': 'Portale Clienti',
      }),
      sub: pickLocale({
        'pt-BR': 'Documentos, prazos e 90 dias',
        'es-CL': 'Documentos, plazos y 90 días',
        'en-US': 'Documents, timelines & 90 days',
        'fr-FR': 'Documents, délais et 90 jours',
        'it-IT': 'Documenti, scadenze e 90 giorni',
      }),
      icon: LayoutDashboard,
    },
    {
      id: 'simulador',
      num: '03',
      label: pickLocale({
        'pt-BR': 'Simulador SERMIG',
        'es-CL': 'Simulador SERMIG',
        'en-US': 'SERMIG Simulator',
        'fr-FR': 'Simulateur SERMIG',
        'it-IT': 'Simulatore SERMIG',
      }),
      sub: pickLocale({
        'pt-BR': 'Treine antes do protocolo real',
        'es-CL': 'Practica antes del envío real',
        'en-US': 'Practice before official filing',
        'fr-FR': 'Entraînez-vous avant le dépôt réel',
        'it-IT': 'Esercitati prima dell’invio ufficiale',
      }),
      icon: Monitor,
    },
  ];

  return (
    <section
      id="sec-como-funciona"
      data-testid="home-experience-hub"
      className={`${sectionPad} bg-white dark:bg-[#0D1422] border-t border-[#E5E7EB] dark:border-[#1E293B] text-[#0B1628] dark:text-white scroll-mt-20`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
        {/* Unified Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 space-y-2.5">
            <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
              {eyebrow ||
                pickLocale({
                  'pt-BR': 'Como Funciona na Prática',
                  'es-CL': 'Cómo Funciona en la Práctica',
                  'en-US': 'How It Works in Practice',
                  'fr-FR': 'Comment Cela Fonctionne',
                  'it-IT': 'Come Funziona nella Pratica',
                })}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.12] text-[#0B1628] dark:text-white text-balance">
              {title ||
                pickLocale({
                  'pt-BR': 'Da decisão no Brasil ao visto aprovado e RUT no Chile, sem imprevistos',
                  'es-CL': 'De Brasil a tu visa aprobada y RUT en Chile, con transparencia total',
                  'en-US': 'From initial decision to approved visa and RUT in Chile, with full clarity',
                  'fr-FR': 'De votre projet initial au visa approuvé et au RUT au Chili, sans imprévu',
                  'it-IT': 'Dalla scelta iniziale al visto approvato e al RUT in Cile, senza imprevisti',
                })}
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed">
              {subtitle ||
                pickLocale({
                  'pt-BR':
                    'Navegue pelas 4 fases da assessoria, veja o Portal do Cliente por dentro e conheça a prévia do Simulador SERMIG.',
                  'es-CL':
                    'Explora las 4 fases del proceso, conoce por dentro el Portal del Cliente y prueba la vista previa del Simulador SERMIG.',
                  'en-US':
                    'Explore all 4 advisory stages, look inside the Client Portal, and preview our interactive SERMIG Simulator.',
                  'fr-FR':
                    'Parcourez les 4 étapes de l’accompagnement, découvrez le Portail Client et testez l’aperçu du Simulateur SERMIG.',
                  'it-IT':
                    'Esplora le 4 fasi della consulenza, scopri il Portale Clienti dall’interno e prova l’anteprima del Simulatore SERMIG.',
                })}
            </p>
          </div>
        </div>

        {/* 3-Tab Executive Switcher */}
        <div
          role="tablist"
          aria-label={pickLocale({
            'pt-BR': 'Experiência prática da consultoria',
            'es-CL': 'Experiencia práctica de la consultoría',
            'en-US': 'Hands-on advisory experience',
            'fr-FR': 'Expérience pratique du cabinet',
            'it-IT': 'Esperienza pratica della consulenza',
          })}
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`experience-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`text-left px-5 py-4 rounded-xl border transition-all flex items-center gap-3.5 ${
                  active
                    ? 'bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#070E1C] dark:border-[#E5C77B] shadow-sm'
                    : 'bg-[#F7F8FA] dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200 border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#0F3D91] dark:hover:border-[#C9A86A]'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-white/10 dark:bg-[#070E1C]/15 text-[#E5C77B] dark:text-[#070E1C]'
                      : 'bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] text-[#0F3D91] dark:text-[#60A5FA]'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-snug truncate">
                    <span
                      className={`font-mono text-xs mr-1.5 tabular-nums ${
                        active ? 'text-[#E5C77B] dark:text-[#070E1C]' : 'text-[#8C6D14] dark:text-[#C9A86A]'
                      }`}
                    >
                      {tab.num}.
                    </span>
                    {tab.label}
                  </p>
                  <p
                    className={`text-xs truncate mt-0.5 ${
                      active ? 'text-slate-300 dark:text-[#070E1C]/80' : 'text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    {tab.sub}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Interactive Experience Stage */}
        <div role="tabpanel">
          {activeTab === 'jornada' && (
            <InteractiveJourneyShowcase
              embedded
              sectionPad=""
              imagemUrl={imagemUrl}
              onNavigateAction={onNavigateAction}
            />
          )}

          {activeTab === 'portal' && (
            <PortalPreviewShowcase
              embedded
              sectionPad=""
              onNavigateAction={onNavigateAction}
            />
          )}

          {activeTab === 'simulador' && (
            <SermigSimulatorShowcase
              embedded
              whatsapp={whatsapp}
              onNavigateAction={onNavigateAction}
            />
          )}
        </div>
      </div>
    </section>
  );
};
