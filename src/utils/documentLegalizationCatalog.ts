import type {
  ApostilleRequirementLevel,
  CaseDocument,
  ClientExtraDocumentPlanItem,
  ClientExtraDocumentStatus,
  DiagnosticAnswers,
  DocCategory,
  DocumentPurposeScope,
  ExtraDocumentCategory,
  TranslationRequirementLevel,
} from '../types/domain';

export interface DocumentCatalogDefinition {
  id: string;
  nome: string;
  nomeCurto: string;
  categoria: ExtraDocumentCategory;
  categoriaCaseDoc: DocCategory;
  finalidade: DocumentPurposeScope;
  exigeApostila: ApostilleRequirementLevel;
  exigeTraducaoMercosul: TranslationRequirementLevel;
  exigeTraducaoOutrasRotas: TranslationRequirementLevel;
  validadeDias: number; // 0 = sem validade fixa / enquanto vigente
  validadeResumo: string;
  orgaoEmissor: string;
  ondeApostilar: string;
  ondeTraduzir: string;
  ordemEmissao: 'emitir_primeiro' | 'emitir_intermediario' | 'emitir_por_ultimo';
  fundamentoLegal: string;
  observacaoPratica: string;
  destinadoA?: 'titular' | 'dependente' | 'ambos';
}

export interface EvaluatedDocumentLegalizationItem {
  id: string;
  catalogId?: string;
  nome: string;
  categoria: ExtraDocumentCategory;
  categoriaLabel: string;
  finalidade: DocumentPurposeScope;
  finalidadeLabel: string;
  pessoa: string;
  exigeApostila: ApostilleRequirementLevel;
  apostilaLabel: string;
  exigeTraducao: TranslationRequirementLevel;
  traducaoLabel: string;
  validadeDias: number;
  validadeResumo: string;
  orgaoEmissor: string;
  ondeApostilar: string;
  ondeTraduzir: string;
  ordemEmissao: 'emitir_primeiro' | 'emitir_intermediario' | 'emitir_por_ultimo';
  ordemEmissaoLabel: string;
  fundamentoLegal: string;
  observacaoPratica: string;
  isCustom?: boolean;
  statusPreparo?: ClientExtraDocumentStatus;
}

export interface DocumentLegalizationPlanSummary {
  itens: EvaluatedDocumentLegalizationItem[];
  totalDocumentos: number;
  totalApostilaObrigatoria: number;
  totalApostilaRecomendada: number;
  totalTraducaoObrigatoria: number;
  totalDispensadosTraducaoMercosul: number;
  totalValidadeCurta60d: number;
  alertasPraticos: string[];
  resumoLegalTraducao: string;
  sugestoesAutomaticasIds: string[];
}

export const EXTRA_DOCUMENT_CATEGORY_LABELS: Record<ExtraDocumentCategory, string> = {
  academicos: 'Acadêmicos & Diplomas',
  profissionais: 'Profissionais & Trabalho',
  civis_familiares: 'Civis, Família & Menores',
  financeiros_previdenciarios: 'Financeiros & Previdenciários',
  saude_transito_residencia: 'Trânsito, Saúde & Residência',
};

export const DOCUMENT_PURPOSE_LABELS: Record<DocumentPurposeScope, string> = {
  sermig_visto: 'Protocolo SERMIG (Visto)',
  revalidacao_academica: 'Revalidação / Ensino no Chile',
  vida_pratica_chile: 'Vida Prática & Órgãos Chilenos',
  ambos: 'SERMIG + Uso no Chile',
};

export const EXTRA_DOC_STATUS_LABELS: Record<ClientExtraDocumentStatus, string> = {
  planejado: 'Planejado',
  em_emissao: 'Em emissão',
  apostilado: 'Apostilado',
  traduzido: 'Traduzido',
  pronto: 'Pronto',
};

export const APOSTILLE_LABELS: Record<ApostilleRequirementLevel, string> = {
  obrigatoria: 'Apostila de Haia obrigatória',
  recomendada: 'Apostila de Haia recomendada',
  nao_exigida: 'Não exige Apostila',
};

export const TRANSLATION_LABELS: Record<TranslationRequirementLevel, string> = {
  obrigatoria_oficial: 'Tradução oficial obrigatória',
  dispensada_mercosul: 'Dispensada no SERMIG (Decreto 5.852/2006)',
  recomendada_chile: 'Recomendada (uso em órgãos/empresas no Chile)',
  nao_exigida: 'Não exige tradução',
};

export const EMISSION_ORDER_LABELS: Record<DocumentCatalogDefinition['ordemEmissao'], string> = {
  emitir_primeiro: 'Emitir primeiro (sem validade curta)',
  emitir_intermediario: 'Emitir na etapa intermediária',
  emitir_por_ultimo: 'Emitir por último (validade curta)',
};

/**
 * Catálogo normativo Brasil–Chile de documentos complementares (além dos itens básicos
 * do protocolo SERMIG), alinhado à Convenção da Haia (Resolução CNJ Nº 228/2016 e
 * CPC Chile Arts. 345/345 bis), Decreto Nº 5.852/2006 (dispensa de tradução Mercosul),
 * Ley Nº 21.325 / D.S. 177/2022, DFL Nº 3/2006 (Universidad de Chile / MINEDUC) e
 * Acordo de Reconhecimento de CNH Brasil–Chile (Decreto Nº 9.313/2018 / D.S. 192/2017).
 */
export const DOCUMENT_LEGALIZATION_CATALOG: DocumentCatalogDefinition[] = [
  // 1. ACADÊMICOS & DIPLOMAS
  {
    id: 'doc_diploma_universitario',
    nome: 'Diploma Universitário (Graduação, Pós, Mestrado ou Doutorado)',
    nomeCurto: 'Diploma Universitário',
    categoria: 'academicos',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'revalidacao_academica',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'obrigatoria_oficial',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 0,
    validadeResumo: 'Sem validade fixa',
    orgaoEmissor: 'Universidade / Instituição de Ensino Superior (MEC)',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil (com firma reconhecida da assinatura ou diploma digital MEC validável)',
    ondeTraduzir: 'Tradução Oficial no MINREL (Chile) ou Tradutor Público Juramentado (com apostila da tradução)',
    ordemEmissao: 'emitir_primeiro',
    fundamentoLegal: 'Convenção da Haia (Res. CNJ 228; CPC Chile Arts. 345/345 bis) · DFL Nº 3/2006 Art. 6º (Universidad de Chile / MINEDUC) · Decreto Nº 5.518/2005 (Mercosul)',
    observacaoPratica: 'A dispensa de tradução do Decreto 5.852/2006 aplica-se a trâmites migratórios no SERMIG, NÃO à revalidação acadêmica na Universidad de Chile/MINEDUC. Apostile ainda no Brasil antes de viajar.',
    destinadoA: 'titular',
  },
  {
    id: 'doc_historico_ementa_superior',
    nome: 'Histórico Escolar Universitário + Ementa / Carga Horária (Malla Curricular)',
    nomeCurto: 'Histórico & Ementa Superior',
    categoria: 'academicos',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'revalidacao_academica',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'obrigatoria_oficial',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 0,
    validadeResumo: 'Sem validade fixa',
    orgaoEmissor: 'Secretaria Acadêmica da Universidade',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil (documento original assinado/carimbado pela universidade)',
    ondeTraduzir: 'Tradução Oficial no Chile (MINREL) ou Tradutor Juramentado (apostilado)',
    ordemEmissao: 'emitir_primeiro',
    fundamentoLegal: 'Regulamento de Revalidação Universidad de Chile (DFL Nº 3/2006) · Res. CNJ 228/2016 · CPC Chile Art. 345 bis',
    observacaoPratica: 'Indispensável junto com o diploma para revalidar carreiras regulamentadas (Medicina/EUNACOM, Direito, Engenharia, Psicologia, Enfermagem, Odontologia) ou ingressar em pós-graduação no Chile.',
    destinadoA: 'titular',
  },
  {
    id: 'doc_certificado_tecnico_curso',
    nome: 'Certificados Técnicos, Especializações ou Cursos Profissionalizantes',
    nomeCurto: 'Certificados Técnicos / Cursos',
    categoria: 'academicos',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'recomendada',
    exigeTraducaoMercosul: 'recomendada_chile',
    exigeTraducaoOutrasRotas: 'recomendada_chile',
    validadeDias: 0,
    validadeResumo: 'Sem validade fixa',
    orgaoEmissor: 'Instituição Técnica (SENAI, IF, MEC) ou Certificadora',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil (obrigatória se o certificado for usado em processo formal de reconhecimento técnico ou visto laboral)',
    ondeTraduzir: 'Tradução simples para recrutadores privados ou tradução oficial se exigido por órgão técnico/MINEDUC',
    ordemEmissao: 'emitir_primeiro',
    fundamentoLegal: 'Convenção da Haia (Res. CNJ 228/2016) · CPC Chile Arts. 345 e 345 bis',
    observacaoPratica: 'Se o curso for técnico de nível médio/superior registrado no SISTEC/MEC e você pretende trabalhar na área no Chile, apostilar no Brasil evita ter de retornar ou outorgar procuração.',
    destinadoA: 'ambos',
  },
  {
    id: 'doc_historico_escolar_basico',
    nome: 'Histórico Escolar & Declaração de Transferência (Ensino Fundamental / Médio)',
    nomeCurto: 'Histórico Escolar (Filhos/Básico)',
    categoria: 'academicos',
    categoriaCaseDoc: 'Familiares',
    finalidade: 'revalidacao_academica',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'nao_exigida',
    exigeTraducaoOutrasRotas: 'recomendada_chile',
    validadeDias: 0,
    validadeResumo: 'Emitir ao concluir o último ano letivo',
    orgaoEmissor: 'Escola + Secretaria Estadual de Educação (SEDUC)',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil (após visto/autenticação da Secretaria de Educação estadual quando exigido)',
    ondeTraduzir: 'MINEDUC aceita documentação escolar do Brasil (Acordo Mercosul Educacional) em português para validação de estudos básicos; escolas particulares podem pedir tradução simples',
    ordemEmissao: 'emitir_primeiro',
    fundamentoLegal: 'Protocolo de Integração Educacional Mercosul (Decreto Nº 2.726/1998) · Norma MINEDUC Chile (Reconocimiento de Estudios) · Res. CNJ 228',
    observacaoPratica: 'Essencial para matricular filhos menores no Chile e solicitar o IPE (Identificador Provisorio Escolar) e reconhecimento de séries no portal Ayuda MINEDUC.',
    destinadoA: 'dependente',
  },

  // 2. PROFISSIONAIS & TRABALHO
  {
    id: 'doc_conselho_classe',
    nome: 'Registro Profissional & Certidão de Regularidade em Conselho (CRM, OAB, CREA, COREN, CRP, CRC)',
    nomeCurto: 'Conselho de Classe (CRM/OAB/CREA)',
    categoria: 'profissionais',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'obrigatoria_oficial',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 90,
    validadeResumo: 'Geralmente 90 dias para certidões de nada consta/habilitação',
    orgaoEmissor: 'Conselho Profissional Regional/Federal no Brasil',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil',
    ondeTraduzir: 'Tradução Oficial no Chile (MINREL) ou Tradutor Juramentado (apostilado)',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'Convenção da Haia (Res. CNJ 228/2016) · Normativa da Superintendencia de Salud / Colegios Profesionales do Chile',
    observacaoPratica: 'Para profissões da saúde (Registro Nacional de Prestadores Individuales) e áreas regulamentadas, a certidão de habilitação profissional apostilada e traduzida é frequentemente solicitada.',
    destinadoA: 'titular',
  },
  {
    id: 'doc_carta_experiencia_contrato',
    nome: 'Cartas de Experiência Profissional / Contrato de Trabalho ou Prestação de Serviços',
    nomeCurto: 'Contrato / Carta Profissional',
    categoria: 'profissionais',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'ambos',
    exigeApostila: 'recomendada',
    exigeTraducaoMercosul: 'recomendada_chile',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 60,
    validadeResumo: '60 dias se anexado ao SERMIG (Subcat. 02)',
    orgaoEmissor: 'Empregador (com firma reconhecida ou Notaría no Chile)',
    ondeApostilar: 'Se emitido no Brasil: reconhecer firma em cartório e apostilar no CNJ. Se emitido no Chile: firmar em Notaría chilena (não precisa apostila).',
    ondeTraduzir: 'Se o documento for em português e anexado à Subcategoria 02 (Atividades Lícitas) ou a processos privados chilenos, providenciar tradução oficial ao espanhol.',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'Decreto Supremo Nº 177/2022 (Subcategoria 02) · CPC Chile Arts. 345 e 345 bis',
    observacaoPratica: 'No Visto Mercosul (15), não é exigido contrato prévio. Para Visto de Trabalho (02), o contrato com empresa chilena deve conter cláusulas migratórias e firma em Notaría chilena.',
    destinadoA: 'titular',
  },

  // 3. CIVIS, FAMÍLIA & MENORES
  {
    id: 'doc_certidao_nascimento',
    nome: 'Certidão de Nascimento (2ª via atualizada / Inteiro Teor)',
    nomeCurto: 'Certidão de Nascimento',
    categoria: 'civis_familiares',
    categoriaCaseDoc: 'Familiares',
    finalidade: 'ambos',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'dispensada_mercosul',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 60,
    validadeResumo: 'Até 60 dias para protocolo SERMIG (se usada para vínculo/filiação)',
    orgaoEmissor: 'Cartório de Registro Civil das Pessoas Naturais (Brasil)',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil (física ou e-Apostila)',
    ondeTraduzir: 'Dispensada no SERMIG na rota Mercosul (Decreto Nº 5.852/2006). Obrigatória tradução oficial para transcrição no Registro Civil do Chile ou vistos fora do Mercosul.',
    ordemEmissao: 'emitir_por_ultimo',
    fundamentoLegal: 'Decreto Nº 5.852/2006 (Dispensa de Tradução Mercosul) · D.S. Nº 177/2022 · Res. CNJ 228/2016 · CPC Chile Art. 345 bis',
    observacaoPratica: 'Obrigatória para dependentes filhos (todas as idades), menores de 18 anos e para inscrição de atos civis no Chile. Solicite 2ª via recente para evitar recusa por antiguidade.',
    destinadoA: 'ambos',
  },
  {
    id: 'doc_certidao_casamento_auc',
    nome: 'Certidão de Casamento ou Escritura Pública de União Estável',
    nomeCurto: 'Casamento / União Estável',
    categoria: 'civis_familiares',
    categoriaCaseDoc: 'Familiares',
    finalidade: 'ambos',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'dispensada_mercosul',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 60,
    validadeResumo: 'Até 60 dias na data do protocolo SERMIG',
    orgaoEmissor: 'Cartório de Registro Civil ou Tabelionato de Notas (Brasil)',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil',
    ondeTraduzir: 'Dispensada para imigração Mercosul (Decreto Nº 5.852/2006), porém exigida tradução oficial para Reunificação Familiar (Subcat. 01) quando solicitada ou inscrição no Registro Civil do Chile.',
    ordemEmissao: 'emitir_por_ultimo',
    fundamentoLegal: 'Ley Nº 21.325 Art. 74 · D.S. Nº 177/2022 · Decreto Nº 5.852/2006 · Res. CNJ 228/2016',
    observacaoPratica: 'Atenção: o Chile exige união estável formalizada por escritura pública ou registro civil equivalente ao Acuerdo de Unión Civil (AUC); declarações particulares simples não bastam para o SERMIG.',
    destinadoA: 'ambos',
  },
  {
    id: 'doc_sentenca_divorcio',
    nome: 'Certidão de Casamento com Averbação de Divórcio / Sentença Judicial',
    nomeCurto: 'Averbação / Sentença de Divórcio',
    categoria: 'civis_familiares',
    categoriaCaseDoc: 'Familiares',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'obrigatoria_oficial',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 90,
    validadeResumo: 'Certidão atualizada (ideal até 90 dias)',
    orgaoEmissor: 'Cartório Civil / Tribunal de Justiça (Brasil)',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil',
    ondeTraduzir: 'Tradução Oficial obrigatória (MINREL Chile ou Tradutor Juramentado apostilado) para efeitos civis ou novo casamento/AUC no Chile',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'CPC Chile Arts. 242–245 (Exequátur) e 345 bis · Res. CNJ 228/2016',
    observacaoPratica: 'Importante se houve mudança de sobrenome em documentos/diplomas ou se pretende contrair matrimônio/AUC no Chile.',
    destinadoA: 'titular',
  },
  {
    id: 'doc_autorizacao_menor_guarda',
    nome: 'Autorização de Viagem e Residência para Menor / Sentença de Guarda Unilateral',
    nomeCurto: 'Autorização / Guarda de Menor',
    categoria: 'civis_familiares',
    categoriaCaseDoc: 'Familiares',
    finalidade: 'sermig_visto',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'dispensada_mercosul',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 90,
    validadeResumo: 'Conforme prazo expresso na autorização (ideal emissão recente)',
    orgaoEmissor: 'Tabelionato de Notas (Escritura Pública / Firma por Autenticidade) ou Juiz da Vara de Família',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil (obrigatório para validade perante o SERMIG)',
    ondeTraduzir: 'Dispensada no SERMIG na rota Mercosul (Decreto 5.852/2006), porém altamente recomendada tradução oficial quando envolver sentença judicial extensa ou controle fronteiriço.',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'Ley Nº 21.325 Arts. 28 e 74 · D.S. Nº 177/2022 · ECA Brasil Arts. 83–85 · Res. CNJ 228/2016',
    observacaoPratica: 'Obrigatória sempre que menor de 18 anos viajar ou solicitar residência no Chile acompanhado de apenas um dos genitores (deve autorizar expressamente residência fixa no Chile).',
    destinadoA: 'dependente',
  },
  {
    id: 'doc_procuracao_publica',
    nome: 'Procuração Pública (para bancos, imóveis, cartórios ou processos no Brasil)',
    nomeCurto: 'Procuração Pública',
    categoria: 'civis_familiares',
    categoriaCaseDoc: 'Identidade',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'recomendada',
    exigeTraducaoMercosul: 'nao_exigida',
    exigeTraducaoOutrasRotas: 'nao_exigida',
    validadeDias: 0,
    validadeResumo: 'Conforme prazo definido na escritura',
    orgaoEmissor: 'Tabelionato de Notas no Brasil (ou Consulado do Brasil no Chile)',
    ondeApostilar: 'Não exige apostila se for usada apenas no Brasil; exige Apostila CNJ + tradução oficial apenas se for produzir efeitos perante órgãos no Chile',
    ondeTraduzir: 'Não exige tradução para uso no Brasil. Exige tradução oficial apenas para uso no Chile.',
    ordemEmissao: 'emitir_primeiro',
    fundamentoLegal: 'Código Civil brasileiro Arts. 653–691 · CPC Chile Art. 345 bis (quando usada no Chile)',
    observacaoPratica: 'Deixar uma procuração pública para pessoa de confiança no Brasil facilita emitir 2ª via de certidões, resolver pendências bancárias, Receita Federal e cartórios à distância.',
    destinadoA: 'titular',
  },

  // 4. FINANCEIROS & PREVIDENCIÁRIOS
  {
    id: 'doc_irpf_receita',
    nome: 'Declaração de Imposto de Renda (IRPF) & Recibo de Entrega (Receita Federal)',
    nomeCurto: 'Imposto de Renda (IRPF)',
    categoria: 'financeiros_previdenciarios',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'ambos',
    exigeApostila: 'recomendada',
    exigeTraducaoMercosul: 'recomendada_chile',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 0,
    validadeResumo: 'Últimos 1 a 2 exercícios fiscais',
    orgaoEmissor: 'Receita Federal do Brasil (e-CAC / Gov.br)',
    ondeApostilar: 'Cartório credenciado CNJ (obrigatória se anexada a visto de Investidor Subcat. 13, Rentista Subcat. 11 ou comprovação de origem de capital em bancos chilenos)',
    ondeTraduzir: 'Obrigatória tradução oficial para Subcategorias 11/13 (SERMIG) ou abertura de conta/financiamento no Chile quando exigido pelo banco',
    ordemEmissao: 'emitir_primeiro',
    fundamentoLegal: 'D.S. Nº 177/2022 (Subcats. 11 e 13) · Normas UAF / SII Chile (origem de fundos)',
    observacaoPratica: 'Mesmo no Visto Mercosul (que não exige comprovação de renda), levar o IRPF ajuda a comprovar renda para aluguel (arriendo) e abertura de conta bancária no Chile.',
    destinadoA: 'titular',
  },
  {
    id: 'doc_extratos_origem_capital',
    nome: 'Extratos Bancários / Comprovante de Solvência ou Origem de Capital',
    nomeCurto: 'Extratos / Origem de Capital',
    categoria: 'financeiros_previdenciarios',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'ambos',
    exigeApostila: 'recomendada',
    exigeTraducaoMercosul: 'recomendada_chile',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 60,
    validadeResumo: 'Últimos 3 a 6 meses (validade de até 60 dias no SERMIG)',
    orgaoEmissor: 'Instituição Financeira / Corretora / Contador (DECORE)',
    ondeApostilar: 'Obrigatória Apostila CNJ se utilizado para vistos de Estudante (03), Rentista (11) ou Investidor (13)',
    ondeTraduzir: 'Obrigatória tradução oficial para processos SERMIG fora do Mercosul (03, 11, 13)',
    ordemEmissao: 'emitir_por_ultimo',
    fundamentoLegal: 'D.S. Nº 177/2022 (Subcats. 03, 11 e 13) · Convenção da Haia (Res. CNJ 228/2016)',
    observacaoPratica: 'Para Mercosul não é exigido no visto, mas é muito útil para comprovar capacidade financeira em contratos de locação no Chile.',
    destinadoA: 'titular',
  },
  {
    id: 'doc_aposentadoria_inss',
    nome: 'Carta de Concessão de Aposentadoria / Comprovante de Benefício INSS',
    nomeCurto: 'Aposentadoria / INSS',
    categoria: 'financeiros_previdenciarios',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'ambos',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'dispensada_mercosul',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 60,
    validadeResumo: 'Até 60 dias para protocolo SERMIG (Subcat. 11)',
    orgaoEmissor: 'INSS (Meu INSS) ou Regime Próprio (RPPS)',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil (comprovante oficial com código de autenticidade)',
    ondeTraduzir: 'Obrigatória tradução oficial para Visto de Aposentado/Rentista (Subcat. 11) ou benefícios previdenciários bilaterais; dispensada se usada apenas em trâmite Mercosul.',
    ordemEmissao: 'emitir_por_ultimo',
    fundamentoLegal: 'D.S. Nº 177/2022 (Subcat. 11) · Acordo de Previdência Social Brasil–Chile (Decreto Nº 6.976/2009) · Res. CNJ 228',
    observacaoPratica: 'Brasil e Chile possuem Acordo Bilateral de Previdência Social. A carta apostilada também apoia o pedido de visto de aposentado (11) e comprovação de renda no Chile.',
    destinadoA: 'titular',
  },
  {
    id: 'doc_contrato_social_cnpj',
    nome: 'Contrato Social Consolidado / Cartão CNPJ / Balanço Patrimonial',
    nomeCurto: 'Contrato Social / CNPJ',
    categoria: 'financeiros_previdenciarios',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'obrigatoria_oficial',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 90,
    validadeResumo: 'Certidão Simplificada da Junta Comercial com até 90 dias',
    orgaoEmissor: 'Junta Comercial / Receita Federal do Brasil',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil',
    ondeTraduzir: 'Tradução Oficial obrigatória para abertura de filial/SpA com sócia PJ brasileira ou Visto de Investidor (Subcat. 13)',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'D.S. Nº 177/2022 (Subcat. 13) · Normativa SII Chile / Registro de Empresas y Sociedades · Res. CNJ 228',
    observacaoPratica: 'Necessário apenas se você for investir com capital da empresa brasileira, abrir filial no Chile ou comprovar distribuição de lucros.',
    destinadoA: 'titular',
  },

  // 5. TRÂNSITO, SAÚDE & RESIDÊNCIA
  {
    id: 'doc_cnh_canje',
    nome: 'CNH Brasileira Vigente + Certidão de Prontuário / Nada Consta (DETRAN)',
    nomeCurto: 'CNH + Prontuário DETRAN',
    categoria: 'saude_transito_residencia',
    categoriaCaseDoc: 'Identidade',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'nao_exigida',
    exigeTraducaoOutrasRotas: 'recomendada_chile',
    validadeDias: 90,
    validadeResumo: 'CNH vigente + Certidão de Prontuário recente (até 90 dias)',
    orgaoEmissor: 'DETRAN estadual / SENATRAN',
    ondeApostilar: 'Apostilar a Certidão de Prontuário/Vigência da CNH em Cartório credenciado CNJ (a CNH física/digital é conferida junto com o prontuário apostilado)',
    ondeTraduzir: 'No Acordo Brasil–Chile de Canje de CNH, a validação ocorre via MTT Chile + Consulado/Apostila; algumas municipalidades pedem tradução simples ou oficial do prontuário.',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'Acordo de Reconhecimento Recíproco de CNH Brasil–Chile (Decreto Nº 9.313/2018 Brasil · D.S. Nº 192/2017 Chile) · Res. CNJ 228/2016',
    observacaoPratica: 'A troca (canje) da CNH brasileira pela Licencia de Conducir chilena só pode ser solicitada após obter a Cédula de Identidade (RUT) no Chile e exige CNH válida (não provisória/PPD) + prontuário apostilado.',
    destinadoA: 'titular',
  },
  {
    id: 'doc_vacinacao_saude',
    nome: 'Carteira de Vacinação / Laudo Médico ou Receita de Medicação Contínua',
    nomeCurto: 'Carteira de Vacinação / Laudo',
    categoria: 'saude_transito_residencia',
    categoriaCaseDoc: 'Identidade',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'nao_exigida',
    exigeTraducaoMercosul: 'nao_exigida',
    exigeTraducaoOutrasRotas: 'recomendada_chile',
    validadeDias: 0,
    validadeResumo: 'Atualizada antes do embarque (receitas: até 30 dias)',
    orgaoEmissor: 'Posto de Saúde / Conecte SUS / Médico assistente',
    ondeApostilar: 'Não exige Apostila de Haia para uso médico comum ou matrícula escolar (exige apenas se for laudo para Visto de Tratamento Médico Subcat. 10 emitido fora do Chile)',
    ondeTraduzir: 'Não exige tradução juramentada para vacinação infantil/adulto; para medicação controlada ou histórico clínico complexo, levar resumo médico em espanhol ajuda no atendimento no Chile.',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'Normas MINSAL Chile · D.S. Nº 177/2022 (Subcat. 10 para tratamento médico)',
    observacaoPratica: 'Indispensável para crianças em idade escolar (esquema vacinal conferido no Chile) e para quem faz uso de medicamentos contínuos (levar receita em nome genérico/DCB).',
    destinadoA: 'ambos',
  },
  {
    id: 'doc_antecedentes_terceiro_pais',
    nome: 'Certidão de Antecedentes Criminais de Terceiro País (residência > 1 ano nos últimos 5 anos)',
    nomeCurto: 'Antecedentes de 3º País',
    categoria: 'saude_transito_residencia',
    categoriaCaseDoc: 'Antecedentes',
    finalidade: 'sermig_visto',
    exigeApostila: 'obrigatoria',
    exigeTraducaoMercosul: 'obrigatoria_oficial',
    exigeTraducaoOutrasRotas: 'obrigatoria_oficial',
    validadeDias: 60,
    validadeResumo: 'Máximo 60 dias na data do protocolo SERMIG (ou validade menor do país emissor)',
    orgaoEmissor: 'Polícia Federal / Ministério da Justiça do país onde residiu',
    ondeApostilar: 'Autoridade competente de Apostila da Haia no PRÓPRIO país emissor (ou legalização consular chilena se o país não for signatário da Haia)',
    ondeTraduzir: 'Tradução Oficial obrigatória ao espanhol se o documento não estiver em espanhol ou abrangido por acordo de dispensa (ex.: documentos em inglês/francês/alemão/italiano SEMPRE exigem tradução)',
    ordemEmissao: 'emitir_primeiro',
    fundamentoLegal: 'Ley Nº 21.325 · Decreto Supremo Nº 177/2022 · CPC Chile Arts. 345 e 345 bis',
    observacaoPratica: 'Ponto mais crítico de prazo: antecedentes de países como EUA (FBI), Portugal, Espanha ou Reino Unido podem levar 30 a 90 dias para emissão e apostilamento — planeje com prioridade máxima.',
    destinadoA: 'ambos',
  },
  {
    id: 'doc_saida_definitiva_fiscal',
    nome: 'Comunicação de Saída Definitiva do País / Certidão de Residência Fiscal',
    nomeCurto: 'Saída Definitiva (Receita)',
    categoria: 'saude_transito_residencia',
    categoriaCaseDoc: 'Profissional/Financeiro',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'nao_exigida',
    exigeTraducaoMercosul: 'nao_exigida',
    exigeTraducaoOutrasRotas: 'nao_exigida',
    validadeDias: 0,
    validadeResumo: 'Prazo legal: até o último dia de fevereiro do ano seguinte à saída',
    orgaoEmissor: 'Receita Federal do Brasil (Meu Imposto de Renda)',
    ondeApostilar: 'Não exige Apostila (ato fiscal interno brasileiro; exige apostila apenas se você solicitar Atestado de Residência Fiscal para aplicar o Acordo de Bitributação Brasil–Chile no SII)',
    ondeTraduzir: 'Não exige tradução para entrega à Receita Federal do Brasil.',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'IN RFB Nº 208/2002 · Convenção para Evitar Dupla Tributação Brasil–Chile (Decreto Nº 4.852/2003)',
    observacaoPratica: 'Brasil e Chile possuem acordo para evitar bitributação. Consulte um contador parceiro antes de formalizar a Saída Definitiva (impacta contas bancárias e investimentos no Brasil).',
    destinadoA: 'titular',
  },
];

export const DOCUMENT_CATALOG_BY_ID: Record<string, DocumentCatalogDefinition> =
  Object.fromEntries(DOCUMENT_LEGALIZATION_CATALOG.map((item) => [item.id, item]));

export function getSuggestedExtraDocumentIds(answers: Partial<DiagnosticAnswers>): string[] {
  const suggestions = new Set<string>();

  if (
    answers.escolaridadeNivel === 'superior' ||
    answers.escolaridadeNivel === 'pos_mestrado_doutorado'
  ) {
    suggestions.add('doc_diploma_universitario');
    suggestions.add('doc_historico_ementa_superior');
  } else if (answers.escolaridadeNivel === 'medio_tecnico') {
    suggestions.add('doc_certificado_tecnico_curso');
  }

  if (answers.objetivo === 'estudar') {
    suggestions.add('doc_diploma_universitario');
    suggestions.add('doc_historico_ementa_superior');
  }

  if (answers.objetivo === 'aposentado_renda') {
    suggestions.add('doc_aposentadoria_inss');
    suggestions.add('doc_irpf_receita');
  }

  if (answers.objetivo === 'empreender_investir' || answers.modalidadeTrabalho === 'autonomo_empresa') {
    suggestions.add('doc_irpf_receita');
    suggestions.add('doc_contrato_social_cnpj');
    suggestions.add('doc_extratos_origem_capital');
  }

  if (answers.objetivo === 'trabalho_formal' || answers.modalidadeTrabalho === 'emprego_chile') {
    suggestions.add('doc_carta_experiencia_contrato');
  }

  if (answers.morouOutroPaisUltimos5Anos === true) {
    suggestions.add('doc_antecedentes_terceiro_pais');
  }

  if (answers.familiaAcompanhante === true) {
    suggestions.add('doc_certidao_nascimento');
    suggestions.add('doc_certidao_casamento_auc');
    const hasMinor = (answers.pessoasFamilia || []).some(
      (p) => p.papel === 'Dependente' && typeof p.idade === 'number' && p.idade < 18,
    );
    if (hasMinor || answers.composicaoFamiliar === 'familia_com_filhos') {
      suggestions.add('doc_historico_escolar_basico');
      suggestions.add('doc_vacinacao_saude');
      const oneParent = (answers.pessoasFamilia || []).some(
        (p) => p.papel === 'Dependente' && p.viajaComAmbosOsPais === false,
      );
      if (oneParent) {
        suggestions.add('doc_autorizacao_menor_guarda');
      }
    }
  }

  // CNH é útil para quase todo adulto em mudança
  suggestions.add('doc_cnh_canje');

  return Array.from(suggestions);
}

/**
 * Classifica um documento informado em texto livre pelo usuário/consultor para inferir
 * orientações conservadoras de Apostila de Haia e Tradução alinhadas à base legal.
 */
function inferCustomDocumentRules(
  rawName: string,
  isMercosulRoute: boolean,
): Pick<
  EvaluatedDocumentLegalizationItem,
  | 'categoria'
  | 'finalidade'
  | 'exigeApostila'
  | 'exigeTraducao'
  | 'validadeDias'
  | 'validadeResumo'
  | 'orgaoEmissor'
  | 'ondeApostilar'
  | 'ondeTraduzir'
  | 'ordemEmissao'
  | 'fundamentoLegal'
  | 'observacaoPratica'
> {
  const norm = rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (/diploma|graduac|mestr|doutor|pos|faculdade|historico|ementa|certificad|curso/.test(norm)) {
    return {
      categoria: 'academicos',
      finalidade: 'revalidacao_academica',
      exigeApostila: 'obrigatoria',
      exigeTraducao: 'obrigatoria_oficial',
      validadeDias: 0,
      validadeResumo: 'Sem validade fixa',
      orgaoEmissor: 'Instituição de Ensino / Órgão Emissor',
      ondeApostilar: 'Cartório credenciado CNJ no Brasil (com assinatura reconhecida ou validação digital)',
      ondeTraduzir: 'Tradução Oficial no MINREL (Chile) ou Tradutor Juramentado (apostilado)',
      ordemEmissao: 'emitir_primeiro',
      fundamentoLegal: 'Convenção da Haia (Res. CNJ 228/2016) · CPC Chile Arts. 345/345 bis · DFL Nº 3/2006 (Revalidação)',
      observacaoPratica: 'Documentos acadêmicos destinados a revalidação ou exercício profissional no Chile exigem Apostila de Haia no Brasil e tradução oficial ao espanhol.',
    };
  }

  if (/certid|casamento|nasc|divorc|obito|uniao|guarda|sentenc|procurac/.test(norm)) {
    return {
      categoria: 'civis_familiares',
      finalidade: 'ambos',
      exigeApostila: 'obrigatoria',
      exigeTraducao: isMercosulRoute ? 'dispensada_mercosul' : 'obrigatoria_oficial',
      validadeDias: 60,
      validadeResumo: 'Ideal emissão recente (até 60 dias para o SERMIG)',
      orgaoEmissor: 'Cartório Civil / Tabelionato / Tribunal',
      ondeApostilar: 'Cartório credenciado CNJ no Brasil',
      ondeTraduzir: isMercosulRoute
        ? 'Dispensada no SERMIG pelo Decreto Nº 5.852/2006; exige tradução oficial para registro civil ou uso judicial no Chile.'
        : 'Tradução oficial obrigatória (Tradutor Juramentado apostilado ou MINREL Chile).',
      ordemEmissao: 'emitir_por_ultimo',
      fundamentoLegal: 'Decreto Nº 5.852/2006 · Res. CNJ 228/2016 · CPC Chile Arts. 345 e 345 bis',
      observacaoPratica: 'Documentos públicos civis brasileiros precisam de 2ª via legível e Apostila de Haia para produzir efeitos no Chile.',
    };
  }

  if (/anteced|policia|criminal|fbi|interpol/.test(norm)) {
    return {
      categoria: 'saude_transito_residencia',
      finalidade: 'sermig_visto',
      exigeApostila: 'obrigatoria',
      exigeTraducao: /pf|federal|brasil/.test(norm) && isMercosulRoute ? 'dispensada_mercosul' : 'obrigatoria_oficial',
      validadeDias: 60,
      validadeResumo: 'Máximo 60 dias na data do protocolo SERMIG',
      orgaoEmissor: 'Polícia Federal / Autoridade Policial do país emissor',
      ondeApostilar: 'Cartório CNJ (Brasil) ou autoridade de Haia do país emissor',
      ondeTraduzir: /pf|federal|brasil/.test(norm) && isMercosulRoute
        ? 'Dispensada para Antecedentes PF Brasil no Mercosul (Decreto Nº 5.852/2006).'
        : 'Tradução oficial obrigatória se emitido em idioma distinto do espanhol.',
      ordemEmissao: 'emitir_por_ultimo',
      fundamentoLegal: 'Ley Nº 21.325 · Decreto Supremo Nº 177/2022 · Res. CNJ 228/2016',
      observacaoPratica: 'Validade estrita de 60 dias para protocolo no SERMIG — emitir apenas após conferir os demais documentos.',
    };
  }

  if (/irpf|imposto|renda|banco|extrato|inss|aposent|cnpj|balanc|contrato social/.test(norm)) {
    return {
      categoria: 'financeiros_previdenciarios',
      finalidade: 'ambos',
      exigeApostila: 'recomendada',
      exigeTraducao: isMercosulRoute ? 'recomendada_chile' : 'obrigatoria_oficial',
      validadeDias: 60,
      validadeResumo: 'Recente (30 a 90 dias conforme órgão)',
      orgaoEmissor: 'Receita Federal / Banco / INSS / Junta Comercial',
      ondeApostilar: 'Cartório credenciado CNJ (obrigatória se protocolado no SERMIG fora do Mercosul)',
      ondeTraduzir: 'Tradução oficial exigida para vistos que comprovam renda/investimento (03, 11, 13) ou exigência bancária no Chile.',
      ordemEmissao: 'emitir_intermediario',
      fundamentoLegal: 'D.S. Nº 177/2022 · CPC Chile Art. 345 bis',
      observacaoPratica: 'Valide com o consultor se o documento integrará o dossiê SERMIG ou será usado apenas em bancos/locação no Chile.',
    };
  }

  return {
    categoria: 'profissionais',
    finalidade: 'vida_pratica_chile',
    exigeApostila: 'recomendada',
    exigeTraducao: 'recomendada_chile',
    validadeDias: 0,
    validadeResumo: 'Validar prazo com consultor conforme órgão receptor',
    orgaoEmissor: 'Órgão emissor no Brasil',
    ondeApostilar: 'Cartório credenciado CNJ no Brasil (se documento público ou com firma reconhecida)',
    ondeTraduzir: 'Tradução Oficial (MINREL Chile ou Tradutor Juramentado) caso exigido por órgão público chileno',
    ordemEmissao: 'emitir_intermediario',
    fundamentoLegal: 'Convenção da Haia (Res. CNJ 228/2016) · CPC Chile Arts. 345 e 345 bis · Decreto Nº 5.852/2006',
    observacaoPratica: 'Item personalizado registrado para conferência técnica na consultoria — avaliaremos se exige apostilamento e tradução conforme o órgão destinatário no Chile.',
  };
}

export function evaluateDocumentLegalizationPlan(params: {
  selectedDocIds?: string[];
  customDocumentsText?: string;
  clientPlanItems?: ClientExtraDocumentPlanItem[];
  isMercosulRoute: boolean;
  answers?: Partial<DiagnosticAnswers>;
}): DocumentLegalizationPlanSummary {
  const {
    selectedDocIds = [],
    customDocumentsText = '',
    clientPlanItems = [],
    isMercosulRoute,
    answers,
  } = params;

  const itens: EvaluatedDocumentLegalizationItem[] = [];
  const seenKeys = new Set<string>();

  const pushCatalogItem = (
    def: DocumentCatalogDefinition,
    overrides?: { id?: string; pessoa?: string; statusPreparo?: ClientExtraDocumentStatus; observacoes?: string },
  ) => {
    const pessoa = overrides?.pessoa || 'Titular';
    const dedupeKey = `${def.id}::${pessoa.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    const exigeTraducao = isMercosulRoute ? def.exigeTraducaoMercosul : def.exigeTraducaoOutrasRotas;
    itens.push({
      id: overrides?.id || def.id,
      catalogId: def.id,
      nome: def.nome,
      categoria: def.categoria,
      categoriaLabel: EXTRA_DOCUMENT_CATEGORY_LABELS[def.categoria],
      finalidade: def.finalidade,
      finalidadeLabel: DOCUMENT_PURPOSE_LABELS[def.finalidade],
      pessoa,
      exigeApostila: def.exigeApostila,
      apostilaLabel: APOSTILLE_LABELS[def.exigeApostila],
      exigeTraducao,
      traducaoLabel: TRANSLATION_LABELS[exigeTraducao],
      validadeDias: def.validadeDias,
      validadeResumo: def.validadeResumo,
      orgaoEmissor: def.orgaoEmissor,
      ondeApostilar: def.ondeApostilar,
      ondeTraduzir: def.ondeTraduzir,
      ordemEmissao: def.ordemEmissao,
      ordemEmissaoLabel: EMISSION_ORDER_LABELS[def.ordemEmissao],
      fundamentoLegal: def.fundamentoLegal,
      observacaoPratica: overrides?.observacoes?.trim()
        ? `${def.observacaoPratica} Obs.: ${overrides.observacoes.trim()}`
        : def.observacaoPratica,
      isCustom: false,
      statusPreparo: overrides?.statusPreparo,
    });
  };

  // 1. Itens persistidos na ficha do cliente (ClientExtraDocumentPlanItem)
  for (const planItem of clientPlanItems) {
    if (!planItem) continue;
    const safeNome = typeof planItem.nomeDocumento === 'string' ? planItem.nomeDocumento.trim() : '';
    if (planItem.catalogId && DOCUMENT_CATALOG_BY_ID[planItem.catalogId]) {
      pushCatalogItem(DOCUMENT_CATALOG_BY_ID[planItem.catalogId], {
        id: planItem.id,
        pessoa: planItem.pessoa || 'Titular',
        statusPreparo: planItem.statusPreparo,
        observacoes: planItem.observacoes,
      });
    } else if (safeNome) {
      const pessoa = planItem.pessoa || 'Titular';
      const dedupeKey = `custom::${safeNome.toLowerCase()}::${pessoa.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const inferred = inferCustomDocumentRules(safeNome, isMercosulRoute);
      const resolvedCat =
        planItem.categoria && EXTRA_DOCUMENT_CATEGORY_LABELS[planItem.categoria]
          ? planItem.categoria
          : inferred.categoria;
      const resolvedFin =
        planItem.finalidade && DOCUMENT_PURPOSE_LABELS[planItem.finalidade]
          ? planItem.finalidade
          : inferred.finalidade;
      itens.push({
        id: planItem.id,
        nome: safeNome,
        categoria: resolvedCat,
        categoriaLabel: EXTRA_DOCUMENT_CATEGORY_LABELS[resolvedCat],
        finalidade: resolvedFin,
        finalidadeLabel: DOCUMENT_PURPOSE_LABELS[resolvedFin],
        pessoa,
        exigeApostila: inferred.exigeApostila,
        apostilaLabel: APOSTILLE_LABELS[inferred.exigeApostila],
        exigeTraducao: inferred.exigeTraducao,
        traducaoLabel: TRANSLATION_LABELS[inferred.exigeTraducao],
        validadeDias: inferred.validadeDias,
        validadeResumo: inferred.validadeResumo,
        orgaoEmissor: inferred.orgaoEmissor,
        ondeApostilar: inferred.ondeApostilar,
        ondeTraduzir: inferred.ondeTraduzir,
        ordemEmissao: inferred.ordemEmissao,
        ordemEmissaoLabel: EMISSION_ORDER_LABELS[inferred.ordemEmissao],
        fundamentoLegal: inferred.fundamentoLegal,
        observacaoPratica: planItem.observacoes?.trim()
          ? `${inferred.observacaoPratica} Obs.: ${planItem.observacoes.trim()}`
          : inferred.observacaoPratica,
        isCustom: true,
        statusPreparo: planItem.statusPreparo,
      });
    }
  }

  // 2. IDs selecionados no diagnóstico
  for (const id of selectedDocIds) {
    const def = DOCUMENT_CATALOG_BY_ID[id];
    if (def) {
      pushCatalogItem(def);
    }
  }

  // 3. Documentos extras em texto livre separados por vírgula, ponto e vírgula ou quebra de linha
  if (customDocumentsText.trim()) {
    const tokens = customDocumentsText
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
      .slice(0, 12);
    tokens.forEach((rawName, idx) => {
      const dedupeKey = `custom::${rawName.toLowerCase()}::titular`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      const inferred = inferCustomDocumentRules(rawName, isMercosulRoute);
      itens.push({
        id: `custom_doc_${idx + 1}`,
        nome: rawName,
        categoria: inferred.categoria,
        categoriaLabel: EXTRA_DOCUMENT_CATEGORY_LABELS[inferred.categoria],
        finalidade: inferred.finalidade,
        finalidadeLabel: DOCUMENT_PURPOSE_LABELS[inferred.finalidade],
        pessoa: 'Titular',
        exigeApostila: inferred.exigeApostila,
        apostilaLabel: APOSTILLE_LABELS[inferred.exigeApostila],
        exigeTraducao: inferred.exigeTraducao,
        traducaoLabel: TRANSLATION_LABELS[inferred.exigeTraducao],
        validadeDias: inferred.validadeDias,
        validadeResumo: inferred.validadeResumo,
        orgaoEmissor: inferred.orgaoEmissor,
        ondeApostilar: inferred.ondeApostilar,
        ondeTraduzir: inferred.ondeTraduzir,
        ordemEmissao: inferred.ordemEmissao,
        ordemEmissaoLabel: EMISSION_ORDER_LABELS[inferred.ordemEmissao],
        fundamentoLegal: inferred.fundamentoLegal,
        observacaoPratica: inferred.observacaoPratica,
        isCustom: true,
      });
    });
  }

  // Ordenar por prioridade prática de emissão: emitir_primeiro -> emitir_intermediario -> emitir_por_ultimo
  const orderWeight: Record<DocumentCatalogDefinition['ordemEmissao'], number> = {
    emitir_primeiro: 1,
    emitir_intermediario: 2,
    emitir_por_ultimo: 3,
  };
  itens.sort((a, b) => orderWeight[a.ordemEmissao] - orderWeight[b.ordemEmissao] || a.nome.localeCompare(b.nome));

  const totalApostilaObrigatoria = itens.filter((i) => i.exigeApostila === 'obrigatoria').length;
  const totalApostilaRecomendada = itens.filter((i) => i.exigeApostila === 'recomendada').length;
  const totalTraducaoObrigatoria = itens.filter((i) => i.exigeTraducao === 'obrigatoria_oficial').length;
  const totalDispensadosTraducaoMercosul = itens.filter((i) => i.exigeTraducao === 'dispensada_mercosul').length;
  const totalValidadeCurta60d = itens.filter((i) => i.validadeDias > 0 && i.validadeDias <= 60).length;

  const alertasPraticos: string[] = [];
  if (itens.some((i) => i.catalogId === 'doc_diploma_universitario' || i.catalogId === 'doc_historico_ementa_superior')) {
    alertasPraticos.push(
      'Diplomas e históricos universitários: a dispensa de tradução do Decreto Nº 5.852/2006 NÃO se aplica à revalidação acadêmica no Chile — providencie Apostila de Haia (CNJ) ainda no Brasil e tradução oficial ao espanhol.',
    );
  }
  if (itens.some((i) => i.catalogId === 'doc_cnh_canje')) {
    alertasPraticos.push(
      'CNH (Canje Brasil–Chile · Decreto Nº 9.313/2018): leve a CNH definitiva vigente e o Prontuário/Certidão do DETRAN apostilado; a troca pela licença chilena ocorre após emitir a Cédula (RUT).',
    );
  }
  if (itens.some((i) => i.catalogId === 'doc_antecedentes_terceiro_pais')) {
    alertasPraticos.push(
      'Antecedentes de terceiros países (D.S. Nº 177/2022): devem ser apostilados/legalizados no país emissor e traduzidos oficialmente ao espanhol (validade máxima de 60 dias no SERMIG).',
    );
  }
  if (totalValidadeCurta60d > 0) {
    alertasPraticos.push(
      `${totalValidadeCurta60d} documento(s) selecionado(s) possuem janela curta de até 60 dias para o SERMIG — emita primeiro diplomas, históricos e documentos sem vencimento e deixe certidões de 60 dias para a reta final.`,
    );
  }

  const resumoLegalTraducao = isMercosulRoute
    ? 'Rota Mercosul (Decreto Nº 5.852/2006): documentos administrativos/civis brasileiros em português para o protocolo migratório no SERMIG são dispensados de tradução, mas EXIGEM Apostila de Haia (Res. CNJ 228 / CPC Chile Art. 345 bis). Para diplomas (revalidação na Universidad de Chile/MINEDUC), conselhos de classe e atos notariais no Chile, a tradução oficial continua obrigatória.'
    : 'Rotas fora do Acordo Mercosul: documentos emitidos no Brasil em português exigem Apostila de Haia (Res. CNJ 228 / CPC Chile Art. 345 bis) e, em regra, Tradução Oficial ao espanhol (Tradutor Juramentado apostilado ou MINREL Chile), salvo dispensa expressa do órgão receptor.';

  return {
    itens,
    totalDocumentos: itens.length,
    totalApostilaObrigatoria,
    totalApostilaRecomendada,
    totalTraducaoObrigatoria,
    totalDispensadosTraducaoMercosul,
    totalValidadeCurta60d,
    alertasPraticos,
    resumoLegalTraducao,
    sugestoesAutomaticasIds: answers ? getSuggestedExtraDocumentIds(answers) : [],
  };
}

/**
 * Avalia diretamente a lista salva em Client.documentosExtrasPlanejados para relatórios, PDFs e painéis.
 */
export function evaluateClientExtraDocumentsPlan(
  clientPlanItems: ClientExtraDocumentPlanItem[],
  isMercosulRoute: boolean,
): DocumentLegalizationPlanSummary {
  return evaluateDocumentLegalizationPlan({
    clientPlanItems,
    isMercosulRoute,
  });
}

/**
 * Converte seleções do diagnóstico em registros iniciais para Client.documentosExtrasPlanejados.
 */
export function buildClientExtraDocumentsFromDiagnostic(
  answers: Partial<DiagnosticAnswers>,
): ClientExtraDocumentPlanItem[] {
  const result: ClientExtraDocumentPlanItem[] = [];
  const now = new Date().toISOString();
  const seen = new Set<string>();

  for (const catalogId of answers.documentosComplementares || []) {
    const def = DOCUMENT_CATALOG_BY_ID[catalogId];
    if (!def || seen.has(catalogId)) continue;
    seen.add(catalogId);
    result.push({
      id: `ext_${catalogId}`,
      catalogId,
      nomeDocumento: def.nome,
      categoria: def.categoria,
      pessoa: 'Titular',
      finalidade: def.finalidade,
      statusPreparo: 'planejado',
      updatedAt: now,
    });
  }

  if (answers.outrosDocumentosDescricao?.trim()) {
    const tokens = answers.outrosDocumentosDescricao
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
      .slice(0, 12);
    tokens.forEach((rawName, idx) => {
      const key = rawName.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const inferred = inferCustomDocumentRules(rawName, true);
      result.push({
        id: `ext_custom_${idx + 1}`,
        nomeDocumento: rawName,
        categoria: inferred.categoria,
        pessoa: 'Titular',
        finalidade: inferred.finalidade,
        statusPreparo: 'planejado',
        updatedAt: now,
      });
    });
  }

  return result;
}

/**
 * Gera registros CaseDocument faltantes a partir do plano de documentos complementares
 * do cliente, evitando duplicatas no checklist do processo.
 */
export function buildMissingExtraCaseDocuments(params: {
  caseId: string;
  clientId: string;
  evaluatedItems: EvaluatedDocumentLegalizationItem[];
  existingCaseDocs: CaseDocument[];
  makeDocId: () => string;
}): CaseDocument[] {
  const { caseId, clientId, evaluatedItems, existingCaseDocs, makeDocId } = params;

  const normalizeName = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const existingKeys = new Set(
    existingCaseDocs
      .filter((d) => d.caseId === caseId)
      .map((d) => `${normalizeName(d.pessoa)}::${normalizeName(d.nomeDocumento)}`),
  );

  const created: CaseDocument[] = [];
  let ordemBase = existingCaseDocs.filter((d) => d.caseId === caseId).length + 1;

  for (const item of evaluatedItems) {
    const key = `${normalizeName(item.pessoa)}::${normalizeName(item.nome)}`;
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);

    const catalogDef = item.catalogId ? DOCUMENT_CATALOG_BY_ID[item.catalogId] : undefined;
    const exigeApostilaBool = item.exigeApostila === 'obrigatoria';
    const exigeTraducaoBool = item.exigeTraducao === 'obrigatoria_oficial';

    created.push({
      id: makeDocId(),
      caseId,
      clientId,
      pessoa: item.pessoa || 'Titular',
      nomeDocumento: item.nome,
      categoriaDoc: catalogDef?.categoriaCaseDoc || 'Profissional/Financeiro',
      etapaEsteira: '1 Aguardando Envio',
      ordemEmissao: ordemBase++,
      status: 'Pendente',
      validadeDias: item.validadeDias,
      orgaoEmissor: item.orgaoEmissor,
      apostilado: item.statusPreparo === 'apostilado' || item.statusPreparo === 'traduzido' || item.statusPreparo === 'pronto',
      traduzido: item.statusPreparo === 'traduzido' || item.statusPreparo === 'pronto',
      exigeApostila: exigeApostilaBool,
      exigeTraducao: exigeTraducaoBool,
      obrigatorio: item.finalidade === 'sermig_visto',
      peso: item.finalidade === 'sermig_visto' ? 4 : 2,
      observacoes: `${item.apostilaLabel} · ${item.traducaoLabel} · Base legal: ${item.fundamentoLegal}. ${item.observacaoPratica}`,
      versao: 1,
    });
  }

  return created;
}
