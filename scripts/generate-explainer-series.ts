import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import {
  composeExplainerVideo,
  DEFAULT_REFERENCE_PRESENTER_REL,
  ensureOfficialVinhetaVideo,
  type StudioVideoChapter,
} from '../server/videoStudioComposer.ts';

interface EpisodeRenderSpec {
  id: string;
  ordem: number;
  categoryLabel: string;
  title: string;
  subtitle: string;
  legalReference: string;
  ctaText: string;
  preserveOriginalIntroClip?: boolean;
  chapters: StudioVideoChapter[];
}

const EPISODE_SPECS: EpisodeRenderSpec[] = [
  {
    id: 'ep-01-vistos-comuns',
    ordem: 1,
    categoryLabel: 'Vistos & Rotas',
    title: 'Principais vistos para brasileiros no Chile: Mercosul, Estudante e Trabalho Remoto',
    subtitle: 'Qual rota migratória legal faz mais sentido para morar e trabalhar no Chile com previsibilidade.',
    legalReference: 'Lei Nº 21.325 · Decreto Nº 177/2022 (Acordo Mercosul)',
    ctaText: 'Descobrir meu visto ideal no Diagnóstico',
    preserveOriginalIntroClip: true,
    chapters: [
      {
        label: '01 · ACORDO MERCOSUL',
        heading: 'Residência Temporária Mercosul sem oferta prévia',
        narration:
          'Para a maioria dos brasileiros, o Acordo de Residência Mercosul é o caminho mais direto. Ele permite morar e trabalhar legalmente no Chile por até dois anos sem precisar de contrato prévio com uma empresa chilena, dando autonomia total para organizar trabalho, empreendedorismo ou trabalho remoto.',
        bullets: [
          'Permite morar e trabalhar legalmente no Chile sem vínculo empregatício prévio.',
          'Ideal para profissionais liberais, famílias, empreendedores e trabalhadores remotos.',
          'Protocolo digital realizado ainda no Brasil antes do embarque ao Chile.',
        ],
      },
      {
        label: '02 · ESTUDANTE E TRABALHO',
        heading: 'Rotas de Estudante, Trabalho e Enquadramento Correto',
        narration:
          'Quem vai cursar graduação, pós ou intercâmbio reconhecido pode usar o visto de Estudante com carta de aceitação e comprovação de sustento. Já executivos contratados localmente podem optar por atividades remuneradas. Escolher a subcategoria correta desde o início evita exigências extras e meses de atraso no SERMIG.',
        bullets: [
          'Visto de Estudante exige matrícula ou carta de aceitação institucional reconhecida.',
          'Cada subcategoria da Lei 21.325 possui documentos e prazos específicos.',
          'Faça o diagnóstico da D&M para validar sua rota antes de emitir certidões.',
        ],
      },
    ],
  },
  {
    id: 'ep-02-regra-60-dias',
    ordem: 2,
    categoryLabel: 'Documentação',
    title: 'A regra dos 60 dias: Antecedentes da Polícia Federal e Apostila de Haia',
    subtitle: 'O erro documental que mais trava pedidos no SERMIG e a ordem certa para montar seu dossiê.',
    legalReference: 'Decreto Nº 177/2022 · Convenção da Apostila de Haia (CNJ)',
    ctaText: 'Validar meu checklist documental',
    chapters: [
      {
        label: '01 · JANELA CRÍTICA DE 60 DIAS',
        heading: 'Por que a validade dos Antecedentes trava tantos pedidos',
        narration:
          'Um dos motivos que mais reprova ou atrasa pedidos de residência para o Chile é a validade dos documentos. Para o SERMIG, a Certidão de Antecedentes Criminais da Polícia Federal brasileira precisa estar dentro da janela estrita de sessenta dias na data do protocolo digital.',
        bullets: [
          'Antecedentes da Polícia Federal têm validade máxima de 60 dias para o SERMIG.',
          'Certidão vencida no protocolo gera exigência imediata ou indeferimento do pedido.',
          'Nunca emita antecedentes antes de ter o restante da documentação revisada.',
        ],
      },
      {
        label: '02 · APOSTILA DE HAIA NO CARTÓRIO',
        heading: 'Validação internacional pela Convenção de Haia',
        narration:
          'Depois de emitir a certidão correta, ela precisa receber a Apostila de Haia em um cartório brasileiro autorizado pelo Conselho Nacional de Justiça. É a apostila que dá validade jurídica oficial ao documento brasileiro perante as autoridades migratórias chilenas, inclusive para certidões de nascimento e casamento.',
        bullets: [
          'A Apostila de Haia autentica a assinatura do documento brasileiro para uso no Chile.',
          'Passaporte ou RG recente precisa estar íntegro, legível e com validade confortável.',
          'A digitalização deve ser nítida, colorida e completa, incluindo frente, verso e QR Code.',
        ],
      },
      {
        label: '03 · SEQUÊNCIA EXATA DO DOSSIÊ',
        heading: 'Economize tempo e dinheiro seguindo a ordem correta',
        narration:
          'Na D&M Integra Chile, nós organizamos primeiro todo o enquadramento, revisamos passaporte e certidões civis, e só então liberamos a emissão dos antecedentes e o apostilamento. Assim o dossiê entra redondo no portal do SERMIG no mesmo ciclo, sem retrabalho nem gastos duplicados em cartório.',
        bullets: [
          'Passo 1: validar enquadramento e documentos de identidade.',
          'Passo 2: emitir antecedentes e apostilar na janela final antes do protocolo.',
          'Passo 3: conferência técnica completa antes do envio oficial ao SERMIG.',
        ],
      },
    ],
  },
  {
    id: 'ep-03-protocolo-sermig',
    ordem: 3,
    categoryLabel: 'SERMIG & RUT',
    title: 'Protocolo no SERMIG antes de viajar e Estampado Electrónico',
    subtitle: 'Como funciona a regra geral da Lei Nº 21.325 e cada fase até a aprovação digital.',
    legalReference: 'Lei Nº 21.325 (Art. 69) · Portal de Trámites Digitales SERMIG',
    ctaText: 'Simular meu prazo no SERMIG',
    chapters: [
      {
        label: '01 · REGRA GERAL DA LEI 21.325',
        heading: 'Por que iniciar o pedido ainda no Brasil',
        narration:
          'Com a Lei migratória número vinte e um mil trezentos e vinte e cinco, a regra geral no Chile é clara: o pedido de Residência Temporária deve ser protocolado ainda fora do país, pelo portal digital do SERMIG. Viajar como turista tentando trocar de status lá dentro não é mais o caminho padrão.',
        bullets: [
          'Artigo 69 da Lei Nº 21.325 exige pedido de Residência Temporária do exterior.',
          'Todo o processo é 100% digital pelo Portal de Trámites Digitales do SERMIG.',
          'Você acompanha a análise sem precisar se deslocar a consulados presenciais.',
        ],
      },
      {
        label: '02 · ANÁLISE E SUBSANACIÓN',
        heading: 'Monitoramento ativo para nunca perder prazos',
        narration:
          'Durante a avaliação do SERMIG, o órgão pode solicitar um documento complementar chamado subsanación, com prazo curto para resposta. Acompanhar o protocolo semanalmente garante resposta rápida e impede que o seu processo seja arquivado por perda de prazo.',
        bullets: [
          'Notificações de subsanación têm prazo legal estrito para envio de complemento.',
          'Monitoramento contínuo protege o protocolo contra arquivamento automático.',
          'Após aprovado, emite-se a ordem de pagamento oficial da taxa migratória.',
        ],
      },
      {
        label: '03 · ESTAMPADO ELECTRÓNICO',
        heading: 'Seu visto digital oficial para embarcar regular',
        narration:
          'Com o pedido aprovado e a taxa paga, você baixa o Estampado Electrónico em PDF com código QR oficial. Ele define a janela legal para ingressar em território chileno já como residente regular. Só então recomendamos fechar passagens aéreas definitivas com total segurança.',
        bullets: [
          'O Estampado Electrónico substitui o antigo adesivo físico no passaporte.',
          'Respeite rigorosamente a data-limite de ingresso indicada no documento.',
          'Embarque com o PDF impresso e digital pronto para apresentar na PDI.',
        ],
      },
    ],
  },
  {
    id: 'ep-04-chegada-rut-parceiros',
    ordem: 4,
    categoryLabel: 'SERMIG & RUT',
    title: 'Chegada ao Chile, emissão da Cédula (RUT) e rede de parceiros',
    subtitle: 'Os primeiros passos legais em solo chileno para ativar sua vida residencial e financeira.',
    legalReference: 'Registro Civil e Identificación · PDI Chile · Lei Nº 21.325',
    ctaText: 'Conhecer nossa rede de parceiros',
    chapters: [
      {
        label: '01 · DESEMBARQUE E ENTRADA REGULAR',
        heading: 'Apresentação na Polícia de Investigações (PDI)',
        narration:
          'Assim que você desembarca no Chile com o Estampado Electrónico em mãos, a Polícia de Investigações registra oficialmente a sua entrada como residente temporário. Guarde com cuidado a Tarjeta Única Migratoria entregue no aeroporto, pois ela marca o início da contagem da sua residência.',
        bullets: [
          'Apresente passaporte/RG e o Estampado Electrónico na imigração do aeroporto.',
          'A entrada regular ativa oficialmente o prazo da sua Residência Temporária.',
          'Guarde a Tarjeta Única Migratoria e os registros digitais da PDI.',
        ],
      },
      {
        label: '02 · CÉDULA DE IDENTIDADE (RUT)',
        heading: 'Solicitação do RUT definitivo no Registro Civil',
        narration:
          'Nos primeiros dias em solo chileno, o passo mais importante é solicitar a sua Cédula de Identidade para Estrangeiros com o número de RUT no Registro Civil. É o RUT definitivo que desbloqueia conta bancária completa, plano de saúde, contrato formal de aluguel e vida fiscal regular.',
        bullets: [
          'Solicite a Cédula de Identidade para Estrangeiros dentro do prazo legal pós-entrada.',
          'O RUT é o identificador essencial para bancos, contratos, saúde e serviços.',
          'Levar o dossiê completo e organizado evita idas repetidas ao Registro Civil.',
        ],
      },
      {
        label: '03 · ASSESSORIA E PARCEIROS CREDENCIADOS',
        heading: 'Transparência total no escopo da D&M Integra Chile',
        narration:
          'A D&M Integra Chile lidera de ponta a ponta a sua assessoria migratória, do visto no SERMIG até a orientação para a emissão do RUT. E para demandas complementares como moradia, contabilidade, câmbio ou seguros, conectamos você a parceiros independentes avaliados na nossa rede credenciada.',
        bullets: [
          'Atuação dedicada e especializada em assessoria migratória Brasil–Chile.',
          'Conexão transparente com parceiros independentes para moradia e contabilidade.',
          'Acompanhamento claro em português do primeiro diagnóstico até a chegada.',
        ],
      },
    ],
  },
  {
    id: 'ep-05-residencia-definitiva',
    ordem: 5,
    categoryLabel: 'Vida no Chile',
    title: 'Residência Definitiva no Chile: prazos, janela de pedido e preparação',
    subtitle: 'Como transitar da Residência Temporária para a Definitiva sem perder histórico nem prazos.',
    legalReference: 'Lei Nº 21.325 (Arts. 78–83) · Decreto Nº 177/2022',
    ctaText: 'Avaliar minha Residência Definitiva',
    chapters: [
      {
        label: '01 · A JANELA LEGAL DE POSTULAÇÃO',
        heading: 'Quando solicitar a Residência Definitiva',
        narration:
          'Quem já vive no Chile com Residência Temporária precisa acompanhar de perto a janela da Residência Definitiva. Pela Lei vinte e um mil trezentos e vinte e cinco, o pedido deve ser protocolado antes do vencimento da residência atual, dentro da janela oficial aberta pelo SERMIG, evitando multas ou perda de continuidade.',
        bullets: [
          'A postulação deve ocorrer dentro da janela legal antes do vencimento da Temporária.',
          'O tempo mínimo exigido varia conforme a subcategoria e ausências fora do Chile.',
          'No Acordo Mercosul, existem critérios próprios de prazo e documentação.',
        ],
      },
      {
        label: '02 · MEIOS DE SUSTENTO E HISTÓRICO',
        heading: 'O que fortalece a aprovação no SERMIG',
        narration:
          'Na avaliação da Residência Definitiva, o SERMIG analisa a sua integração real no país: comprovantes lícitos de renda ou atividade econômica, regularidade tributária e previsional quando aplicável, além do histórico de entradas e saídas registrado pela PDI.',
        bullets: [
          'Reúna comprovantes de renda, contratos, boletas ou declarações fiscais regulares.',
          'Controle o número de dias fora do Chile para não comprometer o tempo mínimo.',
          'Certidões atualizadas e comprovante de domicílio consolidam o dossiê.',
        ],
      },
      {
        label: '03 · TRANSIÇÃO TRANQUILA E DEFINITIVA',
        heading: 'Segurança de longo prazo para você e sua família',
        narration:
          'Organizar esse histórico desde o primeiro ano no Chile transforma a Residência Definitiva em um passo previsível e tranquilo. Com ela aprovada, você consolida sua permanência indefinida no país, com plena estabilidade jurídica para investir, trabalhar e planejar o futuro da sua família.',
        bullets: [
          'Enquanto o pedido está em trâmite tempestivo, sua situação permanece regular.',
          'Permite permanência indefinida no Chile com renovação simples da Cédula.',
          'Agende uma revisão prévia com a D&M antes da abertura da sua janela legal.',
        ],
      },
    ],
  },
  {
    id: 'ep-06-reagrupamento-familiar',
    ordem: 6,
    categoryLabel: 'Vistos & Rotas',
    title: 'Reagrupamento Familiar no Chile: cônjuge, filhos e documentos obrigatórios',
    subtitle: 'Como estruturar o pedido para levar esposa, marido, companheiro ou filhos com segurança.',
    legalReference: 'Lei Nº 21.325 (Art. 70 · Subcategoria Reunificación Familiar)',
    ctaText: 'Planejar processo da minha família',
    chapters: [
      {
        label: '01 · QUEM PODE SER INCLUÍDO',
        heading: 'Vínculos aceitos para Residência Familiar',
        narration:
          'Mudar para o Chile em família exige alinhar o vínculo jurídico de cada integrante desde o primeiro dia. Pela Lei vinte e um mil trezentos e vinte e cinco, cônjuges, companheiros com união estável formalizada e filhos dependentes podem solicitar residência vinculada ou enquadramento próprio pelo Acordo Mercosul.',
        bullets: [
          'Cônjuge casado civilmente ou companheiro com união estável formalmente registrada.',
          'Filhos menores de idade ou dependentes comprovados conforme regras do SERMIG.',
          'Avaliamos se compensa pedido simultâneo Mercosul ou Reunificação Familiar.',
        ],
      },
      {
        label: '02 · CERTIDÕES CIVIS E APOSTILAMENTO',
        heading: 'Documentos familiares sem risco de exigência',
        narration:
          'Cada vínculo precisa ser comprovado com certidões brasileiras recentes em inteiro teor ou atualizadas, todas devidamente apostiladas pela Convenção de Haia. Para filhos menores viajando com apenas um dos pais, a autorização expressa de viagem e residência com firma reconhecida é indispensável.',
        bullets: [
          'Certidões de casamento, união estável e nascimento recentes e apostiladas.',
          'Verifique nomes e sobrenomes idênticos em todos os documentos da família.',
          'Menores exigem autorização formal dos responsáveis quando aplicável.',
        ],
      },
      {
        label: '03 · SINCRONIZAÇÃO DE PRAZOS',
        heading: 'Protocolar a família no mesmo ritmo de aprovação',
        narration:
          'O segredo de uma mudança familiar sem estresse é sincronizar os protocolos para que todos recebam o Estampado Electrónico dentro da mesma janela de viagem. No nosso diagnóstico, já mapeamos quantos dependentes vão embarcar e montamos o checklist personalizado para cada pessoa.',
        bullets: [
          'Checklist individualizado para titular, cônjuge e filhos.',
          'Sincronização de emissão de antecedentes para evitar vencimento cruzado.',
          'Planejamento alinhado com calendário escolar e chegada ao Chile.',
        ],
      },
    ],
  },
  {
    id: 'ep-07-planejamento-cidades-custos',
    ordem: 7,
    categoryLabel: 'Vida no Chile',
    title: 'Planejamento financeiro e escolha da cidade no Chile: de Santiago a Osorno',
    subtitle: 'Como calcular sua reserva em pesos chilenos e escolher entre capital, litoral e Sul do Chile.',
    legalReference: 'Indicadores UF / CLP · Ferramentas Interativas D&M Integra Chile',
    ctaText: 'Abrir Simulador de Custo e Cidades',
    chapters: [
      {
        label: '01 · ESCOLHENDO A CIDADE CERTA',
        heading: 'Muito além de Santiago: litoral e Sul do Chile',
        narration:
          'O Chile oferece estilos de vida muito diferentes de norte a sul. Santiago concentra grandes empresas, conectividade aérea e serviços completos. Já cidades como Viña del Mar, Valdivia, Puerto Varas e Osorno se destacam pela qualidade de vida, natureza, segurança e um ritmo mais acolhedor para famílias.',
        bullets: [
          'Santiago: maior mercado de trabalho, metrô amplo e polos em Providencia e Las Condes.',
          'Litoral Central: Viña del Mar e Concón unem qualidade de vida e proximidade da capital.',
          'Sul do Chile: Valdivia, Osorno e Puerto Varas oferecem tranquilidade e ótimo custo-benefício.',
        ],
      },
      {
        label: '02 · RESERVA EM PESOS E UF',
        heading: 'Entenda a Unidad de Fomento e os custos de chegada',
        narration:
          'No Chile, muitos aluguéis e planos de saúde são indexados à UF, a Unidad de Fomento, que acompanha a inflação diariamente. Por isso, recomendamos planejar uma reserva financeira para os primeiros três a seis meses cobrindo moradia temporária, garantia de aluguel, alimentação e taxas oficiais.',
        bullets: [
          'Acompanhe a cotação atualizada de Real, Peso Chileno, Dólar e UF na nossa plataforma.',
          'Considere mês de aluguel mais garantia inicial ao estruturar sua reserva.',
          'Evite compromissos imobiliários definitivos antes de emitir seu RUT.',
        ],
      },
      {
        label: '03 · SIMULADOR INTELIGENTE D&M',
        heading: 'Compare cidades e monte seu orçamento real',
        narration:
          'Aqui na plataforma da D&M Integra Chile você pode usar nosso Simulador de Custo de Vida e Comparador de Cidades para testar bairros, número de pessoas e conversão automática em reais e pesos chilenos. Combine esse planejamento com o diagnóstico migratório e chegue ao Chile preparado de verdade.',
        bullets: [
          'Compare custos reais entre Santiago, Viña del Mar, Valdivia, Osorno e outras cidades.',
          'Converta valores automaticamente entre BRL, CLP, USD e UF.',
          'Acesse a aba Ferramentas ou inicie agora seu Diagnóstico Gratuito.',
        ],
      },
    ],
  },
];

async function main() {
  const rootDir = process.cwd();
  const videosDir = path.resolve(rootDir, 'public/assets/aistudio/videos');
  fs.mkdirSync(videosDir, { recursive: true });

  const referenceVideoPath = path.resolve(rootDir, DEFAULT_REFERENCE_PRESENTER_REL);
  if (!fs.existsSync(referenceVideoPath)) {
    throw new Error(`Reference video missing: ${referenceVideoPath}`);
  }

  console.log('1) Rendering official D&M Integra Chile intro vinheta...');
  const vinhetaPath = await ensureOfficialVinhetaVideo({
    rootDir,
    forceRegenerate: process.argv.includes('--force-vinheta'),
  });
  console.log(`   Vinheta ready: ${vinhetaPath}`);

  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const onlyIds = onlyArg
    ? new Set(
        onlyArg
          .replace('--only=', '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      )
    : null;

  const summary: Array<{
    id: string;
    videoUrl: string;
    posterUrl: string;
    durationSeconds: number;
    sizeMB: string;
  }> = [];

  for (const spec of EPISODE_SPECS) {
    if (onlyIds && !onlyIds.has(spec.id)) continue;

    const outputVideoPath = path.join(videosDir, `${spec.id}.mp4`);
    const outputPosterPath = path.join(videosDir, `${spec.id}-poster.jpg`);

    console.log(`\n2) Producing ${spec.id} (${spec.title})...`);
    const result = await composeExplainerVideo({
      episodeId: spec.id,
      episodeOrder: spec.ordem,
      categoryLabel: spec.categoryLabel,
      title: spec.title,
      subtitle: spec.subtitle,
      legalReference: spec.legalReference,
      speakerName: 'Deivison Joaquim',
      speakerRole: 'Especialista em Imigração Brasil–Chile · D&M Integra Chile',
      ctaText: spec.ctaText,
      chapters: spec.chapters,
      preserveOriginalIntroClip: spec.preserveOriginalIntroClip,
      includeVinheta: true,
      voiceName: 'Charon',
      referenceVideoPath,
      vinhetaVideoPath: vinhetaPath,
      outputVideoPath,
      outputPosterPath,
      onProgress: (stage, progress) => {
        console.log(`   [${String(progress).padStart(3, ' ')}%] ${stage}`);
      },
    });

    const sizeMB = (result.sizeBytes / (1024 * 1024)).toFixed(2);
    console.log(
      `   DONE ${spec.id}: ${result.durationSeconds}s, ${sizeMB} MB -> /assets/aistudio/videos/${spec.id}.mp4`,
    );
    summary.push({
      id: spec.id,
      videoUrl: `/assets/aistudio/videos/${spec.id}.mp4`,
      posterUrl: `/assets/aistudio/videos/${spec.id}-poster.jpg`,
      durationSeconds: result.durationSeconds,
      sizeMB,
    });
  }

  console.log('\n=== SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('FAILED:', err);
  process.exit(1);
});
