import { BRAND_ASSETS } from "../../constants/brandAssets";
import type { EmpresaConfig } from "../../types/domain";

export const DEFAULT_AVISO_LEGAL =
  'As informações e ferramentas desta plataforma auxiliam o acompanhamento do processo migratório e não substituem a análise individualizada de cada caso. Normas e prazos estão sujeitos a atualizações pelo SERMIG.';

export const DEFAULT_TERMO_LGPD = `TERMO DE CIÊNCIA, PRIVACIDADE E CONSENTIMENTO PARA TRATAMENTO DE DADOS PESSOAIS (LGPD – LEI Nº 13.709/2018)

CONTROLADOR: Deivison Luiz de Souza Joaquim, pessoa física, Bacharel em Direito, inscrito no CPF 091.201.117-38, atuando como representante da D&M Integra Chile – Relocation & Assessoria.

SEÇÃO 1 – FINALIDADE E BASE LEGAL DO TRATAMENTO
1.1. Os dados pessoais, documentos civis, registros familiares e comprovantes fornecidos pelo(a) Titular serão tratados exclusivamente para pré-análise migratória, elaboração de diagnóstico técnico, assessoria e instrução documental junto ao Servicio Nacional de Migraciones (SERMIG) da República do Chile, apostilamentos (Convenção da Haia / CNJ), traduções juramentadas, emissão de contratos/recibos e comunicações operacionais.
1.2. O tratamento fundamenta-se na execução de contrato e procedimentos preliminares (art. 7º, V), no cumprimento de obrigação legal ou regulatória (art. 7º, II) e no consentimento específico do(a) Titular (art. 7º, I e art. 11, I da Lei nº 13.709/2018).

SEÇÃO 2 – DADOS SENSÍVEIS E TRANSFERÊNCIA INTERNACIONAL BRASIL–CHILE
2.1. Certidões de antecedentes criminais, documentos civis e informações sobre vínculos familiares recebem tratamento restrito, acesso autenticado com trilha de auditoria e armazenamento seguro.
2.2. Em razão da natureza do serviço migratório, o(a) Titular autoriza a transferência internacional dos documentos estritamente necessários aos órgãos públicos chilenos (SERMIG, Registro Civil e Identificación e PDI) e a prestadores habilitados quando expressamente selecionados, nos termos do art. 33 da LGPD.

SEÇÃO 3 – COMPARTILHAMENTO, RETENÇÃO E SEGURANÇA
3.1. Não há comercialização ou cessão de dados a terceiros. O compartilhamento ocorre apenas quando indispensável à execução do processo contratado ou mediante determinação legal.
3.2. Os registros serão mantidos pelo prazo necessário ao cumprimento de obrigações legais, fiscais e de defesa regular de direitos (referência padrão de 5 anos após o encerramento do processo).

SEÇÃO 4 – DIREITOS DO TITULAR (ART. 18 DA LGPD)
4.1. O(A) Titular poderá solicitar, a qualquer momento pelo Portal do Cliente ou canais oficiais, a confirmação da existência de tratamento, acesso integral, correção de dados incompletos, portabilidade, revogação do consentimento ou eliminação dos dados pessoais, ressalvadas as hipóteses legais de guarda obrigatória.`;

export const DEFAULT_CONTRATO_TEMPLATE = `CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE CONSULTORIA E ASSESSORIA MIGRATÓRIA (VISTO SERMIG E RUT)

Pelo presente instrumento particular de prestação de serviços técnicos, firmam as partes abaixo qualificadas e identificadas:

CONTRATADO: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, atuando como representante da {{empresa_nome}}, com atendimento em {{empresa_endereco}}, e-mail oficial {{empresa_email}}.
CONTRATANTE: {{cliente_nome}}, nacionalidade {{cliente_nacionalidade}}, estado civil {{cliente_estado_civil}}, profissão {{cliente_profissao}}, portador(a) do CPF nº {{cliente_cpf}} e Passaporte nº {{cliente_passaporte}}, residente e domiciliado(a) em {{cliente_endereco}}, e-mail {{cliente_email}}, WhatsApp {{cliente_whatsapp}}.

CLÁUSULA 1ª – DO OBJETO E DO ESCOPO EXCLUSIVO DE IMIGRAÇÃO
1.1. O presente contrato tem por objeto a prestação de serviços especializados de consultoria e assessoria técnico-operacional migratória para {{objeto_servico}}, sob responsabilidade direta do CONTRATADO, em conformidade com a Ley Nº 21.325 de Migración y Extranjería e o Decreto Supremo Nº 177/2022 da República do Chile.
1.2. O escopo operacional abrange: (a) enquadramento técnico da subcategoria migratória aplicável; (b) emissão de cronograma reverso e checklist documental individualizado por ordem de validade; (c) conferência técnica prévia de legibilidade, apostilamento de Haia (CNJ) e traduções juramentadas; (d) orientação ou condução do protocolo eletrônico no sistema Trámites Digitales do Servicio Nacional de Migraciones (SERMIG), conforme modalidade contratada; e (e) orientações pós-aprovação para emissão do Estampado Electrónico, ingresso regular no Chile e obtenção da Cédula de Identidade para Estrangeiros (RUT) no Registro Civil.
1.3. Todas as etapas, entregas, documentos oficiais, prazos e comunicações serão registrados no Portal do Cliente, garantindo transparência e rastreabilidade contínua.

CLÁUSULA 2ª – TRANSPARÊNCIA SOBRE ESCOPO, MORADIA E PARCEIROS INDEPENDENTES
2.1. A atuação do CONTRATADO, como representante da {{empresa_nome}}, concentra-se exclusivamente em assessoria de imigração (Visto SERMIG e processo de emissão do RUT). A busca, intermediação, garantia ou locação de imóveis/moradia no Chile NÃO integra este contrato e NÃO é executada diretamente pelo CONTRATADO.
2.2. Caso o(a) CONTRATANTE necessite de serviços complementares — tais como corretores imobiliários, tradutores juramentados, despachantes cartorários, contabilidade, câmbio/remessas internacionais ou advocacia em áreas não migratórias — o CONTRATADO poderá atuar apenas como ponte de indicação curada de parceiros independentes, sendo toda negociação, contratação, pagamento e responsabilidade técnica celebrados diretamente entre o(a) CONTRATANTE e o prestador escolhido.

CLÁUSULA 3ª – OBRIGAÇÃO DE MEIO, DILIGÊNCIA TÉCNICA E AUTONOMIA DO SERMIG
3.1. Os serviços ora contratados configuram obrigação de meio, obrigando-se o CONTRATADO a aplicar rigor técnico, organização documental e atualização normativa em todas as etapas sob sua gestão.
3.2. A decisão administrativa final de deferimento, eventual solicitação de documentos adicionais (subsanación), a fixação de taxas oficiais e o prazo efetivo de tramitação competem exclusivamente às autoridades públicas chilenas (SERMIG, PDI e Servicio de Registro Civil e Identificación), não havendo garantia de resultado ou prazo governamental fixo.

CLÁUSULA 4ª – DOS HONORÁRIOS, FORMA DE PAGAMENTO E DESPESAS OFICIAIS
4.1. Pelos serviços técnico-operacionais descritos neste instrumento, o(a) CONTRATANTE pagará ao CONTRATADO o valor total de {{valor_contrato}}, mediante a seguinte condição: {{forma_pagamento}}.
4.2. Taxas governamentais chilenas (SERMIG e Registro Civil), taxas consulares, emolumentos de cartório, Apostila de Haia (CNJ), traduções juramentadas, emissão de segundas vias e despesas com prestadores independentes NÃO estão incluídas nos honorários, salvo discriminação expressa em orçamento formalmente aprovado pelas partes.
4.3. Os pagamentos efetuados serão formalizados mediante Recibo Oficial emitido na plataforma com código de verificação único e assinatura do CONTRATADO.

CLÁUSULA 5ª – DEVERES DO CONTRATANTE E PRAZOS CRÍTICOS DE VALIDADE
5.1. O(A) CONTRATANTE declara serem verdadeiras, autênticas e íntegras todas as informações e certidões fornecidas, responsabilizando-se integralmente por sua veracidade perante as autoridades brasileiras e chilenas.
5.2. O(A) CONTRATANTE declara ciência expressa de que certidões como o Certificado de Antecedentes Criminais da Polícia Federal possuem prazo estrito de validade (60 dias corridos até a data do protocolo no SERMIG), devendo respeitar a ordem cronológica orientada pelo CONTRATADO para evitar vencimentos e custos de reemissão.
5.3. Após o deferimento do visto e expedição do Estampado Electrónico, caberá ao(à) CONTRATANTE cumprir a janela legal de ingresso no território chileno e o prazo oficial para agendamento e solicitação presencial da Cédula de Identidade (RUT).

CLÁUSULA 6ª – CONFIDENCIALIDADE E PROTEÇÃO DE DADOS PESSOAIS (LGPD)
6.1. As partes obrigam-se ao sigilo absoluto sobre informações, documentos civis, financeiros e migratórios trocados durante a vigência contratual.
6.2. Os dados pessoais serão tratados exclusivamente para o cumprimento deste instrumento, observada a Lei brasileira nº 13.709/2018 (LGPD), inclusive no tocante à transferência internacional necessária ao protocolo junto ao SERMIG.

CLÁUSULA 7ª – VIGÊNCIA, SUSPENSÃO E RESCISÃO
7.1. Este contrato vigora desde a sua assinatura eletrônica até a conclusão das entregas previstas na modalidade contratada ou encerramento administrativo do pedido de visto/orientação do RUT.
7.2. Em caso de desistência ou rescisão imotivada por iniciativa do(a) CONTRATANTE após o início dos trabalhos técnicos, serão devidos os honorários proporcionais às etapas já executadas (diagnóstico, estruturação do dossiê, revisões documentais e/ou protocolo), observados o Código Civil brasileiro (Lei nº 10.406/2002) e o Código de Defesa do Consumidor (Lei nº 8.078/1990).
7.3. A inércia documental do(a) CONTRATANTE por prazo superior a 90 (noventa) dias consecutivos sem justificativa formal poderá ensejar a suspensão administrativa do cronograma, com retomada sujeita à atualização das certidões vencidas.

CLÁUSULA 8ª – DA ASSINATURA ELETRÔNICA BILATERAL E DO FORO
8.1. As partes reconhecem expressamente a autenticidade, integridade e plena eficácia jurídica deste instrumento formalizado por assinatura eletrônica bilateral (CONTRATANTE e CONTRATADO — {{empresa_diretor_nome}}, representante da {{empresa_nome}}), com registro de data/hora (UTC), identificação dos signatários e selo criptográfico SHA-256, nos termos da Lei nº 14.063/2020 e da Medida Provisória nº 2.200-2/2001.
8.2. Para dirimir quaisquer dúvidas ou controvérsias oriundas deste contrato, as partes elegem o foro da {{foro_comarca}}, com renúncia expressa a qualquer outro, por mais privilegiado que seja.

E, por estarem justas e contratadas, firmam o presente instrumento eletronicamente para que produza seus devidos efeitos legais.

{{empresa_endereco}}, {{data_atual}}.`;

export const DEFAULT_EMPRESA_CONFIG: EmpresaConfig = {
  nome_empresa: 'D&M Integra Chile – Relocation & Assessoria',
  razao_social_cnpj_rut: 'Pessoa Física · CPF 091.201.117-38 · Representante da D&M Integra Chile',
  responsavel_tecnico: 'Deivison Luiz de Souza Joaquim — Bacharel em Direito · Representante da D&M Integra Chile',
  diretorTecnicoNome: 'Deivison Luiz de Souza Joaquim',
  diretorTecnicoCargo: 'Bacharel em Direito · Representante da D&M Integra Chile',
  diretorTecnicoDocumento: 'CPF 091.201.117-38',
  diretorTecnicoEmail: 'deivisonjoaquim@gmail.com',
  endereco_cidade: 'Atendimento online para todo o Brasil e suporte para todo o Chile',
  foro_comarca: 'Comarca da Capital do Estado do Rio de Janeiro – RJ',
  logoUrl: BRAND_ASSETS.logoLightPng,
  logoDarkUrl: BRAND_ASSETS.logoDarkPng,
  faviconUrl: BRAND_ASSETS.emblemLightSvg,
  corPrimaria: '#0B1F33',
  corDestaque: '#C8A236',
  corFundo: '#F7F5F0',
  corSuperficie: '#FFFFFF',
  corTexto: '#0B1523',
  corRodapeBg: '#081726',
  fontePrincipal: 'Plus Jakarta Sans',
  fonteDisplay: 'Playfair Display',
  layoutConfig: {
    logoAlturaPx: 46,
    mostrarNomeComLogo: false,
    raioBordas: 'editorial',
    densidadeSecoes: 'equilibrada',
    estiloCabecalho: 'sticky_vidro',
    textoCtaCabecalho: 'Área da Equipe',
    destinoCtaCabecalho: '/entrar-equipe',
    mostrarBotaoWhatsappFlutuante: true,
    mostrarBarraCtaMobile: true,
    rodapeSubtitulo:
      'Consultoria especializada em imigração Brasil–Chile (SERMIG e RUT), com rede independente de parceiros verificados.',
    rodapeCopyright: 'Todos os direitos reservados.',
    linksNavegacao: [
      { path: '/', label: 'Início', visivel: true },
      { path: '/quem-somos', label: 'Quem Somos', visivel: true },
      { path: '/parceiros', label: 'Parceiros', visivel: true },
      { path: '/diagnostico', label: 'Diagnóstico', visivel: true },
      { path: '/acompanhar', label: 'Portal do Cliente', visivel: true },
    ],
  },
  whatsapp: '+55 (21) 99999-0000',
  email: 'contato@dmintegrachile.com',
  siteInstagram: 'https://instagram.com/dmintegrachile',
  siteLinkedIn: '',
  linkCalendly: '',
  emailGoogleAgenda: 'contato@dmintegrachile.com',
  chavePix: 'contato@dmintegrachile.com',
  linkPagamentoCartao: '',
  fcmVapidPublicKey: '',
  textoContratoPadrao: DEFAULT_CONTRATO_TEMPLATE,
  textoReciboPadrao:
    'Recebemos de {{cliente_nome}}, portador(a) do CPF nº {{cliente_cpf}} e Passaporte nº {{cliente_passaporte}}, a importância total de {{valor_pago}}, referente à quitação de {{descricao_pagamento}}, vinculada ao processo {{caso_titulo}}.',
  termoLgpd: DEFAULT_TERMO_LGPD,
  termoLgpdVersao: '3.0',
  avisoLegal: DEFAULT_AVISO_LEGAL,
  bloqueioProtocoloMinimo: 100,
  diasAlertaRevisaoLegal: 90,
  diasExpiracaoLinkDiagnostico: 14,
  honorariosPadraoMinBrl: 2900,
  honorariosPadraoMaxBrl: 5800,
  taxaCambioBrlClp: 180.05,
  taxaCambioUsdBrl: 5.76,
  custosPadrao: {
    taxaSermigMercosulUsd: 90,
    taxaSermigTemporalUsd: 90,
    taxaSermigDefinitivaUsd: 100,
    apostilaCnjBrl: 165,
    traducaoJuramentadaBrl: 180,
    cedulaIdentidadeClp: 4270,
    observacao: 'Valores de referência inicial — confirmar sempre no portal oficial do SERMIG, CNJ e Registro Civil.',
    atualizadoEm: '2026-12-13',
    fonteObservacao: 'Referência atualizada dez/2026',
  },
  ultimaRevisaoNormativa: '2026-12-13',
  textoContratoVersao: '3.0',
  textoContratoVigencia: '2026-12-08',
  textoReciboVersao: '3.0',
  textoReciboVigencia: '2026-12-08',
  termoLgpdVigencia: '2026-12-08',
  retencaoDadosDias: 1825,
  seoTituloPadrao: 'D&M Integra Chile – Assessoria Exclusiva de Imigração Brasil–Chile (Visto e RUT)',
  seoDescricaoPadrao:
    'Atuamos exclusivamente na assessoria de imigração para o Chile (Visto SERMIG e RUT), com indicação curada de parceiros imobiliários e especialistas de confiança.',
  depoimentosAutorizados: [],
  quemSomosMarcoHistorico: [
    {
      ano: 'Marco 01',
      titulo: 'Base Jurídica e Aprofundamento Migratório',
      descricao:
        'Formação em Direito, pós-graduação em Direito Penal e Processo Penal e aprofundamento nas normas migratórias do Chile (Ley Nº 21.325 e Decreto Nº 177/2022).',
    },
    {
      ano: 'Marco 02',
      titulo: 'Diagnóstico Migratório e Cronograma Reverso',
      descricao:
        'Estruturação do diagnóstico migratório, regras de apostilamento (Convenção da Haia / Decreto Nº 5.852/2006) e cronograma reverso de documentos.',
    },
    {
      ano: '2026',
      titulo: 'Lançamento da Plataforma D&M Integra Chile',
      descricao:
        'Ferramentas gratuitas, Base Legal consultiva, Portal do Cliente e assessoria focada em Visto (SERMIG), RUT e indicação curada de parceiros independentes.',
    },
  ],
};
