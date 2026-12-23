import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Scale, ShieldCheck, Users } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  DOCUMENT_LEGALIZATION_CATALOG,
  EXTRA_DOCUMENT_CATEGORY_LABELS,
  evaluateDocumentLegalizationPlan,
} from '../../utils/documentLegalizationCatalog';
import {
  getLocalizedApostilaLabel,
  getLocalizedCatalogItemCopy,
  getLocalizedLegalizationSummary,
  getLocalizedTraducaoLabel,
} from '../../utils/legalizationGuideI18n';
import type { ExtraDocumentCategory } from '../../types/domain';

interface HomeLegalizationGuideSectionProps {
  sectionPad: string;
  onNavigateAction: (dest: string) => void;
  onOpenLawModal?: () => void;
}

const CATEGORY_TABS: ExtraDocumentCategory[] = [
  'academicos',
  'civis_familiares',
  'saude_transito_residencia',
  'profissionais',
  'financeiros_previdenciarios',
];

type FiveLocaleText = Record<'pt-BR' | 'es-CL' | 'en-US' | 'fr-FR' | 'it-IT', string>;

const CATEGORY_TAB_LABELS: Record<ExtraDocumentCategory, FiveLocaleText> = {
  academicos: {
    'pt-BR': EXTRA_DOCUMENT_CATEGORY_LABELS.academicos,
    'es-CL': 'Diplomas y Académicos',
    'en-US': 'Degrees & Academic',
    'fr-FR': 'Diplômes & Académiques',
    'it-IT': 'Diplomi e Accademici',
  },
  civis_familiares: {
    'pt-BR': EXTRA_DOCUMENT_CATEGORY_LABELS.civis_familiares,
    'es-CL': 'Certificados Civiles y Familia',
    'en-US': 'Civil & Family Records',
    'fr-FR': 'Actes Civils & Famille',
    'it-IT': 'Atti Civili e Famiglia',
  },
  saude_transito_residencia: {
    'pt-BR': EXTRA_DOCUMENT_CATEGORY_LABELS.saude_transito_residencia,
    'es-CL': 'Salud, Licencia y Residencia',
    'en-US': 'Health, Driver’s License & Home',
    'fr-FR': 'Santé, Permis & Résidence',
    'it-IT': 'Salute, Patente e Residenza',
  },
  profissionais: {
    'pt-BR': EXTRA_DOCUMENT_CATEGORY_LABELS.profissionais,
    'es-CL': 'Profesionales y Corporativos',
    'en-US': 'Professional & Corporate',
    'fr-FR': 'Professionnels & Société',
    'it-IT': 'Professionali e Aziendali',
  },
  financeiros_previdenciarios: {
    'pt-BR': EXTRA_DOCUMENT_CATEGORY_LABELS.financeiros_previdenciarios,
    'es-CL': 'Financieros y Previsionales',
    'en-US': 'Financial & Pension',
    'fr-FR': 'Financiers & Retraite',
    'it-IT': 'Finanziari e Previdenziali',
  },
};

const DEPENDENT_AGE_RULES: Array<{
  faixa: FiveLocaleText;
  regra: FiveLocaleText;
  base: string;
}> = [
  {
    faixa: {
      'pt-BR': 'Menores de 18 anos',
      'es-CL': 'Menores de 18 años',
      'en-US': 'Under 18 years old',
      'fr-FR': 'Moins de 18 ans',
      'it-IT': 'Minori di 18 anni',
    },
    regra: {
      'pt-BR': 'Isentos de Antecedentes Criminais da PF (D.S. Nº 177/2022). Exigem Certidão de Nascimento apostilada (60 dias) e, se viajarem com apenas um dos pais, Autorização de Viagem e Residência apostilada ou sentença de guarda unilateral.',
      'es-CL': 'Exentos de Antecedentes Penales (D.S. Nº 177/2022). Exigen Certificado de Nacimiento apostillado (60 días) y, si viajan con un solo progenitor, autorización de viaje y residencia apostillada.',
      'en-US': 'Exempt from criminal background checks (D.S. 177/2022). Require an apostilled birth certificate (60-day window) plus apostilled parental travel/residency authorization when traveling with one parent.',
      'fr-FR': 'Exemptés de casier judiciaire (D.S. 177/2022). Acte de naissance apostillé (60 jours) et autorisation parentale apostillée si l’enfant voyage avec un seul parent.',
      'it-IT': 'Esenti dal casellario penale (D.S. 177/2022). Richiedono certificato di nascita apostillato (60 giorni) e autorizzazione genitoriale apostillata se viaggiano con un solo genitore.',
    },
    base: 'Ley Nº 21.325 Arts. 28 e 74 · ECA Arts. 83–85',
  },
  {
    faixa: {
      'pt-BR': 'Filhos de 18 a 24 anos (Estudantes)',
      'es-CL': 'Hijos de 18 a 24 años (Estudiantes)',
      'en-US': 'Children 18–24 (Students)',
      'fr-FR': 'Enfants de 18 à 24 ans (Étudiants)',
      'it-IT': 'Figli 18–24 anni (Studenti)',
    },
    regra: {
      'pt-BR': 'Elegíveis como dependentes mediante comprovante de matrícula/estudo e dependência econômica (Art. 74 Ley 21.325). Passam a exigir Antecedentes Criminais da PF apostilados (validade 60 dias).',
      'es-CL': 'Elegibles como dependientes acreditando estudios vigentes y dependencia económica (Art. 74 Ley 21.325). Requieren Antecedentes Penales apostillados (vigencia 60 días).',
      'en-US': 'Eligible as dependents with proof of enrollment and financial dependency (Art. 74 Law 21.325). Require apostilled criminal record certificates (60-day validity).',
      'fr-FR': 'Éligibles comme personnes à charge avec justificatif d’études et dépendance financière (Art. 74). Casier judiciaire apostillé requis (validité 60 jours).',
      'it-IT': 'Ammessi come familiari a carico con prova di studio e dipendenza economica (Art. 74). Richiedono casellario penale apostillato (validità 60 giorni).',
    },
    base: 'Ley Nº 21.325 Art. 74 · D.S. Nº 177/2022',
  },
  {
    faixa: {
      'pt-BR': 'Filhos com 25 anos ou mais',
      'es-CL': 'Hijos de 25 años o más',
      'en-US': 'Children 25 years or older',
      'fr-FR': 'Enfants de 25 ans et plus',
      'it-IT': 'Figli di 25 anni o più',
    },
    regra: {
      'pt-BR': 'Não se enquadram como dependentes comuns (salvo incapacidade comprovada). Para brasileiros, a solução mais segura é o protocolo próprio na Subcategoria 15 (Acordo Mercosul).',
      'es-CL': 'No califican como dependientes regulares (salvo discapacidad acreditada). La vía más segura es postular como titular propio en Subcategoría 15 (Acuerdo Mercosur).',
      'en-US': 'Not eligible as standard dependents (except documented disability). For Brazilian citizens, the safest path is an independent Subcategory 15 (Mercosur) filing.',
      'fr-FR': 'Non éligibles comme personnes à charge standard (sauf handicap avéré). La voie la plus sûre reste une demande principale sous l’Accord Mercosur (Code 15).',
      'it-IT': 'Non rientrano come familiari a carico ordinari (salvo disabilità provata). La soluzione più sicura è presentare domanda autonoma nella Sottocategoria 15 (Mercosur).',
    },
    base: 'Ley Nº 21.325 Art. 74 · Acordo Mercosul (Dec. 6.975/2009)',
  },
  {
    faixa: {
      'pt-BR': 'Cônjuge / União Estável Formalizada',
      'es-CL': 'Cónyuge / Unión Civil Formalizada',
      'en-US': 'Spouse / Registered Civil Union',
      'fr-FR': 'Conjoint / Union Civile Enregistrée',
      'it-IT': 'Coniuge / Unione Civile Registrata',
    },
    regra: {
      'pt-BR': 'Exige Certidão de Casamento ou Escritura Pública de União Estável (equivalente ao AUC chileno) atualizada em até 60 dias e apostilada no CNJ, além de Antecedentes da PF (60 dias).',
      'es-CL': 'Exige Certificado de Matrimonio o Escritura de Unión Civil (equivalente al AUC chileno) actualizada en máximo 60 días y apostillada, más Antecedentes Penales (60 días).',
      'en-US': 'Requires a marriage certificate or public civil-union deed (equivalent to Chile’s AUC) issued within 60 days and apostilled, plus apostilled criminal records (60 days).',
      'fr-FR': 'Exige un acte de mariage ou d’union civile authentique (équivalent AUC chilien) émis sous 60 jours et apostillé, plus un casier judiciaire apostillé (60 jours).',
      'it-IT': 'Richiede certificato di matrimonio o atto pubblico di unione civile (equivalente AUC cileno) emesso entro 60 giorni e apostillato, più casellario penale (60 giorni).',
    },
    base: 'Ley Nº 21.325 Art. 74 · Decreto Nº 5.852/2006',
  },
];

export const HomeLegalizationGuideSection: React.FC<HomeLegalizationGuideSectionProps> = ({
  sectionPad,
  onNavigateAction,
  onOpenLawModal,
}) => {
  const { locale, pickLocale } = useLanguage();
  const [isMercosulRoute, setIsMercosulRoute] = useState(true);
  const [activeCategory, setActiveCategory] = useState<ExtraDocumentCategory>('academicos');

  const docsInCategory = useMemo(() => {
    const ids = DOCUMENT_LEGALIZATION_CATALOG.filter((d) => d.categoria === activeCategory).map((d) => d.id);
    return evaluateDocumentLegalizationPlan({
      selectedDocIds: ids,
      isMercosulRoute,
    });
  }, [activeCategory, isMercosulRoute]);

  return (
    <section
      id="sec-guia-legalizacao"
      data-testid="home-legalization-guide"
      className={`${sectionPad} bg-[#F7F8FA] dark:bg-[#070B12] border-t border-[#E5E7EB] dark:border-[#1E293B] text-[#0B1628] dark:text-white scroll-mt-20`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
        {/* Cabeçalho editorial */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#0F3D91] dark:text-[#60A5FA] inline-flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              {pickLocale({
                'pt-BR': 'Base Legal Brasil–Chile · Haia CNJ & Decreto Nº 5.852/2006',
                'es-CL': 'Base Legal Brasil–Chile · Apostilla de La Haya & Decreto Nº 5.852/2006',
                'en-US': 'Brazil–Chile Legal Framework · Hague Apostille & Decree 5.852/2006',
                'fr-FR': 'Cadre Légal Brésil–Chili · Apostille de La Haye & Décret 5.852/2006',
                'it-IT': 'Quadro Legale Brasile–Cile · Apostille dell’Aia & Decreto 5.852/2006',
              })}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
              {pickLocale({
                'pt-BR': 'O que precisa apostilar, traduzir e comprovar antes de mudar para o Chile',
                'es-CL': 'Qué debes apostillar, traducir y acreditar antes de mudarte a Chile',
                'en-US': 'What needs to be apostilled, translated, and verified before moving to Chile',
                'fr-FR': 'Ce qu’il faut apostiller, traduire et justifier avant de vous installer au Chili',
                'it-IT': 'Cosa apostillare, tradurre e certificare prima di trasferirti in Cile',
              })}
            </h2>
            <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-3xl">
              {pickLocale({
                'pt-BR': 'Consulte as regras normativas aplicadas ao seu visto, diplomas, certificados, CNH, certidões civis e dependentes por faixa etária — sem retrabalho em cartório nem documentos vencidos no SERMIG.',
                'es-CL': 'Consulta las normas vigentes aplicadas a tu visa, títulos, certificados, licencia de conducir, actas civiles y dependientes por edad — evitando reprocesos y vencimientos en el SERMIG.',
                'en-US': 'Review the exact statutory rules for your visa, degrees, driver’s license, civil certificates, and age-based dependents — avoiding duplicate notary fees or expired SERMIG filings.',
                'fr-FR': 'Consultez les règles applicables à votre visa, diplômes, permis de conduire, actes civils et personnes à charge selon l’âge — sans frais notariaux inutiles ni actes expirés.',
                'it-IT': 'Consulta le norme applicate a visto, diplomi, patente, certificati civili e familiari a carico per fascia d’età — evitando doppi costi notarili o documenti scaduti al SERMIG.',
              })}
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2">
            <div
              className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] p-1"
              role="group"
              aria-label={pickLocale({
                'pt-BR': 'Selecionar rota migratória',
                'es-CL': 'Seleccionar vía migratoria',
                'en-US': 'Select immigration route',
                'fr-FR': 'Choisir la voie migratoire',
                'it-IT': 'Seleziona percorso migratorio',
              })}
            >
              <button
                type="button"
                onClick={() => setIsMercosulRoute(true)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  isMercosulRoute
                    ? 'bg-[#0B1628] text-white dark:bg-[#E5C77B] dark:text-[#070E1C]'
                    : 'text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                {pickLocale({
                  'pt-BR': 'Rota Mercosul (Subcat. 15)',
                  'es-CL': 'Vía Mercosur (Subcat. 15)',
                  'en-US': 'Mercosur Route (Code 15)',
                  'fr-FR': 'Voie Mercosur (Code 15)',
                  'it-IT': 'Rotta Mercosur (Cod. 15)',
                })}
              </button>
              <button
                type="button"
                onClick={() => setIsMercosulRoute(false)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  !isMercosulRoute
                    ? 'bg-[#0B1628] text-white dark:bg-[#E5C77B] dark:text-[#070E1C]'
                    : 'text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                {pickLocale({
                  'pt-BR': 'Outras Rotas SERMIG',
                  'es-CL': 'Otras Vías SERMIG',
                  'en-US': 'Other SERMIG Routes',
                  'fr-FR': 'Autres Voies SERMIG',
                  'it-IT': 'Altre Rotte SERMIG',
                })}
              </button>
            </div>
          </div>
        </div>

        {/* Regra-chave de tradução (Decreto 5.852/2006 vs Revalidação/Outras Rotas) */}
        <div className="rounded-xl border border-[#DDD6C7] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-3.5">
          <ShieldCheck className="w-5 h-5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#0B1628] dark:text-white">
              {isMercosulRoute
                ? pickLocale({
                    'pt-BR': 'Regra Mercosul aplicada (Decreto Nº 5.852/2006 + Convenção da Haia)',
                    'es-CL': 'Regla Mercosur aplicada (Decreto Nº 5.852/2006 + Convenio de La Haya)',
                    'en-US': 'Mercosur Rule Applied (Decree 5.852/2006 + Hague Convention)',
                    'fr-FR': 'Règle Mercosur appliquée (Décret 5.852/2006 + Convention de La Haye)',
                    'it-IT': 'Regola Mercosur applicata (Decreto 5.852/2006 + Convenzione dell’Aia)',
                  })
                : pickLocale({
                    'pt-BR': 'Regra para demais subcategorias SERMIG (D.S. Nº 177/2022 + CPC Chile Arts. 345/345 bis)',
                    'es-CL': 'Regla para otras subcategorías SERMIG (D.S. Nº 177/2022 + CPC Chile Arts. 345/345 bis)',
                    'en-US': 'Rule for Other SERMIG Subcategories (D.S. 177/2022 + Chile CPC Arts. 345/345 bis)',
                    'fr-FR': 'Règle pour les autres sous-catégories SERMIG (D.S. 177/2022 + CPC Chili)',
                    'it-IT': 'Regola per altre sottocategorie SERMIG (D.S. 177/2022 + CPC Cile)',
                  })}
            </p>
            <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
              {getLocalizedLegalizationSummary(
                isMercosulRoute,
                locale,
                docsInCategory.resumoLegalTraducao,
              )}
            </p>
          </div>
        </div>

        {/* Matriz de Diplomas, Certificados e Outros Documentos */}
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] overflow-hidden">
          <div className="border-b border-[#E5E7EB] dark:border-[#1E293B] px-4 sm:px-6 pt-3 flex items-center gap-1 overflow-x-auto">
            {CATEGORY_TABS.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#0B1628] dark:border-[#E5C77B] text-[#0B1628] dark:text-[#E5C77B]'
                      : 'border-transparent text-[#6B7280] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {pickLocale(CATEGORY_TAB_LABELS[cat])}
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {docsInCategory.itens.map((doc) => {
              const docCopy = getLocalizedCatalogItemCopy(doc, locale);
              return (
                <div
                  key={doc.id}
                  className="px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start"
                >
                  <div className="lg:col-span-5 space-y-1">
                    <p className="text-sm font-bold text-[#0B1628] dark:text-white">{docCopy.nome}</p>
                    <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                      {pickLocale({
                        'pt-BR': 'Órgão emissor:',
                        'es-CL': 'Entidad emisora:',
                        'en-US': 'Issuing body:',
                        'fr-FR': 'Organisme émetteur :',
                        'it-IT': 'Ente emittente:',
                      })}{' '}
                      {docCopy.orgaoEmissor}
                    </p>
                  </div>
                  <div className="lg:col-span-4 space-y-1 text-xs">
                    <p className="text-[#0B1628] dark:text-slate-100">
                      <span className="text-[#6B7280] dark:text-slate-400">
                        {pickLocale({
                          'pt-BR': 'Apostila: ',
                          'es-CL': 'Apostilla: ',
                          'en-US': 'Apostille: ',
                          'fr-FR': 'Apostille : ',
                          'it-IT': 'Apostille: ',
                        })}
                      </span>
                      <strong
                        className={
                          doc.exigeApostila === 'obrigatoria'
                            ? 'text-[#8C6D14] dark:text-[#E5C77B]'
                            : 'text-[#0B1628] dark:text-slate-200'
                        }
                      >
                        {getLocalizedApostilaLabel(doc.exigeApostila, locale, doc.apostilaLabel)}
                      </strong>
                    </p>
                    <p className="text-[#0B1628] dark:text-slate-100">
                      <span className="text-[#6B7280] dark:text-slate-400">
                        {pickLocale({
                          'pt-BR': 'Tradução: ',
                          'es-CL': 'Traducción: ',
                          'en-US': 'Translation: ',
                          'fr-FR': 'Traduction : ',
                          'it-IT': 'Traduzione: ',
                        })}
                      </span>
                      <strong
                        className={
                          doc.exigeTraducao === 'dispensada_mercosul'
                            ? 'text-[#047857] dark:text-emerald-400'
                            : doc.exigeTraducao === 'obrigatoria_oficial'
                              ? 'text-[#0F3D91] dark:text-[#60A5FA]'
                              : 'text-[#0B1628] dark:text-slate-200'
                        }
                      >
                        {getLocalizedTraducaoLabel(doc.exigeTraducao, locale, doc.traducaoLabel)}
                      </strong>
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-slate-400 tabular-nums">
                      {pickLocale({
                        'pt-BR': 'Validade:',
                        'es-CL': 'Vigencia:',
                        'en-US': 'Validity:',
                        'fr-FR': 'Validité :',
                        'it-IT': 'Validità:',
                      })}{' '}
                      {docCopy.validadeResumo}
                    </p>
                  </div>
                  <div className="lg:col-span-3 space-y-1 text-[11px] text-[#4B5563] dark:text-slate-300 leading-relaxed">
                    <p>{docCopy.observacaoPratica}</p>
                    <p className="text-[10px] text-[#6B7280] dark:text-slate-400">
                      {pickLocale({
                        'pt-BR': 'Base:',
                        'es-CL': 'Base:',
                        'en-US': 'Legal basis:',
                        'fr-FR': 'Base légale :',
                        'it-IT': 'Base legale:',
                      })}{' '}
                      {docCopy.fundamentoLegal}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Regras Etárias de Dependentes (Ley Nº 21.325 Art. 74) */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                {pickLocale({
                  'pt-BR': 'Grupo Familiar & Idade dos Dependentes (Ley Nº 21.325 Art. 74)',
                  'es-CL': 'Grupo Familiar y Edad de Dependientes (Ley Nº 21.325 Art. 74)',
                  'en-US': 'Family Group & Dependent Age Rules (Law 21.325 Art. 74)',
                  'fr-FR': 'Groupe Familial & Âge des Personnes à Charge (Loi 21.325 Art. 74)',
                  'it-IT': 'Nucleo Familiare & Età dei Familiari a Carico (Legge 21.325 Art. 74)',
                })}
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1628] dark:text-white">
                {pickLocale({
                  'pt-BR': 'A documentação muda conforme a data de nascimento de cada familiar',
                  'es-CL': 'La documentación cambia según la fecha de nacimiento de cada familiar',
                  'en-US': 'Required documents change based on each family member’s age',
                  'fr-FR': 'Les documents exigés varient selon l’âge de chaque membre de la famille',
                  'it-IT': 'I documenti richiesti cambiano in base all’età di ciascun familiare',
                })}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {DEPENDENT_AGE_RULES.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-[#0B1628] dark:text-white">{pickLocale(item.faixa)}</p>
                  <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">{pickLocale(item.regra)}</p>
                </div>
                <p className="text-[10px] font-medium text-[#6B7280] dark:text-slate-400 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                  {item.base}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* CTAs finais */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <p className="text-xs text-[#4B5563] dark:text-slate-400 max-w-2xl">
            {pickLocale({
              'pt-BR': 'No nosso Diagnóstico Gratuito você pode selecionar diplomas, certificados, CNH e informar a data de nascimento dos dependentes para gerar sua matriz personalizada e o PDF pronto para cartório.',
              'es-CL': 'En nuestro Diagnóstico Gratuito puedes seleccionar títulos, certificados, licencia y fechas de nacimiento de dependientes para generar tu matriz personalizada en PDF.',
              'en-US': 'In our Free Diagnostic, select degrees, certificates, licenses, and dependent birth dates to generate a tailored notary-ready PDF checklist.',
              'fr-FR': 'Dans notre Diagnostic Gratuit, sélectionnez vos diplômes, actes et dates de naissance pour générer votre matrice personnalisée en PDF.',
              'it-IT': 'Nella nostra Diagnosi Gratuita selezioni diplomi, certificati e date di nascita dei familiari per generare la tua matrice personalizzata in PDF.',
            })}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigateAction('/diagnostico')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1628] hover:bg-[#152847] dark:bg-[#E5C77B] dark:hover:bg-[#F0D692] text-xs font-semibold text-white dark:text-[#070E1C] transition-colors whitespace-nowrap"
            >
              {pickLocale({
                'pt-BR': 'Iniciar Diagnóstico Gratuito',
                'es-CL': 'Iniciar Diagnóstico Gratuito',
                'en-US': 'Start Free Diagnostic',
                'fr-FR': 'Lancer le Diagnostic Gratuit',
                'it-IT': 'Inizia Diagnosi Gratuita',
              })}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {onOpenLawModal && (
              <button
                type="button"
                onClick={onOpenLawModal}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                {pickLocale({
                  'pt-BR': 'Consultar Base Legal Completa',
                  'es-CL': 'Consultar Base Legal Completa',
                  'en-US': 'View Full Legal Framework',
                  'fr-FR': 'Consulter la Base Légale',
                  'it-IT': 'Consulta la Base Legale',
                })}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
