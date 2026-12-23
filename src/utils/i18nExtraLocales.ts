import type { SiteTranslations } from './i18n';

export const EN_US_TRANSLATIONS: SiteTranslations = {
  localeLabelShort: 'EN',
  localeLabelFull: 'English',
  switchToLabel: 'PT-BR',
  switchAriaLabel: 'Switch website language',
  nav: {
    '/': 'Home',
    '/ferramentas': 'Tools',
    '/quem-somos': 'About Us',
    '/videos': 'Videos',
    '/parceiros': 'Partners',
    '/seja-parceiro': 'Become a Partner (B2B)',
    '/diagnostico': 'Diagnostic',
    '/acompanhar': 'Client Portal',
  },
  headerCtaTeam: 'Team Area',
  headerCtaDiagnostic: 'Start Free Diagnostic',
  footer: {
    quickAccess: 'Quick Access',
    teamArea: 'Team Area',
    supportCompliance: 'Support & Compliance',
    instagramLabel: 'Follow on Instagram',
    linkedinLabel: 'Connect on LinkedIn',
    lastLegalReview: 'Legal baseline reviewed on:',
    defaultSubtitle:
      'Dedicated Brazil–Chile immigration advisory (SERMIG Visa & Chilean RUT), connecting clients with vetted independent real-estate and specialist partners.',
    defaultCopyright: 'All rights reserved.',
    defaultLegalNotice:
      'D&M Integra Chile operates exclusively in immigration advisory (SERMIG Visa and RUT) and serves as a curated referral bridge to independent real-estate and specialist partners.',
  },
  mobileBar: {
    diagnosticCta: 'Start Free Diagnostic',
    whatsappCta: 'Talk to a Specialist',
    waGreeting: (brand) =>
      `Hello! I visited the ${brand} website and would like to ask a no-obligation question about visas and RUT in Chile.`,
  },
  seo: {
    homeTitle: (brand) => `${brand} — Dedicated Immigration Advisory (Visa & RUT in Chile)`,
    homeDescription:
      'Dedicated Chile immigration advisory (SERMIG Visa and Chilean RUT) with curated referrals to vetted real-estate and local specialist partners.',
    legalModalTitle: 'Chilean Immigration Law & Mercosur Agreement — in plain language',
  },
  hero: {
    defaultEyebrow: 'Dedicated Brazil–Chile Immigration Advisory · SERMIG Visa & RUT',
    defaultPrimaryCta: 'Start Free Diagnostic',
    defaultSecondaryCta: 'Talk to a Specialist',
    defaultBadgeTitle: 'Dedicated Immigration Advisory',
    defaultBadgeSubtitle: 'SERMIG Visa & RUT · Curated bridge to trusted local partners',
    waGreeting:
      'Hello! I would like to speak with a D&M specialist about visas and RUT in Chile.',
    metric1Value: '2 Min',
    metric1Label: 'Free consultative diagnostic',
    metric2Value: '7 Pillars',
    metric2Label: 'Risk & cost assessment',
    metric3Value: '2-Page PDF',
    metric3Label: 'Ready migration roadmap',
    crestLabel: 'D&M Integra Chile Platform',
    crestTagline: 'Exclusive focus on Visa & RUT · Vetted partner referrals',
    intelModules: [
      { code: '01', label: 'Right Visa Path', value: 'Mercosur · Law 21.325' },
      { code: '02', label: 'Zero Missed Deadlines', value: '30, 60 & 90-day alerts' },
      { code: '03', label: 'Final Registration', value: 'Estampado & Chilean ID (RUT)' },
    ],
  },
  techBento: {
    eyebrow: 'Data-Driven Relocation Planning',
    heading: 'Legal certainty, deadline control, and peace of mind until your Chilean RUT',
    subheading:
      'We pair practical SERMIG expertise with a transparent method that protects your application from rejections, expired certificates, and avoidable delays.',
    radarCard: {
      kicker: 'Relocation Plan Simulator',
      title: 'Discover in 2 minutes the safest and most cost-effective route to live in Chile',
      description:
        'Answer 6 guided steps to see which visa fits your profile, which documents to prepare first, and download your 2-page PDF migration roadmap.',
      pillars: [
        { label: 'Official routes analyzed', score: '16' },
        { label: 'Full profile scoring', score: '7 Pillars' },
        { label: 'Police record validity shield', score: '60 days' },
        { label: 'Executive PDF Roadmap', score: '2 Pages' },
      ],
      cta: 'Simulate My Migration Plan',
    },
    alertsCard: {
      kicker: 'Deadline Protection System',
      title: 'Never miss a critical date in Brazil or Chile',
      description:
        'We track every sensitive milestone across your visa, criminal record certificates, Estampado Electrónico, and Chilean ID (RUT).',
      rules: [
        {
          code: '30d',
          title: 'Visas & Renewals',
          detail: 'Proactive alerts ahead of expiration to keep your residency status uninterrupted.',
        },
        {
          code: '60d',
          title: 'Criminal Background Checks',
          detail: 'Reverse timeline so no apostilled certificate expires before SERMIG filing.',
        },
        {
          code: '90d',
          title: 'Arrival, Visa & RUT',
          detail: 'Direct post-arrival guidance for PDI registration, Civil Registry, and Chilean ID.',
        },
      ],
    },
    portalCard: {
      kicker: 'D&M Client Portal',
      title: 'Track your entire process across 15 clear milestones — with full visibility',
      description:
        'See approved documents, pending items, message your advisor directly, and monitor every step until your visa and Chilean RUT are in hand.',
      milestones: [
        'Strategy & Ideal Visa',
        'Certificates, Apostille & Translation',
        'Secure SERMIG Filing',
        'Estampado · Visa · RUT',
      ],
      primaryCta: 'Open Client Portal',
      secondaryCta: 'Start Free Diagnostic',
    },
  },
  services: {
    defaultEyebrow: 'Clear & Transparent Scope',
    solutionPrefix: 'D&M Delivery',
    learnMore: 'See what is included',
    plansKicker: 'Advisory Formats',
    plansTitle: 'Choose the right level of support for your visa and RUT in Chile',
    plansSubtitlePrefix: 'Start by discovering your route for free, then choose between ',
    plansOrientativaBold: 'Guided Advisory',
    plansOrientativaDesc: ' (you submit with our strategy and technical review) or ',
    plansCompletaBold: 'Full-Service Advisory',
    plansCompletaDesc: ' (we manage every step through Visa & RUT + curated referrals for other needs).',
    plans: {
      diagnostico_gratuito: {
        kicker: 'First step · Free · Instant result',
        nome: 'Free Profile Diagnostic',
        subtitulo: 'Find out in 2 minutes which Chilean visa fits your life goals and which risks to avoid.',
        escopoPrefix: 'What you receive:',
        responsavelProtocolo: 'Free consultative pre-assessment with no obligation',
        inclui: [
          'Clear recommendation of the safest visa route (Mercosur, Work, Family, Study, or Income)',
          'Immediate alert for common mistakes that cause SERMIG rejections',
          'Reference timeline, priority document checklist, and official government fees',
          'Downloadable 2-page PDF Migration Plan ready to share with your family',
        ],
        cta: 'Start Free Diagnostic',
      },
      orientativa: {
        kicker: 'Format 01 · Confidence with autonomy',
        nome: 'Guided Advisory',
        subtitulo: 'For applicants filing independently who want expert document review and zero deadline errors.',
        escopoPrefix: 'How it works:',
        responsavelProtocolo: 'You file on SERMIG with full technical review by D&M',
        inclui: [
          '1-on-1 strategy session with a specialist and reverse issuance calendar',
          'Tailored checklist and review of every certificate before notary fees',
          'Clear guidance on Hague Apostille and certified translations without overpaying',
          'Step-by-step walkthrough for SERMIG submission and Chilean RUT issuance',
        ],
        cta: 'Request Guided Advisory',
        waMessage:
          'Hello! I would like to learn more about Guided Advisory for planning my visa and RUT in Chile.',
      },
      completa: {
        kicker: 'Format 02 · End-to-end management through RUT',
        nome: 'Full-Service Advisory',
        subtitulo: 'We handle the entire immigration workflow — from SERMIG visa filing to Chilean RUT issuance.',
        escopoPrefix: 'How it works:',
        responsavelProtocolo: 'Our team leads every step through Visa & Chilean ID (RUT)',
        inclui: [
          'Everything in Guided Advisory + active tracking of SERMIG deadlines and notices',
          'Complete dossier assembly, official filing, and monitoring until Estampado Electrónico',
          'Full arrival guidance and support for Chilean Identity Card (RUT) issuance',
          'Access to our Vetted Partner Network (housing, translations, accounting, legal & health)',
        ],
        cta: 'Talk to a Specialist',
        waMessage:
          'Hello! I would like to discuss Full-Service Advisory to handle my visa and RUT process in Chile.',
      },
    },
    drawer: {
      headerPrefix: 'Advisory Scope',
      closeLabel: 'Close details',
      whoFor: 'Who it is for',
      framework: 'How we manage this stage',
      timeline: 'Reference timeframe',
      defaultWhoFor: 'Tailored to your family and professional profile during the diagnostic.',
      defaultFramework: 'Aligned with current SERMIG and Chilean Civil Registry regulations.',
      defaultTimeline: 'Structured around your target arrival date in Chile.',
      ctaDiagnostic: 'Simulate My Migration Plan',
      ctaWhatsapp: 'Ask on WhatsApp',
      waGreeting: (title) => `Hello! I have a quick question about: ${title}.`,
    },
    fallbackDetails: {
      '01': {
        paraQuem: 'Professionals and families looking to live, work, or launch a business legally in Chile from day one.',
        subcategoriaTipica: 'Mercosur Visa (Code 15) or Work, Family, Student, and Independent Income routes',
        faixaPrazo: 'Document prep: 15–35 days · SERMIG review: 3–8 months on average',
      },
      '02': {
        paraQuem: 'Current Chile residents who want to renew or apply for Permanent Residency without missing legal windows.',
        subcategoriaTipica: 'Extension, Subcategory Change, and Permanent Residency (24 months)',
        faixaPrazo: 'Safe filing window: between 90 and 10 days before current visa expiration',
      },
      '03': {
        paraQuem: 'Applicants avoiding duplicate notary costs, rejected translations, or expired criminal record checks.',
        subcategoriaTipica: 'Civil certificates, criminal records (60-day validity), Hague Apostille & translation',
        faixaPrazo: 'Reverse calendar calibrated precisely to your target SERMIG filing date',
      },
      '04': {
        paraQuem: 'Approved residents arriving in Chile to finalize Estampado, Chilean ID (RUT), and local referrals.',
        subcategoriaTipica: 'Estampado Electrónico, Chilean ID Card (RUT), and independent partner referrals',
        faixaPrazo: 'First 30 days after arriving in Chile with direct regularization support',
      },
    },
  },
  comparator: {
    kicker: 'Quick Simulator · No Sign-Up Required',
    title: 'Which immigration route fits your profile today?',
    subtitle:
      'Pick 3 options below to see in seconds which Chilean visa makes the most sense for your plan — avoiding costly mistakes like applying from inside Chile on a tourist stay.',
    labelWhere: 'Where are you right now?',
    whereOptions: {
      brasil: 'Outside Chile (Brazil / Abroad)',
      turista_chile: 'Already in Chile as a tourist',
      residente_chile: 'Already living in Chile with a visa',
    },
    labelGoal: 'What is your main goal in Chile?',
    goalOptions: {
      morar_trabalhar: 'Live, work, or start a business',
      trabalho_oferta: 'Job offer from a Chilean company',
      estudar: 'University, postgraduate, or course',
      renda: 'Retiree or passive income',
      familia: 'Join family in Chile',
    },
    labelTie: 'Do you have Chilean or resident family?',
    tieOptions: {
      nao: 'No family tie in Chile',
      sim: 'Yes (Chilean spouse or child)',
    },
    resultKicker: 'Recommended route for you',
    dtProtocol: 'Where to file:',
    dtWork: 'Work authorization:',
    dtReference: 'Timeline note:',
    ctaValidate: 'Simulate My Full Migration Plan',
    routes: {
      residente: {
        titulo: 'Safe Renewal or Permanent Residency',
        baseLegal: 'Planning inside the legal SERMIG window (90 to 10 days)',
        protocoloRegra: '100% online from inside Chile',
        trabalho: 'Maintains your legal right to work uninterrupted',
        prazoEstimado: 'File between 90 and 10 days before expiration',
        resumo:
          'We review your travel days outside Chile and prepare your dossier to secure Permanent Residency or a smooth renewal.',
        alerta:
          'Do not leave it for the final week: filing outside the 90-to-10 day window can trigger fines and disrupt your regular status.',
      },
      familia: {
        titulo: 'Family Reunification — Subcategory 01',
        baseLegal: 'Official route for spouses, civil unions, or Chilean/resident children',
        protocoloTurista: 'May be evaluated inside Chile (if the tie is officially registered)',
        protocoloExterior: 'From abroad or inside Chile depending on civil registration',
        trabalho: 'Authorizes employed and independent work once approved',
        prazoEstimado: 'Docs: 15–30d · SERMIG review: 3–7 months',
        resumo:
          'When marriage, civil union, or parentage is formally registered, this route protects family unity and offers greater filing flexibility.',
        alertaTurista:
          'Note: if the relationship is not yet registered at the Civil Registry, SERMIG requires filing from outside Chile.',
      },
      trabalho: {
        titulo: 'Mercosur Agreement vs. Work Contract Visa',
        baseLegal: 'Comparing career freedom (Mercosur) vs. employer-tied contract visa',
        protocoloRegra: 'Online application before traveling to Chile',
        trabalho: 'Mercosur: open market · Work Visa: tied to initial employer',
        prazoEstimado: 'Docs: 15–30d · SERMIG review: 3–8 months',
        resumo:
          'Even with a job offer, Mercosur nationals often enjoy greater autonomy under Code 15 — we compare both paths in your diagnostic.',
        alertaTurista: 'Important: Chilean Law 21.325 requires first-time applications to be filed outside Chile.',
      },
      estudar: {
        titulo: 'Mercosur Agreement vs. Student Residency',
        baseLegal: 'Practical comparison for students who want flexible work options',
        protocoloRegra: 'Digital filing prior to arrival',
        trabalho: 'Mercosur: full-time work · Student: capped hours',
        prazoEstimado: 'Docs: 15–30d · SERMIG review: 3–7 months',
        resumo:
          'Eligible Mercosur citizens can often study under the Mercosur Visa, which also allows full-time work and counts directly toward Permanent Residency.',
        alertaTurista: 'Important: the initial visa application must be submitted while outside Chile.',
      },
      renda: {
        titulo: 'Mercosur or Retiree / Passive Income Visa',
        baseLegal: 'We evaluate which route requires fewer translations and financial proofs',
        protocoloRegra: '100% digital filing from abroad',
        trabalho: 'Mercosur: full freedom · Rentista: passive income focus',
        prazoEstimado: 'Docs: 15–35d · SERMIG review: 3–8 months',
        resumo:
          'We calculate whether proving pension/passive income is better or if Mercosur saves significant costs on apostilles and certified translations.',
        alertaTurista: 'Note: under current Chilean law, first-time residency must be filed from abroad.',
      },
      mercosul: {
        titulo: 'Mercosur Agreement — Most Direct Route',
        baseLegal: 'Guaranteed right for Mercosur citizens · No prior job offer required',
        protocoloRegra: '100% online from abroad (before traveling)',
        trabalho: 'Full authorization to work, freelance, or start a company',
        prazoEstimado: 'Criminal record (60d) · SERMIG: 3–8 months',
        resumo:
          'The most flexible path: no employer sponsorship or minimum income proof required, leading directly to Permanent Residency after 24 months.',
        alertaTurista:
          'Avoid getting stuck: tourists in Chile without a registered family tie must apply from outside Chile under Law 21.325.',
      },
    },
  },
  sections: {
    diferenciaisEyebrow: 'Real Protection Against Risk & Red Tape',
    understandLawCta: 'Understand Chilean immigration rules in plain language',
    quemSomosEyebrow: 'Who Guides Your Journey',
    quemSomosCta: 'Meet our story and how we work',
    partnersFallbackTitle: 'Trusted Partners',
    partnersFallbackSubtitle:
      'We focus exclusively on immigration advisory (Visa & RUT) and connect you with a vetted network of independent real-estate and specialist partners.',
    partnersDefaultCta: 'Explore Trusted Partners',
    contatoKicker: 'No-Obligation Conversation',
    contatoDefaultCta: 'Start Free Diagnostic',
    contatoWhatsappCta: 'Talk to a Specialist',
    contatoScheduleCta: 'Book a Free Call',
  },
};

export const FR_FR_TRANSLATIONS: SiteTranslations = {
  localeLabelShort: 'FR',
  localeLabelFull: 'Français',
  switchToLabel: 'PT-BR',
  switchAriaLabel: 'Changer la langue du site',
  nav: {
    '/': 'Accueil',
    '/ferramentas': 'Outils',
    '/quem-somos': 'À propos',
    '/videos': 'Vidéos',
    '/parceiros': 'Partenaires',
    '/seja-parceiro': 'Devenir Partenaire (B2B)',
    '/diagnostico': 'Diagnostic',
    '/acompanhar': 'Portail Client',
  },
  headerCtaTeam: 'Espace Équipe',
  headerCtaDiagnostic: 'Lancer le Diagnostic Gratuit',
  footer: {
    quickAccess: 'Accès rapide',
    teamArea: 'Espace Équipe',
    supportCompliance: 'Contact & Conformité',
    instagramLabel: 'Suivre sur Instagram',
    linkedinLabel: 'Rejoindre sur LinkedIn',
    lastLegalReview: 'Dernière révision juridique :',
    defaultSubtitle:
      'Conseil dédié à l’immigration Brésil–Chili (Visa SERMIG et carte RUT), avec mise en relation transparente vers des partenaires immobiliers et spécialistes indépendants vérifiés.',
    defaultCopyright: 'Tous droits réservés.',
    defaultLegalNotice:
      'D&M Integra Chile intervient exclusivement en conseil migratoire (Visa SERMIG et RUT) et agit comme passerelle de recommandation vers des partenaires indépendants.',
  },
  mobileBar: {
    diagnosticCta: 'Diagnostic Gratuit',
    whatsappCta: 'Parler à un Spécialiste',
    waGreeting: (brand) =>
      `Bonjour ! J’ai visité le site de ${brand} et je souhaite poser une question sans engagement sur les visas et le RUT au Chili.`,
  },
  seo: {
    homeTitle: (brand) => `${brand} — Conseil Exclusif en Immigration (Visa & RUT au Chili)`,
    homeDescription:
      'Conseil migratoire dédié au Chili (Visa SERMIG et RUT) avec réseau sélectionné de partenaires immobiliers et spécialistes indépendants.',
    legalModalTitle: 'Loi chilienne sur l’immigration & Accord Mercosur — expliqués clairement',
  },
  hero: {
    defaultEyebrow: 'Conseil Exclusif en Immigration Brésil–Chili · Visa (SERMIG) & RUT',
    defaultPrimaryCta: 'Lancer le Diagnostic Gratuit',
    defaultSecondaryCta: 'Parler à un Spécialiste',
    defaultBadgeTitle: 'Conseil Exclusif en Immigration',
    defaultBadgeSubtitle: 'Visa SERMIG & RUT · Réseau sélectionné de partenaires locaux',
    waGreeting:
      'Bonjour ! Je souhaite échanger avec un spécialiste D&M au sujet du visa et du RUT au Chili.',
    metric1Value: '2 Min',
    metric1Label: 'Diagnostic consultatif gratuit',
    metric2Value: '7 Piliers',
    metric2Label: 'Analyse des risques et coûts',
    metric3Value: 'PDF 2 Pages',
    metric3Label: 'Feuille de route prête',
    crestLabel: 'Plateforme D&M Integra Chile',
    crestTagline: 'Spécialiste Visa & RUT · Partenaires locaux recommandés',
    intelModules: [
      { code: '01', label: 'Bon Visa', value: 'Mercosur · Loi 21.325' },
      { code: '02', label: 'Zéro Délai Manqué', value: 'Alertes 30, 60 et 90 jours' },
      { code: '03', label: 'Régularisation Finale', value: 'Estampado & Carte RUT' },
    ],
  },
  techBento: {
    eyebrow: 'Planification Sans Improvisation',
    heading: 'Sécurité juridique, maîtrise des délais et sérénité jusqu’à votre RUT au Chili',
    subheading:
      'Nous combinons la maîtrise pratique des exigences du SERMIG avec une méthode transparente pour éviter les refus, documents expirés et retards.',
    radarCard: {
      kicker: 'Simulateur de Plan de Mobilité',
      title: 'Découvrez en 2 minutes la voie la plus sûre et économique pour vivre au Chili',
      description:
        'Répondez à 4 étapes simples pour identifier le visa adapté à votre profil, les documents prioritaires et télécharger votre plan PDF de 2 pages.',
      pillars: [
        { label: 'Voies officielles analysées', score: '16' },
        { label: 'Évaluation complète du profil', score: '7 Piliers' },
        { label: 'Validité du casier judiciaire', score: '60 jours' },
        { label: 'Plan de Mobilité PDF', score: '2 Pages' },
      ],
      cta: 'Simuler Mon Plan de Mobilité',
    },
    alertsCard: {
      kicker: 'Protection Contre les Délais Expirés',
      title: 'Ne manquez jamais une échéance critique au Brésil ou au Chili',
      description:
        'Nous suivons chaque date clé de votre visa, casier judiciaire apostillé, Estampado Electrónico et carte d’identité chilienne (RUT).',
      rules: [
        {
          code: '30j',
          title: 'Visas & Renouvellements',
          detail: 'Alertes anticipées pour maintenir votre résidence parfaitement régulière.',
        },
        {
          code: '60j',
          title: 'Casier Judiciaire',
          detail: 'Calendrier inversé afin qu’aucun certificat n’expire avant le dépôt SERMIG.',
        },
        {
          code: '90j',
          title: 'Arrivée, Visa & RUT',
          detail: 'Accompagnement dès l’arrivée pour l’enregistrement PDI et la carte RUT.',
        },
      ],
    },
    portalCard: {
      kicker: 'Portail Client D&M',
      title: 'Suivez votre dossier en 15 étapes claires — en toute transparence',
      description:
        'Consultez les documents validés, les pièces restantes, échangez avec votre conseiller et suivez chaque étape jusqu’à l’obtention de votre RUT.',
      milestones: [
        'Stratégie & Visa Idéal',
        'Actes, Apostille & Traduction',
        'Dépôt Sécurisé SERMIG',
        'Estampado · Visa · RUT',
      ],
      primaryCta: 'Accéder au Portail Client',
      secondaryCta: 'Lancer le Diagnostic Gratuit',
    },
  },
  services: {
    defaultEyebrow: 'Périmètre Clair et Transparent',
    solutionPrefix: 'Livraison D&M',
    learnMore: 'Voir ce qui est inclus',
    plansKicker: 'Formules d’Accompagnement',
    plansTitle: 'Choisissez le niveau d’appui idéal pour votre visa et votre RUT au Chili',
    plansSubtitlePrefix: 'Commencez par le diagnostic gratuit, puis choisissez entre le ',
    plansOrientativaBold: 'Conseil d’Orientation',
    plansOrientativaDesc: ' (vous déposez le dossier avec notre stratégie et révision technique) ou le ',
    plansCompletaBold: 'Conseil Complet',
    plansCompletaDesc: ' (nous pilotons chaque étape jusqu’au Visa et RUT + réseau de partenaires).',
    plans: {
      diagnostico_gratuito: {
        kicker: 'Première étape · Gratuit · Résultat immédiat',
        nome: 'Diagnostic Gratuit de Profil',
        subtitulo: 'Découvrez en 2 minutes le visa adapté à votre projet de vie et les risques à éviter.',
        escopoPrefix: 'Ce que vous recevez :',
        responsavelProtocolo: 'Pré-analyse consultative gratuite et sans engagement',
        inclui: [
          'Recommandation claire de la voie la plus sûre (Mercosur, Travail, Famille, Études ou Revenus)',
          'Alerte immédiate contre les erreurs fréquentes menant au rejet SERMIG',
          'Estimation des délais, pièces prioritaires et frais officiels',
          'Plan Migratoire PDF de 2 pages prêt à sauvegarder et partager',
        ],
        cta: 'Lancer le Diagnostic Gratuit',
      },
      orientativa: {
        kicker: 'Formule 01 · Sécurité avec autonomie',
        nome: 'Conseil d’Orientation',
        subtitulo: 'Pour déposer vous-même votre demande sans risquer d’erreur documentaire ou de délai.',
        escopoPrefix: 'Fonctionnement :',
        responsavelProtocolo: 'Vous déposez sur SERMIG avec la révision technique complète de D&M',
        inclui: [
          'Session individuelle avec un spécialiste et calendrier inversé d’émission',
          'Checklist sur mesure et vérification de chaque acte avant frais de notaire',
          'Orientation précise pour l’Apostille de La Haye et les traductions assermentées',
          'Guide étape par étape pour le dépôt SERMIG et la carte RUT',
        ],
        cta: 'Demander le Conseil d’Orientation',
        waMessage:
          'Bonjour ! Je souhaite des informations sur le Conseil d’Orientation pour préparer mon visa et mon RUT au Chili.',
      },
      completa: {
        kicker: 'Formule 02 · Gestion complète jusqu’au RUT',
        nome: 'Conseil Complet',
        subtitulo: 'Nous gérons l’ensemble du parcours migratoire — du dépôt SERMIG à la carte RUT.',
        escopoPrefix: 'Fonctionnement :',
        responsavelProtocolo: 'Notre équipe conduit chaque étape jusqu’au Visa et à la carte RUT',
        inclui: [
          'Tout le Conseil d’Orientation + suivi actif des délais et demandes SERMIG',
          'Montage intégral du dossier, dépôt officiel et suivi jusqu’à l’Estampado Electrónico',
          'Accompagnement complet à l’arrivée pour la carte d’identité chilienne (RUT)',
          'Accès à notre Réseau de Partenaires Vérifiés (immobilier, traductions, comptabilité, santé)',
        ],
        cta: 'Parler à un Spécialiste',
        waMessage:
          'Bonjour ! Je souhaite échanger sur le Conseil Complet pour gérer mon visa et mon RUT au Chili.',
      },
    },
    drawer: {
      headerPrefix: 'Périmètre de Conseil',
      closeLabel: 'Fermer les détails',
      whoFor: 'Pour qui',
      framework: 'Comment nous menons cette étape',
      timeline: 'Délai indicatif',
      defaultWhoFor: 'Adapté à votre situation familiale et professionnelle lors du diagnostic.',
      defaultFramework: 'Conforme aux règles actuelles du SERMIG et du Registro Civil du Chili.',
      defaultTimeline: 'Planifié selon votre date souhaitée d’arrivée au Chili.',
      ctaDiagnostic: 'Simuler Mon Plan Migratoire',
      ctaWhatsapp: 'Poser une question sur WhatsApp',
      waGreeting: (title) => `Bonjour ! Je souhaite des précisions sur : ${title}.`,
    },
    fallbackDetails: {
      '01': {
        paraQuem: 'Professionnels et familles souhaitant vivre, travailler ou entreprendre légalement au Chili.',
        subcategoriaTipica: 'Visa Mercosur (Code 15) ou catégories Travail, Famille, Études et Revenus',
        faixaPrazo: 'Préparation : 15–35 jours · Examen SERMIG : 3–8 mois en moyenne',
      },
      '02': {
        paraQuem: 'Résidents au Chili souhaitant renouveler leur visa ou obtenir la Résidence Définitive.',
        subcategoriaTipica: 'Prorogation, Changement de Sous-catégorie et Résidence Définitive',
        faixaPrazo: 'Fenêtre légale : entre 90 et 10 jours avant l’expiration',
      },
      '03': {
        paraQuem: 'Candidats évitant les doublons de frais, traductions refusées ou casiers expirés.',
        subcategoriaTipica: 'Actes d’état civil, casier judiciaire (60j), Apostille de La Haye et traductions',
        faixaPrazo: 'Calendrier inversé calibré sur votre date de dépôt SERMIG',
      },
      '04': {
        paraQuem: 'Nouveaux résidents finalisant l’Estampado, la carte RUT et les démarches locales.',
        subcategoriaTipica: 'Estampado Electrónico, Carte d’Identité (RUT) et partenaires indépendants',
        faixaPrazo: '30 premiers jours après l’arrivée avec accompagnement dédié',
      },
    },
  },
  comparator: {
    kicker: 'Simulation Rapide · Sans Inscription',
    title: 'Quelle est la voie la plus sûre pour votre profil aujourd’hui ?',
    subtitle:
      'Sélectionnez 3 réponses ci-dessous pour découvrir en quelques secondes le visa le plus adapté à votre projet au Chili.',
    labelWhere: 'Où vous trouvez-vous actuellement ?',
    whereOptions: {
      brasil: 'Hors du Chili (Brésil / Étranger)',
      turista_chile: 'Déjà au Chili en tant que touriste',
      residente_chile: 'Déjà résident au Chili avec visa',
    },
    labelGoal: 'Quel est votre projet principal au Chili ?',
    goalOptions: {
      morar_trabalhar: 'Vivre, travailler ou entreprendre',
      trabalho_oferta: 'Offre d’emploi d’une entreprise chilienne',
      estudar: 'Études supérieures ou formation',
      renda: 'Retraite ou revenus passifs',
      familia: 'Rejoindre ma famille au Chili',
    },
    labelTie: 'Avez-vous un lien familial chilien ou résident ?',
    tieOptions: {
      nao: 'Aucun lien familial au Chili',
      sim: 'Oui (conjoint ou enfant chilien)',
    },
    resultKicker: 'Voie la plus adaptée',
    dtProtocol: 'Lieu de dépôt :',
    dtWork: 'Droit au travail :',
    dtReference: 'Point d’attention :',
    ctaValidate: 'Simuler Mon Plan Complet',
    routes: {
      residente: {
        titulo: 'Renouvellement Sécurisé ou Résidence Définitive',
        baseLegal: 'Planification dans la fenêtre légale SERMIG (90 à 10 jours)',
        protocoloRegra: '100 % en ligne depuis le Chili',
        trabalho: 'Maintient votre droit au travail sans interruption',
        prazoEstimado: 'Déposez entre 90 et 10 jours avant expiration',
        resumo:
          'Nous vérifions vos jours hors du Chili et préparons votre dossier pour la Résidence Définitive ou un renouvellement sans risque.',
        alerta:
          'N’attendez pas la dernière semaine : dépasser la fenêtre de 90 à 10 jours peut entraîner des amendes.',
      },
      familia: {
        titulo: 'Regroupement Familial — Sous-catégorie 01',
        baseLegal: 'Voie officielle pour conjoints, union civile ou enfants chiliens/résidents',
        protocoloTurista: 'Peut être évalué depuis le Chili (si le lien est enregistré)',
        protocoloExterior: 'Depuis l’étranger ou le Chili selon l’enregistrement civil',
        trabalho: 'Autorise le travail salarié et indépendant après approbation',
        prazoEstimado: 'Dossier : 15–30j · SERMIG : 3–7 mois',
        resumo:
          'Lorsque le mariage, l’union civile ou la filiation est enregistré, cette voie protège la famille et offre plus de souplesse.',
        alertaTurista:
          'Attention : sans enregistrement civil préalable, le SERMIG exige un dépôt hors du Chili.',
      },
      trabalho: {
        titulo: 'Accord Mercosur vs. Visa de Travail',
        baseLegal: 'Comparatif entre liberté professionnelle (Mercosur) et contrat lié à un employeur',
        protocoloRegra: 'Demande en ligne avant le départ au Chili',
        trabalho: 'Mercosur : libre · Travail : lié au contrat initial',
        prazoEstimado: 'Dossier : 15–30j · SERMIG : 3–8 mois',
        resumo:
          'Même avec une offre d’emploi, l’Accord Mercosur offre souvent davantage d’autonomie — nous comparons les deux options dans votre diagnostic.',
        alertaTurista: 'Important : la loi chilienne exige un premier dépôt depuis l’étranger.',
      },
      estudar: {
        titulo: 'Accord Mercosur vs. Visa Étudiant',
        baseLegal: 'Comparatif pratique pour étudier tout en gardant vos options ouvertes',
        protocoloRegra: 'Dépôt numérique avant le départ',
        trabalho: 'Mercosur : temps plein · Étudiant : heures plafonnées',
        prazoEstimado: 'Dossier : 15–30j · SERMIG : 3–7 mois',
        resumo:
          'Les ressortissants éligibles peuvent souvent étudier avec le Visa Mercosur, qui autorise le travail à temps plein et compte pour la Résidence Définitive.',
        alertaTurista: 'Important : la demande initiale doit être envoyée hors du Chili.',
      },
      renda: {
        titulo: 'Accord Mercosur ou Visa Retraité / Rentier',
        baseLegal: 'Évaluation du volume de traductions et justificatifs requis',
        protocoloRegra: 'Dépôt 100 % numérique depuis l’étranger',
        trabalho: 'Mercosur : libre · Rentier : revenus propres',
        prazoEstimado: 'Dossier : 15–35j · SERMIG : 3–8 mois',
        resumo:
          'Nous comparons précisément le coût des justificatifs de rente face à la simplicité de la voie Mercosur.',
        alertaTurista: 'Attention : la première demande doit être déposée hors du Chili.',
      },
      mercosul: {
        titulo: 'Accord Mercosur — La Voie la Plus Directe',
        baseLegal: 'Droit garanti aux citoyens Mercosur · Sans offre d’emploi préalable',
        protocoloRegra: '100 % en ligne depuis l’étranger (avant le voyage)',
        trabalho: 'Autorisé à travailler, entreprendre ou facturer librement',
        prazoEstimado: 'Casier (60j) · SERMIG : 3–8 mois',
        resumo:
          'Voie privilégiée : aucun contrat préalable ni revenu minimum requis, et accès direct à la Résidence Définitive après 24 mois.',
        alertaTurista:
          'Attention : un touriste au Chili sans lien familial enregistré doit déposer sa demande hors du pays.',
      },
    },
  },
  sections: {
    diferenciaisEyebrow: 'Protection Réelle Contre les Risques',
    understandLawCta: 'Comprendre les règles du Chili en langage simple',
    quemSomosEyebrow: 'Qui Accompagne Votre Projet',
    quemSomosCta: 'Découvrir notre histoire et notre méthode',
    partnersFallbackTitle: 'Partenaires de Confiance',
    partnersFallbackSubtitle:
      'Nous nous consacrons exclusivement à l’immigration (Visa & RUT) et vous mettons en relation avec un réseau sélectionné de partenaires indépendants.',
    partnersDefaultCta: 'Découvrir les Partenaires',
    contatoKicker: 'Échange Sans Engagement',
    contatoDefaultCta: 'Lancer le Diagnostic Gratuit',
    contatoWhatsappCta: 'Parler à un Spécialiste',
    contatoScheduleCta: 'Réserver un Appel Gratuit',
  },
};

export const IT_IT_TRANSLATIONS: SiteTranslations = {
  localeLabelShort: 'IT',
  localeLabelFull: 'Italiano',
  switchToLabel: 'PT-BR',
  switchAriaLabel: 'Cambia lingua del sito',
  nav: {
    '/': 'Home',
    '/ferramentas': 'Strumenti',
    '/quem-somos': 'Chi Siamo',
    '/videos': 'Video',
    '/parceiros': 'Partner',
    '/seja-parceiro': 'Diventa Partner (B2B)',
    '/diagnostico': 'Diagnosi',
    '/acompanhar': 'Portale Clienti',
  },
  headerCtaTeam: 'Area Team',
  headerCtaDiagnostic: 'Inizia Diagnosi Gratuita',
  footer: {
    quickAccess: 'Accesso rapido',
    teamArea: 'Area Team',
    supportCompliance: 'Assistenza e Conformità',
    instagramLabel: 'Segui su Instagram',
    linkedinLabel: 'Connettiti su LinkedIn',
    lastLegalReview: 'Ultima revisione normativa:',
    defaultSubtitle:
      'Consulenza esclusiva di immigrazione Brasile–Cile (Visto SERMIG ed emissione RUT), con rete selezionata di partner immobiliari e specialisti indipendenti.',
    defaultCopyright: 'Tutti i diritti riservati.',
    defaultLegalNotice:
      'D&M Integra Chile opera esclusivamente nella consulenza migratoria (Visto SERMIG e RUT) e funge da ponte trasparente verso partner indipendenti verificati.',
  },
  mobileBar: {
    diagnosticCta: 'Diagnosi Gratuita',
    whatsappCta: 'Parla con uno Specialista',
    waGreeting: (brand) =>
      `Ciao! Ho visitato il sito di ${brand} e vorrei fare una domanda senza impegno su visto e RUT in Cile.`,
  },
  seo: {
    homeTitle: (brand) => `${brand} — Consulenza Esclusiva di Immigrazione (Visto e RUT in Cile)`,
    homeDescription:
      'Consulenza dedicata per l’immigrazione in Cile (Visto SERMIG e RUT) con rete selezionata di partner immobiliari e specialisti indipendenti.',
    legalModalTitle: 'Legge Cilena sull’Immigrazione e Accordo Mercosur — in linguaggio chiaro',
  },
  hero: {
    defaultEyebrow: 'Consulenza Esclusiva Immigrazione Brasile–Cile · Visto (SERMIG) & RUT',
    defaultPrimaryCta: 'Inizia Diagnosi Gratuita',
    defaultSecondaryCta: 'Parla con uno Specialista',
    defaultBadgeTitle: 'Consulenza Esclusiva di Immigrazione',
    defaultBadgeSubtitle: 'Visto SERMIG e RUT · Ponte trasparente verso partner locali verificati',
    waGreeting:
      'Ciao! Vorrei parlare senza impegno con uno specialista D&M su visto e RUT in Cile.',
    metric1Value: '2 Min',
    metric1Label: 'Diagnosi consultiva gratuita',
    metric2Value: '7 Pilastri',
    metric2Label: 'Analisi rischi e costi',
    metric3Value: 'PDF 2 Pag.',
    metric3Label: 'Piano migratorio pronto',
    crestLabel: 'Piattaforma D&M Integra Chile',
    crestTagline: 'Focus esclusivo su Visto e RUT · Partner selezionati',
    intelModules: [
      { code: '01', label: 'Visto Giusto', value: 'Mercosur · Legge 21.325' },
      { code: '02', label: 'Zero Scadenze Perse', value: 'Avvisi 30, 60 e 90 giorni' },
      { code: '03', label: 'Regolarizzazione Finale', value: 'Estampado & Cédula (RUT)' },
    ],
  },
  techBento: {
    eyebrow: 'Pianificazione Senza Improvvisazione',
    heading: 'Certezza legale, controllo delle scadenze e serenità fino al tuo RUT in Cile',
    subheading:
      'Uniamo padronanza pratica delle regole SERMIG a un metodo trasparente che protegge la tua pratica da rigetti, certificati scaduti e ritardi.',
    radarCard: {
      kicker: 'Simulatore del Piano di Trasferimento',
      title: 'Scopri in 2 minuti la rotta più sicura ed economica per vivere in Cile',
      description:
        'Rispondi a 6 passaggi guidati per vedere il visto adatto al tuo profilo, i documenti prioritari e scaricare il piano PDF di 2 pagine.',
      pillars: [
        { label: 'Rotte ufficiali analizzate', score: '16' },
        { label: 'Valutazione completa profilo', score: '7 Pilastri' },
        { label: 'Validità casellario penale', score: '60 giorni' },
        { label: 'Piano Migratorio PDF', score: '2 Pag.' },
      ],
      cta: 'Simula il Mio Piano Migratorio',
    },
    alertsCard: {
      kicker: 'Protezione Scadenze Critiche',
      title: 'Non perdere mai una data decisiva in Brasile o in Cile',
      description:
        'Monitoriamo ogni scadenza sensibile di visto, certificati penali apostillati, Estampado Electrónico e Cédula di Identità cilena (RUT).',
      rules: [
        {
          code: '30g',
          title: 'Visti e Rinnovi',
          detail: 'Avvisi anticipati per mantenere la tua residenza sempre regolare.',
        },
        {
          code: '60g',
          title: 'Certificati Penali',
          detail: 'Calendario inverso affinché nessun certificato scada prima dell’invio SERMIG.',
        },
        {
          code: '90g',
          title: 'Arrivo, Visto e RUT',
          detail: 'Assistenza dedicata all’arrivo per registrazione PDI e rilascio del RUT.',
        },
      ],
    },
    portalCard: {
      kicker: 'Portale Clienti D&M',
      title: 'Segui il tuo percorso in 15 tappe chiare — con piena visibilità',
      description:
        'Controlla i documenti approvati, cosa manca, scrivi al tuo consulente e segui ogni avanzamento fino al visto e al RUT in mano.',
      milestones: [
        'Strategia & Visto Ideale',
        'Certificati, Apostilla & Traduzioni',
        'Invio Sicuro SERMIG',
        'Estampado · Visto · RUT',
      ],
      primaryCta: 'Accedi al Portale Clienti',
      secondaryCta: 'Inizia Diagnosi Gratuita',
    },
  },
  services: {
    defaultEyebrow: 'Ambito Chiaro e Trasparente',
    solutionPrefix: 'Consegna D&M',
    learnMore: 'Scopri cosa è incluso',
    plansKicker: 'Modalità di Consulenza',
    plansTitle: 'Scegli il livello di supporto ideale per regolarizzare visto e RUT in Cile',
    plansSubtitlePrefix: 'Inizia scoprendo il tuo percorso gratis e scegli tra ',
    plansOrientativaBold: 'Consulenza Orientativa',
    plansOrientativaDesc: ' (invii tu la pratica con la nostra strategia e revisione tecnica) o ',
    plansCompletaBold: 'Consulenza Completa',
    plansCompletaDesc: ' (gestiamo ogni fase fino a Visto e RUT + rete di partner verificati).',
    plans: {
      diagnostico_gratuito: {
        kicker: 'Primo passo · Gratuito · Risultato immediato',
        nome: 'Diagnosi Gratuita del Profilo',
        subtitulo: 'Scopri in 2 minuti quale visto è adatto al tuo progetto e quali rischi evitare.',
        escopoPrefix: 'Cosa ricevi:',
        responsavelProtocolo: 'Valutazione preliminare gratuita e senza impegno',
        inclui: [
          'Indicazione chiara della rotta più sicura (Mercosur, Lavoro, Famiglia, Studio o Rendita)',
          'Avviso immediato sugli errori più comuni che causano rigetti SERMIG',
          'Stima dei tempi, documenti prioritari e tasse ufficiali',
          'Piano Migratorio in PDF (2 pagine) pronto da salvare e condividere',
        ],
        cta: 'Inizia Diagnosi Gratuita',
      },
      orientativa: {
        kicker: 'Modalità 01 · Sicurezza con autonomia',
        nome: 'Consulenza Orientativa',
        subtitulo: 'Per chi vuole presentare la domanda in autonomia senza rischiare errori documentali o di scadenza.',
        escopoPrefix: 'Come funziona:',
        responsavelProtocolo: 'Invii su SERMIG con la revisione tecnica completa di D&M',
        inclui: [
          'Sessione individuale con specialista e calendario inverso delle emissioni',
          'Checklist su misura e controllo di ogni certificato prima delle spese notarili',
          'Guida sicura su Apostilla dell’Aia e traduzioni giurate senza sprechi',
          'Procedura guidata per invio SERMIG ed emissione del RUT cileno',
        ],
        cta: 'Richiedi Consulenza Orientativa',
        waMessage:
          'Ciao! Vorrei informazioni sulla Consulenza Orientativa per pianificare visto e RUT in Cile.',
      },
      completa: {
        kicker: 'Modalità 02 · Gestione completa fino al RUT',
        nome: 'Consulenza Completa',
        subtitulo: 'Gestiamo l’intero iter migratorio — dal visto SERMIG al rilascio del RUT cileno.',
        escopoPrefix: 'Come funziona:',
        responsavelProtocolo: 'Il nostro team conduce ogni fase fino a Visto e Cédula (RUT)',
        inclui: [
          'Tutto della Consulenza Orientativa + gestione attiva di scadenze e richieste SERMIG',
          'Preparazione completa del fascicolo, invio ufficiale e monitoraggio fino all’Estampado',
          'Supporto completo all’arrivo per il rilascio della Carta d’Identità (RUT)',
          'Accesso alla Rete di Partner Verificati (immobili, traduzioni, contabilità, salute)',
        ],
        cta: 'Parla con uno Specialista',
        waMessage:
          'Ciao! Vorrei parlare della Consulenza Completa per gestire visto e RUT in Cile.',
      },
    },
    drawer: {
      headerPrefix: 'Ambito di Consulenza',
      closeLabel: 'Chiudi dettagli',
      whoFor: 'Per chi è indicato',
      framework: 'Come gestiamo questa fase',
      timeline: 'Tempi indicativi',
      defaultWhoFor: 'Adattato al tuo profilo familiare e professionale durante la diagnosi.',
      defaultFramework: 'Conforme alle norme vigenti di SERMIG e Registro Civil del Cile.',
      defaultTimeline: 'Calibrato sulla tua data ideale di partenza per il Cile.',
      ctaDiagnostic: 'Simula il Mio Piano Migratorio',
      ctaWhatsapp: 'Chiedi su WhatsApp',
      waGreeting: (title) => `Ciao! Vorrei chiarire un dubbio su: ${title}.`,
    },
    fallbackDetails: {
      '01': {
        paraQuem: 'Professionisti e famiglie che vogliono vivere, lavorare o fare impresa legalmente in Cile.',
        subcategoriaTipica: 'Visto Mercosur (Cod. 15) o sottocategorie Lavoro, Famiglia, Studio e Rendita',
        faixaPrazo: 'Preparazione: 15–35 giorni · Analisi SERMIG: 3–8 mesi in media',
      },
      '02': {
        paraQuem: 'Residenti in Cile che devono rinnovare o richiedere la Residenza Definitiva nei tempi corretti.',
        subcategoriaTipica: 'Proroga, Cambio Sottocategoria e Residenza Definitiva (24 mesi)',
        faixaPrazo: 'Finestra legale: tra 90 e 10 giorni prima della scadenza',
      },
      '03': {
        paraQuem: 'Chi vuole evitare doppie spese notarili, traduzioni respinte o certificati penali scaduti.',
        subcategoriaTipica: 'Atti civili, certificato penale (60g), Apostilla dell’Aia e traduzioni',
        faixaPrazo: 'Calendario inverso calibrato sulla tua data di invio SERMIG',
      },
      '04': {
        paraQuem: 'Nuovi residenti che completano Estampado, RUT e attivazione locale in Cile.',
        subcategoriaTipica: 'Estampado Electrónico, Cédula (RUT) e segnalazione partner indipendenti',
        faixaPrazo: 'Primi 30 giorni dall’arrivo in Cile con assistenza dedicata',
      },
    },
  },
  comparator: {
    kicker: 'Simulazione Rapida · Senza Registrazione',
    title: 'Qual è la rotta più sicura per il tuo profilo oggi?',
    subtitle:
      'Scegli 3 opzioni qui sotto e scopri in pochi secondi il visto più adatto al tuo progetto in Cile.',
    labelWhere: 'Dove ti trovi oggi?',
    whereOptions: {
      brasil: 'Fuori dal Cile (Brasile / Estero)',
      turista_chile: 'Già in Cile come turista',
      residente_chile: 'Già residente in Cile con visto',
    },
    labelGoal: 'Qual è il tuo obiettivo in Cile?',
    goalOptions: {
      morar_trabalhar: 'Vivere, lavorare o fare impresa',
      trabalho_oferta: 'Offerta di lavoro da azienda cilena',
      estudar: 'Università, master o corsi',
      renda: 'Pensione o rendita passiva',
      familia: 'Ricongiungimento familiare in Cile',
    },
    labelTie: 'Hai legami familiari cileni o residenti?',
    tieOptions: {
      nao: 'Nessun legame familiare in Cile',
      sim: 'Sì (coniuge o figlio cileno)',
    },
    resultKicker: 'Percorso più indicato per te',
    dtProtocol: 'Dove inviare:',
    dtWork: 'Diritto al lavoro:',
    dtReference: 'Attenzione ai tempi:',
    ctaValidate: 'Simula il Piano Completo',
    routes: {
      residente: {
        titulo: 'Rinnovo Sicuro o Residenza Definitiva',
        baseLegal: 'Pianificazione nella finestra legale SERMIG (90–10 giorni)',
        protocoloRegra: '100% online direttamente dal Cile',
        trabalho: 'Mantiene attivo il diritto di lavorare senza interruzioni',
        prazoEstimado: 'Invia tra 90 e 10 giorni prima della scadenza',
        resumo:
          'Controlliamo i giorni di assenza dal Cile e prepariamo il fascicolo per ottenere la Residenza Definitiva o rinnovare serenamente.',
        alerta:
          'Non aspettare l’ultima settimana: inviare fuori dalla finestra 90–10 giorni può generare sanzioni.',
      },
      familia: {
        titulo: 'Ricongiungimento Familiare — Sottocategoria 01',
        baseLegal: 'Via ufficiale per coniugi, unioni civili o figli cileni/residenti',
        protocoloTurista: 'Valutabile anche dal Cile (se il legame è già registrato)',
        protocoloExterior: 'Dall’estero o dal Cile in base alla registrazione civile',
        trabalho: 'Abilita lavoro dipendente e autonomo dopo l’approvazione',
        prazoEstimado: 'Documenti: 15–30g · SERMIG: 3–7 mesi',
        resumo:
          'Con matrimonio, unione civile o filiazione formalmente registrati, questa rotta tutela la famiglia e offre maggiore flessibilità.',
        alertaTurista:
          'Attenzione: senza registrazione civile formale, il SERMIG richiede l’invio dall’estero.',
      },
      trabalho: {
        titulo: 'Accordo Mercosur vs. Visto di Lavoro',
        baseLegal: 'Confronto tra libertà lavorativa (Mercosur) e contratto vincolato',
        protocoloRegra: 'Domanda online prima di partire per il Cile',
        trabalho: 'Mercosur: libero · Lavoro: legato al contratto iniziale',
        prazoEstimado: 'Documenti: 15–30g · SERMIG: 3–8 mesi',
        resumo:
          'Anche con un’offerta di lavoro, il Mercosur offre spesso maggiore autonomia — confrontiamo le due opzioni nella tua diagnosi.',
        alertaTurista: 'Importante: la legge cilena richiede il primo invio fuori dal Cile.',
      },
      estudar: {
        titulo: 'Accordo Mercosur vs. Visto per Studio',
        baseLegal: 'Confronto pratico per studiare mantenendo ampia flessibilità lavorativa',
        protocoloRegra: 'Invio digitale prima della partenza',
        trabalho: 'Mercosur: tempo pieno · Studente: ore limitate',
        prazoEstimado: 'Documenti: 15–30g · SERMIG: 3–7 mesi',
        resumo:
          'I cittadini idonei possono spesso studiare con il Visto Mercosur, lavorando a tempo pieno e maturando tempo per la Residenza Definitiva.',
        alertaTurista: 'Importante: la domanda iniziale va inviata fuori dal Cile.',
      },
      renda: {
        titulo: 'Mercosur o Visto Pensionati e Rentisti',
        baseLegal: 'Valutiamo quale rotta richiede meno traduzioni e prove documentali',
        protocoloRegra: 'Invio 100% digitale dall’estero',
        trabalho: 'Mercosur: libero · Rentista: redditi passivi',
        prazoEstimado: 'Documenti: 15–35g · SERMIG: 3–8 mesi',
        resumo:
          'Calcoliamo con chiarezza se conviene dimostrare pensione/rendite o procedere via Mercosur per ridurre costi di apostille e traduzioni.',
        alertaTurista: 'Attenzione: la prima domanda deve essere inviata fuori dal Cile.',
      },
      mercosul: {
        titulo: 'Accordo Mercosur — La Rotta Più Diretta',
        baseLegal: 'Diritto garantito ai cittadini Mercosur · Senza contratto preventivo',
        protocoloRegra: '100% online dall’estero (prima del viaggio)',
        trabalho: 'Autorizzato a lavorare, aprire impresa o lavorare in proprio',
        prazoEstimado: 'Certificato penale (60g) · SERMIG: 3–8 mesi',
        resumo:
          'La scelta più flessibile: nessun contratto o reddito minimo richiesto, con accesso diretto alla Residenza Definitiva dopo 24 mesi.',
        alertaTurista:
          'Attenzione: chi si trova in Cile come turista senza vincolo familiare registrato deve presentare la domanda fuori dal Paese.',
      },
    },
  },
  sections: {
    diferenciaisEyebrow: 'Protezione Reale Contro Rischi e Burocrazia',
    understandLawCta: 'Comprendi le regole del Cile in linguaggio semplice',
    quemSomosEyebrow: 'Chi Accompagna il Tuo Percorso',
    quemSomosCta: 'Scopri la nostra storia e il nostro metodo',
    partnersFallbackTitle: 'Partner di Fiducia',
    partnersFallbackSubtitle:
      'Operiamo esclusivamente nella consulenza migratoria (Visto e RUT) e ti colleghiamo a una rete selezionata di partner indipendenti.',
    partnersDefaultCta: 'Scopri i Partner di Fiducia',
    contatoKicker: 'Consulenza Senza Impegno',
    contatoDefaultCta: 'Inizia Diagnosi Gratuita',
    contatoWhatsappCta: 'Parla con uno Specialista',
    contatoScheduleCta: 'Prenota una Chiamata Gratuita',
  },
};

export const SEED_ES_CL_EXTRA_MAP: Record<string, string> = {
  'Assessoria exclusiva de imigração para o Chile: seu visto e RUT com segurança jurídica.':
    'Asesoría exclusiva de inmigración para Chile: tu visa y RUT con seguridad jurídica.',
  'Atuamos exclusivamente na regularização migratória — do protocolo no SERMIG à emissão do RUT, conectando você a parceiros imobiliários e especialistas de confiança.':
    'Actuamos exclusivamente en regularización migratoria — desde la postulación en SERMIG hasta tu RUT, conectándote con aliados inmobiliarios y especialistas de confianza.',
  'Evitamos erros no SERMIG, documentos vencidos e exigências inesperadas — conduzindo exclusivamente sua assessoria de imigração (Visto e RUT) e servindo como ponte transparente para parceiros de confiança.':
    'Evitamos errores en SERMIG, documentos vencidos y subsanaciones inesperadas — conduciendo exclusivamente tu trámite de Visa y RUT y conectándote con aliados confiables.',
  'Atuação exclusiva em imigração: Visto e RUT': 'Enfoque exclusivo en inmigración: Visa y RUT',
  'Atendimento humano e direto em português': 'Atención directa y bilingüe (Portugués y Español)',
  'Indicação curada de parceiros imobiliários de confiança':
    'Derivación curada hacia aliados inmobiliarios de confianza',
  'Rigor técnico no SERMIG e Cédula (RUT)': 'Rigor técnico en SERMIG y Cédula (RUT)',
  'Rede de parceiros indicados para demandas complementares':
    'Red de aliados independientes para necesidades complementarias',
  'Atuação exclusiva em imigração: do visto no Brasil à emissão do RUT':
    'Enfoque exclusivo en inmigración: de tu visa hasta la emisión del RUT',
  'Nosso serviço contratado é 100% dedicado à assessoria de imigração (Visto SERMIG e RUT), com indicação curada de parceiros imobiliários e especialistas de confiança.':
    'Nuestro servicio está 100% dedicado a la asesoría de inmigración (Visa SERMIG y RUT), con derivación curada hacia aliados inmobiliarios y especialistas independientes.',
  'Regularização Migratória Completa': 'Regularización Migratoria Completa',
  'Cuidamos do seu visto e RUT para você viver e trabalhar legalmente desde o primeiro dia — escolhendo a rota certa entre Mercosul, trabalho, estudo, família ou renda.':
    'Gestionamos tu visa y RUT para que vivas y trabajes legalmente desde el primer día, eligiendo la vía correcta entre Mercosur, trabajo, estudio, familia o rentas.',
  'Renovação Sem Susto e Residência Definitiva': 'Renovación Segura y Residencia Definitiva',
  'Acompanhamos seus prazos antes do vencimento para você renovar ou conquistar a Residência Definitiva sem correr risco de multas, irregularidade ou perda de direitos.':
    'Controlamos tus plazos legales para renovar o alcanzar la Residencia Definitiva sin riesgo de multas, irregularidad ni pérdida de derechos.',
  'Dossiê Blindado, Apostila e Traduções Sem Retrabalho':
    'Carpeta Blindada, Apostilla y Traducciones Sin Retrabajo',
  'Montamos a ordem exata das certidões para seus Antecedentes da PF não vencerem em 60 dias, evitando gastar duas vezes com cartórios ou travar o pedido por erro simples.':
    'Definimos el orden exacto de tus certificados para que los Antecedentes Penales no caduquen en 60 días, evitando gastos duplicados ni rechazos.',
  'Orientamos o Estampado Electrónico e a emissão da Cédula (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.':
    'Guiamos el Estampado Electrónico y la emisión de tu Cédula (RUT), ofreciendo derivación curada hacia aliados inmobiliarios y especialistas independientes.',
  'Por que brasileiros confiam sua regularização à D&M Integra Chile':
    'Por qué las familias confían su regularización a D&M Integra Chile',
  'Você não precisa enfrentar a burocracia do SERMIG sozinho nem arriscar seu processo com informações desencontradas de grupos na internet.':
    'No necesitas enfrentar el SERMIG solo ni arriesgar tu trámite con información contradictoria.',
  'Estratégia certa antes de comprar passagem ou gastar em cartório':
    'Estrategia correcta antes de comprar pasajes o emitir certificados',
  'Evitamos o erro mais caro de quem muda sem orientação: entrar como turista sem poder pedir o visto no Chile e acabar travado com exigências ou ordens de saída.':
    'Evitamos el error más costoso: ingresar como turista sin poder postular desde Chile y quedar bloqueado con observaciones.',
  'Conferência rigorosa antes do protocolo no SERMIG': 'Revisión técnica rigurosa antes de postular al SERMIG',
  'Validamos cada documento, prazo e tradução antes do envio oficial, blindando seu pedido contra atrasos de meses por falhas fáceis de evitar.':
    'Validamos cada documento, vigencia y traducción antes del envío oficial, protegiendo tu postulación contra atrasos evitables.',
  'Portal transparente e rede de parceiros indicados': 'Portal transparente y red de aliados verificados',
  'Acompanhe cada marco de Visto e RUT pelo Portal do Cliente e acesse nossa rede de profissionais parceiros indicados (imobiliárias, tradutores, cartórios, contadores e advogados) para outras situações.':
    'Sigue cada hito de tu Visa y RUT en el Portal del Cliente y accede a nuestra red de aliados independientes verificados.',
  'Da decisão no Brasil ao visto aprovado e RUT no Chile, em 4 fases claras':
    'De la planificación a tu visa aprobada y RUT en Chile, en 4 fases claras',
  'Um roteiro previsível do Brasil até o visto aprovado, trâmite migratório e emissão do seu RUT.':
    'Una ruta predecible hasta tu visa aprobada, trámite migratorio y emisión del RUT.',
  'Rigor técnico no processo, acolhimento real com a sua família':
    'Rigor técnico en tu trámite, cercanía real con tu familia',
  'Sabemos que mudar de país envolve sonhos, filhos, carreira e patrimônio. Por isso, conduzimos cada etapa migratória com transparência e proximidade.':
    'Sabemos que cambiar de país involucra proyectos, familia, carrera y patrimonio. Por eso conducimos cada paso con claridad y cercanía.',
  'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Visto (SERMIG) e emissão do RUT com rigor jurídico, além de oferecer indicação curada de parceiros imobiliários e especialistas de confiança.':
    'D&M Integra Chile actúa exclusivamente en asesoría de inmigración hacia Chile — conduciendo tu Visa (SERMIG) y emisión de RUT con rigor jurídico, además de derivación curada hacia aliados independientes.',
  'Parceiros de Confiança': 'Aliados de Confianza',
  'Parceiros de Confiança · Ponte de Indicação Curada': 'Aliados de Confianza · Puente de Derivación Curada',
  'Atuamos exclusivamente na assessoria de imigração (Visto e RUT) e conectamos você a uma rede curada de parceiros imobiliários e especialistas independentes.':
    'Actuamos exclusivamente en asesoría de inmigración (Visa y RUT) y te conectamos con una red curada de aliados inmobiliarios y especialistas independientes.',
  'Conhecer Parceiros de Confiança': 'Conocer Aliados de Confianza',
  'Dúvidas reais de quem está planejando viver no Chile':
    'Dudas reales de quienes planean vivir en Chile',
  'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e chegada ao Chile.':
    'Respuestas directas y claras sobre visas, trabajo, plazos y llegada a Chile.',
  'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e emissão do RUT no Chile.':
    'Respuestas directas y claras sobre visas, trabajo, plazos y emisión del RUT en Chile.',
  'Posso viajar como turista para o Chile e pedir o Visto Mercosul lá dentro?':
    '¿Puedo viajar como turista a Chile y pedir la Visa Mercosur estando allá?',
  'Não. Pela regra atual da legislação chilena, o primeiro pedido do Visto Mercosul precisa ser enviado enquanto você ainda está no Brasil (ou fora do Chile). Quem entra como turista sem vínculo familiar formalizado acaba tendo o pedido travado e precisa sair do país para protocolar — por isso planejar antes do embarque evita gastos e frustrações.':
    'No. Según la legislación chilena vigente, la primera solicitud de Visa Mercosur debe enviarse desde el extranjero. Quien ingresa como turista sin vínculo familiar inscrito debe salir del país para postular.',
  'Preciso já ter emprego garantido ou comprovar renda alta para tirar o Visto Mercosul?':
    '¿Necesito tener empleo previo o acreditar ingresos altos para la Visa Mercosur?',
  'Não! Essa é a grande vantagem de ser brasileiro: o Acordo Mercosul não exige oferta prévia de emprego nem comprovação de renda mínima para aprovação, e ainda permite trabalhar formalmente ou empreender assim que o visto é concedido.':
    'No. El Acuerdo Mercosur no exige oferta laboral previa ni acreditación de ingresos mínimos, y habilita para trabajar formalmente o emprender una vez aprobada la visa.',
  'Por que tanta gente perde prazo com os Antecedentes da Polícia Federal?':
    '¿Por qué muchas personas pierden vigencia en el Certificado de Antecedentes Penales?',
  'Porque o Chile só aceita os Antecedentes da Polícia Federal emitidos e apostilados há no máximo 60 dias na data do protocolo no SERMIG. Se você tira esse documento cedo demais, ele vence antes do envio — e por isso montamos um cronograma reverso para você não perder tempo nem dinheiro.':
    'Porque Chile solo acepta antecedentes penales emitidos y apostillados con máximo 60 días de antigüedad al postular en SERMIG. Por eso diseñamos un cronograma inverso.',
  'Quando posso conquistar a Residência Definitiva no Chile?':
    '¿Cuándo puedo obtener la Residencia Definitiva en Chile?',
  'Na maioria das rotas — incluindo o Acordo Mercosul — você pode pedir a Residência Definitiva ao completar 24 meses vivendo regularmente no Chile, respeitando o limite de viagens para fora do país e protocolando entre 90 e 10 dias antes do vencimento.':
    'En la mayoría de las vías — incluido Mercosur — puedes postular a la Residencia Definitiva al cumplir 24 meses de residencia regular en Chile, respetando el límite de ausencias y la ventana de 90 a 10 días.',
  'Vamos planejar seu visto e RUT no Chile com segurança e zero improviso?':
    '¿Planificamos tu visa y RUT en Chile con seguridad y cero improvisación?',
  'Vamos planejar seu visto e RUT no Chile com segurança e previsibilidade?':
    '¿Planificamos tu visa y RUT en Chile con seguridad y previsibilidad?',
  'Rede independente de parceiros verificados':
    'Red independiente de aliados verificados',
  'Quais documentos precisam de Apostila de Haia e quais exigem Tradução Oficial no Chile?':
    '¿Qué documentos requieren Apostilla de La Haya y cuáles exigen Traducción Oficial en Chile?',
  'Todos os documentos públicos brasileiros usados no Chile exigem Apostila de Haia em cartório credenciado pelo CNJ (Resolução CNJ Nº 228/2016 e CPC Chile Arts. 345 e 345 bis). No protocolo migratório do Visto Mercosul no SERMIG, o Decreto Nº 5.852/2006 dispensa tradução para documentos em português — porém diplomas e históricos universitários (revalidação na Universidad de Chile / MINEDUC), registros em conselhos de classe, certidões de terceiros países e rotas fora do Mercosul exigem tradução oficial ao espanhol. Já a troca da CNH (Canje) segue o Acordo Brasil–Chile (Decreto Nº 9.313/2018) com prontuário do DETRAN apostilado.':
    'Todo documento público brasileño usado en Chile requiere Apostilla de La Haya (Res. CNJ 228/2016 y CPC Chile Arts. 345 y 345 bis). En el trámite migratorio Mercosur ante SERMIG, el Decreto 5.852/2006 exime de traducción los documentos en portugués; sin embargo, títulos universitarios (revalidación en Universidad de Chile / MINEDUC), colegios profesionales, certificados de terceros países y rutas fuera de Mercosur exigen traducción oficial al español.',
  'Como funcionam as regras e documentos para dependentes (cônjuge e filhos de diferentes idades)?':
    '¿Cómo funcionan las reglas y documentos para dependientes (cónyuge e hijos según edad)?',
  'Pela Ley Nº 21.325 (Art. 74) e Decreto Nº 177/2022, os documentos mudam conforme o vínculo e a idade: menores de 18 anos são isentos da Certidão de Antecedentes Criminais da PF, mas precisam de certidão de nascimento apostilada (e autorização apostilada ou sentença de guarda unilateral caso viajem com apenas um genitor). Filhos de 18 a 24 anos podem ser dependentes comprovando matrícula de estudante + antecedentes PF. A partir de 25 anos, filhos brasileiros não entram como dependentes — devem protocolar o próprio Visto Mercosul (Subcategoria 15) como titulares independentes.':
    'Según la Ley 21.325 (Art. 74) y el D.S. 177/2022, los requisitos varían por edad y vínculo: menores de 18 años están exentos de antecedentes penales, pero requieren certificado de nacimiento apostillado (y autorización apostillada si viajan con un solo progenitor). Hijos de 18 a 24 años pueden ser dependientes acreditando estudios vigentes más antecedentes penales. Desde los 25 años deben postular como titulares independientes en la Subcategoría 15 (Mercosur).',
  'Pela regra geral da Ley 21.325 e do Decreto 177/2022, a primeira Residência Temporal por Reciprocidade Internacional (Acordo Mercosul) deve ser solicitada a partir do exterior. Quem se encontra no Chile como turista, sem vínculo familiar formalizado ou hipótese humanitária prevista em lei, precisa sair do território chileno para protocolar o pedido.':
    'Según la regla general de la Ley 21.325 y el D.S. 177/2022, la primera Residencia Temporal por Acuerdo Mercosur debe solicitarse desde el exterior. Quien se encuentre en Chile como turista, sin vínculo familiar inscrito o causal humanitaria legal, deberá salir del país para postular.',
  'As informações e ferramentas desta plataforma auxiliam o acompanhamento do processo migratório e não substituem a análise individualizada de cada caso. Normas e prazos estão sujeitos a atualizações pelo SERMIG.':
    'La información y herramientas de esta plataforma apoyan el seguimiento del trámite migratorio y no reemplazan la evaluación individual de cada caso. Normas y plazos están sujetos a actualización por el SERMIG.',
  'Faça seu diagnóstico gratuito em 2 minutos ou chame nossa equipe no WhatsApp para tirar suas dúvidas sem compromisso.':
    'Completa tu diagnóstico gratuito en 2 minutos o escríbenos por WhatsApp sin compromiso.',
  'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Vistos (SERMIG) e emissão do RUT com rigor jurídico, além de conectar você a parceiros imobiliários e especialistas de confiança.':
    'D&M Integra Chile actúa exclusivamente en asesoría de inmigración hacia Chile — conduciendo Visas (SERMIG) y emisión de RUT con rigor jurídico, además de conectarte con aliados inmobiliarios y especialistas de confianza.',
  'Atuação exclusiva em Visto e RUT · Ponte curada de parceiros':
    'Actuación exclusiva en Visa y RUT · Red curada de aliados',
  'Orientamos o Estampado Electrónico e a emissão da Cédula de Identidade (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.':
    'Te guiamos en el Estampado Electrónico y la emisión de tu Cédula de Identidad (RUT), ofreciendo derivación curada a aliados inmobiliarios y especialistas independientes.',
  'Iniciar Diagnóstico Gratuito': 'Iniciar Diagnóstico Gratuito',
  'Falar com um Especialista': 'Hablar con un Especialista',
  'Conhecer nossa história e como trabalhamos': 'Conocer nuestra historia y metodología',
};

export const SEED_EN_US_MAP: Record<string, string> = {
  'Assessoria exclusiva de imigração para o Chile: seu visto e RUT com segurança jurídica.':
    'Dedicated Chile immigration advisory: your visa and RUT with legal certainty.',
  'Conquiste seu visto e RUT no Chile com segurança jurídica e zero dor de cabeça burocrática.':
    'Secure your visa and Chilean RUT with legal certainty and zero bureaucratic headaches.',
  'Conquiste sua residência no Chile com segurança, estratégia e tranquilidade.':
    'Secure your residency in Chile with clarity, strategy, and peace of mind.',
  'Atuamos exclusivamente na regularização migratória — do protocolo no SERMIG à emissão do RUT, conectando você a parceiros imobiliários e especialistas de confiança.':
    'We focus exclusively on immigration regularization — from SERMIG filing to Chilean RUT issuance — while connecting you with vetted real-estate and specialist partners.',
  'Evitamos erros no SERMIG, documentos vencidos e exigências inesperadas — conduzindo exclusivamente sua assessoria de imigração (Visto e RUT) e servindo como ponte transparente para parceiros de confiança.':
    'We prevent SERMIG errors, expired records, and unexpected notices — managing your Visa and RUT process while offering a transparent bridge to trusted local partners.',
  'Atuação exclusiva em imigração: Visto e RUT': 'Exclusive immigration scope: Visa & RUT',
  'Atuação exclusiva em Visto e RUT · Ponte curada de parceiros':
    'Exclusive Visa & RUT advisory · Curated partner bridge',
  'Atendimento humano e direto em português': 'Direct, human consultative support',
  'Indicação curada de parceiros imobiliários de confiança':
    'Curated referrals to trusted real-estate partners',
  'Rigor técnico no SERMIG e Cédula (RUT)': 'Technical precision in SERMIG & Chilean RUT',
  'Rede de parceiros indicados para demandas complementares':
    'Vetted partner network for complementary needs',
  'Iniciar Diagnóstico Gratuito': 'Start Free Diagnostic',
  'Fazer Diagnóstico Gratuito': 'Start Free Diagnostic',
  'Fazer Diagnóstico Inteligente': 'Start Smart Diagnostic',
  'Falar com um Especialista': 'Talk to a Specialist',
  'Falar no WhatsApp': 'Chat on WhatsApp',
  'Atuação exclusiva em imigração: do visto no Brasil à emissão do RUT':
    'Dedicated immigration advisory: from initial visa filing to Chilean RUT',
  'Escopo claro: do visto no Brasil à emissão do RUT':
    'Clear scope: from initial visa filing to your Chilean RUT',
  'Nosso serviço contratado é 100% dedicado à assessoria de imigração (Visto SERMIG e RUT), com indicação curada de parceiros imobiliários e especialistas de confiança.':
    'Our contracted service is 100% dedicated to immigration advisory (SERMIG Visa and RUT), backed by curated referrals to independent real-estate and local specialists.',
  'Regularização Migratória Completa': 'Complete Immigration Regularization',
  'Cuidamos do seu visto e RUT para você viver e trabalhar legalmente desde o primeiro dia — escolhendo a rota certa entre Mercosul, trabalho, estudo, família ou renda.':
    'We manage your visa and RUT so you can live and work legally from day one — choosing the right path among Mercosur, work, study, family, or income visas.',
  'Renovação Sem Susto e Residência Definitiva': 'Stress-Free Renewals & Permanent Residency',
  'Acompanhamos seus prazos antes do vencimento para você renovar ou conquistar a Residência Definitiva sem correr risco de multas, irregularidade ou perda de direitos.':
    'We monitor your legal windows ahead of expiration so you renew or achieve Permanent Residency without fines, irregular status, or lost rights.',
  'Dossiê Blindado, Apostila e Traduções Sem Retrabalho':
    'Audit-Ready Dossier, Apostilles & Translations',
  'Montamos a ordem exata das certidões para seus Antecedentes da PF não vencerem em 60 dias, evitando gastar duas vezes com cartórios ou travar o pedido por erro simples.':
    'We sequence every certificate so criminal records never expire within the 60-day window, avoiding duplicate notary fees or preventable SERMIG holds.',
  'Estampado Electrónico, Emissão do RUT e Ponte de Indicação':
    'Estampado Electrónico, RUT Issuance & Partner Bridge',
  'Orientamos o Estampado Electrónico e a emissão da Cédula (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.':
    'We guide your Estampado Electrónico and Chilean ID (RUT) issuance while offering curated referrals to independent real-estate and specialist partners.',
  'Orientamos o Estampado Electrónico e a emissão da Cédula de Identidade (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.':
    'We guide your Estampado Electrónico and Chilean ID (RUT) issuance while offering curated referrals to independent real-estate and specialist partners.',
  'Por que brasileiros confiam sua regularização à D&M Integra Chile':
    'Why applicants trust D&M Integra Chile with their residency',
  'Você não precisa enfrentar a burocracia do SERMIG sozinho nem arriscar seu processo com informações desencontradas de grupos na internet.':
    'You do not need to navigate SERMIG bureaucracy alone or risk your process with conflicting online advice.',
  'Estratégia certa antes de comprar passagem ou gastar em cartório':
    'Right legal strategy before booking flights or notary services',
  'Evitamos o erro mais caro de quem muda sem orientação: entrar como turista sem poder pedir o visto no Chile e acabar travado com exigências ou ordens de saída.':
    'We prevent the costliest relocation mistake: entering Chile as a tourist without eligibility to apply in-country and getting stuck with exit orders.',
  'Conferência rigorosa antes do protocolo no SERMIG': 'Rigorous technical review before SERMIG filing',
  'Validamos cada documento, prazo e tradução antes do envio oficial, blindando seu pedido contra atrasos de meses por falhas fáceis de evitar.':
    'We audit every certificate, expiration date, and translation before official submission, protecting your timeline from months-long delays.',
  'Portal transparente e rede de parceiros indicados': 'Transparent client portal & vetted partner network',
  'Acompanhe cada marco de Visto e RUT pelo Portal do Cliente e acesse nossa rede de profissionais parceiros indicados (imobiliárias, tradutores, cartórios, contadores e advogados) para outras situações.':
    'Track every Visa & RUT milestone inside the Client Portal and connect directly with vetted independent partners for housing, translations, tax, and legal support.',
  'Da decisão no Brasil ao visto aprovado e RUT no Chile, em 4 fases claras':
    'From initial decision to approved visa and RUT in Chile, in 4 clear phases',
  'Um roteiro previsível do Brasil até o visto aprovado, trâmite migratório e emissão do seu RUT.':
    'A predictable roadmap from document prep to approved visa and Chilean RUT issuance.',
  'Rigor técnico no processo, acolhimento real com a sua família':
    'Technical rigor in your case, genuine care for your family',
  'Sabemos que mudar de país envolve sonhos, filhos, carreira e patrimônio. Por isso, conduzimos cada etapa migratória com transparência e proximidade.':
    'Moving abroad involves your family, career, and savings. We guide every immigration step with clarity and close personal attention.',
  'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Visto (SERMIG) e emissão do RUT com rigor jurídico, além de oferecer indicação curada de parceiros imobiliários e especialistas de confiança.':
    'D&M Integra Chile focuses exclusively on immigration advisory to Chile — managing your SERMIG Visa and Chilean RUT with legal rigor, plus curated referrals to trusted independent partners.',
  'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Vistos (SERMIG) e emissão do RUT com rigor jurídico, além de conectar você a parceiros imobiliários e especialistas de confiança.':
    'D&M Integra Chile focuses exclusively on immigration advisory to Chile — managing your SERMIG Visa and Chilean RUT with legal rigor, while connecting you with trusted independent real-estate and specialist partners.',
  'Parceiros de Confiança': 'Trusted Partners',
  'Parceiros de Confiança · Ponte de Indicação Curada': 'Trusted Partners · Curated Referral Bridge',
  'Atuamos exclusivamente na assessoria de imigração (Visto e RUT) e conectamos você a uma rede curada de parceiros imobiliários e especialistas independentes.':
    'We focus exclusively on immigration advisory (Visa & RUT) and connect you with a vetted network of independent real-estate and specialist partners.',
  'Conhecer Parceiros de Confiança': 'Explore Trusted Partners',
  'Explorar rede de parceiros': 'Explore partner network',
  'Dúvidas reais de quem está planejando viver no Chile':
    'Real questions from people planning to live in Chile',
  'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e chegada ao Chile.':
    'Straightforward answers in plain language on visas, work rights, timelines, and arriving in Chile.',
  'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e emissão do RUT no Chile.':
    'Straightforward answers in plain language on visas, work rights, timelines, and Chilean RUT issuance.',
  'Posso viajar como turista para o Chile e pedir o Visto Mercosul lá dentro?':
    'Can I enter Chile as a tourist and apply for the Mercosur Visa from inside the country?',
  'Não. Pela regra atual da legislação chilena, o primeiro pedido do Visto Mercosul precisa ser enviado enquanto você ainda está no Brasil (ou fora do Chile). Quem entra como turista sem vínculo familiar formalizado acaba tendo o pedido travado e precisa sair do país para protocolar — por isso planejar antes do embarque evita gastos e frustrações.':
    'No. Under current Chilean immigration law, your first Mercosur Temporary Residency application must be submitted from outside Chile. Tourists without a registered family tie must leave the country to apply.',
  'Preciso já ter emprego garantido ou comprovar renda alta para tirar o Visto Mercosul?':
    'Do I need a prior job offer or high income proof to obtain the Mercosur Visa?',
  'Não! Essa é a grande vantagem de ser brasileiro: o Acordo Mercosul não exige oferta prévia de emprego nem comprovação de renda mínima para aprovação, e ainda permite trabalhar formalmente ou empreender assim que o visto é concedido.':
    'No. The Mercosur Agreement does not require a prior job offer or minimum income proof, and authorizes you to work formally or start a business once granted.',
  'Por que tanta gente perde prazo com os Antecedentes da Polícia Federal?':
    'Why do so many applicants lose validity on criminal background certificates?',
  'Porque o Chile só aceita os Antecedentes da Polícia Federal emitidos e apostilados há no máximo 60 dias na data do protocolo no SERMIG. Se você tira esse documento cedo demais, ele vence antes do envio — e por isso montamos um cronograma reverso para você não perder tempo nem dinheiro.':
    'Chile only accepts criminal record certificates issued and apostilled within 60 days of SERMIG submission. Issuing them too early causes expiration — which is why we build a reverse calendar.',
  'Quando posso conquistar a Residência Definitiva no Chile?':
    'When can I apply for Permanent Residency in Chile?',
  'Na maioria das rotas — incluindo o Acordo Mercosul — você pode pedir a Residência Definitiva ao completar 24 meses vivendo regularmente no Chile, respeitando o limite de viagens para fora do país e protocolando entre 90 e 10 dias antes do vencimento.':
    'Across most routes — including Mercosur — you become eligible for Permanent Residency after 24 months of regular residence in Chile, respecting travel limits and applying 90 to 10 days before expiration.',
  'Vamos planejar seu visto e RUT no Chile com segurança e zero improviso?':
    'Ready to plan your visa and RUT in Chile with zero guesswork?',
  'Vamos planejar seu visto e RUT no Chile com segurança e previsibilidade?':
    'Ready to plan your visa and RUT in Chile with certainty and predictability?',
  'Rede independente de parceiros verificados':
    'Independent network of vetted partners',
  'Quais documentos precisam de Apostila de Haia e quais exigem Tradução Oficial no Chile?':
    'Which documents need a Hague Apostille and which require an Official Translation in Chile?',
  'Todos os documentos públicos brasileiros usados no Chile exigem Apostila de Haia em cartório credenciado pelo CNJ (Resolução CNJ Nº 228/2016 e CPC Chile Arts. 345 e 345 bis). No protocolo migratório do Visto Mercosul no SERMIG, o Decreto Nº 5.852/2006 dispensa tradução para documentos em português — porém diplomas e históricos universitários (revalidação na Universidad de Chile / MINEDUC), registros em conselhos de classe, certidões de terceiros países e rotas fora do Mercosul exigem tradução oficial ao espanhol. Já a troca da CNH (Canje) segue o Acordo Brasil–Chile (Decreto Nº 9.313/2018) com prontuário do DETRAN apostilado.':
    'All Brazilian public documents used in Chile require a Hague Apostille issued by a CNJ-accredited notary (CNJ Res. 228/2016 and Chile CPC Arts. 345/345 bis). For Mercosur Visa immigration filings with SERMIG, Decree 5.852/2006 waives translation for Portuguese records — however, university degrees and transcripts (for Universidad de Chile/MINEDUC recognition), professional council certificates, third-country records, and non-Mercosur routes require official Spanish translation. Driver’s license exchange follows Decree 9.313/2018 with an apostilled DETRAN driving record.',
  'Como funcionam as regras e documentos para dependentes (cônjuge e filhos de diferentes idades)?':
    'How do rules and documents work for dependents (spouse and children of different ages)?',
  'Pela Ley Nº 21.325 (Art. 74) e Decreto Nº 177/2022, os documentos mudam conforme o vínculo e a idade: menores de 18 anos são isentos da Certidão de Antecedentes Criminais da PF, mas precisam de certidão de nascimento apostilada (e autorização apostilada ou sentença de guarda unilateral caso viajem com apenas um genitor). Filhos de 18 a 24 anos podem ser dependentes comprovando matrícula de estudante + antecedentes PF. A partir de 25 anos, filhos brasileiros não entram como dependentes — devem protocolar o próprio Visto Mercosul (Subcategoria 15) como titulares independentes.':
    'Under Law 21.325 (Art. 74) and D.S. 177/2022, requirements depend on age and relationship: minors under 18 are exempt from criminal background checks, yet need an apostilled birth certificate (plus apostilled travel/residency authorization when traveling with one parent). Children aged 18–24 qualify as dependents with proof of current enrollment and criminal records. From age 25 onward, Brazilian children must apply independently under Subcategory 15 (Mercosur).',
  'Pela regra geral da Ley 21.325 e do Decreto 177/2022, a primeira Residência Temporal por Reciprocidade Internacional (Acordo Mercosul) deve ser solicitada a partir do exterior. Quem se encontra no Chile como turista, sem vínculo familiar formalizado ou hipótese humanitária prevista em lei, precisa sair do território chileno para protocolar o pedido.':
    'Under the general rule of Law 21.325 and Decree 177/2022, your first Mercosur Temporary Residency application must be submitted from outside Chile. Tourists without a formalized family tie or statutory humanitarian exception must depart Chile to file.',
  'As informações e ferramentas desta plataforma auxiliam o acompanhamento do processo migratório e não substituem a análise individualizada de cada caso. Normas e prazos estão sujeitos a atualizações pelo SERMIG.':
    'The information and tools on this platform support immigration planning and tracking and do not replace individualized legal assessment of each case. Rules and timelines are subject to change by SERMIG.',
  'Faça seu diagnóstico gratuito em 2 minutos ou chame nossa equipe no WhatsApp para tirar suas dúvidas sem compromisso.':
    'Complete your free 2-minute diagnostic or message our team on WhatsApp with no obligation.',
  'Assessoria de imigração para o Chile: do protocolo no SERMIG à emissão do RUT.':
    'Chile immigration advisory: from SERMIG filing to your Chilean RUT.',
  'Conduzimos sua regularização migratória com rigor técnico e conectamos você a parceiros independentes de confiança para moradia, câmbio, tradução e serviços locais.':
    'We guide your immigration process with technical precision and connect you with trusted independent partners for housing, currency exchange, translations, and local services.',
  'Rede curada de profissionais e empresas independentes no Brasil e no Chile para moradia, câmbio, traduções juramentadas, cartórios e serviços locais.':
    'Curated network of independent professionals in Brazil and Chile for housing, currency exchange, sworn translations, notaries, and local services.',
  'Faça seu diagnóstico gratuito em 2 minutos ou tire suas dúvidas diretamente com nossa equipe no WhatsApp.':
    'Complete your free 2-minute diagnostic or ask our team your questions directly on WhatsApp.',
  'Consultoria especializada em imigração Brasil–Chile (SERMIG e RUT), com rede independente de parceiros verificados.':
    'Specialized Brazil–Chile immigration consultancy (SERMIG & RUT), with a vetted network of independent partners.',
  'Brasil · Atendimento para todo o Chile': 'Online advisory across Brazil and support throughout Chile',
  'Atendimento online para todo o Brasil e suporte para todo o Chile':
    'Online advisory across Brazil and support throughout Chile',
  'Atuação como Pessoa Física · Marca própria D&M Integra Chile':
    'Independent Advisory Practice · D&M Integra Chile',
  'Todos os direitos reservados.': 'All rights reserved.',
  'Conhecer nossa história e como trabalhamos': 'Meet our story and methodology',
};

export const SEED_FR_FR_MAP: Record<string, string> = {
  'Assessoria exclusiva de imigração para o Chile: seu visto e RUT com segurança jurídica.':
    'Conseil exclusif en immigration au Chili : votre visa et votre RUT en toute sécurité juridique.',
  'Conquiste seu visto e RUT no Chile com segurança jurídica e zero dor de cabeça burocrática.':
    'Obtenez votre visa et votre RUT au Chili avec sécurité juridique et zéro tracas administratif.',
  'Conquiste sua residência no Chile com segurança, estratégia e tranquilidade.':
    'Obtenez votre résidence au Chili avec stratégie, clarté et sérénité.',
  'Atuamos exclusivamente na regularização migratória — do protocolo no SERMIG à emissão do RUT, conectando você a parceiros imobiliários e especialistas de confiança.':
    'Nous intervenons exclusivement sur votre régularisation migratoire — du dépôt SERMIG à la carte RUT — tout en vous connectant à des partenaires immobiliers et spécialistes vérifiés.',
  'Evitamos erros no SERMIG, documentos vencidos e exigências inesperadas — conduzindo exclusivamente sua assessoria de imigração (Visto e RUT) e servindo como ponte transparente para parceiros de confiança.':
    'Nous évitons les erreurs SERMIG, les actes expirés et les blocages — en pilotant votre Visa et votre RUT avec une passerelle transparente vers des partenaires de confiance.',
  'Atuação exclusiva em imigração: Visto e RUT': 'Spécialiste exclusif : Visa & RUT',
  'Atuação exclusiva em Visto e RUT · Ponte curada de parceiros':
    'Conseil exclusif Visa & RUT · Réseau sélectionné de partenaires',
  'Atendimento humano e direto em português': 'Accompagnement humain et direct',
  'Indicação curada de parceiros imobiliários de confiança':
    'Mise en relation sélectionnée vers des partenaires immobiliers',
  'Rigor técnico no SERMIG e Cédula (RUT)': 'Rigueur technique SERMIG & Carte RUT',
  'Rede de parceiros indicados para demandas complementares':
    'Réseau de partenaires vérifiés pour vos besoins locaux',
  'Iniciar Diagnóstico Gratuito': 'Lancer le Diagnostic Gratuit',
  'Fazer Diagnóstico Gratuito': 'Lancer le Diagnostic Gratuit',
  'Falar com um Especialista': 'Parler à un Spécialiste',
  'Falar no WhatsApp': 'Écrire sur WhatsApp',
  'Atuação exclusiva em imigração: do visto no Brasil à emissão do RUT':
    'Conseil exclusif en immigration : du visa initial jusqu’à votre carte RUT',
  'Escopo claro: do visto no Brasil à emissão do RUT':
    'Périmètre clair : du visa initial jusqu’à l’émission du RUT',
  'Nosso serviço contratado é 100% dedicado à assessoria de imigração (Visto SERMIG e RUT), com indicação curada de parceiros imobiliários e especialistas de confiança.':
    'Notre service est dédié à 100 % au conseil migratoire (Visa SERMIG et RUT), avec orientation vers des partenaires immobiliers et spécialistes indépendants.',
  'Regularização Migratória Completa': 'Régularisation Migratoire Complète',
  'Cuidamos do seu visto e RUT para você viver e trabalhar legalmente desde o primeiro dia — escolhendo a rota certa entre Mercosul, trabalho, estudo, família ou renda.':
    'Nous pilotons votre visa et votre RUT pour vivre et travailler légalement dès le premier jour, en choisissant la meilleure voie (Mercosur, travail, études, famille ou rente).',
  'Renovação Sem Susto e Residência Definitiva': 'Renouvellement Serein & Résidence Définitive',
  'Acompanhamos seus prazos antes do vencimento para você renovar ou conquistar a Residência Definitiva sem correr risco de multas, irregularidade ou perda de direitos.':
    'Nous suivons vos délais légaux pour renouveler ou obtenir la Résidence Définitive sans risque d’amendes ni d’irrégularité.',
  'Dossiê Blindado, Apostila e Traduções Sem Retrabalho':
    'Dossier Blindé, Apostilles & Traductions Sans Erreur',
  'Montamos a ordem exata das certidões para seus Antecedentes da PF não vencerem em 60 dias, evitando gastar duas vezes com cartórios ou travar o pedido por erro simples.':
    'Nous planifions l’ordre exact des actes pour respecter la validité de 60 jours du casier judiciaire et éviter les doubles frais.',
  'Estampado Electrónico, Emissão do RUT e Ponte de Indicação':
    'Estampado Electrónico, Carte RUT & Réseau Partenaire',
  'Orientamos o Estampado Electrónico e a emissão da Cédula (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.':
    'Nous guidons votre Estampado Electrónico et votre carte RUT, tout en recommandant des partenaires indépendants de confiance.',
  'Orientamos o Estampado Electrónico e a emissão da Cédula de Identidade (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.':
    'Nous guidons votre Estampado Electrónico et votre carte RUT, tout en recommandant des partenaires immobiliers et spécialistes indépendants de confiance.',
  'Por que brasileiros confiam sua regularização à D&M Integra Chile':
    'Pourquoi nos clients confient leur régularisation à D&M Integra Chile',
  'Você não precisa enfrentar a burocracia do SERMIG sozinho nem arriscar seu processo com informações desencontradas de grupos na internet.':
    'Inutile d’affronter seul la bureaucratie du SERMIG ou de risquer votre dossier avec des informations contradictoires.',
  'Estratégia certa antes de comprar passagem ou gastar em cartório':
    'La bonne stratégie avant d’acheter vos billets ou d’émettre vos actes',
  'Evitamos o erro mais caro de quem muda sem orientação: entrar como turista sem poder pedir o visto no Chile e acabar travado com exigências ou ordens de saída.':
    'Nous évitons l’erreur la plus coûteuse : entrer au Chili comme touriste sans pouvoir déposer sur place.',
  'Conferência rigorosa antes do protocolo no SERMIG': 'Vérification rigoureuse avant le dépôt SERMIG',
  'Validamos cada documento, prazo e tradução antes do envio oficial, blindando seu pedido contra atrasos de meses por falhas fáceis de evitar.':
    'Chaque acte, date limite et traduction est validé avant l’envoi officiel pour éviter des mois de retard.',
  'Portal transparente e rede de parceiros indicados': 'Portail transparent et réseau de partenaires vérifiés',
  'Acompanhe cada marco de Visto e RUT pelo Portal do Cliente e acesse nossa rede de profissionais parceiros indicados (imobiliárias, tradutores, cartórios, contadores e advogados) para outras situações.':
    'Suivez chaque étape de votre Visa et RUT sur le Portail Client et accédez à notre réseau de partenaires indépendants.',
  'Da decisão no Brasil ao visto aprovado e RUT no Chile, em 4 fases claras':
    'De la décision au visa approuvé et au RUT au Chili, en 4 phases claires',
  'Um roteiro previsível do Brasil até o visto aprovado, trâmite migratório e emissão do seu RUT.':
    'Un parcours prévisible jusqu’au visa approuvé et à l’obtention de votre carte RUT.',
  'Rigor técnico no processo, acolhimento real com a sua família':
    'Rigueur technique sur le dossier, accompagnement humain pour votre famille',
  'Sabemos que mudar de país envolve sonhos, filhos, carreira e patrimônio. Por isso, conduzimos cada etapa migratória com transparência e proximidade.':
    'Changer de pays engage votre famille, votre carrière et vos projets. Nous avançons à vos côtés avec clarté et proximité.',
  'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Visto (SERMIG) e emissão do RUT com rigor jurídico, além de oferecer indicação curada de parceiros imobiliários e especialistas de confiança.':
    'D&M Integra Chile se consacre exclusivement au conseil migratoire vers le Chili — Visa SERMIG et carte RUT — avec mise en relation vers des partenaires indépendants fiables.',
  'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Vistos (SERMIG) e emissão do RUT com rigor jurídico, além de conectar você a parceiros imobiliários e especialistas de confiança.':
    'D&M Integra Chile se consacre exclusivement au conseil migratoire vers le Chili — Visa SERMIG et carte RUT — tout en vous connectant à des partenaires immobiliers et spécialistes indépendants fiables.',
  'Parceiros de Confiança': 'Partenaires de Confiance',
  'Parceiros de Confiança · Ponte de Indicação Curada': 'Partenaires de Confiance · Réseau Sélectionné',
  'Atuamos exclusivamente na assessoria de imigração (Visto e RUT) e conectamos você a uma rede curada de parceiros imobiliários e especialistas independentes.':
    'Nous intervenons exclusivement sur l’immigration (Visa & RUT) et vous connectons à des partenaires immobiliers et spécialistes indépendants.',
  'Conhecer Parceiros de Confiança': 'Découvrir les Partenaires',
  'Dúvidas reais de quem está planejando viver no Chile':
    'Questions fréquentes pour préparer votre vie au Chili',
  'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e chegada ao Chile.':
    'Des réponses claires sur les visas, le droit au travail, les délais et l’arrivée au Chili.',
  'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e emissão do RUT no Chile.':
    'Des réponses claires sur les visas, le droit au travail, les délais et la carte RUT au Chili.',
  'Posso viajar como turista para o Chile e pedir o Visto Mercosul lá dentro?':
    'Puis-je entrer au Chili en tant que touriste et demander le Visa Mercosur sur place ?',
  'Não. Pela regra atual da legislação chilena, o primeiro pedido do Visto Mercosul precisa ser enviado enquanto você ainda está no Brasil (ou fora do Chile). Quem entra como turista sem vínculo familiar formalizado acaba tendo o pedido travado e precisa sair do país para protocolar — por isso planejar antes do embarque evita gastos e frustrações.':
    'Non. Selon la loi chilienne actuelle, la première demande de Visa Mercosur doit être soumise depuis l’étranger. Un touriste sans lien familial enregistré doit quitter le pays pour postuler.',
  'Preciso já ter emprego garantido ou comprovar renda alta para tirar o Visto Mercosul?':
    'Faut-il un contrat de travail préalable ou un revenu minimum pour le Visa Mercosur ?',
  'Não! Essa é a grande vantagem de ser brasileiro: o Acordo Mercosul não exige oferta prévia de emprego nem comprovação de renda mínima para aprovação, e ainda permite trabalhar formalmente ou empreender assim que o visto é concedido.':
    'Non. L’Accord Mercosur n’exige ni offre d’emploi préalable ni justificatif de revenu minimum, et autorise le travail salarié ou indépendant dès l’obtention du visa.',
  'Por que tanta gente perde prazo com os Antecedentes da Polícia Federal?':
    'Pourquoi le délai du casier judiciaire pose-t-il souvent problème ?',
  'Porque o Chile só aceita os Antecedentes da Polícia Federal emitidos e apostilados há no máximo 60 dias na data do protocolo no SERMIG. Se você tira esse documento cedo demais, ele vence antes do envio — e por isso montamos um cronograma reverso para você não perder tempo nem dinheiro.':
    'Parce que le Chili n’accepte que les casiers judiciaires émis et apostillés depuis 60 jours maximum au moment du dépôt SERMIG. Notre calendrier inversé évite toute expiration.',
  'Quando posso conquistar a Residência Definitiva no Chile?':
    'Quand puis-je demander la Résidence Définitive au Chili ?',
  'Na maioria das rotas — incluindo o Acordo Mercosul — você pode pedir a Residência Definitiva ao completar 24 meses vivendo regularmente no Chile, respeitando o limite de viagens para fora do país e protocolando entre 90 e 10 dias antes do vencimento.':
    'Dans la plupart des catégories — y compris Mercosur — vous pouvez demander la Résidence Définitive après 24 mois de résidence régulière, en déposant entre 90 et 10 jours avant expiration.',
  'Vamos planejar seu visto e RUT no Chile com segurança e zero improviso?':
    'Prêt à planifier votre visa et votre RUT au Chili sans improvisation ?',
  'Faça seu diagnóstico gratuito em 2 minutos ou chame nossa equipe no WhatsApp para tirar suas dúvidas sem compromisso.':
    'Complétez votre diagnostic gratuit en 2 minutes ou contactez notre équipe sur WhatsApp sans engagement.',
  'Assessoria de imigração para o Chile: do protocolo no SERMIG à emissão do RUT.':
    'Conseil en immigration pour le Chili : du dépôt SERMIG à la carte RUT.',
  'Conduzimos sua regularização migratória com rigor técnico e conectamos você a parceiros independentes de confiança para moradia, câmbio, tradução e serviços locais.':
    'Nous pilotons votre régularisation migratoire avec rigueur technique et vous connectons à des partenaires indépendants de confiance pour le logement, le change, les traductions et les services locaux.',
  'Rede curada de profissionais e empresas independentes no Brasil e no Chile para moradia, câmbio, traduções juramentadas, cartórios e serviços locais.':
    'Réseau sélectionné de professionnels indépendants au Brésil et au Chili pour le logement, le change, les traductions assermentées, les notaires et les services locaux.',
  'Faça seu diagnóstico gratuito em 2 minutos ou tire suas dúvidas diretamente com nossa equipe no WhatsApp.':
    'Complétez votre diagnostic gratuit en 2 minutes ou posez vos questions directement à notre équipe sur WhatsApp.',
  'Consultoria especializada em imigração Brasil–Chile (SERMIG e RUT), com rede independente de parceiros verificados.':
    'Cabinet spécialisé en immigration Brésil–Chili (SERMIG et RUT), avec un réseau indépendant de partenaires vérifiés.',
  'Brasil · Atendimento para todo o Chile': 'Accompagnement en ligne au Brésil et support dans tout le Chili',
  'Atendimento online para todo o Brasil e suporte para todo o Chile':
    'Accompagnement en ligne au Brésil et support dans tout le Chili',
  'Todos os direitos reservados.': 'Tous droits réservés.',
  'Conhecer nossa história e como trabalhamos': 'Découvrir notre histoire et notre méthode',
};

export const SEED_IT_IT_MAP: Record<string, string> = {
  'Assessoria exclusiva de imigração para o Chile: seu visto e RUT com segurança jurídica.':
    'Consulenza esclusiva di immigrazione per il Cile: visto e RUT con certezza legale.',
  'Conquiste seu visto e RUT no Chile com segurança jurídica e zero dor de cabeça burocrática.':
    'Ottieni il tuo visto e RUT in Cile con sicurezza legale e zero stress burocratico.',
  'Conquiste sua residência no Chile com segurança, estratégia e tranquilidade.':
    'Ottieni la tua residenza in Cile con strategia, chiarezza e serenità.',
  'Atuamos exclusivamente na regularização migratória — do protocolo no SERMIG à emissão do RUT, conectando você a parceiros imobiliários e especialistas de confiança.':
    'Operiamo esclusivamente nella regolarizzazione migratoria — dall’invio SERMIG al rilascio del RUT — collegandoti a partner immobiliari e specialisti indipendenti verificati.',
  'Evitamos erros no SERMIG, documentos vencidos e exigências inesperadas — conduzindo exclusivamente sua assessoria de imigração (Visto e RUT) e servindo como ponte transparente para parceiros de confiança.':
    'Evitiamo errori al SERMIG, certificati scaduti e richieste impreviste — gestendo Visto e RUT con un ponte trasparente verso partner affidabili.',
  'Atuação exclusiva em imigração: Visto e RUT': 'Focus esclusivo: Visto e RUT',
  'Atuação exclusiva em Visto e RUT · Ponte curada de parceiros':
    'Consulenza esclusiva Visto & RUT · Rete selezionata di partner',
  'Atendimento humano e direto em português': 'Assistenza diretta e personalizzata',
  'Indicação curada de parceiros imobiliários de confiança':
    'Segnalazione selezionata di partner immobiliari affidabili',
  'Rigor técnico no SERMIG e Cédula (RUT)': 'Rigore tecnico SERMIG & Cédula (RUT)',
  'Rede de parceiros indicados para demandas complementares':
    'Rete di partner verificati per esigenze locali',
  'Iniciar Diagnóstico Gratuito': 'Inizia Diagnosi Gratuita',
  'Fazer Diagnóstico Gratuito': 'Inizia Diagnosi Gratuita',
  'Falar com um Especialista': 'Parla con uno Specialista',
  'Falar no WhatsApp': 'Scrivi su WhatsApp',
  'Atuação exclusiva em imigração: do visto no Brasil à emissão do RUT':
    'Consulenza esclusiva di immigrazione: dal visto fino al rilascio del RUT',
  'Escopo claro: do visto no Brasil à emissão do RUT':
    'Ambito chiaro: dal visto iniziale fino all’emissione del RUT',
  'Nosso serviço contratado é 100% dedicado à assessoria de imigração (Visto SERMIG e RUT), com indicação curada de parceiros imobiliários e especialistas de confiança.':
    'Il nostro servizio è dedicato al 100% alla consulenza migratoria (Visto SERMIG e RUT), con rete selezionata di partner immobiliari e specialisti indipendenti.',
  'Regularização Migratória Completa': 'Regolarizzazione Migratoria Completa',
  'Cuidamos do seu visto e RUT para você viver e trabalhar legalmente desde o primeiro dia — escolhendo a rota certa entre Mercosul, trabalho, estudo, família ou renda.':
    'Gestiamo visto e RUT per vivere e lavorare legalmente dal primo giorno, scegliendo il percorso giusto tra Mercosur, lavoro, studio, famiglia o rendita.',
  'Renovação Sem Susto e Residência Definitiva': 'Rinnovo Sicuro e Residenza Definitiva',
  'Acompanhamos seus prazos antes do vencimento para você renovar ou conquistar a Residência Definitiva sem correr risco de multas, irregularidade ou perda de direitos.':
    'Monitoriamo le scadenze legali per rinnovare o ottenere la Residenza Definitiva senza multe né irregolarità.',
  'Dossiê Blindado, Apostila e Traduções Sem Retrabalho':
    'Fascicolo Blindato, Apostille e Traduzioni Senza Errori',
  'Montamos a ordem exata das certidões para seus Antecedentes da PF não vencerem em 60 dias, evitando gastar duas vezes com cartórios ou travar o pedido por erro simples.':
    'Definiamo l’ordine esatto dei certificati per rispettare la validità di 60 giorni del casellario penale ed evitare doppie spese.',
  'Estampado Electrónico, Emissão do RUT e Ponte de Indicação':
    'Estampado Electrónico, Rilascio RUT e Rete Partner',
  'Orientamos o Estampado Electrónico e a emissão da Cédula (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.':
    'Ti guidiamo in Estampado Electrónico ed emissione della Cédula (RUT), offrendo segnalazioni verso partner indipendenti verificati.',
  'Orientamos o Estampado Electrónico e a emissão da Cédula de Identidade (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.':
    'Ti guidiamo in Estampado Electrónico ed emissione della Cédula (RUT), offrendo segnalazioni verso partner immobiliari e specialisti indipendenti verificati.',
  'Por que brasileiros confiam sua regularização à D&M Integra Chile':
    'Perché i clienti affidano la loro regolarizzazione a D&M Integra Chile',
  'Você não precisa enfrentar a burocracia do SERMIG sozinho nem arriscar seu processo com informações desencontradas de grupos na internet.':
    'Non devi affrontare da solo la burocrazia del SERMIG né rischiare la tua pratica con informazioni contrastanti.',
  'Estratégia certa antes de comprar passagem ou gastar em cartório':
    'La strategia giusta prima di prenotare voli o spese notarili',
  'Evitamos o erro mais caro de quem muda sem orientação: entrar como turista sem poder pedir o visto no Chile e acabar travado com exigências ou ordens de saída.':
    'Evitiamo l’errore più costoso: entrare come turista in Cile senza poter inviare la domanda sul posto.',
  'Conferência rigorosa antes do protocolo no SERMIG': 'Verifica tecnica rigorosa prima dell’invio SERMIG',
  'Validamos cada documento, prazo e tradução antes do envio oficial, blindando seu pedido contra atrasos de meses por falhas fáceis de evitar.':
    'Controlliamo ogni certificato, scadenza e traduzione prima dell’invio ufficiale per evitare mesi di ritardo.',
  'Portal transparente e rede de parceiros indicados': 'Portale trasparente e rete di partner verificati',
  'Acompanhe cada marco de Visto e RUT pelo Portal do Cliente e acesse nossa rede de profissionais parceiros indicados (imobiliárias, tradutores, cartórios, contadores e advogados) para outras situações.':
    'Segui ogni tappa di Visto e RUT nel Portale Clienti e accedi alla nostra rete di partner indipendenti verificati.',
  'Da decisão no Brasil ao visto aprovado e RUT no Chile, em 4 fases claras':
    'Dalla scelta iniziale al visto approvato e al RUT in Cile, in 4 fasi chiare',
  'Um roteiro previsível do Brasil até o visto aprovado, trâmite migratório e emissão do seu RUT.':
    'Un percorso prevedibile fino al visto approvato e all’emissione del tuo RUT cileno.',
  'Rigor técnico no processo, acolhimento real com a sua família':
    'Rigore tecnico nella pratica, vicinanza autentica alla tua famiglia',
  'Sabemos que mudar de país envolve sonhos, filhos, carreira e patrimônio. Por isso, conduzimos cada etapa migratória com transparência e proximidade.':
    'Cambiare Paese coinvolge famiglia, carriera e progetti. Gestiamo ogni fase migratoria con chiarezza e ascolto.',
  'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Visto (SERMIG) e emissão do RUT com rigor jurídico, além de oferecer indicação curada de parceiros imobiliários e especialistas de confiança.':
    'D&M Integra Chile opera esclusivamente nella consulenza migratoria verso il Cile — Visto SERMIG e RUT — con segnalazione selezionata di partner indipendenti affidabili.',
  'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Vistos (SERMIG) e emissão do RUT com rigor jurídico, além de conectar você a parceiros imobiliários e especialistas de confiança.':
    'D&M Integra Chile opera esclusivamente nella consulenza migratoria verso il Cile — Visto SERMIG e RUT — collegandoti a partner immobiliari e specialisti indipendenti affidabili.',
  'Parceiros de Confiança': 'Partner di Fiducia',
  'Parceiros de Confiança · Ponte de Indicação Curada': 'Partner di Fiducia · Rete Selezionata',
  'Atuamos exclusivamente na assessoria de imigração (Visto e RUT) e conectamos você a uma rede curada de parceiros imobiliários e especialistas independentes.':
    'Operiamo esclusivamente nella consulenza migratoria (Visto e RUT) e ti colleghiamo a partner immobiliari e specialisti indipendenti verificati.',
  'Conhecer Parceiros de Confiança': 'Scopri i Partner di Fiducia',
  'Dúvidas reais de quem está planejando viver no Chile':
    'Domande frequenti di chi pianifica di vivere in Cile',
  'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e chegada ao Chile.':
    'Risposte dirette e chiare su visti, lavoro, tempistiche e arrivo in Cile.',
  'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e emissão do RUT no Chile.':
    'Risposte dirette e chiare su visti, lavoro, tempistiche ed emissione del RUT in Cile.',
  'Posso viajar como turista para o Chile e pedir o Visto Mercosul lá dentro?':
    'Posso entrare in Cile come turista e chiedere il Visto Mercosur dall’interno?',
  'Não. Pela regra atual da legislação chilena, o primeiro pedido do Visto Mercosul precisa ser enviado enquanto você ainda está no Brasil (ou fora do Chile). Quem entra como turista sem vínculo familiar formalizado acaba tendo o pedido travado e precisa sair do país para protocolar — por isso planejar antes do embarque evita gastos e frustrações.':
    'No. Secondo la legge cilena attuale, la prima domanda di Visto Mercosur va inviata dall’estero. Chi entra come turista senza vincolo familiare registrato deve lasciare il Paese per fare domanda.',
  'Preciso já ter emprego garantido ou comprovar renda alta para tirar o Visto Mercosul?':
    'Serve un contratto di lavoro o un reddito minimo per ottenere il Visto Mercosur?',
  'Não! Essa é a grande vantagem de ser brasileiro: o Acordo Mercosul não exige oferta prévia de emprego nem comprovação de renda mínima para aprovação, e ainda permite trabalhar formalmente ou empreender assim que o visto é concedido.':
    'No. L’Accordo Mercosur non richiede offerte di lavoro preventive né redditi minimi, e consente di lavorare o fare impresa una volta approvato il visto.',
  'Por que tanta gente perde prazo com os Antecedentes da Polícia Federal?':
    'Perché molti perdono la validità del certificato penale?',
  'Porque o Chile só aceita os Antecedentes da Polícia Federal emitidos e apostilados há no máximo 60 dias na data do protocolo no SERMIG. Se você tira esse documento cedo demais, ele vence antes do envio — e por isso montamos um cronograma reverso para você não perder tempo nem dinheiro.':
    'Perché il Cile accetta solo certificati penali emessi e apostillati da massimo 60 giorni al momento dell’invio SERMIG. Per questo prepariamo un calendario inverso.',
  'Quando posso conquistar a Residência Definitiva no Chile?':
    'Quando posso richiedere la Residenza Definitiva in Cile?',
  'Na maioria das rotas — incluindo o Acordo Mercosul — você pode pedir a Residência Definitiva ao completar 24 meses vivendo regularmente no Chile, respeitando o limite de viagens para fora do país e protocolando entre 90 e 10 dias antes do vencimento.':
    'Nella maggior parte dei percorsi — incluso il Mercosur — puoi chiedere la Residenza Definitiva dopo 24 mesi di residenza regolare, presentando domanda tra 90 e 10 giorni prima della scadenza.',
  'Vamos planejar seu visto e RUT no Chile com segurança e zero improviso?':
    'Pronto a pianificare visto e RUT in Cile con sicurezza e zero improvvisazione?',
  'Faça seu diagnóstico gratuito em 2 minutos ou chame nossa equipe no WhatsApp para tirar suas dúvidas sem compromisso.':
    'Completa la diagnosi gratuita in 2 minuti o scrivi al nostro team su WhatsApp senza impegno.',
  'Assessoria de imigração para o Chile: do protocolo no SERMIG à emissão do RUT.':
    'Consulenza di immigrazione per il Cile: dal protocollo SERMIG al rilascio del RUT.',
  'Conduzimos sua regularização migratória com rigor técnico e conectamos você a parceiros independentes de confiança para moradia, câmbio, tradução e serviços locais.':
    'Gestiamo la tua regolarizzazione migratoria con rigore tecnico e ti colleghiamo a partner indipendenti di fiducia per alloggio, cambio valuta, traduzioni e servizi locali.',
  'Rede curada de profissionais e empresas independentes no Brasil e no Chile para moradia, câmbio, traduções juramentadas, cartórios e serviços locais.':
    'Rete selezionata di professionisti indipendenti in Brasile e in Cile per alloggio, cambio, traduzioni giurate, notai e servizi locali.',
  'Faça seu diagnóstico gratuito em 2 minutos ou tire suas dúvidas diretamente com nossa equipe no WhatsApp.':
    'Completa la diagnosi gratuita in 2 minuti o scrivi direttamente al nostro team su WhatsApp.',
  'Consultoria especializada em imigração Brasil–Chile (SERMIG e RUT), com rede independente de parceiros verificados.':
    'Consulenza specializzata in immigrazione Brasile–Cile (SERMIG e RUT), con rete indipendente di partner verificati.',
  'Brasil · Atendimento para todo o Chile': 'Assistenza online in tutto il Brasile e supporto in tutto il Cile',
  'Atendimento online para todo o Brasil e suporte para todo o Chile':
    'Assistenza online in tutto il Brasile e supporto in tutto il Cile',
  'Todos os direitos reservados.': 'Tutti i diritti riservati.',
  'Conhecer nossa história e como trabalhamos': 'Scopri la nostra storia e il nostro metodo',
};
