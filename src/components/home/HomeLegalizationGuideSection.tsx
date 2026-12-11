import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Scale, ShieldCheck, Users } from 'lucide-react';
import {
  DOCUMENT_LEGALIZATION_CATALOG,
  EXTRA_DOCUMENT_CATEGORY_LABELS,
  evaluateDocumentLegalizationPlan,
} from '../../utils/documentLegalizationCatalog';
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

const DEPENDENT_AGE_RULES = [
  {
    faixa: 'Menores de 18 anos',
    regra: 'Isentos de Antecedentes Criminais da PF (D.S. Nº 177/2022). Exigem Certidão de Nascimento apostilada (60 dias) e, se viajarem com apenas um dos pais, Autorização de Viagem e Residência apostilada ou sentença de guarda unilateral.',
    base: 'Ley Nº 21.325 Arts. 28 e 74 · ECA Arts. 83–85',
  },
  {
    faixa: 'Filhos de 18 a 24 anos (Estudantes)',
    regra: 'Elegíveis como dependentes mediante comprovante de matrícula/estudo e dependência econômica (Art. 74 Ley 21.325). Passam a exigir Antecedentes Criminais da PF apostilados (validade 60 dias).',
    base: 'Ley Nº 21.325 Art. 74 · D.S. Nº 177/2022',
  },
  {
    faixa: 'Filhos com 25 anos ou mais',
    regra: 'Não se enquadram como dependentes comuns (salvo incapacidade comprovada). Para brasileiros, a solução mais segura é o protocolo próprio na Subcategoria 15 (Acordo Mercosul).',
    base: 'Ley Nº 21.325 Art. 74 · Acordo Mercosul (Dec. 6.975/2009)',
  },
  {
    faixa: 'Cônjuge / União Estável Formalizada',
    regra: 'Exige Certidão de Casamento ou Escritura Pública de União Estável (equivalente ao AUC chileno) atualizada em até 60 dias e apostilada no CNJ, além de Antecedentes da PF (60 dias).',
    base: 'Ley Nº 21.325 Art. 74 · Decreto Nº 5.852/2006',
  },
];

export const HomeLegalizationGuideSection: React.FC<HomeLegalizationGuideSectionProps> = ({
  sectionPad,
  onNavigateAction,
  onOpenLawModal,
}) => {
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
              Base Legal Brasil–Chile · Haia CNJ &amp; Decreto Nº 5.852/2006
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
              O que precisa apostilar, traduzir e comprovar antes de mudar para o Chile
            </h2>
            <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-3xl">
              Consulte as regras normativas aplicadas ao seu visto, diplomas, certificados, CNH, certidões civis e dependentes por faixa etária — sem retrabalho em cartório nem documentos vencidos no SERMIG.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2">
            <div
              className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] p-1"
              role="group"
              aria-label="Selecionar rota migratória"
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
                Rota Mercosul (Subcat. 15)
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
                Outras Rotas SERMIG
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
                ? 'Regra Mercosul aplicada (Decreto Nº 5.852/2006 + Convenção da Haia)'
                : 'Regra para demais subcategorias SERMIG (D.S. Nº 177/2022 + CPC Chile Arts. 345/345 bis)'}
            </p>
            <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
              {docsInCategory.resumoLegalTraducao}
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
                  {EXTRA_DOCUMENT_CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {docsInCategory.itens.map((doc) => (
              <div
                key={doc.id}
                className="px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start"
              >
                <div className="lg:col-span-5 space-y-1">
                  <p className="text-sm font-bold text-[#0B1628] dark:text-white">{doc.nome}</p>
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                    Órgão emissor: {doc.orgaoEmissor}
                  </p>
                </div>
                <div className="lg:col-span-4 space-y-1 text-xs">
                  <p className="text-[#0B1628] dark:text-slate-100">
                    <span className="text-[#6B7280] dark:text-slate-400">Apostila: </span>
                    <strong
                      className={
                        doc.exigeApostila === 'obrigatoria'
                          ? 'text-[#8C6D14] dark:text-[#E5C77B]'
                          : 'text-[#0B1628] dark:text-slate-200'
                      }
                    >
                      {doc.apostilaLabel}
                    </strong>
                  </p>
                  <p className="text-[#0B1628] dark:text-slate-100">
                    <span className="text-[#6B7280] dark:text-slate-400">Tradução: </span>
                    <strong
                      className={
                        doc.exigeTraducao === 'dispensada_mercosul'
                          ? 'text-[#047857] dark:text-emerald-400'
                          : doc.exigeTraducao === 'obrigatoria_oficial'
                            ? 'text-[#0F3D91] dark:text-[#60A5FA]'
                            : 'text-[#0B1628] dark:text-slate-200'
                      }
                    >
                      {doc.traducaoLabel}
                    </strong>
                  </p>
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400 tabular-nums">
                    Validade: {doc.validadeResumo}
                  </p>
                </div>
                <div className="lg:col-span-3 space-y-1 text-[11px] text-[#4B5563] dark:text-slate-300 leading-relaxed">
                  <p>{doc.observacaoPratica}</p>
                  <p className="text-[10px] text-[#6B7280] dark:text-slate-400">
                    Base: {doc.fundamentoLegal}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Regras Etárias de Dependentes (Ley Nº 21.325 Art. 74) */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Grupo Familiar &amp; Idade dos Dependentes (Ley Nº 21.325 Art. 74)
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1628] dark:text-white">
                A documentação muda conforme a data de nascimento de cada familiar
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {DEPENDENT_AGE_RULES.map((item) => (
              <div
                key={item.faixa}
                className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-[#0B1628] dark:text-white">{item.faixa}</p>
                  <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">{item.regra}</p>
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
            No nosso Diagnóstico Gratuito você pode selecionar diplomas, certificados, CNH e informar a data de nascimento dos dependentes para gerar sua matriz personalizada e o PDF pronto para cartório.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {onOpenLawModal && (
              <button
                type="button"
                onClick={onOpenLawModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
                Consultar Base Legal Completa
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateAction('/diagnostico')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1628] hover:bg-[#152847] dark:bg-[#E5C77B] dark:hover:bg-[#F0D692] text-xs font-semibold text-white dark:text-[#070E1C] transition-colors whitespace-nowrap"
            >
              Montar minha matriz no Diagnóstico
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
