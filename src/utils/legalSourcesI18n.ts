import type { LegalSource, LegalSourceType, VisaCategory, VisaRequirement } from '../types/domain';
import type { ProceduralGuideStep } from './legalLibrary';
import { localizeSermigRouteName } from './diagnosticoI18n';
import type { SiteLocale } from './i18n';

interface LocalizedArticle {
  numero: string;
  titulo: string;
  resumo: string;
}

interface LocalizedLegalSourceEntry {
  titulo: string;
  orgaoEmissor: string;
  artigos: string;
  resumo: string;
  explicacaoCliente: string;
  artigosEstruturados?: LocalizedArticle[];
}

interface BilingualLegalSource {
  en: LocalizedLegalSourceEntry;
  es: LocalizedLegalSourceEntry;
}

const LEGAL_SOURCE_MAP: Record<string, BilingualLegalSource> = {
  leg_ley_21325: {
    en: {
      titulo: 'Law No. 21,325 (Chile) – Migration and Foreigners Law',
      orgaoEmissor: 'National Congress of Chile / Ministry of the Interior',
      artigos: 'Arts. 22, 23, 40, 43, 69, 70(13), 73, 74, 79, 86, and 127',
      resumo:
        'Core Chilean immigration framework that creates SERMIG, defines Temporary Residency categories and subcategories, sets the general rule for filing from abroad (Art. 69), exempts minors from fees (Art. 40), sets the 30-day deadline for the Chilean ID/RUT (Art. 43), governs dependents (Art. 74), and regulates Permanent Residency (Art. 79).',
      explicacaoCliente:
        'Chile’s primary immigration law. It defines available visa pathways, who may apply from inside Chile, fee exemptions for minors, the 30-day deadline to obtain your RUT, and the path to Permanent Residency.',
      artigosEstruturados: [
        {
          numero: 'Art. 40',
          titulo: 'Fee Exemption for Minors',
          resumo:
            'Children and adolescents under 18 are exempt from paying immigration fees for residency applications and extensions.',
        },
        {
          numero: 'Art. 43',
          titulo: 'PDI Registration and ID Card Application (30 days)',
          resumo:
            'Residents must apply for the Foreigner National ID (Cédula/RUT) at the Registro Civil within 30 calendar days of entering Chile or receiving residency approval.',
        },
        {
          numero: 'Art. 69',
          titulo: 'Filing from Abroad and In-Country Exceptions',
          resumo:
            'General rule requires filing first-time temporary residencies from outside Chile, with explicit legal exceptions such as family reunification and humanitarian grounds.',
        },
        {
          numero: 'Art. 70 nº 13',
          titulo: 'International Reciprocity (Mercosur Agreement)',
          resumo:
            'Establishes Subcategory 15 for Brazilian citizens, allowing lawful residence and work without requiring a prior employment contract.',
        },
        {
          numero: 'Art. 74',
          titulo: 'Dependents of Primary Applicant',
          resumo:
            'Covers spouse, civil partner, children under 18, unmarried students up to 24, and persons with disabilities, allowing adult dependents to work.',
        },
        {
          numero: 'Art. 79',
          titulo: 'Permanent Residency',
          resumo:
            'Defines eligibility for permanent stay after 24 months of regular temporary residency (or 12 months in qualifying family cases), subject to lawful means of support.',
        },
      ],
    },
    es: {
      titulo: 'Ley Nº 21.325 (Chile) – Ley de Migración y Extranjería',
      orgaoEmissor: 'Congreso Nacional de Chile / Ministerio del Interior',
      artigos: 'Arts. 22, 23, 40, 43, 69, 70 nº 13, 73, 74, 79, 86 y 127',
      resumo:
        'Marco legal migratorio chileno que crea SERMIG, define categorías y subcategorías de Residencia Temporal, fija la regla general de solicitud desde el exterior (Art. 69), exención de tasas para menores (Art. 40), plazo de 30 días para Cédula/RUT (Art. 43), reglas de dependientes (Art. 74) y Residencia Definitiva (Art. 79).',
      explicacaoCliente:
        'Es la principal ley chilena de inmigración. Define los tipos de visa disponibles, quién puede postular dentro de Chile, la exención de tasas para menores, el plazo de 30 días para sacar el RUT y el camino hacia la Residencia Definitiva.',
      artigosEstruturados: [
        {
          numero: 'Art. 40',
          titulo: 'Exención de Derechos Migratorios para Menores',
          resumo:
            'Niños, niñas y adolescentes menores de 18 años están exentos del pago de tasas migratorias en solicitudes de residencia y prórrogas.',
        },
        {
          numero: 'Art. 43',
          titulo: 'Registro PDI y Solicitud de Cédula (30 días)',
          resumo:
            'Los residentes deben solicitar la Cédula de Identidad para Extranjeros (RUT) en el Registro Civil dentro de los 30 días corridos posteriores al ingreso a Chile o concesión de la residencia.',
        },
        {
          numero: 'Art. 69',
          titulo: 'Solicitud desde el Exterior y Excepciones en Chile',
          resumo:
            'La regla general exige postular desde fuera de Chile para primeras residencias temporales, salvo reunificación familiar, razones humanitarias y demás excepciones legales.',
        },
        {
          numero: 'Art. 70 nº 13',
          titulo: 'Reciprocidad Internacional (Acuerdo Mercosur)',
          resumo:
            'Sustenta la Subcategoría 15 aplicable a ciudadanos brasileños, permitiendo residir y trabajar lícitamente sin contrato previo.',
        },
        {
          numero: 'Art. 74',
          titulo: 'Dependientes del Titular',
          resumo:
            'Incluye cónyuge, conviviente civil, hijos menores de 18 años, hijos solteros estudiantes hasta 24 años y personas con discapacidad, habilitando a dependientes adultos a trabajar.',
        },
        {
          numero: 'Art. 79',
          titulo: 'Residencia Definitiva',
          resumo:
            'Define el acceso a la permanencia definitiva tras 24 meses de residencia temporal regular (o 12 meses en hipótesis familiares), acreditando sustento lícito.',
        },
      ],
    },
  },
  leg_dec_177_2022: {
    en: {
      titulo: 'Supreme Decree No. 177/2022 (Chile) – Temporary Residency Subcategories',
      orgaoEmissor: 'Ministry of the Interior and Public Security (Chile)',
      artigos: 'Subcategories 01 to 15, filing-from-abroad rule, and 60-day police clearance validity',
      resumo:
        'Chilean decree regulating the 15 Temporary Residency subcategories under Art. 70 of Law No. 21,325, including the 60-day criminal record validity rule, financial requirements, and exceptions for in-country filing.',
      explicacaoCliente:
        'Details each temporary residency subcategory in Chile, the 60-day validity window for criminal background checks, and which applications must be submitted from abroad.',
      artigosEstruturados: [
        {
          numero: 'Art. 10',
          titulo: 'Criminal Background Certificate Validity (60 days)',
          resumo:
            'Sets the 60-day maximum window between issuance of the apostilled criminal background certificate and electronic filing with SERMIG.',
        },
        {
          numero: 'Subcategories 01–15',
          titulo: 'Official List of Temporary Residencies',
          resumo:
            'Details specific requirements for Family Reunification (01), Lawful Remunerated Activities (02), Students (03), Retirees/Passive Income (11), Investors (13), and Mercosur/Reciprocity (15).',
        },
      ],
    },
    es: {
      titulo: 'Decreto Supremo Nº 177/2022 (Chile) – Subcategorías de Residencia Temporal',
      orgaoEmissor: 'Ministerio del Interior y Seguridad Pública (Chile)',
      artigos: 'Subcategorías 01 a 15, regla de solicitud desde el exterior y antecedentes de 60 días',
      resumo:
        'Decreto chileno que reglamenta la nómina y requisitos de las 15 subcategorías de Residencia Temporal conforme al Art. 70 de la Ley Nº 21.325, detallando vigencia de 60 días para antecedentes, requisitos financieros y excepciones dentro de Chile.',
      explicacaoCliente:
        'Detalla cada tipo de residencia temporal en Chile, la vigencia de 60 días de los antecedentes penales y qué solicitudes deben realizarse fuera del país.',
      artigosEstruturados: [
        {
          numero: 'Art. 10',
          titulo: 'Vigencia de Antecedentes Penales (60 días)',
          resumo:
            'Establece el límite de 60 días entre la emisión del certificado de antecedentes penales apostillado y la fecha de postulación electrónica en SERMIG.',
        },
        {
          numero: 'Subcategorías 01–15',
          titulo: 'Nómina Oficial de Residencia Temporal',
          resumo:
            'Detalla requisitos específicos de Reunificación Familiar (01), Actividades Lícitas (02), Estudiantes (03), Jubilados/Rentistas (11), Inversionistas (13) y Mercosur/Reciprocidad (15).',
        },
      ],
    },
  },
  leg_dec_296: {
    en: {
      titulo: 'Supreme Decree No. 296/2022 (Chile) – Regulations of Law No. 21,325',
      orgaoEmissor: 'Ministry of the Interior and Public Security (Chile)',
      artigos: 'General procedural rules, electronic notifications, Estampado, replies, and appeals',
      resumo:
        'Implementing regulation establishing SERMIG administrative procedures, short-term stay (tourist) extension rules, electronic notifications, fee payment deadlines, Estampado Electrónico, defenses, and appeals.',
      explicacaoCliente:
        'Sets practical post-filing timelines, including downloading the Estampado Electrónico, the 90-day window to enter Chile, and the renewal window.',
      artigosEstruturados: [
        {
          numero: 'Short-Term Stay',
          titulo: '90-day stay and single extension',
          resumo:
            'Governs the tourist stay of up to 90 days, extendable once for an additional 90 days via the SERMIG digital portal.',
        },
        {
          numero: 'Estampado & Entry',
          titulo: '90-day window to enter Chile',
          resumo:
            'Defines downloading the Estampado Electrónico after fee payment and the 90-calendar-day window for lawful entry for filings submitted abroad.',
        },
        {
          numero: 'Extension & Permanent',
          titulo: '90-to-10-day window before expiration',
          resumo:
            'Regulates the legal filing window to renew Temporary Residency or apply for Permanent Residency without losing lawful status.',
        },
      ],
    },
    es: {
      titulo: 'Decreto Supremo Nº 296/2022 (Chile) – Reglamento de la Ley Nº 21.325',
      orgaoEmissor: 'Ministerio del Interior y Seguridad Pública (Chile)',
      artigos: 'Reglamento general de procedimientos, notificaciones electrónicas, Estampado, descargos y recursos',
      resumo:
        'Decreto reglamentario chileno que establece los procedimientos administrativos de SERMIG, reglas de Permanencia Transitoria y prórroga, notificaciones electrónicas, plazos de pago de tasas, Estampado Electrónico, descargos y recursos.',
      explicacaoCliente:
        'Norma chilena que define los plazos prácticos tras la postulación, incluyendo la descarga del Estampado Electrónico, los 90 días para ingresar a Chile y la ventana de renovación.',
      artigosEstruturados: [
        {
          numero: 'Permanencia Transitoria',
          titulo: 'Estadía de 90 días y prórroga única',
          resumo:
            'Regula la estadía turística de hasta 90 días, prorrogable una sola vez por otros 90 días en el portal digital de SERMIG.',
        },
        {
          numero: 'Estampado e Ingreso',
          titulo: 'Ventana de 90 días para ingresar a Chile',
          resumo:
            'Define la descarga del Estampado Electrónico tras el pago de tasas y el plazo de 90 días corridos para ingreso regular en solicitudes desde el exterior.',
        },
        {
          numero: 'Prórroga y Definitiva',
          titulo: 'Ventana de 90 a 10 días antes del vencimiento',
          resumo:
            'Reglamenta el plazo legal para renovar la Residencia Temporal o solicitar la Residencia Definitiva sin perder regularidad.',
        },
      ],
    },
  },
  leg_dec_181_2023: {
    en: {
      titulo: 'Supreme Decree No. 181/2023 (Chile) – National Migration Policy (PNME)',
      orgaoEmissor: 'Ministry of the Interior and Public Security (Chile)',
      artigos: 'Guidelines of the National Migration Policy (Arts. 22–23 Law No. 21,325)',
      resumo:
        'Chilean decree approving the National Policy on Migration and Foreigners, establishing strategic guidelines for orderly, safe, and regular migration, family reunification, and integration.',
      explicacaoCliente:
        'Official Chilean government migration policy guiding priorities, family protection, and resident integration.',
    },
    es: {
      titulo: 'Decreto Supremo Nº 181/2023 (Chile) – Política Nacional de Migración y Extranjería (PNME)',
      orgaoEmissor: 'Ministerio del Interior y Seguridad Pública (Chile)',
      artigos: 'Directrices de la Política Nacional de Migración y Extranjería (Arts. 22–23 Ley Nº 21.325)',
      resumo:
        'Decreto chileno que aprueba oficialmente la Política Nacional de Migración y Extranjería, fijando directrices estratégicas de migración ordenada, segura y regular, reunificación familiar e integración.',
      explicacaoCliente:
        'Documento oficial de política migratoria del gobierno chileno que orienta prioridades, protección familiar e integración de residentes.',
    },
  },
  leg_ley_19880: {
    en: {
      titulo: 'Law No. 19,880 (Chile) – Administrative Procedure Framework (Arts. 27 & 31)',
      orgaoEmissor: 'Ministry General Secretariat of the Presidency (Chile)',
      artigos: 'Art. 27 (6-month / 180-day reference deadline) and Art. 31 (5 business days to cure deficiencies)',
      resumo:
        'Chilean administrative procedure law establishing the 6-month reference timeframe for administrative decisions (Art. 27) and the critical 5-business-day deadline to respond to document deficiency notices (Art. 31).',
      explicacaoCliente:
        'Sets two vital SERMIG benchmarks: the 6-month legal timeframe for case review and the strict 5-business-day window to respond if additional documents are requested (subsanación).',
      artigosEstruturados: [
        {
          numero: 'Art. 27',
          titulo: 'Maximum Reference Duration (6 months / 180 days)',
          resumo:
            'Except for force majeure, administrative proceedings may not exceed 6 months from initiation to final decision.',
        },
        {
          numero: 'Art. 31',
          titulo: 'Deficiency Response Deadline (5 business days)',
          resumo:
            'When SERMIG flags missing or incomplete documents, the applicant has 5 business days to cure the filing or risk tacit withdrawal.',
        },
      ],
    },
    es: {
      titulo: 'Ley Nº 19.880 (Chile) – Bases de los Procedimientos Administrativos (Arts. 27 y 31)',
      orgaoEmissor: 'Ministerio Secretaría General de la Presidencia (Chile)',
      artigos: 'Art. 27 (plazo máximo referencial de 6 meses / 180 días) y Art. 31 (plazo de 5 días hábiles para subsanación)',
      resumo:
        'Ley general de procedimientos administrativos de Chile que fija el plazo referencial de 6 meses para resolución administrativa (Art. 27) y el plazo crítico de 5 días hábiles para responder exigencias de subsanación (Art. 31).',
      explicacaoCliente:
        'Garantiza dos referencias esenciales en SERMIG: el plazo legal de 6 meses para análisis y el plazo corto de 5 días hábiles para responder si solicitan un documento complementario (subsanación).',
      artigosEstruturados: [
        {
          numero: 'Art. 27',
          titulo: 'Duración Máxima Referencial (6 meses / 180 días)',
          resumo:
            'Salvo caso fortuito o fuerza mayor, el procedimiento administrativo no puede exceder 6 meses desde su inicio hasta la resolución final.',
        },
        {
          numero: 'Art. 31',
          titulo: 'Plazo de Subsanación (5 días hábiles)',
          resumo:
            'Cuando SERMIG notifica una observación o falta de documento, el interesado dispone de 5 días hábiles para subsanar bajo apercibimiento de desistimiento tácito.',
        },
      ],
    },
  },
  leg_taxas_art40_sermig: {
    en: {
      titulo: 'SERMIG Immigration Fees & Minor Exemption (Art. 40 Law No. 21,325)',
      orgaoEmissor: 'National Migration Service (SERMIG – Chile)',
      artigos: 'Art. 40 Law No. 21,325 (full fee exemption for minors under 18) and reciprocity fee table',
      resumo:
        'Consolidates official rules for paying immigration fees on the Trámites Digitales portal (including reciprocity fees applicable to Brazilians) and the statutory exemption under Art. 40 of Law No. 21,325 for minors under 18.',
      explicacaoCliente:
        'Explains official government fees paid directly to SERMIG and confirms that children under 18 are exempt from these fees.',
      artigosEstruturados: [
        {
          numero: 'Temporary / Mercosur Residency',
          titulo: 'Reference fee for Brazilian adults',
          resumo:
            'Reference fee of USD 90 (or current official equivalent on SERMIG) paid electronically after approval to unlock the Estampado Electrónico.',
        },
        {
          numero: 'Permanent & Tourist Extension',
          titulo: 'Reference fee of USD 100',
          resumo:
            'Applies to Permanent Residency applications and the single 90-day Short-Term Stay extension.',
        },
        {
          numero: 'Exemption Under 18',
          titulo: 'Art. 40 Law No. 21,325',
          resumo: 'Children and adolescents under 18 are legally exempt from immigration fees.',
        },
      ],
    },
    es: {
      titulo: 'Derechos Migratorios SERMIG y Exención para Menores (Art. 40 Ley Nº 21.325)',
      orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG – Chile)',
      artigos: 'Art. 40 Ley Nº 21.325 (exención total para menores de 18 años) y tabla de reciprocidad',
      resumo:
        'Consolida las reglas oficiales de pago de derechos migratorios en Trámites Digitales (reciprocidad aplicable a brasileños) y la exención expresa del Art. 40 de la Ley Nº 21.325 para menores de 18 años.',
      explicacaoCliente:
        'Explica cuánto cuestan las tasas oficiales pagadas directamente al gobierno chileno en SERMIG y confirma que hijos menores de 18 años están exentos.',
      artigosEstruturados: [
        {
          numero: 'Residencia Temporal / Mercosur',
          titulo: 'Tasa referencial para adultos brasileños',
          resumo:
            'Valor referencial de US$ 90 (o equivalente oficial vigente en SERMIG) pagado electrónicamente tras la aprobación para liberar el Estampado Electrónico.',
        },
        {
          numero: 'Definitiva y Prórroga Turismo',
          titulo: 'Tasa referencial de US$ 100',
          resumo:
            'Aplicable a solicitudes de Residencia Definitiva y prórroga única de Permanencia Transitoria por 90 días.',
        },
        {
          numero: 'Exención Menores de 18 años',
          titulo: 'Art. 40 Ley Nº 21.325',
          resumo: 'Niños, niñas y adolescentes menores de 18 años están legalmente exentos de derechos migratorios.',
        },
      ],
    },
  },
  leg_sermig_estampado: {
    en: {
      titulo: 'SERMIG (Chile) – Estampado Electrónico, Extensions, and Short-Term Stay',
      orgaoEmissor: 'National Migration Service (SERMIG – Chile)',
      artigos: 'Digital Estampado Electrónico, single tourist stay extension (90d / USD 100), and Permanent Residency',
      resumo:
        'Active SERMIG operational rules: Estampado Electrónico replaces the physical passport stamp; Short-Term Stay may be extended once for up to 90 calendar days online (USD 100 reference fee, exempt for minors).',
      explicacaoCliente:
        'Explains how the digital approved-visa certificate (Estampado Electrónico) works and how to extend a tourist stay in Chile if needed.',
    },
    es: {
      titulo: 'SERMIG (Chile) – Estampado Electrónico, Prórroga y Permanencia Transitoria',
      orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG – Chile)',
      artigos: 'Estampado Electrónico digital, prórroga única de Permanencia Transitoria (90d / USD 100) y Residencia Definitiva',
      resumo:
        'Directrices operativas vigentes de SERMIG: el Estampado Electrónico reemplaza el sello físico en el pasaporte; la Permanencia Transitoria puede prorrogarse una sola vez hasta 90 días corridos en línea (tasa referencial USD 100, salvo menores).',
      explicacaoCliente:
        'Explica cómo funciona la emisión digital de la visa aprobada (Estampado Electrónico) y las reglas oficiales para prorrogar la estadía turística en Chile.',
    },
  },
  leg_res_31510: {
    en: {
      titulo: 'Exempt Resolution No. 31,510/2024 (Chile) – SERMIG (Administrative Acts)',
      orgaoEmissor: 'National Migration Service (SERMIG – Chile)',
      artigos: 'Operational guidelines and electronic processing delegations at SERMIG',
      resumo:
        'Operational SERMIG resolution covering internal review standards and digital residency processing. Verify periodic updates via Transparencia Activa.',
      explicacaoCliente: 'Internal Chilean immigration administrative rule covering digital case review.',
    },
    es: {
      titulo: 'Resolución Exenta Nº 31.510/2024 (Chile) – SERMIG (Actos Administrativos)',
      orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG – Chile)',
      artigos: 'Directrices operativas y delegaciones de tramitación electrónica en SERMIG',
      resumo:
        'Resolución operativa chilena de SERMIG sobre criterios internos de instrucción y tramitación electrónica de residencias. Verificar actualizaciones vía Transparencia Activa.',
      explicacaoCliente: 'Norma administrativa chilena del organismo migratorio sobre análisis digital de trámites.',
    },
  },
  leg_cpc_345: {
    en: {
      titulo: 'Chilean Code of Civil Procedure (Law No. 1,552) – Arts. 345 & 345 bis',
      orgaoEmissor: 'Republic of Chile',
      artigos: 'Arts. 345 and 345 bis (document legalization and Hague Apostille)',
      resumo:
        'Chilean procedural law establishing the evidentiary validity of public documents issued abroad and waiving consular legalization when properly apostilled under the Hague Convention.',
      explicacaoCliente:
        'Guarantees that Brazilian certificates apostilled at an authorized notary in Brazil are legally valid in Chile without visiting the consulate.',
    },
    es: {
      titulo: 'Código de Procedimiento Civil de Chile (Ley Nº 1.552) – Arts. 345 y 345 bis',
      orgaoEmissor: 'República de Chile',
      artigos: 'Arts. 345 y 345 bis (legalización y Apostilla de La Haya)',
      resumo:
        'Ley procesal chilena que dispone sobre la validez probatoria de instrumentos públicos otorgados en el exterior y exime legalización consular cuando están debidamente apostillados.',
      explicacaoCliente:
        'Garantiza que certificados brasileños apostillados en notaría de Brasil tengan validez legal en Chile sin pasar por el consulado.',
    },
  },
  leg_circ_26465: {
    en: {
      titulo: 'Circular No. 26,465 – Administrative Immigration Criteria',
      orgaoEmissor: 'SERMIG / Undersecretariat of the Interior',
      artigos: 'Internal operational criteria for documentary review',
      resumo:
        'Historical administrative circular outlining review guidelines for background checks and document compliance. Confirm active status on the SERMIG transparency portal.',
      explicacaoCliente: 'Outlines internal standards used when verifying certificates during review.',
    },
    es: {
      titulo: 'Circular Nº 26.465 – Criterios Administrativos Migratorios',
      orgaoEmissor: 'SERMIG / Subsecretaría del Interior',
      artigos: 'Criterios operativos internos de revisión documental',
      resumo:
        'Circular administrativa histórica con orientaciones sobre revisión de antecedentes y regularidad documental. Confirmar vigencia en el portal de transparencia de SERMIG.',
      explicacaoCliente: 'Orienta criterios internos de revisión de certificados durante la tramitación.',
    },
  },
  leg_ley_21655: {
    en: {
      titulo: 'Law No. 21,655/2024 (Chile) – Amendments to Law No. 21,325 (Authorized Entry & Refuge)',
      orgaoEmissor: 'National Congress of Chile',
      artigos: 'Authorized border entry, refuge procedures, and administrative bars (Arts. 32 & 127 Law 21,325)',
      resumo:
        'Amends Law No. 21,325 and Law No. 20,430, strengthening authorized border entry controls (PDI), humanitarian/refuge procedures, and administrative expulsion timelines.',
      explicacaoCliente:
        'Reinforces the requirement to enter Chile through authorized border checkpoints (PDI) and regulates exceptional humanitarian protection cases.',
    },
    es: {
      titulo: 'Ley Nº 21.655/2024 (Chile) – Modificación de la Ley Nº 21.325 (Paso Habilitado y Refugio)',
      orgaoEmissor: 'Congreso Nacional de Chile',
      artigos: 'Reglas de ingreso por paso habilitado, refugio e impedimentos administrativos (Arts. 32 y 127)',
      resumo:
        'Actualiza la Ley Nº 21.325 y la Ley Nº 20.430, reforzando exigencias de control fronterizo por paso habilitado (PDI), solicitudes humanitarias/refugio y plazos de expulsión administrativa.',
      explicacaoCliente:
        'Refuerza la obligatoriedad de ingreso regular por control fronterizo (PDI) y regula casos excepcionales de protección humanitaria.',
    },
  },
  leg_acordo_mercosul: {
    en: {
      titulo: 'Mercosur, Bolivia and Chile Residency Agreement',
      orgaoEmissor: 'Mercosur Member and Associated States',
      artigos: 'Arts. 1–9 (2-year temporary residency right, work rights, and equal civil rights)',
      resumo:
        'International agreement signed in Brasília (Dec 6, 2002) granting nationals of Brazil and other signatories the right to temporary residency upon proof of nationality and clean criminal record.',
      explicacaoCliente:
        'Treaty among Brazil, Chile, and Mercosur partners giving Brazilians a simplified pathway to live and work lawfully in Chile.',
    },
    es: {
      titulo: 'Acuerdo sobre Residencia para Nacionales del Mercosur, Bolivia y Chile',
      orgaoEmissor: 'Estados Partes y Asociados del Mercosur',
      artigos: 'Arts. 1º a 9º (Derecho a residencia temporal de 2 años, trabajo e igualdad civil)',
      resumo:
        'Acuerdo internacional firmado en Brasilia (06/12/2002) que asegura a nacionales de Brasil y demás signatarios el derecho a residencia temporal acreditando nacionalidad y ausencia de antecedentes penales.',
      explicacaoCliente:
        'Acuerdo entre Brasil, Chile y países del Mercosur que garantiza a los brasileños una vía simplificada para vivir y trabajar legalmente en Chile.',
    },
  },
  leg_dec_6975: {
    en: {
      titulo: 'Decree No. 6,975/2009 (Brazil) – Enactment of the Mercosur Residency Agreement',
      orgaoEmissor: 'Presidency of the Republic of Brazil',
      artigos: 'Full enactment of the Mercosur, Bolivia and Chile Residency Agreement (2002)',
      resumo:
        'Enacts into Brazilian law the Agreement on Residency for Nationals of Mercosur, Bolivia, and Chile — the bilateral basis for immigration reciprocity.',
      explicacaoCliente: 'Brazilian decree confirming the Residency Agreement between Brazil and Chile is in force.',
    },
    es: {
      titulo: 'Decreto Nº 6.975/2009 (Brasil) – Promulgación del Acuerdo de Residencia Mercosur',
      orgaoEmissor: 'Presidencia de la República de Brasil',
      artigos: 'Promulgación integral del Acuerdo de Residencia Mercosur, Bolivia y Chile (2002)',
      resumo:
        'Promulga en el ordenamiento brasileño el Acuerdo sobre Residencia para Nacionales del Mercosur, Bolivia y Chile, base bilateral de reciprocidad migratoria.',
      explicacaoCliente: 'Norma brasileña que confirma la vigencia del Acuerdo de Residencia entre Brasil y Chile.',
    },
  },
  leg_dec_5852: {
    en: {
      titulo: 'Decree No. 5,852/2006 (Brazil) – Translation Waiver for Administrative Docs (Mercosur/Chile)',
      orgaoEmissor: 'Presidency of the Republic of Brazil',
      artigos: 'Mercosur, Bolivia and Chile Agreement waiving translation of immigration administrative documents',
      resumo:
        'Enacts the treaty waiving sworn translation for administrative documents submitted for immigration purposes (e.g., Portuguese criminal records and civil certificates on the Mercosur route). Does not waive Hague Apostilles or academic/notarial translations.',
      explicacaoCliente:
        'Waives translation of Brazilian administrative certificates in Portuguese when filing under Mercosur at SERMIG — Hague Apostilles remain mandatory, as do translations for diplomas or non-Mercosur routes.',
      artigosEstruturados: [
        {
          numero: 'Immigration Rule (SERMIG)',
          titulo: 'Portuguese translation waiver on Mercosur route',
          resumo:
            'Waives Spanish translation for Brazilian administrative records (such as Federal Police clearance and civil certificates) filed under the Mercosur Agreement. Hague Apostille remains mandatory.',
        },
        {
          numero: 'Exceptions (Academic / Notarial)',
          titulo: 'When official translation is still required',
          resumo:
            'Diplomas and transcripts for recognition at Universidad de Chile/MINEDUC, notarial deeds outside immigration filings, and non-Mercosur routes still require official Spanish translation.',
        },
      ],
    },
    es: {
      titulo: 'Decreto Nº 5.852/2006 (Brasil) – Exención de Traducción Administrativa (Mercosur/Chile)',
      orgaoEmissor: 'Presidencia de la República de Brasil',
      artigos: 'Acuerdo sobre Exención de Traducción de Documentos Administrativos para Migración (Mercosur, Bolivia y Chile)',
      resumo:
        'Promulga el acuerdo que exime la traducción de documentos administrativos presentados para efectos migratorios (ej.: antecedentes y certificados en portugués en la ruta Mercosur), manteniendo obligatoria la Apostilla de La Haya y traducciones académicas/notariales.',
      explicacaoCliente:
        'Exime la traducción de certificados administrativos brasileños en portugués en la postulación Mercosur ante SERMIG, manteniendo siempre la Apostilla de La Haya y la traducción oficial para diplomas u otras visas.',
      artigosEstruturados: [
        {
          numero: 'Regla Migratoria (SERMIG)',
          titulo: 'Exención de traducción en la ruta Mercosur',
          resumo:
            'Exime traducción al español para documentos administrativos brasileños (antecedentes PF y certificados civiles) presentados bajo el Acuerdo Mercosur, manteniendo obligatoria la Apostilla de La Haya.',
        },
        {
          numero: 'Excepciones (Académicos / Notariales)',
          titulo: 'Cuándo la traducción oficial sigue siendo obligatoria',
          resumo:
            'Diplomas y programas para revalidación en Universidad de Chile/MINEDUC, actos notariales fuera del ámbito migratorio y rutas no Mercosur siguen exigiendo traducción oficial al español.',
        },
      ],
    },
  },
  leg_apostila_haia: {
    en: {
      titulo: 'Hague Apostille Convention / CNJ Resolution No. 228/2016 (Brazil)',
      orgaoEmissor: 'Hague Conference / National Council of Justice (CNJ – Brazil)',
      artigos: 'Elimination of consular legalization and physical/digital apostille (e-Apostille) at Brazilian notaries',
      resumo:
        'Brazilian CNJ rule governing physical and electronic apostilles (e-Apostille) for civil certificates, diplomas, and Federal Police criminal records so they are legally valid in Chile.',
      explicacaoCliente:
        'Allows Brazilian certificates, diplomas, and background checks to be authenticated at Brazilian notaries for official acceptance in Chile without visiting the consulate.',
      artigosEstruturados: [
        {
          numero: 'CNJ Apostille',
          titulo: 'International authentication with QR code',
          resumo:
            'Every Brazilian public document used in Chile (criminal clearance, civil certificates, diplomas, DETRAN record) must carry a Hague Apostille from a CNJ-authorized notary.',
        },
      ],
    },
    es: {
      titulo: 'Convención de la Apostilla de La Haya / Resolución CNJ Nº 228/2016 (Brasil)',
      orgaoEmissor: 'Conferencia de La Haya / Consejo Nacional de Justicia (CNJ – Brasil)',
      artigos: 'Supresión de legalización consular y apostillado físico/electrónico (e-Apostila)',
      resumo:
        'Norma brasileña del CNJ que regula el apostillado físico y electrónico de certificados civiles, diplomas y antecedentes penales de la Policía Federal para su validez oficial en Chile.',
      explicacaoCliente:
        'Permite validar certificados, diplomas y antecedentes en notarías de Brasil para que sean aceptados oficialmente en Chile sin pasar por el consulado.',
      artigosEstruturados: [
        {
          numero: 'Apostilla CNJ',
          titulo: 'Autenticación internacional con código QR',
          resumo:
            'Todo documento público brasileño destinado a Chile (antecedentes PF, certificados civiles, diplomas, prontuario DETRAN) debe llevar Apostilla de La Haya emitida por notaría acreditada ante el CNJ.',
        },
      ],
    },
  },
  leg_revalidacao_diplomas: {
    en: {
      titulo: 'DFL No. 3/2006 Art. 6 (Chile) – Degree Recognition (Universidad de Chile / MINEDUC) & Decree No. 5,518/2005',
      orgaoEmissor: 'Universidad de Chile / Ministry of Education (MINEDUC) / Mercosur',
      artigos: 'DFL No. 3/2006 Art. 6 (foreign degree recognition), EUNACOM, and Mercosur Academic Agreement',
      resumo:
        'Governs recognition and validation of foreign university degrees, transcripts, and syllabi in Chile. Unlike the Mercosur immigration filing, academic recognition requires Hague Apostilles and official Spanish translations.',
      explicacaoCliente:
        'Rules for validating Brazilian university degrees in Chile. Even under Mercosur, diplomas for recognition require Hague Apostilles from Brazil and official Spanish translation.',
    },
    es: {
      titulo: 'DFL Nº 3/2006 Art. 6º (Chile) – Revalidación de Títulos (Universidad de Chile / MINEDUC)',
      orgaoEmissor: 'Universidad de Chile / Ministerio de Educación (MINEDUC) / Mercosur',
      artigos: 'DFL Nº 3/2006 Art. 6º (revalidación de títulos extranjeros), EUNACOM y Acuerdo Mercosur',
      resumo:
        'Regula el reconocimiento y revalidación de títulos universitarios, concentraciones de notas y programas extranjeros en Chile. A diferencia del trámite migratorio Mercosur, exige Apostilla de La Haya y traducción oficial al español.',
      explicacaoCliente:
        'Define las reglas para validar títulos universitarios en Chile. Incluso en la ruta Mercosur, los diplomas para revalidación exigen Apostilla de La Haya y traducción oficial al español.',
    },
  },
  leg_cnh_brasil_chile: {
    en: {
      titulo: 'Brazil–Chile Driver’s License Exchange Agreement (Decree 9,313/2018 BR · D.S. 192/2017 CL)',
      orgaoEmissor: 'Federative Republic of Brazil / Ministry of Transport (MTT Chile)',
      artigos: 'Reciprocal recognition and exchange (canje) of valid permanent driver’s licenses',
      resumo:
        'Bilateral treaty allowing Brazilian residents with a Chilean ID (RUT) to exchange their valid Brazilian license for a Chilean Licencia de Conducir at their local municipal transit office using an apostilled DETRAN record.',
      explicacaoCliente:
        'Lets you exchange your valid Brazilian driver’s license for a Chilean license after getting your RUT by bringing your apostilled DETRAN driving record from Brazil.',
    },
    es: {
      titulo: 'Acuerdo de Reconocimiento Recíproco de Licencias Brasil–Chile (Dec. 9.313/2018 · D.S. 192/2017)',
      orgaoEmissor: 'República Federativa de Brasil / Ministerio de Transportes (MTT Chile)',
      artigos: 'Reconocimiento recíproco y canje de licencias de conducir definitivas vigentes',
      resumo:
        'Acuerdo bilateral vigente que permite a residentes brasileños con RUT solicitar el canje de su CNH definitiva por la Licencia de Conducir chilena presentando la CNH vigente y el prontuario DETRAN apostillado.',
      explicacaoCliente:
        'Permite canjear tu licencia de conducir definitiva brasileña por la chilena tras emitir tu RUT, llevando el prontuario DETRAN apostillado desde Brasil.',
    },
  },
  leg_previdencia_br_cl: {
    en: {
      titulo: 'Brazil–Chile Social Security Agreement (Decree No. 6,976/2009 & Ibero-American Convention)',
      orgaoEmissor: 'INSS (Brazil) / Superintendencia de Pensiones (Chile)',
      artigos: 'Totalization of contribution periods and pension verification between Brazil and Chile',
      resumo:
        'Bilateral treaty governing reciprocal counting of contribution periods between Brazil’s INSS and Chile’s pension system, and supporting apostilled pension statements for Subcategory 11 (Retirees & Passive Income).',
      explicacaoCliente:
        'Allows combining social security contribution time between Brazil and Chile and supports using apostilled INSS statements for relocation or retirement visas.',
    },
    es: {
      titulo: 'Acuerdo de Seguridad Social Brasil–Chile (Decreto Nº 6.976/2009)',
      orgaoEmissor: 'INSS (Brasil) / Superintendencia de Pensiones (Chile)',
      artigos: 'Totalización de períodos cotizados y acreditación de pensiones entre Brasil y Chile',
      resumo:
        'Acuerdo bilateral que regula el cómputo recíproco de años cotizados entre el INSS (Brasil) y el sistema previsional chileno, además de respaldar ingresos de pensión apostillados para la Subcategoría 11.',
      explicacaoCliente:
        'Permite sumar tiempo de cotización entre Brasil y Chile y respalda el uso de comprobantes oficiales del INSS apostillados.',
    },
  },
  leg_tributario_sii_br_cl: {
    en: {
      titulo: 'Brazil–Chile Double Taxation Treaty (Decree 4,852/2003) & Chilean Income Tax Law (DL 824 · SII)',
      orgaoEmissor: 'Receita Federal (Brazil) / Internal Revenue Service (SII – Chile)',
      artigos: 'Tax residency (183 days), 3-year foreign income exemption (Art. 3 DL 824), and double-taxation relief',
      resumo:
        'Bilateral tax framework (Decree 4,852/2003) combined with Chile’s Income Tax Law (DL 824 Art. 3), governing 183-day tax residency, the 3-year exemption on foreign-source income, and SII obligations.',
      explicacaoCliente:
        'Explains income taxes when moving from Brazil to Chile, how to avoid double taxation, and the 3-year rule for foreign-source income.',
      artigosEstruturados: [
        {
          numero: 'Art. 3 DL No. 824',
          titulo: 'First 3-year tax benefit',
          resumo:
            'Foreigners establishing domicile or residence in Chile are taxed only on Chilean-source income during their first 3 years from entry (extendable upon request).',
        },
        {
          numero: 'Decree No. 4,852/2003',
          titulo: 'Brazil–Chile Double Taxation Treaty',
          resumo:
            'Prevents double taxation on salaries, pensions, dividends, and services between Brazil and Chile; evaluate filing Brazil’s Definitive Exit Return as appropriate.',
        },
      ],
    },
    es: {
      titulo: 'Convenio Brasil–Chile contra Doble Tributación (Dec. 4.852/2003) y Ley de Renta (DL 824 · SII)',
      orgaoEmissor: 'Receita Federal (Brasil) / Servicio de Impuestos Internos (SII – Chile)',
      artigos: 'Residencia fiscal (183 días), exención de 3 primeros años sobre renta externa (Art. 3º DL 824)',
      resumo:
        'Marco tributario bilateral (Decreto Nº 4.852/2003) sumado a la Ley sobre Impuesto a la Renta (DL Nº 824 Art. 3º), que regula la residencia fiscal de 183 días, exención por 3 años sobre rentas extranjeras y obligaciones ante el SII.',
      explicacaoCliente:
        'Explica cómo funciona el impuesto a la renta al mudarse de Brasil a Chile, el convenio para evitar doble tributación y la regla de los 3 primeros años sobre renta externa.',
      artigosEstruturados: [
        {
          numero: 'Art. 3º DL Nº 824',
          titulo: 'Beneficio tributario en los 3 primeros años',
          resumo:
            'Los extranjeros que constituyan domicilio o residencia en Chile tributan durante los 3 primeros años solo por rentas de fuente chilena (prorrogable mediante solicitud).',
        },
        {
          numero: 'Decreto Nº 4.852/2003',
          titulo: 'Convenio para Evitar la Doble Tributación Brasil–Chile',
          resumo:
            'Evita doble tributación sobre salarios, pensiones, dividendos y servicios entre ambos países; evaluar Declaración de Salida Definitiva de Brasil según el caso.',
        },
      ],
    },
  },
  leg_lgpd: {
    en: {
      titulo: 'General Personal Data Protection Law – LGPD (Brazilian Law No. 13,709/2018)',
      orgaoEmissor: 'Federative Republic of Brazil',
      artigos: 'Arts. 7, 11, 18, and 33 (Consent, sensitive data, data subject rights, and international transfers)',
      resumo:
        'Brazilian privacy law governing collection, storage, purpose limitation, international transfers, and deletion of personal and sensitive data.',
      explicacaoCliente:
        'Ensures your documents, family details, and sensitive data are protected and used solely for your immigration process.',
    },
    es: {
      titulo: 'Ley General de Protección de Datos Personales – LGPD (Ley brasileña Nº 13.709/2018)',
      orgaoEmissor: 'República Federativa de Brasil',
      artigos: 'Arts. 7º, 11, 18 y 33 (Consentimiento, datos sensibles, derechos del titular y transferencia internacional)',
      resumo:
        'Ley brasileña que regula la recopilación, custodia, finalidad, transferencia internacional y eliminación de datos personales y sensibles.',
      explicacaoCliente:
        'Garantiza que tus documentos, datos familiares e información sensible estén protegidos y se usen solo para tu trámite.',
    },
  },
  leg_cc_cdc: {
    en: {
      titulo: 'Brazilian Civil Code (Law 10,406/2002) & Consumer Protection Code (Law 8,078/1990)',
      orgaoEmissor: 'Federative Republic of Brazil',
      artigos: 'Service agreements, best-efforts obligations, good faith, and transparency',
      resumo:
        'Brazilian contract and consumer laws governing immigration advisory service agreements executed in Brazil.',
      explicacaoCliente:
        'Guarantees transparent contract terms, clear separation between advisory fees and official government fees, and client protections.',
    },
    es: {
      titulo: 'Código Civil brasileño (Ley Nº 10.406/2002) y Código de Defensa del Consumidor (Ley Nº 8.078/1990)',
      orgaoEmissor: 'República Federativa de Brasil',
      artigos: 'Prestación de servicios, obligación de medio, buena fe objetiva y transparencia',
      resumo:
        'Legislación brasileña aplicable a los contratos de prestación de servicios de asesoría migratoria celebrados en Brasil.',
      explicacaoCliente:
        'Asegura transparencia contractual, distinción clara entre honorarios y tasas oficiales, y derechos del contratante.',
    },
  },
  leg_sermig_portal: {
    en: {
      titulo: 'Official SERMIG Portal – Digital Filings (Servicio Nacional de Migraciones)',
      orgaoEmissor: 'National Migration Service (SERMIG)',
      artigos: 'Online filing for Temporary Residency, Extensions, Permanent Residency, and Estampado Electrónico',
      resumo:
        'Official Chilean government portal for online residency filings, application tracking, fee payments, and downloading the Estampado Electrónico.',
      explicacaoCliente:
        'Official Chilean government website where every residency application and government fee payment is tracked.',
    },
    es: {
      titulo: 'Portal Oficial SERMIG – Trámites Digitales (Servicio Nacional de Migraciones)',
      orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG)',
      artigos: 'Postulación electrónica de Residencia Temporal, Prórroga, Definitiva y Estampado Electrónico',
      resumo:
        'Canal oficial del gobierno chileno para postulaciones electrónicas, seguimiento del estado del trámite, pago de derechos y descarga del Estampado Electrónico.',
      explicacaoCliente:
        'Sitio oficial del gobierno chileno donde se gestiona cada solicitud de residencia y el pago de tasas oficiales.',
    },
  },
  leg_bcn_leychile: {
    en: {
      titulo: 'Library of the National Congress of Chile – LeyChile',
      orgaoEmissor: 'Library of the National Congress of Chile',
      artigos: 'Consolidated repository of Chilean laws, decrees, and statutory amendments',
      resumo:
        'Official legal database for up-to-date Chilean legislation, including amendment histories for Laws 21,325, 19,880, 21,655, and Supreme Decrees.',
      explicacaoCliente: 'Official Congress source used by our team to verify the exact current text of every Chilean law.',
    },
    es: {
      titulo: 'Biblioteca del Congreso Nacional de Chile – LeyChile',
      orgaoEmissor: 'Biblioteca del Congreso Nacional de Chile',
      artigos: 'Repositorio consolidado de leyes, decretos y modificaciones normativas chilenas',
      resumo:
        'Repositorio jurídico oficial de la legislación chilena actualizada con historial de reformas a las Leyes 21.325, 19.880, 21.655 y Decretos Supremos.',
      explicacaoCliente: 'Fuente oficial del Congreso chileno usada por nuestro equipo para verificar el texto vigente de cada ley.',
    },
  },
  leg_pdi_chile: {
    en: {
      titulo: 'PDI – Investigative Police of Chile (Border Control, Registration & Travel Certificate)',
      orgaoEmissor: 'Investigative Police of Chile (PDI)',
      artigos: 'Authorized border entry, Tarjeta Única Migratoria, registration, and Travel Certificate for Permanent Residency',
      resumo:
        'Agency responsible for Chilean border control, issuing the Tarjeta Única Migratoria on arrival, and providing the Travel Certificate required for Permanent Residency.',
      explicacaoCliente:
        'Checks your entry at the Chilean airport/border and issues the Travel Certificate required for Permanent Residency.',
    },
    es: {
      titulo: 'PDI – Policía de Investigaciones de Chile (Frontera, Registro y Certificado de Viajes)',
      orgaoEmissor: 'Policía de Investigaciones de Chile (PDI)',
      artigos: 'Ingreso por paso habilitado, Tarjeta Única Migratoria y Certificado de Viajes para Residencia Definitiva',
      resumo:
        'Organismo policial encargado del control migratorio fronterizo, emisión de la Tarjeta Única Migratoria y del Certificado de Viajes exigido para la Residencia Definitiva.',
      explicacaoCliente:
        'Realiza tu control de ingreso en aeropuerto/frontera y emite el Certificado de Viajes necesario para la Residencia Definitiva.',
    },
  },
  leg_registro_civil: {
    en: {
      titulo: 'Civil Registry and Identification Service of Chile (Registro Civil)',
      orgaoEmissor: 'Registro Civil e Identificación – Chile',
      artigos: 'Foreigner National ID issuance (30-day deadline Art. 43), RUN, ClaveÚnica, and civil certificates',
      resumo:
        'Issues the Foreigner National ID (Cédula/RUT) within 30 days of entering Chile, records marriages/civil unions (AUC), and activates ClaveÚnica.',
      explicacaoCliente:
        'After arriving in Chile with an approved visa, you have 30 days to visit Registro Civil to request your Chilean ID (RUT) and activate ClaveÚnica.',
    },
    es: {
      titulo: 'Servicio de Registro Civil e Identificación de Chile',
      orgaoEmissor: 'Registro Civil e Identificación – Chile',
      artigos: 'Emisión de Cédula de Identidad para Extranjeros (30 días Art. 43), RUN, ClaveÚnica y certificados',
      resumo:
        'Organismo encargado de emitir la Cédula de Identidad para extranjeros (RUT) dentro de 30 días desde el ingreso, registrar matrimonio/AUC y activar ClaveÚnica.',
      explicacaoCliente:
        'Tras llegar a Chile con visa aprobada, tienes 30 días para agendar en Registro Civil tu Cédula de Identidad (RUT) y activar ClaveÚnica.',
    },
  },
  leg_cnj_apostila: {
    en: {
      titulo: 'National Council of Justice (CNJ) – Hague Apostille in Brazil',
      orgaoEmissor: 'National Council of Justice (CNJ)',
      artigos: 'List of authorized notaries and electronic apostille (e-Apostille) verification',
      resumo:
        'Official CNJ portal to verify the authenticity of Hague Apostilles issued by Brazilian notaries and locate authorized offices.',
      explicacaoCliente:
        'Lets you locate authorized Brazilian notaries and verify the QR code on your Hague Apostilles.',
    },
    es: {
      titulo: 'Consejo Nacional de Justicia (CNJ) – Apostilla de La Haya en Brasil',
      orgaoEmissor: 'Consejo Nacional de Justicia (CNJ)',
      artigos: 'Lista de notarías habilitadas y validación de Apostilla Electrónica (e-Apostila)',
      resumo:
        'Portal oficial del CNJ para verificar la autenticidad de Apostillas de La Haya emitidas en notarías brasileñas y consultar la red habilitada.',
      explicacaoCliente:
        'Permite consultar notarías habilitadas en Brasil y validar el código QR de la Apostilla de La Haya de tus documentos.',
    },
  },
  leg_pf_brasil: {
    en: {
      titulo: 'Federal Police of Brazil – Passports and Criminal Background Certificates',
      orgaoEmissor: 'Federal Police of Brazil',
      artigos: 'Brazilian passport issuance and online Criminal Background Certificate',
      resumo:
        'Official Federal Police service for requesting passports (12+ months validity recommended) and issuing the free Criminal Background Certificate (60-day SERMIG validity).',
      explicacaoCliente:
        'Official Brazilian government channel to renew your passport and download your free Federal Police criminal background certificate.',
    },
    es: {
      titulo: 'Policía Federal de Brasil – Pasaporte y Antecedentes Penales',
      orgaoEmissor: 'Policía Federal de Brasil',
      artigos: 'Emisión de pasaporte brasileño y certificado de antecedentes penales en línea',
      resumo:
        'Servicio oficial de la Policía Federal para tramitar pasaporte (vigencia mínima recomendada de 12+ meses) y emitir gratuitamente antecedentes penales (vigencia de 60 días en SERMIG).',
      explicacaoCliente:
        'Canal oficial del gobierno brasileño para renovar tu pasaporte y emitir gratuitamente el certificado de antecedentes penales.',
    },
  },
  leg_guia_procedimental_sermig: {
    en: {
      titulo: 'SERMIG Procedural Guide – Full Workflow (Filing, Cure Notices, Estampado, PDI & ID)',
      orgaoEmissor: 'National Migration Service (SERMIG) & Registro Civil',
      artigos: 'Official steps: Document prep, Trámites Digitales, Subsanación (5 business days), Estampado, PDI & RUT (30 days)',
      resumo:
        'Consolidated procedural guide following official SERMIG instructions, Law No. 21,325, Law No. 19,880, Decree 296/2022, PDI, and Registro Civil through Chilean ID (RUT) issuance.',
      explicacaoCliente:
        'Step-by-step overview of how your application moves through SERMIG: from issuing Brazilian certificates to receiving your Chilean ID (RUT).',
      artigosEstruturados: [
        {
          numero: 'Phase 01',
          titulo: 'Document Issuance & Hague Apostille (Brazil)',
          resumo:
            'Issue non-expiring certificates first and save the Federal Police criminal clearance for last (60-day maximum validity at filing), apostilled at a CNJ-authorized notary.',
        },
        {
          numero: 'Phase 02',
          titulo: 'Online Filing with SERMIG',
          resumo:
            'Upload legible PDF/JPG files via Trámites Digitales, following the Art. 69 rule (filing from abroad for first-time temporary residencies without a legal exception).',
        },
        {
          numero: 'Phase 03',
          titulo: 'Tracking & Subsanación (Art. 31 — 5 business days)',
          resumo:
            'Monitor electronic SERMIG notifications and respond to deficiency notices within 5 business days (Art. 31 Law No. 19,880) to avoid tacit withdrawal.',
        },
        {
          numero: 'Phase 04',
          titulo: 'Fee Payment (Art. 40) & Estampado Electrónico',
          resumo:
            'After approval, pay immigration fees online (minors under 18 are exempt under Art. 40) and download the official Estampado Electrónico PDF.',
        },
        {
          numero: 'Phase 05',
          titulo: 'Entry to Chile (90d), PDI & ID/RUT (30 days — Art. 43)',
          resumo:
            'Enter through an authorized checkpoint within the Estampado window (90 calendar days for filings from abroad) and apply for your Chilean ID (RUT) within 30 calendar days of arrival.',
        },
      ],
    },
    es: {
      titulo: 'Guía Procedimental SERMIG – Flujo Completo (Postulación, Subsanación, Estampado, PDI y Cédula)',
      orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG) y Registro Civil',
      artigos: 'Paso a paso oficial: Preparación, Trámites Digitales, Subsanación (5 días hábiles), Estampado, PDI y Cédula (30 días)',
      resumo:
        'Hoja de ruta consolidada conforme a instrucciones oficiales de SERMIG, Ley Nº 21.325, Ley Nº 19.880, Decreto 296/2022, PDI y Registro Civil hasta la emisión de la Cédula chilena (RUT).',
      explicacaoCliente:
        'Guía paso a paso de cómo avanza tu trámite en el portal oficial de SERMIG: desde los certificados en Brasil hasta obtener tu Cédula de Identidad (RUT) en Chile.',
      artigosEstruturados: [
        {
          numero: 'Fase 01',
          titulo: 'Emisión y Apostilla de La Haya (Brasil)',
          resumo:
            'Emitir primero certificados sin vencimiento corto y dejar los antecedentes penales de la Policía Federal para el final (máximo 60 días), con Apostilla de La Haya.',
        },
        {
          numero: 'Fase 02',
          titulo: 'Postulación Digital en SERMIG',
          resumo:
            'Envío de archivos PDF/JPG legibles en Trámites Digitales respetando la regla del Art. 69 (solicitud desde el exterior para primeras residencias sin excepción legal).',
        },
        {
          numero: 'Fase 03',
          titulo: 'Seguimiento y Subsanación (Art. 31 — 5 días hábiles)',
          resumo:
            'Monitorear notificaciones electrónicas de SERMIG y responder eventuales subsanaciones en el plazo legal de 5 días hábiles (Art. 31 Ley Nº 19.880).',
        },
        {
          numero: 'Fase 04',
          titulo: 'Pago de Tasas (Art. 40) y Estampado Electrónico',
          resumo:
            'Tras la aprobación, pagar derechos migratorios en el portal (menores de 18 años exentos según Art. 40) y descargar el Estampado Electrónico en PDF.',
        },
        {
          numero: 'Fase 05',
          titulo: 'Ingreso a Chile (90d), PDI y Cédula/RUT (30 días — Art. 43)',
          resumo:
            'Ingresar por paso habilitado dentro del plazo del Estampado (90 días corridos para solicitudes desde el exterior) y pedir la Cédula/RUT en Registro Civil dentro de los 30 días posteriores.',
        },
      ],
    },
  },
  leg_circular_subcategorias_sermig: {
    en: {
      titulo: 'SERMIG Guidelines – Extensions, Subcategory Changes & Permanent Residency',
      orgaoEmissor: 'National Migration Service (SERMIG)',
      artigos: 'Legal 90-to-10-day filing window before Temporary Residency expires and continuity requirements',
      resumo:
        'Operational consolidation of SERMIG and Decree 296/2022 criteria covering Temporary Residency extensions, in-country subcategory changes, and transitioning to Permanent Residency.',
      explicacaoCliente:
        'Explains the exact filing window (90 to 10 days before expiration) to renew your residency or apply for Permanent Residency without falling out of status.',
      artigosEstruturados: [
        {
          numero: 'Legal Window',
          titulo: '90 to 10 days before expiration',
          resumo:
            'Extension or Permanent Residency applications must be filed from inside Chile between 90 and 10 calendar days before the current temporary residency expires.',
        },
        {
          numero: 'Subcategory Change',
          titulo: 'Updating current status basis',
          resumo:
            'Temporary residents switching their basis (e.g., student to work or family) file a subcategory change directly through the SERMIG portal.',
        },
        {
          numero: 'Permanent Residency',
          titulo: 'Residency term, PDI Travel Certificate, and financial support',
          resumo:
            'Requires completing the minimum residency period (24 months for Mercosur or 12 months in qualifying family cases), a PDI Travel Certificate, and proof of lawful livelihood.',
        },
      ],
    },
    es: {
      titulo: 'Orientaciones SERMIG – Prórroga, Cambio de Subcategoría y Residencia Definitiva',
      orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG)',
      artigos: 'Ventana legal de 90 a 10 días antes del vencimiento de la Residencia Temporal y continuidad',
      resumo:
        'Consolidación operativa de criterios de SERMIG y Decreto 296/2022 sobre prórroga de residencia temporal, cambio de subcategoría dentro de Chile y paso a Residencia Definitiva.',
      explicacaoCliente:
        'Explica los plazos exactos (90 a 10 días antes del vencimiento) para renovar tu residencia o solicitar la Residencia Definitiva sin perder regularidad en Chile.',
      artigosEstruturados: [
        {
          numero: 'Ventana Legal',
          titulo: '90 a 10 días antes del vencimiento',
          resumo:
            'Las solicitudes de Prórroga o Residencia Definitiva deben presentarse dentro de Chile entre 90 y 10 días corridos antes de que expire la residencia vigente.',
        },
        {
          numero: 'Cambio de Subcategoría',
          titulo: 'Modificación de vínculo vigente',
          resumo:
            'Quienes cambian su fundamento (ej.: estudiante a trabajo o vínculo familiar) tramitan el cambio de subcategoría directamente en el portal SERMIG.',
        },
        {
          numero: 'Residencia Definitiva',
          titulo: 'Tiempo de residencia, Certificado de Viajes (PDI) y sustento económico',
          resumo:
            'Exige cumplir el tiempo mínimo aplicable (24 meses en Mercosur o 12 meses en hipótesis familiares), Certificado de Viajes PDI y acreditación de medios lícitos.',
        },
      ],
    },
  },
};

const SOURCE_TYPE_MAP: Record<LegalSourceType, { en: string; es: string }> = {
  Lei: { en: 'Law', es: 'Ley' },
  Decreto: { en: 'Decree', es: 'Decreto' },
  Circular: { en: 'Circular', es: 'Circular' },
  'Resolução': { en: 'Resolution', es: 'Resolución' },
  'Acordo Internacional': { en: 'International Treaty', es: 'Acuerdo Internacional' },
  'Portal Oficial': { en: 'Official Portal', es: 'Portal Oficial' },
  'Jurisprudência': { en: 'Case Law', es: 'Jurisprudencia' },
};

const STATUS_MAP: Record<string, { en: string; es: string }> = {
  Vigente: { en: 'In force', es: 'Vigente' },
  'A verificar': { en: 'To verify', es: 'Por verificar' },
  Alterada: { en: 'Amended', es: 'Modificada' },
  Revogada: { en: 'Repealed', es: 'Derogada' },
};

const FILE_BADGE_MAP: Record<string, { en: string; es: string }> = {
  'PDF Normativo': { en: 'Regulatory PDF', es: 'PDF Normativo' },
  'Texto / Artigos': { en: 'Text / Articles', es: 'Texto / Artículos' },
  'Portal Web Oficial': { en: 'Official Web Portal', es: 'Portal Web Oficial' },
  Circular: { en: 'Circular', es: 'Circular' },
  'Resolução': { en: 'Resolution', es: 'Resolución' },
};

export function localizeLegalSourceType(tipo: LegalSourceType, locale: SiteLocale): string {
  if (locale === 'pt-BR') return tipo;
  const hit = SOURCE_TYPE_MAP[tipo];
  if (!hit) return tipo;
  return locale === 'en-US' ? hit.en : hit.es;
}

export function localizeLegalSourceStatus(status: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return status;
  const hit = STATUS_MAP[status.trim()];
  if (!hit) return status;
  return locale === 'en-US' ? hit.en : hit.es;
}

export function localizeFileBadgeLabel(badgeLabel: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return badgeLabel;
  const hit = FILE_BADGE_MAP[badgeLabel.trim()];
  if (!hit) return badgeLabel;
  return locale === 'en-US' ? hit.en : hit.es;
}

export function localizeLegalSource(source: LegalSource, locale: SiteLocale): LegalSource {
  if (locale === 'pt-BR') return source;
  const entry = LEGAL_SOURCE_MAP[source.id];
  if (!entry) return source;
  const t = locale === 'en-US' ? entry.en : entry.es;
  return {
    ...source,
    titulo: t.titulo,
    orgaoEmissor: t.orgaoEmissor,
    artigos: t.artigos,
    resumoPortugues: t.resumo,
    explicacaoCliente: t.explicacaoCliente,
    artigosEstruturados: t.artigosEstruturados ?? source.artigosEstruturados,
  };
}

const VISA_DESCRIPTION_MAP: Record<string, { en: string; es: string }> = {
  '15': {
    en: 'Subcategory for Brazilian citizens and Mercosur Member/Associated States (Art. 70(13) Law 21,325, D.S. 177/2022, and Decree 5,852/2006). Allows lawful work with no minimum income or prior job offer required.',
    es: 'Subcategoría para ciudadanos brasileños y de Estados Partes/Asociados del Mercosur (Art. 70 nº 13 Ley 21.325, D.S. 177/2022 y Decreto 5.852/2006). Permite trabajar lícitamente sin exigir renta mínima ni contrato previo.',
  },
  '01': {
    en: 'For spouses, registered civil partners, children (under 18, with disabilities, or unmarried students up to 24), or parents with a direct family tie to a Chilean citizen or permanent resident (Art. 69 Law No. 21,325).',
    es: 'Para cónyuge, conviviente civil formalizado, hijos (menores de 18, con discapacidad o estudiantes solteros hasta 24 años) o padres con vínculo directo con chileno o residente definitivo (Art. 69 Ley Nº 21.325).',
  },
  '02': {
    en: 'For foreigners holding a formal Chilean employment contract or providing lawful remunerated services exceeding 90 days.',
    es: 'Destinada a extranjeros con contrato de trabajo formal chileno o prestación de servicios lícitos remunerados superiores a 90 días.',
  },
  '03': {
    en: 'For students enrolled in educational institutions officially recognized by the Chilean State.',
    es: 'Para estudiantes matriculados en instituciones educativas reconocidas por el Estado chileno.',
  },
  '04': {
    en: 'For specific seasonal work during limited periods (up to 6 months per year) with a formal offer from a Chilean employer.',
    es: 'Para trabajos de temporada específicos por períodos limitados (hasta 6 meses al año) con oferta formal de empleador en Chile.',
  },
  '05': {
    en: 'Specific subcategory for individuals in custody or serving a judicial measure in Chilean territory.',
    es: 'Subcategoría específica para personas bajo custodia o cumplimiento de medida judicial en territorio chileno.',
  },
  '06': {
    en: 'Residency granted in compliance with an express ruling from Chilean courts.',
    es: 'Residencia concedida en cumplimiento de resolución expresa de tribunales chilenos.',
  },
  '07': {
    en: 'For exceptional humanitarian protection cases, unaccompanied minors, and victims of trafficking or domestic violence as provided by law (Laws 21,325 and 21,655).',
    es: 'Para casos excepcionales de protección humanitaria, menores no acompañados y víctimas de trata o violencia intrafamiliar (Leyes 21.325 y 21.655).',
  },
  '08': {
    en: 'Subcategory covering active bilateral or multilateral treaties (distinct from the Art. 70(13) Mercosur mechanism).',
    es: 'Subcategoría aplicada a tratados bilaterales o multilaterales vigentes (distintos del mecanismo específico del Art. 70 nº 13 Mercosur).',
  },
  '09': {
    en: 'For ministers and members of religious organizations officially recognized in Chile.',
    es: 'Para ministros y miembros de entidades religiosas reconocidas oficialmente en Chile.',
  },
  '10': {
    en: 'For foreigners who need to stay in Chile for specialized medical treatment at an accredited institution.',
    es: 'Para extranjeros que requieren permanecer en Chile para tratamiento médico especializado en una institución acreditada.',
  },
  '11': {
    en: 'For retirees, pensioners, or holders of verifiable recurring passive income (rentals, dividends, pensions).',
    es: 'Para jubilados, pensionados o titulares de renta pasiva regular y acreditable (arriendos, dividendos, pensiones).',
  },
  '12': {
    en: 'For former Permanent Residents who lost status due to prolonged absence (tacit revocation over 2 years) or another statutory ground.',
    es: 'Para ex titulares de Residencia Definitiva que la perdieron por ausencia prolongada (revocación tácita superior a 2 años) u otra causal legal.',
  },
  '13': {
    en: 'For investors contributing lawful capital in Chile (InvestChile reference USD 500,000 or approved business project) and key related personnel.',
    es: 'Para inversionistas que aportan capital lícito en Chile (referencia InvestChile USD 500.000 o proyecto aprobado) y personal gerencial relacionado.',
  },
  '14': {
    en: 'For executives and directors traveling frequently to Chile for business management (up to 6 months per calendar year).',
    es: 'Para ejecutivos y directores que viajan frecuentemente a Chile por gestión de negocios (hasta 6 meses por año calendario).',
  },
  DEP: {
    en: 'Linked to a primary Temporary Residency holder/applicant (spouse, civil partner, children under 18, unmarried students up to 24, or persons with disabilities — Art. 74 Law 21,325). Allows adult dependents to work; minors under 18 are fee-exempt (Art. 40).',
    es: 'Vinculada al titular de Residencia Temporal (cónyuge, conviviente civil, hijos < 18, estudiantes solteros hasta 24 años o personas con discapacidad — Art. 74 Ley 21.325). Permite trabajar a dependientes adultos; menores de 18 exentos de tasa (Art. 40).',
  },
  PRORR: {
    en: 'Filed from inside Chile during the legal window of 90 to 10 calendar days before the current residency expires (Art. 72 Law 21,325 and D.S. 296/2022).',
    es: 'Solicitada dentro de Chile en la ventana legal de 90 a 10 días corridos antes del vencimiento de la residencia actual (Art. 72 Ley 21.325 y D.S. 296/2022).',
  },
  MUD: {
    en: 'In-country subcategory change for active temporary residents switching their qualifying tie (e.g., student to work or family).',
    es: 'Cambio de subcategoría migratoria dentro de Chile para residentes temporales vigentes que modifican su vínculo (ej.: estudiante a trabajo o familiar).',
  },
  RAT: {
    en: 'Update or rectification of pending or active residency conditions with SERMIG (e.g., employer change or passport update).',
    es: 'Actualización o rectificación de condiciones de residencia en trámite o vigente ante SERMIG (ej.: cambio de empleador o pasaporte).',
  },
  DEF: {
    en: 'Application for permanent stay in Chile for eligible Temporary Residency holders within the 90-to-10-day window before expiration (Art. 79 Law 21,325), proving continuous stay and lawful livelihood.',
    es: 'Solicitud de permanencia definitiva en Chile para titulares de Residencia Temporal vigente dentro de la ventana legal de 90 a 10 días antes del vencimiento (Art. 79 Ley 21.325).',
  },
  TUR: {
    en: 'Short-term stay without work authorization (up to 90 days, extendable once for up to 90 calendar days via SERMIG with a USD 100 reference fee — exempt for minors under 18).',
    es: 'Estadía temporal sin permiso laboral (hasta 90 días, prorrogable una única vez hasta 90 días corridos en SERMIG mediante tasa referencial de USD 100 — exenta para menores de 18 años).',
  },
};

export function localizeVisaCategoryDescription(visa: VisaCategory, locale: SiteLocale): string {
  if (locale === 'pt-BR') return visa.descricao;
  const hit = VISA_DESCRIPTION_MAP[visa.codigo.trim().toUpperCase()];
  if (!hit) return visa.descricao;
  return locale === 'en-US' ? hit.en : hit.es;
}

const DOC_CATEGORY_MAP: Record<string, { en: string; es: string }> = {
  Identidade: { en: 'Identity', es: 'Identidad' },
  Fotos: { en: 'Photos', es: 'Fotos' },
  Antecedentes: { en: 'Background Check', es: 'Antecedentes' },
  Taxas: { en: 'Fees', es: 'Tasas' },
  Familiares: { en: 'Family', es: 'Familiares' },
  'Profissional/Financeiro': { en: 'Professional / Financial', es: 'Profesional / Financiero' },
  'Imigração Chile': { en: 'Chile Immigration', es: 'Inmigración Chile' },
};

const ISSUER_MAP: Record<string, { en: string; es: string }> = {
  'Polícia Federal (Brasil)': { en: 'Federal Police (Brazil)', es: 'Policía Federal (Brasil)' },
  'Polícia Federal': { en: 'Federal Police', es: 'Policía Federal' },
  'Polícia Federal + Cartório CNJ': { en: 'Federal Police + CNJ Notary', es: 'Policía Federal + Notaría CNJ' },
  'Polícia Federal + Cartório': { en: 'Federal Police + Notary', es: 'Policía Federal + Notaría' },
  'Estúdio fotográfico': { en: 'Photo studio', es: 'Estudio fotográfico' },
  'Cartório Civil / Registro Civil Chile': { en: 'Civil Notary / Registro Civil Chile', es: 'Notaría Civil / Registro Civil Chile' },
  'Cartório Civil + CNJ': { en: 'Civil Notary + CNJ', es: 'Notaría Civil + CNJ' },
  'Cartório Civil': { en: 'Civil Notary', es: 'Notaría Civil' },
  'Cartório de Notas / Poder Judiciário': { en: 'Notary Public / Judiciary', es: 'Notaría / Poder Judicial' },
  'Empregador + Notaría Chile': { en: 'Employer + Chilean Notary', es: 'Empleador + Notaría Chile' },
  'Instituição de Ensino Chile': { en: 'Chilean Educational Institution', es: 'Institución Educativa Chile' },
  'Instituição de Ensino / Cartório': { en: 'Educational Institution / Notary', es: 'Institución Educativa / Notaría' },
  'Banco / Cartório': { en: 'Bank / Notary', es: 'Banco / Notaría' },
  'INSS / Cartório / Tradutor': { en: 'INSS / Notary / Translator', es: 'INSS / Notaría / Traductor' },
  'Contador / InvestChile': { en: 'Accountant / InvestChile', es: 'Contador / InvestChile' },
  'Polícia Federal / Registro Civil Chile': { en: 'Federal Police / Registro Civil Chile', es: 'Policía Federal / Registro Civil Chile' },
  'Empregador / SII / SERMIG': { en: 'Employer / SII / SERMIG', es: 'Empleador / SII / SERMIG' },
  'AFP / SII / Empregador Chile': { en: 'AFP / SII / Chilean Employer', es: 'AFP / SII / Empleador Chile' },
  'Empregador / Cartório / Registro Civil': { en: 'Employer / Notary / Registro Civil', es: 'Empleador / Notaría / Registro Civil' },
  'SERMIG / Empregador Chile': { en: 'SERMIG / Chilean Employer', es: 'SERMIG / Empleador Chile' },
  'Empregador Chile / Polícia Federal': { en: 'Chilean Employer / Federal Police', es: 'Empleador Chile / Policía Federal' },
  'Autoridade Competente / SERMIG': { en: 'Competent Authority / SERMIG', es: 'Autoridad Competente / SERMIG' },
  'Órgão Signatário / Polícia Federal': { en: 'Signatory Agency / Federal Police', es: 'Organismo Signatario / Policía Federal' },
  'Entidade Religiosa / Polícia Federal': { en: 'Religious Entity / Federal Police', es: 'Entidad Religiosa / Policía Federal' },
  'Instituição Médica Chile / Seguradora': { en: 'Chilean Medical Facility / Insurer', es: 'Institución Médica Chile / Aseguradora' },
  'SERMIG / Polícia Federal': { en: 'SERMIG / Federal Police', es: 'SERMIG / Policía Federal' },
  'Empresa / Polícia Federal': { en: 'Company / Federal Police', es: 'Empresa / Policía Federal' },
};

const REQ_INSTRUCTIONS_MAP: Record<string, { en: string; es: string }> = {
  'Verificar validade atual; se menor que 12 meses, agendar renovação na Polícia Federal antes do protocolo.': {
    en: 'Check current validity; if under 12 months, schedule renewal with the Federal Police before filing.',
    es: 'Verificar vigencia actual; si es menor a 12 meses, agendar renovación en la Policía Federal antes de postular.',
  },
  'Tirar foto em estúdio ou parede branca bem iluminada em formato JPG.': {
    en: 'Take a photo at a studio or against a well-lit white wall in JPG format.',
    es: 'Tomar fotografía en estudio o pared blanca bien iluminada en formato JPG.',
  },
  'Emitir somente na reta final da coleta documental, após conferir todos os demais documentos sem prazo curto.': {
    en: 'Issue only at the very end of document gathering, after completing all non-expiring records.',
    es: 'Emitir solo en la etapa final de recolección, tras reunir todos los documentos sin vencimiento corto.',
  },
  'Pago no portal oficial do SERMIG no momento da finalização do protocolo.': {
    en: 'Paid on the official SERMIG portal when finalizing your application.',
    es: 'Se paga en el portal oficial de SERMIG al finalizar la postulación.',
  },
  'Digitalizar página de rosto do passaporte em alta resolução.': {
    en: 'Scan the passport biographical page in high resolution.',
    es: 'Escanear la página principal del pasaporte en alta resolución.',
  },
  'Solicitar 2ª via atualizada em cartório brasileiro e apostilar pela Convenção da Haia (CNJ).': {
    en: 'Request an updated copy from a Brazilian notary and apostille under the Hague Convention (CNJ).',
    es: 'Solicitar copia actualizada en notaría brasileña y apostillar según la Convención de La Haya (CNJ).',
  },
  'Emitir próximo ao protocolo e apostilar no cartório.': {
    en: 'Issue close to filing and apostille at an authorized notary.',
    es: 'Emitir cerca de la postulación y apostillar en notaría.',
  },
  'Conferir validade mínima de 12 meses.': {
    en: 'Confirm at least 12 months of remaining validity.',
    es: 'Confirmar vigencia mínima de 12 meses.',
  },
  'Empresa empregadora emite e firma em Notaría no Chile.': {
    en: 'Issued by the hiring employer and signed before a Chilean notary (Notaría).',
    es: 'La empresa empleadora emite y firma ante Notaría en Chile.',
  },
  'Emitir ao final da preparação.': {
    en: 'Issue at the end of preparation.',
    es: 'Emitir al final de la preparación.',
  },
  'Verificar validade.': {
    en: 'Check validity.',
    es: 'Verificar vigencia.',
  },
  'Solicitar à secretaria acadêmica da universidade/instituição no Chile.': {
    en: 'Request from the university or institution academic office in Chile.',
    es: 'Solicitar en la secretaría académica de la institución en Chile.',
  },
  'Organizar comprovantes financeiros dos últimos 3 meses.': {
    en: 'Gather financial statements from the past 3 months.',
    es: 'Reunir comprobantes financieros de los últimos 3 meses.',
  },
  'Emitir por último.': {
    en: 'Issue last.',
    es: 'Emitir al final.',
  },
  'Conferir validade.': {
    en: 'Check validity.',
    es: 'Verificar vigencia.',
  },
  'Reunir últimos 6 meses de comprovantes e traduzir ao espanhol.': {
    en: 'Gather the last 6 months of statements and translate into Spanish.',
    es: 'Reunir los últimos 6 meses de comprobantes y traducir al español.',
  },
  'Preparar dossiê financeiro e carta de respaldo InvestChile (quando aplicável).': {
    en: 'Prepare financial dossier and InvestChile endorsement letter (when applicable).',
    es: 'Preparar dossier financiero y carta de respaldo InvestChile (cuando corresponda).',
  },
  'Emitir 2ª via recente em cartório e apostilar no CNJ.': {
    en: 'Request a recent certified copy from a notary and apostille under CNJ.',
    es: 'Emitir copia reciente en notaría y apostillar ante el CNJ.',
  },
  'Verificar validade antes do protocolo.': {
    en: 'Check validity before filing.',
    es: 'Verificar vigencia antes de postular.',
  },
  'Emitir online na Polícia Federal na reta final e apostilar em cartório credenciado CNJ.': {
    en: 'Issue online via Federal Police near filing and apostille at a CNJ-authorized notary.',
    es: 'Emitir en línea en la Policía Federal al final y apostillar en notaría acreditada CNJ.',
  },
  'Lavrar escritura pública de autorização em cartório brasileiro e apostilar pela Convenção da Haia (CNJ).': {
    en: 'Execute a notarized authorization deed in Brazil and apostille under the Hague Convention (CNJ).',
    es: 'Otorgar escritura pública de autorización en notaría brasileña y apostillar bajo La Haya (CNJ).',
  },
  'Obter declaração de matrícula atualizada da instituição de ensino e apostilar se emitida no exterior.': {
    en: 'Obtain an updated enrollment letter from the school and apostille if issued abroad.',
    es: 'Obtener certificado de matrícula actualizado y apostillar si se emite en el exterior.',
  },
  'Solicitar 2ª via recente em cartório civil brasileiro e apostilar no CNJ.': {
    en: 'Request a recent copy from a Brazilian civil registry and apostille under CNJ.',
    es: 'Solicitar copia reciente en registro civil brasileño y apostillar ante el CNJ.',
  },
  'Conferir validade antes de abrir a janela de 90 a 10 dias anteriores ao vencimento.': {
    en: 'Check validity before the 90-to-10-day filing window opens.',
    es: 'Verificar vigencia antes de la ventana de 90 a 10 días previos al vencimiento.',
  },
  'Reunir comprovantes emitidos no Chile nos últimos 30 dias antes do protocolo.': {
    en: 'Gather Chilean supporting documents issued within 30 days prior to filing.',
    es: 'Reunir comprobantes emitidos en Chile en los últimos 30 días previos a postular.',
  },
  'Quitar no portal SERMIG ao concluir o protocolo dentro da janela de 90 a 10 dias.': {
    en: 'Pay on the SERMIG portal upon completing filing within the 90-to-10-day window.',
    es: 'Pagar en el portal SERMIG al finalizar dentro de la ventana de 90 a 10 días.',
  },
  'Digitalizar passaporte (página de dados) e frente/verso da Cédula chilena.': {
    en: 'Scan passport bio page plus front and back of your Chilean ID.',
    es: 'Escanear página de datos del pasaporte y anverso/reverso de la Cédula chilena.',
  },
  'Solicitar online com ClaveÚnica no portal da Policía de Investigaciones (PDI) ou presencialmente.': {
    en: 'Request online with ClaveÚnica on the PDI portal or in person.',
    es: 'Solicitar en línea con ClaveÚnica en el portal PDI o presencialmente.',
  },
  'Emitir certificados atualizados nos últimos 12 meses junto à AFP e SII.': {
    en: 'Download updated 12-month statements from AFP and SII.',
    es: 'Emitir certificados actualizados de los últimos 12 meses en AFP y SII.',
  },
  'Efetuar pagamento no portal Trámites Digitales após notificação de aprovação.': {
    en: 'Pay via Trámites Digitales after receiving approval notice.',
    es: 'Pagar en Trámites Digitales tras recibir la notificación de aprobación.',
  },
  'Digitalizar passaporte e Cédula/Estampado atual.': {
    en: 'Scan passport and current ID/Estampado.',
    es: 'Escanear pasaporte y Cédula/Estampado vigente.',
  },
  'Reunir os documentos específicos da subcategoria de destino antes de protocolar no portal SERMIG.': {
    en: 'Gather all documents for the target subcategory before filing on SERMIG.',
    es: 'Reunir la documentación específica de la subcategoría de destino antes de postular.',
  },
  'Anexar via Trámites Digitales vinculando o número do protocolo em trâmite.': {
    en: 'Upload via Trámites Digitales linked to your pending filing number.',
    es: 'Adjuntar en Trámites Digitales vinculando el número de trámite en curso.',
  },
  'Guardar a Tarjeta Única Migratoria entregue pela PDI na entrada do país.': {
    en: 'Keep the PDI Tourist Entry Card issued upon arrival in Chile.',
    es: 'Conservar la Tarjeta Única Migratoria entregada por PDI al ingresar.',
  },
  'Solicitar antes do vencimento dos 90 dias iniciais no portal do SERMIG.': {
    en: 'Request on the SERMIG portal before the initial 90-day period expires.',
    es: 'Solicitar en el portal SERMIG antes del vencimiento de los 90 días iniciales.',
  },
  'Confirmar oferta assinada antes de emitir os antecedentes criminais na Polícia Federal.': {
    en: 'Confirm the signed offer before requesting your Federal Police background check.',
    es: 'Confirmar la oferta firmada antes de emitir los antecedentes en la Policía Federal.',
  },
  'Protocolar via SERMIG anexando a resolução oficial emitida pela Gendarmería de Chile.': {
    en: 'File on SERMIG attaching the official resolution issued by Gendarmería de Chile.',
    es: 'Postular en SERMIG adjuntando la resolución oficial de Gendarmería de Chile.',
  },
  'Anexar cópia certificada da resolução judicial no portal SERMIG.': {
    en: 'Attach a certified copy of the court ruling on the SERMIG portal.',
    es: 'Adjuntar copia certificada de la resolución judicial en el portal SERMIG.',
  },
  'Protocolar via SERMIG conforme orientação jurídica individualizada.': {
    en: 'File on SERMIG following individualized legal guidance.',
    es: 'Postular en SERMIG según orientación jurídica individualizada.',
  },
  'Validar texto do tratado específico e prazo de 60 dias dos antecedentes.': {
    en: 'Verify the exact treaty text and the 60-day criminal record validity window.',
    es: 'Validar el texto del tratado específico y los 60 días de vigencia de antecedentes.',
  },
  'Solicitar carta institucional formalizada em Notaría chilena.': {
    en: 'Request an institutional letter notarized in Chile.',
    es: 'Solicitar carta institucional firmada ante Notaría chilena.',
  },
  'Obter laudo formal da clínica/hospital chileno antes do protocolo.': {
    en: 'Obtain a formal medical report from the Chilean clinic/hospital before filing.',
    es: 'Obtener informe formal de la clínica/hospital chileno antes de postular.',
  },
  'Reunir registro da antiga definitiva (PDI/SERMIG) e apostilar novos antecedentes da PF.': {
    en: 'Gather proof of prior permanent residency (PDI/SERMIG) and apostille a fresh police check.',
    es: 'Reunir respaldo de la antigua definitiva (PDI/SERMIG) y apostillar nuevos antecedentes.',
  },
  'Reunir documentação societária e carta corporativa antes dos antecedentes de 60 dias.': {
    en: 'Gather corporate records and invitation letter before pulling the 60-day police check.',
    es: 'Reunir documentación societaria y carta corporativa antes de los antecedentes de 60 días.',
  },
};

export function localizeVisaRequirementMeta(
  req: VisaRequirement,
  locale: SiteLocale,
): { categoriaDoc: string; orgaoEmissor: string; comoObterInstrucoes: string } {
  if (locale === 'pt-BR') {
    return {
      categoriaDoc: req.categoriaDoc,
      orgaoEmissor: req.orgaoEmissor,
      comoObterInstrucoes: req.comoObterInstrucoes,
    };
  }
  const isEn = locale === 'en-US';
  const cat = DOC_CATEGORY_MAP[req.categoriaDoc.trim()];
  const issuer = ISSUER_MAP[req.orgaoEmissor.trim()];
  const instr = REQ_INSTRUCTIONS_MAP[req.comoObterInstrucoes.trim()];
  return {
    categoriaDoc: cat ? (isEn ? cat.en : cat.es) : req.categoriaDoc,
    orgaoEmissor: issuer ? (isEn ? issuer.en : issuer.es) : req.orgaoEmissor,
    comoObterInstrucoes: instr ? (isEn ? instr.en : instr.es) : req.comoObterInstrucoes,
  };
}

export function buildLocalizedProceduralGuideSteps(
  selectedVisa: VisaCategory | null | undefined,
  locale: SiteLocale,
  ptFallbackSteps: ProceduralGuideStep[],
): ProceduralGuideStep[] {
  if (locale === 'pt-BR') return ptFallbackSteps;
  const isEn = locale === 'en-US';
  const visaName = selectedVisa
    ? localizeSermigRouteName(selectedVisa.codigo, selectedVisa.nomePortugues, locale)
    : null;

  const insideRule = selectedVisa
    ? selectedVisa.permiteDentroChile === 'Sim'
      ? isEn
        ? `The "${visaName}" subcategory allows filing from inside Chile subject to legal requirements.`
        : `La subcategoría "${visaName}" permite solicitar dentro de Chile según enmarque legal.`
      : selectedVisa.permiteDentroChile === 'Condicional'
        ? isEn
          ? `The "${visaName}" subcategory has conditional rules for in-country filing — confirm with your advisor before traveling.`
          : `La subcategoría "${visaName}" tiene regla condicional para postular dentro de Chile — validar antes de viajar.`
        : isEn
          ? `The "${visaName}" subcategory requires initial filing from abroad (outside Chile).`
          : `La subcategoría "${visaName}" exige solicitud inicial desde el exterior (fuera de Chile).`
    : isEn
      ? 'First-time temporary residencies (e.g., Mercosur, Work, Students) are filed from abroad, except for legal exceptions such as Family Reunification.'
      : 'Las primeras residencias temporales (ej.: Mercosur, Trabajo, Estudiantes) se postulan desde el exterior, salvo excepciones como Reunificación Familiar.';

  const requiresAbroad = selectedVisa
    ? selectedVisa.permiteDentroChile === 'Não'
    : true;

  const postApprovalRule = selectedVisa
    ? selectedVisa.levaDefinitiva
      ? isEn
        ? `After ${selectedVisa.mesesDefinitiva || 24} months of regular residency, you become eligible for Permanent Residency (filing window: 90 to 10 days before expiration).`
        : `Tras ${selectedVisa.mesesDefinitiva || 24} meses de residencia regular, calificas para Residencia Definitiva (ventana de 90 a 10 días antes del vencimiento).`
      : isEn
        ? 'Track expiration dates for any renewal or subcategory change within the 90-to-10-day window before expiration.'
        : 'Controla los plazos para prórroga o cambio de subcategoría dentro de la ventana de 90 a 10 días antes del vencimiento.'
    : isEn
      ? 'Watch the legal window of 90 to 10 days before expiration to renew or apply for Permanent Residency.'
      : 'Atiende la ventana legal de 90 a 10 días antes del vencimiento para prórroga o Residencia Definitiva.';

  if (isEn) {
    return [
      {
        numero: '01',
        titulo: 'Document Prep & Hague Apostille (Brazil)',
        prazoReferencia: 'Police clearance: max. 60-day validity',
        resumo:
          'Gather your valid passport and civil certificates before pulling your Federal Police criminal clearance. A CNJ apostille validates records in Chile without consular legalization (CPC Arts. 345 & 345 bis).',
        checklistDica:
          'For Mercosur/Brazil records in Portuguese, observe Decree 5,852/2006 and your portal checklist notes.',
        linkOficial: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
        linkLabel: 'CNJ Apostille Notaries',
      },
      {
        numero: '02',
        titulo: 'Online Filing on the SERMIG Portal',
        prazoReferencia: requiresAbroad ? 'Filing from abroad' : 'Digital SERMIG filing',
        resumo: insideRule,
        checklistDica:
          'Upload sharp, color, uncropped PDFs and save the official confirmation receipt after submitting.',
        linkOficial: selectedVisa?.fonteUrl || 'https://serviciomigraciones.cl/residencia-temporal/',
        linkLabel: 'SERMIG Subcategories',
      },
      {
        numero: '03',
        titulo: 'Administrative Review & Cure Notices (Subsanación)',
        prazoReferencia: 'Law 19,880: 6 months · Subsanación: 5 business days (Art. 31)',
        resumo:
          'During SERMIG review, all notices and deficiency requests (subsanación) arrive electronically. Under Art. 31 of Law No. 19,880, you have 5 business days to respond or risk tacit withdrawal.',
        checklistDica:
          'Check your registered email and portal weekly so any request is answered within 5 business days.',
        linkOficial: 'https://tramites.extranjeria.gob.cl',
        linkLabel: 'SERMIG Trámites Digitales',
      },
      {
        numero: '04',
        titulo: 'Approval, Fees & Estampado Electrónico',
        prazoReferencia: 'Fees USD 90/100 · Under 18 exempt (Art. 40)',
        resumo:
          'Once approved, pay immigration fees on the official portal (minors under 18 are exempt under Art. 40 of Law No. 21,325) to download the Estampado Electrónico PDF.',
        checklistDica:
          'Verify your name, passport number, and expiration date immediately after downloading the Estampado.',
        linkOficial: 'https://serviciomigraciones.cl/estampado-electronico/',
        linkLabel: 'SERMIG Estampado Electrónico',
      },
      {
        numero: '05',
        titulo: 'Entry to Chile, PDI Registration & ID/RUT (30 days)',
        prazoReferencia: 'Entry: up to 90d · ID/RUT: 30 days after entry (Art. 43)',
        resumo: `Enter lawfully through an authorized border checkpoint (PDI) within the Estampado deadline and request your Foreigner ID (RUT) at Registro Civil within 30 calendar days of entry or grant (Art. 43 Law No. 21,325). ${postApprovalRule}`,
        checklistDica:
          'Keep your PDI Tourist Entry Card, Estampado Electrónico, and Registro Civil appointment receipt.',
        linkOficial: 'https://www.registrocivil.cl',
        linkLabel: 'Registro Civil Chile',
      },
    ];
  }

  return [
    {
      numero: '01',
      titulo: 'Preparación Documental y Apostilla de La Haya (Brasil)',
      prazoReferencia: 'Antecedentes: vigencia máx. 60 días',
      resumo:
        'Reúne pasaporte vigente y certificados civiles antes de emitir los antecedentes de la Policía Federal. El apostillado CNJ garantiza validez en Chile sin legalización consular (CPC Arts. 345 y 345 bis).',
      checklistDica:
        'Para documentos Mercosur/Brasil en portugués, observa el Decreto 5.852/2006 y las indicaciones de tu checklist.',
      linkOficial: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
      linkLabel: 'Notarías Apostilla CNJ',
    },
    {
      numero: '02',
      titulo: 'Postulación Electrónica en el Portal SERMIG',
      prazoReferencia: requiresAbroad ? 'Postulación desde el exterior' : 'Postulación digital SERMIG',
      resumo: insideRule,
      checklistDica:
        'Adjunta archivos PDF nítidos, a color y sin recortes; guarda el comprobante oficial de envío.',
      linkOficial: selectedVisa?.fonteUrl || 'https://serviciomigraciones.cl/residencia-temporal/',
      linkLabel: 'Portal SERMIG Subcategorías',
    },
    {
      numero: '03',
      titulo: 'Revisión Administrativa y Subsanación',
      prazoReferencia: 'Ley 19.880: 6 meses · Subsanación: 5 días hábiles (Art. 31)',
      resumo:
        'Durante la tramitación en SERMIG, todas las notificaciones y solicitudes de subsanación llegan por correo electrónico. Según el Art. 31 de la Ley Nº 19.880, tienes 5 días hábiles para responder bajo riesgo de desistimiento tácito.',
      checklistDica:
        'Revisa tu correo y el portal semanalmente para responder cualquier exigencia dentro de los 5 días hábiles.',
      linkOficial: 'https://tramites.extranjeria.gob.cl',
      linkLabel: 'Trámites Digitales SERMIG',
    },
    {
      numero: '04',
      titulo: 'Aprobación, Tasas y Estampado Electrónico',
      prazoReferencia: 'Tasas US$ 90/100 · Menores de 18 exentos (Art. 40)',
      resumo:
        'Con la residencia aprobada, paga los derechos migratorios en el portal oficial (menores de 18 años exentos por Art. 40 Ley Nº 21.325) para descargar el Estampado Electrónico en PDF.',
      checklistDica:
        'Verifica tus datos personales, número de pasaporte y vigencia al descargar el Estampado.',
      linkOficial: 'https://serviciomigraciones.cl/estampado-electronico/',
      linkLabel: 'Estampado Electrónico SERMIG',
    },
    {
      numero: '05',
      titulo: 'Ingreso a Chile, Registro PDI y Cédula/RUT (30 días)',
      prazoReferencia: 'Ingreso: hasta 90d · Cédula/RUT: 30 días tras ingresar (Art. 43)',
      resumo: `Ingresa regularmente por paso habilitado (PDI) dentro del plazo del Estampado y solicita tu Cédula de Identidad para Extranjeros (RUT) en Registro Civil dentro de los 30 días corridos posteriores al ingreso (Art. 43 Ley Nº 21.325). ${postApprovalRule}`,
      checklistDica:
        'Conserva la Tarjeta Única Migratoria (PDI), el Estampado Electrónico y el comprobante de Registro Civil.',
      linkOficial: 'https://www.registrocivil.cl',
      linkLabel: 'Registro Civil Chile',
    },
  ];
}
