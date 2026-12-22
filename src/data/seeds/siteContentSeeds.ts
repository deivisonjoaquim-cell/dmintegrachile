import type { SiteContent } from "../../types/domain";
import { DEFAULT_AVISO_LEGAL } from "./empresaLegalSeeds";

export const SEED_SITE_CONTENT: SiteContent[] = [
  {
    id: 'hero',
    secao: 'hero',
    titulo: 'Assessoria de imigração para o Chile: do protocolo no SERMIG à emissão do RUT.',
    subtitulo:
      'Conduzimos sua regularização migratória com rigor técnico e conectamos você a parceiros independentes de confiança para moradia, câmbio, tradução e serviços locais.',
    conteudoHtml: '',
    imagemUrl: '/src/assets/images/hero_santiago_twilight_1795635432589.jpg',
    ordem: 1,
    ativo: true,
    metadados: {
      ctaPrimario: 'Iniciar Diagnóstico Gratuito',
      ctaSecundario: 'Falar no WhatsApp',
      destaques: [
        'Atendimento humano e direto em português',
        'Rigor técnico no SERMIG e Cédula (RUT)',
        'Rede independente de parceiros verificados',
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
          titulo: 'Diagnóstico & Rota Legal (No Brasil)',
          descricao:
            'Em 2 minutos você descobre qual visto faz mais sentido para o seu momento de vida, quais riscos evitar e o que preparar primeiro.',
        },
        {
          passo: '02',
          titulo: 'Certidões & Apostila de Haia (No Brasil)',
          descricao:
            'Organizamos certidões, diplomas, CNH, Apostila de Haia (CNJ) e traduções oficiais na sequência certa para respeitar a janela de 60 dias da PF.',
        },
        {
          passo: '03',
          titulo: 'Protocolo SERMIG & Estampado (Portal SERMIG)',
          descricao:
            'Conferência técnica rigorosa antes do envio e acompanhamento contínuo das notificações até a emissão do Estampado Electrónico.',
        },
        {
          passo: '04',
          titulo: 'Emissão da Cédula / RUT (No Chile)',
          descricao:
            'Orientamos sua chegada ao Chile, agendamento no Registro Civil e emissão do RUT, além de indicar parceiros confiáveis para moradia e serviços locais.',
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
      'A D&M Integra Chile une rigor técnico na legislação migratória chilena (Ley Nº 21.325 e Acordo Mercosul) a um atendimento próximo e 100% em português, acompanhando cada etapa do Brasil até a regularização no Chile.',
    imagemUrl: '/src/assets/images/founder_executive_portrait_1795718964136.jpg',
    ordem: 5,
    ativo: true,
    metadados: {
      responsavel: 'Diretoria Técnica D&M Integra Chile',
      formacaoTitulo: 'Formação Acadêmica e Qualificação Jurídica',
      formacao:
        'Bacharel em Direito (Graduação de Nível Superior)\nEspecialista (Pós-graduação Lato Sensu) em Direito Penal e Processo Penal\nSólida base jurídica com foco em legislação penal, conformidade normativa e análise processual.',
      experienciaTitulo: 'Escopo Técnico & Metodologia',
      experiencia:
        'Condução técnica fundamentada na legislação chilena vigente para trâmites de Residência Temporal, Acordo Mercosul, Reunificação Familiar, Estampado Electrónico e emissão da Cédula (RUT) em qualquer região do Chile.\nPara imóveis, traduções, cartórios, contabilidade e advocacia complementar, indicamos parceiros independentes verificados.',
      missao: 'Transformar a regularização migratória em uma travessia segura, ética e previsível — do planejamento no Brasil à obtenção do RUT no Chile.',
      credenciais: 'Atuação alinhada à legislação chilena (Ley Nº 21.325 e Decreto Nº 177/2022), ao Acordo de Residência Mercosul e à legislação brasileira (LGPD – Lei Nº 13.709/2018).',
    },
  },
  {
    id: 'parceiros',
    secao: 'parceiros',
    titulo: 'Parceiros de Confiança',
    subtitulo:
      'Rede curada de profissionais e empresas independentes no Brasil e no Chile para moradia, câmbio, traduções juramentadas, cartórios e serviços locais.',
    conteudoHtml:
      'Profissionais validados pela nossa curadoria para apoiar você em imóveis, traduções juramentadas, contabilidade SpA e contratos — sempre com contratação direta, transparente e independente.',
    imagemUrl: '',
    ctaTexto: 'Conhecer Parceiros de Confiança',
    ctaDestino: '/parceiros',
    ordem: 6,
    ativo: true,
    metadados: {
      eyebrow: 'Parceiros de Confiança · Indicação Curada',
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
    titulo: 'Vamos planejar seu visto e RUT no Chile com segurança e previsibilidade?',
    subtitulo:
      'Faça seu diagnóstico gratuito em 2 minutos ou tire suas dúvidas diretamente com nossa equipe no WhatsApp.',
    conteudoHtml:
      'Atendimento online para todo o Brasil e suporte para todo o Chile.',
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
