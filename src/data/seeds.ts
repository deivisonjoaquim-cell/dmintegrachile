import { BRAND_ASSETS } from '../constants/brandAssets';
import type {
  DiagnosticRuleVersion,
  DocumentTemplate,
  EmpresaConfig,
  LegalSource,
  MessageTemplate,
  Partner,
  PartnerPublic,
  SiteContent,
  VisaCategory,
  VisaRequirement,
} from '../types/domain';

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
  endereco_cidade: 'Brasil · Atendimento para todo o Chile',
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
      'Atuação exclusiva em assessoria de imigração Brasil–Chile (Visto SERMIG e emissão do RUT), com indicação curada de parceiros imobiliários e especialistas de confiança.',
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
  taxaCambioBrlClp: 185,
  taxaCambioUsdBrl: 5.7,
  custosPadrao: {
    taxaSermigMercosulUsd: 90,
    taxaSermigTemporalUsd: 90,
    taxaSermigDefinitivaUsd: 100,
    apostilaCnjBrl: 165,
    traducaoJuramentadaBrl: 180,
    cedulaIdentidadeClp: 4270,
    observacao: 'Valores de referência inicial — confirmar sempre no portal oficial do SERMIG, CNJ e Registro Civil.',
    atualizadoEm: '2026-11-30',
    fonteObservacao: 'Referência inicial cadastrada',
  },
  ultimaRevisaoNormativa: '2026-11-30',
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
      ano: '2018',
      titulo: 'Início da atuação na ponte Brasil–Chile',
      descricao: 'Apoio jurídico-operacional focado em profissionais e famílias brasileiras em Santiago.',
    },
    {
      ano: '2022',
      titulo: 'Adequação integral à Ley Nº 21.325 e Decreto 177',
      descricao: 'Padronização do diagnóstico normativo e do cronograma reverso de certidões e apostilas.',
    },
    {
      ano: '2026',
      titulo: 'Plataforma digital transparente com Portal do Cliente',
      descricao: 'Acompanhamento de 15 etapas, Base Legal auditada e esteira documental com validação técnica por critérios.',
    },
  ],
};

export const SEED_SITE_CONTENT: SiteContent[] = [
  {
    id: 'hero',
    secao: 'hero',
    titulo: 'Assessoria exclusiva de imigração para o Chile: seu visto e RUT com segurança jurídica.',
    subtitulo:
      'Atuamos exclusivamente na regularização migratória — do protocolo no SERMIG à emissão do RUT, conectando você a parceiros imobiliários e especialistas de confiança.',
    conteudoHtml:
      'Evitamos erros no SERMIG, documentos vencidos e exigências inesperadas — conduzindo exclusivamente sua assessoria de imigração (Visto e RUT) e servindo como ponte transparente para parceiros de confiança.',
    imagemUrl: '/src/assets/images/hero_santiago_twilight_1795635432589.jpg',
    ordem: 1,
    ativo: true,
    metadados: {
      ctaPrimario: 'Iniciar Diagnóstico Gratuito',
      ctaSecundario: 'Falar com um Especialista',
      destaques: [
        'Atuação exclusiva em imigração: Visto e RUT',
        'Atendimento humano e direto em português',
        'Indicação curada de parceiros imobiliários de confiança',
      ],
    },
  },
  {
    id: 'servicos',
    secao: 'servicos',
    titulo: 'Atuação exclusiva em imigração: do visto no Brasil à emissão do RUT',
    subtitulo:
      'Nosso serviço contratado é 100% dedicado à assessoria de imigração (Visto SERMIG e RUT), com indicação curada de parceiros imobiliários e especialistas de confiança.',
    conteudoHtml: '',
    imagemUrl: '/src/assets/images/consultancy_atelier_desk_1795635434902.jpg',
    ordem: 2,
    ativo: true,
    metadados: {
      itens: [
        {
          numero: '01',
          titulo: 'Regularização Migratória Completa',
          descricao:
            'Cuidamos do seu visto e RUT para você viver e trabalhar legalmente desde o primeiro dia — escolhendo a rota certa entre Mercosul, trabalho, estudo, família ou renda.',
        },
        {
          numero: '02',
          titulo: 'Renovação Sem Susto e Residência Definitiva',
          descricao:
            'Acompanhamos seus prazos antes do vencimento para você renovar ou conquistar a Residência Definitiva sem correr risco de multas, irregularidade ou perda de direitos.',
        },
        {
          numero: '03',
          titulo: 'Dossiê Blindado, Apostila e Traduções Sem Retrabalho',
          descricao:
            'Montamos a ordem exata das certidões para seus Antecedentes da PF não vencerem em 60 dias, evitando gastar duas vezes com cartórios ou travar o pedido por erro simples.',
        },
        {
          numero: '04',
          titulo: 'Estampado Electrónico, Emissão do RUT e Ponte de Indicação',
          descricao:
            'Orientamos o Estampado Electrónico e a emissão da Cédula (RUT), oferecendo indicação curada de parceiros imobiliários e especialistas independentes.',
        },
      ],
    },
  },
  {
    id: 'diferenciais',
    secao: 'diferenciais',
    titulo: 'Por que brasileiros confiam sua regularização à D&M Integra Chile',
    subtitulo:
      'Você não precisa enfrentar a burocracia do SERMIG sozinho nem arriscar seu processo com informações desencontradas de grupos na internet.',
    conteudoHtml: '',
    imagemUrl: '/src/assets/images/relocation_lifestyle_chile_1795635433413.jpg',
    ordem: 3,
    ativo: true,
    metadados: {
      itens: [
        {
          titulo: 'Estratégia certa antes de comprar passagem ou gastar em cartório',
          descricao:
            'Evitamos o erro mais caro de quem muda sem orientação: entrar como turista sem poder pedir o visto no Chile e acabar travado com exigências ou ordens de saída.',
        },
        {
          titulo: 'Conferência rigorosa antes do protocolo no SERMIG',
          descricao:
            'Validamos cada documento, prazo e tradução antes do envio oficial, blindando seu pedido contra atrasos de meses por falhas fáceis de evitar.',
        },
        {
          titulo: 'Portal transparente e rede de parceiros indicados',
          descricao:
            'Acompanhe cada marco de Visto e RUT pelo Portal do Cliente e acesse nossa rede de profissionais parceiros indicados (imobiliárias, tradutores, cartórios, contadores e advogados) para outras situações.',
        },
      ],
    },
  },
  {
    id: 'como_funciona',
    secao: 'como_funciona',
    titulo: 'Da decisão no Brasil ao visto aprovado e RUT no Chile, em 4 fases claras',
    subtitulo:
      'Um roteiro previsível do Brasil até o visto aprovado, trâmite migratório e emissão do seu RUT.',
    conteudoHtml: '',
    imagemUrl: '',
    ordem: 4,
    ativo: true,
    metadados: {
      passos: [
        {
          passo: '01',
          titulo: 'Diagnóstico Personalizado',
          descricao:
            'Em 2 minutos você descobre qual visto faz mais sentido para o seu momento de vida, quais riscos evitar e o que preparar primeiro.',
        },
        {
          passo: '02',
          titulo: 'Plano de Ação com Especialista',
          descricao:
            'Validamos cada detalhe do seu caso familiar ou profissional, definimos prazos realistas e liberamos seu acesso ao Portal do Cliente.',
        },
        {
          passo: '03',
          titulo: 'Documentação Blindada no Brasil',
          descricao:
            'Organizamos certidões, diplomas, CNH, Apostila de Haia (CNJ) e traduções oficiais (aplicando a dispensa do Decreto 5.852/2006 no SERMIG Mercosul) na sequência certa para nada vencer ou travar.',
        },
        {
          passo: '04',
          titulo: 'Visto Aprovado e Emissão do RUT',
          descricao:
            'Acompanhamos o protocolo até o Estampado Electrónico, orientamos a emissão do seu RUT, além de indicar parceiros confiáveis para moradia e outras demandas.',
        },
      ],
    },
  },
  {
    id: 'quem_somos',
    secao: 'quem_somos',
    titulo: 'Rigor técnico no processo, acolhimento real com a sua família',
    subtitulo:
      'Sabemos que mudar de país envolve sonhos, filhos, carreira e patrimônio. Por isso, conduzimos cada etapa migratória com transparência e proximidade.',
    conteudoHtml:
      'A D&M Integra Chile atua exclusivamente na assessoria de imigração do Brasil ao Chile — conduzindo Visto (SERMIG) e emissão do RUT com rigor jurídico, além de oferecer indicação curada de parceiros imobiliários e especialistas de confiança.',
    imagemUrl: '/src/assets/images/founder_executive_portrait_1795718964136.jpg',
    ordem: 5,
    ativo: true,
    metadados: {
      responsavel: 'Diretoria Técnica D&M Integra Chile',
      formacaoTitulo: 'Formação Acadêmica e Qualificação Jurídica',
      formacao:
        'Bacharel em Direito (Graduação de Nível Superior)\nEspecialista (Pós-graduação Lato Sensu) em Direito Penal e Processo Penal\nSólida base jurídica com foco em legislação penal, conformidade normativa e análise processual.',
      experienciaTitulo: 'Atuação Exclusiva em Assessoria de Imigração',
      experiencia:
        'Atuamos exclusivamente na assessoria de imigração fundamentada na legislação chilena vigente para trâmites de Residência Temporal, Acordo Mercosul, Reunificação Familiar, Estampado Electrónico e emissão da Cédula (RUT) em qualquer região do Chile.\nPara imóveis, traduções, cartórios, contabilidade e advocacia complementar, atuamos como ponte de indicação curada para parceiros independentes.',
      missao: 'Transformar a regularização migratória em uma travessia segura, ética e transparente — exclusivamente dedicada ao seu visto e RUT no Chile.',
      credenciais: 'Atuação alinhada à legislação chilena (Ley Nº 21.325 e Decreto Nº 177/2022), ao Acordo de Residência Mercosul e à legislação brasileira (LGPD – Lei Nº 13.709/2018).',
    },
  },
  {
    id: 'parceiros',
    secao: 'parceiros',
    titulo: 'Parceiros de Confiança',
    subtitulo:
      'Atuamos exclusivamente na assessoria de imigração (Visto e RUT) e conectamos você a uma rede curada de parceiros imobiliários e especialistas independentes.',
    conteudoHtml:
      'Profissionais validados pela nossa curadoria para apoiar você em imóveis, traduções juramentadas, contabilidade SpA e contratos — sempre com contratação direta, transparente e independente.',
    imagemUrl: '',
    ctaTexto: 'Conhecer Parceiros de Confiança',
    ctaDestino: '/parceiros',
    ordem: 6,
    ativo: true,
    metadados: {
      eyebrow: 'Parceiros de Confiança · Ponte de Indicação Curada',
      temaSecao: 'claro',
      maxItens: 6,
    },
  },
  {
    id: 'faq',
    secao: 'faq',
    titulo: 'Dúvidas reais de quem está planejando viver no Chile',
    subtitulo: 'Respostas diretas e sem juridiquês sobre vistos, trabalho, prazos e chegada ao Chile.',
    conteudoHtml: '',
    imagemUrl: '',
    ordem: 7,
    ativo: true,
    metadados: {
      perguntas: [
        {
          pergunta: 'Posso viajar como turista para o Chile e pedir o Visto Mercosul lá dentro?',
          resposta:
            'Não. Pela regra atual da legislação chilena, o primeiro pedido do Visto Mercosul precisa ser enviado enquanto você ainda está no Brasil (ou fora do Chile). Quem entra como turista sem vínculo familiar formalizado acaba tendo o pedido travado e precisa sair do país para protocolar — por isso planejar antes do embarque evita gastos e frustrações.',
        },
        {
          pergunta: 'Preciso já ter emprego garantido ou comprovar renda alta para tirar o Visto Mercosul?',
          resposta:
            'Não! Essa é a grande vantagem de ser brasileiro: o Acordo Mercosul não exige oferta prévia de emprego nem comprovação de renda mínima para aprovação, e ainda permite trabalhar formalmente ou empreender assim que o visto é concedido.',
        },
        {
          pergunta: 'Por que tanta gente perde prazo com os Antecedentes da Polícia Federal?',
          resposta:
            'Porque o Chile só aceita os Antecedentes da Polícia Federal emitidos e apostilados há no máximo 60 dias na data do protocolo no SERMIG. Se você tira esse documento cedo demais, ele vence antes do envio — e por isso montamos um cronograma reverso para você não perder tempo nem dinheiro.',
        },
        {
          pergunta: 'Quando posso conquistar a Residência Definitiva no Chile?',
          resposta:
            'Na maioria das rotas — incluindo o Acordo Mercosul — você pode pedir a Residência Definitiva ao completar 24 meses vivendo regularmente no Chile, respeitando o limite de viagens para fora do país e protocolando entre 90 e 10 dias antes do vencimento.',
        },
        {
          pergunta: 'Quais documentos precisam de Apostila de Haia e quais exigem Tradução Oficial no Chile?',
          resposta:
            'Todos os documentos públicos brasileiros usados no Chile exigem Apostila de Haia em cartório credenciado pelo CNJ (Resolução CNJ Nº 228/2016 e CPC Chile Arts. 345 e 345 bis). No protocolo migratório do Visto Mercosul no SERMIG, o Decreto Nº 5.852/2006 dispensa tradução para documentos em português — porém diplomas e históricos universitários (revalidação na Universidad de Chile / MINEDUC), registros em conselhos de classe, certidões de terceiros países e rotas fora do Mercosul exigem tradução oficial ao espanhol. Já a troca da CNH (Canje) segue o Acordo Brasil–Chile (Decreto Nº 9.313/2018) com prontuário do DETRAN apostilado.',
        },
        {
          pergunta: 'Como funcionam as regras e documentos para dependentes (cônjuge e filhos de diferentes idades)?',
          resposta:
            'Pela Ley Nº 21.325 (Art. 74) e Decreto Nº 177/2022, os documentos mudam conforme o vínculo e a idade: menores de 18 anos são isentos da Certidão de Antecedentes Criminais da PF, mas precisam de certidão de nascimento apostilada (e autorização apostilada ou sentença de guarda unilateral caso viajem com apenas um genitor). Filhos de 18 a 24 anos podem ser dependentes comprovando matrícula de estudante + antecedentes PF. A partir de 25 anos, filhos brasileiros não entram como dependentes — devem protocolar o próprio Visto Mercosul (Subcategoria 15) como titulares independentes.',
        },
      ],
    },
  },
  {
    id: 'depoimentos',
    secao: 'depoimentos',
    titulo: 'Famílias e profissionais que fizeram essa travessia com tranquilidade',
    subtitulo: 'Relatos reais publicados somente mediante autorização expressa de cada cliente.',
    conteudoHtml: '',
    imagemUrl: '',
    ordem: 8,
    ativo: false,
  },
  {
    id: 'contato',
    secao: 'contato',
    titulo: 'Vamos planejar seu visto e RUT no Chile com segurança e zero improviso?',
    subtitulo:
      'Faça seu diagnóstico gratuito em 2 minutos ou chame nossa equipe no WhatsApp para tirar suas dúvidas sem compromisso.',
    conteudoHtml:
      'Atendemos brasileiros em todo o Brasil e em Santiago, Valparaíso, Viña del Mar e demais regiões do Chile.',
    imagemUrl: '',
    ordem: 9,
    ativo: true,
  },
  {
    id: 'rodape',
    secao: 'rodape',
    titulo: 'D&M Integra Chile – Assessoria Migratória',
    subtitulo:
      'Assessoria migratória especializada do Brasil ao Chile — conduzindo seu Visto (SERMIG) e emissão do RUT, com indicação de parceiros qualificados para outras situações.',
    conteudoHtml: DEFAULT_AVISO_LEGAL,
    imagemUrl: '',
    ordem: 10,
    ativo: true,
  },
];

export const SEED_VISA_CATEGORIES: VisaCategory[] = [
  {
    id: 'visa_15_mercosul',
    codigo: '15',
    nomeEspanhol: 'Residencia Temporal por Reciprocidad Internacional (Acuerdo Mercosur)',
    nomePortugues: 'Reciprocidade Internacional / Mercosul',
    descricao:
      'Subcategoria para cidadãos brasileiros e de Estados Partes/Associados do Acordo Mercosul (Art. 70 nº 13 Ley 21.325 e Decreto 5.852/2006). Permite trabalhar licitamente e não exige comprovação de renda ou contrato prévio.',
    publicoAlvo: 'Brasileiros natos ou naturalizados que desejam residir no Chile.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl/residencia-temporal/reciprocidad-internacional/',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: [
      'leg_ley_21325',
      'leg_acordo_mercosul',
      'leg_dec_177_2022',
      'leg_dec_5852',
      'leg_dec_6975',
      'leg_guia_procedimental_sermig',
    ],
  },
  {
    id: 'visa_01_reunificacao',
    codigo: '01',
    nomeEspanhol: 'Residencia Temporal por Reunificación Familiar',
    nomePortugues: 'Reunificação Familiar',
    descricao: 'Para cônjuge, convivente civil formalizado, filhos (menores de 18, com deficiência ou estudantes solteiros até 24 anos) ou pais com vínculo familiar direto com chileno ou residente definitivo.',
    publicoAlvo: 'Familiares diretos com vínculo devidamente formalizado no Chile ou apostilado.',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 12,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl/residencia-temporal/reunificacion-familiar/',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_dec_181_2023', 'leg_guia_procedimental_sermig'],
  },
  {
    id: 'visa_02_atividades_licitas',
    codigo: '02',
    nomeEspanhol: 'Residencia Temporal para Extranjeros que Desarrollan Actividades Lícitas Remuneradas',
    nomePortugues: 'Atividades Lícitas Remuneradas (Trabalho / Serviços)',
    descricao: 'Destinada a estrangeiros com contrato de trabalho formal chileno ou prestação de serviços lícitos remunerados superiores a 90 dias.',
    publicoAlvo: 'Profissionais contratados por empresa chilena ou prestadores de serviço com contrato formal.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl/residencia-temporal/actividades-licitas-remuneradas/',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_dec_296', 'leg_guia_procedimental_sermig'],
  },
  {
    id: 'visa_03_estudantes',
    codigo: '03',
    nomeEspanhol: 'Residencia Temporal para Extranjeros que Vienen a Estudiar',
    nomePortugues: 'Estudantes',
    descricao: 'Para estudantes matriculados em instituições de ensino reconhecidas pelo Estado chileno.',
    publicoAlvo: 'Estudantes de graduação, pós-graduação, intercâmbio ou cursos regulares reconhecidos.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 12,
    levaDefinitiva: false,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl/residencia-temporal/estudiantes/',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_guia_procedimental_sermig'],
  },
  {
    id: 'visa_04_temporada',
    codigo: '04',
    nomeEspanhol: 'Residencia Temporal para Trabajadores de Temporada',
    nomePortugues: 'Trabalhadores de Temporada',
    descricao: 'Para trabalhos sazonais específicos por períodos limitados com oferta formal.',
    publicoAlvo: 'Trabalhadores sazonais em setores agrícolas, turísticos ou correlatos.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 6,
    levaDefinitiva: false,
    mesesDefinitiva: 0,
    permiteTrabalhar: true,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  {
    id: 'visa_05_custodia',
    codigo: '05',
    nomeEspanhol: 'Residencia Temporal para Extranjeros bajo Custodia de Gendarmería',
    nomePortugues: 'Custódia Gendarmería',
    descricao: 'Subcategoria específica para pessoas sob custódia ou cumprimento de medida judicial em território chileno.',
    publicoAlvo: 'Situações específicas determinadas por autoridade competente.',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 12,
    levaDefinitiva: false,
    mesesDefinitiva: 0,
    permiteTrabalhar: false,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  {
    id: 'visa_06_ordem_judicial',
    codigo: '06',
    nomeEspanhol: 'Residencia Temporal por Orden de Tribunales de Justicia',
    nomePortugues: 'Ordem Judicial',
    descricao: 'Residência concedida em cumprimento a decisão expressa de tribunais chilenos.',
    publicoAlvo: 'Beneficiários de determinação judicial chilena.',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 12,
    levaDefinitiva: false,
    mesesDefinitiva: 0,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  {
    id: 'visa_07_humanitarias',
    codigo: '07',
    nomeEspanhol: 'Residencia Temporal por Razones Humanitarias',
    nomePortugues: 'Razões Humanitárias',
    descricao: 'Para casos excepcionais de proteção humanitária, vítimas de tráfico ou vulnerabilidade prevista em lei.',
    publicoAlvo: 'Pessoas em situação humanitária formalmente fundamentada.',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 12,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_dec_181_2023'],
  },
  {
    id: 'visa_08_acordos',
    codigo: '08',
    nomeEspanhol: 'Residencia Temporal por Acuerdos Internacionales',
    nomePortugues: 'Acordos Internacionais',
    descricao: 'Subcategoria aplicada a tratados bilaterais ou multilaterais vigentes (distintos do mecanismo específico do Art. 70 nº 13).',
    publicoAlvo: 'Beneficiários de tratados específicos assinados pelo Chile.',
    permiteDentroChile: 'Condicional',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  {
    id: 'visa_09_religiosos',
    codigo: '09',
    nomeEspanhol: 'Residencia Temporal para Religiosos de Cultos Reconocidos',
    nomePortugues: 'Religiosos',
    descricao: 'Para ministros e membros de entidades religiosas reconhecidas oficialmente no Chile.',
    publicoAlvo: 'Religiosos com carta de respaldo de entidade reconhecida no Chile.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  {
    id: 'visa_10_medico',
    codigo: '10',
    nomeEspanhol: 'Residencia Temporal para Tratamiento Médico',
    nomePortugues: 'Tratamento Médico',
    descricao: 'Para estrangeiros que necessitam permanecer no Chile para tratamento médico especializado em instituição acreditada.',
    publicoAlvo: 'Pacientes com certificado médico e cobertura de custos hospitalares.',
    permiteDentroChile: 'Condicional',
    vigenciaMeses: 12,
    levaDefinitiva: false,
    mesesDefinitiva: 0,
    permiteTrabalhar: false,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  {
    id: 'visa_11_aposentados',
    codigo: '11',
    nomeEspanhol: 'Residencia Temporal para Jubilados y Rentistas',
    nomePortugues: 'Aposentados e Rentistas',
    descricao: 'Para aposentados, pensionistas ou titulares de renda passiva regular e comprovável (aluguéis, dividendos, previdência).',
    publicoAlvo: 'Aposentados e rentistas com renda recorrente estável.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_dec_296'],
  },
  {
    id: 'visa_12_ex_titulares',
    codigo: '12',
    nomeEspanhol: 'Residencia Temporal para Ex Titulares de Residencia Definitiva',
    nomePortugues: 'Ex-titulares de Residência Definitiva',
    descricao: 'Para quem teve Residência Definitiva no Chile e a perdeu por ausência prolongada ou outra hipótese prevista.',
    publicoAlvo: 'Ex-residentes definitivos buscando retornar.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 12,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  {
    id: 'visa_13_investidores',
    codigo: '13',
    nomeEspanhol: 'Residencia Temporal para Inversionistas y Personal Relacionado',
    nomePortugues: 'Investidores',
    descricao: 'Para investidores que aportam capital lícito no Chile com projeto econômico e comprovação de origem dos recursos.',
    publicoAlvo: 'Empreendedores e investidores com capital e plano de negócios.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_dec_181_2023'],
  },
  {
    id: 'visa_14_negocios',
    codigo: '14',
    nomeEspanhol: 'Residencia Temporal de Negocios de Múltiple Entrada',
    nomePortugues: 'Negócios de Múltipla Entrada',
    descricao: 'Para executivos e diretores que viajam frequentemente ao Chile por gestão de negócios sem fixar residência contínua.',
    publicoAlvo: 'Executivos corporativos em trânsito frequente.',
    permiteDentroChile: 'Não',
    vigenciaMeses: 12,
    levaDefinitiva: false,
    mesesDefinitiva: 0,
    permiteTrabalhar: false,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  // Fluxos especiais
  {
    id: 'fluxo_dependente',
    codigo: 'DEP',
    nomeEspanhol: 'Residencia Temporal en Calidad de Dependiente',
    nomePortugues: 'Dependente de Titular',
    descricao: 'Vinculada ao titular residente ou solicitante de Residência Temporal (cônjuge, convivente civil, filhos < 18, estudantes solteiros até 24 anos ou pessoas com deficiência — Art. 74 Ley Nº 21.325). Habilita dependentes adultos a exercer atividade remunerada.',
    publicoAlvo: 'Familiares dependentes de um titular de residência.',
    permiteDentroChile: 'Condicional',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    ultimaVerificacao: '2026-12-12',
    statusVerificacao: 'Verificado',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_dec_296'],
  },
  {
    id: 'fluxo_prorrogacao',
    codigo: 'PRORR',
    nomeEspanhol: 'Prórroga de Residencia Temporal',
    nomePortugues: 'Prorrogação de Residência Temporal',
    descricao: 'Solicitada de dentro do Chile na janela legal entre 90 e 10 dias antes do vencimento da residência atual.',
    publicoAlvo: 'Titulares de Residência Temporal próxima ao vencimento.',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_296', 'leg_sermig_estampado', 'leg_circular_subcategorias_sermig'],
  },
  {
    id: 'fluxo_mudanca',
    codigo: 'MUD',
    nomeEspanhol: 'Cambio de Subcategoría Migratoria',
    nomePortugues: 'Mudança de Subcategoria',
    descricao: 'Alteração de subcategoria migratória dentro do Chile para residente temporal vigente.',
    publicoAlvo: 'Residentes temporais que mudam de vínculo ou condição.',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_dec_296', 'leg_circular_subcategorias_sermig'],
  },
  {
    id: 'fluxo_ratificacao',
    codigo: 'RAT',
    nomeEspanhol: 'Ratificación de Residencia',
    nomePortugues: 'Ratificação de Residência',
    descricao: 'Atualização ou retificação de condições de residência junto ao SERMIG.',
    publicoAlvo: 'Solicitantes em alteração de empregador ou condição.',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'A verificar',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_296'],
  },
  {
    id: 'fluxo_definitiva',
    codigo: 'DEF',
    nomeEspanhol: 'Residencia Definitiva',
    nomePortugues: 'Residência Definitiva',
    descricao: 'Solicitação de permanência definitiva no Chile para titulares de Residência Temporal vigente dentro da janela legal.',
    publicoAlvo: 'Residentes temporais elegíveis dentro da janela legal.',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 60,
    levaDefinitiva: true,
    mesesDefinitiva: 0,
    permiteTrabalhar: true,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: [
      'leg_ley_21325',
      'leg_dec_296',
      'leg_dec_181_2023',
      'leg_sermig_estampado',
      'leg_circular_subcategorias_sermig',
    ],
  },
  {
    id: 'fluxo_turismo',
    codigo: 'TUR',
    nomeEspanhol: 'Permanencia Transitoria / Prórroga de Turismo',
    nomePortugues: 'Permanência Transitória / Turismo',
    descricao: 'Estadia temporária sem permissão de trabalho (até 90 dias, prorrogável uma única vez por até 90 dias corridos no portal SERMIG mediante taxa referencial de USD 100).',
    publicoAlvo: 'Visitantes explorando o país antes de protocolar residência do exterior.',
    permiteDentroChile: 'Condicional',
    vigenciaMeses: 3,
    levaDefinitiva: false,
    mesesDefinitiva: 0,
    permiteTrabalhar: false,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    ultimaVerificacao: '2026-11-18',
    statusVerificacao: 'Verificado',
    legalSourceIds: ['leg_ley_21325', 'leg_dec_296', 'leg_sermig_estampado'],
  },
];

export const SEED_VISA_REQUIREMENTS: VisaRequirement[] = [
  // Mercosul (cód. 15)
  {
    id: 'req_15_passaporte',
    visaCategoryId: 'visa_15_mercosul',
    nomeDocumento: 'Passaporte válido (vigência mínima de 1 ano para pedido do exterior)',
    categoriaDoc: 'Identidade',
    descricao: 'Página de identificação com foto e dados legíveis, em PDF colorido.',
    comoObterInstrucoes: 'Verificar validade atual; se menor que 12 meses, agendar renovação na Polícia Federal antes do protocolo.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'Polícia Federal (Brasil)',
  },
  {
    id: 'req_15_foto',
    visaCategoryId: 'visa_15_mercosul',
    nomeDocumento: 'Fotografia digital recente (fundo branco, padrão SERMIG)',
    categoriaDoc: 'Fotos',
    descricao: 'Foto frontal sem óculos escuros ou chapéu, enquadramento nítido.',
    comoObterInstrucoes: 'Tirar foto em estúdio ou parede branca bem iluminada em formato JPG.',
    comoObterUrl: 'https://serviciomigraciones.cl',
    obrigatorio: true,
    peso: 3,
    ordemPrioridadeEmissao: 4,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'Estúdio fotográfico',
  },
  {
    id: 'req_15_antecedentes',
    visaCategoryId: 'visa_15_mercosul',
    nomeDocumento: 'Certificado de Antecedentes Criminais (Polícia Federal) apostilado',
    categoriaDoc: 'Antecedentes',
    descricao: 'Emitido online pela PF e apostilado em cartório credenciado CNJ. Validade máxima de 60 dias para o SERMIG.',
    comoObterInstrucoes: 'Emitir somente na reta final da coleta documental, após conferir todos os demais documentos sem prazo curto.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 18,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Polícia Federal + Cartório CNJ',
  },
  {
    id: 'req_15_taxa',
    visaCategoryId: 'visa_15_mercosul',
    nomeDocumento: 'Comprovante de pagamento de direitos migratórios (SERMIG)',
    categoriaDoc: 'Taxas',
    descricao: 'Recibo oficial emitido na plataforma de Tramites Digitales após envio do pedido.',
    comoObterInstrucoes: 'Pago no portal oficial do SERMIG no momento da finalização do protocolo.',
    comoObterUrl: 'https://tramites.extranjeria.gob.cl',
    obrigatorio: true,
    peso: 3,
    ordemPrioridadeEmissao: 20,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'SERMIG Chile',
  },
  // Reunificação Familiar (01)
  {
    id: 'req_01_passaporte',
    visaCategoryId: 'visa_01_reunificacao',
    nomeDocumento: 'Passaporte válido',
    categoriaDoc: 'Identidade',
    descricao: 'Cópia integral da página de dados pessoais.',
    comoObterInstrucoes: 'Digitalizar página de rosto do passaporte em alta resolução.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'Polícia Federal',
  },
  {
    id: 'req_01_certidao_vinculo',
    visaCategoryId: 'visa_01_reunificacao',
    nomeDocumento: 'Certidão de Casamento, União Civil ou Nascimento apostilada',
    categoriaDoc: 'Familiares',
    descricao:
      'Comprovação formal do vínculo familiar (emitida há menos de 60 dias se estrangeira, apostilada pela Convenção da Haia; exige tradução oficial para rotas fora do Mercosul ou inscrição no Registro Civil do Chile).',
    comoObterInstrucoes: 'Solicitar 2ª via atualizada em cartório brasileiro e apostilar pela Convenção da Haia (CNJ).',
    comoObterUrl: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 15,
    exigeApostila: true,
    exigeTraducao: true,
    validadeDias: 60,
    orgaoEmissor: 'Cartório Civil / Registro Civil Chile',
  },
  {
    id: 'req_01_antecedentes',
    visaCategoryId: 'visa_01_reunificacao',
    nomeDocumento: 'Certificado de Antecedentes Criminais (PF) apostilado',
    categoriaDoc: 'Antecedentes',
    descricao: 'Obrigatório para maiores de 18 anos. Validade 60 dias.',
    comoObterInstrucoes: 'Emitir próximo ao protocolo e apostilar no cartório.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 18,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Polícia Federal + Cartório',
  },
  // Atividades Lícitas Remuneradas (02)
  {
    id: 'req_02_passaporte',
    visaCategoryId: 'visa_02_atividades_licitas',
    nomeDocumento: 'Passaporte válido (mínimo 1 ano de vigência)',
    categoriaDoc: 'Identidade',
    descricao: 'Passaporte válido do titular.',
    comoObterInstrucoes: 'Conferir validade mínima de 12 meses.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'Polícia Federal',
  },
  {
    id: 'req_02_contrato',
    visaCategoryId: 'visa_02_atividades_licitas',
    nomeDocumento: 'Contrato de trabalho assinado em cartório chileno (Notaría)',
    categoriaDoc: 'Profissional/Financeiro',
    descricao: 'Contrato conforme Código del Trabajo com cláusulas migratórias obrigatórias.',
    comoObterInstrucoes: 'Empresa empregadora emite e firma em Notaría no Chile.',
    comoObterUrl: 'https://serviciomigraciones.cl',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 5,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Empregador + Notaría Chile',
  },
  {
    id: 'req_02_antecedentes',
    visaCategoryId: 'visa_02_atividades_licitas',
    nomeDocumento: 'Certificado de Antecedentes Criminais (PF) apostilado',
    categoriaDoc: 'Antecedentes',
    descricao: 'Validade de 60 dias na data do protocolo.',
    comoObterInstrucoes: 'Emitir ao final da preparação.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 18,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Polícia Federal',
  },
  // Estudantes (03)
  {
    id: 'req_03_passaporte',
    visaCategoryId: 'visa_03_estudantes',
    nomeDocumento: 'Passaporte válido (mínimo 1 ano)',
    categoriaDoc: 'Identidade',
    descricao: 'Documento de viagem vigente.',
    comoObterInstrucoes: 'Verificar validade.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'Polícia Federal',
  },
  {
    id: 'req_03_matricula',
    visaCategoryId: 'visa_03_estudantes',
    nomeDocumento: 'Certificado de matrícula ou carta de aceitação oficial',
    categoriaDoc: 'Profissional/Financeiro',
    descricao: 'Emitido por instituição chilena reconhecida pelo Ministerio de Educación.',
    comoObterInstrucoes: 'Solicitar à secretaria acadêmica da universidade/instituição no Chile.',
    comoObterUrl: 'https://serviciomigraciones.cl',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 3,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Instituição de Ensino Chile',
  },
  {
    id: 'req_03_solvencia',
    visaCategoryId: 'visa_03_estudantes',
    nomeDocumento: 'Comprovação de solvência econômica ou bolsa de estudos',
    categoriaDoc: 'Profissional/Financeiro',
    descricao: 'Extratos bancários, declaração juramentada de sustento apostilada ou carta de bolsa.',
    comoObterInstrucoes: 'Organizar comprovantes financeiros dos últimos 3 meses.',
    comoObterUrl: 'https://serviciomigraciones.cl',
    obrigatorio: true,
    peso: 4,
    ordemPrioridadeEmissao: 8,
    exigeApostila: true,
    exigeTraducao: true,
    validadeDias: 60,
    orgaoEmissor: 'Banco / Cartório',
  },
  {
    id: 'req_03_antecedentes',
    visaCategoryId: 'visa_03_estudantes',
    nomeDocumento: 'Certificado de Antecedentes Criminais (PF) apostilado',
    categoriaDoc: 'Antecedentes',
    descricao: 'Validade 60 dias.',
    comoObterInstrucoes: 'Emitir por último.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 18,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Polícia Federal',
  },
  // Aposentados e Rentistas (11)
  {
    id: 'req_11_passaporte',
    visaCategoryId: 'visa_11_aposentados',
    nomeDocumento: 'Passaporte válido (mínimo 1 ano)',
    categoriaDoc: 'Identidade',
    descricao: 'Passaporte vigente.',
    comoObterInstrucoes: 'Conferir validade.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'Polícia Federal',
  },
  {
    id: 'req_11_renda',
    visaCategoryId: 'visa_11_aposentados',
    nomeDocumento: 'Comprovantes de aposentadoria ou renda passiva recorrente apostilados',
    categoriaDoc: 'Profissional/Financeiro',
    descricao: 'Carta de concessão INSS, contratos de locação ou informes financeiros traduzidos e apostilados.',
    comoObterInstrucoes: 'Reunir últimos 6 meses de comprovantes e traduzir ao espanhol.',
    comoObterUrl: 'https://meu.inss.gov.br',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 6,
    exigeApostila: true,
    exigeTraducao: true,
    validadeDias: 60,
    orgaoEmissor: 'INSS / Cartório / Tradutor',
  },
  {
    id: 'req_11_antecedentes',
    visaCategoryId: 'visa_11_aposentados',
    nomeDocumento: 'Certificado de Antecedentes Criminais (PF) apostilado',
    categoriaDoc: 'Antecedentes',
    descricao: 'Validade 60 dias.',
    comoObterInstrucoes: 'Emitir por último.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 18,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Polícia Federal',
  },
  // Investidores (13)
  {
    id: 'req_13_passaporte',
    visaCategoryId: 'visa_13_investidores',
    nomeDocumento: 'Passaporte válido (mínimo 1 ano)',
    categoriaDoc: 'Identidade',
    descricao: 'Passaporte válido.',
    comoObterInstrucoes: 'Conferir validade.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'Polícia Federal',
  },
  {
    id: 'req_13_plano_origem',
    visaCategoryId: 'visa_13_investidores',
    nomeDocumento: 'Projeto de investimento e comprovação de origem lícita do capital',
    categoriaDoc: 'Profissional/Financeiro',
    descricao: 'Declaração de IR, contratos sociais, extratos e plano de investimento no Chile.',
    comoObterInstrucoes: 'Preparar dossiê financeiro e carta de respaldo InvestChile (quando aplicável).',
    comoObterUrl: 'https://serviciomigraciones.cl',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 4,
    exigeApostila: true,
    exigeTraducao: true,
    validadeDias: 90,
    orgaoEmissor: 'Contador / InvestChile',
  },
  {
    id: 'req_13_antecedentes',
    visaCategoryId: 'visa_13_investidores',
    nomeDocumento: 'Certificado de Antecedentes Criminais (PF) apostilado',
    categoriaDoc: 'Antecedentes',
    descricao: 'Validade 60 dias.',
    comoObterInstrucoes: 'Emitir por último.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 18,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Polícia Federal',
  },
  // Dependente
  {
    id: 'req_dep_certidao',
    visaCategoryId: 'fluxo_dependente',
    nomeDocumento: 'Certidão de Casamento ou Nascimento do dependente apostilada',
    categoriaDoc: 'Familiares',
    descricao:
      'Comprova o vínculo familiar direto com o titular (validade de 60 dias no SERMIG). Dispensada de tradução na rota Mercosul (Decreto Nº 5.852/2006), exigindo tradução oficial nas demais subcategorias ou para transcrição civil no Chile.',
    comoObterInstrucoes: 'Emitir 2ª via recente em cartório e apostilar no CNJ.',
    comoObterUrl: 'https://www.cnj.jus.br',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 14,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'Cartório Civil',
  },
  {
    id: 'req_dep_passaporte',
    visaCategoryId: 'fluxo_dependente',
    nomeDocumento: 'Passaporte válido do dependente',
    categoriaDoc: 'Identidade',
    descricao: 'Passaporte com vigência adequada.',
    comoObterInstrucoes: 'Verificar validade.',
    comoObterUrl: 'https://www.gov.br/pf',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'Polícia Federal',
  },
];

export const SEED_LEGAL_SOURCES: LegalSource[] = [
  {
    id: 'leg_ley_21325',
    titulo: 'Ley Nº 21.325 (Chile) – Ley de Migración y Extranjería',
    tipo: 'Lei',
    pais: 'Chile',
    numeroAno: '21.325 / 2021',
    orgaoEmissor: 'Congreso Nacional de Chile / Ministerio del Interior',
    artigos: 'Arts. 22, 23, 69, 70 nº 13, 73, 78, 86, 127 e seguintes',
    resumoPortugues:
      'Marco legal migratório chileno que cria o SERMIG, define categorias e subcategorias de Residência Temporal, estabelece a regra geral de solicitação do exterior (salvo exceções legais) e disciplina a Residência Definitiva.',
    explicacaoCliente:
      'É a principal lei chilena de imigração. Ela define os tipos de visto disponíveis, quem pode solicitar de dentro do Chile e as regras para conquistar a Residência Definitiva.',
    textoIntegral: '',
    tags: ['ley 21.325', 'sermig', 'residencia temporal', 'mercosul', 'chile'],
    linkOficial: 'https://www.bcn.cl/leychile/navegar?idNorma=1158549',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    deadlineTipos: ['Entrada no Chile 90d', 'Janela Prorrogação'],
  },
  {
    id: 'leg_dec_177_2022',
    titulo: 'Decreto Supremo Nº 177/2022 (Chile) – Subcategorías de Residencia Temporal',
    tipo: 'Decreto',
    pais: 'Chile',
    numeroAno: '177 / 2022',
    orgaoEmissor: 'Ministerio del Interior y Seguridad Pública (Chile)',
    artigos: 'Subcategorias 01 a 15, regra geral de solicitação do exterior e antecedentes de 60 dias',
    resumoPortugues:
      'Decreto chileno que regulamenta a nómina e os requisitos das subcategorias de Residência Temporal em cumprimento ao Art. 70 da Ley chilena Nº 21.325, detalhando documentos, exigências financeiras e hipóteses excepcionais de solicitação no Chile.',
    explicacaoCliente:
      'Este decreto chileno detalha cada tipo de residência temporal no Chile e explica quais pedidos exigem solicitação feita ainda fora do país.',
    textoIntegral: '',
    tags: ['decreto 177', 'subcategorias', 'residencia temporal', 'chile'],
    linkOficial: 'https://www.bcn.cl/leychile/navegar?idNorma=1176043',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_ley_21325', 'leg_dec_296'],
  },
  {
    id: 'leg_dec_296',
    titulo: 'Decreto Supremo Nº 296/2022 (Chile) – Reglamento de la Ley Nº 21.325',
    tipo: 'Decreto',
    pais: 'Chile',
    numeroAno: '296 / 2022',
    orgaoEmissor: 'Ministerio del Interior y Seguridad Pública (Chile)',
    artigos: 'Regulamento geral de procedimentos, notificações eletrônicas, Estampado, descargos e recursos',
    resumoPortugues:
      'Decreto regulamentar chileno que estabelece os procedimentos administrativos do SERMIG, regras da Permanência Transitória e prorrogação, notificações eletrônicas, prazos de pagamento de taxas e Estampado Electrónico, descargos e recursos.',
    explicacaoCliente:
      'Norma chilena que define como funcionam os prazos práticos após o protocolo, incluindo o prazo de entrada no Chile depois do visto aprovado e o download do Estampado Electrónico.',
    textoIntegral: '',
    tags: ['decreto 296', 'regulamento', 'estampado', 'chile'],
    linkOficial: 'https://www.bcn.cl/leychile/navegar?idNorma=1172573',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    deadlineTipos: ['Entrada no Chile 90d', 'Janela Prorrogação'],
    normasRelacionadas: ['leg_ley_21325', 'leg_dec_177_2022'],
  },
  {
    id: 'leg_dec_181_2023',
    titulo: 'Decreto Supremo Nº 181/2023 (Chile) – Política Nacional de Migración y Extranjería (PNME)',
    tipo: 'Decreto',
    pais: 'Chile',
    numeroAno: '181 / 2023',
    orgaoEmissor: 'Ministerio del Interior y Seguridad Pública (Chile)',
    artigos: 'Diretrizes da Política Nacional de Migración y Extranjería (Arts. 22-23 Ley chilena Nº 21.325)',
    resumoPortugues:
      'Decreto chileno que aprova oficialmente a Política Nacional de Migración y Extranjería do Estado chileno, estabelecendo diretrizes estratégicas de migração ordenada, segura e regular, reunificação familiar e integração.',
    explicacaoCliente:
      'É o documento oficial de política migratória do governo chileno que orienta prioridades, proteção familiar e integração dos residentes no país.',
    textoIntegral: '',
    tags: ['decreto 181', 'pnme', 'politica migratoria', 'reunificacao', 'chile'],
    linkOficial: 'https://www.bcn.cl/leychile/navegar?idNorma=1215233',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_ley_21325', 'leg_dec_296'],
  },
  {
    id: 'leg_sermig_estampado',
    titulo: 'SERMIG (Chile) – Estampado Electrónico, Prórroga e Permanencia Transitoria',
    tipo: 'Resolução',
    pais: 'Chile',
    numeroAno: 'Operacional SERMIG',
    orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG – Chile)',
    artigos: 'Estampado Electrónico digital, prorrogação única de Permanencia Transitoria (90d / USD 100) e Residencia Definitiva',
    resumoPortugues:
      'Diretrizes operacionais chilenas vigentes do SERMIG: o Estampado Electrónico substitui o selo físico no passaporte; a Permanencia Transitoria pode ser prorrogada uma única vez por até 90 dias corridos no portal digital (taxa referencial de USD 100, salvo menores).',
    explicacaoCliente:
      'Norma operacional chilena que explica como funciona a emissão digital do visto aprovado (Estampado Electrónico) e as regras oficiais caso precise prorrogar a estadia de turismo no Chile.',
    textoIntegral: '',
    tags: ['estampado', 'permanencia transitoria', 'prorroga', 'sermig', 'chile'],
    linkOficial: 'https://serviciomigraciones.cl',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    deadlineTipos: ['Entrada no Chile 90d', 'Janela Prorrogação'],
    normasRelacionadas: ['leg_dec_296', 'leg_sermig_portal'],
  },
  {
    id: 'leg_res_31510',
    titulo: 'Resolución Exenta Nº 31.510/2024 (Chile) – SERMIG (Atos Administrativos)',
    tipo: 'Resolução',
    pais: 'Chile',
    numeroAno: '31.510 / 2024',
    orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG – Chile)',
    artigos: 'Diretrizes operacionais e delegações de tramitação no SERMIG',
    resumoPortugues:
      'Resolução operacional chilena do SERMIG sobre critérios internos de instrução e tramitação eletrônica de residências. Conferir atualização periódica via Transparencia Activa.',
    explicacaoCliente:
      'Norma administrativa chilena do órgão de imigração sobre análise digital de processos.',
    textoIntegral: '',
    tags: ['resolucion 31510', 'sermig', '2024', 'transparencia', 'chile'],
    linkOficial: 'https://serviciomigraciones.cl',
    versao: '1.0',
    statusVigencia: 'A verificar',
  },
  {
    id: 'leg_ley_19880',
    titulo: 'Ley Nº 19.880 Art. 27 (Chile) – Bases de los Procedimientos Administrativos',
    tipo: 'Lei',
    pais: 'Chile',
    numeroAno: '19.880 / 2003',
    orgaoEmissor: 'Ministerio Secretaría General de la Presidencia (Chile)',
    artigos: 'Art. 27 (prazo máximo referencial de 6 meses / 180 dias)',
    resumoPortugues:
      'Lei chilena que estabelece que o procedimento administrativo não pode exceder 6 meses desde a instauração até a decisão final, salvo caso fortuito ou força maior.',
    explicacaoCliente:
      'É a lei chilena que serve de referência quando um processo no SERMIG ultrapassa 180 dias sem resposta, permitindo acompanhamento ou impulso administrativo.',
    textoIntegral: '',
    tags: ['ley 19.880', 'art 27', '180 dias', 'prazo', 'chile'],
    linkOficial: 'https://www.bcn.cl/leychile/navegar?i=210676',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    deadlineTipos: ['Prazo Legal 6 Meses SERMIG'],
  },
  {
    id: 'leg_cpc_345',
    titulo: 'Código de Procedimiento Civil de Chile (Ley chilena Nº 1.552) – Arts. 345 e 345 bis',
    tipo: 'Lei',
    pais: 'Chile',
    numeroAno: 'CPC Chile / Ley 1.552',
    orgaoEmissor: 'República de Chile',
    artigos: 'Arts. 345 e 345 bis (legalização e Apostila de Haia)',
    resumoPortugues:
      'Lei processual chilena que dispõe sobre a validade probatória de instrumentos públicos outorgados no exterior e dispensa a legalização consular quando devidamente apostilados segundo a Convenção da Haia.',
    explicacaoCliente:
      'Legislação chilena que garante que certidões brasileiras apostiladas em cartório no Brasil tenham validade legal no Chile sem passar pelo consulado.',
    textoIntegral: '',
    tags: ['cpc', 'apostila', '345 bis', 'chile'],
    linkOficial: 'https://www.bcn.cl/leychile/navegar?idNorma=25154',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
  },
  {
    id: 'leg_circ_26465',
    titulo: 'Circular Nº 26.465 – Critérios Administrativos Migratórios',
    tipo: 'Circular',
    pais: 'Chile',
    numeroAno: '26.465',
    orgaoEmissor: 'Servicio Nacional de Migraciones / Subsecretaría del Interior',
    artigos: 'Critérios operacionais internos de análise documental',
    resumoPortugues:
      'Circular administrativa histórica com orientações sobre análise de antecedentes e regularidade documental. Confirmar vigência específica no portal de transparência do SERMIG.',
    explicacaoCliente:
      'Orienta critérios internos de conferência de certidões durante a tramitação.',
    textoIntegral: '',
    tags: ['circular 26465', 'antecedentes'],
    linkOficial: 'https://serviciomigraciones.cl',
    versao: '1.0',
    statusVigencia: 'A verificar',
  },
  {
    id: 'leg_acordo_mercosul',
    titulo: 'Acordo sobre Residência para Nacionais dos Estados Partes do Mercosul, Bolívia e Chile',
    tipo: 'Acordo Internacional',
    pais: 'Mercosul',
    numeroAno: 'Mercosul / 2002',
    orgaoEmissor: 'Estados Partes e Associados do Mercosul',
    artigos: 'Arts. 1º a 9º (Direito à residência temporária de 2 anos, trabalho e igualdade de direitos civis)',
    resumoPortugues:
      'Acordo internacional assinado em Brasília (06/12/2002) que assegura a nacionais do Brasil e demais signatários o direito à residência temporária mediante prova de nacionalidade e ausência de antecedentes criminais.',
    explicacaoCliente:
      'Acordo entre Brasil, Chile e países do Mercosul que garante aos brasileiros um caminho simplificado para morar e trabalhar legalmente no Chile.',
    textoIntegral: '',
    tags: ['mercosul', 'reciprocidade', 'brasileiros'],
    linkOficial: 'https://serviciomigraciones.cl/residencia-temporal/reciprocidad-internacional/',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_dec_6975', 'leg_dec_5852', 'leg_ley_21325'],
  },
  {
    id: 'leg_dec_6975',
    titulo: 'Decreto Nº 6.975/2009 (Brasil) – Promulgação do Acordo de Residência Mercosul, Bolívia e Chile',
    tipo: 'Decreto',
    pais: 'Brasil',
    numeroAno: '6.975 / 2009',
    orgaoEmissor: 'Presidência da República do Brasil',
    artigos: 'Promulgação integral do Acordo sobre Residência Mercosul, Bolívia e Chile (2002)',
    resumoPortugues:
      'Promulga no ordenamento jurídico brasileiro o Acordo sobre Residência para Nacionais dos Estados Partes do Mercosul, Bolívia e Chile, base bilateral para a reciprocidade migratória.',
    explicacaoCliente:
      'Norma brasileira que confirma a vigência do Acordo de Residência entre Brasil e Chile.',
    textoIntegral: '',
    tags: ['decreto 6975', 'brasil', 'mercosul', 'residencia'],
    linkOficial: 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2009/decreto/d6975.htm',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_acordo_mercosul', 'leg_dec_5852'],
  },
  {
    id: 'leg_dec_5852',
    titulo: 'Decreto Nº 5.852/2006 (Brasil) – Dispensa de Tradução de Documentos Administrativos (Mercosul/Chile)',
    tipo: 'Decreto',
    pais: 'Brasil',
    numeroAno: '5.852 / 2006',
    orgaoEmissor: 'Presidência da República do Brasil',
    artigos: 'Acordo sobre Dispensa de Tradução de Documentos Administrativos para Efeitos de Imigração (Mercosul, Bolívia e Chile)',
    resumoPortugues:
      'Promulga o acordo entre os Estados Partes do Mercosul, Bolívia e Chile que dispensa a tradução de documentos administrativos apresentados para efeitos de imigração (ex.: antecedentes e certidões emitidas em português para uso migratório direto, observando requisitos específicos do SERMIG).',
    explicacaoCliente:
      'Acordo que facilita a aceitação de certidões administrativas em português para trâmites de imigração no Chile sem necessidade de tradução, exigindo sempre o apostilamento oficial.',
    textoIntegral: '',
    tags: ['decreto 5852', 'dispensa traducao', 'brasil', 'mercosul'],
    linkOficial: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/decreto/d5852.htm',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_acordo_mercosul', 'leg_dec_6975'],
  },
  {
    id: 'leg_apostila_haia',
    titulo: 'Convenção da Apostila da Haia / Resolução CNJ Nº 228/2016 (Brasil)',
    tipo: 'Acordo Internacional',
    pais: 'Brasil',
    numeroAno: 'Haia / CNJ 228',
    orgaoEmissor: 'Conferência da Haia / Conselho Nacional de Justiça (CNJ – Brasil)',
    artigos: 'Supressão de legalização consular e apostilamento eletrônico/físico em cartórios brasileiros',
    resumoPortugues:
      'Norma brasileira do CNJ que regula o apostilamento de certidões civis e do Certificado de Antecedentes Criminais da Polícia Federal nos cartórios autorizados para reconhecimento válido no Chile.',
    explicacaoCliente:
      'Regulamentação brasileira que permite validar certidões e antecedentes em cartórios no Brasil para que sejam aceitos oficialmente no Chile.',
    textoIntegral: '',
    tags: ['apostila', 'haia', 'cnj', 'policia federal', 'brasil'],
    linkOficial: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_cpc_345', 'leg_cnj_apostila'],
  },
  {
    id: 'leg_lgpd',
    titulo: 'Lei Geral de Proteção de Dados Pessoais – LGPD (Lei brasileira Nº 13.709/2018)',
    tipo: 'Lei',
    pais: 'Brasil',
    numeroAno: '13.709 / 2018',
    orgaoEmissor: 'República Federativa do Brasil',
    artigos: 'Arts. 7º, 11 e 18 (Consentimento, dados sensíveis e direitos do titular)',
    resumoPortugues:
      'Lei brasileira que disciplina a coleta, guarda, finalidade e eliminação de dados pessoais e sensíveis com transparência e segurança.',
    explicacaoCliente:
      'Lei brasileira de privacidade que garante que seus documentos, dados familiares e informações sensíveis sejam protegidos e usados apenas para o seu processo.',
    textoIntegral: '',
    tags: ['lgpd', 'privacidade', 'dados sensiveis', 'brasil'],
    linkOficial: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    documentTemplateIds: ['doc_termo_lgpd'],
  },
  {
    id: 'leg_cc_cdc',
    titulo: 'Código Civil brasileiro (Lei Nº 10.406/2002) e Código de Defesa do Consumidor brasileiro (Lei Nº 8.078/1990)',
    tipo: 'Lei',
    pais: 'Brasil',
    numeroAno: 'CC / CDC (Brasil)',
    orgaoEmissor: 'República Federativa do Brasil',
    artigos: 'Prestação de serviços, obrigação de meio, boa-fé objetiva e transparência',
    resumoPortugues:
      'Legislação brasileira aplicável aos contratos de prestação de serviços de assessoria migratória celebrados no Brasil.',
    explicacaoCliente:
      'Leis brasileiras que asseguram transparência nas condições contratuais, distinção clara entre honorários e taxas oficiais e direitos do contratante.',
    textoIntegral: '',
    tags: ['contrato', 'codigo civil', 'cdc', 'brasil'],
    linkOficial: 'https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    documentTemplateIds: ['doc_contrato', 'doc_aditivo', 'doc_encerramento'],
  },
  {
    id: 'leg_sermig_portal',
    titulo: 'Portal Oficial SERMIG – Trámites Digitales (Servicio Nacional de Migraciones)',
    tipo: 'Portal Oficial',
    pais: 'Chile',
    numeroAno: 'Portal SERMIG',
    orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG)',
    artigos: 'Requisitos atualizados de Residência Temporal, Prorrogação, Definitiva e Estampado Electrónico',
    resumoPortugues:
      'Canal oficial para protocolo eletrônico de residências, consulta de estado de trámite, download de Estampado Electrónico e orientações vigentes de validade documental.',
    explicacaoCliente:
      'É o site oficial do governo chileno onde todo pedido de visto/residência e pagamento de taxas governamentais é acompanhado.',
    textoIntegral: '',
    tags: ['sermig', 'portal oficial', 'tramites digitales', 'estampado'],
    linkOficial: 'https://serviciomigraciones.cl',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    deadlineTipos: ['Entrada no Chile 90d', 'Janela Prorrogação', 'Prazo Legal 6 Meses SERMIG'],
    normasRelacionadas: ['leg_ley_21325', 'leg_dec_177_2022', 'leg_dec_296', 'leg_sermig_estampado'],
  },
  {
    id: 'leg_bcn_leychile',
    titulo: 'Biblioteca del Congreso Nacional de Chile – LeyChile',
    tipo: 'Portal Oficial',
    pais: 'Chile',
    numeroAno: 'BCN LeyChile',
    orgaoEmissor: 'Biblioteca del Congreso Nacional de Chile',
    artigos: 'Repositório consolidado de leis, decretos e alterações normativas chilenas',
    resumoPortugues:
      'Repositório jurídico oficial da legislação chilena atualizada com histórico de modificações da Ley 21.325, Ley 19.880 e Decretos Supremos.',
    explicacaoCliente:
      'Fonte oficial do Congresso chileno usada por nossa equipe para conferir o texto exato e atualizado de cada lei.',
    textoIntegral: '',
    tags: ['bcn', 'leychile', 'portal oficial', 'chile'],
    linkOficial: 'https://www.bcn.cl/leychile',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-17',
    normasRelacionadas: ['leg_ley_21325', 'leg_ley_19880'],
  },
  {
    id: 'leg_registro_civil',
    titulo: 'Servicio de Registro Civil e Identificación de Chile',
    tipo: 'Portal Oficial',
    pais: 'Chile',
    numeroAno: 'Portal Registro Civil',
    orgaoEmissor: 'Registro Civil e Identificación – Chile',
    artigos: 'Emissão de Cédula de Identidad para Extranjeros, RUN, ClaveÚnica e certidões chilenas',
    resumoPortugues:
      'Órgão responsável pela emissão presencial da Cédula de Identidade para estrangeiros, registro de matrimonio/AUC e ativação da ClaveÚnica.',
    explicacaoCliente:
      'Após chegar ao Chile com seu visto aprovado, você agenda no Registro Civil a confecção da sua Cédula de Identidade chilena.',
    textoIntegral: '',
    tags: ['registro civil', 'cedula', 'run', 'portal oficial'],
    linkOficial: 'https://www.registrocivil.cl',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-17',
    deadlineTipos: ['Vencimento Cédula'],
  },
  {
    id: 'leg_cnj_apostila',
    titulo: 'Conselho Nacional de Justiça (CNJ) – Apostila da Haia no Brasil',
    tipo: 'Portal Oficial',
    pais: 'Brasil',
    numeroAno: 'Portal CNJ / Haia',
    orgaoEmissor: 'Conselho Nacional de Justiça (CNJ)',
    artigos: 'Lista de cartórios credenciados e conferência de Apostila Eletrônica',
    resumoPortugues:
      'Portal oficial do CNJ para validação da autenticidade de Apostilas da Haia emitidas em cartórios brasileiros e consulta à rede credenciada.',
    explicacaoCliente:
      'Permite conferir a lista oficial de cartórios no Brasil e validar o QR Code da Apostila da Haia dos seus documentos.',
    textoIntegral: '',
    tags: ['cnj', 'apostila', 'portal oficial', 'cartorio'],
    linkOficial: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-17',
    normasRelacionadas: ['leg_apostila_haia', 'leg_cpc_345'],
  },
  {
    id: 'leg_ley_21655',
    titulo: 'Ley Nº 21.655/2024 (Chile) – Modificação da Ley Nº 21.325 (Passo Habilitado e Refúgio)',
    tipo: 'Lei',
    pais: 'Chile',
    numeroAno: '21.655 / 2024',
    orgaoEmissor: 'Congreso Nacional de Chile',
    artigos: 'Regras de ingresso por passo habilitado, refúgio e impedimentos administrativos (Arts. 32 e 127 Ley 21.325)',
    resumoPortugues:
      'Lei chilena que atualiza a Ley Nº 21.325 e a Ley Nº 20.430, reforçando exigências de controle de fronteira por passo habilitado, trâmite de solicitações humanitárias/refúgio e prazos de expulsão administrativa.',
    explicacaoCliente:
      'Atualização legal chilena que reforça a obrigatoriedade de entrada regular pelo controle de fronteira (PDI) e disciplina casos excepcionais de proteção humanitária.',
    textoIntegral: '',
    tags: ['ley 21.655', 'passo nao habilitado', 'expulsao', 'refugio', 'chile'],
    linkOficial: 'https://www.bcn.cl/leychile/navegar?idNorma=1201122',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-12-12',
    normasRelacionadas: ['leg_ley_21325', 'leg_dec_296'],
  },
  {
    id: 'leg_revalidacao_diplomas',
    titulo: 'D.F.L. Nº 3/2006 (Chile) & Decreto Nº 5.518/2005 (Mercosul) – Revalidação de Títulos e Diplomas',
    tipo: 'Decreto',
    pais: 'Chile',
    numeroAno: 'D.F.L. 3/2006 · Dec. 5.518',
    orgaoEmissor: 'Universidad de Chile / MINEDUC / Ministério das Relações Exteriores',
    artigos: 'Revalidação e reconhecimento de títulos profissionais estrangeiros (Universidad de Chile, EUNACOM e MINEDUC)',
    resumoPortugues:
      'Disciplina o reconhecimento e a revalidação de diplomas de ensino superior e profissões regulamentadas no Chile. Exige Apostila de Haia e tradução oficial ao espanhol (não abrangida pela dispensa administrativa do Decreto Nº 5.852/2006).',
    explicacaoCliente:
      'Norma que define como validar seu diploma brasileiro no Chile caso queira exercer profissão regulamentada ou registrar seu título acadêmico.',
    textoIntegral: '',
    tags: ['revalidacao', 'diploma', 'universidad de chile', 'eunacom', 'mineduc'],
    linkOficial: 'https://uchile.cl/portal/presentacion/relaciones-internacionales/revalidacion-de-titulos-extranjeros',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-12-12',
    normasRelacionadas: ['leg_apostila_haia', 'leg_dec_5852'],
  },
  {
    id: 'leg_cnh_brasil_chile',
    titulo: 'Acordo de Reconhecimento Recíproco de CNH Brasil–Chile (Decreto Nº 9.313/2018 BR · D.S. Nº 192/2017 CL)',
    tipo: 'Acordo Internacional',
    pais: 'Brasil',
    numeroAno: 'Dec. 9.313/2018 · D.S. 192/2017',
    orgaoEmissor: 'República Federativa do Brasil / República de Chile',
    artigos: 'Troca (Canje) de Carteira Nacional de Habilitação para residentes no Chile',
    resumoPortugues:
      'Acordo bilateral vigente que permite a residentes com Cédula de Identidade chilena solicitar a troca da CNH brasileira válida (com Certidão de Prontuário apostilada) pela Licencia de Conducir chilena na Dirección de Tránsito da comuna.',
    explicacaoCliente:
      'Acordo Brasil–Chile que permite trocar sua CNH brasileira pela carteira de motorista chilena após emitir seu RUT, sem precisar refazer toda a autoescola.',
    textoIntegral: '',
    tags: ['cnh', 'canje', 'licencia de conducir', 'transito', 'decreto 9313'],
    linkOficial: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/decreto/d9313.htm',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-12-12',
    normasRelacionadas: ['leg_apostila_haia'],
  },
  {
    id: 'leg_previdencia_br_cl',
    titulo: 'Acordo Previdenciário Brasil–Chile & Convenção Ibero-Americana (Dec. 1.875/1996 · Dec. 6.964/2009)',
    tipo: 'Acordo Internacional',
    pais: 'Brasil',
    numeroAno: 'Dec. 1.875/1996 · Dec. 6.964/2009',
    orgaoEmissor: 'INSS (Brasil) / Superintendencia de Pensiones (Chile)',
    artigos: 'Totalização de tempo de contribuição e certificação de aposentadoria/previdência',
    resumoPortugues:
      'Acordos previdenciários internacionais entre Brasil e Chile que permitem totalizar períodos de contribuição entre INSS e sistema chileno, além de comprovar renda previdenciária para a Subcategoria 11 (Aposentados e Rentistas).',
    explicacaoCliente:
      'Permite aproveitar o tempo de contribuição entre Brasil e Chile e embasa a comprovação de aposentadoria para residência.',
    textoIntegral: '',
    tags: ['inss', 'afp', 'previdencia', 'aposentados', 'rentistas'],
    linkOficial: 'https://www.gov.br/previdencia/pt-br/assuntos/previdencia-social/acordos-internacionais',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-12-12',
    normasRelacionadas: ['leg_dec_177_2022'],
  },
  {
    id: 'leg_pf_brasil',
    titulo: 'Polícia Federal do Brasil – Passaporte e Antecedentes Criminais',
    tipo: 'Portal Oficial',
    pais: 'Brasil',
    numeroAno: 'Portal PF',
    orgaoEmissor: 'Polícia Federal do Brasil',
    artigos: 'Emissão de Passaporte Brasileiro e Atestado de Antecedentes Criminais Online',
    resumoPortugues:
      'Serviço oficial da Polícia Federal para requerimento de passaporte com validade mínima recomendada e emissão do Certificado de Antecedentes (validade de 60 dias no SERMIG).',
    explicacaoCliente:
      'Canal oficial do governo brasileiro para solicitar ou renovar seu passaporte e emitir o Certificado de Antecedentes Criminais gratuito.',
    textoIntegral: '',
    tags: ['policia federal', 'passaporte', 'antecedentes', 'portal oficial'],
    linkOficial: 'https://www.gov.br/pf/pt-br',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-17',
    deadlineTipos: ['Validade Passaporte', 'Validade Documento'],
  },
  {
    id: 'leg_guia_procedimental_sermig',
    titulo: 'Guia Procedimental SERMIG – Fluxo Completo (Protocolo, Subsanación, Estampado e Cédula)',
    tipo: 'Portal Oficial',
    pais: 'Chile',
    numeroAno: 'Guia Oficial SERMIG',
    orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG) & Registro Civil',
    artigos: 'Passo a passo oficial: Preparação documental, Trámites Digitales, Subsanación, Estampado Electrónico e Cédula',
    artigosEstruturados: [
      {
        numero: 'Fase 01',
        titulo: 'Emissão e Apostila de Haia (Brasil)',
        resumo: 'Emitir certidões sem prazo curto primeiro e deixar o Certificado de Antecedentes Criminais da Polícia Federal por último (validade máxima de 60 dias no protocolo) com Apostila da Haia em cartório credenciado CNJ.',
      },
      {
        numero: 'Fase 02',
        titulo: 'Protocolo Digital no SERMIG',
        resumo: 'Envio dos arquivos PDF/JPG legíveis pelo portal Trámites Digitales (clave única ou conta SERMIG) observando a regra de pedido do exterior para primeiras residências temporais sem exceção legal.',
      },
      {
        numero: 'Fase 03',
        titulo: 'Acompanhamento & Subsanación',
        resumo: 'Monitorar notificações eletrônicas do SERMIG e cumprir eventuais exigências complementares (subsanación) dentro do prazo administrativo assinalado.',
      },
      {
        numero: 'Fase 04',
        titulo: 'Pagamento de Taxas e Estampado Electrónico',
        resumo: 'Após aprovação, realizar o pagamento dos direitos migratórios no portal e baixar o Estampado Electrónico oficial em PDF.',
      },
      {
        numero: 'Fase 05',
        titulo: 'Entrada no Chile (90 dias) e Cédula de Identidade',
        resumo: 'Para pedidos feitos do exterior, ingressar no Chile dentro do prazo legal do Estampado (regra geral de 90 dias corridos) e solicitar a Cédula de Identidad para Extranjeros no Registro Civil.',
      },
    ],
    resumoPortugues:
      'Roteiro procedimental consolidado conforme instruções oficiais do SERMIG, Decreto 296/2022 e Registro Civil para orientar o cliente em todas as etapas até a emissão da Cédula chilena.',
    explicacaoCliente:
      'Guia passo a passo de como o seu pedido caminha no portal oficial do SERMIG: da emissão dos documentos no Brasil até a retirada da sua Cédula de Identidade no Chile.',
    textoIntegral: '',
    tags: ['guia procedimental', 'sermig', 'estampado', 'cedula', 'subsanacion', 'mercosul', 'residencia temporal'],
    linkOficial: 'https://serviciomigraciones.cl/residencia-temporal/',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    deadlineTipos: ['Entrada no Chile 90d', 'Vencimento Cédula', 'Prazo Legal 6 Meses SERMIG'],
    normasRelacionadas: ['leg_ley_21325', 'leg_dec_296', 'leg_sermig_estampado', 'leg_sermig_portal'],
  },
  {
    id: 'leg_circular_subcategorias_sermig',
    titulo: 'Orientações SERMIG – Prorrogação, Mudança de Subcategoria e Residência Definitiva',
    tipo: 'Circular',
    pais: 'Chile',
    numeroAno: 'Janela 90–10 dias',
    orgaoEmissor: 'Servicio Nacional de Migraciones (SERMIG)',
    artigos: 'Janela legal de 90 a 10 dias antes do vencimento da Residência Temporal e requisitos de continuidade',
    artigosEstruturados: [
      {
        numero: 'Janela Legal',
        titulo: '90 a 10 dias antes do vencimento',
        resumo: 'Pedidos de Prorrogação ou Residência Definitiva devem ser protocolados dentro do Chile entre 90 e 10 dias corridos antes da expiração da residência temporal vigente.',
      },
      {
        numero: 'Mudança de Subcategoria',
        titulo: 'Alteração de vínculo vigente',
        resumo: 'Residentes temporais que alteram seu enquadramento (ex.: estudante para trabalho ou vínculo familiar) tramitam mudança de subcategoria diretamente pelo portal SERMIG.',
      },
      {
        numero: 'Residência Definitiva',
        titulo: 'Tempo de residência e sustento econômico',
        resumo: 'Exige cumprimento do prazo mínimo aplicável (em regra 24 meses na subcategoria Mercosul ou 12 meses em hipóteses familiares) e comprovação de atividade lícita ou meios de subsistência.',
      },
    ],
    resumoPortugues:
      'Consolidação operacional dos critérios do SERMIG e do Decreto 296/2022 sobre prorrogação de residência temporal, mudança de subcategoria dentro do Chile e transição para a Residência Definitiva.',
    explicacaoCliente:
      'Explica os prazos exatos para renovar sua residência ou pedir a Residência Definitiva sem perder a regularidade no Chile.',
    textoIntegral: '',
    tags: ['circular', 'sermig', 'prorrogacao', 'definitiva', 'mudanca de categoria', 'residencia temporal'],
    linkOficial: 'https://serviciomigraciones.cl',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    deadlineTipos: ['Janela Prorrogação'],
    normasRelacionadas: ['leg_ley_21325', 'leg_dec_296', 'leg_dec_181_2023'],
  },
  {
    id: 'leg_revalidacao_diplomas',
    titulo: 'DFL Nº 3/2006 Art. 6º (Chile) – Revalidação de Títulos (Universidad de Chile / MINEDUC) & Decreto Nº 5.518/2005',
    tipo: 'Lei',
    pais: 'Chile',
    numeroAno: 'DFL 3/2006 · Dec. 5.518/2005',
    orgaoEmissor: 'Universidad de Chile / Ministerio de Educación (MINEDUC) / Mercosul',
    artigos: 'DFL Nº 3/2006 Art. 6º (revalidação de títulos estrangeiros) e Acordo de Admissão de Títulos Universitários Mercosul',
    resumoPortugues:
      'Disciplina o reconhecimento e a revalidação de diplomas universitários, históricos escolares e ementas curriculares estrangeiras no Chile. Diferentemente do protocolo migratório Mercosul no SERMIG, a revalidação acadêmica exige Apostila de Haia (CNJ) e tradução oficial ao espanhol.',
    explicacaoCliente:
      'Define as regras para validar diplomas universitários, históricos e cursos no Chile. Mesmo na rota Mercosul, diplomas para revalidação exigem Apostila de Haia feita no Brasil e tradução oficial ao espanhol.',
    textoIntegral: '',
    tags: ['diploma', 'revalidacao', 'universidad de chile', 'mineduc', 'traducao oficial', 'apostila'],
    linkOficial: 'https://uchile.cl/portal/presentacion/relaciones-internacionales/revalidacion-de-titulos-extranjeros',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_apostila_haia', 'leg_cpc_345', 'leg_dec_5852'],
  },
  {
    id: 'leg_cnh_brasil_chile',
    titulo: 'Acordo de Reconhecimento Recíproco de CNH Brasil–Chile (Decreto Nº 9.313/2018 · D.S. Nº 192/2017)',
    tipo: 'Acordo Internacional',
    pais: 'Mercosul',
    numeroAno: 'Dec. 9.313/2018 · D.S. 192/2017',
    orgaoEmissor: 'República Federativa do Brasil / Ministerio de Transportes y Telecomunicaciones (MTT Chile)',
    artigos: 'Reconhecimento recíproco e troca (canje) de carteiras de habilitação definitivas vigentes',
    resumoPortugues:
      'Acordo bilateral entre Brasil e Chile que permite a brasileiros residentes com Cédula (RUT) solicitar a troca (canje) da CNH definitiva brasileira pela Licencia de Conducir chilena mediante CNH vigente e Certidão de Prontuário do DETRAN apostilada.',
    explicacaoCliente:
      'Permite trocar sua CNH definitiva brasileira pela carteira de motorista chilena após emitir seu RUT, levando o prontuário do DETRAN apostilado ainda no Brasil.',
    textoIntegral: '',
    tags: ['cnh', 'canje', 'transito', 'detran', 'mtt', 'bilateral'],
    linkOficial: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/decreto/d9313.htm',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_apostila_haia', 'leg_registro_civil'],
  },
  {
    id: 'leg_previdencia_br_cl',
    titulo: 'Acordo de Previdência Social Brasil–Chile (Decreto Nº 6.976/2009)',
    tipo: 'Acordo Internacional',
    pais: 'Mercosul',
    numeroAno: 'Decreto Nº 6.976/2009',
    orgaoEmissor: 'República Federativa do Brasil / República de Chile (INSS / Superintendencia de Pensiones)',
    artigos: 'Totalização de períodos contributivos e transferência de benefícios previdenciários entre Brasil e Chile',
    resumoPortugues:
      'Acordo bilateral que regulamenta a contagem recíproca de tempo de contribuição e o recebimento de aposentadorias e pensões entre os sistemas previdenciários do Brasil (INSS) e do Chile.',
    explicacaoCliente:
      'Permite somar tempo de contribuição entre Brasil e Chile e orienta o uso de comprovantes oficiais do INSS apostilados na mudança para o Chile.',
    textoIntegral: '',
    tags: ['previdencia', 'inss', 'aposentadoria', 'bilateral', 'acordo'],
    linkOficial: 'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2009/decreto/d6976.htm',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    normasRelacionadas: ['leg_apostila_haia', 'leg_dec_177_2022'],
  },
];

export const SEED_MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: 'msg_boas_vindas',
    codigo: 'boas_vindas',
    titulo: 'Boas-vindas e Liberação do Portal',
    canal: 'WhatsApp',
    corpo:
      'Olá, {{nome_cliente}}! Seja bem-vindo(a) à D&M Integra Chile. Seu processo na subcategoria {{subcategoria_visto}} já está estruturado e seu acesso ao Portal do Cliente está pronto. Conte conosco em cada etapa!',
  },
  {
    id: 'msg_cobranca_docs',
    codigo: 'cobranca_documentos',
    titulo: 'Lembrete de Envio Documental',
    canal: 'WhatsApp',
    corpo:
      'Olá, {{nome_cliente}}! Para mantermos o cronograma do seu processo {{subcategoria_visto}} em dia, aguardamos o envio do documento "{{documento_nome}}" até {{prazo_data}}. Você pode anexar diretamente no Portal do Cliente.',
  },
  {
    id: 'msg_doc_reprovado',
    codigo: 'documento_reprovado',
    titulo: 'Documento Reprovado / Ajuste Necessário',
    canal: 'WhatsApp',
    corpo:
      'Olá, {{nome_cliente}}. Ao conferirmos o documento "{{documento_nome}}", identificamos uma pendência: {{motivo_reprovacao}}. Por favor, reenvie uma nova versão pelo Portal para avançarmos com segurança.',
  },
  {
    id: 'msg_protocolo',
    codigo: 'protocolo_realizado',
    titulo: 'Protocolo Realizado no SERMIG',
    canal: 'WhatsApp',
    corpo:
      'Excelente notícia, {{nome_cliente}}! O protocolo do seu processo ({{subcategoria_visto}}) foi concluído no SERMIG. Agora acompanharemos a tramitação e notificaremos qualquer atualização.',
  },
  {
    id: 'msg_aprovado',
    codigo: 'visto_aprovado',
    titulo: 'Visto Aprovado e Estampado Electrónico',
    canal: 'WhatsApp',
    corpo:
      'Parabéns, {{nome_cliente}}! Sua residência ({{subcategoria_visto}}) foi APROVADA pelo SERMIG. Fique atento(a) ao prazo limite para o Estampado Electrónico e entrada no Chile até {{prazo_data}}.',
  },
  {
    id: 'msg_cobranca_fin',
    codigo: 'cobranca_financeira',
    titulo: 'Lembrete Financeiro / Pagamento Pix',
    canal: 'WhatsApp',
    corpo:
      'Olá, {{nome_cliente}}! Segue lembrete da parcela no valor de {{valor}} com vencimento em {{prazo_data}}. Chave Pix para pagamento: {{chave_pix}}. Após o pagamento, você pode anexar o comprovante no Portal.',
  },
  {
    id: 'msg_prazo',
    codigo: 'lembrete_prazo',
    titulo: 'Alerta de Prazo Crítico',
    canal: 'WhatsApp',
    corpo:
      'Atenção, {{nome_cliente}}: temos um prazo importante referente a "{{documento_nome}}" com data limite em {{prazo_data}}. Fale conosco caso precise de suporte imediato.',
  },
  {
    id: 'msg_pos_chegada',
    codigo: 'pos_chegada',
    titulo: 'Orientações Pós-Chegada no Chile',
    canal: 'WhatsApp',
    corpo:
      'Bem-vindo(a) ao Chile, {{nome_cliente}}! Vamos iniciar os passos pós-chegada: validação no SERMIG, agendamento de Cédula de Identidade (RUT) no Registro Civil e ativação da ClaveÚnica.',
  },
];

export const SEED_DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'doc_contrato',
    codigo: 'contrato_consultoria',
    titulo: 'Contrato de Prestação de Serviços de Consultoria Migratória',
    tipo: 'contrato',
    conteudoHtml: DEFAULT_CONTRATO_TEMPLATE,
    notaInterna: 'Modelo institucional PF v3.0 — assinado pelo Contratado (Pessoa Física) e pelo Contratante.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_recibo',
    codigo: 'recibo_oficial',
    titulo: 'Recibo Oficial de Pagamento e Quitação',
    tipo: 'recibo',
    conteudoHtml: `RECIBO OFICIAL DE PAGAMENTO E QUITAÇÃO

RECEBEDOR: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, atuando como representante da {{empresa_nome}}, com atendimento em {{empresa_endereco}}.
PAGADOR(A): {{cliente_nome}}, portador(a) do CPF nº {{cliente_cpf}} e Passaporte nº {{cliente_passaporte}}, e-mail {{cliente_email}}.

CLÁUSULA 1ª – DA IMPORTÂNCIA RECEBIDA E REFERÊNCIA
1.1. Declaro ter recebido de {{cliente_nome}} a importância total de {{valor_contrato}}, referente a {{descricao_pagamento}}, vinculada ao processo {{objeto_servico}}.
1.2. Meio e condição de pagamento registrados: {{forma_pagamento}}.

CLÁUSULA 2ª – DA NATUREZA DOS VALORES E DISTINÇÃO DE TAXAS OFICIAIS
2.1. O presente recibo comprova a quitação exclusiva da parcela ou honorário discriminado acima, não se confundindo com taxas governamentais chilenas (SERMIG / Registro Civil), emolumentos de cartório, Apostila de Haia (CNJ) ou traduções juramentadas, salvo menção expressa.

CLÁUSULA 3ª – DA QUITAÇÃO E AUTENTICIDADE ELETRÔNICA
3.1. Confiro ao(à) PAGADOR(A) plena e irrevogável quitação quanto ao valor efetivamente compensado e descrito neste instrumento, validado eletronicamente pelo RECEBEDOR com selo SHA-256 (Lei nº 14.063/2020).

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — validação obrigatória pelo Contratado / Recebedor.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_orcamento',
    codigo: 'orcamento_oficial',
    titulo: 'Proposta e Orçamento Oficial de Assessoria Migratória',
    tipo: 'orcamento',
    conteudoHtml: `PROPOSTA TÉCNICA E ORÇAMENTO OFICIAL DE ASSESSORIA MIGRATÓRIA

CONTRATADO: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, representante da {{empresa_nome}}, {{empresa_endereco}}.
CONTRATANTE: {{cliente_nome}}, CPF nº {{cliente_cpf}}, e-mail {{cliente_email}}, WhatsApp {{cliente_whatsapp}}.

CLÁUSULA 1ª – DO OBJETO E ESCOPO PROPOSTO
1.1. Esta proposta apresenta as condições comerciais e operacionais para condução da assessoria migratória referente a {{objeto_servico}}, incluindo diagnóstico de enquadramento (Ley Nº 21.325 e D.S. Nº 177/2022), checklist em ordem reversa de validade, revisão técnica de certidões/apostilas e acompanhamento das etapas de Visto SERMIG e emissão do RUT.

CLÁUSULA 2ª – DO INVESTIMENTO E CONDIÇÕES DE PAGAMENTO
2.1. Honorários de assessoria técnica: {{valor_contrato}}.
2.2. Condições de pagamento propostas: {{forma_pagamento}}.
2.3. Validade comercial desta proposta: 15 (quinze) dias corridos a contar da data de emissão, sujeita à manutenção da estrutura documental e normativa vigente.

CLÁUSULA 3ª – TRANSPARÊNCIA DE TAXAS OFICIAIS E TERCEIROS
3.1. Taxas oficiais do SERMIG, emissão de Cédula de Identidade (RUT) no Registro Civil, Apostila de Haia (CNJ) e traduções juramentadas são custeadas diretamente pelo(a) CONTRATANTE aos órgãos ou prestadores oficiais.
3.2. Moradia/locação de imóveis no Chile não integra o escopo contratado, podendo ser atendida por indicação curada de parceiros independentes.

CLÁUSULA 4ª – ACEITE E FORMALIZAÇÃO
4.1. A aprovação eletrônica deste orçamento autoriza a emissão do Contrato de Prestação de Serviços e a liberação do cronograma operacional no Portal do Cliente.

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — assinado pelo Contratado e aprovado pelo cliente.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_relacao_priorizada',
    codigo: 'relacao_priorizada',
    titulo: 'Relação Priorizada de Documentos e Cronograma Reverso',
    tipo: 'relacao_priorizada',
    conteudoHtml: `RELAÇÃO PRIORIZADA DE EMISSÃO DOCUMENTAL E CRONOGRAMA REVERSO

RESPONSÁVEL TÉCNICO: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, {{empresa_diretor_documento}} — {{empresa_nome}}.
TITULAR: {{cliente_nome}}, CPF nº {{cliente_cpf}}, Passaporte nº {{cliente_passaporte}}, Processo: {{objeto_servico}}.

CLÁUSULA 1ª – ORDEM ESTRATÉGICA DE EMISSÃO (CRONOGRAMA REVERSO)
1.1. FASE 1 (Documentos de longa validade ou sem vencimento curto): Conferir validade do Passaporte (mínimo 12 meses), reunir diplomas, comprovantes de renda, vínculos profissionais ou certidões civis estruturais e iniciar eventuais traduções juramentadas.
1.2. FASE 2 (Apostilamento de Haia – CNJ): Providenciar a Apostila de Haia eletrônica ou física apenas após validação técnica prévia dos arquivos no Portal do Cliente, evitando custos em documentos incompletos.
1.3. FASE 3 (Documentos de validade crítica – emitir por último): Emitir o Certificado de Antecedentes Criminais da Polícia Federal (validade máxima de 60 dias corridos para protocolo no SERMIG) somente quando toda a Fase 1 estiver aprovada pelo responsável técnico.

CLÁUSULA 2ª – PADRÃO DE DIGITALIZAÇÃO E ENVIO NO PORTAL
2.1. Todos os arquivos devem ser digitalizados em PDF colorido, legível, sem cortes nas bordas, sem reflexos e com selos/QR codes de apostilamento totalmente nítidos.
2.2. O protocolo junto ao SERMIG somente será liberado após conferência integral e aprovação de 100% dos itens obrigatórios no Portal do Cliente.

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — emitido sob validação do Contratado / Responsável Técnico.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_termo_sermig',
    codigo: 'termo_ciencia_sermig',
    titulo: 'Termo de Ciência Normativa SERMIG (Prazos e Regras Oficiais)',
    tipo: 'termo_ciencia',
    conteudoHtml: `TERMO DE CIÊNCIA OPERACIONAL E NORMATIVA – SERMIG CHILE (LEY Nº 21.325)

CONTRATADO: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, representante da {{empresa_nome}}.
DECLARANTE / TITULAR: {{cliente_nome}}, nacionalidade {{cliente_nacionalidade}}, CPF nº {{cliente_cpf}}, Passaporte nº {{cliente_passaporte}}, processo {{objeto_servico}}.

CLÁUSULA 1ª – CIÊNCIA SOBRE PRAZOS E TRAMITAÇÃO NO SERMIG
1.1. Declaro estar plenamente ciente de que a tramitação eletrônica junto ao Servicio Nacional de Migraciones (SERMIG) observa o prazo referencial administrativo de até 6 (seis) meses previsto no art. 27 da Ley Nº 19.880, podendo sofrer variações conforme o volume de análises do órgão ou eventuais requerimentos complementares (subsanaciones).

CLÁUSULA 2ª – VALIDADE CRÍTICA DE ANTECEDENTES E CERTIDÕES
2.1. Declaro ciência de que o Certificado de Antecedentes Criminais da Polícia Federal e certidões civis equivalentes possuem validade estrita de 60 (sessenta) dias corridos na data do protocolo eletrônico, devendo ser emitidos exclusivamente na janela orientada pelo CONTRATADO.

CLÁUSULA 3ª – REGRA DE PROTOCOLO DO EXTERIOR E INGRESSO NO CHILE
3.1. Nos pedidos de primeira Residência Temporal sujeitos à solicitação a partir do exterior (como Acordo Mercosul e demais subcategorias do D.S. Nº 177/2022), declaro ciência de que o protocolo deve ocorrer fora do território chileno e que, após a expedição do Estampado Electrónico, disporei do prazo legal (90 dias corridos, salvo disposição expressa diversa na resolução) para ingressar regularmente no Chile e solicitar a Cédula de Identidade (RUT) junto ao Registro Civil.

CLÁUSULA 4ª – VERACIDADE E RESPONSABILIDADE
4.1. Comprometo-me a informar imediatamente qualquer alteração de endereço, estado civil, passaporte ou viagens internacionais que possam impactar a admissibilidade do pedido migratório.

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — assinatura bilateral recomendada.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_carta_apresentacao',
    codigo: 'carta_apresentacao',
    titulo: 'Carta Formal de Apresentação Migratória (SERMIG – Espanhol)',
    tipo: 'carta_apresentacao',
    conteudoHtml: `AL SERVICIO NACIONAL DE MIGRACIONES (SERMIG) – REPÚBLICA DE CHILE

POSTULANTE: {{cliente_nome}}, nacionalidad {{cliente_nacionalidade}}, Pasaporte Nº {{cliente_passaporte}}, correo electrónico {{cliente_email}}.
REFERENCIA: Solicitud de {{objeto_servico}} conforme a la Ley Nº 21.325 y Decreto Supremo Nº 177/2022 · Asesoría técnica de {{empresa_diretor_nome}} ({{empresa_diretor_cargo}}, {{empresa_diretor_documento}} — {{empresa_nome}}).

CLÁUSULA 1ª – PRESENTACIÓN DEL POSTULANTE Y OBJETO DE LA SOLICITUD
1.1. Por medio de la presente, se presenta formalmente el expediente de {{cliente_nome}}, ciudadano(a) de nacionalidad {{cliente_nacionalidade}}, titular del Pasaporte Nº {{cliente_passaporte}}, quien solicita acogerse a la categoría migratoria correspondiente a {{objeto_servico}} ante el Servicio Nacional de Migraciones de la República de Chile.

CLÁUSULA 2ª – CONFORMIDAD DOCUMENTAL Y LEGALIZACIÓN INTERNACIONAL
2.1. Se adjunta al expediente electrónico la totalidad de los antecedentes de identidad, certificado de antecedentes penales vigente y documentación sustentatoria debidamente apostillada conforme al Convenio de La Haya (Apostilla CNJ) y traducida cuando corresponde, cumpliendo estrictamente los requisitos establecidos por la normativa migratoria vigente.

CLÁUSULA 3ª – DECLARACIÓN DE VERACIDAD Y CONTACTO OFICIAL
3.1. El(La) postulante declara bajo su responsabilidad la autenticidad e integridad de los documentos acompañados, señalando como correo oficial de notificación {{cliente_email}} y quedando a disposición de esa autoridad para eventuales aclaraciones o complementaciones administrativas.

Atentamente,

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional bilíngue/espanhol PF v3.0 — assinado pelo postulante e validado pelo Contratado.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_aditivo',
    codigo: 'aditivo_contratual',
    titulo: 'Termo Aditivo Contratual de Escopo, Dependentes ou Honorários',
    tipo: 'aditivo',
    conteudoHtml: `TERMO ADITIVO AO CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE CONSULTORIA MIGRATÓRIA

CONTRATADO: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, atuando como representante da {{empresa_nome}}, com atendimento em {{empresa_endereco}}.
CONTRATANTE: {{cliente_nome}}, portador(a) do CPF nº {{cliente_cpf}} e Passaporte nº {{cliente_passaporte}}, e-mail {{cliente_email}}.

CLÁUSULA 1ª – DO OBJETO DO ADITIVO
1.1. As partes qualificadas acordam celebrar o presente Termo Aditivo ao Contrato de Consultoria Migratória original vinculado ao processo {{objeto_servico}}, formalizando a atualização de escopo, inclusão de dependente(s), migração de modalidade ou etapa complementar acordada entre as partes.

CLÁUSULA 2ª – DOS HONORÁRIOS COMPLEMENTARES E FORMA DE PAGAMENTO
2.1. Em razão da alteração ou ampliação de escopo ajustada, fica estipulado o valor complementar/reajustado de {{valor_contrato}}, a ser quitado na forma {{forma_pagamento}}.
2.2. Taxas governamentais adicionais (SERMIG, Registro Civil, Apostila de Haia e traduções) referentes ao novo escopo ou dependentes permanecem sob responsabilidade direta do(a) CONTRATANTE.

CLÁUSULA 3ª – RATIFICAÇÃO DAS DEMAIS CLÁUSULAS E VALIDADE ELETRÔNICA
3.1. Permanecem integralmente válidas, eficazes e inalteradas todas as demais cláusulas do contrato principal não modificadas expressamente por este Aditivo, incluindo obrigações de meio, escopo exclusivo de imigração, sigilo LGPD e eleição de foro ({{foro_comarca}}).
3.2. Este instrumento é firmado eletronicamente pelo(a) CONTRATANTE e pelo CONTRATADO ({{empresa_diretor_nome}}, representante da {{empresa_nome}}), com validade jurídica plena (Lei nº 14.063/2020 e MP nº 2.200-2/2001).

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — assinatura bilateral obrigatória (Contratado + Contratante).',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_procuracao_simples',
    codigo: 'procuracao_autorizacao',
    titulo: 'Autorização e Procuração Operacional Administrativa',
    tipo: 'procuracao',
    conteudoHtml: `INSTRUMENTO PARTICULAR DE AUTORIZAÇÃO E PROCURAÇÃO OPERACIONAL ADMINISTRATIVA

OUTORGANTE: {{cliente_nome}}, nacionalidade {{cliente_nacionalidade}}, estado civil {{cliente_estado_civil}}, profissão {{cliente_profissao}}, CPF nº {{cliente_cpf}}, Passaporte nº {{cliente_passaporte}}, residente em {{cliente_endereco}}, e-mail {{cliente_email}}.
OUTORGADO: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, atuando como representante da {{empresa_nome}}, com atendimento em {{empresa_endereco}}.

CLÁUSULA 1ª – DOS PODERES OPERACIONAIS E ADMINISTRATIVOS
1.1. Pelo presente instrumento, o(a) OUTORGANTE confere ao OUTORGADO poderes específicos para organizar o dossiê documental, realizar conferências técnicas, preparar formulários eletrônicos, acompanhar o andamento informativo e prestar suporte administrativo junto aos canais pertinentes ao processo {{objeto_servico}} (SERMIG e etapas operacionais do RUT).

CLÁUSULA 2ª – LIMITES DO MANDATO E ATOS PRIVATIVOS
2.1. A presente autorização possui natureza estritamente técnico-administrativa e operacional, não abrangendo representação judicial contenciosa, recebimento de valores em nome do(a) OUTORGANTE ou prática de atos privativos de advogado habilitado no Brasil ou no Chile. Caso haja necessidade de medida judicial, será formalizado mandato específico perante profissional habilitado.

CLÁUSULA 3ª – VIGÊNCIA, REVOGAÇÃO E VALIDADE ELETRÔNICA
3.1. Esta autorização vigorará durante toda a condução do processo {{objeto_servico}}, podendo ser revogada a qualquer tempo mediante comunicação formal por escrito no Portal do Cliente, sem prejuízo dos atos regularmente praticados até a data da revogação.

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — assinatura bilateral (Outorgante + Ciência/Aceite do Outorgado).',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_declaracao_residencia',
    codigo: 'declaracao_apoio_residencia',
    titulo: 'Declaração Formal de Apoio e Domicílio no Chile (Editável)',
    tipo: 'declaracao_residencia',
    conteudoHtml: `DECLARACIÓN SIMPLE DE APOYO Y DOMICILIO EN LA REPÚBLICA DE CHILE

DECLARANTE: [preencher nome completo do declarante/responsável], documento de identidad/RUT Nº [preencher RUT/Passaporte], domiciliado(a) en [preencher endereço completo no Chile].
BENEFICIARIO(A): {{cliente_nome}}, nacionalidad {{cliente_nacionalidade}}, Pasaporte Nº {{cliente_passaporte}} · Expediente asesorado por {{empresa_diretor_nome}} ({{empresa_diretor_cargo}}, {{empresa_diretor_documento}} — {{empresa_nome}}).

CLÁUSULA 1ª – DECLARACIÓN DE DOMICILIO Y APOYO DE RESIDENCIA
1.1. Yo, [preencher nome completo do declarante/responsável], declaro libre y voluntariamente, para los fines administrativos pertinentes ante el Servicio Nacional de Migraciones (SERMIG) de la República de Chile, que {{cliente_nome}}, titular del Pasaporte Nº {{cliente_passaporte}}, contará con domicilio de referencia y apoyo de alojamiento ubicado en [preencher endereço completo no Chile] durante su etapa de instalación vinculada al proceso {{objeto_servico}}.

CLÁUSULA 2ª – VERACIDAD Y COMPROMISO DE ACTUALIZACIÓN
2.1. Declaro que la información consignada en este documento es verídica, adjuntando copia de documento de identidad y comprobante de domicilio cuando sea requerido por la autoridad migratoria chilena.

Santiago, República de Chile, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — revisar campos editáveis antes da liberação.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_termo_lgpd',
    codigo: 'termo_lgpd',
    titulo: 'Termo de Ciência, Privacidade e Consentimento LGPD',
    tipo: 'termo_lgpd',
    conteudoHtml: `TERMO DE CIÊNCIA, PRIVACIDADE E CONSENTIMENTO LGPD – LEI Nº 13.709/2018

CONTROLADOR: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, atuando como representante da {{empresa_nome}}, {{empresa_endereco}}.
TITULAR: {{cliente_nome}}, CPF nº {{cliente_cpf}}, Passaporte nº {{cliente_passaporte}}, e-mail {{cliente_email}}.

CLÁUSULA 1ª – DO CONSENTIMENTO E FINALIDADE ESPECÍFICA
1.1. O(A) TITULAR autoriza expressamente o tratamento de seus dados pessoais, documentos civis, registros familiares e comprovantes estritamente para a condução operacional do processo {{objeto_servico}}, emissão de documentos oficiais, comunicação pelo Portal do Cliente e cumprimento de obrigações legais (arts. 7º e 11 da Lei nº 13.709/2018).

CLÁUSULA 2ª – TRANSFERÊNCIA INTERNACIONAL E SEGURANÇA DA INFORMAÇÃO
2.1. O(A) TITULAR reconhece e autoriza a transferência internacional dos documentos estritamente necessários ao protocolo junto ao Servicio Nacional de Migraciones (SERMIG) e demais órgãos oficiais da República do Chile (art. 33 da LGPD).
2.2. O CONTROLADOR adota controles de acesso autenticado, criptografia em trânsito, trilha de auditoria e vedação absoluta à comercialização de dados.

CLÁUSULA 3ª – DIREITOS DO TITULAR (ART. 18 DA LGPD)
3.1. O(A) TITULAR poderá exercer a qualquer momento seus direitos de confirmação, acesso, retificação, portabilidade, revogação do consentimento e eliminação de dados após os prazos legais de retenção, diretamente pelo Portal do Cliente ou via {{empresa_email}}.

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — assinado pelo Controlador (Pessoa Física) e pelo Titular.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_encerramento',
    codigo: 'termo_encerramento_quitacao',
    titulo: 'Termo de Encerramento de Assessoria e Quitação Recíproca',
    tipo: 'termo_encerramento',
    conteudoHtml: `TERMO DE ENCERRAMENTO DE ASSESSORIA MIGRATÓRIA E QUITAÇÃO RECÍPROCA

CONTRATADO: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, representante da {{empresa_nome}}, {{empresa_endereco}}.
CONTRATANTE: {{cliente_nome}}, CPF nº {{cliente_cpf}}, Passaporte nº {{cliente_passaporte}}, e-mail {{cliente_email}}.

CLÁUSULA 1ª – DA CONCLUSÃO DOS SERVIÇOS CONTRATADOS
1.1. As partes declaram formalmente concluída a prestação dos serviços técnico-operacionais vinculados ao processo {{objeto_servico}}, com a entrega integral das orientações, documentos oficiais e acompanhamentos previstos na modalidade contratada.

CLÁUSULA 2ª – DA QUITAÇÃO RECÍPROCA
2.1. As partes outorgam-se mútua, plena e irrevogável quitação quanto às obrigações operacionais e financeiras decorrentes do contrato encerrado, nada mais tendo a reclamar a qualquer título relativamente ao escopo concluído.

CLÁUSULA 3ª – MANUTENÇÃO DO SIGILO E PROTEÇÃO DE DADOS (LGPD)
3.1. O encerramento do contrato não extingue os deveres de confidencialidade e proteção de dados pessoais previstos na Lei nº 13.709/2018 (LGPD), permanecendo disponível ao(à) CONTRATANTE o download de seu acervo digital conforme política de retenção.

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — assinatura bilateral obrigatória (Contratado + Contratante).',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_notificacao_pendencia',
    codigo: 'notificacao_pendencia',
    titulo: 'Notificação Formal de Pendência Documental e Prazo Crítico',
    tipo: 'notificacao_pendencia',
    conteudoHtml: `NOTIFICAÇÃO FORMAL DE PENDÊNCIA DOCUMENTAL E PRAZO OPERACIONAL

EMISSOR: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, inscrito no {{empresa_diretor_documento}}, representante da {{empresa_nome}}.
DESTINATÁRIO: {{cliente_nome}}, CPF nº {{cliente_cpf}}, Passaporte nº {{cliente_passaporte}}, Processo: {{objeto_servico}}.

CLÁUSULA 1ª – IDENTIFICAÇÃO DAS PENDÊNCIAS E PRAZO LIMITE
1.1. Informamos formalmente que, após conferência técnica do dossiê vinculado ao processo {{objeto_servico}}, foram identificadas pendências documentais que impedem o avanço seguro ao protocolo no SERMIG.
1.2. Solicita-se o envio ou regularização dos itens indicados no Portal do Cliente até a data limite de [preencher data limite].

CLÁUSULA 2ª – IMPACTO EM PRAZOS DE VALIDADE (60 DIAS)
2.1. Ressaltamos que certidões oficiais como o Certificado de Antecedentes Criminais da Polícia Federal possuem prazo estrito de validade de 60 (sessenta) dias corridos na data do protocolo. O atraso na regularização poderá exigir nova emissão e novo apostilamento sob responsabilidade do(a) titular.

CLÁUSULA 3ª – REGISTRO DE CIÊNCIA E CONTINUIDADE
3.1. A confirmação de leitura ou assinatura eletrônica desta notificação registra a ciência do prazo informado. Nossa equipe permanece disponível no chat do Portal para esclarecer qualquer item pendente.

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — emitido e assinado pelo Contratado / Emissor.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
  {
    id: 'doc_checklist_personalizado',
    codigo: 'checklist_personalizado',
    titulo: 'Checklist Técnico Personalizado e Parecer de Conferência',
    tipo: 'checklist_personalizado',
    conteudoHtml: `CHECKLIST TÉCNICO PERSONALIZADO – {{objeto_servico}}

RESPONSÁVEL TÉCNICO: {{empresa_diretor_nome}}, pessoa física, {{empresa_diretor_cargo}}, {{empresa_diretor_documento}} — {{empresa_nome}}.
TITULAR: {{cliente_nome}}, CPF nº {{cliente_cpf}}, Passaporte nº {{cliente_passaporte}}, e-mail {{cliente_email}}.

CLÁUSULA 1ª – DIRETRIZES ESPECÍFICAS DO DOSSIÊ
1.1. Este checklist consolida as orientações individualizadas do responsável técnico para o processo {{objeto_servico}}, definindo requisitos de emissão, apostilamento de Haia (CNJ), tradução juramentada e padrão de digitalização.

CLÁUSULA 2ª – ITENS PRIORITÁRIOS E OBSERVAÇÕES DO CASO
2.1. Observações e itens complementares específicos: [preencher itens adicionais ou observações específicas do caso].
2.2. Qualquer documento com rasura, corte de margem, QR code ilegível ou data de validade expirada deverá ser substituído antes da etapa de protocolo no SERMIG.

{{empresa_endereco}}, {{data_atual}}.`,
    notaInterna: 'Modelo institucional PF v3.0 — emitido sob validação do Contratado / Responsável Técnico.',
    requerAssinaturaDiretor: true,
    versaoModelo: '3.0',
  },
];

export interface CaseTemplateOption {
  id: string;
  nome: string;
  tipoServico:
    | 'Residência Temporal'
    | 'Residência Definitiva'
    | 'Prorrogação'
    | 'Mudança de Subcategoria'
    | 'Ratificação'
    | 'Relocation Completo';
  visaCategoryId: string;
  etapaInicial: number;
  prioridade: 'Baixa' | 'Média' | 'Alta' | 'Urgente';
  descricao: string;
  tarefasIniciais: string[];
  prazoSugeridoDias?: number;
}

export const CASE_TEMPLATES: CaseTemplateOption[] = [
  {
    id: 'tpl_mercosul',
    nome: 'Residência Temporal – Acordo Mercosul (Cód. 15)',
    tipoServico: 'Residência Temporal',
    visaCategoryId: 'visa_15_mercosul',
    etapaInicial: 2,
    prioridade: 'Média',
    descricao: 'Fluxo padrão para cidadãos brasileiros solicitando do exterior pelo Acordo Mercosul.',
    tarefasIniciais: [
      'Confirmar local de protocolo fora do Chile (exterior)',
      'Gerar cronograma reverso com Antecedentes PF por último (60d)',
      'Preparar orçamento e contrato de assessoria',
    ],
    prazoSugeridoDias: 45,
  },
  {
    id: 'tpl_definitiva',
    nome: 'Residência Definitiva (após 24 meses)',
    tipoServico: 'Residência Definitiva',
    visaCategoryId: 'fluxo_definitiva',
    etapaInicial: 3,
    prioridade: 'Alta',
    descricao: 'Transição da Residência Temporal para Residência Definitiva dentro da janela legal.',
    tarefasIniciais: [
      'Conferir histórico de viagens e tempo efetivo de residência no Chile',
      'Verificar comprovante de meios de vida / cotizaciones AFP e Salud',
      'Conferir janela de protocolo (90 a 10 dias antes do vencimento)',
    ],
    prazoSugeridoDias: 30,
  },
  {
    id: 'tpl_prorrogacao',
    nome: 'Prorrogação de Residência Temporal',
    tipoServico: 'Prorrogação',
    visaCategoryId: 'fluxo_prorrogacao',
    etapaInicial: 3,
    prioridade: 'Alta',
    descricao: 'Renovação de Residência Temporal vigente para quem ainda não completou requisitos da Definitiva.',
    tarefasIniciais: [
      'Validar data exata de vencimento da Cédula / Estampado atual',
      'Coletar antecedentes atualizados e comprovante de residência',
    ],
    prazoSugeridoDias: 20,
  },
  {
    id: 'tpl_mudanca_subcat',
    nome: 'Mudança de Subcategoria Migratória',
    tipoServico: 'Mudança de Subcategoria',
    visaCategoryId: 'visa_01_reunificacao',
    etapaInicial: 2,
    prioridade: 'Média',
    descricao: 'Alteração de qualidade ou subcategoria de residência (ex.: estudante ou contrato para Reunificação/Mercosul).',
    tarefasIniciais: [
      'Verificar admissibilidade e documentação específica da nova subcategoria',
      'Checar se contrato/vínculo vigente respalda a mudança',
    ],
    prazoSugeridoDias: 30,
  },
  {
    id: 'tpl_ratificacao',
    nome: 'Ratificação / Impulso Administrativo SERMIG',
    tipoServico: 'Ratificação',
    visaCategoryId: 'visa_15_mercosul',
    etapaInicial: 8,
    prioridade: 'Urgente',
    descricao: 'Acompanhamento de processo em análise prolongada (+180d, Art. 27 Ley 19.880) ou resposta a requerimento.',
    tarefasIniciais: [
      'Auditar número do pedido anterior e notificações no Trámites Digitales',
      'Preparar minuta de ratificação ou resposta a requerimento de documentos',
    ],
    prazoSugeridoDias: 15,
  },
  {
    id: 'tpl_relocation',
    nome: 'Relocation Completo Pós-Chegada no Chile',
    tipoServico: 'Relocation Completo',
    visaCategoryId: 'visa_15_mercosul',
    etapaInicial: 10,
    prioridade: 'Média',
    descricao: 'Coordenação completa após aprovação: Estampado Electrónico, entrada no Chile e emissão da Cédula (RUT).',
    tarefasIniciais: [
      'Confirmar janela de 90 dias para ingresso após Estampado',
      'Agendar emissão da Cédula (RUT) no Registro Civil',
      'Conectar com parceiros homologados de moradia/imóveis',
    ],
    prazoSugeridoDias: 60,
  },
];

export const SEED_PARTNERS: { full: Partner; pub: PartnerPublic }[] = [
  {
    full: {
      id: 'part_traducoes_andes',
      nome: 'Andes Traduções Juramentadas',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Tradutor Juramentado',
      pais: 'Brasil',
      cidadeRegiao: 'São Paulo / Atendimento Online Nacional',
      contato: 'Dra. Camila Duarte',
      whatsapp: '+55 (11) 98888-1122',
      email: 'contato@andestraducoes.example',
      siteInstagram: 'https://instagram.com/andestraducoes',
      moedaNegociacao: 'BRL',
      tabelaValoresComissao: '10% de repasse institucional sobre traduções juramentadas acima de 3 páginas.',
      condicoesParceria: 'Entrega digital em até 72h úteis com assinatura ICP-Brasil.',
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Traduções juramentadas português–espanhol com entrega digital válida para apostilamento.',
      observacoes: 'Parceiro homologado com excelente prazo.',
    },
    pub: {
      id: 'part_traducoes_andes',
      nome: 'Andes Traduções Juramentadas',
      categoria: 'Tradutor Juramentado',
      pais: 'Brasil',
      cidadeRegiao: 'São Paulo / Atendimento Online Nacional',
      whatsapp: '+55 (11) 98888-1122',
      siteInstagram: 'https://instagram.com/andestraducoes',
      avaliacao: 5,
      descricaoPublica: 'Traduções juramentadas português–espanhol com entrega digital válida para apostilamento.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
  {
    full: {
      id: 'part_cartorio_haia',
      nome: 'Núcleo Apostila Express',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Cartório / Apostilamento',
      pais: 'Brasil',
      cidadeRegiao: 'Rio de Janeiro / Envio Nacional',
      contato: 'Marcos Tavares',
      whatsapp: '+55 (21) 97777-3344',
      email: 'atendimento@apostilaexpress.example',
      siteInstagram: 'https://instagram.com/apostilaexpress',
      moedaNegociacao: 'BRL',
      tabelaValoresComissao: 'Isenção de taxa de despacho para clientes D&M Integra.',
      condicoesParceria: 'Apostilamento eletrônico CNJ em 24h a 48h.',
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Suporte ágil para Apostila de Haia eletrônica e física de certidões e antecedentes PF.',
      observacoes: 'Atendimento prioritário.',
    },
    pub: {
      id: 'part_cartorio_haia',
      nome: 'Núcleo Apostila Express',
      categoria: 'Cartório / Apostilamento',
      pais: 'Brasil',
      cidadeRegiao: 'Rio de Janeiro / Envio Nacional',
      whatsapp: '+55 (21) 97777-3344',
      siteInstagram: 'https://instagram.com/apostilaexpress',
      avaliacao: 5,
      descricaoPublica: 'Suporte ágil para Apostila de Haia eletrônica e física de certidões e antecedentes PF.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
  {
    full: {
      id: 'part_santiago_imoveis',
      nome: 'Providencia Relocation Imóveis',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Santiago (Providencia, Las Condes, Ñuñoa)',
      contato: 'Rodrigo Valenzuela',
      whatsapp: '+56 9 8888 5566',
      email: 'relocation@providenciaimoveis.example',
      siteInstagram: 'https://instagram.com/providenciarelocation',
      moedaNegociacao: 'CLP',
      tabelaValoresComissao: '15% sobre comissão de locação fechada.',
      condicoesParceria: 'Aceita comprovação de renda internacional para recém-chegados.',
      recomendadoAosClientes: true,
      avaliacao: 4,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Assessoria imobiliária em Santiago especializada em brasileiros recém-chegados sem histórico local.',
      observacoes: 'Facilita contrato sem aval chileno quando há depósito garantia.',
    },
    pub: {
      id: 'part_santiago_imoveis',
      nome: 'Providencia Relocation Imóveis',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Santiago (Providencia, Las Condes, Ñuñoa)',
      whatsapp: '+56 9 8888 5566',
      siteInstagram: 'https://instagram.com/providenciarelocation',
      avaliacao: 4.9,
      descricaoPublica: 'Assessoria imobiliária em Santiago especializada em brasileiros recém-chegados sem histórico local.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
  {
    full: {
      id: 'part_juridico_el_golf',
      nome: 'Cordillera Legal · Advocacia Migratória & Societária',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Escritório de Advocacia',
      pais: 'Chile',
      cidadeRegiao: 'Santiago · Las Condes (Bairro El Golf)',
      contato: 'Dr. Matías Riquelme',
      whatsapp: '+56 9 9124 7780',
      email: 'contacto@cordilleralegal.example',
      siteInstagram: 'https://instagram.com/cordilleralegalcl',
      moedaNegociacao: 'USD',
      tabelaValoresComissao: '12% de repasse institucional em recursos administrativos e estruturação societária.',
      condicoesParceria: 'Atendimento bilíngue (PT/ES), revisão de contratos e recursos perante SERMIG e tribunais.',
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Escritório especializado em Direito Migratório (Ley 21.325), constituição societária SpA, contratos de trabalho e recursos administrativos no Chile.',
      observacoes: 'Referência técnica no eixo El Golf / Las Condes.',
    },
    pub: {
      id: 'part_juridico_el_golf',
      nome: 'Cordillera Legal · Advocacia Migratória & Societária',
      categoria: 'Escritório de Advocacia',
      pais: 'Chile',
      cidadeRegiao: 'Santiago · Las Condes (Bairro El Golf)',
      whatsapp: '+56 9 9124 7780',
      siteInstagram: 'https://instagram.com/cordilleralegalcl',
      avaliacao: 5,
      descricaoPublica: 'Escritório especializado em Direito Migratório (Ley 21.325), constituição societária SpA, contratos de trabalho e recursos administrativos no Chile.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
  {
    full: {
      id: 'part_juridico_centro_stgo',
      nome: 'Alianza Jurídica Andina · Imobiliário & Contratos',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Escritório de Advocacia',
      pais: 'Ambos',
      cidadeRegiao: 'Santiago Centro · Paseo Huérfanos',
      contato: 'Dra. Fernanda Peñaloza',
      whatsapp: '+56 9 8742 3319',
      email: 'juridico@alianzaandina.example',
      siteInstagram: 'https://instagram.com/alianzaandinalegal',
      moedaNegociacao: 'CLP',
      tabelaValoresComissao: '10% em auditorias de contratos de locação, compra de imóveis e procurações binacionais.',
      condicoesParceria: 'Revisão contratual em até 48h e suporte presencial em notarias do centro de Santiago.',
      recomendadoAosClientes: true,
      avaliacao: 4.9,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Auditoria jurídica de contratos de aluguel e compra imobiliária, procurações consulares, família e validação de documentos no centro de Santiago.',
      observacoes: 'Excelente apoio para assinatura em notaría chilena.',
    },
    pub: {
      id: 'part_juridico_centro_stgo',
      nome: 'Alianza Jurídica Andina · Imobiliário & Contratos',
      categoria: 'Escritório de Advocacia',
      pais: 'Ambos',
      cidadeRegiao: 'Santiago Centro · Paseo Huérfanos',
      whatsapp: '+56 9 8742 3319',
      siteInstagram: 'https://instagram.com/alianzaandinalegal',
      avaliacao: 4.9,
      descricaoPublica: 'Auditoria jurídica de contratos de aluguel e compra imobiliária, procurações consulares, família e validação de documentos no centro de Santiago.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
  {
    full: {
      id: 'part_imoveis_vitacura',
      nome: 'Andes Living · Moradia Executiva & Familiar',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Santiago · Vitacura & Lo Barnechea',
      contato: 'Carolina Echeverría',
      whatsapp: '+56 9 9455 2108',
      email: 'executive@andesliving.example',
      siteInstagram: 'https://instagram.com/andeslivingcl',
      moedaNegociacao: 'CLP',
      tabelaValoresComissao: '15% sobre comissão de intermediação residencial e corporativa.',
      condicoesParceria: 'Tour de bairros, pré-aprovação de renda do exterior e vistoria de entrega acompanhada.',
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Corretora boutique focada em famílias e executivos brasileiros buscando casas e apartamentos em Vitacura, Las Condes e Lo Barnechea.',
      observacoes: 'Atendimento consultivo com vídeo-visitas antes do embarque.',
    },
    pub: {
      id: 'part_imoveis_vitacura',
      nome: 'Andes Living · Moradia Executiva & Familiar',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Santiago · Vitacura & Lo Barnechea',
      whatsapp: '+56 9 9455 2108',
      siteInstagram: 'https://instagram.com/andeslivingcl',
      avaliacao: 5,
      descricaoPublica: 'Corretora boutique focada em famílias e executivos brasileiros buscando casas e apartamentos em Vitacura, Las Condes e Lo Barnechea.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
  {
    full: {
      id: 'part_imoveis_vina_concon',
      nome: 'Pacífico Costa Imóveis · Viña del Mar & Concón',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Viña del Mar · Concón & Valparaíso',
      contato: 'Sebastián Araya',
      whatsapp: '+56 9 7821 6490',
      email: 'relocation@pacificocosta.example',
      siteInstagram: 'https://instagram.com/pacificocostaimoveis',
      moedaNegociacao: 'CLP',
      tabelaValoresComissao: '12% sobre comissão de locação anual ou compra residencial.',
      condicoesParceria: 'Especialista em aluguel anual mobiliado para aposentados, nômades e famílias no litoral.',
      recomendadoAosClientes: true,
      avaliacao: 4.8,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Assessoria imobiliária completa na Região de Valparaíso (Viña del Mar, Reñaca e Concón) com foco em contratos seguros para estrangeiros.',
      observacoes: 'Forte procura por clientes de renda passiva e trabalho remoto.',
    },
    pub: {
      id: 'part_imoveis_vina_concon',
      nome: 'Pacífico Costa Imóveis · Viña del Mar & Concón',
      categoria: 'Imobiliária',
      pais: 'Chile',
      cidadeRegiao: 'Viña del Mar · Concón & Valparaíso',
      whatsapp: '+56 9 7821 6490',
      siteInstagram: 'https://instagram.com/pacificocostaimoveis',
      avaliacao: 4.8,
      descricaoPublica: 'Assessoria imobiliária completa na Região de Valparaíso (Viña del Mar, Reñaca e Concón) com foco em contratos seguros para estrangeiros.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
  {
    full: {
      id: 'part_contabilidade_spa_prov',
      nome: 'Austral Tax & SpA · Contabilidade Bilíngue',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Contabilidade / Abertura Empresa',
      pais: 'Chile',
      cidadeRegiao: 'Santiago · Providencia (Av. Apoquindo)',
      contato: 'Ignacio Morales',
      whatsapp: '+56 9 8310 4922',
      email: 'empresas@australtax.example',
      siteInstagram: 'https://instagram.com/australtaxcl',
      moedaNegociacao: 'CLP',
      tabelaValoresComissao: '10% na abertura de SpA + 1 mês de desconto contábil para clientes D&M.',
      condicoesParceria: 'Abertura de SpA, RUT empresarial, início de atividades no SII e acordo Brasil–Chile de bitributação.',
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Abertura de empresas SpA/Ltda no Chile, planejamento tributário sob o tratado Brasil–Chile e gestão mensal no SII em português.',
      observacoes: 'Altíssima aprovação entre empreendedores e investidores.',
    },
    pub: {
      id: 'part_contabilidade_spa_prov',
      nome: 'Austral Tax & SpA · Contabilidade Bilíngue',
      categoria: 'Contabilidade / Abertura Empresa',
      pais: 'Chile',
      cidadeRegiao: 'Santiago · Providencia (Av. Apoquindo)',
      whatsapp: '+56 9 8310 4922',
      siteInstagram: 'https://instagram.com/australtaxcl',
      avaliacao: 5,
      descricaoPublica: 'Abertura de empresas SpA/Ltda no Chile, planejamento tributário sob o tratado Brasil–Chile e gestão mensal no SII em português.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
  {
    full: {
      id: 'part_saude_educacao_nunoa',
      nome: 'Integra Família Chile · Saúde Isapre & Escolas',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: 'Seguradora / Saúde',
      pais: 'Chile',
      cidadeRegiao: 'Santiago · Ñuñoa (Plaza Ñuñoa)',
      contato: 'Paula Contreras',
      whatsapp: '+56 9 9612 8840',
      email: 'familia@integrafamilia.example',
      siteInstagram: 'https://instagram.com/integrafamiliacl',
      moedaNegociacao: 'CLP',
      tabelaValoresComissao: 'Consultoria inicial gratuita para contratação de Isapre/Fonasa e seguro viagem.',
      condicoesParceria: 'Comparativo de planos Isapre, seguros complementares e apoio na adaptação familiar em Santiago.',
      recomendadoAosClientes: true,
      avaliacao: 4.9,
      statusHomologacao: 'Ativo/Indicado',
      descricaoPublica: 'Orientação especializada para contratação de planos de saúde Isapre/Fonasa, seguros obrigatórios de viagem e proteção patrimonial no Chile.',
      observacoes: 'Atendimento humanizado para famílias com crianças.',
    },
    pub: {
      id: 'part_saude_educacao_nunoa',
      nome: 'Integra Família Chile · Saúde Isapre & Escolas',
      categoria: 'Seguradora / Saúde',
      pais: 'Chile',
      cidadeRegiao: 'Santiago · Ñuñoa (Plaza Ñuñoa)',
      whatsapp: '+56 9 9612 8840',
      siteInstagram: 'https://instagram.com/integrafamiliacl',
      avaliacao: 4.9,
      descricaoPublica: 'Orientação especializada para contratação de planos de saúde Isapre/Fonasa, seguros obrigatórios de viagem e proteção patrimonial no Chile.',
      recomendadoAosClientes: true,
      statusHomologacao: 'Ativo/Indicado',
    },
  },
];

export const PIPELINE_STAGES: { numero: number; nome: string; tarefasPadrao: string[] }[] = [
  { numero: 1, nome: 'Lead e diagnóstico', tarefasPadrao: ['Validar dados do diagnóstico', 'Agendar conversa inicial'] },
  { numero: 2, nome: 'Proposta e contrato', tarefasPadrao: ['Enviar orçamento oficial', 'Gerar e coletar assinatura do contrato'] },
  { numero: 3, nome: 'Coleta documental', tarefasPadrao: ['Emitir relação priorizada de documentos', 'Orientar cliente no Portal'] },
  { numero: 4, nome: 'Análise documental', tarefasPadrao: ['Conferir legibilidade e validades', 'Aprovar checklist titular e dependentes'] },
  { numero: 5, nome: 'Apostilamento e tradução', tarefasPadrao: ['Coordenar apostilas CNJ', 'Conferir traduções juramentadas'] },
  { numero: 6, nome: 'Revisão final', tarefasPadrao: ['Checar termômetro 100%', 'Validar vigência dos antecedentes (< 60d)'] },
  { numero: 7, nome: 'Protocolo no SERMIG', tarefasPadrao: ['Realizar protocolo em Tramites Digitales', 'Registrar número do pedido e prazo de 180d'] },
  { numero: 8, nome: 'Acompanhamento', tarefasPadrao: ['Monitorar notificações SERMIG', 'Responder eventuais requerimentos'] },
  { numero: 9, nome: 'Resultado', tarefasPadrao: ['Baixar resolução de aprovação', 'Enviar orientação de taxas finais'] },
  { numero: 10, nome: 'Estampado e entrada no Chile', tarefasPadrao: ['Emitir Estampado Electrónico', 'Monitorar janela de 90 dias de entrada'] },
  { numero: 11, nome: 'Cédula de identidade', tarefasPadrao: ['Conferir Estampado Electrónico e entrada no Chile', 'Agendar emissão da Cédula no Registro Civil'] },
  { numero: 12, nome: 'Relocation', tarefasPadrao: ['Ativar ClaveÚnica', 'Apoiar abertura bancária / RUT / moradia'] },
  { numero: 13, nome: 'Prorrogação', tarefasPadrao: ['Monitorar janela de 90 a 10 dias antes do vencimento'] },
  { numero: 14, nome: 'Residência Definitiva', tarefasPadrao: ['Verificar tempo mínimo e ausências', 'Protocolar Residência Definitiva'] },
  { numero: 15, nome: 'Encerrado', tarefasPadrao: ['Coletar pesquisa NPS final', 'Arquivar dossiê completo'] },
];

export const DEFAULT_DIAGNOSTIC_RULE_VERSION: DiagnosticRuleVersion = {
  id: 'rules_v2_1_2026_12',
  versao: 'v2.1-2026.12',
  dataPublicacao: '2026-12-12',
  publicadoPor: 'Sistema Base D&M Integra Chile',
  ativa: true,
  resumoMudanca:
    'Revisão legislativa integral (Ley 21.325, Ley 21.655/2024, D.S. 177/2022, D.S. 296/2022, Acordo Mercosul, Decreto 5.852/2006) com 23 regras auditáveis incluindo Subcats. 12, 14, 08, passo não habilitado, definitiva em 12 meses e isenção de taxa para menores.',
  honorariosMinBrl: 2900,
  honorariosMaxBrl: 5800,
  taxaCambioBrlClp: 185,
  taxaCambioUsdBrl: 5.7,
  regras: [
    {
      id: 'reg_15_mercosul',
      codigo: 'REG-15',
      nome: 'Nacionalidade Brasileira – Acordo Mercosul',
      categoriaAlvo: '15',
      condicao: 'brasileiro_mercosul',
      notaBase: 95,
      ajusteNota: 0,
      explicacaoTecnica: 'Cidadãos brasileiros possuem elegibilidade direta à Subcategoria 15 (Reciprocidade Internacional/Mercosul) sem exigência de contrato ou renda mínima.',
      explicacaoCliente: 'Por ser brasileiro(a), você tem direito ao Acordo Mercosul no Chile, que permite morar e trabalhar sem exigir emprego prévio.',
      legalSourceId: 'leg_acordo_mercosul',
      ativa: true,
    },
    {
      id: 'reg_turista_saida',
      codigo: 'REG-TUR',
      nome: 'Turista no Chile sem vínculo formalizado',
      categoriaAlvo: '15',
      condicao: 'turista_sem_vinculo',
      notaBase: 0,
      ajusteNota: -10,
      explicacaoTecnica: 'Ley 21.325 veda conversão de Permanencia Transitoria em Residencia Temporal dentro do Chile sem vínculo ou motivo humanitário.',
      explicacaoCliente: 'Como você está no Chile como turista, será preciso sair do país para enviar o pedido eletrônico de residência.',
      legalSourceId: 'leg_ley_21325',
      ativa: true,
    },
    {
      id: 'reg_01_reunif',
      codigo: 'REG-01',
      nome: 'Vínculo Familiar Formalizado no Chile',
      categoriaAlvo: '01',
      condicao: 'vinculo_formalizado',
      notaBase: 94,
      ajusteNota: 0,
      explicacaoTecnica: 'Vínculo familiar juridicamente formalizado habilita Subcategoria 01 (Reunificação Familiar) inclusive de dentro do Chile.',
      explicacaoCliente: 'Seu vínculo familiar formalizado permite solicitar a Reunificação Familiar, inclusive sem precisar sair do Chile.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_01_nao_formalizado',
      codigo: 'REG-01B',
      nome: 'Vínculo Familiar Não Formalizado',
      categoriaAlvo: '01',
      condicao: 'vinculo_nao_formalizado',
      notaBase: 0,
      ajusteNota: 0,
      explicacaoTecnica: 'Sem casamento ou Acuerdo de Unión Civil registrado, não é possível ativar Reunificação Familiar (Cód. 01).',
      explicacaoCliente: 'Como o relacionamento ainda não foi formalizado em cartório/registro civil, sugerimos formalizar a união ou seguir pelo Mercosul.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_02_trabalho',
      codigo: 'REG-02',
      nome: 'Oferta ou Contrato de Trabalho Formal',
      categoriaAlvo: '02',
      condicao: 'trabalho_formal',
      notaBase: 88,
      ajusteNota: 0,
      explicacaoTecnica: 'Contrato notariado no Chile ou oferta laboral formal habilita Subcategoria 02 (Atividades Lícitas Remuneradas).',
      explicacaoCliente: 'Sua proposta de trabalho habilita o visto laboral, mas também comparamos com o Mercosul que dá mais liberdade para trocar de emprego.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_03_estudante',
      codigo: 'REG-03',
      nome: 'Estudante com Matrícula Reconhecida',
      categoriaAlvo: '03',
      condicao: 'estudar_com_matricula',
      notaBase: 88,
      ajusteNota: 0,
      explicacaoTecnica: 'Subcategoria 03 exige certificado de matrícula ou carta de aceitação de instituição chilena reconhecida pelo Estado.',
      explicacaoCliente: 'Com a matrícula oficial da instituição chilena, você pode solicitar o visto de Estudante ou optar pelo Mercosul se for brasileiro(a).',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_11_aposentado',
      codigo: 'REG-11',
      nome: 'Aposentado / Rentista com Renda Passiva',
      categoriaAlvo: '11',
      condicao: 'aposentado_renda',
      notaBase: 83,
      ajusteNota: 6,
      explicacaoTecnica: 'Subcategoria 11 destinada a aposentados e rentistas com renda recorrente comprovada; faixa acima de USD 2.500 eleva pontuação.',
      explicacaoCliente: 'Sua renda de aposentadoria ou aluguéis permite o visto de Rentista, mantendo o Mercosul como opção prática para brasileiros.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_13_investidor',
      codigo: 'REG-13',
      nome: 'Investidor com Origem Lícita Comprovada',
      categoriaAlvo: '13',
      condicao: 'investidor_com_origem',
      notaBase: 88,
      ajusteNota: 0,
      explicacaoTecnica: 'Subcategoria 13 requer projeto de investimento econômico no Chile e comprovação bancária/fiscal da origem lícita do capital.',
      explicacaoCliente: 'Para o visto de Investidor é obrigatório comprovar a origem legal do capital; sem essa comprovação, o Mercosul costuma ser mais simples.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_07_humanitario',
      codigo: 'REG-07',
      nome: 'Razões Humanitárias',
      categoriaAlvo: '07',
      condicao: 'humanitario',
      notaBase: 90,
      ajusteNota: 0,
      explicacaoTecnica: 'Hipótese excepcional prevista na Ley 21.325 que permite pedido humanitário inclusive em território chileno.',
      explicacaoCliente: 'Situações humanitárias possuem canal específico de proteção e permitem análise mesmo estando no Chile.',
      legalSourceId: 'leg_ley_21325',
      ativa: true,
    },
    {
      id: 'reg_10_medico',
      codigo: 'REG-10',
      nome: 'Tratamento Médico no Chile',
      categoriaAlvo: '10',
      condicao: 'medico',
      notaBase: 86,
      ajusteNota: 0,
      explicacaoTecnica: 'Subcategoria 10 requer certificado médico chileno indicando necessidade e plano de tratamento + cobertura de custos.',
      explicacaoCliente: 'Para residência por tratamento médico é necessário apresentar laudo de instituição de saúde chilena e comprovar custeio.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_09_religioso',
      codigo: 'REG-09',
      nome: 'Atividade Religiosa',
      categoriaAlvo: '09',
      condicao: 'religioso',
      notaBase: 85,
      ajusteNota: 0,
      explicacaoTecnica: 'Subcategoria 09 aplicável a ministros e membros de entidade religiosa com personalidade jurídica reconhecida no Chile.',
      explicacaoCliente: 'Exige carta oficial da instituição religiosa chilena responsabilizando-se por sua atividade.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_04_temporada',
      codigo: 'REG-04',
      nome: 'Trabalho de Temporada / Sazonal',
      categoriaAlvo: '04',
      condicao: 'temporada',
      notaBase: 82,
      ajusteNota: 0,
      explicacaoTecnica: 'Subcategoria 04 para trabalhos sazonais específicos por períodos limitados.',
      explicacaoCliente: 'Indicada para trabalhos de temporada, porém para brasileiros o Mercosul costuma dar mais estabilidade.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_dep_titular',
      codigo: 'DEP',
      nome: 'Dependente de Titular (Seleção Explícita)',
      categoriaAlvo: 'DEP',
      condicao: 'dependente_titular',
      notaBase: 89,
      ajusteNota: 0,
      explicacaoTecnica: 'Fluxo DEP ativado exclusivamente quando o postulante declara ser dependente de titular de residência.',
      explicacaoCliente: 'Como você solicitou entrada como dependente, seu processo será vinculado diretamente ao titular.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_passaporte_curto',
      codigo: 'REG-PAS-12',
      nome: 'Passaporte com Validade Inferior a 12 Meses',
      categoriaAlvo: 'GERAL',
      condicao: 'passaporte_curto',
      notaBase: 0,
      ajusteNota: -12,
      explicacaoTecnica: 'Pedidos do exterior requerem passaporte vigente preferencialmente por >= 12 meses para evitar vencimento antes da emissão do Estampado.',
      explicacaoCliente: 'Seu passaporte vence em menos de 1 ano; recomendamos renovar antes do protocolo para evitar bloqueios.',
      legalSourceId: 'leg_sermig_portal',
      ativa: true,
    },
    {
      id: 'reg_passaporte_vencido',
      codigo: 'REG-PAS-0',
      nome: 'Passaporte Vencido ou Ausente',
      categoriaAlvo: 'GERAL',
      condicao: 'passaporte_vencido',
      notaBase: 0,
      ajusteNota: -22,
      explicacaoTecnica: 'Passaporte vencido ou inexistente impede o protocolo regular do exterior até a emissão de documento válido na Polícia Federal.',
      explicacaoCliente: 'Com o passaporte vencido ou sem passaporte, o primeiro passo imediato é emitir um novo documento na Polícia Federal.',
      legalSourceId: 'leg_sermig_portal',
      ativa: true,
    },
    {
      id: 'reg_residente_prorrogacao',
      codigo: 'REG-PROR',
      nome: 'Já Residente no Chile (< 24 meses) – Janela de Prorrogação',
      categoriaAlvo: 'GERAL',
      condicao: 'residente_prorrogacao',
      notaBase: 0,
      ajusteNota: 0,
      explicacaoTecnica: 'Residente temporal com menos de 24 meses deve monitorar janela de 90 a 10 dias antes do vencimento para Prorrogação ou mudança de subcategoria.',
      explicacaoCliente: 'Como você já tem residência no Chile há menos de 2 anos, avaliamos a prorrogação ou mudança de visto dentro do prazo legal.',
      legalSourceId: 'leg_ley_21325',
      ativa: true,
    },
    {
      id: 'reg_residente_definitiva',
      codigo: 'REG-DEF',
      nome: 'Residente Há 24+ Meses – Elegibilidade à Definitiva em Análise',
      categoriaAlvo: 'GERAL',
      condicao: 'residente_definitiva',
      notaBase: 0,
      ajusteNota: 0,
      explicacaoTecnica: 'Residente com 24 meses ou mais em subcategoria elegível (ex.: Mercosul, Trabalho, Reunificação) entra em análise para Residência Definitiva.',
      explicacaoCliente: 'Com 24 meses ou mais de residência no Chile, você já pode ser elegível à Residência Definitiva, mediante conferência de prazos e ausências.',
      legalSourceId: 'leg_ley_21325',
      ativa: true,
    },
    {
      id: 'reg_menor_acompanhado',
      codigo: 'REG-MENOR',
      nome: 'Menor de Idade Acompanhado dos Pais',
      categoriaAlvo: 'GERAL',
      condicao: 'menor_acompanhado',
      notaBase: 0,
      ajusteNota: 0,
      explicacaoTecnica: 'Menor de 18 anos acompanhado dos pais exige autorização notarial bilateral se apenas um genitor viajar/protocolar e certidão de nascimento apostilada.',
      explicacaoCliente: 'Para menores de 18 anos acompanhados dos pais, incluímos a conferência de certidão de nascimento e autorização de ambos os responsáveis.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_risco_explicito',
      codigo: 'REG-RISK',
      nome: 'Fator de Risco Migratório ou Penal Explícito',
      categoriaAlvo: 'GERAL',
      condicao: 'risco_explicito',
      notaBase: 0,
      ajusteNota: -14,
      explicacaoTecnica: 'Apenas respostas explícitas Sim em overstay, Orden de Abandono, rejeição anterior, antecedentes, passo não habilitado ou proibição de ingresso penalizam a pontuação e ativam revisão obrigatória.',
      explicacaoCliente: 'Como foi informado um ponto sensível no histórico, nosso consultor fará uma checagem reservada antes de qualquer protocolo.',
      legalSourceId: 'leg_ley_21325',
      ativa: true,
    },
    {
      id: 'reg_12_ex_titular',
      codigo: 'REG-12',
      nome: 'Ex-titular de Residência Definitiva (Art. 70 nº 10 / D.S. 177)',
      categoriaAlvo: '12',
      condicao: 'ex_titular_definitiva',
      notaBase: 91,
      ajusteNota: 0,
      explicacaoTecnica: 'Subcategoria 12 para quem perdeu Residência Definitiva por ausência > 2 anos (Art. 83 Ley 21.325): dispensa comprovação de renda e reduz nova Definitiva para 12 meses.',
      explicacaoCliente: 'Por já ter sido residente definitivo no Chile, a Subcategoria 12 permite retomar a residência com caminho acelerado de 12 meses para nova Definitiva.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_14_negocios',
      codigo: 'REG-14',
      nome: 'Negócios de Múltipla Entrada (D.S. 177/2022)',
      categoriaAlvo: '14',
      condicao: 'negocios_multipla_entrada',
      notaBase: 82,
      ajusteNota: 0,
      explicacaoTecnica: 'Subcategoria 14 voltada a executivos e diretores em viagens corporativas frequentes sem fixar residência contínua (não gera Residência Definitiva direta).',
      explicacaoCliente: 'Indicada para executivos que visitam o Chile com frequência a negócios; se pretende fixar moradia, o Acordo Mercosul é mais vantajoso.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_08_acordo_intl',
      codigo: 'REG-08',
      nome: 'Acordos Internacionais Específicos (D.S. 177/2022)',
      categoriaAlvo: '08',
      condicao: 'acordo_internacional',
      notaBase: 85,
      ajusteNota: 0,
      explicacaoTecnica: 'Subcategoria 08 aplicável a programas bilaterais/multilaterais vigentes (ex.: Working Holiday, Alianza del Pacífico e acordos específicos distintos do Mercosul 15).',
      explicacaoCliente: 'Habilitada para beneficiários de tratados específicos como Working Holiday ou Alianza del Pacífico, observando idade e requisitos do acordo.',
      legalSourceId: 'leg_dec_177_2022',
      ativa: true,
    },
    {
      id: 'reg_passo_nao_habilitado',
      codigo: 'REG-PASSO',
      nome: 'Ingresso por Passo Não Habilitado / Proibição de Ingresso (Arts. 32 e 127)',
      categoriaAlvo: 'GERAL',
      condicao: 'ingresso_passo_nao_habilitado',
      notaBase: 0,
      ajusteNota: -28,
      explicacaoTecnica: 'Ley Nº 21.325 (Arts. 32 e 127) e Ley Nº 21.655/2024 vedam regularização ordinária de ingresso fora de controle fronteiriço PDI ou com proibição vigente, exigindo análise jurídica especializada.',
      explicacaoCliente: 'Entrada fora do controle oficial de fronteira ou restrição vigente exige avaliação técnica especializada antes de qualquer pedido ao SERMIG.',
      legalSourceId: 'leg_ley_21655',
      ativa: true,
    },
  ],
};
