import type { Client, Dependent, EmpresaConfig, VisaCategory, VisaRequirement } from '../types/domain';

export type SermigPortalStepId =
  | 'acceso'
  | 'tramite'
  | 'datos_personales'
  | 'identificacion_domicilio'
  | 'documentos'
  | 'revision_declaracion'
  | 'comprobante';

export type SermigAuthMethod = 'cuenta_sermig' | 'clave_unica';

export type SermigTramiteType = 'rt_exterior' | 'rt_chile' | 'rt_prorroga' | 'rd_definitiva';

export type SermigTrainingScenarioId =
  | 'mercosul_individual'
  | 'trabalho_contrato'
  | 'familia_mercosul'
  | 'definitiva_renovacao';

export type SermigPostProtocolStageId =
  | 'en_analisis'
  | 'subsanacion'
  | 'orden_de_giro'
  | 'estampado_rut';

export interface SermigSimulatedDependent {
  id: string;
  nombreCompleto: string;
  parentesco: 'Cónyuge / Conviviente' | 'Hijo(a) menor' | 'Hijo(a) estudiante' | 'Padre / Madre';
  fechaNacimiento: string;
  numeroDocumento: string;
}

export interface SermigDocumentSlot {
  id: string;
  codigoCampoSermig: string;
  nombreEspanol: string;
  nombrePortugues: string;
  descripcionGuia: string;
  obrigatorio: boolean;
  accepts: 'pdf' | 'image' | 'pdf_or_image';
  maxSizeMb: number;
  exigeApostila: boolean;
  exigeTraducao: boolean;
  validadeDias?: number;
  isAntecedentesPf?: boolean;
}

export interface SermigUploadedAttachment {
  slotId: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  simulatedSample?: boolean;
  dataEmissao?: string;
  apostilaConfirmada?: boolean;
  traducaoConfirmada?: boolean;
  attachedAtIso: string;
}

export interface SermigPortalFormState {
  // Etapa 0: Acceso
  authMethod: SermigAuthMethod;
  loginEmail: string;
  loginRun: string;
  loginPassword: string;
  authenticated: boolean;

  // Etapa 1: Trámite
  tramiteType: SermigTramiteType;
  visaCategoryId: string;
  possuiResidenciaVigenteChile: boolean;
  vinculoFamiliarChile: boolean;
  fechaVencimientoResidenciaAtual?: string;

  // Etapa 2: Antecedentes Personales
  nombres: string;
  primerApellido: string;
  segundoApellido: string;
  fechaNacimiento: string;
  sexo: 'Femenino' | 'Masculino' | 'No binario';
  estadoCivil: 'Soltero(a)' | 'Casado(a)' | 'Unión Civil' | 'Divorciado(a)' | 'Viudo(a)';
  paisNacimiento: string;
  nacionalidad: string;
  correoNotificacion: string;
  confirmarCorreo: string;
  telefonoContacto: string;

  // Etapa 3: Identificación, Domicilio y Dependientes
  tipoDocumento: 'Pasaporte' | 'Cédula de Identidad / RG (Mercosur)';
  numeroDocumento: string;
  paisEmisor: string;
  fechaEmisionDoc: string;
  fechaVencimientoDoc: string;
  paisResidenciaActual: string;
  ciudadResidencia: string;
  direccionResidencia: string;
  regionDestinoChile: string;
  comunaDestinoChile: string;
  nivelEducacional: string;
  actividadProfesion: string;
  dependientes: SermigSimulatedDependent[];

  // Etapa 4: Carga de Documentos
  attachments: Record<string, SermigUploadedAttachment>;

  // Etapa 5: Declaración Jurada
  declaraVeracidad: boolean;
  aceptaNotificacionElectronica: boolean;
  captchaVerificado: boolean;
}

export interface SermigValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
  legalRef?: string;
}

export interface SermigStepValidationResult {
  valid: boolean;
  errors: SermigValidationIssue[];
  warnings: SermigValidationIssue[];
}

export interface SermigStepMeta {
  id: SermigPortalStepId;
  order: number;
  urlPath: string;
  labelEs: string;
  labelPt: string;
  guideTitle: string;
  guideSummary: string;
  commonMistakes: string[];
  proTip: string;
  keyTerms: { es: string; pt: string }[];
}

export interface SermigSimulatedReceipt {
  folioSolicitud: string;
  codigoVerificacion: string;
  fechaHoraIngresoIso: string;
  tramiteLabelEs: string;
  tramiteType: SermigTramiteType;
  subcategoriaEs: string;
  subcategoriaPt: string;
  visaCodigo: string;
  titularCompleto: string;
  documentoResumo: string;
  correoNotificacion: string;
  regionDestino: string;
  comunaDestino: string;
  totalDependientes: number;
  totalDocumentosAnexados: number;
  taxaEstimadaUsd: number;
  taxaEstimadaBrl: number;
  taxaEstimadaClp: number;
  readinessScore: number;
  passedChecks: string[];
  warnings: SermigValidationIssue[];
  proximasEtapasReais: {
    ordem: number;
    titulo: string;
    prazoReferencia: string;
    detalhe: string;
  }[];
}

export interface SermigRenewalWindowEvaluation {
  status: 'janela_aberta' | 'cedo_demais' | 'urgente' | 'vencida' | 'sem_data';
  daysRemaining: number | null;
  windowStartIso: string | null;
  windowEndIso: string | null;
  headline: string;
  detail: string;
}

export interface SermigFeeBreakdown {
  totalPessoas: number;
  taxaSermigUnitUsd: number;
  taxaSermigTotalUsd: number;
  taxaSermigTotalBrl: number;
  taxaSermigTotalClp: number;
  cedulaRutUnitClp: number;
  cedulaRutTotalClp: number;
  cedulaRutTotalBrl: number;
  apostilasEstimadasQtd: number;
  apostilasTotalBrl: number;
  totalEstimadoBrl: number;
  usdToBrl: number;
  usdToClp: number;
  observacaoPagamento: string;
}

export interface SermigTimelineMilestone {
  id: string;
  ordem: number;
  fase: 'preparacao' | 'protocolo' | 'analise' | 'aprovacao' | 'chegada_chile' | 'definitiva';
  titulo: string;
  dataInicioIso: string;
  dataFimIso?: string;
  prazoLabel: string;
  descricao: string;
  alertaCritico?: string;
}

export interface SermigSubsanacionScenario {
  id: string;
  codigoResolucion: string;
  tituloEs: string;
  tituloPt: string;
  motivoOficialEs: string;
  explicacaoPt: string;
  documentoExigidoEs: string;
  comoCorrigirPt: string[];
  modeloRespostaEs: string;
  prazoDiasUteis: number;
}

export interface SermigGlossaryTerm {
  id: string;
  termoEs: string;
  traducaoPt: string;
  fase: 'acceso' | 'tramite' | 'documentos' | 'pos_protocolo';
  explicacao: string;
}

export interface SermigTrainingScenarioMeta {
  id: SermigTrainingScenarioId;
  titulo: string;
  resumo: string;
  perfil: string;
  tramiteType: SermigTramiteType;
}

export const SERMIG_MAX_FILE_MB = 5;
export const SERMIG_MAX_FILE_BYTES = SERMIG_MAX_FILE_MB * 1024 * 1024;
export const SERMIG_PF_MAX_AGE_DAYS = 60;
export const SERMIG_RG_MERCOSUR_MAX_YEARS = 10;
export const SERMIG_RENEWAL_MIN_DAYS = 10;
export const SERMIG_RENEWAL_MAX_DAYS = 90;
export const CHILE_CEDULA_EXTRANJERO_CLP = 4270;

export const SERMIG_TRAMITE_OPTIONS: {
  id: SermigTramiteType;
  tituloEs: string;
  subtituloPt: string;
  descripcionEs: string;
  artigoLegal: string;
  tempoMedioMeses: [number, number];
}[] = [
  {
    id: 'rt_exterior',
    tituloEs: 'Solicitud de Residencia Temporal para Extranjeros Fuera de Chile',
    subtituloPt: 'Protocolo a partir do Brasil / Exterior (Regra Geral — 1ª Residência)',
    descripcionEs:
      'Para personas extranjeras que solicitan por primera vez un permiso de Residencia Temporal desde fuera del territorio chileno.',
    artigoLegal: 'Ley Nº 21.325, Art. 69 · Decreto Supremo Nº 177/2022',
    tempoMedioMeses: [3, 6],
  },
  {
    id: 'rt_chile',
    tituloEs: 'Solicitud de Residencia Temporal dentro de Chile',
    subtituloPt: 'Cambio de Subcategoría ou Exceção de Vínculo Familiar (Art. 69)',
    descripcionEs:
      'Disponible para cambios de subcategoría de residentes vigentes o casos excepcionales de reunificación familiar contemplados en la ley.',
    artigoLegal: 'Ley Nº 21.325, Art. 69 inc. 2º · Decreto Nº 296/2022',
    tempoMedioMeses: [3, 5],
  },
  {
    id: 'rt_prorroga',
    tituloEs: 'Prórroga de Residencia Temporal',
    subtituloPt: 'Renovação da Residência Temporal vigente (janela de 90 a 10 dias antes)',
    descripcionEs:
      'Extensión del permiso de Residencia Temporal vigente dentro de Chile. Debe solicitarse con no más de 90 ni menos de 10 días de anticipación al vencimiento.',
    artigoLegal: 'Ley Nº 21.325, Art. 72 · Decreto Nº 296/2022',
    tempoMedioMeses: [2, 4],
  },
  {
    id: 'rd_definitiva',
    tituloEs: 'Solicitud de Residencia Definitiva',
    subtituloPt: 'Residência Permanente após cumprir vigência temporal (janela 90 a 10 dias)',
    descripcionEs:
      'Permiso para radicarse indefinidamente en Chile. Requiere haber sido titular de Residencia Temporal y postular entre 90 y 10 días antes de su vencimiento.',
    artigoLegal: 'Ley Nº 21.325, Arts. 78 y 79',
    tempoMedioMeses: [6, 12],
  },
];

/** Todas as 16 Regiões oficiais do Chile (divisão político-administrativa vigente) */
export const CHILE_REGIONS: { region: string; comunas: string[] }[] = [
  {
    region: 'Región Metropolitana de Santiago',
    comunas: [
      'Providencia',
      'Las Condes',
      'Santiago Centro',
      'Ñuñoa',
      'Vitacura',
      'Lo Barnechea',
      'La Reina',
      'San Miguel',
      'Macul',
      'Maipú',
      'La Florida',
      'Peñalolén',
    ],
  },
  {
    region: 'Región de Valparaíso',
    comunas: ['Viña del Mar', 'Valparaíso', 'Concón', 'Quilpué', 'Villa Alemana', 'San Antonio', 'Los Andes'],
  },
  {
    region: 'Región del Biobío',
    comunas: ['Concepción', 'San Pedro de la Paz', 'Talcahuano', 'Chiguayante', 'Los Ángeles', 'Coronel'],
  },
  {
    region: 'Región de Los Lagos',
    comunas: ['Puerto Montt', 'Puerto Varas', 'Osorno', 'Castro', 'Frutillar', 'Ancud'],
  },
  {
    region: 'Región de Antofagasta',
    comunas: ['Antofagasta', 'Calama', 'Mejillones', 'San Pedro de Atacama', 'Tocopilla'],
  },
  {
    region: 'Región de Coquimbo',
    comunas: ['La Serena', 'Coquimbo', 'Ovalle', 'Vicuña', 'Illapel'],
  },
  {
    region: 'Región de La Araucanía',
    comunas: ['Temuco', 'Pucón', 'Villarrica', 'Padre Las Casas', 'Angol'],
  },
  {
    region: 'Región de Arica y Parinacota',
    comunas: ['Arica', 'Putre', 'Camarones'],
  },
  {
    region: 'Región de Tarapacá',
    comunas: ['Iquique', 'Alto Hospicio', 'Pozo Almonte'],
  },
  {
    region: 'Región de Atacama',
    comunas: ['Copiapó', 'Caldera', 'Vallenar', 'Chañaral'],
  },
  {
    region: 'Región del Libertador General Bernardo O’Higgins',
    comunas: ['Rancagua', 'Machalí', 'San Fernando', 'Santa Cruz', 'Pichilemu'],
  },
  {
    region: 'Región del Maule',
    comunas: ['Talca', 'Curicó', 'Linares', 'Constitución', 'Molina'],
  },
  {
    region: 'Región de Ñuble',
    comunas: ['Chillán', 'Chillán Viejo', 'San Carlos', 'Quillón'],
  },
  {
    region: 'Región de Los Ríos',
    comunas: ['Valdivia', 'La Unión', 'Panguipulli', 'Río Bueno'],
  },
  {
    region: 'Región de Aysén del General Carlos Ibáñez del Campo',
    comunas: ['Coyhaique', 'Puerto Aysén', 'Chile Chico'],
  },
  {
    region: 'Región de Magallanes y de la Antártica Chilena',
    comunas: ['Punta Arenas', 'Puerto Natales', 'Porvenir'],
  },
];

export const SERMIG_TRAINING_SCENARIOS: SermigTrainingScenarioMeta[] = [
  {
    id: 'mercosul_individual',
    titulo: 'Brasileiro · Acordo Mercosul',
    resumo: '1ª Residência Temporal a partir do Brasil (sem oferta de emprego obrigatória).',
    perfil: 'Titular solo · Cuenta SERMIG',
    tramiteType: 'rt_exterior',
  },
  {
    id: 'trabalho_contrato',
    titulo: 'Profissional com Contrato no Chile',
    resumo: 'Atividades lícitas remuneradas com contrato de trabalho assinado com empresa chilena.',
    perfil: 'Titular com oferta formal',
    tramiteType: 'rt_exterior',
  },
  {
    id: 'familia_mercosul',
    titulo: 'Família (Titular + Cônjuge + Filho)',
    resumo: 'Protocolo conjunto incluindo dependentes e documentos de vínculo familiar apostilados.',
    perfil: '3 pessoas · Taxa proporcional',
    tramiteType: 'rt_exterior',
  },
  {
    id: 'definitiva_renovacao',
    titulo: 'Residente no Chile · Definitiva',
    resumo: 'Treino de Residência Definitiva via ClaveÚnica dentro da janela legal de 90 a 10 dias.',
    perfil: 'Com RUN chileno · Janela 90–10d',
    tramiteType: 'rd_definitiva',
  },
];

export const SERMIG_SUBSANACION_CASES: SermigSubsanacionScenario[] = [
  {
    id: 'sub_pf_apostila',
    codigoResolucion: 'RES-SUB-2026-04182',
    tituloEs: 'Falta Apostilla de La Haya en Certificado de Antecedentes Penales',
    tituloPt: 'Certidão da PF sem a folha da Apostila de Haia anexada',
    motivoOficialEs:
      'Se observa que el Certificado de Antecedentes Penales emitido por la Policía Federal de Brasil no adjunta la correspondiente Apostilla de La Haya (Convención de 1961) en el mismo archivo PDF, ni resulta verificable su vigencia menor a 60 días.',
    explicacaoPt:
      'Este é o motivo nº 1 de exigência (subsanación) para brasileiros. O analista do SERMIG precisa ver, em um único PDF, a certidão da Polícia Federal (emitida há menos de 60 dias) junto com a folha da Apostila de Haia emitida em cartório (CNJ).',
    documentoExigidoEs: 'Certificado de Antecedentes Penales (PF) vigente (< 60 días) + Apostilla de La Haya en PDF único (máx. 5 MB).',
    comoCorrigirPt: [
      'Emita nova Certidão de Antecedentes no site da Polícia Federal se a anterior já ultrapassou 60 dias.',
      'Solicite o Apostilamento de Haia (eletrônico ou físico em cartório credenciado CNJ).',
      'Una a certidão + a folha da Apostila em um único arquivo PDF legível com menos de 5 MB.',
      'Envie a resposta pelo portal dentro do prazo legal de 5 dias úteis (Art. 31 Ley Nº 19.880).',
    ],
    modeloRespostaEs:
      'Estimado Servicio Nacional de Migraciones:\n\nEn cumplimiento de la notificación de subsanación recibida, adjunto en un único archivo PDF el Certificado de Antecedentes Penales emitido por la Policía Federal de Brasil dentro del plazo de vigencia de 60 días, debidamente acompañado de su respectiva Apostilla de La Haya (CNJ).\n\nQuedo atento(a) a cualquier requerimiento adicional. Muchas gracias.',
    prazoDiasUteis: 5,
  },
  {
    id: 'sub_passaporte_borroso',
    codigoResolucion: 'RES-SUB-2026-05219',
    tituloEs: 'Hoja de identificación del Pasaporte ilegible o cortada',
    tituloPt: 'Página do Passaporte com reflexo, corte ou zona MRZ ilegível',
    motivoOficialEs:
      'La copia digitalizada de la hoja de identificación del pasaporte presenta baja resolución o recorte en la zona de lectura mecánica (MRZ), impidiendo verificar plenamente los datos biográficos y fecha de vencimiento.',
    explicacaoPt:
      'Fotos tiradas com flash de celular ou com a parte inferior do passaporte cortada costumam travar a conferência automática do SERMIG.',
    documentoExigidoEs: 'Escaneo a color en alta nitidez de la página biográfica completa del Pasaporte (incluyendo MRZ y firma) en PDF.',
    comoCorrigirPt: [
      'Escaneie a página aberta do passaporte (foto + assinatura) sem brilho ou flash, em fundo neutro.',
      'Verifique se as duas linhas de código MRZ (<<<BRASIL...) na base da página estão 100% nítidas.',
      'Salve em PDF colorido abaixo de 5 MB e anexe na resposta da subsanación.',
    ],
    modeloRespostaEs:
      'Estimado Servicio Nacional de Migraciones:\n\nAdjunto nueva digitalización a color y en alta resolución de la página biográfica completa de mi pasaporte vigente, con visibilidad íntegra de la fotografía, firma, fechas de vigencia y zona de lectura mecánica (MRZ).\n\nAgradezco su gestión y quedo disponible.',
    prazoDiasUteis: 5,
  },
  {
    id: 'sub_vinculo_familiar',
    codigoResolucion: 'RES-SUB-2026-06304',
    tituloEs: 'Acreditación de vínculo familiar incompleta o sin apostillar',
    tituloPt: 'Certidão de Casamento ou Nascimento de dependente incompleta',
    motivoOficialEs:
      'Respecto al(los) dependiente(s) incorporado(s) en la solicitud, el certificado de vínculo familiar adjunto carece de Apostilla de La Haya o no corresponde a una copia íntegra actualizada.',
    explicacaoPt:
      'Para incluir cônjuge ou filhos como dependentes, o SERMIG exige a certidão civil brasileira (casamento ou nascimento) apostilada e com os nomes exatamente compatíveis com os passaportes.',
    documentoExigidoEs: 'Certificado de Matrimonio o Nacimiento actualizado con Apostilla de La Haya + copia de pasaporte del dependiente.',
    comoCorrigirPt: [
      'Confira se os nomes dos pais/cônjuge na certidão batem com a grafia do passaporte.',
      'Verifique se a Apostila de Haia CNJ foi anexada junto à certidão no mesmo PDF.',
      'Inclua também a cópia nítida do passaporte de cada dependente listado.',
    ],
    modeloRespostaEs:
      'Estimado Servicio Nacional de Migraciones:\n\nAdjunto el certificado civil actualizado que acredita el vínculo familiar con mi(s) dependiente(s), debidamente apostillado conforme a la Convención de La Haya, junto con la copia legible de su(s) documento(s) de identidad vigentes.\n\nMuchas gracias por su atención.',
    prazoDiasUteis: 5,
  },
];

export const SERMIG_GLOSSARY_TERMS: SermigGlossaryTerm[] = [
  {
    id: 'gl_cuenta_sermig',
    termoEs: 'Cuenta SERMIG',
    traducaoPt: 'Conta de acesso por e-mail para quem ainda não tem RUN',
    fase: 'acceso',
    explicacao:
      'É o login obrigatório para brasileiros que estão aplicando à primeira residência a partir do Brasil, pois ainda não possuem Cédula chilena nem ClaveÚnica.',
  },
  {
    id: 'gl_clave_unica',
    termoEs: 'ClaveÚnica',
    traducaoPt: 'Senha única do governo chileno (exige RUN)',
    fase: 'acceso',
    explicacao:
      'Equivalente ao Gov.br do Brasil. Só pode ser ativada depois que você já tem Residência e Cédula de Identidade chilena (RUN). Usada para Prórroga e Definitiva.',
  },
  {
    id: 'gl_subcategoria',
    termoEs: 'Subcategoría Migratoria',
    traducaoPt: 'Enquadramento legal do visto (Decreto 177/2022)',
    fase: 'tramite',
    explicacao:
      'Define o fundamento jurídico do seu pedido (ex.: Acuerdos Internacionales / Mercosur, Actividades Lícitas Remuneradas, Reunificación Familiar, Jubilados/Rentistas).',
  },
  {
    id: 'gl_prorroga',
    termoEs: 'Prórroga de Residencia',
    traducaoPt: 'Renovação da Residência Temporal vigente',
    fase: 'tramite',
    explicacao:
      'Deve ser solicitada entre 90 e 10 dias antes do vencimento do permiso atual. Protocolar fora dessa janela gera risco de multa ou perda de continuidade.',
  },
  {
    id: 'gl_apostilla',
    termoEs: 'Apostilla de La Haya',
    traducaoPt: 'Apostila de Haia (CNJ em cartório brasileiro)',
    fase: 'documentos',
    explicacao:
      'Selo internacional que dá validade jurídica no Chile a documentos públicos emitidos no Brasil (antecedentes PF, certidões civis, diplomas).',
  },
  {
    id: 'gl_mrz',
    termoEs: 'Zona MRZ del Pasaporte',
    traducaoPt: 'Código de 2 linhas na base da página da foto do passaporte',
    fase: 'documentos',
    explicacao:
      'É a referência oficial para conferir grafia exata de Nombres e Apellidos sem acentos divergentes no cadastro do SERMIG.',
  },
  {
    id: 'gl_subsanacion',
    termoEs: 'Notificación de Subsanación',
    traducaoPt: 'Exigência formal de correção ou complementação documental',
    fase: 'pos_protocolo',
    explicacao:
      'Quando falta apostila, PDF está ilegível ou certidão venceu, o SERMIG envia e-mail dando prazo legal curto (em regra 5 dias úteis) para corrigir sem indeferir o pedido.',
  },
  {
    id: 'gl_resolucion_exenta',
    termoEs: 'Resolución Exenta',
    traducaoPt: 'Ato oficial de aprovação (ou arquivamento) do processo',
    fase: 'pos_protocolo',
    explicacao:
      'Documento jurídico assinado pelo SERMIG formalizando a concessão da sua residência e liberando a etapa de pagamento da taxa.',
  },
  {
    id: 'gl_orden_giro',
    termoEs: 'Orden de Giro (Pago de Derechos)',
    traducaoPt: 'Guia oficial de pagamento da taxa do visto (somente após aprovação)',
    fase: 'pos_protocolo',
    explicacao:
      'Você não paga nada no dia do protocolo! A taxa em dólares (USD) só é cobrada após a aprovação do pedido, direto no portal SERMIG.',
  },
  {
    id: 'gl_estampado',
    termoEs: 'Estampado Electrónico',
    traducaoPt: 'Visto digital oficial em PDF com código QR',
    fase: 'pos_protocolo',
    explicacao:
      'Substituiu o adesivo físico no passaporte. Após baixá-lo, quem aplicou fora do Chile tem até 90 dias corridos para ingressar no país.',
  },
  {
    id: 'gl_run_rut',
    termoEs: 'RUN / Cédula de Identidad (Registro Civil)',
    traducaoPt: 'Documento nacional de identidade chileno (equivale ao CPF + RG)',
    fase: 'pos_protocolo',
    explicacao:
      'Após entrar no Chile com o Estampado Electrónico, você tem até 30 dias corridos para solicitar a Cédula de Identidade no Registro Civil.',
  },
  {
    id: 'gl_pdi',
    termoEs: 'Tarjeta Única Migratoria / Registro PDI',
    traducaoPt: 'Comprovante de entrada emitido pela Policía de Investigaciones',
    fase: 'pos_protocolo',
    explicacao:
      'Guarde o papel/comprovante entregue pela PDI no aeroporto ao entrar com o Estampado — ele comprova a data oficial de início da sua residência no Chile.',
  },
];

export const SERMIG_PORTAL_STEPS: SermigStepMeta[] = [
  {
    id: 'acceso',
    order: 0,
    urlPath: '/login',
    labelEs: 'Acceso Portal',
    labelPt: 'Login SERMIG',
    guideTitle: 'Etapa 0 · Como acessar o Portal de Trámites Digitales',
    guideSummary:
      'Brasileiros solicitando a primeira residência fora do Chile ainda não possuem RUN/ClaveÚnica. Por isso, o acesso correto é criando ou entrando com uma "Cuenta SERMIG" (e-mail + senha).',
    commonMistakes: [
      'Tentar entrar com ClaveÚnica sem ainda possuir Cédula de Identidade chilena (RUN).',
      'Usar um e-mail temporário ou corporativo que pode ser perdido antes da aprovação.',
    ],
    proTip:
      'Use o mesmo e-mail pessoal que você acessa diariamente no celular — todas as intimações de subsanación (prazo curto de 5 dias úteis) chegam por ali.',
    keyTerms: [
      { es: 'Cuenta SERMIG', pt: 'Login por e-mail para quem está no Brasil' },
      { es: 'ClaveÚnica', pt: 'Acesso só para quem já tem RUN no Chile' },
    ],
  },
  {
    id: 'tramite',
    order: 1,
    urlPath: '/tramites/seleccion',
    labelEs: '1. Trámite',
    labelPt: 'Escolha do Trâmite',
    guideTitle: 'Etapa 1 · Escolha do Trâmite e Subcategoria Correta',
    guideSummary:
      'No portal oficial, escolher o formulário errado ("Fuera de Chile" vs "Dentro de Chile" vs "Prórroga") é a causa nº 1 de arquivamento ou inadmissibilidade.',
    commonMistakes: [
      'Entrar como turista no Chile e tentar protocolar Acordo Mercosul no formulário "Dentro de Chile".',
      'Pedir Prórroga ou Definitiva fora da janela legal (entre 90 e 10 dias antes do vencimento).',
    ],
    proTip:
      'Para a primeira Residência Temporal a partir do Brasil, selecione "Extranjeros Fuera de Chile". Para renovar ou pedir Definitiva, confira sempre a janela de 90 a 10 dias.',
    keyTerms: [
      { es: 'Fuera de Chile', pt: 'Regra geral para 1ª residência (Art. 69)' },
      { es: 'Subcategoría', pt: 'Modalidade legal do visto (Decreto 177)' },
    ],
  },
  {
    id: 'datos_personales',
    order: 2,
    urlPath: '/solicitud/antecedentes-personales',
    labelEs: '2. Datos Personales',
    labelPt: 'Dados Pessoais',
    guideTitle: 'Etapa 2 · Preenchimento Exato de Nomes e Sobrenomes',
    guideSummary:
      'O sistema chileno separa "Nombres", "Primer Apellido" e "Segundo Apellido". A grafia deve espelhar exatamente a zona MRZ do passaporte brasileiro.',
    commonMistakes: [
      'Digitar o nome completo inteiro no campo "Nombres" e repetir no "Primer Apellido".',
      'Errar uma letra no campo "Correo Electrónico de Notificación" e nunca receber a Orden de Giro.',
    ],
    proTip:
      'Em nomes brasileiros (ex.: João Pedro Silva Souza), coloque "João Pedro" em Nombres, "Silva" em Primer Apellido e "Souza" em Segundo Apellido.',
    keyTerms: [
      { es: 'Primer / Segundo Apellido', pt: 'Sobrenome materno e paterno separados' },
      { es: 'Correo de Notificación', pt: 'E-mail jurídico oficial (Art. 146)' },
    ],
  },
  {
    id: 'identificacion_domicilio',
    order: 3,
    urlPath: '/solicitud/identificacion-domicilio',
    labelEs: '3. Documento y Destino',
    labelPt: 'Passaporte e Destino',
    guideTitle: 'Etapa 3 · Documento de Viagem, Endereço e Dependentes',
    guideSummary:
      'Informe o passaporte (ou RG com menos de 10 anos no caso de Mercosul) que será usado no embarque, além da região/comuna onde pretende residir no Chile.',
    commonMistakes: [
      'Protocolar com passaporte prestes a vencer (< 12 meses) ou RG com mais de 10 anos de emissão.',
      'Esquecer de cadastrar cônjuge ou filhos acompanhantes no mesmo fluxo familiar.',
    ],
    proTip:
      'O endereço no Chile nesta etapa pode ser provisório (comuna-alvo, Airbnb ou familiar) e poderá ser atualizado posteriormente.',
    keyTerms: [
      { es: 'Región / Comuna', pt: 'Estado e município/bairro de destino no Chile' },
      { es: 'Dependientes', pt: 'Cônjuge e filhos vinculados ao titular' },
    ],
  },
  {
    id: 'documentos',
    order: 4,
    urlPath: '/solicitud/carga-documentos',
    labelEs: '4. Documentos',
    labelPt: 'Upload de PDFs',
    guideTitle: 'Etapa 4 · Upload de Documentos (Regra de 5 MB, PDF e 60 dias PF)',
    guideSummary:
      'Cada campo do portal SERMIG aceita arquivos PDF legíveis de até 5 MB (e foto digital em JPG/PNG). Documentos brasileiros precisam estar apostilados (Haia/CNJ).',
    commonMistakes: [
      'Subir a Certidão de Antecedentes da Polícia Federal com mais de 60 dias da data de emissão.',
      'Anexar apenas a certidão brasileira sem juntar a folha da Apostila de Haia no mesmo PDF.',
      'Enviar arquivo maior que 5 MB ou fotografia com fundo escuro/sombra.',
    ],
    proTip:
      'Junte o documento original + folha da Apostila CNJ em um único PDF nítido abaixo de 5 MB antes de anexar no campo correspondente.',
    keyTerms: [
      { es: 'Antecedentes Penales', pt: 'Certidão PF (máximo 60 dias!)' },
      { es: 'Apostilla de La Haya', pt: 'Selo CNJ obrigatório no mesmo PDF' },
    ],
  },
  {
    id: 'revision_declaracion',
    order: 5,
    urlPath: '/solicitud/revision-envio',
    labelEs: '5. Revisión y Envío',
    labelPt: 'Revisão e Declaração',
    guideTitle: 'Etapa 5 · Conferência Final e Declaração Jurada',
    guideSummary:
      'Antes de clicar em "Enviar Solicitud", revise nome, nº do documento, e-mail e cada PDF anexado. Após o envio, alterações exigem subsanación formal.',
    commonMistakes: [
      'Enviar sem confirmar o e-mail de notificação eletrônica (Art. 146 Ley 21.325).',
      'Não baixar imediatamente o Comprobante de Ingreso gerado na tela seguinte.',
    ],
    proTip:
      'No portal real do SERMIG não há cobrança de taxa neste momento! O pagamento (Orden de Giro) só é liberado meses depois, quando o visto é aprovado.',
    keyTerms: [
      { es: 'Declaración Jurada', pt: 'Termo de veracidade (Art. 32)' },
      { es: 'Art. 146 Ley 21.325', pt: 'Ciência das notificações por e-mail' },
    ],
  },
  {
    id: 'comprobante',
    order: 6,
    urlPath: '/solicitud/comprobante-ingreso',
    labelEs: '6. Comprobante',
    labelPt: 'Comprovante Simulado',
    guideTitle: 'Etapa 6 · Comprovante de Ingreso & Próxima Fase (Pós-Protocolo)',
    guideSummary:
      'Você concluiu o protocolo simulado! Agora avance para a aba "Pós-Protocolo & Subsanación" para treinar consulta de status, resposta a exigências em 5 dias úteis, Orden de Giro e Estampado Electrónico.',
    commonMistakes: [
      'Achar que o comprovante de ingresso já autoriza viajar para trabalhar no Chile (é necessário aguardar aprovação + Estampado Electrónico).',
    ],
    proTip:
      'No processo real, anote o Número de Solicitud (ID) e acompanhe a caixa de entrada e spam do seu e-mail semanalmente.',
    keyTerms: [
      { es: 'Número de Solicitud', pt: 'Protocolo oficial (SOL-YYYY-...)' },
      { es: 'Orden de Giro', pt: 'Taxa paga somente após aprovação' },
    ],
  },
];

export function resolveSimulatedVisa(
  visaCategories: VisaCategory[],
  visaId?: string,
  visaCode?: string,
): VisaCategory {
  if (visaId) {
    const byId = visaCategories.find((v) => v.id === visaId);
    if (byId) return byId;
  }
  if (visaCode) {
    const norm = visaCode.trim().toUpperCase();
    const byCode = visaCategories.find((v) => v.codigo.trim().toUpperCase() === norm);
    if (byCode) return byCode;
  }
  const mercosul = visaCategories.find((v) => v.codigo === '15' || v.id.includes('mercosul'));
  if (mercosul) return mercosul;
  if (visaCategories.length > 0) return visaCategories[0];

  return {
    id: 'visa_mercosul_fallback',
    codigo: '15',
    nomeEspanhol: 'Residencia Temporal por Acuerdos Internacionales (Mercosur)',
    nomePortugues: 'Residência Temporal – Acordo Mercosul',
    descricao: 'Residência temporal por reciprocidade do Acordo Mercosul para cidadãos brasileiros.',
    publicoAlvo: 'Brasileiros com documentação civil e antecedentes em ordem',
    permiteDentroChile: 'Não',
    vigenciaMeses: 24,
    permiteTrabalhar: true,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl/residencia-temporal/acuerdos-internacionales/',
    statusVerificacao: 'Verificado',
  };
}

function splitFullNameForSermig(fullName: string): {
  nombres: string;
  primerApellido: string;
  segundoApellido: string;
} {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { nombres: '', primerApellido: '', segundoApellido: '' };
  if (parts.length === 1) return { nombres: parts[0], primerApellido: '', segundoApellido: '' };
  if (parts.length === 2) return { nombres: parts[0], primerApellido: parts[1], segundoApellido: '' };
  if (parts.length === 3) {
    return { nombres: parts[0], primerApellido: parts[1], segundoApellido: parts[2] };
  }
  return {
    nombres: parts.slice(0, parts.length - 2).join(' '),
    primerApellido: parts[parts.length - 2],
    segundoApellido: parts[parts.length - 1],
  };
}

export function addDaysIso(baseDate: Date, deltaDays: number): string {
  const d = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate() + deltaDays));
  return d.toISOString().slice(0, 10);
}

export function addBusinessDaysIso(baseDate: Date, businessDays: number): string {
  const d = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate()));
  let added = 0;
  while (added < businessDays) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) {
      added += 1;
    }
  }
  return d.toISOString().slice(0, 10);
}

function diffDaysBetweenIso(fromIso: string, toDate: Date): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test((fromIso || '').trim())) return null;
  const [y, m, d] = fromIso.split('-').map(Number);
  const fromUtc = Date.UTC(y, m - 1, d);
  const toUtc = Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth(), toDate.getUTCDate());
  return Math.floor((toUtc - fromUtc) / 86_400_000);
}

/**
 * Avalia se a data de vencimento da Residência Temporal atual está dentro da janela legal
 * de 90 a 10 dias antes do vencimento (Arts. 72, 78 e 79 Ley Nº 21.325).
 */
export function evaluateResidenciaRenewalWindow(
  vencimentoIso?: string,
  now = new Date(),
): SermigRenewalWindowEvaluation {
  if (!vencimentoIso || !/^\d{4}-\d{2}-\d{2}$/.test(vencimentoIso.trim())) {
    return {
      status: 'sem_data',
      daysRemaining: null,
      windowStartIso: null,
      windowEndIso: null,
      headline: 'Informe o vencimento da sua Residência Temporal atual',
      detail: 'A Ley Nº 21.325 estabelece a janela legal entre 90 e 10 dias corridos antes do vencimento.',
    };
  }
  const [y, m, d] = vencimentoIso.split('-').map(Number);
  const expDate = new Date(Date.UTC(y, m - 1, d));
  const nowUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const daysRemaining = Math.floor((expDate.getTime() - nowUtc) / 86_400_000);
  const windowStartIso = addDaysIso(expDate, -SERMIG_RENEWAL_MAX_DAYS);
  const windowEndIso = addDaysIso(expDate, -SERMIG_RENEWAL_MIN_DAYS);

  if (daysRemaining < 0) {
    return {
      status: 'vencida',
      daysRemaining,
      windowStartIso,
      windowEndIso,
      headline: `Residência vencida há ${Math.abs(daysRemaining)} dia(s)`,
      detail:
        'Protocolar após o vencimento sujeita o solicitante a processo de multa administrativa (Art. 107 Ley Nº 21.325) antes da regularização.',
    };
  }
  if (daysRemaining < SERMIG_RENEWAL_MIN_DAYS) {
    return {
      status: 'urgente',
      daysRemaining,
      windowStartIso,
      windowEndIso,
      headline: `Atenção crítica: restam apenas ${daysRemaining} dia(s) para vencer`,
      detail:
        'Você já passou do limite recomendado de 10 dias antes do vencimento. Protocole imediatamente para evitar perda de vigência e multa.',
    };
  }
  if (daysRemaining > SERMIG_RENEWAL_MAX_DAYS) {
    return {
      status: 'cedo_demais',
      daysRemaining,
      windowStartIso,
      windowEndIso,
      headline: `Cedo demais (${daysRemaining} dias restantes — janela abre em ${daysRemaining - SERMIG_RENEWAL_MAX_DAYS} dias)`,
      detail:
        'O portal SERMIG só libera o protocolo de Prórroga ou Residência Definitiva quando faltarem no máximo 90 dias para o vencimento.',
    };
  }
  return {
    status: 'janela_aberta',
    daysRemaining,
    windowStartIso,
    windowEndIso,
    headline: `Dentro da janela legal (${daysRemaining} dias até o vencimento)`,
    detail:
      'Momento ideal para protocolar: está entre 90 e 10 dias antes do término da sua Residência Temporal vigente.',
  };
}

/**
 * Gera prévia fiel de como o nome completo brasileiro aparecerá no Estampado Electrónico / MRZ.
 */
export function formatSermigMrzNamePreview(
  nombres: string,
  primerApellido: string,
  segundoApellido: string,
): {
  estampadoLine: string;
  mrzLine: string;
  tip?: string;
} {
  const clean = (val: string) =>
    (val || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z\s]/g, '')
      .replace(/\s+/g, ' ')
      .toUpperCase();

  const n = clean(nombres);
  const a1 = clean(primerApellido);
  const a2 = clean(segundoApellido);

  const estampadoLine = [n, a1, a2].filter(Boolean).join(' ') || 'NOMBRES PRIMER-APELLIDO SEGUNDO-APELLIDO';
  const mrzSurnames = [a1, a2].filter(Boolean).join('<').replace(/\s+/g, '<') || 'APELLIDO';
  const mrzGiven = n.replace(/\s+/g, '<') || 'NOMBRES';
  const mrzLine = `P<BRA${mrzSurnames}<<${mrzGiven}`.slice(0, 44).padEnd(44, '<');

  let tip: string | undefined;
  if (/(JUNIOR|FILHO|NETO|SOBRINHO)\b/i.test(`${primerApellido} ${segundoApellido}`)) {
    tip =
      'Atenção a agnomes brasileiros (Junior/Filho/Neto): confirme na linha MRZ do passaporte se ele consta colado ao último sobrenome.';
  } else if (/\b(DA|DE|DO|DAS|DOS)\b/i.test(primerApellido) && !segundoApellido.trim()) {
    tip =
      'Preposições (da, de, do) acompanham o sobrenome correspondente exatamente como impresso na página da foto do passaporte.';
  }

  return { estampadoLine, mrzLine, tip };
}

export function createInitialSermigPortalState(params: {
  visaCategories: VisaCategory[];
  initialVisaId?: string;
  client?: Client | null;
  dependents?: Dependent[];
  now?: Date;
}): SermigPortalFormState {
  const now = params.now || new Date();
  const visa = resolveSimulatedVisa(params.visaCategories, params.initialVisaId);
  const client = params.client;
  const splitName = splitFullNameForSermig(client?.nomeCompleto || '');

  const mappedDependents: SermigSimulatedDependent[] = (params.dependents || []).map((d, idx) => ({
    id: d.id || `dep_sim_${idx + 1}`,
    nombreCompleto: d.nomeCompleto || '',
    parentesco:
      d.parentesco === 'Cônjuge' || d.parentesco === 'Companheiro(a)'
        ? 'Cónyuge / Conviviente'
        : d.parentesco === 'Filho(a)' || d.parentesco === 'Enteado(a)'
          ? d.estudante
            ? 'Hijo(a) estudiante'
            : 'Hijo(a) menor'
          : 'Padre / Madre',
    fechaNacimiento: d.dataNascimento?.slice(0, 10) || '',
    numeroDocumento: d.passaporteNumero || d.cpf || '',
  }));

  const defaultTramite: SermigTramiteType =
    visa.codigo === 'DEF' ? 'rd_definitiva' : visa.codigo === 'PRORR' ? 'rt_prorroga' : 'rt_exterior';

  return {
    authMethod: defaultTramite === 'rd_definitiva' || defaultTramite === 'rt_prorroga' ? 'clave_unica' : 'cuenta_sermig',
    loginEmail: client?.email || '',
    loginRun: '',
    loginPassword: '',
    authenticated: false,

    tramiteType: defaultTramite,
    visaCategoryId: visa.id,
    possuiResidenciaVigenteChile: visa.codigo === 'DEF' || visa.codigo === 'PRORR',
    vinculoFamiliarChile: visa.codigo === '01',
    fechaVencimientoResidenciaAtual:
      visa.codigo === 'DEF' || visa.codigo === 'PRORR' ? addDaysIso(now, 45) : '',

    nombres: splitName.nombres,
    primerApellido: splitName.primerApellido,
    segundoApellido: splitName.segundoApellido,
    fechaNacimiento: client?.dataNascimento?.slice(0, 10) || '',
    sexo: 'Masculino',
    estadoCivil:
      client?.estadoCivil === 'Casado(a)'
        ? 'Casado(a)'
        : client?.estadoCivil === 'União Estável'
          ? 'Unión Civil'
          : client?.estadoCivil === 'Divorciado(a)'
            ? 'Divorciado(a)'
            : client?.estadoCivil === 'Viúvo(a)'
              ? 'Viudo(a)'
              : 'Soltero(a)',
    paisNacimiento: 'Brasil',
    nacionalidad: client?.nacionalidade || 'Brasileña',
    correoNotificacion: client?.email || '',
    confirmarCorreo: client?.email || '',
    telefonoContacto: client?.whatsapp || '',

    tipoDocumento: 'Pasaporte',
    numeroDocumento: client?.passaporte?.numero || '',
    paisEmisor: 'Brasil',
    fechaEmisionDoc: client?.passaporte?.emissao?.slice(0, 10) || addDaysIso(now, -365 * 2),
    fechaVencimientoDoc: client?.passaporte?.validade?.slice(0, 10) || addDaysIso(now, 365 * 5),
    paisResidenciaActual: 'Brasil',
    ciudadResidencia: client?.naturalidade || 'São Paulo, SP',
    direccionResidencia: client?.enderecoCompleto || '',
    regionDestinoChile: 'Región Metropolitana de Santiago',
    comunaDestinoChile: 'Providencia',
    nivelEducacional: 'Educación Superior Completa',
    actividadProfesion: client?.profissao || '',
    dependientes: mappedDependents,

    attachments: {},

    declaraVeracidad: false,
    aceptaNotificacionElectronica: false,
    captchaVerificado: false,
  };
}

/**
 * Monta rapidamente um cenário realista de treino para clientes ou demonstrações consultivas.
 */
export function buildSermigTrainingScenarioState(
  scenarioId: SermigTrainingScenarioId,
  visaCategories: VisaCategory[],
  visaRequirements: VisaRequirement[],
  now = new Date(),
): SermigPortalFormState {
  const findVisa = (matcher: (v: VisaCategory) => boolean) =>
    visaCategories.find(matcher) || resolveSimulatedVisa(visaCategories);

  const mercosul = findVisa((v) => v.codigo === '15' || v.id.includes('mercosul'));
  const trabalho = findVisa(
    (v) =>
      v.codigo === '02' ||
      v.nomePortugues.toLowerCase().includes('trabalho') ||
      v.nomeEspanhol.toLowerCase().includes('lícitas'),
  );
  const definitiva = findVisa((v) => v.codigo === 'DEF' || v.nomePortugues.toLowerCase().includes('definitiva'));

  const base = createInitialSermigPortalState({ visaCategories, now });
  const recentPfIso = addDaysIso(now, -12);
  const futurePassIso = addDaysIso(now, 365 * 4);
  const recentPassIssueIso = addDaysIso(now, -365 * 2);

  let state: SermigPortalFormState;

  if (scenarioId === 'trabalho_contrato') {
    state = {
      ...base,
      authMethod: 'cuenta_sermig',
      loginEmail: 'rafael.costa@exemplo.com',
      loginPassword: 'TreinoSERMIG2026',
      tramiteType: 'rt_exterior',
      visaCategoryId: trabalho.id,
      possuiResidenciaVigenteChile: false,
      nombres: 'Rafael Henrique',
      primerApellido: 'Costa',
      segundoApellido: 'Nogueira',
      fechaNacimiento: '1989-03-22',
      sexo: 'Masculino',
      estadoCivil: 'Soltero(a)',
      correoNotificacion: 'rafael.costa@exemplo.com',
      confirmarCorreo: 'rafael.costa@exemplo.com',
      telefonoContacto: '+55 11 98812-3400',
      tipoDocumento: 'Pasaporte',
      numeroDocumento: 'GL904512',
      fechaEmisionDoc: recentPassIssueIso,
      fechaVencimientoDoc: futurePassIso,
      ciudadResidencia: 'Curitiba, PR',
      direccionResidencia: 'Rua XV de Novembro, 820, Apto 1102',
      regionDestinoChile: 'Región Metropolitana de Santiago',
      comunaDestinoChile: 'Las Condes',
      actividadProfesion: 'Engenheiro de Software Sênior',
      dependientes: [],
    };
  } else if (scenarioId === 'familia_mercosul') {
    state = {
      ...base,
      authMethod: 'cuenta_sermig',
      loginEmail: 'mariana.ferreira@exemplo.com',
      loginPassword: 'TreinoSERMIG2026',
      tramiteType: 'rt_exterior',
      visaCategoryId: mercosul.id,
      possuiResidenciaVigenteChile: false,
      nombres: 'Mariana',
      primerApellido: 'Ferreira',
      segundoApellido: 'Almeida',
      fechaNacimiento: '1990-11-05',
      sexo: 'Femenino',
      estadoCivil: 'Casado(a)',
      correoNotificacion: 'mariana.ferreira@exemplo.com',
      confirmarCorreo: 'mariana.ferreira@exemplo.com',
      telefonoContacto: '+55 21 99123-7788',
      tipoDocumento: 'Pasaporte',
      numeroDocumento: 'FY771234',
      fechaEmisionDoc: recentPassIssueIso,
      fechaVencimientoDoc: futurePassIso,
      ciudadResidencia: 'Rio de Janeiro, RJ',
      direccionResidencia: 'Rua Visconde de Pirajá, 414, Apto 604',
      regionDestinoChile: 'Región de Valparaíso',
      comunaDestinoChile: 'Viña del Mar',
      actividadProfesion: 'Arquiteta e Urbanista',
      dependientes: [
        {
          id: 'dep_sim_conjuge',
          nombreCompleto: 'Thiago Almeida',
          parentesco: 'Cónyuge / Conviviente',
          fechaNacimiento: '1988-07-19',
          numeroDocumento: 'FY771235',
        },
        {
          id: 'dep_sim_filho',
          nombreCompleto: 'Helena Ferreira Almeida',
          parentesco: 'Hijo(a) menor',
          fechaNacimiento: '2019-02-14',
          numeroDocumento: 'FY771236',
        },
      ],
    };
  } else if (scenarioId === 'definitiva_renovacao') {
    state = {
      ...base,
      authMethod: 'clave_unica',
      loginRun: '26.418.920-4',
      loginEmail: 'carlos.mendes@exemplo.cl',
      loginPassword: 'TreinoSERMIG2026',
      tramiteType: 'rd_definitiva',
      visaCategoryId: definitiva.id,
      possuiResidenciaVigenteChile: true,
      fechaVencimientoResidenciaAtual: addDaysIso(now, 48),
      nombres: 'Carlos Eduardo',
      primerApellido: 'Mendes',
      segundoApellido: 'Ribeiro',
      fechaNacimiento: '1986-09-12',
      sexo: 'Masculino',
      estadoCivil: 'Casado(a)',
      correoNotificacion: 'carlos.mendes@exemplo.cl',
      confirmarCorreo: 'carlos.mendes@exemplo.cl',
      telefonoContacto: '+56 9 8412 9001',
      tipoDocumento: 'Pasaporte',
      numeroDocumento: 'GL552019',
      fechaEmisionDoc: recentPassIssueIso,
      fechaVencimientoDoc: futurePassIso,
      paisResidenciaActual: 'Chile',
      ciudadResidencia: 'Santiago',
      direccionResidencia: 'Av. Providencia 1850, Depto 704',
      regionDestinoChile: 'Región Metropolitana de Santiago',
      comunaDestinoChile: 'Providencia',
      actividadProfesion: 'Consultor Financeiro',
      dependientes: [],
    };
  } else {
    state = {
      ...base,
      authMethod: 'cuenta_sermig',
      loginEmail: 'joao.silva@exemplo.com',
      loginPassword: 'TreinoSERMIG2026',
      tramiteType: 'rt_exterior',
      visaCategoryId: mercosul.id,
      possuiResidenciaVigenteChile: false,
      nombres: 'João Pedro',
      primerApellido: 'Silva',
      segundoApellido: 'Oliveira',
      fechaNacimiento: '1991-08-18',
      sexo: 'Masculino',
      estadoCivil: 'Soltero(a)',
      correoNotificacion: 'joao.silva@exemplo.com',
      confirmarCorreo: 'joao.silva@exemplo.com',
      telefonoContacto: '+55 11 99876-5432',
      tipoDocumento: 'Pasaporte',
      numeroDocumento: 'GL847291',
      fechaEmisionDoc: recentPassIssueIso,
      fechaVencimientoDoc: futurePassIso,
      ciudadResidencia: 'São Paulo, SP',
      direccionResidencia: 'Av. Paulista, 1450, Apto 82',
      regionDestinoChile: 'Región Metropolitana de Santiago',
      comunaDestinoChile: 'Ñuñoa',
      actividadProfesion: 'Analista de Sistemas',
      dependientes: [],
    };
  }

  // Pré-monta anexos de exemplo se usuário quiser avançar rápido, deixando-os prontos
  const visa = resolveSimulatedVisa(visaCategories, state.visaCategoryId);
  const slots = buildSermigDocumentSlots(visa, visaRequirements, state.dependientes.length);
  const sampleAttachments: Record<string, SermigUploadedAttachment> = {};
  for (const slot of slots) {
    const isImage = slot.accepts === 'image';
    sampleAttachments[slot.id] = {
      slotId: slot.id,
      fileName: isImage
        ? 'foto_carnet_fondo_blanco_treino.jpg'
        : `${slot.id.replace('slot_', '')}_apostilado_treino.pdf`,
      fileSizeBytes: isImage ? 420_000 : 1_120_000,
      mimeType: isImage ? 'image/jpeg' : 'application/pdf',
      simulatedSample: true,
      dataEmissao: slot.isAntecedentesPf ? recentPfIso : undefined,
      apostilaConfirmada: slot.exigeApostila,
      traducaoConfirmada: slot.exigeTraducao,
      attachedAtIso: now.toISOString(),
    };
  }
  state.attachments = sampleAttachments;

  return state;
}

/**
 * Monta os campos reais de upload de documento exibidos na etapa "Carga de Documentos"
 * do Portal SERMIG de acordo com a subcategoria selecionada e dependentes incluídos.
 */
export function buildSermigDocumentSlots(
  visa: VisaCategory,
  visaRequirements: VisaRequirement[],
  dependentsCount = 0,
): SermigDocumentSlot[] {
  const isMercosul = visa.codigo === '15' || visa.id.includes('mercosul');
  const slots: SermigDocumentSlot[] = [
    {
      id: 'slot_foto_carnet',
      codigoCampoSermig: 'DOC-01 · Fotografía',
      nombreEspanol: 'Fotografía digital tamaño carnet (fondo blanco)',
      nombrePortugues: 'Foto digital tipo documento 3x4 (fundo branco, sem óculos)',
      descripcionGuia:
        'Rosto centralizado, boa iluminação, fundo totalmente branco, formato JPG ou PNG até 5 MB.',
      obrigatorio: true,
      accepts: 'image',
      maxSizeMb: SERMIG_MAX_FILE_MB,
      exigeApostila: false,
      exigeTraducao: false,
    },
    {
      id: 'slot_pasaporte',
      codigoCampoSermig: 'DOC-02 · Identificación',
      nombreEspanol: 'Hoja de identificación del Pasaporte vigente (o RG Mercosur)',
      nombrePortugues: 'Página de identificação do Passaporte (ou RG para Mercosul)',
      descripcionGuia:
        'Digitalização colorida e legível das páginas com foto, assinatura e zona MRZ do documento em PDF.',
      obrigatorio: true,
      accepts: 'pdf_or_image',
      maxSizeMb: SERMIG_MAX_FILE_MB,
      exigeApostila: false,
      exigeTraducao: false,
    },
    {
      id: 'slot_antecedentes_pf',
      codigoCampoSermig: 'DOC-03 · Antecedentes Penales',
      nombreEspanol: 'Certificado de Antecedentes Penales (Policía Federal) + Apostilla de La Haya',
      nombrePortugues: 'Certidão de Antecedentes Criminais (PF) + Apostila CNJ',
      descripcionGuia:
        'Regra crítica SERMIG: deve ter no máximo 60 dias da data de emissão no dia do protocolo e conter a Apostila de Haia no mesmo PDF.',
      obrigatorio: true,
      accepts: 'pdf',
      maxSizeMb: SERMIG_MAX_FILE_MB,
      exigeApostila: true,
      exigeTraducao: false,
      validadeDias: SERMIG_PF_MAX_AGE_DAYS,
      isAntecedentesPf: true,
    },
  ];

  const matchedReqs = visaRequirements
    .filter((r) => r.visaCategoryId === visa.id)
    .sort((a, b) => (a.ordemPrioridadeEmissao || 99) - (b.ordemPrioridadeEmissao || 99));

  const seenNames = new Set<string>(['passaporte', 'antecedentes', 'foto']);
  let extraCounter = 4;

  for (const req of matchedReqs) {
    const lower = req.nomeDocumento.toLowerCase();
    if (
      lower.includes('passaporte') ||
      lower.includes('antecedentes') ||
      lower.includes('foto') ||
      seenNames.has(lower)
    ) {
      continue;
    }
    seenNames.add(lower);
    slots.push({
      id: `slot_req_${req.id}`,
      codigoCampoSermig: `DOC-0${extraCounter} · Requisito Subcategoría`,
      nombreEspanol: req.nomeDocumento,
      nombrePortugues: req.nomeDocumento,
      descripcionGuia:
        req.comoObterInstrucoes ||
        req.descricao ||
        `Documento exigido para a subcategoria ${visa.nomePortugues}. Digitalize em PDF legível (máx. 5 MB).`,
      obrigatorio: req.obrigatorio,
      accepts: 'pdf',
      maxSizeMb: SERMIG_MAX_FILE_MB,
      exigeApostila: req.exigeApostila,
      exigeTraducao: isMercosul ? false : req.exigeTraducao,
      validadeDias: req.validadeDias,
    });
    extraCounter += 1;
    if (slots.length >= 7) break;
  }

  if (slots.length === 3) {
    slots.push({
      id: 'slot_certidao_civil',
      codigoCampoSermig: 'DOC-04 · Estado Civil / Filiación',
      nombreEspanol: 'Certificado de Nacimiento o Matrimonio Apostillado',
      nombrePortugues: 'Certidão de Nascimento ou Casamento + Apostila de Haia',
      descripcionGuia:
        'Emitida em cartório brasileiro e apostilada (CNJ). Para Acordo Mercosul, a tradução costuma ser dispensada pelo Decreto Nº 5.852/2006.',
      obrigatorio: true,
      accepts: 'pdf',
      maxSizeMb: SERMIG_MAX_FILE_MB,
      exigeApostila: true,
      exigeTraducao: !isMercosul,
      validadeDias: 180,
    });
    extraCounter = 5;
  }

  if (dependentsCount > 0) {
    slots.push({
      id: 'slot_vinculo_dependientes',
      codigoCampoSermig: `DOC-0${extraCounter} · Dependientes (${dependentsCount})`,
      nombreEspanol: `Acreditación de Vínculo Familiar y Pasaportes de Dependientes (${dependentsCount})`,
      nombrePortugues: `Certidões Apostiladas + Passaportes dos ${dependentsCount} Dependente(s)`,
      descripcionGuia:
        'Anexe em PDF único a certidão de casamento/união estável ou certidão de nascimento apostilada de cada dependente incluído na solicitação.',
      obrigatorio: true,
      accepts: 'pdf',
      maxSizeMb: SERMIG_MAX_FILE_MB,
      exigeApostila: true,
      exigeTraducao: !isMercosul,
    });
  }

  return slots;
}

/**
 * Valida um arquivo anexado segundo as regras reais do portal tramites.extranjeria.gob.cl
 */
export function validateSermigAttachmentFile(
  file: { name: string; size: number; type?: string },
  slot: SermigDocumentSlot,
): { ok: boolean; error?: string } {
  if (!file.name || file.size <= 0) {
    return { ok: false, error: 'Arquivo vazio ou inválido. Selecione um documento legível.' };
  }
  if (file.size > slot.maxSizeMb * 1024 * 1024) {
    return {
      ok: false,
      error: `Arquivo excede o limite oficial do SERMIG de ${slot.maxSizeMb} MB (${(file.size / (1024 * 1024)).toFixed(1)} MB enviados). Comprima o PDF antes de subir.`,
    };
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const isPdf = ext === 'pdf' || file.type === 'application/pdf';
  const isImage = ['jpg', 'jpeg', 'png'].includes(ext) || (file.type || '').startsWith('image/');

  if (slot.accepts === 'pdf' && !isPdf) {
    return {
      ok: false,
      error: 'O portal SERMIG exige formato PDF (.pdf) para este documento. Converta a imagem para PDF.',
    };
  }
  if (slot.accepts === 'image' && !isImage) {
    return {
      ok: false,
      error: 'Para a fotografia digital carnet, envie uma imagem JPG ou PNG (fundo branco).',
    };
  }
  if (slot.accepts === 'pdf_or_image' && !isPdf && !isImage) {
    return {
      ok: false,
      error: 'Formato não aceito pelo SERMIG. Envie em PDF, JPG ou PNG.',
    };
  }
  return { ok: true };
}

/**
 * Valida cada etapa do simulador do Portal de Entrada SERMIG com rigor normativo real.
 */
export function validateSermigPortalStep(
  step: SermigPortalStepId,
  state: SermigPortalFormState,
  visaCategories: VisaCategory[],
  visaRequirements: VisaRequirement[],
  now = new Date(),
): SermigStepValidationResult {
  const errors: SermigValidationIssue[] = [];
  const warnings: SermigValidationIssue[] = [];
  const visa = resolveSimulatedVisa(visaCategories, state.visaCategoryId);

  if (step === 'acceso') {
    if (state.authMethod === 'cuenta_sermig') {
      if (!state.loginEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.loginEmail.trim())) {
        errors.push({
          field: 'loginEmail',
          severity: 'error',
          message: 'Informe um correo electrónico válido para simular o login na Cuenta SERMIG.',
        });
      }
    } else {
      const cleanRun = state.loginRun.replace(/[.\-\s]/g, '');
      if (cleanRun.length < 7) {
        errors.push({
          field: 'loginRun',
          severity: 'error',
          message: 'Informe um RUN chileno simulado válido (ex.: 25.123.456-7) para acessar via ClaveÚnica.',
        });
      }
      if (state.tramiteType === 'rt_exterior') {
        warnings.push({
          field: 'authMethod',
          severity: 'warning',
          message:
            'Atenção: ClaveÚnica só está disponível para quem já possui RUN/Cédula no Chile. Para primeira residência do Brasil, utilize "Cuenta SERMIG".',
        });
      }
    }
    if (!state.loginPassword.trim() || state.loginPassword.trim().length < 4) {
      errors.push({
        field: 'loginPassword',
        severity: 'error',
        message: 'Digite uma senha fictícia de treino (mínimo 4 caracteres) para simular o acesso.',
      });
    }
  }

  if (step === 'tramite') {
    if (!state.visaCategoryId) {
      errors.push({
        field: 'visaCategoryId',
        severity: 'error',
        message: 'Selecione a subcategoria migratória desejada no menu do portal.',
      });
    }
    const isReunificacao = visa.codigo === '01' || visa.id.includes('reunific');
    const isDefinitiva = visa.codigo === 'DEF';

    if (state.tramiteType === 'rt_chile') {
      const canInside =
        state.possuiResidenciaVigenteChile ||
        visa.permiteDentroChile === 'Sim' ||
        (isReunificacao && state.vinculoFamiliarChile);
      if (!canInside) {
        errors.push({
          field: 'tramiteType',
          severity: 'error',
          message: `Bloqueio Ley Nº 21.325: a subcategoria "${visa.nomePortugues}" não permite primeira solicitação como turista dentro do Chile. Selecione "Extranjeros Fuera de Chile" ou marque se já possui Residência Temporal vigente.`,
          legalRef: 'Ley Nº 21.325, Art. 69 · Decreto Supremo Nº 177/2022',
        });
      }
    }

    if (state.tramiteType === 'rt_prorroga' && !state.possuiResidenciaVigenteChile) {
      errors.push({
        field: 'possuiResidenciaVigenteChile',
        severity: 'error',
        message:
          'A Prórroga de Residencia Temporal exige que você já seja titular de uma Residência Temporal vigente no Chile.',
        legalRef: 'Ley Nº 21.325, Art. 72',
      });
    }

    if (state.tramiteType === 'rd_definitiva' && !state.possuiResidenciaVigenteChile) {
      errors.push({
        field: 'possuiResidenciaVigenteChile',
        severity: 'error',
        message:
          'A Solicitud de Residencia Definitiva exige titularidade prévia de Residência Temporal vigente no Chile (protocolo entre 90 e 10 dias antes do vencimento).',
        legalRef: 'Ley Nº 21.325, Arts. 78 e 79',
      });
    }

    if ((state.tramiteType === 'rt_prorroga' || state.tramiteType === 'rd_definitiva') && state.fechaVencimientoResidenciaAtual) {
      const win = evaluateResidenciaRenewalWindow(state.fechaVencimientoResidenciaAtual, now);
      if (win.status === 'cedo_demais') {
        errors.push({
          field: 'fechaVencimientoResidenciaAtual',
          severity: 'error',
          message: `Fora da janela legal: faltam ${win.daysRemaining} dias para o vencimento. O SERMIG bloqueia o protocolo com mais de 90 dias de antecedência.`,
          legalRef: 'Ley Nº 21.325, Arts. 72 e 79 (Janela 90–10 dias)',
        });
      } else if (win.status === 'vencida') {
        errors.push({
          field: 'fechaVencimientoResidenciaAtual',
          severity: 'error',
          message: `Sua Residência Temporal consta como vencida há ${Math.abs(win.daysRemaining || 0)} dia(s). Será necessário apurar multa administrativa (Art. 107) antes ou junto ao protocolo.`,
          legalRef: 'Ley Nº 21.325, Art. 107',
        });
      } else if (win.status === 'urgente') {
        warnings.push({
          field: 'fechaVencimientoResidenciaAtual',
          severity: 'warning',
          message: `Janela crítica: restam apenas ${win.daysRemaining} dia(s) para o vencimento (abaixo dos 10 dias recomendados pela lei).`,
        });
      }
    }

    if (state.tramiteType === 'rt_exterior' && isDefinitiva) {
      errors.push({
        field: 'visaCategoryId',
        severity: 'error',
        message: 'Residência Definitiva deve ser solicitada no trâmite "Solicitud de Residencia Definitiva".',
      });
    }
  }

  if (step === 'datos_personales') {
    if (!state.nombres.trim() || state.nombres.trim().length < 2) {
      errors.push({
        field: 'nombres',
        severity: 'error',
        message: 'Campo obrigatório SERMIG: informe seus "Nombres" conforme o passaporte.',
      });
    }
    if (!state.primerApellido.trim() || state.primerApellido.trim().length < 2) {
      errors.push({
        field: 'primerApellido',
        severity: 'error',
        message: 'Campo obrigatório SERMIG: informe o "Primer Apellido" (não deixe tudo junto no campo Nombres).',
      });
    }
    if (!state.fechaNacimiento.trim()) {
      errors.push({
        field: 'fechaNacimiento',
        severity: 'error',
        message: 'Informe sua Fecha de Nacimiento.',
      });
    }
    if (!state.correoNotificacion.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.correoNotificacion.trim())) {
      errors.push({
        field: 'correoNotificacion',
        severity: 'error',
        message: 'Informe um Correo Electrónico de Notificación válido.',
      });
    }
    if (
      state.correoNotificacion.trim().toLowerCase() !== state.confirmarCorreo.trim().toLowerCase()
    ) {
      errors.push({
        field: 'confirmarCorreo',
        severity: 'error',
        message: 'Os dois campos de e-mail não coincidem. No portal SERMIG, um erro aqui faz você perder intimações.',
        legalRef: 'Ley Nº 21.325, Art. 146',
      });
    }
    if (state.nombres.trim().split(/\s+/).length >= 4 && !state.segundoApellido.trim()) {
      warnings.push({
        field: 'nombres',
        severity: 'warning',
        message:
          'Parece haver muitos nomes no campo "Nombres". Verifique se o sobrenome não ficou misturado ao primeiro nome.',
      });
    }
  }

  if (step === 'identificacion_domicilio') {
    if (!state.numeroDocumento.trim() || state.numeroDocumento.trim().length < 5) {
      errors.push({
        field: 'numeroDocumento',
        severity: 'error',
        message: 'Informe o Número de Documento (Passaporte ou RG Mercosul) exatamente como impresso.',
      });
    }

    const isRgMercosur = state.tipoDocumento === 'Cédula de Identidad / RG (Mercosur)';
    const isMercosulVisa = visa.codigo === '15' || visa.id.includes('mercosul');
    if (isRgMercosur && !isMercosulVisa) {
      warnings.push({
        field: 'tipoDocumento',
        severity: 'warning',
        message:
          'O uso de RG brasileiro é recomendado prioritariamente no Acordo Mercosul; para outras subcategorias prefira Passaporte vigente.',
      });
    }

    if (isRgMercosur && state.fechaEmisionDoc) {
      const rgAgeDays = diffDaysBetweenIso(state.fechaEmisionDoc, now);
      if (rgAgeDays !== null && rgAgeDays > SERMIG_RG_MERCOSUR_MAX_YEARS * 365) {
        errors.push({
          field: 'fechaEmisionDoc',
          severity: 'error',
          message:
            'RG brasileiro com mais de 10 anos de emissão não é aceito pelo SERMIG/PDI para ingresso ou residência Mercosul. Utilize Passaporte ou emita nova CIN/RG.',
          legalRef: 'Acordo Mercosul · Regra de validade 10 anos RG',
        });
      }
    }

    if (!state.fechaVencimientoDoc.trim()) {
      errors.push({
        field: 'fechaVencimientoDoc',
        severity: 'error',
        message: 'Informe a Fecha de Vencimiento do documento de viagem.',
      });
    } else {
      const daysExpired = diffDaysBetweenIso(state.fechaVencimientoDoc, now);
      if (daysExpired !== null && daysExpired >= 0) {
        errors.push({
          field: 'fechaVencimientoDoc',
          severity: 'error',
          message: 'O documento informado está vencido. O portal SERMIG bloqueia solicitações com passaporte expirado.',
        });
      } else if (daysExpired !== null && Math.abs(daysExpired) < 365) {
        warnings.push({
          field: 'fechaVencimientoDoc',
          severity: 'warning',
          message:
            'Passaporte com menos de 12 meses de validade restante. Recomenda-se renovar antes de protocolar para evitar divergência no Estampado Electrónico.',
        });
      }
    }
    if (!state.ciudadResidencia.trim() || !state.direccionResidencia.trim()) {
      errors.push({
        field: 'direccionResidencia',
        severity: 'error',
        message: 'Preencha sua cidade e endereço atual de residência.',
      });
    }
    if (!state.regionDestinoChile.trim() || !state.comunaDestinoChile.trim()) {
      errors.push({
        field: 'comunaDestinoChile',
        severity: 'error',
        message: 'Selecione a Región e Comuna de destino no Chile.',
      });
    }
  }

  if (step === 'documentos') {
    const slots = buildSermigDocumentSlots(visa, visaRequirements, state.dependientes.length);
    for (const slot of slots) {
      const att = state.attachments[slot.id];
      if (slot.obrigatorio && !att) {
        errors.push({
          field: slot.id,
          severity: 'error',
          message: `Documento obrigatório pendente: "${slot.nombreEspanol}". Anexe um arquivo real ou use o PDF de treino.`,
        });
        continue;
      }
      if (!att) continue;

      const fileCheck = validateSermigAttachmentFile(
        { name: att.fileName, size: att.fileSizeBytes, type: att.mimeType },
        slot,
      );
      if (!fileCheck.ok) {
        errors.push({
          field: slot.id,
          severity: 'error',
          message: `${slot.nombrePortugues}: ${fileCheck.error}`,
        });
      }

      if (slot.isAntecedentesPf) {
        if (!att.dataEmissao) {
          errors.push({
            field: `${slot.id}_emissao`,
            severity: 'error',
            message: 'Informe a data de emissão da Certidão da Polícia Federal para validar a janela legal de 60 dias.',
            legalRef: 'Regra Operacional SERMIG (60 dias)',
          });
        } else {
          const ageDays = diffDaysBetweenIso(att.dataEmissao, now);
          if (ageDays !== null && ageDays > SERMIG_PF_MAX_AGE_DAYS) {
            errors.push({
              field: `${slot.id}_emissao`,
              severity: 'error',
              message: `Certidão de Antecedentes PF vencida (${ageDays} dias de emissão). O SERMIG exige validade máxima de ${SERMIG_PF_MAX_AGE_DAYS} dias corridos no momento do protocolo.`,
              legalRef: 'Instrução SERMIG · Prazo máximo 60 dias',
            });
          } else if (ageDays !== null && ageDays > 45) {
            warnings.push({
              field: `${slot.id}_emissao`,
              severity: 'warning',
              message: `Certidão PF com ${ageDays} dias de emissão — próxima do limite de 60 dias. Emita uma nova se não for protocolar nos próximos dias.`,
            });
          }
        }
      }

      if (slot.exigeApostila && !att.apostilaConfirmada) {
        warnings.push({
          field: `${slot.id}_apostila`,
          severity: 'warning',
          message: `"${slot.nombrePortugues}" exige Apostila de Haia (CNJ) anexada no mesmo PDF no envio real.`,
        });
      }

      if (slot.exigeTraducao && !att.traducaoConfirmada) {
        warnings.push({
          field: `${slot.id}_traducao`,
          severity: 'warning',
          message: `"${slot.nombrePortugues}" pode exigir tradução para o espanhol nesta subcategoria (verifique se a dispensa Mercosul se aplica).`,
        });
      }
    }
  }

  if (step === 'revision_declaracion') {
    if (!state.declaraVeracidad) {
      errors.push({
        field: 'declaraVeracidad',
        severity: 'error',
        message: 'Marque a Declaración Jurada de Veracidad de Antecedentes para habilitar o envio.',
      });
    }
    if (!state.aceptaNotificacionElectronica) {
      errors.push({
        field: 'aceptaNotificacionElectronica',
        severity: 'error',
        message: 'Aceite a notificação eletrônica (Art. 146 Ley Nº 21.325) para concluir o protocolo.',
      });
    }
    if (!state.captchaVerificado) {
      errors.push({
        field: 'captchaVerificado',
        severity: 'error',
        message: 'Complete a verificação de segurança ("No soy un robot") antes de enviar.',
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Calcula detalhamento realista de taxas oficiais (SERMIG + Cédula RUT + estimativa de Apostilas CNJ)
 * em USD, CLP e BRL, considerando Titular + Dependentes.
 */
export function buildSermigFeeBreakdown(
  visa: VisaCategory,
  dependentsCount = 0,
  empresa?: Partial<EmpresaConfig>,
): SermigFeeBreakdown {
  const totalPessoas = Math.max(1, 1 + Math.max(0, Math.round(dependentsCount)));
  const usdToBrl = empresa?.taxaCambioUsdBrl || 5.45;
  const brlToClp = empresa?.taxaCambioBrlClp || 175;
  const usdToClp = Math.round(usdToBrl * brlToClp);

  const taxaSermigUnitUsd =
    visa.codigo === 'DEF'
      ? empresa?.custosPadrao?.taxaSermigDefinitivaUsd || 110
      : visa.codigo === '15'
        ? empresa?.custosPadrao?.taxaSermigMercosulUsd || 90
        : empresa?.custosPadrao?.taxaSermigTemporalUsd || 90;

  const taxaSermigTotalUsd = Math.round(taxaSermigUnitUsd * totalPessoas * 100) / 100;
  const taxaSermigTotalBrl = Math.round(taxaSermigTotalUsd * usdToBrl * 100) / 100;
  const taxaSermigTotalClp = Math.round(taxaSermigTotalUsd * usdToClp);

  const cedulaRutUnitClp = CHILE_CEDULA_EXTRANJERO_CLP;
  const cedulaRutTotalClp = cedulaRutUnitClp * totalPessoas;
  const cedulaRutTotalBrl = Math.round((cedulaRutTotalClp / brlToClp) * 100) / 100;

  // Estimativa realista de apostilas CNJ no Brasil (Titular: PF + Certidão Civil + extra se não Mercosul; Dependente: +1 cada)
  const isMercosul = visa.codigo === '15' || visa.id.includes('mercosul');
  const apostilasEstimadasQtd =
    visa.codigo === 'DEF' ? 1 : (isMercosul ? 2 : 3) + Math.max(0, Math.round(dependentsCount));
  const apostilaUnitBrl = empresa?.custosPadrao?.apostilaCnjBrl || 85;
  const apostilasTotalBrl = Math.round(apostilasEstimadasQtd * apostilaUnitBrl * 100) / 100;

  const totalEstimadoBrl =
    Math.round((taxaSermigTotalBrl + cedulaRutTotalBrl + apostilasTotalBrl) * 100) / 100;

  return {
    totalPessoas,
    taxaSermigUnitUsd,
    taxaSermigTotalUsd,
    taxaSermigTotalBrl,
    taxaSermigTotalClp,
    cedulaRutUnitClp,
    cedulaRutTotalClp,
    cedulaRutTotalBrl,
    apostilasEstimadasQtd,
    apostilasTotalBrl,
    totalEstimadoBrl,
    usdToBrl,
    usdToClp,
    observacaoPagamento:
      'No dia do protocolo no SERMIG a cobrança é USD 0,00. A Orden de Giro só é gerada após a aprovação (Resolución Exenta). A Cédula RUT é paga presencialmente no Registro Civil no Chile.',
  };
}

/**
 * Projeta um cronograma completo e realista de ponta a ponta a partir da data planejada de protocolo.
 */
export function buildSermigTimelineProjection(params: {
  filingDateIso: string;
  visa: VisaCategory;
  tramiteType: SermigTramiteType;
  dependentsCount?: number;
}): SermigTimelineMilestone[] {
  const validIso = /^\d{4}-\d{2}-\d{2}$/.test(params.filingDateIso)
    ? params.filingDateIso
    : new Date().toISOString().slice(0, 10);
  const [y, m, d] = validIso.split('-').map(Number);
  const filingDate = new Date(Date.UTC(y, m - 1, d));

  const tramiteMeta =
    SERMIG_TRAMITE_OPTIONS.find((t) => t.id === params.tramiteType) || SERMIG_TRAMITE_OPTIONS[0];
  const [minMonths, maxMonths] = tramiteMeta.tempoMedioMeses;
  const avgDays = Math.round(((minMonths + maxMonths) / 2) * 30);

  const prepStartIso = addDaysIso(filingDate, -35);
  const pfEmitStartIso = addDaysIso(filingDate, -15);
  const analysisMinIso = addDaysIso(filingDate, minMonths * 30);
  const analysisMaxIso = addDaysIso(filingDate, maxMonths * 30);
  const approvalEstIso = addDaysIso(filingDate, avgDays);
  const approvalDate = new Date(Date.UTC(
    Number(approvalEstIso.slice(0, 4)),
    Number(approvalEstIso.slice(5, 7)) - 1,
    Number(approvalEstIso.slice(8, 10)),
  ));
  const estampadoLimitIso = addDaysIso(approvalDate, 90);
  const rutLimitIso = addDaysIso(approvalDate, 120);

  const vigenciaMeses = params.visa.vigenciaMeses || 24;
  const endResidenciaDate = new Date(Date.UTC(
    approvalDate.getUTCFullYear(),
    approvalDate.getUTCMonth() + vigenciaMeses,
    approvalDate.getUTCDate(),
  ));
  const definitivaStartIso = addDaysIso(endResidenciaDate, -90);
  const definitivaEndIso = addDaysIso(endResidenciaDate, -10);

  const fmtBr = (iso: string) => {
    const [yy, mm, dd] = iso.split('-');
    return `${dd}/${mm}/${yy}`;
  };

  const milestones: SermigTimelineMilestone[] = [
    {
      id: 'ms_prep',
      ordem: 1,
      fase: 'preparacao',
      titulo: 'Emissão de Certidões, Apostila CNJ e Antecedentes PF',
      dataInicioIso: prepStartIso,
      dataFimIso: validIso,
      prazoLabel: '35 a 15 dias antes do protocolo',
      descricao: `Emissão de certidões civis e apostilamento. A Certidão da Polícia Federal deve ser emitida idealmente a partir de ${fmtBr(pfEmitStartIso)} para chegar fresca ao protocolo.`,
      alertaCritico: 'Certidão PF vence em 60 dias corridos — nunca emita cedo demais!',
    },
    {
      id: 'ms_protocolo',
      ordem: 2,
      fase: 'protocolo',
      titulo: 'Protocolo Digital no Portal SERMIG',
      dataInicioIso: validIso,
      prazoLabel: 'Dia 0 · Taxa USD 0,00',
      descricao: `Envio dos PDFs (< 5 MB cada), declaração jurada e emissão imediata do Comprobante de Ingreso (${tramiteMeta.tituloEs}).`,
    },
    {
      id: 'ms_analise',
      ordem: 3,
      fase: 'analise',
      titulo: 'Control de Admisibilidad, Análise e Eventual Subsanación',
      dataInicioIso: validIso,
      dataFimIso: analysisMaxIso,
      prazoLabel: `${minMonths} a ${maxMonths} meses (média histórica)`,
      descricao:
        'Análise documental pelo SERMIG. Acompanhe seu e-mail toda semana: se houver exigência (subsanación), o prazo legal de resposta é de apenas 5 dias úteis.',
      alertaCritico: 'Verifique caixa de entrada e spam toda semana (Art. 146 Ley 21.325).',
    },
    {
      id: 'ms_aprovacao',
      ordem: 4,
      fase: 'aprovacao',
      titulo: 'Resolución Exenta, Orden de Giro e Estampado Electrónico',
      dataInicioIso: analysisMinIso,
      dataFimIso: analysisMaxIso,
      prazoLabel: `Previsão central: ~${fmtBr(approvalEstIso)}`,
      descricao: `Com o visto aprovado, libera-se o pagamento da Orden de Giro para ${1 + (params.dependentsCount || 0)} pessoa(s) e, após compensação, o download do Estampado Electrónico.`,
    },
  ];

  if (params.tramiteType === 'rt_exterior') {
    milestones.push({
      id: 'ms_chegada',
      ordem: 5,
      fase: 'chegada_chile',
      titulo: 'Ingresso no Chile (90d) + Cédula RUT no Registro Civil (30d)',
      dataInicioIso: approvalEstIso,
      dataFimIso: rutLimitIso,
      prazoLabel: `Entrar até ${fmtBr(estampadoLimitIso)} · RUT em 30d`,
      descricao:
        'Após baixar o Estampado Electrónico, você tem 90 dias corridos para ingressar no Chile. Ao chegar (com comprovante PDI), tem 30 dias corridos para solicitar a Cédula de Identidade (RUT).',
    });
  } else {
    milestones.push({
      id: 'ms_chegada',
      ordem: 5,
      fase: 'chegada_chile',
      titulo: 'Atualização da Cédula de Identidade (RUT) no Registro Civil',
      dataInicioIso: approvalEstIso,
      dataFimIso: addDaysIso(approvalDate, 30),
      prazoLabel: 'Até 30 dias corridos após o Estampado',
      descricao:
        'Com o novo Estampado Electrónico baixado dentro do Chile, agende a renovação da Cédula de Identidade para Estrangeiros no Registro Civil.',
    });
  }

  if (params.tramiteType !== 'rd_definitiva' && params.visa.levaDefinitiva !== false) {
    milestones.push({
      id: 'ms_definitiva',
      ordem: 6,
      fase: 'definitiva',
      titulo: 'Janela Legal para Solicitar Residência Definitiva',
      dataInicioIso: definitivaStartIso,
      dataFimIso: definitivaEndIso,
      prazoLabel: 'Entre 90 e 10 dias antes do vencimento',
      descricao: `Considerando vigência padrão de ${vigenciaMeses} meses da subcategoria ${params.visa.nomePortugues}, sua janela legal de Definitiva/Prórroga abrirá entre ${fmtBr(definitivaStartIso)} e ${fmtBr(definitivaEndIso)}.`,
    });
  }

  return milestones;
}

function deterministicDigits(seedText: string, length: number): string {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const abs = Math.abs(hash >>> 0).toString();
  return abs.padStart(length, '4').slice(0, length);
}

/**
 * Gera o Comprobante de Ingreso Simulado (estilo SERMIG) + Auditoria de Prontidão D&M.
 */
export function buildSermigSimulatedReceipt(
  state: SermigPortalFormState,
  visaCategories: VisaCategory[],
  visaRequirements: VisaRequirement[],
  empresa?: Partial<EmpresaConfig>,
  now = new Date(),
): SermigSimulatedReceipt {
  const visa = resolveSimulatedVisa(visaCategories, state.visaCategoryId);
  const tramiteMeta =
    SERMIG_TRAMITE_OPTIONS.find((t) => t.id === state.tramiteType) || SERMIG_TRAMITE_OPTIONS[0];
  const slots = buildSermigDocumentSlots(visa, visaRequirements, state.dependientes.length);
  const attachedCount = slots.filter((s) => Boolean(state.attachments[s.id])).length;

  const titularCompleto = [state.nombres, state.primerApellido, state.segundoApellido]
    .map((x) => x.trim())
    .filter(Boolean)
    .join(' ');

  const seed = `${titularCompleto}|${state.numeroDocumento}|${visa.codigo}|${now.toISOString().slice(0, 13)}`;
  const folioDigits = deterministicDigits(seed, 8);
  const year = now.getUTCFullYear();
  const folioSolicitud = `SOL-${year}-${folioDigits}`;
  const codigoVerificacion = `SERMIG-SIM-${deterministicDigits(seed + 'v', 6)}`;

  const allSteps: SermigPortalStepId[] = [
    'acceso',
    'tramite',
    'datos_personales',
    'identificacion_domicilio',
    'documentos',
  ];
  const allWarnings: SermigValidationIssue[] = [];
  for (const st of allSteps) {
    const res = validateSermigPortalStep(st, state, visaCategories, visaRequirements, now);
    allWarnings.push(...res.warnings);
  }

  const passedChecks: string[] = [
    `Acesso simulado via ${state.authMethod === 'cuenta_sermig' ? 'Cuenta SERMIG' : 'ClaveÚnica'} concluído`,
    `Trâmite compatível com a Ley Nº 21.325 (${tramiteMeta.tituloEs})`,
    'Separação correta de Nombres e Primer/Segundo Apellido + dupla confirmação de e-mail',
    `Documento de viagem válido informado (${state.tipoDocumento} ${state.numeroDocumento})`,
    `${attachedCount} de ${slots.length} documentos conferidos (formato oficial e limite de 5 MB)`,
    'Declaración Jurada e Notificação Eletrônica (Art. 146) formalizadas',
  ];

  const fees = buildSermigFeeBreakdown(visa, state.dependientes.length, empresa);
  const readinessScore = Math.max(60, Math.min(100, 100 - allWarnings.length * 8));

  return {
    folioSolicitud,
    codigoVerificacion,
    fechaHoraIngresoIso: now.toISOString(),
    tramiteLabelEs: tramiteMeta.tituloEs,
    tramiteType: state.tramiteType,
    subcategoriaEs: visa.nomeEspanhol,
    subcategoriaPt: visa.nomePortugues,
    visaCodigo: visa.codigo,
    titularCompleto: titularCompleto || 'Solicitante Simulado',
    documentoResumo: `${state.tipoDocumento} · ${state.numeroDocumento || '—'} (${state.paisEmisor})`,
    correoNotificacion: state.correoNotificacion,
    regionDestino: state.regionDestinoChile,
    comunaDestino: state.comunaDestinoChile,
    totalDependientes: state.dependientes.length,
    totalDocumentosAnexados: attachedCount,
    taxaEstimadaUsd: fees.taxaSermigTotalUsd,
    taxaEstimadaBrl: fees.taxaSermigTotalBrl,
    taxaEstimadaClp: fees.taxaSermigTotalClp,
    readinessScore,
    passedChecks,
    warnings: allWarnings,
    proximasEtapasReais: [
      {
        ordem: 1,
        titulo: 'Control de Admisibilidad y Análisis',
        prazoReferencia: `${tramiteMeta.tempoMedioMeses[0]} a ${tramiteMeta.tempoMedioMeses[1]} meses (referência média)`,
        detalhe:
          'O SERMIG verifica legibilidade, apostilas e validade de 60 dias da PF. Se faltar algo, envia uma notificación de subsanación por e-mail (prazo legal de 5 dias úteis).',
      },
      {
        ordem: 2,
        titulo: 'Orden de Giro (Pago de Derechos Migratorios)',
        prazoReferencia: 'Somente após aprovação',
        detalhe: `Taxa governamental estimada em USD ${fees.taxaSermigTotalUsd} (≈ R$ ${fees.taxaSermigTotalBrl.toFixed(2)}) para ${fees.totalPessoas} pessoa(s), paga via cartão/banco no portal após a resolução.`,
      },
      {
        ordem: 3,
        titulo: 'Descarga del Estampado Electrónico',
        prazoReferencia: '90 dias corridos para ingressar no Chile',
        detalhe:
          'Com o pagamento compensado, você baixa o PDF oficial do Estampado Electrónico com código QR no próprio portal SERMIG.',
      },
      {
        ordem: 4,
        titulo: 'Emissão da Cédula de Identidade (RUT)',
        prazoReferencia: 'Até 30 dias corridos após chegada/estampado',
        detalhe:
          'Ao entrar no Chile com o Estampado, agenda-se a emissão da Cédula de Identidade para Estrangeiros (RUT) no Registro Civil.',
      },
    ],
  };
}
