export type UserRole = 'admin' | 'consultor' | 'assistente' | 'cliente';
export type UserStatus = 'ativo' | 'pendente' | 'inativo';
export type CurrencyCode = 'BRL' | 'CLP' | 'USD';
export type ConsultancyModality = 'diagnostico_gratuito' | 'orientativa' | 'completa';
export type PaidConsultancyModality = 'orientativa' | 'completa';
export type FontChoice =
  | 'Plus Jakarta Sans'
  | 'DM Sans'
  | 'Manrope'
  | 'Public Sans'
  | 'Montserrat'
  | 'Merriweather'
  | 'Inter';
export type DisplayFontChoice =
  | 'Plus Jakarta Sans'
  | 'Outfit'
  | 'Manrope'
  | 'Playfair Display'
  | 'Montserrat';

export interface NavLinkConfig {
  path: string;
  label: string;
  visivel: boolean;
}

export interface SiteLayoutConfig {
  logoAlturaPx?: number;
  mostrarNomeComLogo?: boolean;
  raioBordas?: 'sharp' | 'editorial' | 'arredondado';
  densidadeSecoes?: 'compacta' | 'equilibrada' | 'ampla';
  estiloCabecalho?: 'sticky_vidro' | 'solido' | 'minimal';
  textoCtaCabecalho?: string;
  destinoCtaCabecalho?: string;
  mostrarBotaoWhatsappFlutuante?: boolean;
  mostrarBarraCtaMobile?: boolean;
  rodapeSubtitulo?: string;
  rodapeCopyright?: string;
  linksNavegacao?: NavLinkConfig[];
}

export interface MediaAsset {
  id: string;
  nome: string;
  categoria: 'logo' | 'favicon' | 'banner' | 'equipe' | 'geral';
  mimeType: string;
  url: string;
  largura?: number;
  altura?: number;
  tamanhoBytes: number;
  uploadedBy?: string;
  createdAt: string;
}

export type AuthProviderKind = 'google' | 'password' | 'other';

export interface UserProfile {
  uid: string;
  nome: string;
  email: string;
  fotoUrl?: string;
  role: UserRole;
  status: UserStatus;
  clientId?: string;
  authProvider?: AuthProviderKind;
  lastLoginAt?: string;
  whatsapp?: string;
  cpf?: string;
  dataNascimento?: string;
  estadoCivil?: string;
  nacionalidade?: string;
  naturalidade?: string;
  profissao?: string;
  escolaridade?: string;
  enderecoCompleto?: string;
  passaporteNumero?: string;
  passaporteValidade?: string;
  preferenciaContato?: 'WhatsApp' | 'E-mail' | 'Ligação' | '';
  contatoEmergencia?: string;
  objetivoChile?: string;
  dataPrevistaMudanca?: string;
  quemSomosBio?: string;
  quemSomosFormacao?: string;
  quemSomosExperiencia?: string;
  quemSomosMissao?: string;
  quemSomosCredenciais?: string;
  quemSomosFotoUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type PresenceDeviceType = 'desktop' | 'mobile' | 'tablet';
export type PresencePortalStage = 'gratuito' | 'pendente_liberacao' | 'contratado' | 'staff';

export interface UserPresence {
  uid: string;
  nome: string;
  email: string;
  role: UserRole;
  authProvider?: AuthProviderKind;
  clientId?: string;
  online: boolean;
  inClientPortal: boolean;
  portalStage?: PresencePortalStage;
  currentPath: string;
  currentSection: string;
  deviceType: PresenceDeviceType;
  lastSeenAt: string;
  lastSeenMs: number;
  sessionStartedAt: string;
  updatedAt: string;
}

export interface CustosPadrao {
  taxaSermigMercosulUsd?: number;
  taxaSermigTemporalUsd?: number;
  taxaSermigDefinitivaUsd?: number;
  apostilaCnjBrl?: number;
  traducaoJuramentadaBrl?: number;
  cedulaIdentidadeClp?: number;
  observacao?: string;
  atualizadoEm?: string;
  fonteObservacao?: string;
}

export interface EmpresaConfig {
  nome_empresa: string;
  razao_social_cnpj_rut: string;
  responsavel_tecnico: string;
  diretorTecnicoNome?: string;
  diretorTecnicoCargo?: string;
  diretorTecnicoDocumento?: string;
  diretorTecnicoEmail?: string;
  diretorTecnicoAssinaturaDataUrl?: string;
  diretorTecnicoAssinaturaMetodo?: 'desenhada' | 'tipografica';
  diretorTecnicoAssinaturaAtualizadaEm?: string;
  endereco_cidade: string;
  foro_comarca: string;
  logoUrl: string;
  logoDarkUrl?: string;
  faviconUrl?: string;
  corPrimaria: string;
  corDestaque: string;
  corFundo: string;
  corSuperficie?: string;
  corTexto?: string;
  corRodapeBg?: string;
  fontePrincipal: FontChoice;
  fonteDisplay?: DisplayFontChoice;
  layoutConfig?: SiteLayoutConfig;
  whatsapp: string;
  email: string;
  siteInstagram: string;
  siteLinkedIn?: string;
  linkCalendly: string;
  emailGoogleAgenda: string;
  chavePix: string;
  linkPagamentoCartao: string;
  textoContratoPadrao: string;
  textoReciboPadrao: string;
  termoLgpd: string;
  termoLgpdVersao: string;
  avisoLegal: string;
  bloqueioProtocoloMinimo: number;
  diasAlertaRevisaoLegal: number;
  diasExpiracaoLinkDiagnostico?: number;
  honorariosPadraoMinBrl?: number;
  honorariosPadraoMaxBrl?: number;
  partnersSeededAt?: string;
  taxaCambioBrlClp?: number;
  taxaCambioUsdBrl?: number;
  custosPadrao?: CustosPadrao;
  ultimaRevisaoNormativa?: string;
  textoContratoVersao?: string;
  textoContratoVigencia?: string;
  textoReciboVersao?: string;
  textoReciboVigencia?: string;
  termoLgpdVigencia?: string;
  retencaoDadosDias?: number;
  seoTituloPadrao?: string;
  seoDescricaoPadrao?: string;
  depoimentosAutorizados?: {
    id: string;
    nome: string;
    cidadeOrigem?: string;
    subcategoria?: string;
    depoimento: string;
    autorizado: boolean;
    dataAutorizacao?: string;
  }[];
  quemSomosMarcoHistorico?: { ano: string; titulo: string; descricao: string }[];
  siteDraft?: SiteContent[];
  sitePublicadoEm?: string;
  siteVersaoAtual?: string;
  siteHistorico?: {
    versao: string;
    publicadoEm: string;
    publicadoPor: string;
    secoes: SiteContent[];
  }[];
  fcmVapidPublicKey?: string;
  updatedAt?: string;
}

export interface BancarioConfig {
  dados_bancarios_br: string;
  dados_bancarios_cl: string;
  dados_wise: string;
  updatedAt?: string;
}

export type SiteSectionKey =
  | 'hero'
  | 'servicos'
  | 'diferenciais'
  | 'como_funciona'
  | 'quem_somos'
  | 'parceiros'
  | 'videos'
  | 'depoimentos'
  | 'faq'
  | 'contato'
  | 'rodape'
  | 'bloco_livre';

export interface SiteContent {
  id: string;
  secao: SiteSectionKey;
  titulo: string;
  subtitulo: string;
  conteudoHtml: string;
  imagemUrl: string;
  ctaTexto?: string;
  ctaDestino?: string;
  seoTitulo?: string;
  seoDescricao?: string;
  ordem: number;
  ativo: boolean;
  metadados?: Record<string, unknown>;
  updatedAt?: string;
}

export type AdminLogOperationType = 'create' | 'update' | 'delete' | 'permission' | 'sensitive';

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorNome?: string;
  actorRole: string;
  acao: string;
  tipoOperacao?: AdminLogOperationType;
  sensivel?: boolean;
  entidade: string;
  entidadeId: string;
  campo?: string;
  resumo?: string;
  antes?: string;
  depois?: string;
  createdAt: string;
  adminUid?: string;
  targetUid?: string;
  targetEmail?: string;
  targetNome?: string;
  oldRole?: UserRole | 'nenhuma';
  newRole?: UserRole;
  changedAt?: string;
  sourceSubcollection?: 'adminAudit/painel/logs' | 'auditLogs' | 'users/logs';
}

export interface RoleChangeAuditEvent {
  id: string;
  adminUid: string;
  adminEmail: string;
  adminNome: string;
  targetUid: string;
  targetEmail: string;
  targetNome: string;
  oldRole: UserRole | 'nenhuma';
  newRole: UserRole;
  changedAt: string;
  createdAt: string;
  reason?: string;
}

export type PartnerCategory =
  | 'Escritório de Advocacia'
  | 'Cartório / Apostilamento'
  | 'Tradutor Juramentado'
  | 'Seguradora / Saúde'
  | 'Imobiliária'
  | 'Recrutamento / RH'
  | 'Escola / Universidade'
  | 'Despachante'
  | 'Contabilidade / Abertura Empresa'
  | 'Outro';

export type PartnerTipo =
  | 'Imobiliário'
  | 'Recrutamento/RH'
  | 'Contabilidade'
  | 'Jurídico'
  | 'Documental'
  | 'Saúde & Educação'
  | 'Operacional';

export type PartnerProposalStatus = 'Pendente' | 'Em Análise' | 'Aprovado' | 'Arquivado';

export type LegacyPartnerProposalStatus = 'Nova' | 'Aprovada' | 'Recusada';

export type PartnerProposalStoredStatus = PartnerProposalStatus | LegacyPartnerProposalStatus;

export interface PartnerProposal {
  id: string;
  nome_empresa: string;
  categoria: PartnerCategory;
  pais: 'Brasil' | 'Chile' | 'Ambos';
  cidade: string;
  responsavel: string;
  whatsapp: string;
  email: string;
  moeda: CurrencyCode;
  proposta: string;
  mensagem: string;
  logoUrl?: string;
  status: PartnerProposalStatus;
  parecerIa?: string;
  decisaoConsultor?: string;
  textoIndicacao?: string;
  partnerIdVinculado?: string;
  observacoesInternas?: string;
  motivoArquivamento?: string;
  statusUpdatedAt?: string;
  statusUpdatedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Partner {
  id: string;
  nome: string;
  tipoPessoa: 'Pessoa Física' | 'Pessoa Jurídica';
  tipoParceiro?: PartnerTipo;
  categoria: PartnerCategory;
  pais: 'Brasil' | 'Chile' | 'Ambos';
  cidadeRegiao: string;
  contato: string;
  whatsapp: string;
  email: string;
  siteInstagram: string;
  logoUrl?: string;
  fotoProfissionalUrl?: string;
  selosValidacao?: string[];
  moedaNegociacao: CurrencyCode;
  tabelaValoresComissao: string;
  condicoesParceria: string;
  recomendadoAosClientes: boolean;
  avaliacao: number;
  statusHomologacao: 'Ativo/Indicado' | 'Em Análise' | 'Não Indicado/Suspenso';
  descricaoPublica?: string;
  observacoes: string;
  deleted?: boolean;
  deletedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PartnerPublic {
  id: string;
  nome: string;
  tipoParceiro?: PartnerTipo;
  categoria: string;
  pais: string;
  cidadeRegiao: string;
  whatsapp: string;
  siteInstagram: string;
  logoUrl?: string;
  fotoProfissionalUrl?: string;
  selosValidacao?: string[];
  avaliacao: number;
  descricaoPublica: string;
  recomendadoAosClientes: boolean;
  statusHomologacao: 'Ativo/Indicado';
  updatedAt?: string;
}

export type LegalSourceType =
  | 'Lei'
  | 'Decreto'
  | 'Resolução'
  | 'Circular'
  | 'Acordo Internacional'
  | 'Portal Oficial'
  | 'Jurisprudência';

export interface LegalSource {
  id: string;
  titulo: string;
  tipo: LegalSourceType;
  pais: 'Chile' | 'Brasil' | 'Mercosul';
  numeroAno: string;
  orgaoEmissor: string;
  artigos: string;
  artigosEstruturados?: { numero: string; titulo: string; resumo: string }[];
  dataPublicacao?: string;
  dataVigencia?: string;
  dataExpiracao?: string;
  resumoPortugues: string;
  explicacaoCliente: string;
  textoIntegral: string;
  arquivoPdfUrl?: string;
  tags: string[];
  linkOficial: string;
  versao: string;
  statusVigencia: 'Vigente' | 'Alterada' | 'Revogada' | 'A verificar';
  ultimaVerificacao?: string;
  responsavelVerificacao?: string;
  normasRelacionadas?: string[];
  notasInternasConsultor?: string;
  favoritoPorUids?: string[];
  documentTemplateIds?: string[];
  deadlineTipos?: string[];
  historicoVersoes?: { versao: string; data: string; resumo: string; textoSnapshot?: string }[];
  updatedAt?: string;
}

export interface VisaCategory {
  id: string;
  codigo: string;
  nomeEspanhol: string;
  nomePortugues: string;
  descricao: string;
  publicoAlvo: string;
  permiteDentroChile: 'Sim' | 'Não' | 'Condicional';
  vigenciaMeses: number;
  levaDefinitiva: boolean;
  mesesDefinitiva: number;
  permiteTrabalhar: boolean;
  exigeRenda: boolean;
  brasileirosElegiveis: boolean;
  ativo: boolean;
  fonteUrl: string;
  ultimaVerificacao?: string;
  statusVerificacao: 'Verificado' | 'A verificar';
  legalSourceIds?: string[];
  updatedAt?: string;
}

export type DocCategory =
  | 'Identidade'
  | 'Antecedentes'
  | 'Familiares'
  | 'Profissional/Financeiro'
  | 'Imigração Chile'
  | 'Acadêmico/Diplomas'
  | 'Apostilas'
  | 'Traduções'
  | 'Fotos'
  | 'Taxas'
  | 'Outros';

export interface VisaRequirement {
  id: string;
  visaCategoryId: string;
  nomeDocumento: string;
  categoriaDoc: DocCategory;
  descricao: string;
  comoObterInstrucoes: string;
  comoObterUrl: string;
  obrigatorio: boolean;
  peso: number; // 1-5
  ordemPrioridadeEmissao: number; // 1-20
  exigeApostila: boolean;
  exigeTraducao: boolean;
  validadeDias: number; // 0 = não vence
  orgaoEmissor: string;
}

export type DiagnosticLocation =
  | 'No Brasil'
  | 'No Chile como turista'
  | 'No Chile com residência'
  | 'Em outro país';

export type DiagnosticObjective =
  | 'trabalho_formal'
  | 'servicos_90d'
  | 'nomade_digital'
  | 'empreender_investir'
  | 'estudar'
  | 'aposentado_renda'
  | 'tratamento_medico'
  | 'religioso'
  | 'humanitario'
  | 'temporada'
  | 'dependente_titular'
  | 'ex_titular_definitiva'
  | 'negocios_multipla_entrada'
  | 'acordo_internacional'
  | 'explorar';

export type RiskFieldKey =
  | 'overstay'
  | 'ordenAbandono'
  | 'rejeicaoAnterior'
  | 'antecedentesCriminais'
  | 'ingressoPassoNaoHabilitado'
  | 'expulsaoProibicaoIngresso';

export type ExtraDocumentCategory =
  | 'academicos'
  | 'profissionais'
  | 'civis_familiares'
  | 'financeiros_previdenciarios'
  | 'saude_transito_residencia';

export type ApostilleRequirementLevel = 'obrigatoria' | 'recomendada' | 'nao_exigida';

export type TranslationRequirementLevel =
  | 'obrigatoria_oficial'
  | 'dispensada_mercosul'
  | 'recomendada_chile'
  | 'nao_exigida';

export type DocumentPurposeScope =
  | 'sermig_visto'
  | 'revalidacao_academica'
  | 'vida_pratica_chile'
  | 'ambos';

export type ClientExtraDocumentStatus =
  | 'planejado'
  | 'em_emissao'
  | 'apostilado'
  | 'traduzido'
  | 'pronto';

export interface ClientExtraDocumentPlanItem {
  id: string;
  catalogId?: string;
  nomeDocumento: string;
  categoria: ExtraDocumentCategory;
  pessoa: string;
  finalidade: DocumentPurposeScope;
  statusPreparo: ClientExtraDocumentStatus;
  observacoes?: string;
  updatedAt?: string;
}

export interface DiagnosticFamilyMemberInput {
  nome: string;
  papel: 'Titular' | 'Dependente';
  parentesco: string;
  nacionalidadeBrasileira: boolean;
  nacionalidade?: string;
  dataNascimento?: string;
  idade?: number;
  estudante?: boolean;
  possuiDeficiencia?: boolean;
  viajaComAmbosOsPais?: boolean;
  possuiGuardaUnica?: boolean;
  documentosExtras?: string[];
}

export interface DiagnosticAnswers {
  // Etapa 1
  nome: string;
  whatsapp: string;
  email: string;
  cidadeUf: string;
  origem: 'Instagram' | 'Indicação' | 'Site' | 'Parceiro' | 'Outro';
  // Etapa 2
  localizacao: DiagnosticLocation;
  dataNascimentoTitular?: string;
  estadoCivilTitular?: 'Solteiro(a)' | 'Casado(a)' | 'União Estável' | 'Divorciado(a)' | 'Viúvo(a)' | '';
  faixaEtaria?: 'maior_18' | 'menor_18_com_pais' | 'menor_18_desacompanhado';
  diasTuristaNoChile?: 'ate_74' | 'entre_75_90' | 'entre_91_180' | 'mais_180' | '';
  dataEntradaChileTurista?: string;
  jaProrrogouTurismo?: boolean | null;
  mesesResidenciaChile?: number;
  residenteSubcategoriaAtual?: string;
  residenteVenceEmDias?: 'mais_90' | 'entre_90_e_10' | 'menos_10' | 'vencida';
  residenteDataVencimento?: string;
  residenteMesesForaUltimoAno?: number;
  entradaRecenteChileTurista?: boolean | null;
  nacionalidadeBrasileira: boolean | null;
  possuiSegundaNacionalidade: boolean | null;
  segundaNacionalidadeQual?: string;
  passaporteStatus?: 'valido' | 'vencido' | 'nao_possui';
  passaporteValidadeMeses: number; // >= 12 ideal
  // Etapa 3
  vinculoFamiliarChile: boolean | null;
  vinculoTipo?: 'Cônjuge/União Civil' | 'Filho(a) chileno(a)' | 'Pais/Dependente' | 'Outro';
  familiarStatusChile?: 'chileno' | 'residente_definitivo' | 'residente_temporal';
  vinculoFormalizado: boolean | null;
  composicaoFamiliar?: 'individual' | 'casal' | 'familia_com_filhos';
  pessoasFamilia?: DiagnosticFamilyMemberInput[];
  // Etapa 4
  objetivo: DiagnosticObjective | '';
  possuiOfertaTrabalhoFormal: boolean | null;
  contratoNotariadoEmpresaChilena?: boolean | null;
  profissaoRegulamentada?: boolean | null;
  possuiMatriculaReconhecida: boolean | null;
  possuiRendaPassiva: boolean | null;
  faixaRendaMensalUsd?: 'abaixo_1000' | '1000_2500' | 'acima_2500';
  possuiCapitalComprovadoOrigem: boolean | null;
  investimentoAcima500kUsd?: boolean | null;
  possuiCertificadoMedicoChile?: boolean | null;
  possuiRespaldoEntidadeReligiosa?: boolean | null;
  possuiContratoSazonal?: boolean | null;
  jaTeveResidenciaDefinitiva?: boolean | null;
  motivoPerdaDefinitiva?: 'ausencia_mais_2_anos' | 'renuncia' | 'revogacao' | 'outro' | '';
  possuiCartaConviteNegocios?: boolean | null;
  acordoInternacionalTipo?: 'working_holiday' | 'alianza_pacifico' | 'bilateral_outro' | '';
  motivoHumanitarioTipo?:
    | 'gestante'
    | 'violencia_domestica'
    | 'menor_desacompanhado'
    | 'refugio_asilo'
    | 'outro';
  titularTemResidenciaChile: boolean | null;
  modalidadeTrabalho?: 'remoto_exterior' | 'emprego_chile' | 'autonomo_empresa' | 'nao_trabalha' | '';
  escolaridadeNivel?: 'medio_tecnico' | 'superior' | 'pos_mestrado_doutorado' | '';
  reservaFinanceiraFaixa?: 'ate_3000' | '3000_10000' | 'acima_10000' | '';
  // Etapa 5 (Riscos independentes — Ley 21.325 Arts. 32, 107, 127 e 136)
  overstay: boolean | null;
  ordenAbandono: boolean | null;
  rejeicaoAnterior: boolean | null;
  antecedentesCriminais: boolean | null;
  ingressoPassoNaoHabilitado?: boolean | null;
  expulsaoProibicaoIngresso?: boolean | null;
  morouOutroPaisUltimos5Anos?: boolean | null;
  outrosPaisesResidencia?: string;
  riscoConsultaConsultor?: RiskFieldKey[];
  // Etapa 6
  familiaAcompanhante: boolean | null;
  quantidadeDependentes: number;
  prazoPretendido: 'Imediato (até 30 dias)' | '1 a 3 meses' | '3 a 6 meses' | 'Mais de 6 meses';
  documentosJaPossui: string[];
  documentosComplementares?: string[];
  outrosDocumentosDescricao?: string;
  lgpdAceito: boolean;
  lgpdVersao: string;
}

export type DiagnosticConfidence = 'Alta' | 'Média' | 'Baixa';
export type LeadTemperature = 'Quente' | 'Morno' | 'Frio';

export interface DiagnosticRuleItem {
  id: string;
  codigo: string;
  nome: string;
  categoriaAlvo: string;
  condicao:
    | 'brasileiro_mercosul'
    | 'turista_sem_vinculo'
    | 'vinculo_formalizado'
    | 'vinculo_nao_formalizado'
    | 'trabalho_formal'
    | 'estudar_com_matricula'
    | 'aposentado_renda'
    | 'investidor_com_origem'
    | 'humanitario'
    | 'medico'
    | 'religioso'
    | 'temporada'
    | 'dependente_titular'
    | 'ex_titular_definitiva'
    | 'negocios_multipla_entrada'
    | 'acordo_internacional'
    | 'ingresso_passo_nao_habilitado'
    | 'passaporte_curto'
    | 'passaporte_vencido'
    | 'residente_prorrogacao'
    | 'residente_definitiva'
    | 'menor_acompanhado'
    | 'risco_explicito';
  notaBase: number;
  ajusteNota: number;
  explicacaoTecnica: string;
  explicacaoCliente: string;
  legalSourceId?: string;
  ativa: boolean;
}

export interface DiagnosticRuleVersion {
  id: string;
  versao: string;
  dataPublicacao: string;
  publicadoPor: string;
  ativa: boolean;
  resumoMudanca: string;
  regras: DiagnosticRuleItem[];
  honorariosMinBrl?: number;
  honorariosMaxBrl?: number;
  taxaCambioBrlClp?: number;
  taxaCambioUsdBrl?: number;
  createdAt?: string;
}

export interface DiagnosticSession {
  id: string; // token não adivinhável (>= 20 chars)
  etapaAtual: number;
  answers: DiagnosticAnswers;
  concluido: boolean;
  leadId?: string;
  expiraEmMs: number;
  utm?: {
    source?: string;
    medium?: string;
    campaign?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface LeadRuleHistoryEntry {
  versaoRegras: string;
  dataCalculo: string;
  subcategoriaSugerida: string;
  notaViabilidade: number;
  confianca: DiagnosticConfidence;
}

export interface Lead {
  id: string;
  nome: string;
  whatsapp: string;
  email: string;
  cidadeUf: string;
  origem: 'Instagram' | 'Indicação' | 'Site' | 'Parceiro' | 'Outro';
  interesse: string;
  modalidadeInteresse?: PaidConsultancyModality;
  statusFunil: 'Novo' | 'Contatado' | 'Diagnóstico Agendado' | 'Orçamento Enviado' | 'Fechado' | 'Perdido';
  motivoPerda?: string;
  responsavelId?: string;
  respostasTriagem?: DiagnosticAnswers;
  subcategoriaSugerida?: string;
  notaViabilidade?: number;
  confianca?: DiagnosticConfidence;
  temperatura?: LeadTemperature;
  flagsRisco?: string[];
  versaoRegras?: string;
  sessionToken?: string;
  statusConclusao?: 'Em andamento' | 'Concluído' | 'Abandonado';
  etapaAtual?: number;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  primeiroContatoEm?: string;
  historicoResultados?: LeadRuleHistoryEntry[];
  prioridade: 'Baixa' | 'Média' | 'Alta' | 'Urgente';
  notas?: string;
  lgpdAceito: boolean;
  lgpdVersao: string;
  lgpdData: string;
  convertedClientId?: string;
  convertedCaseId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Client {
  id: string;
  nomeCompleto: string;
  cpf: string;
  email: string;
  whatsapp: string;
  dataNascimento?: string;
  estadoCivil?: string;
  nacionalidade?: string;
  profissao?: string;
  escolaridade?: string;
  anosExperiencia?: number;
  rendaMensal?: number;
  origemRenda?: string;
  enderecoCompleto?: string;
  passaporte?: {
    numero?: string;
    emissao?: string;
    validade?: string;
  };
  objetivoChile?: string;
  dataPrevistaMudanca?: string;
  userId?: string;
  portalLiberado: boolean;
  statusAcessoPortal: 'Não solicitado' | 'Pendente liberação' | 'Liberado';
  modalidadeConsultoria?: PaidConsultancyModality;
  simuladorSermigLiberado?: boolean;
  lgpdAceito?: boolean;
  lgpdAceitoEm?: string;
  lgpdVersao?: string;
  lgpdExclusaoSolicitadaEm?: string;
  lgpdExclusaoConcluidaEm?: string;
  filiacao?: string;
  naturalidade?: string;
  idiomas?: string;
  contatoEmergencia?: string;
  preferenciaContato?: 'WhatsApp' | 'E-mail' | 'Ligação';
  observacoes?: string;
  observacoesInternas?: string;
  documentosExtrasPlanejados?: ClientExtraDocumentPlanItem[];
  arquivado?: boolean;
  arquivadoEm?: string;
  conviteEnviadoEm?: string;
  mescladoEm?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Dependent {
  id: string;
  clientId: string;
  nomeCompleto: string;
  parentesco: 'Cônjuge' | 'Companheiro(a)' | 'Filho(a)' | 'Enteado(a)' | 'Pai/Mãe' | 'Outro';
  dataNascimento?: string;
  idade?: number;
  estudante?: boolean;
  possuiDeficiencia?: boolean;
  nacionalidade?: string;
  cpf?: string;
  passaporteNumero?: string;
  passaporteValidade?: string;
  viajaComAmbosOsPais?: boolean;
  possuiGuardaUnica?: boolean;
  observacoes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Case {
  id: string;
  titulo: string;
  clientId: string;
  consultorId?: string;
  tipoServico:
    | 'Residência Temporal'
    | 'Residência Definitiva'
    | 'Prorrogação'
    | 'Mudança de Subcategoria'
    | 'Ratificação'
    | 'Relocation Completo'
    | 'Outro';
  visaCategoryId?: string;
  subcategoriaIa?: string;
  etapaPipeline: number; // 1-15
  statusSermig:
    | 'Não protocolado'
    | 'Em trâmite'
    | 'Requerimento de documentos'
    | 'Aprovado'
    | 'Rejeitado'
    | 'Em recurso';
  portalLiberado: boolean;
  modalidadeConsultoria?: PaidConsultancyModality;
  relatorioViabilidadeLiberado: boolean;
  dataContrato?: string;
  dataProtocolo?: string;
  dataAprovacao?: string;
  dataLimiteEntrada?: string; // 90d para Estampado
  dataEntradaChile?: string; // Entrada efetiva no Chile -> 30d para Cédula/RUT (Art. 43 Ley 21.325)
  dataVencimentoResidencia?: string;
  prazoRequerimento?: string;
  numeroPedidoSermig?: string;
  prioridade: 'Baixa' | 'Média' | 'Alta' | 'Urgente';
  notaViabilidadeGeral?: number;
  parecerConsultor?: string;
  parecerIa?: string;
  overrideProtocoloMinimo?: {
    autorizadoPor: string;
    justificativa: string;
    data: string;
  };
  npsNota?: number;
  npsComentario?: string;
  observacoesInternas?: string;
  comprovanteProtocoloUrl?: string;
  historicoStatusSermig?: {
    status: Case['statusSermig'];
    data: string;
    nota?: string;
    autor: string;
  }[];
  motivoEncerramento?: string;
  encerradoEm?: string;
  arquivado?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CaseFinancialSummary {
  caseId: string;
  clientId: string;
  valorContrato: number;
  moeda: CurrencyCode;
  liberadoAoCliente: boolean;
  updatedAt?: string;
}

export type DocumentStep =
  | '1 Aguardando Envio'
  | '2 Recebido/Triagem'
  | '3 Em Conferência'
  | '4 Pendência/Reprovado'
  | '5 Pronto para Apostila/Tradução'
  | '6 Aprovado para Protocolo';

export type DocumentStorageBackend =
  | 'supabase_storage'
  | 'firebase_storage'
  | 'server_upload'
  | 'inline_data_url';

export type DocumentReviewPriority = 'alta' | 'media' | 'normal';

export type DocumentInternalReviewStatus =
  | 'pending_internal_review'
  | 'in_review'
  | 'approved'
  | 'rejected';

export interface CaseDocumentReviewMetadata {
  reviewStatus: DocumentInternalReviewStatus;
  reviewPriority: DocumentReviewPriority;
  documentCategory: string;
  person: string;
  version: number;
  requiresApostille: boolean;
  requiresTranslation: boolean;
  mandatory: boolean;
  uploadedByUid: string;
  uploadedByEmail: string;
  uploadedAt: string;
  originalFileName: string;
  sanitizedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  storagePath?: string;
  expirationDays?: number;
}

export interface CaseDocument {
  id: string;
  caseId: string;
  clientId: string;
  pessoa: string; // 'Titular' ou nome do dependente
  visaRequirementId?: string;
  nomeDocumento: string;
  categoriaDoc: DocCategory;
  etapaEsteira: DocumentStep;
  ordemEmissao: number;
  prazoSugeridoEmissao?: string;
  arquivoUrl?: string;
  arquivoNome?: string;
  storagePath?: string;
  arquivoMimeType?: string;
  arquivoTamanhoBytes?: number;
  storageBackend?: DocumentStorageBackend;
  metadataTags?: string[];
  reviewMetadata?: CaseDocumentReviewMetadata;
  enviadoPorUid?: string;
  enviadoEm?: string;
  anexos?: { nome: string; url: string; data: string; tamanhoBytes?: number }[];
  status: 'Pendente' | 'Enviado' | 'Em análise' | 'Aprovado' | 'Reprovado' | 'Vencido';
  dataEmissao?: string;
  validadeDias: number;
  dataValidadeCalculada?: string;
  orgaoEmissor?: string;
  apostilado: boolean;
  traduzido: boolean;
  exigeApostila: boolean;
  exigeTraducao: boolean;
  obrigatorio: boolean;
  peso: number;
  motivoReprovacao?: string;
  observacaoAnalista?: string;
  observacoes?: string;
  versao: number;
  historicoVersoes?: { versao: number; arquivoUrl: string; data: string; motivo?: string }[];
  analiseIaSugestao?: string;
  analisadoPor?: string;
  analisadoEm?: string;
  updatedAt?: string;
}

export interface Task {
  id: string;
  titulo: string;
  descricao?: string;
  caseId?: string;
  clientId?: string;
  responsavelId?: string;
  prazo?: string;
  prioridade: 'Baixa' | 'Média' | 'Alta' | 'Urgente';
  status: 'Pendente' | 'Em andamento' | 'Concluída';
  createdAt: string;
}

export interface Deadline {
  id: string;
  titulo: string;
  tipo:
    | 'Validade Documento'
    | 'Validade Passaporte'
    | 'Entrada no Chile 90d'
    | 'Janela Prorrogação'
    | 'Elegibilidade Definitiva'
    | 'Prazo Legal 6 Meses SERMIG'
    | 'Resposta Requerimento/Recurso'
    | 'Vencimento Cédula'
    | 'Parcela/Reunião';
  dataLimite: string;
  caseId?: string;
  clientId?: string;
  concluido: boolean;
  observacoes?: string;
}

export interface Appointment {
  id: string;
  titulo: string;
  dataHoraInicio: string;
  dataHoraFim?: string;
  clientId?: string;
  caseId?: string;
  tipo: 'Diagnóstico' | 'Reunião de Onboarding' | 'Conferência Documental' | 'Acompanhamento' | 'Outro';
  linkReuniao?: string;
  status: 'Agendado' | 'Confirmado' | 'Realizado' | 'Cancelado';
  observacoes?: string;
  createdAt: string;
}

export interface CommunicationLog {
  id: string;
  canal: 'WhatsApp' | 'E-mail' | 'Ligação' | 'Sistema' | 'Chat Portal';
  assunto: string;
  mensagem: string;
  clientId?: string;
  caseId?: string;
  leadId?: string;
  autorNome: string;
  createdAt: string;
  origem?: 'cliente' | 'equipe';
  remetenteUid?: string;
  documentId?: string;
  documentNome?: string;
  lidaPelaEquipe?: boolean;
  lidaPeloCliente?: boolean;
  updatedAt?: string;
}

export interface ViabilityAssessment {
  id: string;
  caseId: string;
  clientId: string;
  versao: number;
  enquadramentoLegal: string;
  elegibilidadeRiscos: string;
  fundamentacaoNormativa: string;
  recomendacoes: string;
  notaGeral: number;
  rascunhoIa: boolean;
  liberadoAoCliente: boolean;
  autorNome: string;
  createdAt: string;
}

export interface BudgetItem {
  id: string;
  descricao: string;
  etapaVinculada: string;
  valorHonorarios: number;
  taxasEstimadasTerceiros: number;
  moeda: CurrencyCode;
  statusEtapa: 'Aguardando' | 'Em Execução' | 'Concluída/Faturável' | 'Paga';
}

export interface Budget {
  id: string;
  numeroOrcamento: string;
  leadId?: string;
  clientId?: string;
  caseId?: string;
  titulo: string;
  modalidadeConsultoria?: PaidConsultancyModality;
  tipoCobranca: 'Por Serviço Escolhido' | 'Por Etapa Realizada' | 'Pacote Completo';
  moedaPrincipal: CurrencyCode;
  taxaCambioBrlClp?: number;
  taxaCambioUsdBrl?: number;
  itens: BudgetItem[];
  desconto: number;
  totalHonorarios: number;
  totalTaxas: number;
  totalGeral: number;
  condicoesPagamento: string;
  validade: string;
  status: 'Rascunho' | 'Enviado ao Cliente' | 'Aprovado' | 'Recusado' | 'Parcialmente Faturado';
  aprovadoEm?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FinancialRecord {
  id: string;
  caseId?: string;
  clientId?: string;
  budgetId?: string;
  tipo: 'Honorários' | 'Taxa SERMIG' | 'Apostila/Tradução' | 'Despachante/Outros';
  descricao: string;
  etapaReferencia?: string;
  moeda: CurrencyCode;
  valor: number;
  vencimento: string;
  dataPagamento?: string;
  status: 'Pendente' | 'Pago' | 'Atrasado';
  formaPagamento?: 'Pix' | 'Cartão' | 'Transferência' | 'Wise' | 'Boleto';
  comprovanteUrl?: string;
  reciboNumero?: string;
  createdAt: string;
  updatedAt?: string;
}

export type MessageTemplateCategory =
  | 'Vistos & SERMIG'
  | 'Documentos'
  | 'Apostila & Tradução'
  | 'RUT & Pós-Chegada'
  | 'Prazos'
  | 'Geral';

export interface MessageTemplate {
  id: string;
  codigo: string;
  titulo: string;
  canal: 'WhatsApp' | 'E-mail' | 'Chat Portal' | 'Ambos';
  categoria?: MessageTemplateCategory;
  atalho?: string;
  favorito?: boolean;
  corpo: string;
  criadoPorUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DocumentTemplate {
  id: string;
  codigo: string;
  titulo: string;
  tipo: string;
  conteudoHtml: string;
  notaInterna?: string;
  requerAssinaturaDiretor?: boolean;
  versaoModelo?: string;
}

export type GeneratedDocumentSignatureMethod =
  | 'desenhada'
  | 'tipografica'
  | 'pdf_anexado'
  | 'externa';

export interface GeneratedDocument {
  id: string;
  tipo: string;
  titulo: string;
  clientId: string;
  caseId?: string;
  conteudoHtml: string;
  versao: number;
  status?: 'Rascunho' | 'Revisado' | 'Enviado' | 'Assinado' | 'Arquivado';
  codigoVerificacao?: string;
  historicoVersoes?: {
    versao: number;
    conteudoHtml: string;
    data: string;
    autor: string;
    motivo?: string;
  }[];
  assinaturaUrl?: string;
  assinaturaDataUrl?: string;
  assinaturaLinkExterno?: string;
  assinadoEm?: string;
  assinaturaMetodo?: GeneratedDocumentSignatureMethod;
  assinadoPorNome?: string;
  assinadoPorEmail?: string;
  assinadoPorDocumento?: string;
  assinaturaHashSha256?: string;
  assinaturaUserAgent?: string;
  assinaturaAceiteTermo?: boolean;
  requerAssinaturaDiretor?: boolean;
  diretorAssinaturaDataUrl?: string;
  diretorAssinadoEm?: string;
  diretorAssinaturaMetodo?: GeneratedDocumentSignatureMethod;
  diretorAssinadoPorNome?: string;
  diretorAssinadoPorCargo?: string;
  diretorAssinadoPorEmail?: string;
  diretorAssinadoPorDocumento?: string;
  diretorAssinaturaHashSha256?: string;
  confirmadoLeituraEm?: string;
  confirmadoLeituraPor?: string;
  motivoCancelamento?: string;
  canceladoEm?: string;
  liberadoAoCliente: boolean;
  financeiro: boolean;
  autorNome: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PushNotificationPreferences {
  statusProcesso: boolean;
  documentos: boolean;
  mensagensEquipe: boolean;
}

export interface FcmTokenRecord {
  id: string;
  uid: string;
  clientId: string;
  token: string;
  plataforma: 'web' | 'android' | 'ios';
  userAgent?: string;
  ativo: boolean;
  preferencias?: PushNotificationPreferences;
  createdAt: string;
  updatedAt: string;
}

export type ClientNotificationType =
  | 'etapa_pipeline'
  | 'status_sermig'
  | 'documento'
  | 'mensagem_equipe'
  | 'parecer'
  | 'prazo'
  | 'geral';

export interface ClientNotification {
  id: string;
  clientId: string;
  caseId?: string;
  titulo: string;
  mensagem: string;
  tipo: ClientNotificationType;
  etapaPipeline?: number;
  statusSermig?: string;
  linkDestino?: string;
  lida: boolean;
  lidaEm?: string;
  pushEnviado: boolean;
  pushEnviadosQtd?: number;
  criadoPorUid?: string;
  criadoPorNome?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ClientTestimonial {
  id: string;
  nome: string;
  cidadeOrigem?: string;
  cidadeDestino?: string;
  tipoVisto?: string;
  categoriaParceiro?: string;
  depoimento: string;
  videoUrl?: string;
  videoMimeType?: string;
  duracaoSegundos?: number;
  avaliacao: number;
  autorizado: boolean;
  aprovado: boolean;
  honeypot?: string;
  createdAt: string;
  updatedAt?: string;
}

export type IdentityDocumentType =
  | 'passaporte'
  | 'rg_cin'
  | 'cnh'
  | 'cedula_chile'
  | 'cpf'
  | 'comprovante_residencia'
  | 'outro';

export interface UserIdentityDocument {
  id: string;
  ownerUid: string;
  docType: IdentityDocumentType;
  title: string;
  documentNumber?: string;
  issuingCountry?: string;
  expirationDate?: string;
  notes?: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  sizeBytes: number;
  width?: number;
  height?: number;
  imageDataUrl: string;
  storageBackend: 'supabase_profile' | 'firestore_profile';
  captureMethod: 'camera' | 'upload';
  enhancedScan?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BackupFrequency = 'every_6h' | 'every_12h' | 'daily' | 'weekly';
export type BackupTriggerType = 'scheduled_auto' | 'manual_admin' | 'cloud_function';
export type BackupStatus = 'completed' | 'verified' | 'failed';
export type BackupCollectionKey =
  | 'clients'
  | 'dependents'
  | 'cases'
  | 'caseDocuments'
  | 'deadlines'
  | 'viabilityAssessments'
  | 'generatedDocuments'
  | 'caseFinancials'
  | 'financialRecords';

export interface BackupAutomationPolicy {
  enabled: boolean;
  frequency: BackupFrequency;
  preferredHourBr: number;
  retentionCount: number;
  includeFinancials: boolean;
  lastRunAt?: string;
  lastBackupId?: string;
  lastStatus?: BackupStatus;
  lastError?: string;
  nextScheduledRunAt?: string;
  updatedByUid?: string;
  updatedByEmail?: string;
  updatedAt: string;
}

export interface ClientBackupSnapshot {
  id: string;
  triggerType: BackupTriggerType;
  status: BackupStatus;
  schemaVersion: number;
  collectionsIncluded: BackupCollectionKey[];
  countsByCollection: Record<string, number>;
  totalRecords: number;
  totalBytes: number;
  chunkCount: number;
  omittedInlineBlobs: number;
  integrityAlgorithm: 'SHA-256';
  integrityHashSha256: string;
  pinned: boolean;
  notes?: string;
  createdByUid: string;
  createdByEmail: string;
  createdAt: string;
  verifiedAt?: string;
  updatedAt?: string;
}

export interface ClientBackupChunk {
  id: string;
  backupId: string;
  chunkIndex: number;
  collectionName: BackupCollectionKey;
  recordCount: number;
  byteLength: number;
  chunkHashSha256: string;
  payload: string;
  createdAt: string;
}

export interface BackupIntegrityResult {
  valid: boolean;
  status: 'valid' | 'corrupted' | 'incomplete';
  expectedManifestHash: string;
  computedManifestHash: string;
  verifiedChunks: number;
  expectedChunks: number;
  corruptedChunkIds: string[];
  missingChunkIndexes: number[];
}

export type ChileMacroZone =
  | 'grande_santiago'
  | 'litoral_central'
  | 'norte'
  | 'centro_sul_lagos'
  | 'extremo_sul';

export type ChileCityId =
  | 'santiago_centro'
  | 'santiago_nunoa'
  | 'santiago_providencia'
  | 'santiago_providencia_las_condes'
  | 'vina_valparaiso'
  | 'valparaiso_cerros'
  | 'rancagua_machali'
  | 'talca_curico'
  | 'arica'
  | 'iquique'
  | 'calama_san_pedro'
  | 'antofagasta'
  | 'copiapo'
  | 'la_serena'
  | 'chillan'
  | 'concepcion'
  | 'los_angeles'
  | 'temuco_pucon'
  | 'pucon_villarrica'
  | 'valdivia'
  | 'osorno'
  | 'puerto_varas'
  | 'puerto_montt'
  | 'castro_chiloe'
  | 'coyhaique'
  | 'puerto_natales'
  | 'punta_arenas';

export type HousingProfileId =
  | 'studio_compacto'
  | 'depto_1_2q'
  | 'casa_familia'
  | 'coliving_quarto';

export type LifestyleTierId = 'economico' | 'equilibrado' | 'confortavel';

export type HealthPlanId = 'fonasa' | 'isapre' | 'seguro_viagem';
export type MobilityModeId = 'transporte_publico' | 'misto_apps' | 'carro_proprio';
export type EducationTierId = 'publica_gratuita' | 'subvencionada' | 'particular_pagada';
export type SeasonModeId = 'media_anual' | 'verao' | 'inverno';
export type CostDisplayCurrency = 'CLP' | 'BRL' | 'UF';

export type CostCategoryKey =
  | 'moradia'
  | 'gastosComunesServicos'
  | 'alimentacao'
  | 'transporte'
  | 'saude'
  | 'educacao'
  | 'lazerReserva';

export interface ClientCostSimulation {
  id: string;
  ownerUid: string;
  clientId?: string;
  title: string;
  cityId: ChileCityId;
  compareCityId?: ChileCityId;
  housingProfile: HousingProfileId;
  lifestyleTier: LifestyleTierId;
  healthPlan?: HealthPlanId;
  mobilityMode?: MobilityModeId;
  educationTier?: EducationTierId;
  seasonMode?: SeasonModeId;
  adults: number;
  dependentsCount: number;
  exchangeRateBrlClp: number;
  monthlyIncomeBrl?: number;
  monthlyClpTotal: number;
  monthlyBrlTotal: number;
  compareMonthlyClpTotal?: number;
  arrivalReserveClp: number;
  arrivalReserveBrl: number;
  diagnosticBased: boolean;
  diagnosticGoal?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type EmailReminderFrequency = 'daily' | 'weekdays' | 'every_12h';
export type EmailReminderTimezone = 'America/Sao_Paulo' | 'America/Santiago' | 'UTC';
export type EmailReminderRunStatus = 'sent' | 'skipped' | 'failed' | 'idle';

export interface EmailReminderSchedulePolicy {
  enabled: boolean;
  alertThresholdsDays: number[];
  cooldownDays: number;
  scheduleTime: string; // HH:MM (24h)
  timezone: EmailReminderTimezone;
  frequency: EmailReminderFrequency;
  includeCaseDocuments: boolean;
  includePassports: boolean;
  includeVisaAndResidence: boolean;
  copyConsultant: boolean;
  copyCustomEmail?: string;
  subjectTemplate: string;
  introTemplate: string;
  lastScheduledRunAt?: string;
  lastScheduledStatus?: EmailReminderRunStatus;
  lastScheduledSummary?: string;
  nextScheduledRunAt?: string;
  updatedByUid?: string;
  updatedByEmail?: string;
  updatedAt: string;
}

export type B2BProspectStatus = 'Pendente' | 'Rascunho Pronto' | 'Enviado' | 'Respondeu' | 'Pulado';

export type B2BDeliveryTransport = 'smtp' | 'resend' | 'brevo' | 'gmail_web' | 'mailto';

export interface B2BProspect {
  id: string;
  empresa: string;
  responsavel: string;
  regiao: string;
  nicho: string;
  email: string;
  siteOuRede: string;
  fonteVerificada: string;
  status: B2BProspectStatus;
  assuntoRascunho?: string;
  corpoRascunho?: string;
  cc?: string;
  anexoNome?: string;
  enviadoEm?: string;
  enviadoPor?: string;
  transportUsado?: B2BDeliveryTransport;
  messageId?: string;
  partnerIdConvertido?: string;
  notasInternas?: string;
  followUpCount?: number;
  campaignId?: string;
  campaignName?: string;
  cadenceStep?: number;
  lastTrackingToken?: string;
  openedAt?: string;
  openCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type B2BFollowUpCampaignStatus = 'ativa' | 'pausada' | 'concluida';

export interface B2BFollowUpStep {
  ordem: number;
  titulo: string;
  diasAposAnterior: number;
  assuntoTemplate: string;
  corpoTemplate: string;
}

export interface B2BFollowUpCampaign {
  id: string;
  nome: string;
  descricao?: string;
  status: B2BFollowUpCampaignStatus;
  regiaoAlvo: string;
  nichoAlvo: string;
  anexarPdfInstitucional: boolean;
  intervaloEntreEnviosSeg: number;
  pararAoResponder: boolean;
  etapas: B2BFollowUpStep[];
  totalEnviados: number;
  totalAberturasUnicas: number;
  totalAberturas: number;
  ultimoDisparoEm?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface B2BTrackedDeliveryRecord {
  token: string;
  campaignId: string;
  campaignName: string;
  prospectId: string;
  prospectName: string;
  prospectEmpresa: string;
  to: string;
  subject: string;
  stepOrder: number;
  stepTitle: string;
  transport: B2BDeliveryTransport;
  sentAt: string;
  openCount: number;
  firstOpenedAt?: string;
  lastOpenedAt?: string;
  lastClientFamily?: string;
}

export interface B2BCampaignStepStats {
  stepOrder: number;
  stepTitle: string;
  sentCount: number;
  uniqueOpens: number;
  totalOpens: number;
  openRatePct: number;
}

export interface B2BCampaignTrackingStats {
  campaignId: string;
  campaignName: string;
  sentCount: number;
  uniqueOpens: number;
  totalOpens: number;
  openRatePct: number;
  lastSentAt?: string;
  lastOpenedAt?: string;
  byStep: B2BCampaignStepStats[];
}

export interface B2BTrackingSummaryResponse {
  ok: boolean;
  totals: {
    sentCount: number;
    uniqueOpens: number;
    totalOpens: number;
    openRatePct: number;
  };
  campaigns: Record<string, B2BCampaignTrackingStats>;
  recentDeliveries: B2BTrackedDeliveryRecord[];
}

export interface B2BProspectionAttachmentConfig {
  id: 'default';
  filename: string;
  storedPath: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
  versionId?: string;
  chunkCount?: number;
  contentSha256?: string;
}

export interface B2BProspectionAttachmentChunk {
  id: string;
  versionId: string;
  chunkIndex: number;
  dataBase64: string;
  createdAt: string;
}

export type AccessDeniedConflictOrigin =
  | 'tabela_usuarios'
  | 'regra_rls'
  | 'vinculo_cliente'
  | 'sessao_email'
  | 'escopo_papel';

export interface AccessDeniedLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  emailVerified: boolean;
  authProvider: 'google' | 'password' | 'other';
  userRole: string;
  userStatus: string;
  userClientId?: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete' | 'write';
  targetPath: string;
  targetCollection: string;
  targetDocId?: string;
  originRoute: string;
  source: string;
  errorCode: string;
  errorSummary: string;
  conflictOrigin: AccessDeniedConflictOrigin;
  probableCause: string;
  recommendedAction: string;
  createdAt: string;
}



