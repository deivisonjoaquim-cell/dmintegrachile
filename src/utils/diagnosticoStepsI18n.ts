import type {
  DiagnosticLocation,
  DiagnosticObjective,
  ExtraDocumentCategory,
  RiskFieldKey,
} from '../types/domain';
import { pickLocaleCopy, type SiteLocale } from './i18n';

export interface DiagnosticStepsCopy {
  common: {
    yes: string;
    no: string;
    selectPlaceholder: string;
    preferNotToSay: string;
  };
  step2: {
    heading: string;
    subtitle: string;
    locationLabel: string;
    locationHint: string;
    locationAria: string;
    locations: Record<DiagnosticLocation, { title: string; subtitle: string }>;
    residentDetailsTitle: string;
    residentDetailsWindow: string;
    residentSubcatLabel: string;
    residentSubcatPlaceholder: string;
    residentNoDefinitivaWarn: string;
    residentMonthsLabel: string;
    residentExpiryDateLabel: string;
    residentTimeToExpiryLabel: string;
    residentExpiryMore90: string;
    residentExpiry90to10: string;
    residentExpiryLess10: string;
    residentExpiryExpired: string;
    residentMonthsOutLabel: string;
    touristTitle: string;
    touristWindow: string;
    touristEntryDateLabel: string;
    touristTimeLabel: string;
    touristUpTo74: string;
    tourist75to90: string;
    tourist91to180: string;
    touristOver180: string;
    touristExtendedLabel: string;
    touristExtendedNo: string;
    touristExtendedYes: string;
    objectiveLabel: string;
    objectiveAria: string;
    hideMoreObjectives: string;
    showMoreObjectives: string;
    objectives: Record<DiagnosticObjective, { title: string; subtitle: string }>;
    jobOfferLabel: string;
    jobContractNotarizedLabel: string;
    jobContractNotarizedHint: string;
    studyEnrollmentLabel: string;
    studyEnrollmentHint: string;
    passiveIncomeLabel: string;
    passiveIncomeRangeLabel: string;
    incomeBelow1000: string;
    income1000to2500: string;
    incomeAbove2500: string;
    capitalOriginLabel: string;
    investOver500kLabel: string;
    investOver500kHint: string;
    medicalCertLabel: string;
    religiousLetterLabel: string;
    seasonalContractLabel: string;
    humanitarianLabel: string;
    humanitarianPlaceholder: string;
    humanitarianOptions: {
      gestante: string;
      violencia_domestica: string;
      menor_desacompanhado: string;
      refugio_asilo: string;
      outro: string;
    };
    dependentHolderLabel: string;
    formerPrRecordLabel: string;
    formerPrRecordHint: string;
    formerPrReasonLabel: string;
    formerPrReasonPlaceholder: string;
    formerPrReasons: {
      ausencia_mais_2_anos: string;
      renuncia: string;
      revogacao: string;
      outro: string;
    };
    businessInviteLabel: string;
    businessInviteHint: string;
    agreementLabel: string;
    agreementPlaceholder: string;
    agreementOptions: {
      working_holiday: string;
      alianca_pacifico: string;
      outro_bilateral: string;
    };
    brazilianNatLabel: string;
    brazilianNatHint: string;
    passportStatusLabel: string;
    passportValid: string;
    passportExpired: string;
    passportNone: string;
    passportValidityMonths: string;
    passportLowValidityWarn: string;
    optionalToggleTitle: string;
    optionalFilledCount: (count: number) => string;
    optionalToggleSubtitle: string;
    dobLabel: string;
    ageBracketLabel: string;
    ageAdult: string;
    ageMinorWithParents: string;
    ageMinorAlone: string;
    maritalStatusLabel: string;
    maritalOptions: Record<string, string>;
    secondNatLabel: string;
    whichSecondNatLabel: string;
    whichSecondNatPlaceholder: string;
    mercosulSecondNatBadge: string;
    recentTouristExitLabel: string;
    workModalityLabel: string;
    workModalityOptions: Record<string, string>;
    educationLabel: string;
    educationOptions: Record<string, string>;
    regulatedProfLabel: string;
    notInformed: string;
    regulatedNo: string;
    regulatedYes: string;
    reserveLabel: string;
    reserveOptions: Record<string, string>;
    regulatedWarnTitle: string;
    regulatedWarnBody: string;
  };
  step3: {
    heading: string;
    subtitle: string;
    movingWithFamilyTitle: string;
    movingWithFamilySubtitle: string;
    goingSolo: string;
    withFamily: string;
    groupCompositionLabel: string;
    compCouple: string;
    compFamilyWithKids: string;
    dependentsCountLabel: string;
    dependentsListHeader: string;
    addBtn: string;
    memberNamePlaceholder: string;
    memberNameAria: (idx: number) => string;
    memberRelAria: (idx: number) => string;
    memberDobAria: (idx: number) => string;
    removeMemberAria: string;
    relationships: Record<string, string>;
    brazilianCheckbox: string;
    whichNatPlaceholder: string;
    memberNatAria: (idx: number) => string;
    studentToggle: string;
    disabilityToggle: string;
    bothParentsToggle: string;
    soleCustodyToggle: string;
    ageYearsSuffix: (age: number) => string;
    exemptFees: string;
    eligibleNoAgeLimit: string;
    recommendOwnFiling: string;
    familyInChileTitle: string;
    familyInChileSubtitle: string;
    tieTypeLabel: string;
    tieTypes: Record<string, string>;
    relativeStatusLabel: string;
    statusChilean: string;
    statusPr: string;
    statusTemp: string;
    formalizedTieLabel: string;
    formalizedYes: string;
    formalizedNo: string;
    historyTitle: string;
    historySubtitle: string;
    allCleanTitle: string;
    allCleanDesc: string;
    detailsToggleTitle: string;
    detailsToggleDesc: string;
    riskItems: Record<RiskFieldKey, { label: string; hint: string }>;
    consultantChoice: string;
    otherCountryTitle: string;
    otherCountrySubtitle: string;
    otherCountryPlaceholder: string;
    cleanConfirmed: string;
  };
  step4: {
    heading: string;
    subtitle: string;
    timelineLabel: string;
    timelines: Record<string, string>;
    checklistHeading: (subcat: string) => string;
    checkedCount: (checked: number, total: number) => string;
    extraDocsTitle: string;
    extraDocsSummary: (total: number, apostilles: number, translations: number) => string;
    extraDocsHint: string;
    suggestBtn: string;
    suggestAdded: (count: number) => string;
    suggestAlreadyDone: string;
    allCategories: string;
    categoryShortLabels: Record<ExtraDocumentCategory, string>;
    categoryFullLabels: Record<ExtraDocumentCategory, string>;
    searchPlaceholder: string;
    searchAria: string;
    otherDocPlaceholder: string;
    legalizationSummary: (apostilles: number, translations: number) => string;
    profileSummaryTitle: string;
    editSituationObjective: string;
    editFamilyHistory: string;
    dependentsSummary: (count: number, minors: number) => string;
    individualSummary: string;
    reviewBtn: string;
    lgpdPrefix: string;
    lgpdLawName: string;
    lgpdAnd: string;
    lgpdTermLink: (version: string) => string;
  };
}

const PT_BR: DiagnosticStepsCopy = {
  common: {
    yes: 'Sim',
    no: 'Não',
    selectPlaceholder: 'Selecione...',
    preferNotToSay: 'Prefiro não informar',
  },
  step2: {
    heading: '2. Situação atual e objetivo no Chile',
    subtitle: 'Indique onde você está hoje, o que busca no Chile e a situação do seu passaporte.',
    locationLabel: 'Onde você está agora?',
    locationHint: 'Define se o protocolo pode ser feito dentro ou fora do Chile (Ley Nº 21.325)',
    locationAria: 'Localização atual',
    locations: {
      'No Brasil': { title: 'No Brasil', subtitle: 'Planejando a mudança a partir do Brasil' },
      'No Chile como turista': { title: 'No Chile (turista)', subtitle: 'Em permanência transitória de até 90 dias' },
      'No Chile com residência': { title: 'No Chile (residente)', subtitle: 'Já possui residência vigente ou renovação' },
      'Em outro país': { title: 'Em outro país', subtitle: 'Reside atualmente fora do Brasil e do Chile' },
    },
    residentDetailsTitle: 'Detalhes da residência vigente',
    residentDetailsWindow: 'Janela legal de renovação / Definitiva: 90 a 10 dias (D.S. Nº 296/2022)',
    residentSubcatLabel: 'Subcategoria atual',
    residentSubcatPlaceholder: 'Selecione sua subcategoria...',
    residentNoDefinitivaWarn: 'Esta subcategoria não leva diretamente à Definitiva — avaliamos mudança dentro do Chile.',
    residentMonthsLabel: 'Meses de residência vigente',
    residentExpiryDateLabel: 'Data de vencimento (opcional)',
    residentTimeToExpiryLabel: 'Prazo até o vencimento',
    residentExpiryMore90: 'Mais de 90 dias',
    residentExpiry90to10: 'Entre 90 e 10 dias (janela legal aberta)',
    residentExpiryLess10: 'Menos de 10 dias (urgente)',
    residentExpiryExpired: 'Já vencida',
    residentMonthsOutLabel: 'Meses fora do Chile nos últimos 12 meses (Art. 79 Ley Nº 21.325)',
    touristTitle: 'Controle de permanência como turista (Art. 50 / Art. 107 Ley Nº 21.325)',
    touristWindow: 'Prazo inicial de 90 dias (+90d via prorrogação)',
    touristEntryDateLabel: 'Data de entrada (opcional)',
    touristTimeLabel: 'Tempo atual no Chile',
    touristUpTo74: 'Até 74 dias (regular)',
    tourist75to90: '75 a 90 dias (janela de prorrogação)',
    tourist91to180: '91 a 180 dias (exige prorrogação)',
    touristOver180: 'Mais de 180 dias (irregularidade)',
    touristExtendedLabel: 'Já prorrogou (+90 dias)?',
    touristExtendedNo: 'Não prorroguei',
    touristExtendedYes: 'Sim, já prorroguei',
    objectiveLabel: 'Qual é o seu principal objetivo no Chile?',
    objectiveAria: 'Objetivo principal no Chile',
    hideMoreObjectives: 'Ocultar opções específicas',
    showMoreObjectives: 'Outros objetivos específicos (9)',
    objectives: {
      explorar: { title: 'Morar e trabalhar livremente', subtitle: 'Acordo Mercosul — sem oferta prévia' },
      trabalho_formal: { title: 'Trabalho com proposta', subtitle: 'Contrato com empresa no Chile' },
      nomade_digital: { title: 'Trabalho remoto', subtitle: 'Renda do Brasil ou exterior' },
      empreender_investir: { title: 'Empreender ou investir', subtitle: 'Abrir empresa ou aportar capital' },
      estudar: { title: 'Estudar no Chile', subtitle: 'Graduação, pós ou intercâmbio' },
      aposentado_renda: { title: 'Aposentadoria ou renda', subtitle: 'INSS, aluguéis ou renda passiva' },
      servicos_90d: { title: 'Serviços / projeto (+90 dias)', subtitle: 'Atividade profissional remunerada' },
      dependente_titular: { title: 'Acompanhar titular de visto', subtitle: 'Cônjuge, filhos ou dependente' },
      ex_titular_definitiva: { title: 'Recuperar Definitiva (Cód. 12)', subtitle: 'Já teve Residência Definitiva antes' },
      negocios_multipla_entrada: { title: 'Negócios múltipla entrada (Cód. 14)', subtitle: 'Viagens executivas frequentes' },
      acordo_internacional: { title: 'Outro acordo internacional (Cód. 08)', subtitle: 'Working Holiday / Aliança do Pacífico' },
      tratamento_medico: { title: 'Tratamento médico (Cód. 10)', subtitle: 'Centro acreditado no Chile' },
      religioso: { title: 'Atividade religiosa (Cód. 09)', subtitle: 'Entidade reconhecida no Chile' },
      temporada: { title: 'Trabalho sazonal (Cód. 04)', subtitle: 'Contrato por temporada específica' },
      humanitario: { title: 'Razões humanitárias', subtitle: 'Gestante, proteção ou refúgio' },
    },
    jobOfferLabel: 'Já possui contrato assinado ou oferta formal de empresa no Chile?',
    jobContractNotarizedLabel: 'O contrato já está assinado em Notaría Pública no Chile por empregador com RUT ativo?',
    jobContractNotarizedHint: 'Exigência do Decreto Supremo Nº 177/2022 para a Subcategoria 02.',
    studyEnrollmentLabel: 'Já possui matrícula ou carta de aceitação de instituição reconhecida pelo Estado chileno?',
    studyEnrollmentHint: 'Sem matrícula formal, avaliamos rotas alternativas como o Acordo Mercosul.',
    passiveIncomeLabel: 'Possui comprovação mensal de aposentadoria (INSS) ou renda passiva recorrente?',
    passiveIncomeRangeLabel: 'Faixa aproximada da renda passiva mensal (USD)',
    incomeBelow1000: 'Abaixo de USD 1.000/mês',
    income1000to2500: 'Entre USD 1.000 e USD 2.500/mês',
    incomeAbove2500: 'Acima de USD 2.500/mês',
    capitalOriginLabel: 'Possui capital com origem lícita comprovada (IR, extratos, contratos) para investir?',
    investOver500kLabel: 'O projeto de investimento ultrapassa USD 500.000 (critério InvestChile)?',
    investOver500kHint: 'Para valores menores, brasileiros costumam ter rota mais ágil via Acordo Mercosul.',
    medicalCertLabel: 'Já possui laudo de instituição acreditada no Chile e comprovação de custeio?',
    religiousLetterLabel: 'Já possui carta de respaldo de entidade religiosa registrada no Chile?',
    seasonalContractLabel: 'Já possui contrato de trabalho sazonal assinado com empregador no Chile?',
    humanitarianLabel: 'Qual hipótese humanitária se aplica ao seu caso? (D.S. Nº 177/2022)',
    humanitarianPlaceholder: 'Selecione a hipótese...',
    humanitarianOptions: {
      gestante: 'Gestante em acompanhamento de saúde no Chile',
      violencia_domestica: 'Vítima de violência intrafamiliar ou de gênero',
      menor_desacompanhado: 'Criança ou adolescente em situação de proteção',
      refugio_asilo: 'Solicitação de refúgio ou proteção internacional',
      outro: 'Outra situação humanitária',
    },
    dependentHolderLabel: 'O titular principal já possui residência vigente ou protocolo em andamento no SERMIG?',
    formerPrRecordLabel: 'Possui registro ou certificado da antiga Residência Definitiva / RUT?',
    formerPrRecordHint: 'Subcategoria 12 (D.S. Nº 177/2022) — pode encurtar retorno à Definitiva para 12 meses.',
    formerPrReasonLabel: 'Motivo da perda da Residência Definitiva anterior',
    formerPrReasonPlaceholder: 'Selecione o motivo...',
    formerPrReasons: {
      ausencia_mais_2_anos: 'Ausência superior a 2 anos fora do Chile (Art. 83)',
      renuncia: 'Renúncia voluntária',
      revogacao: 'Revogação administrativa pelo SERMIG',
      outro: 'Outro / não tenho certeza',
    },
    businessInviteLabel: 'Possui carta-convite de empresa chilena ou vínculo corporativo?',
    businessInviteHint: 'Subcategoria 14 — permite múltiplas entradas curtas, sem conduzir à Definitiva.',
    agreementLabel: 'Qual acordo internacional se aplica? (Subcategoria 08)',
    agreementPlaceholder: 'Selecione o acordo...',
    agreementOptions: {
      working_holiday: 'Working Holiday (jovens 18–30/35 anos)',
      alianca_pacifico: 'Aliança do Pacífico (Colômbia, México, Peru)',
      outro_bilateral: 'Outro acordo bilateral',
    },
    brazilianNatLabel: 'Possui nacionalidade brasileira?',
    brazilianNatHint: 'Ativa elegibilidade ao Acordo Internacional Mercosul (Subcategoria 15).',
    passportStatusLabel: 'Situação do passaporte',
    passportValid: 'Válido',
    passportExpired: 'Vencido',
    passportNone: 'Não possuo',
    passportValidityMonths: 'Validade (meses)',
    passportLowValidityWarn: 'Recomendado mínimo de 12 meses de validade no protocolo SERMIG para evitar vencimento antes do Estampado.',
    optionalToggleTitle: 'Dados complementares para refinar o plano (opcional)',
    optionalFilledCount: (count) => `· ${count} preenchido(s)`,
    optionalToggleSubtitle: 'Data de nascimento, segunda nacionalidade, profissão regulamentada e reserva financeira',
    dobLabel: 'Data de nascimento',
    ageBracketLabel: 'Faixa etária',
    ageAdult: 'Maior de 18 anos',
    ageMinorWithParents: 'Menor de 18 com pais',
    ageMinorAlone: 'Menor de 18 desacompanhado',
    maritalStatusLabel: 'Estado civil',
    maritalOptions: {
      'Solteiro(a)': 'Solteiro(a)',
      'Casado(a)': 'Casado(a)',
      'União Estável / AUC': 'União Estável / AUC',
      'Divorciado(a)': 'Divorciado(a)',
      'Viúvo(a)': 'Viúvo(a)',
    },
    secondNatLabel: 'Possui segunda nacionalidade?',
    whichSecondNatLabel: 'Qual segunda nacionalidade?',
    whichSecondNatPlaceholder: 'Ex.: Argentina, Uruguaia, Italiana, Portuguesa',
    mercosulSecondNatBadge: 'Elegível ao Acordo Internacional Mercosul (Subcategoria 15).',
    recentTouristExitLabel: 'Esteve no Chile recentemente como turista com alguma pendência de saída?',
    workModalityLabel: 'Modalidade de trabalho / renda',
    workModalityOptions: {
      remoto_exterior: 'Trabalho remoto (Brasil / exterior)',
      emprego_chile: 'Emprego formal em empresa chilena',
      autonomo_empresa: 'Autônomo / empresário / investidor',
      nao_trabalha: 'Estudante / aposentado / sem renda laboral',
    },
    educationLabel: 'Escolaridade',
    educationOptions: {
      medio_tecnico: 'Ensino médio ou técnico',
      superior: 'Graduação / ensino superior',
      pos_mestrado_doutorado: 'Pós-graduação / mestrado / doutorado',
    },
    regulatedProfLabel: 'Profissão regulamentada?',
    notInformed: 'Não informado',
    regulatedNo: 'Não / área livre',
    regulatedYes: 'Sim (Saúde, Direito, Eng., Arq.)',
    reserveLabel: 'Reserva inicial estimada (USD)',
    reserveOptions: {
      ate_3000: 'Até USD 3.000',
      '3000_10000': 'De USD 3.000 a USD 10.000',
      acima_10000: 'Acima de USD 10.000',
    },
    regulatedWarnTitle: 'Revalidação no Chile (D.F.L. Nº 3/2006 · Univ. de Chile / MINEDUC):',
    regulatedWarnBody: 'profissões regulamentadas (como Medicina via EUNACOM, Direito, Odontologia, Psicologia e Engenharia) exigem apostilamento de diploma, histórico e ementas ainda no Brasil.',
  },
  step3: {
    heading: '3. Família e histórico migratório',
    subtitle: 'Reunimos aqui quem vai com você, eventuais familiares já no Chile e uma checagem rápida do seu histórico (LGPD).',
    movingWithFamilyTitle: 'Vai se mudar acompanhado(a) de cônjuge ou filhos?',
    movingWithFamilySubtitle: 'Calcula isenção de taxa SERMIG (<18 anos) e lista documental individual.',
    goingSolo: 'Não, vou só',
    withFamily: 'Sim, com família',
    groupCompositionLabel: 'Composição do grupo',
    compCouple: 'Casal (Titular + Cônjuge)',
    compFamilyWithKids: 'Família com filhos / dependentes',
    dependentsCountLabel: 'Quantidade de dependentes',
    dependentsListHeader: 'Dependentes (informe nome e nascimento para regras exatas)',
    addBtn: 'Adicionar',
    memberNamePlaceholder: 'Nome do familiar',
    memberNameAria: (idx) => `Nome do familiar ${idx + 1}`,
    memberRelAria: (idx) => `Parentesco do familiar ${idx + 1}`,
    memberDobAria: (idx) => `Data de nascimento do familiar ${idx + 1}`,
    removeMemberAria: 'Remover familiar',
    relationships: {
      'Cônjuge': 'Cônjuge',
      'Companheiro(a)': 'Companheiro(a)',
      'Filho(a)': 'Filho(a)',
      'Enteado(a)': 'Enteado(a)',
      'Pai/Mãe': 'Pai/Mãe',
      Outro: 'Outro',
    },
    brazilianCheckbox: 'Brasileiro(a)',
    whichNatPlaceholder: 'Qual nacionalidade?',
    memberNatAria: (idx) => `Nacionalidade do familiar ${idx + 1}`,
    studentToggle: 'Estudante (18–24)',
    disabilityToggle: 'PcD (Art. 74)',
    bothParentsToggle: 'Viaja com ambos os pais',
    soleCustodyToggle: 'Guarda unilateral',
    ageYearsSuffix: (age) => `${age} anos · `,
    exemptFees: 'Isento taxa SERMIG + PF',
    eligibleNoAgeLimit: 'Elegível sem limite de idade',
    recommendOwnFiling: 'Recomendado protocolo próprio',
    familyInChileTitle: 'Já tem cônjuge, união civil, filho(a) chileno(a) ou pais morando no Chile?',
    familyInChileSubtitle: 'Pode habilitar Reunificação Familiar (inclusive pedido de dentro do Chile).',
    tieTypeLabel: 'Tipo de vínculo',
    tieTypes: {
      'Cônjuge/União Civil': 'Cônjuge / União Civil',
      'Filho(a) chileno(a)': 'Filho(a) chileno(a)',
      'Pais/Dependente': 'Pais / Dependente direto',
      Outro: 'Outro',
    },
    relativeStatusLabel: 'Status no Chile',
    statusChilean: 'Cidadão chileno',
    statusPr: 'Residente Definitivo',
    statusTemp: 'Residente Temporal',
    formalizedTieLabel: 'Vínculo formalizado?',
    formalizedYes: 'Sim (casamento / AUC / certidão)',
    formalizedNo: 'Ainda não formalizado',
    historyTitle: 'Histórico migratório e antecedentes (sigilo LGPD)',
    historySubtitle: 'Você já teve overstay, orden de abandono, visto rejeitado, entrada irregular, expulsão ou anotação criminal?',
    allCleanTitle: 'Tudo certo — nenhum imprevisto',
    allCleanDesc: 'Marca todas as 6 checagens de risco como “Não” em 1 clique.',
    detailsToggleTitle: 'Tenho um detalhe / revisar item a item',
    detailsToggleDesc: 'Responda cada ponto ou escolha “Falar com consultor”.',
    riskItems: {
      overstay: {
        label: 'Já excedeu o prazo de permanência regular (Overstay) no Chile?',
        hint: 'Permanecer além dos 90 dias de turismo ou após visto vencido.',
      },
      ordenAbandono: {
        label: 'Já recebeu Orden de Abandono ou notificação de saída?',
        hint: 'Resolução administrativa da Ley Nº 21.325 determinando saída.',
      },
      rejeicaoAnterior: {
        label: 'Teve algum pedido de visto ou residência rejeitado pelo SERMIG?',
        hint: 'Ajuda a revisar o motivo anterior e evitar nova negativa.',
      },
      antecedentesCriminais: {
        label: 'Possui alguma anotação em certidão de antecedentes criminais?',
        hint: 'O SERMIG exige certidão da Polícia Federal apostilada.',
      },
      ingressoPassoNaoHabilitado: {
        label: 'Já entrou no Chile por passo fronteiriço não habilitado (sem registro PDI)?',
        hint: 'Art. 32 nº 3 / Ley Nº 21.655 — exige avaliação jurídica individual.',
      },
      expulsaoProibicaoIngresso: {
        label: 'Possui decreto de expulsão ou proibição vigente de ingresso no Chile?',
        hint: 'Arts. 32, 127 e 136 da Ley Nº 21.325.',
      },
    },
    consultantChoice: 'Consultor',
    otherCountryTitle: 'Morou mais de 1 ano em outro país (além do Brasil) nos últimos 5 anos?',
    otherCountrySubtitle: 'O SERMIG pode pedir antecedentes criminais desse país (D.S. Nº 177/2022).',
    otherCountryPlaceholder: 'Quais países? Ex.: Portugal, Estados Unidos, Argentina',
    cleanConfirmed: 'Histórico migratório regular confirmado. Você pode avançar para a etapa final.',
  },
  step4: {
    heading: '4. Documentos e geração do seu plano',
    subtitle: 'Marque o que você já tem pronto para calcularmos a ordem ideal de emissão e liberar seu Plano Migratório.',
    timelineLabel: 'Quando pretende iniciar o protocolo?',
    timelines: {
      'Imediato (até 30 dias)': 'Até 30 dias',
      '1 a 3 meses': '1 a 3 meses',
      '3 a 6 meses': '3 a 6 meses',
      'Mais de 6 meses': '+6 meses',
    },
    checklistHeading: (subcat) => `Documentos que você já tem em mãos (${subcat})`,
    checkedCount: (checked, total) => `${checked}/${total} marcados`,
    extraDocsTitle: 'Vai levar diplomas, CNH, certificados ou outros documentos para validar? (opcional)',
    extraDocsSummary: (total, apostilles, translations) =>
      `${total} selecionado(s) · ${apostilles} apostila(s) · ${translations} tradução(ões)`,
    extraDocsHint: 'Clique para verificar Apostila de Haia e Tradução Oficial de documentos extras.',
    suggestBtn: 'Sugerir para meu perfil',
    suggestAdded: (count) => `${count} documento(s) sugerido(s) para o seu perfil.`,
    suggestAlreadyDone: 'Os documentos sugeridos para o seu perfil já estão selecionados.',
    allCategories: 'Todas',
    categoryShortLabels: {
      academicos: 'Acadêmicos',
      profissionais: 'Profissionais',
      civis_familiares: 'Civis',
      financeiros_previdenciarios: 'Financeiros',
      saude_transito_residencia: 'Saúde / Trânsito',
    },
    categoryFullLabels: {
      academicos: 'Acadêmicos & Diplomas',
      profissionais: 'Profissionais & Registro',
      civis_familiares: 'Civis & Familiares',
      financeiros_previdenciarios: 'Financeiros & Previdência',
      saude_transito_residencia: 'Saúde, Trânsito & Residência',
    },
    searchPlaceholder: 'Buscar diploma, CNH...',
    searchAria: 'Buscar documento extra',
    otherDocPlaceholder: 'Outro documento específico? Separe por vírgula (ex.: Diploma Mestrado, Certidão Divórcio)',
    legalizationSummary: (apostilles, translations) =>
      `Resumo legalização: ${apostilles} apostila(s) · ${translations} tradução(ões) obrigatória(s)`,
    profileSummaryTitle: 'Resumo do seu perfil',
    editSituationObjective: 'Situação/Objetivo',
    editFamilyHistory: 'Família/Histórico',
    dependentsSummary: (count, minors) =>
      `${count} dependente(s)${minors > 0 ? ` (${minors} menor)` : ''}`,
    individualSummary: 'Individual',
    reviewBtn: 'Revisar',
    lgpdPrefix: 'Concordo com o tratamento dos meus dados exclusivamente para pré-análise migratória e contato da consultoria, nos termos da ',
    lgpdLawName: 'LGPD (Lei nº 13.709/2018)',
    lgpdAnd: ' e do ',
    lgpdTermLink: (version) => `Termo LGPD (v${version})`,
  },
};

const EN_US: DiagnosticStepsCopy = {
  common: {
    yes: 'Yes',
    no: 'No',
    selectPlaceholder: 'Select...',
    preferNotToSay: 'Prefer not to say',
  },
  step2: {
    heading: '2. Current situation and goal in Chile',
    subtitle: 'Tell us where you are today, your main goal in Chile, and your passport status.',
    locationLabel: 'Where are you right now?',
    locationHint: 'Determines whether filing can be done inside or outside Chile (Law No. 21,325)',
    locationAria: 'Current location',
    locations: {
      'No Brasil': { title: 'In Brazil', subtitle: 'Planning your move from Brazil' },
      'No Chile como turista': { title: 'In Chile (tourist)', subtitle: 'Transient stay of up to 90 days' },
      'No Chile com residência': { title: 'In Chile (resident)', subtitle: 'Already hold active residence or renewal' },
      'Em outro país': { title: 'In another country', subtitle: 'Currently living outside Brazil and Chile' },
    },
    residentDetailsTitle: 'Current residence details',
    residentDetailsWindow: 'Legal renewal / Permanent Residence window: 90 to 10 days (D.S. No. 296/2022)',
    residentSubcatLabel: 'Current subcategory',
    residentSubcatPlaceholder: 'Select your subcategory...',
    residentNoDefinitivaWarn: 'This subcategory does not lead directly to Permanent Residence — we evaluate switching inside Chile.',
    residentMonthsLabel: 'Months of current residence',
    residentExpiryDateLabel: 'Expiration date (optional)',
    residentTimeToExpiryLabel: 'Time until expiration',
    residentExpiryMore90: 'More than 90 days',
    residentExpiry90to10: 'Between 90 and 10 days (legal window open)',
    residentExpiryLess10: 'Less than 10 days (urgent)',
    residentExpiryExpired: 'Already expired',
    residentMonthsOutLabel: 'Months outside Chile in the last 12 months (Art. 79 Law No. 21,325)',
    touristTitle: 'Tourist stay check (Art. 50 / Art. 107 Law No. 21,325)',
    touristWindow: 'Initial 90-day stay (+90d extension possible)',
    touristEntryDateLabel: 'Entry date (optional)',
    touristTimeLabel: 'Current time in Chile',
    touristUpTo74: 'Up to 74 days (regular)',
    tourist75to90: '75 to 90 days (extension window)',
    tourist91to180: '91 to 180 days (extension required)',
    touristOver180: 'Over 180 days (irregular)',
    touristExtendedLabel: 'Already extended (+90 days)?',
    touristExtendedNo: 'Not extended',
    touristExtendedYes: 'Yes, already extended',
    objectiveLabel: 'What is your main goal in Chile?',
    objectiveAria: 'Main goal in Chile',
    hideMoreObjectives: 'Hide specific options',
    showMoreObjectives: 'Other specific goals (9)',
    objectives: {
      explorar: { title: 'Live and work freely', subtitle: 'Mercosur Agreement — no job offer needed' },
      trabalho_formal: { title: 'Job offer / contract', subtitle: 'Contract with a company in Chile' },
      nomade_digital: { title: 'Remote work', subtitle: 'Income from Brazil or abroad' },
      empreender_investir: { title: 'Start a business / invest', subtitle: 'Open a company or invest capital' },
      estudar: { title: 'Study in Chile', subtitle: 'Degree, postgrad, or exchange' },
      aposentado_renda: { title: 'Retirement or passive income', subtitle: 'Pension, rentals, or passive income' },
      servicos_90d: { title: 'Services / project (+90 days)', subtitle: 'Paid professional activity' },
      dependente_titular: { title: 'Join a visa holder', subtitle: 'Spouse, children, or dependent' },
      ex_titular_definitiva: { title: 'Recover Permanent Res. (Code 12)', subtitle: 'Previously held Permanent Residence' },
      negocios_multipla_entrada: { title: 'Multiple-entry business (Code 14)', subtitle: 'Frequent executive travel' },
      acordo_internacional: { title: 'Other intl. agreement (Code 08)', subtitle: 'Working Holiday / Pacific Alliance' },
      tratamento_medico: { title: 'Medical treatment (Code 10)', subtitle: 'Accredited facility in Chile' },
      religioso: { title: 'Religious activity (Code 09)', subtitle: 'Recognized entity in Chile' },
      temporada: { title: 'Seasonal work (Code 04)', subtitle: 'Fixed seasonal contract' },
      humanitario: { title: 'Humanitarian grounds', subtitle: 'Pregnancy, protection, or asylum' },
    },
    jobOfferLabel: 'Do you already have a signed contract or formal job offer from a Chilean company?',
    jobContractNotarizedLabel: 'Is the contract already notarized in Chile by an employer with an active RUT?',
    jobContractNotarizedHint: 'Requirement under Supreme Decree No. 177/2022 for Subcategory 02.',
    studyEnrollmentLabel: 'Do you already have enrollment or an acceptance letter from a state-recognized institution in Chile?',
    studyEnrollmentHint: 'Without formal enrollment, we evaluate alternatives like the Mercosur Agreement.',
    passiveIncomeLabel: 'Do you have monthly proof of pension or recurring passive income?',
    passiveIncomeRangeLabel: 'Approximate monthly passive income range (USD)',
    incomeBelow1000: 'Below USD 1,000/month',
    income1000to2500: 'Between USD 1,000 and USD 2,500/month',
    incomeAbove2500: 'Above USD 2,500/month',
    capitalOriginLabel: 'Do you have documented lawful-origin capital (tax returns, statements, contracts) to invest?',
    investOver500kLabel: 'Does the investment project exceed USD 500,000 (InvestChile threshold)?',
    investOver500kHint: 'For smaller amounts, Brazilians usually have a faster route via the Mercosur Agreement.',
    medicalCertLabel: 'Do you already have a report from an accredited institution in Chile and proof of funding?',
    religiousLetterLabel: 'Do you already have a sponsorship letter from a religious entity registered in Chile?',
    seasonalContractLabel: 'Do you already have a signed seasonal work contract with a Chilean employer?',
    humanitarianLabel: 'Which humanitarian ground applies to your case? (D.S. No. 177/2022)',
    humanitarianPlaceholder: 'Select ground...',
    humanitarianOptions: {
      gestante: 'Pregnant receiving healthcare in Chile',
      violencia_domestica: 'Victim of domestic or gender-based violence',
      menor_desacompanhado: 'Child or teen in a protection situation',
      refugio_asilo: 'Refugee or international protection request',
      outro: 'Other humanitarian situation',
    },
    dependentHolderLabel: 'Does the principal holder already have active residence or a pending SERMIG filing?',
    formerPrRecordLabel: 'Do you have records or a certificate of your former Permanent Residence / RUT?',
    formerPrRecordHint: 'Subcategory 12 (D.S. No. 177/2022) — may shorten return to Permanent Residence to 12 months.',
    formerPrReasonLabel: 'Reason for losing your previous Permanent Residence',
    formerPrReasonPlaceholder: 'Select reason...',
    formerPrReasons: {
      ausencia_mais_2_anos: 'Absence over 2 years outside Chile (Art. 83)',
      renuncia: 'Voluntary renunciation',
      revogacao: 'Administrative revocation by SERMIG',
      outro: 'Other / not sure',
    },
    businessInviteLabel: 'Do you have an invitation letter from a Chilean company or corporate tie?',
    businessInviteHint: 'Subcategory 14 — allows short multiple entries without leading to Permanent Residence.',
    agreementLabel: 'Which international agreement applies? (Subcategory 08)',
    agreementPlaceholder: 'Select agreement...',
    agreementOptions: {
      working_holiday: 'Working Holiday (ages 18–30/35)',
      alianca_pacifico: 'Pacific Alliance (Colombia, Mexico, Peru)',
      outro_bilateral: 'Other bilateral agreement',
    },
    brazilianNatLabel: 'Do you hold Brazilian nationality?',
    brazilianNatHint: 'Unlocks eligibility for the Mercosur International Agreement (Subcategory 15).',
    passportStatusLabel: 'Passport status',
    passportValid: 'Valid',
    passportExpired: 'Expired',
    passportNone: 'None',
    passportValidityMonths: 'Validity (months)',
    passportLowValidityWarn: 'At least 12 months validity is recommended when filing with SERMIG to avoid expiration before visa stamping.',
    optionalToggleTitle: 'Additional details to refine your plan (optional)',
    optionalFilledCount: (count) => `· ${count} filled`,
    optionalToggleSubtitle: 'Date of birth, second nationality, regulated profession, and financial reserve',
    dobLabel: 'Date of birth',
    ageBracketLabel: 'Age group',
    ageAdult: '18 or older',
    ageMinorWithParents: 'Under 18 with parents',
    ageMinorAlone: 'Under 18 unaccompanied',
    maritalStatusLabel: 'Marital status',
    maritalOptions: {
      'Solteiro(a)': 'Single',
      'Casado(a)': 'Married',
      'União Estável / AUC': 'Civil Union / AUC',
      'Divorciado(a)': 'Divorced',
      'Viúvo(a)': 'Widowed',
    },
    secondNatLabel: 'Do you hold a second nationality?',
    whichSecondNatLabel: 'Which second nationality?',
    whichSecondNatPlaceholder: 'e.g., Argentine, Uruguayan, Italian, Portuguese',
    mercosulSecondNatBadge: 'Eligible for the Mercosur International Agreement (Subcategory 15).',
    recentTouristExitLabel: 'Were you recently in Chile as a tourist with any pending departure issue?',
    workModalityLabel: 'Work / income modality',
    workModalityOptions: {
      remoto_exterior: 'Remote work (Brazil / abroad)',
      emprego_chile: 'Formal job at a Chilean company',
      autonomo_empresa: 'Self-employed / founder / investor',
      nao_trabalha: 'Student / retiree / no work income',
    },
    educationLabel: 'Education level',
    educationOptions: {
      medio_tecnico: 'High school or technical',
      superior: "Bachelor's / university degree",
      pos_mestrado_doutorado: 'Postgrad / master’s / doctorate',
    },
    regulatedProfLabel: 'Regulated profession?',
    notInformed: 'Not specified',
    regulatedNo: 'No / unregulated field',
    regulatedYes: 'Yes (Health, Law, Eng., Arch.)',
    reserveLabel: 'Estimated initial savings (USD)',
    reserveOptions: {
      ate_3000: 'Up to USD 3,000',
      '3000_10000': 'USD 3,000 to USD 10,000',
      acima_10000: 'Above USD 10,000',
    },
    regulatedWarnTitle: 'Degree recognition in Chile (D.F.L. No. 3/2006 · Univ. de Chile / MINEDUC):',
    regulatedWarnBody: 'regulated professions (Medicine via EUNACOM, Law, Dentistry, Psychology, Engineering) require apostilled diploma, transcripts, and syllabi prepared in advance.',
  },
  step3: {
    heading: '3. Family and immigration history',
    subtitle: 'Tell us who is moving with you, any family already in Chile, and complete a quick confidential history check (LGPD).',
    movingWithFamilyTitle: 'Are you moving with a spouse or children?',
    movingWithFamilySubtitle: 'Calculates SERMIG fee exemption (<18 yrs) and individual document lists.',
    goingSolo: 'No, going solo',
    withFamily: 'Yes, with family',
    groupCompositionLabel: 'Group composition',
    compCouple: 'Couple (Principal + Spouse)',
    compFamilyWithKids: 'Family with children / dependents',
    dependentsCountLabel: 'Number of dependents',
    dependentsListHeader: 'Dependents (enter name and birth date for exact rules)',
    addBtn: 'Add',
    memberNamePlaceholder: 'Family member name',
    memberNameAria: (idx) => `Family member ${idx + 1} name`,
    memberRelAria: (idx) => `Family member ${idx + 1} relationship`,
    memberDobAria: (idx) => `Family member ${idx + 1} birth date`,
    removeMemberAria: 'Remove family member',
    relationships: {
      'Cônjuge': 'Spouse',
      'Companheiro(a)': 'Partner',
      'Filho(a)': 'Child',
      'Enteado(a)': 'Stepchild',
      'Pai/Mãe': 'Parent',
      Outro: 'Other',
    },
    brazilianCheckbox: 'Brazilian',
    whichNatPlaceholder: 'Which nationality?',
    memberNatAria: (idx) => `Family member ${idx + 1} nationality`,
    studentToggle: 'Student (18–24)',
    disabilityToggle: 'Disability (Art. 74)',
    bothParentsToggle: 'Traveling with both parents',
    soleCustodyToggle: 'Sole custody',
    ageYearsSuffix: (age) => `${age} yrs · `,
    exemptFees: 'SERMIG + PF fee exempt',
    eligibleNoAgeLimit: 'Eligible with no age limit',
    recommendOwnFiling: 'Own filing recommended',
    familyInChileTitle: 'Do you already have a spouse, civil partner, Chilean child, or parents living in Chile?',
    familyInChileSubtitle: 'May unlock Family Reunification (including filing from inside Chile).',
    tieTypeLabel: 'Type of tie',
    tieTypes: {
      'Cônjuge/União Civil': 'Spouse / Civil Union',
      'Filho(a) chileno(a)': 'Chilean child',
      'Pais/Dependente': 'Parents / Direct dependent',
      Outro: 'Other',
    },
    relativeStatusLabel: 'Status in Chile',
    statusChilean: 'Chilean citizen',
    statusPr: 'Permanent Resident',
    statusTemp: 'Temporary Resident',
    formalizedTieLabel: 'Legally formalized?',
    formalizedYes: 'Yes (marriage / AUC / certificate)',
    formalizedNo: 'Not formalized yet',
    historyTitle: 'Immigration history and background (LGPD confidential)',
    historySubtitle: 'Have you ever had an overstay, departure order, rejected visa, irregular entry, expulsion, or criminal record?',
    allCleanTitle: 'All clear — no prior issues',
    allCleanDesc: 'Marks all 6 risk checks as “No” in 1 click.',
    detailsToggleTitle: 'I have a detail / review item by item',
    detailsToggleDesc: 'Answer each question or pick “Consultant”.',
    riskItems: {
      overstay: {
        label: 'Have you ever overstayed your authorized time in Chile?',
        hint: 'Staying beyond the 90-day tourist stay or an expired visa.',
      },
      ordenAbandono: {
        label: 'Have you ever received an Orden de Abandono or departure order?',
        hint: 'Administrative resolution under Law No. 21,325 ordering exit.',
      },
      rejeicaoAnterior: {
        label: 'Have you had a visa or residence application rejected by SERMIG?',
        hint: 'Helps us review the previous reason and prevent a new refusal.',
      },
      antecedentesCriminais: {
        label: 'Do you have any entry on your criminal background certificate?',
        hint: 'SERMIG requires an apostilled Federal Police certificate.',
      },
      ingressoPassoNaoHabilitado: {
        label: 'Have you entered Chile through an unauthorized border crossing (no PDI stamp)?',
        hint: 'Art. 32 no. 3 / Law No. 21,655 — requires individual legal review.',
      },
      expulsaoProibicaoIngresso: {
        label: 'Do you have an active expulsion order or entry ban for Chile?',
        hint: 'Arts. 32, 127 and 136 of Law No. 21,325.',
      },
    },
    consultantChoice: 'Consultant',
    otherCountryTitle: 'Did you live more than 1 year in another country (besides Brazil) in the last 5 years?',
    otherCountrySubtitle: 'SERMIG may require criminal records from that country (D.S. No. 177/2022).',
    otherCountryPlaceholder: 'Which countries? e.g., Portugal, United States, Argentina',
    cleanConfirmed: 'Clean immigration history confirmed. You can proceed to the final step.',
  },
  step4: {
    heading: '4. Documents and plan generation',
    subtitle: 'Check off what you already have ready so we can calculate the ideal order of issuance and generate your Immigration Plan.',
    timelineLabel: 'When do you plan to submit your application?',
    timelines: {
      'Imediato (até 30 dias)': 'Within 30 days',
      '1 a 3 meses': '1 to 3 months',
      '3 a 6 meses': '3 to 6 months',
      'Mais de 6 meses': '6+ months',
    },
    checklistHeading: (subcat) => `Documents you already have ready (${subcat})`,
    checkedCount: (checked, total) => `${checked}/${total} checked`,
    extraDocsTitle: 'Bringing diplomas, driver license, certificates, or other docs to validate? (optional)',
    extraDocsSummary: (total, apostilles, translations) =>
      `${total} selected · ${apostilles} apostille(s) · ${translations} translation(s)`,
    extraDocsHint: 'Click to check Hague Apostille and sworn translation requirements for extra docs.',
    suggestBtn: 'Suggest for my profile',
    suggestAdded: (count) => `${count} document(s) suggested for your profile.`,
    suggestAlreadyDone: 'The documents suggested for your profile are already selected.',
    allCategories: 'All',
    categoryShortLabels: {
      academicos: 'Academic',
      profissionais: 'Professional',
      civis_familiares: 'Civil',
      financeiros_previdenciarios: 'Financial',
      saude_transito_residencia: 'Health / Driving',
    },
    categoryFullLabels: {
      academicos: 'Academic & Diplomas',
      profissionais: 'Professional & Licensing',
      civis_familiares: 'Civil & Family',
      financeiros_previdenciarios: 'Financial & Pension',
      saude_transito_residencia: 'Health, Driving & Residence',
    },
    searchPlaceholder: 'Search diploma, license...',
    searchAria: 'Search extra document',
    otherDocPlaceholder: 'Another specific document? Separate by comma (e.g., Master diploma, Divorce certificate)',
    legalizationSummary: (apostilles, translations) =>
      `Legalization summary: ${apostilles} apostille(s) · ${translations} mandatory translation(s)`,
    profileSummaryTitle: 'Your profile summary',
    editSituationObjective: 'Situation/Goal',
    editFamilyHistory: 'Family/History',
    dependentsSummary: (count, minors) =>
      `${count} dependent(s)${minors > 0 ? ` (${minors} minor)` : ''}`,
    individualSummary: 'Individual',
    reviewBtn: 'Review',
    lgpdPrefix: 'I consent to the processing of my data exclusively for preliminary immigration review and consulting contact under ',
    lgpdLawName: 'LGPD (Law No. 13,709/2018)',
    lgpdAnd: ' and the ',
    lgpdTermLink: (version) => `LGPD Terms (v${version})`,
  },
};

const ES_CL: DiagnosticStepsCopy = {
  common: {
    yes: 'Sí',
    no: 'No',
    selectPlaceholder: 'Selecciona...',
    preferNotToSay: 'Prefiero no informar',
  },
  step2: {
    heading: '2. Situación actual y objetivo en Chile',
    subtitle: 'Indica dónde estás hoy, qué buscas en Chile y el estado de tu pasaporte.',
    locationLabel: '¿Dónde te encuentras ahora?',
    locationHint: 'Define si la solicitud puede hacerse dentro o fuera de Chile (Ley Nº 21.325)',
    locationAria: 'Ubicación actual',
    locations: {
      'No Brasil': { title: 'En Brasil', subtitle: 'Planificando el traslado desde Brasil' },
      'No Chile como turista': { title: 'En Chile (turista)', subtitle: 'Permanencia transitoria de hasta 90 días' },
      'No Chile com residência': { title: 'En Chile (residente)', subtitle: 'Ya tienes residencia vigente o renovación' },
      'Em outro país': { title: 'En otro país', subtitle: 'Resides actualmente fuera de Brasil y Chile' },
    },
    residentDetailsTitle: 'Detalles de la residencia vigente',
    residentDetailsWindow: 'Ventana legal de renovación / Definitiva: 90 a 10 días (D.S. Nº 296/2022)',
    residentSubcatLabel: 'Subcategoría actual',
    residentSubcatPlaceholder: 'Selecciona tu subcategoría...',
    residentNoDefinitivaWarn: 'Esta subcategoría no lleva directamente a la Definitiva — evaluamos cambio dentro de Chile.',
    residentMonthsLabel: 'Meses de residencia vigente',
    residentExpiryDateLabel: 'Fecha de vencimiento (opcional)',
    residentTimeToExpiryLabel: 'Plazo hasta el vencimiento',
    residentExpiryMore90: 'Más de 90 días',
    residentExpiry90to10: 'Entre 90 y 10 días (ventana legal abierta)',
    residentExpiryLess10: 'Menos de 10 días (urgente)',
    residentExpiryExpired: 'Ya vencida',
    residentMonthsOutLabel: 'Meses fuera de Chile en los últimos 12 meses (Art. 79 Ley Nº 21.325)',
    touristTitle: 'Control de permanencia como turista (Art. 50 / Art. 107 Ley Nº 21.325)',
    touristWindow: 'Plazo inicial de 90 días (+90d mediante prórroga)',
    touristEntryDateLabel: 'Fecha de ingreso (opcional)',
    touristTimeLabel: 'Tiempo actual en Chile',
    touristUpTo74: 'Hasta 74 días (regular)',
    tourist75to90: '75 a 90 días (ventana de prórroga)',
    tourist91to180: '91 a 180 días (requiere prórroga)',
    touristOver180: 'Más de 180 días (irregularidad)',
    touristExtendedLabel: '¿Ya prorrogaste (+90 días)?',
    touristExtendedNo: 'No he prorrogado',
    touristExtendedYes: 'Sí, ya prorrogé',
    objectiveLabel: '¿Cuál es tu principal objetivo en Chile?',
    objectiveAria: 'Objetivo principal en Chile',
    hideMoreObjectives: 'Ocultar opciones específicas',
    showMoreObjectives: 'Otros objetivos específicos (9)',
    objectives: {
      explorar: { title: 'Vivir y trabajar libremente', subtitle: 'Acuerdo Mercosur — sin oferta previa' },
      trabalho_formal: { title: 'Trabajo con oferta', subtitle: 'Contrato con empresa en Chile' },
      nomade_digital: { title: 'Trabajo remoto', subtitle: 'Renta de Brasil o exterior' },
      empreender_investir: { title: 'Emprender o invertir', subtitle: 'Crear empresa o aportar capital' },
      estudar: { title: 'Estudiar en Chile', subtitle: 'Pregrado, postgrado o intercambio' },
      aposentado_renda: { title: 'Jubilación o renta', subtitle: 'Pensión, arriendos o renta pasiva' },
      servicos_90d: { title: 'Servicios / proyecto (+90 días)', subtitle: 'Actividad profesional remunerada' },
      dependente_titular: { title: 'Acompañar a titular de visa', subtitle: 'Cónyuge, hijos o dependiente' },
      ex_titular_definitiva: { title: 'Recuperar Definitiva (Cód. 12)', subtitle: 'Ya tuviste Residencia Definitiva' },
      negocios_multipla_entrada: { title: 'Negocios múltiple entrada (Cód. 14)', subtitle: 'Viajes ejecutivos frecuentes' },
      acordo_internacional: { title: 'Otro acuerdo internacional (Cód. 08)', subtitle: 'Working Holiday / Alianza del Pacífico' },
      tratamento_medico: { title: 'Tratamiento médico (Cód. 10)', subtitle: 'Centro acreditado en Chile' },
      religioso: { title: 'Actividad religiosa (Cód. 09)', subtitle: 'Entidad reconocida en Chile' },
      temporada: { title: 'Trabajo de temporada (Cód. 04)', subtitle: 'Contrato por temporada específica' },
      humanitario: { title: 'Razones humanitarias', subtitle: 'Embarazo, protección o refugio' },
    },
    jobOfferLabel: '¿Ya tienes contrato firmado u oferta formal de empresa en Chile?',
    jobContractNotarizedLabel: '¿El contrato ya está firmado en Notaría Pública en Chile por empleador con RUT activo?',
    jobContractNotarizedHint: 'Exigencia del Decreto Supremo Nº 177/2022 para la Subcategoría 02.',
    studyEnrollmentLabel: '¿Ya tienes matrícula o carta de aceptación de una institución reconocida por el Estado chileno?',
    studyEnrollmentHint: 'Sin matrícula formal, evaluamos alternativas como el Acuerdo Mercosur.',
    passiveIncomeLabel: '¿Tienes comprobante mensual de jubilación o renta pasiva recurrente?',
    passiveIncomeRangeLabel: 'Rango aproximado de renta pasiva mensual (USD)',
    incomeBelow1000: 'Menos de USD 1.000/mes',
    income1000to2500: 'Entre USD 1.000 y USD 2.500/mes',
    incomeAbove2500: 'Más de USD 2.500/mes',
    capitalOriginLabel: '¿Tienes capital de origen lícito comprobado (impuestos, cartolas, contratos) para invertir?',
    investOver500kLabel: '¿El proyecto de inversión supera USD 500.000 (criterio InvestChile)?',
    investOver500kHint: 'Para montos menores, suele ser más ágil la ruta Mercosur.',
    medicalCertLabel: '¿Ya tienes informe de institución acreditada en Chile y respaldo económico?',
    religiousLetterLabel: '¿Ya tienes carta de respaldo de entidad religiosa registrada en Chile?',
    seasonalContractLabel: '¿Ya tienes contrato de trabajo de temporada firmado con empleador en Chile?',
    humanitarianLabel: '¿Qué hipótesis humanitaria aplica a tu caso? (D.S. Nº 177/2022)',
    humanitarianPlaceholder: 'Selecciona la hipótesis...',
    humanitarianOptions: {
      gestante: 'Gestante en control de salud en Chile',
      violencia_domestica: 'Víctima de violencia intrafamiliar o de género',
      menor_desacompanhado: 'Niño, niña o adolescente en situación de protección',
      refugio_asilo: 'Solicitud de refugio o protección internacional',
      outro: 'Otra situación humanitaria',
    },
    dependentHolderLabel: '¿El titular principal ya tiene residencia vigente o trámite en curso en SERMIG?',
    formerPrRecordLabel: '¿Tienes registro o certificado de tu antigua Residencia Definitiva / RUT?',
    formerPrRecordHint: 'Subcategoría 12 (D.S. Nº 177/2022) — puede acortar el retorno a la Definitiva a 12 meses.',
    formerPrReasonLabel: 'Motivo de pérdida de la Residencia Definitiva anterior',
    formerPrReasonPlaceholder: 'Selecciona el motivo...',
    formerPrReasons: {
      ausencia_mais_2_anos: 'Ausencia superior a 2 años fuera de Chile (Art. 83)',
      renuncia: 'Renuncia voluntaria',
      revogacao: 'Revocación administrativa por SERMIG',
      outro: 'Otro / no estoy seguro',
    },
    businessInviteLabel: '¿Tienes carta de invitación de empresa chilena o vínculo corporativo?',
    businessInviteHint: 'Subcategoría 14 — permite múltiples entradas cortas, sin llevar a Definitiva.',
    agreementLabel: '¿Qué acuerdo internacional aplica? (Subcategoría 08)',
    agreementPlaceholder: 'Selecciona el acuerdo...',
    agreementOptions: {
      working_holiday: 'Working Holiday (jóvenes 18–30/35 años)',
      alianca_pacifico: 'Alianza del Pacífico (Colombia, México, Perú)',
      outro_bilateral: 'Otro acuerdo bilateral',
    },
    brazilianNatLabel: '¿Tienes nacionalidad brasileña?',
    brazilianNatHint: 'Activa elegibilidad al Acuerdo Internacional Mercosur (Subcategoría 15).',
    passportStatusLabel: 'Estado del pasaporte',
    passportValid: 'Vigente',
    passportExpired: 'Vencido',
    passportNone: 'No tengo',
    passportValidityMonths: 'Vigencia (meses)',
    passportLowValidityWarn: 'Se recomienda al menos 12 meses de vigencia al solicitar en SERMIG para evitar vencimiento antes del Estampado.',
    optionalToggleTitle: 'Datos complementarios para refinar el plan (opcional)',
    optionalFilledCount: (count) => `· ${count} completado(s)`,
    optionalToggleSubtitle: 'Fecha de nacimiento, segunda nacionalidad, profesión regulada y reserva financiera',
    dobLabel: 'Fecha de nacimiento',
    ageBracketLabel: 'Rango etario',
    ageAdult: 'Mayor de 18 años',
    ageMinorWithParents: 'Menor de 18 con padres',
    ageMinorAlone: 'Menor de 18 sin acompañantes',
    maritalStatusLabel: 'Estado civil',
    maritalOptions: {
      'Solteiro(a)': 'Soltero(a)',
      'Casado(a)': 'Casado(a)',
      'União Estável / AUC': 'Unión Civil / AUC',
      'Divorciado(a)': 'Divorciado(a)',
      'Viúvo(a)': 'Viudo(a)',
    },
    secondNatLabel: '¿Tienes segunda nacionalidad?',
    whichSecondNatLabel: '¿Qué segunda nacionalidad?',
    whichSecondNatPlaceholder: 'Ej.: Argentina, Uruguaya, Italiana, Portuguesa',
    mercosulSecondNatBadge: 'Elegible para el Acuerdo Internacional Mercosur (Subcategoría 15).',
    recentTouristExitLabel: '¿Estuviste en Chile recientemente como turista con algún pendiente de salida?',
    workModalityLabel: 'Modalidad de trabajo / renta',
    workModalityOptions: {
      remoto_exterior: 'Trabajo remoto (Brasil / exterior)',
      emprego_chile: 'Empleo formal en empresa chilena',
      autonomo_empresa: 'Independiente / empresario / inversionista',
      nao_trabalha: 'Estudiante / jubilado / sin renta laboral',
    },
    educationLabel: 'Escolaridad',
    educationOptions: {
      medio_tecnico: 'Enseñanza media o técnica',
      superior: 'Educación superior / pregrado',
      pos_mestrado_doutorado: 'Postgrado / magíster / doctorado',
    },
    regulatedProfLabel: '¿Profesión regulada?',
    notInformed: 'No informado',
    regulatedNo: 'No / área libre',
    regulatedYes: 'Sí (Salud, Derecho, Ing., Arq.)',
    reserveLabel: 'Reserva inicial estimada (USD)',
    reserveOptions: {
      ate_3000: 'Hasta USD 3.000',
      '3000_10000': 'De USD 3.000 a USD 10.000',
      acima_10000: 'Más de USD 10.000',
    },
    regulatedWarnTitle: 'Revalidación en Chile (D.F.L. Nº 3/2006 · Univ. de Chile / MINEDUC):',
    regulatedWarnBody: 'las profesiones reguladas (Medicina vía EUNACOM, Derecho, Odontología, Psicología e Ingeniería) requieren apostilla de diploma, certificado de notas y programas aún en origen.',
  },
  step3: {
    heading: '3. Familia e historial migratorio',
    subtitle: 'Reunimos aquí quién viaja contigo, posibles familiares ya en Chile y un chequeo rápido y reservado de tu historial (LGPD).',
    movingWithFamilyTitle: '¿Te trasladas con cónyuge o hijos?',
    movingWithFamilySubtitle: 'Calcula exención de arancel SERMIG (<18 años) y lista documental individual.',
    goingSolo: 'No, viajo solo(a)',
    withFamily: 'Sí, con familia',
    groupCompositionLabel: 'Composición del grupo',
    compCouple: 'Pareja (Titular + Cónyuge)',
    compFamilyWithKids: 'Familia con hijos / dependientes',
    dependentsCountLabel: 'Cantidad de dependientes',
    dependentsListHeader: 'Dependientes (indica nombre y nacimiento para reglas exactas)',
    addBtn: 'Agregar',
    memberNamePlaceholder: 'Nombre del familiar',
    memberNameAria: (idx) => `Nombre del familiar ${idx + 1}`,
    memberRelAria: (idx) => `Parentesco del familiar ${idx + 1}`,
    memberDobAria: (idx) => `Fecha de nacimiento del familiar ${idx + 1}`,
    removeMemberAria: 'Eliminar familiar',
    relationships: {
      'Cônjuge': 'Cónyuge',
      'Companheiro(a)': 'Conviviente / Pareja',
      'Filho(a)': 'Hijo(a)',
      'Enteado(a)': 'Hijastro(a)',
      'Pai/Mãe': 'Padre/Madre',
      Outro: 'Otro',
    },
    brazilianCheckbox: 'Brasileño(a)',
    whichNatPlaceholder: '¿Qué nacionalidad?',
    memberNatAria: (idx) => `Nacionalidad del familiar ${idx + 1}`,
    studentToggle: 'Estudiante (18–24)',
    disabilityToggle: 'Discapacidad (Art. 74)',
    bothParentsToggle: 'Viaja con ambos padres',
    soleCustodyToggle: 'Cuidado personal único',
    ageYearsSuffix: (age) => `${age} años · `,
    exemptFees: 'Exento arancel SERMIG + PF',
    eligibleNoAgeLimit: 'Elegible sin límite de edad',
    recommendOwnFiling: 'Se recomienda solicitud propia',
    familyInChileTitle: '¿Ya tienes cónyuge, unión civil, hijo(a) chileno(a) o padres viviendo en Chile?',
    familyInChileSubtitle: 'Puede habilitar Reunificación Familiar (incluso solicitando dentro de Chile).',
    tieTypeLabel: 'Tipo de vínculo',
    tieTypes: {
      'Cônjuge/União Civil': 'Cónyuge / Unión Civil',
      'Filho(a) chileno(a)': 'Hijo(a) chileno(a)',
      'Pais/Dependente': 'Padres / Dependiente directo',
      Outro: 'Otro',
    },
    relativeStatusLabel: 'Estado en Chile',
    statusChilean: 'Ciudadano chileno',
    statusPr: 'Residente Definitivo',
    statusTemp: 'Residente Temporal',
    formalizedTieLabel: '¿Vínculo formalizado?',
    formalizedYes: 'Sí (matrimonio / AUC / certificado)',
    formalizedNo: 'Aún no formalizado',
    historyTitle: 'Historial migratorio y antecedentes (reserva LGPD)',
    historySubtitle: '¿Has tenido exceso de estadía, orden de abandono, visa rechazada, ingreso irregular, expulsión o anotaciones penales?',
    allCleanTitle: 'Todo en orden — sin imprevistos',
    allCleanDesc: 'Marca los 6 chequeos de riesgo como “No” en 1 clic.',
    detailsToggleTitle: 'Tengo un detalle / revisar punto por punto',
    detailsToggleDesc: 'Responde cada punto o elige “Consultor”.',
    riskItems: {
      overstay: {
        label: '¿Has excedido el plazo de permanencia regular (Overstay) en Chile?',
        hint: 'Permanecer más allá de los 90 días de turismo o con visa vencida.',
      },
      ordenAbandono: {
        label: '¿Has recibido Orden de Abandono o notificación de salida?',
        hint: 'Resolución administrativa de la Ley Nº 21.325 ordenando salida.',
      },
      rejeicaoAnterior: {
        label: '¿Tuviste alguna solicitud de visa o residencia rechazada por SERMIG?',
        hint: 'Ayuda a revisar el motivo anterior y evitar una nueva negativa.',
      },
      antecedentesCriminais: {
        label: '¿Tienes alguna anotación en tu certificado de antecedentes penales?',
        hint: 'SERMIG exige certificado de la Policía Federal apostillado.',
      },
      ingressoPassoNaoHabilitado: {
        label: '¿Ingresaste a Chile por un paso no habilitado (sin registro PDI)?',
        hint: 'Art. 32 nº 3 / Ley Nº 21.655 — exige evaluación jurídica individual.',
      },
      expulsaoProibicaoIngresso: {
        label: '¿Tienes decreto de expulsión o prohibición vigente de ingreso a Chile?',
        hint: 'Arts. 32, 127 y 136 de la Ley Nº 21.325.',
      },
    },
    consultantChoice: 'Consultor',
    otherCountryTitle: '¿Viviste más de 1 año en otro país (además de Brasil) en los últimos 5 años?',
    otherCountrySubtitle: 'SERMIG puede pedir antecedentes penales de ese país (D.S. Nº 177/2022).',
    otherCountryPlaceholder: '¿Qué países? Ej.: Portugal, Estados Unidos, Argentina',
    cleanConfirmed: 'Historial migratorio regular confirmado. Puedes avanzar a la etapa final.',
  },
  step4: {
    heading: '4. Documentos y generación de tu plan',
    subtitle: 'Marca lo que ya tienes listo para calcular el orden ideal de emisión y liberar tu Plan Migratorio.',
    timelineLabel: '¿Cuándo planeas iniciar el trámite?',
    timelines: {
      'Imediato (até 30 dias)': 'Hasta 30 días',
      '1 a 3 meses': '1 a 3 meses',
      '3 a 6 meses': '3 a 6 meses',
      'Mais de 6 meses': '+6 meses',
    },
    checklistHeading: (subcat) => `Documentos que ya tienes en mano (${subcat})`,
    checkedCount: (checked, total) => `${checked}/${total} marcados`,
    extraDocsTitle: '¿Llevarás diplomas, licencia, certificados u otros documentos para validar? (opcional)',
    extraDocsSummary: (total, apostilles, translations) =>
      `${total} seleccionado(s) · ${apostilles} apostilla(s) · ${translations} traducción(es)`,
    extraDocsHint: 'Haz clic para revisar Apostilla de La Haya y Traducción Oficial de documentos extras.',
    suggestBtn: 'Sugerir para mi perfil',
    suggestAdded: (count) => `${count} documento(s) sugerido(s) para tu perfil.`,
    suggestAlreadyDone: 'Los documentos sugeridos para tu perfil ya están seleccionados.',
    allCategories: 'Todas',
    categoryShortLabels: {
      academicos: 'Académicos',
      profissionais: 'Profesionales',
      civis_familiares: 'Civiles',
      financeiros_previdenciarios: 'Financieros',
      saude_transito_residencia: 'Salud / Tránsito',
    },
    categoryFullLabels: {
      academicos: 'Académicos y Diplomas',
      profissionais: 'Profesionales y Registro',
      civis_familiares: 'Civiles y Familiares',
      financeiros_previdenciarios: 'Financieros y Previsión',
      saude_transito_residencia: 'Salud, Tránsito y Residencia',
    },
    searchPlaceholder: 'Buscar diploma, licencia...',
    searchAria: 'Buscar documento extra',
    otherDocPlaceholder: '¿Otro documento específico? Separa por coma (ej.: Diploma Magíster, Certificado Divorcio)',
    legalizationSummary: (apostilles, translations) =>
      `Resumen de legalización: ${apostilles} apostilla(s) · ${translations} traducción(es) obligatoria(s)`,
    profileSummaryTitle: 'Resumen de tu perfil',
    editSituationObjective: 'Situación/Objetivo',
    editFamilyHistory: 'Familia/Historial',
    dependentsSummary: (count, minors) =>
      `${count} dependiente(s)${minors > 0 ? ` (${minors} menor)` : ''}`,
    individualSummary: 'Individual',
    reviewBtn: 'Revisar',
    lgpdPrefix: 'Acepto el tratamiento de mis datos exclusivamente para el preanálisis migratorio y contacto de la consultoría, según la ',
    lgpdLawName: 'LGPD (Ley Nº 13.709/2018)',
    lgpdAnd: ' y el ',
    lgpdTermLink: (version) => `Término LGPD (v${version})`,
  },
};

export function getDiagnosticStepsCopy(locale: SiteLocale): DiagnosticStepsCopy {
  return pickLocaleCopy(locale, {
    'pt-BR': PT_BR,
    'en-US': EN_US,
    'es-CL': ES_CL,
  });
}
