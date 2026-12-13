import type { DiagnosticAnswers, LegalSource } from '../types/domain';
import type { DiagnosticResult } from './diagnosticEngine';
import { SEED_LEGAL_SOURCES } from '../data/seeds';

export type PlainLegalRuleTone = 'beneficio' | 'atencao' | 'info';

export interface PlainLegalRuleCard {
  id: string;
  norma: string;
  jurisdicao: 'Chile' | 'Brasil' | 'Mercosul' | 'Internacional';
  tituloSimples: string;
  regraNaPratica: string;
  oQueFazer: string;
  tone: PlainLegalRuleTone;
  stepRelevance: Array<1 | 2 | 3 | 4>;
  sourceId?: string;
  urlOficial?: string;
}

export interface StepPlainLegalTip {
  step: 1 | 2 | 3 | 4;
  title: string;
  summary: string;
  lawTag: string;
  practicalHint: string;
}

function findSourceUrl(sources: LegalSource[], idHint: string): string | undefined {
  const match = sources.find(
    (s) => s.id === idHint || s.titulo.toLowerCase().includes(idHint.toLowerCase()),
  );
  return match?.linkOficial;
}

function hasRegularizedDiplomasContext(answers: DiagnosticAnswers): boolean {
  return (
    answers.profissaoRegulamentada === true ||
    answers.escolaridadeNivel === 'superior' ||
    answers.escolaridadeNivel === 'pos_mestrado_doutorado'
  );
}

function isMercosulEligible(answers: DiagnosticAnswers, result?: DiagnosticResult): boolean {
  if (answers.nacionalidadeBrasileira === true) return true;
  const secondNat = (answers.segundaNacionalidadeQual || '').toLowerCase();
  if (
    secondNat.includes('argentin') ||
    secondNat.includes('uruguai') ||
    secondNat.includes('paraguai') ||
    secondNat.includes('bolívia') ||
    secondNat.includes('bolivia')
  ) {
    return true;
  }
  const recCode = result?.recomendada?.visa?.codigo?.toLowerCase() || '';
  const recName = result?.recomendada?.visa?.nomePortugues?.toLowerCase() || '';
  return recCode.includes('mercosul') || recName.includes('mercosul') || answers.nacionalidadeBrasileira !== false;
}

/**
 * Traduz todas as normas legais da Base Legal (Ley 21.325, D.S. 177/2022, D.S. 296/2022,
 * Ley 19.880, Ley 21.655/2024, Dec. 6.975/2009, Dec. 5.852/2006, Haia CNJ 228/2016,
 * DFL 3/2006, Dec. 9.313/2018 CNH, Dec. 6.976/2009 Previdência e LGPD) em regras práticas
 * de fácil entendimento aplicadas ao perfil exato da pessoa.
 */
export function buildPlainLegalRulesForProfile(
  answers: DiagnosticAnswers,
  result?: DiagnosticResult,
  legalSources: LegalSource[] = SEED_LEGAL_SOURCES,
): PlainLegalRuleCard[] {
  const rules: PlainLegalRuleCard[] = [];
  const mercosul = isMercosulEligible(answers, result);
  const insideChileTourist = answers.localizacao === 'No Chile como turista';
  const insideChileResident = answers.localizacao === 'No Chile com residência';
  const hasMinors =
    answers.faixaEtaria === 'menor_18_com_pais' ||
    answers.faixaEtaria === 'menor_18_desacompanhado' ||
    answers.composicaoFamiliar === 'familia_com_filhos' ||
    Boolean(answers.pessoasFamilia?.some((p) => typeof p.idade === 'number' && p.idade < 18));
  const hasFamily =
    answers.familiaAcompanhante === true ||
    answers.quantidadeDependentes > 0 ||
    answers.composicaoFamiliar === 'casal' ||
    answers.composicaoFamiliar === 'familia_com_filhos' ||
    answers.estadoCivilTitular === 'Casado(a)' ||
    answers.estadoCivilTitular === 'União Estável' ||
    hasMinors;
  const hasVinculoChile = answers.vinculoFamiliarChile === true;
  const hasIrregularRisk =
    answers.ingressoPassoNaoHabilitado === true ||
    answers.overstay === true ||
    answers.ordenAbandono === true ||
    answers.rejeicaoAnterior === true ||
    answers.expulsaoProibicaoIngresso === true ||
    answers.antecedentesCriminais === true;

  // 1. Onde protocolar (Art. 69 + Art. 50/107 Ley 21.325)
  if (insideChileResident || (insideChileTourist && hasVinculoChile)) {
    rules.push({
      id: 'ley21325_art69_dentro',
      norma: 'Ley Nº 21.325 · Art. 69',
      jurisdicao: 'Chile',
      tituloSimples: 'Exceção legal para protocolar já estando no Chile',
      regraNaPratica:
        'A regra geral da lei chilena exige pedir a primeira residência fora do Chile, mas quem já é residente ou tem vínculo familiar direto com chileno ou residente definitivo pode tramitar dentro do país.',
      oQueFazer:
        'Comprove o vínculo familiar com certidões apostiladas ou mantenha sua residência atual dentro do prazo legal antes de protocolar.',
      tone: 'beneficio',
      stepRelevance: [2, 3],
      sourceId: 'src_ley_21325',
      urlOficial: findSourceUrl(legalSources, 'src_ley_21325'),
    });
  } else if (insideChileTourist) {
    rules.push({
      id: 'ley21325_art69_turista',
      norma: 'Ley Nº 21.325 · Arts. 50, 69 e 107',
      jurisdicao: 'Chile',
      tituloSimples: 'Turista no Chile não pode trocar direto para residência',
      regraNaPratica:
        'Quem entrou como turista (Permanencia Transitoria, válida por até 90 dias, prorrogável 1 vez por mais 90 dias) em regra precisa pedir a primeira Residência Temporal estando fora do Chile.',
      oQueFazer:
        'Não deixe seu prazo de turista vencer. Planeje o protocolo pelo portal SERMIG estando fora do Chile (ou verifique se existe exceção de vínculo familiar formalizado).',
      tone: 'atencao',
      stepRelevance: [2],
      sourceId: 'src_ley_21325',
      urlOficial: findSourceUrl(legalSources, 'src_ley_21325'),
    });
  } else {
    rules.push({
      id: 'ley21325_art69_exterior',
      norma: 'Ley Nº 21.325 · Art. 69',
      jurisdicao: 'Chile',
      tituloSimples: 'Pedido 100% online feito ainda fora do Chile',
      regraNaPratica:
        'A lei chilena determina que a primeira Residência Temporal seja solicitada de fora do Chile, totalmente online pelo portal oficial do SERMIG, sem precisar ir ao consulado para o protocolo inicial.',
      oQueFazer:
        'Organize sua documentação e protocole ainda no Brasil para já viajar com segurança jurídica assim que o Estampado Electrónico for aprovado.',
      tone: 'beneficio',
      stepRelevance: [2, 4],
      sourceId: 'src_ley_21325',
      urlOficial: findSourceUrl(legalSources, 'src_ley_21325'),
    });
  }

  // 2. Acordo Mercosul + Dispensa de Tradução (Decreto 6.975/2009 & Decreto 5.852/2006)
  if (mercosul) {
    rules.push({
      id: 'mercosul_acordo_residencia',
      norma: 'Ley Nº 21.325 Art. 70 · D.S. 177/2022 Subcat. 15 · Dec. 6.975/2009',
      jurisdicao: 'Mercosul',
      tituloSimples: 'Brasileiros têm via simplificada pelo Acordo Mercosul',
      regraNaPratica:
        'Cidadãos brasileiros podem solicitar a Residência Mercosul sem precisar de oferta prévia de emprego nem comprovação de grande patrimônio, com direito a trabalhar legalmente no Chile desde a aprovação.',
      oQueFazer:
        'Priorize a Subcategoria Mercosul quando seu objetivo for morar, trabalhar, empreender ou se mudar em família com menos burocracia.',
      tone: 'beneficio',
      stepRelevance: [2, 4],
      sourceId: 'src_acordo_mercosul',
      urlOficial: findSourceUrl(legalSources, 'src_acordo_mercosul'),
    });

    rules.push({
      id: 'mercosul_dispensa_traducao',
      norma: 'Decreto Nº 5.852/2006 (BR) · Acordo Mercosul',
      jurisdicao: 'Mercosul',
      tituloSimples: 'Dispensa de tradução juramentada no protocolo Mercosul',
      regraNaPratica:
        'Documentos públicos emitidos no Brasil em português (como antecedentes da PF e certidões de nascimento ou casamento) são dispensados de tradução juramentada para o pedido de Residência Mercosul no SERMIG.',
      oQueFazer:
        'Você economiza na tradução do visto Mercosul, mas ainda precisa fazer a Apostila de Haia. Tradução continua obrigatória para revalidar diplomas, trocar CNH ou usar outras subcategorias.',
      tone: 'beneficio',
      stepRelevance: [4],
      sourceId: 'src_dispensa_traducao',
      urlOficial: findSourceUrl(legalSources, 'src_dispensa_traducao'),
    });
  }

  // 3. Antecedentes da PF (60 dias) + Apostila de Haia (D.S. 177/2022 & CNJ 228/2016)
  rules.push({
    id: 'ds177_antecedentes_60d',
    norma: 'D.S. Nº 177/2022 · Res. CNJ Nº 228/2016 (Apostila de Haia)',
    jurisdicao: 'Internacional',
    tituloSimples: 'Antecedentes da PF valem só 60 dias — emita por último',
    regraNaPratica:
      'O SERMIG exige certidão de antecedentes criminais emitida há no máximo 60 dias corridos na data do protocolo, autenticada com Apostila de Haia (QR Code legível).',
    oQueFazer:
      answers.morouOutroPaisUltimos5Anos
        ? 'Como você morou em outro país nos últimos 5 anos, providencie também os antecedentes desse país e só tire a PF brasileira imediatamente antes do protocolo.'
        : 'Reúna primeiro passaporte e certidões civis; só tire os antecedentes da Polícia Federal e faça a Apostila de Haia quando estiver pronto para protocolar.',
    tone: 'atencao',
    stepRelevance: [4],
    sourceId: 'src_haia_cnj',
    urlOficial: findSourceUrl(legalSources, 'src_haia_cnj'),
  });

  // 4. Riscos críticos / Passo não habilitado / Histórico (Ley 21.325 Arts. 32/127/136 & Ley 21.655/2024)
  if (hasIrregularRisk) {
    rules.push({
      id: 'ley21655_impedimentos',
      norma: 'Ley Nº 21.325 Arts. 32, 127 e 136 · Ley Nº 21.655/2024',
      jurisdicao: 'Chile',
      tituloSimples: 'Histórico irregular ou antecedentes exige revisão técnica antes de protocolar',
      regraNaPratica:
        'Entrada por passo não habilitado, prazo vencido, recusa anterior, expulsão ou antecedentes criminais podem gerar recusa imediata se o protocolo for feito sem estratégia prévia.',
      oQueFazer:
        'Não protocole no escuro nem pague taxas antes de checar sua certidão de antecedentes e seu histórico migratório na PDI/SERMIG com nossa equipe.',
      tone: 'atencao',
      stepRelevance: [3],
      sourceId: 'src_ley_21655',
      urlOficial: findSourceUrl(legalSources, 'src_ley_21655'),
    });
  }

  // 5. Família & Isenção de taxas para menores (Ley 21.325 Art. 40 e Art. 74)
  if (hasMinors) {
    rules.push({
      id: 'ley21325_art40_menores',
      norma: 'Ley Nº 21.325 · Art. 40 e Art. 74',
      jurisdicao: 'Chile',
      tituloSimples: 'Menores de 18 anos são isentos da taxa de visto no SERMIG',
      regraNaPratica:
        'Filhos menores de 18 anos entram como dependentes (ou titulares vinculados) com isenção legal das taxas migratórias do SERMIG e sem precisar de certidão de antecedentes criminais.',
      oQueFazer:
        'Providencie a certidão de nascimento em inteiro teor apostilada e, se um dos pais não viajar junto, a autorização de viagem/residência com firma reconhecida e apostilada.',
      tone: 'beneficio',
      stepRelevance: [3, 4],
      sourceId: 'src_ley_21325',
      urlOficial: findSourceUrl(legalSources, 'src_ley_21325'),
    });
  } else if (hasFamily) {
    rules.push({
      id: 'ley21325_art74_dependentes',
      norma: 'Ley Nº 21.325 · Art. 74',
      jurisdicao: 'Chile',
      tituloSimples: 'Cônjuge ou companheiro(a) pode ir junto com direito a trabalhar',
      regraNaPratica:
        'Na lei chilena atual, dependentes maiores de idade vinculados ao titular recebem residência com permissão para trabalhar e estudar no Chile.',
      oQueFazer:
        'Tenha em mãos a certidão de casamento ou escritura pública de união estável atualizada e com Apostila de Haia.',
      tone: 'beneficio',
      stepRelevance: [3],
      sourceId: 'src_ley_21325',
      urlOficial: findSourceUrl(legalSources, 'src_ley_21325'),
    });
  }

  // 6. Prazos pós-aprovação e subsanación (D.S. 296/2022, Ley 21.325 Arts. 43/44, Ley 19.880 Arts. 27/31)
  rules.push({
    id: 'ds296_prazos_pos_aprovacao',
    norma: 'D.S. Nº 296/2022 · Ley Nº 21.325 Arts. 43–44 · Ley Nº 19.880 Art. 31',
    jurisdicao: 'Chile',
    tituloSimples: 'Prazos que você não pode perder: 5 dias úteis, 90 dias e 30 dias',
    regraNaPratica:
      'Se o SERMIG pedir correção de documento (subsanación), você tem 5 dias úteis para responder. Depois do visto aprovado, há até 90 dias para entrar no Chile e 30 dias após chegar para pedir sua Cédula de Identidade (RUT).',
    oQueFazer:
      'Acompanhe seu e-mail toda semana após o protocolo e agende o Registro Civil chileno logo nos primeiros dias após o desembarque.',
    tone: 'info',
    stepRelevance: [4],
    sourceId: 'src_ds_296',
    urlOficial: findSourceUrl(legalSources, 'src_ds_296'),
  });

  // 7. Renovação e Residência Definitiva (D.S. 296/2022 + Ley 21.325 Arts. 78–79 e 83)
  if (
    insideChileResident ||
    answers.objetivo === 'ex_titular_definitiva' ||
    answers.jaTeveResidenciaDefinitiva === true ||
    Boolean(answers.residenteVenceEmDias)
  ) {
    rules.push({
      id: 'ley21325_definitiva_janela',
      norma: 'Ley Nº 21.325 Arts. 78, 79 e 83 · D.S. Nº 296/2022',
      jurisdicao: 'Chile',
      tituloSimples: 'Janela obrigatória de 90 a 10 dias antes do vencimento',
      regraNaPratica:
        'A prorrogação da Residência Temporal ou o pedido de Residência Definitiva deve ser protocolado entre 90 e 10 dias antes do vencimento da residência atual. Quem já tem Definitiva perde o status se ficar mais de 2 anos seguidos fora do Chile.',
      oQueFazer:
        'Configure um alerta 100 dias antes da data de vencimento do seu visto atual e guarde comprovantes de renda/cotizações no Chile.',
      tone: 'atencao',
      stepRelevance: [2, 4],
      sourceId: 'src_ds_296',
      urlOficial: findSourceUrl(legalSources, 'src_ds_296'),
    });
  }

  // 8. Revalidação de diploma (DFL 3/2006 & Decreto 5.518/2005)
  if (hasRegularizedDiplomasContext(answers)) {
    rules.push({
      id: 'dfl3_revalidacao_diploma',
      norma: 'DFL Nº 3/2006 Art. 6º · Decreto Nº 5.518/2005',
      jurisdicao: 'Chile',
      tituloSimples: 'Diploma brasileiro para profissões reguladas',
      regraNaPratica:
        'Para exercer profissões reguladas no Chile (como Medicina, Direito, Engenharia ou áreas da Saúde), é preciso reconhecer/revalidar o diploma via Universidad de Chile ou MINEDUC — com tradução oficial e apostila.',
      oQueFazer:
        'Se for atuar na sua área regulada, traga diploma, histórico escolar e ementas das disciplinas já apostilados no Brasil.',
      tone: 'info',
      stepRelevance: [3, 4],
      sourceId: 'src_revalidacao_diplomas',
      urlOficial: findSourceUrl(legalSources, 'src_revalidacao_diplomas'),
    });
  }

  // 9. Acordo Previdenciário Brasil-Chile (Decreto 6.976/2009)
  if (
    answers.objetivo === 'aposentado_renda' ||
    answers.objetivo === 'trabalho_formal' ||
    answers.possuiRendaPassiva === true
  ) {
    rules.push({
      id: 'dec6976_previdencia',
      norma: 'Acordo de Previdência Brasil–Chile · Decreto Nº 6.976/2009',
      jurisdicao: 'Brasil',
      tituloSimples: 'Seu tempo de INSS no Brasil soma com o Chile',
      regraNaPratica:
        'O acordo bilateral entre Brasil e Chile permite somar o tempo de contribuição do INSS brasileiro com a previdência chilena (AFP) e receber benefícios sem perder direitos.',
      oQueFazer:
        'Baixe seu extrato CNIS atualizado no Meu INSS antes da mudança para facilitar a comprovação futura.',
      tone: 'beneficio',
      stepRelevance: [2, 4],
      sourceId: 'src_acordo_previdencia',
      urlOficial: findSourceUrl(legalSources, 'src_acordo_previdencia'),
    });
  }

  // 10. Troca de CNH (Decreto 9.313/2018 BR / D.S. 192/2017 CL)
  rules.push({
    id: 'dec9313_cnh_chile',
    norma: 'Decreto Nº 9.313/2018 (BR) · D.S. Nº 192/2017 (CL)',
    jurisdicao: 'Brasil',
    tituloSimples: 'Troca da CNH brasileira pela carteira chilena sem refazer autoescola',
    regraNaPratica:
      'Depois de emitir seu RUT chileno, você pode solicitar o canje da CNH brasileira válida (categorias A e B) diretamente na Municipalidad da sua comuna, fazendo apenas os exames médicos/psicotécnicos locais.',
    oQueFazer:
      'Antes de viajar, leve sua CNH física válida e a Certidão de Prontuário do DETRAN apostilada (com tradução oficial quando exigida pelo município).',
    tone: 'info',
    stepRelevance: [4],
    sourceId: 'src_acordo_cnh',
    urlOficial: findSourceUrl(legalSources, 'src_acordo_cnh'),
  });

  // 11. LGPD (Lei 13.709/2018)
  rules.push({
    id: 'lgpd_privacidade',
    norma: 'LGPD · Lei Nº 13.709/2018',
    jurisdicao: 'Brasil',
    tituloSimples: 'Seus dados são protegidos e usados apenas para o diagnóstico',
    regraNaPratica:
      'Todas as informações informadas aqui servem exclusivamente para enquadrar seu perfil migratório e gerar seu plano de mudança, sem compartilhamento indevido.',
    oQueFazer:
      'Você pode exportar, editar ou limpar seu diagnóstico local a qualquer momento.',
    tone: 'info',
    stepRelevance: [1],
    sourceId: 'src_lgpd',
    urlOficial: findSourceUrl(legalSources, 'src_lgpd'),
  });

  return rules;
}

/**
 * Dica curta e didática exibida no topo de cada uma das 4 etapas do Diagnóstico,
 * explicando em linguagem simples por que essas perguntas importam pela lei.
 */
export function getStepPlainLegalTip(step: 1 | 2 | 3 | 4, answers: DiagnosticAnswers): StepPlainLegalTip {
  switch (step) {
    case 1:
      return {
        step: 1,
        title: 'Por que pedimos seus dados básicos?',
        summary:
          'Seu nome e contato servem apenas para personalizar o dossiê em PDF e permitir salvar ou retomar seu diagnóstico com sigilo total.',
        lawTag: 'LGPD · Lei nº 13.709/2018',
        practicalHint: 'Leva menos de 20 segundos — nenhuma informação é enviada ao governo chileno nesta etapa.',
      };
    case 2:
      return {
        step: 2,
        title: 'Onde você está hoje muda qual visto a lei permite pedir',
        summary:
          answers.localizacao === 'No Chile como turista'
            ? 'Quem está no Chile como turista em regra precisa pedir a 1ª residência fora do país (Art. 69), salvo exceções como vínculo familiar formalizado.'
            : answers.localizacao === 'No Chile com residência'
              ? 'Quem já tem residência no Chile pode solicitar prorrogação ou Residência Definitiva dentro do país, respeitando a janela de 90 a 10 dias antes do vencimento (D.S. 296/2022).'
              : 'Para brasileiros fora do Chile, a Ley Nº 21.325 e o Acordo Mercosul permitem pedir a residência 100% online antes mesmo de embarcar.',
        lawTag: 'Ley Nº 21.325 (Arts. 69–70) · D.S. 177/2022',
        practicalHint: 'Escolha seu objetivo principal — o sistema compara automaticamente Mercosul, Trabalho, Estudos, Rentista e Reunificação.',
      };
    case 3:
      return {
        step: 3,
        title: 'Família, menores e histórico mudam taxas, documentos e riscos',
        summary:
          'Menores de 18 anos são isentos da taxa SERMIG (Art. 40), cônjuges podem trabalhar (Art. 74), e histórico migratório define se há risco de exigência prévia.',
        lawTag: 'Ley Nº 21.325 (Arts. 32, 40, 74) · Ley Nº 21.655/2024',
        practicalHint: 'Responda com transparência — isso evita pagar taxas ou emitir certidões na ordem errada.',
      };
    case 4:
      return {
        step: 4,
        title: 'Ordem certa de certidões evita perder dinheiro com validade vencida',
        summary:
          'Antecedentes da PF valem só 60 dias no SERMIG (D.S. 177/2022), certidões brasileiras pedem Apostila de Haia, e no Mercosul há dispensa de tradução juramentada (Dec. 5.852/2006).',
        lawTag: 'D.S. 177/2022 · Dec. 5.852/2006 · Haia CNJ 228/2016',
        practicalHint: 'Ao finalizar, você recebe seu score, checklist legalizado e todas as normas explicadas em português simples.',
      };
  }
}
