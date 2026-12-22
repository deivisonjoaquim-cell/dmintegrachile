import { resolveOfficialBrandUrl } from '../../constants/brandAssets';
import {
  DEFAULT_CONTRATO_TEMPLATE,
  DEFAULT_EMPRESA_CONFIG,
  SEED_DOCUMENT_TEMPLATES,
} from '../../data/seeds';
import type { DocumentTemplate, EmpresaConfig, SiteContent } from '../../types/domain';
import { sanitizeFirestoreData } from '../../utils/firestoreUtils';

export const LEGACY_IMAGE_REPLACEMENTS: Record<string, string> = {
  '/src/assets/images/quem_somos_founder_1794944012517.jpg': '/src/assets/images/quem_somos_founder_1794993847940.jpg',
  '/src/assets/images/hero_santiago_andes_1794944011226.jpg': '/src/assets/images/hero_santiago_twilight_1795635432589.jpg',
  '/src/assets/images/about_consultoria_office_1794944011861.jpg': '/src/assets/images/relocation_lifestyle_chile_1795635433413.jpg',
  '/src/assets/images/about_consultoria_office_1794997278170.jpg': '/src/assets/images/relocation_lifestyle_chile_1795635433413.jpg',
  '/src/assets/images/service_relocation_chile_1794944013551.jpg': '/src/assets/images/consultancy_atelier_desk_1795635434902.jpg',
  '/src/assets/images/service_relocation_chile_1794997277886.jpg': '/src/assets/images/consultancy_atelier_desk_1795635434902.jpg',
};

export const LEGACY_FORMACAO_VALUES = new Set([
  'Especialização em Direito Migratório Comparado Brasil–Chile, Gestão de Mobilidade Global e Conformidade LGPD.',
  'Especialização em Direito Migratório Comparado Brasil–Chile e Gestão de Mobilidade Internacional.',
]);
export const CURRENT_FORMACAO_TITULO = 'Formação Acadêmica e Qualificação Jurídica';
export const CURRENT_FORMACAO_TEXT =
  'Bacharel em Direito (Graduação de Nível Superior)\nEspecialista (Pós-graduação Lato Sensu) em Direito Penal e Processo Penal\nSólida base jurídica com foco em legislação penal, conformidade normativa e análise processual.';

export const LEGACY_EXPERIENCIA_VALUES = new Set([
  'Mais de 8 anos conduzindo processos de Residência Temporal, Acordo Mercosul, Reunificação Familiar e Relocation Executivo em Santiago.',
  'Assessoria completa em Residência Temporal, Acordo Mercosul, Residência Definitiva e Relocation em Santiago.',
]);
export const CURRENT_EXPERIENCIA_TITULO = 'Especialização e Escopo de Atuação';
export const CURRENT_EXPERIENCIA_TEXT =
  'Com base e atendimento no Brasil, prestamos assessoria completa e fundamentada na legislação migratória vigente para trâmites de Residência Temporal, Acordo Mercosul, Reunificação Familiar e Relocation em qualquer região do Chile.\nAtuação pautada pela análise criteriosa de requisitos, preparação documental prévia à mudança e mitigação de riscos administrativos.';

export const LEGACY_ENDERECO_CIDADES = new Set([
  'Santiago, Chile · Atendimento Brasil & Chile',
  'Brasil · Atendimento para todo o Chile',
  'Atendimento em todo Brasil',
  'Atendimento em todo o Brasil',
]);
export const CURRENT_ENDERECO_CIDADE = 'Atendimento online para todo o Brasil e suporte para todo o Chile';

export const LEGACY_RAZAO_SOCIAIS = new Set([
  'D&M Integra Consultoria Ltda. · CNPJ/RUT a configurar',
  'Atuação como Pessoa Física · Marca própria D&M Integra Chile',
]);
export const LEGACY_RESPONSAVEIS_TECNICOS = new Set([
  'Equipe Técnica D&M Integra Chile',
  'Deivison Joaquim — Diretor Técnico · D&M Integra Chile',
]);
export const LEGACY_DIRETOR_NOMES = new Set(['Deivison Joaquim', 'Diretor Técnico']);
export const LEGACY_DIRETOR_CARGOS = new Set(['Diretor Técnico']);
export const LEGACY_TERMO_LGPD_LINES = [
  '1. Controlador: D&M Integra Chile – Relocation & Assessoria.',
  'CONTROLADOR: D&M Integra Chile – Relocation & Assessoria (atuação profissional como Pessoa Física sob marca própria), representada por seu Diretor Técnico.',
];
export const CURRENT_TERMO_LGPD_LINE =
  'CONTROLADOR: Deivison Luiz de Souza Joaquim, pessoa física, Bacharel em Direito, inscrito no CPF 091.201.117-38, atuando como representante da D&M Integra Chile – Relocation & Assessoria.';

export function isLegacyDefaultContractText(text?: string): boolean {
  if (typeof text !== 'string' || !text.trim()) return true;
  return (
    text.includes('inscrita sob CNPJ/RUT {{empresa_doc}}') ||
    text.includes('Nota interna de conformidade: Revisar com advogado antes do uso.') ||
    text.includes('CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}, atuando como Pessoa Física')
  );
}

export function isLegacyQuemSomosTimeline(items?: EmpresaConfig['quemSomosMarcoHistorico']): boolean {
  if (!Array.isArray(items) || items.length === 0) return true;
  return items.some(
    (item) =>
      item?.ano?.trim() === '2018' ||
      (item?.titulo || '').includes('Início da atuação na ponte Brasil–Chile') ||
      (item?.descricao || '').includes('profissionais e famílias brasileiras em Santiago'),
  );
}

export function normalizeSiteContentAssets(rows: SiteContent[]): SiteContent[] {
  return rows.map((row) => {
    let next = row;
    const replacementImg = next.imagemUrl ? LEGACY_IMAGE_REPLACEMENTS[next.imagemUrl] : undefined;
    if (replacementImg) {
      next = { ...next, imagemUrl: replacementImg };
    }
    if (next.secao === 'quem_somos' && next.metadados) {
      const meta = { ...next.metadados };
      let changed = false;
      const formacaoAtual = String(meta.formacao || '').trim();
      if (!formacaoAtual || LEGACY_FORMACAO_VALUES.has(formacaoAtual)) {
        meta.formacaoTitulo = String(meta.formacaoTitulo || CURRENT_FORMACAO_TITULO);
        meta.formacao = CURRENT_FORMACAO_TEXT;
        changed = true;
      }
      const experienciaAtual = String(meta.experiencia || '').trim();
      if (!experienciaAtual || LEGACY_EXPERIENCIA_VALUES.has(experienciaAtual)) {
        meta.experienciaTitulo = String(meta.experienciaTitulo || CURRENT_EXPERIENCIA_TITULO);
        meta.experiencia = CURRENT_EXPERIENCIA_TEXT;
        changed = true;
      }
      if (changed) {
        next = { ...next, metadados: meta };
      }
    }
    return next;
  });
}

export function normalizeEmpresaConfig(data: Partial<EmpresaConfig>): EmpresaConfig {
  const textoContratoPadrao = isLegacyDefaultContractText(data.textoContratoPadrao)
    ? DEFAULT_CONTRATO_TEMPLATE
    : data.textoContratoPadrao || DEFAULT_EMPRESA_CONFIG.textoContratoPadrao;

  let termoLgpd = data.termoLgpd || DEFAULT_EMPRESA_CONFIG.termoLgpd;
  if (typeof data.termoLgpd === 'string') {
    const matchedLine = LEGACY_TERMO_LGPD_LINES.find((line) => data.termoLgpd!.includes(line));
    if (matchedLine) {
      termoLgpd = data.termoLgpd.replace(matchedLine, CURRENT_TERMO_LGPD_LINE);
    }
  }

  const normalized: EmpresaConfig = {
    ...DEFAULT_EMPRESA_CONFIG,
    ...data,
    logoUrl: resolveOfficialBrandUrl(data.logoUrl, 'light'),
    logoDarkUrl: resolveOfficialBrandUrl(data.logoDarkUrl, 'dark'),
    faviconUrl: resolveOfficialBrandUrl(data.faviconUrl, 'favicon'),
    razao_social_cnpj_rut:
      !data.razao_social_cnpj_rut || LEGACY_RAZAO_SOCIAIS.has(data.razao_social_cnpj_rut)
        ? DEFAULT_EMPRESA_CONFIG.razao_social_cnpj_rut
        : data.razao_social_cnpj_rut,
    responsavel_tecnico:
      !data.responsavel_tecnico || LEGACY_RESPONSAVEIS_TECNICOS.has(data.responsavel_tecnico)
        ? DEFAULT_EMPRESA_CONFIG.responsavel_tecnico
        : data.responsavel_tecnico,
    diretorTecnicoNome:
      !data.diretorTecnicoNome || LEGACY_DIRETOR_NOMES.has(data.diretorTecnicoNome.trim())
        ? DEFAULT_EMPRESA_CONFIG.diretorTecnicoNome
        : data.diretorTecnicoNome,
    diretorTecnicoCargo:
      !data.diretorTecnicoCargo || LEGACY_DIRETOR_CARGOS.has(data.diretorTecnicoCargo.trim())
        ? DEFAULT_EMPRESA_CONFIG.diretorTecnicoCargo
        : data.diretorTecnicoCargo,
    diretorTecnicoDocumento:
      !data.diretorTecnicoDocumento || !data.diretorTecnicoDocumento.trim()
        ? DEFAULT_EMPRESA_CONFIG.diretorTecnicoDocumento
        : data.diretorTecnicoDocumento,
    endereco_cidade:
      !data.endereco_cidade || LEGACY_ENDERECO_CIDADES.has(data.endereco_cidade.trim())
        ? CURRENT_ENDERECO_CIDADE
        : data.endereco_cidade,
    quemSomosMarcoHistorico: isLegacyQuemSomosTimeline(data.quemSomosMarcoHistorico)
      ? DEFAULT_EMPRESA_CONFIG.quemSomosMarcoHistorico
      : data.quemSomosMarcoHistorico,
    textoContratoPadrao,
    termoLgpd,
    layoutConfig: {
      ...(DEFAULT_EMPRESA_CONFIG.layoutConfig || {}),
      ...(data.layoutConfig || {}),
    },
  };
  if (data.siteDraft) {
    normalized.siteDraft = normalizeSiteContentAssets(data.siteDraft);
  } else {
    delete normalized.siteDraft;
  }
  return sanitizeFirestoreData(normalized);
}

export function getUpgradedDocumentTemplate(tpl: Partial<DocumentTemplate>): Partial<DocumentTemplate> | null {
  const html = typeof tpl.conteudoHtml === 'string' ? tpl.conteudoHtml : '';
  if (!html) return null;

  const seedMatch = (id: string) => SEED_DOCUMENT_TEMPLATES.find((s) => s.id === id) || null;
  const legacyMarkersById: Record<string, string[]> = {
    doc_contrato: [
      'inscrita sob CNPJ/RUT {{empresa_doc}}',
      'Nota interna de conformidade: Revisar com advogado antes do uso.',
      'CLÁUSULA 7ª – DA ASSINATURA ELETRÔNICA E DO FORO',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}, atuando como Pessoa Física',
    ],
    doc_recibo: [
      'CNPJ/RUT: {{empresa_doc}}',
      'RECIBO DE PAGAMENTO\n\nRecebemos de {{cliente_nome}}, inscrito(a)',
      'RECEBEDOR(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}',
    ],
    doc_orcamento: [
      'ORÇAMENTO DE ASSESSORIA MIGRATÓRIA\n\nCliente: {{cliente_nome}}',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}} ({{empresa_doc}})',
    ],
    doc_relacao_priorizada: [
      'RELAÇÃO PRIORIZADA DE EMISSÃO DOCUMENTAL\n\nTitular: {{cliente_nome}}\nProcesso:',
      'RESPONSÁVEL TÉCNICO: {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}}.',
    ],
    doc_termo_sermig: [
      'TERMO DE CIÊNCIA OPERACIONAL – SERMIG CHILE\n\nEu, {{cliente_nome}}',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}} ({{empresa_doc}}).',
    ],
    doc_carta_apresentacao: [
      'Presentación de antecedentes de {{cliente_nome}}, nacionalidad brasileña',
      'REFERENCIA: Solicitud de {{objeto_servico}} conforme a la Ley Nº 21.325 y Decreto Supremo Nº 177/2022.\n',
    ],
    doc_aditivo: [
      'CONTRATADA {{empresa_nome}} acordam',
      'TERMO ADITIVO AO CONTRATO DE CONSULTORIA MIGRATÓRIA\n\nPelo presente instrumento, CONTRATANTE',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}, atuando sob a marca',
    ],
    doc_procuracao_simples: [
      'autorizo {{empresa_nome}} ({{empresa_responsavel}})',
      'AUTORIZAÇÃO OPERACIONAL DE ACOMPANHAMENTO ADMINISTRATIVO\n\nEu, {{cliente_nome}}',
      'OUTORGADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}}, atuando como Pessoa Física',
    ],
    doc_declaracao_residencia: [
      'DECLARACIÓN SIMPLE DE APOYO / RESIDENCIA EN CHILE\n\nYo, [preencher',
      'BENEFICIARIO(A): {{cliente_nome}}, nacionalidad {{cliente_nacionalidade}}, Pasaporte Nº {{cliente_passaporte}}.\n',
    ],
    doc_termo_lgpd: [
      'Controlador: {{empresa_nome}} ({{empresa_doc}})',
      'TERMO DE CONSENTIMENTO LGPD – LEI Nº 13.709/2018\n\nTitular: {{cliente_nome}}',
      'CONTROLADOR: {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — Marca {{empresa_nome}} ({{empresa_doc}})',
    ],
    doc_encerramento: [
      'TERMO DE ENCERRAMENTO DE ASSESSORIA E QUITAÇÃO\n\nDeclaramos concluída',
      'CONTRATADO(A): {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}} ({{empresa_doc}})',
    ],
    doc_notificacao_pendencia: [
      'NOTIFICAÇÃO DE PENDÊNCIA DOCUMENTAL\n\nPrezado(a) {{cliente_nome}}',
      'EMISSOR: {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}} ({{empresa_doc}}).',
    ],
    doc_checklist_personalizado: [
      'CHECKLIST PERSONALIZADO – {{objeto_servico}}\n\nCliente: {{cliente_nome}}',
      'DIREÇÃO TÉCNICA: {{empresa_diretor_nome}}, {{empresa_diretor_cargo}} — {{empresa_nome}}.',
    ],
  };

  for (const seed of SEED_DOCUMENT_TEMPLATES) {
    if (tpl.id === seed.id || tpl.codigo === seed.codigo) {
      const markers = legacyMarkersById[seed.id] || [];
      if (markers.some((m) => html.includes(m)) && tpl.versaoModelo !== '3.0') {
        const matched = seedMatch(seed.id);
        if (matched) {
          return {
            titulo: matched.titulo,
            conteudoHtml: matched.conteudoHtml,
            notaInterna: matched.notaInterna,
            requerAssinaturaDiretor: matched.requerAssinaturaDiretor ?? true,
            versaoModelo: matched.versaoModelo || '3.0',
          };
        }
      }
      break;
    }
  }
  return null;
}

export function normalizeDocumentTemplates(rows: DocumentTemplate[]): DocumentTemplate[] {
  return rows.map((row) => {
    const upgraded = getUpgradedDocumentTemplate(row);
    return upgraded ? { ...row, ...upgraded } : row;
  });
}
