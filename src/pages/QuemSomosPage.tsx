import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, MessageCircle, Quote } from 'lucide-react';
import { ClientResultsGallery } from '../components/about/ClientResultsGallery';
import { OfficeOperationsCarousel } from '../components/about/OfficeOperationsCarousel';
import { LegalBaseModal } from '../components/LegalBaseModal';
import { OptimizedImage } from '../components/OptimizedImage';
import { useSeoMetadata } from '../components/ui/DesignSystem';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { fetchPublicClientTestimonials } from '../services/firestoreService';
import { mergeVerifiedTestimonials } from '../utils/clientTestimonials';
import { buildWhatsAppUrl, sanitizeHtml } from '../utils/formatters';
import { prefetchRouteChunk } from '../utils/routePrefetch';

interface QuemSomosPageProps {
  onNavigate: (path: string) => void;
}

export const QuemSomosPage: React.FC<QuemSomosPageProps> = ({ onNavigate }) => {
  const { siteContent, empresa, legalSources } = useApp();
  const { isPtBR, pickLocale, translateText } = useLanguage();
  const [lawModalOpen, setLawModalOpen] = useState(false);

  const quemSomos = siteContent.find((s) => s.secao === 'quem_somos');
  const meta = (quemSomos?.metadados || {}) as Record<string, string>;
  const timeline = empresa.quemSomosMarcoHistorico || [];

  const [cloudTestimonials, setCloudTestimonials] = useState<
    Awaited<ReturnType<typeof fetchPublicClientTestimonials>>
  >([]);

  useEffect(() => {
    let active = true;
    void fetchPublicClientTestimonials()
      .then((rows) => {
        if (active) setCloudTestimonials(rows);
      })
      .catch(() => {
        // Keep hidden safely if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const testimonials = useMemo(
    () =>
      mergeVerifiedTestimonials(cloudTestimonials, empresa.depoimentosAutorizados, 3).map((item) => ({
        id: item.id,
        nome: item.nome,
        cidadeOrigem: item.cidadeOrigem,
        subcategoria: item.subcategoria,
        origemDestino:
          [item.cidadeOrigem, item.cidadeDestino].filter(Boolean).join(' → ') ||
          item.cidadeOrigem ||
          'Brasil → Chile',
        rotaServico: item.subcategoria || 'Residência no Chile',
        depoimento: item.depoimento,
        autorizado: true,
        dataAutorizacao: item.createdAt,
      })),
    [cloudTestimonials, empresa.depoimentosAutorizados],
  );

  const hasAuthorizedTestimonials = testimonials.length > 0;

  const whatsappUrl = buildWhatsAppUrl(
    empresa.whatsapp,
    pickLocale({
      'pt-BR': 'Olá! Conheci a história da D&M Integra Chile e gostaria de tirar dúvidas sobre minha mudança para o Chile.',
      'es-CL': '¡Hola! Conocí la trayectoria de D&M Integra Chile y me gustaría resolver dudas sobre mi mudanza a Chile.',
      'en-US': 'Hello! I learned about D&M Integra Chile and would like to ask a few questions about moving to Chile.',
      'fr-FR': 'Bonjour ! J’ai découvert le parcours de D&M Integra Chile et je souhaite poser quelques questions sur mon projet au Chili.',
      'it-IT': 'Ciao! Ho conosciuto la storia di D&M Integra Chile e vorrei chiarire alcuni dubbi sul mio trasferimento in Cile.',
    }),
  );

  useSeoMetadata({
    title: pickLocale({
      'pt-BR': quemSomos?.seoTitulo || `Quem Somos | ${empresa.nome_empresa}`,
      'es-CL': `Quiénes Somos | ${empresa.nome_empresa}`,
      'en-US': `About Us | ${empresa.nome_empresa}`,
      'fr-FR': `À Propos | ${empresa.nome_empresa}`,
      'it-IT': `Chi Siamo | ${empresa.nome_empresa}`,
    }),
    description: pickLocale({
      'pt-BR':
        quemSomos?.seoDescricao ||
        quemSomos?.subtitulo ||
        'Conheça a direção técnica, o método de trabalho e os critérios jurídicos da D&M Integra Chile para processos de Visto no SERMIG e emissão do RUT.',
      'es-CL':
        'Conoce a nuestro equipo y nuestra asesoría exclusiva en inmigración (Visa SERMIG y RUT), con derivación curada de aliados de confianza en Chile.',
      'en-US':
        'Meet our team and discover our dedicated immigration advisory (SERMIG Visa and RUT) with curated referrals to trusted specialists in Chile.',
      'fr-FR':
        'Découvrez notre équipe et notre accompagnement dédié à l’immigration au Chili (Visa SERMIG et RUT) avec mise en relation de partenaires vérifiés.',
      'it-IT':
        'Conosci il nostro team e la consulenza dedicata all’immigrazione in Cile (Visto SERMIG e RUT), con segnalazione curata di partner affidabili.',
    }),
    orgName: empresa.nome_empresa,
    email: empresa.email,
    whatsapp: empresa.whatsapp,
  });

  const formacaoLines = pickLocale({
    'pt-BR':
      meta.formacao ||
      'Bacharel em Direito (Graduação de Nível Superior)\nEspecialista (Pós-graduação Lato Sensu) em Direito Penal e Processo Penal\nSólida base jurídica com foco em legislação, conformidade normativa e análise processual.',
    'es-CL':
      'Licenciatura en Derecho (Formación Jurídica Universitaria)\nEspecialización (Posgrado Lato Sensu) en Derecho Penal y Procesal Penal\nSólida base jurídica con foco en legislación migratoria, conformidad normativa y análisis procesal.',
    'en-US':
      'Bachelor of Laws (LL.B. University Legal Degree)\nPostgraduate Specialization in Criminal Law and Criminal Procedure\nStrong legal foundation focused on immigration regulation, compliance, and procedural analysis.',
    'fr-FR':
      'Licence en Droit (Formation Juridique Universitaire)\nSpécialisation post-universitaire en Droit Pénal et Procédure Pénale\nBase juridique solide axée sur la législation migratoire, la conformité et l’analyse procédurale.',
    'it-IT':
      'Laurea in Giurisprudenza (Formazione Giuridica Universitaria)\nSpecializzazione post-laurea in Diritto Penale e Procedura Penale\nSolida base giuridica focalizzata su normativa migratoria, conformità e analisi procedurale.',
  })
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const experienciaLines = pickLocale({
    'pt-BR': translateText(
      meta.experiencia ||
        'Atuamos exclusivamente na assessoria de imigração do Brasil para o Chile — conduzindo trâmites de Residência Temporal, Acordo Mercosul, Reunificação Familiar, Estampado Electrónico e emissão da Cédula (RUT).\nPara imóveis, traduções juramentadas, contabilidade ou advocacia complementar, atuamos como ponte de indicação curada para parceiros independentes de confiança.',
    ),
    'es-CL':
      'Actuamos exclusivamente en asesoría de inmigración de Brasil hacia Chile — conduciendo trámites de Residencia Temporal, Acuerdo Mercosur, Reunificación Familiar, Estampado Electrónico y emisión de Cédula (RUT).\nPara vivienda, traducciones juradas, contabilidad o abogacía complementaria, actuamos como puente transparente hacia aliados independientes de confianza.',
    'en-US':
      'We focus exclusively on immigration advisory to Chile — handling Temporary Residence, Mercosur Agreement, Family Reunification, Electronic Stamping, and National ID (RUT) issuance.\nFor housing, certified translations, accounting, or complementary legal counsel, we provide transparent referrals to vetted independent partners.',
    'fr-FR':
      'Nous intervenons exclusivement en conseil d’immigration vers le Chili — Résidence Temporaire, Accord Mercosur, Regroupement Familial, Estampage Électronique et obtention du RUT.\nPour le logement, les traductions assermentées, la comptabilité ou un conseil juridique complémentaire, nous orientons vers des partenaires indépendants vérifiés.',
    'it-IT':
      'Operiamo esclusivamente nella consulenza migratoria verso il Cile — Residenza Temporanea, Accordo Mercosur, Ricongiungimento Familiare, Timbro Elettronico ed emissione della Cédula (RUT).\nPer immobili, traduzioni giurate, contabilità o assistenza legale complementare, offriamo segnalazioni trasparenti a partner indipendenti selezionati.',
  })
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const expertiseItems = [
    {
      number: '01.',
      title: pickLocale({
        'pt-BR': translateText(meta.formacaoTitulo) || 'Formação Acadêmica e Base Jurídica',
        'es-CL': 'Formación Académica y Base Jurídica',
        'en-US': 'Academic Background & Legal Foundation',
        'fr-FR': 'Formation Académique & Base Juridique',
        'it-IT': 'Formazione Accademica e Base Giuridica',
      }),
      lines: formacaoLines,
    },
    {
      number: '02.',
      title: pickLocale({
        'pt-BR': translateText(meta.experienciaTitulo) || 'Atuação Exclusiva em Assessoria de Imigração',
        'es-CL': 'Actuación Exclusiva en Asesoría de Inmigración',
        'en-US': 'Dedicated Immigration Advisory Focus',
        'fr-FR': 'Expertise Exclusive en Conseil Migratoire',
        'it-IT': 'Focus Esclusivo sulla Consulenza Migratoria',
      }),
      lines: experienciaLines,
    },
    {
      number: '03.',
      title: pickLocale({
        'pt-BR': 'Ética, Previsibilidade e Sigilo (LGPD)',
        'es-CL': 'Ética, Previsibilidad y Sigilo (LGPD / Ley 19.628)',
        'en-US': 'Ethics, Predictability & Privacy (LGPD / Law 19.628)',
        'fr-FR': 'Éthique, Prévisibilité & Confidentialité (LGPD / Loi 19.628)',
        'it-IT': 'Etica, Prevedibilità e Riservatezza (LGPD / Legge 19.628)',
      }),
      lines: [
        pickLocale({
          'pt-BR':
            translateText(meta.missao) ||
            'Conduzir cada processo com transparência documental, cumprimento rigoroso de prazos e respeito integral à LGPD (Lei brasileira nº 13.709/2018).',
          'es-CL':
            'Conducir cada proceso con transparencia documental, cumplimiento riguroso de plazos y protección integral de datos bajo la LGPD (Brasil) y Ley Nº 19.628 (Chile).',
          'en-US':
            'Lead every case with full document transparency, strict deadline discipline, and complete data protection under LGPD (Brazil) and Law 19.628 (Chile).',
          'fr-FR':
            'Conduire chaque dossier avec transparence documentaire, respect strict des délais et protection intégrale des données selon la LGPD et la Loi chilienne 19.628.',
          'it-IT':
            'Gestire ogni pratica con trasparenza documentale, rigoroso rispetto delle scadenze e piena tutela dei dati secondo la LGPD e la Legge cilena 19.628.',
        }),
      ],
    },
    {
      number: '04.',
      title: pickLocale({
        'pt-BR': 'Domínio das Normas Migratórias do Chile',
        'es-CL': 'Dominio de las Normas Migratorias de Chile',
        'en-US': 'Mastery of Chilean Immigration Regulations',
        'fr-FR': 'Maîtrise de la Réglementation Migratoire Chilienne',
        'it-IT': 'Padronanza delle Norme Migratorie del Cile',
      }),
      lines: [
        pickLocale({
          'pt-BR':
            meta.credenciais ||
            'Atuação fundamentada na Ley chilena Nº 21.325, no Decreto Nº 177/2022, no Acordo Mercosul e nas diretrizes oficiais do SERMIG.',
          'es-CL':
            'Actuación fundamentada en la Ley chilena Nº 21.325, el Decreto Supremo Nº 177/2022, el Acuerdo Mercosur y las directrices oficiales del SERMIG.',
          'en-US':
            'Advisory grounded in Chilean Law No. 21.325, Supreme Decree No. 177/2022, the Mercosur Agreement, and official SERMIG guidelines.',
          'fr-FR':
            'Accompagnement fondé sur la Loi chilienne n° 21.325, le Décret Suprême n° 177/2022, l’Accord Mercosur et les directives officielles du SERMIG.',
          'it-IT':
            'Consulenza basata sulla Legge cilena n. 21.325, sul Decreto Supremo n. 177/2022, sull’Accordo Mercosur e sulle linee guida ufficiali del SERMIG.',
        }),
      ],
    },
  ];

  const responsibleName =
    meta.responsavel ||
    empresa.responsavel_tecnico ||
    pickLocale({
      'pt-BR': 'Direção Técnica',
      'es-CL': 'Dirección Técnica',
      'en-US': 'Technical Direction',
      'fr-FR': 'Direction Technique',
      'it-IT': 'Direzione Tecnica',
    });

  return (
    <div className="bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
      {/* 1. Abertura Editorial Humana & Institucional */}
      <section className="bg-white dark:bg-[#0D1422] border-b border-[#E5E7EB] dark:border-[#1E293B] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#60A5FA]">
              {pickLocale({
                'pt-BR': `Quem Cuida da Sua Mudança · ${empresa.nome_empresa}`,
                'es-CL': `Quién Cuida tu Mudanza · ${empresa.nome_empresa}`,
                'en-US': `Who Guides Your Move · ${empresa.nome_empresa}`,
                'fr-FR': `Qui Accompagne Votre Projet · ${empresa.nome_empresa}`,
                'it-IT': `Chi Segue il Tuo Trasferimento · ${empresa.nome_empresa}`,
              })}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-[1.07] text-balance">
              {pickLocale({
                'pt-BR':
                  translateText(quemSomos?.titulo) ||
                  'Rigor técnico no processo, acolhimento real com a sua família',
                'es-CL': 'Rigor técnico en el proceso, acompañamiento cercano para tu familia',
                'en-US': 'Technical rigor in every filing, genuine care for your family',
                'fr-FR': 'Rigueur technique dans le dossier, accompagnement humain pour votre famille',
                'it-IT': 'Rigore tecnico nella pratica, vicinanza autentica per la tua famiglia',
              })}
            </h1>
            {isPtBR && quemSomos?.subtitulo ? (
              <p className="text-base sm:text-lg text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-2xl">
                {translateText(quemSomos.subtitulo)}
              </p>
            ) : !isPtBR ? (
              <p className="text-base sm:text-lg text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-2xl">
                {pickLocale({
                  'pt-BR': '',
                  'es-CL':
                    'Asesoría técnica en visados ante el SERMIG, emisión de RUT y orientación normativa para quienes planean vivir o emprender en Chile con tranquilidad.',
                  'en-US':
                    'Technical advisory for SERMIG visas, RUT registration, and legal compliance for professionals and families planning a safe move to Chile.',
                  'fr-FR':
                    'Conseil technique pour les visas SERMIG, l’obtention du RUT et la conformité légale des professionnels et familles qui s’installent au Chili.',
                  'it-IT':
                    'Consulenza tecnica per visti SERMIG, ottenimento del RUT e conformità normativa per professionisti e famiglie che si trasferiscono in Cile.',
                })}
              </p>
            ) : null}
            {isPtBR && quemSomos?.conteudoHtml && (
              <div
                className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-2xl"
                dangerouslySetInnerHTML={{
                  __html: sanitizeHtml(translateText(quemSomos.conteudoHtml)),
                }}
              />
            )}

            {/* Indicadores editoriais sem caixas (zero pills) */}
            <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-2xl">
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                  {pickLocale({
                    'pt-BR': '100% em Português',
                    'es-CL': 'Trato Directo Bilingüe',
                    'en-US': 'Direct Multilingual Support',
                    'fr-FR': 'Accompagnement Direct',
                    'it-IT': 'Supporto Diretto Chiaro',
                  })}
                </p>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  {pickLocale({
                    'pt-BR': 'Atendimento direto · sem juridiquês',
                    'es-CL': 'Atención directa · sin tecnicismos',
                    'en-US': 'Direct advisory · no legal jargon',
                    'fr-FR': 'Contact direct · sans jargon complexe',
                    'it-IT': 'Contatto diretto · linguaggio chiaro',
                  })}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                  Ley Nº 21.325
                </p>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  {pickLocale({
                    'pt-BR': 'SERMIG · Acordo Mercosul · RUT',
                    'es-CL': 'SERMIG · Acuerdo Mercosur · RUT',
                    'en-US': 'SERMIG · Mercosur Agreement · RUT',
                    'fr-FR': 'SERMIG · Accord Mercosur · RUT',
                    'it-IT': 'SERMIG · Accordo Mercosur · RUT',
                  })}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                  {pickLocale({
                    'pt-BR': 'Conformidade LGPD',
                    'es-CL': 'Conformidad LGPD',
                    'en-US': 'LGPD Compliance',
                    'fr-FR': 'Conformité LGPD',
                    'it-IT': 'Conformità LGPD',
                  })}
                </p>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  {pickLocale({
                    'pt-BR': 'Sigilo absoluto dos seus documentos',
                    'es-CL': 'Confidencialidad total de tu dossier',
                    'en-US': 'Strict confidentiality for your dossier',
                    'fr-FR': 'Confidentialité totale de vos documents',
                    'it-IT': 'Massima riservatezza per i tuoi documenti',
                  })}
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onMouseEnter={() => prefetchRouteChunk('/diagnostico')}
                onClick={() => onNavigate('/diagnostico')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-[#E5C77B] hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                {pickLocale({
                  'pt-BR': 'Iniciar Diagnóstico Gratuito',
                  'es-CL': 'Iniciar Diagnóstico Gratuito',
                  'en-US': 'Start Free Diagnosis',
                  'fr-FR': 'Démarrer le Diagnostic Gratuit',
                  'it-IT': 'Avvia Diagnosi Gratuita',
                })}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setLawModalOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-sm font-medium text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
                {pickLocale({
                  'pt-BR': 'Entender as regras do Chile',
                  'es-CL': 'Entender las reglas de Chile',
                  'en-US': 'Understand Chile’s rules',
                  'fr-FR': 'Comprendre les règles au Chili',
                  'it-IT': 'Comprendere le regole in Cile',
                })}
              </button>
            </div>
          </div>

          {/* Retrato Executivo da Liderança com legenda limpa abaixo */}
          <div className="lg:col-span-5">
            <figure className="max-w-[400px] mx-auto space-y-3.5">
              <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#151F32]">
                {quemSomos?.imagemUrl ? (
                  <OptimizedImage
                    src={quemSomos.imagemUrl}
                    alt={responsibleName}
                    priority
                    sizes="(max-width: 1024px) 100vw, 400px"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#6B7280] dark:text-slate-400 text-sm">
                    {pickLocale({
                      'pt-BR': 'Foto institucional',
                      'es-CL': 'Foto institucional',
                      'en-US': 'Institutional portrait',
                      'fr-FR': 'Portrait institutionnel',
                      'it-IT': 'Foto istituzionale',
                    })}
                  </div>
                )}
              </div>
              <figcaption className="flex items-baseline justify-between gap-4 px-1">
                <div>
                  <p className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                    {responsibleName}
                  </p>
                  <p className="text-xs text-[#6B7280] dark:text-slate-400">
                    {pickLocale({
                      'pt-BR': 'Direção Técnica & Consultoria Migratória',
                      'es-CL': 'Dirección Técnica y Consultoría Migratoria',
                      'en-US': 'Technical Direction & Immigration Advisory',
                      'fr-FR': 'Direction Technique & Conseil Migratoire',
                      'it-IT': 'Direzione Tecnica & Consulenza Migratoria',
                    })}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[#0F3D91] dark:text-[#60A5FA] shrink-0">
                  BR · CL
                </span>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 2. Clientes Atendidos — Entregas de Visto & Cédula (RUT) no Escritório */}
      <section
        id="clientes-atendidos"
        data-testid="quem-somos-client-results"
        className="bg-[#F7F8FA] dark:bg-[#070B12] border-b border-[#E5E7EB] dark:border-[#1E293B] py-20 lg:py-24"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <ClientResultsGallery variant="full" />
        </div>
      </section>

      {/* 3. Expertise da Equipe & Credenciais (Layout Editorial Assimétrico) */}
      <section className="bg-white dark:bg-[#0D1422] border-b border-[#E5E7EB] dark:border-[#1E293B] py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Coluna de Liderança e Filosofia */}
            <div className="lg:col-span-5 space-y-8">
              <div className="space-y-3">
                <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#60A5FA]">
                  {pickLocale({
                    'pt-BR': 'Expertise & Compromisso Humano',
                    'es-CL': 'Experiencia y Compromiso Humano',
                    'en-US': 'Expertise & Human Commitment',
                    'fr-FR': 'Expertise & Engagement Humain',
                    'it-IT': 'Competenza e Impegno Umano',
                  })}
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-[1.12] text-balance">
                  {pickLocale({
                    'pt-BR': 'Precisão jurídica para proteger seu projeto. Escuta humana para acolher sua história.',
                    'es-CL': 'Precisión jurídica para proteger tu proyecto. Escucha humana para acompañar tu historia.',
                    'en-US': 'Legal precision to protect your move. Human attention to support your story.',
                    'fr-FR': 'Précision juridique pour protéger votre projet. Écoute humaine pour accompagner votre histoire.',
                    'it-IT': 'Precisione giuridica per tutelare il tuo progetto. Ascolto umano per accompagnare la tua storia.',
                  })}
                </h2>
                <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed">
                  {pickLocale({
                    'pt-BR': 'Mudar de país envolve carreira, patrimônio e a tranquilidade de quem você ama. Conduzimos sua regularização migratória com método, clareza de prazos e transparência total em cada decisão.',
                    'es-CL': 'Mudarse de país involucra carrera, patrimonio y la tranquilidad de quienes amas. Conducimos tu regularización migratoria con método, claridad de plazos y total transparencia en cada decisión.',
                    'en-US': 'Moving abroad involves your career, assets, and your family’s peace of mind. We manage your immigration process with clear milestones, strict deadline control, and complete transparency.',
                    'fr-FR': 'Changer de pays engage votre carrière, votre patrimoine et la sérénité de vos proches. Nous pilotons votre régularisation avec méthode, maîtrise des délais et totale transparence.',
                    'it-IT': 'Cambiare paese coinvolge carriera, patrimonio e la serenità dei tuoi cari. Gestiamo la tua regolarizzazione con metodo, chiarezza sulle scadenze e piena trasparenza.',
                  })}
                </p>
              </div>

              <div className="rounded-2xl bg-[#070E1C] text-white p-7 sm:p-8 space-y-6 border border-white/10">
                <div className="space-y-1.5">
                  <p className="font-mono text-[11px] text-[#C9A86A]">
                    {pickLocale({
                      'pt-BR': '01. Foco Técnico · Imigração',
                      'es-CL': '01. Enfoque Técnico · Inmigración',
                      'en-US': '01. Technical Focus · Immigration',
                      'fr-FR': '01. Focus Technique · Immigration',
                      'it-IT': '01. Focus Tecnico · Immigrazione',
                    })}
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {pickLocale({
                      'pt-BR': 'Visto SERMIG e RUT',
                      'es-CL': 'Visa SERMIG y RUT',
                      'en-US': 'SERMIG Visa & RUT',
                      'fr-FR': 'Visa SERMIG et RUT',
                      'it-IT': 'Visto SERMIG e RUT',
                    })}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {pickLocale({
                      'pt-BR': 'Pedidos estruturados segundo a Ley Nº 21.325 e o Acordo Mercosul para blindar você contra rejeições, certidões vencidas e atrasos no SERMIG.',
                      'es-CL': 'Solicitudes estructuradas según la Ley Nº 21.325 y el Acuerdo Mercosur para protegerte contra rechazos, certificados vencidos y retrasos en el SERMIG.',
                      'en-US': 'Applications structured under Law No. 21.325 and the Mercosur Agreement to protect you from rejections, expired certificates, and SERMIG delays.',
                      'fr-FR': 'Dossiers structurés selon la Loi 21.325 et l’Accord Mercosur pour éviter les refus, les certificats expirés et les retards au SERMIG.',
                      'it-IT': 'Pratiche strutturate secondo la Legge 21.325 e l’Accordo Mercosur per proteggerti da rifiuti, certificati scaduti e ritardi al SERMIG.',
                    })}
                  </p>
                </div>

                <div className="pt-5 border-t border-white/10 space-y-1.5">
                  <p className="font-mono text-[11px] text-[#C9A86A]">
                    {pickLocale({
                      'pt-BR': '02. Ponte de Indicação Transparente',
                      'es-CL': '02. Puente de Derivación Transparente',
                      'en-US': '02. Transparent Referral Bridge',
                      'fr-FR': '02. Mise en Relation Transparente',
                      'it-IT': '02. Segnalazione Trasparente',
                    })}
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {pickLocale({
                      'pt-BR': 'Indicamos Parceiros Independentes de Confiança',
                      'es-CL': 'Derivamos a Aliados Independientes de Confianza',
                      'en-US': 'Trusted Independent Partner Referrals',
                      'fr-FR': 'Partenaires Indépendants de Confiance',
                      'it-IT': 'Partner Indipendenti Selezionati',
                    })}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {pickLocale({
                      'pt-BR': 'Para imóveis, traduções juramentadas, contabilidade e advocacia complementar, oferecemos indicação curada de parceiros independentes de confiança, com contratação direta.',
                      'es-CL': 'Para vivienda, traducciones juradas, contabilidad y abogacía complementaria, ofrecemos derivación curada a aliados independientes con contratación directa.',
                      'en-US': 'For housing, sworn translations, accounting, and complementary legal counsel, we offer curated introductions to trusted independent partners with direct engagement.',
                      'fr-FR': 'Pour l’immobilier, les traductions assermentées, la comptabilité ou un conseil juridique complémentaire, nous proposons des mises en relation directes avec des partenaires vérifiés.',
                      'it-IT': 'Per immobili, traduzioni giurate, contabilità e consulenza legale complementare, offriamo contatti diretti con partner indipendenti verificati.',
                    })}
                  </p>
                  <button
                    type="button"
                    onMouseEnter={() => prefetchRouteChunk('/parceiros')}
                    onClick={() => onNavigate('/parceiros')}
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#E5C77B] hover:text-white transition-colors"
                  >
                    {pickLocale({
                      'pt-BR': 'Conhecer Parceiros de Confiança',
                      'es-CL': 'Conocer Aliados de Confianza',
                      'en-US': 'Explore Trusted Partners',
                      'fr-FR': 'Découvrir nos Partenaires',
                      'it-IT': 'Scopri i Partner Verificati',
                    })}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="pt-5 border-t border-white/10 space-y-1.5">
                  <p className="font-mono text-[11px] text-[#C9A86A]">
                    {pickLocale({
                      'pt-BR': '03. Acolhimento & Sigilo',
                      'es-CL': '03. Cercanía y Sigilo',
                      'en-US': '03. Personal Care & Privacy',
                      'fr-FR': '03. Proximité & Confidentialité',
                      'it-IT': '03. Vicinanza e Riservatezza',
                    })}
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {pickLocale({
                      'pt-BR': 'Você Fala com Quem Acompanha Seu Caso',
                      'es-CL': 'Hablas Directamente con Quien Lleva tu Caso',
                      'en-US': 'Speak Directly with Your Case Advisor',
                      'fr-FR': 'Vous Parlez Directement à Votre Conseiller',
                      'it-IT': 'Parli Direttamente con Chi Segue il Tuo Caso',
                    })}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {pickLocale({
                      'pt-BR': 'Atendimento humano em português, total clareza de prazos e proteção absoluta dos seus documentos sob a LGPD.',
                      'es-CL': 'Atención humana cercana, claridad total en los plazos y resguardo estricto de tus documentos bajo LGPD y Ley Nº 19.628.',
                      'en-US': 'Responsive personal guidance, clear milestone tracking, and strict protection of your documents under LGPD and Chilean Law 19.628.',
                      'fr-FR': 'Suivi humain attentif, calendrier limpide et protection rigoureuse de vos documents selon la LGPD et la Loi 19.628.',
                      'it-IT': 'Assistenza umana dedicata, scadenze sempre chiare e tutela rigorosa dei documenti secondo la LGPD e la Legge 19.628.',
                    })}
                  </p>
                </div>
              </div>
            </div>

            {/* Coluna de Credenciais Numeradas (Hairlines limpos) */}
            <div className="lg:col-span-7 divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border-t border-b border-[#E5E7EB] dark:border-[#1E293B]">
              {expertiseItems.map((item) => (
                <div key={item.number} className="py-7 sm:py-8 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6">
                  <div className="sm:col-span-2">
                    <span className="font-mono text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                      {item.number}
                    </span>
                  </div>
                  <div className="sm:col-span-10 space-y-2.5">
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[#0B1628] dark:text-white tracking-tight">
                      {item.title}
                    </h3>
                    <div className="space-y-2 text-sm sm:text-[15px] text-[#4B5563] dark:text-slate-300 leading-relaxed">
                      {item.lines.map((line, idx) => (
                        <p key={idx}>{line}</p>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {timeline.length > 0 && (
            <div className="mt-20 pt-16 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-10">
              <div className="max-w-xl space-y-2">
                <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#60A5FA]">
                  {pickLocale({
                    'pt-BR': 'Nossa Trajetória',
                    'es-CL': 'Nuestra Trayectoria',
                    'en-US': 'Our Track Record',
                    'fr-FR': 'Notre Parcours',
                    'it-IT': 'La Nostra Storia',
                  })}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white">
                  {pickLocale({
                    'pt-BR': 'Marcos que consolidaram nosso método',
                    'es-CL': 'Hitos que consolidaron nuestro método',
                    'en-US': 'Milestones that shaped our methodology',
                    'fr-FR': 'Les étapes qui ont forgé notre méthode',
                    'it-IT': 'Tappe che hanno consolidato il nostro metodo',
                  })}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
                {timeline.map((m, idx) => (
                  <div
                    key={idx}
                    className="pt-6 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2.5"
                  >
                    <p className="text-lg font-bold font-mono tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
                      {m.ano}
                    </p>
                    <p className="font-display text-base font-bold text-[#0B1628] dark:text-white">
                      {translateText(m.titulo)}
                    </p>
                    <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                      {translateText(m.descricao)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. Perfis e Cenários Atendidos (ou Depoimentos Autorizados quando cadastrados) */}
      <section
        data-testid="quem-somos-testimonials"
        className="bg-[#F7F8FA] dark:bg-[#070B12] border-b border-[#E5E7EB] dark:border-[#1E293B] py-20 lg:py-24"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#60A5FA]">
                {hasAuthorizedTestimonials
                  ? pickLocale({
                      'pt-BR': 'Depoimentos Autorizados · Confiança na Prática',
                      'es-CL': 'Testimonios Autorizados · Confianza en la Práctica',
                      'en-US': 'Authorized Testimonials · Trust in Practice',
                      'fr-FR': 'Témoignages Autorisés · Confiance sur le Terrain',
                      'it-IT': 'Testimonianze Autorizzate · Fiducia sul Campo',
                    })
                  : pickLocale({
                      'pt-BR': 'Perfis e Cenários Atendidos · Método Aplicado',
                      'es-CL': 'Perfiles y Escenarios Atendidos · Método Aplicado',
                      'en-US': 'Profiles & Relocation Scenarios · Applied Method',
                      'fr-FR': 'Profils & Scénarios Accompagnés · Méthode Appliquée',
                      'it-IT': 'Profili e Scenari Seguiti · Metodo Applicato',
                    })}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-[1.12] text-balance">
                {hasAuthorizedTestimonials
                  ? pickLocale({
                      'pt-BR': 'Relatos autorizados de clientes atendidos',
                      'es-CL': 'Relatos autorizados de clientes atendidos',
                      'en-US': 'Authorized stories from our clients',
                      'fr-FR': 'Retours autorisés de nos clients',
                      'it-IT': 'Racconti autorizzati dei nostri clienti',
                    })
                  : pickLocale({
                      'pt-BR': 'Como estruturamos cada perfil do Brasil até o Chile',
                      'es-CL': 'Cómo estructuramos cada perfil desde Brasil hasta Chile',
                      'en-US': 'How we structure each profile from Brazil to Chile',
                      'fr-FR': 'Comment nous structurons chaque profil du Brésil au Chili',
                      'it-IT': 'Come strutturiamo ogni profilo dal Brasile al Cile',
                    })}
              </h2>
            </div>
            <p className="text-sm text-[#4B5563] dark:text-slate-400 max-w-sm">
              {hasAuthorizedTestimonials
                ? pickLocale({
                    'pt-BR': 'Depoimentos reais publicados somente mediante autorização expressa do titular.',
                    'es-CL': 'Testimonios reales publicados únicamente con autorización expresa del titular.',
                    'en-US': 'Verified testimonials published only with explicit client consent.',
                    'fr-FR': 'Témoignages réels publiés uniquement avec l’accord exprès du client.',
                    'it-IT': 'Testimonianze reali pubblicate solo con autorizzazione espressa del cliente.',
                  })
                : pickLocale({
                    'pt-BR': 'Exemplos práticos de como nossa consultoria online conduz o planejamento migratório do Brasil com suporte para todo o Chile.',
                    'es-CL': 'Ejemplos prácticos de cómo nuestra consultoría online conduce la planificación migratoria desde Brasil con soporte para todo Chile.',
                    'en-US': 'Practical examples of how our online advisory guides immigration planning from Brazil with support across Chile.',
                    'fr-FR': 'Exemples concrets de la façon dont notre conseil en ligne accompagne votre projet depuis le Brésil vers tout le Chili.',
                    'it-IT': 'Esempi pratici di come la nostra consulenza online guida la pianificazione migratoria dal Brasile verso tutto il Cile.',
                  })}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {testimonials.map((item, idx) => (
              <article
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] p-7 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  {hasAuthorizedTestimonials ? (
                    <Quote
                      className="w-5 h-5 text-[#B08D57] dark:text-[#C9A86A]"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="font-mono text-xs font-semibold text-[#0F3D91] dark:text-[#C9A86A]">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                  )}
                  <p className="text-sm sm:text-[15px] text-[#1F2937] dark:text-slate-200 leading-relaxed">
                    {hasAuthorizedTestimonials ? `“${item.depoimento}”` : item.depoimento}
                  </p>
                </div>

                <footer className="pt-5 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-1">
                  <p className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                    {item.nome}
                  </p>
                  <p className="text-xs text-[#4B5563] dark:text-slate-400">
                    {item.origemDestino}
                  </p>
                  <p className="font-mono text-[11px] text-[#0F3D91] dark:text-[#60A5FA]">
                    {item.rotaServico}
                  </p>
                </footer>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Carrossel Fotográfico Profissional — Operações Diárias no Escritório */}
      <section
        data-testid="quem-somos-office-gallery"
        className="bg-white dark:bg-[#0D1422] border-b border-[#E5E7EB] dark:border-[#1E293B] py-20 lg:py-24"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <OfficeOperationsCarousel />
        </div>
      </section>

      {/* 6. Convite Consultivo Final */}
      <section className="bg-[#070E1C] text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-xs text-[#E5C77B]">
              {pickLocale({
                'pt-BR': 'Próximo Passo · Atendimento Consultivo',
                'es-CL': 'Siguiente Paso · Atención Consultiva',
                'en-US': 'Next Step · Advisory Consultation',
                'fr-FR': 'Prochaine Étape · Accompagnement Conseil',
                'it-IT': 'Prossimo Passo · Consulenza Dedicata',
              })}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
              {pickLocale({
                'pt-BR': 'Pronto para organizar sua mudança para o Chile com clareza e método?',
                'es-CL': '¿Listo para organizar tu mudanza a Chile con claridad y método?',
                'en-US': 'Ready to organize your move to Chile with clarity and method?',
                'fr-FR': 'Prêt à organiser votre projet au Chili avec clarté et méthode ?',
                'it-IT': 'Pronto a organizzare il tuo trasferimento in Cile con chiarezza e metodo?',
              })}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {pickLocale({
                'pt-BR': 'Faça o diagnóstico gratuito em 2 minutos ou fale diretamente conosco pelo WhatsApp para tirar as suas dúvidas.',
                'es-CL': 'Completa el diagnóstico gratuito en 2 minutos o escríbenos directamente por WhatsApp para resolver tus dudas.',
                'en-US': 'Take the free 2-minute diagnosis or message us directly on WhatsApp to ask your questions.',
                'fr-FR': 'Faites le diagnostic gratuit en 2 minutes ou contactez-nous directement sur WhatsApp pour poser vos questions.',
                'it-IT': 'Completa la diagnosi gratuita in 2 minuti o scrivici direttamente su WhatsApp per chiarire ogni dubbio.',
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 shrink-0">
            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/diagnostico')}
              onClick={() => onNavigate('/diagnostico')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] transition-colors whitespace-nowrap shadow-[0_8px_24px_rgba(201,168,106,0.2)]"
            >
              {pickLocale({
                'pt-BR': 'Iniciar Diagnóstico Gratuito',
                'es-CL': 'Iniciar Diagnóstico Gratuito',
                'en-US': 'Start Free Diagnosis',
                'fr-FR': 'Démarrer le Diagnostic Gratuit',
                'it-IT': 'Avvia Diagnosi Gratuita',
              })}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-white/20 text-sm font-medium text-white hover:bg-white/10 dark:hover:bg-[#162238] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-[#E5C77B]" aria-hidden="true" />
              {pickLocale({
                'pt-BR': 'Falar no WhatsApp',
                'es-CL': 'Hablar por WhatsApp',
                'en-US': 'Chat on WhatsApp',
                'fr-FR': 'Parler sur WhatsApp',
                'it-IT': 'Parla su WhatsApp',
              })}
            </a>
          </div>
        </div>
      </section>

      <LegalBaseModal
        open={lawModalOpen}
        onClose={() => setLawModalOpen(false)}
        title={pickLocale({
          'pt-BR': 'Entenda a Legislação — Normas em Linguagem Clara',
          'es-CL': 'Entiende la Legislación — Normas en Lenguaje Claro',
          'en-US': 'Understand the Legislation — Rules in Plain Language',
          'fr-FR': 'Comprendre la Législation — Normes en Langage Clair',
          'it-IT': 'Comprendere la Normativa — Regole in Linguaggio Chiaro',
        })}
        sources={legalSources}
        clientFriendlyOnly
      />
    </div>
  );
};
